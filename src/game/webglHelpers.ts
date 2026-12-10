import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { RenderQualityProfile } from './qualityProfile';

export interface ConfiguredWebGLRendererOptions {
  qualityProfile: RenderQualityProfile;
  canvas?: HTMLCanvasElement;
  alpha?: boolean;
  preserveDrawingBuffer?: boolean;
  powerPreference?: WebGLPowerPreference;
  toneMappingExposure?: number;
  pixelRatio?: number;
  shadowMapType?: THREE.ShadowMapType;
  clearColor?: number;
  clearAlpha?: number;
  size?: {
    width: number;
    height: number;
    updateStyle?: boolean;
  };
}

/**
 * Creates a Three.js WebGLRenderer configured uniformly from the active
 * Low-High RenderQualityProfile. Returns null if WebGL initialization fails.
 */
export function createConfiguredWebGLRenderer(
  options: ConfiguredWebGLRendererOptions
): THREE.WebGLRenderer | null {
  const { qualityProfile } = options;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: qualityProfile.antialias,
      alpha: options.alpha ?? false,
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
      powerPreference: options.powerPreference ?? 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.toneMappingExposure ?? 1.05;

  const fallbackDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(options.pixelRatio ?? qualityProfile.getPixelRatio(fallbackDpr));

  renderer.shadowMap.enabled = qualityProfile.shadowsEnabled;
  if (qualityProfile.shadowsEnabled) {
    renderer.shadowMap.type = options.shadowMapType ?? THREE.PCFSoftShadowMap;
  }

  if (options.size) {
    renderer.setSize(
      options.size.width,
      options.size.height,
      options.size.updateStyle ?? true
    );
  }
  if (options.clearColor !== undefined) {
    renderer.setClearColor(options.clearColor, options.clearAlpha ?? 1);
  }

  return renderer;
}

/**
 * Generates and applies a shared RoomEnvironment PMREM environment map to `scene`,
 * immediately disposing temporary PMREM resources and returning a cleanup callback
 * that disposes the environment render target.
 */
export function applyRoomEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  sigma = 0.04
): () => void {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, sigma);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();
  return () => {
    envTarget.dispose();
  };
}

export interface SoftwareGlAfterDrawOptions {
  idleDelayMs?: number;
  pollIntervalMs?: number;
  shouldSkipIdleDelay?: () => boolean;
}

/**
 * Waits for the software WebGL GPU command fence to signal before invoking `onReady`,
 * returning a cancellation function that safely deletes any pending WebGLSync and clears timers.
 */
export function scheduleSoftwareGlAfterDraw(
  renderer: THREE.WebGLRenderer,
  isActive: () => boolean,
  onReady: () => void,
  options: SoftwareGlAfterDrawOptions = {}
): () => void {
  const idleDelayMs = options.idleDelayMs ?? 80;
  const pollIntervalMs = options.pollIntervalMs ?? 5;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let activeSync: WebGLSync | null = gl.fenceSync
    ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    : null;
  let timerId = 0;
  let cancelled = false;

  const cancel = () => {
    cancelled = true;
    window.clearTimeout(timerId);
    timerId = 0;
    if (activeSync) {
      gl.deleteSync(activeSync);
      activeSync = null;
    }
  };

  if (!activeSync) {
    const delay = options.shouldSkipIdleDelay?.() ? 0 : idleDelayMs;
    timerId = window.setTimeout(() => {
      if (!cancelled && isActive()) {
        onReady();
      }
    }, delay);
    return cancel;
  }

  gl.flush();
  const poll = () => {
    if (cancelled || !isActive()) {
      cancel();
      return;
    }
    if (!activeSync) return;
    const status = gl.getSyncParameter(activeSync, gl.SYNC_STATUS);
    if (status === gl.UNSIGNALED) {
      timerId = window.setTimeout(poll, pollIntervalMs);
    } else {
      gl.deleteSync(activeSync);
      activeSync = null;
      if (options.shouldSkipIdleDelay?.()) {
        onReady();
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled && isActive()) {
            onReady();
          }
        }, idleDelayMs);
      }
    }
  };

  timerId = window.setTimeout(poll, pollIntervalMs);
  return cancel;
}
