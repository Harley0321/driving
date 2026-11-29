import * as THREE from 'three';

/**
 * Single-source-of-truth architectural enclosure coordinates (meters, cockpit local space)
 * shared between CockpitRig 3D mesh construction and mathematical raycast verification.
 */
export const CABIN_SHELL = {
  centerX: 0.22,
  driverEye: {x: 0.0, y: 1.21, z: 0.30},
  // Interior clear span & wall thickness
  leftWallInnerX: -0.45,
  rightWallInnerX: 0.89,
  leftWallCenterX: -0.50,
  rightWallCenterX: 0.94,
  wallThickness: 0.10,

  // Full cabin Z span (firewall to rear bulkhead)
  frontFirewallZ: -0.99,
  rearBulkheadZ: 0.78,
  floor: {
    x: 0.22,
    y: 0.03,
    z: -0.09,
    width: 1.60,
    height: 0.065,
    depth: 1.90,
  },
  toeBoard: {
    x: 0.22,
    y: 0.235,
    z: -0.865,
    width: 1.60,
    height: 0.52,
    depth: 0.08,
    rotX: -0.594,
  },
  firewall: {
    x: 0.22,
    y: 0.64,
    z: -0.99,
    width: 1.60,
    height: 0.56,
    depth: 0.09,
  },
  cowlDeck: {
    x: 0.22,
    y: 0.842,
    z: -0.845,
    width: 1.60,
    height: 0.104,
    depth: 0.36,
  },
  rockerSill: {
    y: 0.145,
    z: -0.09,
    width: 0.12,
    height: 0.27,
    depth: 1.90,
  },
  frontKickPanel: {
    y: 0.48,
    z: -0.86,
    width: 0.12,
    height: 0.88,
    depth: 0.38,
  },
  dashEndCap: {
    y: 0.74,
    z: -0.71,
    width: 0.14,
    height: 0.36,
    depth: 0.48,
  },
  tunnelBase: {
    x: 0.275,
    y: 0.275,
    z: -0.14,
    width: 0.29,
    height: 0.45,
    depth: 1.68,
  },
  doorBody: {
    y: 0.56,
    z: -0.27,
    width: 0.09,
    height: 0.69,
    depth: 1.12,
  },
  bPillar: {
    y: 0.93,
    z: 0.295,
    width: 0.11,
    height: 1.46,
    depth: 0.12,
  },
  rearQuarterLower: {
    y: 0.48,
    z: 0.55,
    width: 0.11,
    height: 0.89,
    depth: 0.58,
  },
  cPillar: {
    y: 1.28,
    z: 0.73,
    width: 0.11,
    height: 0.82,
    depth: 0.22,
  },
  rearBulkhead: {
    x: 0.22,
    y: 0.48,
    z: 0.785,
    width: 1.60,
    height: 0.92,
    depth: 0.09,
  },
  rearShelf: {
    x: 0.22,
    y: 0.855,
    z: 0.68,
    width: 1.56,
    height: 0.07,
    depth: 0.32,
  },
  rearHeader: {
    x: 0.22,
    y: 1.625,
    z: 0.75,
    width: 1.56,
    height: 0.13,
    depth: 0.20,
  },
  roofCanopy: {
    x: 0.22,
    y: 1.67,
    z: 0.14,
    width: 1.52,
    height: 0.08,
    depth: 1.42,
  },
  cantrail: {
    y: 1.635,
    z: 0.14,
    width: 0.11,
    height: 0.09,
    depth: 1.42,
  },
  aPillar: {
    leftX: -0.485,
    rightX: 0.925,
    y: 1.31,
    z: -0.66,
    rotX: 0.58,
    rotZMag: 0.15,
    length: 1.00,
  },
  windshield: {
    x: 0.22,
    y: 1.29,
    z: -0.66,
    rotX: 0.58,
    bottomHalfW: 0.80,
    topHalfW: 0.72,
    bottomY: -0.52,
    topY: 0.49,
  },
} as const;

export interface EnclosureAuditResult {
  totalRays: number;
  opaqueHits: number;
  glassHits: number;
  escapedRays: Array<{
    yawDeg: number;
    pitchDeg: number;
    dir: [number, number, number];
  }>;
}

/**
 * Builds simplified watertight proxy geometry matching `CABIN_SHELL` so automated
 * unit tests can verify with Three.js Raycaster that zero sightlines escape through
 * floor/firewall/sill/door/pillar/roof seams.
 */
