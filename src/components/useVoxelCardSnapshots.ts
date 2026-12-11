import { useEffect, useMemo, useState } from 'react';
import type { BattleCardId } from '../game/equipment';
import type { QualityPreset } from '../game/types';
import {
  createVoxelCardSnapshotStudio,
  type VoxelCardSnapshotStudio,
} from '../game/voxelCardSnapshots';

interface CachedVoxelCardSnapshot {
  dataUrl: string;
  portraitUrl: string | null;
}

const sharedCardSnapshotCache = new Map<string, CachedVoxelCardSnapshot>();
const sharedPortraitImgCache = new Map<string, HTMLImageElement>();
let sharedCardStudioDisabled = false;

export interface VoxelCardSnapshotRequest {
  cardId: BattleCardId;
  highlighted?: boolean;
}

export function getVoxelCardSnapshotKey(cardId: BattleCardId, highlighted = false): string {
  return `${cardId}:${highlighted ? 1 : 0}`;
}

function getCacheSnapshot(
  requests: readonly VoxelCardSnapshotRequest[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const req of requests) {
    const key = getVoxelCardSnapshotKey(req.cardId, Boolean(req.highlighted));
    const entry = sharedCardSnapshotCache.get(key);
    if (entry) {
      out[key] = entry.dataUrl;
    }
  }
  return out;
}

function ensurePortraitImageLoaded(
  portraitUrl: string,
  onLoad: () => void
): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = sharedPortraitImgCache.get(portraitUrl);
  if (!img) {
    img = new Image();
    img.src = portraitUrl;
    sharedPortraitImgCache.set(portraitUrl, img);
  }
  if (img.complete && img.naturalWidth > 0) {
    return img;
  }
  img.addEventListener('load', onLoad, { once: true });
  return null;
}

/**
 * Lazily renders and caches true 3D Voxel Card PNG snapshots for Shop and Deck grids
 * using a single shared offscreen WebGL studio (preventing WebGL context exhaustion).
 */
export function useVoxelCardSnapshots(
  requests: readonly VoxelCardSnapshotRequest[],
  portraitUrls: Partial<Record<BattleCardId, string>>,
  qualityPreset: QualityPreset = 'high'
): Record<string, string> {
  const requestSignature = useMemo(() => {
    const seen = new Set<string>();
    const parts: string[] = [];
    for (const req of requests) {
      const k = getVoxelCardSnapshotKey(req.cardId, Boolean(req.highlighted));
      if (!seen.has(k)) {
        seen.add(k);
        const p = portraitUrls[req.cardId] ? '1' : '0';
        parts.push(`${k}:${p}`);
      }
    }
    return parts.join('|');
  }, [requests, portraitUrls]);

  const [snapshots, setSnapshots] = useState<Record<string, string>>(() =>
    getCacheSnapshot(requests)
  );
  const [portraitLoadTick, setPortraitLoadTick] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined' || sharedCardStudioDisabled) {
      return;
    }

    const deduped: VoxelCardSnapshotRequest[] = [];
    const seen = new Set<string>();
    for (const req of requests) {
      const key = getVoxelCardSnapshotKey(req.cardId, Boolean(req.highlighted));
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push({ cardId: req.cardId, highlighted: Boolean(req.highlighted) });
      }
    }

    const pending: Array<{
      key: string;
      cardId: BattleCardId;
      highlighted: boolean;
      portraitUrl: string | null;
      portraitImg: HTMLImageElement | null;
    }> = [];

    for (const req of deduped) {
      const key = getVoxelCardSnapshotKey(req.cardId, Boolean(req.highlighted));
      const portraitUrl = portraitUrls[req.cardId] ?? null;
      const portraitImg = portraitUrl
        ? ensurePortraitImageLoaded(portraitUrl, () => {
            setPortraitLoadTick((n) => n + 1);
          })
        : null;
      const effectivePortraitUrl = portraitImg ? portraitUrl : null;
      const cached = sharedCardSnapshotCache.get(key);
      if (!cached || (effectivePortraitUrl && cached.portraitUrl !== effectivePortraitUrl)) {
        pending.push({
          key,
          cardId: req.cardId,
          highlighted: Boolean(req.highlighted),
          portraitUrl: effectivePortraitUrl,
          portraitImg,
        });
      }
    }

    if (pending.length === 0) {
      setSnapshots(getCacheSnapshot(deduped));
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let timerId = 0;
    let studio: VoxelCardSnapshotStudio | null = null;

    try {
      studio = createVoxelCardSnapshotStudio(qualityPreset);
    } catch {
      studio = null;
    }

    if (!studio) {
      sharedCardStudioDisabled = true;
      return;
    }

    let cursor = 0;
    const CARDS_PER_FRAME = 4;

    const processBatch = () => {
      if (cancelled || !studio) return;

      let renderedAny = false;
      const batchEnd = Math.min(cursor + CARDS_PER_FRAME, pending.length);
      for (; cursor < batchEnd; cursor += 1) {
        const task = pending[cursor];
        try {
          const dataUrl = studio.renderCardSnapshot(task.cardId, {
            portraitImg: task.portraitImg,
            highlighted: task.highlighted,
          });
          if (dataUrl) {
            sharedCardSnapshotCache.set(task.key, {
              dataUrl,
              portraitUrl: task.portraitUrl,
            });
            renderedAny = true;
          }
        } catch {
          // Ignore individual card render error safely
        }
      }

      if (renderedAny && !cancelled) {
        setSnapshots(getCacheSnapshot(deduped));
      }

      if (cursor < pending.length && !cancelled) {
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            rafId = window.requestAnimationFrame(processBatch);
          }
        }, 16);
      } else {
        studio.dispose();
        studio = null;
      }
    };

    rafId = window.requestAnimationFrame(processBatch);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
      if (studio) {
        studio.dispose();
        studio = null;
      }
    };
  }, [requestSignature, portraitLoadTick, qualityPreset]);

  return snapshots;
}
