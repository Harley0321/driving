import * as THREE from 'three';
import * as xb from 'xrblocks';
import {
  DEFAULT_CAR,
  GEAR_LABELS,
  TUTORIAL_STEPS,
} from '../constants';
import type {
  CarPreset,
  ControlInputs,
  DrivetrainState,
  Gear,
  ScenarioId,
  TutorialStep,
  WeatherId,
} from '../types';
import {
  getCarInteriorSpec,
  type CarInteriorSpec,
  type SteeringWheelStyle,
} from './cockpitSpecs';
import {
  createBrushedMetalTexture,
  createBurlWalnutTexture,
  createCarbonWeaveTexture,
  createPerforatedLeatherTexture,
} from './materials';

const SHIFTER_SLOTS: Record<Gear, {x: number; z: number}> = {
  [-1]: {x: 0.042, z: 0.042}, // Reverse: bottom-right
  0: {x: 0, z: 0},
  1: {x: -0.042, z: -0.042}, // 1st: top-left
  2: {x: -0.042, z: 0.042}, // 2nd: bottom-left
  3: {x: 0, z: -0.042}, // 3rd: top-center
  4: {x: 0, z: 0.042}, // 4th: bottom-center
  5: {x: 0.042, z: -0.042}, // 5th: top-right
  6: {x: 0.042, z: 0.042}, // 6th: bottom-right
};

export interface CockpitCallbacks {
  onIgnitionClick: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onCycleWeather: () => void;
  onCycleCar: () => void;
  onWheelSteerOverride: (steer: number | null) => void;
}

export class CockpitRig extends xb.Script {
  private wheelPivot = new THREE.Group();
  private wheelObject!: THREE.Group;
  private wheelVariants: Record<SteeringWheelStyle, THREE.Group> = {
    hyper_flat: new THREE.Group(),
    sport_round: new THREE.Group(),
    luxury_classic: new THREE.Group(),
  };
  private wheelShiftLedMats: THREE.MeshStandardMaterial[] = [];
  private turnStalkPivot = new THREE.Group();

  private shifterPivot = new THREE.Group();
  private gatedPlateGroup = new THREE.Group();
  private bootedGaiterGroup = new THREE.Group();
  private handbrakePivot = new THREE.Group();

  private clutchPedalPivot = new THREE.Group();
  private brakePedalPivot = new THREE.Group();
  private throttlePedalPivot = new THREE.Group();
  private wiperLeftPivot = new THREE.Group();
  private wiperRightPivot = new THREE.Group();

  // Dynamic per-car PBR materials & textures
  private bodyPaintMat!: THREE.MeshPhysicalMaterial;
  private upholsteryMat!: THREE.MeshStandardMaterial;
  private secondaryLeatherMat!: THREE.MeshStandardMaterial;
  private alcantaraMat!: THREE.MeshStandardMaterial;
  private stitchAccentMat!: THREE.MeshStandardMaterial;
  private trimInlayMat!: THREE.MeshPhysicalMaterial;
  private metalTrimMat!: THREE.MeshStandardMaterial;
  private chromeMat!: THREE.MeshStandardMaterial;
  private shiftKnobMat!: THREE.MeshPhysicalMaterial;
  private ambientLedMat!: THREE.MeshStandardMaterial;
  private startBtnGlowMat!: THREE.MeshStandardMaterial;
  private clutchPadMaterial!: THREE.MeshStandardMaterial;
  private wheelBiteLedMat!: THREE.MeshStandardMaterial;

  private carbonTex!: THREE.CanvasTexture;
  private brushedMetalTex!: THREE.CanvasTexture;
  private walnutTex!: THREE.CanvasTexture;
  private leatherTex!: THREE.CanvasTexture;
  private perforatedLeatherTex!: THREE.CanvasTexture;

  private headlightBeamLeft!: THREE.SpotLight;
  private headlightBeamRight!: THREE.SpotLight;

  // Instrument cluster canvas
  private dashCanvas!: HTMLCanvasElement;
  private dashCtx!: CanvasRenderingContext2D;
  private dashTexture!: THREE.CanvasTexture;

  // Center infotainment screen canvas
  private infoCanvas!: HTMLCanvasElement;
  private infoCtx!: CanvasRenderingContext2D;
  private infoTexture!: THREE.CanvasTexture;

  // Analog dash chronometer canvas
  private chronoCanvas!: HTMLCanvasElement;
  private chronoCtx!: CanvasRenderingContext2D;
  private chronoTexture!: THREE.CanvasTexture;

  private lastDashDrawMs = 0;
  private activeCar: CarPreset = DEFAULT_CAR;
  private activeSpec: CarInteriorSpec = getCarInteriorSpec(DEFAULT_CAR);

  // Spatial XR companion card (for VR headset users)
  public vrCard!: xb.UICard;
  private vrStatusText!: xb.UIText;
  private vrShiftText!: xb.UIText;
  private vrInstructionText!: xb.UIText;

  private shifterPos = new THREE.Vector2(0, 0);
  private wiperPhase = 0;
  private signalBlinkTime = 0;
  private callbacks: CockpitCallbacks;
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableTextures: THREE.Texture[] = [];

  constructor(callbacks: CockpitCallbacks) {
    super();
    this.callbacks = callbacks;
    this.name = 'Manual Car Cockpit';
    this.initInteriorTexturesAndMaterials();
    this.buildCabin();
    this.buildDoorPanelsAndSeats();
    this.buildSteeringWheel();
    this.buildDashboardCluster();
    this.buildInfotainmentAndChrono();
    this.buildShifterAndHandbrake();
    this.buildPedals();
    this.buildWipersAndLights();
    this.buildVrCompanionCard();
    this.applyCar(DEFAULT_CAR);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }

