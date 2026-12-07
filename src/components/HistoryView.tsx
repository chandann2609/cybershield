import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Download, Search, Trash2 } from "lucide-react";
import type { ScanKind, ScanRecord } from "../types/scanner";
import { downloadScanReportPdf } from "../utils/pdfReport";
import { getRiskTone } from "../utils/scanners";

interface HistoryViewProps {
  scans: ScanRecord[];
  userEmail?: string | null;
  onClearHistory: () => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

type RiskFilter = "ALL" | "HIGH RISK" | "SUSPICIOUS" | "LOW RISK";
type TypeFilter = "ALL" | ScanKind;

export function HistoryView({
  scans,
  userEmail,
  onClearHistory,
  onDeleteEntry,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyClear, setBusyClear] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scans.filter((item) => {
      const matchesRisk =
        riskFilter === "ALL" ? true : item.level === riskFilter;
      const matchesType =
        typeFilter === "ALL" ? true : item.type === typeFilter;
      const matchesQuery =
        !q ||
        item.inputSummary.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.threatType.toLowerCase().includes(q);
      return matchesRisk && matchesType && matchesQuery;
    });
  }, [scans, query, riskFilter, typeFilter]);

  async function handleClear() {
    setBusyClear(true);
    try {
      await onClearHistory();
    } finally {
      setBusyClear(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Scan History &amp; Threat Reports
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Private Cloud Firestore log of your scans. Inspect detailed AI reports or export PDF summaries.
          </p>
        </div>

        {scans.length > 0 && (
          <button
            type="button"
            disabled={busyClear}
            onClick={handleClear}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/35 px-4 py-2 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-950/60 hover:text-rose-200 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{busyClear ? "Clearing..." : "Clear History"}</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-60 flex-1 lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scans or threat types..."
            aria-label="Filter scan history"
            className="w-full rounded-lg border border-slate-800 bg-[#11172d] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#258bfa] focus:outline-none focus:ring-2 focus:ring-[#258bfa]/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1022] p-1"
            role="group"
            aria-label="Filter by scan type"
          >
            {(
              [
                ["ALL", "All Types"],
                ["AI Message Scan", "AI Message"],
                ["Message scan", "Heuristic"],
                ["URL scan", "URL"],
                ["APK scan", "APK"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTypeFilter(value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === value
                    ? "bg-gradient-to-r from-[#7546ed] to-[#258bfa] text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1022] p-1"
            role="group"
            aria-label="Filter by risk level"
          >
            {(
              [
                ["ALL", "All Risks"],
                ["HIGH RISK", "High"],
                ["SUSPICIOUS", "Suspicious"],
                ["LOW RISK", "Low"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setRiskFilter(value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  riskFilter === value
                    ? "bg-gradient-to-r from-[#7546ed] to-[#258bfa] text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scan List */}
      <section className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 backdrop-blur-md">
        {scans.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-400">
              No scan records stored in your Firestore account yet.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-400">
              No scan records match your current search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-indigo-400/15">
            {filtered.map((item) => {
              const tone = getRiskTone(item.level);
              const isExpanded = expandedId === item.id;
              return (
                <div key={item.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-slate-100">
                          {item.type}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-indigo-300">{item.threatType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.dateLabel}</span>
                      </div>
                      <p className="mt-1.5 break-words text-sm text-slate-300">
                        {item.inputSummary}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="mr-2 text-right">
                        <div className={`text-xs font-semibold ${tone.text}`}>
                          {item.level}
                        </div>
                        <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                          {item.score}/100
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => downloadScanReportPdf(item, userEmail)}
                        aria-label={`Download PDF report for ${item.type}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-indigo-400/25 bg-[#172042] px-3 py-1.5 text-xs font-medium text-indigo-100 transition-colors hover:bg-[#1e2954] whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5 text-[#6ea8ff]" aria-hidden="true" />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.id)
                        }
                        aria-expanded={isExpanded}
                        aria-label="Toggle full threat report details"
                        className="rounded-lg border border-slate-800 bg-[#0b1022] p-2 text-slate-300 transition-colors hover:text-white"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteEntry(item.id)}
                        aria-label={`Delete scan record from ${item.dateLabel}`}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 space-y-4 border-t border-indigo-400/15 pt-4 text-sm">
                      {item.explanation && (
                        <div>
                          <h3 className="text-xs font-semibold text-slate-300">
                            Threat Explanation
                          </h3>
                          <p className="mt-1 leading-relaxed text-slate-300">
                            {item.explanation}
                          </p>
                        </div>
                      )}

                      {item.indicators.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-slate-300">
                            Detected Indicators
                          </h3>
                          <ul className="mt-1 space-y-1 text-slate-300">
                            {item.indicators.map((ind) => (
                              <li key={ind}>• {ind}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {item.recommendations.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-slate-300">
                            Recommended Safety Actions
                          </h3>
                          <ul className="mt-1 space-y-1 text-emerald-300">
                            {item.recommendations.map((rec) => (
                              <li key={rec}>✓ {rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {item.fileHash && (
                        <div>
                          <h3 className="text-xs font-semibold text-slate-300">
                            SHA-256 Digest
                          </h3>
                          <p className="mt-1 break-all font-mono text-xs text-slate-400">
                            {item.fileHash}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
