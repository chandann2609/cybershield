import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  applyThreatMaterialState,
  createCyberMaterials,
  createEnvironmentMap,
  type ThreatVisualState,
} from "./cyberMaterials";
import { buildShieldCore } from "./shieldCoreBuilder";
import {
  buildThreatGlobe,
  type HotspotRegion,
} from "./threatGlobeBuilder";
import { createFrameScheduler, detectWebGLProfile } from "./webglProbe";

export type CameraPresetId = "command" | "globe" | "shield";

interface CameraPresetSpec {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetSpec> = {
  command: {
    position: [0, 0.85, 6.25],
    target: [0, 0.25, 0],
  },
  globe: {
    position: [1.3, 1.95, 2.35],
    target: [0, 1.4, -1.55],
  },
  shield: {
    position: [0.95, 0.2, 4.15],
    target: [0, -0.35, 1.35],
  },
};

export interface ThreatSceneCanvasProps {
  preset: CameraPresetId;
  presetVersion: number;
  autoRotate: boolean;
  showGlobe: boolean;
  showShield: boolean;
  totalScans: number;
  highRiskCount: number;
  suspiciousCount: number;
  onSelectRegion?: (region: HotspotRegion | null) => void;
}

// Pre-allocated scratch helpers (zero per-frame allocations)
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export function ThreatSceneCanvas({
  preset,
  presetVersion,
  autoRotate,
  showGlobe,
  showShield,
  totalScans,
  highRiskCount,
  suspiciousCount,
  onSelectRegion,
}: ThreatSceneCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const threatState: ThreatVisualState =
    highRiskCount > 0
      ? "high_risk"
      : suspiciousCount > 0
        ? "suspicious"
        : "protected";

  // Keep reactive props synchronized inside ref for single-context animation loop
  const livePropsRef = useRef({
    preset,
    autoRotate,
    showGlobe,
    showShield,
    totalScans,
    threatState,
    transitioning: false,
  });

  livePropsRef.current.autoRotate = autoRotate;
  livePropsRef.current.showGlobe = showGlobe;
  livePropsRef.current.showShield = showShield;
  livePropsRef.current.totalScans = totalScans;
  livePropsRef.current.threatState = threatState;

  useEffect(() => {
    livePropsRef.current.preset = preset;
    livePropsRef.current.transitioning = true;
  }, [preset, presetVersion]);

  const onSelectRegionRef = useRef(onSelectRegion);
  onSelectRegionRef.current = onSelectRegion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      // Probe software GL on temporary context or construct renderer safely
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const profile = detectWebGLProfile(renderer);
    if (profile.isSoftwareGl) {
      renderer.dispose();
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          powerPreference: "default",
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }
    }

