import {
  addClimbingVine,
  addCornerQuoins,
  addFilipinoHippedRoof,
  addFoliageTuft,
  addHorizontalCornice,
  addLanternPost,
  addPottedPlant,
  addRecessedWindow,
  addSpokedWheelBoxes,
  addSteppedGableRoof,
  addStripedAwning,
  addVoxelBalcony,
  type BuildingVoxelBox,
} from './types';

/**
 * Pure-voxel Bahay Kubo farmhouse core fitting strictly inside the 10x10 lane building slot.
 * Grounded directly at yBottom = 0 with no square tile floor for natural map integration.
 */
export function buildFarmhouseCoreBoxes(): BuildingVoxelBox[] {
  const STONE_DARK = 0x5c554d;
  const STONE_MID = 0x786f64;
  const STONE_LIGHT = 0x998e7f;
  const TIMBER_DARK = 0x3d2414;
  const TIMBER_MID = 0x633f24;
  const TIMBER_LIGHT = 0x855836;
  const BAMBOO_WALL = 0xcfa96b;
  const BAMBOO_SHADE = 0xb38a4d;
  const BAMBOO_TRIM = 0xe3c78d;
  const THATCH_DARK = 0x694a22;
  const THATCH_MID = 0x8a6530;
  const THATCH_LIGHT = 0xad823f;
  const THATCH_GOLD = 0xc99c4f;
  const HAY = 0xd9b54e;
  const HAY_SHADE = 0xb89233;
  const CLAY = 0xa85636;
  const WARM_GLOW = 0xffbe59;
  const CAPIZ_SOFT = 0xffe099;
  const PAROL_RED = 0xd9382e;
  const PAROL_GOLD = 0xffd252;

  const boxes: BuildingVoxelBox[] = [];

  // Stone piers & hardwood stilts seated directly on landscape y = 0
  for (const px of [-3.7, -0.9, 1.5]) {
    for (const pz of [-3.7, -0.9, 1.7]) {
      boxes.push({ x: px, yBottom: 0, z: pz, sx: 0.72, sy: 0.4, sz: 0.72, color: STONE_DARK, finish: 'stone' });
      boxes.push({ x: px, yBottom: 0.4, z: pz, sx: 0.44, sy: 0.85, sz: 0.44, color: TIMBER_DARK, finish: 'wood' });
    }
  }
  for (const pz of [-2.4, 0.4]) {
    boxes.push({ x: 2.65, yBottom: 0, z: pz, sx: 0.62, sy: 0.35, sz: 0.62, color: STONE_MID, finish: 'stone' });
    boxes.push({ x: 2.65, yBottom: 0.35, z: pz, sx: 0.36, sy: 0.9, sz: 0.36, color: TIMBER_DARK, finish: 'wood' });
  }

  // Raised hardwood floor chassis & front veranda
  boxes.push({ x: -1.1, yBottom: 1.0, z: -1.0, sx: 6.2, sy: 0.3, sz: 6.2, color: TIMBER_DARK, finish: 'wood' });
  boxes.push({ x: -1.1, yBottom: 1.3, z: -1.0, sx: 5.9, sy: 0.16, sz: 5.9, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 2.25, yBottom: 1.05, z: -1.0, sx: 1.55, sy: 0.28, sz: 4.2, color: TIMBER_MID, finish: 'wood' });

  // Stepped entry stairs (+X) seated directly against front veranda edge (x = 3.025)
  boxes.push({ x: 3.3, yBottom: 0, z: -1.0, sx: 0.58, sy: 0.85, sz: 2.0, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 3.85, yBottom: 0, z: -1.0, sx: 0.58, sy: 0.52, sz: 2.1, color: TIMBER_LIGHT, finish: 'wood' });
  boxes.push({ x: 4.3, yBottom: 0, z: -1.0, sx: 0.45, sy: 0.22, sz: 2.2, color: STONE_LIGHT, finish: 'stone' });

  // Fine bamboo porch balustrade rails & balusters grounded strictly inside veranda footprint (1.50..2.98)
  for (const pz of [-2.95, 0.95]) {
    boxes.push({ x: 2.25, yBottom: 1.88, z: pz, sx: 1.48, sy: 0.1, sz: 0.18, color: TIMBER_DARK, finish: 'wood' });
    boxes.push({ x: 2.25, yBottom: 1.36, z: pz, sx: 1.48, sy: 0.08, sz: 0.14, color: TIMBER_MID, finish: 'wood' });
    for (const bx of [1.65, 1.95, 2.25, 2.55, 2.85]) {
      boxes.push({ x: bx, yBottom: 1.33, z: pz, sx: 0.08, sy: 0.56, sz: 0.08, color: BAMBOO_TRIM, finish: 'wood' });
    }
  }

  // Main sawali-and-timber cabin shell with corner quoins & belt cornice
  boxes.push({ x: -1.1, yBottom: 1.46, z: -1.0, sx: 5.2, sy: 2.25, sz: 5.2, color: BAMBOO_WALL, finish: 'matte' });
  addCornerQuoins(boxes, {
    cx: -1.1,
    cz: -1.0,
    yBottom: 1.46,
    sx: 5.2,
    sy: 2.08,
    sz: 5.2,
    colorA: TIMBER_DARK,
    colorB: TIMBER_LIGHT,
    finish: 'wood',
    quoinSize: 0.34,
    courseHeight: 0.36,
  });
  addHorizontalCornice(boxes, {
    cx: -1.1,
    cz: -1.0,
    yBottom: 2.42,
    sx: 5.2,
    sz: 5.2,
    height: 0.14,
    overhang: 0.12,
    color: BAMBOO_TRIM,
    finish: 'wood',
  });
  addHorizontalCornice(boxes, {
    cx: -1.1,
    cz: -1.0,
    yBottom: 3.55,
    sx: 5.2,
    sz: 5.2,
    height: 0.2,
    overhang: 0.16,
    color: TIMBER_DARK,
    finish: 'wood',
  });

  // Porch posts grounded on veranda and tucked squarely under wide eaves
  for (const pz of [-2.4, 0.4]) {
    boxes.push({ x: 2.65, yBottom: 1.33, z: pz, sx: 0.28, sy: 2.42, sz: 0.28, color: TIMBER_MID, finish: 'wood' });
  }

  // Glowing recessed doorway (+X) & suspended swaying Filipino Parol star + porch lanterns
  boxes.push({ x: 1.54, yBottom: 1.33, z: -1.0, sx: 0.22, sy: 2.01, sz: 1.56, color: TIMBER_DARK, finish: 'wood' });
  boxes.push({ x: 1.61, yBottom: 1.52, z: -1.0, sx: 0.1, sy: 1.66, sz: 1.14, color: WARM_GLOW, finish: 'emissive' });

  const soffitHangY = 3.65;
  const parolPivot: readonly [number, number, number] = [2.65, soffitHangY, -1.0];
  boxes.push({ x: 2.65, yBottom: 3.42, z: -1.0, sx: 0.05, sy: 0.24, sz: 0.05, color: TIMBER_DARK, finish: 'wood', animTag: 'parol', pivot: parolPivot });
  boxes.push({ x: 2.65, yBottom: 2.88, z: -1.0, sx: 0.14, sy: 0.54, sz: 0.54, color: PAROL_RED, finish: 'matte', animTag: 'parol', pivot: parolPivot });
  boxes.push({ x: 2.65, yBottom: 2.98, z: -1.0, sx: 0.18, sy: 0.34, sz: 0.34, color: PAROL_GOLD, finish: 'emissive', animTag: 'parol', pivot: parolPivot });

  const porchLanternZ = [-2.02, 0.02] as const;
  for (let i = 0; i < porchLanternZ.length; i++) {
    const lz = porchLanternZ[i];
    const lTag = `porch_lantern_${i}`;
    const lPivot: readonly [number, number, number] = [2.65, soffitHangY, lz];
    boxes.push({ x: 2.65, yBottom: 3.3, z: lz, sx: 0.05, sy: 0.36, sz: 0.05, color: TIMBER_DARK, finish: 'wood', animTag: lTag, pivot: lPivot });
    boxes.push({ x: 2.65, yBottom: 3.24, z: lz, sx: 0.3, sy: 0.06, sz: 0.3, color: TIMBER_MID, finish: 'wood', animTag: lTag, pivot: lPivot });
    boxes.push({ x: 2.65, yBottom: 2.92, z: lz, sx: 0.24, sy: 0.32, sz: 0.24, color: WARM_GLOW, finish: 'emissive', animTag: lTag, pivot: lPivot });
  }

  // Recessed multi-pane Capiz-shell windows on North, South & West facades with tukod shutters
  for (const face of ['-Z', '+Z'] as const) {
    const wz = face === '+Z' ? 1.6 : -3.6;
    addRecessedWindow(boxes, {
      wallX: -1.1,
      wallZ: wz,
      yBottom: 2.02,
      face,
      width: 2.1,
      height: 1.12,
      frameColor: TIMBER_DARK,
      sillColor: TIMBER_LIGHT,
      paneColors: [WARM_GLOW, CAPIZ_SOFT],
      cols: 3,
      rows: 2,
      shuttersColor: TIMBER_MID,
      miniAwningColor: BAMBOO_SHADE,
    });
  }
  addRecessedWindow(boxes, {
    wallX: -3.7,
    wallZ: -1.0,
    yBottom: 2.08,
    face: '-X',
    width: 1.75,
    height: 1.05,
    frameColor: TIMBER_DARK,
    sillColor: TIMBER_LIGHT,
    paneColors: [CAPIZ_SOFT, WARM_GLOW],
    cols: 2,
    rows: 2,
    shuttersColor: TIMBER_MID,
  });

  // Climbing green tropical vine up the South-West stilt & wall
  addClimbingVine(boxes, {
    x: -4.28,
    yBottom: 0.44,
    z: 1.75,
    height: 3.25,
    driftX: 0.22,
    driftZ: 0.0,
  });

  // Back utility bench & banga jar
  boxes.push({ x: -3.95, yBottom: 0, z: -2.1, sx: 0.65, sy: 0.75, sz: 1.6, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: -3.95, yBottom: 0, z: -0.2, sx: 0.62, sy: 0.78, sz: 0.62, color: CLAY, finish: 'matte' });
  boxes.push({ x: -4.65, yBottom: 0, z: 0.0, sx: 0.68, sy: 0.12, sz: 0.85, color: STONE_LIGHT, finish: 'stone' });

  // Stepped shingled Nipa roof with generous veranda cover + carved ridge finials
  addSteppedGableRoof(boxes, {
    cx: -0.95,
    cz: -1.0,
    baseY: 3.75,
    baseSx: 7.5,
    baseSz: 6.8,
    tiers: 6,
    tierHeight: 0.44,
    colors: [THATCH_DARK, THATCH_MID, THATCH_LIGHT, THATCH_MID, THATCH_GOLD, THATCH_DARK],
    finish: 'matte',
    ridgeAlongX: true,
    shingleDetail: true,
    trimColor: TIMBER_DARK,
  });
  boxes.push({ x: -2.1, yBottom: 6.45, z: -1.0, sx: 0.26, sy: 0.42, sz: 0.42, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 0.2, yBottom: 6.45, z: -1.0, sx: 0.26, sy: 0.42, sz: 0.42, color: TIMBER_MID, finish: 'wood' });

  // Masonry stone chimney with coping cap & gentle animated woodsmoke puffs
  boxes.push({ x: -2.65, yBottom: 4.1, z: -2.15, sx: 0.92, sy: 2.25, sz: 0.92, color: STONE_DARK, finish: 'stone' });
  boxes.push({ x: -2.65, yBottom: 6.35, z: -2.15, sx: 1.08, sy: 0.24, sz: 1.08, color: STONE_LIGHT, finish: 'stone' });
  const smokeSizes = [0.34, 0.28, 0.24];
  const smokeColors = [0xdbe2eb, 0xc9d2de, 0xe4eaf2];
  for (let s = 0; s < smokeSizes.length; s++) {
    const syBase = 6.62 + s * 0.34;
    boxes.push({
      x: -2.65,
      yBottom: syBase,
      z: -2.15,
      sx: smokeSizes[s],
      sy: smokeSizes[s],
      sz: smokeSizes[s],
      color: smokeColors[s],
      finish: 'matte',
      animTag: `smoke_${s}`,
      pivot: [-2.65, syBase + smokeSizes[s] * 0.5, -2.15],
    });
  }

  // South yard harvest bench & stacked golden hay bales
  boxes.push({ x: -2.1, yBottom: 0, z: 3.35, sx: 2.8, sy: 0.24, sz: 1.35, color: TIMBER_DARK, finish: 'wood' });
  boxes.push({ x: -2.1, yBottom: 0.24, z: 3.35, sx: 2.5, sy: 0.36, sz: 1.05, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: -2.8, yBottom: 0.6, z: 3.35, sx: 0.72, sy: 0.44, sz: 0.62, color: HAY, finish: 'matte' });
  boxes.push({ x: -1.45, yBottom: 0.6, z: 3.35, sx: 0.56, sy: 0.52, sz: 0.56, color: CLAY, finish: 'matte' });

  boxes.push({ x: 1.9, yBottom: 0, z: 3.25, sx: 1.5, sy: 0.95, sz: 1.25, color: HAY_SHADE, finish: 'matte' });
  boxes.push({ x: 3.35, yBottom: 0, z: 3.45, sx: 1.15, sy: 0.85, sz: 1.1, color: HAY, finish: 'matte' });
  boxes.push({ x: 2.55, yBottom: 0.9, z: 3.3, sx: 1.2, sy: 0.78, sz: 1.05, color: HAY, finish: 'matte' });
  boxes.push({ x: 3.6, yBottom: 0, z: 2.2, sx: 0.58, sy: 0.72, sz: 0.58, color: CLAY, finish: 'matte' });
  boxes.push({ x: 2.95, yBottom: 0, z: 2.1, sx: 0.48, sy: 0.56, sz: 0.48, color: TIMBER_MID, finish: 'wood' });

  return boxes;
}

