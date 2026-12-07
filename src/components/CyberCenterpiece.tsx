import { useState } from "react";
import {
  AlertTriangle,
  Eye,
  Globe,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  X,
} from "lucide-react";
import type { HotspotRegion } from "./three/threatGlobeBuilder";
import {
  ThreatSceneCanvas,
  type CameraPresetId,
} from "./three/ThreatSceneCanvas";

interface GlobalThreatVisualProps {
  totalScans: number;
  highRiskCount: number;
  suspiciousCount: number;
  filterLabel: string;
}

export function GlobalThreatVisual({
  totalScans,
  highRiskCount,
  suspiciousCount,
  filterLabel,
}: GlobalThreatVisualProps) {
  const [preset, setPreset] = useState<CameraPresetId>("command");
  const [presetVersion, setPresetVersion] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGlobe, setShowGlobe] = useState(true);
  const [showShield, setShowShield] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<HotspotRegion | null>(null);

  const hasHighRisk = highRiskCount > 0;
  const hasAlerts = highRiskCount > 0 || suspiciousCount > 0;

  const triggerPreset = (next: CameraPresetId) => {
    setPreset(next);
    setPresetVersion((v) => v + 1);
  };

  const resetCamera = () => {
    setShowGlobe(true);
    setShowShield(true);
    setSelectedRegion(null);
    triggerPreset("command");
  };

  return (
    <div
      className={
        isExpanded
          ? "fixed inset-0 z-50 flex flex-col bg-[#030816] p-3 sm:p-5"
          : "relative flex flex-col items-center justify-between overflow-hidden px-1 pb-2 pt-1"
      }
    >
      {/* Expanded Top Bar */}
      {isExpanded && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1a3a70] bg-[#061022] px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Shield className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-bold tracking-wider text-white">
                CYBERSHIELD 3D SPATIAL THREAT COMMAND
              </h2>
              <p className="text-[11px] text-slate-400">
                Interactive WebGL Threat Globe &amp; Shield Core · Filter: {filterLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1d3b70] bg-[#081633] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Exit Full 3D
          </button>
        </div>
      )}

      {/* 3D WebGL Viewport Frame */}
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#173668] bg-[#040b1c] ${
          isExpanded ? "min-h-0 flex-1" : "h-[330px] sm:h-[365px]"
        }`}
        role="region"
        aria-label={`Interactive 3D threat globe and shield core for ${filterLabel}`}
      >
        <ThreatSceneCanvas
          preset={preset}
          presetVersion={presetVersion}
          autoRotate={autoRotate}
          showGlobe={showGlobe}
          showShield={showShield}
          totalScans={totalScans}
          highRiskCount={highRiskCount}
          suspiciousCount={suspiciousCount}
          onSelectRegion={setSelectedRegion}
        />

        {/* Subtle Top-Left 3D Interaction Hint + Camera Preset Switcher (no backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-[#1d3b70] bg-[#051024]/95 p-0.5 shadow-md">
            {(
              [
                { id: "command", label: "3D Command" },
                { id: "globe", label: "Globe" },
                { id: "shield", label: "Shield Core" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => triggerPreset(btn.id)}
                className={`rounded px-2 py-1 text-[10px] font-semibold tracking-wide transition-colors ${
                  preset === btn.id
                    ? "bg-sky-500/25 text-sky-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top-Right Compact Controls: Auto-Rotate + Fullscreen Expand */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            title={autoRotate ? "Pause 3D orbit" : "Resume 3D orbit"}
            aria-label={autoRotate ? "Pause 3D orbit" : "Resume 3D orbit"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1d3b70] bg-[#051024]/95 text-sky-300 transition-colors hover:border-sky-400 hover:text-white"
          >
            {autoRotate ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={resetCamera}
            title="Reset 3D camera"
            aria-label="Reset 3D camera"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1d3b70] bg-[#051024]/95 text-sky-300 transition-colors hover:border-sky-400 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {!isExpanded && (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              title="Expand 3D View"
              aria-label="Expand 3D View"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#1d3b70] bg-[#051024]/95 px-2 text-[10px] font-semibold text-sky-300 transition-colors hover:border-sky-400 hover:text-white"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">3D View</span>
            </button>
          )}
        </div>

        {/* Selected Globe Hotspot Inspection Readout (no backdrop-blur) */}
        {selectedRegion && (
          <div className="absolute left-3 bottom-14 z-10 max-w-xs rounded-lg border border-sky-400/50 bg-[#051024]/95 px-3 py-2 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-wide text-sky-300">
                  {selectedRegion.name} ({selectedRegion.code})
                </p>
                <p className="mt-0.5 text-[10px] text-slate-300">
                  {selectedRegion.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRegion(null)}
                aria-label="Close region details"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Center Status Banner (solid/alpha dark obsidian, zero backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex flex-col items-center px-3">
          <div
            className={`pointer-events-auto rounded-md border px-5 py-1.5 text-center shadow-lg ${
              hasHighRisk
                ? "border-rose-400/70 bg-[#1a0a16]/95"
                : hasAlerts
                  ? "border-amber-400/70 bg-[#1a1508]/95"
                  : "border-emerald-400/65 bg-[#071f1b]/95"
            }`}
          >
            <div className="flex items-center justify-center gap-1.5">
              {hasHighRisk && (
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              )}
              <p
                className={`text-xs font-bold tracking-wider sm:text-sm ${
                  hasHighRisk
                    ? "text-rose-300"
                    : hasAlerts
                      ? "text-amber-300"
                      : "text-emerald-300"
                }`}
              >
                {hasHighRisk
                  ? "THREATS DETECTED"
                  : hasAlerts
                    ? "SUSPICIOUS ACTIVITY"
                    : "SYSTEM PROTECTED"}
              </p>
            </div>
            <p className="font-mono text-[10px] tracking-wider tabular-nums text-emerald-300/90">
              AI THREAT DETECTION ACTIVE · {totalScans} SCANS ANALYZED · DRAG TO ORBIT
            </p>
          </div>
        </div>

        {/* Collapsible Layer Dock in Fullscreen 3D Mode */}
        {isExpanded && (
          <div className="absolute bottom-3 right-3 z-10 flex flex-col items-end gap-1.5">
            {dockOpen && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1d3b70] bg-[#051024]/95 p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => setShowGlobe((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    showGlobe
                      ? "bg-sky-500/25 text-sky-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  Threat Globe
                </button>
                <button
                  type="button"
                  onClick={() => setShowShield((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    showShield
                      ? "bg-sky-500/25 text-sky-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  Shield &amp; PCB
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-[#1d3b70] bg-[#051024]/95 px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:border-sky-400 hover:text-white"
            >
              <Eye className="h-3 w-3 text-sky-400" aria-hidden="true" />
              {dockOpen ? "Hide Layers" : "3D Layers"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function NeuralEngineGraphic() {
  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        role="img"
        aria-label="AI neural threat engine graphic"
      >
        <defs>
          <radialGradient id="brainCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#030816" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill="url(#brainCoreGlow)" />
        <circle cx="60" cy="60" r="50" fill="none" stroke="#1e40af" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="60" cy="60" r="42" fill="none" stroke="#0ea5e9" strokeOpacity="0.3" strokeWidth="0.8" />
        <path
          d="M58,24 C42,24 30,36 30,52 C30,60 33,66 36,72 C34,80 41,92 54,92 L58,92 Z"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.6"
        />
        <path
          d="M62,24 C78,24 90,36 90,52 C90,60 87,66 84,72 C86,80 79,92 66,92 L62,92 Z"
          fill="none"
          stroke="#60a5fa"
          strokeWidth="1.6"
        />
        <path d="M40,48 Q48,40 56,50 T44,72" fill="none" stroke="#60a5fa" strokeWidth="1.1" />
        <path d="M80,48 Q72,40 64,50 T76,72" fill="none" stroke="#93c5fd" strokeWidth="1.1" />
        <line x1="42" y1="60" x2="78" y2="60" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
        <circle cx="44" cy="48" r="2.2" fill="#38bdf8" />
        <circle cx="76" cy="48" r="2.2" fill="#38bdf8" />
        <circle cx="48" cy="70" r="2.2" fill="#38bdf8" />
        <circle cx="72" cy="70" r="2.2" fill="#38bdf8" />
        <circle cx="60" cy="60" r="2.8" fill="#ffffff" />
      </svg>
    </div>
  );
}
