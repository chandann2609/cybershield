import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type ThreatVisualState = "protected" | "suspicious" | "high_risk";

export interface CyberMaterialSet {
  chassisTitanium: THREE.MeshStandardMaterial;
  bevelChrome: THREE.MeshStandardMaterial;
  shieldCore: THREE.MeshPhysicalMaterial;
  padlockBody: THREE.MeshPhysicalMaterial;
  padlockShackle: THREE.MeshStandardMaterial;
  keyholeDark: THREE.MeshStandardMaterial;
  gyroOuterRing: THREE.MeshStandardMaterial;
  gyroInnerRing: THREE.MeshStandardMaterial;
  gyroPipMaterial: THREE.MeshStandardMaterial;
  pcbBaseDisc: THREE.MeshStandardMaterial;
  pcbTraceMaterial: THREE.MeshStandardMaterial;
  globeOceanCore: THREE.MeshStandardMaterial;
  globeWireframe: THREE.LineBasicMaterial;
  globeDotMaterial: THREE.MeshStandardMaterial;
  arcMaterial: THREE.MeshStandardMaterial;
  packetMaterial: THREE.MeshBasicMaterial;
  alertPrismMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createEnvironmentMap(renderer: THREE.WebGLRenderer): {
  envMap: THREE.Texture;
  dispose: () => void;
} {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmremGenerator.dispose();

  return {
    envMap: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}

export function createCyberMaterials(): CyberMaterialSet {
  const chassisTitanium = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0b234a"),
    metalness: 0.82,
    roughness: 0.34,
    envMapIntensity: 1.2,
  });

  const bevelChrome = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#56b8ff"),
    metalness: 0.88,
    roughness: 0.25,
    emissive: new THREE.Color("#0ea5e9"),
    emissiveIntensity: 0.28,
    envMapIntensity: 1.35,
  });

  const shieldCore = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#0b4c8c"),
    metalness: 0.18,
    roughness: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    emissive: new THREE.Color("#0284c7"),
    emissiveIntensity: 0.55,
    envMapIntensity: 1.25,
  });

  const padlockBody = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#bae6fd"),
    metalness: 0.72,
    roughness: 0.26,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    emissive: new THREE.Color("#38bdf8"),
    emissiveIntensity: 0.22,
    envMapIntensity: 1.4,
  });

  const padlockShackle = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e0f2fe"),
    metalness: 0.9,
    roughness: 0.25,
    emissive: new THREE.Color("#0ea5e9"),
    emissiveIntensity: 0.16,
    envMapIntensity: 1.45,
  });

  const keyholeDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#030a18"),
    metalness: 0.35,
    roughness: 0.52,
  });

  const gyroOuterRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#38bdf8"),
    metalness: 0.78,
    roughness: 0.28,
    emissive: new THREE.Color("#0284c7"),
    emissiveIntensity: 0.65,
  });

  const gyroInnerRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#7dd3fc"),
    metalness: 0.82,
    roughness: 0.26,
    emissive: new THREE.Color("#38bdf8"),
    emissiveIntensity: 0.5,
  });

  const gyroPipMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#38bdf8"),
    metalness: 0.4,
    roughness: 0.3,
    emissive: new THREE.Color("#38bdf8"),
    emissiveIntensity: 1.15,
  });

  const pcbBaseDisc = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#050e24"),
    metalness: 0.45,
    roughness: 0.58,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const pcbTraceMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0ea5e9"),
    metalness: 0.65,
    roughness: 0.32,
    emissive: new THREE.Color("#0284c7"),
    emissiveIntensity: 0.75,
  });

  const globeOceanCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#051430"),
    metalness: 0.28,
    roughness: 0.54,
    transparent: true,
    opacity: 0.86,
  });

  const globeWireframe = new THREE.LineBasicMaterial({
    color: new THREE.Color("#1d4ed8"),
    transparent: true,
    opacity: 0.32,
  });

  const globeDotMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#38bdf8"),
    metalness: 0.25,
    roughness: 0.35,
    emissive: new THREE.Color("#0ea5e9"),
    emissiveIntensity: 0.85,
  });

  const arcMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#38bdf8"),
    metalness: 0.2,
    roughness: 0.35,
    emissive: new THREE.Color("#38bdf8"),
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.82,
  });

  const packetMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffffff"),
  });

  const alertPrismMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#f97316"),
    metalness: 0.45,
    roughness: 0.32,
    emissive: new THREE.Color("#ea580c"),
    emissiveIntensity: 0.9,
  });

  const allMaterials: THREE.Material[] = [
    chassisTitanium,
    bevelChrome,
    shieldCore,
    padlockBody,
    padlockShackle,
    keyholeDark,
    gyroOuterRing,
    gyroInnerRing,
    gyroPipMaterial,
    pcbBaseDisc,
    pcbTraceMaterial,
    globeOceanCore,
    globeWireframe,
    globeDotMaterial,
    arcMaterial,
    packetMaterial,
    alertPrismMaterial,
  ];

  return {
    chassisTitanium,
    bevelChrome,
    shieldCore,
    padlockBody,
    padlockShackle,
    keyholeDark,
    gyroOuterRing,
    gyroInnerRing,
    gyroPipMaterial,
    pcbBaseDisc,
    pcbTraceMaterial,
    globeOceanCore,
    globeWireframe,
    globeDotMaterial,
    arcMaterial,
    packetMaterial,
    alertPrismMaterial,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}

export function applyThreatMaterialState(
  mats: CyberMaterialSet,
  state: ThreatVisualState
): void {
  if (state === "high_risk") {
    mats.shieldCore.color.set("#4c0b24");
    mats.shieldCore.emissive.set("#e11d48");
    mats.shieldCore.emissiveIntensity = 0.78;
    mats.bevelChrome.emissive.set("#fb7185");
    mats.gyroOuterRing.emissive.set("#fb7185");
    mats.gyroPipMaterial.color.set("#fb7185");
    mats.gyroPipMaterial.emissive.set("#f43f5e");
    mats.arcMaterial.color.set("#fb7185");
    mats.arcMaterial.emissive.set("#f43f5e");
    mats.alertPrismMaterial.color.set("#fb7185");
    mats.alertPrismMaterial.emissive.set("#e11d48");
  } else if (state === "suspicious") {
    mats.shieldCore.color.set("#422506");
    mats.shieldCore.emissive.set("#d97706");
    mats.shieldCore.emissiveIntensity = 0.68;
    mats.bevelChrome.emissive.set("#fbbf24");
    mats.gyroOuterRing.emissive.set("#f59e0b");
    mats.gyroPipMaterial.color.set("#fbbf24");
    mats.gyroPipMaterial.emissive.set("#f59e0b");
    mats.arcMaterial.color.set("#fbbf24");
    mats.arcMaterial.emissive.set("#f59e0b");
    mats.alertPrismMaterial.color.set("#fbbf24");
    mats.alertPrismMaterial.emissive.set("#d97706");
  } else {
    mats.shieldCore.color.set("#0b4c8c");
    mats.shieldCore.emissive.set("#0284c7");
    mats.shieldCore.emissiveIntensity = 0.55;
    mats.bevelChrome.emissive.set("#0ea5e9");
    mats.gyroOuterRing.emissive.set("#0284c7");
    mats.gyroPipMaterial.color.set("#38bdf8");
    mats.gyroPipMaterial.emissive.set("#38bdf8");
    mats.arcMaterial.color.set("#38bdf8");
    mats.arcMaterial.emissive.set("#38bdf8");
    mats.alertPrismMaterial.color.set("#38bdf8");
    mats.alertPrismMaterial.emissive.set("#0284c7");
  }
}
