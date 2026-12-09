import type { UnitModelEntry } from '../types';
import {
  MAKER_SKIN,
  attachHandBasket,
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptBilaoTrayOnHead,
  sculptFableLeg,
  sculptSalakotOnHead,
  sculptStrawHatOnHead,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../makerFrontierSculpt';

const HAIR = 0x241710;

export function buildMagsasakaEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 4.6;
  const shoulderX = 10.6;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0xebe4d3;
  const SHIRT_L = 0xf7f2e6;
  const SHIRT_S = 0xd9cfb8;
  const PANTS = 0x4f3e2e;
  const PANTS_L = 0x634f3c;
  const PANTS_S = 0x3b2d21;
  const KERCHIEF = 0x9e3229;
  const KERCHIEF_S = 0x7d231b;
  const BAMBOO = 0xa67c3e;
  const BAMBOO_D = 0x7a5724;
  const PALAY = 0xe6c15a;
  const PALAY_L = 0xf5d678;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x382618,
    buckleColor: 0xdca84a,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    collarColor: KERCHIEF,
    gender: 'male',
    bodyBuild: 'athletic',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Breathable kamisa placket, wooden buttons, breast pocket & folded red kerchief collar
  torso.fillBox(-2, 46, 5, 2, 65, 6, SHIRT_S, 'scale');
  for (const by of [49, 54, 59]) {
    torso.set(0, by, 7, 0x5c361d, 'scale');
  }
  torso.fillBox(4, 54, 5, 7, 58, 6, SHIRT_S, 'scale');
  torso.fillBox(4, 58, 6, 7, 58, 6, 0xc4b89e, 'scale');
  // Draped red farmer bandana around throat & front knot
  for (let x = -4; x <= 4; x++) {
    torso.fillBox(x, 64, -4, x, 66, 5, KERCHIEF, 'scale');
  }
  torso.fillBox(-3, 61, 5, 3, 64, 6, KERCHIEF, 'scale');
  torso.fillBox(-1, 62, 6, 1, 64, 7, KERCHIEF_S, 'scale');

  // Side hip tampipi woven pouch + brass clasp
  torso.fillBox(-9, 38, -2, -7, 43, 3, 0xb58d4e, 'scale');
  torso.fillBox(-10, 41, -2, -7, 43, 3, 0x8a642e, 'scale');
  torso.set(-10, 40, 0, 0xdca84a, 'brass');

  // Woven bamboo Bakid harvest basket strapped to back, brimming with golden palay stalks
  for (let y = 47; y <= 63; y++) {
    const t = (y - 47) / 16;
    const rx = 5.4 + t * 1.4;
    const rz = 2.8 + t * 0.7;
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let dz = 0; dz <= Math.ceil(rz * 2); dz++) {
        const z = -5 - dz;
        if ((x / rx) ** 2 + ((dz - rz) / rz) ** 2 <= 1.0) {
          const isRim = y >= 61 || y === 47;
          const isHoop = y === 53 || y === 58;
          torso.set(x, y, z, isRim ? 0x8f662e : isHoop ? BAMBOO_D : BAMBOO, 'scale');
        }
      }
    }
  }
  // Shoulder straps anchored seamlessly into basket & chest
  for (const side of [-1, 1] as const) {
    torso.fillBox(side * 4, 63, -6, side * 5, 65, 5, BAMBOO_D, 'scale');
  }
  // Golden palay grain heap + tall rice panicles rising cleanly from Bakid
  torso.fillEllipsoid(0, 64, -8, 5.4, 2.0, 2.8, PALAY, 'scale');
  for (const [sx, h, col] of [
    [-3, 69, PALAY_L],
    [0, 71, PALAY],
    [3, 69, 0x63943c],
    [-1, 70, PALAY_L],
  ] as const) {
    torso.fillTaperedSegment(sx, 63, -8, sx * 1.2, h, -8.5, 0.95, 0.95, 0.95, 0.65, 0.7, 0.65, col, 'scale', 0.2);
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'farmerTaper',
    hatFit: 'wideHat',
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    lipColor: MAKER_SKIN.sun.lip,
    lipHighlight: MAKER_SKIN.sun.lipH,
    hairDeep: HAIR,
    hairMid: 0x362418,
    hairHigh: 0x4a3324,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
  });
  sculptSalakotOnHead(headGrid, {
    brimColor: 0xc79d54,
    crownColor: 0xab823e,
    trimColor: 0x876329,
    finialColor: 0xd9b24c,
    baseY: 15,
    radius: 13.5,
  });

  // Relaxed empty left arm (Magsasaka already wears the Bakid harvest basket on his back)
  const leftArm = sculptWeaverArm(1, {
    upperColor: SHIRT,
    upperShade: SHIRT_S,
    upperLight: SHIRT_L,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    sleeveEndY: -12,
    armThick: 0.98,
    pose: 'relaxed',
  });

  // Right arm gripping realistic wooden Asarol hoe with iron collar & blade
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      sleeveEndY: -12,
      armThick: 0.98,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Realistic wooden hoe handle
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 14, rx: 1.0, ry: 1.0, rz: 1.0 },
          { x: hx, y: hy, z: hz + 24, rx: 1.0, ry: 1.0, rz: 1.0 },
        ],
        0x6b4528,
        'scale',
        26
      );
      grid.fillBox(hx - 1, hy - 1, hz - 15, hx + 1, hy + 1, hz - 14, 0x5c361d, 'scale');
      // Compact steel socket collar & Asarol hoe blade
      grid.fillBox(hx - 1, hy - 1, hz + 22, hx + 1, hy + 1, hz + 25, 0x5c6470, 'brass');
      grid.fillBox(hx - 2, hy - 3, hz + 23, hx + 2, hy - 1, hz + 25, 0x727c8c, 'brass');
      grid.fillBox(hx - 3, hy - 7, hz + 23, hx + 3, hy - 3, hz + 25, 0xa4aebc, 'brass');
      grid.fillBox(hx - 3, hy - 8, hz + 23, hx + 3, hy - 8, hz + 24, 0xd0dae6, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b281a,
    shoeLight: 0x523a28,
    soleColor: 0x24180f,
    trimColor: 0x6b533b,
    pantsEndY: -22,
    thighThick: 1.0,
    calfThick: 0.96,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b281a,
    shoeLight: 0x523a28,
    soleColor: 0x24180f,
    trimColor: 0x6b533b,
    pantsEndY: -22,
    thighThick: 1.0,
    calfThick: 0.96,
  });

  return {
    definition: {
      id: 'magsasaka',
      name: 'Magsasaka',
      subtitle: 'Farmer',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
      bodyBuild: 'athletic',
      voxelScale: U,
      targetHeight: 3.55,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.16, 0, 0.14],
      rightArmBaseRot: [-1.02, 0.1, -0.14],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
      },
    },
  };
}

