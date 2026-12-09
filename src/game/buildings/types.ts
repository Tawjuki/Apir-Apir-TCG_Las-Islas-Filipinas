import * as THREE from 'three';

export type BuildingId =
  | 'farmhouse'
  | 'forge'
  | 'fishing_dock'
  | 'sari_sari_store'
  | 'vendor_stall'
  | 'watchtower'
  | 'lumber_mill'
  | 'underground_den'
  | 'punso_shrine'
  | 'mining_camp';

export type BuildingFinish =
  | 'matte'
  | 'wood'
  | 'stone'
  | 'metal'
  | 'water'
  | 'emissive';

export interface BuildingVoxelBox {
  x: number;
  yBottom: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  finish?: BuildingFinish;
  /** Optional animation sub-group identifier for living idle motion. */
  animTag?: string;
  /** Optional parent animTag so chained parts (e.g. multi-segment banners) cascade rotation. */
  parentTag?: string;
  /** Local pivot [x, y, z] around which boxes sharing this animTag rotate/move. */
  pivot?: readonly [number, number, number];
}

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  makerUnitId: string;
  makerName: string;
  subtitle: string;
  lotSize: number;
  targetHeight: number;
  accentHex: number;
}

export type BuildingPassiveTargeting = 'Single Target' | 'Island-Wide' | 'Autonomous Guard';

export interface BuildingSkillSpec {
  readonly buildingId: BuildingId;
  readonly passiveName: string;
  readonly targeting: BuildingPassiveTargeting;
  readonly primaryFunction: string;
  readonly productionSummary: string;
  readonly passiveSummary: string;
}

export const BUILDING_SKILL_SPECS: Record<BuildingId, BuildingSkillSpec> = {
  farmhouse: {
    buildingId: 'farmhouse',
    passiveName: 'Bountiful Harvest',
    targeting: 'Single Target',
    primaryFunction: 'Temporary ATK and movement boost',
    productionSummary: '1 Food every 10s (max 4); 2 Food prepare 1 Meal (max 2 stored).',
    passiveSummary:
      'Grants the highest-ATK ally on the same island +20% ATK and +15% Movement Speed for 8s (non-stacking; Meals stay stored if none qualify).',
  },
  forge: {
    buildingId: 'forge',
    passiveName: 'Legendary Craftsmanship',
    targeting: 'Single Target',
    primaryFunction: 'Weapon production',
    productionSummary: 'Crafts 1 random Weapon every 20s (max 2 stored): Piercing, Cleaving, or Heavy.',
    passiveSummary:
      'Equips the highest-ATK unequipped Frontier on the same island with a Forge weapon (10% DR ignore, 30% 2-vox cleave, or 10% chance for 0.5s stagger on basic attacks; persists if destroyed).',
  },
  fishing_dock: {
    buildingId: 'fishing_dock',
    passiveName: 'Abundant Waters',
    targeting: 'Single Target',
    primaryFunction: 'Single-target healing',
    productionSummary: '1 Fish every 12s (max 4); 2 Fish prepare 1 Seafood Feast.',
    passiveSummary:
      'Restores 20% Max HP over 3s to the lowest-HP% injured ally on the same island (cannot revive; Feasts stay stored if none are injured).',
  },
  sari_sari_store: {
    buildingId: 'sari_sari_store',
    passiveName: 'Everything You Need',
    targeting: 'Single Target',
    primaryFunction: 'Emergency healing',
    productionSummary: '1 Basic Supply every 15s (max 3 stored).',
    passiveSummary:
      'Automatically restores 15% Max HP to the lowest-HP% ally below 40% HP on the same island (20s cooldown per unit; cannot revive).',
  },
  vendor_stall: {
    buildingId: 'vendor_stall',
    passiveName: 'Rare Finds',
    targeting: 'Single Target',
    primaryFunction: 'Random temporary item effects',
    productionSummary: '1 random Special Item every 20s (max 2 stored; lasts 6s).',
    passiveSummary:
      "Applies Warrior's (+20% ATK), Guardian's (+20% damage reduction), Traveler's (+25% speed), or Hunter's (+15% ATK speed) Charm to its preferred ally on the same island (1 Charm max per unit).",
  },
  watchtower: {
    buildingId: 'watchtower',
    passiveName: 'Elevated Command',
    targeting: 'Island-Wide',
    primaryFunction: '+20% ranged attack range',
    productionSummary: 'Continuous vantage aura while standing.',
    passiveSummary:
      'All allied ranged units on the same island gain +20% Attack Range while Watchtower stands (no effect on melee units or other islands).',
  },
  lumber_mill: {
    buildingId: 'lumber_mill',
    passiveName: 'Resourceful Craftsmanship',
    targeting: 'Single Target',
    primaryFunction: 'Permanent HP and movement reinforcement',
    productionSummary: '1 Timber every 12s (max 6); 3 Timber craft 1 Wooden Reinforcement (max 2 stored).',
    passiveSummary:
      'Reinforces the highest-Max-HP unreinforced ally on the same island with +15% Max HP and +10% Movement Speed for remainder of battle (persists if destroyed).',
  },
  underground_den: {
    buildingId: 'underground_den',
    passiveName: 'Hidden Population',
    targeting: 'Autonomous Guard',
    primaryFunction: 'Autonomous Guard production',
    productionSummary: 'Spawns 1 Guard at battle start + 1 every 15s (max 4 alive).',
    passiveSummary:
      'Deploys independent melee Duwende Guards (55 HP, 8 ATK, 1.2 atk/s, 4.0 vox/s, 2 vox range, 10 vox detection) guarding the island against grounded enemies.',
  },
  punso_shrine: {
    buildingId: 'punso_shrine',
    passiveName: 'Ancestral Sanctuary',
    targeting: 'Island-Wide',
    primaryFunction: 'Island-wide unit protection',
    productionSummary: 'Cleanses 1 negative status every 20s while standing.',
    passiveSummary:
      'Surviving allies on the same island receive -15% negative status duration and -10% incoming damage, plus cleanse of 1 oldest non-CC negative effect every 20s (does not remove Stun or Sleep).',
  },
  mining_camp: {
    buildingId: 'mining_camp',
    passiveName: 'Precious Deposits',
    targeting: 'Single Target',
    primaryFunction: 'Permanent Frontier reinforcement',
    productionSummary: '1 Ore every 12s (max 6); 3 Ore refine 1 Alloy (max 2 stored).',
    passiveSummary:
      'Reinforces the highest-Max-HP unreinforced Frontier (lowest HP% tiebreak) on the same island with -20% basic attack damage taken and -10% CC duration for remainder of battle (persists if destroyed).',
  },
};

