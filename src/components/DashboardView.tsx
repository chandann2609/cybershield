import { useMemo, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Database,
  FileArchive,
  Globe,
  Link2,
  MailWarning,
  PhoneCall,
  Radar,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { NavSection, ScanRecord } from "../types/scanner";
import { downloadScanReportPdf } from "../utils/pdfReport";
import { GlobalThreatVisual, NeuralEngineGraphic } from "./CyberCenterpiece";

interface DashboardViewProps {
  scans: ScanRecord[];
  userEmail?: string | null;
  onNavigate: (section: NavSection) => void;
}

type MapFilter = "ALL" | "MESSAGE" | "URL" | "APK";
type TrendRange = "daily" | "weekly" | "monthly";

function formatDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function formatWeekKey(ms: number): string {
  const d = new Date(ms);
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  return `Wk ${start.getMonth() + 1}/${start.getDate()}`;
}

function formatMonthKey(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleString("en-US", { month: "short", year: "2-digit" });
}

function severityTagStyle(level: ScanRecord["level"]): {
  label: string;
  classes: string;
} {
  if (level === "HIGH RISK" || level === "INVALID URL" || level === "SCAN FAILED") {
    return {
      label: "HIGH",
      classes: "border-rose-500/60 bg-rose-950/60 text-rose-300",
    };
  }
  if (level === "SUSPICIOUS") {
    return {
      label: "MEDIUM",
      classes: "border-amber-500/60 bg-amber-950/60 text-amber-300",
    };
  }
  return {
    label: "LOW",
    classes: "border-emerald-500/60 bg-emerald-950/60 text-emerald-300",
  };
}

export function DashboardView({
  scans,
  userEmail,
  onNavigate,
}: DashboardViewProps) {
  const [mapFilter, setMapFilter] = useState<MapFilter>("ALL");
  const [trendRange, setTrendRange] = useState<TrendRange>("daily");

  const filteredScans = useMemo(() => {
    if (mapFilter === "ALL") return scans;
    if (mapFilter === "MESSAGE") {
      return scans.filter(
        (s) => s.type === "AI Message Scan" || s.type === "Message scan"
      );
    }
    if (mapFilter === "URL") {
      return scans.filter((s) => s.type === "URL scan");
    }
    return scans.filter((s) => s.type === "APK scan");
  }, [scans, mapFilter]);

  const metrics = useMemo(() => {
    const total = scans.length;
    const high = scans.filter((s) => s.level === "HIGH RISK").length;
    const suspicious = scans.filter((s) => s.level === "SUSPICIOUS").length;
    const low = scans.filter((s) => s.level === "LOW RISK").length;
    const digitalArrest = scans.filter((s) => s.digitalArrest).length;
    const threatPercent =
      total > 0 ? Math.round(((high + suspicious) / total) * 100) : 0;
    const highShare = total > 0 ? ((high / total) * 100).toFixed(1) : "0.0";
    const medShare = total > 0 ? ((suspicious / total) * 100).toFixed(1) : "0.0";
    const lowShare = total > 0 ? ((low / total) * 100).toFixed(1) : "0.0";

    return {
      total,
      high,
      suspicious,
      low,
      digitalArrest,
      threatPercent,
      highShare,
      medShare,
      lowShare,
    };
  }, [scans]);

  const filteredMetrics = useMemo(() => {
    const total = filteredScans.length;
    const high = filteredScans.filter((s) => s.level === "HIGH RISK").length;
    const suspicious = filteredScans.filter((s) => s.level === "SUSPICIOUS").length;
    return { total, high, suspicious };
  }, [filteredScans]);

  const trendSeries = useMemo(() => {
    if (scans.length === 0) return [];
    const grouped = new Map<
      string,
      { label: string; scans: number; threats: number; ts: number }
    >();

    for (const item of scans) {
      const key =
        trendRange === "daily"
          ? formatDayKey(item.createdAtMs)
          : trendRange === "weekly"
            ? formatWeekKey(item.createdAtMs)
            : formatMonthKey(item.createdAtMs);
      const bucket = grouped.get(key) ?? {
        label: key,
        scans: 0,
        threats: 0,
        ts: item.createdAtMs,
      };
      bucket.scans += 1;
      if (item.level === "HIGH RISK" || item.level === "SUSPICIOUS") {
        bucket.threats += 1;
      }
      if (item.createdAtMs < bucket.ts) {
        bucket.ts = item.createdAtMs;
      }
      grouped.set(key, bucket);
    }

    return Array.from(grouped.values()).sort((a, b) => a.ts - b.ts);
  }, [scans, trendRange]);

  const severityPie = useMemo(() => {
    return [
      { name: "Digital Arrest", value: metrics.digitalArrest, color: "#ef4444" },
      { name: "High Risk", value: Math.max(0, metrics.high - metrics.digitalArrest), color: "#f97316" },
      { name: "Suspicious", value: metrics.suspicious, color: "#f59e0b" },
      { name: "Low Risk", value: metrics.low, color: "#10b981" },
    ].filter((i) => i.value > 0);
  }, [metrics]);

  const attackVectors = useMemo(() => {
    if (scans.length === 0) return [];
    const counts = new Map<string, number>();
    for (const s of scans) {
      const cat = s.threatType || s.type;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const palette = ["#ef4444", "#f97316", "#f59e0b", "#38bdf8", "#10b981"];
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count], idx) => ({
        name,
        count,
        percent: Math.round((count / scans.length) * 1000) / 10,
        color: palette[idx % palette.length],
      }));
  }, [scans]);

  const moduleBreakdown = useMemo(() => {
    const buildSpark = (items: ScanRecord[]) =>
      items
        .slice(0, 10)
        .reverse()
        .map((s, idx) => ({ idx, score: Math.max(10, s.score) }));

    const msgScans = scans.filter(
      (s) => s.type === "AI Message Scan" || s.type === "Message scan"
    );
    const urlScans = scans.filter((s) => s.type === "URL scan");
    const apkScans = scans.filter((s) => s.type === "APK scan");

    return [
      {
        title: "MESSAGE SCANNER",
        subtitle: "Security Status",
        label: "AI & Heuristic",
        target: "Message Scanner" as NavSection,
        icon: MailWarning,
        total: msgScans.length,
        flagged: msgScans.filter(
          (s) => s.level === "HIGH RISK" || s.level === "SUSPICIOUS"
        ).length,
        spark: buildSpark(msgScans),
      },
      {
        title: "URL INTELLIGENCE",
        subtitle: "Security Status",
        label: "VirusTotal",
        target: "URL Scanner" as NavSection,
        icon: Link2,
        total: urlScans.length,
        flagged: urlScans.filter(
          (s) => s.level === "HIGH RISK" || s.level === "SUSPICIOUS"
        ).length,
        spark: buildSpark(urlScans),
      },
      {
        title: "APK INSPECTION",
        subtitle: "Security Status",
        label: "SHA-256",
        target: "APK Scanner" as NavSection,
        icon: FileArchive,
        total: apkScans.length,
        flagged: apkScans.filter(
          (s) => s.level === "HIGH RISK" || s.level === "SUSPICIOUS"
        ).length,
        spark: buildSpark(apkScans),
      },
    ];
  }, [scans]);

  const feedItems = scans.slice(0, 5);

  return (
    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-12">
      {/* LEFT COLUMN */}
      <div className="flex flex-col gap-3.5 xl:col-span-3">
        {/* THREAT OVERVIEW */}
        <section className="rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-white">
                THREAT OVERVIEW
              </h2>
              <p className="text-[11px] text-slate-400">Real-time Summary</p>
            </div>
            <div
              className="flex items-center gap-0.5 rounded border border-[#1c3d73] bg-[#030816] p-0.5"
              role="group"
              aria-label="Trend interval"
            >
              {(["daily", "weekly", "monthly"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTrendRange(r)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                    trendRange === r
                      ? "bg-sky-500/25 text-sky-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {r[0].toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 h-20 w-full">
            {trendSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded border border-dashed border-[#17305c] text-[11px] text-slate-500">
                No scan timeline yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendSeries}
                  margin={{ top: 4, right: 2, left: -28, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="overviewCrimson" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#10254a" strokeDasharray="2 3" vertical={false} />
                  <XAxis dataKey="label" hide />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#061022",
                      border: "1px solid #1c3d73",
                      borderRadius: "8px",
                      fontSize: "11px",
                      color: "#e2e8f0",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="scans"
                    name="Total Scans"
                    stroke="#38bdf8"
                    strokeWidth={1.4}
                    fill="transparent"
                  />
                  <Area
                    type="monotone"
                    dataKey="threats"
                    name="Flagged Threats"
                    stroke="#ef4444"
                    strokeWidth={2}
                    fill="url(#overviewCrimson)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <dl className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[#142a52] pt-3 text-center">
            <div>
              <dt className="text-[9px] font-medium tracking-wide text-slate-400">
                TOTAL SCANS
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {metrics.total}
              </dd>
              <dd className="mt-0.5 font-mono text-[10px] tabular-nums text-sky-400">
                100%
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-medium tracking-wide text-slate-400">
                HIGH
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {metrics.high}
              </dd>
              <dd className="mt-0.5 font-mono text-[10px] tabular-nums text-rose-400">
                {metrics.highShare}%
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-medium tracking-wide text-slate-400">
                MEDIUM
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {metrics.suspicious}
              </dd>
              <dd className="mt-0.5 font-mono text-[10px] tabular-nums text-amber-400">
                {metrics.medShare}%
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-medium tracking-wide text-slate-400">
                LOW
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {metrics.low}
              </dd>
              <dd className="mt-0.5 font-mono text-[10px] tabular-nums text-emerald-400">
                {metrics.lowShare}%
              </dd>
            </div>
          </dl>
        </section>

        {/* ACTIVE THREATS BY SEVERITY */}
        <section className="rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-white">
                ACTIVE THREATS
              </h2>
              <p className="text-[11px] text-slate-400">By Severity</p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>

          <div className="mt-3 flex items-center gap-4">
            <div className="relative h-28 w-28 shrink-0">
              {severityPie.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-full border-4 border-[#132952] text-center">
                  <div>
                    <p className="font-mono text-lg font-bold tabular-nums text-white">
                      0
                    </p>
                    <p className="text-[9px] tracking-wider text-slate-400">TOTAL</p>
                  </div>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={severityPie}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={50}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {severityPie.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-base font-bold tabular-nums text-white">
                      {metrics.total}
                    </span>
                    <span className="text-[9px] tracking-wider text-slate-400">TOTAL</span>
                  </div>
                </>
              )}
            </div>

            <dl className="flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
                  <span>Digital Arrest</span>
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-white">
                  {metrics.digitalArrest}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-orange-500" aria-hidden="true" />
                  <span>High Risk</span>
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-white">
                  {metrics.high}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                  <span>Medium</span>
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-white">
                  {metrics.suspicious}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Low</span>
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-white">
                  {metrics.low}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* THREAT ACTIVITY FEED */}
        <section className="flex flex-1 flex-col rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#142a52] pb-2.5">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-white">
                THREAT ACTIVITY FEED
              </h2>
              <p className="text-[11px] text-slate-400">Live Updates</p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>

          {feedItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <p className="text-xs text-slate-400">
                No scan events recorded yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("Message Scanner")}
                className="mt-3 rounded border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25"
              >
                Analyze First Message
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#112447]">
              {feedItems.map((item) => {
                const tag = severityTagStyle(item.level);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => downloadScanReportPdf(item, userEmail)}
                      title="Click to download PDF Threat Report"
                      className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left transition-colors hover:bg-sky-500/5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`w-14 shrink-0 rounded border py-0.5 text-center text-[9px] font-bold tracking-wider ${tag.classes}`}
                        >
                          {tag.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-100">
                            {item.threatType}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">
                            {item.inputSummary}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-slate-400 shrink-0">
                        {new Date(item.createdAtMs).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                          hour12: false,
                        })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* CENTER COLUMN: GLOBAL THREAT MAP + SHIELD CORE + 3-CARD BOTTOM STRIP */}
      <div className="flex flex-col justify-between gap-3.5 xl:col-span-6">
        <section className="flex flex-1 flex-col justify-between rounded-xl border border-[#1a3a70] bg-gradient-to-b from-[#061229]/95 via-[#050f23]/95 to-[#040a18]/95 p-4 shadow-[0_0_32px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(56,189,248,0.2)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-white">
                GLOBAL THREAT MAP
              </h2>
              <p className="text-[11px] text-slate-400">
                Interactive 3D Attack Visualization
              </p>
            </div>

            <div>
              <label htmlFor="threat-map-filter" className="sr-only">
                Filter threat visualization
              </label>
              <select
                id="threat-map-filter"
                value={mapFilter}
                onChange={(e) => setMapFilter(e.target.value as MapFilter)}
                className="rounded-md border border-[#1d3b70] bg-[#081633] px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
              >
                <option value="ALL">All Threats</option>
                <option value="MESSAGE">Message &amp; AI Scans</option>
                <option value="URL">URL Scans</option>
                <option value="APK">APK Scans</option>
              </select>
            </div>
          </div>

          <GlobalThreatVisual
            totalScans={filteredMetrics.total}
            highRiskCount={filteredMetrics.high}
            suspiciousCount={filteredMetrics.suspicious}
            filterLabel={mapFilter}
          />

          {/* 3-Card Bottom Strip matching ENDPOINTS / CLOUD SYSTEMS / NETWORK */}
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {moduleBreakdown.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.title}
                  type="button"
                  onClick={() => onNavigate(mod.target)}
                  className="group flex flex-col justify-between rounded-xl border border-[#1a3a70] bg-[#061228]/95 p-3.5 text-left shadow-[inset_0_1px_0_rgba(56,189,248,0.14)] transition-all hover:border-sky-400/65 hover:bg-[#091b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold tracking-wider text-white">
                        {mod.title}
                      </p>
                      <p className="text-[10px] text-slate-400">{mod.subtitle}</p>
                    </div>
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 items-center gap-2">
                    <div className="flex flex-col items-center text-center">
                      <Icon className="h-6 w-6 text-sky-400" strokeWidth={1.6} aria-hidden="true" />
                      <span className="mt-1 text-[10px] text-slate-400">
                        {mod.label}
                      </span>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold text-emerald-400">
                        Protected
                      </p>
                      <p className="font-mono text-2xl font-bold leading-tight tabular-nums text-white">
                        {mod.total}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        At Risk{" "}
                        <span className="font-mono font-bold text-rose-400">
                          {mod.flagged}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 h-8 w-full">
                    {mod.spark.length === 0 ? (
                      <div className="h-full w-full border-b border-[#163161]" />
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={mod.spark}>
                          <Area
                            type="monotone"
                            dataKey="score"
                            stroke="#38bdf8"
                            strokeWidth={1.6}
                            fill="#0ea5e9"
                            fillOpacity={0.22}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN */}
      <div className="flex flex-col gap-3.5 xl:col-span-3">
        {/* THREAT DETECTION ENGINE */}
        <section className="rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div>
            <h2 className="text-xs font-bold tracking-wider text-white">
              THREAT DETECTION ENGINE
            </h2>
            <p className="text-[11px] text-slate-400">AI-Powered Analysis</p>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <NeuralEngineGraphic />
            <div className="min-w-0 flex-1 space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-[#081736]">
                  <Brain className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-100">Behavior Analysis</p>
                  <p className="truncate text-[10px] text-sky-300/75">Gemini AI Ready</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-[#081736]">
                  <Radar className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-100">Anomaly Detection</p>
                  <p className="truncate text-[10px] text-sky-300/75">Heuristic Patterns</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-[#081736]">
                  <Globe className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-100">URL Reputation</p>
                  <p className="truncate text-[10px] text-sky-300/75">VirusTotal API v3</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-[#081736]">
                  <Database className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-100">Hash Correlation</p>
                  <p className="truncate text-[10px] text-sky-300/75">SHA-256 &amp; Firestore</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Threat Detection Rate</span>
              <span className="font-mono font-semibold tabular-nums text-sky-300">
                {metrics.threatPercent}%
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#0d1c3a]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0284c7] via-[#258bfa] to-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.6)] transition-all duration-300"
                style={{
                  width: `${Math.max(metrics.threatPercent, metrics.total > 0 ? 6 : 0)}%`,
                }}
              />
            </div>
          </div>
        </section>

        {/* TOP ATTACK VECTORS */}
        <section className="rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div>
            <h2 className="text-xs font-bold tracking-wider text-white">
              TOP ATTACK VECTORS
            </h2>
            <p className="text-[11px] text-slate-400">By Percentage</p>
          </div>

          {attackVectors.length === 0 ? (
            <p className="py-7 text-center text-xs text-slate-500">
              Attack vector percentages populate from your Firestore scans.
            </p>
          ) : (
            <ul className="mt-3.5 space-y-2.5">
              {attackVectors.map((vec) => (
                <li
                  key={vec.name}
                  className="grid grid-cols-12 items-center gap-2 text-xs"
                >
                  <span className="col-span-5 truncate text-slate-300">
                    {vec.name}
                  </span>
                  <div className="col-span-5 h-2 overflow-hidden rounded-full bg-[#0d1c3a]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${vec.percent}%`,
                        backgroundColor: vec.color,
                      }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-mono font-semibold tabular-nums text-slate-200">
                    {vec.percent}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* SECURITY COMPLIANCE / PROTECTION LAYERS */}
        <section className="flex flex-1 flex-col justify-between rounded-xl border border-[#1a3a70] bg-[#061022]/90 p-4 shadow-[0_0_24px_rgba(8,47,104,0.3),inset_0_1px_0_rgba(56,189,248,0.16)] backdrop-blur-md">
          <div>
            <h2 className="text-xs font-bold tracking-wider text-white">
              PROTECTION STATUS
            </h2>
            <p className="text-[11px] text-slate-400">
              Security Intelligence Coverage
            </p>
          </div>

          <div className="my-3.5 grid grid-cols-4 gap-2 text-center">
            {[
              {
                label: "Gemini AI",
                sub: "Active",
                icon: Brain,
                ring: "border-emerald-400/80 text-emerald-300",
                target: "Message Scanner" as NavSection,
              },
              {
                label: "VirusTotal",
                sub: "API v3",
                icon: Globe,
                ring: "border-emerald-400/80 text-emerald-300",
                target: "URL Scanner" as NavSection,
              },
              {
                label: "SHA-256",
                sub: "Verified",
                icon: ShieldCheck,
                ring: "border-sky-400/80 text-sky-300",
                target: "APK Scanner" as NavSection,
              },
              {
                label: "Helpline",
                sub: "1930",
                icon: PhoneCall,
                ring: "border-sky-400/80 text-sky-300",
                target: "Awareness" as NavSection,
              },
            ].map((badge) => {
              const Icon = badge.icon;
              return (
                <button
                  key={badge.label}
                  type="button"
                  onClick={() => onNavigate(badge.target)}
                  className="group flex flex-col items-center"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full border-2 bg-[#040b1c] shadow-[0_0_12px_rgba(16,185,129,0.2)] transition-transform group-hover:scale-105 ${badge.ring}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="mt-1.5 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                    {badge.label}
                  </span>
                  <span className="text-[9px] text-emerald-400 whitespace-nowrap">
                    {badge.sub}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onNavigate("Scan History")}
            className="min-h-9 w-full rounded-md border border-[#1f4482] bg-[#0b1c3d] px-4 py-2 text-xs font-medium text-sky-200 transition-colors hover:border-sky-400/70 hover:bg-[#112854] hover:text-white"
          >
            View Threat Reports
          </button>
        </section>
      </div>
    </div>
  );
}
