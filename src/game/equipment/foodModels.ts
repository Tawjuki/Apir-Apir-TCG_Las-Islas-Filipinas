import { VoxelSculptGrid, lerpHex } from '../mythics/voxelGrid';
import { EQUIPMENT_CELL_SIZE, type BuiltEquipmentParts } from './types';

export function buildFoodBananaCue(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bamboo = 0xdfb970;
  const bambooNode = 0xb58845;
  const leafDark = 0x2f6b32;
  const leafBright = 0x4ca64f;
  const crustGold = 0xd68320;
  const crustLight = 0xf4c752;
  const innerCream = 0xf7e39c;
  const sugarGlaze = 0x7c3412;
  const glazeGloss = 0x4a1906;

  // Tapered bamboo skewer with jointed nodes at intervals
  staticGrid.fillTaperedSegment(
    -19,
    3,
    0,
    23,
    50,
    0,
    1.5,
    1.5,
    1.5,
    0.95,
    0.95,
    0.95,
    (_x, _y, _z, u) => {
      const nodeBand = Math.abs((u * 5) % 1 - 0.5) < 0.08;
      return nodeBand ? bambooNode : u < 0.18 ? bambooNode : bamboo;
    },
    'scale'
  );

  // Tidy folded banana-leaf collar wrap around lower bamboo handle
  staticGrid.fillEllipsoid(-15.5, 6.8, 0, 3.3, 3.0, 3.3, (_x, _y, z, _dx, dy) => {
    if (Math.abs(z) < 1.1 && dy > 0.2) return leafBright;
    return dy > 0 ? leafBright : leafDark;
  }, 'fin');

  // Three distinct separated plump Saba bananas skewered diagonally with caramelized muscovado drizzle
  const bananas: Array<{ x0: number; y0: number; x1: number; y1: number; r: number }> = [
    { x0: -9.8, y0: 13.0, x1: -5.4, y1: 18.0, r: 5.0 },
    { x0: -0.8, y0: 23.0, x1: 3.8, y1: 28.2, r: 5.2 },
    { x0: 8.4, y0: 33.2, x1: 12.8, y1: 38.2, r: 4.8 },
  ];
  for (const b of bananas) {
    staticGrid.fillTaperedSegment(
      b.x0,
      b.y0,
      0,
      b.x1,
      b.y1,
      0,
      b.r * 0.9,
      b.r * 0.9,
      b.r * 0.9,
      b.r * 0.9,
      b.r * 0.9,
      b.r * 0.9,
      (x, y, z, u, dy) => {
        const arc = Math.sin(u * Math.PI);
        const drizzle = Math.sin((x + z) * 0.48 + Math.cos(y * 0.4) * 1.6);
        if (dy < -0.62 && arc > 0.4) return innerCream;
        if (dy > 0.16 && drizzle > 0.46) return glazeGloss;
        if (dy > 0.02 && drizzle > 0.14) return sugarGlaze;
        return lerpHex(crustGold, crustLight, Math.max(0, 0.44 + dy * 0.42));
      },
      (_x, _y, _z, _u, dy) => (dy > 0.14 ? 'brass' : 'fin')
    );
  }

  // Subtle single-voxel golden sugar sparkles
  const shimmer = new VoxelSculptGrid();
  shimmer.set(0, 0, 0, 0xffd269, 'emissive');
  shimmer.set(13, 7, 4, 0xffe494, 'emissive');
  shimmer.set(-7, 11, -4, 0xffcb5c, 'emissive');

  return {
    staticGrid,
    cellSize: EQUIPMENT_CELL_SIZE,
    floatParts: [{ grid: shimmer, pivot: [-8, 31, -4], bobAmp: 1.0, bobFreq: 2.6 }],
  };
}