export function getBuildingSkillSpec(buildingId: BuildingId): BuildingSkillSpec {
  return BUILDING_SKILL_SPECS[buildingId];
}

export interface VoxelBuildingVisual {
  group: THREE.Group;
  heightWorldUnits: number;
  hitMesh?: THREE.Object3D;
  update: (elapsed: number, animate?: boolean) => void;
  dispose: () => void;
}

export const BUILDING_LOT_SIZE = 10;
export const BUILDING_LOT_HALF = BUILDING_LOT_SIZE / 2;

export const BUILDING_FINISH_ORDER: readonly BuildingFinish[] = [
  'matte',
  'wood',
  'stone',
  'metal',
  'water',
  'emissive',
];

export type FacadeDir = '+X' | '-X' | '+Z' | '-Z';
export type QuoinCorner = '-X-Z' | '-X+Z' | '+X-Z' | '+X+Z';

/**
 * Adds alternating projecting corner quoins (masonry or timber trim blocks)
 * along the vertical corners of a rectangular volume, with optional corner skipping
 * so L-wing junctions or doors never collide with quoins.
 */
export function addCornerQuoins(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cz: number;
    yBottom: number;
    sx: number;
    sy: number;
    sz: number;
    colorA: number;
    colorB: number;
    finish?: BuildingFinish;
    quoinSize?: number;
    courseHeight?: number;
    skipCorners?: readonly QuoinCorner[];
  }
): void {
  const {
    cx,
    cz,
    yBottom,
    sx,
    sy,
    sz,
    colorA,
    colorB,
    finish = 'stone',
    quoinSize = 0.24,
    courseHeight = 0.36,
    skipCorners = [],
  } = options;
  const rows = Math.max(2, Math.floor(sy / courseHeight));
  const rowH = sy / rows;
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const skipSet = new Set<QuoinCorner>(skipCorners);

  for (let r = 0; r < rows; r++) {
    const isEven = r % 2 === 0;
    const col = isEven ? colorA : colorB;
    const qx = isEven ? quoinSize * 1.16 : quoinSize * 0.88;
    const qz = isEven ? quoinSize * 0.88 : quoinSize * 1.16;
    const ry = yBottom + r * rowH + 0.015;
    const blockH = Math.max(0.06, rowH - 0.035);

    for (const sxDir of [-1, 1] as const) {
      for (const szDir of [-1, 1] as const) {
        const cornerKey: QuoinCorner = `${sxDir < 0 ? '-X' : '+X'}${szDir < 0 ? '-Z' : '+Z'}`;
        if (skipSet.has(cornerKey)) continue;
        boxes.push({
          x: cx + sxDir * (hx - qx * 0.32),
          yBottom: ry,
          z: cz + szDir * (hz - qz * 0.32),
          sx: qx,
          sy: blockH,
          sz: qz,
          color: col,
          finish,
        });
      }
    }
  }
}

/**
 * Adds a crisp architectural cornice / belt ledge wrapping a volume.
 */
export function addHorizontalCornice(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cz: number;
    yBottom: number;
    sx: number;
    sz: number;
    height?: number;
    overhang?: number;
    color: number;
    finish?: BuildingFinish;
  }
): number {
  const h = options.height ?? 0.16;
  const ov = options.overhang ?? 0.16;
  boxes.push({
    x: options.cx,
    yBottom: options.yBottom,
    z: options.cz,
    sx: options.sx + ov * 2,
    sy: h,
    sz: options.sz + ov * 2,
    color: options.color,
    finish: options.finish ?? 'stone',
  });
  return options.yBottom + h;
}

/**
 * Adds a wide-eaved stepped Filipino hipped roof (clay teja tiles, yero iron, or cogon thatch)
 * with exposed wooden rafter tails (kilo) under the eaves and a crisp ridge cap.
 */
