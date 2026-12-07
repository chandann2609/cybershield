import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import type {
  AssessmentResult,
  ScanKind,
  ScanRecord,
  ScanTelemetryEntry,
  UserProfile,
} from "../types/scanner";

function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = (user.email || "user@cybershield.local").slice(0, 254);
    const displayName = (
      user.displayName ||
      email.split("@")[0] ||
      "CyberShield User"
    ).slice(0, 80);

    const newProfile = {
      uid: user.uid,
      email,
      displayName,
      role: "user" as const,
      status: "active" as const,
      scanCount: 0,
      highRiskCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);
    const createdSnap = await getDoc(userRef);
    return (createdSnap.exists() ? createdSnap.data() : newProfile) as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function checkIsAdminUser(
  user: User,
  profile: UserProfile | null
): Promise<boolean> {
  if (user.email === "chandann6340@gmail.com" && user.emailVerified) {
    return true;
  }
  if (profile?.role === "admin") {
    return true;
  }

  try {
    const adminSnap = await getDoc(doc(db, "admins", user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function subscribeUserScans(
  uid: string,
  onData: (scans: ScanRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const scansPath = `users/${uid}/scans`;
  const q = query(
    collection(db, "users", uid, "scans"),
    where("userId", "==", uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: ScanRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        return {
          id: docSnap.id,
          userId: String(d.userId || uid),
          type: d.type as ScanKind,
          inputSummary: String(d.inputSummary || ""),
          score: Number(d.score) || 0,
          level: d.level,
          threatType: String(d.threatType || "General Analysis"),
          digitalArrest: Boolean(d.digitalArrest),
          indicators: Array.isArray(d.indicators) ? d.indicators.map(String) : [],
          explanation: String(d.explanation || ""),
          recommendations: Array.isArray(d.recommendations)
            ? d.recommendations.map(String)
            : [],
          vtRisk: typeof d.vtRisk === "string" ? d.vtRisk : undefined,
          vtMalicious: typeof d.vtMalicious === "number" ? d.vtMalicious : undefined,
          vtTotal: typeof d.vtTotal === "number" ? d.vtTotal : undefined,
          fileHash: typeof d.fileHash === "string" ? d.fileHash : undefined,
          dateLabel: String(d.dateLabel || new Date(ts).toLocaleString()),
          createdAtMs: ts,
        };
      });
      records.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, scansPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveScanRecord(
  uid: string,
  type: ScanKind,
  rawInput: string,
  result: AssessmentResult,
  fileHash?: string
): Promise<void> {
  const scanId = generateDocId("scan");
  const telemetryId = generateDocId("tel");
  const scanPath = `users/${uid}/scans/${scanId}`;

  const summary = rawInput.trim().slice(0, 235) || "Empty input";
  const clampedScore = Math.max(0, Math.min(100, Math.round(Number(result.score) || 0)));
  const threatType = (result.threatType || "Heuristic Check").slice(0, 80);
  const indicators = (result.reasons || [])
    .map((item) => String(item).slice(0, 480))
    .slice(0, 20);
  const recommendations = (result.recommendations || [])
    .map((item) => String(item).slice(0, 480))
    .slice(0, 15);
  const explanation = (result.explanation || "").slice(0, 3000);
  const dateLabel = new Date().toLocaleString().slice(0, 64);

  const scanPayload: Record<string, unknown> = {
    id: scanId,
    userId: uid,
    type,
    inputSummary: summary,
    score: clampedScore,
    level: result.level,
    threatType,
    digitalArrest: Boolean(result.digitalArrest),
    indicators,
    explanation,
    recommendations,
    dateLabel,
    createdAt: serverTimestamp(),
  };

  if (result.vtReport) {
    scanPayload.vtRisk = result.vtReport.risk.slice(0, 40);
    scanPayload.vtMalicious = Math.max(0, Math.round(result.vtReport.stats.malicious));
    scanPayload.vtTotal = Math.max(0, Math.round(result.vtReport.stats.total));
  }

  if (fileHash && /^[a-f0-9]{64}$/i.test(fileHash)) {
    scanPayload.fileHash = fileHash.toLowerCase();
  }

  const telemetryPayload = {
    id: telemetryId,
    userId: uid,
    type,
    score: clampedScore,
    level: result.level,
    threatType,
    digitalArrest: Boolean(result.digitalArrest),
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "users", uid, "scans", scanId), scanPayload);
    batch.set(doc(db, "scanTelemetry", telemetryId), telemetryPayload);
    batch.update(doc(db, "users", uid), {
      scanCount: increment(1),
      highRiskCount: increment(result.level === "HIGH RISK" ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, scanPath);
  }
}

export async function deleteScanRecord(uid: string, scanId: string): Promise<void> {
  const path = `users/${uid}/scans/${scanId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "scans", scanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserScanHistory(
  uid: string,
  scanIds: string[]
): Promise<void> {
  if (scanIds.length === 0) return;
  const path = `users/${uid}/scans`;
  try {
    // Firestore batches support up to 500 writes per batch
    const chunkSize = 400;
    for (let i = 0; i < scanIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of scanIds.slice(i, i + chunkSize)) {
        batch.delete(doc(db, "users", uid, "scans", id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminUsers(): Promise<UserProfile[]> {
  const usersPath = "users";
  try {
    const q = query(
      collection(db, "users"),
      orderBy("createdAt", "desc"),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usersPath);
  }
}

export async function fetchAdminTelemetry(): Promise<ScanTelemetryEntry[]> {
  const telPath = "scanTelemetry";
  try {
    const q = query(
      collection(db, "scanTelemetry"),
      orderBy("createdAt", "desc"),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
      return {
        id: docSnap.id,
        userId: String(d.userId || ""),
        type: d.type as ScanKind,
        score: Number(d.score) || 0,
        level: d.level,
        threatType: String(d.threatType || "General"),
        digitalArrest: Boolean(d.digitalArrest),
        createdAtMs: ts,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, telPath);
  }
}

export async function updateUserRoleOrStatus(
  targetUser: UserProfile,
  actorUid: string,
  updates: { role?: "user" | "admin"; status?: "active" | "suspended" }
): Promise<void> {
  const userPath = `users/${targetUser.uid}`;
  try {
    const userRef = doc(db, "users", targetUser.uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    if (updates.role === "admin") {
      await setDoc(doc(db, "admins", targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    } else if (updates.role === "user") {
      await deleteDoc(doc(db, "admins", targetUser.uid));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
