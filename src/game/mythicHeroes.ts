import * as THREE from 'three';
import { getCrayonPastelTextures } from './crayonTextures';
import {
  MYTHIC_HERO_SCALE_MULTIPLIER,
  NORMAL_UNIT_HEIGHT,
  getSharedMythicShowcaseMaterials,
  type MythicHeroDefinition,
  type MythicHeroId,
  type MythicHeroVisual,
} from './mythics/shared';
import { createMythicHeroBakunawa } from './mythics/bakunawa';
import {
  createMythicHeroApolaki,
  createMythicHeroLakapati,
  createMythicHeroLalahon,
  createMythicHeroMayari,
  createMythicHeroSidapa,
} from './mythics/celestials';
import {
  createMythicHeroArimaonga,
  createMythicHeroBacobaco,
  createMythicHeroMinokawa,
  createMythicHeroSarimanok,
} from './mythics/beasts';
import {
  getUnitAttackPattern,
  getUnitDefinition,
  type AttackStyle,
  type AttackVfxKind,
  type CreateUnitModelOptions,
  type ProjectileSpec,
  type UnitAnimationState,
  type UnitClassId,
  type UnitId,
  type UnitVisual,
} from './units';

export {
  MYTHIC_HERO_SCALE_MULTIPLIER,
  NORMAL_UNIT_HEIGHT,
  getSharedMythicShowcaseMaterials,
  createMythicHeroApolaki,
  createMythicHeroArimaonga,
  createMythicHeroBacobaco,
  createMythicHeroBakunawa,
  createMythicHeroLakapati,
  createMythicHeroLalahon,
  createMythicHeroMayari,
  createMythicHeroMinokawa,
  createMythicHeroSarimanok,
  createMythicHeroSidapa,
  type MythicHeroDefinition,
  type MythicHeroId,
  type MythicHeroVisual,
};

export type PlayableUnitId = UnitId | MythicHeroId;
export type PlayableCardClassKey = UnitClassId | 'mythic';

export const MYTHIC_BATTLEFIELD_SCALE = 0.42;

export const MYTHIC_HERO_DEFINITIONS: readonly MythicHeroDefinition[] = [
  { id: 'bakunawa', name: 'Bakunawa', title: 'Mythic Moon-Eater', accentHex: 0x52dcff },
  { id: 'lalahon', name: 'Lalahon', title: 'Goddess of Volcanic Fire', accentHex: 0xff6b1a },
  { id: 'mayari', name: 'Mayari', title: 'Goddess of the Moon', accentHex: 0x9de6ff },
  { id: 'sidapa', name: 'Sidapa', title: 'Keeper of the Lifespan Tree', accentHex: 0x3ef2be },
  { id: 'minokawa', name: 'Minokawa', title: 'Sky-Bird of the Eclipse', accentHex: 0xff5a2a },
  { id: 'arimaonga', name: 'Arimaonga', title: 'Celestial Eclipse Lion', accentHex: 0xffc83d },
  { id: 'sarimanok', name: 'Sarimanok', title: 'Royal Bird of Fortune', accentHex: 0xffd24c },
  { id: 'apolaki', name: 'Apolaki', title: 'Lord of the Sun & War', accentHex: 0xffc938 },
  { id: 'lakapati', name: 'Lakapati', title: 'Deity of Harvest & Plenty', accentHex: 0x86ffb8 },
  { id: 'bacobaco', name: 'Bacobaco', title: 'Volcanic Sea-Turtle Spirit', accentHex: 0xff5a19 },
];

export const ALL_MYTHIC_HERO_IDS: readonly MythicHeroId[] = MYTHIC_HERO_DEFINITIONS.map(
  (def) => def.id
);

const MYTHIC_ID_SET = new Set<string>(ALL_MYTHIC_HERO_IDS);

export function isMythicHeroId(id: string): id is MythicHeroId {
  return MYTHIC_ID_SET.has(id);
}

const MYTHIC_FACTORIES: Record<
  MythicHeroId,
  (podiumCenter: { x: number; y: number; z: number }, castShadow: boolean, maxAnisotropy?: number) => MythicHeroVisual