export function buildCabinEnclosureProxy(): {
  root: THREE.Group;
  opaqueMeshes: THREE.Mesh[];
  glassMeshes: THREE.Mesh[];
  dispose: () => void;
} {
  const root = new THREE.Group();
  const opaqueMeshes: THREE.Mesh[] = [];
  const glassMeshes: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const opaqueMat = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const glassMat = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    isGlass = false,
    rotX = 0,
    rotZ = 0
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const m = new THREE.Mesh(g, isGlass ? glassMat : opaqueMat);
    m.position.set(x, y, z);
    m.rotation.set(rotX, 0, rotZ);
    root.add(m);
    if (isGlass) glassMeshes.push(m);
    else opaqueMeshes.push(m);
  };

  const s = CABIN_SHELL;

  // Floor, firewall, toe-board, cowl deck, rear bulkhead, shelf, roof
  addBox(s.floor.width, s.floor.height, s.floor.depth, s.floor.x, s.floor.y, s.floor.z);
  addBox(
    s.toeBoard.width,
    s.toeBoard.height,
    s.toeBoard.depth,
    s.toeBoard.x,
    s.toeBoard.y,
    s.toeBoard.z,
    false,
    s.toeBoard.rotX
  );
  addBox(
    s.firewall.width,
    s.firewall.height,
    s.firewall.depth,
    s.firewall.x,
    s.firewall.y,
    s.firewall.z
  );
  addBox(
    s.cowlDeck.width,
    s.cowlDeck.height,
    s.cowlDeck.depth,
    s.cowlDeck.x,
    s.cowlDeck.y,
    s.cowlDeck.z
  );
  addBox(
    s.tunnelBase.width,
    s.tunnelBase.height,
    s.tunnelBase.depth,
    s.tunnelBase.x,
    s.tunnelBase.y,
    s.tunnelBase.z
  );
  addBox(
    s.rearBulkhead.width,
    s.rearBulkhead.height,
    s.rearBulkhead.depth,
    s.rearBulkhead.x,
    s.rearBulkhead.y,
    s.rearBulkhead.z
  );
  addBox(
    s.rearShelf.width,
    s.rearShelf.height,
    s.rearShelf.depth,
    s.rearShelf.x,
    s.rearShelf.y,
    s.rearShelf.z
  );
  addBox(
    s.rearHeader.width,
    s.rearHeader.height,
    s.rearHeader.depth,
    s.rearHeader.x,
    s.rearHeader.y,
    s.rearHeader.z
  );
  addBox(
    s.roofCanopy.width,
    s.roofCanopy.height,
    s.roofCanopy.depth,
    s.roofCanopy.x,
    s.roofCanopy.y,
    s.roofCanopy.z
  );

  // Side structure + windows (Left & Right)
  for (const side of [-1, 1]) {
    const wx = side === -1 ? s.leftWallCenterX : s.rightWallCenterX;
    addBox(s.rockerSill.width, s.rockerSill.height, s.rockerSill.depth, wx, s.rockerSill.y, s.rockerSill.z);
    addBox(
      s.frontKickPanel.width,
      s.frontKickPanel.height,
      s.frontKickPanel.depth,
      wx,
      s.frontKickPanel.y,
      s.frontKickPanel.z
    );
    addBox(
      s.dashEndCap.width,
      s.dashEndCap.height,
      s.dashEndCap.depth,
      wx,
      s.dashEndCap.y,
      s.dashEndCap.z
    );
    addBox(s.doorBody.width, s.doorBody.height, s.doorBody.depth, wx, s.doorBody.y, s.doorBody.z);
    addBox(s.bPillar.width, s.bPillar.height, s.bPillar.depth, wx, s.bPillar.y, s.bPillar.z);
    addBox(
      s.rearQuarterLower.width,
      s.rearQuarterLower.height,
      s.rearQuarterLower.depth,
      wx,
      s.rearQuarterLower.y,
      s.rearQuarterLower.z
    );
    addBox(s.cPillar.width, s.cPillar.height, s.cPillar.depth, wx, s.cPillar.y, s.cPillar.z);
    addBox(s.cantrail.width, s.cantrail.height, s.cantrail.depth, wx, s.cantrail.y, s.cantrail.z);

    // A-pillar & lower A-pillar gusset + mirror sail
    addBox(
      0.088,
      s.aPillar.length,
      0.088,
      side === -1 ? s.aPillar.leftX : s.aPillar.rightX,
      s.aPillar.y,
      s.aPillar.z,
      false,
      s.aPillar.rotX,
      side * s.aPillar.rotZMag
    );
    addBox(0.09, 0.24, 0.34, wx, 0.96, -0.78);

    // Side door window glass + sash frame + rear quarter glass (overlapping cleanly behind A/B/C pillars & sill)
    const doorWinShape = new THREE.Shape();
    doorWinShape.moveTo(-0.94, 0.87);
    doorWinShape.lineTo(0.32, 0.87);
    doorWinShape.lineTo(0.32, 1.66);
    doorWinShape.lineTo(-0.46, 1.66);
    doorWinShape.closePath();
    const doorWinGeo = new THREE.ShapeGeometry(doorWinShape);
    doorWinGeo.rotateY(-Math.PI / 2);
    geos.push(doorWinGeo);
    const doorWin = new THREE.Mesh(doorWinGeo, glassMat);
    doorWin.position.x = wx;
    root.add(doorWin);
    glassMeshes.push(doorWin);

    addBox(0.014, 0.80, 0.46, wx, 1.26, 0.51, true);
  }

  // Windshield & rear window glazing
  const wsShape = new THREE.Shape();
  wsShape.moveTo(-s.windshield.bottomHalfW, s.windshield.bottomY);
  wsShape.lineTo(s.windshield.bottomHalfW, s.windshield.bottomY);
  wsShape.lineTo(s.windshield.topHalfW, s.windshield.topY);
  wsShape.lineTo(-s.windshield.topHalfW, s.windshield.topY);
  wsShape.closePath();
  const wsGeo = new THREE.ShapeGeometry(wsShape);
  geos.push(wsGeo);
  const wsMesh = new THREE.Mesh(wsGeo, glassMat);
  wsMesh.position.set(s.windshield.x, s.windshield.y, s.windshield.z);
  wsMesh.rotation.x = s.windshield.rotX;
  root.add(wsMesh);
  glassMeshes.push(wsMesh);

  addBox(1.48, 0.78, 0.02, s.centerX, 1.25, 0.76, true);

  root.updateMatrixWorld(true);

  return {
    root,
    opaqueMeshes,
    glassMeshes,
    dispose: () => {
      for (const g of geos) g.dispose();
      opaqueMat.dispose();
      glassMat.dispose();
    },
  };
}

