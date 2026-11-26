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

const SHIFTER_SLOTS: Record<Gear, {x: number; z: number}> = {
  [-1]: {x: 0.045, z: 0.045}, // Reverse: bottom-right
  0: {x: 0, z: 0},
  1: {x: -0.045, z: -0.045}, // 1st: top-left
  2: {x: -0.045, z: 0.045}, // 2nd: bottom-left
  3: {x: 0, z: -0.045}, // 3rd: top-center
  4: {x: 0, z: 0.045}, // 4th: bottom-center
  5: {x: 0.045, z: -0.045}, // 5th: top-right
  6: {x: 0.045, z: 0.045}, // 6th: bottom-right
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
  private shifterPivot = new THREE.Group();
  private clutchPedalPivot = new THREE.Group();
  private brakePedalPivot = new THREE.Group();
  private throttlePedalPivot = new THREE.Group();
  private wiperLeftPivot = new THREE.Group();
  private wiperRightPivot = new THREE.Group();
  private bodyPaintMat!: THREE.MeshPhysicalMaterial;
  private stripeMat!: THREE.MeshStandardMaterial;
  private clutchPadMaterial!: THREE.MeshStandardMaterial;
  private wheelBiteRingMaterial!: THREE.MeshStandardMaterial;
  private headlightBeamLeft!: THREE.SpotLight;
  private headlightBeamRight!: THREE.SpotLight;

  private dashCanvas!: HTMLCanvasElement;
  private dashCtx!: CanvasRenderingContext2D;
  private dashTexture!: THREE.CanvasTexture;
  private lastDashDrawMs = 0;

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

  constructor(callbacks: CockpitCallbacks) {
    super();
    this.callbacks = callbacks;
    this.name = 'Manual Car Cockpit';
    this.buildCabin();
    this.buildSteeringWheel();
    this.buildDashboardCluster();
    this.buildShifter();
    this.buildPedals();
    this.buildWipersAndLights();
    this.buildVrCompanionCard();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private buildCabin(): void {
    const dashMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1e24,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b95a5,
        roughness: 0.28,
        metalness: 0.82,
      })
    );
    const bodyPaintMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: DEFAULT_CAR.paintHex,
        roughness: 0.24,
        metalness: 0.45,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      })
    );
    this.bodyPaintMat = bodyPaintMat;
    const pillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x242830,
        roughness: 0.88,
        metalness: 0.05,
      })
    );
    const glassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.09,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      })
    );

    // Cabin floor & firewall
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.56, 0.06, 1.8)),
      dashMat
    );
    floor.position.set(0.18, 0.04, -0.35);
    floor.xb = {pointerEvents: 'none'};
    this.add(floor);

    // Main sculpted dashboard shelf
    const dashMain = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.52, 0.34, 0.46)),
      dashMat
    );
    dashMain.position.set(0.24, 0.80, -0.74);
    dashMain.xb = {pointerEvents: 'none'};
    this.add(dashMain);

    // Brushed aluminum dash accent bar
    const trimStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.48, 0.025, 0.03)),
      trimMat
    );
    trimStrip.position.set(0.24, 0.83, -0.505);
    this.add(trimStrip);

    // Instrument binnacle hood (frames the gauge cluster cleanly above wheel rim)
    const hoodTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.50, 0.028, 0.16)),
      dashMat
    );
    hoodTop.position.set(0, 1.155, -0.60);
    hoodTop.rotation.x = 0.08;
    this.add(hoodTop);

    const hoodLeft = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.028, 0.20, 0.15)),
      dashMat
    );
    hoodLeft.position.set(-0.24, 1.055, -0.60);
    this.add(hoodLeft);

    const hoodRight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.028, 0.20, 0.15)),
      dashMat
    );
    hoodRight.position.set(0.24, 1.055, -0.60);
    this.add(hoodRight);

    // Center console tunnel
    const consoleBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.26, 0.36, 0.96)),
      dashMat
    );
    consoleBox.position.set(0.30, 0.44, -0.30);
    this.add(consoleBox);

    // Car hood visible in front of windshield
    const carHood = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.46, 0.07, 1.15)),
      bodyPaintMat
    );
    carHood.position.set(0.22, 0.78, -1.42);
    carHood.rotation.x = 0.05;
    carHood.xb = {pointerEvents: 'none'};
    this.add(carHood);

    // A-pillars & roof header
    const leftPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.07, 0.88, 0.08)),
      pillarMat
    );
    leftPillar.position.set(-0.52, 1.32, -0.68);
    leftPillar.rotation.x = 0.56;
    leftPillar.rotation.z = -0.14;
    this.add(leftPillar);

    const rightPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.07, 0.88, 0.08)),
      pillarMat
    );
    rightPillar.position.set(0.96, 1.32, -0.68);
    rightPillar.rotation.x = 0.56;
    rightPillar.rotation.z = 0.14;
    this.add(rightPillar);

    const roofHeader = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.06, 0.16)),
      pillarMat
    );
    roofHeader.position.set(0.22, 1.66, -0.38);
    this.add(roofHeader);

    // Windshield glass (non-interactive pass-through)
    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.44, 0.78)),
      glassMat
    );
    windshield.position.set(0.22, 1.29, -0.68);
    windshield.rotation.x = -0.96;
    windshield.xb = {pointerEvents: 'none'};
    this.add(windshield);

    // Side mirrors
    const mirrorHousingL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.08)),
      bodyPaintMat
    );
    mirrorHousingL.position.set(-0.62, 1.01, -0.70);
    this.add(mirrorHousingL);

    const mirrorGlassL = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.13, 0.065)),
      trimMat
    );
    mirrorGlassL.position.set(-0.62, 1.01, -0.658);
    this.add(mirrorGlassL);

    const mirrorHousingR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.08)),
      bodyPaintMat
    );
    mirrorHousingR.position.set(1.04, 1.01, -0.70);
    this.add(mirrorHousingR);
  }

  private buildSteeringWheel(): void {
    // Steering column
    const colMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x181a1f, roughness: 0.7})
    );
    const column = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.24, 16)),
      colMat
    );
    column.rotation.x = Math.PI / 2 - 0.32;
    column.position.set(0, 0.83, -0.44);
    this.add(column);

    this.wheelPivot.position.set(0, 0.835, -0.34);
    this.wheelPivot.rotation.x = -0.34;
    this.add(this.wheelPivot);

    const leatherMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16181d,
        roughness: 0.56,
        metalness: 0.12,
      })
    );
    const spokeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.26,
        metalness: 0.86,
      })
    );
    const stripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.4,
        metalness: 0.1,
      })
    );
    this.stripeMat = stripeMat;
    this.wheelBiteRingMaterial = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0,
        roughness: 0.35,
      })
    );

    const wheelGroup = new THREE.Group();
    wheelGroup.name = 'Steering wheel';
    wheelGroup.xb = {
      manipulation: {
        actions: {rotate: {axis: 'z', space: 'local', sensitivity: 1.4}},
      },
    };

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.148, 0.017, 16, 40)),
      leatherMat
    );
    wheelGroup.add(rim);

    // Top-center alignment marker
    const topBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.149, 0.0185, 12, 12, 0.24)),
      stripeMat
    );
    topBand.rotation.z = Math.PI / 2 - 0.12;
    wheelGroup.add(topBand);

    // Subtle haptic bite indicator ring on hub collar
    const biteRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.056, 0.004, 8, 28)),
      this.wheelBiteRingMaterial
    );
    biteRing.position.z = 0.014;
    wheelGroup.add(biteRing);

    // Center hub + horn pad
    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.052, 0.056, 0.032, 24)),
      leatherMat
    );
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    // 3 Spokes
    const spokeLeft = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.115, 0.028, 0.014)),
      spokeMat
    );
    spokeLeft.position.set(-0.095, -0.008, -0.004);
    wheelGroup.add(spokeLeft);

    const spokeRight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.115, 0.028, 0.014)),
      spokeMat
    );
    spokeRight.position.set(0.095, -0.008, -0.004);
    wheelGroup.add(spokeRight);

    const spokeBottom = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.032, 0.115, 0.014)),
      spokeMat
    );
    spokeBottom.position.set(0, -0.095, -0.004);
    wheelGroup.add(spokeBottom);

    this.wheelPivot.add(wheelGroup);
    this.wheelObject = wheelGroup;
  }

  private wheelObject!: THREE.Group;

  private buildDashboardCluster(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 384;
    this.dashCanvas = canvas;
    this.dashCtx = canvas.getContext('2d')!;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    this.dashTexture = tex;

    const screenGeo = this.trackGeo(new THREE.PlaneGeometry(0.45, 0.168));
    const screenMat = this.trackMat(
      new THREE.MeshBasicMaterial({map: tex})
    );
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 1.055, -0.585);
    screen.rotation.x = -0.10;
    screen.xb = {pointerEvents: 'none'};
    this.add(screen);
  }

  private buildShifter(): void {
    const gateBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f1116,
        roughness: 0.4,
        metalness: 0.6,
      })
    );
    const bootMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x181a20, roughness: 0.8})
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.16,
        metalness: 0.92,
      })
    );
    const knobMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111318,
        roughness: 0.35,
        metalness: 0.25,
      })
    );

    const basePlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.15, 0.015, 0.16)),
      gateBaseMat
    );
    basePlate.position.set(0.30, 0.625, -0.32);
    this.add(basePlate);

    const boot = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.055, 0.06, 16)),
      bootMat
    );
    boot.position.set(0.30, 0.65, -0.32);
    this.add(boot);

    this.shifterPivot.position.set(0.30, 0.64, -0.32);
    this.add(this.shifterPivot);

    const stalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.006, 0.008, 0.13, 12)),
      chromeMat
    );
    stalk.position.y = 0.065;
    this.shifterPivot.add(stalk);

    const knob = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.024, 18, 14)),
      knobMat
    );
    knob.position.y = 0.138;
    knob.scale.set(1, 1.15, 1);
    this.shifterPivot.add(knob);
  }

  private buildPedals(): void {
    const armMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.35,
        metalness: 0.8,
      })
    );
    const rubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x14161a, roughness: 0.85})
    );
    this.clutchPadMaterial = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x14161a,
        emissive: 0x10b981,
        emissiveIntensity: 0,
        roughness: 0.8,
      })
    );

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
        this.trackGeo(new THREE.BoxGeometry(0.016, 0.19, 0.016)),
        armMat
      );
      arm.position.set(0, -0.09, 0);
      pivot.add(arm);

      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width, height, 0.016)),
        padMat
      );
      pad.position.set(0, -0.18, 0.01);
      pad.rotation.x = -0.35;
      pivot.add(pad);

      const trimPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width + 0.01, height + 0.01, 0.008)),
        armMat
      );
      trimPlate.position.set(0, -0.18, 0.004);
      trimPlate.rotation.x = -0.35;
      pivot.add(trimPlate);
    };

    makePedal(this.clutchPedalPivot, -0.14, 0.068, 0.09, this.clutchPadMaterial);
    makePedal(this.brakePedalPivot, -0.03, 0.082, 0.084, rubberMat);
    makePedal(this.throttlePedalPivot, 0.085, 0.052, 0.11, rubberMat);
  }

  private buildWipersAndLights(): void {
    const wiperMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x111318, roughness: 0.6})
    );

    this.wiperLeftPivot.position.set(-0.28, 0.94, -0.84);
    this.wiperLeftPivot.rotation.x = -0.95;
    const bladeL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.014, 0.014)),
      wiperMat
    );
    bladeL.position.set(0.22, 0.01, 0);
    this.wiperLeftPivot.add(bladeL);
    this.add(this.wiperLeftPivot);

    this.wiperRightPivot.position.set(0.26, 0.94, -0.84);
    this.wiperRightPivot.rotation.x = -0.95;
    const bladeR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.014, 0.014)),
      wiperMat
    );
    bladeR.position.set(0.22, 0.01, 0);
    this.wiperRightPivot.add(bladeR);
    this.add(this.wiperRightPivot);

    // Headlight SpotLights (active in fog, snow, rain)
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
    // Positioned cleanly above passenger dash, facing driver; movable in VR
    this.vrCard.position.set(0.60, 1.18, -0.64);
    this.vrCard.rotation.y = -0.38;
    this.add(this.vrCard);
  }

  applyCar(car: CarPreset): void {
    this.bodyPaintMat.color.setHex(car.paintHex);
    this.stripeMat.color.set(car.accentHex);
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
    hapticCue: string,
    car: CarPreset = DEFAULT_CAR,
    headlightIntensity?: number
  ): void {
    this.signalBlinkTime += dt;

    // 1. Rotate steering wheel (up to 450 degrees lock-to-lock)
    const targetWheelZ = -inputs.steer * Math.PI * 1.25;
    this.wheelObject.rotation.z = THREE.MathUtils.damp(
      this.wheelObject.rotation.z,
      targetWheelZ,
      14,
      dt
    );
    this.wheelBiteRingMaterial.emissiveIntensity =
      state.biteHapticStrength * 1.8;

    // 2. Animate H-pattern shifter knob into slot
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

    // 6. Spatial VR card live update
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

    // 7. Redraw precision instrument cluster (~24 Hz max)
    const now = performance.now();
    if (now - this.lastDashDrawMs >= 42) {
      this.lastDashDrawMs = now;
      this.drawInstrumentCluster(state, inputs, car);
    }
  }

  private drawInstrumentCluster(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const ctx = this.dashCtx;
    const W = 1024;
    const H = 384;

    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, W, H);

    // Subtle bezel border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // --- LEFT: ANALOG TACHOMETER ---
    const cx = 190;
    const cy = 200;
    const r = 144;
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    const sweep = endAngle - startAngle;

    // Track arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 18;
    ctx.stroke();

    // Optimal torque band
    const maxRpm = car.maxRpm;
    const ecoStart = startAngle + (car.optimalRpmLow / maxRpm) * sweep;
    const ecoEnd = startAngle + (car.optimalRpmHigh / maxRpm) * sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, r, ecoStart, ecoEnd);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 12;
    ctx.stroke();

    // Redline band
    const redStart = startAngle + (car.redlineRpm / maxRpm) * sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, r, redStart, endAngle);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Ticks & numerals (0..maxK)
    const maxK = Math.ceil(maxRpm / 1000);
    const redK = Math.floor(car.redlineRpm / 1000);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= maxK; k++) {
      const a = startAngle + ((k * 1000) / maxRpm) * sweep;
      const x1 = cx + Math.cos(a) * (r - 18);
      const y1 = cy + Math.sin(a) * (r - 18);
      const x2 = cx + Math.cos(a) * (r + 4);
      const y2 = cy + Math.sin(a) * (r + 4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = k >= redK ? '#f87171' : '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      const tx = cx + Math.cos(a) * (r - 36);
      const ty = cy + Math.sin(a) * (r - 36);
      ctx.fillText(String(k), tx, ty);
    }

    // Tach needle
    const rpmClamped = Math.min(maxRpm, Math.max(0, state.rpm));
    const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(needleAngle) * (r - 16),
      cy + Math.sin(needleAngle) * (r - 16)
    );
    ctx.strokeStyle = state.rpm > car.redlineRpm - 300 ? '#ef4444' : car.accentHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${car.shortName.toUpperCase()} · x1000`, cx, cy + 54);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`${Math.round(state.rpm)}`, cx, cy + 84);

    // --- CENTER: SPEED, SHIFT LEDs, GEAR & WARNING LAMPS ---
    const midX = 512;
    const blinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;

    // 8-LED Hypercar Shift-Light Strip scaled dynamically to active car redline
    const ledFlash = Math.floor(this.signalBlinkTime * 12) % 2 === 0;
    const ledStart = maxRpm * 0.5;
    const ledSpan = Math.max(1200, car.redlineRpm + 200 - ledStart);
    for (let i = 0; i < 8; i++) {
      const thresh = ledStart + (i / 7) * ledSpan;
      const lit = state.engineRunning && state.rpm >= thresh;
      const blinkRed = state.rpm >= car.redlineRpm - 100 && !ledFlash;
      const ledColor = !lit || blinkRed
        ? '#1e293b'
        : i < 4
          ? '#22c55e'
          : i < 6
            ? '#f59e0b'
            : '#ef4444';
      ctx.fillStyle = ledColor;
      ctx.beginPath();
      ctx.arc(midX - 70 + i * 20, 22, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Turn signals
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle =
      inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('◀', midX - 115, 52);
    ctx.fillStyle =
      inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('▶', midX + 115, 52);

    // Speed
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 88px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), midX, 130);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('KM/H', midX, 184);

    // Gear badge
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = state.lastShiftQuality === 'grind' ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.fillRect(midX - 58, 206, 116, 86);
    ctx.strokeRect(midX - 58, 206, 116, 86);

    ctx.fillStyle = state.gear === -1 ? '#f59e0b' : '#38bdf8';
    ctx.font = 'bold 56px monospace';
    ctx.fillText(GEAR_LABELS[state.gear], midX - 14, 252);

    // Shift suggestion arrow
    if (state.shiftSuggestion !== 'ok') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        midX + 34,
        252
      );
    }

    // Telemetry line (Fuel, Grade, Distance)
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(
      `FUEL ${state.fuelRateL100Km.toFixed(1)} L/100  ·  GRADE ${gradePct}%  ·  ${(state.distanceM / 1000).toFixed(2)} km`,
      midX,
      324
    );

    // Warning lamps row
    const lamps: Array<{label: string; active: boolean; color: string}> = [
      {label: 'STALL', active: state.stalled, color: '#ef4444'},
      {label: 'PARK', active: inputs.handbrake, color: '#f59e0b'},
      {label: 'ABS', active: state.absActive, color: '#fbbf24'},
      {label: 'TCS', active: state.tractionSlip, color: '#f97316'},
      {label: 'LUG', active: state.isLugging, color: '#f59e0b'},
    ];
    let lx = midX - 136;
    for (const lamp of lamps) {
      ctx.fillStyle = lamp.active ? lamp.color : '#1e293b';
      ctx.fillRect(lx, 344, 58, 24);
      ctx.fillStyle = lamp.active ? '#090d14' : '#475569';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(lamp.label, lx + 29, 357);
      lx += 66;
    }

    // --- RIGHT: HOW TO CHANGE GEAR (H-PATTERN + 3 STEPS + PEDALS) ---
    const rx = 740;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('HOW TO CHANGE GEAR', rx, 44);

    // Draw 6-speed + R + N H-pattern gate
    const cols = [rx + 28, rx + 96, rx + 164, rx + 224];
    const rowTop = 82;
    const rowMid = 114;
    const rowBot = 146;

    // Connecting H-gate channels
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cols[0], rowMid);
    ctx.lineTo(cols[3], rowMid);
    for (let c = 0; c < 3; c++) {
      ctx.moveTo(cols[c], rowTop);
      ctx.lineTo(cols[c], rowBot);
    }
    ctx.moveTo(cols[3], rowMid);
    ctx.lineTo(cols[3], rowBot);
    ctx.stroke();

    const gatePositions: Array<{gear: Gear; x: number; y: number; label: string}> = [
      {gear: 1, x: cols[0], y: rowTop, label: '1'},
      {gear: 2, x: cols[0], y: rowBot, label: '2'},
      {gear: 3, x: cols[1], y: rowTop, label: '3'},
      {gear: 4, x: cols[1], y: rowBot, label: '4'},
      {gear: 5, x: cols[2], y: rowTop, label: '5'},
      {gear: 6, x: cols[2], y: rowBot, label: '6'},
      {gear: 0, x: cols[3], y: rowMid, label: 'N'},
      {gear: -1, x: cols[3], y: rowBot, label: 'R'},
    ];

    const suggestedGear =
      state.engineRunning && state.gear === 0 && state.speedKmh < 3
        ? 1
        : state.shiftSuggestion !== 'ok'
          ? state.recommendedGear
          : null;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const slot of gatePositions) {
      const isCurrent = state.gear === slot.gear;
      const isSuggested = suggestedGear === slot.gear && !isCurrent;
      ctx.fillStyle = isCurrent
        ? slot.gear === -1
          ? '#f59e0b'
          : '#38bdf8'
        : isSuggested
          ? '#451a03'
          : '#1e293b';
      ctx.strokeStyle = isCurrent
        ? '#e0f2fe'
        : isSuggested
          ? '#fbbf24'
          : '#475569';
      ctx.lineWidth = isCurrent || isSuggested ? 2.5 : 1.5;
      ctx.fillRect(slot.x - 16, slot.y - 13, 32, 26);
      ctx.strokeRect(slot.x - 16, slot.y - 13, 32, 26);

      ctx.fillStyle = isCurrent ? '#090d14' : isSuggested ? '#fbbf24' : '#cbd5e1';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(slot.label, slot.x, slot.y + 1);
    }

    // Live 3-Step Shifting Sequence
    const clutchReady = inputs.clutchDepressed >= 0.65;
    const step1Color = clutchReady ? '#34d399' : '#38bdf8';
    const step2Color = clutchReady ? '#38bdf8' : '#64748b';
    const step3Color =
      state.gear !== 0 && !clutchReady ? '#34d399' : '#94a3b8';

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = step1Color;
    ctx.fillText('1. HOLD CLUTCH [SHIFT / C]', rx, 190);
    ctx.fillStyle = step2Color;
    ctx.fillText('2. SHIFT GEAR [1-6 / E / R]', rx, 212);
    ctx.fillStyle = step3Color;
    ctx.fillText('3. LIFT CLUTCH + GAS [W]', rx, 234);

    // 3 Pedal Telemetry Bars (CLUTCH / BRAKE / GAS) with non-overlapping % readouts
    const drawPedalBar = (
      label: string,
      val: number,
      y: number,
      color: string,
      highlight = false
    ) => {
      ctx.fillStyle = highlight ? '#38bdf8' : '#94a3b8';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(label, rx, y + 14);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rx + 66, y, 128, 18);
      ctx.fillStyle = color;
      ctx.fillRect(rx + 66, y, val * 128, 18);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`${Math.round(val * 100)}%`, rx + 202, y + 14);
    };

    const clutchColor =
      inputs.clutchDepressed >= 0.65 ? '#10b981' : '#38bdf8';
    drawPedalBar('CLUTCH', inputs.clutchDepressed, 260, clutchColor, true);
    drawPedalBar('BRAKE', inputs.brake, 290, '#ef4444');
    drawPedalBar('GAS', inputs.throttle, 320, '#22c55e');

    const clutchLabel =
      inputs.clutchDepressed >= 0.65
        ? 'CLUTCH: PRESSED'
        : inputs.clutchDepressed >= 0.1
          ? 'CLUTCH: PARTIAL'
          : 'CLUTCH: UP';
    ctx.fillStyle = inputs.clutchDepressed >= 0.65 ? '#34d399' : '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      `${clutchLabel} · SYNC ${Math.round(Math.abs(state.targetSyncRpm))}`,
      rx,
      360
    );

    this.dashTexture.needsUpdate = true;
  }

  dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    this.dashTexture.dispose();
  }
}
