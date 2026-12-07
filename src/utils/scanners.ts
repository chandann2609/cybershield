import { auth } from "../lib/firebase";
import type {
  ApkAssessmentResult,
  AssessmentResult,
  RiskLevel,
  VirusTotalReport,
} from "../types/scanner";

interface PatternRule {
  words: string[];
  score: number;
  reason: string;
}

const MESSAGE_PATTERNS: PatternRule[] = [
  {
    words: ["urgent", "immediately", "act now", "within 24 hours"],
    score: 12,
    reason: "Urgency or pressure tactics",
  },
  {
    words: ["otp", "one time password", "verification code"],
    score: 20,
    reason: "Request for OTP or verification code",
  },
  {
    words: ["bank account", "account blocked", "account suspended", "kyc update"],
    score: 18,
    reason: "Banking or KYC impersonation",
  },
  {
    words: ["click here", "verify now", "update details"],
    score: 15,
    reason: "Suspicious action request",
  },
  {
    words: ["prize", "lottery", "won a reward", "claim your reward"],
    score: 15,
    reason: "Unexpected prize or reward claim",
  },
  {
    words: ["send money", "transfer money", "payment required"],
    score: 20,
    reason: "Request for money transfer",
  },
  {
    words: ["police", "cbi", "crime branch", "customs officer", "court order"],
    score: 22,
    reason: "Possible authority impersonation",
  },
  {
    words: ["digital arrest", "video call investigation", "arrest warrant"],
    score: 35,
    reason: "Digital arrest scam indicators",
  },
  {
    words: ["case registered", "money laundering", "illegal parcel"],
    score: 25,
    reason: "Threats involving criminal allegations",
  },
  {
    words: ["do not tell anyone", "keep this confidential", "stay on the call"],
    score: 25,
    reason: "Isolation and secrecy tactics",
  },
  {
    words: ["screenshot your bank", "share your screen"],
    score: 25,
    reason: "Potential financial surveillance tactic",
  },
];

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 60) return "HIGH RISK";
  if (score >= 30) return "SUSPICIOUS";
  return "LOW RISK";
}

export function assessMessageHeuristic(message: string): AssessmentResult {
  const text = message.toLowerCase();
  let score = 0;
  const reasons: string[] = [];
  let digitalArrest = false;

  MESSAGE_PATTERNS.forEach((pattern) => {
    if (pattern.words.some((word) => text.includes(word))) {
      score += pattern.score;
      reasons.push(pattern.reason);

      if (
        pattern.reason.includes("Digital arrest") ||
        pattern.reason.includes("authority impersonation") ||
        pattern.reason.includes("criminal allegations")
      ) {
        digitalArrest = true;
      }
    }
  });

  if (/https?:\/\/|www\./i.test(message)) {
    score += 10;
    reasons.push("Message contains a web link");
  }

  if (/\b\d{6}\b/.test(message) && /otp|code|verify/i.test(message)) {
    score += 10;
    reasons.push("Possible verification-code request");
  }

  score = Math.min(score, 100);

  return {
    score,
    reasons: [...new Set(reasons)],
    digitalArrest,
    threatType: digitalArrest
      ? "Digital Arrest Scam"
      : score >= 30
        ? "Phishing / Social Engineering"
        : "Low Risk Heuristic",
    level: scoreToRiskLevel(score),
  };
}

export function assessUrlHeuristic(value: string): AssessmentResult {
  let score = 0;
  const reasons: string[] = [];

  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    const host = url.hostname.toLowerCase();

    if (url.protocol === "http:") {
      score += 15;
      reasons.push("Website does not use HTTPS");
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      score += 25;
      reasons.push("URL uses an IP address instead of a domain name");
    }

    if (host.includes("xn--")) {
      score += 25;
      reasons.push("Internationalized domain name detected");
    }

    if ((host.match(/\./g) || []).length >= 3) {
      score += 10;
      reasons.push("Unusually many subdomains");
    }

    if (host.includes("@") || url.username || url.password) {
      score += 30;
      reasons.push("URL contains suspicious user information");
    }

    if (host.split("-").length >= 4) {
      score += 10;
      reasons.push("Unusual number of hyphens in domain");
    }

    if (/(login|verify|secure|account|banking|update|claim|wallet)/i.test(url.href)) {
      score += 12;
      reasons.push("URL contains commonly abused terms");
    }

    if (url.href.length > 100) {
      score += 8;
      reasons.push("Unusually long URL");
    }

    score = Math.min(score, 100);

    return {
      score,
      reasons,
      threatType: score >= 30 ? "Suspicious URL Structure" : "URL Structure Check",
      level: scoreToRiskLevel(score),
    };
  } catch {
    return {
      score: 0,
      reasons: ["Please enter a valid URL"],
      threatType: "Invalid URL",
      level: "INVALID URL",
    };
  }
}