export function addFilipinoHippedRoof(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cz: number;
    baseY: number;
    baseSx: number;
    baseSz: number;
    tiers?: number;
    tierHeight?: number;
    colors: readonly number[];
    trimColor: number;
    finish?: BuildingFinish;
    ridgeFinish?: BuildingFinish;
  }
): number {
  const {
    cx,
    cz,
    baseY,
    baseSx,
    baseSz,
    tiers = 4,
    tierHeight = 0.34,
    colors,
    trimColor,
    finish = 'matte',
    ridgeFinish = 'wood',
  } = options;

  // Exposed wooden soffit & rafter tails (kilo) cleanly separated below eave plane & quoins to eliminate Z-fighting
  boxes.push({
    x: cx,
    yBottom: baseY - 0.16,
    z: cz,
    sx: baseSx - 0.14,
    sy: 0.11,
    sz: baseSz - 0.14,
    color: trimColor,
    finish: 'wood',
  });
  const rxCount = Math.max(3, Math.round(baseSx * 0.9));
  const rzCount = Math.max(3, Math.round(baseSz * 0.9));
  for (let i = 0; i < rxCount; i++) {
    const px = cx - baseSx * 0.42 + (i / (rxCount - 1)) * (baseSx * 0.84);
    for (const side of [-1, 1] as const) {
      boxes.push({
        x: px,
        yBottom: baseY - 0.19,
        z: cz + side * (baseSz * 0.5 - 0.02),
        sx: 0.12,
        sy: 0.1,
        sz: 0.18,
        color: trimColor,
        finish: 'wood',
      });
    }
  }
  for (let i = 0; i < rzCount; i++) {
    const pz = cz - baseSz * 0.42 + (i / (rzCount - 1)) * (baseSz * 0.84);
    for (const side of [-1, 1] as const) {
      boxes.push({
        x: cx + side * (baseSx * 0.5 - 0.02),
        yBottom: baseY - 0.19,
        z: pz,
        sx: 0.18,
        sy: 0.1,
        sz: 0.12,
        color: trimColor,
        finish: 'wood',
      });
    }
  }

  let curY = baseY;
  for (let t = 0; t < tiers; t++) {
    const shrink = t * 0.72;
    const sx = Math.max(0.7, baseSx - shrink);
    const sz = Math.max(0.7, baseSz - shrink);
    const col = colors[t % colors.length];
    const yb = t === 0 ? curY - 0.05 : curY;
    const sh = t === 0 ? tierHeight + 0.05 : tierHeight;
    boxes.push({
      x: cx,
      yBottom: yb,
      z: cz,
      sx,
      sy: sh,
      sz,
      color: col,
      finish,
    });
    // Crisp ribbed barrel-tile / corrugated eave detail strictly proud of lower tier
    if (t === 0) {
      const altCol = colors[(t + 1) % colors.length];
      const ribCountX = Math.max(4, Math.round(sx * 1.1));
      const ribStepX = sx / ribCountX;
      for (let r = 0; r < ribCountX; r += 2) {
        const rpx = cx - sx * 0.5 + (r + 0.5) * ribStepX;
        for (const side of [-1, 1] as const) {
          boxes.push({
            x: rpx,
            yBottom: curY + 0.015,
            z: cz + side * (sz * 0.5 + 0.06),
            sx: ribStepX * 0.72,
            sy: tierHeight * 0.76,
            sz: 0.1,
            color: altCol,
            finish,
          });
        }
      }
      const ribCountZ = Math.max(4, Math.round(sz * 1.1));
      const ribStepZ = sz / ribCountZ;
      for (let r = 0; r < ribCountZ; r += 2) {
        const rpz = cz - sz * 0.5 + (r + 0.5) * ribStepZ;
        for (const side of [-1, 1] as const) {
          boxes.push({
            x: cx + side * (sx * 0.5 + 0.06),
            yBottom: curY + 0.015,
            z: rpz,
            sx: 0.1,
            sy: tierHeight * 0.76,
            sz: ribStepZ * 0.72,
            color: altCol,
            finish,
          });
        }
      }
    }
    curY += tierHeight;
  }

  // Carved ridge beam
  const topSx = Math.max(0.5, baseSx - (tiers - 1) * 0.72);
  const topSz = Math.max(0.5, baseSz - (tiers - 1) * 0.72);
  const ridgeAlongX = baseSx >= baseSz;
  boxes.push({
    x: cx,
    yBottom: curY,
    z: cz,
    sx: ridgeAlongX ? topSx * 0.86 : 0.24,
    sy: 0.18,
    sz: ridgeAlongX ? 0.24 : topSz * 0.86,
    color: trimColor,
    finish: ridgeFinish,
  });

  return curY + 0.18;
}

/**
 * Framed architectural window bay mounted strictly proud of the outer wall surface
 * with staggered depths across backing plate, panes, jambs, sill, and shutters so
 * zero coplanar faces ever Z-fight.
 */
