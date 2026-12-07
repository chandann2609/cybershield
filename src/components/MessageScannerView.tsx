import { useState } from "react";
import { AlertCircle, ArrowRight, RotateCcw, ShieldAlert, Sparkles } from "lucide-react";
import type { AssessmentResult, ScanKind, ScanRecord } from "../types/scanner";
import { downloadScanReportPdf } from "../utils/pdfReport";
import { analyzeMessageWithAI, assessMessageHeuristic } from "../utils/scanners";
import { ResultPanel } from "./ResultPanel";

interface MessageScannerViewProps {
  userId: string;
  userEmail?: string | null;
  onRecordScan: (
    type: ScanKind,
    input: string,
    result: AssessmentResult
  ) => Promise<void>;
}

export function MessageScannerView({
  userId,
  userEmail,
  onRecordScan,
}: MessageScannerViewProps) {
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [lastScanType, setLastScanType] = useState<ScanKind>("AI Message Scan");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAiAnalyze() {
    const trimmed = message.trim();
    if (!trimmed) return;

    setBusy(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const assessed = await analyzeMessageWithAI(trimmed);
      setResult(assessed);
      setLastScanType("AI Message Scan");
      await onRecordScan("AI Message Scan", trimmed, assessed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to complete AI analysis."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleHeuristicAnalyze() {
    const trimmed = message.trim();
    if (!trimmed) return;

    setBusy(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const assessed = assessMessageHeuristic(trimmed);
      setResult(assessed);
      setLastScanType("Message scan");
      await onRecordScan("Message scan", trimmed, assessed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save scan record."
      );
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadPdf() {
    if (!result) return;
    const tempRecord: ScanRecord = {
      id: `report_${Date.now()}`,
      userId,
      type: lastScanType,
      inputSummary: message.trim().slice(0, 235),
      score: result.score,
      level: result.level,
      threatType: result.threatType || "Message Threat Analysis",
      digitalArrest: Boolean(result.digitalArrest),
      indicators: result.reasons,
      explanation: result.explanation || "",
      recommendations: result.recommendations || [],
      dateLabel: new Date().toLocaleString(),
      createdAtMs: Date.now(),
    };
    downloadScanReportPdf(tempRecord, userEmail);
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Message Threat Analysis
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Analyze suspicious SMS, WhatsApp messages, and emails using Gemini AI threat intelligence or local pattern checks.
        </p>
      </div>

      <section className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="message-scanner-input"
            className="text-sm font-medium text-slate-200"
          >
            Message Content
          </label>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {message.length} / 10000 chars
          </span>
        </div>

        <textarea
          id="message-scanner-input"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={10000}
          placeholder="Paste a suspicious SMS, WhatsApp message, or email to inspect..."
          rows={7}
          className="mt-3 w-full resize-y rounded-xl border border-slate-700 bg-[#0b1022] p-4 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-[#258bfa] focus:outline-none focus:ring-2 focus:ring-[#258bfa]/30"
        />

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-950/35 p-3.5 text-xs leading-relaxed text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleAiAnalyze}
            disabled={!message.trim() || busy}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#7546ed] to-[#258bfa] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#258bfa] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Analyzing with AI..." : "Analyze with AI"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleHeuristicAnalyze}
            disabled={!message.trim() || busy}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-400/30 bg-[#172042] px-4 py-2.5 text-sm font-medium text-indigo-100 transition-colors hover:bg-[#1e2954] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <span>Local Pattern Scan</span>
          </button>

          {(message || result || errorMsg) && (
            <button
              type="button"
              onClick={() => {
                setMessage("");
                setResult(null);
                setErrorMsg(null);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </section>

      <ResultPanel data={result} onDownloadPdf={result ? handleDownloadPdf : undefined} />

      {result?.digitalArrest && (
        <section
          aria-label="Digital arrest warning"
          className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-6"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-400"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-rose-300">
                Digital arrest warning
              </h2>
              <p className="text-sm leading-relaxed text-slate-200">
                The message contains indicators commonly associated with digital arrest scams. Genuine law enforcement does not conduct arrests through video calls or demand money to avoid arrest.
              </p>
              <p className="text-sm font-semibold text-rose-200">
                Do not transfer money, share OTPs, or install remote-access applications.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
