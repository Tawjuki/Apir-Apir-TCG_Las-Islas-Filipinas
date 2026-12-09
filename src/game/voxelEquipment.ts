import * as THREE from 'three';
import {
  getEquipmentDefinition,
  type EquipmentCardId,
  type EquipmentCategory,
} from './equipment';
import { VoxelSculptGrid, lerpHex } from './mythics/voxelGrid';
import type { MythicFinish } from './mythics/shared';
import { getSharedUnitShowcaseMaterials } from './units/voxelRig';

export interface EquipmentVisual {
  readonly id: EquipmentCardId;
  readonly name: string;
  readonly category: EquipmentCategory;
  readonly group: THREE.Group;
  readonly hitMesh: THREE.Mesh;
  readonly heightWorldUnits: number;
  readonly widthWorldUnits: number;
  readonly voxelCount: number;
  readonly partCount: number;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export interface CreateEquipmentModelOptions {
  position?: { x: number; y: number; z: number };
  heading?: number;
  castShadow?: boolean;
  maxAnisotropy?: number;
  scale?: number;
  rotateSlowly?: boolean;
}

interface BuiltEquipmentParts {
  staticGrid: VoxelSculptGrid;
  floatParts?: Array<{
    grid: VoxelSculptGrid;
    pivot: [number, number, number];
    bobAmp?: number;
    bobFreq?: number;
    spinSpeed?: number;
    phaseOffset?: number;
  }>;
  cellSize?: number;
}

function addEllipsoidRing(
  grid: VoxelSculptGrid,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  color: number,
  finish: MythicFinish = 'fin'
): void {
  grid.fillEllipsoid(cx, cy, cz, rx, ry, rz, color, finish);
}

function buildFoodBananaCue(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bamboo = 0xd9b36c;
  const bambooDark = 0xab8242;
  const crustGold = 0xd68524;
  const crustLight = 0xf4c44e;
  const sugarGlaze = 0x7c3412;
  const glazeGloss = 0x4f1c08;

  staticGrid.fillTaperedSegment(
    -7,
    1,
    0,
    8,
    18,
    0,
    0.7,
    0.7,
    0.7,
    0.55,
    0.55,
    0.55,
    (_x, _y, _z, u) => (u < 0.25 ? bambooDark : bamboo),
    'scale'
  );

  staticGrid.fillEllipsoid(-5.5, 2.8, 0, 2.2, 2.0, 2.2, 0x3b7d3e, 'fin');

  const centers: Array<[number, number, number]> = [
    [-1.2, 7.6, 0],
    [3.8, 13.0, 0],
  ];
  for (const [cx, cy, cz] of centers) {
    staticGrid.fillEllipsoid(
      cx,
      cy,
      cz,
      3.8,
      3.5,
      3.7,
      (_x, _y, _z, dx, dy, dz) => {
        const ridge = Math.abs(dx) + Math.abs(dz);
        if (dy > 0.35 && Math.sin(dx * 5 + dy * 4) > 0.25) return sugarGlaze;
        if (ridge < 0.45 && dy > 0.2) return crustLight;
        if ((Math.round(dx * 6 + dy * 5) & 3) === 0) return glazeGloss;
        return lerpHex(crustGold, crustLight, Math.max(0, 0.5 + dy * 0.35));
      },
      (_x, _y, _z, _u, dy) => (dy > 0.2 ? 'brass' : 'fin')
    );
  }

  const shimmer = new VoxelSculptGrid();
  shimmer.set(0, 0, 0, 0xffd269, 'emissive');
  shimmer.set(6, 3, 2, 0xffe494, 'emissive');

  return {
    staticGrid,
    floatParts: [{ grid: shimmer, pivot: [-3, 12, -2], bobAmp: 0.45, bobFreq: 2.6 }],
  };
}

function buildFoodNilagangItlog(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const plateCream = 0xdad5c7;
  const plateRim = 0x5c809e;
  const eggWhite = 0xfaf7ee;
  const eggShade = 0xe8e0cb;
  const yolkDeep = 0xe58d19;
  const yolkBright = 0xffca38;
  const saltGrain = 0xfffdf8;

  staticGrid.fillEllipsoid(0, 1.4, 0, 10.2, 1.2, 10.2, (x, y, z) => {
    const r = Math.hypot(x, z);
    if (r > 8.6 && y >= 2) return plateRim;
    return y === 0 ? 0xbab3a2 : plateCream;
  });
  staticGrid.carveEllipsoid(0, 2.8, 0, 8.2, 1.0, 8.2);

  staticGrid.fillEllipsoid(
    -3.2,
    5.6,
    0.5,
    3.9,
    4.9,
    3.6,
    (_x, _y, _z, _dx, dy, dz) => {
      if (dz > 0.35 && Math.hypot(_x + 3.2, _y - 5.2) <= 2.3) {
        return dy > 0 ? yolkBright : yolkDeep;
      }
      return dy > 0 ? eggWhite : eggShade;
    },
    'fin'
  );
  staticGrid.fillEllipsoid(
    -3.2,
    5.2,
    3.1,
    2.1,
    2.2,
    1.5,
    (_x, _y, _z, _dx, dy) => lerpHex(yolkDeep, yolkBright, Math.max(0, dy * 0.5 + 0.5)),
    'fin'
  );

  staticGrid.fillEllipsoid(
    3.8,
    4.6,
    -1.2,
    3.6,
    3.4,
    3.8,
    (_x, _y, _z, _dx, dy) => {
      if (dy > 0.35 && Math.hypot(_x - 3.8, _z + 1.2) <= 2.0) return yolkBright;
      return dy > 0.25 ? eggWhite : eggShade;
    },
    'fin'
  );
  staticGrid.fillEllipsoid(3.4, 2.6, 4.4, 1.8, 1.1, 1.8, saltGrain, 'emissive');

  return { staticGrid };
}

function buildFoodPandesal(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const wickerLight = 0xb98245;
  const wickerDark = 0x7c4e24;
  const crustTan = 0xc57d3b;
  const crustBaked = 0x99531e;
  const crumbGold = 0xe8ba72;
  const paperCream = 0xf2e7cf;

  staticGrid.fillEllipsoid(0, 2.4, 0, 10.6, 2.6, 8.6, (x, y, z) => {
    const pattern = ((Math.round(x) + Math.round(z) + Math.round(y)) & 1) === 0;
    return pattern ? wickerLight : wickerDark;
  });
  staticGrid.carveEllipsoid(0, 4.2, 0, 8.8, 2.2, 6.8);
  staticGrid.fillEllipsoid(0, 3.0, 0, 8.6, 1.1, 6.6, paperCream, 'fin');

  const rolls: Array<[number, number, number, number]> = [
    [-3.8, 5.5, -1.6, 3.2],
    [3.5, 5.4, -1.4, 3.1],
    [-2.0, 5.7, 2.3, 3.3],
    [2.8, 6.2, 1.8, 3.2],
  ];
  for (const [rx, ry, rz, rad] of rolls) {
    staticGrid.fillEllipsoid(
      rx,
      ry,
      rz,
      rad,
      rad * 0.78,
      rad * 0.92,
      (x, _y, z, _dx, dy) => {
        if (dy > 0.55) {
          return ((Math.round(x * 3) + Math.round(z * 5)) & 3) === 0 ? crumbGold : crustBaked;
        }
        return lerpHex(crustTan, crumbGold, Math.max(0, 0.35 + dy * 0.4));
      },
      'fin'
    );
  }

  const aroma = new VoxelSculptGrid();
  aroma.fillEllipsoid(0, 0, 0, 0.7, 1.6, 0.7, 0xfff3d4, 'emissive');
  aroma.fillEllipsoid(2, 1.8, -1, 0.6, 1.4, 0.6, 0xffe9b8, 'emissive');

  return {
    staticGrid,
    floatParts: [{ grid: aroma, pivot: [-1, 10, 0], bobAmp: 0.55, bobFreq: 2.1 }],
  };
}

function buildFoodChickenAdobo(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const clayDark = 0x5c2c1a;
  const clayLip = 0x7d3d25;
  const soyBroth = 0x45200d;
  const chickenGlaze = 0x8f4318;
  const chickenRich = 0xb86228;
  const garlicCream = 0xf2dfad;
  const bayLeaf = 0x4b7038;
  const peppercorn = 0x221712;

  staticGrid.fillEllipsoid(0, 3.6, 0, 9.5, 4.0, 9.5, (x, y, z) => {
    if (y >= 6) return clayLip;
    return (Math.round(x + z) & 2) === 0 ? clayDark : 0x6b3520;
  });
  staticGrid.carveBox(-7, 5, -7, 7, 9, 7);
  staticGrid.fillEllipsoid(0, 4.9, 0, 7.2, 1.0, 7.2, soyBroth, 'brass');

  staticGrid.fillTaperedSegment(
    -3.8,
    5.4,
    1.0,
    2.5,
    8.2,
    -1.2,
    2.9,
    2.5,
    2.5,
    1.1,
    1.1,
    1.1,
    (_x, _y, _z, u, dy) => {
      if (u > 0.78) return garlicCream;
      return lerpHex(chickenGlaze, chickenRich, Math.max(0, dy * 0.5 + 0.5));
    },
    'brass'
  );
  staticGrid.fillTaperedSegment(
    2.2,
    5.4,
    2.6,
    -2.8,
    7.6,
    -2.4,
    2.6,
    2.3,
    2.3,
    1.0,
    1.0,
    1.0,
    (_x, _y, _z, u, dy) =>
      u > 0.8 ? garlicCream : lerpHex(chickenGlaze, chickenRich, dy * 0.4 + 0.5),
    'brass'
  );

  staticGrid.fillEllipsoid(-1.2, 6.2, 3.2, 1.3, 1.0, 1.2, garlicCream, 'fin');
  staticGrid.fillBox(1.5, 6.0, -3.5, 4.2, 6.4, -1.8, bayLeaf, 'fin');
  staticGrid.set(0, 6.0, 0.5, peppercorn, 'fin');
  staticGrid.set(-4.0, 5.9, -2.0, peppercorn, 'fin');

  return { staticGrid };
}

function buildFoodHaloHalo(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const glassBase = 0xbce6f5;
  const glassRim = 0xe1f6ff;
  const redBean = 0x8c2330;
  const bananaYellow = 0xf2c94c;
  const gulamanGreen = 0x52c77d;
  const shavedIce = 0xeaf6ff;
  const lecheFlan = 0xf4a836;
  const caramelTop = 0x9e4b10;
  const ubePurple = 0x8c42d9;
  const ubeHighlight = 0xb57cff;
  const waferStick = 0xd69656;

  staticGrid.fillBox(-4, 0, -4, 4, 1, 4, glassBase, 'brass');
  staticGrid.fillBox(-1, 1, -1, 1, 3, 1, glassBase, 'brass');

  for (let y = 4; y <= 13; y++) {
    const rad = 4.2 + (y - 4) * 0.16;
    for (let x = -6; x <= 6; x++) {
      for (let z = -6; z <= 6; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        const isShell = r >= rad - 0.85;
        if (isShell) {
          staticGrid.set(x, y, z, y === 13 ? glassRim : glassBase, 'brass');
        } else if (y <= 6) {
          staticGrid.set(x, y, z, ((x + z) & 1) === 0 ? redBean : 0x6b1822, 'fin');
        } else if (y <= 8) {
          staticGrid.set(x, y, z, x > 0 ? gulamanGreen : bananaYellow, 'fin');
        } else {
          staticGrid.set(x, y, z, ((x + y) & 1) === 0 ? shavedIce : 0xd5ecfa, 'fin');
        }
      }
    }
  }

  staticGrid.fillEllipsoid(0, 14.2, 0, 4.8, 2.8, 4.8, shavedIce, 'fin');
  staticGrid.fillEllipsoid(-1.4, 16.8, 0.8, 2.8, 2.4, 2.8, (_x, _y, _z, _dx, dy) =>
    lerpHex(ubePurple, ubeHighlight, Math.max(0, dy * 0.5 + 0.5))
  );
  staticGrid.fillBox(0.8, 15.2, -2.5, 4.2, 17.2, 1.0, (_x, y) =>
    y === 17 ? caramelTop : lecheFlan
  );
  staticGrid.fillTaperedSegment(
    2.5,
    13.0,
    1.5,
    5.2,
    20.5,
    2.8,
    0.55,
    0.55,
    0.55,
    0.7,
    0.7,
    0.7,
    waferStick,
    'brass'
  );

  const frost = new VoxelSculptGrid();
  frost.set(0, 0, 0, 0x9be7ff, 'emissive');
  frost.set(-6, -2, 3, 0xd8a3ff, 'emissive');

  return {
    staticGrid,
    floatParts: [{ grid: frost, pivot: [3, 18, -3], bobAmp: 0.45, bobFreq: 2.5 }],
  };
}

function buildFoodSinigang(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bowlOuter = 0x3b2820;
  const bowlRim = 0x68422f;
  const brothWarm = 0xd9a84e;
  const brothLight = 0xedd07e;
  const shrimpCoral = 0xf26b3a;
  const kangkongGreen = 0x3e8c45;
  const radishWhite = 0xf5f2ea;
  const ladleWood = 0x8f5629;

  staticGrid.fillEllipsoid(0, 3.4, 0, 10.0, 3.8, 10.0, (_x, y, z) => {
    const r = Math.hypot(_x, z);
    if (y >= 6 && r > 7.5) return bowlRim;
    return bowlOuter;
  });
  staticGrid.carveEllipsoid(0, 5.4, 0, 8.2, 3.2, 8.2);

  staticGrid.fillEllipsoid(
    0,
    5.1,
    0,
    7.8,
    0.9,
    7.8,
    (_x, _y, _z, dx, _dy, dz) => {
      const dist = Math.hypot(dx, dz);
      return lerpHex(brothWarm, brothLight, Math.max(0, 1 - dist));
    },
    'brass'
  );

  staticGrid.fillTaperedSegment(
    -3.5,
    5.8,
    -1.2,
    -1.2,
    6.4,
    2.2,
    1.3,
    1.1,
    1.1,
    0.8,
    0.8,
    0.8,
    shrimpCoral,
    'fin'
  );
  staticGrid.fillBox(1.5, 5.5, -2.5, 3.8, 6.4, -0.5, radishWhite, 'fin');
  staticGrid.fillBox(-1.5, 5.6, 1.5, 2.2, 6.2, 4.2, kangkongGreen, 'fin');
  staticGrid.fillBox(-4.5, 5.5, 1.8, -2.5, 6.2, 3.5, kangkongGreen, 'fin');

  staticGrid.fillTaperedSegment(
    2.5,
    5.5,
    1.2,
    7.5,
    11.2,
    3.2,
    0.7,
    0.7,
    0.7,
    0.85,
    0.85,
    0.85,
    ladleWood,
    'fin'
  );

  const steam = new VoxelSculptGrid();
  steam.fillEllipsoid(-2, 0, 0, 1.1, 1.4, 1.1, 0xf7f9fc, 'emissive');
  steam.fillEllipsoid(2, 2.0, -1, 0.9, 1.2, 0.9, 0xe4eff7, 'emissive');

  return {
    staticGrid,
    floatParts: [{ grid: steam, pivot: [0, 9.5, 0], bobAmp: 0.65, bobFreq: 2.0 }],
  };
}

function buildFoodLechon(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const leafDark = 0x2e6e32;
  const leafMid = 0x4ca34e;
  const skinAmber = 0xbd4e14;
  const skinCrispy = 0xe87b22;
  const skinBright = 0xffa638;
  const bambooSpit = 0xc79e54;
  const appleRed = 0xd92b2b;

  staticGrid.fillBox(-10, 0, -5, 10, 1, 5, (x, _y, z) =>
    ((Math.round(x) + Math.round(z)) & 1) === 0 ? leafMid : leafDark
  );
  staticGrid.fillBox(-9, 1, -1, -8, 4, 1, bambooSpit, 'fin');
  staticGrid.fillBox(8, 1, -1, 9, 4, 1, bambooSpit, 'fin');
  staticGrid.fillBox(-10, 4, 0, 10, 4, 0, bambooSpit, 'fin');

  staticGrid.fillEllipsoid(
    -0.5,
    5.6,
    0,
    5.8,
    3.8,
    3.6,
    (_x, _y, _z, _dx, dy) => {
      if (dy > 0.55) return skinBright;
      return lerpHex(skinAmber, skinCrispy, Math.max(0, dy * 0.5 + 0.5));
    },
    'brass'
  );
  staticGrid.fillEllipsoid(-5.8, 5.8, 0, 2.3, 2.2, 2.1, skinCrispy, 'brass');
  staticGrid.fillBox(-6.0, 7.6, -1.6, -5.0, 8.6, -0.8, skinAmber, 'fin');
  staticGrid.fillBox(-6.0, 7.6, 0.8, -5.0, 8.6, 1.6, skinAmber, 'fin');
  staticGrid.fillEllipsoid(-8.0, 5.2, 0, 0.9, 0.9, 0.9, appleRed, 'emissive');
  staticGrid.fillBox(-3.5, 2.0, -2.5, -2.2, 3.8, -1.5, skinAmber, 'fin');
  staticGrid.fillBox(-3.5, 2.0, 1.5, -2.2, 3.8, 2.5, skinAmber, 'fin');
  staticGrid.fillBox(2.2, 2.0, -2.5, 3.5, 3.8, -1.5, skinAmber, 'fin');
  staticGrid.fillBox(2.2, 2.0, 1.5, 3.5, 3.8, 2.5, skinAmber, 'fin');

  return { staticGrid };
}

function buildFoodTaho(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const cupCream = 0xefe7d6;
  const cupStripe = 0x3b8bc4;
  const tofuWhite = 0xfffcf2;
  const arnibalDark = 0x63240a;
  const arnibalRich = 0x994213;
  const sagoPearl = 0x261208;
  const spoonMetal = 0xcfdbe6;

  for (let y = 0; y <= 13; y++) {
    const rad = 3.8 + (y / 13) * 1.9;
    for (let x = -6; x <= 6; x++) {
      for (let z = -6; z <= 6; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        const isWall = r >= rad - 0.85 || y === 0;
        if (isWall) {
          const isBand = y >= 5 && y <= 7;
          staticGrid.set(x, y, z, isBand ? cupStripe : cupCream, 'fin');
        } else if (y <= 11) {
          staticGrid.set(x, y, z, y >= 9 ? tofuWhite : arnibalRich, 'fin');
        }
      }
    }
  }

  staticGrid.fillEllipsoid(
    0,
    12.6,
    0,
    4.4,
    1.0,
    4.4,
    (_x, _y, _z, dx, _dy, dz) => {
      if (Math.hypot(dx, dz) > 0.65) return tofuWhite;
      return ((Math.round(_x) + Math.round(_z)) & 1) === 0 ? arnibalDark : arnibalRich;
    },
    'brass'
  );
  const sagoCoords: Array<[number, number, number]> = [
    [-1, 13.5, 1],
    [1, 13.6, -1],
    [2, 13.4, 2],
    [-2, 13.5, -1],
    [0, 13.7, 2],
  ];
  for (const [sx, sy, sz] of sagoCoords) {
    staticGrid.set(sx, sy, sz, sagoPearl, 'brass');
  }

  staticGrid.fillTaperedSegment(
    1.6,
    12.2,
    0.5,
    4.8,
    17.5,
    1.2,
    0.55,
    0.55,
    0.55,
    0.65,
    0.65,
    0.65,
    spoonMetal,
    'brass'
  );

  return { staticGrid };
}

function buildFoodPuto(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const leafGreen = 0x3b7f3e;
  const putoWhite = 0xfaf6ea;
  const putoPandan = 0x9ce39e;
  const putoUbe = 0xc59cf2;
  const cheeseGold = 0xffbd2e;

  staticGrid.fillEllipsoid(0, 1.0, 0, 9.6, 1.0, 9.6, leafGreen, 'fin');

  const cakes: Array<{ cx: number; cy: number; cz: number; bodyHex: number }> = [
    { cx: -3.2, cy: 3.4, cz: 2.0, bodyHex: putoWhite },
    { cx: 3.4, cy: 3.4, cz: 1.8, bodyHex: putoPandan },
    { cx: 0.1, cy: 4.0, cz: -3.0, bodyHex: putoUbe },
  ];
  for (const cake of cakes) {
    staticGrid.fillEllipsoid(
      cake.cx,
      cake.cy,
      cake.cz,
      3.4,
      2.3,
      3.4,
      (_x, _y, _z, _dx, dy) => lerpHex(0xe5decb, cake.bodyHex, Math.max(0, dy * 0.5 + 0.5)),
      'fin'
    );
    staticGrid.fillBox(
      Math.round(cake.cx - 1),
      Math.round(cake.cy + 2),
      Math.round(cake.cz - 1),
      Math.round(cake.cx + 1),
      Math.round(cake.cy + 3),
      Math.round(cake.cz + 1),
      cheeseGold,
      'fin'
    );
  }

  return { staticGrid };
}

function buildFoodBibingka(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const clayPan = 0x6e3622;
  const bananaLeaf = 0x356932;
  const leafCharred = 0x26331e;
  const cakeGolden = 0xf2c663;
  const cakeToasted = 0xc47626;
  const saltedEggRed = 0xd43844;
  const saltedEggYolk = 0xffa629;
  const coconutWhite = 0xfffef5;

  staticGrid.fillEllipsoid(0, 1.6, 0, 9.5, 1.7, 9.5, clayPan, 'fin');
  staticGrid.fillEllipsoid(0, 2.8, 0, 10.6, 0.8, 10.6, (x, _y, z) =>
    Math.hypot(x, z) > 9.4 ? leafCharred : bananaLeaf
  );

  staticGrid.fillEllipsoid(0, 4.6, 0, 7.6, 2.0, 7.6, (x, y, z, _dx, dy) => {
    if (dy > 0.45) {
      return ((Math.round(x * 2) + Math.round(z * 2)) & 3) === 0 ? 0x6e3610 : cakeToasted;
    }
    return y >= 5 ? cakeToasted : cakeGolden;
  });

  staticGrid.fillEllipsoid(-2.2, 6.7, 0.8, 2.2, 0.7, 1.4, saltedEggRed, 'fin');
  staticGrid.fillEllipsoid(-2.2, 6.9, 0.8, 1.2, 0.6, 0.9, saltedEggYolk, 'fin');
  staticGrid.fillEllipsoid(2.4, 6.7, -1.2, 2.0, 0.6, 1.3, saltedEggRed, 'fin');
  staticGrid.fillEllipsoid(2.4, 6.9, -1.2, 1.1, 0.6, 0.8, saltedEggYolk, 'fin');

  for (let i = -3; i <= 3; i += 2) {
    staticGrid.set(i, 7, 3, coconutWhite, 'emissive');
    staticGrid.set(-i, 7, -3, coconutWhite, 'emissive');
  }

  return { staticGrid };
}

function buildToolItak(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const woodHandle = 0x5c3318;
  const woodHighlight = 0x7d4927;
  const brassGuard = 0xe3b64b;
  const steelDark = 0x5d6e7e;
  const steelBright = 0xc9dceb;
  const edgeSilver = 0xeef7ff;

  staticGrid.fillTaperedSegment(
    -3.5,
    1.0,
    0,
    -2.5,
    5.2,
    0,
    1.2,
    1.1,
    1.1,
    1.0,
    1.0,
    1.0,
    (x) => (x < -3 ? woodHighlight : woodHandle)
  );
  staticGrid.fillBox(-4, 0, -1, -2, 1, 1, brassGuard, 'brass');
  staticGrid.fillBox(-4, 5, -2, -1, 6, 2, brassGuard, 'brass');

  for (let y = 6; y <= 23; y++) {
    const t = (y - 6) / 17;
    const centerX = -2.2 + Math.sin(t * Math.PI * 0.65) * 4.0 + t * 2.5;
    const halfWidth = 1.1 + Math.sin(Math.pow(t, 0.75) * Math.PI) * 1.9;
    const x0 = Math.round(centerX - halfWidth);
    const x1 = Math.round(centerX + halfWidth * (t > 0.85 ? 0.5 : 1));
    for (let x = x0; x <= x1; x++) {
      const isSpine = x === x0;
      const isEdge = x === x1;
      for (let z = -1; z <= 1; z++) {
        if (isEdge && z !== 0) continue;
        staticGrid.set(
          x,
          y,
          z,
          isEdge ? edgeSilver : isSpine ? steelDark : steelBright,
          isEdge ? 'brass' : 'scale'
        );
      }
    }
  }

  return { staticGrid };
}

function buildToolKalasag(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const woodBase = 0x6b3a1c;
  const woodTrim = 0x45220e;
  const brassGold = 0xe6b94c;
  const brassDark = 0x996b1f;
  const crimsonStripe = 0xb52922;
  const tealCore = 0x4de0dc;

  for (let y = 0; y <= 20; y++) {
    const ny = (y - 10) / 10;
    const halfW = Math.round(6.6 - Math.abs(ny) * 2.1);
    for (let x = -halfW; x <= halfW; x++) {
      const curveZ = Math.round((1 - Math.min(1, (x * x) / 48)) * 2.0);
      const isRim = Math.abs(x) === halfW || y === 0 || y === 20;
      const isCross = Math.abs(x) === Math.abs(y - 10) && Math.abs(x) <= 5;
      const isCenterRidge = Math.abs(x) <= 1 && (y < 7 || y > 13);

      for (let z = curveZ; z <= curveZ + 1; z++) {
        let hex = woodBase;
        let finish: MythicFinish = 'fin';
        if (isRim) {
          hex = (x + y) % 3 === 0 ? brassGold : woodTrim;
          finish = (x + y) % 3 === 0 ? 'brass' : 'fin';
        } else if (isCross && z > curveZ) {
          hex = brassDark;
          finish = 'brass';
        } else if (isCenterRidge && z > curveZ) {
          hex = crimsonStripe;
        }
        staticGrid.set(x, y, z, hex, finish);
      }
    }
  }

  staticGrid.fillEllipsoid(0, 10, 3.0, 2.4, 2.4, 1.5, brassGold, 'brass');
  staticGrid.set(0, 10, 4, tealCore, 'emissive');

  return { staticGrid };
}

function buildToolPana(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bowWood = 0x7d451e;
  const bowTip = 0xd6b064;
  const gripLeather = 0x261a14;
  const stringIvory = 0xf2ebd9;
  const arrowShaft = 0xc99c58;
  const featherTeal = 0x45d1c7;
  const arrowheadSteel = 0xdbe8f2;

  staticGrid.fillSpline(
    [
      { x: -3.5, y: 1.0, z: 0, rx: 0.7 },
      { x: -0.5, y: 5.5, z: 0, rx: 0.9 },
      { x: 1.8, y: 11.0, z: 0, rx: 1.15 },
      { x: -0.5, y: 16.5, z: 0, rx: 0.9 },
      { x: -3.5, y: 21.0, z: 0, rx: 0.7 },
    ],
    (_x, y) => {
      if (y >= 9 && y <= 13) return gripLeather;
      if (y <= 2 || y >= 20) return bowTip;
      return bowWood;
    },
    'fin'
  );

  staticGrid.fillTaperedSegment(
    -3.5,
    1.2,
    0,
    -6.2,
    11.0,
    0,
    0.35,
    0.35,
    0.35,
    0.35,
    0.35,
    0.35,
    stringIvory,
    'emissive'
  );
  staticGrid.fillTaperedSegment(
    -6.2,
    11.0,
    0,
    -3.5,
    20.8,
    0,
    0.35,
    0.35,
    0.35,
    0.35,
    0.35,
    0.35,
    stringIvory,
    'emissive'
  );

  staticGrid.fillBox(-6, 11, 0, 7, 11, 0, arrowShaft, 'fin');
  staticGrid.fillBox(-6, 10, 0, -4, 12, 0, featherTeal, 'emissive');
  staticGrid.fillBox(7, 10, 0, 9, 12, 0, arrowheadSteel, 'brass');
  staticGrid.set(10, 11, 0, arrowheadSteel, 'brass');

  return { staticGrid };
}

function buildToolSalakot(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const rattanLight = 0xd9a84e;
  const rattanDark = 0x9c6b22;
  const rimTrim = 0x5c3614;
  const brassSpire = 0xf2c95a;
  const silverCap = 0xe8f0f7;

  for (let y = 0; y <= 10; y++) {
    const t = y / 10;
    const rad = Math.max(0.8, 10.6 * (1 - t * 0.88));
    for (let x = -11; x <= 11; x++) {
      for (let z = -11; z <= 11; z++) {
        const r = Math.hypot(x, z);
        if (r > rad) continue;
        if (y < 8 && r < rad - 1.55) continue;

        const isOuterLip = y <= 1 && r > rad - 1.3;
        const angleIdx = Math.round((Math.atan2(z, x) / Math.PI) * 8);
        const weave = ((Math.round(r) + angleIdx) & 1) === 0;
        let hex = weave ? rattanLight : rattanDark;
        let finish: MythicFinish = 'fin';
        if (isOuterLip) {
          hex = rimTrim;
        } else if (y >= 9) {
          hex = silverCap;
          finish = 'brass';
        }
        staticGrid.set(x, y, z, hex, finish);
      }
    }
  }

  staticGrid.fillBox(0, 11, 0, 0, 15, 0, brassSpire, 'brass');
  staticGrid.fillEllipsoid(0, 12, 0, 1.3, 1.1, 1.3, brassSpire, 'brass');

  return { staticGrid };
}

function buildToolSalapang(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const bambooPole = 0xa87638;
  const cordWrap = 0x3b2618;
  const steelBase = 0x8ea4b8;
  const steelTip = 0xe4f2fc;

  staticGrid.fillBox(-1, 0, 0, 0, 15, 0, bambooPole, 'fin');
  staticGrid.fillBox(-1, 14, -1, 1, 16, 1, cordWrap, 'fin');

  staticGrid.fillBox(-4, 16, 0, 4, 17, 0, steelBase, 'brass');
  staticGrid.fillBox(0, 17, 0, 0, 24, 0, steelTip, 'brass');
  staticGrid.fillBox(-4, 17, 0, -4, 22, 0, steelBase, 'brass');
  staticGrid.fillBox(4, 17, 0, 4, 22, 0, steelBase, 'brass');
  staticGrid.set(-3, 21, 0, steelTip, 'brass');
  staticGrid.set(3, 21, 0, steelTip, 'brass');
  staticGrid.set(-1, 22, 0, steelTip, 'brass');
  staticGrid.set(1, 22, 0, steelTip, 'brass');

  return { staticGrid };
}

function buildToolSibat(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const shaftDark = 0x6e3d1e;
  const shaftLight = 0x8f552d;
  const rattanBind = 0xd4a853;
  const steelCore = 0x99aebf;
  const edgeGleam = 0xeef7ff;

  staticGrid.fillBox(0, 0, 0, 0, 15, 0, (_x, y) => (y % 3 === 0 ? shaftLight : shaftDark), 'fin');
  staticGrid.fillBox(-1, 0, -1, 1, 1, 1, rattanBind, 'brass');
  staticGrid.fillBox(-1, 14, -1, 1, 16, 1, rattanBind, 'brass');

  for (let y = 16; y <= 24; y++) {
    const t = (y - 16) / 8;
    const halfW = t < 0.28 ? 1.8 : Math.max(0, Math.round(2.4 * (1 - (t - 0.28) / 0.72)));
    for (let x = -halfW; x <= halfW; x++) {
      const isEdge = Math.abs(x) === halfW || y === 24;
      staticGrid.set(x, y, 0, isEdge ? edgeGleam : steelCore, 'brass');
    }
  }

  return { staticGrid };
}

function buildToolKampilan(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const hiltDark = 0x3b2010;
  const brassCross = 0xe3b549;
  const bladeSteel = 0xaac0d4;
  const bladeEdge = 0xf2f9ff;
  const tuftCrimson = 0xc92a2a;

  staticGrid.fillBox(-2, 0, 0, 1, 1, 0, hiltDark, 'fin');
  staticGrid.set(-3, 2, 0, hiltDark, 'fin');
  staticGrid.set(2, 2, 0, hiltDark, 'fin');
  staticGrid.fillBox(-1, 1, 0, 0, 5, 0, hiltDark, 'fin');
  staticGrid.fillBox(-2, 0, 1, -2, 2, 2, tuftCrimson, 'fin');
  staticGrid.fillBox(-2, 5, -1, 2, 6, 1, brassCross, 'brass');

  for (let y = 6; y <= 23; y++) {
    const t = (y - 6) / 17;
    const minX = -1;
    const maxX = Math.round(1 + t * 2.2);
    for (let x = minX; x <= maxX; x++) {
      if (y === 23 && x === 1) continue;
      const isEdge = x === maxX || y >= 22;
      staticGrid.set(x, y, 0, isEdge ? bladeEdge : bladeSteel, 'brass');
    }
  }

  return { staticGrid };
}

function buildToolLambat(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const ropeTan = 0xc9a362;
  const ropeDark = 0x8f6b35;
  const bambooHoop = 0x7c4e24;
  const corkOrange = 0xe8833a;

  staticGrid.fillTaperedSegment(-7, 0, 0, -4, 15, 0, 0.8, 0.8, 0.8, 0.7, 0.7, 0.7, bambooHoop, 'fin');
  staticGrid.fillTaperedSegment(7, 0, 0, 4, 15, 0, 0.8, 0.8, 0.8, 0.7, 0.7, 0.7, bambooHoop, 'fin');
  staticGrid.fillBox(-4, 15, 0, 4, 15, 0, bambooHoop, 'fin');

  for (let y = 3; y <= 14; y++) {
    const t = (y - 3) / 11;
    const spanX = Math.round(6.5 - t * 2.5);
    const sagZ = Math.round(Math.sin(t * Math.PI) * 2.5);
    for (let x = -spanX; x <= spanX; x++) {
      const diagA = Math.abs((x + y) % 3) === 0;
      const diagB = Math.abs((x - y) % 3) === 0;
      if (diagA || diagB || y === 14) {
        staticGrid.set(x, y, sagZ, ((x + y) & 1) === 0 ? ropeTan : ropeDark, 'fin');
      }
    }
  }

  for (const cx of [-3, 0, 3]) {
    staticGrid.fillEllipsoid(cx, 15.5, 0, 1.0, 0.9, 1.0, corkOrange, 'fin');
    staticGrid.fillEllipsoid(cx * 1.4, 3.0, 1, 0.9, 0.8, 0.9, corkOrange, 'fin');
  }

  return { staticGrid };
}

function buildToolTungkod(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const staffWood = 0x5c3419;
  const staffLight = 0x7d4c2a;
  const vineWrap = 0x459e5a;
  const brassCradle = 0xe6bb4d;
  const jadeOrb = 0x4ef5b8;

  staticGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: 1.0 },
      { x: 0.4, y: 6.0, z: 0, rx: 0.95 },
      { x: -0.3, y: 12.0, z: 0.2, rx: 0.95 },
      { x: 0, y: 17.5, z: 0, rx: 1.15 },
    ],
    (_x, y) => {
      if (Math.round(y) % 5 === 0) return vineWrap;
      return Math.round(y) % 2 === 0 ? staffWood : staffLight;
    },
    'fin'
  );

  staticGrid.fillSpline(
    [
      { x: 0, y: 17.5, z: 0, rx: 1.1 },
      { x: -2.4, y: 19.5, z: 0, rx: 0.95 },
      { x: -1.6, y: 22.2, z: 0, rx: 0.85 },
      { x: 1.2, y: 22.8, z: 0, rx: 0.8 },
    ],
    brassCradle,
    'brass'
  );

  const orb = new VoxelSculptGrid();
  orb.fillEllipsoid(0, 0, 0, 1.5, 1.8, 1.5, jadeOrb, 'emissive');

  return {
    staticGrid,
    floatParts: [
      { grid: orb, pivot: [0.4, 20.2, 0], bobAmp: 0.42, bobFreq: 2.8, spinSpeed: 1.4 },
    ],
  };
}