> = {
  bakunawa: createMythicHeroBakunawa,
  lalahon: createMythicHeroLalahon,
  mayari: createMythicHeroMayari,
  sidapa: createMythicHeroSidapa,
  minokawa: createMythicHeroMinokawa,
  arimaonga: createMythicHeroArimaonga,
  sarimanok: createMythicHeroSarimanok,
  apolaki: createMythicHeroApolaki,
  lakapati: createMythicHeroLakapati,
  bacobaco: createMythicHeroBacobaco,
};

export interface MythicAttackPatternDescriptor {
  readonly id: MythicHeroId;
  readonly attackStyle: AttackStyle;
  readonly weapon: string;
  readonly patternName: string;
  readonly description: string;
  readonly beatCount: number;
  readonly beatPeaks: readonly number[];
  readonly vfxKind: AttackVfxKind;
  readonly vfxColorHex: number;
  readonly vfxSide: 'right' | 'left' | 'both' | 'center';
  readonly projectile?: ProjectileSpec;
}

export const MYTHIC_ATTACK_PATTERNS: Record<MythicHeroId, MythicAttackPatternDescriptor> = {
  bakunawa: {
    id: 'bakunawa',
    attackStyle: 'melee',
    weapon: 'Abyssal Fangs & Eclipse Scales',
    patternName: 'Abyssal Maw Strike',
    description: 'Lunges with lunar serpent fangs against frontline enemies.',
    beatCount: 1,
    beatPeaks: [0.46],
    vfxKind: 'slash',
    vfxColorHex: 0x52dcff,
    vfxSide: 'center',
  },
  lalahon: {
    id: 'lalahon',
    attackStyle: 'range',
    weapon: 'Canlaon Magma Crown',
    patternName: 'Volcanic Ember Bolt',
    description: 'Hurls superheated magma embers across the battlefield.',
    beatCount: 1,
    beatPeaks: [0.48],
    vfxKind: 'cast',
    vfxColorHex: 0xff6b1a,
    vfxSide: 'right',
    projectile: { kind: 'orb', colorHex: 0xff6b1a, arcHeight: 1.5, durationSec: 0.36, scale: 1.25 },
  },
  mayari: {
    id: 'mayari',
    attackStyle: 'range',
    weapon: 'Silver Crescent Scepter',
    patternName: 'Crescent Moonbeam',
    description: 'Projects radiant silver crescents toward distant foes.',
    beatCount: 1,
    beatPeaks: [0.44],
    vfxKind: 'wave',
    vfxColorHex: 0x9de6ff,
    vfxSide: 'right',
    projectile: { kind: 'beam', colorHex: 0x9de6ff, arcHeight: 0.7, durationSec: 0.32, scale: 1.15 },
  },
  sidapa: {
    id: 'sidapa',
    attackStyle: 'range',
    weapon: 'Lifespan Tally Branch',
    patternName: 'Lifespan Tally Bolt',
    description: 'Sends spirit-etched tally bolts to mark distant adversaries.',
    beatCount: 1,
    beatPeaks: [0.46],
    vfxKind: 'hex',
    vfxColorHex: 0x3ef2be,
    vfxSide: 'right',
    projectile: { kind: 'orb', colorHex: 0x3ef2be, arcHeight: 0.9, durationSec: 0.34, scale: 1.1 },
  },
  minokawa: {
    id: 'minokawa',
    attackStyle: 'melee',
    weapon: 'Sword-Steel Talons',
    patternName: 'Eclipse Talon Slash',
    description: 'Strikes close foes with razor-silver eclipse talons.',
    beatCount: 2,
    beatPeaks: [0.34, 0.72],
    vfxKind: 'slash',
    vfxColorHex: 0xff5a2a,
    vfxSide: 'both',
  },
  arimaonga: {
    id: 'arimaonga',
    attackStyle: 'melee',
    weapon: 'Celestial Lion Claws',
    patternName: 'Solar Lion Maul',
    description: 'Cleaves enemies at close range with golden lion claws.',
    beatCount: 1,
    beatPeaks: [0.44],
    vfxKind: 'slash',
    vfxColorHex: 0xffc83d,
    vfxSide: 'both',
  },
  sarimanok: {
    id: 'sarimanok',
    attackStyle: 'range',
    weapon: 'Prismatic Plumes',
    patternName: 'Prismatic Feather Volley',
    description: 'Launches luminous enchanted plumes at ranged foes.',
    beatCount: 1,
    beatPeaks: [0.45],
    vfxKind: 'flock',
    vfxColorHex: 0xffd24c,
    vfxSide: 'both',
    projectile: { kind: 'feather', colorHex: 0xffd24c, arcHeight: 1.6, durationSec: 0.35, scale: 1.2 },
  },
  apolaki: {
    id: 'apolaki',
    attackStyle: 'melee',
    weapon: 'Sun Spear & War Shield',
    patternName: 'Sun Spear Thrust',
    description: 'Delivers blazing spear thrusts infused with solar heat.',
    beatCount: 1,
    beatPeaks: [0.45],
    vfxKind: 'thrust',
    vfxColorHex: 0xffc938,
    vfxSide: 'right',
  },
  lakapati: {
    id: 'lakapati',
    attackStyle: 'range',
    weapon: 'Verdant Harvest Scepter',
    patternName: 'Verdant Grain Bolt',
    description: 'Channels glowing harvest motes from behind the frontline.',
    beatCount: 1,
    beatPeaks: [0.48],
    vfxKind: 'cast',
    vfxColorHex: 0x86ffb8,
    vfxSide: 'right',
    projectile: { kind: 'heal', colorHex: 0x86ffb8, arcHeight: 1.2, durationSec: 0.36, scale: 1.1 },
  },
  bacobaco: {
    id: 'bacobaco',
    attackStyle: 'melee',
    weapon: 'Basalt Sea-Shell',
    patternName: 'Basalt Shell Slam',
    description: 'Crushes adjacent foes beneath ancient volcanic carapace weight.',
    beatCount: 1,
    beatPeaks: [0.54],
    vfxKind: 'slam',
    vfxColorHex: 0xff5a19,
    vfxSide: 'center',
  },
};

