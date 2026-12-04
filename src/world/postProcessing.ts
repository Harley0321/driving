import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import type {ResolvedGraphicsTier} from '../sim/drivingSettings';
import type {WeatherId} from '../types';

export interface BloomProfile {
  enabled: boolean;
  strength: number;
  radius: number;
  threshold: number;
  samples: number;
}

export interface BloomProfileInput {
  isShowroom: boolean;
  nightFactor: number;
  weatherId: WeatherId;
  fogBlend: number;
  tier: ResolvedGraphicsTier;
  isSoftwareGl: boolean;
}

/**
 * Computes subtle, physically balanced bloom parameters for headlights,
 * brake lights, and solar glare without washing out sky clouds or cockpit text.
 */
export function computeBloomProfile(input: BloomProfileInput): BloomProfile {
  if (input.isSoftwareGl || input.tier === 'low') {
    return {
      enabled: false,
      strength: 0,
      radius: 0,
      threshold: 1.2,
      samples: 0,
    };
  }

  const samples = input.tier === 'medium' ? 2 : 4;

  if (input.isShowroom) {
    return {
      enabled: true,
      strength: 0.16,
      radius: 0.36,
      threshold: 1.30,
      samples,
    };
  }

  const night = THREE.MathUtils.clamp(input.nightFactor, 0, 1);
  const weatherDark =
    input.weatherId === 'fog'
      ? 0.52
      : input.weatherId === 'rain'
        ? 0.42
        : input.weatherId === 'snow'
          ? 0.26
          : 0;
  const darkness = Math.max(night, weatherDark);
  const fogAtten = THREE.MathUtils.clamp(input.fogBlend, 0, 1);

  const strength = Number(
    THREE.MathUtils.clamp(0.24 + darkness * 0.14 + fogAtten * 0.03, 0.22, 0.42).toFixed(3)
  );
  const radius = Number(
    THREE.MathUtils.clamp(0.4 + darkness * 0.12, 0.36, 0.56).toFixed(3)
  );
  const threshold = Number(
    THREE.MathUtils.clamp(1.16 - darkness * 0.1, 1.04, 1.18).toFixed(3)
  );

  return {
    enabled: true,
    strength,
    radius,
    threshold,
    samples,
  };
}

/**
 * Half-float color attachments are required by the HDR bloom render targets.
 * Skip post-processing entirely on GPUs that cannot render to float textures;
 * the normal scene renderer remains fully functional on those devices.
 */
export function canUseHdrBloom(isWebGL2: boolean, hasFloatColorBuffer: boolean): boolean {
  return isWebGL2 && hasFloatColorBuffer;
}

export class SimPostProcessing {
  private readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private outputPass: OutputPass;
  private renderTarget: THREE.WebGLRenderTarget;
  private activeSamples = 0;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  private disposed = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    initialProfile: BloomProfile
  ) {
    this.renderer = renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.width = Math.max(1, Math.round(size.x));
    this.height = Math.max(1, Math.round(size.y));
    this.pixelRatio = Math.max(0.5, renderer.getPixelRatio());
    this.activeSamples = this.resolveSupportedSamples(initialProfile.samples);

    this.renderTarget = this.createComposerRenderTarget(
      this.width,
      this.height,
      this.pixelRatio,
      this.activeSamples
    );
    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.round(this.width * this.pixelRatio)),
        Math.max(1, Math.round(this.height * this.pixelRatio))
      ),
      initialProfile.strength,
      initialProfile.radius,
      initialProfile.threshold
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  private resolveSupportedSamples(requestedSamples: number): number {
    if (!this.renderer.capabilities.isWebGL2 || requestedSamples <= 0) {
      return 0;
    }
    const maxSamples = this.renderer.capabilities.maxSamples ?? 0;
    return Math.min(requestedSamples, maxSamples);
  }

  private createComposerRenderTarget(
    width: number,
    height: number,
    pixelRatio: number,
    samples: number
  ): THREE.WebGLRenderTarget {
    const rtWidth = Math.max(1, Math.round(width * pixelRatio));
    const rtHeight = Math.max(1, Math.round(height * pixelRatio));
    const rt = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      type: THREE.HalfFloatType,
      samples,
    });
    rt.texture.name = 'ClutchCraftHDRTarget';
    return rt;
  }

  public setProfile(profile: BloomProfile): void {
    if (this.disposed) return;
    this.bloomPass.enabled = profile.enabled;
    this.bloomPass.strength = profile.strength;
    this.bloomPass.radius = profile.radius;
    this.bloomPass.threshold = profile.threshold;

    const desiredSamples = this.resolveSupportedSamples(profile.samples);
    if (desiredSamples !== this.activeSamples) {
      this.activeSamples = desiredSamples;
      const nextRt = this.createComposerRenderTarget(
        this.width,
        this.height,
        this.pixelRatio,
        this.activeSamples
      );
      this.composer.reset(nextRt);
      this.renderTarget = nextRt;
    }
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    if (this.disposed) return;
    const nextW = Math.max(1, Math.round(width));
    const nextH = Math.max(1, Math.round(height));
    const nextDpr = Math.max(0.5, pixelRatio);
    if (
      nextW === this.width &&
      nextH === this.height &&
      Math.abs(nextDpr - this.pixelRatio) < 0.005
    ) {
      return;
    }
    this.width = nextW;
    this.height = nextH;
    this.pixelRatio = nextDpr;
    this.composer.setPixelRatio(nextDpr);
    this.composer.setSize(nextW, nextH);
    this.bloomPass.resolution.set(
      Math.max(1, Math.round(nextW * nextDpr)),
      Math.max(1, Math.round(nextH * nextDpr))
    );
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.disposed) {
      this.renderer.render(scene, camera);
      return;
    }
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
    this.composer.render();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.renderPass.dispose();
    this.composer.dispose();
  }
}
