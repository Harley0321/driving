import * as THREE from 'three';
import type {
  ShowroomBackgroundSpec,
  ShowroomOutdoorSceneryKind,
  ShowroomWeatherParticleKind,
} from '../sim/carCustomization';
import {createShowroomFloorTexture} from './materials';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createSkyscraperWindowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  try {
    const w = 128;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#09101f';
    ctx.fillRect(0, 0, w, h);

    const cols = 10;
    const rows = 26;
    const cellW = w / cols;
    const cellH = h / rows;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const rnd = seededRand(r * 31 + c * 17);
        if (rnd < 0.42) continue;
        ctx.fillStyle =
          rnd > 0.78
            ? 'rgba(253, 224, 118, 0.88)'
            : rnd > 0.56
              ? 'rgba(147, 197, 253, 0.78)'
              : 'rgba(226, 232, 240, 0.45)';
        ctx.fillRect(
          c * cellW + 2,
          r * cellH + 2,
          Math.max(2, cellW - 4),
          Math.max(2, cellH - 5)
        );
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

export class ShowroomEnvironmentRig extends THREE.Group {
  private staticGeos: THREE.BufferGeometry[] = [];
  private staticMats: THREE.Material[] = [];
  private staticTexs: THREE.Texture[] = [];

  private skyDomeMesh!: THREE.Mesh;
  private skyDomeGeo!: THREE.SphereGeometry;
  private floorMesh!: THREE.Mesh;
  private floorMat!: THREE.MeshStandardMaterial;

  // Interior architectural groups
  private archBayGroup = new THREE.Group();
  private archWallMat!: THREE.MeshStandardMaterial;
  private archTrimMat!: THREE.MeshStandardMaterial;
  private archAccentMat!: THREE.MeshStandardMaterial;
  private archSecondaryMat!: THREE.MeshStandardMaterial;

  private racingGroup = new THREE.Group();
  private racingWallMat!: THREE.MeshStandardMaterial;
  private racingAccentMat!: THREE.MeshStandardMaterial;

  private industrialGroup = new THREE.Group();
  private industrialWallMat!: THREE.MeshStandardMaterial;
  private industrialLampMat!: THREE.MeshStandardMaterial;

  // Open terrace & perimeter railing
  private terraceGroup = new THREE.Group();
  private terraceRailMat!: THREE.MeshStandardMaterial;
  private terraceTrimMat!: THREE.MeshStandardMaterial;
  private terraceGlowMat!: THREE.MeshStandardMaterial;

  // Scenic horizon sub-groups
  private sceneryRoot = new THREE.Group();
  private cityGroup = new THREE.Group();
  private mountainGroup = new THREE.Group();
  private mountainGeo!: THREE.BufferGeometry;
  private mountainMat!: THREE.MeshStandardMaterial;
  private oceanGroup = new THREE.Group();
  private oceanMat!: THREE.MeshStandardMaterial;
  private beachSandMat!: THREE.MeshStandardMaterial;
  private forestGroup = new THREE.Group();
  private sunDiscMesh!: THREE.Mesh;
  private sunDiscMat!: THREE.MeshBasicMaterial;

  // Weather particle system (rain / snow)
  private weatherPoints!: THREE.Points;
  private weatherPositions!: Float32Array;
  private weatherVelocities!: Float32Array;
  private weatherMat!: THREE.PointsMaterial;
  private activeParticleKind: ShowroomWeatherParticleKind = 'none';
  private activeScenery: ShowroomOutdoorSceneryKind = 'none';
  private animTime = 0;

  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();
  private readonly tmpColorC = new THREE.Color();

  constructor() {
    super();
    this.name = 'ShowroomEnvironmentRig';
    this.buildSkyDome();
    this.buildFloor();
    this.buildArchitecturalBay();
    this.buildRacingPaddock();
    this.buildIndustrialLoft();
    this.buildOpenTerrace();
    this.buildCitySkyline();
    this.buildMountainTerrainRing();
    this.buildBeachOcean();
    this.buildForestPines();
    this.buildWeatherParticles();

    this.add(
      this.skyDomeMesh,
      this.floorMesh,
      this.archBayGroup,
      this.racingGroup,
      this.industrialGroup,
      this.terraceGroup,
      this.sceneryRoot,
      this.weatherPoints
    );
    this.sceneryRoot.add(
      this.cityGroup,
      this.mountainGroup,
      this.oceanGroup,
      this.forestGroup,
      this.sunDiscMesh
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.staticGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.staticMats.push(m);
    return m;
  }

  private buildSkyDome(): void {
    this.skyDomeGeo = this.trackGeo(new THREE.SphereGeometry(72, 32, 18));
    const count = this.skyDomeGeo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    this.skyDomeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    );
    this.skyDomeMesh = new THREE.Mesh(this.skyDomeGeo, mat);
    this.skyDomeMesh.renderOrder = -10;
  }

  private updateSkyDomeColors(spec: ShowroomBackgroundSpec): void {
    const pos = this.skyDomeGeo.attributes.position;
    const col = this.skyDomeGeo.attributes.color as THREE.BufferAttribute;
    this.tmpColorA.setHex(spec.skyTopHex);
    this.tmpColorB.setHex(spec.skyHorizonHex);
    this.tmpColorC.setHex(spec.groundHex);

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 72;
      if (y >= 0) {
        const t = Math.pow(Math.min(1, y * 1.35), 0.72);
        const r = this.tmpColorB.r + (this.tmpColorA.r - this.tmpColorB.r) * t;
        const g = this.tmpColorB.g + (this.tmpColorA.g - this.tmpColorB.g) * t;
        const b = this.tmpColorB.b + (this.tmpColorA.b - this.tmpColorB.b) * t;
        col.setXYZ(i, r, g, b);
      } else {
        const t = Math.min(1, -y * 3.0);
        const r = this.tmpColorB.r + (this.tmpColorC.r - this.tmpColorB.r) * t;
        const g = this.tmpColorB.g + (this.tmpColorC.g - this.tmpColorB.g) * t;
        const b = this.tmpColorB.b + (this.tmpColorC.b - this.tmpColorB.b) * t;
        col.setXYZ(i, r, g, b);
      }
    }
    col.needsUpdate = true;
  }

  private buildFloor(): void {
    const geo = this.trackGeo(new THREE.CircleGeometry(18.8, 64));
    geo.rotateX(-Math.PI / 2);
    this.floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.36,
        metalness: 0.24,
        envMapIntensity: 0.85,
      })
    );
    this.floorMesh = new THREE.Mesh(geo, this.floorMat);
    this.floorMesh.position.y = -0.035;
    this.floorMesh.receiveShadow = true;
  }

  private buildArchitecturalBay(): void {
    this.archWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x263140,
        roughness: 0.68,
        metalness: 0.16,
      })
    );
    this.archTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.3,
        metalness: 0.82,
      })
    );
    this.archAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: new THREE.Color(0x22d3ee),
        emissiveIntensity: 1.7,
        roughness: 0.2,
      })
    );
    this.archSecondaryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xe879f9),
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );

    const bayCount = 12;
    const radius = 16.4;
    const panelW = 8.4;
    const wallH = 8.4;
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(panelW, wallH, 0.38));
    const colGeo = this.trackGeo(new THREE.BoxGeometry(0.68, wallH, 0.72));
    const trimBandGeo = this.trackGeo(new THREE.BoxGeometry(panelW - 0.8, 0.12, 0.48));
    const vertGlowGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 5.4, 0.12));

    const wallInst = new THREE.InstancedMesh(wallGeo, this.archWallMat, bayCount);
    const colInst = new THREE.InstancedMesh(colGeo, this.archTrimMat, bayCount);
    const bandInst = new THREE.InstancedMesh(trimBandGeo, this.archTrimMat, bayCount);
    const glowLeftInst = new THREE.InstancedMesh(vertGlowGeo, this.archAccentMat, bayCount);
    const glowRightInst = new THREE.InstancedMesh(vertGlowGeo, this.archSecondaryMat, bayCount);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < bayCount; i++) {
      const a = (i / bayCount) * Math.PI * 2;
      const midA = a + Math.PI / bayCount;
      dummy.position.set(Math.sin(midA) * (radius + 0.45), wallH * 0.5 - 0.1, Math.cos(midA) * (radius + 0.45));
      dummy.rotation.set(0, midA, 0);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(midA) * (radius + 0.22), 1.4, Math.cos(midA) * (radius + 0.22));
      dummy.updateMatrix();
      bandInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * radius, wallH * 0.5 - 0.1, Math.cos(a) * radius);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      colInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a - 0.04) * (radius - 0.38), 3.1, Math.cos(a - 0.04) * (radius - 0.38));
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      glowLeftInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a + 0.04) * (radius - 0.38), 3.1, Math.cos(a + 0.04) * (radius - 0.38));
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      glowRightInst.setMatrixAt(i, dummy.matrix);
    }

    // Overhead ceiling cove ring & radial ribs well above camera frame
    const upperRingGeo = this.trackGeo(new THREE.TorusGeometry(radius - 0.2, 0.26, 8, 48));
    upperRingGeo.rotateX(Math.PI / 2);
    const upperRing = new THREE.Mesh(upperRingGeo, this.archTrimMat);
    upperRing.position.y = 7.4;

    const haloRingGeo = this.trackGeo(new THREE.TorusGeometry(8.2, 0.055, 8, 64));
    haloRingGeo.rotateX(Math.PI / 2);
    const haloRing = new THREE.Mesh(haloRingGeo, this.archAccentMat);
    haloRing.position.y = 6.35;

    const floorRingGeo = this.trackGeo(new THREE.RingGeometry(5.6, 5.74, 64));
    floorRingGeo.rotateX(-Math.PI / 2);
    const floorRing = new THREE.Mesh(floorRingGeo, this.archAccentMat);
    floorRing.position.y = -0.025;

    // Ceiling lid to block outside void cleanly
    const roofGeo = this.trackGeo(new THREE.CircleGeometry(radius + 1.5, 48));
    roofGeo.rotateX(Math.PI / 2);
    const roofMesh = new THREE.Mesh(roofGeo, this.archWallMat);
    roofMesh.position.y = 8.1;

    this.archBayGroup.add(
      wallInst,
      colInst,
      bandInst,
      glowLeftInst,
      glowRightInst,
      upperRing,
      haloRing,
      floorRing,
      roofMesh
    );
  }

  private buildRacingPaddock(): void {
    this.racingWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x222a36,
        roughness: 0.55,
        metalness: 0.38,
      })
    );
    this.racingAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      })
    );
    const curbWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0xf1f5f9, roughness: 0.5, metalness: 0.1})
    );
    const curbRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.5, metalness: 0.1})
    );

    const segCount = 32;
    const curbGeo = this.trackGeo(new THREE.BoxGeometry(1.12, 0.06, 0.42));
    const redInst = new THREE.InstancedMesh(curbGeo, curbRedMat, segCount / 2);
    const whiteInst = new THREE.InstancedMesh(curbGeo, curbWhiteMat, segCount / 2);
    const dummy = new THREE.Object3D();
    const curbR = 6.2;
    let rIdx = 0;
    let wIdx = 0;
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      dummy.position.set(Math.sin(a) * curbR, -0.015, Math.cos(a) * curbR);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      if (i % 2 === 0) {
        redInst.setMatrixAt(rIdx++, dummy.matrix);
      } else {
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);
      }
    }

    // Perimeter pit-bay walls and overhead paddock truss ring at r=16.3m
    const bayCount = 12;
    const wallR = 16.4;
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(8.5, 7.6, 0.35));
    const wallInst = new THREE.InstancedMesh(wallGeo, this.racingWallMat, bayCount);
    const gantryBarGeo = this.trackGeo(new THREE.BoxGeometry(4.2, 0.18, 0.16));
    const lightBarInst = new THREE.InstancedMesh(gantryBarGeo, curbWhiteMat, bayCount);
    const stripeGeo = this.trackGeo(new THREE.BoxGeometry(8.2, 0.22, 0.42));
    const stripeInst = new THREE.InstancedMesh(stripeGeo, this.racingAccentMat, bayCount);

    for (let i = 0; i < bayCount; i++) {
      const a = ((i + 0.5) / bayCount) * Math.PI * 2;
      dummy.position.set(Math.sin(a) * wallR, 3.7, Math.cos(a) * wallR);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * (wallR - 0.12), 1.3, Math.cos(a) * (wallR - 0.12));
      dummy.updateMatrix();
      stripeInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * 11.8, 5.9, Math.cos(a) * 11.8);
      dummy.rotation.set(0.28, a, 0);
      dummy.updateMatrix();
      lightBarInst.setMatrixAt(i, dummy.matrix);
    }

    const roofGeo = this.trackGeo(new THREE.CircleGeometry(17.5, 48));
    roofGeo.rotateX(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, this.racingWallMat);
    roof.position.y = 7.6;

    this.racingGroup.add(redInst, whiteInst, wallInst, stripeInst, lightBarInst, roof);
  }

  private buildIndustrialLoft(): void {
    this.industrialWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x29231f,
        roughness: 0.78,
        metalness: 0.18,
      })
    );
    const ironMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2024,
        roughness: 0.48,
        metalness: 0.85,
      })
    );
    this.industrialLampMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: new THREE.Color(0xfbbf24),
        emissiveIntensity: 2.2,
        roughness: 0.18,
      })
    );

    const bayCount = 10;
    const radius = 16.2;
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(10.2, 8.6, 0.4));
    const colGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 8.6, 0.55));
    const beamGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.42, 16.2));
    const shadeGeo = this.trackGeo(new THREE.ConeGeometry(0.55, 0.42, 16, 1, true));
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.2, 12, 10));

    const wallInst = new THREE.InstancedMesh(wallGeo, this.industrialWallMat, bayCount);
    const colInst = new THREE.InstancedMesh(colGeo, ironMat, bayCount);
    const beamInst = new THREE.InstancedMesh(beamGeo, ironMat, bayCount);
    const shadeInst = new THREE.InstancedMesh(shadeGeo, ironMat, 6);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, this.industrialLampMat, 6);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < bayCount; i++) {
      const a = (i / bayCount) * Math.PI * 2;
      const midA = a + Math.PI / bayCount;
      dummy.position.set(Math.sin(midA) * (radius + 0.35), 4.2, Math.cos(midA) * (radius + 0.35));
      dummy.rotation.set(0, midA, 0);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * radius, 4.2, Math.cos(a) * radius);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      colInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * 8.2, 6.8, Math.cos(a) * 8.2);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      beamInst.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      dummy.position.set(Math.sin(a) * 8.4, 5.2, Math.cos(a) * 8.4);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      shadeInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.sin(a) * 8.4, 5.04, Math.cos(a) * 8.4);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }

    const roofGeo = this.trackGeo(new THREE.CircleGeometry(17.5, 40));
    roofGeo.rotateX(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, ironMat);
    roof.position.y = 8.2;

    this.industrialGroup.add(wallInst, colInst, beamInst, shadeInst, bulbInst, roof);
  }

  private buildOpenTerrace(): void {
    this.terraceRailMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.72,
      })
    );
    this.terraceTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.32,
        metalness: 0.85,
      })
    );
    this.terraceGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      })
    );

    const postCount = 24;
    const railR = 16.6;
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.72, 0.16));
    const postInst = new THREE.InstancedMesh(postGeo, this.terraceTrimMat, postCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < postCount; i++) {
      const a = (i / postCount) * Math.PI * 2;
      dummy.position.set(Math.sin(a) * railR, 0.32, Math.cos(a) * railR);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
    }

    const handrailGeo = this.trackGeo(new THREE.TorusGeometry(railR, 0.055, 8, 64));
    handrailGeo.rotateX(Math.PI / 2);
    const handrail = new THREE.Mesh(handrailGeo, this.terraceTrimMat);
    handrail.position.y = 0.68;

    const deckCurbGeo = this.trackGeo(new THREE.TorusGeometry(railR + 0.1, 0.16, 8, 64));
    deckCurbGeo.rotateX(Math.PI / 2);
    const deckCurb = new THREE.Mesh(deckCurbGeo, this.terraceRailMat);
    deckCurb.position.y = 0.04;

    const rimGlowGeo = this.trackGeo(new THREE.RingGeometry(15.95, 16.08, 64));
    rimGlowGeo.rotateX(-Math.PI / 2);
    const rimGlow = new THREE.Mesh(rimGlowGeo, this.terraceGlowMat);
    rimGlow.position.y = -0.02;

    this.terraceGroup.add(postInst, handrail, deckCurb, rimGlow);
  }

  private buildCitySkyline(): void {
    const winTex = createSkyscraperWindowTexture();
    if (winTex) this.staticTexs.push(winTex);

    const towerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16223b,
        map: winTex ?? undefined,
        emissiveMap: winTex ?? undefined,
        emissive: new THREE.Color(0xdbeafe),
        emissiveIntensity: 1.05,
        roughness: 0.45,
        metalness: 0.45,
      })
    );

    const count = 44;
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const inst = new THREE.InstancedMesh(boxGeo, towerMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 30 + seededRand(i * 5 + 1) * 24;
      const w = 3.2 + seededRand(i * 7 + 2) * 3.8;
      const d = 3.2 + seededRand(i * 9 + 3) * 3.8;
      const h = 11 + seededRand(i * 11 + 4) * 24;
      dummy.position.set(Math.sin(a) * dist, h * 0.5 - 4.0, Math.cos(a) * dist);
      dummy.rotation.set(0, a + seededRand(i) * 0.4, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    this.cityGroup.add(inst);
  }

  private buildMountainTerrainRing(): void {
    // 360-degree terrain ring outside terrace (r=20..64) morphable via vertex colors for sunset, mountain, snow, desert, rain
    const ringGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1, 96, 8));
    const pos = ringGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.mountainGeo = ringGeo;

    this.mountainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const mesh = new THREE.Mesh(ringGeo, this.mountainMat);
    this.mountainGroup.add(mesh);

    // Distant solar/lunar horizon orb
    const sunGeo = this.trackGeo(new THREE.CircleGeometry(4.8, 32));
    this.sunDiscMat = this.trackMat(
      new THREE.MeshBasicMaterial({color: 0xfef08a, fog: false})
    );
    this.sunDiscMesh = new THREE.Mesh(sunGeo, this.sunDiscMat);
    this.sunDiscMesh.position.set(-18, 9, -56);
    this.sunDiscMesh.lookAt(0, 1.5, 0);
  }

  private updateMountainRingShape(spec: ShowroomBackgroundSpec): void {
    const pos = this.mountainGeo.attributes.position;
    const col = this.mountainGeo.attributes.color as THREE.BufferAttribute;
    const segX = 96;
    const segY = 8;

    const kind = spec.outdoorScenery;
    const baseHex =
      kind === 'snow_alpine'
        ? 0x7b8ea3
        : kind === 'desert_mesa'
          ? 0x8f5630
          : kind === 'sunset_ridge'
            ? 0x2c1b2e
            : kind === 'rain_courtyard'
              ? 0x172130
              : 0x3b444f;
    const peakHex =
      kind === 'snow_alpine'
        ? 0xf1f5f9
        : kind === 'desert_mesa'
          ? 0xc77d48
          : kind === 'sunset_ridge'
            ? 0x592b3b
            : kind === 'rain_courtyard'
              ? 0x243447
              : kind === 'mountain_peaks'
                ? 0xe2e8f0
                : 0x52616e;

    this.tmpColorA.setHex(baseHex);
    this.tmpColorB.setHex(peakHex);

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 inner -> 1 outer ridge
      const radius = 19.5 + v * 44;
      for (let ix = 0; ix <= segX; ix++) {
        const idx = iy * (segX + 1) + ix;
        const u = ix / segX;
        const angle = u * Math.PI * 2;
        const wave =
          Math.abs(Math.sin(angle * 3.0 + 0.4)) * 0.55 +
          Math.abs(Math.cos(angle * 7.0 - 1.1)) * 0.35 +
          Math.sin(angle * 13.0) * 0.12;
        let h = -0.35;
        if (v > 0.18) {
          const rise = Math.pow((v - 0.18) / 0.82, 1.25);
          if (kind === 'desert_mesa') {
            const plateau = Math.min(0.68, Math.max(0.15, wave));
            h = -0.3 + rise * plateau * 14.0;
          } else if (kind === 'rain_courtyard') {
            h = -0.3 + rise * (3.2 + wave * 3.5);
          } else if (kind === 'sunset_ridge') {
            h = -0.3 + rise * (4.0 + wave * 8.5);
          } else {
            h = -0.3 + rise * (4.5 + wave * 16.5);
          }
        }
        pos.setXYZ(idx, Math.sin(angle) * radius, h, Math.cos(angle) * radius);

        const capBlend =
          kind === 'snow_alpine'
            ? Math.min(1, Math.max(0.25, (h + 1) / 10))
            : Math.min(1, Math.max(0, (h - 3.5) / 10));
        col.setXYZ(
          idx,
          this.tmpColorA.r + (this.tmpColorB.r - this.tmpColorA.r) * capBlend,
          this.tmpColorA.g + (this.tmpColorB.g - this.tmpColorA.g) * capBlend,
          this.tmpColorA.b + (this.tmpColorB.b - this.tmpColorA.b) * capBlend
        );
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.mountainGeo.computeVertexNormals();
  }

  private buildBeachOcean(): void {
    const sandGeo = this.trackGeo(new THREE.RingGeometry(17.5, 25.5, 64));
    sandGeo.rotateX(-Math.PI / 2);
    this.beachSandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9c298,
        roughness: 0.86,
        metalness: 0.02,
      })
    );
    const sandMesh = new THREE.Mesh(sandGeo, this.beachSandMat);
    sandMesh.position.y = -0.18;

    const oceanGeo = this.trackGeo(new THREE.RingGeometry(24.2, 68, 64));
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c7490,
        roughness: 0.16,
        metalness: 0.35,
        envMapIntensity: 1.35,
      })
    );
    const oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    oceanMesh.position.y = -0.24;

    // Stylized coastal palm silhouettes outside the terrace (no brands/logos)
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x5c4028, roughness: 0.88})
    );
    const frondMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x166534, roughness: 0.65})
    );
    const palmCount = 12;
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 7.2, 8));
    const frondGeo = this.trackGeo(new THREE.ConeGeometry(2.4, 1.5, 6));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < palmCount; i++) {
      const a = (i / palmCount) * Math.PI * 2 + 0.22;
      const dist = 20.5 + (i % 3) * 2.1;
      const px = Math.sin(a) * dist;
      const pz = Math.cos(a) * dist;
      dummy.position.set(px, 3.2, pz);
      dummy.rotation.set(0.08 * Math.sin(i), a, 0.08 * Math.cos(i));
      dummy.scale.set(1, 0.9 + (i % 3) * 0.15, 1);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 6.7 + (i % 3) * 0.5, pz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(1.1, 0.85, 1.1);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i, dummy.matrix);
    }

    this.oceanGroup.add(sandMesh, oceanMesh, trunkInst, frondInst);
  }

  private buildForestPines(): void {
    const meadowGeo = this.trackGeo(new THREE.RingGeometry(18.0, 68, 48));
    meadowGeo.rotateX(-Math.PI / 2);
    const meadowMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x1f3626, roughness: 0.92})
    );
    const meadow = new THREE.Mesh(meadowGeo, meadowMat);
    meadow.position.y = -0.18;

    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x3b281c, roughness: 0.9})
    );
    const foliageMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x144528, roughness: 0.82})
    );
    const count = 48;
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6));
    const coneLowerGeo = this.trackGeo(new THREE.ConeGeometry(2.1, 4.6, 7));
    const coneUpperGeo = this.trackGeo(new THREE.ConeGeometry(1.5, 4.0, 7));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const lowerInst = new THREE.InstancedMesh(coneLowerGeo, foliageMat, count);
    const upperInst = new THREE.InstancedMesh(coneUpperGeo, foliageMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seededRand(i * 3) * 0.14;
      const dist = 20.5 + seededRand(i * 7 + 5) * 26;
      const sc = 0.85 + seededRand(i * 11 + 2) * 0.75;
      const px = Math.sin(a) * dist;
      const pz = Math.cos(a) * dist;

      dummy.position.set(px, 1.3 * sc, pz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 4.2 * sc, pz);
      dummy.updateMatrix();
      lowerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 6.4 * sc, pz);
      dummy.updateMatrix();
      upperInst.setMatrixAt(i, dummy.matrix);
    }

    this.forestGroup.add(meadow, trunkInst, lowerInst, upperInst);
  }

  private buildWeatherParticles(): void {
    const count = 340;
    this.weatherPositions = new Float32Array(count * 3);
    this.weatherVelocities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = seededRand(i * 13 + 1) * Math.PI * 2;
      const r = 4.2 + seededRand(i * 17 + 2) * 14.0;
      this.weatherPositions[i * 3] = Math.sin(angle) * r;
      this.weatherPositions[i * 3 + 1] = 0.4 + seededRand(i * 19 + 3) * 10.0;
      this.weatherPositions[i * 3 + 2] = Math.cos(angle) * r;
      this.weatherVelocities[i] = 0.7 + seededRand(i * 23 + 4) * 0.6;
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMat = this.trackMat(
      new THREE.PointsMaterial({
        color: 0xe2e8f0,
        size: 0.14,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    this.weatherPoints = new THREE.Points(geo, this.weatherMat);
    this.weatherPoints.visible = false;
    this.weatherPoints.frustumCulled = false;
  }

  applySpec(spec: ShowroomBackgroundSpec, maxAnisotropy = 4): void {
    const isCyclorama = spec.environmentKind === 'cyclorama';
    this.visible = !isCyclorama;
    if (isCyclorama) {
      this.activeParticleKind = 'none';
      this.weatherPoints.visible = false;
      return;
    }

    this.updateSkyDomeColors(spec);

    // Update floor material & texture
    this.floorMat.color.setHex(spec.floorColorHex);
    this.floorMat.roughness = spec.floorRoughness;
    this.floorMat.metalness = spec.floorMetalness;
    this.floorMat.envMapIntensity = spec.floorEnvIntensity;
    const floorTex = createShowroomFloorTexture(spec.floorKind, maxAnisotropy);
    if (this.floorMat.map !== floorTex) {
      this.floorMat.map = floorTex;
      this.floorMat.needsUpdate = true;
    }

    // Toggle architectural structures
    this.archBayGroup.visible = spec.environmentKind === 'architectural_bay';
    this.racingGroup.visible = spec.environmentKind === 'racing_paddock';
    this.industrialGroup.visible = spec.environmentKind === 'industrial_loft';
    this.terraceGroup.visible = spec.environmentKind === 'open_terrace';

    if (this.archBayGroup.visible) {
      this.archWallMat.color.setHex(spec.wallColorHex);
      this.archTrimMat.color.setHex(spec.trimColorHex);
      this.archAccentMat.color.setHex(spec.accentGlowHex);
      this.archAccentMat.emissive.setHex(spec.accentGlowHex);
      this.archAccentMat.emissiveIntensity = spec.id === 'neon_garage' ? 2.6 : 1.45;
      this.archSecondaryMat.color.setHex(spec.secondaryGlowHex);
      this.archSecondaryMat.emissive.setHex(spec.secondaryGlowHex);
      this.archSecondaryMat.emissiveIntensity = spec.id === 'neon_garage' ? 2.4 : 1.15;
    }
    if (this.racingGroup.visible) {
      this.racingWallMat.color.setHex(spec.wallColorHex);
      this.racingAccentMat.color.setHex(spec.accentGlowHex);
      this.racingAccentMat.emissive.setHex(spec.accentGlowHex);
    }
    if (this.industrialGroup.visible) {
      this.industrialWallMat.color.setHex(spec.wallColorHex);
      this.industrialLampMat.emissive.setHex(spec.accentGlowHex);
    }
    if (this.terraceGroup.visible) {
      this.terraceRailMat.color.setHex(spec.wallColorHex);
      this.terraceTrimMat.color.setHex(spec.trimColorHex);
      this.terraceGlowMat.color.setHex(spec.accentGlowHex);
      this.terraceGlowMat.emissive.setHex(spec.accentGlowHex);
    }

    // Toggle scenic horizon rings
    this.activeScenery = spec.outdoorScenery;
    this.sceneryRoot.visible = spec.outdoorScenery !== 'none';
    this.cityGroup.visible = spec.outdoorScenery === 'city_skyline';
    this.oceanGroup.visible = spec.outdoorScenery === 'beach_ocean';
    this.forestGroup.visible = spec.outdoorScenery === 'forest_pines';

    const usesMountainMesh =
      spec.outdoorScenery === 'sunset_ridge' ||
      spec.outdoorScenery === 'mountain_peaks' ||
      spec.outdoorScenery === 'snow_alpine' ||
      spec.outdoorScenery === 'desert_mesa' ||
      spec.outdoorScenery === 'rain_courtyard';
    this.mountainGroup.visible = usesMountainMesh;
    if (usesMountainMesh) {
      this.updateMountainRingShape(spec);
    }

    // Distant solar/moon orb for outdoor scenic views
    const showSunOrb =
      spec.outdoorScenery === 'sunset_ridge' ||
      spec.outdoorScenery === 'beach_ocean' ||
      spec.outdoorScenery === 'desert_mesa' ||
      spec.outdoorScenery === 'mountain_peaks';
    this.sunDiscMesh.visible = showSunOrb;
    if (showSunOrb) {
      const [sx, sy, sz] = spec.sunDirection;
      this.sunDiscMesh.position.set(sx * 58, Math.max(4, sy * 36), sz * 58);
      this.sunDiscMesh.lookAt(0, 1.5, 0);
      this.sunDiscMat.color.setHex(spec.id === 'sunset_garage' ? 0xfde047 : spec.keyLightHex);
    }

    // Weather particles
    this.activeParticleKind = spec.particles;
    if (spec.particles === 'none') {
      this.weatherPoints.visible = false;
    } else {
      this.weatherPoints.visible = true;
      if (spec.particles === 'rain') {
        this.weatherMat.color.setHex(0x93c5fd);
        this.weatherMat.size = 0.095;
        this.weatherMat.opacity = 0.72;
      } else {
        this.weatherMat.color.setHex(0xf8fafc);
        this.weatherMat.size = 0.16;
        this.weatherMat.opacity = 0.88;
      }
    }
  }

  update(dt: number): void {
    if (!this.visible) return;
    this.animTime += dt;

    if (this.activeScenery === 'beach_ocean') {
      this.oceanMat.roughness = 0.15 + Math.sin(this.animTime * 1.4) * 0.03;
    }

    if (this.activeParticleKind !== 'none' && this.weatherPoints.visible) {
      const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = this.weatherPositions;
      const vel = this.weatherVelocities;
      const isRain = this.activeParticleKind === 'rain';
      const fallSpeed = isRain ? 12.5 : 1.85;
      const driftX = isRain ? -1.4 : Math.sin(this.animTime * 0.8) * 0.55;
      const count = vel.length;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        arr[i3] += driftX * dt;
        arr[i3 + 1] -= fallSpeed * vel[i] * dt;
        if (arr[i3 + 1] < 0.05) {
          arr[i3 + 1] = 10.4;
          const ang = (i * 2.39996 + this.animTime * 0.3) % (Math.PI * 2);
          const rad = 4.2 + ((i * 19) % 100) * 0.14;
          arr[i3] = Math.sin(ang) * rad;
          arr[i3 + 2] = Math.cos(ang) * rad;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const g of this.staticGeos) g.dispose();
    for (const m of this.staticMats) m.dispose();
    for (const t of this.staticTexs) t.dispose();
  }
}
