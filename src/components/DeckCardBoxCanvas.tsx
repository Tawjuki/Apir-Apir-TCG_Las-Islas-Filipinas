import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CARD_BOX_LOCAL_X,
  CARD_BOX_LOCAL_Z,
  createCardBox3D,
  type CardBox3DHandle,
} from '../game/cardBox3d';
import type { BattleCardId } from '../game/equipment';
import { detectSoftwareGl, resolveRenderQualityProfile } from '../game/qualityProfile';
import type { QualityPreset } from '../game/types';
import { UI_ICONS } from '../game/uiIcons';

interface DeckCardBoxCanvasProps {
  cardIds: readonly BattleCardId[];
  portraitUrls: Partial<Record<BattleCardId, string>>;
  reducedMotion: boolean;
  qualityPreset?: QualityPreset;
  onInspectTopCard?: (cardId: BattleCardId) => void;
}

/**
 * Interactive 3D Voxel Card Box showcase for the Deck Builder.
 * Mounts the real carved Sanctuary Card Box (createCardBox3D), synced live
 * with the cards currently loaded in the player's 30-card Deck.
 */
export const DeckCardBoxCanvas: React.FC<DeckCardBoxCanvasProps> = ({
  cardIds,
  portraitUrls,
  reducedMotion,
  qualityPreset = 'high',
  onInspectTopCard,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [hovered, setHovered] = useState(false);

  const hoveredRef = useRef(hovered);
  const reducedMotionRef = useRef(reducedMotion);
  hoveredRef.current = hovered;
  reducedMotionRef.current = reducedMotion;

  const boxRef = useRef<CardBox3DHandle | null>(null);
  const prevLenRef = useRef(cardIds.length);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const qualityProfile = resolveRenderQualityProfile(qualityPreset, isSoftwareGl);
    const width = Math.max(120, container.clientWidth || 160);
    const height = Math.max(100, container.clientHeight || 128);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityProfile.antialias,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(qualityProfile.getPixelRatio(window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x3b2416, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe9c2, 2.0);
    key.position.set(18, 32, 24);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x98ceff, 0.9);
    rim.position.set(-18, 18, -20);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 180);
    camera.position.set(0, 26, 33);
    camera.lookAt(0, 6.2, 0);

    // Center the table-mounted Card Box at origin for standalone showcase framing
    const centerPivot = new THREE.Group();
    const maxAniso = qualityProfile.getMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
    const box = createCardBox3D(!qualityProfile.isLow, false, maxAniso);
    box.group.position.set(-CARD_BOX_LOCAL_X, 20.7, -CARD_BOX_LOCAL_Z);
    const mountObj = box.group.getObjectByName('CardBoxTableMount');
    if (mountObj) {
      mountObj.rotation.set(0, 0.36, 0, 'YXZ');
    }
    centerPivot.add(box.group);
    scene.add(centerPivot);
    boxRef.current = box;

    box.syncBox(cardIds, portraitUrls);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(110, Math.floor(entry.contentRect.width));
      const h = Math.max(96, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const dt = reducedMotionRef.current ? 0 : rawDt;
      elapsed += dt;

      if (!reducedMotionRef.current) {
        centerPivot.rotation.y = Math.sin(elapsed * 0.55) * 0.22;
      } else {
        centerPivot.rotation.y = 0;
      }
      box.update(elapsed, hoveredRef.current, cardIds.length > 0, dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(tick, 90);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      box.dispose();
      boxRef.current = null;
      envTarget.dispose();
      renderer.dispose();
    };
  }, [qualityPreset]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.syncBox(cardIds, portraitUrls);
    if (cardIds.length > prevLenRef.current) {
      box.triggerRoundGrantAnimation();
    } else if (cardIds.length < prevLenRef.current) {
      box.triggerPickAnimation();
    }
    prevLenRef.current = cardIds.length;
  }, [cardIds, portraitUrls]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center">
        <img
          src={cardIds.length > 0 ? UI_ICONS.fortuneBoxOpen : UI_ICONS.fortuneBoxClosed}
          alt="Voxel Card Box"
          referrerPolicy="no-referrer"
          className="w-16 h-16 object-contain drop-shadow"
        />
        <span className="mt-1 font-mono tabular-nums text-[10px] font-bold text-[#382115]">
          {cardIds.length}/30
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid="deck-voxel-card-box"
      title={
        cardIds.length > 0
          ? `3D Voxel Card Box (${cardIds.length}/30 cards) — click to inspect top card`
          : '3D Voxel Card Box (0/30 cards)'
      }
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => {
        boxRef.current?.triggerPickAnimation();
        if (cardIds[0] && onInspectTopCard) {
          onInspectTopCard(cardIds[0]);
        }
      }}
      className="relative w-full h-full cursor-pointer group focus-visible:outline-none"
    >
      <div ref={mountRef} className="w-full h-full pointer-events-none" />
      <span className="sr-only">
        Voxel Card Box holding {cardIds.length} of 30 cards
      </span>
    </button>
  );
};
