import { useRef, useState, type DragEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  ShieldAlert,
  Upload,
} from "lucide-react";
import type { ApkAssessmentResult, ScanKind, ScanRecord } from "../types/scanner";
import { downloadScanReportPdf } from "../utils/pdfReport";
import {
  assessApkFile,
  getRiskTone,
  lookupVirusTotalFile,
} from "../utils/scanners";

interface ApkScannerViewProps {
  userId: string;
  userEmail?: string | null;
  onRecordScan: (
    type: ScanKind,
    input: string,
    result: ApkAssessmentResult,
    fileHash?: string
  ) => Promise<void>;
}

export function ApkScannerView({
  userId,
  userEmail,
  onRecordScan,
}: ApkScannerViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileResult, setFileResult] = useState<ApkAssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [vtNote, setVtNote] = useState<string | null>(null);

  function selectFile(selected: File | null) {
    setFile(selected);
    setFileResult(null);
    setCopiedHash(false);
    setVtNote(null);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      selectFile(dropped);
    }
  }

  async function handleInspect() {
    if (!file) return;
    setBusy(true);
    setFileResult(null);
    setVtNote(null);

    try {
      const localResult = await assessApkFile(file);
      let finalResult: ApkAssessmentResult = { ...localResult };

      if (localResult.hash) {
        try {
          const vtReport = await lookupVirusTotalFile(localResult.hash);
          let mergedScore = localResult.score;
          const mergedReasons = [...localResult.reasons];

          if (vtReport.stats.malicious > 0) {
            mergedScore = Math.max(mergedScore, Math.min(100, 65 + vtReport.stats.malicious * 4));
            mergedReasons.unshift(
              `VirusTotal detected malicious behavior across ${vtReport.stats.malicious} engines`
            );
          } else if (vtReport.stats.suspicious > 0) {
            mergedScore = Math.max(mergedScore, 40);
            mergedReasons.unshift(
              `VirusTotal flagged suspicious activity (${vtReport.stats.suspicious} engines)`
            );
          } else {
            mergedReasons.push("VirusTotal existing report shows 0 detections");
          }

          finalResult = {
            ...localResult,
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
                ? "Malicious APK (VirusTotal)"
                : localResult.threatType,
            vtReport,
          };
        } catch (err) {
          setVtNote(
            err instanceof Error ? err.message : "VirusTotal lookup unavailable."
          );
        }
      }

      setFileResult(finalResult);
      await onRecordScan("APK scan", file.name, finalResult, finalResult.hash);
    } catch (err) {
      setVtNote(
        err instanceof Error ? err.message : "Failed to save APK scan record."
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyHash() {
    if (!fileResult?.hash) return;
    try {
      await navigator.clipboard.writeText(fileResult.hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleDownloadPdf() {
    if (!fileResult) return;
    const tempRecord: ScanRecord = {
      id: `apk_${Date.now()}`,
      userId,
      type: "APK scan",
      inputSummary: (fileResult.name || "application.apk").slice(0, 235),
      score: fileResult.score,
      level: fileResult.level,
      threatType: fileResult.threatType || "APK Inspection",
      digitalArrest: false,
      indicators: fileResult.reasons,
      explanation: fileResult.vtReport
        ? `VirusTotal hash lookup: ${fileResult.vtReport.stats.malicious} malicious, ${fileResult.vtReport.stats.suspicious} suspicious out of ${fileResult.vtReport.stats.total} engines.`
        : "Local APK signature and SHA-256 digest inspection completed.",
      recommendations: [
        "Only install Android applications from official verified app stores.",
        "Review requested Android permissions prior to installation.",
      ],
      vtRisk: fileResult.vtReport?.risk,
      vtMalicious: fileResult.vtReport?.stats.malicious,
      vtTotal: fileResult.vtReport?.stats.total,
      fileHash: fileResult.hash,
      dateLabel: new Date().toLocaleString(),
      createdAtMs: Date.now(),
    };
    downloadScanReportPdf(tempRecord, userEmail);
  }

  const tone = fileResult ? getRiskTone(fileResult.level) : null;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          APK Inspection &amp; VirusTotal Hash Lookup
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Compute an APK&apos;s SHA-256 hash locally in your browser, verify ZIP signature bytes, and check existing VirusTotal hash reports.
        </p>
      </div>

      <section className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          aria-label="Choose or drop an APK file"
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#258bfa] ${
            dragging
              ? "border-[#258bfa] bg-[#258bfa]/10"
              : "border-slate-700 bg-[#0b1022] hover:border-indigo-400/50"
          }`}
        >
          <Upload className="h-7 w-7 text-[#6ea8ff]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-200">
            {file ? file.name : "Click to select an APK file or drag and drop"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {file
              ? `${(file.size / 1024 / 1024).toFixed(2)} MB · File binary stays on your device; only SHA-256 hash is checked`
              : "Accepts .apk packages · File contents are hashed locally in your browser"}
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".apk"
            className="sr-only"
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!file || busy}
            onClick={handleInspect}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#7546ed] to-[#258bfa] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#258bfa] whitespace-nowrap shrink-0"
          >
            <span>{busy ? "Inspecting & Checking Hash..." : "Inspect APK"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {file && (
            <button
              type="button"
              onClick={() => selectFile(null)}
              className="min-h-10 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              Remove File
            </button>
          )}
        </div>

        {vtNote && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>VirusTotal lookup note: {vtNote}</span>
          </div>
        )}
      </section>

      {fileResult && tone && (
        <section
          aria-label="APK inspection result"
          className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400">Package Assessment</p>
              <div className={`mt-1.5 flex items-center gap-2 text-2xl font-semibold ${tone.text}`}>
                {fileResult.level === "LOW RISK" ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                ) : fileResult.level === "SUSPICIOUS" ? (
                  <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
                )}
                <span>{fileResult.level}</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-400/30 bg-[#172042] px-3.5 py-2 text-xs font-medium text-indigo-100 transition-colors hover:bg-[#1f2b57] whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 text-[#6ea8ff]" aria-hidden="true" />
                <span>Download PDF</span>
              </button>

              <div className="text-right">
                <p className="text-xs font-medium text-slate-400">Risk Score</p>
                <p className={`mt-0.5 font-mono text-3xl font-semibold tabular-nums ${tone.text}`}>
                  {fileResult.score}
                  <span className="text-base font-normal text-slate-500">/100</span>
                </p>
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-indigo-400/15 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-400">File Name</dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-100">
                <FileArchive className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{fileResult.name ?? "Unknown"}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-400">File Size</dt>
              <dd className="mt-1 font-mono text-sm tabular-nums text-slate-100">
                {fileResult.size ? `${fileResult.size} MB` : "—"}
              </dd>
            </div>
            {fileResult.hash && (
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-xs font-medium text-slate-400">SHA-256 Digest</dt>
                  <button
                    type="button"
                    onClick={copyHash}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6ea8ff] hover:text-white whitespace-nowrap shrink-0"
                  >
                    {copiedHash ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Hash</span>
                      </>
                    )}
                  </button>
                </div>
                <dd className="mt-1.5 break-all rounded-lg border border-slate-800 bg-[#0b1022] px-3.5 py-2.5 font-mono text-xs text-slate-200">
                  {fileResult.hash}
                </dd>
              </div>
            )}
          </dl>

          {fileResult.vtReport && (
            <div className="mt-5 border-t border-indigo-400/15 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  VirusTotal File Intelligence
                </h3>
                <span className="font-mono text-xs text-indigo-300">
                  {fileResult.vtReport.risk} · {fileResult.vtReport.stats.malicious} / {fileResult.vtReport.stats.total} detections
                </span>
              </div>
            </div>
          )}

          <div className="mt-5 border-t border-indigo-400/15 pt-5">
            <h3 className="text-sm font-semibold text-slate-200">Inspection findings</h3>
            <ul className="mt-3 space-y-2">
              {fileResult.reasons.map((reason) => (
                <li key={reason} className="text-sm text-slate-300">
                  • {reason}
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 border-t border-indigo-400/15 pt-4 text-xs leading-relaxed text-amber-300">
            Important: Local inspection checks file extension, ZIP header signature, and SHA-256 digest only; it does not decompile Android manifest permissions or runtime code behavior.
          </p>
        </section>
      )}
    </div>
  );
}