export function addRecessedWindow(
  boxes: BuildingVoxelBox[],
  options: {
    wallX: number;
    wallZ: number;
    yBottom: number;
    face: FacadeDir;
    width: number;
    height: number;
    frameColor: number;
    sillColor?: number;
    paneColors: readonly number[];
    paneFinish?: BuildingFinish;
    cols?: number;
    rows?: number;
    shuttersColor?: number;
    miniAwningColor?: number;
  }
): void {
  const {
    wallX,
    wallZ,
    yBottom,
    face,
    width,
    height,
    frameColor,
    sillColor = frameColor,
    paneColors,
    paneFinish = 'emissive',
    cols = 2,
    rows = 2,
    shuttersColor,
    miniAwningColor,
  } = options;

  const nx = face === '+X' ? 1 : face === '-X' ? -1 : 0;
  const nz = face === '+Z' ? 1 : face === '-Z' ? -1 : 0;
  const alongZ = nx !== 0;

  const ft = 0.09;

  const pushOriented = (
    along: number,
    out: number,
    yb: number,
    sAlong: number,
    sY: number,
    sOut: number,
    color: number,
    finish: BuildingFinish
  ) => {
    boxes.push({
      x: wallX + (alongZ ? nx * out : along),
      yBottom: yb,
      z: wallZ + (alongZ ? along : nz * out),
      sx: alongZ ? sOut : sAlong,
      sy: sY,
      sz: alongZ ? sAlong : sOut,
      color,
      finish,
    });
  };

  // Dark backing plate recessed cleanly behind jambs/sill (out 0.005..0.045 vs jamb 0.03..0.16)
  pushOriented(0, 0.025, yBottom + ft * 0.18, width - ft * 0.7, height - ft * 0.45, 0.04, 0x1a1d24, 'matte');

  // Top lintel & protruding bottom sill (clear of backing plate & jamb ends)
  pushOriented(0, 0.095, yBottom + height - ft, width + ft * 1.4, ft, 0.13, frameColor, 'wood');
  pushOriented(0, 0.135, yBottom - 0.05, width + ft * 2.2, ft * 1.15, 0.21, sillColor, 'stone');

  // Left & right jambs tucked cleanly between sill and lintel
  for (const side of [-1, 1] as const) {
    pushOriented(
      side * (width * 0.5 - ft * 0.4),
      0.095,
      yBottom + ft * 0.72,
      ft,
      height - ft * 1.72,
      0.13,
      frameColor,
      'wood'
    );
  }

  // Pane grid strictly proud of dark backing plate (out 0.06..0.095)
  const innerW = width - ft * 1.85;
  const innerH = height - ft * 1.45;
  const cellW = innerW / cols;
  const cellH = innerH / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = -innerW * 0.5 + (c + 0.5) * cellW;
      const py = yBottom + ft * 0.3 + r * cellH;
      const col = paneColors[(r * cols + c) % paneColors.length];
      pushOriented(a, 0.078, py, cellW - 0.04, cellH - 0.04, 0.036, col, paneFinish);
    }
  }

  // Optional open wooden shutters strictly proud of wall & clear of jambs
  if (shuttersColor !== undefined) {
    for (const side of [-1, 1] as const) {
      pushOriented(
        side * (width * 0.5 + 0.18),
        0.055,
        yBottom + 0.06,
        0.2,
        height - 0.12,
        0.06,
        shuttersColor,
        'wood'
      );
    }
  }

  // Optional projecting mini-awning above lintel
  if (miniAwningColor !== undefined) {
    pushOriented(0, 0.21, yBottom + height + 0.02, width + 0.24, 0.1, 0.3, miniAwningColor, 'matte');
  }
}

/**
 * Adds a stepped striped awning / shop canopy projecting from a facade.
 */
export function addStripedAwning(
  boxes: BuildingVoxelBox[],
  options: {
    wallX: number;
    wallZ: number;
    yTop: number;
    face: FacadeDir;
    width: number;
    depth?: number;
    drop?: number;
    stripeCount?: number;
    colorA: number;
    colorB: number;
    trimColor?: number;
    animTag?: string;
  }
): void {
  const {
    wallX,
    wallZ,
    yTop,
    face,
    width,
    depth = 0.85,
    drop = 0.42,
    stripeCount = 6,
    colorA,
    colorB,
    trimColor = 0x262a33,
    animTag,
  } = options;

  const nx = face === '+X' ? 1 : face === '-X' ? -1 : 0;
  const nz = face === '+Z' ? 1 : face === '-Z' ? -1 : 0;
  const alongZ = nx !== 0;
  const pivot: readonly [number, number, number] | undefined = animTag
    ? [wallX, yTop, wallZ]
    : undefined;

  const steps = 3;
  const stepDepth = depth / steps;
  const stepDrop = drop / steps;
  const stripeW = width / stripeCount;

  for (let s = 0; s < stripeCount; s++) {
    const along = -width * 0.5 + (s + 0.5) * stripeW;
    const col = s % 2 === 0 ? colorA : colorB;
    for (let t = 0; t < steps; t++) {
      const out = (t + 0.5) * stepDepth + 0.035;
      const yb = yTop - (t + 1) * stepDrop;
      boxes.push({
        x: wallX + (alongZ ? nx * out : along),
        yBottom: yb,
        z: wallZ + (alongZ ? along : nz * out),
        sx: alongZ ? stepDepth : stripeW,
        sy: stepDrop,
        sz: alongZ ? stripeW : stepDepth,
        color: col,
        finish: 'matte',
      });
    }
    boxes.push({
      x: wallX + (alongZ ? nx * (depth - 0.01) : along),
      yBottom: yTop - drop - 0.12,
      z: wallZ + (alongZ ? along : nz * (depth - 0.01)),
      sx: alongZ ? 0.09 : stripeW - 0.03,
      sy: 0.12,
      sz: alongZ ? stripeW - 0.03 : 0.09,
      color: col,
      finish: 'matte',
      animTag,
      pivot,
    });
  }

  for (const side of [-1, 1] as const) {
    const along = side * (width * 0.5 + 0.05);
    boxes.push({
      x: wallX + (alongZ ? nx * (depth * 0.46 + 0.035) : along),
      yBottom: yTop - drop,
      z: wallZ + (alongZ ? along : nz * (depth * 0.46 + 0.035)),
      sx: alongZ ? depth * 0.88 : 0.08,
      sy: drop * 0.84,
      sz: alongZ ? 0.08 : depth * 0.88,
      color: trimColor,
      finish: 'wood',
    });
  }
}

