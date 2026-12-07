import * as THREE from "three";
import type { CyberMaterialSet, ThreatVisualState } from "./cyberMaterials";

export interface HotspotRegion {
  id: string;
  name: string;
  code: string;
  lat: number;
  lon: number;
  role: string;
}

export const GLOBE_RADIUS = 1.68;

export const THREAT_HOTSPOTS: HotspotRegion[] = [
  { id: "na", name: "North America Hub", code: "NA", lat: 38, lon: -97, role: "Phishing & Credential Relay" },
  { id: "eu", name: "European Gateway", code: "EU", lat: 50, lon: 11, role: "Banking & KYC Spoofing" },
  { id: "in", name: "India SOC Sector", code: "IN", lat: 21, lon: 78, role: "Digital Arrest & UPI Shield" },
  { id: "ea", name: "East Asia Edge", code: "EA", lat: 35, lon: 116, role: "Malicious APK Distribution" },
  { id: "sa", name: "South America Node", code: "SA", lat: -15, lon: -55, role: "Smishing & Fraud Links" },
];

type LatLon = [number, number];

// Geographic continent polygons in [lon, lat] degrees
const CONTINENT_POLYGONS_GEO: LatLon[][] = [
  // North America
  [
    [-162, 65], [-132, 68], [-94, 70], [-64, 58], [-56, 48], [-76, 36],
    [-82, 26], [-96, 18], [-104, 22], [-116, 32], [-126, 46], [-138, 56],
  ],
  // Greenland
  [
    [-54, 62], [-42, 78], [-22, 76], [-28, 66], [-44, 60],
  ],
  // South America
  [
    [-78, 10], [-62, 10], [-36, -6], [-38, -18], [-52, -34], [-66, -50],
    [-73, -52], [-76, -34], [-80, -10], [-79, 4],
  ],
  // Europe
  [
    [-9, 38], [-6, 52], [4, 58], [18, 66], [36, 66], [42, 50],
    [32, 42], [18, 40], [4, 42], [-6, 37],
  ],
  // Africa
  [
    [-16, 16], [-6, 34], [12, 34], [32, 30], [44, 12], [50, 10],
    [40, -10], [32, -28], [20, -34], [14, -22], [8, 2], [-8, 6],
  ],
  // Asia & India
  [
    [40, 42], [54, 62], [88, 72], [136, 68], [166, 62], [142, 46],
    [122, 36], [116, 22], [102, 10], [92, 22], [80, 10], [70, 22],
    [56, 24], [44, 16], [38, 32],
  ],
  // Japan & SE Asia Islands
  [
    [130, 32], [142, 36], [145, 44], [136, 40],
  ],
  [
    [102, -4], [118, -2], [126, -8], [108, -8],
  ],
  // Australia
  [
    [114, -22], [132, -12], [148, -18], [152, -32], [138, -38], [116, -34],
  ],
];

