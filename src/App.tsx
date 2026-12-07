import { useEffect, useState } from "react";
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from "firebase/auth";
import {
  AlertTriangle,
  LogOut,
  Menu,
  Shield,
  X,
} from "lucide-react";
import { AdminDashboardView } from "./components/AdminDashboardView";
import { ApkScannerView } from "./components/ApkScannerView";
import { AuthScreen } from "./components/AuthScreen";
import { AwarenessView } from "./components/AwarenessView";
import { DashboardView } from "./components/DashboardView";
import { HistoryView } from "./components/HistoryView";
import { MessageScannerView } from "./components/MessageScannerView";
import { UrlScannerView } from "./components/UrlScannerView";
import { auth } from "./lib/firebase";
import type {
  AssessmentResult,
  NavSection,
  ScanKind,
  ScanRecord,
  UserProfile,
} from "./types/scanner";
import {
  checkIsAdminUser,
  clearUserScanHistory,
  deleteScanRecord,
  ensureUserProfile,
  saveScanRecord,
  subscribeUserScans,
} from "./utils/firestoreService";

const BASE_NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: "Dashboard", label: "DASHBOARD" },
  { id: "Message Scanner", label: "MESSAGES" },
  { id: "URL Scanner", label: "URL CHECK" },
  { id: "APK Scanner", label: "APK SCAN" },
  { id: "Scan History", label: "REPORTS" },
  { id: "Awareness", label: "AWARENESS" },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [active, setActive] = useState<NavSection>("Dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setIsAdmin(false);
        setScans([]);
        setActive("Dashboard");
        setAuthReady(true);
        return;
      }

      try {
        const userProfile = await ensureUserProfile(firebaseUser);
        setProfile(userProfile);
        const adminFlag = await checkIsAdminUser(firebaseUser, userProfile);
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error("Failed to initialize user profile:", err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const unsubscribe = subscribeUserScans(
      user.uid,
      (records) => {
        setScans(records);
      },
      (err) => {
        console.error("Scan history listener error:", err);
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  async function handleRecordScan(
    type: ScanKind,
    input: string,
    result: AssessmentResult,
    fileHash?: string
  ) {
    if (!user) return;
    await saveScanRecord(user.uid, type, input, result, fileHash);
  }

  async function handleClearHistory() {
    if (!user) return;
    await clearUserScanHistory(
      user.uid,
      scans.map((s) => s.id)
    );
  }

  async function handleDeleteEntry(id: string) {
    if (!user) return;
    await deleteScanRecord(user.uid, id);
  }

  async function handleLogout() {
    await signOut(auth);
  }

  async function handleResendVerification() {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      setVerificationSent(true);
    } catch {
      // Ignore rate limit errors
    }
  }

  function handleNavigate(section: NavSection) {
    if (section === "Admin Console" && !isAdmin) return;
    setActive(section);
    setMobileNavOpen(false);
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#030816] text-slate-300">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-500/15 text-sky-300">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm text-slate-400">Initializing CyberShield AI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (profile?.status === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#030816] px-4 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#071124]/90 p-7 text-center backdrop-blur-md">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-semibold text-white">Account Suspended</h1>
          <p className="mt-2 text-sm text-slate-300">
            Your CyberShield account ({user.email}) has been suspended by an administrator.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const navItems = isAdmin
    ? [...BASE_NAV_ITEMS, { id: "Admin Console" as NavSection, label: "ADMIN" }]
    : BASE_NAV_ITEMS;

  const timeFormatted = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const dateFormatted = now.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });

  return (
    <div className="relative flex min-h-screen flex-col bg-[#030816] text-slate-100">
      {/* Subtle Ambient Command-Center Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.12),transparent_58%)]"
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 border-b border-[#19325e]/90 bg-[#040b1c]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleNavigate("Dashboard")}
            className="flex items-center gap-3 rounded-lg text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <div className="relative flex h-10 w-10 items-center justify-center">
              <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
                <polygon
                  points="20,2 36,11 36,29 20,38 4,29 4,11"
                  fill="#071633"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                />
              </svg>
              <span className="absolute font-mono text-xs font-bold text-sky-300">
                AI
              </span>
            </div>
            <div>
              <div className="font-[var(--font-display)] text-base font-bold tracking-tight text-white leading-tight whitespace-nowrap">
                CyberShield AI
              </div>
              <div className="text-[10px] text-slate-400 whitespace-nowrap">
                Real-Time Threat Intelligence
              </div>
            </div>
          </button>

          {/* Center Horizontal Nav Tabs */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1.5 lg:flex"
          >
            {navItems.map((item) => {
              const isActive = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative rounded-md px-4 py-2 text-xs font-semibold tracking-wider transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isActive
                      ? "border-b-2 border-sky-400 bg-gradient-to-b from-[#0b234d] to-[#0a1d40] text-white shadow-[0_6px_18px_-6px_rgba(56,189,248,0.85)]"
                      : "text-slate-400 hover:bg-sky-500/5 hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right User + Live Clock + Mobile Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <span
              className="hidden max-w-44 truncate text-xs text-slate-300 xl:inline"
              title={user.email || ""}
            >
              {user.email}
            </span>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign Out"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[#1d396b] bg-[#08152e] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Sign Out</span>
            </button>

            <div className="hidden text-right sm:block border-l border-[#19325e] pl-3">
              <div className="font-mono text-xs font-semibold tabular-nums text-slate-100 leading-tight">
                {timeFormatted}
              </div>
              <div className="font-mono text-[10px] tabular-nums text-slate-400">
                {dateFormatted}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileNavOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1d396b] bg-[#08152e] text-slate-200 hover:border-sky-400/50 lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="grid grid-cols-2 gap-2 border-t border-[#19325e] bg-[#040b1c] p-3 lg:hidden"
          >
            {navItems.map((item) => {
              const isActive = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`min-h-10 rounded-lg px-3 py-2 text-left text-xs font-semibold tracking-wider transition-colors whitespace-nowrap ${
                    isActive
                      ? "border border-sky-400/50 bg-sky-500/15 text-white"
                      : "border border-[#15284c] bg-[#071124] text-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {!user.emailVerified && (
        <div className="relative z-10 border-b border-amber-500/30 bg-amber-950/35 px-4 py-2 text-xs text-amber-200 sm:px-6">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <span>
              Please verify your email address ({user.email}) via the link sent to your inbox.
            </span>
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              disabled={verificationSent}
              className="font-semibold text-amber-100 underline hover:text-white disabled:no-underline disabled:opacity-60"
            >
              {verificationSent ? "Verification email sent" : "Resend verification email"}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`relative z-10 mx-auto w-full flex-1 px-4 py-5 sm:px-6 ${
          active === "Dashboard" ? "max-w-[1600px]" : "max-w-6xl py-8"
        }`}
      >
        {active === "Dashboard" && (
          <DashboardView
            scans={scans}
            userEmail={user.email}
            onNavigate={handleNavigate}
          />
        )}
        {active === "Message Scanner" && (
          <MessageScannerView
            userId={user.uid}
            userEmail={user.email}
            onRecordScan={(type, input, result) =>
              handleRecordScan(type, input, result)
            }
          />
        )}
        {active === "URL Scanner" && (
          <UrlScannerView
            userId={user.uid}
            userEmail={user.email}
            onRecordScan={(type, input, result) =>
              handleRecordScan(type, input, result)
            }
          />
        )}
        {active === "APK Scanner" && (
          <ApkScannerView
            userId={user.uid}
            userEmail={user.email}
            onRecordScan={(type, input, result, fileHash) =>
              handleRecordScan(type, input, result, fileHash)
            }
          />
        )}
        {active === "Scan History" && (
          <HistoryView
            scans={scans}
            userEmail={user.email}
            onClearHistory={handleClearHistory}
            onDeleteEntry={handleDeleteEntry}
          />
        )}
        {active === "Awareness" && <AwarenessView />}
        {active === "Admin Console" && isAdmin && (
          <AdminDashboardView currentUserId={user.uid} />
        )}
      </main>

      <footer className="relative z-10 border-t border-[#15284c]/80 px-4 py-4 text-center text-xs text-slate-500 sm:px-6">
        CyberShield AI Threat Intelligence · Heuristic and AI assessments support cybersecurity awareness and are not definitive verdicts.
      </footer>
    </div>
  );
}
