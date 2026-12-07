import * as THREE from "three";
import type { CyberMaterialSet, ThreatVisualState } from "./cyberMaterials";

function createShieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.92 * scale);
  s.bezierCurveTo(0.32 * scale, 0.92 * scale, 0.62 * scale, 0.78 * scale, 0.78 * scale, 0.66 * scale);
  s.lineTo(0.76 * scale, 0.05 * scale);
  s.bezierCurveTo(0.72 * scale, -0.45 * scale, 0.34 * scale, -0.78 * scale, 0, -0.96 * scale);
  s.bezierCurveTo(-0.34 * scale, -0.78 * scale, -0.72 * scale, -0.45 * scale, -0.76 * scale, 0.05 * scale);
  s.lineTo(-0.78 * scale, 0.66 * scale);
  s.bezierCurveTo(-0.62 * scale, 0.78 * scale, -0.32 * scale, 0.92 * scale, 0, 0.92 * scale);
  return s;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

// Pre-allocated scratch helpers (zero per-frame allocations)
const _pipPos = new THREE.Vector3();
const _pipQuat = new THREE.Quaternion();
const _pipScale = new THREE.Vector3(1, 1, 1);
const _pipMat = new THREE.Matrix4();

export interface ShieldCoreAssembly {
  group: THREE.Group;
  pcbGroup: THREE.Group;
  update: (elapsed: number, delta: number, state: ThreatVisualState) => void;
  dispose: () => void;
}

