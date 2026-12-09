import type { UnitModelEntry } from './types';
import {
  buildMaglalakoEntry,
  buildMagsasakaEntry,
  buildMangingisdaEntry,
  buildTinderaEntry,
} from './makers/civicMakers';
import {
  buildKarpinteroEntry,
  buildMasonEntry,
  buildPandayEntry,
} from './makers/craftMakers';
import {
  buildDuwendeEntry,
  buildNunoSaPunsoEntry,
  buildSarangayEntry,
} from './makers/folkMakers';

export const MAKER_UNITS: readonly UnitModelEntry[] = [
  buildMagsasakaEntry(),
  buildPandayEntry(),
  buildMangingisdaEntry(),
  buildTinderaEntry(),
  buildMaglalakoEntry(),
  buildMasonEntry(),
  buildKarpinteroEntry(),
  buildDuwendeEntry(),
  buildNunoSaPunsoEntry(),
  buildSarangayEntry(),
];
