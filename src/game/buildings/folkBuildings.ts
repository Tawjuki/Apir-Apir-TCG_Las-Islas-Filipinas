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
  addStripedAwning,
  addVoxelBalcony,
  type BuildingVoxelBox,
} from './types';

/**
 * Duwende – Underground Den (mossy balete glade & enchanted hillside burrow grounded at y=0)
 */
export function buildUndergroundDenBoxes(): BuildingVoxelBox[] {
  const GRASS = 0x4b7838;
  const GRASS_LIGHT = 0x649949;
  const MOSS_STONE = 0x566158;
  const STONE_LIGHT = 0x869488;
  const SOIL = 0x4d3420;
  const TIMBER = 0x4d2d18;
  const TIMBER_LIGHT = 0x7d4c2a;
  const WALL_CREAM = 0xebe0c7;
  const DOOR_RED = 0xb33429;
  const IRON = 0x2a3038;
  const BRASS = 0xe8b84b;
  const MUSHROOM_STEM = 0xf2e8d5;
  const MUSHROOM_CAP = 0xcc362b;
  const CRYSTAL_GLOW = 0x45e0c6;
  const AMETHYST_GLOW = 0xb86bff;
  const WARM_GLOW = 0xffb84d;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  // Stepped grassy hillside earth mound on West (-X)
  const mx = -1.25;
  const mz = -0.15;
  const moundTiers = [
    { x: mx, y: 0, sx: 6.4, sy: 0.85, sz: 7.6, color: SOIL, finish: 'matte' as const },
    { x: mx - 0.15, y: 0.85, sx: 5.8, sy: 0.85, sz: 6.8, color: GRASS, finish: 'matte' as const },
    { x: mx - 0.3, y: 1.7, sx: 4.9, sy: 0.82, sz: 5.8, color: GRASS_LIGHT, finish: 'matte' as const },
    { x: mx - 0.45, y: 2.52, sx: 3.85, sy: 0.72, sz: 4.5, color: GRASS, finish: 'matte' as const },
    { x: mx - 0.55, y: 3.24, sx: 2.65, sy: 0.6, sz: 3.1, color: GRASS_LIGHT, finish: 'matte' as const },
    { x: mx - 0.65, y: 3.84, sx: 1.55, sy: 0.46, sz: 1.9, color: GRASS, finish: 'matte' as const },
  ];
  for (const tier of moundTiers) {
    boxes.push({
      x: tier.x,
      yBottom: topY + tier.y,
      z: mz,
      sx: tier.sx,
      sy: tier.sy,
      sz: tier.sz,
      color: tier.color,
      finish: tier.finish,
    });
  }

  // Projecting Burrow Cottage Facade nestled into East/South hillside slope (wider fd = 4.6 for crisp door/window spacing)
  const fx = 0.75;
  const fz = -0.15;
  const fw = 2.6;
  const fd = 4.6;
  boxes.push({ x: fx, yBottom: topY, z: fz, sx: fw, sy: 2.35, sz: fd, color: WALL_CREAM, finish: 'matte' });
  addCornerQuoins(boxes, {
    cx: fx,
    cz: fz,
    yBottom: topY,
    sx: fw,
    sy: 2.24,
    sz: fd,
    colorA: STONE_LIGHT,
    colorB: MOSS_STONE,
    finish: 'stone',
    quoinSize: 0.24,
    courseHeight: 0.38,
  });
  addHorizontalCornice(boxes, {
    cx: fx,
    cz: fz,
    yBottom: topY + 2.28,
    sx: fw,
    sz: fd,
    height: 0.16,
    overhang: 0.14,
    color: TIMBER,
    finish: 'wood',
  });
  // Turf-covered cottage brow roof
  boxes.push({ x: fx - 0.15, yBottom: topY + 2.44, z: fz, sx: fw + 0.3, sy: 0.34, sz: fd + 0.3, color: GRASS_LIGHT, finish: 'matte' });

  // Cleanly separated glowing hearth threshold & hinged ajar crimson narra door (zero Z-fighting)
  const doorX = fx + fw * 0.5;
  boxes.push({ x: doorX, yBottom: topY, z: fz, sx: 0.34, sy: 1.94, sz: 1.56, color: TIMBER, finish: 'wood' });
  boxes.push({ x: doorX + 0.08, yBottom: topY + 1.94, z: fz, sx: 0.4, sy: 0.22, sz: 1.72, color: STONE_LIGHT, finish: 'stone' });
  boxes.push({ x: doorX + 0.16, yBottom: topY + 0.12, z: fz + 0.3, sx: 0.12, sy: 1.56, sz: 0.64, color: WARM_GLOW, finish: 'emissive' });

  const doorPivot: readonly [number, number, number] = [doorX + 0.24, topY + 0.92, fz - 0.68];
  boxes.push({
    x: doorX + 0.24,
    yBottom: topY + 0.08,
    z: fz - 0.34,
    sx: 0.16,
    sy: 1.66,
    sz: 0.68,
    color: DOOR_RED,
    finish: 'wood',
    animTag: 'door',
    pivot: doorPivot,
  });
  for (const hy of [0.44, 1.28]) {
    boxes.push({
      x: doorX + 0.34,
      yBottom: topY + hy,
      z: fz - 0.48,
      sx: 0.06,
      sy: 0.12,
      sz: 0.38,
      color: IRON,
      finish: 'metal',
      animTag: 'door',
      pivot: doorPivot,
    });
  }
  boxes.push({
    x: doorX + 0.35,
    yBottom: topY + 0.85,
    z: fz - 0.1,
    sx: 0.1,
    sy: 0.16,
    sz: 0.14,
    color: BRASS,
    finish: 'metal',
    animTag: 'door',
    pivot: doorPivot,
  });

  // Recessed Capiz/stained-glass cottage bay windows cleanly clear of doorway lintel
  for (const wz of [fz - 1.56, fz + 1.56]) {
    addRecessedWindow(boxes, {
      wallX: doorX,
      wallZ: wz,
      yBottom: topY + 0.72,
      face: '+X',
      width: 0.78,
      height: 1.0,
      frameColor: TIMBER,
      sillColor: STONE_LIGHT,
      paneColors: [WARM_GLOW, CRYSTAL_GLOW, 0xffe49c, AMETHYST_GLOW],
      cols: 2,
      rows: 2,
      miniAwningColor: MUSHROOM_CAP,
    });
  }
  addRecessedWindow(boxes, {
    wallX: fx + 0.2,
    wallZ: fz + fd * 0.5,
    yBottom: topY + 1.06,
    face: '+Z',
    width: 1.22,
    height: 1.0,
    frameColor: TIMBER,
    sillColor: STONE_LIGHT,
    paneColors: [WARM_GLOW, CRYSTAL_GLOW],
    cols: 2,
    rows: 2,
    shuttersColor: DOOR_RED,
  });

  // Hillside timber terrace balcony tucked on upper South slope (+Z)
  addVoxelBalcony(boxes, {
    wallX: fx + 0.2,
    wallZ: fz + fd * 0.5,
    yBottom: topY + 0.6,
    face: '+Z',
    width: 2.1,
    depth: 0.74,
    railHeight: 0.56,
    deckColor: TIMBER_LIGHT,
    railColor: TIMBER,
    deckFinish: 'wood',
    railFinish: 'wood',
  });
  addPottedPlant(boxes, { x: fx - 0.44, yBottom: topY + 0.72, z: fz + fd * 0.5 + 0.34, bloomColor: 0xe8437a, scale: 0.62 });

  // Climbing emerald vines up the stone quoins & hillside chimney
  addClimbingVine(boxes, {
    x: doorX + 0.24,
    yBottom: topY + 0.24,
    z: fz - fd * 0.5 - 0.24,
    height: 2.3,
    driftX: -0.1,
    driftZ: 0.16,
  });
  addClimbingVine(boxes, {
    x: -2.42,
    yBottom: topY + 4.32,
    z: -0.5,
    height: 0.95,
    driftX: 0.0,
    driftZ: 0.1,
  });

  // Stepped mossy flagstone path leading East (+X) from threshold
  boxes.push({ x: 2.65, yBottom: topY, z: fz, sx: 0.9, sy: 0.16, sz: 2.05, color: MOSS_STONE, finish: 'stone' });
  boxes.push({ x: 3.45, yBottom: topY, z: fz - 0.3, sx: 0.65, sy: 0.1, sz: 0.85, color: STONE_LIGHT, finish: 'stone' });
  boxes.push({ x: 3.7, yBottom: topY, z: fz + 0.45, sx: 0.58, sy: 0.08, sz: 0.74, color: MOSS_STONE, finish: 'stone' });

  // Stone cottage chimney with glowing hearth vent & drifting hearth smoke puffs on mound peak
  boxes.push({ x: -1.85, yBottom: topY + 4.3, z: -0.5, sx: 0.72, sy: 0.92, sz: 0.72, color: MOSS_STONE, finish: 'stone' });
  boxes.push({ x: -1.85, yBottom: topY + 5.22, z: -0.5, sx: 0.88, sy: 0.2, sz: 0.88, color: STONE_LIGHT, finish: 'stone' });
  boxes.push({ x: -1.85, yBottom: topY + 5.42, z: -0.5, sx: 0.42, sy: 0.1, sz: 0.42, color: WARM_GLOW, finish: 'emissive' });
  const smokeSizes = [0.32, 0.26, 0.22];
  const smokeCols = [0xdbe8df, 0xc4d9cc, 0xe8f2eb];
  for (let s = 0; s < smokeSizes.length; s++) {
    const syBase = topY + 5.56 + s * 0.34;
    boxes.push({
      x: -1.85,
      yBottom: syBase,
      z: -0.5,
      sx: smokeSizes[s],
      sy: smokeSizes[s],
      sz: smokeSizes[s],
      color: smokeCols[s],
      finish: 'matte',
      animTag: `smoke_${s}`,
      pivot: [-1.85, syBase + smokeSizes[s] * 0.5, -0.5],
    });
  }

  // 6 Spotted Crimson-and-Cream Toadstool Mushrooms
  for (const m of [
    { x: -1.0, y: topY + 4.3, z: 0.45, scale: 1.0 },
    { x: -2.6, y: topY + 2.52, z: -2.55, scale: 0.84 },
    { x: 2.35, y: topY, z: -3.1, scale: 0.92 },
    { x: 1.2, y: topY + 2.78, z: 0.75, scale: 0.68 },
    { x: -2.85, y: topY + 2.52, z: 2.42, scale: 0.76 },
    { x: 3.65, y: topY, z: 1.85, scale: 0.66 },
  ]) {
    const baseY = m.y;
    const s = m.scale;
    boxes.push({ x: m.x, yBottom: baseY, z: m.z, sx: 0.34 * s, sy: 0.66 * s, sz: 0.34 * s, color: MUSHROOM_STEM, finish: 'matte' });
    boxes.push({ x: m.x, yBottom: baseY + 0.66 * s, z: m.z, sx: 1.04 * s, sy: 0.38 * s, sz: 1.04 * s, color: MUSHROOM_CAP, finish: 'matte' });
    boxes.push({ x: m.x + 0.24 * s, yBottom: baseY + 1.04 * s, z: m.z - 0.14 * s, sx: 0.24 * s, sy: 0.13 * s, sz: 0.24 * s, color: MUSHROOM_STEM, finish: 'matte' });
    boxes.push({ x: m.x - 0.24 * s, yBottom: baseY + 1.04 * s, z: m.z + 0.2 * s, sx: 0.2 * s, sy: 0.11 * s, sz: 0.2 * s, color: MUSHROOM_STEM, finish: 'matte' });
  }

  // Floating enchanted cavern crystals hovering over spaced stone socket pedestals
  const crystalSpecs = [
    [2.65, -2.65, 0.98, CRYSTAL_GLOW],
    [3.24, -2.28, 0.68, AMETHYST_GLOW],
    [2.82, -1.82, 0.52, CRYSTAL_GLOW],
    [-3.95, -4.38, 0.78, CRYSTAL_GLOW],
    [-3.15, -4.38, 0.52, AMETHYST_GLOW],
  ] as const;
  for (let i = 0; i < crystalSpecs.length; i++) {
    const [cx, cz, h, col] = crystalSpecs[i];
    const pedH = 0.12 + (i % 3) * 0.025;
    boxes.push({ x: cx, yBottom: topY, z: cz, sx: 0.42, sy: pedH, sz: 0.42, color: MOSS_STONE, finish: 'stone' });
    const shardH = Math.max(0.36, h - pedH);
    const shardY = topY + pedH + 0.06;
    boxes.push({
      x: cx,
      yBottom: shardY,
      z: cz,
      sx: 0.32,
      sy: shardH,
      sz: 0.32,
      color: col,
      finish: 'emissive',
      animTag: `crystal_${i}`,
      pivot: [cx, shardY + shardH * 0.5, cz],
    });
  }

  // Brass-bound treasure chest overflowing with gold + swaying glade wooden lantern & fern tufts
  boxes.push({ x: 2.95, yBottom: topY, z: 2.95, sx: 1.12, sy: 0.6, sz: 0.86, color: TIMBER, finish: 'wood' });
  boxes.push({ x: 3.04, yBottom: topY + 0.62, z: 2.95, sx: 0.72, sy: 0.2, sz: 0.66, color: BRASS, finish: 'metal' });
  boxes.push({ x: 3.1, yBottom: topY + 0.82, z: 2.9, sx: 0.4, sy: 0.16, sz: 0.34, color: WARM_GLOW, finish: 'emissive' });
  boxes.push({ x: 2.55, yBottom: topY + 0.6, z: 2.95, sx: 0.22, sy: 0.54, sz: 0.86, color: TIMBER_LIGHT, finish: 'wood' });

  addLanternPost(boxes, {
    x: 3.75,
    yBottom: topY,
    z: -1.45,
    height: 2.1,
    armDirX: -1,
    postColor: TIMBER,
    glowColor: CRYSTAL_GLOW,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });
  addFoliageTuft(boxes, 3.85, topY, -3.5, [GRASS, GRASS_LIGHT, 0x87c963], 0.95);
  addFoliageTuft(boxes, -3.85, topY, 3.75, [GRASS, GRASS_LIGHT], 0.9);
  addFoliageTuft(boxes, 1.35, topY, 3.9, [GRASS, GRASS_LIGHT, 0xe8c44d], 0.85);

  return boxes;
}