/**
 * Adds a crisp wrought-iron or timber balcony with floor slab, taller corner newel posts,
 * fine vertical balusters, and inset top/bottom rails (no coplanar corner Z-fighting).
 */
export function addVoxelBalcony(
  boxes: BuildingVoxelBox[],
  options: {
    wallX: number;
    wallZ: number;
    yBottom: number;
    face: FacadeDir;
    width: number;
    depth?: number;
    railHeight?: number;
    deckColor: number;
    railColor: number;
    deckFinish?: BuildingFinish;
    railFinish?: BuildingFinish;
  }
): void {
  const {
    wallX,
    wallZ,
    yBottom,
    face,
    width,
    depth = 0.88,
    railHeight = 0.62,
    deckColor,
    railColor,
    deckFinish = 'wood',
    railFinish = 'wood',
  } = options;

  const nx = face === '+X' ? 1 : face === '-X' ? -1 : 0;
  const nz = face === '+Z' ? 1 : face === '-Z' ? -1 : 0;
  const alongZ = nx !== 0;

  const pushOriented = (
    along: number,
    out: number,
    yb: number,
    sAlong: number,
    sY: number,
    sOut: number,
    color: number,
    finish: BuildingFinish
  ) => {
    boxes.push({
      x: wallX + (alongZ ? nx * out : along),
      yBottom: yb,
      z: wallZ + (alongZ ? along : nz * out),
      sx: alongZ ? sOut : sAlong,
      sy: sY,
      sz: alongZ ? sAlong : sOut,
      color,
      finish,
    });
  };

  pushOriented(0, depth * 0.5 + 0.015, yBottom, width, 0.12, depth, deckColor, deckFinish);
  const railBaseY = yBottom + 0.12;
  const frontOut = depth - 0.045;

  // Front top handrail & bottom rail tucked cleanly between corner newel posts (no overlap)
  const innerSpan = Math.max(0.2, width - 0.23);
  pushOriented(0, frontOut, railBaseY + railHeight - 0.09, innerSpan, 0.08, 0.09, railColor, railFinish);
  pushOriented(0, frontOut, railBaseY + 0.04, innerSpan, 0.06, 0.08, railColor, railFinish);

  // Side top rails tucked cleanly between wall and front newel posts
  const sideStartOut = 0.0;
  const sideEndOut = frontOut - 0.055;
  const sideSpan = Math.max(0.16, sideEndOut - sideStartOut);
  const sideCenterOut = (sideStartOut + sideEndOut) * 0.5;
  for (const side of [-1, 1] as const) {
    pushOriented(
      side * (width * 0.5 - 0.06),
      sideCenterOut,
      railBaseY + railHeight - 0.09,
      0.09,
      0.08,
      sideSpan,
      railColor,
      railFinish
    );
  }

  // Corner newel posts slightly taller (+0.07) and inner vertical balusters tucked strictly between bottom & top rails
  const picketCount = Math.max(4, Math.round(width / 0.34));
  const innerBalusterH = Math.max(0.06, railHeight - 0.19);
  for (let i = 0; i < picketCount; i++) {
    const isCorner = i === 0 || i === picketCount - 1;
    const a = -width * 0.5 + 0.06 + (i / (picketCount - 1)) * (width - 0.12);
    if (isCorner) {
      pushOriented(a, frontOut, railBaseY, 0.11, railHeight + 0.07, 0.11, railColor, railFinish);
    } else {
      pushOriented(a, frontOut, railBaseY + 0.1, 0.06, innerBalusterH, 0.06, railColor, railFinish);
    }
  }
  for (const side of [-1, 1] as const) {
    pushOriented(
      side * (width * 0.5 - 0.06),
      sideCenterOut,
      railBaseY,
      0.06,
      railHeight - 0.09,
      0.06,
      railColor,
      railFinish
    );
  }
}

/**
 * Adds a terracotta potted Filipino tropical plant (gumamela / bougainvillea / palm).
 */
