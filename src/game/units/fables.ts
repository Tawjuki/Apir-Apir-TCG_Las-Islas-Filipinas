import type { UnitModelEntry } from './types';
import { buildTsuperEntry, buildMusikeroEntry } from './fables/humanFables';
import {
  buildSantelmoEntry,
  buildTigmamanukanEntry,
  buildManananggalEntry,
} from './fables/hoverFables';
import {
  buildTiyanakEntry,
  buildSigbinEntry,
  buildAswangEntry,
} from './fables/beastFables';
import {
  buildBerberokaEntry,
  buildBatibatEntry,
} from './fables/colossusFables';

export const FABLE_UNITS: readonly UnitModelEntry[] = [
  buildTsuperEntry(),
  buildMusikeroEntry(),
  buildTiyanakEntry(),
  buildSigbinEntry(),
  buildSantelmoEntry(),
  buildTigmamanukanEntry(),
  buildManananggalEntry(),
  buildAswangEntry(),
  buildBerberokaEntry(),
  buildBatibatEntry(),
];
