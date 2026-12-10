import { VoxelSculptGrid } from '../mythics/voxelGrid';
import { EQUIPMENT_CELL_SIZE, type BuiltEquipmentParts } from './types';

export function buildToolItak(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const woodHandle = 0x5c3318;
  const woodHighlight = 0x854e28;
  const brassGuard = 0xe8ba4d;
  const steelDark = 0x4f6170;
  const steelMid = 0x91a8bd;
  const steelBright = 0xcde0f0;
  const edgeSilver = 0xf2f9ff;

  // Sculpted hardwood pistol grip + brass pommel cap + bolstered guard
  staticGrid.fillTaperedSegment(
    -9.8,
    2.6,
    0,
    -6.6,
    13.8,
    0,
    3.0,
    2.6,
    2.6,
    2.45,
    2.45,
    2.45,
    (x, y) => ((Math.round(x) + Math.round(y)) % 3 === 0 ? woodHighlight : woodHandle),
    'fin'
  );
  staticGrid.fillBox(-12, 0, -3, -7, 3, 3, brassGuard, 'brass');
  staticGrid.fillBox(-10, 13, -4, -3, 16, 4, brassGuard, 'brass');

  // Sweeping broad bolo blade with spine, fuller blood groove, and 2-step beveled edge
  for (let y = 16; y <= 61; y++) {
    const t = (y - 16) / 45;
    const centerX = -5.8 + Math.sin(t * Math.PI * 0.65) * 10.6 + t * 6.6;
    const halfWidth = 2.9 + Math.sin(Math.pow(t, 0.75) * Math.PI) * 5.2;
    const x0 = Math.round(centerX - halfWidth);
    const x1 = Math.round(centerX + halfWidth * (t > 0.86 ? 0.45 : 1));
    for (let x = x0; x <= x1; x++) {
      const distFromEdge = x1 - x;
      const isSpine = x <= x0 + 1;
      const isEdge = distFromEdge === 0;
      const isBevel = distFromEdge === 1 || distFromEdge === 2;
      const isFuller = x === x0 + 3 && t > 0.14 && t < 0.78;
      for (let z = -3; z <= 3; z++) {
        if (isEdge && z !== 0) continue;
        if (distFromEdge === 1 && Math.abs(z) > 1) continue;
        if (distFromEdge === 2 && Math.abs(z) > 2) continue;
        if (isFuller && Math.abs(z) >= 2) continue;
        staticGrid.set(
          x,
          y,
          z,
          isEdge ? edgeSilver : isBevel ? steelBright : isSpine || isFuller ? steelDark : steelMid,
          isEdge || isBevel ? 'brass' : 'scale'
        );
      }
    }
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolKalasag(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const woodBase = 0x6b3a1c;
  const woodTrim = 0x42200c;
  const brassGold = 0xe8bc4d;
  const brassDark = 0x996b1f;
  const crimsonStripe = 0xb82922;
  const ivoryDot = 0xf2ebd9;
  const tealCore = 0x4de0dc;

  // Curved traditional hardwood shield with deep swallowtail horns
  for (let y = 0; y <= 53; y++) {
    const ny = (y - 26.5) / 26.5;
    const halfW = Math.round(17.6 - Math.abs(ny) * 5.6);
    const hornNotch = y <= 4 || y >= 49 ? 4.6 : 0;
    for (let x = -halfW; x <= halfW; x++) {
      if (hornNotch > 0 && Math.abs(x) < hornNotch) continue;
      const curveZ = Math.round((1 - Math.min(1, (x * x) / 338)) * 5.3);
      const isRim = Math.abs(x) >= halfW - 1 || y <= 1 || y >= 52;
      const isCross = Math.abs(Math.abs(x) - Math.abs(y - 26)) <= 1 && Math.abs(x) <= 13;
      const isCenterRidge = Math.abs(x) <= 2 && (y < 19 || y > 34);

      for (let z = curveZ; z <= curveZ + 3; z++) {
        let hex = woodBase;
        let finish: 'fin' | 'brass' = 'fin';
        if (isRim) {
          const isStud = (Math.abs(x) + y) % 6 === 0;
          hex = isStud ? brassGold : woodTrim;
          finish = isStud ? 'brass' : 'fin';
        } else if (isCross && z > curveZ + 1) {
          hex = brassDark;
          finish = 'brass';
        } else if (isCenterRidge && z > curveZ + 1) {
          hex = Math.abs(x) === 0 && y % 5 === 0 ? ivoryDot : crimsonStripe;
        }
        staticGrid.set(x, y, z, hex, finish);
      }
    }
  }

  // Sculpted brass sun umbo boss + radiant cyan spirit core
  staticGrid.fillEllipsoid(0, 26.5, 7.6, 6.1, 6.1, 3.4, brassGold, 'brass');
  staticGrid.fillEllipsoid(0, 26.5, 10.0, 2.0, 2.0, 1.5, tealCore, 'emissive');

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolPana(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bowWood = 0x7d451e;
  const bowHighlight = 0xa86432;
  const bowTip = 0xdec073;
  const gripLeather = 0x261912;
  const stringIvory = 0xf5efe0;
  const arrowShaft = 0xcfa25c;
  const featherTeal = 0x3dd9cf;
  const arrowheadSteel = 0xdfeafa;

  // Recurve hardwood bow limbs + stitched leather grip + carved horn nock tips
  staticGrid.fillSpline(
    [
      { x: -10.0, y: 2.6, z: 0, rx: 1.5 },
      { x: -6.8, y: 6.6, z: 0, rx: 1.7 },
      { x: -1.3, y: 14.6, z: 0, rx: 2.15 },
      { x: 4.8, y: 29.3, z: 0, rx: 2.7 },
      { x: -1.3, y: 44.0, z: 0, rx: 2.15 },
      { x: -6.8, y: 52.0, z: 0, rx: 1.7 },
      { x: -10.0, y: 56.0, z: 0, rx: 1.5 },
    ],
    (_x, y, z) => {
      if (y >= 24 && y <= 34) return gripLeather;
      if (y <= 5 || y >= 53) return bowTip;
      return Math.abs(z) <= 1 ? bowHighlight : bowWood;
    },
    'fin'
  );

  // Taut bowstring drawn cleanly to arrow nock
  staticGrid.fillTaperedSegment(-9.8, 3.2, 0, -16.5, 29.3, 0, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, stringIvory, 'emissive');
  staticGrid.fillTaperedSegment(-16.5, 29.3, 0, -9.8, 55.4, 0, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, stringIvory, 'emissive');

  // Nocked arrow with crisp feathered fletching and broadhead steel point
  staticGrid.fillTaperedSegment(-16.2, 29.3, 0, 19.3, 29.3, 0, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, arrowShaft, 'fin');
  staticGrid.fillBox(-16, 26, -2, -9, 32, 2, (_x, y, z) =>
    Math.abs(y - 29) <= 1 && Math.abs(z) <= 1 ? arrowShaft : featherTeal
  , 'emissive');
  staticGrid.fillBox(19, 27, -1, 24, 31, 1, arrowheadSteel, 'brass');
  staticGrid.fillBox(24, 28, 0, 28, 30, 0, arrowheadSteel, 'brass');

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolSalakot(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const rattanLight = 0xdead52;
  const rattanDark = 0x996720;
  const rimTrim = 0x593212;
  const brassSpire = 0xf4cc5b;
  const silverCap = 0xeaf2f9;

  // Conical rattan shell with crisp woven diamond ribbing, dark rim hoop, and silver crown cap
  for (let y = 0; y <= 27; y++) {
    const t = y / 27;
    const rad = Math.max(2.0, 28.0 * (1 - t * 0.88));
    for (let x = -29; x <= 29; x++) {
      for (let z = -29; z <= 29; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        if (y < 21 && r < rad - 3.3) continue;

        const isOuterLip = y <= 3 && r > rad - 3.1;
        const angleIdx = Math.round((Math.atan2(z, x) / Math.PI) * 14);
        const weave = ((Math.round(r * 0.52) + angleIdx) & 1) === 0;
        let hex = weave ? rattanLight : rattanDark;
        let finish: 'fin' | 'brass' = 'fin';
        if (isOuterLip) {
          hex = rimTrim;
        } else if (y >= 22) {
          hex = silverCap;
          finish = 'brass';
        }
        staticGrid.set(x, y, z, hex, finish);
      }
    }
  }

  // Ornate sculpted brass pinnacle spire with collar ring
  staticGrid.fillEllipsoid(0, 30.4, 0, 3.7, 2.6, 3.7, brassSpire, 'brass');
  staticGrid.fillTaperedSegment(0, 29, 0, 0, 41, 0, 1.85, 1.85, 1.85, 0.7, 0.7, 0.7, brassSpire, 'brass');

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolSalapang(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bambooPole = 0xad7a3a;
  const bambooNode = 0x7d5320;
  const cordWrap = 0x3b2618;
  const steelBase = 0x8aa1b5;
  const steelTip = 0xeaf5ff;

  // Jointed bamboo pole + woven cord collar
  staticGrid.fillTaperedSegment(
    0,
    0,
    0,
    0,
    41,
    0,
    2.05,
    2.05,
    2.05,
    1.9,
    1.9,
    1.9,
    (_x, y) => (Math.round(y) % 10 === 0 ? bambooNode : bambooPole),
    'fin'
  );
  staticGrid.fillEllipsoid(0, 40.5, 0, 3.4, 3.6, 3.1, cordWrap, 'fin');

  // Forged steel yoke + three barbed trident prongs
  staticGrid.fillBox(-11, 42, -1, 11, 45, 1, steelBase, 'brass');
  staticGrid.fillTaperedSegment(0, 45, 0, 0, 65, 0, 1.9, 1.9, 1.55, 0.75, 0.75, 0.75, steelTip, 'brass');
  staticGrid.fillTaperedSegment(-10.6, 45, 0, -10.6, 60, 0, 1.65, 1.65, 1.3, 0.7, 0.7, 0.7, steelBase, 'brass');
  staticGrid.fillTaperedSegment(10.6, 45, 0, 10.6, 60, 0, 1.65, 1.65, 1.3, 0.7, 0.7, 0.7, steelBase, 'brass');

  // Barbed side spurs on all three prongs
  for (const [bx, by, dir] of [
    [-8, 56, 2],
    [8, 56, -2],
    [-3, 59, -2],
    [3, 59, 2],
  ] as const) {
    staticGrid.fillBox(Math.min(bx, bx + dir), by, 0, Math.max(bx, bx + dir), by + 3, 0, steelTip, 'brass');
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolSibat(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const shaftDark = 0x6b3a1c;
  const shaftLight = 0x945930;
  const rattanBind = 0xdba952;
  const steelCore = 0x93a8ba;
  const midribSteel = 0x687b8c;
  const edgeGleam = 0xf2f9ff;

  // Carved hardwood shaft + brass butt cap + rattan collar wrapping
  staticGrid.fillTaperedSegment(
    0,
    2.5,
    0,
    0,
    41,
    0,
    1.85,
    1.85,
    1.85,
    1.85,
    1.85,
    1.85,
    (_x, y) => (Math.round(y) % 6 === 0 ? shaftLight : shaftDark),
    'fin'
  );
  staticGrid.fillEllipsoid(0, 2.4, 0, 2.6, 2.6, 2.6, rattanBind, 'brass');
  staticGrid.fillEllipsoid(0, 40.5, 0, 3.0, 3.4, 3.0, rattanBind, 'brass');

  // Leaf-bladed forged steel war spearhead with 3D central diamond midrib & gleaming bevel edges
  for (let y = 42; y <= 65; y++) {
    const t = (y - 42) / 23;
    const halfW = t < 0.28 ? Math.round(2.1 + (t / 0.28) * 3.7) : Math.max(0, Math.round(6.1 * (1 - (t - 0.28) / 0.72)));
    for (let x = -halfW; x <= halfW; x++) {
      const isEdge = Math.abs(x) === halfW || y >= 64;
      const isMidrib = Math.abs(x) <= 1 && t < 0.85;
      const thickZ = isMidrib ? (x === 0 ? 2 : 1) : 0;
      for (let z = -thickZ; z <= thickZ; z++) {
        staticGrid.set(
          x,
          y,
          z,
          isEdge ? edgeGleam : isMidrib && Math.abs(z) >= 1 ? midribSteel : steelCore,
          'brass'
        );
      }
    }
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolKampilan(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const hiltDark = 0x3b2010;
  const hiltAccent = 0x5c341d;
  const brassCross = 0xe8ba4a;
  const bladeSteel = 0xa2b8cc;
  const bladeSpine = 0x627485;
  const bladeEdge = 0xf4faff;
  const tuftCrimson = 0xc92a2a;

  // Iconic open-jaw crocodile-style bifurcated hilt + crimson horsehair tassel + brass guard
  staticGrid.fillBox(-5, 0, -2, 3, 3, 2, hiltDark, 'fin');
  staticGrid.fillBox(-8, 3, -2, -5, 5, 2, hiltAccent, 'fin');
  staticGrid.fillBox(3, 3, -2, 7, 5, 2, hiltAccent, 'fin');
  staticGrid.fillTaperedSegment(-1.3, 3, 0, -1.3, 14.5, 0, 2.0, 2.0, 1.7, 1.8, 1.8, 1.6, hiltDark, 'fin');
  staticGrid.fillEllipsoid(-5.6, 3.2, 3.4, 1.8, 3.7, 2.1, tuftCrimson, 'fin');
  staticGrid.fillBox(-5, 13, -3, 5, 16, 3, brassCross, 'brass');

  // Broad flaring single-edged Kampilan blade with swept crocodile-jaw bifurcated tip
  for (let y = 16; y <= 64; y++) {
    const t = (y - 16) / 48;
    const minX = -3;
    const maxX = Math.round(3 + Math.min(1, t * 1.12) * 6.4);
    const spurLimitX = y >= 57 ? minX + Math.max(0, 58 - y) : maxX;
    const mainPointMinX = y >= 57 ? Math.round(maxX - (64 - y) * 0.9) : minX;
    for (let x = minX; x <= maxX; x++) {
      if (y >= 57 && x > spurLimitX && x < mainPointMinX) continue;
      if (y >= 61 && x > maxX - (y - 61)) continue;
      const isSpine = x <= minX + 1;
      const isEdge = x === maxX || (y >= 57 && x === mainPointMinX) || (y >= 61 && x === maxX - (y - 61));
      for (let z = -2; z <= 2; z++) {
        if (isEdge && z !== 0) continue;
        if (Math.abs(z) === 2 && (x >= maxX - 1 || x <= minX)) continue;
        staticGrid.set(
          x,
          y,
          z,
          isEdge ? bladeEdge : isSpine ? bladeSpine : bladeSteel,
          'brass'
        );
      }
    }
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolLambat(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const ropeTan = 0xd1ab66;
  const ropeDark = 0x8f6932;
  const bambooHoop = 0x7d4d22;
  const corkOrange = 0xeb8438;
  const sinkerLead = 0x4f5c6b;

  // Twin bowed bamboo frame poles + lashed spreader bar
  staticGrid.fillTaperedSegment(-18.6, 0, 0, -10.6, 40, 0, 1.8, 1.8, 1.8, 1.5, 1.5, 1.5, bambooHoop, 'fin');
  staticGrid.fillTaperedSegment(18.6, 0, 0, 10.6, 40, 0, 1.8, 1.8, 1.8, 1.5, 1.5, 1.5, bambooHoop, 'fin');
  staticGrid.fillBox(-11, 39, -1, 11, 41, 1, bambooHoop, 'fin');

  // Diamond-knotted woven net pouch curving smoothly in 3D
  for (let y = 8; y <= 39; y++) {
    const t = (y - 8) / 31;
    const spanX = Math.round(17.3 - t * 6.6);
    const sagZ = Math.round(Math.sin(t * Math.PI) * 6.6);
    for (let x = -spanX; x <= spanX; x++) {
      const diagA = Math.abs((x + y) % 5) === 0;
      const diagB = Math.abs((x - y) % 5) === 0;
      if (diagA || diagB || y >= 37 || y <= 9) {
        const hex = ((x + y) & 1) === 0 ? ropeTan : ropeDark;
        staticGrid.set(x, y, sagZ, hex, 'fin');
        staticGrid.set(x, y, sagZ - 1, hex, 'fin');
      }
    }
  }

  // Carved cork floats on top bar + weighted sinkers at lower edge
  for (const cx of [-8, 0, 8]) {
    staticGrid.fillEllipsoid(cx, 41.5, 0, 2.5, 2.1, 2.5, corkOrange, 'fin');
    staticGrid.fillEllipsoid(cx * 1.4, 7.6, 2.1, 2.0, 1.8, 2.0, sinkerLead, 'brass');
  }

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}

export function buildToolTungkod(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const staffWood = 0x5c3318;
  const staffLight = 0x85522c;
  const vineWrap = 0x45a35b;
  const vineLeaf = 0x6dd680;
  const brassCradle = 0xe8bc4d;
  const jadeOrb = 0x4ef5b8;

  // Spiral-carved healing staff wrapped in living green vines
  staticGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: 2.3 },
      { x: 1.2, y: 16.0, z: 0, rx: 2.15 },
      { x: -0.9, y: 32.0, z: 0.5, rx: 2.15 },
      { x: 0, y: 46.6, z: 0, rx: 2.6 },
    ],
    (x, y, z) => {
      const twist = Math.sin(y * 0.35 + Math.atan2(z, x));
      if (twist > 0.72) return vineWrap;
      return Math.round(y) % 5 === 0 ? staffWood : staffLight;
    },
    'fin'
  );
  staticGrid.fillBox(-4, 33, 0, -2, 36, 1, vineLeaf, 'fin');
  staticGrid.fillBox(2, 21, 0, 4, 24, 1, vineLeaf, 'fin');

  // Sweeping golden brass crescent cradle
  staticGrid.fillSpline(
    [
      { x: 0, y: 46.6, z: 0, rx: 2.55 },
      { x: -6.4, y: 52.0, z: 0, rx: 2.15 },
      { x: -4.2, y: 59.2, z: 0, rx: 1.9 },
      { x: 3.2, y: 60.8, z: 0, rx: 1.75 },
    ],
    brassCradle,
    'brass'
  );

  // Floating faceted healing jade orb
  const orb = new VoxelSculptGrid();
  orb.fillEllipsoid(0, 0, 0, 3.7, 4.5, 3.7, (_x, y) =>
    Math.abs(y) < 1 ? 0x99ffe0 : jadeOrb
  , 'emissive');

  return {
    staticGrid,
    cellSize: EQUIPMENT_CELL_SIZE,
    floatParts: [
      { grid: orb, pivot: [1.0, 53.8, 0], bobAmp: 1.1, bobFreq: 2.8, spinSpeed: 1.4 },
    ],
  };
}

export function buildToolKalawit(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const handleBamboo = 0x94612c;
  const handleNode = 0x6b431c;
  const rattanCollar = 0xdba952;
  const hookSteel = 0x7f98ad;
  const hookEdge = 0xf0f8ff;

  // Jointed bamboo pole + brass lanyard pommel ring + braided collar
  staticGrid.fillTaperedSegment(
    -2.6,
    2.6,
    0,
    -2.6,
    37,
    0,
    1.8,
    1.8,
    1.8,
    1.8,
    1.8,
    1.8,
    (_x, y) => (Math.round(y) % 9 === 0 ? handleNode : handleBamboo),
    'fin'
  );
  staticGrid.fillEllipsoid(-2.6, 2.6, 0, 3.7, 2.4, 2.9, rattanCollar, 'brass');
  staticGrid.fillBox(-5, 34, -3, 0, 40, 3, rattanCollar, 'brass');

  // Heavy forged grappling hook curving cleanly into barbed tip
  staticGrid.fillSpline(
    [
      { x: -2.6, y: 40, z: 0, rx: 2.3 },
      { x: -2.6, y: 53, z: 0, rx: 2.3 },
      { x: 6.6, y: 60.0, z: 0, rx: 2.15 },
      { x: 16.0, y: 54.6, z: 0, rx: 1.9 },
      { x: 12.0, y: 44.0, z: 0, rx: 1.5 },
      { x: 9.0, y: 46.4, z: 0, rx: 1.05 },
    ],
    (_x, _y, _z, u) => (u > 0.72 ? hookEdge : hookSteel),
    'brass'
  );

  return { staticGrid, cellSize: EQUIPMENT_CELL_SIZE };
}