export function buildMangingisdaEntry(): UnitModelEntry {
  const U = 0.041;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 12.2;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0x3b76a8;
  const SHIRT_L = 0x4e8ec4;
  const SHIRT_S = 0x2a547a;
  const PANTS = 0x26486e;
  const PANTS_L = 0x335d8c;
  const PANTS_S = 0x1a334f;
  const NET = 0x6d7d5e;
  const NET_D = 0x5a694c;
  const CORK = 0xc79d54;
  const SHELL = 0xe6dec8;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x8f6b3e,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    collarColor: SHIRT_S,
    gender: 'male',
    bodyBuild: 'muscular',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Sculpted buff coastal pectorals beneath open shirt & exposed bronzed sternum
  for (const side of [-1, 1] as const) {
    const pecZ = getSurfaceZ(torso, side * 5, 57, 1) ?? 6;
    torso.fillEllipsoid(side * 4.5, 57.5, pecZ - 0.6, 3.4, 2.4, 1.4, SHIRT_L, 'scale');
  }

  // Open coastal chest V revealing sun-bronzed muscular pecs, central cleavage, puka shell necklace & brass fishhook pendant
  for (let y = 50; y <= 67; y++) {
    const hw = y >= 62 ? 3 : y >= 55 ? 2 : 1;
    paintSurfaceBox(
      torso,
      -hw,
      hw,
      y,
      y,
      1,
      0,
      (x) => (x === 0 && y >= 54 && y <= 60 ? MAKER_SKIN.sun.shade : MAKER_SKIN.sun.base),
      'fin'
    );
  }
  for (const [y, hw] of [
    [52, 2],
    [56, 3],
    [60, 3],
    [64, 4],
  ] as const) {
    paintSurfaceBox(torso, -hw - 1, -hw, y, y + 2, 1, 0, SHIRT_S, 'scale');
    paintSurfaceBox(torso, hw, hw + 1, y, y + 2, 1, 0, SHIRT_S, 'scale');
  }
  paintSurfaceBox(torso, -4, 4, 63, 64, 1, 1, SHELL, 'scale');
  paintSurfaceBox(torso, -1, 1, 60, 62, 1, 1, 0xd9a134, 'brass');
  paintSurfaceBox(torso, 5, 7, 51, 55, 1, 1, SHIRT_S, 'scale');

  // Draped coastal fishing net sling hugging muscular V-taper chest + buoyant cork floats
  const fz65 = getSurfaceZ(torso, 5, 65, 1) ?? 5;
  const bz65 = getSurfaceZ(torso, 5, 65, -1) ?? -4;
  const fz60 = getSurfaceZ(torso, 4, 60, 1) ?? 6;
  const fz48 = getSurfaceZ(torso, -2, 48, 1) ?? 5;
  const bz50 = getSurfaceZ(torso, -2, 50, -1) ?? -4;
  torso.fillSpline(
    [
      { x: 5.2, y: 65.5, z: bz65 - 0.3, rx: 1.3, ry: 1.1, rz: 1.2 },
      { x: 5.2, y: 66.5, z: 0.4, rx: 1.4, ry: 1.2, rz: Math.max(2.0, (fz65 - bz65) * 0.45) },
      { x: 5.2, y: 65.5, z: fz65 + 0.3, rx: 1.3, ry: 1.1, rz: 1.2 },
      { x: 3.8, y: 60, z: fz60 + 0.5, rx: 1.3, ry: 1.1, rz: 1.0 },
      { x: -2.4, y: 48, z: fz48 + 0.5, rx: 1.3, ry: 1.1, rz: 1.0 },
      { x: -7.5, y: 42, z: 0.8, rx: 1.4, ry: 1.1, rz: 1.4 },
      { x: -2.4, y: 50, z: bz50 - 0.5, rx: 1.3, ry: 1.1, rz: 1.2 },
      { x: 5.2, y: 65.5, z: bz65 - 0.3, rx: 1.3, ry: 1.1, rz: 1.2 },
    ],
    (_x, y) => (y < 52 ? NET_D : NET),
    'scale',
    12
  );
  torso.fillEllipsoid(3.4, 60, fz60 + 1.1, 1.1, 1.0, 0.9, CORK, 'scale');
  torso.fillEllipsoid(-1, 52, (getSurfaceZ(torso, -1, 52, 1) ?? 5) + 1.0, 1.1, 1.0, 0.9, CORK, 'scale');

  // Hip tackle bag + bait gourd flush on muscular waist
  torso.fillBox(-9, 38, -2, -7, 43, 2, 0xb8904f, 'scale');
  torso.fillEllipsoid(8.2, 40, 1, 2.0, 2.6, 2.0, 0xa6895b, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'coastalShaggy',
    hatFit: 'wideHat',
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    lipColor: MAKER_SKIN.sun.lip,
    lipHighlight: MAKER_SKIN.sun.lipH,
    hairDeep: HAIR,
    hairMid: 0x362418,
    hairHigh: 0x4a3324,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    heavyBrows: true,
    ruggedJaw: true,
    stubbleBeard: true,
    mustache: true,
    goatee: true,
  });
  sculptSalakotOnHead(headGrid, {
    brimColor: 0xb58f50,
    crownColor: 0x997438,
    trimColor: 0x735524,
    finialColor: 0xd9b24c,
    baseY: 15,
    radius: 13.5,
  });

  // Buff left arm with rolled short sleeve carrying woven fish bucket cleanly by its arched bail handle
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      cuffColor: SHIRT_S,
      cuffFinish: 'scale',
      sleeveEndY: -8,
      armThick: 1.18,
      pose: 'holdSide',
    },
    (grid, handPos, side) => {
      attachHandBasket(grid, handPos, side, {
        rimColor: 0x7a5724,
        weaveColor: 0xb8904f,
        weaveDark: 0x7a5724,
        widthRx: 4.2,
        height: 7,
        offsetOutward: 1,
        fillProduce: (g, bx, topY, bz) => {
          // Realistically scaled silver milkfish (Bangus) resting inside fish bucket
          g.fillSpline(
            [
              { x: bx, y: topY + 1.2, z: bz - 2.4, rx: 1.4, ry: 1.3, rz: 1.4 },
              { x: bx, y: topY + 2.0, z: bz + 0.5, rx: 1.7, ry: 1.5, rz: 1.6 },
              { x: bx, y: topY + 1.4, z: bz + 3.0, rx: 0.9, ry: 1.4, rz: 1.1 },
            ],
            0xc2d4e3,
            'brass',
            10
          );
          g.fillBox(bx, topY + 1, bz + 3, bx, topY + 4, bz + 4, 0x8da4ba, 'brass');
        },
      });
    }
  );

  // Buff right arm with rolled short sleeve holding realistic bamboo fishing pole
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      cuffColor: SHIRT_S,
      cuffFinish: 'scale',
      sleeveEndY: -8,
      armThick: 1.18,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Cork grip, bamboo rod shaft tapering gently upward toward flexible tip
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 6, rx: 1.05, ry: 1.05, rz: 1.05 },
          { x: hx, y: hy, z: hz + 6, rx: 0.95, ry: 0.95, rz: 0.95 },
          { x: hx, y: hy + 2.2, z: hz + 18, rx: 0.72, ry: 0.72, rz: 0.72 },
          { x: hx, y: hy + 3.8, z: hz + 29, rx: 0.58, ry: 0.58, rz: 0.58 },
          { x: hx, y: hy + 2.8, z: hz + 39, rx: 0.52, ry: 0.52, rz: 0.52 },
        ],
        (_x, _y, z) => {
          if (z <= hz + 3) return 0x5c361d; // cork handle wrap
          if (
            Math.abs(z - (hz + 14)) < 0.8 ||
            Math.abs(z - (hz + 24)) < 0.8 ||
            Math.abs(z - (hz + 33)) < 0.8
          ) {
            return 0xdca84a; // brass line guides
          }
          return 0x997438;
        },
        (_x, _y, z) =>
          Math.abs(z - (hz + 14)) < 0.8 ||
          Math.abs(z - (hz + 24)) < 0.8 ||
          Math.abs(z - (hz + 33)) < 0.8
            ? 'brass'
            : 'scale',
        20
      );
      // Small brass fishing reel spool mounted just ahead of grip
      grid.fillBox(hx - 1, hy + 1, hz + 5, hx + 1, hy + 3, hz + 7, 0xdca84a, 'brass');
      // Brass tip eyelet where rigged line & bobber suspend vertically
      grid.set(hx, hy + 2, hz + 39, 0xdca84a, 'brass');
      // Plumb-vertical rigged fishing line dropping straight down from tip eyelet to float bobber & hook
      grid.fillBox(hx, hy - 7, hz + 39, hx, hy + 1, hz + 39, 0xe6edf5, 'scale');
      // Red & white fishing float bobber + tiny silver hook
      grid.fillBox(hx - 1, hy - 9, hz + 38, hx + 1, hy - 8, hz + 40, 0xd9352b, 'scale');
      grid.fillBox(hx - 1, hy - 10, hz + 38, hx + 1, hy - 10, hz + 40, 0xf7f5eb, 'scale');
      grid.fillBox(hx, hy - 13, hz + 39, hx, hy - 11, hz + 39, 0xc2ccd6, 'brass');
      grid.set(hx, hy - 13, hz + 38, 0xc2ccd6, 'brass');
      grid.set(hx, hy - 12, hz + 37, 0xc2ccd6, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x453220,
    shoeLight: MAKER_SKIN.sun.base,
    soleColor: 0x3b281a,
    trimColor: 0x8f6b3e,
    pantsEndY: -20,
    thighThick: 1.14,
    calfThick: 1.08,
    barefoot: true,
    clawColor: MAKER_SKIN.sun.shade,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x453220,
    shoeLight: MAKER_SKIN.sun.base,
    soleColor: 0x3b281a,
    trimColor: 0x8f6b3e,
    pantsEndY: -20,
    thighThick: 1.14,
    calfThick: 1.08,
    barefoot: true,
    clawColor: MAKER_SKIN.sun.shade,
  });

  return {
    definition: {
      id: 'mangingisda',
      name: 'Mangingisda',
      subtitle: 'Fisherman',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
      bodyBuild: 'muscular',
      voxelScale: U,
      targetHeight: 3.65,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.08, 0, 0.2],
      rightArmBaseRot: [-0.58, 0.08, -0.14],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
      },
    },
  };
}

