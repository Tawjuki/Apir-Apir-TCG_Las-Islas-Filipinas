import type { UnitModelEntry } from './types';
import {
  buildAbogadoEntry,
  buildDoktorEntry,
  buildGuroEntry,
  buildPariEntry,
} from './weavers/civicWeavers';
import {
  buildAlbularyoEntry,
  buildMambabarangEntry,
  buildMangkukulamEntry,
} from './weavers/mysticWeavers';
import {
  buildDiwataEntry,
  buildEngkantoEntry,
  buildTamawoEntry,
} from './weavers/spiritWeavers';

export const WEAVER_UNITS: readonly UnitModelEntry[] = [
  buildDoktorEntry(),
  buildGuroEntry(),
  buildAbogadoEntry(),
  buildAlbularyoEntry(),
  buildPariEntry(),
  buildMangkukulamEntry(),
  buildMambabarangEntry(),
  buildDiwataEntry(),
  buildEngkantoEntry(),
  buildTamawoEntry(),
];
