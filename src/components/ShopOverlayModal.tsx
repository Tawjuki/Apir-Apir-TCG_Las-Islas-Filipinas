import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { X } from 'lucide-react';
import { playClickSfx, playHoverSfx } from '../game/audio';
import { detectSoftwareGl, resolveRenderQualityProfile } from '../game/qualityProfile';
import { createShopCabinet3D, SHOP_CABINET_SLOT_COUNT } from '../game/shopCabinet3d';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';

interface ShopOverlayModalProps {
  pearls: number;
  maxPearls: number;
  settings: GameSettings;
  onClose: () => void;
}

const _pointerNdc = new THREE.Vector2();

export const ShopOverlayModal: React.FC<ShopOverlayModalProps> = ({
  pearls,
  maxPearls,
  settings,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const settingsRef = useRef(settings);
  const selectedSlotRef = useRef<number | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);

  onCloseRef.current = onClose;
  settingsRef.current = settings;
  selectedSlotRef.current = selectedSlot;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const qualityProfile = resolveRenderQualityProfile(
      settingsRef.current.qualityPreset,
      isSoftwareGl
    );
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityProfile.antialias,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(qualityProfile.getPixelRatio(window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = qualityProfile.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.replaceChildren(canvas);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xffe7c2, 0x202938, 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffebcc, 1.85);
    keyLight.position.set(-28, 36, 52);
    keyLight.castShadow = qualityProfile.shadowsEnabled;
    const modalShadowSize = qualityProfile.shadowsEnabled
      ? Math.min(512, qualityProfile.shadowMapSize)
      : 256;
    keyLight.shadow.mapSize.width = modalShadowSize;
    keyLight.shadow.mapSize.height = modalShadowSize;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc8ff, 0.9);
    rimLight.position.set(36, 18, -42);
    scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight(0xfff1d6, 0.72);
    frontFill.position.set(0, 4, 65);
    scene.add(frontFill);

    const FOV_DEG = 34;
    const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV_DEG * 0.5));
    const CABINET_HALF_H = 18.6;
    const CABINET_HALF_W = 26.2;

    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 300);

    const maxAniso = qualityProfile.getMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
    const shopCabinet = createShopCabinet3D(
      !qualityProfile.isLow,
      qualityProfile.shadowsEnabled,
      maxAniso,
      {
        mountMode: 'center_front',
      }
    );
    scene.add(shopCabinet.group);

    const updateCameraFit = () => {
      const w = Math.max(240, container.clientWidth || 720);
      const h = Math.max(200, container.clientHeight || 520);
      const aspect = w / h;
      camera.aspect = aspect;
      const distV = CABINET_HALF_H / TAN_HALF_FOV;
      const distH = CABINET_HALF_W / (TAN_HALF_FOV * Math.max(0.55, aspect));
      const camZ = Math.max(66, distV, distH);
      camera.position.set(0, 0, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateCameraFit();

    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(updateCameraFit);
      resizeObs.observe(container);
    }

    if (qualityProfile.enableShaderPrewarm) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    let hoveredCabinet = false;
    let hoveredSlotIndex: number | null = null;
    let lastHoverCheckMs = 0;

    const raycastCabinet = (
      clientX: number,
      clientY: number
    ): { hitCabinet: boolean; slotIndex: number | null } => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { hitCabinet: false, slotIndex: null };
      }
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      camera.updateMatrixWorld();
      shopCabinet.group.updateMatrixWorld(true);
      raycaster.setFromCamera(_pointerNdc, camera);
      const slotHits = raycaster.intersectObjects(shopCabinet.slotHitMeshes, false);
      if (slotHits.length > 0) {
        return {
          hitCabinet: true,
          slotIndex: shopCabinet.getSlotHitIndex(slotHits[0].object),
        };
      }
      const boxHits = raycaster.intersectObject(shopCabinet.hitMesh, false);
      return { hitCabinet: boxHits.length > 0, slotIndex: null };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheckMs < 28) return;
      lastHoverCheckMs = now;
      const hit = raycastCabinet(e.clientX, e.clientY);
      hoveredCabinet = hit.hitCabinet;
      if (hoveredSlotIndex !== hit.slotIndex) {
        hoveredSlotIndex = hit.slotIndex;
        setHoveredSlot(hit.slotIndex);
        if (hit.slotIndex !== null) {
          playHoverSfx(settingsRef.current);
        }
      }
      canvas.style.cursor = hit.slotIndex !== null ? 'pointer' : 'default';
    };

    const onPointerLeave = () => {
      hoveredCabinet = false;
      if (hoveredSlotIndex !== null) {
        hoveredSlotIndex = null;
        setHoveredSlot(null);
      }
      canvas.style.cursor = 'default';
    };

    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 10) return;
      const hit = raycastCabinet(e.clientX, e.clientY);
      if (!hit.hitCabinet) {
        playClickSfx(settingsRef.current);
        onCloseRef.current();
        return;
      }
      if (hit.slotIndex !== null) {
        playClickSfx(settingsRef.current);
        setSelectedSlot((prev) => (prev === hit.slotIndex ? null : hit.slotIndex));
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('webglcontextlost', onContextLost);

    let disposed = false;
    let frameId = 0;
    const startMs = performance.now();
    let prevMs = startMs;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const elapsedSec = Math.max(0, (now - startMs) / 1000);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevMs) / 1000));
      prevMs = now;

      if (!settingsRef.current.reducedMotion && elapsedSec < 0.24) {
        const p = elapsedSec / 0.24;
        const easeOut = 1 - Math.pow(1 - p, 3);
        shopCabinet.group.scale.setScalar(0.9 + 0.1 * easeOut);
      } else {
        shopCabinet.group.scale.setScalar(1);
      }

      shopCabinet.update(
        elapsedSec,
        hoveredCabinet,
        hoveredSlotIndex,
        dt,
        selectedSlotRef.current
      );
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs?.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      scene.remove(shopCabinet.group);
      shopCabinet.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.replaceChildren();
    };
  }, []);

  const activeSlot = hoveredSlot ?? selectedSlot;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shop Cabinet"
      data-testid="shop-overlay-modal"
      data-shop-facing="front"
      onClick={() => {
        playClickSfx(settings);
        onClose();
      }}
      className="fixed inset-0 z-30 flex flex-col items-center justify-center storybook-overlay-backdrop coin-backdrop-dim px-4 py-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col items-center justify-center w-full max-w-[780px]"
      >
        <button
          type="button"
          data-testid="shop-overlay-close-btn"
          aria-label="Close Shop"
          onClick={() => {
            playClickSfx(settings);
            onClose();
          }}
          className="storybook-btn-back absolute top-1 right-1 sm:top-2 sm:right-2 z-10 inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {webglFailed ? (
          <div className="storybook-overlay-panel w-full max-w-md overflow-hidden text-center">
            <div className="storybook-overlay-header px-5 py-3 flex items-center justify-center gap-2">
              <img
                src={UI_ICONS.tyangge}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain"
              />
              <h2 className="font-display text-lg font-extrabold text-[#382115]">Shop Cabinet</h2>
            </div>
            <div className="storybook-lined-paper p-5 space-y-3">
              <p className="text-sm text-[#5C3A28]">
                {SHOP_CABINET_SLOT_COUNT} display slots ready · {pearls}/{maxPearls} Pearls
              </p>
              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  onClose();
                }}
                className="crayon-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={mountRef}
            data-testid="voxel-shop-canvas-mount"
            className="w-[min(90vw,720px)] h-[min(70vh,520px)]"
          />
        )}

        <div className="storybook-section mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-2 text-xs text-[#382115] shadow-md">
          <img
            src={UI_ICONS.tyangge}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-4 h-4 object-contain"
          />
          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-[#7A401F]">
            <img
              src={UI_ICONS.pesos}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-3.5 h-3.5 object-contain"
            />
            {pearls}/{maxPearls} Pearls
          </span>
          <span aria-hidden="true" className="text-[#BA7C4A]">
            ·
          </span>
          <span data-testid="shop-overlay-slot-status" className="font-semibold text-[#382115]">
            {activeSlot !== null
              ? `Slot ${activeSlot + 1} of ${SHOP_CABINET_SLOT_COUNT} · Empty`
              : `${SHOP_CABINET_SLOT_COUNT} Empty Display Slots`}
          </span>
          <span aria-hidden="true" className="text-[#BA7C4A]">
            ·
          </span>
          <span className="text-[#6B4736]">Click outside or Esc to close</span>
        </div>
      </div>
    </div>
  );
};
