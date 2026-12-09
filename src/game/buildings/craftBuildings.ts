import {
  addClimbingVine,
  addCircularSawbladeBoxes,
  addCornerQuoins,
  addFilipinoHippedRoof,
  addHorizontalCornice,
  addLanternPost,
  addPottedPlant,
  addRecessedWindow,
  addSteppedGableRoof,
  addStripedAwning,
  addVoxelBalcony,
  type BuildingVoxelBox,
} from './types';

/**
 * Panday – Forge (Traditional Filipino Pandayan grounded directly at y=0: volcanic adobe
 * masonry hearth, molave timber loft, clay-tile teja roof, bellows, anvil stump & weapon rack)
 */
export function buildForgeBoxes(): BuildingVoxelBox[] {
  const ADOBE_FLOOR = 0x4d453d;
  const ADOBE_CURB = 0x2e2924;
  const FOUNDRY_WALL = 0x5c5248;
  const STONE_FURNACE = 0x6e6357;
  const STONE_QUOIN = 0xa89b88;
  const WOOD_DARK = 0x3d2414;
  const WOOD_MID = 0x6b4326;
  const WOOD_LIGHT = 0x8a5834;
  const TEJA_DARK = 0x7d3520;
  const TEJA_MID = 0x99452a;
  const IRON = 0x2a2d33;
  const STEEL_BRIGHT = 0xbec9d6;
  const BRASS = 0xdca84a;
  const LEATHER = 0x784426;
  const EMBER_GLOW = 0xff6e24;
  const HOT_BLADE = 0xffc14d;
  const CAPIZ_WARM = 0xffe099;
  const QUENCH_WATER = 0x247991;
  const WATER_FOAM = 0x75cfe3;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  // Compact volcanic adobe apron pad immediately in front of the furnace mouth
  boxes.push({ x: 0.35, yBottom: 0, z: -0.25, sx: 1.45, sy: 0.08, sz: 2.35, color: ADOBE_FLOOR, finish: 'stone' });

  // 2-Story Adobe Stone & Molave Timber Pandayan Hall (North-West quadrant)
  const fx = -2.0;
  const fz = -1.65;
  const fw = 3.85;
  const fd = 4.35;
  const foundryH = 4.15;
  boxes.push({ x: fx, yBottom: topY, z: fz, sx: fw + 0.16, sy: 0.3, sz: fd + 0.16, color: ADOBE_CURB, finish: 'stone' });
  boxes.push({ x: fx, yBottom: topY + 0.3, z: fz, sx: fw, sy: 1.9, sz: fd, color: FOUNDRY_WALL, finish: 'stone' });
  boxes.push({ x: fx, yBottom: topY + 2.2, z: fz, sx: fw - 0.08, sy: foundryH - 2.2, sz: fd - 0.08, color: WOOD_MID, finish: 'wood' });

  addCornerQuoins(boxes, {
    cx: fx,
    cz: fz,
    yBottom: topY + 0.3,
    sx: fw,
    sy: 1.84,
    sz: fd,
    colorA: STONE_QUOIN,
    colorB: STONE_FURNACE,
    finish: 'stone',
    quoinSize: 0.25,
    courseHeight: 0.4,
  });
  addHorizontalCornice(boxes, {
    cx: fx,
    cz: fz,
    yBottom: topY + 2.15,
    sx: fw,
    sz: fd,
    height: 0.16,
    overhang: 0.14,
    color: WOOD_DARK,
    finish: 'wood',
  });

  // Blazing Arched Volcanic Adobe Furnace Hearth Mouth on +X facade
  const frontX = fx + fw * 0.5;
  boxes.push({ x: frontX + 0.14, yBottom: topY + 0.2, z: fz - 0.25, sx: 0.38, sy: 1.45, sz: 1.75, color: ADOBE_CURB, finish: 'stone' });
  boxes.push({ x: frontX + 0.24, yBottom: topY + 0.34, z: fz - 0.25, sx: 0.22, sy: 1.0, sz: 1.15, color: EMBER_GLOW, finish: 'emissive' });
  for (const cz of [-0.6, -0.25, 0.1]) {
    boxes.push({ x: frontX + 0.36, yBottom: topY + 0.26, z: fz + cz, sx: 0.24, sy: 0.18, sz: 0.22, color: HOT_BLADE, finish: 'emissive' });
  }

  // Corrugated galvanized yero canopy awning over smithy workbay (+X) seated cleanly beneath cornice
  addStripedAwning(boxes, {
    wallX: frontX - 0.02,
    wallZ: fz - 0.25,
    yTop: topY + 2.1,
    face: '+X',
    width: 2.8,
    depth: 1.05,
    drop: 0.38,
    stripeCount: 7,
    colorA: STONE_FURNACE,
    colorB: ADOBE_CURB,
    trimColor: IRON,
    animTag: 'awning_x_0',
  });

  // Upper timber loft shuttered Capiz/warm hearth windows & carved hardwood balcony
  addRecessedWindow(boxes, {
    wallX: frontX - 0.04,
    wallZ: fz - 0.3,
    yBottom: topY + 2.52,
    face: '+X',
    width: 1.85,
    height: 1.15,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [EMBER_GLOW, CAPIZ_WARM],
    cols: 2,
    rows: 2,
    shuttersColor: WOOD_LIGHT,
  });
  addRecessedWindow(boxes, {
    wallX: fx,
    wallZ: fz + fd * 0.5 - 0.04,
    yBottom: topY + 2.52,
    face: '+Z',
    width: 2.0,
    height: 1.15,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [HOT_BLADE, CAPIZ_WARM, EMBER_GLOW],
    cols: 3,
    rows: 2,
    shuttersColor: WOOD_LIGHT,
  });
  addVoxelBalcony(boxes, {
    wallX: fx,
    wallZ: fz + fd * 0.5 - 0.04,
    yBottom: topY + 2.24,
    face: '+Z',
    width: 2.5,
    depth: 0.76,
    railHeight: 0.58,
    deckColor: WOOD_LIGHT,
    railColor: WOOD_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });

  // Wide-eaved Filipino Clay-Tile (Teja) Hipped Roof + Grounded Adobe Blast Chimney Stack
  const roofY = topY + foundryH;
  addFilipinoHippedRoof(boxes, {
    cx: fx,
    cz: fz,
    baseY: roofY,
    baseSx: fw + 0.9,
    baseSz: fd + 0.9,
    tiers: 4,
    tierHeight: 0.36,
    colors: [TEJA_DARK, TEJA_MID, TEJA_DARK, WOOD_DARK],
    trimColor: WOOD_DARK,
    finish: 'matte',
  });

  // Stepped adobe chimney grounded securely down into roof slope (roofY - 0.35) + billowing forge smoke
  const chimX = fx - 0.85;
  const chimZ = fz - 0.95;
  boxes.push({ x: chimX, yBottom: roofY - 0.35, z: chimZ, sx: 1.4, sy: 3.4, sz: 1.4, color: STONE_FURNACE, finish: 'stone' });
  for (const bandY of [1.1, 2.1]) {
    boxes.push({ x: chimX, yBottom: roofY + bandY, z: chimZ, sx: 1.54, sy: 0.14, sz: 1.54, color: IRON, finish: 'metal' });
  }
  boxes.push({ x: chimX, yBottom: roofY + 3.05, z: chimZ, sx: 1.66, sy: 0.22, sz: 1.66, color: ADOBE_CURB, finish: 'stone' });
  boxes.push({ x: chimX, yBottom: roofY + 3.27, z: chimZ, sx: 0.86, sy: 0.14, sz: 0.86, color: EMBER_GLOW, finish: 'emissive' });

  const smokeSizes = [0.44, 0.36, 0.28];
  const smokeCols = [0xc2cad4, 0x9aa4b2, 0xd4dce6];
  for (let s = 0; s < smokeSizes.length; s++) {
    const syBase = roofY + 3.42 + s * 0.34;
    boxes.push({
      x: chimX,
      yBottom: syBase,
      z: chimZ,
      sx: smokeSizes[s],
      sy: smokeSizes[s],
      sz: smokeSizes[s],
      color: smokeCols[s],
      finish: 'matte',
      animTag: `smoke_${s}`,
      pivot: [chimX, syBase + smokeSizes[s] * 0.5, chimZ],
    });
  }

  // Pumping Leather & Hardwood Forge Bellows piped directly into the furnace wall via brass tuyere
  boxes.push({ x: -2.4, yBottom: topY, z: 1.45, sx: 1.4, sy: 0.72, sz: 1.15, color: WOOD_DARK, finish: 'wood' });
  const midPivot: readonly [number, number, number] = [-2.4, topY + 0.72, 1.45];
  for (let i = 0; i < 3; i++) {
    boxes.push({
      x: -2.4,
      yBottom: topY + 0.72 + i * 0.13,
      z: 1.45,
      sx: 1.24 - i * 0.12,
      sy: 0.11,
      sz: 0.98 - i * 0.1,
      color: i % 2 === 0 ? LEATHER : 0x5c321b,
      finish: 'matte',
      animTag: 'bellows_mid',
      pivot: midPivot,
    });
  }
  const topPivot: readonly [number, number, number] = [-3.05, topY + 1.1, 1.45];
  boxes.push({
    x: -2.4,
    yBottom: topY + 1.1,
    z: 1.45,
    sx: 1.32,
    sy: 0.12,
    sz: 1.02,
    color: WOOD_MID,
    finish: 'wood',
    animTag: 'bellows_top',
    pivot: topPivot,
  });
  boxes.push({
    x: -2.92,
    yBottom: topY + 1.14,
    z: 1.45,
    sx: 0.42,
    sy: 0.12,
    sz: 0.16,
    color: WOOD_LIGHT,
    finish: 'wood',
    animTag: 'bellows_top',
    pivot: topPivot,
  });
  // Brass tuyere nozzle linking bellows box directly into furnace masonry
  boxes.push({ x: -1.55, yBottom: topY + 0.42, z: 0.75, sx: 0.56, sy: 0.26, sz: 0.65, color: BRASS, finish: 'metal' });
  boxes.push({ x: -1.15, yBottom: topY + 0.44, z: 0.45, sx: 0.56, sy: 0.22, sz: 0.54, color: BRASS, finish: 'metal' });

  // Centerpiece Banded Molave Stump + Cast-Iron Anvil + Glowing Kampilan Blade + Hammer
  const ax = 1.45;
  const az = -0.25;
  boxes.push({ x: ax, yBottom: topY, z: az, sx: 1.05, sy: 0.74, sz: 1.05, color: WOOD_MID, finish: 'wood' });
  boxes.push({ x: ax, yBottom: topY + 0.44, z: az, sx: 1.12, sy: 0.12, sz: 1.12, color: IRON, finish: 'metal' });
  boxes.push({ x: ax, yBottom: topY + 0.74, z: az, sx: 0.9, sy: 0.18, sz: 0.76, color: IRON, finish: 'metal' });
  boxes.push({ x: ax, yBottom: topY + 0.92, z: az, sx: 0.54, sy: 0.28, sz: 0.5, color: IRON, finish: 'metal' });
  boxes.push({ x: ax + 0.08, yBottom: topY + 1.2, z: az, sx: 1.42, sy: 0.3, sz: 0.6, color: STEEL_BRIGHT, finish: 'metal' });
  boxes.push({ x: ax + 0.94, yBottom: topY + 1.26, z: az, sx: 0.44, sy: 0.18, sz: 0.3, color: STEEL_BRIGHT, finish: 'metal' });
  boxes.push({ x: ax + 0.22, yBottom: topY + 1.5, z: az, sx: 0.68, sy: 0.1, sz: 0.16, color: HOT_BLADE, finish: 'emissive' });
  boxes.push({ x: ax - 0.42, yBottom: topY + 1.52, z: az + 0.24, sx: 0.14, sy: 0.11, sz: 0.38, color: WOOD_LIGHT, finish: 'wood' });
  boxes.push({ x: ax - 0.42, yBottom: topY + 1.5, z: az - 0.04, sx: 0.32, sy: 0.16, sz: 0.2, color: IRON, finish: 'metal' });

  // Iron-Banded Glossy Water Quench Trough
  boxes.push({ x: 2.35, yBottom: topY, z: 2.05, sx: 1.62, sy: 0.54, sz: 1.12, color: WOOD_DARK, finish: 'wood' });
  boxes.push({ x: 2.35, yBottom: topY + 0.28, z: 2.05, sx: 1.68, sy: 0.1, sz: 1.18, color: IRON, finish: 'metal' });
  boxes.push({ x: 2.35, yBottom: topY + 0.54, z: 2.05, sx: 1.34, sy: 0.14, sz: 0.84, color: QUENCH_WATER, finish: 'water' });
  boxes.push({ x: 2.25, yBottom: topY + 0.68, z: 1.98, sx: 0.42, sy: 0.04, sz: 0.22, color: WATER_FOAM, finish: 'water' });

  // Weapon rack holding 3 Filipino Kampilan / Bolo blades
  boxes.push({ x: 3.1, yBottom: topY, z: -2.4, sx: 0.72, sy: 0.16, sz: 1.82, color: WOOD_DARK, finish: 'wood' });
  for (const rz of [-3.06, -1.74]) {
    boxes.push({ x: 3.1, yBottom: topY + 0.16, z: rz, sx: 0.16, sy: 1.36, sz: 0.16, color: WOOD_MID, finish: 'wood' });
  }
  boxes.push({ x: 3.1, yBottom: topY + 1.52, z: -2.4, sx: 0.2, sy: 0.16, sz: 1.54, color: WOOD_MID, finish: 'wood' });
  for (const wz of [-2.78, -2.4, -2.02]) {
    boxes.push({ x: 3.1, yBottom: topY + 0.16, z: wz, sx: 0.1, sy: 0.22, sz: 0.12, color: WOOD_LIGHT, finish: 'wood' });
    boxes.push({ x: 3.1, yBottom: topY + 0.38, z: wz, sx: 0.16, sy: 0.1, sz: 0.26, color: BRASS, finish: 'metal' });
    boxes.push({ x: 3.1, yBottom: topY + 0.48, z: wz, sx: 0.1, sy: 1.0, sz: 0.16, color: STEEL_BRIGHT, finish: 'metal' });
  }

  // Stacked iron ingots & swaying wooden courtyard lantern post
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3 - row; col++) {
      boxes.push({
        x: -0.35 + col * 0.4 + row * 0.2,
        yBottom: topY + row * 0.2,
        z: 2.55,
        sx: 0.34,
        sy: 0.18,
        sz: 0.68,
        color: row === 1 ? STEEL_BRIGHT : 0x6c7582,
        finish: 'metal',
      });
    }
  }
  addLanternPost(boxes, {
    x: 3.85,
    yBottom: topY,
    z: 0.45,
    height: 2.25,
    armDirX: -1,
    postColor: WOOD_DARK,
    glowColor: HOT_BLADE,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  return boxes;
}

/**
 * Mason – Watchtower (Heritage Spanish-Filipino Coral-Stone Baluarte / Bantayan
 * grounded directly at y=0 with limestone quoins, wooden mirador balcony & garita sentry turret)
 */
export function buildWatchtowerBoxes(): BuildingVoxelBox[] {
  const CORAL_BASE = 0x6b6254;
  const CORAL_WALL = 0x877c6a;
  const LIMESTONE_QUOIN = 0xc2b69d;
  const ADOBE_DARK = 0x453e34;
  const WOOD_GATE = 0x4a2c18;
  const WOOD_DECK = 0x734929;
  const IRON = 0x262930;
  const STEEL = 0x9aa5b5;
  const TORCH_GLOW = 0xffae38;
  const CAPIZ_AMBER = 0xffe094;
  const BANNER_GOLD = 0xe3ac40;
  const BANNER_RED = 0xa82e26;
  const TEJA_CAP = 0x9c452b;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  const tx = -0.4;
  // Stepped battered coral-stone plinth seated flush at y = 0 with limestone belt trim
  boxes.push({ x: tx, yBottom: topY, z: 0, sx: 6.2, sy: 0.68, sz: 6.2, color: CORAL_BASE, finish: 'stone' });
  boxes.push({ x: tx, yBottom: topY + 0.68, z: 0, sx: 5.2, sy: 0.64, sz: 5.2, color: CORAL_WALL, finish: 'stone' });
  addHorizontalCornice(boxes, {
    cx: tx,
    cz: 0,
    yBottom: topY + 1.2,
    sx: 5.2,
    sz: 5.2,
    height: 0.16,
    overhang: 0.18,
    color: LIMESTONE_QUOIN,
    finish: 'stone',
  });

  // 3-tier coral-stone entry stairs flush with plinth (+X)
  for (let s = 0; s < 3; s++) {
    boxes.push({
      x: 2.99 + s * 0.56,
      yBottom: topY,
      z: 0,
      sx: 0.58,
      sy: 0.84 - s * 0.25,
      sz: 2.2 + s * 0.14,
      color: s % 2 === 0 ? CORAL_BASE : LIMESTONE_QUOIN,
      finish: 'stone',
    });
  }
  for (const cz of [-1.28, 1.28]) {
    boxes.push({ x: 3.45, yBottom: topY, z: cz, sx: 1.4, sy: 0.48, sz: 0.26, color: ADOBE_DARK, finish: 'stone' });
  }

  // Main Coral-Stone Baluarte Shaft with alternating limestone quoins & belt cornice
  const shaftBaseY = topY + 1.36;
  const shaftH = 4.35;
  boxes.push({ x: tx, yBottom: shaftBaseY, z: 0, sx: 4.3, sy: shaftH, sz: 4.3, color: CORAL_WALL, finish: 'stone' });
  addCornerQuoins(boxes, {
    cx: tx,
    cz: 0,
    yBottom: shaftBaseY,
    sx: 4.3,
    sy: 2.12,
    sz: 4.3,
    colorA: LIMESTONE_QUOIN,
    colorB: CORAL_BASE,
    finish: 'stone',
    quoinSize: 0.28,
    courseHeight: 0.42,
  });
  addCornerQuoins(boxes, {
    cx: tx,
    cz: 0,
    yBottom: shaftBaseY + 2.34,
    sx: 4.3,
    sy: 2.0,
    sz: 4.3,
    colorA: LIMESTONE_QUOIN,
    colorB: CORAL_BASE,
    finish: 'stone',
    quoinSize: 0.28,
    courseHeight: 0.42,
  });
  addHorizontalCornice(boxes, {
    cx: tx,
    cz: 0,
    yBottom: shaftBaseY + 2.15,
    sx: 4.3,
    sz: 4.3,
    height: 0.18,
    overhang: 0.14,
    color: ADOBE_DARK,
    finish: 'stone',
  });

  // Iron-studded molave fortress gate + keystone arch (+X)
  boxes.push({ x: tx + 2.16, yBottom: shaftBaseY - 0.06, z: 0, sx: 0.32, sy: 2.08, sz: 1.68, color: ADOBE_DARK, finish: 'stone' });
  boxes.push({ x: tx + 2.22, yBottom: shaftBaseY + 1.94, z: 0, sx: 0.4, sy: 0.32, sz: 0.5, color: LIMESTONE_QUOIN, finish: 'stone' });
  boxes.push({ x: tx + 2.26, yBottom: shaftBaseY, z: 0, sx: 0.16, sy: 1.8, sz: 1.22, color: WOOD_GATE, finish: 'wood' });
  for (const hy of [0.48, 1.28]) {
    boxes.push({ x: tx + 2.34, yBottom: shaftBaseY + hy, z: 0, sx: 0.08, sy: 0.12, sz: 1.14, color: IRON, finish: 'metal' });
  }
  for (const kz of [-0.26, 0.26]) {
    boxes.push({ x: tx + 2.38, yBottom: shaftBaseY + 0.84, z: kz, sx: 0.08, sy: 0.16, sz: 0.12, color: BANNER_GOLD, finish: 'metal' });
  }

  // Torch-lit recessed watch windows on all 4 facades + timber mirador balcony (+Z)
  for (const face of ['+X', '-X', '+Z', '-Z'] as const) {
    const wx = face === '+X' ? tx + 2.15 : face === '-X' ? tx - 2.15 : tx;
    const wz = face === '+Z' ? 2.15 : face === '-Z' ? -2.15 : 0;
    addRecessedWindow(boxes, {
      wallX: wx,
      wallZ: wz,
      yBottom: shaftBaseY + 2.55,
      face,
      width: 1.15,
      height: 1.28,
      frameColor: WOOD_GATE,
      sillColor: LIMESTONE_QUOIN,
      paneColors: [TORCH_GLOW, CAPIZ_AMBER],
      cols: 2,
      rows: 2,
    });
  }
  for (const face of ['+Z', '-Z'] as const) {
    const wz = face === '+Z' ? 2.15 : -2.15;
    addRecessedWindow(boxes, {
      wallX: tx,
      wallZ: wz,
      yBottom: shaftBaseY + 0.55,
      face,
      width: 1.05,
      height: 1.15,
      frameColor: WOOD_GATE,
      sillColor: LIMESTONE_QUOIN,
      paneColors: [TORCH_GLOW, CAPIZ_AMBER],
      cols: 2,
      rows: 2,
    });
  }
  addVoxelBalcony(boxes, {
    wallX: tx,
    wallZ: 2.15,
    yBottom: shaftBaseY + 2.28,
    face: '+Z',
    width: 1.9,
    depth: 0.72,
    railHeight: 0.56,
    deckColor: WOOD_DECK,
    railColor: WOOD_GATE,
    deckFinish: 'wood',
    railFinish: 'wood',
  });

  // Climbing tropical moss & bougainvillea vine up the West rear wall from plinth ledge
  addClimbingVine(boxes, {
    x: tx - 2.32,
    yBottom: shaftBaseY + 0.06,
    z: 1.4,
    height: 3.85,
    driftX: 0.0,
    driftZ: -0.35,
  });

  // Corbelled overhanging battlement gallery & crenellated coral-stone merlons
  const deckY = shaftBaseY + shaftH;
  for (const offset of [-1.55, 0, 1.55]) {
    for (const side of [-2.22, 2.22]) {
      boxes.push({ x: tx + side, yBottom: deckY - 0.38, z: offset, sx: 0.34, sy: 0.36, sz: 0.24, color: ADOBE_DARK, finish: 'stone' });
      boxes.push({ x: tx + offset, yBottom: deckY - 0.38, z: side, sx: 0.24, sy: 0.36, sz: 0.34, color: ADOBE_DARK, finish: 'stone' });
    }
  }
  boxes.push({ x: tx, yBottom: deckY, z: 0, sx: 5.0, sy: 0.3, sz: 5.0, color: WOOD_DECK, finish: 'wood' });
  boxes.push({ x: tx, yBottom: deckY + 0.3, z: 0, sx: 5.3, sy: 0.52, sz: 5.3, color: CORAL_BASE, finish: 'stone' });
  const parapetTopY = deckY + 0.82;

  for (const mx of [-2.25, -0.75, 0.75, 2.25]) {
    for (const mz of [-2.25, -0.75, 0.75, 2.25]) {
      if (Math.abs(mx) < 1.4 && Math.abs(mz) < 1.4) continue;
      const isCorner = Math.abs(mx) > 1.4 && Math.abs(mz) > 1.4;
      boxes.push({
        x: tx + mx,
        yBottom: parapetTopY,
        z: mz,
        sx: 0.72,
        sy: isCorner ? 0.68 : 0.56,
        sz: 0.72,
        color: isCorner ? LIMESTONE_QUOIN : CORAL_WALL,
        finish: 'stone',
      });
      boxes.push({
        x: tx + mx,
        yBottom: parapetTopY + (isCorner ? 0.68 : 0.56),
        z: mz,
        sx: 0.82,
        sy: 0.12,
        sz: 0.82,
        color: ADOBE_DARK,
        finish: 'stone',
      });
    }
  }

  // Iconic Spanish-Filipino Corner Garita + Dancing Signal Brazier + Attached Rippling Garrison Banner
  boxes.push({ x: tx - 0.95, yBottom: parapetTopY, z: -0.95, sx: 1.5, sy: 1.15, sz: 1.5, color: CORAL_BASE, finish: 'stone' });
  boxes.push({ x: tx - 0.95, yBottom: parapetTopY + 1.15, z: -0.95, sx: 1.7, sy: 0.18, sz: 1.7, color: LIMESTONE_QUOIN, finish: 'stone' });
  boxes.push({ x: tx - 0.95, yBottom: parapetTopY + 1.33, z: -0.95, sx: 1.32, sy: 0.34, sz: 1.32, color: TEJA_CAP, finish: 'matte' });
  boxes.push({ x: tx - 0.95, yBottom: parapetTopY + 1.67, z: -0.95, sx: 0.82, sy: 0.28, sz: 0.82, color: TEJA_CAP, finish: 'matte' });
  boxes.push({ x: tx - 0.18, yBottom: parapetTopY + 0.38, z: -0.95, sx: 0.08, sy: 0.44, sz: 0.52, color: TORCH_GLOW, finish: 'emissive' });

  boxes.push({ x: tx + 1.1, yBottom: parapetTopY, z: 1.05, sx: 0.74, sy: 0.16, sz: 0.74, color: IRON, finish: 'metal' });
  boxes.push({ x: tx + 1.1, yBottom: parapetTopY + 0.16, z: 1.05, sx: 0.64, sy: 0.28, sz: 0.64, color: STEEL, finish: 'metal' });
  boxes.push({
    x: tx + 1.1,
    yBottom: parapetTopY + 0.44,
    z: 1.05,
    sx: 0.48,
    sy: 0.34,
    sz: 0.48,
    color: TORCH_GLOW,
    finish: 'emissive',
    animTag: 'flame_core',
    pivot: [tx + 1.1, parapetTopY + 0.44, 1.05],
  });
  boxes.push({
    x: tx + 1.1,
    yBottom: parapetTopY + 0.78,
    z: 1.05,
    sx: 0.26,
    sy: 0.28,
    sz: 0.26,
    color: 0xffe073,
    finish: 'emissive',
    animTag: 'flame_tip',
    pivot: [tx + 1.1, parapetTopY + 0.78, 1.05],
  });

  // Flagpole + brass mounting rings + 3-segment waving garrison standard anchored strictly at flagpole
  const poleX = tx - 0.95;
  boxes.push({ x: poleX, yBottom: parapetTopY + 1.95, z: -0.95, sx: 0.16, sy: 0.95, sz: 0.16, color: WOOD_GATE, finish: 'wood' });
  boxes.push({ x: poleX, yBottom: parapetTopY + 2.9, z: -0.95, sx: 0.22, sy: 0.22, sz: 0.22, color: BANNER_GOLD, finish: 'metal' });
  for (const ringY of [2.24, 2.66]) {
    boxes.push({ x: poleX + 0.06, yBottom: parapetTopY + ringY, z: -0.95, sx: 0.12, sy: 0.08, sz: 0.2, color: BANNER_GOLD, finish: 'metal' });
  }
  const bannerPivot0: readonly [number, number, number] = [poleX + 0.08, parapetTopY + 2.48, -0.95];
  const bannerPivot1: readonly [number, number, number] = [poleX + 0.48, parapetTopY + 2.48, -0.95];
  const bannerPivot2: readonly [number, number, number] = [poleX + 0.88, parapetTopY + 2.48, -0.95];
  boxes.push({ x: poleX + 0.28, yBottom: parapetTopY + 2.22, z: -0.95, sx: 0.4, sy: 0.54, sz: 0.1, color: BANNER_RED, finish: 'matte', animTag: 'banner_0', pivot: bannerPivot0 });
  boxes.push({ x: poleX + 0.68, yBottom: parapetTopY + 2.22, z: -0.95, sx: 0.4, sy: 0.52, sz: 0.085, color: BANNER_RED, finish: 'matte', animTag: 'banner_1', parentTag: 'banner_0', pivot: bannerPivot1 });
  boxes.push({ x: poleX + 0.68, yBottom: parapetTopY + 2.36, z: -0.95, sx: 0.28, sy: 0.24, sz: 0.14, color: BANNER_GOLD, finish: 'metal', animTag: 'banner_1', parentTag: 'banner_0', pivot: bannerPivot1 });
  boxes.push({ x: poleX + 1.07, yBottom: parapetTopY + 2.24, z: -0.95, sx: 0.38, sy: 0.48, sz: 0.07, color: BANNER_RED, finish: 'matte', animTag: 'banner_2', parentTag: 'banner_1', pivot: bannerPivot2 });

  // Stone entrance bollards flanking stairs + swaying wooden courtyard torch lantern
  for (const bz of [-1.62, 1.62]) {
    boxes.push({ x: 4.42, yBottom: topY, z: bz, sx: 0.52, sy: 0.56, sz: 0.52, color: ADOBE_DARK, finish: 'stone' });
    boxes.push({ x: 4.42, yBottom: topY + 0.56, z: bz, sx: 0.36, sy: 0.14, sz: 0.36, color: LIMESTONE_QUOIN, finish: 'stone' });
  }
  addLanternPost(boxes, {
    x: 3.75,
    yBottom: topY,
    z: 2.15,
    height: 2.25,
    armDirX: -1,
    postColor: WOOD_GATE,
    glowColor: TORCH_GLOW,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  return boxes;
}

/**
 * Karpintero – Lumber Mill (Heritage Tableria & Carpenter Workshop grounded directly at y=0)
 */
export function buildLumberMillBoxes(): BuildingVoxelBox[] {
  const PLANK_FLOOR = 0xa37544;
  const PLANK_ALT = 0x8f6437;
  const WOOD_DARK = 0x3d2414;
  const WOOD_MID = 0x734929;
  const WOOD_FRESH = 0xdba963;
  const WALL_CREAM = 0xebdcb9;
  const BARK = 0x523620;
  const SAWDUST = 0xe8c474;
  const ROOF_SHINGLE = 0x7d3a24;
  const ROOF_LIGHT = 0x9c4d30;
  const AWNING_GREEN = 0x356e40;
  const AWNING_CREAM = 0xf0e4c8;
  const STEEL = 0xc2cedb;
  const IRON = 0x2a303b;
  const LANTERN = 0xffc663;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  // 2-Story Carpenter Workshop House on West (-X, -Z) seated on a compact stone plinth
  // Separated cleanly from the East saw-shed roof with a timber breezeway deck
  const hx = -2.55;
  const hz = -1.75;
  const hw = 3.0;
  const hd = 3.85;
  const housePlinth = 0.2;
  boxes.push({ x: hx, yBottom: topY, z: hz, sx: hw + 0.16, sy: housePlinth, sz: hd + 0.16, color: 0x595248, finish: 'stone' });
  boxes.push({ x: hx, yBottom: housePlinth, z: hz, sx: hw, sy: 1.8, sz: hd, color: WOOD_MID, finish: 'wood' });
  boxes.push({ x: hx, yBottom: housePlinth + 1.8, z: hz, sx: hw, sy: 1.75, sz: hd, color: WALL_CREAM, finish: 'matte' });
  addCornerQuoins(boxes, {
    cx: hx,
    cz: hz,
    yBottom: housePlinth,
    sx: hw,
    sy: 3.55,
    sz: hd,
    colorA: WOOD_DARK,
    colorB: WOOD_FRESH,
    finish: 'wood',
    quoinSize: 0.22,
    courseHeight: 0.38,
  });
  addHorizontalCornice(boxes, {
    cx: hx,
    cz: hz,
    yBottom: housePlinth + 1.74,
    sx: hw,
    sz: hd,
    height: 0.14,
    overhang: 0.12,
    color: WOOD_DARK,
    finish: 'wood',
  });

  // Recessed glowing Capiz loft windows + hardwood balcony (+Z) + striped awning
  addRecessedWindow(boxes, {
    wallX: hx,
    wallZ: hz + hd * 0.5,
    yBottom: housePlinth + 2.15,
    face: '+Z',
    width: 1.38,
    height: 1.0,
    frameColor: WOOD_DARK,
    sillColor: WOOD_FRESH,
    paneColors: [LANTERN, 0xffe49c],
    cols: 2,
    rows: 2,
    shuttersColor: AWNING_GREEN,
  });
  addVoxelBalcony(boxes, {
    wallX: hx,
    wallZ: hz + hd * 0.5,
    yBottom: housePlinth + 1.86,
    face: '+Z',
    width: 2.15,
    depth: 0.68,
    railHeight: 0.54,
    deckColor: PLANK_FLOOR,
    railColor: WOOD_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });
  addPottedPlant(boxes, { x: hx - 0.88, yBottom: housePlinth + 1.98, z: hz + hd * 0.5 + 0.36, bloomColor: 0xe8437a, scale: 0.64 });
  addStripedAwning(boxes, {
    wallX: hx,
    wallZ: hz + hd * 0.5,
    yTop: housePlinth + 1.68,
    face: '+Z',
    width: 2.35,
    depth: 0.78,
    drop: 0.34,
    stripeCount: 6,
    colorA: AWNING_GREEN,
    colorB: AWNING_CREAM,
    trimColor: WOOD_DARK,
    animTag: 'awning_z_0',
  });

  // Climbing green tropical vine
  addClimbingVine(boxes, {
    x: hx - hw * 0.5 - 0.24,
    yBottom: housePlinth + 0.06,
    z: hz + hd * 0.5 + 0.2,
    height: 3.3,
    driftX: 0.18,
    driftZ: 0.0,
  });

  // Stepped clay-tile gable roof over workshop house (-4.30..-0.80)
  addSteppedGableRoof(boxes, {
    cx: hx,
    cz: hz,
    baseY: housePlinth + 3.55,
    baseSx: hw + 0.5,
    baseSz: hd + 0.65,
    tiers: 4,
    tierHeight: 0.38,
    colors: [ROOF_SHINGLE, ROOF_LIGHT, ROOF_SHINGLE, WOOD_DARK],
    finish: 'matte',
    ridgeAlongX: false,
    shingleDetail: true,
    trimColor: WOOD_DARK,
  });

  // Connecting timber walkway between workshop house (-1.05) and saw-shed deck (-0.42)
  boxes.push({ x: -0.74, yBottom: 0.08, z: -1.65, sx: 0.64, sy: 0.22, sz: 2.1, color: WOOD_MID, finish: 'wood' });

  // Open Saw-Shed Deck on stone piers extending East (+X), zero overlap with workshop roof
  const shedCx = 1.38;
  for (const px of [-0.15, 2.85]) {
    for (const pz of [-3.45, 0.15]) {
      boxes.push({ x: px, yBottom: 0, z: pz, sx: 0.44, sy: 0.16, sz: 0.44, color: 0x595248, finish: 'stone' });
    }
  }
  boxes.push({ x: shedCx, yBottom: 0.08, z: -1.65, sx: 3.6, sy: 0.16, sz: 4.2, color: WOOD_DARK, finish: 'wood' });
  for (let i = 0; i < 6; i++) {
    boxes.push({
      x: -0.1 + i * 0.59,
      yBottom: 0.24,
      z: -1.65,
      sx: 0.52,
      sy: 0.1,
      sz: 4.12,
      color: i % 2 === 0 ? PLANK_FLOOR : PLANK_ALT,
      finish: 'wood',
    });
  }
  const deckY = 0.34;

  // Saw-shed timber posts & stepped timber canopy roof (-0.57..+3.33, strictly East of workshop roof -0.80)
  for (const px of [-0.15, 2.85]) {
    for (const pz of [-3.45, 0.15]) {
      boxes.push({ x: px, yBottom: deckY, z: pz, sx: 0.38, sy: 0.2, sz: 0.38, color: 0x6e6559, finish: 'stone' });
      boxes.push({ x: px, yBottom: deckY + 0.2, z: pz, sx: 0.28, sy: 2.55, sz: 0.28, color: WOOD_DARK, finish: 'wood' });
    }
  }
  addSteppedGableRoof(boxes, {
    cx: shedCx,
    cz: -1.65,
    baseY: deckY + 2.75,
    baseSx: 3.9,
    baseSz: 4.5,
    tiers: 3,
    tierHeight: 0.34,
    colors: [ROOF_SHINGLE, ROOF_LIGHT, WOOD_DARK],
    finish: 'matte',
    ridgeAlongX: true,
    shingleDetail: true,
    trimColor: WOOD_DARK,
  });

  // Circular steel sawbench & log carriage track
  boxes.push({ x: shedCx, yBottom: deckY, z: -1.65, sx: 3.25, sy: 0.3, sz: 1.25, color: WOOD_DARK, finish: 'wood' });
  for (const rz of [-2.05, -1.25]) {
    boxes.push({ x: shedCx, yBottom: deckY + 0.3, z: rz, sx: 3.15, sy: 0.1, sz: 0.12, color: IRON, finish: 'metal' });
  }

  // Animated reciprocating log & sawn boards carriage sliding smoothly past the circular sawblade
  const carriagePivot: readonly [number, number, number] = [1.95, deckY + 0.4, -1.65];
  boxes.push({ x: 1.95, yBottom: deckY + 0.4, z: -1.65, sx: 1.45, sy: 0.56, sz: 0.64, color: BARK, finish: 'wood', animTag: 'log_carriage', pivot: carriagePivot });
  boxes.push({ x: 2.68, yBottom: deckY + 0.44, z: -1.65, sx: 0.08, sy: 0.46, sz: 0.5, color: WOOD_FRESH, finish: 'matte', animTag: 'log_carriage', pivot: carriagePivot });
  boxes.push({ x: 0.45, yBottom: deckY + 0.4, z: -1.85, sx: 1.15, sy: 0.34, sz: 0.24, color: WOOD_FRESH, finish: 'wood', animTag: 'log_carriage', pivot: carriagePivot });
  boxes.push({ x: 0.45, yBottom: deckY + 0.4, z: -1.45, sx: 1.15, sy: 0.34, sz: 0.24, color: PLANK_FLOOR, finish: 'wood', animTag: 'log_carriage', pivot: carriagePivot });

  // True 12-toothed Circular Steel Sawblade spinning around its iron arbor
  addCircularSawbladeBoxes(boxes, {
    cx: 1.25,
    cy: deckY + 0.96,
    cz: -1.65,
    radius: 0.62,
    thickness: 0.1,
    bladeColor: STEEL,
    toothColor: 0xdbe5f0,
    hubColor: IRON,
    animTag: 'sawblade',
  });

  // Golden sawdust pile
  boxes.push({ x: 1.25, yBottom: deckY, z: -0.68, sx: 1.15, sy: 0.22, sz: 0.68, color: SAWDUST, finish: 'matte' });
  boxes.push({ x: 1.35, yBottom: deckY + 0.22, z: -0.68, sx: 0.62, sy: 0.16, sz: 0.42, color: 0xf2d38a, finish: 'matte' });

  // Stacked raw molave logs (South-West courtyard) & cross-stacked sawn planks (South-East courtyard)
  const logRackZ = 2.35;
  for (const lx of [-3.1, -1.5]) {
    boxes.push({ x: lx, yBottom: topY, z: logRackZ, sx: 0.24, sy: 0.55, sz: 2.0, color: WOOD_DARK, finish: 'wood' });
  }
  for (const log of [
    { z: 1.75, y: 0.45, col: BARK },
    { z: 2.35, y: 0.45, col: BARK },
    { z: 2.95, y: 0.45, col: BARK },
    { z: 2.05, y: 1.0, col: WOOD_MID },
    { z: 2.65, y: 1.0, col: WOOD_MID },
    { z: 2.35, y: 1.54, col: BARK },
  ]) {
    boxes.push({ x: -2.3, yBottom: topY + log.y, z: log.z, sx: 2.35, sy: 0.5, sz: 0.5, color: log.col, finish: 'wood' });
    for (const endX of [-3.48, -1.12]) {
      boxes.push({ x: endX, yBottom: topY + log.y + 0.08, z: log.z, sx: 0.08, sy: 0.34, sz: 0.34, color: WOOD_FRESH, finish: 'matte' });
    }
  }

  for (let row = 0; row < 4; row++) {
    const alongX = row % 2 === 0;
    const ry = topY + row * 0.24;
    for (const offset of [-0.5, 0, 0.5]) {
      boxes.push({
        x: 1.65 + (alongX ? 0 : offset),
        yBottom: ry,
        z: 2.35 + (alongX ? offset : 0),
        sx: alongX ? 2.0 : 0.38,
        sy: 0.2,
        sz: alongX ? 0.38 : 2.0,
        color: row % 2 === 0 ? WOOD_FRESH : PLANK_FLOOR,
        finish: 'wood',
      });
    }
  }

  // Carpenter workbench & swaying wooden courtyard lantern post
  boxes.push({ x: 3.85, yBottom: topY, z: -0.95, sx: 0.78, sy: 0.7, sz: 1.45, color: WOOD_MID, finish: 'wood' });
  boxes.push({ x: 3.85, yBottom: topY + 0.7, z: -0.95, sx: 0.84, sy: 0.14, sz: 0.2, color: STEEL, finish: 'metal' });
  addLanternPost(boxes, {
    x: 3.95,
    yBottom: topY,
    z: 2.15,
    height: 2.2,
    armDirX: -1,
    postColor: WOOD_DARK,
    glowColor: LANTERN,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  return boxes;
}