export function addPottedPlant(
  boxes: BuildingVoxelBox[],
  options: {
    x: number;
    yBottom: number;
    z: number;
    potColor?: number;
    leafColor?: number;
    bloomColor?: number;
    scale?: number;
  }
): void {
  const s = options.scale ?? 1;
  const potCol = options.potColor ?? 0xa85536;
  const leafCol = options.leafColor ?? 0x458c38;
  const bloomCol = options.bloomColor ?? 0xe8437a;

  boxes.push({ x: options.x, yBottom: options.yBottom, z: options.z, sx: 0.34 * s, sy: 0.3 * s, sz: 0.34 * s, color: potCol, finish: 'matte' });
  boxes.push({ x: options.x, yBottom: options.yBottom + 0.3 * s, z: options.z, sx: 0.4 * s, sy: 0.08 * s, sz: 0.4 * s, color: potCol, finish: 'matte' });
  boxes.push({ x: options.x, yBottom: options.yBottom + 0.38 * s, z: options.z, sx: 0.46 * s, sy: 0.36 * s, sz: 0.46 * s, color: leafCol, finish: 'matte' });
  boxes.push({ x: options.x + 0.1 * s, yBottom: options.yBottom + 0.62 * s, z: options.z - 0.08 * s, sx: 0.16 * s, sy: 0.16 * s, sz: 0.16 * s, color: bloomCol, finish: 'matte' });
  boxes.push({ x: options.x - 0.12 * s, yBottom: options.yBottom + 0.56 * s, z: options.z + 0.1 * s, sx: 0.14 * s, sy: 0.14 * s, sz: 0.14 * s, color: bloomCol, finish: 'matte' });
}

/**
 * Adds organic climbing pixel-voxel ivy/vines creeping up a wall or corner.
 */
export function addClimbingVine(
  boxes: BuildingVoxelBox[],
  options: {
    x: number;
    yBottom: number;
    z: number;
    height: number;
    driftX?: number;
    driftZ?: number;
    colors?: readonly [number, number, number];
    voxelSize?: number;
  }
): void {
  const {
    x,
    yBottom,
    z,
    height,
    driftX = 0.14,
    driftZ = 0.14,
    colors = [0x2c6e31, 0x4aa343, 0x73c95b],
    voxelSize = 0.16,
  } = options;
  const steps = Math.max(4, Math.round(height / (voxelSize * 1.45)));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const wave = Math.sin(i * 1.45) * 0.08;
    const px = x + driftX * t + wave;
    const pz = z + driftZ * t - wave * 0.6;
    const py = yBottom + i * (height / steps);
    boxes.push({
      x: px,
      yBottom: py,
      z: pz,
      sx: voxelSize,
      sy: voxelSize * 1.15,
      sz: voxelSize,
      color: colors[i % colors.length],
      finish: 'matte',
    });
    if (i % 2 === 0) {
      boxes.push({
        x: px + (i % 4 === 0 ? voxelSize * 0.64 : -voxelSize * 0.64),
        yBottom: py + voxelSize * 0.25,
        z: pz + (i % 4 === 0 ? -voxelSize * 0.42 : voxelSize * 0.42),
        sx: voxelSize * 0.78,
        sy: voxelSize * 0.78,
        sz: voxelSize * 0.78,
        color: colors[(i + 1) % colors.length],
        finish: 'matte',
      });
    }
  }
}

/**
 * Stepped gable roof with layered individual shingle ribs along every tier edge.
 */
export function addSteppedGableRoof(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cz: number;
    baseY: number;
    baseSx: number;
    baseSz: number;
    tiers: number;
    tierHeight: number;
    colors: readonly number[];
    finish?: BuildingFinish;
    ridgeAlongX?: boolean;
    shingleDetail?: boolean;
    trimColor?: number;
  }
): number {
  const {
    cx,
    cz,
    baseY,
    baseSx,
    baseSz,
    tiers,
    tierHeight,
    colors,
    finish = 'matte',
    ridgeAlongX = true,
    shingleDetail = true,
    trimColor,
  } = options;

  let curY = baseY;
  for (let i = 0; i < tiers; i++) {
    const t = tiers === 1 ? 0 : i / (tiers - 1);
    const sx = ridgeAlongX
      ? baseSx * (1 - t * 0.42)
      : baseSx * (1 - t * 0.82);
    const sz = ridgeAlongX
      ? baseSz * (1 - t * 0.82)
      : baseSz * (1 - t * 0.42);
    const tierCol = colors[i % colors.length];
    boxes.push({
      x: cx,
      yBottom: curY,
      z: cz,
      sx,
      sy: tierHeight,
      sz,
      color: tierCol,
      finish,
    });

    if (shingleDetail && i < tiers - 1) {
      const altCol = colors[(i + 1) % colors.length];
      if (ridgeAlongX) {
        const count = Math.max(4, Math.round(sx * 1.15));
        const step = sx / count;
        for (let s = 0; s < count; s++) {
          const px = cx - sx * 0.5 + (s + 0.5) * step;
          for (const side of [-1, 1] as const) {
            boxes.push({
              x: px,
              yBottom: curY + 0.015,
              z: cz + side * (sz * 0.5 + 0.075),
              sx: step - 0.05,
              sy: tierHeight * 0.66,
              sz: 0.13,
              color: s % 2 === 0 ? altCol : tierCol,
              finish,
            });
          }
        }
      } else {
        const count = Math.max(4, Math.round(sz * 1.15));
        const step = sz / count;
        for (let s = 0; s < count; s++) {
          const pz = cz - sz * 0.5 + (s + 0.5) * step;
          for (const side of [-1, 1] as const) {
            boxes.push({
              x: cx + side * (sx * 0.5 + 0.075),
              yBottom: curY + 0.015,
              z: pz,
              sx: 0.13,
              sy: tierHeight * 0.66,
              sz: step - 0.05,
              color: s % 2 === 0 ? altCol : tierCol,
              finish,
            });
          }
        }
      }
    }

    curY += tierHeight;
  }

  if (trimColor !== undefined) {
    const topSx = ridgeAlongX ? baseSx * 0.58 : 0.24;
    const topSz = ridgeAlongX ? 0.24 : baseSz * 0.58;
    boxes.push({
      x: cx,
      yBottom: curY,
      z: cz,
      sx: topSx,
      sy: 0.18,
      sz: topSz,
      color: trimColor,
      finish: 'wood',
    });
  }

  return curY;
}