/**
 * Magsasaka – Bahay Kubo Homestead (no square tile slab — organic props sit directly on map grass)
 */
export function buildSquareFarmhouseLotBoxes(): BuildingVoxelBox[] {
  const BORDER_WOOD = 0x5c3a21;
  const BORDER_LIGHT = 0x73492b;
  const POST_WOOD = 0x3d2414;
  const BAMBOO = 0xc9a367;
  const SOIL = 0x4b321d;
  const CROP_GREEN = 0x4f913d;
  const CROP_BRIGHT = 0x71b853;
  const CROP_GOLD = 0xe3b946;
  const CLAY = 0xa85636;
  const STONE = 0x857b6c;

  const boxes = buildFarmhouseCoreBoxes();

  // Garden stepping stones leading East from stairs
  for (const sx of [4.15, 4.66]) {
    boxes.push({
      x: sx,
      yBottom: 0,
      z: -1.1 + (sx > 4.3 ? 0.28 : -0.18),
      sx: sx > 4.3 ? 0.44 : 0.52,
      sy: sx > 4.3 ? 0.06 : 0.08,
      sz: 0.68,
      color: STONE,
      finish: 'stone',
    });
  }

  // Split firewood stack, chopping block & steel itak
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      boxes.push({
        x: -3.88 + col * 0.26 + row * 0.13,
        yBottom: row * 0.22,
        z: -3.32,
        sx: 0.24,
        sy: 0.22,
        sz: 0.62,
        color: col % 2 === 0 ? BORDER_WOOD : BORDER_LIGHT,
        finish: 'wood',
      });
    }
  }
  boxes.push({ x: -3.15, yBottom: 0, z: -3.95, sx: 0.56, sy: 0.44, sz: 0.56, color: BORDER_WOOD, finish: 'wood' });
  boxes.push({ x: -3.15, yBottom: 0.44, z: -3.95, sx: 0.44, sy: 0.06, sz: 0.44, color: BAMBOO, finish: 'wood' });
  boxes.push({ x: -3.15, yBottom: 0.5, z: -3.95, sx: 0.1, sy: 0.42, sz: 0.1, color: BORDER_LIGHT, finish: 'wood' });
  boxes.push({ x: -3.02, yBottom: 0.7, z: -3.95, sx: 0.22, sy: 0.16, sz: 0.05, color: 0xaab5c4, finish: 'metal' });

  // Terracotta Banga water jar & potted gumamela beside porch steps
  boxes.push({ x: 3.9, yBottom: 0, z: 0.7, sx: 0.62, sy: 0.22, sz: 0.62, color: STONE, finish: 'stone' });
  boxes.push({ x: 3.9, yBottom: 0.22, z: 0.7, sx: 0.54, sy: 0.52, sz: 0.54, color: CLAY, finish: 'matte' });
  boxes.push({ x: 3.9, yBottom: 0.74, z: 0.7, sx: 0.36, sy: 0.14, sz: 0.36, color: BORDER_LIGHT, finish: 'wood' });
  addPottedPlant(boxes, { x: 4.15, yBottom: 0, z: -2.0, bloomColor: 0xe63b52, scale: 0.9 });

  // Framed 2.0x2.0 palay plot in North-East garden corner (+X, -Z) with gentle crop sway
  const gx = 3.45;
  const gz = -3.45;
  boxes.push({ x: gx, yBottom: 0, z: gz, sx: 2.0, sy: 0.2, sz: 2.0, color: SOIL, finish: 'matte' });
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.92, 0.92]) {
      boxes.push({ x: gx + sx, yBottom: 0.2, z: gz + sz, sx: 0.16, sy: 0.22, sz: 0.16, color: POST_WOOD, finish: 'wood' });
    }
  }
  for (const ox of [-0.54, 0, 0.54]) {
    for (const oz of [-0.54, 0, 0.54]) {
      const golden = Math.abs(ox + oz) > 0.3;
      boxes.push({ x: gx + ox, yBottom: 0.2, z: gz + oz, sx: 0.36, sy: 0.44, sz: 0.36, color: CROP_GREEN, finish: 'matte' });
      boxes.push({
        x: gx + ox,
        yBottom: 0.64,
        z: gz + oz,
        sx: 0.24,
        sy: 0.32,
        sz: 0.24,
        color: golden ? CROP_GOLD : CROP_BRIGHT,
        finish: 'matte',
        animTag: 'crops',
        pivot: [gx, 0.64, gz],
      });
    }
  }

  addFoliageTuft(boxes, 0.65, 0, -3.95, [0x4c8738, 0x67a84a, 0xe8c44d], 0.9);
  addFoliageTuft(boxes, -3.85, 0, 2.35, [0x4c8738, 0x67a84a], 0.85);
  addFoliageTuft(boxes, 4.25, 0, 3.95, [0x4c8738, 0x67a84a, 0xe8c44d], 0.8);

  return boxes;
}