/**
 * Nuno sa Punso – Punso Shrine (sacred earthen ant-mound & 2-tier Capiz Dambana grounded at y=0)
 */
export function buildPunsoShrineBoxes(): BuildingVoxelBox[] {
  const MOSS_TURF = 0x3b6336;
  const MOSS_BRIGHT = 0x528246;
  const RIVER_STONE = 0x5d646b;
  const STONE_LIGHT = 0x858e96;
  const MOUND_DEEP = 0x3d2817;
  const MOUND_MID = 0x573a22;
  const MOUND_LIGHT = 0x735032;
  const ROOT_DARK = 0x2b1b10;
  const ALTAR_WOOD = 0x54311a;
  const ALTAR_LIGHT = 0x87532e;
  const CAPIZ_GLOW = 0xfff0c2;
  const BANANA_LEAF = 0x5a9e3b;
  const CANDLE_GLOW = 0xffae38;
  const SPIRIT_WISP = 0x5ef2a8;
  const ROOF_DARK = 0x3a2415;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  // River-stone cairns framing the sacred clearing
  for (const [rx, rz, sx, sy, sz, col] of [
    [-3.6, -3.5, 0.94, 0.56, 0.82, RIVER_STONE],
    [-3.05, -3.88, 0.54, 0.36, 0.56, STONE_LIGHT],
    [-3.8, 3.3, 0.9, 0.64, 0.86, RIVER_STONE],
    [-3.25, 3.85, 0.54, 0.36, 0.52, STONE_LIGHT],
    [3.5, -3.45, 0.84, 0.52, 0.76, RIVER_STONE],
    [3.45, 3.55, 0.8, 0.46, 0.88, RIVER_STONE],
  ] as const) {
    boxes.push({ x: rx, yBottom: topY, z: rz, sx, sy, sz, color: col, finish: 'stone' });
  }

  // Sacred organic Punso ant-mound spire (-X)
  const px = -1.25;
  const pz = -0.1;
  const moundLayers = [
    { sx: 5.1, sy: 0.72, sz: 5.5, ox: 0.0, oz: 0.0, col: MOUND_DEEP },
    { sx: 4.25, sy: 0.75, sz: 4.6, ox: -0.1, oz: 0.05, col: MOUND_MID },
    { sx: 3.4, sy: 0.78, sz: 3.7, ox: -0.2, oz: -0.05, col: MOUND_DEEP },
    { sx: 2.65, sy: 0.82, sz: 2.85, ox: -0.15, oz: 0.08, col: MOUND_MID },
    { sx: 1.95, sy: 0.84, sz: 2.05, ox: -0.22, oz: 0.0, col: MOUND_LIGHT },
    { sx: 1.35, sy: 0.84, sz: 1.4, ox: -0.25, oz: -0.06, col: MOUND_MID },
    { sx: 0.82, sy: 0.76, sz: 0.86, ox: -0.25, oz: 0.0, col: MOUND_LIGHT },
  ];
  let curY = topY;
  for (const layer of moundLayers) {
    boxes.push({
      x: px + layer.ox,
      yBottom: curY,
      z: pz + layer.oz,
      sx: layer.sx,
      sy: layer.sy,
      sz: layer.sz,
      color: layer.col,
      finish: 'matte',
    });
    curY += layer.sy;
  }
  for (const [bx, by, bz, bsx, bsy, bsz, bcol] of [
    [px - 2.35, 0, pz - 1.55, 1.25, 1.45, 1.55, MOUND_MID],
    [px - 2.1, 0, pz + 1.85, 1.35, 1.25, 1.4, MOUND_DEEP],
    [px + 1.55, 0, pz - 2.0, 1.2, 1.15, 1.35, MOUND_MID],
    [px + 1.15, 0, pz + 2.1, 1.35, 1.05, 1.25, MOUND_LIGHT],
    [px - 1.55, 1.38, pz - 1.15, 1.05, 1.35, 1.1, MOUND_LIGHT],
    [px + 0.65, 1.38, pz + 1.15, 0.95, 1.15, 1.0, MOUND_DEEP],
    [px - 0.85, 2.82, pz + 0.72, 0.72, 0.95, 0.78, MOUND_MID],
    [px + 0.3, 2.18, pz - 0.9, 0.74, 0.85, 0.76, MOUND_LIGHT],
  ] as const) {
    boxes.push({ x: bx, yBottom: topY + by, z: bz, sx: bsx, sy: bsy, sz: bsz, color: bcol, finish: 'matte' });
  }
  for (const [mx, my, mz, msx, msz] of [
    [px - 2.2, 1.45, pz - 1.5, 0.95, 1.1],
    [px + 1.2, 1.05, pz + 2.05, 0.95, 0.9],
    [px - 1.55, 2.8, pz - 1.1, 0.8, 0.85],
    [px - 0.25, 4.7, pz + 0.45, 0.65, 0.65],
  ] as const) {
    boxes.push({ x: mx, yBottom: topY + my, z: mz, sx: msx, sy: 0.14, sz: msz, color: MOSS_BRIGHT, finish: 'matte' });
  }

  // Braided balete tree roots & climbing spirit moss snaking up the mound
  for (const [rx, rz, h] of [
    [px - 2.4, -1.25, 2.45],
    [px - 1.7, 2.4, 2.75],
    [px + 1.25, -2.2, 2.2],
  ] as const) {
    boxes.push({ x: rx, yBottom: topY, z: rz, sx: 0.44, sy: h, sz: 0.44, color: ROOT_DARK, finish: 'wood' });
    boxes.push({ x: rx + (rx < px ? -0.42 : 0.34), yBottom: topY, z: rz, sx: 0.68, sy: 0.3, sz: 0.36, color: ROOT_DARK, finish: 'wood' });
  }
  addClimbingVine(boxes, {
    x: px - 2.18,
    yBottom: topY + 0.76,
    z: 1.78,
    height: 3.2,
    driftX: 0.35,
    driftZ: -0.22,
    colors: [0x2a663e, SPIRIT_WISP, MOSS_BRIGHT],
  });

  // 2-Tier Architectural Capiz-Shell Dambana Spirit Shrine (+X)
  const ax = 2.25;
  const az = 0.0;
  boxes.push({ x: ax, yBottom: topY, z: az, sx: 2.35, sy: 0.24, sz: 3.25, color: RIVER_STONE, finish: 'stone' });
  boxes.push({ x: ax, yBottom: topY + 0.24, z: az, sx: 1.95, sy: 0.78, sz: 2.75, color: ALTAR_WOOD, finish: 'wood' });
  addCornerQuoins(boxes, {
    cx: ax,
    cz: az,
    yBottom: topY + 0.24,
    sx: 1.95,
    sy: 0.78,
    sz: 2.75,
    colorA: STONE_LIGHT,
    colorB: ALTAR_LIGHT,
    finish: 'stone',
    quoinSize: 0.2,
    courseHeight: 0.28,
  });
  const tableY = topY + 1.02;

  // Fine carved altar railing around offering deck
  addVoxelBalcony(boxes, {
    wallX: ax + 0.975,
    wallZ: az,
    yBottom: tableY - 0.1,
    face: '+X',
    width: 2.4,
    depth: 0.52,
    railHeight: 0.48,
    deckColor: ALTAR_LIGHT,
    railColor: ALTAR_WOOD,
    deckFinish: 'wood',
    railFinish: 'wood',
  });

  // Upper shrine chamber with corner posts & recessed glowing Capiz-shell lattice windows
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-1.15, 1.15]) {
      boxes.push({ x: ax + sx, yBottom: tableY, z: az + sz, sx: 0.24, sy: 1.72, sz: 0.24, color: ALTAR_WOOD, finish: 'wood' });
    }
  }
  boxes.push({ x: ax - 0.15, yBottom: tableY + 0.35, z: az, sx: 1.15, sy: 1.32, sz: 1.95, color: ALTAR_WOOD, finish: 'wood' });
  addRecessedWindow(boxes, {
    wallX: ax + 0.425,
    wallZ: az,
    yBottom: tableY + 0.52,
    face: '+X',
    width: 1.35,
    height: 0.96,
    frameColor: ALTAR_WOOD,
    sillColor: ALTAR_LIGHT,
    paneColors: [CAPIZ_GLOW, SPIRIT_WISP, CAPIZ_GLOW, CANDLE_GLOW],
    cols: 2,
    rows: 2,
  });
  for (const face of ['+Z', '-Z'] as const) {
    addRecessedWindow(boxes, {
      wallX: ax - 0.15,
      wallZ: az + (face === '+Z' ? 0.975 : -0.975),
      yBottom: tableY + 0.52,
      face,
      width: 0.92,
      height: 0.92,
      frameColor: ALTAR_WOOD,
      sillColor: ALTAR_LIGHT,
      paneColors: [CAPIZ_GLOW, SPIRIT_WISP],
      cols: 2,
      rows: 2,
    });
  }

  // Stepped 2-tier Pagoda Dambana Canopy Roof with upturned corner eaves & glowing finial
  const roofBase = tableY + 1.72;
  boxes.push({ x: ax, yBottom: roofBase, z: az, sx: 2.35, sy: 0.24, sz: 3.15, color: ROOF_DARK, finish: 'wood' });
  boxes.push({ x: ax, yBottom: roofBase + 0.24, z: az, sx: 1.75, sy: 0.32, sz: 2.45, color: CAPIZ_GLOW, finish: 'emissive' });
  boxes.push({ x: ax, yBottom: roofBase + 0.56, z: az, sx: 1.55, sy: 0.22, sz: 2.25, color: ALTAR_WOOD, finish: 'wood' });
  boxes.push({ x: ax, yBottom: roofBase + 0.78, z: az, sx: 0.85, sy: 0.24, sz: 1.45, color: ROOF_DARK, finish: 'wood' });
  boxes.push({ x: ax, yBottom: roofBase + 1.02, z: az, sx: 0.26, sy: 0.28, sz: 0.26, color: CANDLE_GLOW, finish: 'emissive' });
  for (const cx of [-1.1, 1.1]) {
    for (const cz of [-1.5, 1.5]) {
      boxes.push({ x: ax + cx, yBottom: roofBase + 0.18, z: az + cz, sx: 0.24, sy: 0.2, sz: 0.24, color: ALTAR_LIGHT, finish: 'wood' });
    }
  }

  // Alay banana-leaf feast platter + white puto/rice offering + flickering beeswax candles
  boxes.push({ x: ax + 0.65, yBottom: tableY, z: az, sx: 0.68, sy: 0.1, sz: 0.98, color: BANANA_LEAF, finish: 'matte' });
  boxes.push({ x: ax + 0.65, yBottom: tableY + 0.1, z: -0.18, sx: 0.3, sy: 0.2, sz: 0.3, color: 0xf5ebd6, finish: 'matte' });
  boxes.push({ x: ax + 0.65, yBottom: tableY + 0.1, z: 0.2, sx: 0.26, sy: 0.24, sz: 0.26, color: 0xf2b538, finish: 'matte' });
  const candleZ = [-0.72, 0.72] as const;
  for (let i = 0; i < candleZ.length; i++) {
    const cz = candleZ[i];
    boxes.push({ x: ax + 0.78, yBottom: tableY, z: cz, sx: 0.2, sy: 0.3, sz: 0.2, color: 0xf5ebd6, finish: 'matte' });
    boxes.push({
      x: ax + 0.78,
      yBottom: tableY + 0.3,
      z: cz,
      sx: 0.16,
      sy: 0.2,
      sz: 0.16,
      color: CANDLE_GLOW,
      finish: 'emissive',
      animTag: `candle_${i}`,
      pivot: [ax + 0.78, tableY + 0.3, cz],
    });
  }

  // Twin carved stone spirit-lantern pedestals flanking shrine path
  for (const lz of [-2.25, 2.25]) {
    boxes.push({ x: 3.35, yBottom: topY, z: lz, sx: 0.48, sy: 0.64, sz: 0.48, color: RIVER_STONE, finish: 'stone' });
    boxes.push({ x: 3.35, yBottom: topY + 0.64, z: lz, sx: 0.34, sy: 0.3, sz: 0.34, color: SPIRIT_WISP, finish: 'emissive' });
    boxes.push({ x: 3.35, yBottom: topY + 0.94, z: lz, sx: 0.56, sy: 0.18, sz: 0.56, color: STONE_LIGHT, finish: 'stone' });
  }

  // Sacred grove fern tufts & orbiting hovering spirit wisps
  addFoliageTuft(boxes, -3.4, topY, -1.9, [MOSS_TURF, MOSS_BRIGHT], 1.1);
  addFoliageTuft(boxes, 1.9, topY, -3.4, [MOSS_TURF, MOSS_BRIGHT], 0.9);
  addFoliageTuft(boxes, 2.0, topY, 3.45, [MOSS_TURF, MOSS_BRIGHT], 0.95);
  const wispSpecs = [
    [px + 1.3, topY + 3.4, -1.6, 0.26],
    [px - 1.45, topY + 4.5, 1.35, 0.24],
    [px - 0.1, curY + 0.4, 0.8, 0.22],
    [px - 0.45, curY + 0.85, -0.5, 0.18],
  ] as const;
  for (let i = 0; i < wispSpecs.length; i++) {
    const [wx, wy, wz, s] = wispSpecs[i];
    boxes.push({
      x: wx,
      yBottom: wy,
      z: wz,
      sx: s,
      sy: s,
      sz: s,
      color: SPIRIT_WISP,
      finish: 'emissive',
      animTag: `wisp_${i}`,
      pivot: [wx, wy + s * 0.5, wz],
    });
  }

  return boxes;
}