/**
 * Adds a delicate multi-voxel foliage/bush tuft grounded at yBottom.
 */
export function addFoliageTuft(
  boxes: BuildingVoxelBox[],
  x: number,
  yBottom: number,
  z: number,
  colors: readonly [number, number, number?],
  scale = 1
): void {
  const [c1, c2, c3] = colors;
  boxes.push({ x, yBottom, z, sx: 0.44 * scale, sy: 0.32 * scale, sz: 0.44 * scale, color: c1, finish: 'matte' });
  boxes.push({ x: x + 0.15 * scale, yBottom: yBottom + 0.14 * scale, z: z - 0.11 * scale, sx: 0.3 * scale, sy: 0.32 * scale, sz: 0.3 * scale, color: c2, finish: 'matte' });
  if (c3 !== undefined) {
    boxes.push({ x: x - 0.1 * scale, yBottom: yBottom + 0.3 * scale, z: z + 0.08 * scale, sx: 0.2 * scale, sy: 0.18 * scale, sz: 0.2 * scale, color: c3, finish: 'matte' });
  }
}

/**
 * Adds a sleek streetlamp or sculpted wooden lantern post with bracket arm,
 * chain/rod hanger, cap, and optionally animated swaying glowing lantern head.
 */
export function addLanternPost(
  boxes: BuildingVoxelBox[],
  options: {
    x: number;
    yBottom: number;
    z: number;
    height?: number;
    armDirX?: number;
    armDirZ?: number;
    postColor?: number;
    glowColor?: number;
    metalPost?: boolean;
    lanternAnimTag?: string;
  }
): void {
  const h = options.height ?? 2.2;
  const postCol = options.postColor ?? 0x3d2414;
  const glowCol = options.glowColor ?? 0xffd275;
  const ax = options.armDirX ?? 0;
  const az = options.armDirZ ?? 0;
  const postFinish: BuildingFinish = options.metalPost ? 'metal' : 'wood';

  boxes.push({ x: options.x, yBottom: options.yBottom, z: options.z, sx: 0.24, sy: 0.16, sz: 0.24, color: 0x5c554c, finish: 'stone' });
  boxes.push({ x: options.x, yBottom: options.yBottom + 0.16, z: options.z, sx: 0.12, sy: h - 0.16, sz: 0.12, color: postCol, finish: postFinish });

  const lx = options.x + ax * 0.36;
  const lz = options.z + az * 0.36;
  const armBottomY = options.yBottom + h - 0.13;
  if (ax !== 0 || az !== 0) {
    boxes.push({
      x: options.x + ax * 0.27,
      yBottom: armBottomY,
      z: options.z + az * 0.27,
      sx: ax !== 0 ? 0.42 : 0.08,
      sy: 0.1,
      sz: az !== 0 ? 0.42 : 0.08,
      color: postCol,
      finish: postFinish,
    });
  }
  const lanternBaseY = options.yBottom + (ax !== 0 || az !== 0 ? h - 0.44 : h);
  const animTag = options.lanternAnimTag;
  const pivot: readonly [number, number, number] | undefined = animTag
    ? [lx, armBottomY, lz]
    : undefined;

  if (ax !== 0 || az !== 0) {
    boxes.push({
      x: lx,
      yBottom: lanternBaseY + 0.3,
      z: lz,
      sx: 0.06,
      sy: Math.max(0.06, armBottomY - (lanternBaseY + 0.3)),
      sz: 0.06,
      color: 0x262a33,
      finish: 'metal',
      animTag,
      pivot,
    });
  }
  boxes.push({ x: lx, yBottom: lanternBaseY + 0.24, z: lz, sx: 0.34, sy: 0.08, sz: 0.34, color: postCol, finish: postFinish, animTag, pivot });
  boxes.push({ x: lx, yBottom: lanternBaseY, z: lz, sx: 0.24, sy: 0.24, sz: 0.24, color: glowCol, finish: 'emissive', animTag, pivot });
  boxes.push({ x: lx, yBottom: lanternBaseY - 0.06, z: lz, sx: 0.28, sy: 0.06, sz: 0.28, color: postCol, finish: postFinish, animTag, pivot });
}

/**
 * Adds a stepped-voxel round spoked wheel centered at (cx, cy, cz)
 * with axle along Z (side-facing wheel).
 */