export function buildShieldCore(mats: CyberMaterialSet): ShieldCoreAssembly {
  const group = new THREE.Group();
  group.name = "CyberShieldPadlockCore";

  const pcbGroup = new THREE.Group();
  pcbGroup.name = "CyberPcbPlatform";

  const geometries: THREE.BufferGeometry[] = [];

  // 1. Outer Metallic Armored Shield Chassis
  const outerShape = createShieldShape(1);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 24,
  });
  outerGeo.center();
  geometries.push(outerGeo);
  const outerShield = new THREE.Mesh(outerGeo, mats.chassisTitanium);
  outerShield.castShadow = true;
  outerShield.receiveShadow = true;
  group.add(outerShield);

  // 2. Stepped Chrome Rim Frame
  const rimShape = createShieldShape(0.89);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.19,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 24,
  });
  rimGeo.center();
  geometries.push(rimGeo);
  const rimMesh = new THREE.Mesh(rimGeo, mats.bevelChrome);
  rimMesh.position.z = 0.03;
  rimMesh.castShadow = true;
  group.add(rimMesh);

  // 3. Recessed Glowing Energy Shield Plate
  const coreShape = createShieldShape(0.79);
  const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 24,
  });
  coreGeo.center();
  geometries.push(coreGeo);
  const coreMesh = new THREE.Mesh(coreGeo, mats.shieldCore);
  coreMesh.position.z = 0.05;
  group.add(coreMesh);

  // 4. 3D Padlock Body
  const lockShape = createRoundedRectShape(0.46, 0.38, 0.065);
  const lockGeo = new THREE.ExtrudeGeometry(lockShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  lockGeo.center();
  geometries.push(lockGeo);
  const lockBody = new THREE.Mesh(lockGeo, mats.padlockBody);
  lockBody.position.set(0, -0.1, 0.2);
  lockBody.castShadow = true;
  group.add(lockBody);

  // 5. 3D Padlock U-Shackle
  const shackleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.13, 0.04, 0.2),
    new THREE.Vector3(-0.13, 0.24, 0.2),
    new THREE.Vector3(0, 0.34, 0.2),
    new THREE.Vector3(0.13, 0.24, 0.2),
    new THREE.Vector3(0.13, 0.04, 0.2),
  ]);
  const shackleGeo = new THREE.TubeGeometry(shackleCurve, 28, 0.038, 12, false);
  geometries.push(shackleGeo);
  const shackleMesh = new THREE.Mesh(shackleGeo, mats.padlockShackle);
  shackleMesh.castShadow = true;
  group.add(shackleMesh);

  // 6. Keyhole Cylinder + Slot
  const keyholeCylGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16);
  keyholeCylGeo.rotateX(Math.PI / 2);
  const keyholeSlotGeo = new THREE.BoxGeometry(0.042, 0.11, 0.04);
  geometries.push(keyholeCylGeo, keyholeSlotGeo);

  const keyholeCyl = new THREE.Mesh(keyholeCylGeo, mats.keyholeDark);
  keyholeCyl.position.set(0, -0.07, 0.285);
  const keyholeSlot = new THREE.Mesh(keyholeSlotGeo, mats.keyholeDark);
  keyholeSlot.position.set(0, -0.14, 0.285);
  group.add(keyholeCyl, keyholeSlot);

  // 7. Dual Counter-Rotating Gyroscopic Containment Rings + Instanced Orbital Pips
  const outerRingGroup = new THREE.Group();
  const outerRingGeo = new THREE.TorusGeometry(1.18, 0.032, 12, 64);
  geometries.push(outerRingGeo);
  const outerRingMesh = new THREE.Mesh(outerRingGeo, mats.gyroOuterRing);
  outerRingGroup.add(outerRingMesh);

  const pipGeo = new THREE.BoxGeometry(0.06, 0.12, 0.045);
  geometries.push(pipGeo);
  const pipCount = 16;
  const pipInstances = new THREE.InstancedMesh(pipGeo, mats.gyroPipMaterial, pipCount);
  for (let i = 0; i < pipCount; i++) {
    const angle = (i / pipCount) * Math.PI * 2;
    _pipPos.set(Math.cos(angle) * 1.18, Math.sin(angle) * 1.18, 0);
    _pipQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle + Math.PI / 2);
    _pipMat.compose(_pipPos, _pipQuat, _pipScale);
    pipInstances.setMatrixAt(i, _pipMat);
  }
  pipInstances.instanceMatrix.needsUpdate = true;
  pipInstances.computeBoundingSphere();
  outerRingGroup.add(pipInstances);
  group.add(outerRingGroup);

  const innerRingGroup = new THREE.Group();
  const innerRingGeo = new THREE.TorusGeometry(1.03, 0.016, 10, 64);
  geometries.push(innerRingGeo);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, mats.gyroInnerRing);
  innerRingGroup.add(innerRingMesh);
  group.add(innerRingGroup);

  // 8. Grounded Cyber PCB Circuit Pedestal + Symmetric Bus Traces + Alert Prisms
  const discGeo = new THREE.CylinderGeometry(3.35, 3.55, 0.1, 48);
  const ringDiscGeo = new THREE.RingGeometry(1.45, 1.5, 48);
  ringDiscGeo.rotateX(-Math.PI / 2);
  geometries.push(discGeo, ringDiscGeo);

  const discMesh = new THREE.Mesh(discGeo, mats.pcbBaseDisc);
  discMesh.receiveShadow = true;
  discMesh.position.y = -0.06;
  const ringHalo = new THREE.Mesh(ringDiscGeo, mats.pcbTraceMaterial);
  ringHalo.position.y = 0.004;
  pcbGroup.add(discMesh, ringHalo);

  // Symmetrical 3D PCB circuit bus tubes fanning left & right
  const tracePaths: THREE.Vector3[][] = [
    [new THREE.Vector3(-1.35, 0.02, 0.1), new THREE.Vector3(-2.15, 0.02, 0.35), new THREE.Vector3(-3.3, 0.02, 0.35)],
    [new THREE.Vector3(-1.35, 0.02, -0.15), new THREE.Vector3(-2.25, 0.02, -0.45), new THREE.Vector3(-3.45, 0.02, -0.45)],
    [new THREE.Vector3(-1.25, 0.02, 0.45), new THREE.Vector3(-2.0, 0.02, 0.85), new THREE.Vector3(-3.1, 0.02, 0.85)],
    [new THREE.Vector3(1.35, 0.02, 0.1), new THREE.Vector3(2.15, 0.02, 0.35), new THREE.Vector3(3.3, 0.02, 0.35)],
    [new THREE.Vector3(1.35, 0.02, -0.15), new THREE.Vector3(2.25, 0.02, -0.45), new THREE.Vector3(3.45, 0.02, -0.45)],
    [new THREE.Vector3(1.25, 0.02, 0.45), new THREE.Vector3(2.0, 0.02, 0.85), new THREE.Vector3(3.1, 0.02, 0.85)],
  ];

  const terminalGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12);
  geometries.push(terminalGeo);

  tracePaths.forEach((pts) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.12);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.016, 6, false);
    geometries.push(tubeGeo);
    const traceMesh = new THREE.Mesh(tubeGeo, mats.pcbTraceMaterial);
    pcbGroup.add(traceMesh);

    const endTerminal = new THREE.Mesh(terminalGeo, mats.pcbTraceMaterial);
    endTerminal.position.copy(pts[pts.length - 1]);
    pcbGroup.add(endTerminal);
  });

  // Floating 3D Triangular Alert Prisms flanking the Shield Core
  const prismGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 3);
  prismGeo.rotateX(Math.PI / 2);
  geometries.push(prismGeo);

  const alertPrisms: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const prismCoords: [number, number, number][] = [
    [-2.45, 0.48, 0.55],
    [-1.85, 0.85, 0.25],
    [2.45, 0.48, 0.55],
    [1.85, 0.85, 0.25],
  ];

  prismCoords.forEach(([x, y, z], idx) => {
    const prism = new THREE.Mesh(prismGeo, mats.alertPrismMaterial);
    prism.position.set(x, y, z);
    pcbGroup.add(prism);
    alertPrisms.push({ mesh: prism, baseY: y, phase: idx * 1.4 });
  });

  return {
    group,
    pcbGroup,
    update(elapsed, delta, state) {
      // Gentle hover + subtle living tilt on shield core
      group.position.y = 0.05 + Math.sin(elapsed * 1.45) * 0.05;
      outerRingGroup.rotation.z += delta * (state === "high_risk" ? 0.55 : 0.26);
      innerRingGroup.rotation.z -= delta * 0.38;
      innerRingGroup.rotation.x = Math.sin(elapsed * 0.7) * 0.16;

      alertPrisms.forEach((p) => {
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 2.1 + p.phase) * 0.07;
        p.mesh.rotation.y = elapsed * 0.8 + p.phase;
      });
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
    },
  };
}