/**
 * Mangingisda – Fishing Dock (organic sandy shore + coastal inlet water patch,
 * elevated timber pier, 2-story Nipa stilt boathouse, fish traps & moored bangka)
 */
export function buildFishingDockBoxes(): BuildingVoxelBox[] {
  const SEAWALL = 0x6e695f;
  const STONE_LIGHT = 0x948d7f;
  const SAND = 0xcbb485;
  const SAND_SHADE = 0xb59c6d;
  const WATER_DEEP = 0x1a687a;
  const WATER_SHALLOW = 0x268296;
  const WATER_FOAM = 0x86d5de;
  const PILING = 0x3b2414;
  const DECK = 0x734b2b;
  const DECK_LIGHT = 0x94653e;
  const WALL_TEAL = 0x2a6978;
  const WALL_CREAM = 0xebe0cc;
  const AWNING_BLUE = 0x2467a8;
  const THATCH_DARK = 0x6b4b22;
  const THATCH_MID = 0x8f6731;
  const THATCH_LIGHT = 0xb58742;
  const BAMBOO = 0xc9a362;
  const ROPE = 0xd4b679;
  const FISH_SILVER = 0xc8d7e6;
  const FISH_FIN = 0x56718a;
  const BOAT_HULL = 0x285c85;
  const BOAT_TRIM = 0xe09a38;
  const LANTERN_GLOW = 0xffcb63;
  const CAPIZ_CREAM = 0xfff0c2;

  const boxes: BuildingVoxelBox[] = [];

  // Organic stepped coastal sandbank (-X) and natural water inlet (+X) — NO rigid square curb box
  boxes.push({ x: -2.9, yBottom: 0, z: -0.35, sx: 3.4, sy: 0.14, sz: 8.2, color: SAND, finish: 'matte' });
  boxes.push({ x: -3.2, yBottom: 0, z: -1.65, sx: 2.5, sy: 0.19, sz: 4.4, color: SAND_SHADE, finish: 'matte' });
  boxes.push({ x: 1.35, yBottom: 0, z: 0.45, sx: 6.2, sy: 0.08, sz: 7.4, color: WATER_DEEP, finish: 'water' });
  boxes.push({ x: 0.85, yBottom: 0.08, z: 0.25, sx: 5.2, sy: 0.05, sz: 6.2, color: WATER_SHALLOW, finish: 'water' });

  // Natural shoreline seawall rocks & sea foam edge
  for (let i = 0; i < 6; i++) {
    const pz = -3.55 + i * 1.32;
    boxes.push({
      x: -1.3,
      yBottom: 0,
      z: pz,
      sx: 0.34,
      sy: 0.28 + (i % 2) * 0.08,
      sz: 1.16,
      color: i % 2 === 0 ? SEAWALL : STONE_LIGHT,
      finish: 'stone',
    });
    boxes.push({
      x: -0.95,
      yBottom: 0.13,
      z: pz,
      sx: 0.34,
      sy: 0.03,
      sz: 0.86,
      color: WATER_FOAM,
      finish: 'water',
    });
  }

  // Elevated Timber Pier Deck extending East (+X) over water
  const pierDeckY = 0.78;
  for (const px of [-2.4, -0.4, 1.6, 3.4]) {
    for (const pz of [-1.45, 1.45]) {
      boxes.push({ x: px, yBottom: 0, z: pz, sx: 0.36, sy: pierDeckY, sz: 0.36, color: PILING, finish: 'wood' });
      if (px > -1.0) {
        boxes.push({ x: px, yBottom: 0.12, z: pz, sx: 0.56, sy: 0.05, sz: 0.56, color: WATER_FOAM, finish: 'water' });
      }
    }
    boxes.push({ x: px, yBottom: pierDeckY - 0.21, z: 0, sx: 0.12, sy: 0.18, sz: 3.1, color: PILING, finish: 'wood' });
  }
  boxes.push({ x: 0.5, yBottom: pierDeckY, z: 0, sx: 7.4, sy: 0.2, sz: 3.48, color: PILING, finish: 'wood' });
  for (let i = 0; i < 10; i++) {
    const px = -2.85 + i * 0.74;
    boxes.push({
      x: px,
      yBottom: pierDeckY + 0.2,
      z: 0,
      sx: 0.6,
      sy: 0.1,
      sz: 3.38,
      color: i % 3 === 0 ? DECK_LIGHT : i % 2 === 0 ? DECK : 0x855936,
      finish: 'wood',
    });
  }
  const walkY = pierDeckY + 0.3;

  // Approach stairs grounded cleanly at y = 0
  boxes.push({ x: -3.5, yBottom: 0, z: 0, sx: 0.58, sy: 0.68, sz: 2.7, color: DECK, finish: 'wood' });
  boxes.push({ x: -4.02, yBottom: 0, z: 0, sx: 0.5, sy: 0.38, sz: 2.8, color: DECK_LIGHT, finish: 'wood' });

  // 2-Story Filipino Coastal Bahay sa Dagat Boathouse (North-West quay) with flush upper/lower walls & clear quoins
  const bxHouse = -2.1;
  const bzHouse = -2.55;
  const bw = 3.5;
  const bd = 3.2;
  const houseFloor = 0.22;
  boxes.push({ x: bxHouse, yBottom: 0, z: bzHouse, sx: bw + 0.2, sy: 0.22, sz: bd + 0.2, color: SEAWALL, finish: 'stone' });
  boxes.push({ x: bxHouse, yBottom: houseFloor, z: bzHouse, sx: bw, sy: 1.75, sz: bd, color: WALL_TEAL, finish: 'matte' });
  const upperY = houseFloor + 1.75;
  addHorizontalCornice(boxes, {
    cx: bxHouse,
    cz: bzHouse,
    yBottom: upperY,
    sx: bw,
    sz: bd,
    height: 0.16,
    overhang: 0.14,
    color: PILING,
    finish: 'wood',
  });
  boxes.push({ x: bxHouse, yBottom: upperY + 0.16, z: bzHouse, sx: bw, sy: 1.65, sz: bd, color: WALL_CREAM, finish: 'matte' });
  addCornerQuoins(boxes, {
    cx: bxHouse,
    cz: bzHouse,
    yBottom: houseFloor,
    sx: bw,
    sy: 1.73,
    sz: bd,
    colorA: STONE_LIGHT,
    colorB: PILING,
    finish: 'wood',
    quoinSize: 0.24,
    courseHeight: 0.42,
  });
  addCornerQuoins(boxes, {
    cx: bxHouse,
    cz: bzHouse,
    yBottom: upperY + 0.17,
    sx: bw,
    sy: 1.62,
    sz: bd,
    colorA: STONE_LIGHT,
    colorB: PILING,
    finish: 'wood',
    quoinSize: 0.24,
    courseHeight: 0.4,
  });

  // Glowing open fish-market counter + blue-and-cream awning (+Z facing pier)
  boxes.push({ x: bxHouse + 0.2, yBottom: houseFloor + 0.85, z: bzHouse + bd * 0.5 + 0.12, sx: 2.1, sy: 0.14, sz: 0.46, color: DECK_LIGHT, finish: 'wood' });
  boxes.push({ x: bxHouse + 0.2, yBottom: houseFloor + 0.99, z: bzHouse + bd * 0.5 + 0.03, sx: 1.85, sy: 0.65, sz: 0.06, color: LANTERN_GLOW, finish: 'emissive' });
  addStripedAwning(boxes, {
    wallX: bxHouse + 0.2,
    wallZ: bzHouse + bd * 0.5,
    yTop: upperY + 0.01,
    face: '+Z',
    width: 2.35,
    depth: 0.82,
    drop: 0.36,
    stripeCount: 6,
    colorA: AWNING_BLUE,
    colorB: WALL_CREAM,
    trimColor: PILING,
    animTag: 'awning_z_0',
  });

  // Upper floor Capiz-shell windows + carved hardwood veranda balcony mounted flush on outer walls
  addRecessedWindow(boxes, {
    wallX: bxHouse + 0.2,
    wallZ: bzHouse + bd * 0.5,
    yBottom: upperY + 0.44,
    face: '+Z',
    width: 1.45,
    height: 1.0,
    frameColor: PILING,
    sillColor: STONE_LIGHT,
    paneColors: [LANTERN_GLOW, CAPIZ_CREAM],
    cols: 2,
    rows: 2,
    shuttersColor: AWNING_BLUE,
  });
  addRecessedWindow(boxes, {
    wallX: bxHouse + bw * 0.5,
    wallZ: bzHouse,
    yBottom: upperY + 0.44,
    face: '+X',
    width: 1.55,
    height: 1.02,
    frameColor: PILING,
    sillColor: STONE_LIGHT,
    paneColors: [LANTERN_GLOW, CAPIZ_CREAM],
    cols: 2,
    rows: 2,
  });
  addVoxelBalcony(boxes, {
    wallX: bxHouse + bw * 0.5,
    wallZ: bzHouse,
    yBottom: upperY + 0.12,
    face: '+X',
    width: 2.45,
    depth: 0.85,
    railHeight: 0.6,
    deckColor: DECK,
    railColor: PILING,
    deckFinish: 'wood',
    railFinish: 'wood',
  });

  // Climbing sea-vine & wide-eaved Nipa / Cogon hipped roof with exposed rafters
  addClimbingVine(boxes, {
    x: bxHouse - bw * 0.5 - 0.28,
    yBottom: houseFloor + 0.25,
    z: bzHouse + bd * 0.5 + 0.16,
    height: 3.3,
    driftX: 0.12,
    driftZ: 0.0,
  });
  addFilipinoHippedRoof(boxes, {
    cx: bxHouse,
    cz: bzHouse,
    baseY: upperY + 1.81,
    baseSx: bw + 0.95,
    baseSz: bd + 0.95,
    tiers: 4,
    tierHeight: 0.38,
    colors: [THATCH_DARK, THATCH_MID, THATCH_LIGHT, THATCH_MID],
    trimColor: PILING,
    finish: 'matte',
  });

  // Pier mooring bollards, coiled rope & swaying wooden coastal lantern post
  for (const pz of [-1.45, 1.45]) {
    boxes.push({ x: 3.9, yBottom: walkY, z: pz, sx: 0.3, sy: 0.5, sz: 0.3, color: PILING, finish: 'wood' });
    boxes.push({ x: 3.9, yBottom: walkY + 0.5, z: pz, sx: 0.38, sy: 0.12, sz: 0.38, color: DECK_LIGHT, finish: 'wood' });
    boxes.push({ x: 3.9, yBottom: walkY + 0.28, z: pz, sx: 0.4, sy: 0.12, sz: 0.4, color: ROPE, finish: 'matte' });
  }
  addLanternPost(boxes, {
    x: 3.75,
    yBottom: walkY,
    z: 0.75,
    height: 2.1,
    armDirX: 1,
    postColor: PILING,
    glowColor: LANTERN_GLOW,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  // Rigged pier bamboo fishing rods with swaying fishing lines, bobbers & steel hooks
  const pierRodZ = [-0.58, -0.02] as const;
  for (let i = 0; i < pierRodZ.length; i++) {
    const rodZ = pierRodZ[i];
    const animTag = `rod_line_${i}`;
    const pivot: readonly [number, number, number] = [4.76, walkY + 0.55, rodZ];
    boxes.push({ x: 3.78, yBottom: walkY, z: rodZ, sx: 0.14, sy: 0.44, sz: 0.14, color: PILING, finish: 'wood' });
    boxes.push({ x: 3.88, yBottom: walkY + 0.44, z: rodZ, sx: 0.36, sy: 0.10, sz: 0.10, color: 0x5c361d, finish: 'wood' });
    boxes.push({ x: 3.98, yBottom: walkY + 0.54, z: rodZ, sx: 0.10, sy: 0.08, sz: 0.08, color: 0xdca84a, finish: 'metal' });
    boxes.push({ x: 4.24, yBottom: walkY + 0.48, z: rodZ, sx: 0.36, sy: 0.08, sz: 0.08, color: BAMBOO, finish: 'wood' });
    boxes.push({ x: 4.58, yBottom: walkY + 0.53, z: rodZ, sx: 0.32, sy: 0.06, sz: 0.06, color: BAMBOO, finish: 'wood' });
    boxes.push({ x: 4.76, yBottom: walkY + 0.54, z: rodZ, sx: 0.04, sy: 0.06, sz: 0.04, color: 0xdca84a, finish: 'metal' });
    boxes.push({ x: 4.76, yBottom: 0.34, z: rodZ, sx: 0.03, sy: walkY + 0.54 - 0.34, sz: 0.03, color: 0xe6edf5, finish: 'matte', animTag, pivot });
    boxes.push({ x: 4.76, yBottom: 0.27, z: rodZ, sx: 0.09, sy: 0.07, sz: 0.09, color: 0xd9352b, finish: 'matte', animTag, pivot });
    boxes.push({ x: 4.76, yBottom: 0.22, z: rodZ, sx: 0.07, sy: 0.05, sz: 0.07, color: 0xf7f5eb, finish: 'matte', animTag, pivot });
    boxes.push({ x: 4.76, yBottom: 0.16, z: rodZ, sx: 0.03, sy: 0.06, sz: 0.03, color: 0xc2ccd6, finish: 'metal', animTag, pivot });
  }

  // Bamboo Fish Traps (Bubo) & Swaying Drying Fish (Daing) Rack on South shore with twine hangers
  const shoreY = 0.14;
  for (const [bxTrap, bzTrap, w] of [
    [-3.15, 2.85, 0.88],
    [-2.15, 3.35, 0.72],
  ] as const) {
    boxes.push({ x: bxTrap, yBottom: shoreY, z: bzTrap, sx: w, sy: 0.62, sz: 1.1, color: BAMBOO, finish: 'matte' });
    for (const rz of [-0.34, 0, 0.34]) {
      boxes.push({ x: bxTrap, yBottom: shoreY + 0.04, z: bzTrap + rz, sx: w + 0.08, sy: 0.55, sz: 0.11, color: DECK, finish: 'wood' });
    }
  }
  for (const rz of [1.85, 3.55]) {
    boxes.push({ x: -3.9, yBottom: shoreY, z: rz, sx: 0.16, sy: 1.3, sz: 0.16, color: PILING, finish: 'wood' });
  }
  boxes.push({ x: -3.9, yBottom: shoreY + 1.2, z: 2.7, sx: 0.14, sy: 0.14, sz: 1.95, color: BAMBOO, finish: 'wood' });
  const daingZ = [2.22, 2.7, 3.18] as const;
  for (let i = 0; i < daingZ.length; i++) {
    const fz = daingZ[i];
    const animTag = `daing_${i}`;
    const pivot: readonly [number, number, number] = [-3.9, shoreY + 1.27, fz];
    boxes.push({ x: -3.9, yBottom: shoreY + 1.14, z: fz, sx: 0.05, sy: 0.12, sz: 0.05, color: ROPE, finish: 'matte', animTag, pivot });
    boxes.push({ x: -3.9, yBottom: shoreY + 0.98, z: fz, sx: 0.08, sy: 0.16, sz: 0.16, color: FISH_FIN, finish: 'matte', animTag, pivot });
    boxes.push({ x: -3.9, yBottom: shoreY + 0.66, z: fz, sx: 0.14, sy: 0.34, sz: 0.24, color: FISH_SILVER, finish: 'metal', animTag, pivot });
    boxes.push({ x: -3.9, yBottom: shoreY + 0.54, z: fz, sx: 0.1, sy: 0.12, sz: 0.18, color: FISH_FIN, finish: 'matte', animTag, pivot });
  }

  // Moored Filipino Bangka (outrigger boat) gently bobbing in South-East water inlet
  const bx = 1.65;
  const bz = 3.05;
  const boatPivot: readonly [number, number, number] = [bx, 0.35, bz];
  boxes.push({ x: bx, yBottom: 0.12, z: bz, sx: 3.4, sy: 0.34, sz: 0.78, color: BOAT_HULL, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  boxes.push({ x: bx, yBottom: 0.46, z: bz, sx: 2.95, sy: 0.16, sz: 0.66, color: BOAT_TRIM, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  for (const sx of [bx - 0.85, bx, bx + 0.85]) {
    boxes.push({ x: sx, yBottom: 0.62, z: bz, sx: 0.24, sy: 0.08, sz: 0.58, color: DECK_LIGHT, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  }
  boxes.push({ x: bx + 1.9, yBottom: 0.24, z: bz, sx: 0.55, sy: 0.36, sz: 0.38, color: BOAT_TRIM, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  boxes.push({ x: bx + 2.25, yBottom: 0.48, z: bz, sx: 0.28, sy: 0.28, sz: 0.22, color: BOAT_HULL, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  boxes.push({ x: bx - 1.9, yBottom: 0.24, z: bz, sx: 0.52, sy: 0.32, sz: 0.38, color: BOAT_HULL, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  for (const ox of [bx - 0.92, bx + 0.92]) {
    boxes.push({ x: ox, yBottom: 0.49, z: bz, sx: 0.14, sy: 0.11, sz: 2.42, color: BAMBOO, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
    for (const kz of [-1.15, 1.15]) {
      boxes.push({ x: ox, yBottom: 0.34, z: bz + kz, sx: 0.18, sy: 0.16, sz: 0.18, color: ROPE, finish: 'matte', animTag: 'bangka', pivot: boatPivot });
    }
  }
  boxes.push({ x: bx, yBottom: 0.16, z: bz - 1.15, sx: 3.15, sy: 0.18, sz: 0.18, color: BAMBOO, finish: 'wood', animTag: 'bangka', pivot: boatPivot });
  boxes.push({ x: bx, yBottom: 0.16, z: bz + 1.15, sx: 3.15, sy: 0.18, sz: 0.18, color: BAMBOO, finish: 'wood', animTag: 'bangka', pivot: boatPivot });

  return boxes;
}

/**
 * Tindera – Sari-Sari Store (10x10-slot Filipino Bahay na Bato corner tindahan diorama,
 * NO square tile floor — building plinth, stepping stones & yard props ground directly at y = 0)
 */
export function buildSariSariStoreBoxes(): BuildingVoxelBox[] {
  const ADOBE_PLINTH = 0x594637;
  const STEP_STONE = 0x8f7e6b;
  const STONE_QUOIN = 0xd6ccb8;
  const STONE_ALT = 0x998e7b;
  const WALL_OCHRE = 0xe3a834;
  const WALL_OCHRE_SHADE = 0xc98f22;
  const WALL_TEAL = 0x246b69;
  const WOOD_DARK = 0x3d2414;
  const WOOD_LIGHT = 0x9c683e;
  const REHAS_IRON = 0x272a30;
  const YERO_BLUE = 0x266da8;
  const AWNING_CREAM = 0xf2ede4;
  const AWNING_RED = 0xc43129;
  const TEJA_DARK = 0x8c3a21;
  const TEJA_MID = 0xa8492a;
  const TEJA_LIGHT = 0xc45e39;
  const COOLER_RED = 0xd42c24;
  const COOLER_WHITE = 0xf5f1ea;
  const WARM_GLOW = 0xffbd4d;
  const CAPIZ_SOFT = 0xffe8a6;
  const JAR_GOLD = 0xf5bf42;
  const JAR_BERRY = 0xe84863;
  const JAR_MINT = 0x52d699;
  const SAKO_RICE = 0xead8b5;
  const CRATE_GREEN = 0x2b6e49;

  const boxes: BuildingVoxelBox[] = [];

  // L-shaped 2-story Filipino Bahay-na-Bato / Tindahan with distinct stepped roof heights
  // and clear inner junction so roofs and corner quoins never overlap
  const wingW_cx = -1.75;
  const wingW_cz = -0.65;
  const wingW_sx = 3.6;
  const wingW_sz = 5.4;
  const wingW_H = 4.62;

  const wingE_cx = 1.35;
  const wingE_cz = -1.55;
  const wingE_sx = 2.6;
  const wingE_sz = 3.6;
  const wingE_H = 3.52;
  const floor2Y = 2.1;

  // Adobe stone foundation plinths seated flush at yBottom = 0 (strictly flush junction, zero overlap)
  boxes.push({ x: wingW_cx, yBottom: 0, z: wingW_cz, sx: wingW_sx + 0.24, sy: 0.34, sz: wingW_sz + 0.24, color: ADOBE_PLINTH, finish: 'stone' });
  boxes.push({ x: wingE_cx + 0.12, yBottom: 0, z: wingE_cz, sx: wingE_sx, sy: 0.3, sz: wingE_sz + 0.24, color: ADOBE_PLINTH, finish: 'stone' });

  // Main upper walls & lower teal sari-sari wooden wainscoting cleanly stacked without coplanar overlap
  boxes.push({ x: wingW_cx, yBottom: 0.34, z: wingW_cz, sx: wingW_sx, sy: wingW_H - 0.34, sz: wingW_sz, color: WALL_OCHRE, finish: 'matte' });
  boxes.push({ x: wingE_cx, yBottom: 1.24, z: wingE_cz, sx: wingE_sx, sy: wingE_H - 1.24, sz: wingE_sz, color: WALL_OCHRE_SHADE, finish: 'matte' });
  boxes.push({ x: wingE_cx, yBottom: 0.3, z: wingE_cz, sx: wingE_sx + 0.12, sy: 0.94, sz: wingE_sz + 0.12, color: WALL_TEAL, finish: 'matte' });

  // Alternating limestone corner quoins (skipping inner L-junction corners to eliminate clipping)
  addCornerQuoins(boxes, {
    cx: wingW_cx,
    cz: wingW_cz,
    yBottom: 0.34,
    sx: wingW_sx,
    sy: wingW_H - 0.34,
    sz: wingW_sz,
    colorA: STONE_QUOIN,
    colorB: STONE_ALT,
    finish: 'stone',
    quoinSize: 0.25,
    courseHeight: 0.44,
    skipCorners: ['+X-Z'],
  });
  addCornerQuoins(boxes, {
    cx: wingE_cx,
    cz: wingE_cz,
    yBottom: 1.24,
    sx: wingE_sx,
    sy: wingE_H - 1.24,
    sz: wingE_sz,
    colorA: STONE_QUOIN,
    colorB: STONE_ALT,
    finish: 'stone',
    quoinSize: 0.24,
    courseHeight: 0.44,
    skipCorners: ['-X-Z', '-X+Z'],
  });

  // Glowing open courtyard doorway cleanly on wingW +X wall (z = 1.05, clear of wingE junction & quoins)
  const westFrontX = wingW_cx + wingW_sx * 0.5;
  boxes.push({ x: westFrontX + 0.42, yBottom: 0, z: 1.05, sx: 0.98, sy: 0.08, sz: 1.24, color: STEP_STONE, finish: 'stone' });
  boxes.push({ x: westFrontX + 0.06, yBottom: 0.32, z: 1.05, sx: 0.14, sy: 1.64, sz: 1.06, color: WOOD_DARK, finish: 'wood' });
  boxes.push({ x: westFrontX + 0.12, yBottom: 1.88, z: 1.05, sx: 0.22, sy: 0.16, sz: 1.22, color: WOOD_DARK, finish: 'wood' });
  boxes.push({ x: westFrontX + 0.1, yBottom: 0.38, z: 1.05, sx: 0.08, sy: 1.44, sz: 0.78, color: WARM_GLOW, finish: 'emissive' });

  // Iconic Sari-Sari Bintana counter with iron rehas grille & colorful Garapon candy jars (+X)
  const storeFrontX = wingE_cx + wingE_sx * 0.5;
  boxes.push({ x: storeFrontX + 0.34, yBottom: 0, z: -1.55, sx: 0.95, sy: 0.08, sz: 2.5, color: STEP_STONE, finish: 'stone' });
  boxes.push({ x: storeFrontX + 0.18, yBottom: 1.05, z: -1.55, sx: 0.48, sy: 0.14, sz: 2.35, color: WOOD_LIGHT, finish: 'wood' });
  boxes.push({ x: storeFrontX + 0.05, yBottom: 1.19, z: -1.55, sx: 0.08, sy: 0.85, sz: 2.08, color: WARM_GLOW, finish: 'emissive' });
  for (let g = 0; g < 5; g++) {
    boxes.push({ x: storeFrontX + 0.14, yBottom: 1.19, z: -2.4 + g * 0.42, sx: 0.05, sy: 0.84, sz: 0.05, color: REHAS_IRON, finish: 'metal' });
  }
  const jarPalette = [JAR_GOLD, JAR_BERRY, JAR_MINT, 0xff8a3d, JAR_GOLD];
  for (let i = 0; i < 5; i++) {
    boxes.push({ x: storeFrontX + 0.29, yBottom: 1.19, z: -2.35 + i * 0.4, sx: 0.18, sy: 0.3, sz: 0.18, color: jarPalette[i], finish: 'matte' });
  }

  // Blue corrugated yero awning over East tindahan counter (+X)
  addStripedAwning(boxes, {
    wallX: storeFrontX,
    wallZ: -1.55,
    yTop: floor2Y + 0.08,
    face: '+X',
    width: 2.65,
    depth: 0.88,
    drop: 0.38,
    stripeCount: 6,
    colorA: YERO_BLUE,
    colorB: 0x3b86c9,
    trimColor: WOOD_DARK,
    animTag: 'awning_x_0',
  });

  // Fiesta red-and-cream striped cloth awning on South wall (+Z) shading a wooden Bangko bench
  const southWallZ = wingW_cz + wingW_sz * 0.5;
  addStripedAwning(boxes, {
    wallX: -1.75,
    wallZ: southWallZ,
    yTop: 1.65,
    face: '+Z',
    width: 2.45,
    depth: 0.82,
    drop: 0.42,
    stripeCount: 8,
    colorA: AWNING_RED,
    colorB: AWNING_CREAM,
    trimColor: WOOD_DARK,
    animTag: 'awning_z_0',
  });
  for (const lx of [-2.55, -0.95]) {
    boxes.push({ x: lx, yBottom: 0, z: southWallZ + 0.48, sx: 0.18, sy: 0.38, sz: 0.44, color: WOOD_DARK, finish: 'wood' });
  }
  boxes.push({ x: -1.75, yBottom: 0.38, z: southWallZ + 0.48, sx: 1.95, sy: 0.1, sz: 0.48, color: WOOD_LIGHT, finish: 'wood' });

  // Classic Red Beverage Chest Cooler + Stacked Green Bottle Crate & Open Sako Rice Sack (all at yBottom = 0)
  boxes.push({ x: 1.45, yBottom: 0, z: 0.95, sx: 0.82, sy: 1.28, sz: 0.74, color: COOLER_RED, finish: 'matte' });
  boxes.push({ x: 1.45, yBottom: 1.28, z: 0.95, sx: 0.88, sy: 0.12, sz: 0.78, color: COOLER_WHITE, finish: 'matte' });
  boxes.push({ x: 1.45, yBottom: 0, z: 1.82, sx: 0.62, sy: 0.42, sz: 0.54, color: CRATE_GREEN, finish: 'matte' });
  boxes.push({ x: 2.15, yBottom: 0, z: -2.95, sx: 0.62, sy: 0.76, sz: 0.62, color: SAKO_RICE, finish: 'matte' });
  boxes.push({ x: 2.15, yBottom: 0.76, z: -2.95, sx: 0.44, sy: 0.12, sz: 0.44, color: 0xf5f1e6, finish: 'matte' });

  // Second Floor: Warm Capiz-Shell Sliding Windows + Hardwood Balconies with Potted Gumamela
  addRecessedWindow(boxes, {
    wallX: storeFrontX,
    wallZ: -1.55,
    yBottom: floor2Y + 0.24,
    face: '+X',
    width: 1.9,
    height: 1.02,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [CAPIZ_SOFT, WARM_GLOW],
    cols: 3,
    rows: 2,
    shuttersColor: WALL_TEAL,
  });
  addVoxelBalcony(boxes, {
    wallX: storeFrontX,
    wallZ: -1.55,
    yBottom: floor2Y + 0.08,
    face: '+X',
    width: 2.45,
    depth: 0.82,
    railHeight: 0.56,
    deckColor: WOOD_LIGHT,
    railColor: WOOD_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });
  addPottedPlant(boxes, { x: storeFrontX + 0.42, yBottom: floor2Y + 0.2, z: -2.42, bloomColor: 0xe8437a, scale: 0.78 });

  // Courtyard upper Capiz window & balcony on West wing (+X)
  addRecessedWindow(boxes, {
    wallX: westFrontX,
    wallZ: 1.05,
    yBottom: floor2Y + 0.42,
    face: '+X',
    width: 1.15,
    height: 1.3,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [CAPIZ_SOFT, WARM_GLOW],
    cols: 2,
    rows: 2,
  });
  addVoxelBalcony(boxes, {
    wallX: westFrontX,
    wallZ: 1.05,
    yBottom: floor2Y + 0.14,
    face: '+X',
    width: 1.55,
    depth: 0.72,
    railHeight: 0.58,
    deckColor: WOOD_LIGHT,
    railColor: WOOD_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });

  // South-West upper Capiz window with wooden shutters
  addRecessedWindow(boxes, {
    wallX: -1.45,
    wallZ: southWallZ,
    yBottom: floor2Y + 0.46,
    face: '+Z',
    width: 1.85,
    height: 1.24,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [WARM_GLOW, CAPIZ_SOFT],
    cols: 3,
    rows: 2,
    shuttersColor: WALL_TEAL,
    miniAwningColor: TEJA_MID,
  });

  // Climbing tropical vines + potted bougainvillea grounded cleanly at yBottom = 0
  addClimbingVine(boxes, {
    x: storeFrontX + 0.2,
    yBottom: 0.36,
    z: -3.38,
    height: 3.1,
    driftX: 0.0,
    driftZ: 0.34,
  });
  addPottedPlant(boxes, { x: -3.25, yBottom: 0, z: 2.75, bloomColor: 0xe8437a, scale: 1.0 });
  addPottedPlant(boxes, { x: 2.45, yBottom: 0, z: 2.25, bloomColor: 0xf28c28, scale: 0.92 });

  // Wide-eaved Filipino Terracotta Clay-Tile (Teja) Hipped Roofs strictly separated horizontally & vertically
  addFilipinoHippedRoof(boxes, {
    cx: wingW_cx,
    cz: wingW_cz,
    baseY: wingW_H,
    baseSx: wingW_sx + 0.9,
    baseSz: wingW_sz + 0.9,
    tiers: 4,
    tierHeight: 0.36,
    colors: [TEJA_DARK, TEJA_MID, TEJA_LIGHT, TEJA_MID],
    trimColor: WOOD_DARK,
    finish: 'matte',
  });
  addFilipinoHippedRoof(boxes, {
    cx: wingE_cx + 0.32,
    cz: wingE_cz,
    baseY: wingE_H,
    baseSx: wingE_sx + 0.25,
    baseSz: wingE_sz + 0.78,
    tiers: 3,
    tierHeight: 0.24,
    colors: [TEJA_MID, TEJA_LIGHT, TEJA_DARK],
    trimColor: WOOD_DARK,
    finish: 'matte',
  });

  // Warm wooden plaza farol lamps grounded at yBottom = 0
  addLanternPost(boxes, {
    x: -3.75,
    yBottom: 0,
    z: 3.45,
    height: 2.35,
    armDirX: 1,
    postColor: WOOD_DARK,
    glowColor: WARM_GLOW,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });
  addLanternPost(boxes, {
    x: 3.45,
    yBottom: 0,
    z: 2.05,
    height: 2.2,
    armDirZ: -1,
    postColor: WOOD_DARK,
    glowColor: WARM_GLOW,
    metalPost: false,
    lanternAnimTag: 'lantern_1',
  });

  return boxes;
}

/**
 * Maglalako – Vendor Stall (Old-Time Filipino Palengke Kiosk & Covered Kariton,
 * grounded directly at yBottom = 0 with no artificial square tile floor)
 */
export function buildVendorStallBoxes(): BuildingVoxelBox[] {
  const STEP_STONE = 0x7d7263;
  const STONE_QUOIN = 0xd9cfc0;
  const WOOD_DARK = 0x422816;
  const WOOD_MID = 0x784c2a;
  const WOOD_LIGHT = 0xa36e42;
  const WALL_CREAM = 0xede0c5;
  const BAMBOO = 0xc9a361;
  const STRIPE_A = 0xc2382b;
  const STRIPE_B = 0xf5e8cb;
  const TEJA_DARK = 0x853822;
  const TEJA_MID = 0xa64a2c;
  const TEJA_LIGHT = 0xc2613a;
  const MANGO = 0xf5b731;
  const COCONUT = 0x528f3d;
  const PAPAYA = 0xe86c2c;
  const BANANA = 0xedd54a;
  const TEXTILE = 0x2f6096;
  const BRASS = 0xdca84a;
  const LANTERN = 0xffc454;

  const boxes: BuildingVoxelBox[] = [];

  // Corner 2-Story Filipino Palengke Kiosk House (North-West quadrant) seated directly at yBottom = 0
  const kx = -2.25;
  const kz = -2.25;
  const kw = 3.6;
  const kd = 3.4;
  boxes.push({ x: kx, yBottom: 0, z: kz, sx: kw + 0.24, sy: 0.28, sz: kd + 0.24, color: STEP_STONE, finish: 'stone' });
  boxes.push({ x: kx, yBottom: 0.28, z: kz, sx: kw, sy: 1.72, sz: kd, color: WOOD_MID, finish: 'wood' });
  boxes.push({ x: kx, yBottom: 2.0, z: kz, sx: kw, sy: 1.75, sz: kd, color: WALL_CREAM, finish: 'matte' });
  addCornerQuoins(boxes, {
    cx: kx,
    cz: kz,
    yBottom: 0.28,
    sx: kw,
    sy: 1.62,
    sz: kd,
    colorA: STONE_QUOIN,
    colorB: WOOD_DARK,
    finish: 'stone',
    quoinSize: 0.24,
    courseHeight: 0.4,
  });
  addCornerQuoins(boxes, {
    cx: kx,
    cz: kz,
    yBottom: 2.08,
    sx: kw,
    sy: 1.65,
    sz: kd,
    colorA: STONE_QUOIN,
    colorB: WOOD_DARK,
    finish: 'stone',
    quoinSize: 0.24,
    courseHeight: 0.4,
  });
  addHorizontalCornice(boxes, {
    cx: kx,
    cz: kz,
    yBottom: 1.92,
    sx: kw,
    sz: kd,
    height: 0.14,
    overhang: 0.12,
    color: WOOD_DARK,
    finish: 'wood',
  });

  // Recessed glowing upper Capiz loft windows & timber balcony on kiosk
  addRecessedWindow(boxes, {
    wallX: kx + kw * 0.5,
    wallZ: kz,
    yBottom: 2.34,
    face: '+X',
    width: 1.65,
    height: 1.02,
    frameColor: WOOD_DARK,
    sillColor: STONE_QUOIN,
    paneColors: [LANTERN, 0xffe49c],
    cols: 2,
    rows: 2,
    shuttersColor: STRIPE_A,
  });
  addVoxelBalcony(boxes, {
    wallX: kx + kw * 0.5,
    wallZ: kz,
    yBottom: 2.04,
    face: '+X',
    width: 2.3,
    depth: 0.72,
    railHeight: 0.56,
    deckColor: WOOD_LIGHT,
    railColor: WOOD_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });
  addPottedPlant(boxes, { x: kx + kw * 0.5 + 0.4, yBottom: 2.16, z: kz - 0.84, bloomColor: 0xe8437a, scale: 0.65 });

  // Striped market awnings on both +X and +Z kiosk facades
  addStripedAwning(boxes, {
    wallX: kx + kw * 0.5,
    wallZ: kz,
    yTop: 1.85,
    face: '+X',
    width: 2.6,
    depth: 0.9,
    drop: 0.38,
    stripeCount: 7,
    colorA: STRIPE_A,
    colorB: STRIPE_B,
    trimColor: WOOD_DARK,
    animTag: 'awning_x_0',
  });
  addStripedAwning(boxes, {
    wallX: kx,
    wallZ: kz + kd * 0.5,
    yTop: 1.85,
    face: '+Z',
    width: 2.5,
    depth: 0.85,
    drop: 0.38,
    stripeCount: 7,
    colorA: STRIPE_A,
    colorB: STRIPE_B,
    trimColor: WOOD_DARK,
    animTag: 'awning_z_0',
  });

  addClimbingVine(boxes, {
    x: kx - kw * 0.5 - 0.26,
    yBottom: 0.36,
    z: kz + kd * 0.5 + 0.22,
    height: 3.3,
    driftX: 0.18,
    driftZ: 0.0,
  });

  // Wide-eaved Filipino clay-tile (Teja) roof over Palengke kiosk
  addFilipinoHippedRoof(boxes, {
    cx: kx,
    cz: kz,
    baseY: 3.75,
    baseSx: kw + 0.95,
    baseSz: kd + 0.95,
    tiers: 4,
    tierHeight: 0.34,
    colors: [TEJA_DARK, TEJA_MID, TEJA_LIGHT, TEJA_MID],
    trimColor: WOOD_DARK,
    finish: 'matte',
  });

  // Hero Front-Right Covered Kariton Cart with 12-segment spoked wooden wheels grounded flush at y = 0
  const cx = 1.62;
  const cz = 1.18;
  for (const wz of [cz - 1.72, cz + 1.72]) {
    addSpokedWheelBoxes(boxes, {
      cx,
      cy: 0.62,
      cz: wz,
      radius: 0.62,
      thickness: 0.22,
      rimColor: WOOD_DARK,
      spokeColor: WOOD_LIGHT,
      hubColor: BRASS,
    });
  }
  boxes.push({ x: cx, yBottom: 0.56, z: cz, sx: 0.18, sy: 0.18, sz: 3.4, color: WOOD_DARK, finish: 'wood' });

  const bedY = 0.66;
  boxes.push({ x: cx, yBottom: bedY, z: cz, sx: 3.15, sy: 0.24, sz: 3.1, color: WOOD_DARK, finish: 'wood' });
  boxes.push({ x: cx, yBottom: bedY + 0.24, z: cz, sx: 2.9, sy: 0.52, sz: 2.85, color: BAMBOO, finish: 'matte' });
  boxes.push({ x: cx + 0.1, yBottom: bedY + 0.76, z: cz, sx: 3.2, sy: 0.14, sz: 3.05, color: WOOD_MID, finish: 'wood' });
  const counterY = bedY + 0.9;

  for (const px of [cx - 1.35, cx + 1.35]) {
    for (const pz of [cz - 1.3, cz + 1.3]) {
      boxes.push({ x: px, yBottom: counterY, z: pz, sx: 0.18, sy: 1.75, sz: 0.18, color: BAMBOO, finish: 'wood' });
    }
  }

  // Bilao trays filled with colorful mangoes, coconuts, papayas, bananas & woven inabel textiles
  const bilaoSpecs = [
    { x: cx + 0.72, z: cz - 0.75, goods: MANGO, accent: 0xf7cf65 },
    { x: cx + 0.72, z: cz + 0.55, goods: COCONUT, accent: 0x3b6e29 },
    { x: cx - 0.48, z: cz - 0.72, goods: PAPAYA, accent: 0xf5924c },
    { x: cx - 0.48, z: cz + 0.55, goods: TEXTILE, accent: STRIPE_A },
  ];
  for (const b of bilaoSpecs) {
    boxes.push({ x: b.x, yBottom: counterY, z: b.z, sx: 0.88, sy: 0.16, sz: 0.88, color: BAMBOO, finish: 'matte' });
    for (const [ox, oz, h, col] of [
      [-0.17, -0.17, 0.24, b.goods],
      [0.17, -0.17, 0.28, b.accent],
      [-0.17, 0.17, 0.26, b.accent],
      [0.17, 0.17, 0.22, b.goods],
    ] as const) {
      boxes.push({ x: b.x + ox, yBottom: counterY + 0.16, z: b.z + oz, sx: 0.24, sy: h, sz: 0.24, color: col, finish: 'matte' });
    }
    boxes.push({ x: b.x, yBottom: counterY + 0.28, z: b.z, sx: 0.24, sy: 0.24, sz: 0.24, color: b.goods, finish: 'matte' });
  }

  // Striped Kariton canvas roof & suspended swaying brass lanterns
  const cartRoofY = counterY + 1.79;
  boxes.push({ x: cx, yBottom: cartRoofY - 0.04, z: cz, sx: 3.4, sy: 0.04, sz: 3.3, color: WOOD_DARK, finish: 'wood' });
  for (let tier = 0; tier < 3; tier++) {
    const tY = cartRoofY + tier * 0.28;
    const tSx = 3.7 - tier * 0.85;
    const totalLen = 3.6 - tier * 0.35;
    const stripeCount = 6;
    const stripeLen = totalLen / stripeCount;
    for (let s = 0; s < stripeCount; s++) {
      const sz = cz + (s - (stripeCount - 1) / 2) * stripeLen;
      const col = (s + tier) % 2 === 0 ? STRIPE_A : STRIPE_B;
      boxes.push({ x: cx, yBottom: tY, z: sz, sx: tSx, sy: 0.28, sz: stripeLen, color: col, finish: 'matte' });
    }
  }
  const cartLanternZ = [cz - 1.25, cz + 1.25] as const;
  for (let i = 0; i < cartLanternZ.length; i++) {
    const lz = cartLanternZ[i];
    const lTag = `cart_lantern_${i}`;
    const lPivot: readonly [number, number, number] = [cx + 1.6, cartRoofY, lz];
    boxes.push({ x: cx + 1.6, yBottom: cartRoofY - 0.12, z: lz, sx: 0.05, sy: 0.14, sz: 0.05, color: WOOD_DARK, finish: 'metal', animTag: lTag, pivot: lPivot });
    boxes.push({ x: cx + 1.6, yBottom: cartRoofY - 0.18, z: lz, sx: 0.3, sy: 0.06, sz: 0.3, color: BRASS, finish: 'metal', animTag: lTag, pivot: lPivot });
    boxes.push({ x: cx + 1.6, yBottom: cartRoofY - 0.5, z: lz, sx: 0.24, sy: 0.32, sz: 0.24, color: LANTERN, finish: 'emissive', animTag: lTag, pivot: lPivot });
  }

  // Crates of bananas, potted gumamela & wooden lantern grounded at yBottom = 0
  boxes.push({ x: 3.45, yBottom: 0, z: -2.2, sx: 1.05, sy: 0.54, sz: 1.25, color: WOOD_MID, finish: 'wood' });
  for (const [ox, oz] of [
    [-0.2, -0.25],
    [0.2, -0.2],
    [0.0, 0.22],
  ] as const) {
    boxes.push({ x: 3.45 + ox, yBottom: 0.54, z: -2.2 + oz, sx: 0.34, sy: 0.32, sz: 0.34, color: BANANA, finish: 'matte' });
  }
  addPottedPlant(boxes, { x: -3.85, yBottom: 0, z: 3.4, bloomColor: 0xf58231, scale: 0.95 });
  addLanternPost(boxes, {
    x: -3.95,
    yBottom: 0,
    z: 1.85,
    height: 2.35,
    armDirX: 1,
    postColor: WOOD_DARK,
    glowColor: LANTERN,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  return boxes;
}