export function buildFoodNilagangItlog(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const plateCream = 0xe3decb;
  const plateShadow = 0xbab29f;
  const plateRim = 0x4f7899;
  const plateDot = 0xd9a84e;
  const leafGreen = 0x3b7d3e;
  const scallionGreen = 0x5ec255;
  const eggWhite = 0xfcfaf2;
  const eggShade = 0xe6dec8;
  const yolkDeep = 0xe08312;
  const yolkBright = 0xffcf3d;
  const saltGrain = 0xfffef9;
  const pepperFlake = 0x261d19;

  // Concave glazed ceramic saucer with raised foot & scalloped blue-and-gold rim
  staticGrid.fillEllipsoid(0, 3.2, 0, 27.0, 3.3, 27.0, (x, y, z) => {
    const r = Math.hypot(x, z);
    if (y >= 4 && r > 22.0) {
      return Math.round((Math.atan2(z, x) / Math.PI) * 14) % 3 === 0 ? plateDot : plateRim;
    }
    if (y <= 1 && r > 16.0) return plateShadow;
    return y <= 1 ? plateShadow : plateCream;
  });
  staticGrid.carveEllipsoid(0, 7.2, 0, 22.2, 3.2, 22.2);

  // Small veined banana-leaf coaster slice on right side + scallion garnish ring
  staticGrid.fillEllipsoid(8.0, 4.8, 5.4, 8.2, 1.0, 6.8, leafGreen, 'fin');
  staticGrid.fillEllipsoid(12.2, 5.8, 2.2, 2.0, 0.7, 2.0, scallionGreen, 'fin');
  staticGrid.carveEllipsoid(12.2, 5.8, 2.2, 1.0, 0.9, 1.0);

  // Plump halved boiled egg upright with curved oval cut rim & creamy yolk dome
  staticGrid.fillEllipsoid(
    -8.5,
    13.8,
    1.0,
    9.8,
    12.2,
    9.0,
    (_x, _y, _z, _dx, dy) => (dy > 0 ? eggWhite : eggShade),
    'fin'
  );
  staticGrid.carveEllipsoid(-8.5, 13.8, 10.0, 8.2, 10.6, 5.8);
  staticGrid.fillEllipsoid(
    -8.5,
    13.2,
    4.8,
    5.6,
    6.0,
    3.1,
    (_x, _y, _z, _dx, dy) => lerpHex(yolkDeep, yolkBright, Math.max(0, dy * 0.55 + 0.45)),
    'fin'
  );

  // Second egg half lying tilted beside it
  staticGrid.fillEllipsoid(
    10.2,
    11.0,
    -3.5,
    9.0,
    7.6,
    9.6,
    (_x, _y, _z, _dx, dy) => (dy > 0.2 ? eggWhite : eggShade),
    'fin'
  );
  staticGrid.fillEllipsoid(
    10.2,
    14.0,
    -3.5,
    5.2,
    3.1,
    5.6,
    (_x, _y, _z, _dx, dy) => lerpHex(yolkDeep, yolkBright, Math.max(0, dy * 0.5 + 0.5)),
    'fin'
  );

  // Coarse sea-salt crystal pinch & cracked black pepper flecks
  staticGrid.fillEllipsoid(9.0, 5.8, 9.6, 2.6, 1.8, 2.5, saltGrain, 'fin');
  staticGrid.set(7, 7, 10, saltGrain, 'emissive');
  staticGrid.set(11, 7, 8, saltGrain, 'emissive');
  staticGrid.set(-8, 17, 7, pepperFlake, 'fin');
  staticGrid.set(9, 17, -3, pepperFlake, 'fin');
  staticGrid.set(11, 16, -4, pepperFlake, 'fin');

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildFoodPandesal(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const wickerLight = 0xc48b4b;
  const wickerDark = 0x7d4c22;
  const rimBamboo = 0x5c3414;
  const paperCream = 0xf6ebd4;
  const paperFold = 0xe3d4b4;
  const crustTan = 0xc77d38;
  const crustBaked = 0x944e1a;
  const crumbGold = 0xefc47a;
  const butterPat = 0xffdd59;

  // Woven bilao basket with double-braided rim hoop & woven slat pattern
  staticGrid.fillEllipsoid(0, 5.6, 0, 28.0, 6.0, 22.6, (x, y, z) => {
    const radial = Math.hypot(x / 28.0, z / 22.6);
    if (y >= 8 && radial > 0.87) return rimBamboo;
    const weave = ((Math.round(x * 0.4) + Math.round(z * 0.4) + Math.round(y * 0.4)) & 1) === 0;
    return weave ? wickerLight : wickerDark;
  });
  staticGrid.carveEllipsoid(0, 10.4, 0, 23.4, 5.6, 18.4);

  // Draped parchment paper lining
  staticGrid.fillEllipsoid(0, 7.2, 0, 22.6, 2.3, 17.6, (x, _y, z) =>
    ((Math.round(x * 0.8) + Math.round(z * 0.8)) & 3) === 0 ? paperFold : paperCream
  );

  // Five fluffy crumb-dusted pandesal rolls with golden butter pat on top roll
  const rolls: Array<[number, number, number, number, boolean]> = [
    [-10.6, 12.8, -4.5, 8.0, false],
    [9.8, 12.6, -4.0, 7.8, false],
    [-5.6, 13.6, 6.2, 8.2, false],
    [8.2, 14.0, 5.0, 8.0, false],
    [0.2, 16.8, 0.2, 8.5, true],
  ];
  for (const [rx, ry, rz, rad, hasButter] of rolls) {
    staticGrid.fillEllipsoid(
      rx,
      ry,
      rz,
      rad,
      rad * 0.78,
      rad * 0.9,
      (x, _y, z, dx, dy) => {
        const crease = Math.abs(dx) < 0.12 && dy > 0.35;
        if (crease) return crustBaked;
        if (dy > 0.5) {
          return ((Math.round(x * 1.5) + Math.round(z * 2)) & 3) === 0 ? crumbGold : crustBaked;
        }
        return lerpHex(crustTan, crumbGold, Math.max(0, 0.36 + dy * 0.42));
      },
      'fin'
    );
    if (hasButter) {
      staticGrid.fillBox(
        Math.round(rx - 2.0),
        Math.round(ry + rad * 0.72),
        Math.round(rz - 2.0),
        Math.round(rx + 2.0),
        Math.round(ry + rad * 0.86),
        Math.round(rz + 2.0),
        butterPat,
        'brass'
      );
    }
  }

  // Rising warm oven steam puffs
  const aroma = new VoxelSculptGrid();
  aroma.fillEllipsoid(0, 0, 0, 1.7, 3.6, 1.7, 0xfff3d4, 'emissive');
  aroma.fillEllipsoid(5, 4.5, -3, 1.4, 3.1, 1.4, 0xffe9b8, 'emissive');

  return {
    staticGrid,
    cellSize: EQUIPMENT_CELL_SIZE,
    floatParts: [{ grid: aroma, pivot: [-3, 27, 0], bobAmp: 1.4, bobFreq: 2.1 }],
  };
}

export function buildFoodChickenAdobo(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const clayDark = 0x542616;
  const clayMid = 0x70351f;
  const clayLip = 0x8d4429;
  const soyBroth = 0x3b1909;
  const chickenGlaze = 0x8c3f14;
  const chickenRich = 0xc2692b;
  const potatoGold = 0xe8bc5b;
  const garlicCream = 0xf5e4b8;
  const bayLeaf = 0x456e32;
  const bayVein = 0x67944f;
  const peppercorn = 0x1c120e;

  // Traditional clay palayok pot with rolled rim & twin lug handles
  staticGrid.fillEllipsoid(0, 9.0, 0, 25.0, 10.4, 25.0, (x, y, z) => {
    if (y >= 16) return clayLip;
    return (Math.round(x * 0.4 + z * 0.4) & 2) === 0 ? clayDark : clayMid;
  });
  for (const side of [-1, 1] as const) {
    staticGrid.fillEllipsoid(side * 24.2, 14.0, 0, 3.2, 2.3, 4.8, clayLip, 'fin');
  }
  staticGrid.carveEllipsoid(0, 15.2, 0, 20.0, 8.2, 20.0);

  // Rich shimmering soy-vinegar reduction sauce
  staticGrid.fillEllipsoid(0, 12.6, 0, 19.2, 2.4, 19.2, soyBroth, 'brass');

  // Two braised chicken drumsticks + tender braised thigh cut
  staticGrid.fillTaperedSegment(
    -10.4,
    13.8,
    2.6,
    7.2,
    21.6,
    -3.5,
    7.2,
    6.4,
    6.4,
    2.4,
    2.4,
    2.4,
    (_x, _y, _z, u, dy) => {
      if (u > 0.78) return garlicCream;
      return lerpHex(chickenGlaze, chickenRich, Math.max(0, dy * 0.55 + 0.45));
    },
    'brass'
  );
  staticGrid.fillTaperedSegment(
    6.2,
    13.8,
    7.0,
    -7.8,
    20.0,
    -6.4,
    6.6,
    5.8,
    5.8,
    2.2,
    2.2,
    2.2,
    (_x, _y, _z, u, dy) =>
      u > 0.8 ? garlicCream : lerpHex(chickenGlaze, chickenRich, Math.max(0, dy * 0.5 + 0.45)),
    'brass'
  );
  staticGrid.fillEllipsoid(-1.0, 14.6, -7.2, 5.4, 3.2, 4.4, chickenRich, 'brass');

  // Braised potato cubes, roasted garlic cloves, veined bay leaf, and peppercorns
  staticGrid.fillBox(-9.0, 12.8, 6.0, -3.4, 17.2, 11.0, potatoGold, 'fin');
  staticGrid.fillEllipsoid(-3.0, 16.0, 8.8, 3.1, 2.3, 2.9, garlicCream, 'fin');
  staticGrid.fillEllipsoid(9.0, 15.2, 4.2, 2.8, 2.1, 2.5, garlicCream, 'fin');
  staticGrid.fillBox(4.0, 15.4, -9.6, 11.4, 16.5, -4.5, (_x, _y, z) =>
    Math.abs(z + 7.0) < 0.9 ? bayVein : bayLeaf
  );
  for (const [px, py, pz] of [
    [0, 15.4, 1.4],
    [-10.6, 15.2, -5.2],
    [4.6, 15.2, 10.0],
  ] as const) {
    staticGrid.fillEllipsoid(px, py, pz, 1.1, 1.1, 1.1, peppercorn, 'fin');
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildFoodHaloHalo(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const glassBase = 0xbbe4f5;
  const glassRim = 0xe6f8ff;
  const redBean = 0x8f2230;
  const nataCream = 0xf2f0e4;
  const bananaYellow = 0xf4c842;
  const gulamanGreen = 0x45c774;
  const shavedIce = 0xedf7ff;
  const milkDrizzle = 0xfffef5;
  const lecheFlan = 0xf5aa33;
  const caramelTop = 0x99440c;
  const ubePurple = 0x893bd9;
  const ubeHighlight = 0xb982ff;
  const waferStick = 0xd99954;
  const waferStripe = 0x703b14;
  const spoonSteel = 0xd2e0eb;

  // Stepped parfait foot & pedestal stem
  staticGrid.fillEllipsoid(0, 1.6, 0, 11.0, 1.6, 11.0, glassBase, 'brass');
  staticGrid.fillEllipsoid(0, 5.6, 0, 3.5, 3.8, 3.5, glassBase, 'brass');

  // Tall fluted chalice glass with 8 slender crystal ribs revealing colorful dessert layers
  for (let y = 9; y <= 35; y++) {
    const rad = 10.6 + (y - 9) * 0.24;
    for (let x = -18; x <= 18; x++) {
      for (let z = -18; z <= 18; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        const isOuterBand = r >= rad - 1.3;
        const isSolidCollar = y <= 11 || y >= 32;
        const isGlassRib = Math.cos(Math.atan2(z, x) * 8) > 0.34;
        if (isOuterBand && (isSolidCollar || isGlassRib)) {
          staticGrid.set(x, y, z, y >= 33 ? glassRim : glassBase, 'brass');
        } else if (y <= 15) {
          staticGrid.set(
            x,
            y,
            z,
            ((x + y + z) & 2) === 0 ? nataCream : ((x + z) & 1) === 0 ? redBean : 0x6b1822,
            'fin'
          );
        } else if (y <= 21) {
          const isLeft = Math.atan2(z, x) >= 0;
          staticGrid.set(x, y, z, isLeft ? gulamanGreen : bananaYellow, 'fin');
        } else if (y <= 25) {
          staticGrid.set(x, y, z, ((x + y) & 1) === 0 ? ubePurple : 0xa35ef2, 'fin');
        } else {
          staticGrid.set(x, y, z, ((x + y) & 1) === 0 ? shavedIce : milkDrizzle, 'fin');
        }
      }
    }
  }

  // Snow-peak shaved ice dome + Ube halaya scoop + Caramel Leche Flan slab
  staticGrid.fillEllipsoid(0, 37.2, 0, 12.8, 7.2, 12.8, (_x, _y, _z, _dx, dy) =>
    dy > 0.45 ? milkDrizzle : shavedIce
  );
  staticGrid.fillEllipsoid(-3.8, 44.4, 2.2, 7.2, 6.2, 7.2, (_x, _y, _z, _dx, dy) =>
    lerpHex(ubePurple, ubeHighlight, Math.max(0, dy * 0.55 + 0.45))
  );
  staticGrid.fillBox(1.8, 40.2, -6.6, 11.0, 45.8, 2.6, (_x, y) =>
    y >= 45 ? caramelTop : lecheFlan
  );

  // Striped barquillos wafer roll + long brushed-steel parfait spoon
  staticGrid.fillTaperedSegment(
    6.2,
    34.5,
    4.0,
    13.8,
    54.5,
    7.4,
    1.45,
    1.45,
    1.45,
    1.7,
    1.7,
    1.7,
    (_x, y) => (Math.round(y) % 4 === 0 ? waferStripe : waferStick),
    'brass'
  );
  staticGrid.fillTaperedSegment(
    -6.6,
    34.0,
    -3.2,
    -12.2,
    53.0,
    -4.6,
    1.0,
    1.0,
    1.0,
    1.25,
    1.25,
    1.25,
    spoonSteel,
    'brass'
  );

  // Chilled sparkle motes
  const frost = new VoxelSculptGrid();
  frost.set(0, 0, 0, 0x9be7ff, 'emissive');
  frost.set(-16, -5, 8, 0xd8a3ff, 'emissive');
  frost.set(10, 3, -8, 0xe8f9ff, 'emissive');

  return {
    staticGrid,
    cellSize: EQUIPMENT_CELL_SIZE,
    floatParts: [{ grid: frost, pivot: [8, 48, -8], bobAmp: 1.2, bobFreq: 2.5 }],
  };
}

export function buildFoodSinigang(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bowlOuter = 0x3b261d;
  const bowlRim = 0x70452e;
  const brothWarm = 0xd6a145;
  const brothLight = 0xf0d27d;
  const shrimpCoral = 0xf26430;
  const shrimpStripe = 0xffb38a;
  const kangkongGreen = 0x388c40;
  const tomatoRed = 0xd9362b;
  const radishWhite = 0xf7f4eb;
  const chiliGreen = 0x4fb844;
  const ladleWood = 0x945828;

  // Deep stoneware bowl with wooden rim band
  staticGrid.fillEllipsoid(0, 8.8, 0, 26.0, 9.8, 26.0, (x, y, z) => {
    const r = Math.hypot(x, z);
    if (y >= 15 && r > 19.6) return bowlRim;
    return bowlOuter;
  });
  staticGrid.carveEllipsoid(0, 15.0, 0, 21.4, 8.2, 21.4);

  // Glowing tamarind broth pool
  staticGrid.fillEllipsoid(
    0,
    13.4,
    0,
    20.6,
    2.4,
    20.6,
    (_x, _y, _z, dx, _dy, dz) => {
      const dist = Math.hypot(dx, dz);
      return lerpHex(brothWarm, brothLight, Math.max(0, 1 - dist));
    },
    'brass'
  );

  // Curled segmented shrimp, labanos radish slices, tomato wedge, sili chili & kangkong greens
  staticGrid.fillSpline(
    [
      { x: -10.0, y: 15.8, z: -4.2, rx: 3.1 },
      { x: -7.0, y: 16.8, z: 1.0, rx: 2.6 },
      { x: -2.6, y: 16.2, z: 4.8, rx: 2.0 },
      { x: -0.2, y: 17.0, z: 7.2, rx: 2.5 },
    ],
    (_x, _y, z) => (Math.round(z * 1.1) % 2 === 0 ? shrimpCoral : shrimpStripe),
    'fin'
  );
  staticGrid.fillEllipsoid(6.4, 15.4, -5.0, 4.2, 1.5, 4.2, radishWhite, 'fin');
  staticGrid.fillEllipsoid(-6.0, 15.4, 7.0, 3.2, 1.8, 2.9, tomatoRed, 'fin');
  staticGrid.fillBox(-4.0, 15.0, 3.4, 5.8, 16.5, 11.0, kangkongGreen, 'fin');
  staticGrid.fillBox(-12.0, 15.0, 4.6, -6.6, 16.2, 9.0, kangkongGreen, 'fin');
  staticGrid.fillTaperedSegment(2.0, 15.8, 0.6, 8.6, 16.8, -3.4, 1.2, 1.2, 1.2, 0.6, 0.6, 0.6, chiliGreen, 'fin');

  // Carved wooden soup ladle resting against bowl rim
  staticGrid.fillTaperedSegment(
    7.0,
    14.4,
    3.2,
    20.0,
    29.8,
    8.5,
    1.7,
    1.7,
    1.7,
    2.1,
    2.1,
    2.1,
    ladleWood,
    'fin'
  );

  // Rising fragrant soup steam
  const steam = new VoxelSculptGrid();
  steam.fillEllipsoid(-5, 0, 0, 2.6, 3.4, 2.6, 0xf7f9fc, 'emissive');
  steam.fillEllipsoid(5, 5.0, -3, 2.2, 2.9, 2.2, 0xe4eff7, 'emissive');

  return {
    staticGrid,
    cellSize: EQUIPMENT_CELL_SIZE,
    floatParts: [{ grid: steam, pivot: [0, 25, 0], bobAmp: 1.7, bobFreq: 2.0 }],
  };
}

export function buildFoodLechon(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const leafDark = 0x2d6b30;
  const leafMid = 0x4ba34d;
  const skinAmber = 0xb84810;
  const skinCrispy = 0xeb7b1e;
  const skinBright = 0xffad3b;
  const bambooSpit = 0xc9a055;
  const appleRed = 0xd92626;
  const appleLeaf = 0x4ca64f;

  // Banana-leaf platter with veined leaf border + bamboo spit A-frame
  staticGrid.fillBox(-27, 0, -13, 27, 3, 13, (x, y, z) => {
    if (y === 3 && Math.abs(z) < 2) return leafDark;
    return ((Math.round(x * 0.4) + Math.round(z * 0.4)) & 1) === 0 ? leafMid : leafDark;
  });
  staticGrid.fillBox(-24, 3, -3, -21, 11, 3, bambooSpit, 'fin');
  staticGrid.fillBox(21, 3, -3, 24, 11, 3, bambooSpit, 'fin');
  staticGrid.fillBox(-27, 9, -1, 27, 12, 1, bambooSpit, 'fin');

  // Plump crisp-skinned Lechon roast with scored crackling spine & tucked limbs
  staticGrid.fillEllipsoid(
    -1.4,
    15.0,
    0,
    15.2,
    10.2,
    9.6,
    (x, _y, _z, _dx, dy) => {
      if (dy > 0.52) return Math.round(x) % 4 === 0 ? skinAmber : skinBright;
      return lerpHex(skinAmber, skinCrispy, Math.max(0, dy * 0.5 + 0.5));
    },
    'brass'
  );
  staticGrid.fillEllipsoid(-15.2, 15.4, 0, 6.1, 5.8, 5.6, skinCrispy, 'brass');
  // Folded ears & snout holding bright glazed apple
  staticGrid.fillBox(-16.2, 20.2, -4.5, -13.0, 23.2, -2.1, skinAmber, 'fin');
  staticGrid.fillBox(-16.2, 20.2, 2.1, -13.0, 23.2, 4.5, skinAmber, 'fin');
  staticGrid.fillEllipsoid(-21.0, 13.8, 0, 2.5, 2.5, 2.5, appleRed, 'emissive');
  staticGrid.set(-21, 17, 0, appleLeaf, 'fin');
  // Tucked roasted legs & curly tail
  for (const lx of [-8.0, 7.0]) {
    for (const lz of [-5.4, 5.4]) {
      staticGrid.fillEllipsoid(lx, 7.5, lz, 2.9, 3.4, 2.4, skinAmber, 'fin');
    }
  }
  staticGrid.fillBox(13, 16, 0, 16, 19, 2, skinCrispy, 'brass');

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildFoodTaho(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const cupCream = 0xf2ead9;
  const cupRim = 0xfffaf0;
  const cupStripeBlue = 0x3b8bc4;
  const cupStripeRed = 0xd44b3e;
  const tofuWhite = 0xfffdf5;
  const arnibalDark = 0x5c2008;
  const arnibalRich = 0x9c4312;
  const sagoPearl = 0x221006;
  const spoonMetal = 0xcfdbe6;

  // Tapered classic street-vendor cup with twin crisp colored stripes
  for (let y = 0; y <= 35; y++) {
    const rad = 9.8 + (y / 35) * 5.0;
    for (let x = -16; x <= 16; x++) {
      for (let z = -16; z <= 16; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        const isWall = r >= rad - 1.7 || y <= 1;
        if (isWall) {
          let hex = cupCream;
          if (y >= 33) hex = cupRim;
          else if (y >= 15 && y <= 17) hex = cupStripeBlue;
          else if (y >= 20 && y <= 21) hex = cupStripeRed;
          staticGrid.set(x, y, z, hex, 'fin');
        } else if (y <= 29) {
          staticGrid.set(x, y, z, y >= 23 ? tofuWhite : arnibalRich, 'fin');
        }
      }
    }
  }

  // Glossy marbled Arnibal syrup & plump sago tapioca spheres
  staticGrid.fillEllipsoid(
    0,
    33.0,
    0,
    11.8,
    2.4,
    11.8,
    (x, _y, z, dx, _dy, dz) => {
      if (Math.hypot(dx, dz) > 0.68) return tofuWhite;
      return ((Math.round(x * 0.55) + Math.round(z * 0.55)) & 1) === 0 ? arnibalDark : arnibalRich;
    },
    'brass'
  );
  const sagoCoords: Array<[number, number, number]> = [
    [-3.4, 35.2, 3.0],
    [3.2, 35.4, -2.6],
    [5.6, 35.0, 4.8],
    [-5.4, 35.3, -3.2],
    [0.3, 35.6, 5.4],
    [-1.6, 35.5, -5.8],
  ];
  for (const [sx, sy, sz] of sagoCoords) {
    staticGrid.fillEllipsoid(sx, sy, sz, 1.35, 1.2, 1.35, sagoPearl, 'brass');
  }

  // Brushed stainless spoon
  staticGrid.fillTaperedSegment(
    4.2,
    32.0,
    1.4,
    12.5,
    46.5,
    3.2,
    1.25,
    1.25,
    1.25,
    1.5,
    1.5,
    1.5,
    spoonMetal,
    'brass'
  );

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildFoodPuto(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const leafDark = 0x2f6b32;
  const leafGreen = 0x428c45;
  const putoWhite = 0xfcf8ed;
  const putoPandan = 0x96e398;
  const putoUbe = 0xc598f5;
  const cheeseGold = 0xffbd2e;
  const saltedEgg = 0xe84848;

  // Scalloped banana leaf mat with raised center rib
  staticGrid.fillEllipsoid(0, 2.4, 0, 25.4, 2.4, 25.4, (_x, y, z) =>
    y >= 4 && Math.abs(z) < 2.0 ? leafDark : leafGreen
  );

  // Three fluted steamed rice cakes topped with golden cheddar & salted egg accents
  const cakes: Array<{ cx: number; cy: number; cz: number; bodyHex: number; extraEgg: boolean }> = [
    { cx: -8.5, cy: 8.8, cz: 5.4, bodyHex: putoWhite, extraEgg: false },
    { cx: 9.0, cy: 8.8, cz: 4.8, bodyHex: putoPandan, extraEgg: false },
    { cx: 0.3, cy: 10.4, cz: -8.0, bodyHex: putoUbe, extraEgg: true },
  ];
  for (const cake of cakes) {
    staticGrid.fillEllipsoid(
      cake.cx,
      cake.cy,
      cake.cz,
      9.0,
      6.1,
      9.0,
      (x, _y, z, _dx, dy) => {
        const ang = Math.atan2(z - cake.cz, x - cake.cx);
        const fluted = dy < 0.2 && Math.sin(ang * 10) > 0.35;
        const baseTint = fluted ? 0xd9d0b8 : 0xe8e0cc;
        return lerpHex(baseTint, cake.bodyHex, Math.max(0, dy * 0.55 + 0.45));
      },
      'fin'
    );
    staticGrid.fillBox(
      Math.round(cake.cx - 3.2),
      Math.round(cake.cy + 5.4),
      Math.round(cake.cz - 3.0),
      Math.round(cake.cx + 3.2),
      Math.round(cake.cy + 7.4),
      Math.round(cake.cz + 3.0),
      cheeseGold,
      'brass'
    );
    if (cake.extraEgg) {
      staticGrid.fillEllipsoid(cake.cx + 2.4, cake.cy + 7.4, cake.cz - 1.1, 2.1, 1.2, 1.6, saltedEgg, 'fin');
    }
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildFoodBibingka(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const clayPan = 0x6b331f;
  const bananaLeaf = 0x366e33;
  const leafCharred = 0x24301a;
  const cakeGolden = 0xf5cb67;
  const cakeToasted = 0xc47321;
  const saltedEggRed = 0xd63642;
  const saltedEggYolk = 0xffaa29;
  const butterGlow = 0xffe26b;
  const coconutWhite = 0xfffef5;

  // Clay pan + charred overhanging banana-leaf collar
  staticGrid.fillEllipsoid(0, 4.0, 0, 25.0, 4.2, 25.0, clayPan, 'fin');
  staticGrid.fillEllipsoid(0, 7.2, 0, 28.0, 1.8, 28.0, (x, _y, z) =>
    Math.hypot(x, z) > 24.5 ? leafCharred : bananaLeaf
  );

  // Toasted golden rice cake dome with fire-blistered crust
  staticGrid.fillEllipsoid(0, 12.0, 0, 20.0, 5.3, 20.0, (x, y, z, _dx, dy) => {
    if (dy > 0.45) {
      return ((Math.round(x * 1.1) + Math.round(z * 1.1)) & 3) === 0 ? 0x69320e : cakeToasted;
    }
    return y >= 13 ? cakeToasted : cakeGolden;
  });

  // Two salted duck egg slices + melting butter pad + grated coconut shreds
  staticGrid.fillEllipsoid(-5.8, 17.3, 2.1, 5.6, 1.6, 3.4, saltedEggRed, 'fin');
  staticGrid.fillEllipsoid(-5.8, 18.0, 2.1, 3.1, 1.3, 2.2, saltedEggYolk, 'fin');
  staticGrid.fillEllipsoid(6.4, 17.3, -3.2, 5.0, 1.5, 3.3, saltedEggRed, 'fin');
  staticGrid.fillEllipsoid(6.4, 18.0, -3.2, 2.8, 1.3, 2.1, saltedEggYolk, 'fin');
  staticGrid.fillBox(-1, 16, -1, 3, 19, 3, butterGlow, 'brass');

  for (let i = -9; i <= 9; i += 2) {
    staticGrid.set(i, 19, 7 + (Math.abs(i) % 3), coconutWhite, 'emissive');
    staticGrid.set(-i, 19, -7 - (Math.abs(i) % 2), coconutWhite, 'emissive');
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}
