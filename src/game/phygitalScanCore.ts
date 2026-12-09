import { parsePhysicalCardCode } from './cardNumberFormat';

export interface CardScanDebouncerOptions {
  requiredConsecutiveFrames?: number;
  cooldownMs?: number;
}

/**
 * Legacy cooldown-based debouncer retained for backwards compatibility.
 */
export class CardScanDebouncer {
  private readonly requiredFrames: number;
  private readonly cooldownMs: number;
  private candidateCode: string | null = null;
  private streak = 0;
  private lastAcceptedAtByCode = new Map<string, number>();

  constructor(options: CardScanDebouncerOptions = {}) {
    this.requiredFrames = Math.max(1, options.requiredConsecutiveFrames ?? 3);
    this.cooldownMs = Math.max(0, options.cooldownMs ?? 1200);
  }

  push(rawCode: string | null, nowMs: number): string | null {
    const code = rawCode ? parsePhysicalCardCode(rawCode) : null;
    if (!code) {
      this.candidateCode = null;
      this.streak = 0;
      return null;
    }

    if (this.candidateCode === code) {
      this.streak += 1;
    } else {
      this.candidateCode = code;
      this.streak = 1;
    }

    if (this.streak < this.requiredFrames) {
      return null;
    }

    const prevAcceptedAt = this.lastAcceptedAtByCode.get(code);
    if (prevAcceptedAt !== undefined && nowMs - prevAcceptedAt < this.cooldownMs) {
      this.streak = 0;
      return null;
    }

    this.lastAcceptedAtByCode.set(code, nowMs);
    this.streak = 0;
    return code;
  }

  reset(): void {
    this.candidateCode = null;
    this.streak = 0;
    this.lastAcceptedAtByCode.clear();
  }
}

export type CardSlotScannerState = 'empty' | 'detecting' | 'locked' | 'uncertain';

export interface CardSlotFrameObservation {
  /** True if camera pixels inside the scanning slot differ significantly from an empty mat */
  cardPresent: boolean;
  /** True if color/structure looks consistent with an Apir printed card rather than random clutter */
  looksLikeCard?: boolean;
  /** Matched 001–030 code when confident; null when empty or uncertain */
  matchedCode: string | null;
  confidence: number;
  margin: number;
}

export interface CardSlotStateMachineOptions {
  /** Consecutive matching frames required before locking onto a card (default: 3) */
  requiredMatchFrames?: number;
  /** Consecutive empty-slot frames required before declaring a card removed (default: 4) */
  requiredRemovalFrames?: number;
  /** Consecutive present-but-unmatched frames before reporting uncertainty (default: 5) */
  uncertainThresholdFrames?: number;
}

export interface CardSlotStepResult {
  state: CardSlotScannerState;
  /** Newly recognized 001–030 code on THIS frame only (null on subsequent locked frames) */
  newlyRecognizedCode: string | null;
  /** True on the frame a previously locked card was confirmed removed */
  cardRemovedThisFrame: boolean;
  /** Currently latched physical card code while card sits in slot */
  lockedCode: string | null;
  /** Clear human-readable status message for slot feedback UI */
  statusMessage: string | null;
  statusKind: 'idle' | 'scanning' | 'recognized' | 'uncertain';
}

/**
 * Presence/Removal Latch State Machine for physical card slot scanning.
 *
 * Guarantees:
 * - Emits `newlyRecognizedCode` ONCE per physical placement after N consistent frames.
 * - Never emits duplicate cards while the physical card remains in the slot.
 * - Requires M consecutive empty-slot frames to declare removal, tolerating brief hand shadows.
 * - Rejects random/unrecognized objects with an explicit `uncertain` status instead of guessing.
 * - Immediately ready to scan another physical card once the previous card is removed.
 */
export class CardSlotScannerStateMachine {
  private readonly requiredMatchFrames: number;
  private readonly requiredRemovalFrames: number;
  private readonly uncertainThresholdFrames: number;

  private state: CardSlotScannerState = 'empty';
  private candidateCode: string | null = null;
  private matchStreak = 0;
  private emptyStreak = 0;
  private uncertainStreak = 0;
  private lockedCode: string | null = null;

  constructor(options: CardSlotStateMachineOptions = {}) {
    this.requiredMatchFrames = Math.max(1, options.requiredMatchFrames ?? 3);
    this.requiredRemovalFrames = Math.max(1, options.requiredRemovalFrames ?? 4);
    this.uncertainThresholdFrames = Math.max(2, options.uncertainThresholdFrames ?? 5);
  }

  getState(): CardSlotScannerState {
    return this.state;
  }

  getLockedCode(): string | null {
    return this.lockedCode;
  }