export function buildTinderaEntry(): UnitModelEntry {
  const U = 0.039;
  const legHipY = 36;
  const legX = 4.1;
  const shoulderX = 8.8;
  const shoulderY = 64;
  const headY = 70;

  const BARO = 0xf0e1c2;
  const BARO_L = 0xfaf2e1;
  const BARO_S = 0xe3d0aa;
  const SKIRT = 0xa8323e;
  const SKIRT_L = 0xc44350;
  const SKIRT_S = 0x7a1e28;
  const ALAMPAY = 0xc94f5d;
  const GOLD_ACC = 0xf2c94c;

  const torso = sculptWeaverTorsoBase({
    lowerColor: SKIRT,
    lowerLight: SKIRT_L,
    lowerShade: SKIRT_S,
    upperColor: BARO,
    upperLight: BARO_L,
    upperShade: BARO_S,
    beltColor: 0x6e2028,
    buckleColor: 0xd9a134,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    collarColor: BARO_S,
    gender: 'female',
    bodyBuild: 'slender',
    hemY: 20,
    coatSkirtStyle: 'cassock',
  });

  // Checkered woven Patadyong plaid stripes on wraparound skirt
  for (let y = 21; y <= 40; y++) {
    for (let x = -14; x <= 14; x++) {
      for (let z = -12; z <= 12; z++) {
        if (!torso.has(x, y, z)) continue;
        if (y <= 22) {
          torso.set(x, y, z, 0xd9a134, 'scale');
        } else if (Math.abs(x) === 4 || Math.abs(x) === 5 || y === 29 || y === 35) {
          torso.set(x, y, z, GOLD_ACC, 'scale');
        }
      }
    }
  }

  // Draped crimson Alampay shoulder shawl + golden brooch flush on slender chest
  for (let y = 55; y <= 67; y++) {
    const hw = Math.round(6 - (67 - y) * 0.4);
    paintSurfaceBox(torso, -hw, hw, y, y, 1, 1, ALAMPAY, 'scale');
  }
  paintSurfaceBox(torso, -1, 1, 61, 63, 1, 1, 0xe6be54, 'brass');

  // Filipiniana puffy butterfly Baro sleeves flanking slender shoulders
  for (const side of [-1, 1] as const) {
    torso.fillEllipsoid(side * 7.8, 63.5, 0, 2.2, 2.4, 3.3, BARO_L, 'scale');
  }
  // Leather market coin pouch at hip
  torso.fillBox(-8, 38, -1, -6, 43, 3, 0x3b2616, 'scale');
  torso.set(-9, 41, 1, 0xe6be54, 'brass');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'softRound',
    hairStyle: 'sweptChignon',
    hatFit: 'pad',
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    lipColor: MAKER_SKIN.gold.lip,
    lipHighlight: MAKER_SKIN.gold.lipH,
    hairDeep: HAIR,
    hairMid: 0x362418,
    hairHigh: 0x4a3324,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    hairBun: {
      pinColor: 0xe6be54,
      pearlColor: 0xfaf5eb,
    },
  });

  // Gold drop earrings
  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 8, 5, 0, side * 9, 7, 0, 0xe6be54, 'brass');
  }
  // Kerchief head pad + Bilao woven produce tray perched neatly on crown (width <= 21 voxels -> 0.82u)
  sculptBilaoTrayOnHead(headGrid, {
    padColor: 0x3a6b8c,
    trayColor: 0xc2954e,
    rimColor: 0x996d30,
    baseY: 18,
  });

  const leftArm = sculptWeaverArm(1, {
    upperColor: BARO,
    upperShade: BARO_S,
    upperLight: BARO_L,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    sleeveEndY: -10,
    armThick: 0.78,
    pose: 'relaxed',
  });

  // Right arm holding woven market produce basket
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: BARO,
      upperShade: BARO_S,
      upperLight: BARO_L,
      skinBase: MAKER_SKIN.gold.base,
      skinLight: MAKER_SKIN.gold.light,
      skinShade: MAKER_SKIN.gold.shade,
      sleeveEndY: -10,
      armThick: 0.78,
      pose: 'holdSide',
    },
    (grid, handPos, side) => {
      attachHandBasket(grid, handPos, side, {
        rimColor: 0x8f662e,
        weaveColor: 0xb88b4a,
        weaveDark: 0x7a5724,
        widthRx: 4.0,
        height: 6,
        offsetOutward: 1,
        fillProduce: (g, bx, topY, bz) => {
          g.fillEllipsoid(bx - 1.2, topY + 1.0, bz + 1.2, 1.5, 1.2, 1.5, 0xf2b729, 'scale');
          g.fillEllipsoid(bx + 1.2, topY + 1.0, bz - 1.2, 1.4, 1.2, 1.4, 0xd9433b, 'scale');
          g.fillEllipsoid(bx - 1.2, topY + 1.0, bz - 1.2, 1.3, 1.1, 1.3, 0x56a346, 'scale');
          g.fillEllipsoid(bx + 1.0, topY + 1.6, bz + 1.0, 1.2, 1.1, 1.2, 0xe87a24, 'scale');
        },
      });
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: SKIRT_S,
    pantsLight: SKIRT,
    pantsShade: 0x521219,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    shoeColor: 0x5c3720,
    shoeLight: 0x7a4b2d,
    soleColor: 0x3b2212,
    trimColor: 0xd9a134,
    pantsEndY: -22,
    thighThick: 0.86,
    calfThick: 0.8,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: SKIRT_S,
    pantsLight: SKIRT,
    pantsShade: 0x521219,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    shoeColor: 0x5c3720,
    shoeLight: 0x7a4b2d,
    soleColor: 0x3b2212,
    trimColor: 0xd9a134,
    pantsEndY: -22,
    thighThick: 0.86,
    calfThick: 0.8,
  });

  return {
    definition: {
      id: 'tindera',
      name: 'Tindera',
      subtitle: 'Market Vendor',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'agile',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 3.48,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.24, 0, 0.2],
      rightArmBaseRot: [-0.08, 0, -0.22],
      walkLegAmp: 0.22,
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
      },
    },
  };
}

