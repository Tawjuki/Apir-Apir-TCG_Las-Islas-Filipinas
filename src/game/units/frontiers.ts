import type { UnitModelEntry } from './types';
import {
  buildArnisadorEntry,
  buildBumberoEntry,
  buildManggugubatEntry,
  buildPulisEntry,
  buildSundaloEntry,
  buildTanodEntry,
} from './frontiers/humanFrontiers';
import {
  buildBungisngisEntry,
  buildKapreEntry,
  buildSiyokoyEntry,
  buildTikbalangEntry,
} from './frontiers/monsterFrontiers';

export const FRONTIER_UNITS: readonly UnitModelEntry[] = [
  buildPulisEntry(),
  buildSundaloEntry(),
  buildArnisadorEntry(),
  buildBumberoEntry(),
  buildTanodEntry(),
  buildManggugubatEntry(),
  buildTikbalangEntry(),
  buildKapreEntry(),
  buildBungisngisEntry(),
  buildSiyokoyEntry(),
];