export function addSpokedWheelBoxes(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    thickness: number;
    rimColor: number;
    spokeColor: number;
    hubColor: number;
    rimFinish?: BuildingFinish;
    spokeFinish?: BuildingFinish;
    hubFinish?: BuildingFinish;
    animTag?: string;
    pivot?: readonly [number, number, number];
  }
): void {
  const {
    cx,
    cy,
    cz,
    radius,
    thickness,
    rimColor,
    spokeColor,
    hubColor,
    rimFinish = 'wood',
    spokeFinish = 'wood',
    hubFinish = 'metal',
    animTag,
    pivot,
  } = options;

  const segCount = 12;
  const segArc = (Math.PI * 2 * radius) / segCount;
  const rimW = Math.max(0.1, radius * 0.22);
  const segSize = Math.max(rimW, segArc * 0.78);
  const ringR = Math.max(0.05, radius - segSize * 0.5);

  for (let i = 0; i < segCount; i++) {
    const angle = (i / segCount) * Math.PI * 2;
    const rx = cx + Math.cos(angle) * ringR;
    const ry = cy + Math.sin(angle) * ringR;
    boxes.push({
      x: rx,
      yBottom: ry - segSize * 0.5,
      z: cz,
      sx: segSize,
      sy: segSize,
      sz: i % 2 === 0 ? thickness : thickness * 0.72,
      color: rimColor,
      finish: rimFinish,
      animTag,
      pivot,
    });
  }

  // Orthogonal & diagonal spoke bars with wide Z-depth separation (>= 0.014 per face)
  const spokeLen = radius * 1.68;
  const spokeThick = Math.max(0.06, radius * 0.12);
  boxes.push({
    x: cx,
    yBottom: cy - spokeThick * 0.5,
    z: cz,
    sx: spokeLen,
    sy: spokeThick,
    sz: thickness * 0.52,
    color: spokeColor,
    finish: spokeFinish,
    animTag,
    pivot,
  });
  boxes.push({
    x: cx,
    yBottom: cy - spokeLen * 0.5,
    z: cz,
    sx: spokeThick,
    sy: spokeLen,
    sz: thickness * 0.3,
    color: spokeColor,
    finish: spokeFinish,
    animTag,
    pivot,
  });
  const diagPositions = radius >= 0.38 ? [-0.48, -0.26, 0.26, 0.48] : [-0.45, 0.45];
  for (const sgn of [-1, 1] as const) {
    for (let idx = 0; idx < diagPositions.length; idx++) {
      const d = diagPositions[idx] * ringR;
      boxes.push({
        x: cx + d,
        yBottom: cy + sgn * d - spokeThick * 0.42,
        z: cz,
        sx: spokeThick * 0.84,
        sy: spokeThick * 0.84,
        sz: thickness * (idx % 2 === 0 ? 0.14 : 0.42),
        color: spokeColor,
        finish: spokeFinish,
        animTag,
        pivot,
      });
    }
  }

  // Center hub
  const hubSize = Math.max(0.16, radius * 0.42);
  boxes.push({
    x: cx,
    yBottom: cy - hubSize * 0.5,
    z: cz,
    sx: hubSize,
    sy: hubSize,
    sz: thickness + 0.08,
    color: hubColor,
    finish: hubFinish,
    animTag,
    pivot,
  });
}

/**
 * Adds a stepped-voxel circular toothed steel sawblade centered at (cx, cy, cz)
 * in the X-Y plane, pivoting cleanly around [cx, cy, cz].
 */
export function addCircularSawbladeBoxes(
  boxes: BuildingVoxelBox[],
  options: {
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    thickness?: number;
    bladeColor: number;
    toothColor: number;
    hubColor: number;
    animTag: string;
  }
): void {
  const {
    cx,
    cy,
    cz,
    radius,
    thickness = 0.09,
    bladeColor,
    toothColor,
    hubColor,
    animTag,
  } = options;
  const pivot: readonly [number, number, number] = [cx, cy, cz];

  // Octagonal stepped disc body (3 overlapping rounded bars with staggered Z thicknesses)
  const rInner = radius * 0.86;
  boxes.push({
    x: cx,
    yBottom: cy - rInner,
    z: cz,
    sx: rInner * 1.15,
    sy: rInner * 2,
    sz: thickness,
    color: bladeColor,
    finish: 'metal',
    animTag,
    pivot,
  });
  boxes.push({
    x: cx,
    yBottom: cy - rInner * 0.58,
    z: cz,
    sx: rInner * 2,
    sy: rInner * 1.15,
    sz: thickness * 0.72,
    color: bladeColor,
    finish: 'metal',
    animTag,
    pivot,
  });
  boxes.push({
    x: cx,
    yBottom: cy - rInner * 0.82,
    z: cz,
    sx: rInner * 1.64,
    sy: rInner * 1.64,
    sz: thickness * 0.44,
    color: bladeColor,
    finish: 'metal',
    animTag,
    pivot,
  });

  // 12 radial saw teeth around perimeter
  const toothCount = 12;
  const toothSize = Math.max(0.11, radius * 0.22);
  for (let i = 0; i < toothCount; i++) {
    const a = (i / toothCount) * Math.PI * 2;
    const tx = cx + Math.cos(a) * (radius - toothSize * 0.15);
    const ty = cy + Math.sin(a) * (radius - toothSize * 0.15);
    boxes.push({
      x: tx,
      yBottom: ty - toothSize * 0.5,
      z: cz,
      sx: toothSize,
      sy: toothSize,
      sz: thickness * 1.28,
      color: toothColor,
      finish: 'metal',
      animTag,
      pivot,
    });
  }

  // Iron arbor collar
  const hubSize = radius * 0.44;
  boxes.push({
    x: cx,
    yBottom: cy - hubSize * 0.5,
    z: cz,
    sx: hubSize,
    sy: hubSize,
    sz: thickness + 0.1,
    color: hubColor,
    finish: 'metal',
    animTag,
    pivot,
  });
}