export async function assessApkFile(file: File): Promise<ApkAssessmentResult> {
  try {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const bytes = new Uint8Array(buffer);
    const isZip = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    const isApk = file.name.toLowerCase().endsWith(".apk") && isZip;

    let score = 0;
    const reasons: string[] = [];

    if (!file.name.toLowerCase().endsWith(".apk")) {
      score += 30;
      reasons.push("File extension is not APK");
    }

    if (!isZip) {
      score += 30;
      reasons.push("File does not have the expected ZIP-based APK signature");
    }

    if (file.size > 100 * 1024 * 1024) {
      score += 10;
      reasons.push("File is unusually large");
    }

    if (isApk) {
      reasons.push("APK-like ZIP file signature detected");
      reasons.push("SHA-256 hash generated successfully");
    }

    score = Math.min(score, 100);

    return {
      score,
      reasons,
      threatType: isApk ? "APK Package Inspection" : "Suspicious File Package",
      level: scoreToRiskLevel(score),
      name: file.name,
      size: (file.size / 1024 / 1024).toFixed(2),
      hash,
      isApk,
    };
  } catch {
    return {
      score: 0,
      level: "SCAN FAILED",
      threatType: "Scan Error",
      reasons: ["Unable to read or calculate the file hash"],
    };
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in to run server-side threat analysis.");
  }
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function analyzeMessageWithAI(message: string): Promise<AssessmentResult> {
  const headers = await getAuthHeaders();
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers,
    body: JSON.stringify({ message }),
  });

  const data = (await response.json()) as {
    error?: string;
    risk_score?: number;
    risk_level?: RiskLevel;
    threat_type?: string;
    digital_arrest?: boolean;
    indicators?: string[];
    explanation?: string;
    recommendations?: string[];
  };

  if (!response.ok) {
    throw new Error(data.error || "AI analysis failed.");
  }

  const score = Math.max(0, Math.min(100, Math.round(Number(data.risk_score) || 0)));
  return {
    score,
    level: data.risk_level || scoreToRiskLevel(score),
    reasons: Array.isArray(data.indicators) ? data.indicators : [],
    digitalArrest: Boolean(data.digital_arrest),
    explanation: data.explanation || "",
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    threatType: data.threat_type || "AI Threat Analysis",
  };
}

export async function lookupVirusTotalUrl(url: string): Promise<VirusTotalReport> {
  const headers = await getAuthHeaders();
  const response = await fetch("/api/virustotal/url", {
    method: "POST",
    headers,
    body: JSON.stringify({ url }),
  });

  const data = (await response.json()) as VirusTotalReport & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "VirusTotal URL lookup failed.");
  }
  return data;
}

export async function lookupVirusTotalFile(hash: string): Promise<VirusTotalReport> {
  const headers = await getAuthHeaders();
  const response = await fetch(`/api/virustotal/file/${encodeURIComponent(hash)}`, {
    method: "GET",
    headers,
  });

  const data = (await response.json()) as VirusTotalReport & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "VirusTotal file report lookup failed.");
  }
  return data;
}

export function getRiskTone(level: RiskLevel): {
  text: string;
  bar: string;
  border: string;
  surface: string;
} {
  switch (level) {
    case "HIGH RISK":
    case "INVALID URL":
    case "SCAN FAILED":
      return {
        text: "text-rose-400",
        bar: "bg-rose-500",
        border: "border-rose-500/30",
        surface: "bg-rose-950/25",
      };
    case "SUSPICIOUS":
      return {
        text: "text-amber-400",
        bar: "bg-amber-500",
        border: "border-amber-500/30",
        surface: "bg-amber-950/25",
      };
    case "LOW RISK":
    default:
      return {
        text: "text-emerald-400",
        bar: "bg-emerald-500",
        border: "border-emerald-500/30",
        surface: "bg-emerald-950/25",
      };
  }
}
