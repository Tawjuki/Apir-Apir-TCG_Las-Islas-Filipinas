import type { UnitId } from './types';

export type AttackVfxKind =
  | 'none'
  | 'slash'
  | 'thrust'
  | 'slam'
  | 'burst'
  | 'wave'
  | 'hex'
  | 'chord'
  | 'cast'
  | 'flock';

export type AttackStyle = 'melee' | 'range';

export type ProjectileKind =
  | 'bullet'
  | 'water'
  | 'produce'
  | 'beam'
  | 'lance'
  | 'orb'
  | 'wrench'
  | 'feather'
  | 'heal'
  | 'note';

export interface ProjectileSpec {
  readonly kind: ProjectileKind;
  readonly colorHex: number;
  readonly arcHeight: number;
  readonly durationSec: number;
  readonly scale: number;
}

export interface AttackPatternDescriptor {
  readonly id: UnitId;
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

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Asymmetric ramp-up / ramp-down pulse inside [start, end] peaking cleanly at `peak`.
 */
export function beatPulse(u: number, start: number, peak: number, end: number): number {
  if (u <= start || u >= end) return 0;
  if (u <= peak) {
    return smoothstep01((u - start) / Math.max(0.0001, peak - start));
  }
  return 1 - smoothstep01((u - peak) / Math.max(0.0001, end - peak));
}

/**
 * Windowed continuous oscillation that smoothly enters from 0 at `start` and exits to 0 at `end`.
 * Ideal for rhythmic tool motions like rip-sawing, bell-tolling, or beetle-canister shaking.
 */
export function oscillateWindow(u: number, start: number, end: number, cycles: number): number {
  if (u <= start || u >= end) return 0;
  const local = (u - start) / Math.max(0.0001, end - start);
  const env = Math.sin(local * Math.PI);
  return env * Math.sin(local * Math.PI * 2 * cycles);
}

/**
 * Evaluates aggregate VFX pulse strength and active beat index across normalized cycle u in [0, 1].
 */
export function evaluatePatternEnvelope(
  u: number,
  beatPeaks: readonly number[],
  halfWidth = 0.11
): { strength: number; activeBeat: number } {
  let maxStrength = 0;
  let activeBeat = 0;
  for (let i = 0; i < beatPeaks.length; i++) {
    const peak = beatPeaks[i];
    const p = beatPulse(u, Math.max(0, peak - halfWidth), peak, Math.min(1, peak + halfWidth));
    if (p > maxStrength) {
      maxStrength = p;
      activeBeat = i;
    }
  }
  return { strength: maxStrength, activeBeat };
}

export const UNIT_ATTACK_PATTERNS: Record<UnitId, AttackPatternDescriptor> = {
  // =========================================================================
  // MAKERS (10: 6 Melee, 4 Range)
  // =========================================================================
  magsasaka: {
    id: 'magsasaka',
    attackStyle: 'melee',
    weapon: 'Asarol Iron Mattock & Bakid',
    patternName: 'Mattock Cleave & Furrow Back-Drag',
    description: 'High-shoulder earth chop followed by a braced trenching pull back toward stance.',
    beatCount: 2,
    beatPeaks: [0.46, 0.74],
    vfxKind: 'slash',
    vfxColorHex: 0xd9a05b,
    vfxSide: 'right',
  },
  panday: {
    id: 'panday',
    attackStyle: 'melee',
    weapon: 'Forging Hammer & Tong',
    patternName: 'Anvil Double-Tap & Tempering Slam',
    description: 'Sets steel with a heavy forge drop, rebounds high, and drives a crisp second quench tap.',
    beatCount: 2,
    beatPeaks: [0.48, 0.78],
    vfxKind: 'slam',
    vfxColorHex: 0xff8a2b,
    vfxSide: 'right',
  },
  mangingisda: {
    id: 'mangingisda',
    attackStyle: 'range',
    weapon: 'Bamboo Rod, Bobber & Bangus Bucket',
    patternName: 'Overhead Whip-Cast, Twitch & Hook-Yank',
    description: 'Fires an overhead line cast across range, jigs the rod tip twice, and snaps upward to set the hook.',
    beatCount: 3,
    beatPeaks: [0.45, 0.6, 0.76],
    vfxKind: 'wave',
    vfxColorHex: 0x57d6ff,
    vfxSide: 'right',
    projectile: {
      kind: 'orb',
      colorHex: 0x57d6ff,
      arcHeight: 0.72,
      durationSec: 0.24,
      scale: 0.95,
    },
  },
  tindera: {
    id: 'tindera',
    attackStyle: 'range',
    weapon: 'Head-Balanced Bilao, Basket & Market Produce',
    patternName: 'Bilao-Poised Overhand Produce Pitch',
    description: 'Keeps her head tray level and basket upright while firing brisk left-hand mango and produce volleys.',
    beatCount: 2,
    beatPeaks: [0.44, 0.72],
    vfxKind: 'burst',
    vfxColorHex: 0xffb938,
    vfxSide: 'left',
    projectile: {
      kind: 'produce',
      colorHex: 0xffb938,
      arcHeight: 0.78,
      durationSec: 0.26,
      scale: 1.05,
    },
  },
  maglalako: {
    id: 'maglalako',
    attackStyle: 'range',
    weapon: 'Pingga Yoke, Taho Pots & Brass Chime Bell',
    patternName: 'Triple Bell Chime & Steaming Taho Bolt',
    description: 'Anchors his bamboo yoke steady while ringing three brass tolls that hurl golden chime bolts and warm taho arcs.',
    beatCount: 3,
    beatPeaks: [0.34, 0.52, 0.72],
    vfxKind: 'chord',
    vfxColorHex: 0xffd260,
    vfxSide: 'right',
    projectile: {
      kind: 'note',
      colorHex: 0xffd260,
      arcHeight: 0.54,
      durationSec: 0.25,
      scale: 1.0,
    },
  },
  mason: {
    id: 'mason',
    attackStyle: 'melee',
    weapon: 'CHB Hollow Block & Steel Trowel',
    patternName: 'Hollow-Block Ram & Twin Trowel Fling',
    description: 'Rams forward with the concrete block guard, then whips two sidearm trowel slashes.',
    beatCount: 3,
    beatPeaks: [0.3, 0.52, 0.76],
    vfxKind: 'slash',
    vfxColorHex: 0xd8dee6,
    vfxSide: 'both',
  },
  karpintero: {
    id: 'karpintero',
    attackStyle: 'melee',
    weapon: '2x4 Timber Plank & Lagari Handsaw',
    patternName: 'Clamped Plank & 3-Stroke Rip-Saw',
    description: 'Locks the timber plank across guard and drives three toothed push-pull lagari strokes.',
    beatCount: 3,
    beatPeaks: [0.38, 0.56, 0.74],
    vfxKind: 'slash',
    vfxColorHex: 0xf0be6f,
    vfxSide: 'right',
  },
  duwende: {
    id: 'duwende',
    attackStyle: 'melee',
    weapon: 'Miner Lantern & Tunnel Pickaxe',
    patternName: 'Lantern Dazzle & Twin Pickaxe Hop',
    description: 'Flares the glowing lantern to blind foes mid-hop, then lands two sharp pickaxe strikes.',
    beatCount: 2,
    beatPeaks: [0.46, 0.74],
    vfxKind: 'slam',
    vfxColorHex: 0xffcf48,
    vfxSide: 'both',
  },
  nuno_sa_punso: {
    id: 'nuno_sa_punso',
    attackStyle: 'range',
    weapon: 'Crystal-Topped Mound Staff',
    patternName: 'Double Earth-Staff Knock & Ancestral Hex',
    description: 'Thumps the crystal staff twice into the mound to charge amber power, then launches wide hex bolts.',
    beatCount: 3,
    beatPeaks: [0.28, 0.48, 0.74],
    vfxKind: 'hex',
    vfxColorHex: 0xffa62b,
    vfxSide: 'center',
    projectile: {
      kind: 'orb',
      colorHex: 0xffa62b,
      arcHeight: 0.42,
      durationSec: 0.25,
      scale: 1.05,
    },
  },
  sarangay: {
    id: 'sarangay',
    attackStyle: 'melee',
    weapon: 'Double-Crescent Battle-Axe & Horns',
    patternName: 'Bull Horn Gore & Figure-8 Double Cleave',
    description: 'Drops horns in a rushing gore, sweeps the giant axe right-to-left, and reverses backhand.',
    beatCount: 3,
    beatPeaks: [0.26, 0.5, 0.78],
    vfxKind: 'slash',
    vfxColorHex: 0xff6230,
    vfxSide: 'right',
  },

  // =========================================================================
  // FRONTIERS (10: 6 Melee, 4 Range)
  // =========================================================================
  pulis: {
    id: 'pulis',
    attackStyle: 'range',
    weapon: 'Service Pistol',
    patternName: 'Marksman Stance & Crisp Double-Tap',
    description: 'Snaps into a steady one-handed pistol sightline and fires two brisk double-tap rounds with sharp recoil.',
    beatCount: 2,
    beatPeaks: [0.42, 0.7],
    vfxKind: 'burst',
    vfxColorHex: 0x7ac7ff,
    vfxSide: 'right',
    projectile: {
      kind: 'bullet',
      colorHex: 0x9bd8ff,
      arcHeight: 0.04,
      durationSec: 0.16,
      scale: 0.95,
    },
  },
  sundalo: {
    id: 'sundalo',
    attackStyle: 'range',
    weapon: 'Tactical Rifle',
    patternName: 'Shouldered Aim & 3-Round Burst',
    description: 'Locks two-handed carbine sight picture and fires three crisp staccato recoil bursts.',
    beatCount: 3,
    beatPeaks: [0.42, 0.58, 0.74],
    vfxKind: 'burst',
    vfxColorHex: 0xffcf54,
    vfxSide: 'right',
    projectile: {
      kind: 'bullet',
      colorHex: 0xffcf54,
      arcHeight: 0.03,
      durationSec: 0.16,
      scale: 1.05,
    },
  },
  arnisador: {
    id: 'arnisador',
    attackStyle: 'melee',
    weapon: 'Twin Yantok Rattan Sticks',
    patternName: '4-Beat Sinawali X-Weave Flurry',
    description: 'Alternates right-diagonal, left-diagonal, backhand snap, and a twin crossed-X finisher.',
    beatCount: 4,
    beatPeaks: [0.28, 0.46, 0.64, 0.82],
    vfxKind: 'slash',
    vfxColorHex: 0xf7b955,
    vfxSide: 'both',
  },
  bumbero: {
    id: 'bumbero',
    attackStyle: 'range',
    weapon: 'Pressurized Fire Hose & Brass Nozzle',
    patternName: 'Braced Hose Lock & Sweeping Water Jet',
    description: 'Braces his SCBA-fed brass nozzle and sweeps twin high-pressure water jets down the lane.',
    beatCount: 2,
    beatPeaks: [0.42, 0.72],
    vfxKind: 'wave',
    vfxColorHex: 0x4ee2ff,
    vfxSide: 'right',
    projectile: {
      kind: 'water',
      colorHex: 0x4ee2ff,
      arcHeight: 0.24,
      durationSec: 0.21,
      scale: 1.2,
    },
  },
  tanod: {
    id: 'tanod',
    attackStyle: 'range',
    weapon: 'High-Lumen Strobe Flashlight & Batuta',
    patternName: 'High-Lumen Strobe Beam & Patrol Flare',
    description: 'Aims his brass patrol flashlight straight ahead, firing piercing high-lumen strobe beams across the lane.',
    beatCount: 3,
    beatPeaks: [0.32, 0.54, 0.76],
    vfxKind: 'burst',
    vfxColorHex: 0xffe978,
    vfxSide: 'left',
    projectile: {
      kind: 'beam',
      colorHex: 0xffe978,
      arcHeight: 0.02,
      durationSec: 0.17,
      scale: 1.1,
    },
  },
  manggugubat: {
    id: 'manggugubat',
    attackStyle: 'melee',
    weapon: 'Kalasag Shield & Kampilan Sword',
    patternName: 'Kalasag Shield-Check & Rising Kampilan Slash',
    description: 'Slams the wooden shield to stagger targets, then carves upward with the notched Kampilan.',
    beatCount: 2,
    beatPeaks: [0.28, 0.52],
    vfxKind: 'slash',
    vfxColorHex: 0xffb347,
    vfxSide: 'both',
  },
  tikbalang: {
    id: 'tikbalang',
    attackStyle: 'melee',
    weapon: 'Twin Claws, Hooves & Stallion Tail',
    patternName: 'Rearing Leap, Cross-Claw & Tail-Lash',
    description: 'Springs off digitigrade hocks with alternating claw rends and a snapping tail whip.',
    beatCount: 3,
    beatPeaks: [0.46, 0.62, 0.78],
    vfxKind: 'slash',
    vfxColorHex: 0xff9f40,
    vfxSide: 'both',
  },
  kapre: {
    id: 'kapre',
    attackStyle: 'melee',
    weapon: 'Ironwood Trunk Club & Tobacco Cigar',
    patternName: 'Ember Drag & Sweeping Trunk Home-Run',
    description: 'Draws glowing cigar embers bright, then whips the massive tree trunk in a crushing arc.',
    beatCount: 2,
    beatPeaks: [0.48, 0.74],
    vfxKind: 'slam',
    vfxColorHex: 0xff6b2c,
    vfxSide: 'right',
  },
  bungisngis: {
    id: 'bungisngis',
    attackStyle: 'melee',
    weapon: 'Jagged Boulder Mace',
    patternName: 'Roaring Windup & Boulder-Mace Pulverize',
    description: 'Winds the stone mace overhead with belly-laugh momentum, crushing down and rebounding.',
    beatCount: 2,
    beatPeaks: [0.48, 0.76],
    vfxKind: 'slam',
    vfxColorHex: 0xc29b6c,
    vfxSide: 'right',
  },
  siyokoy: {
    id: 'siyokoy',
    attackStyle: 'melee',
    weapon: 'Coral Sea Trident & Paddle Tail',
    patternName: 'Hydro-Coil Twin Trident Skewer & Tail Snap',
    description: 'Coils backward with a tail whip and drives two rapid coral trident skewers straight ahead.',
    beatCount: 3,
    beatPeaks: [0.46, 0.66, 0.82],
    vfxKind: 'thrust',
    vfxColorHex: 0x3ef2d6,
    vfxSide: 'right',
  },

  // =========================================================================
  // WEAVERS (10: 0 Melee, 10 Range)
  // =========================================================================
  doktor: {
    id: 'doktor',
    attackStyle: 'range',
    weapon: 'Surgical Precision Hands',
    patternName: 'Cross-Incision Snaps & Triage Pulse',
    description: 'Executes rapid right-left cross-incision motions followed by a twin restorative triage pulse.',
    beatCount: 3,
    beatPeaks: [0.28, 0.48, 0.72],
    vfxKind: 'wave',
    vfxColorHex: 0x4de8c2,
    vfxSide: 'both',
    projectile: {
      kind: 'heal',
      colorHex: 0x4de8c2,
      arcHeight: 0.52,
      durationSec: 0.25,
      scale: 1.0,
    },
  },
  guro: {
    id: 'guro',
    attackStyle: 'range',
    weapon: 'Chalkboard Pointer Cadence',
    patternName: 'Double Desk-Tap & Stern Decree Thrust',
    description: 'Snaps two sharp corrective wrist taps before launching a commanding golden decree bolt.',
    beatCount: 3,
    beatPeaks: [0.24, 0.44, 0.68],
    vfxKind: 'thrust',
    vfxColorHex: 0xf4c864,
    vfxSide: 'right',
    projectile: {
      kind: 'beam',
      colorHex: 0xf4c864,
      arcHeight: 0.1,
      durationSec: 0.2,
      scale: 0.92,
    },
  },
  abogado: {
    id: 'abogado',
    attackStyle: 'range',
    weapon: 'Briefcase & Objection Arm',
    patternName: 'Briefcase Anchor, Cross-Exam Jab & Objection Slam',
    description: 'Anchors the leather briefcase, delivers sharp finger jabs, and fires an arbitration decree seal.',
    beatCount: 3,
    beatPeaks: [0.3, 0.48, 0.74],
    vfxKind: 'slam',
    vfxColorHex: 0x7ab8ff,
    vfxSide: 'right',
    projectile: {
      kind: 'note',
      colorHex: 0x7ab8ff,
      arcHeight: 0.32,
      durationSec: 0.23,
      scale: 1.0,
    },
  },
  albularyo: {
    id: 'albularyo',
    attackStyle: 'range',
    weapon: 'Cracked Herb Jar & Ash Smoke',
    patternName: 'Mortar Herb Stir & Twin Smoke-Fumigation Wave',
    description: 'Circles twice over the herb vessel to ignite embers, then fans healing smoke motes across range.',
    beatCount: 2,
    beatPeaks: [0.46, 0.74],
    vfxKind: 'wave',
    vfxColorHex: 0x7ee67b,
    vfxSide: 'center',
    projectile: {
      kind: 'heal',
      colorHex: 0x7ee67b,
      arcHeight: 0.58,
      durationSec: 0.27,
      scale: 1.1,
    },
  },
  pari: {
    id: 'pari',
    attackStyle: 'range',
    weapon: 'Elevated Scripture & Benediction Hand',
    patternName: 'Scripture Elevate & Cross Benediction Trace',
    description: 'Raises scripture steady while tracing vertical and horizontal cross-bars of radiant blessing.',
    beatCount: 2,
    beatPeaks: [0.46, 0.74],
    vfxKind: 'cast',
    vfxColorHex: 0xffe694,
    vfxSide: 'right',
    projectile: {
      kind: 'heal',
      colorHex: 0xffe694,
      arcHeight: 0.54,
      durationSec: 0.26,
      scale: 1.05,
    },
  },
  mangkukulam: {
    id: 'mangkukulam',
    attackStyle: 'range',
    weapon: 'Voodoo Doll & Hex Needle',
    patternName: 'Cradled Doll Triple Needle-Pierce',
    description: 'Steadies the bound effigy close while firing three venomous violet needle lances at range.',
    beatCount: 3,
    beatPeaks: [0.3, 0.48, 0.7],
    vfxKind: 'hex',
    vfxColorHex: 0xc26bff,
    vfxSide: 'center',
    projectile: {
      kind: 'lance',
      colorHex: 0xc26bff,
      arcHeight: 0.14,
      durationSec: 0.2,
      scale: 1.0,
    },
  },
  mambabarang: {
    id: 'mambabarang',
    attackStyle: 'range',
    weapon: 'Bamboo Beetle Canister',
    patternName: 'Rapid Canister Rattle & Swarm Unleash',
    description: 'Shakes the sealed bamboo tube violently to rile beetles, uncaps it, and flings a stinging swarm volley.',
    beatCount: 3,
    beatPeaks: [0.28, 0.48, 0.74],
    vfxKind: 'flock',
    vfxColorHex: 0x7cff5b,
    vfxSide: 'right',
    projectile: {
      kind: 'orb',
      colorHex: 0x7cff5b,
      arcHeight: 0.48,
      durationSec: 0.24,
      scale: 1.05,
    },
  },
  diwata: {
    id: 'diwata',
    attackStyle: 'range',
    weapon: 'Lotus Orb & Butterfly Wings',
    patternName: 'Petal Helix, Dual Wing-Gust & Lotus Pulse',
    description: 'Ascends in a shimmering hover, snaps twin wing-gusts, and blooms radiant lotus bolts twice.',
    beatCount: 2,
    beatPeaks: [0.48, 0.76],
    vfxKind: 'cast',
    vfxColorHex: 0x7affdf,
    vfxSide: 'center',
    projectile: {
      kind: 'orb',
      colorHex: 0x7affdf,
      arcHeight: 0.44,
      durationSec: 0.24,
      scale: 1.15,
    },
  },
  engkanto: {
    id: 'engkanto',
    attackStyle: 'range',
    weapon: 'Crystal Arcane Spear',
    patternName: 'Point-Forward Aim & Emerald Arcane Lance',
    description: 'Levels the crystal halberd forward while weaving a left-hand storm seal to launch emerald arcane lances.',
    beatCount: 3,
    beatPeaks: [0.34, 0.54, 0.76],
    vfxKind: 'cast',
    vfxColorHex: 0x58e0ff,
    vfxSide: 'right',
    projectile: {
      kind: 'lance',
      colorHex: 0x58e0ff,
      arcHeight: 0.08,
      durationSec: 0.19,
      scale: 1.15,
    },
  },
  tamawo: {
    id: 'tamawo',
    attackStyle: 'range',
    weapon: 'Emerald Sap Gauntlets & Thorny Tendrils',
    patternName: 'Open-Palm Thorn-Vine & Spore Volley',
    description: 'Sweeps glowing emerald sap gauntlets outward to launch stinging thorn-vine needles and forest spore bolts.',
    beatCount: 2,
    beatPeaks: [0.44, 0.74],
    vfxKind: 'cast',
    vfxColorHex: 0x5ef09b,
    vfxSide: 'both',
    projectile: {
      kind: 'orb',
      colorHex: 0x5ef09b,
      arcHeight: 0.42,
      durationSec: 0.24,
      scale: 1.1,
    },
  },

  // =========================================================================
  // FABLES (10: 6 Melee, 4 Range)
  // =========================================================================
  tsuper: {
    id: 'tsuper',
    attackStyle: 'range',
    weapon: 'Chrome Mechanic Wrench & Brass Lug-Nut',
    patternName: 'Wind-Up Sidearm Wrench & Lug-Nut Hurl',
    description: 'Coils back his right arm and whips spinning chrome wrenches and brass lug-nuts straight down the lane.',
    beatCount: 2,
    beatPeaks: [0.42, 0.72],
    vfxKind: 'burst',
    vfxColorHex: 0xffc845,
    vfxSide: 'right',
    projectile: {
      kind: 'wrench',
      colorHex: 0xe6edf5,
      arcHeight: 0.62,
      durationSec: 0.24,
      scale: 1.1,
    },
  },
  musikero: {
    id: 'musikero',
    attackStyle: 'range',
    weapon: 'Acoustic Harana Guitar',
    patternName: 'Flamenco Rasgueado Roll & Power-Chord Blast',
    description: 'Rattles rapid acoustic strums up the frets before launching an explosive sonic power-chord wave.',
    beatCount: 3,
    beatPeaks: [0.28, 0.48, 0.72],
    vfxKind: 'chord',
    vfxColorHex: 0xffb74d,
    vfxSide: 'center',
    projectile: {
      kind: 'note',
      colorHex: 0xffb74d,
      arcHeight: 0.36,
      durationSec: 0.24,
      scale: 1.05,
    },
  },
  tiyanak: {
    id: 'tiyanak',
    attackStyle: 'melee',
    weapon: 'Feral Claws & Fangs',
    patternName: 'Ankle Pounce & 3-Hit Feral Claw Frenzy',
    description: 'Drops low into a sudden spring-pounce and rips three frantic alternating claw slashes.',
    beatCount: 3,
    beatPeaks: [0.46, 0.64, 0.8],
    vfxKind: 'slash',
    vfxColorHex: 0xff5a5a,
    vfxSide: 'both',
  },
  sigbin: {
    id: 'sigbin',
    attackStyle: 'melee',
    weapon: 'Shadow Claws & Ember Tail',
    patternName: 'Backwards Coil, Ember Tail-Whip & Cross Rend',
    description: 'Coils backward on digitigrade hocks, whips its ember tail sideways, and springs with claws.',
    beatCount: 2,
    beatPeaks: [0.46, 0.74],
    vfxKind: 'slash',
    vfxColorHex: 0xff4f6d,
    vfxSide: 'both',
  },
  santelmo: {
    id: 'santelmo',
    attackStyle: 'range',
    weapon: 'Twin Fireballs & Flame Vortex',
    patternName: 'Alternating Fireball Hurl & Twin Inferno',
    description: 'Juggles and hurls left then right fireballs down the lane before spinning into a twin inferno blast.',
    beatCount: 3,
    beatPeaks: [0.3, 0.5, 0.74],
    vfxKind: 'burst',
    vfxColorHex: 0xff6b24,
    vfxSide: 'both',
    projectile: {
      kind: 'orb',
      colorHex: 0xff6b24,
      arcHeight: 0.42,
      durationSec: 0.23,
      scale: 1.15,
    },
  },
  tigmamanukan: {
    id: 'tigmamanukan',
    attackStyle: 'range',
    weapon: 'Cobalt Omen Wings & Crest Feathers',
    patternName: 'Hover-Crest Snap & Omen-Feather Volley',
    description: 'Hovers into a sharp wing-crest snap that launches razor cobalt omen feathers cleanly across the lane.',
    beatCount: 3,
    beatPeaks: [0.4, 0.58, 0.76],
    vfxKind: 'flock',
    vfxColorHex: 0x6ce5ff,
    vfxSide: 'center',
    projectile: {
      kind: 'feather',
      colorHex: 0x6ce5ff,
      arcHeight: 0.3,
      durationSec: 0.21,
      scale: 1.05,
    },
  },
  manananggal: {
    id: 'manananggal',
    attackStyle: 'melee',
    weapon: 'Giant Bat Wings & Severed Talons',
    patternName: 'Wing-Clap Shockwave & Twin Talon Swoop',
    description: 'Snaps leathery bat wings forward in a wind shockwave, then dives with twin rending talons.',
    beatCount: 2,
    beatPeaks: [0.32, 0.54],
    vfxKind: 'wave',
    vfxColorHex: 0xd94b6a,
    vfxSide: 'both',
  },
  aswang: {
    id: 'aswang',
    attackStyle: 'melee',
    weapon: 'Crimson Cloak, Talons & Tail',
    patternName: 'Cloak Shroud Feint & Staggered Talon Rend',
    description: 'Draws crimson cloak across its silhouette, then bursts into left-right claws and a tail snap.',
    beatCount: 3,
    beatPeaks: [0.46, 0.64, 0.8],
    vfxKind: 'slash',
    vfxColorHex: 0xff3b52,
    vfxSide: 'both',
  },
  berberoka: {
    id: 'berberoka',
    attackStyle: 'melee',
    weapon: 'Colossal Swamp Fists & Tide Breath',
    patternName: 'Swamp-Tide Inhale & Alternating Boulder Fists',
    description: 'Swells its giant belly inhaling tide water, then hammers left and right boulder fists down.',
    beatCount: 2,
    beatPeaks: [0.48, 0.76],
    vfxKind: 'slam',
    vfxColorHex: 0x48c9b0,
    vfxSide: 'both',
  },
  batibat: {
    id: 'batibat',
    attackStyle: 'melee',
    weapon: 'Towering Nightmare Fists',
    patternName: 'Balete Loom, Chest-Pound & Full-Body Crush',
    description: 'Drums both towering fists asymmetrically before dropping a full-weight nightmare crush.',
    beatCount: 3,
    beatPeaks: [0.28, 0.48, 0.74],
    vfxKind: 'slam',
    vfxColorHex: 0xb05cff,
    vfxSide: 'both',
  },
};

export function getUnitAttackPattern(id: UnitId): AttackPatternDescriptor {
  return UNIT_ATTACK_PATTERNS[id];
}