  push(obs: CardSlotFrameObservation): CardSlotStepResult {
    const parsedCode = obs.matchedCode ? parsePhysicalCardCode(obs.matchedCode) : null;

    // 1. Slot currently holds a locked physical card — keep latched until physically removed
    if (this.state === 'locked') {
      if (!obs.cardPresent) {
        this.emptyStreak += 1;
        if (this.emptyStreak >= this.requiredRemovalFrames) {
          this.state = 'empty';
          this.lockedCode = null;
          this.candidateCode = null;
          this.matchStreak = 0;
          this.emptyStreak = 0;
          this.uncertainStreak = 0;
          return {
            state: 'empty',
            newlyRecognizedCode: null,
            cardRemovedThisFrame: true,
            lockedCode: null,
            statusMessage: 'Slot cleared — ready for next card',
            statusKind: 'idle',
          };
        }
      } else {
        this.emptyStreak = 0;
      }

      return {
        state: 'locked',
        newlyRecognizedCode: null,
        cardRemovedThisFrame: false,
        lockedCode: this.lockedCode,
        statusMessage: `Card #${this.lockedCode} scanned (you may remove or keep it)`,
        statusKind: 'recognized',
      };
    }

    // 2. Slot is empty or evaluating a newly placed physical object
    if (!obs.cardPresent) {
      this.emptyStreak += 1;
      // Tolerate 1 dropped frame while detecting, reset cleanly after 2 empty frames
      if (this.state === 'empty' || this.emptyStreak >= 2) {
        this.state = 'empty';
        this.candidateCode = null;
        this.matchStreak = 0;
        this.uncertainStreak = 0;
        return {
          state: 'empty',
          newlyRecognizedCode: null,
          cardRemovedThisFrame: false,
          lockedCode: null,
          statusMessage: null,
          statusKind: 'idle',
        };
      }
      return {
        state: this.state,
        newlyRecognizedCode: null,
        cardRemovedThisFrame: false,
        lockedCode: null,
        statusMessage:
          this.state === 'uncertain'
            ? 'Uncertain card — center a printed card flat in the scanning slot'
            : 'Reading card in slot...',
        statusKind: this.state === 'uncertain' ? 'uncertain' : 'scanning',
      };
    }

    this.emptyStreak = 0;

    if (parsedCode) {
      this.uncertainStreak = 0;
      if (this.candidateCode === parsedCode) {
        this.matchStreak += 1;
      } else {
        this.candidateCode = parsedCode;
        this.matchStreak = 1;
      }

      if (this.matchStreak >= this.requiredMatchFrames) {
        this.state = 'locked';
        this.lockedCode = parsedCode;
        this.candidateCode = null;
        this.matchStreak = 0;
        return {
          state: 'locked',
          newlyRecognizedCode: parsedCode,
          cardRemovedThisFrame: false,
          lockedCode: parsedCode,
          statusMessage: `Recognized physical card #${parsedCode}`,
          statusKind: 'recognized',
        };
      }

      this.state = 'detecting';
      return {
        state: 'detecting',
        newlyRecognizedCode: null,
        cardRemovedThisFrame: false,
        lockedCode: null,
        statusMessage: `Reading card #${parsedCode} (${this.matchStreak}/${this.requiredMatchFrames})...`,
        statusKind: 'scanning',
      };
    }

    // Object present inside scanning slot, but no confident match
    this.candidateCode = null;
    this.matchStreak = 0;
    this.uncertainStreak += 1;

    if (this.uncertainStreak >= this.uncertainThresholdFrames) {
      this.state = 'uncertain';
      const msg =
        obs.looksLikeCard === false
          ? 'Unrecognized object in scanning slot — place a printed Apir game card flat inside the frame.'
          : 'Card recognition uncertain — straighten the card and ensure even lighting.';
      return {
        state: 'uncertain',
        newlyRecognizedCode: null,
        cardRemovedThisFrame: false,
        lockedCode: null,
        statusMessage: msg,
        statusKind: 'uncertain',
      };
    }

    this.state = 'detecting';
    return {
      state: 'detecting',
      newlyRecognizedCode: null,
      cardRemovedThisFrame: false,
      lockedCode: null,
      statusMessage: 'Checking card in scanning slot...',
      statusKind: 'scanning',
    };
  }

  reset(): void {
    this.state = 'empty';
    this.candidateCode = null;
    this.matchStreak = 0;
    this.emptyStreak = 0;
    this.uncertainStreak = 0;
    this.lockedCode = null;
  }
}

export interface VisibleCardQuadPoint {
  x: number;
  y: number;
}

export interface VisibleCardObservation {
  /** Recognized 3-digit card number ('001'..'030') */
  code: string;
  confidence: number;
  margin: number;
  /** Normalized [0..1] video-space corners [TL, TR, BR, BL] */
  quadNorm: readonly [
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
  ];
  centerNorm: VisibleCardQuadPoint;
}

export interface TrackedVisibleCard {
  code: string;
  confidence: number;
  margin: number;
  quadNorm: readonly [
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
    VisibleCardQuadPoint,
  ];
  centerNorm: VisibleCardQuadPoint;
  missedFrames: number;
  firstSeenMs: number;
  lastSeenMs: number;
}

export interface MultiCardTrackerOptions {
  /** Frames required seeing the same card number before locking it in (default: 2) */
  requiredMatchFrames?: number;
  /** Consecutive missing frames required before releasing a tracked card number (default: 5) */
  requiredRemovalFrames?: number;
  /** Tolerated brief frame drop while accumulating initial confirmation (default: 1) */
  candidateMissTolerance?: number;
}