export function getPlayableAttackPattern(id: PlayableUnitId) {
  if (isMythicHeroId(id)) {
    return MYTHIC_ATTACK_PATTERNS[id];
  }
  return getUnitAttackPattern(id);
}

export interface PlayableUnitMeta {
  id: PlayableUnitId;
  name: string;
  subtitle: string;
  isMythic: boolean;
  unitClass: UnitClassId;
  cardClassKey: PlayableCardClassKey;
  isMaker: boolean;
}

export function getPlayableUnitMeta(id: PlayableUnitId): PlayableUnitMeta {
  if (isMythicHeroId(id)) {
    const def = getMythicHeroDefinition(id);
    return {
      id: def.id,
      name: def.name,
      subtitle: def.title,
      isMythic: true,
      unitClass: 'fables',
      cardClassKey: 'mythic',
      isMaker: false,
    };
  }
  const def = getUnitDefinition(id);
  return {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle,
    isMythic: false,
    unitClass: def.unitClass,
    cardClassKey: def.unitClass,
    isMaker: def.unitClass === 'makers',
  };
}

export function getMythicHeroDefinition(id: MythicHeroId): MythicHeroDefinition {
  const found = MYTHIC_HERO_DEFINITIONS.find((def) => def.id === id);
  if (!found) {
    throw new Error(`Unknown mythic hero ID: ${String(id)}`);
  }
  return found;
}

export function createMythicHero(
  id: MythicHeroId,
  podiumCenter: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 },
  castShadow = true,
  maxAnisotropy?: number
): MythicHeroVisual {
  if (maxAnisotropy !== undefined) {
    getCrayonPastelTextures(maxAnisotropy);
  }
  const factory = MYTHIC_FACTORIES[id];
  if (!factory) {
    throw new Error(`Unknown mythic hero ID: ${String(id)}`);
  }
  return factory(podiumCenter, castShadow, maxAnisotropy);
}

/**
 * Wraps a MythicHeroVisual so it conforms cleanly to UnitVisual across
 * PlayView, portraits, drop-zone slots, and lane combat.
 */