function pointInPoly(lon: number, lat: number, poly: LatLon[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function latLonToSphereVec3(
  lat: number,
  lon: number,
  radius: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  target.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return target;
}

// Pre-allocated scratch helpers (zero per-frame allocations)
const _upVec = new THREE.Vector3(0, 1, 0);
const _posVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();

export interface ThreatGlobeAssembly {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  update: (elapsed: number, delta: number, state: ThreatVisualState, totalScans: number) => void;
  setHighlightedRegion: (id: string | null) => void;
  dispose: () => void;
}

export function buildThreatGlobe(mats: CyberMaterialSet): ThreatGlobeAssembly {
  const group = new THREE.Group();
  group.name = "ThreatGlobeGroup";

  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];

  // 1. Inner translucent ocean sphere
  const oceanGeo = new THREE.SphereGeometry(GLOBE_RADIUS - 0.03, 40, 32);
  geometries.push(oceanGeo);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.globeOceanCore);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 2. Subtle geodesic wireframe shell
  const icoGeo = new THREE.IcosahedronGeometry(GLOBE_RADIUS + 0.005, 3);
  const wireGeo = new THREE.WireframeGeometry(icoGeo);
  icoGeo.dispose();
  geometries.push(wireGeo);
  const wireLines = new THREE.LineSegments(wireGeo, mats.globeWireframe);
  group.add(wireLines);

  // 3. Equator & Polar Orbital Latitude Rings
  const eqGeo = new THREE.TorusGeometry(GLOBE_RADIUS + 0.14, 0.009, 10, 96);
  geometries.push(eqGeo);
  const eqMat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.35,
  });
  localMaterials.push(eqMat);
  const eqRing = new THREE.Mesh(eqGeo, eqMat);
  eqRing.rotation.x = Math.PI / 2;
  group.add(eqRing);

  // 4. Instanced 3D Continent Matrix Dots
  const dotCoords: { lat: number; lon: number }[] = [];
  for (let lat = -58; lat <= 78; lat += 4.2) {
    const lonStep = Math.max(4.2, 4.2 / Math.max(0.28, Math.cos(THREE.MathUtils.degToRad(lat))));
    for (let lon = -178; lon <= 178; lon += lonStep) {
      if (CONTINENT_POLYGONS_GEO.some((poly) => pointInPoly(lon, lat, poly))) {
        dotCoords.push({ lat, lon });
      }
    }
  }

  const dotGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.022, 6);
  geometries.push(dotGeo);
  const dotInstances = new THREE.InstancedMesh(
    dotGeo,
    mats.globeDotMaterial,
    dotCoords.length
  );
  dotInstances.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  for (let i = 0; i < dotCoords.length; i++) {
    const { lat, lon } = dotCoords[i];
    latLonToSphereVec3(lat, lon, GLOBE_RADIUS + 0.01, _posVec);
    const normal = _posVec.clone().normalize();
    _quat.setFromUnitVectors(_upVec, normal);
    _mat4.compose(_posVec, _quat, _scaleVec);
    dotInstances.setMatrixAt(i, _mat4);
  }
  dotInstances.instanceMatrix.needsUpdate = true;
  dotInstances.computeBoundingSphere();
  group.add(dotInstances);

  // 5. Threat Hotspot Beacons + Raycast Hit Targets
  const beaconBaseGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.028, 16);
  const spireGeo = new THREE.CylinderGeometry(0.012, 0.022, 0.24, 12);
  const pulseRingGeo = new THREE.RingGeometry(0.065, 0.095, 24);
  const hitGeo = new THREE.SphereGeometry(0.22, 12, 12);
  geometries.push(beaconBaseGeo, spireGeo, pulseRingGeo, hitGeo);

  const hitMeshes: THREE.Mesh[] = [];
  const beaconEntries: {
    id: string;
    beaconMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshBasicMaterial;
    ringMesh: THREE.Mesh;
    spireMesh: THREE.Mesh;
    phase: number;
  }[] = [];

  THREAT_HOTSPOTS.forEach((spot, idx) => {
    const surfacePos = latLonToSphereVec3(spot.lat, spot.lon, GLOBE_RADIUS + 0.015);
    const normal = surfacePos.clone().normalize();

    const spotGroup = new THREE.Group();
    spotGroup.position.copy(surfacePos);
    spotGroup.quaternion.setFromUnitVectors(_upVec, normal);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#fb7185"),
      emissive: new THREE.Color("#f43f5e"),
      emissiveIntensity: 1.2,
      roughness: 0.28,
      metalness: 0.4,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#fb7185"),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    localMaterials.push(beaconMat, ringMat, hitMat);

    const baseMesh = new THREE.Mesh(beaconBaseGeo, beaconMat);
    const spireMesh = new THREE.Mesh(spireGeo, beaconMat);
    spireMesh.position.y = 0.13;

    const ringMesh = new THREE.Mesh(pulseRingGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.025;

    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.12;
    hitMesh.userData.hotspot = spot;
    hitMeshes.push(hitMesh);

    spotGroup.add(baseMesh, spireMesh, ringMesh, hitMesh);
    group.add(spotGroup);

    beaconEntries.push({
      id: spot.id,
      beaconMat,
      ringMat,
      ringMesh,
      spireMesh,
      phase: idx * 1.15,
    });
  });

  // 6. 3D Curved Threat Arcs + Animated Data Packets
  const arcPairs: [HotspotRegion, HotspotRegion][] = [
    [THREAT_HOTSPOTS[0], THREAT_HOTSPOTS[1]],
    [THREAT_HOTSPOTS[1], THREAT_HOTSPOTS[2]],
    [THREAT_HOTSPOTS[3], THREAT_HOTSPOTS[2]],
    [THREAT_HOTSPOTS[4], THREAT_HOTSPOTS[1]],
  ];

  const packetGeo = new THREE.SphereGeometry(0.038, 12, 12);
  geometries.push(packetGeo);

  const arcRunners: {
    curve: THREE.QuadraticBezierCurve3;
    packet: THREE.Mesh;
    speed: number;
    offset: number;
  }[] = [];

  arcPairs.forEach(([a, b], idx) => {
    const start = latLonToSphereVec3(a.lat, a.lon, GLOBE_RADIUS + 0.03);
    const end = latLonToSphereVec3(b.lat, b.lon, GLOBE_RADIUS + 0.03);
    const mid = start
      .clone()
      .add(end)
      .multiplyScalar(0.5)
      .normalize()
      .multiplyScalar(GLOBE_RADIUS + 0.56 + (idx % 2) * 0.12);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.012, 8, false);
    geometries.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, mats.arcMaterial);
    group.add(tubeMesh);

    const packet = new THREE.Mesh(packetGeo, mats.packetMaterial);
    group.add(packet);
    arcRunners.push({
      curve,
      packet,
      speed: 0.28 + idx * 0.06,
      offset: idx * 0.25,
    });
  });

  // Initial rotation so North America / Europe / India face the camera well
  group.rotation.y = -Math.PI * 0.62;
  group.rotation.x = 0.2;

  let highlightedId: string | null = null;

  return {
    group,
    hitMeshes,
    setHighlightedRegion(id: string | null) {
      highlightedId = id;
    },
    update(elapsed, delta, state, totalScans) {
      group.rotation.y += delta * 0.12;

      const isHigh = state === "high_risk";
      const isSuspicious = state === "suspicious";

      beaconEntries.forEach((entry, idx) => {
        const isHighlighted = highlightedId === entry.id;
        const pulse = (elapsed * (isHigh ? 1.6 : 1.0) + entry.phase) % 1;
        const ringScale = 0.9 + pulse * (isHighlighted ? 2.1 : 1.55);
        entry.ringMesh.scale.setScalar(ringScale);
        entry.ringMat.opacity = Math.max(0.05, (1 - pulse) * (isHighlighted ? 1 : 0.78));

        const spireScale = isHighlighted ? 1.45 : isHigh ? 1.2 : 1.0;
        entry.spireMesh.scale.set(
          isHighlighted ? 1.3 : 1,
          spireScale,
          isHighlighted ? 1.3 : 1
        );

        if (isHighlighted) {
          entry.beaconMat.color.set("#ffffff");
          entry.beaconMat.emissive.set("#38bdf8");
          entry.ringMat.color.set("#ffffff");
        } else if (isHigh || (totalScans > 0 && idx < 2 && isSuspicious)) {
          entry.beaconMat.color.set("#fb7185");
          entry.beaconMat.emissive.set("#f43f5e");
          entry.ringMat.color.set("#fb7185");
        } else if (isSuspicious) {
          entry.beaconMat.color.set("#fbbf24");
          entry.beaconMat.emissive.set("#f59e0b");
          entry.ringMat.color.set("#fbbf24");
        } else {
          entry.beaconMat.color.set("#38bdf8");
          entry.beaconMat.emissive.set("#0ea5e9");
          entry.ringMat.color.set("#38bdf8");
        }
      });

      arcRunners.forEach((runner) => {
        const t = (elapsed * runner.speed + runner.offset) % 1;
        runner.curve.getPointAt(t, _posVec);
        runner.packet.position.copy(_posVec);
      });
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      localMaterials.forEach((m) => m.dispose());
    },
  };
}