/**
 * Sarangay – Mining Camp (Heritage Minahan quarry cliff, timber-and-yero minehead assay house,
 * molave pit props & ore-loaded rolling minecart grounded directly at y=0)
 */
export function buildMiningCampBoxes(): BuildingVoxelBox[] {
  const SLATE = 0x524c46;
  const GRANITE = 0x6b645c;
  const GRANITE_LIGHT = 0x999084;
  const SANDSTONE = 0x8a755b;
  const TIMBER_DARK = 0x3d2414;
  const TIMBER_MID = 0x6e4728;
  const TIMBER_LIGHT = 0x8f5d36;
  const YERO_ROOF = 0x5c626b;
  const YERO_DARK = 0x41464f;
  const STEEL = 0x9aa4b2;
  const IRON_CART = 0x2c323d;
  const GOLD_ORE = 0xf2be42;
  const GEM_ORE = 0x45e0c6;
  const LANTERN = 0xffbd4d;
  const CAPIZ_WARM = 0xffe49c;

  const boxes: BuildingVoxelBox[] = [];
  const topY = 0;

  // Craggy quarry cliff flanking the North-West shaft (-X, -Z)
  boxes.push({ x: -2.75, yBottom: topY, z: -2.8, sx: 3.7, sy: 2.35, sz: 3.4, color: GRANITE, finish: 'stone' });
  boxes.push({ x: -3.05, yBottom: topY + 2.35, z: -2.75, sx: 2.95, sy: 1.35, sz: 2.8, color: SLATE, finish: 'stone' });
  boxes.push({ x: -3.35, yBottom: topY + 3.7, z: -2.55, sx: 2.05, sy: 0.9, sz: 2.0, color: SANDSTONE, finish: 'stone' });
  boxes.push({ x: -3.6, yBottom: topY + 4.6, z: -2.4, sx: 1.25, sy: 0.72, sz: 1.25, color: GRANITE_LIGHT, finish: 'stone' });

  // South cliff rock face (-X, +Z) + craggy rock outcrops
  boxes.push({ x: -2.85, yBottom: topY, z: 2.75, sx: 3.5, sy: 1.95, sz: 3.2, color: SLATE, finish: 'stone' });
  boxes.push({ x: -3.15, yBottom: topY + 1.95, z: 2.8, sx: 2.75, sy: 1.05, sz: 2.4, color: GRANITE, finish: 'stone' });
  boxes.push({ x: -3.45, yBottom: topY + 3.0, z: 2.75, sx: 1.75, sy: 0.78, sz: 1.5, color: SANDSTONE, finish: 'stone' });
  boxes.push({ x: -0.95, yBottom: topY, z: -3.55, sx: 1.1, sy: 1.35, sz: 1.2, color: GRANITE, finish: 'stone' });
  boxes.push({ x: -0.95, yBottom: topY, z: 3.45, sx: 1.05, sy: 1.15, sz: 1.15, color: SLATE, finish: 'stone' });

  // Dark shaft tunnel recess over minehead
  boxes.push({ x: -2.75, yBottom: topY, z: -0.05, sx: 2.1, sy: 2.45, sz: 2.3, color: 0x13161c, finish: 'matte' });

  // 2-Story Timber & Stone Minehead Assay Shed built into cliff brow (-2.05, -0.05)
  const tx = -2.05;
  const tz = -0.05;
  const tw = 2.95;
  const td = 3.1;
  const towerBase = topY + 2.45;
  const towerH = 2.36;
  boxes.push({ x: tx, yBottom: towerBase, z: tz, sx: tw, sy: towerH, sz: td, color: TIMBER_MID, finish: 'wood' });
  addCornerQuoins(boxes, {
    cx: tx,
    cz: tz,
    yBottom: towerBase,
    sx: tw,
    sy: towerH,
    sz: td,
    colorA: GRANITE_LIGHT,
    colorB: TIMBER_DARK,
    finish: 'stone',
    quoinSize: 0.22,
    courseHeight: 0.38,
  });

  // Warm lantern-lit assay windows + hardwood ore-watch balcony (+X facing tracks)
  addRecessedWindow(boxes, {
    wallX: tx + tw * 0.5,
    wallZ: tz,
    yBottom: towerBase + 0.55,
    face: '+X',
    width: 1.5,
    height: 1.15,
    frameColor: TIMBER_DARK,
    sillColor: GRANITE_LIGHT,
    paneColors: [LANTERN, CAPIZ_WARM],
    cols: 2,
    rows: 2,
    shuttersColor: TIMBER_LIGHT,
  });
  addRecessedWindow(boxes, {
    wallX: tx,
    wallZ: tz + td * 0.5,
    yBottom: towerBase + 0.55,
    face: '+Z',
    width: 1.5,
    height: 1.08,
    frameColor: TIMBER_DARK,
    sillColor: GRANITE_LIGHT,
    paneColors: [CAPIZ_WARM, LANTERN],
    cols: 2,
    rows: 2,
    shuttersColor: TIMBER_LIGHT,
  });
  addVoxelBalcony(boxes, {
    wallX: tx + tw * 0.5,
    wallZ: tz,
    yBottom: towerBase + 0.14,
    face: '+X',
    width: 2.35,
    depth: 0.72,
    railHeight: 0.56,
    deckColor: TIMBER_LIGHT,
    railColor: TIMBER_DARK,
    deckFinish: 'wood',
    railFinish: 'wood',
  });
  addStripedAwning(boxes, {
    wallX: tx + tw * 0.5,
    wallZ: tz,
    yTop: towerBase + 1.98,
    face: '+X',
    width: 2.25,
    depth: 0.76,
    drop: 0.3,
    stripeCount: 5,
    colorA: YERO_ROOF,
    colorB: YERO_DARK,
    trimColor: TIMBER_DARK,
    animTag: 'awning_x_0',
  });

  // Wide-eaved pitched corrugated yero roof over assay house
  addFilipinoHippedRoof(boxes, {
    cx: tx,
    cz: tz,
    baseY: towerBase + towerH,
    baseSx: tw + 0.85,
    baseSz: td + 0.85,
    tiers: 4,
    tierHeight: 0.34,
    colors: [YERO_ROOF, YERO_DARK, YERO_ROOF, TIMBER_DARK],
    trimColor: TIMBER_DARK,
    finish: 'metal',
  });

  // Faceted glowing Gold & Emerald crystal ore veins embedded into cliff walls
  for (const [ox, oy, oz, col] of [
    [-0.95, 1.55, -2.2, GOLD_ORE],
    [-0.88, 1.9, -2.5, GOLD_ORE],
    [-0.95, 1.85, 2.25, GEM_ORE],
    [-0.9, 2.15, 2.55, GEM_ORE],
    [-2.15, 3.85, -2.35, GEM_ORE],
  ] as const) {
    boxes.push({ x: ox, yBottom: topY + oy, z: oz, sx: 0.28, sy: 0.44, sz: 0.44, color: col, finish: 'emissive' });
  }

  // Reinforced Molave Timber Mine Shaft Pit Props cleanly supporting the assay cabin floor (y = 2.45, clear of +X balcony)
  for (const fx of [-1.25, -0.62]) {
    for (const fz of [-1.1, 1.0]) {
      boxes.push({ x: fx, yBottom: topY, z: fz, sx: 0.3, sy: 2.18, sz: 0.3, color: TIMBER_DARK, finish: 'wood' });
    }
    boxes.push({ x: fx, yBottom: topY + 2.18, z: -0.05, sx: 0.32, sy: 0.27, sz: 2.46, color: TIMBER_MID, finish: 'wood' });
  }
  const shaftLanternPivot: readonly [number, number, number] = [-0.62, topY + 2.18, -0.05];
  boxes.push({ x: -0.62, yBottom: topY + 2.02, z: -0.05, sx: 0.05, sy: 0.16, sz: 0.05, color: IRON_CART, finish: 'metal', animTag: 'lantern_1', pivot: shaftLanternPivot });
  boxes.push({ x: -0.62, yBottom: topY + 1.96, z: -0.05, sx: 0.3, sy: 0.06, sz: 0.3, color: TIMBER_DARK, finish: 'wood', animTag: 'lantern_1', pivot: shaftLanternPivot });
  boxes.push({ x: -0.62, yBottom: topY + 1.66, z: -0.05, sx: 0.24, sy: 0.3, sz: 0.24, color: LANTERN, finish: 'emissive', animTag: 'lantern_1', pivot: shaftLanternPivot });

  // Wooden sleepers, steel rails & end bumper running East (+X)
  for (let i = 0; i < 9; i++) {
    const sx = -1.15 + i * 0.66;
    boxes.push({ x: sx, yBottom: topY, z: -0.05, sx: 0.24, sy: 0.1, sz: 1.52, color: TIMBER_DARK, finish: 'wood' });
    for (const rz of [-0.57, 0.47]) {
      boxes.push({ x: sx, yBottom: topY + 0.1, z: rz, sx: 0.2, sy: 0.04, sz: 0.2, color: IRON_CART, finish: 'metal' });
    }
  }
  for (const rz of [-0.57, 0.47]) {
    boxes.push({ x: 1.45, yBottom: topY + 0.14, z: rz, sx: 5.36, sy: 0.12, sz: 0.14, color: STEEL, finish: 'metal' });
  }
  boxes.push({ x: 4.25, yBottom: topY + 0.14, z: -0.05, sx: 0.24, sy: 0.56, sz: 1.56, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 4.25, yBottom: topY + 0.52, z: -0.05, sx: 0.28, sy: 0.12, sz: 1.62, color: STEEL, finish: 'metal' });

  // Riveted Iron Minecart with spoked steel wheels sitting cleanly outside hull on rails
  const railTopY = topY + 0.26;
  const cx = 2.15;
  const cz = -0.05;
  const cartPivot: readonly [number, number, number] = [cx, railTopY + 0.5, cz];
  for (const wx of [cx - 0.56, cx + 0.56]) {
    boxes.push({ x: wx, yBottom: railTopY + 0.2, z: cz, sx: 0.08, sy: 0.08, sz: 0.9, color: IRON_CART, finish: 'metal', animTag: 'minecart', pivot: cartPivot });
    for (const wz of [cz - 0.52, cz + 0.52]) {
      addSpokedWheelBoxes(boxes, {
        cx: wx,
        cy: railTopY + 0.24,
        cz: wz,
        radius: 0.24,
        thickness: 0.14,
        rimColor: STEEL,
        spokeColor: IRON_CART,
        hubColor: GOLD_ORE,
        rimFinish: 'metal',
        spokeFinish: 'metal',
        hubFinish: 'metal',
        animTag: 'minecart',
        pivot: cartPivot,
      });
    }
  }
  boxes.push({ x: cx, yBottom: railTopY + 0.28, z: cz, sx: 1.65, sy: 0.72, sz: 0.86, color: IRON_CART, finish: 'metal', animTag: 'minecart', pivot: cartPivot });
  for (const rx of [cx - 0.78, cx, cx + 0.78]) {
    boxes.push({ x: rx, yBottom: railTopY + 0.26, z: cz, sx: 0.12, sy: 0.78, sz: 0.9, color: STEEL, finish: 'metal', animTag: 'minecart', pivot: cartPivot });
  }
  for (const [ox, oz, yOff, sy, col] of [
    [-0.36, -0.2, 1.0, 0.3, GOLD_ORE],
    [0.34, 0.2, 1.0, 0.34, GOLD_ORE],
    [-0.34, 0.2, 1.0, 0.26, GEM_ORE],
    [0.36, -0.2, 1.0, 0.24, GEM_ORE],
    [0.0, 0.0, 1.06, 0.4, GOLD_ORE],
  ] as const) {
    boxes.push({ x: cx + ox, yBottom: railTopY + yOff, z: cz + oz, sx: 0.44, sy, sz: 0.34, color: col, finish: 'emissive', animTag: 'minecart', pivot: cartPivot });
  }

  // Ore-sorting wooden sluice deck, strapped barrel, propped pickaxe & swaying wooden miner lantern
  boxes.push({ x: 1.6, yBottom: topY, z: 2.75, sx: 2.68, sy: 0.28, sz: 2.2, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 1.0, yBottom: topY + 0.28, z: 2.6, sx: 0.85, sy: 0.72, sz: 0.85, color: TIMBER_DARK, finish: 'wood' });
  boxes.push({ x: 2.15, yBottom: topY + 0.28, z: 2.95, sx: 0.74, sy: 0.78, sz: 0.74, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 2.15, yBottom: topY + 0.56, z: 2.95, sx: 0.8, sy: 0.12, sz: 0.8, color: IRON_CART, finish: 'metal' });
  boxes.push({ x: 2.2, yBottom: topY + 0.28, z: 2.05, sx: 0.14, sy: 1.15, sz: 0.14, color: TIMBER_MID, finish: 'wood' });
  boxes.push({ x: 2.2, yBottom: topY + 1.28, z: 2.05, sx: 0.72, sy: 0.16, sz: 0.18, color: STEEL, finish: 'metal' });

  addLanternPost(boxes, {
    x: 3.35,
    yBottom: topY,
    z: -2.75,
    height: 2.25,
    armDirX: -1,
    postColor: TIMBER_DARK,
    glowColor: LANTERN,
    metalPost: false,
    lanternAnimTag: 'lantern_0',
  });

  return boxes;
}