/**
 * Sweeps a full 360-degree spherical ray grid around `origin` to detect any
 * unsealed exterior leaks.
 * - Any ray escaping both opaque structure and glazing (`escapedRays`) is a hole.
 * - Any ray intersecting below `opaqueBelowBeltlineY` (default 0.88m) without hitting
 *   opaque structure is flagged as a below-beltline leak (road/track leaking under
 *   dash, A-pillar corners, doors, or floor).
 */
export function auditCabinEnclosure(
  origin: {readonly x: number; readonly y: number; readonly z: number} = CABIN_SHELL.driverEye,
  options: {
    yawStepDeg?: number;
    pitchStepDeg?: number;
    opaqueBelowBeltlineY?: number;
  } = {}
): EnclosureAuditResult {
  const yawStep = options.yawStepDeg ?? 6;
  const pitchStep = options.pitchStepDeg ?? 6;
  const opaqueBelowBeltlineY = options.opaqueBelowBeltlineY ?? 0.875;

  const proxy = buildCabinEnclosureProxy();
  const allTargets = [...proxy.opaqueMeshes, ...proxy.glassMeshes];
  const raycaster = new THREE.Raycaster();
  const originVec = new THREE.Vector3(origin.x, origin.y, origin.z);
  const dirVec = new THREE.Vector3();

  let totalRays = 0;
  let opaqueHits = 0;
  let glassHits = 0;
  const escapedRays: EnclosureAuditResult['escapedRays'] = [];

  for (let pitchDeg = -84; pitchDeg <= 84; pitchDeg += pitchStep) {
    const pitchRad = THREE.MathUtils.degToRad(pitchDeg);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);

    for (let yawDeg = 0; yawDeg < 360; yawDeg += yawStep) {
      const yawRad = THREE.MathUtils.degToRad(yawDeg);
      dirVec.set(Math.sin(yawRad) * cosP, sinP, -Math.cos(yawRad) * cosP).normalize();

      totalRays++;
      raycaster.set(originVec, dirVec);
      raycaster.far = 4.0;

      const hits = raycaster.intersectObjects(allTargets, false);
      if (hits.length === 0) {
        escapedRays.push({
          yawDeg,
          pitchDeg,
          dir: [
            Number(dirVec.x.toFixed(3)),
            Number(dirVec.y.toFixed(3)),
            Number(dirVec.z.toFixed(3)),
          ],
        });
        continue;
      }

      const first = hits[0];
      const isGlass = proxy.glassMeshes.includes(first.object as THREE.Mesh);
      if (isGlass) {
        glassHits++;
        if (first.point.y < opaqueBelowBeltlineY) {
          // Verify an opaque mesh backs this point below beltline
          const opaqueHitsHere = raycaster.intersectObjects(proxy.opaqueMeshes, false);
          if (opaqueHitsHere.length === 0) {
            escapedRays.push({
              yawDeg,
              pitchDeg,
              dir: [
                Number(dirVec.x.toFixed(3)),
                Number(dirVec.y.toFixed(3)),
                Number(dirVec.z.toFixed(3)),
              ],
            });
          }
        }
      } else {
        opaqueHits++;
      }
    }
  }

  proxy.dispose();
  return {totalRays, opaqueHits, glassHits, escapedRays};
}
