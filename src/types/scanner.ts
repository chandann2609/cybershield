import type { Timestamp } from "firebase/firestore";

export type NavSection =
  | "Dashboard"
  | "Message Scanner"
  | "URL Scanner"
  | "APK Scanner"
  | "Scan History"
  | "Awareness"
  | "Admin Console";

export type RiskLevel =
  | "HIGH RISK"
  | "SUSPICIOUS"
  | "LOW RISK"
  | "INVALID URL"
  | "SCAN FAILED";

export type ScanKind =
  | "Message scan"
  | "AI Message Scan"
  | "URL scan"
  | "APK scan";

export interface VirusTotalStats {
  malicious: number;
  suspicious: number;
  harmless: number;
  undetected: number;
  total: number;
}

export interface VirusTotalReport {
  success: boolean;
  source: string;
  hash?: string;
  url?: string;
  stats: VirusTotalStats;
  reputation: number;
  risk: "HIGH RISK" | "SUSPICIOUS" | "NO DETECTIONS";
  message: string;
}

export interface AssessmentResult {
  score: number;
  reasons: string[];
  level: RiskLevel;
  digitalArrest?: boolean;
  explanation?: string;
  recommendations?: string[];
  threatType?: string;
  vtReport?: VirusTotalReport | null;
}

export interface ApkAssessmentResult extends AssessmentResult {
  name?: string;
  size?: string;
  hash?: string;
  isApk?: boolean;
}

export interface ScanRecord {
  id: string;
  userId: string;
  type: ScanKind;
  inputSummary: string;
  score: number;
  level: RiskLevel;
  threatType: string;
  digitalArrest: boolean;
  indicators: string[];
  explanation: string;
  recommendations: string[];
  vtRisk?: string;
  vtMalicious?: number;
  vtTotal?: number;
  fileHash?: string;
  dateLabel: string;
  createdAtMs: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  status: "active" | "suspended";
  scanCount: number;
  highRiskCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScanTelemetryEntry {
  id: string;
  userId: string;
  type: ScanKind;
  score: number;
  level: RiskLevel;
  threatType: string;
  digitalArrest: boolean;
  createdAtMs: number;
}
