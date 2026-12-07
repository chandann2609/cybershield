import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ScanTelemetryEntry, UserProfile } from "../types/scanner";
import {
  fetchAdminTelemetry,
  fetchAdminUsers,
  updateUserRoleOrStatus,
} from "../utils/firestoreService";

interface AdminDashboardViewProps {
  currentUserId: string;
}

export function AdminDashboardView({ currentUserId }: AdminDashboardViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [telemetry, setTelemetry] = useState<ScanTelemetryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [userRows, telRows] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminTelemetry(),
      ]);
      setUsers(userRows);
      setTelemetry(telRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to load administrator data. Verify your admin permissions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const stats = useMemo(() => {
    const totalUsers = users.length;
    const totalScans = telemetry.length;
    const highRisk = telemetry.filter((t) => t.level === "HIGH RISK").length;
    const suspicious = telemetry.filter((t) => t.level === "SUSPICIOUS").length;
    const digitalArrestCount = telemetry.filter((t) => t.digitalArrest).length;
    const threatRate =
      totalScans > 0 ? Math.round(((highRisk + suspicious) / totalScans) * 100) : 0;

    return {
      totalUsers,
      totalScans,
      highRisk,
      suspicious,
      digitalArrestCount,
      threatRate,
    };
  }, [users, telemetry]);

  const scanTypeChart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of telemetry) {
      counts.set(entry.type, (counts.get(entry.type) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([type, count]) => ({
      type,
      count,
    }));
  }, [telemetry]);

  async function handleToggleRole(user: UserProfile) {
    if (user.uid === currentUserId) return;
    setUpdatingUid(user.uid);
    setErrorMsg(null);
    try {
      const nextRole = user.role === "admin" ? "user" : "admin";
      await updateUserRoleOrStatus(user, currentUserId, { role: nextRole });
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, role: nextRole } : u))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update user role."
      );
    } finally {
      setUpdatingUid(null);
    }
  }

  async function handleToggleStatus(user: UserProfile) {
    if (user.uid === currentUserId) return;
    setUpdatingUid(user.uid);
    setErrorMsg(null);
    try {
      const nextStatus = user.status === "active" ? "suspended" : "active";
      await updateUserRoleOrStatus(user, currentUserId, { status: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, status: nextStatus } : u))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update user status."
      );
    } finally {
      setUpdatingUid(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Administrator Console
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Platform-wide anonymized threat telemetry and user role governance. Private user scan text remains isolated and inaccessible.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAdminData()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-400/30 bg-[#172042] px-4 py-2 text-xs font-medium text-indigo-100 transition-colors hover:bg-[#1e2954] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/35 p-4 text-xs leading-relaxed text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Platform KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-[#6ea8ff]" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-slate-50">
            {stats.totalUsers}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-5 backdrop-blur-md">
          <p className="text-xs font-medium text-slate-400">Platform Scans</p>
          <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-slate-50">
            {stats.totalScans}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-5 backdrop-blur-md">
          <p className="text-xs font-medium text-slate-400">High Risk Threats</p>
          <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-rose-400">
            {stats.highRisk}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-5 backdrop-blur-md">
          <p className="text-xs font-medium text-slate-400">Digital Arrest Alerts</p>
          <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-amber-400">
            {stats.digitalArrestCount}
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-5 backdrop-blur-md lg:col-span-1">
          <p className="text-xs font-medium text-slate-400">Platform Threat Rate</p>
          <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-indigo-300">
            {stats.threatRate}%
          </p>
        </div>
      </section>

      {/* Platform Scan Type Breakdown */}
      <section className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md">
        <h2 className="text-base font-semibold text-slate-100">
          Platform Scans by Module
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Anonymized telemetry distribution across scanner types
        </p>

        <div className="mt-4 h-56 w-full">
          {scanTypeChart.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-800 text-sm text-slate-500">
              No platform telemetry recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scanTypeChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2949" />
                <XAxis dataKey="type" stroke="#7888b2" fontSize={12} />
                <YAxis stroke="#7888b2" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0e142b",
                    border: "1px solid #344064",
                    borderRadius: "10px",
                    color: "#eef1ff",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Scans" fill="#258bfa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* User Management Table */}
      <section className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-indigo-400/15 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-100">
            User Management
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {users.length} accounts
          </span>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-center text-sm text-slate-400">
            Loading user directory...
          </div>
        ) : users.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-400">
            No registered user profiles found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-indigo-400/15 text-xs font-medium text-slate-400">
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Scans</th>
                  <th className="px-6 py-3 text-right">High Risk</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-400/15">
                {users.map((u) => {
                  const isSelf = u.uid === currentUserId;
                  const isBusy = updatingUid === u.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-800/30">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-100">
                          {u.displayName}
                        </div>
                        <div className="text-xs text-slate-400">{u.email}</div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-xs font-semibold text-indigo-300">
                        {u.role === "admin" ? "Administrator" : "Standard User"}
                      </td>
                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-xs font-semibold ${
                          u.status === "active" ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {u.status === "active" ? "Active" : "Suspended"}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono text-xs tabular-nums text-slate-200">
                        {u.scanCount}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono text-xs tabular-nums text-rose-400">
                        {u.highRiskCount}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-500">Current session</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleRole(u)}
                              className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-[#172042] px-2.5 py-1.5 text-xs font-medium text-indigo-100 transition-colors hover:bg-[#1e2954] disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{u.role === "admin" ? "Demote" : "Make Admin"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleStatus(u)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
                            >
                              {u.status === "active" ? (
                                <>
                                  <UserX className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                                  <span>Suspend</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
