import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AssessmentResult } from "../types/scanner";
import { getRiskTone } from "../utils/scanners";

interface ResultPanelProps {
  data: AssessmentResult | null;
  onDownloadPdf?: () => void;
}

export function ResultPanel({ data, onDownloadPdf }: ResultPanelProps) {
  if (!data) return null;

  const tone = getRiskTone(data.level);
  const StatusIcon =
    data.level === "LOW RISK"
      ? CheckCircle2
      : data.level === "SUSPICIOUS"
        ? AlertTriangle
        : ShieldAlert;

  return (
    <section
      aria-label="Security assessment"
      className="mt-6 rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
            <span>Security Assessment</span>
            {data.threatType && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-300">{data.threatType}</span>
              </>
            )}
          </div>
          <div className={`mt-1.5 flex items-center gap-2 text-2xl font-semibold ${tone.text}`}>
            <StatusIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{data.level}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {onDownloadPdf && (
            <button
              type="button"
              onClick={onDownloadPdf}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-400/30 bg-[#172042] px-3.5 py-2 text-xs font-medium text-indigo-100 transition-colors hover:bg-[#1f2b57] whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 text-[#6ea8ff]" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
          )}

          <div className="text-right">
            <p className="text-xs font-medium text-slate-400">Risk Score</p>
            <p className={`mt-0.5 font-mono text-3xl font-semibold tabular-nums ${tone.text}`}>
              {data.score}
              <span className="text-base font-normal text-slate-500">/100</span>
            </p>
          </div>
        </div>
      </div>

      <div
        className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90"
        role="progressbar"
        aria-valuenow={data.score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Risk score meter"
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${tone.bar}`}
          style={{ width: `${data.score}%` }}
        />
      </div>

      {data.explanation && (
        <div className="mt-6 border-t border-indigo-400/15 pt-5">
          <h3 className="text-sm font-semibold text-slate-100">AI Analysis</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {data.explanation}
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-indigo-400/15 pt-5">
        <h3 className="text-sm font-semibold text-slate-100">
          Detected indicators
        </h3>

        {data.reasons.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {data.reasons.map((reason) => (
              <li
                key={reason}
                className="flex items-start gap-2.5 text-sm text-slate-300"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                  aria-hidden="true"
                />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-sm text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>No specific threat indicators were flagged.</span>
          </p>
        )}
      </div>

      {data.recommendations && data.recommendations.length > 0 && (
        <div className="mt-6 border-t border-indigo-400/15 pt-5">
          <h3 className="text-sm font-semibold text-slate-100">
            Recommended Actions
          </h3>
          <ul className="mt-3 space-y-2">
            {data.recommendations.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-emerald-300"
              >
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.vtReport && (
        <div className="mt-6 border-t border-indigo-400/15 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              VirusTotal Threat Intelligence
            </h3>
            <span className="font-mono text-xs text-indigo-300">
              {data.vtReport.risk} · Reputation {data.vtReport.reputation}
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#0b1022] px-3 py-2.5">
              <dt className="text-xs text-slate-400">Malicious</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-rose-400">
                {data.vtReport.stats.malicious}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0b1022] px-3 py-2.5">
              <dt className="text-xs text-slate-400">Suspicious</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-400">
                {data.vtReport.stats.suspicious}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0b1022] px-3 py-2.5">
              <dt className="text-xs text-slate-400">Harmless</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {data.vtReport.stats.harmless}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0b1022] px-3 py-2.5">
              <dt className="text-xs text-slate-400">Total Engines</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-100">
                {data.vtReport.stats.total}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <p className="mt-5 border-t border-indigo-400/15 pt-4 text-xs text-slate-400">
        This assessment supports cybersecurity awareness and is not a definitive guarantee that content is safe or malicious.
      </p>
    </section>
  );
}