export interface MultiCardTrackerStepResult {
  /** Newly confirmed card numbers on THIS frame (never re-emitted while card remains visible) */
  newlyRecognizedCodes: string[];
  /** Card numbers confirmed removed on THIS frame (eligible to scan again later) */
  removedCodesThisFrame: string[];
  /** All physical card numbers currently tracked as visible in the camera frame */
  trackedCards: TrackedVisibleCard[];
  /** True when candidate card-like shapes were seen without confident number reads */
  hasUncertainCandidates: boolean;
}

/**
 * Tracks multiple physical cards anywhere in the camera view using each card's
 * 3-digit number ('001', '002', ...) as the persistent identity reference.
 *
 * - Prevents duplicate scanning as long as a card's number remains visible anywhere in view.
 * - Tolerates movement, angle/distance shifts, and brief hand occlusion.
 * - Detects when a specific card number leaves view so it can be scanned again later.
 */
export class MultiCardNumberTracker {
  private readonly requiredMatchFrames: number;
  private readonly requiredRemovalFrames: number;
  private readonly candidateMissTolerance: number;

  private readonly confirmed = new Map<string, TrackedVisibleCard>();
  private readonly candidates = new Map<
    string,
    { streak: number; missed: number; obs: VisibleCardObservation }
  >();

  constructor(options: MultiCardTrackerOptions = {}) {
    this.requiredMatchFrames = Math.max(1, options.requiredMatchFrames ?? 2);
    this.requiredRemovalFrames = Math.max(1, options.requiredRemovalFrames ?? 5);
    this.candidateMissTolerance = Math.max(0, options.candidateMissTolerance ?? 1);
  }

  getTrackedCodes(): string[] {
    return Array.from(this.confirmed.keys());
  }

  getTrackedCards(): TrackedVisibleCard[] {
    return Array.from(this.confirmed.values()).map((c) => ({ ...c }));
  }

  hasTrackedCode(code: string): boolean {
    const parsed = parsePhysicalCardCode(code);
    return parsed ? this.confirmed.has(parsed) : false;
  }

  pushFrame(
    observations: readonly VisibleCardObservation[],
    nowMs = Date.now(),
    uncertainCandidateCount = 0
  ): MultiCardTrackerStepResult {
    // Deduplicate same card number within a single frame, keeping highest confidence
    const bestByCode = new Map<string, VisibleCardObservation>();
    for (const obs of observations) {
      const code = parsePhysicalCardCode(obs.code);
      if (!code) continue;
      const prev = bestByCode.get(code);
      if (!prev || obs.confidence > prev.confidence) {
        bestByCode.set(code, { ...obs, code });
      }
    }

    const newlyRecognizedCodes: string[] = [];
    const removedCodesThisFrame: string[] = [];

    // 1. Update already-confirmed visible card numbers
    for (const [code, tracked] of Array.from(this.confirmed.entries())) {
      const seen = bestByCode.get(code);
      if (seen) {
        tracked.missedFrames = 0;
        tracked.confidence = seen.confidence;
        tracked.margin = seen.margin;
        tracked.quadNorm = seen.quadNorm;
        tracked.centerNorm = seen.centerNorm;
        tracked.lastSeenMs = nowMs;
      } else {
        tracked.missedFrames += 1;
        if (tracked.missedFrames >= this.requiredRemovalFrames) {
          this.confirmed.delete(code);
          removedCodesThisFrame.push(code);
        }
      }
    }

    // 2. Advance confirmation streaks for newly appearing card numbers
    for (const [code, cand] of Array.from(this.candidates.entries())) {
      if (this.confirmed.has(code)) {
        this.candidates.delete(code);
        continue;
      }
      if (!bestByCode.has(code)) {
        cand.missed += 1;
        if (cand.missed > this.candidateMissTolerance) {
          this.candidates.delete(code);
        }
      }
    }

    for (const [code, seen] of bestByCode.entries()) {
      if (this.confirmed.has(code)) continue;
      const existing = this.candidates.get(code);
      const nextStreak = existing ? existing.streak + 1 : 1;
      if (nextStreak >= this.requiredMatchFrames) {
        this.candidates.delete(code);
        this.confirmed.set(code, {
          code,
          confidence: seen.confidence,
          margin: seen.margin,
          quadNorm: seen.quadNorm,
          centerNorm: seen.centerNorm,
          missedFrames: 0,
          firstSeenMs: nowMs,
          lastSeenMs: nowMs,
        });
        newlyRecognizedCodes.push(code);
      } else {
        this.candidates.set(code, {
          streak: nextStreak,
          missed: 0,
          obs: seen,
        });
      }
    }

    return {
      newlyRecognizedCodes,
      removedCodesThisFrame,
      trackedCards: this.getTrackedCards(),
      hasUncertainCandidates:
        uncertainCandidateCount > 0 && bestByCode.size === 0 && this.confirmed.size === 0,
    };
  }

  reset(): void {
    this.confirmed.clear();
    this.candidates.clear();
  }
}