  private initInteriorTexturesAndMaterials(): void {
    this.carbonTex = this.trackTex(createCarbonWeaveTexture(4));
    this.brushedMetalTex = this.trackTex(createBrushedMetalTexture(4));
    this.walnutTex = this.trackTex(createBurlWalnutTexture(4));
    this.leatherTex = this.trackTex(createPerforatedLeatherTexture(false, 4));
    this.perforatedLeatherTex = this.trackTex(
      createPerforatedLeatherTexture(true, 4)
    );

    this.upholsteryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1e26,
        map: this.leatherTex,
        roughness: 0.72,
        metalness: 0.05,
      })
    );

    this.secondaryLeatherMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b442a,
        map: this.leatherTex,
        roughness: 0.68,
        metalness: 0.06,
      })
    );

    this.alcantaraMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161920,
        map: this.perforatedLeatherTex,
        roughness: 0.9,
        metalness: 0.03,
      })
    );

    this.stitchAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a373,
        roughness: 0.55,
        metalness: 0.08,
      })
    );

    this.trimInlayMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: this.carbonTex,
        roughness: 0.24,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      })
    );

    this.metalTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: this.brushedMetalTex,
        roughness: 0.28,
        metalness: 0.86,
      })
    );

    this.chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        roughness: 0.14,
        metalness: 0.96,
      })
    );

    this.shiftKnobMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd1d5db,
        roughness: 0.22,
        metalness: 0.65,
        clearcoat: 0.6,
        clearcoatRoughness: 0.16,
      })
    );

    this.bodyPaintMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: DEFAULT_CAR.paintHex,
        roughness: 0.2,
        metalness: 0.48,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      })
    );

    this.ambientLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      })
    );

    this.startBtnGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.5,
        roughness: 0.32,
        metalness: 0.35,
      })
    );
  }

  private buildCabin(): void {
    const carpetMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f1218,
        roughness: 0.95,
        metalness: 0.02,
      })
    );
    const darkPlasticMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x12151b,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    const headlinerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d2129,
        roughness: 0.92,
        metalness: 0.03,
      })
    );
    const mirrorGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        roughness: 0.06,
        metalness: 0.94,
        clearcoat: 1.0,
      })
    );

    // Soft interior cabin dome & dash fill lights so leather, stitching, walnut/carbon & metal read crisply
    const cabinDomeLight = new THREE.PointLight(0xf1f5f9, 1.35, 3.2, 1.35);
    cabinDomeLight.position.set(0.18, 1.48, -0.18);
    this.add(cabinDomeLight);

    const dashBounceLight = new THREE.PointLight(0xe2e8f0, 0.75, 2.1, 1.35);
    dashBounceLight.position.set(0.16, 1.02, -0.20);
    this.add(dashBounceLight);

    // 1. Cabin floor, footwell carpet & recessed driver mat
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.56, 0.06, 1.85)),
      carpetMat
    );
    floor.position.set(0.22, 0.03, -0.34);
    floor.xb = {pointerEvents: 'none'};
    this.add(floor);

    const floorMat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.012, 0.52)),
      darkPlasticMat
    );
    floorMat.position.set(0.0, 0.065, -0.34);
    floorMat.xb = {pointerEvents: 'none'};
    this.add(floorMat);

    // 2. Two-tier sculpted padded dashboard cowl (upper leather + lower bolster + stitched seam)
    const upperDashShape = new THREE.Shape();
    upperDashShape.moveTo(-0.22, -0.12);
    upperDashShape.lineTo(0.21, -0.12);
    upperDashShape.quadraticCurveTo(0.22, 0.05, 0.08, 0.075);
    upperDashShape.lineTo(-0.14, 0.07);
    upperDashShape.quadraticCurveTo(-0.22, 0.02, -0.22, -0.12);
    const upperDashGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(upperDashShape, {
        depth: 1.42,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.016,
        bevelSegments: 3,
      })
    );
    upperDashGeo.translate(0, 0, -0.71);
    upperDashGeo.rotateY(Math.PI / 2);
    const dashUpper = new THREE.Mesh(upperDashGeo, this.upholsteryMat);
    dashUpper.position.set(0.22, 0.79, -0.72);
    dashUpper.xb = {pointerEvents: 'none'};
    this.add(dashUpper);

    // Lower knee bolster & passenger glovebox fascia
    const dashLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.19, 0.24)),
      this.secondaryLeatherMat
    );
    dashLower.position.set(0.22, 0.675, -0.68);
    dashLower.xb = {pointerEvents: 'none'};
    this.add(dashLower);

    // Contrast stitched brow line across dash lip
    const browStitch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.40, 0.005, 0.006)),
      this.stitchAccentMat
    );
    browStitch.position.set(0.22, 0.854, -0.506);
    this.add(browStitch);

    // Carbon / Walnut / Titanium dashboard inlay fascia strip (passenger + left side)
    const dashInlayRight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.068, 0.022)),
      this.trimInlayMat
    );
    dashInlayRight.position.set(0.58, 0.798, -0.522);
    this.add(dashInlayRight);

    const dashInlayLeft = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 0.068, 0.022)),
      this.trimInlayMat
    );
    dashInlayLeft.position.set(-0.36, 0.798, -0.522);
    this.add(dashInlayLeft);

    // Subtle ambient LED light strip tucked under the dash inlay
    const ambientStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.38, 0.0045, 0.008)),
      this.ambientLedMat
    );
    ambientStrip.position.set(0.22, 0.758, -0.514);
    this.add(ambientStrip);

    // Clean symmetric extruded leather instrument binnacle hood framing the cluster snugly
    const binnacleArchShape = new THREE.Shape();
    const archSteps = 32;
    const outerRx = 0.218;
    const outerRy = 0.108;
    const innerRx = 0.194;
    const innerRy = 0.086;
    for (let i = 0; i <= archSteps; i++) {
      const a = Math.PI - (i / archSteps) * Math.PI;
      const x = Math.cos(a) * outerRx;
      const y = Math.sin(a) * outerRy;
      if (i === 0) binnacleArchShape.moveTo(x, -0.048);
      binnacleArchShape.lineTo(x, y);
    }
    binnacleArchShape.lineTo(outerRx, -0.048);
    binnacleArchShape.lineTo(innerRx, -0.048);
    for (let i = 0; i <= archSteps; i++) {
      const a = (i / archSteps) * Math.PI;
      binnacleArchShape.lineTo(Math.cos(a) * innerRx, Math.sin(a) * innerRy);
    }
    binnacleArchShape.lineTo(-innerRx, -0.048);
    binnacleArchShape.closePath();

    const binnacleGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(binnacleArchShape, {
        depth: 0.135,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 3,
      })
    );
    const binnacleMesh = new THREE.Mesh(binnacleGeo, this.upholsteryMat);
    binnacleMesh.position.set(0, 0.896, -0.62);
    binnacleMesh.rotation.x = -0.06;
    binnacleMesh.xb = {pointerEvents: 'none'};
    this.add(binnacleMesh);

    // 3. Four machined turbine air vents mounted proud on the dash face
    const ventPositions: Array<[number, number, number, number]> = [
      [-0.38, 0.798, -0.498, 0.14],
      [0.215, 0.798, -0.502, -0.04],
      [0.485, 0.798, -0.502, 0.06],
      [0.82, 0.798, -0.498, -0.14],
    ];
    const ventOuterGeo = this.trackGeo(new THREE.TorusGeometry(0.032, 0.005, 10, 24));
    const ventCoreGeo = this.trackGeo(new THREE.CylinderGeometry(0.029, 0.029, 0.018, 20));
    const ventVaneGeo = this.trackGeo(new THREE.BoxGeometry(0.052, 0.003, 0.012));
    const ventPipGeo = this.trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.014, 10));

    for (const [vx, vy, vz, yaw] of ventPositions) {
      const ventGroup = new THREE.Group();
      ventGroup.position.set(vx, vy, vz);
      ventGroup.rotation.y = yaw;
      const ring = new THREE.Mesh(ventOuterGeo, this.chromeMat);
      const core = new THREE.Mesh(ventCoreGeo, darkPlasticMat);
      core.rotation.x = Math.PI / 2;
      core.position.z = -0.006;
      const v1 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      v1.position.y = 0.011;
      const v2 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      const v3 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      v3.position.y = -0.011;
      const pip = new THREE.Mesh(ventPipGeo, this.chromeMat);
      pip.rotation.x = Math.PI / 2;
      pip.position.z = 0.006;
      ventGroup.add(ring, core, v1, v2, v3, pip);
      this.add(ventGroup);
    }

    // 4. Sculpted transmission tunnel & bridge deck (center stack fascia now unified with infotainment screen)
    const tunnelBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.88)),
      this.secondaryLeatherMat
    );
    tunnelBody.position.set(0.32, 0.47, -0.14);
    this.add(tunnelBody);

    // Top trim bridge deck around shifter & cupholders
    const consoleDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.25, 0.025, 0.62)),
      this.trimInlayMat
    );
    consoleDeck.position.set(0.32, 0.648, -0.22);
    this.add(consoleDeck);

    // Twin metallic cupholder rings behind shifter
    const cupWellGeo = this.trackGeo(new THREE.CylinderGeometry(0.036, 0.032, 0.03, 20));
    const cupRingGeo = this.trackGeo(new THREE.TorusGeometry(0.037, 0.0035, 8, 22));
    for (const cz of [-0.07, -0.155]) {
      const well = new THREE.Mesh(cupWellGeo, darkPlasticMat);
      well.position.set(0.355, 0.652, cz);
      const ring = new THREE.Mesh(cupRingGeo, this.metalTrimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0.355, 0.663, cz);
      this.add(well, ring);
    }

    // Center leather-padded armrest behind tunnel
    const armrest = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.34)),
      this.upholsteryMat
    );
    armrest.position.set(0.32, 0.70, 0.14);
    this.add(armrest);

    const armrestStitch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.006, 0.30)),
      this.stitchAccentMat
    );
    armrestStitch.position.set(0.32, 0.744, 0.14);
    this.add(armrestStitch);

    // 5. Sculpted low-profile car hood with twin fender ridges visible cleanly through windshield
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-0.78, 0.0);
    hoodShape.lineTo(0.78, 0.0);
    hoodShape.lineTo(0.66, 1.30);
    hoodShape.quadraticCurveTo(0, 1.38, -0.66, 1.30);
    hoodShape.closePath();
    const hoodGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hoodShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.02,
        bevelSegments: 3,
      })
    );
    hoodGeo.rotateX(-Math.PI / 2);
    const hoodPos = hoodGeo.attributes.position;
    for (let i = 0; i < hoodPos.count; i++) {
      const px = hoodPos.getX(i);
      const py = hoodPos.getY(i);
      const pz = hoodPos.getZ(i);
      const centerDome = Math.exp(-px * px * 6.5) * 0.018;
      const fenderBump =
        (Math.exp(-Math.pow(px + 0.58, 2) * 26) +
          Math.exp(-Math.pow(px - 0.58, 2) * 26)) *
        0.042;
      const noseSlope = Math.max(0, -pz) * -0.07;
      hoodPos.setY(i, py + centerDome + fenderBump + noseSlope);
    }
    hoodGeo.computeVertexNormals();
    const carHood = new THREE.Mesh(hoodGeo, this.bodyPaintMat);
    carHood.position.set(0.22, 0.815, -0.90);
    carHood.xb = {pointerEvents: 'none'};
    this.add(carHood);

    // Black cowl scuttle grille tucked below windshield base
    const cowlPanel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.44, 0.025, 0.12)),
      darkPlasticMat
    );
    cowlPanel.position.set(0.22, 0.855, -0.86);
    this.add(cowlPanel);

    // 6. Slim Alcantara-trimmed A-pillars, roof header & twin sun visors
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.94, 0.072));
    const leftPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    leftPillar.position.set(-0.485, 1.31, -0.66);
    leftPillar.rotation.x = 0.58;
    leftPillar.rotation.z = -0.15;
    this.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    rightPillar.position.set(0.925, 1.31, -0.66);
    rightPillar.rotation.x = 0.58;
    rightPillar.rotation.z = 0.15;
    this.add(rightPillar);

    const roofHeader = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.38, 0.068, 0.30)),
      headlinerMat
    );
    roofHeader.position.set(0.22, 1.66, -0.40);
    this.add(roofHeader);

    // Sun visors tucked flush against upper header
    const visorGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.022, 0.13));
    const visorL = new THREE.Mesh(visorGeo, this.alcantaraMat);
    visorL.position.set(-0.08, 1.622, -0.42);
    visorL.rotation.x = 0.18;
    const visorR = new THREE.Mesh(visorGeo, this.alcantaraMat);
    visorR.position.set(0.52, 1.622, -0.42);
    visorR.rotation.x = 0.18;
    this.add(visorL, visorR);

    // Overhead dome console bezel
    const overheadConsole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.028, 0.14)),
      darkPlasticMat
    );
    overheadConsole.position.set(0.22, 1.615, -0.42);
    this.add(overheadConsole);

    // 7. Frameless Interior Rearview Mirror mounted cleanly to windshield header
    const mirrorStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 10)),
      darkPlasticMat
    );
    mirrorStem.position.set(0.22, 1.57, -0.47);
    mirrorStem.rotation.x = 0.38;
    this.add(mirrorStem);

    const rearviewHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.056, 0.018)),
      darkPlasticMat
    );
    rearviewHousing.position.set(0.22, 1.505, -0.50);
    rearviewHousing.rotation.x = 0.06;
    rearviewHousing.rotation.y = -0.14;
    this.add(rearviewHousing);

    const rearviewGlass = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.198, 0.046)),
      mirrorGlassMat
    );
    rearviewGlass.position.set(0.22, 1.505, -0.490);
    rearviewGlass.rotation.x = 0.06;
    rearviewGlass.rotation.y = -0.14;
    this.add(rearviewGlass);

    // 8. Tapered trapezoid windshield glass aligned cleanly (+0.58 rad) between A-pillars
    const wsShape = new THREE.Shape();
    wsShape.moveTo(-0.67, -0.44);
    wsShape.lineTo(0.67, -0.44);
    wsShape.lineTo(0.56, 0.44);
    wsShape.lineTo(-0.56, 0.44);
    wsShape.closePath();
    const wsGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.04,
        roughness: 0.06,
        metalness: 0.12,
        depthWrite: false,
      })
    );
    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.ShapeGeometry(wsShape)),
      wsGlassMat
    );
    windshield.position.set(0.22, 1.29, -0.66);
    windshield.rotation.x = 0.58;
    windshield.xb = {pointerEvents: 'none'};
    this.add(windshield);

    // Subtle lower fender & A-pillar sill gussets tucked cleanly below dash cowl (y=0.73..0.85)
    for (const side of [-1, 1]) {
      const gussetX = side === -1 ? -0.51 : 0.95;
      const gusset = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.065, 0.14, 0.36)),
        darkPlasticMat
      );
      gusset.position.set(gussetX, 0.77, -0.74);
      this.add(gusset);
    }

    // 9. Sculpted Aerodynamic Side Mirrors (stalk + tapered painted housing + reflective mirror)
    const mirrorCapGeo = this.trackGeo(new THREE.SphereGeometry(0.064, 16, 12));
    mirrorCapGeo.scale(1.18, 0.62, 0.85);
    const mirrorStalkGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.02, 0.032));
    const mirrorLensGeo = this.trackGeo(new THREE.CircleGeometry(0.05, 16));
    mirrorLensGeo.scale(1.22, 0.65, 1);

    const mirrorStalkL = new THREE.Mesh(mirrorStalkGeo, darkPlasticMat);
    mirrorStalkL.position.set(-0.54, 0.965, -0.68);
    mirrorStalkL.rotation.z = -0.25;
    const mirrorHousingL = new THREE.Mesh(mirrorCapGeo, this.bodyPaintMat);
    mirrorHousingL.position.set(-0.62, 0.99, -0.69);
    mirrorHousingL.rotation.y = 0.18;
    const mirrorGlassL = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
    mirrorGlassL.position.set(-0.62, 0.99, -0.642);
    mirrorGlassL.rotation.y = 0.18;
    this.add(mirrorStalkL, mirrorHousingL, mirrorGlassL);

    const mirrorStalkR = new THREE.Mesh(mirrorStalkGeo, darkPlasticMat);
    mirrorStalkR.position.set(0.98, 0.965, -0.68);
    mirrorStalkR.rotation.z = 0.25;
    const mirrorHousingR = new THREE.Mesh(mirrorCapGeo, this.bodyPaintMat);
    mirrorHousingR.position.set(1.06, 0.99, -0.69);
    mirrorHousingR.rotation.y = -0.18;
    const mirrorGlassR = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
    mirrorGlassR.position.set(1.06, 0.99, -0.642);
    mirrorGlassR.rotation.y = -0.18;
    this.add(mirrorStalkR, mirrorHousingR, mirrorGlassR);
  }

  private buildDoorPanelsAndSeats(): void {
    const speakerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161a22,
        roughness: 0.48,
        metalness: 0.72,
      })
    );

    // Driver & Passenger Sculpted Door Cards (pulled comfortably into cabin peripheral frame)
    for (const side of [-1, 1]) {
      const doorX = side === -1 ? -0.48 : 0.92;
      const insetSign = -side; // points inward into cabin

      const doorPanel = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.06, 0.66, 0.98)),
        this.upholsteryMat
      );
      doorPanel.position.set(doorX, 0.56, -0.22);
      doorPanel.xb = {pointerEvents: 'none'};
      this.add(doorPanel);

      // Padded upper window sill
      const sill = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.088, 0.058, 0.96)),
        this.upholsteryMat
      );
      sill.position.set(doorX + insetSign * 0.015, 0.885, -0.22);
      this.add(sill);

      // Door inlay trim strip
      const doorTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.02, 0.052, 0.80)),
        this.trimInlayMat
      );
      doorTrim.position.set(doorX + insetSign * 0.036, 0.79, -0.22);
      this.add(doorTrim);

      // Ambient LED accent along door trim
      const doorLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.006, 0.0045, 0.78)),
        this.ambientLedMat
      );
      doorLed.position.set(doorX + insetSign * 0.045, 0.76, -0.22);
      this.add(doorLed);

      // Stitched leather door armrest
      const doorArmrest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.08, 0.054, 0.44)),
        this.secondaryLeatherMat
      );
      doorArmrest.position.set(doorX + insetSign * 0.048, 0.635, -0.14);
      this.add(doorArmrest);

      // Brushed metallic door release latch
      const doorHandle = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.02, 0.024, 0.095)),
        this.chromeMat
      );
      doorHandle.position.set(doorX + insetSign * 0.044, 0.725, -0.30);
      this.add(doorHandle);

      // Metallic lower door speaker grille
      const speaker = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 20)),
        speakerMat
      );
      speaker.rotation.z = Math.PI / 2;
      speaker.position.set(doorX + insetSign * 0.034, 0.38, -0.44);
      this.add(speaker);
    }

    // Driver & Passenger Seat Cushions + Shoulder Bolsters (tucked cleanly behind camera z=0.28)
    for (const seatX of [0.0, 0.62]) {
      const cushion = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.44, 0.09, 0.46)),
        this.secondaryLeatherMat
      );
      cushion.position.set(seatX, 0.24, 0.10);
      cushion.rotation.x = 0.08;
      this.add(cushion);

      for (const side of [-1, 1]) {
        const thighBolster = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.44)),
          this.upholsteryMat
        );
        thighBolster.position.set(seatX + side * 0.20, 0.27, 0.10);
        thighBolster.rotation.z = -side * 0.22;
        this.add(thighBolster);

        const shoulderBolster = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.085, 0.56, 0.12)),
          this.upholsteryMat
        );
        shoulderBolster.position.set(seatX + side * 0.21, 0.58, 0.44);
        shoulderBolster.rotation.x = -0.14;
        shoulderBolster.rotation.z = -side * 0.12;
        this.add(shoulderBolster);
      }

      const seatBack = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.38, 0.60, 0.10)),
        this.alcantaraMat
      );
      seatBack.position.set(seatX, 0.56, 0.46);
      seatBack.rotation.x = -0.14;
      this.add(seatBack);
    }
  }

  private buildSteeringWheel(): void {
    const stalkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161920,
        roughness: 0.62,
        metalness: 0.18,
      })
    );

    // Coaxial steering column mount matching wheelPivot origin & tilt so column & stalks never poke above hub
    const columnMount = new THREE.Group();
    columnMount.position.set(0, 0.802, -0.352);
    columnMount.rotation.x = -0.28;
    this.add(columnMount);

    const column = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.036, 0.046, 0.22, 20)),
      stalkMat
    );
    column.rotation.x = Math.PI / 2;
    column.position.set(0, 0, -0.125);
    columnMount.add(column);

    // Column stalks (left turn signal stalk + right wiper stalk) tucked right behind wheel spokes
    this.turnStalkPivot.position.set(-0.038, 0, -0.055);
    const turnStalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.005, 0.007, 0.105, 10)),
      stalkMat
    );
    turnStalk.rotation.z = Math.PI / 2 - 0.18;
    turnStalk.position.set(-0.052, 0.012, 0);
    const turnTip = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0075, 10, 8)),
      this.metalTrimMat
    );
    turnTip.position.set(-0.102, 0.022, 0);
    this.turnStalkPivot.add(turnStalk, turnTip);
    columnMount.add(this.turnStalkPivot);

    const wiperStalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.005, 0.007, 0.105, 10)),
      stalkMat
    );
    wiperStalk.rotation.z = -Math.PI / 2 + 0.18;
    wiperStalk.position.set(0.09, 0.012, -0.055);
    columnMount.add(wiperStalk);

    // Subtle steering column bite-point LED ring flush on coaxial column collar
    this.wheelBiteLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0,
        roughness: 0.35,
      })
    );
    const biteCollar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.037, 0.0022, 8, 24)),
      this.wheelBiteLedMat
    );
    biteCollar.position.set(0, 0, -0.022);
    columnMount.add(biteCollar);

    // Main rotating steering wheel pivot (coaxial with columnMount)
    this.wheelPivot.position.set(0, 0.802, -0.352);
    this.wheelPivot.rotation.x = -0.28;
    this.add(this.wheelPivot);

    const wheelGroup = new THREE.Group();
    wheelGroup.name = 'Steering wheel';
    wheelGroup.xb = {
      manipulation: {
        actions: {rotate: {axis: 'z', space: 'local', sensitivity: 1.4}},
      },
    };

    // Build all 3 steering wheel archetypes inside wheelGroup so swap on applyCar() is instant
    this.buildHyperFlatWheel(wheelGroup);
    this.buildSportRoundWheel(wheelGroup);
    this.buildLuxuryClassicWheel(wheelGroup);

    // Shared contoured paddle shifters behind wheel spokes
    for (const side of [-1, 1]) {
      const paddle = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.028, 0.078, 0.005)),
        this.metalTrimMat
      );
      paddle.position.set(side * 0.095, 0.015, -0.024);
      paddle.rotation.z = -side * 0.14;
      paddle.rotation.y = side * 0.15;
      wheelGroup.add(paddle);
    }

    this.wheelPivot.add(wheelGroup);
    this.wheelObject = wheelGroup;
  }

  private createFlatBottomRimGeometry(
    rx: number,
    ry: number,
    flatBottomY: number,
    tubeRadius: number
  ): THREE.TubeGeometry {
    const pts: THREE.Vector3[] = [];
    const steps = 44;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      let y = Math.sin(a) * ry;
      if (y < flatBottomY) {
        y = THREE.MathUtils.lerp(y, flatBottomY, 0.82);
      }
      pts.push(new THREE.Vector3(x, y, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return this.trackGeo(new THREE.TubeGeometry(curve, 64, tubeRadius, 16, true));
  }

  private buildHyperFlatWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.hyper_flat;
    parent.add(g);

    // Flat-bottom ergonomic motorsport rim
    const rimGeo = this.createFlatBottomRimGeometry(0.152, 0.148, -0.118, 0.0175);
    const rim = new THREE.Mesh(rimGeo, this.alcantaraMat);
    g.add(rim);

    // Carbon top & bottom bridge plates on rim
    const topCarbon = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.151, 0.0185, 14, 24, 0.92)),
      this.trimInlayMat
    );
    topCarbon.rotation.z = Math.PI / 2 - 0.46;
    g.add(topCarbon);

    // 12-o'clock center marker stripe
    const topBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.151, 0.0195, 12, 12, 0.11)),
      this.stitchAccentMat
    );
    topBand.rotation.z = Math.PI / 2 - 0.055;
    g.add(topBand);

    // 7-LED integrated wheel shift-light bar at 12 o'clock
    this.wheelShiftLedMats = [];
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
          roughness: 0.25,
        })
      );
      this.wheelShiftLedMats.push(mat);
      const led = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.007, 0.004, 0.004)),
        mat
      );
      led.position.set(t * 0.036, 0.148 - Math.abs(t) * 0.004, 0.018);
      led.rotation.z = -t * 0.22;
      g.add(led);
    }

    // Sculpted 9 & 3 o'clock thumb bolsters
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.022, 12, 10)),
        this.upholsteryMat
      );
      grip.scale.set(0.82, 1.38, 0.96);
      grip.position.set(side * 0.145, 0.018, 0.002);
      g.add(grip);
    }

    // Contoured hexagonal airbag boss & brushed metal crest ring
    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.032, 6)),
      this.upholsteryMat
    );
    hub.rotation.x = Math.PI / 2;
    hub.rotation.y = Math.PI / 6;
    g.add(hub);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.021, 0.0028, 8, 20)),
      this.chromeMat
    );
    crestRing.position.z = 0.017;
    g.add(crestRing);

    // Machined Y-spokes + thumb control pods + Manettino drive-mode dial
    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.105, 0.026, 0.013)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.095, -0.006, -0.003);
      spoke.rotation.z = -side * 0.08;
      g.add(spoke);

      const pod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.024, 0.028, 0.015)),
        this.upholsteryMat
      );
      pod.position.set(side * 0.098, -0.006, 0.004);
      g.add(pod);

      const twinLower = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.016, 0.088, 0.012)),
        this.trimInlayMat
      );
      twinLower.position.set(side * 0.018, -0.082, -0.003);
      twinLower.rotation.z = side * 0.1;
      g.add(twinLower);
    }

    // Anodized Drive-Mode rotary dial on lower-right hub corner
    const manettino = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 14)),
      this.startBtnGlowMat
    );
    manettino.rotation.x = Math.PI / 2;
    manettino.position.set(0.044, -0.036, 0.014);
    g.add(manettino);
  }

  private buildSportRoundWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.sport_round;
    parent.add(g);

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.152, 0.0175, 20, 48)),
      this.upholsteryMat
    );
    g.add(rim);

    // Top 12-o'clock alignment band
    const topBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.153, 0.0185, 12, 14, 0.16)),
      this.stitchAccentMat
    );
    topBand.rotation.z = Math.PI / 2 - 0.08;
    g.add(topBand);

    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.021, 12, 10)),
        this.alcantaraMat
      );
      grip.scale.set(0.84, 1.32, 0.95);
      grip.position.set(side * 0.146, 0.018, 0.002);
      g.add(grip);

      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.105, 0.024, 0.013)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.095, -0.005, -0.003);
      spoke.rotation.z = -side * 0.06;
      g.add(spoke);
    }

    // Twin lower split spoke
    for (const side of [-1, 1]) {
      const lowSpoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.102, 0.012)),
        this.metalTrimMat
      );
      lowSpoke.position.set(side * 0.016, -0.092, -0.003);
      lowSpoke.rotation.z = side * 0.07;
      g.add(lowSpoke);
    }

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.032, 24)),
      this.upholsteryMat
    );
    hub.rotation.x = Math.PI / 2;
    g.add(hub);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.022, 0.003, 8, 20)),
      this.chromeMat
    );
    crestRing.position.z = 0.017;
    g.add(crestRing);
  }

  private buildLuxuryClassicWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.luxury_classic;
    parent.add(g);

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.16, 0.016, 20, 48)),
      this.upholsteryMat
    );
    g.add(rim);

    // Classic chrome inner horn ring (Rolls-Royce / Maybach / vintage grand tourer touch)
    const innerChromeRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.132, 0.0035, 10, 42)),
      this.chromeMat
    );
    innerChromeRing.position.z = 0.004;
    g.add(innerChromeRing);

    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.112, 0.026, 0.012)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.098, -0.004, -0.002);
      g.add(spoke);
    }

    const centerLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.034, 0.11, 0.012)),
      this.metalTrimMat
    );
    centerLower.position.set(0, -0.096, -0.002);
    g.add(centerLower);

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 24)),
      this.upholsteryMat
    );
    hub.rotation.x = Math.PI / 2;
    g.add(hub);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.025, 0.003, 10, 24)),
      this.chromeMat
    );
    crestRing.position.z = 0.016;
    g.add(crestRing);
  }

  private buildDashboardCluster(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 360;
    this.dashCanvas = canvas;
    this.dashCtx = canvas.getContext('2d')!;

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    this.dashTexture = tex;

    // Recessed gauge cluster frame tucked cleanly inside the sculpted extruded leather binnacle
    const bezelFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.392, 0.138, 0.022)),
      this.metalTrimMat
    );
    bezelFrame.position.set(0, 0.905, -0.592);
    bezelFrame.rotation.x = -0.06;
    this.add(bezelFrame);

    const screenGeo = this.trackGeo(new THREE.PlaneGeometry(0.376, 0.126));
    const screenMat = this.trackMat(new THREE.MeshBasicMaterial({map: tex}));
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 0.905, -0.579);
    screen.rotation.x = -0.06;
    screen.xb = {pointerEvents: 'none'};
    this.add(screen);

    // Subtle anti-glare instrument glass lens
    const lensMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.055,
        roughness: 0.04,
        metalness: 0.15,
        depthWrite: false,
      })
    );
    const lens = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.378, 0.128)),
      lensMat
    );
    lens.position.set(0, 0.905, -0.574);
    lens.rotation.x = -0.06;
    lens.xb = {pointerEvents: 'none'};
    this.add(lens);
  }

  private buildInfotainmentAndChrono(): void {
    // 1. Unified Angled Center Stack + Infotainment Screen + Tactile Switch Pod
    const infoCanvas = document.createElement('canvas');
    infoCanvas.width = 512;
    infoCanvas.height = 300;
    this.infoCanvas = infoCanvas;
    this.infoCtx = infoCanvas.getContext('2d')!;

    const infoTex = this.trackTex(new THREE.CanvasTexture(infoCanvas));
    infoTex.colorSpace = THREE.SRGBColorSpace;
    infoTex.minFilter = THREE.LinearFilter;
    infoTex.magFilter = THREE.LinearFilter;
    this.infoTexture = infoTex;

    const centerStackGroup = new THREE.Group();
    centerStackGroup.position.set(0.34, 0.745, -0.465);
    centerStackGroup.rotation.y = 0.14;
    centerStackGroup.rotation.x = -0.22;
    this.add(centerStackGroup);

    // Sculpted leather & brushed-metal center stack housing
    const centerStack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.268, 0.34, 0.18)),
      this.upholsteryMat
    );
    centerStack.position.set(0, -0.01, -0.09);
    centerStackGroup.add(centerStack);

    // Carbon/walnut/titanium faceplate surrounding screen & switches
    const stackPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.248, 0.31, 0.014)),
      this.trimInlayMat
    );
    stackPlate.position.set(0, -0.01, 0.002);
    centerStackGroup.add(stackPlate);

    const infoBezel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.228, 0.136, 0.014)),
      this.metalTrimMat
    );
    infoBezel.position.set(0, 0.072, 0.012);
    centerStackGroup.add(infoBezel);

    const infoScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.214, 0.124)),
      this.trackMat(new THREE.MeshBasicMaterial({map: infoTex}))
    );
    infoScreen.position.set(0, 0.072, 0.020);
    infoScreen.xb = {pointerEvents: 'none'};
    centerStackGroup.add(infoScreen);

    // Tactile Climate Rotary Dials + Engine Start/Stop Button + Toggle Switches right below screen
    const switchPod = new THREE.Group();
    switchPod.position.set(0, -0.042, 0.014);
    centerStackGroup.add(switchPod);

    const dialGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.017, 0.016, 18));
    for (const dx of [-0.072, 0.072]) {
      const dial = new THREE.Mesh(dialGeo, this.chromeMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(dx, 0.004, 0.006);
      switchPod.add(dial);
    }

    // Center anodized Start/Stop Ignition Button
    const startBezel = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.018, 0.019, 0.008, 20)),
      this.chromeMat
    );
    startBezel.rotation.x = Math.PI / 2;
    startBezel.position.set(0, 0.004, 0.004);
    const startBtn = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 20)),
      this.startBtnGlowMat
    );
    startBtn.rotation.x = Math.PI / 2;
    startBtn.position.set(0, 0.004, 0.008);
    switchPod.add(startBezel, startBtn);

    // Brushed aluminum toggle switches row
    const toggleGeo = this.trackGeo(new THREE.CylinderGeometry(0.003, 0.004, 0.018, 8));
    for (const tx of [-0.042, -0.022, 0.022, 0.042]) {
      const sw = new THREE.Mesh(toggleGeo, this.chromeMat);
      sw.rotation.x = Math.PI / 2 - 0.35;
      sw.position.set(tx, -0.022, 0.006);
      switchPod.add(sw);
    }

    // 2. Top-Center Analog Dash Chronometer (Sport Chrono / Atelier Clock)
    const chronoCanvas = document.createElement('canvas');
    chronoCanvas.width = 256;
    chronoCanvas.height = 256;
    this.chronoCanvas = chronoCanvas;
    this.chronoCtx = chronoCanvas.getContext('2d')!;

    const chronoTex = this.trackTex(new THREE.CanvasTexture(chronoCanvas));
    chronoTex.colorSpace = THREE.SRGBColorSpace;
    this.chronoTexture = chronoTex;

    const chronoGroup = new THREE.Group();
    chronoGroup.position.set(0.34, 0.902, -0.515);
    chronoGroup.rotation.x = -0.12;
    chronoGroup.rotation.y = 0.14;
    this.add(chronoGroup);

    const chronoPod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.035, 0.038, 22)),
      this.upholsteryMat
    );
    chronoPod.rotation.x = Math.PI / 2;
    chronoPod.position.z = -0.018;
    const chronoRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.029, 0.0035, 10, 24)),
      this.chromeMat
    );
    const chronoFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.027, 24)),
      this.trackMat(new THREE.MeshBasicMaterial({map: chronoTex}))
    );
    chronoFace.position.z = 0.002;
    chronoGroup.add(chronoPod, chronoRing, chronoFace);
  }

  private buildShifterAndHandbrake(): void {
    const darkSlotMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090b0f,
        roughness: 0.55,
        metalness: 0.35,
      })
    );

    const shifterBaseCenter = new THREE.Vector3(0.28, 0.662, -0.32);

    // Style A: Iconic Exposed Machined Aluminum Open H-Gate Plate (Pagani / Ferrari / Carrera GT / GMA)
    this.gatedPlateGroup.position.copy(shifterBaseCenter);
    this.add(this.gatedPlateGroup);

    const gateBezel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.145, 0.012, 0.148)),
      this.metalTrimMat
    );
    this.gatedPlateGroup.add(gateBezel);

    // Recessed dark H-gate slot channels
    const centerSlot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.096, 0.005, 0.012)),
      darkSlotMat
    );
    centerSlot.position.y = 0.005;
    this.gatedPlateGroup.add(centerSlot);

    for (const sx of [-0.036, 0, 0.036]) {
      const leg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.011, 0.005, 0.104)),
        darkSlotMat
      );
      leg.position.set(sx, 0.005, 0);
      this.gatedPlateGroup.add(leg);
    }

    // 4 machined perimeter hex bolts on gated plate
    const boltGeo = this.trackGeo(new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 6));
    for (const bx of [-0.06, 0.06]) {
      for (const bz of [-0.062, 0.062]) {
        const bolt = new THREE.Mesh(boltGeo, this.chromeMat);
        bolt.position.set(bx, 0.007, bz);
        this.gatedPlateGroup.add(bolt);
      }
    }

    // Style B: Stitched Pleated Leather Boot + Chrome Collar (Porsche GT3 / McLaren / Luxury)
    this.bootedGaiterGroup.position.copy(shifterBaseCenter);
    this.add(this.bootedGaiterGroup);

    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.138, 0.012, 0.142)),
      this.chromeMat
    );
    this.bootedGaiterGroup.add(collar);

    const bootCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.056, 0.068, 16)),
      this.upholsteryMat
    );
    bootCone.position.y = 0.034;
    this.bootedGaiterGroup.add(bootCone);

    // Articulated Shifter Lever & Ergonomic Knob (visible clearly at driver right hand)
    this.shifterPivot.position.set(0.28, 0.665, -0.32);
    this.add(this.shifterPivot);

    const stalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.006, 0.008, 0.125, 14)),
      this.chromeMat
    );
    stalk.position.y = 0.062;
    this.shifterPivot.add(stalk);

    const neckRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.012, 0.009, 0.016, 16)),
      this.metalTrimMat
    );
    neckRing.position.y = 0.118;
    this.shifterPivot.add(neckRing);

    const knob = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.024, 20, 16)),
      this.shiftKnobMat
    );
    knob.position.y = 0.142;
    knob.scale.set(1, 1.14, 1);
    this.shifterPivot.add(knob);

    // Top H-pattern cap emblem on shift knob
    const capRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 16)),
      this.chromeMat
    );
    capRing.position.y = 0.168;
    this.shifterPivot.add(capRing);

    // Mechanical Handbrake Lever beside console
    this.handbrakePivot.position.set(0.185, 0.655, -0.18);
    this.add(this.handbrakePivot);

    const hbGrip = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.14, 14)),
      this.upholsteryMat
    );
    hbGrip.rotation.x = Math.PI / 2;
    hbGrip.position.set(0, 0.018, -0.07);
    const hbBtn = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 10)),
      this.chromeMat
    );
    hbBtn.rotation.x = Math.PI / 2;
    hbBtn.position.set(0, 0.018, -0.144);
    this.handbrakePivot.add(hbGrip, hbBtn);
  }

  private buildPedals(): void {
    const rubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x111318, roughness: 0.88})
    );
    this.clutchPadMaterial = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111318,
        emissive: 0x10b981,
        emissiveIntensity: 0,
        roughness: 0.8,
      })
    );

    // Far-left aluminum dead-pedal footrest
    const footrest = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.072, 0.14, 0.012)),
      this.metalTrimMat
    );
    footrest.position.set(-0.26, 0.16, -0.66);
    footrest.rotation.x = -0.58;
    this.add(footrest);

    const makePedal = (
      pivot: THREE.Group,
      x: number,
      width: number,
      height: number,
      padMat: THREE.Material
    ) => {
      pivot.position.set(x, 0.42, -0.60);
      this.add(pivot);
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.015, 0.19, 0.015)),
        this.metalTrimMat
      );
      arm.position.set(0, -0.09, 0);
      pivot.add(arm);

      const trimPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width + 0.012, height + 0.012, 0.008)),
        this.metalTrimMat
      );
      trimPlate.position.set(0, -0.18, 0.004);
      trimPlate.rotation.x = -0.35;
      pivot.add(trimPlate);

      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width - 0.006, height - 0.008, 0.012)),
        padMat
      );
      pad.position.set(0, -0.18, 0.009);
      pad.rotation.x = -0.35;
      pivot.add(pad);
    };

    makePedal(this.clutchPedalPivot, -0.14, 0.068, 0.09, this.clutchPadMaterial);
    makePedal(this.brakePedalPivot, -0.03, 0.084, 0.086, rubberMat);
    makePedal(this.throttlePedalPivot, 0.085, 0.052, 0.115, rubberMat);
  }

  private buildWipersAndLights(): void {
    const wiperMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x0f1217, roughness: 0.55})
    );

    const buildWiperAssembly = (pivot: THREE.Group, x: number) => {
      pivot.position.set(x, 0.905, -0.84);
      pivot.rotation.x = -0.95;
      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.018, 12)),
        wiperMat
      );
      cap.rotation.x = Math.PI / 2;
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.01, 0.01)),
        wiperMat
      );
      arm.position.set(0.09, 0.008, 0);
      const blade = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.46, 0.013, 0.011)),
        wiperMat
      );
      blade.position.set(0.24, 0.014, 0);
      pivot.add(cap, arm, blade);
      this.add(pivot);
    };

    buildWiperAssembly(this.wiperLeftPivot, -0.28);
    buildWiperAssembly(this.wiperRightPivot, 0.24);

    // Headlight SpotLights (active in fog, snow, rain, night)
    this.headlightBeamLeft = new THREE.SpotLight(
      0xfff6e0,
      0,
      65,
      Math.PI / 5,
      0.55,
      1.3
    );
    this.headlightBeamLeft.position.set(-0.52, 0.68, -1.9);
    this.headlightBeamLeft.target.position.set(-0.4, 0.1, -24);
    this.add(this.headlightBeamLeft, this.headlightBeamLeft.target);

    this.headlightBeamRight = new THREE.SpotLight(
      0xfff6e0,
      0,
      65,
      Math.PI / 5,
      0.55,
      1.3
    );
    this.headlightBeamRight.position.set(0.76, 0.68, -1.9);
    this.headlightBeamRight.target.position.set(0.85, 0.1, -24);
    this.add(this.headlightBeamRight, this.headlightBeamRight.target);
  }

  private buildVrCompanionCard(): void {
    this.vrStatusText = new xb.UIText({
      text: 'HOW TO CHANGE GEAR',
      style: {fontSize: 20, fontWeight: 'bold', color: '#38bdf8'},
    });
    this.vrShiftText = new xb.UIText({
      text: '1. Hold Clutch -> 2. Pick Gear -> 3. Release',
      style: {fontSize: 16, color: '#e2e8f0'},
    });
    this.vrInstructionText = new xb.UIText({
      text: TUTORIAL_STEPS[0].instruction,
      style: {fontSize: 15, lineHeight: 1.35, color: '#94a3b8'},
    });

    this.vrCard = new xb.UICard({
      size: {width: 0.44, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 16,
        backgroundColor: 'rgba(13, 18, 28, 0.92)',
        borderRadius: 18,
      },
      children: [
        this.vrStatusText,
        this.vrShiftText,
        this.vrInstructionText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Ignition',
              icon: 'power_settings_new',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onIgnitionClick(),
            }),
            new xb.UIButton({
              label: 'Gear -',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onShiftDown(),
            }),
            new xb.UIButton({
              label: 'Gear +',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onShiftUp(),
            }),
          ],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Cycle Weather',
              icon: 'cloud',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onCycleWeather(),
            }),
            new xb.UIButton({
              label: 'Switch Car',
              icon: 'directions_car',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onCycleCar(),
            }),
          ],
        }),
      ],
    });
    this.vrCard.position.set(0.60, 1.18, -0.64);
    this.vrCard.rotation.y = -0.38;
    this.vrCard.visible = false;
    this.add(this.vrCard);
  }

  applyCar(car: CarPreset): void {
    this.activeCar = car;
    const spec = getCarInteriorSpec(car);
    this.activeSpec = spec;

    this.bodyPaintMat.color.setHex(car.paintHex);
    this.upholsteryMat.color.setHex(spec.upholsteryHex);
    this.secondaryLeatherMat.color.setHex(spec.secondaryLeatherHex);
    this.stitchAccentMat.color.setHex(spec.stitchHex);
    this.metalTrimMat.color.setHex(spec.metalHex);
    this.shiftKnobMat.color.setHex(spec.knobHex);
    this.ambientLedMat.color.setHex(spec.ambientHex);
    this.ambientLedMat.emissive.setHex(spec.ambientHex);

    // Swap inlay texture based on car's authentic interior material
    if (spec.trimKind === 'walnut') {
      this.trimInlayMat.map = this.walnutTex;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.16;
      this.trimInlayMat.metalness = 0.08;
      this.trimInlayMat.clearcoat = 0.95;
    } else if (spec.trimKind === 'titanium' || spec.trimKind === 'aluminum') {
      this.trimInlayMat.map = this.brushedMetalTex;
      this.trimInlayMat.color.setHex(spec.metalHex);
      this.trimInlayMat.roughness = 0.28;
      this.trimInlayMat.metalness = 0.84;
      this.trimInlayMat.clearcoat = 0.35;
    } else {
      this.trimInlayMat.map = this.carbonTex;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.24;
      this.trimInlayMat.metalness = 0.32;
      this.trimInlayMat.clearcoat = 0.88;
    }
    this.trimInlayMat.needsUpdate = true;

    // Toggle steering wheel archetype
    (Object.keys(this.wheelVariants) as SteeringWheelStyle[]).forEach((k) => {
      this.wheelVariants[k].visible = k === spec.wheelStyle;
    });

    // Toggle open gated aluminum plate vs pleated leather shift boot
    const isGated = spec.shifterStyle === 'gated_billet';
    this.gatedPlateGroup.visible = isGated;
    this.bootedGaiterGroup.visible = !isGated;

    this.lastDashDrawMs = 0;
  }

  onObjectManipulate(event: xb.ManipulationEvent): void {
    if (event.owner !== this.wheelObject) return;
    if (event.action === xb.ManipulationAction.Rotate) {
      if (event.phase === 'update') {
        const angle = -this.wheelObject.rotation.z;
        const maxAngle = Math.PI * 1.5;
        this.callbacks.onWheelSteerOverride(
          THREE.MathUtils.clamp(angle / maxAngle, -1, 1)
        );
      } else if (event.phase === 'end' || event.phase === 'cancel') {
        this.callbacks.onWheelSteerOverride(null);
      }
    }
  }

  updateCockpit(
    dt: number,
    state: DrivetrainState,
    inputs: ControlInputs,
    weatherId: WeatherId,
    scenarioId: ScenarioId,
    tutorialStep: TutorialStep | null,
    _hapticCue: string,
    car: CarPreset = DEFAULT_CAR,
    headlightIntensity?: number
  ): void {
    this.signalBlinkTime += dt;

    // 1. Rotate steering wheel & animate shift LEDs on hypercar wheel rim
    const targetWheelZ = -inputs.steer * Math.PI * 1.25;
    this.wheelObject.rotation.z = THREE.MathUtils.damp(
      this.wheelObject.rotation.z,
      targetWheelZ,
      14,
      dt
    );
    this.wheelBiteLedMat.emissiveIntensity = state.biteHapticStrength * 1.6;

    // Turn signal column stalk subtle flick
    const targetStalkZ =
      inputs.turnSignal === 'left'
        ? -0.22
        : inputs.turnSignal === 'right'
          ? 0.22
          : 0;
    this.turnStalkPivot.rotation.z = THREE.MathUtils.damp(
      this.turnStalkPivot.rotation.z,
      targetStalkZ,
      16,
      dt
    );

    if (this.activeSpec.hasWheelShiftLeds) {
      const ledStart = car.maxRpm * 0.56;
      const ledSpan = Math.max(1000, car.redlineRpm - ledStart);
      const flash = Math.floor(this.signalBlinkTime * 12) % 2 === 0;
      for (let i = 0; i < this.wheelShiftLedMats.length; i++) {
        const mat = this.wheelShiftLedMats[i];
        const thresh = ledStart + (i / (this.wheelShiftLedMats.length - 1)) * ledSpan;
        const lit = state.engineRunning && state.rpm >= thresh;
        const blinkOff = state.rpm >= car.redlineRpm - 100 && !flash;
        if (!lit || blinkOff) {
          mat.emissiveIntensity = 0;
        } else {
          mat.emissive.setHex(i < 3 ? 0x22c55e : i < 5 ? 0xf59e0b : 0xef4444);
          mat.emissiveIntensity = 1.6;
        }
      }
    }

    // 2. Animate H-pattern shifter knob & mechanical handbrake lever
    const targetSlot = SHIFTER_SLOTS[state.gear];
    this.shifterPos.x = THREE.MathUtils.damp(
      this.shifterPos.x,
      targetSlot.x,
      16,
      dt
    );
    this.shifterPos.y = THREE.MathUtils.damp(
      this.shifterPos.y,
      targetSlot.z,
      16,
      dt
    );
    this.shifterPivot.rotation.z = -this.shifterPos.x * 4.2;
    this.shifterPivot.rotation.x = this.shifterPos.y * 4.2;

    const targetHbX = inputs.handbrake ? 0.34 : 0.02;
    this.handbrakePivot.rotation.x = THREE.MathUtils.damp(
      this.handbrakePivot.rotation.x,
      targetHbX,
      12,
      dt
    );

    // Ignition button subtle pulse when awaiting start, solid emerald glow when running
    if (state.engineRunning) {
      this.startBtnGlowMat.color.setHex(0x10b981);
      this.startBtnGlowMat.emissive.setHex(0x10b981);
      this.startBtnGlowMat.emissiveIntensity = 0.65;
    } else {
      this.startBtnGlowMat.color.setHex(0xdc2626);
      this.startBtnGlowMat.emissive.setHex(0xef4444);
      this.startBtnGlowMat.emissiveIntensity = 0.45;
    }

    // 3. Animate 3 floor pedals
    this.clutchPedalPivot.rotation.x = -inputs.clutchDepressed * 0.42;
    this.brakePedalPivot.rotation.x = -inputs.brake * 0.36;
    this.throttlePedalPivot.rotation.x = -inputs.throttle * 0.38;
    this.clutchPadMaterial.emissiveIntensity = state.inBiteZone
      ? 0.45 + state.biteHapticStrength * 1.4
      : 0;

    // 4. Windshield wipers during rain or snow
    if (weatherId === 'rain' || weatherId === 'snow') {
      const speed = weatherId === 'rain' ? 4.4 : 2.1;
      this.wiperPhase += dt * speed;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.05;
      this.wiperLeftPivot.rotation.z = sweep;
      this.wiperRightPivot.rotation.z = sweep;
    } else {
      this.wiperLeftPivot.rotation.z = THREE.MathUtils.damp(
        this.wiperLeftPivot.rotation.z,
        0,
        8,
        dt
      );
      this.wiperRightPivot.rotation.z = THREE.MathUtils.damp(
        this.wiperRightPivot.rotation.z,
        0,
        8,
        dt
      );
    }

    // 5. Headlights intensity by background biome + weather
    const fallbackIntensity =
      weatherId === 'fog'
        ? 4.2
        : weatherId === 'rain' || weatherId === 'snow'
          ? 2.4
          : 0.4;
    const beamIntensity = headlightIntensity ?? fallbackIntensity;
    this.headlightBeamLeft.intensity = beamIntensity;
    this.headlightBeamRight.intensity = beamIntensity;

    // 6. Spatial VR card live update (only visible inside active WebXR session)
    const isXrPresenting = Boolean(xb.core?.renderer?.xr?.isPresenting);
    this.vrCard.visible = isXrPresenting;
    if (isXrPresenting) {
      if (tutorialStep && scenarioId === 'tutorial') {
        this.vrStatusText.text = `STEP ${tutorialStep.stepNumber}/5 · ${tutorialStep.title}`;
        this.vrInstructionText.text = tutorialStep.instruction;
      } else {
        this.vrStatusText.text = `${GEAR_LABELS[state.gear]} GEAR · ${Math.round(state.speedKmh)} KM/H`;
        this.vrInstructionText.text = `RPM ${Math.round(state.rpm)} · Grade ${(Math.tan(state.roadGradeRad) * 100).toFixed(1)}%`;
      }
      const clutchReady = inputs.clutchDepressed >= 0.65;
      if (clutchReady) {
        this.vrShiftText.text = 'Clutch Ready! Pick Gear (1–6 / Gear + / -)';
        this.vrShiftText.style.color = '#38bdf8';
      } else if (state.shiftSuggestion !== 'ok') {
        this.vrShiftText.text = `Shift ${state.shiftSuggestion === 'up' ? 'Up' : 'Down'} -> Hold Clutch, then ${GEAR_LABELS[state.recommendedGear]}`;
        this.vrShiftText.style.color = '#fbbf24';
      } else {
        this.vrShiftText.text = '1. Hold Clutch -> 2. Pick Gear -> 3. Release';
        this.vrShiftText.style.color = '#34d399';
      }
    }

    // 7. Redraw recessed instrument cluster, infotainment screen & chronometer (~24 Hz)
    const now = performance.now();
    if (now - this.lastDashDrawMs >= 42) {
      this.lastDashDrawMs = now;
      this.drawInstrumentCluster(state, inputs, car);
      this.drawInfotainmentScreen(state, inputs, weatherId, car);
      this.drawChronometer(state);
    }
  }

  private drawInstrumentCluster(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const ctx = this.dashCtx;
    const W = 1024;
    const H = 360;
    const spec = this.activeSpec;
    const isFerrari = spec.clusterTheme === 'ferrari';
    const isLuxury = spec.clusterTheme === 'luxury';

    ctx.fillStyle = '#070a10';
    ctx.fillRect(0, 0, W, H);

    // Metallic cluster bezel frame
    ctx.strokeStyle = '#253042';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // --- LEFT DIAL: PRECISION TACHOMETER ---
    const cx = 195;
    const cy = 186;
    const r = 136;
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    const sweep = endAngle - startAngle;

    // Dial face fill (Ferrari Giallo Modena yellow or dark satin dial)
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = isFerrari ? '#ca8a04' : isLuxury ? '#0c111b' : '#0b0f17';
    ctx.fill();
    ctx.strokeStyle = isLuxury ? '#94a3b8' : '#334155';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Track arc
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, startAngle, endAngle);
    ctx.strokeStyle = isFerrari ? 'rgba(15,23,42,0.28)' : '#1e293b';
    ctx.lineWidth = 14;
    ctx.stroke();

    const maxRpm = car.maxRpm;
    if (!isLuxury) {
      const ecoStart = startAngle + (car.optimalRpmLow / maxRpm) * sweep;
      const ecoEnd = startAngle + (car.optimalRpmHigh / maxRpm) * sweep;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, ecoStart, ecoEnd);
      ctx.strokeStyle = isFerrari ? '#15803d' : '#10b981';
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    const redStart = startAngle + (car.redlineRpm / maxRpm) * sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, redStart, endAngle);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 12;
    ctx.stroke();

    const maxK = Math.ceil(maxRpm / 1000);
    const redK = Math.floor(car.redlineRpm / 1000);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= maxK; k++) {
      const a = startAngle + ((k * 1000) / maxRpm) * sweep;
      const x1 = cx + Math.cos(a) * (r - 22);
      const y1 = cy + Math.sin(a) * (r - 22);
      const x2 = cx + Math.cos(a) * (r + 2);
      const y2 = cy + Math.sin(a) * (r + 2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = k >= redK ? '#ef4444' : isFerrari ? '#0f172a' : '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      const tx = cx + Math.cos(a) * (r - 38);
      const ty = cy + Math.sin(a) * (r - 38);
      ctx.fillStyle = isFerrari ? '#090d14' : '#e2e8f0';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(String(k), tx, ty);
    }

    // Needle
    const rpmClamped = Math.min(maxRpm, Math.max(0, state.rpm));
    const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(needleAngle) * (r - 16),
      cy + Math.sin(needleAngle) * (r - 16)
    );
    ctx.strokeStyle = isFerrari
      ? '#dc2626'
      : state.rpm > car.redlineRpm - 300
        ? '#ef4444'
        : spec.dialAccentHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();

    ctx.fillStyle = isFerrari ? '#1e293b' : '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('RPM x1000', cx, cy + 48);
    ctx.fillStyle = isFerrari ? '#090d14' : '#f8fafc';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`${Math.round(state.rpm)}`, cx, cy + 76);

    // --- CENTER DISPLAY: DIGITAL SPEEDOMETER, GEAR & WARNING LAMPS ---
    const midX = 512;
    const blinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;

    // Turn signals
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle =
      inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('◀', midX - 118, 42);
    ctx.fillStyle =
      inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('▶', midX + 118, 42);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(car.shortName.toUpperCase(), midX, 34);

    // Speed readout
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 84px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), midX, 118);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('KM/H', midX, 168);

    // Active Gear Box
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle =
      state.lastShiftQuality === 'grind' ? '#ef4444' : spec.dialAccentHex;
    ctx.lineWidth = 3;
    ctx.fillRect(midX - 54, 190, 108, 78);
    ctx.strokeRect(midX - 54, 190, 108, 78);

    ctx.fillStyle = state.gear === -1 ? '#f59e0b' : spec.dialAccentHex;
    ctx.font = 'bold 52px monospace';
    ctx.fillText(GEAR_LABELS[state.gear], midX - 10, 232);

    if (state.shiftSuggestion !== 'ok') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        midX + 32,
        232
      );
    }

    // Odometer & Grade
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(
      `ODO ${(state.distanceM / 1000).toFixed(2)} KM  ·  GRADE ${gradePct}%`,
      midX,
      298
    );

    // OEM Warning Tell-Tales
    const lamps: Array<{label: string; active: boolean; color: string}> = [
      {label: 'STALL', active: state.stalled, color: '#ef4444'},
      {label: 'PARK', active: inputs.handbrake, color: '#f59e0b'},
      {label: 'ABS', active: state.absActive, color: '#fbbf24'},
      {label: 'TCS', active: state.tractionSlip, color: '#f97316'},
      {label: 'TEMP', active: state.isLugging, color: '#f59e0b'},
    ];
    let lx = midX - 136;
    for (const lamp of lamps) {
      ctx.fillStyle = lamp.active ? lamp.color : '#161e2e';
      ctx.fillRect(lx, 320, 56, 22);
      ctx.fillStyle = lamp.active ? '#070a10' : '#475569';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(lamp.label, lx + 28, 332);
      lx += 64;
    }

    // --- RIGHT DIAL: ENGINE TELEMETRY, TORQUE & TEMPERATURE GAUGE ---
    const rcx = 829;
    const rcy = 186;
    const rr = 136;

    ctx.beginPath();
    ctx.arc(rcx, rcy, rr + 10, 0, Math.PI * 2);
    ctx.fillStyle = isLuxury ? '#0c111b' : '#0b0f17';
    ctx.fill();
    ctx.strokeStyle = isLuxury ? '#94a3b8' : '#334155';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Right dial arc: Live Power / Torque Delivery (or Power Reserve for Luxury)
    const torqueRatio = Math.min(
      1,
      Math.max(0, Math.abs(state.wheelTorqueNm) / Math.max(400, car.peakTorqueNm * 3.5))
    );
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr - 10, Math.PI * 0.8, Math.PI * 2.2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      rcx,
      rcy,
      rr - 10,
      Math.PI * 0.8,
      Math.PI * 0.8 + torqueRatio * Math.PI * 1.4
    );
    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(isLuxury ? 'POWER RESERVE' : 'ENGINE LOAD', rcx, rcy - 54);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`${Math.round((1 - torqueRatio * 0.65) * 100)}%`, rcx, rcy - 18);

    // Oil Temp & Water Temp sub-bars inside right dial
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('OIL', rcx - 76, rcy + 30);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(state.engineRunning ? '92°C' : '24°C', rcx - 38, rcy + 30);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('FUEL', rcx - 76, rcy + 56);
    ctx.fillStyle = '#34d399';
    ctx.fillText(`${state.fuelRateL100Km.toFixed(1)} L`, rcx - 34, rcy + 56);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('SYNC', rcx - 76, rcy + 82);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.fillText(`${Math.round(Math.abs(state.targetSyncRpm))}`, rcx - 34, rcy + 82);

    this.dashTexture.needsUpdate = true;
  }

  private drawInfotainmentScreen(
    state: DrivetrainState,
    inputs: ControlInputs,
    weatherId: WeatherId,
    car: CarPreset
  ): void {
    const ctx = this.infoCtx;
    const W = 512;
    const H = 300;
    const spec = this.activeSpec;

    ctx.fillStyle = '#090e17';
    ctx.fillRect(0, 0, W, H);

    // Header bar
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(spec.cabinLabel, 18, 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(weatherId.toUpperCase(), W - 18, 28);

    // Left Card: Mini Navigation Road Graphic
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.fillRect(16, 60, 232, 168);
    ctx.strokeRect(16, 60, 232, 168);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(132, 224);
    ctx.quadraticCurveTo(132, 130, 178, 72);
    ctx.stroke();

    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(132, 224);
    ctx.quadraticCurveTo(132, 130, 178, 72);
    ctx.stroke();

    // Navigation arrow chevron
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(132, 172);
    ctx.lineTo(122, 194);
    ctx.lineTo(132, 189);
    ctx.lineTo(142, 194);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('LIVE ROUTE', 26, 82);

    // Right Card: Drive Telemetry & Clutch Bite Meter
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(264, 60, 232, 168);
    ctx.strokeRect(264, 60, 232, 168);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('CHASSIS & DRIVETRAIN', 278, 82);

    const drawMiniBar = (label: string, val: number, y: number, color: string) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(label, 278, y);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(278, y + 6, 198, 10);
      ctx.fillStyle = color;
      ctx.fillRect(278, y + 6, Math.max(0, Math.min(1, val)) * 198, 10);
    };

    drawMiniBar(
      `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
      inputs.clutchDepressed,
      106,
      state.inBiteZone ? '#10b981' : '#38bdf8'
    );
    drawMiniBar(
      `THROTTLE ${Math.round(inputs.throttle * 100)}%`,
      inputs.throttle,
      146,
      '#22c55e'
    );
    drawMiniBar(
      `BRAKE ${Math.round(inputs.brake * 100)}%`,
      inputs.brake,
      186,
      '#ef4444'
    );

    // Bottom Climate Control Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(16, 240, 480, 44);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('20.5°C', 32, 268);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${car.engineLabel.toUpperCase()}  ·  ${state.engineRunning ? 'ACTIVE' : 'STANDBY'}`,
      256,
      267
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('21.0°C', W - 32, 268);

    this.infoTexture.needsUpdate = true;
  }

  private drawChronometer(state: DrivetrainState): void {
    const ctx = this.chronoCtx;
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;

    ctx.fillStyle = '#0d1118';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();

    // Ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
      ctx.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110);
      ctx.strokeStyle = i % 3 === 0 ? '#f8fafc' : '#64748b';
      ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
      ctx.stroke();
    }

    // Sweeping second hand driven by session time + clock hands
    const secA = (this.signalBlinkTime * (Math.PI * 2)) / 60 - Math.PI / 2;
    const minA = ((Date.now() / 60000) % 60) * ((Math.PI * 2) / 60) - Math.PI / 2;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minA) * 72, cy + Math.sin(minA) * 72);
    ctx.stroke();

    ctx.strokeStyle = state.engineRunning
      ? this.activeSpec.dialAccentHex
      : '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(secA) * 94, cy + Math.sin(secA) * 94);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    this.chronoTexture.needsUpdate = true;
  }

  dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    for (const t of this.disposableTextures) t.dispose();
  }
}