export function buildMaglalakoEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 11.4;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0xd9d3c3;
  const SHIRT_L = 0xeae4d5;
  const SHIRT_S = 0xc2bba8;
  const PANTS = 0x3b4859;
  const PANTS_L = 0x4c5d73;
  const PANTS_S = 0x283240;
  const TOWEL = 0xc24a38;
  const PINGGA = 0x997438;
  const POT_METAL = 0x9ea8b5;
  const POT_DARK = 0x788290;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x2b221a,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    collarColor: SHIRT_S,
    gender: 'male',
    bodyBuild: 'stocky',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Vendor coin apron pouch & shirt placket flush on stocky build
  paintSurfaceBox(torso, -4, 4, 34, 41, 1, 1, 0x263445, 'scale');
  paintSurfaceBox(torso, -1, 1, 46, 64, 1, 0, SHIRT_S, 'scale');
  paintSurfaceBox(torso, -6, -3, 54, 58, 1, 1, SHIRT_S, 'scale');

  // Folded crimson shoulder towel cushioning Pingga carrying pole atop left shoulder
  torso.fillBox(6, 65, -4, 11, 67, 3, 0x9e3226, 'scale');
  torso.fillBox(7, 67, -3, 11, 68, 2, TOWEL, 'scale');

  // Long bamboo Pingga yoke curving outboard cleanly clear of stocky shoulder, jaw & hips
  torso.fillSpline(
    [
      { x: 14, y: 68, z: -22, rx: 1.5, ry: 1.3, rz: 1.5 },
      { x: 10.2, y: 69, z: 0, rx: 1.6, ry: 1.4, rz: 1.6 },
      { x: 14, y: 68, z: 22, rx: 1.5, ry: 1.3, rz: 1.5 },
    ],
    PINGGA,
    'scale',
    24
  );

  // Dual 2x-scaled shiny aluminum Taho pots suspended clear fore & aft
  for (const pz of [-22, 22] as const) {
    torso.fillBox(12, 67, pz - 1, 16, 70, pz + 1, 0x5c361d, 'scale');
    torso.fillBox(13, 52, pz - 1, 15, 68, pz + 1, 0x7a5724, 'scale');
    torso.fillBox(12, 52, pz - 2, 16, 54, pz + 2, 0x5c361d, 'scale');
    for (let y = 34; y <= 51; y++) {
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -6; dz <= 6; dz++) {
          if (Math.hypot(dx, dz) <= 6.2) {
            const isRim = y >= 50;
            const isBase = y <= 35;
            torso.set(
              14 + dx,
              y,
              pz + dz,
              isRim ? 0xdca84a : isBase ? POT_DARK : POT_METAL,
              'brass'
            );
          }
        }
      }
    }
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'slickCrop',
    hatFit: 'wideHat',
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    lipColor: MAKER_SKIN.sun.lip,
    lipHighlight: MAKER_SKIN.sun.lipH,
    hairDeep: HAIR,
    hairMid: 0x362418,
    hairHigh: 0x4a3324,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    mustache: true,
  });
  sculptStrawHatOnHead(headGrid, {
    strawColor: 0xcfb16b,
    strawLight: 0xe0c47e,
    strawShade: 0x9e7d36,
    bandColor: 0x253447,
    bowColor: 0x354a66,
    baseY: 15,
  });

  const leftArm = sculptWeaverArm(1, {
    upperColor: SHIRT,
    upperShade: SHIRT_S,
    upperLight: SHIRT_L,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    sleeveEndY: -12,
    armThick: 1.08,
    pose: 'relaxed',
  });

  // Right arm ringing turned brass street-vendor handbell
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      sleeveEndY: -12,
      armThick: 1.08,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Compact brass street-vendor handbell with turned wood grip
      grid.fillBox(hx - 1, hy - 1, hz - 3, hx + 1, hy + 1, hz + 4, 0x5c361d, 'scale');
      grid.fillEllipsoid(hx, hy, hz + 6, 2.3, 2.3, 2.2, 0xf0c96e, 'brass');
      grid.fillEllipsoid(hx, hy, hz + 8, 3.0, 3.0, 1.0, 0xdca84a, 'brass');
      grid.fillBox(hx, hy, hz + 8, hx, hy, hz + 9, 0x5c361d, 'scale');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b281a,
    shoeLight: 0x543a27,
    soleColor: 0x24180f,
    pantsEndY: -28,
    thighThick: 1.12,
    calfThick: 1.06,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b281a,
    shoeLight: 0x543a27,
    soleColor: 0x24180f,
    pantsEndY: -28,
    thighThick: 1.12,
    calfThick: 1.06,
  });

  return {
    definition: {
      id: 'maglalako',
      name: 'Maglalako',
      subtitle: 'Street Vendor',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
      bodyBuild: 'stocky',
      voxelScale: U,
      targetHeight: 3.55,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.22, 0, 0.2],
      rightArmBaseRot: [-0.45, 0, -0.08],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
      },
    },
  };
}