    const activeRenderer = renderer;
    activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    activeRenderer.toneMappingExposure = 1.08;
    activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
    activeRenderer.shadowMap.enabled = !profile.isSoftwareGl;
    activeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    activeRenderer.setClearColor(new THREE.Color("#040b1c"), 1);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 220);
    activeRenderer.setPixelRatio(
      profile.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    activeRenderer.setSize(width, height);

    const canvas = activeRenderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.appendChild(canvas);

    // Scene, Fog, Environment & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#040b1c");
    scene.fog = new THREE.FogExp2(0x040b1c, 0.042);

    const envHelper = createEnvironmentMap(activeRenderer);
    scene.environment = envHelper.envMap;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    const initialSpec = CAMERA_PRESETS[livePropsRef.current.preset];
    camera.position.set(...initialSpec.position);

    // Controls
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 11.5;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.target.set(...initialSpec.target);
    controls.update();

    const handleControlStart = () => {
      livePropsRef.current.transitioning = false;
    };
    controls.addEventListener("start", handleControlStart);

    // 3-Point Cyber Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x050d21, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf1f5f9, 1.85);
    keyLight.position.set(4.5, 6.5, 5.5);
    if (!profile.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rimLight.position.set(-5.0, 2.5, -5.0);
    scene.add(rimLight);

    const coreGlowLight = new THREE.PointLight(0x0ea5e9, 2.8, 9, 1.6);
    coreGlowLight.position.set(0, -0.2, 2.4);
    scene.add(coreGlowLight);

    // Subtle Starfield / Telemetry Dust Backdrop
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 24;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 14 + 1;
      starPositions[i * 3 + 2] = -4 - Math.random() * 14;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: "#38bdf8",
      size: 0.045,
      transparent: true,
      opacity: 0.5,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Build Modular 3D Sub-Assemblies
    const mats = createCyberMaterials();
    const threatGlobe = buildThreatGlobe(mats);
    threatGlobe.group.position.set(0, 1.38, -1.55);
    scene.add(threatGlobe.group);

    const shieldCore = buildShieldCore(mats);
    shieldCore.group.position.set(0, -0.35, 1.35);
    shieldCore.pcbGroup.position.set(0, -1.52, 0.25);
    scene.add(shieldCore.group);
    scene.add(shieldCore.pcbGroup);

    // Raycaster for Regional Globe Hotspot Picking
    const raycaster = new THREE.Raycaster();
    let lastRaycastMs = 0;
    let hoveredRegionId: string | null = null;

    const updatePointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 48) return;
      lastRaycastMs = now;

      if (!livePropsRef.current.showGlobe) {
        if (hoveredRegionId !== null) {
          hoveredRegionId = null;
          threatGlobe.setHighlightedRegion(null);
          canvas.style.cursor = "grab";
        }
        return;
      }

      updatePointer(e);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(threatGlobe.hitMeshes, false);
      if (hits.length > 0) {
        const region = hits[0].object.userData.hotspot as HotspotRegion | undefined;
        if (region && hoveredRegionId !== region.id) {
          hoveredRegionId = region.id;
          threatGlobe.setHighlightedRegion(region.id);
          canvas.style.cursor = "pointer";
        }
      } else if (hoveredRegionId !== null) {
        hoveredRegionId = null;
        threatGlobe.setHighlightedRegion(null);
        canvas.style.cursor = "grab";
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (!livePropsRef.current.showGlobe) return;
      const rect = canvas.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(threatGlobe.hitMeshes, false);
      if (hits.length > 0) {
        const region = hits[0].object.userData.hotspot as HotspotRegion | undefined;
        if (region) {
          onSelectRegionRef.current?.(region);
          return;
        }
      }
      onSelectRegionRef.current?.(null);
    };

    canvas.style.cursor = "grab";
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("click", handleClick);

    // WebGL Context Loss/Restore Safety
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    // ResizeObserver for Responsive Layout & Fullscreen Toggle
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 100);
        const h = Math.max(Math.floor(entry.contentRect.height), 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Animation Loop
    const clock = new THREE.Clock();
    let prevThreatState: ThreatVisualState | null = null;

    const tick = () => {
      const rawDelta = clock.getDelta();
      const delta = prefersReducedMotion ? 0 : Math.min(rawDelta, 0.05);
      const elapsed = prefersReducedMotion ? 0 : clock.getElapsedTime();

      const live = livePropsRef.current;

      // Sync threat palette when state shifts
      if (prevThreatState !== live.threatState) {
        prevThreatState = live.threatState;
        applyThreatMaterialState(mats, live.threatState);
        if (live.threatState === "high_risk") {
          coreGlowLight.color.set("#f43f5e");
        } else if (live.threatState === "suspicious") {
          coreGlowLight.color.set("#f59e0b");
        } else {
          coreGlowLight.color.set("#0ea5e9");
        }
      }

      threatGlobe.group.visible = live.showGlobe;
      shieldCore.group.visible = live.showShield;
      shieldCore.pcbGroup.visible = live.showShield;

      if (live.showGlobe) {
        threatGlobe.update(elapsed, delta, live.threatState, live.totalScans);
      }
      if (live.showShield) {
        shieldCore.update(elapsed, delta, live.threatState);
      }

      // Smooth damped camera preset transitions
      if (live.transitioning) {
        const targetSpec = CAMERA_PRESETS[live.preset];
        _desiredCamPos.set(...targetSpec.position);
        _desiredTarget.set(...targetSpec.target);

        const dampFactor = 6.5;
        const stepDt = Math.max(rawDelta, 0.016);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, dampFactor, stepDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, dampFactor, stepDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, dampFactor, stepDt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, dampFactor, stepDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, dampFactor, stepDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, dampFactor, stepDt);

        if (
          camera.position.distanceTo(_desiredCamPos) < 0.025 &&
          controls.target.distanceTo(_desiredTarget) < 0.025
        ) {
          camera.position.copy(_desiredCamPos);
          controls.target.copy(_desiredTarget);
          live.transitioning = false;
        }
      }

      controls.autoRotate = !prefersReducedMotion && live.autoRotate && !live.transitioning;
      controls.autoRotateSpeed = 0.65;
      controls.update();

      activeRenderer.render(scene, camera);
    };

    const scheduler = createFrameScheduler(
      activeRenderer,
      profile.isSoftwareGl,
      tick
    );
    scheduler.start();

    return () => {
      scheduler.stop();
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleControlStart);
      controls.dispose();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("click", handleClick);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);

      threatGlobe.dispose();
      shieldCore.dispose();
      mats.dispose();
      starGeo.dispose();
      starMat.dispose();
      envHelper.dispose();
      scene.clear();

      activeRenderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-sky-500/30 bg-[#040c1e] p-6 text-center">
        <p className="text-xs font-bold tracking-wider text-sky-300">
          3D WEBGL VIEWPORT UNAVAILABLE
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          Hardware or browser WebGL context could not be initialized. Threat metrics remain live.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full select-none">
      {/* Pure empty mount container dedicated strictly to the Three.js WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#040b1c]/90">
          <p className="rounded border border-amber-400/50 bg-[#1a1508] px-4 py-2 text-xs font-semibold text-amber-300">
            Restoring 3D WebGL Context...
          </p>
        </div>
      )}
    </div>
  );
}