function buildToolKalawit(): BuiltEquipmentParts {
  const staticGrid = new VoxelSculptGrid();
  const handleBamboo = 0x8f5d2b;
  const rattanCollar = 0xd4a853;
  const hookSteel = 0x839cb0;
  const hookEdge = 0xe8f4ff;

  staticGrid.fillBox(-1, 0, 0, -1, 14, 0, handleBamboo, 'fin');
  staticGrid.fillBox(-2, 13, -1, 0, 15, 1, rattanCollar, 'brass');

  staticGrid.fillSpline(
    [
      { x: -1, y: 15, z: 0, rx: 1.0 },
      { x: -1, y: 20, z: 0, rx: 1.0 },
      { x: 2.5, y: 22.5, z: 0, rx: 0.95 },
      { x: 6.0, y: 20.5, z: 0, rx: 0.85 },
      { x: 4.5, y: 16.5, z: 0, rx: 0.7 },
    ],
    (_x, _y, _z, u) => (u > 0.72 ? hookEdge : hookSteel),
    'brass'
  );

  addEllipsoidRing(staticGrid, -1, 1, 0, 1.6, 1.0, 1.2, rattanCollar, 'fin');

  return { staticGrid };
}

const EQUIPMENT_BUILDERS: Record<EquipmentCardId, () => BuiltEquipmentParts> = {
  banana_cue: buildFoodBananaCue,
  nilagang_itlog: buildFoodNilagangItlog,
  pandesal: buildFoodPandesal,
  chicken_adobo: buildFoodChickenAdobo,
  halo_halo: buildFoodHaloHalo,
  sinigang: buildFoodSinigang,
  lechon: buildFoodLechon,
  taho: buildFoodTaho,
  puto: buildFoodPuto,
  bibingka: buildFoodBibingka,
  itak: buildToolItak,
  kalasag: buildToolKalasag,
  pana: buildToolPana,
  salakot: buildToolSalakot,
  salapang: buildToolSalapang,
  sibat: buildToolSibat,
  kampilan: buildToolKampilan,
  lambat: buildToolLambat,
  tungkod: buildToolTungkod,
  kalawit: buildToolKalawit,
};

