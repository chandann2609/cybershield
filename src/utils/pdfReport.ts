import { jsPDF } from "jspdf";
import type { ScanRecord } from "../types/scanner";

export function downloadScanReportPdf(record: ScanRecord, userEmail?: string | null): void {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      pdf.addPage();
      y = 52;
    }
  };

  // Header Banner
  pdf.setFillColor(14, 20, 43);
  pdf.rect(0, 0, pageWidth, 88, "F");

  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text("CyberShield Threat Intelligence Report", margin, 42);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(180, 195, 230);
  pdf.text(
    `Generated: ${new Date().toLocaleString()}${userEmail ? `   |   Account: ${userEmail}` : ""}`,
    margin,
    64
  );

  y = 118;

  // Risk Summary Box
  const isHigh = record.level === "HIGH RISK" || record.level === "INVALID URL" || record.level === "SCAN FAILED";
  const isSuspicious = record.level === "SUSPICIOUS";

  pdf.setFillColor(244, 246, 251);
  pdf.setDrawColor(210, 218, 235);
  pdf.roundedRect(margin, y, maxWidth, 78, 6, 6, "FD");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(85, 98, 130);
  pdf.text("ASSESSMENT VERDICT", margin + 16, y + 24);

  pdf.setFontSize(18);
  if (isHigh) {
    pdf.setTextColor(215, 38, 75);
  } else if (isSuspicious) {
    pdf.setTextColor(190, 120, 15);
  } else {
    pdf.setTextColor(16, 145, 102);
  }
  pdf.text(record.level, margin + 16, y + 48);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.text(`${record.score}/100`, pageWidth - margin - 16, y + 48, {
    align: "right",
  });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(70, 82, 110);
  pdf.text(
    `Scan Type: ${record.type}   |   Category: ${record.threatType}   |   Recorded: ${record.dateLabel}`,
    margin + 16,
    y + 66
  );

  y += 102;

  // Scanned Input Summary
  ensureSpace(64);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(20, 28, 52);
  pdf.text("Analyzed Input Summary", margin, y);
  y += 16;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(55, 65, 85);
  const inputLines = pdf.splitTextToSize(record.inputSummary, maxWidth);
  pdf.text(inputLines, margin, y);
  y += inputLines.length * 14 + 14;

  // Optional File Hash / VirusTotal
  if (record.fileHash) {
    ensureSpace(44);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(20, 28, 52);
    pdf.text("SHA-256 Digest", margin, y);
    y += 15;
    pdf.setFont("courier", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(55, 65, 85);
    pdf.text(record.fileHash, margin, y);
    y += 20;
  }

  if (record.vtRisk) {
    ensureSpace(44);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(20, 28, 52);
    pdf.text("VirusTotal Intelligence", margin, y);
    y += 15;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(55, 65, 85);
    pdf.text(
      `Status: ${record.vtRisk} (${record.vtMalicious ?? 0} malicious detections out of ${record.vtTotal ?? 0} engines)`,
      margin,
      y
    );
    y += 22;
  }

  // AI Threat Explanation
  if (record.explanation) {
    ensureSpace(60);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(20, 28, 52);
    pdf.text("AI Threat Explanation", margin, y);
    y += 16;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(55, 65, 85);
    const expLines = pdf.splitTextToSize(record.explanation, maxWidth);
    for (const line of expLines) {
      ensureSpace(16);
      pdf.text(line, margin, y);
      y += 14;
    }
    y += 10;
  }

  // Indicators
  ensureSpace(48);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(20, 28, 52);
  pdf.text("Detected Warning Indicators", margin, y);
  y += 16;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(55, 65, 85);
  if (record.indicators.length === 0) {
    pdf.text("No specific threat indicators recorded.", margin, y);
    y += 18;
  } else {
    for (const indicator of record.indicators) {
      const lines = pdf.splitTextToSize(`• ${indicator}`, maxWidth);
      ensureSpace(lines.length * 14 + 6);
      pdf.text(lines, margin, y);
      y += lines.length * 14 + 4;
    }
    y += 10;
  }

  // Recommendations
  if (record.recommendations.length > 0) {
    ensureSpace(48);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(20, 28, 52);
    pdf.text("Recommended Safety Actions", margin, y);
    y += 16;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(22, 125, 88);
    for (const rec of record.recommendations) {
      const lines = pdf.splitTextToSize(`✓ ${rec}`, maxWidth);
      ensureSpace(lines.length * 14 + 6);
      pdf.text(lines, margin, y);
      y += lines.length * 14 + 4;
    }
    y += 10;
  }

  // Footer disclaimer
  ensureSpace(44);
  pdf.setDrawColor(220, 226, 240);
  pdf.line(margin, pageHeight - 54, pageWidth - margin, pageHeight - 54);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(120, 130, 155);
  pdf.text(
    "CyberShield AI Security Intelligence · Heuristic and AI assessments support user awareness and are not definitive security verdicts. India Cybercrime Helpline: 1930 (cybercrime.gov.in)",
    margin,
    pageHeight - 36,
    { maxWidth }
  );

  const safeFileId = record.id.replace(/[^a-zA-Z0-9_-]/g, "");
  pdf.save(`cybershield-report-${safeFileId}.pdf`);
}
