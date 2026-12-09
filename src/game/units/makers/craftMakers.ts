import type { UnitModelEntry } from '../types';
import {
  MAKER_SKIN,
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptFableLeg,
  sculptForeheadGoggles,
  sculptHardHatOnHead,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../makerFrontierSculpt';

const HAIR = 0x241710;

export function buildPandayEntry(): UnitModelEntry {
  const U = 0.042;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 12.2;
  const shoulderY = 64;
  const headY = 70;

  const APRON = 0x4a2b18;
  const APRON_D = 0x381f10;
  const PANTS = 0x2e231c;
  const PANTS_L = 0x403128;
  const PANTS_S = 0x1f1712;
  const BRASS = 0xdca84a;
  const STEEL = 0x8d97a6;
  const STEEL_L = 0xc2ccd6;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: MAKER_SKIN.weath.base,
    upperLight: MAKER_SKIN.weath.light,
    upperShade: MAKER_SKIN.weath.shade,
    beltColor: 0x241912,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    collarColor: MAKER_SKIN.weath.shade,
    gender: 'male',
    bodyBuild: 'muscular',
    hemY: 35,
    coatSkirtStyle: 'none',
  });

  // Sculpted blacksmith chest musculature underneath heavy leather apron
  for (const side of [-1, 1] as const) {
    const pecZ = getSurfaceZ(torso, side * 5, 57, 1) ?? 6;
    torso.fillEllipsoid(side * 4.8, 57, pecZ - 0.6, 3.4, 2.5, 1.5, MAKER_SKIN.weath.light, 'fin');
  }

  // Heavy riveted leather blacksmith apron + tool pocket + cross-straps flush on muscular torso
  paintSurfaceBox(torso, -7, 7, 35, 57, 1, 1, (_x, y) => (y <= 36 ? APRON_D : APRON), 'scale');
  // Center hanging apron tab clear of swinging thighs
  const hemFrontZ = getSurfaceZ(torso, 0, 36, 1) ?? 5;
  torso.fillBox(-1, 32, hemFrontZ, 1, 35, hemFrontZ + 1, APRON_D, 'scale');

  // Apron chest tool pocket + chisel & punch handles
  paintSurfaceBox(torso, -4, 4, 42, 47, 1, 1, APRON_D, 'scale');
  paintSurfaceBox(torso, -3, -2, 47, 50, 1, 1, STEEL, 'brass');
  paintSurfaceBox(torso, 0, 0, 47, 50, 1, 1, STEEL_L, 'brass');
  paintSurfaceBox(torso, 2, 3, 47, 50, 1, 1, 0x5c361d, 'scale');
  for (const ry of [36, 44, 52]) {
    paintSurfaceBox(torso, -6, -6, ry, ry, 1, 1, BRASS, 'brass');
    paintSurfaceBox(torso, 6, 6, ry, ry, 1, 1, BRASS, 'brass');
  }
  for (const side of [-1, 1] as const) {
    paintSurfaceBox(torso, side * 4, side * 6, 57, 65, 1, 1, APRON_D, 'scale');
    torso.fillBox(side * 4, 64, -5, side * 6, 66, 5, APRON_D, 'scale');
    paintSurfaceBox(torso, side * 4, side * 5, 57, 59, 1, 1, BRASS, 'brass');
  }
  paintSurfaceBox(torso, -6, 6, 54, 56, -1, 1, APRON_D, 'scale');
  // Hip tool holster + punch
  torso.fillBox(7, 37, -1, 9, 42, 3, 0x3b2616, 'scale');
  torso.fillBox(8, 36, 0, 10, 40, 2, STEEL, 'brass');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    hairStyle: 'spikyForge',
    hatFit: 'circlet',
    lipColor: MAKER_SKIN.weath.lip,
    lipHighlight: MAKER_SKIN.weath.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    goatee: true,
  });
  sculptForeheadGoggles(headGrid, {
    bandColor: 0x3b2b22,
    frameColor: STEEL,
    lensColor: 0x455a64,
    rivetColor: BRASS,
    baseY: 15,
  });

  // Relaxed left arm with rugged leather smithing cuff (no torch-like glowing billet)
  const leftArm = sculptWeaverArm(1, {
    upperColor: MAKER_SKIN.weath.light,
    upperShade: MAKER_SKIN.weath.shade,
    upperLight: MAKER_SKIN.weath.light,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    cuffColor: APRON,
    cuffFinish: 'scale',
    sleeveEndY: -12,
    armThick: 1.2,
    pose: 'relaxed',
  });

  // Right arm holding realistic blacksmith forging hammer (compact steel head, slim hickory handle)
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: MAKER_SKIN.weath.light,
      upperShade: MAKER_SKIN.weath.shade,
      upperLight: MAKER_SKIN.weath.light,
      skinBase: MAKER_SKIN.weath.base,
      skinLight: MAKER_SKIN.weath.light,
      skinShade: MAKER_SKIN.weath.shade,
      cuffColor: APRON,
      cuffFinish: 'scale',
      sleeveEndY: -12,
      armThick: 1.2,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Realistic slim hardwood hammer handle
      grid.fillBox(hx - 1, hy - 1, hz - 6, hx + 1, hy + 1, hz + 13, 0x5c361d, 'scale');
      grid.fillBox(hx - 1, hy - 1, hz - 7, hx + 1, hy + 1, hz - 6, BRASS, 'brass');
      // Compact realistic blacksmith hammer head (not an oversized war maul)
      grid.fillBox(hx - 3, hy - 2, hz + 11, hx + 3, hy + 2, hz + 16, STEEL, 'brass');
      grid.fillBox(hx - 4, hy - 1, hz + 12, hx - 3, hy + 1, hz + 15, STEEL_L, 'brass');
      grid.fillBox(hx + 3, hy - 1, hz + 12, hx + 4, hy + 1, hz + 15, STEEL_L, 'brass');
      grid.fillBox(hx - 2, hy - 1, hz + 12, hx + 2, hy + 1, hz + 15, BRASS, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    shoeColor: 0x211610,
    shoeLight: 0x36241b,
    soleColor: 0x160e0a,
    pantsEndY: -27,
    thighThick: 1.16,
    calfThick: 1.08,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    shoeColor: 0x211610,
    shoeLight: 0x36241b,
    soleColor: 0x160e0a,
    pantsEndY: -27,
    thighThick: 1.16,
    calfThick: 1.08,
  });

  return {
    definition: {
      id: 'panday',
      name: 'Panday',
      subtitle: 'Blacksmith',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'vanguard',
      bodyBuild: 'muscular',
      voxelScale: U,
      targetHeight: 3.7,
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
      rightArmBaseRot: [-0.75, 0, -0.14],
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

export function buildMasonEntry(): UnitModelEntry {
  const U = 0.041;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 11.4;
  const shoulderY = 64;
  const headY = 70;

  const VEST = 0xe66a1c;
  const VEST_L = 0xf27d30;
  const VEST_S = 0xc45512;
  const SHIRT = 0x6f7782;
  const SHIRT_S = 0x555c66;
  const PANTS = 0x384b61;
  const PANTS_L = 0x485f7a;
  const PANTS_S = 0x283647;
  const STRIPE = 0xebe042;
  const STEEL = 0xcfd8e3;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: VEST,
    upperLight: VEST_L,
    upperShade: VEST_S,
    beltColor: 0x2e2118,
    buckleColor: STEEL,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    collarColor: SHIRT_S,
    gender: 'male',
    bodyBuild: 'stocky',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Front gray work-shirt throat & center zipper + reflective safety stripes + ID pocket flush on stocky torso
  paintSurfaceBox(torso, -1, 1, 45, 65, 1, 0, (_x, y) => (y >= 61 ? SHIRT : 0x2b323d), 'scale');
  paintSurfaceBox(torso, -6, -4, 46, 63, 1, 0, STRIPE, 'scale');
  paintSurfaceBox(torso, 4, 6, 46, 63, 1, 0, STRIPE, 'scale');
  paintSurfaceBox(torso, -8, 8, 49, 52, -1, 0, STRIPE, 'scale');
  paintSurfaceBox(torso, 3, 5, 47, 51, 1, 1, VEST_S, 'scale');
  // Leather tool pouch + bright yellow tape measure reel clipped to belt
  torso.fillBox(-11, 38, -2, -8, 43, 3, 0x3d2b1f, 'scale');
  torso.fillBox(8, 38, -2, 11, 43, 3, 0xf2c94c, 'scale');
  torso.fillBox(11, 39, -1, 11, 42, 2, 0x1e242b, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'buzzFade',
    hatFit: 'helmet',
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    lipColor: MAKER_SKIN.weath.lip,
    lipHighlight: MAKER_SKIN.weath.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    heavyBrows: true,
    ruggedJaw: true,
    mustache: true,
    boxedBeard: true,
  });
  sculptHardHatOnHead(headGrid, {
    shellColor: 0xf2c94c,
    brimColor: 0xe6b635,
    ridgeColor: 0xe8ecf0,
    badgeColor: 0x263238,
    strapColor: 0x263238,
    baseY: 15,
  });

  // Left arm cradling concrete hollow blocks with dark cell cavities
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: 0x858d99,
      skinBase: MAKER_SKIN.weath.base,
      skinLight: MAKER_SKIN.weath.light,
      skinShade: MAKER_SKIN.weath.shade,
      cuffColor: 0x3b414a,
      cuffFinish: 'scale',
      sleeveEndY: -12,
      armThick: 1.14,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // Realistic concrete hollow block (CHB) cradled against forearm
      grid.fillBox(hx - 3, hy + 1, hz - 1, hx + 5, hy + 6, hz + 6, 0x8d9196, 'scale');
      grid.fillBox(hx - 2, hy + 6, hz, hx, hy + 6, hz + 4, 0x3b3f45, 'scale');
      grid.fillBox(hx + 2, hy + 6, hz, hx + 4, hy + 6, hz + 4, 0x3b3f45, 'scale');
    }
  );

  // Right arm holding realistic triangular steel masonry trowel
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: 0x858d99,
      skinBase: MAKER_SKIN.weath.base,
      skinLight: MAKER_SKIN.weath.light,
      skinShade: MAKER_SKIN.weath.shade,
      cuffColor: 0x3b414a,
      cuffFinish: 'scale',
      sleeveEndY: -12,
      armThick: 1.14,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      grid.fillBox(hx - 1, hy - 1, hz - 3, hx + 1, hy + 1, hz + 5, 0x6b4528, 'scale');
      grid.fillBox(hx - 1, hy - 1, hz + 5, hx + 1, hy + 1, hz + 6, 0xdca84a, 'brass');
      grid.fillBox(hx, hy, hz + 6, hx, hy + 1, hz + 8, 0x8d97a6, 'brass');
      // Compact triangular masonry trowel blade
      grid.fillTaperedSegment(
        hx,
        hy,
        hz + 8,
        hx,
        hy,
        hz + 17,
        2.6,
        0.55,
        0.9,
        0.5,
        0.5,
        0.55,
        STEEL,
        'brass',
        0.35
      );
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    shoeColor: 0x302116,
    shoeLight: 0x473324,
    soleColor: 0x1e140d,
    pantsEndY: -27,
    thighThick: 1.14,
    calfThick: 1.08,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    shoeColor: 0x302116,
    shoeLight: 0x473324,
    soleColor: 0x1e140d,
    pantsEndY: -27,
    thighThick: 1.14,
    calfThick: 1.08,
  });

  return {
    definition: {
      id: 'mason',
      name: 'Mason',
      subtitle: 'Construction Worker',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'vanguard',
      bodyBuild: 'stocky',
      voxelScale: U,
      targetHeight: 3.64,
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
      leftArmBaseRot: [-0.62, 0.22, 0.16],
      rightArmBaseRot: [-0.45, 0, -0.14],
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

export function buildKarpinteroEntry(): UnitModelEntry {
  const U = 0.0405;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 11.4;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0x3b638c;
  const SHIRT_L = 0x4d7ca8;
  const SHIRT_S = 0x2d4e6e;
  const PANTS = 0x453526;
  const PANTS_L = 0x594533;
  const PANTS_S = 0x302419;
  const APRON = 0x8f6638;
  const APRON_D = 0x6e4b25;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x3b2616,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    collarColor: SHIRT_S,
    gender: 'male',
    bodyBuild: 'stocky',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Tan canvas carpenter apron, bib straps, pockets, chisel & steel try-square flush on stocky chest
  paintSurfaceBox(torso, -6, 6, 34, 57, 1, 1, APRON, 'scale');
  paintSurfaceBox(torso, -4, 4, 41, 46, 1, 1, APRON_D, 'scale');
  paintSurfaceBox(torso, -3, -2, 46, 49, 1, 1, 0x5c361d, 'scale');
  paintSurfaceBox(torso, 1, 3, 46, 50, 1, 1, 0xcfd8e3, 'brass');
  for (const side of [-1, 1] as const) {
    paintSurfaceBox(torso, side * 4, side * 5, 57, 65, 1, 1, APRON_D, 'scale');
  }
  paintSurfaceBox(torso, -6, 6, 54, 56, -1, 1, APRON_D, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'elderSides',
    hatFit: 'bandana',
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    lipColor: MAKER_SKIN.moreno.lip,
    lipHighlight: MAKER_SKIN.moreno.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    elderBeard: true,
    headBandana: {
      cloth: 0x8f3329,
      clothShade: 0x73261e,
      band: 0x8f3329,
      medallion: 0x73261e,
    },
  });
  // Yellow carpenter pencil with pink eraser tucked cleanly behind right ear
  headGrid.fillBox(-9, 11, -3, -8, 12, 4, 0xf2c94c, 'scale');
  headGrid.fillBox(-9, 11, -4, -8, 12, -3, 0xd97575, 'scale');

  // Left arm cradling dressed hardwood timber beam
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.moreno.base,
      skinLight: MAKER_SKIN.moreno.light,
      skinShade: MAKER_SKIN.moreno.shade,
      sleeveEndY: -12,
      armThick: 1.1,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // Compact dressed hardwood 2x4 timber plank cradled cleanly outboard of chest
      grid.fillBox(hx + 3, hy + 1, hz - 7, hx + 7, hy + 5, hz + 17, 0xa6733f, 'scale');
      grid.fillBox(hx + 3, hy + 2, hz + 17, hx + 7, hy + 4, hz + 18, 0xc99659, 'scale');
      grid.fillBox(hx + 3, hy + 2, hz - 8, hx + 7, hy + 4, hz - 7, 0xc99659, 'scale');
    }
  );

  // Right arm gripping realistic Lagari carpenter handsaw
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.moreno.base,
      skinLight: MAKER_SKIN.moreno.light,
      skinShade: MAKER_SKIN.moreno.shade,
      sleeveEndY: -12,
      armThick: 1.1,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Compact closed carpenter handle + brass bolts
      grid.fillBox(hx - 1, hy - 2, hz - 2, hx + 1, hy + 2, hz + 4, 0x5c361d, 'scale');
      grid.set(hx + 1, hy + 1, hz + 3, 0xdca84a, 'brass');
      // Realistic tapered steel handsaw blade
      grid.fillTaperedSegment(
        hx,
        hy,
        hz + 4,
        hx,
        hy,
        hz + 22,
        0.55,
        2.6,
        0.9,
        0.5,
        1.3,
        0.6,
        0xd0dae6,
        'brass',
        0.35
      );
      for (let tz = hz + 6; tz <= hz + 20; tz += 2) {
        const yEdge = tz >= hz + 14 ? hy - 2 : hy - 3;
        grid.set(hx, yEdge, tz, 0x9aa4b2, 'brass');
      }
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    shoeColor: 0x362314,
    shoeLight: 0x4f3520,
    soleColor: 0x1f140b,
    pantsEndY: -27,
    thighThick: 1.12,
    calfThick: 1.06,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    shoeColor: 0x362314,
    shoeLight: 0x4f3520,
    soleColor: 0x1f140b,
    pantsEndY: -27,
    thighThick: 1.12,
    calfThick: 1.06,
  });

  return {
    definition: {
      id: 'karpintero',
      name: 'Karpintero',
      subtitle: 'Carpenter',
      unitClass: 'makers',
      rigArchetype: 'biped',
      bodyArchetype: 'vanguard',
      bodyBuild: 'stocky',
      voxelScale: U,
      targetHeight: 3.6,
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
      leftArmBaseRot: [-0.4, 0, 0.26],
      rightArmBaseRot: [-0.55, 0, -0.14],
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
