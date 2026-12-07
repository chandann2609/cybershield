import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Globe, Link2, RotateCcw } from "lucide-react";
import type { AssessmentResult, ScanKind, ScanRecord } from "../types/scanner";
import { downloadScanReportPdf } from "../utils/pdfReport";
import { assessUrlHeuristic, lookupVirusTotalUrl } from "../utils/scanners";
import { ResultPanel } from "./ResultPanel";

interface UrlScannerViewProps {
  userId: string;
  userEmail?: string | null;
  onRecordScan: (
    type: ScanKind,
    input: string,
    result: AssessmentResult
  ) => Promise<void>;
}

export function UrlScannerView({
  userId,
  userEmail,
  onRecordScan,
}: UrlScannerViewProps) {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [vtError, setVtError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;

    setBusy(true);
    setVtError(null);

    const heuristic = assessUrlHeuristic(trimmed);
    let combinedResult: AssessmentResult = { ...heuristic };

    if (heuristic.level !== "INVALID URL") {
      try {
        const normalized = trimmed.startsWith("http")
          ? trimmed
          : `https://${trimmed}`;
        const vtReport = await lookupVirusTotalUrl(normalized);
        let mergedScore = heuristic.score;
        const mergedReasons = [...heuristic.reasons];

        if (vtReport.stats.malicious > 0) {
          mergedScore = Math.max(mergedScore, Math.min(100, 65 + vtReport.stats.malicious * 5));
          mergedReasons.unshift(
            `VirusTotal flagged by ${vtReport.stats.malicious} security engines`
          );
        } else if (vtReport.stats.suspicious > 0) {
          mergedScore = Math.max(mergedScore, 40);
          mergedReasons.unshift(
            `VirusTotal marked suspicious by ${vtReport.stats.suspicious} engines`
          );
        }

        combinedResult = {
          ...heuristic,
          score: mergedScore,
          level:
            mergedScore >= 60
              ? "HIGH RISK"
              : mergedScore >= 30
                ? "SUSPICIOUS"
                : "LOW RISK",
          reasons: [...new Set(mergedReasons)],
          threatType:
            vtReport.stats.malicious > 0
              ? "Malicious URL (VirusTotal)"
              : heuristic.threatType,
          vtReport,
        };
      } catch (err) {
        setVtError(
          err instanceof Error ? err.message : "VirusTotal lookup failed."
        );
      }
    }

    setResult(combinedResult);
    try {
      await onRecordScan("URL scan", trimmed, combinedResult);
    } catch (err) {
      setVtError(
        err instanceof Error ? err.message : "Failed to save scan history."
      );
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadPdf() {
    if (!result) return;
    const tempRecord: ScanRecord = {
      id: `url_${Date.now()}`,
      userId,
      type: "URL scan",
      inputSummary: url.trim().slice(0, 235),
      score: result.score,
      level: result.level,
      threatType: result.threatType || "URL Inspection",
      digitalArrest: false,
      indicators: result.reasons,
      explanation: result.vtReport
        ? `VirusTotal report: ${result.vtReport.stats.malicious} malicious, ${result.vtReport.stats.suspicious} suspicious out of ${result.vtReport.stats.total} engines.`
        : "Structural URL heuristic inspection completed.",
      recommendations: [
        "Verify the domain spelling before entering credentials.",
        "Avoid downloading files from unverified or IP-hosted URLs.",
      ],
      vtRisk: result.vtReport?.risk,
      vtMalicious: result.vtReport?.stats.malicious,
      vtTotal: result.vtReport?.stats.total,
      dateLabel: new Date().toLocaleString(),
      createdAtMs: Date.now(),
    };
    downloadScanReportPdf(tempRecord, userEmail);
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          URL Intelligence &amp; VirusTotal Lookup
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Inspect web links for suspicious URL structures and query VirusTotal reputation reports via the server.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md"
      >
        <label
          htmlFor="url-scanner-input"
          className="block text-sm font-medium text-slate-200"
        >
          Target URL
        </label>

        <div className="relative mt-3">
          <Link2
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id="url-scanner-input"
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={2048}
            placeholder="https://example.com"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1022] py-3 pl-10 pr-4 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#258bfa] focus:outline-none focus:ring-2 focus:ring-[#258bfa]/30"
          />
        </div>

        {vtError && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>VirusTotal lookup note: {vtError}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!url.trim() || busy}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#7546ed] to-[#258bfa] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#258bfa] whitespace-nowrap shrink-0"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Scanning URL..." : "Scan URL & Check VirusTotal"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {(url || result || vtError) && (
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setResult(null);
                setVtError(null);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </form>

      <ResultPanel data={result} onDownloadPdf={result ? handleDownloadPdf : undefined} />
    </div>
  );
}