export function createEquipmentModel(
  id: EquipmentCardId,
  options: CreateEquipmentModelOptions = {}
): EquipmentVisual {
  const def = getEquipmentDefinition(id);
  const builtSpec = EQUIPMENT_BUILDERS[id]();
  const cellSize = builtSpec.cellSize ?? 0.088;
  const materials = getSharedUnitShowcaseMaterials(options.maxAnisotropy ?? 4);
  const disposables: Array<{ dispose: () => void }> = [];

  const rootGroup = new THREE.Group();
  rootGroup.name = `Equipment_${id}`;
  rootGroup.position.set(
    options.position?.x ?? 0,
    options.position?.y ?? 0,
    options.position?.z ?? 0
  );
  rootGroup.rotation.y = options.heading ?? 0;
  if (options.scale !== undefined) {
    rootGroup.scale.setScalar(options.scale);
  }

  const innerPivot = new THREE.Group();
  innerPivot.name = `EquipmentInner_${id}`;
  rootGroup.add(innerPivot);

  const castShadow = options.castShadow ?? true;
  let totalVoxels = builtSpec.staticGrid.size;
  let partCount = 1;

  const staticBuilt = builtSpec.staticGrid.buildUnitGeometries(cellSize);
  const bbox = new THREE.Box3();
  const tmpBox = new THREE.Box3();

  if (staticBuilt.pbr) {
    disposables.push(staticBuilt.pbr);
    staticBuilt.pbr.computeBoundingBox();
    if (staticBuilt.pbr.boundingBox) bbox.union(staticBuilt.pbr.boundingBox);
    const mesh = new THREE.Mesh(staticBuilt.pbr, materials[0]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = castShadow;
    innerPivot.add(mesh);
  }
  if (staticBuilt.emissive) {
    disposables.push(staticBuilt.emissive);
    staticBuilt.emissive.computeBoundingBox();
    if (staticBuilt.emissive.boundingBox) bbox.union(staticBuilt.emissive.boundingBox);
    const mesh = new THREE.Mesh(staticBuilt.emissive, materials[1]);
    innerPivot.add(mesh);
  }

  const animatedNodes: Array<{
    group: THREE.Group;
    basePos: [number, number, number];
    bobAmp: number;
    bobFreq: number;
    spinSpeed: number;
    phaseOffset: number;
  }> = [];

  if (builtSpec.floatParts) {
    for (let i = 0; i < builtSpec.floatParts.length; i++) {
      const fp = builtSpec.floatParts[i];
      totalVoxels += fp.grid.size;
      partCount += 1;
      const fpGeo = fp.grid.buildUnitGeometries(cellSize);
      const fpGroup = new THREE.Group();
      const bx = fp.pivot[0] * cellSize;
      const by = fp.pivot[1] * cellSize;
      const bz = fp.pivot[2] * cellSize;
      fpGroup.position.set(bx, by, bz);

      if (fpGeo.pbr) {
        disposables.push(fpGeo.pbr);
        fpGeo.pbr.computeBoundingBox();
        if (fpGeo.pbr.boundingBox) {
          tmpBox.copy(fpGeo.pbr.boundingBox).translate(fpGroup.position);
          bbox.union(tmpBox);
        }
        const m = new THREE.Mesh(fpGeo.pbr, materials[0]);
        m.castShadow = castShadow;
        fpGroup.add(m);
      }
      if (fpGeo.emissive) {
        disposables.push(fpGeo.emissive);
        fpGeo.emissive.computeBoundingBox();
        if (fpGeo.emissive.boundingBox) {
          tmpBox.copy(fpGeo.emissive.boundingBox).translate(fpGroup.position);
          bbox.union(tmpBox);
        }
        const m = new THREE.Mesh(fpGeo.emissive, materials[1]);
        fpGroup.add(m);
      }
      innerPivot.add(fpGroup);
      animatedNodes.push({
        group: fpGroup,
        basePos: [bx, by, bz],
        bobAmp: (fp.bobAmp ?? 0.35) * cellSize,
        bobFreq: fp.bobFreq ?? 2.4,
        spinSpeed: fp.spinSpeed ?? 0,
        phaseOffset: fp.phaseOffset ?? i * 1.1,
      });
    }
  }

  const centerX = Number.isFinite(bbox.min.x) ? (bbox.min.x + bbox.max.x) * 0.5 : 0;
  const centerZ = Number.isFinite(bbox.min.z) ? (bbox.min.z + bbox.max.z) * 0.5 : 0;
  const minY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;
  const maxY = Number.isFinite(bbox.max.y) ? bbox.max.y : 1.5;
  const heightWorldUnits = Math.max(0.6, maxY - minY);
  const widthWorldUnits = Number.isFinite(bbox.max.x)
    ? Math.max(0.6, bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z)
    : 1.2;

  innerPivot.position.set(-centerX, -minY, -centerZ);

  const hitGeo = new THREE.BoxGeometry(
    Math.max(1.0, widthWorldUnits * 1.15),
    Math.max(1.0, heightWorldUnits * 1.15),
    Math.max(1.0, widthWorldUnits * 1.15)
  );
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitGeo, hitMat);
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = `EquipmentHit_${id}`;
  hitMesh.position.set(0, heightWorldUnits * 0.5, 0);
  rootGroup.add(hitMesh);

  const rotateSlowly = options.rotateSlowly ?? false;

  const update = (dt: number, elapsed: number) => {
    if (rotateSlowly && dt > 0) {
      rootGroup.rotation.y += dt * 0.72;
    }
    for (let i = 0; i < animatedNodes.length; i++) {
      const node = animatedNodes[i];
      node.group.position.set(
        node.basePos[0],
        node.basePos[1] + Math.sin(elapsed * node.bobFreq + node.phaseOffset) * node.bobAmp,
        node.basePos[2]
      );
      if (node.spinSpeed !== 0) {
        node.group.rotation.y = elapsed * node.spinSpeed;
      }
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    id,
    name: def.name,
    category: def.category,
    group: rootGroup,
    hitMesh,
    heightWorldUnits,
    widthWorldUnits,
    voxelCount: totalVoxels,
    partCount,
    update,
    dispose,
  };
}