export function createMythicUnitVisualAdapter(
  id: MythicHeroId,
  options: CreateUnitModelOptions = {}
): UnitVisual {
  const def = getMythicHeroDefinition(id);
  const mythic = createMythicHero(
    id,
    { x: 0, y: 0, z: 0 },
    options.castShadow ?? true,
    options.maxAnisotropy
  );

  // Align mythic.group inside wrapperGroup so heading = 0 faces +Z and +PI/2 faces +X (East)
  mythic.group.position.set(0, 0, 0);
  mythic.group.rotation.y = 0;
  mythic.group.scale.setScalar(MYTHIC_BATTLEFIELD_SCALE);

  const wrapperGroup = new THREE.Group();
  wrapperGroup.name = `MythicUnit_${id}`;
  wrapperGroup.position.set(
    options.position?.x ?? 0,
    options.position?.y ?? 0,
    options.position?.z ?? 0
  );
  wrapperGroup.rotation.y = options.heading ?? Math.PI / 2;
  wrapperGroup.add(mythic.group);

  let animState: UnitAnimationState = 'idle';
  let animElapsed = 0;

  return {
    id: id as unknown as UnitId,
    name: def.name,
    subtitle: def.title,
    unitClass: 'fables',
    faction: options.faction ?? 'allies',
    rigArchetype: 'biped',
    heightWorldUnits: Math.max(4.8, mythic.heightWorldUnits * MYTHIC_BATTLEFIELD_SCALE),
    group: wrapperGroup,
    hitMesh: mythic.hitMesh,
    getPosition: (out: THREE.Vector3) => out.copy(wrapperGroup.position),
    getHeading: () => wrapperGroup.rotation.y,
    getAnimationState: () => animState,
    setAnimationState: (state: UnitAnimationState, restart = false) => {
      if (state !== animState || restart) {
        animState = state;
        animElapsed = 0;
      }
    },
    setForceEyesClosed: (closed: boolean) => {
      mythic.setForceEyesClosed(closed);
    },
    resetForPool: (resetOpts: CreateUnitModelOptions = {}) => {
      wrapperGroup.position.set(
        resetOpts.position?.x ?? 0,
        resetOpts.position?.y ?? 0,
        resetOpts.position?.z ?? 0
      );
      wrapperGroup.rotation.set(0, resetOpts.heading ?? Math.PI / 2, 0);
      wrapperGroup.scale.set(1, 1, 1);
      mythic.group.position.set(0, 0, 0);
      mythic.group.rotation.set(0, 0, 0);
      mythic.setForceEyesClosed(false);
      animState = 'idle';
      animElapsed = 0;
    },
    update: (
      dt: number,
      elapsed: number,
      isMovingOrState?: boolean | UnitAnimationState
    ) => {
      if (typeof isMovingOrState === 'boolean') {
        const next = isMovingOrState ? 'walk' : 'idle';
        if (next !== animState) {
          animState = next;
          animElapsed = 0;
        }
      } else if (isMovingOrState && isMovingOrState !== animState) {
        animState = isMovingOrState;
        animElapsed = 0;
      }
      animElapsed += Math.max(0, dt);
      mythic.update(dt, elapsed);

      if (animState === 'walk') {
        mythic.group.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.28;
        mythic.group.position.z = 0;
        mythic.group.rotation.x = 0.08;
        mythic.group.rotation.z = Math.sin(elapsed * 7.2) * 0.04;
      } else if (animState === 'attack') {
        const p = Math.min(1, animElapsed / 0.65);
        const lunge = Math.sin(p * Math.PI);
        mythic.group.position.y = lunge * 0.22;
        mythic.group.position.z = lunge * 0.72;
        mythic.group.rotation.x = lunge * 0.18;
        mythic.group.rotation.z = 0;
      } else if (animState === 'defeat') {
        const p = Math.min(1, animElapsed / 0.55);
        mythic.group.position.y = -p * 0.55;
        mythic.group.position.z = -p * 0.4;
        mythic.group.rotation.x = -p * (Math.PI * 0.44);
        mythic.group.rotation.z = p * 0.14;
      } else {
        mythic.group.position.set(0, 0, 0);
        mythic.group.rotation.set(0, 0, 0);
      }
    },
    dispose: () => {
      mythic.dispose();
    },
  };
}

