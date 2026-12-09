import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  MAKER_SKIN,
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptCombatHelmetOnHead,
  sculptFableLeg,
  sculptHardHatOnHead,
  sculptPeakedCapOnHead,
  sculptPutongTurbanOnHead,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../makerFrontierSculpt';

const HAIR = 0x241710;

export function buildPulisEntry(): UnitModelEntry {
  const U = 0.0405;
  const legHipY = 36;
  const legX = 4.6;
  const shoulderX = 10.6;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0x3b74b8;
  const SHIRT_L = 0x4f8cd4;
  const SHIRT_S = 0x2f5d96;
  const NAVY = 0x16243d;
  const NAVY_L = 0x213559;
  const NAVY_S = 0x0f1829;
  const VEST = 0x152238;
  const GOLD = 0xf0c96e;
  const STEEL = 0xc2ccd6;

  const torso = sculptWeaverTorsoBase({
    lowerColor: NAVY,
    lowerLight: NAVY_L,
    lowerShade: NAVY_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x12171f,
    buckleColor: STEEL,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    collarColor: SHIRT_S,
    tieColor: 0x111a2b,
    gender: 'male',
    bodyBuild: 'athletic',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Navy tactical vest armor + shoulder epaulettes with brass rank pips
  for (let y = 45; y <= 62; y++) {
    for (let x = -9; x <= 9; x++) {
      for (let z = -6; z <= 6; z++) {
        if (!torso.has(x, y, z)) continue;
        if (Math.abs(x) >= 2 || y <= 57) {
          if (Math.abs(z) >= 4 || Math.abs(x) >= 6) {
            torso.set(x, y, z, VEST, 'scale');
          }
        }
      }
    }
  }
  for (const side of [-1, 1] as const) {
    torso.fillBox(side * 5, 65, -2, side * 8, 66, 2, VEST, 'scale');
    torso.fillBox(side * 6, 66, -1, side * 7, 67, 1, GOLD, 'brass');
    // Utility waist pouches & duty holster
    torso.fillBox(side * 8, 37, -1, side * 10, 42, 3, 0x181f29, 'scale');
  }
  // Gold PNP chest shield badge, nameplate bar, front mag pouches & shoulder radio
  torso.fillBox(3, 55, 5, 5, 58, 7, GOLD, 'brass');
  torso.fillBox(-5, 56, 5, -3, 57, 7, 0x263b5e, 'scale');
  torso.fillBox(-6, 48, 4, -3, 52, 7, NAVY_S, 'scale');
  torso.fillBox(3, 48, 4, 6, 52, 7, NAVY_S, 'scale');
  torso.fillBox(6, 59, 4, 7, 62, 6, 0x12151a, 'scale');
  torso.fillBox(6, 62, 5, 6, 66, 5, 0x2b323d, 'scale');
  // Rear PNP reflective stripe
  torso.fillBox(-5, 52, -6, 5, 54, -6, 0xd9e4f0, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'regulationFade',
    hatFit: 'cap',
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
    mustache: true,
  });
  sculptPeakedCapOnHead(headGrid, {
    visorColor: 0x111826,
    crownColor: 0x182b4a,
    pipeColor: 0x264270,
    bandColor: 0xdca84a,
    emblemColor: GOLD,
    emblemFinish: 'brass',
    baseY: 15,
  });

  // Relaxed empty left arm for beat-patrol Pulis (keeps PR-24 baton in right hand)
  const leftArm = sculptWeaverArm(1, {
    upperColor: SHIRT,
    upperShade: SHIRT_S,
    upperLight: SHIRT_L,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    cuffColor: VEST,
    cuffFinish: 'scale',
    sleeveEndY: -11,
    armThick: 0.98,
    pose: 'relaxed',
  });

  // Right arm gripping crisp two-tone service pistol
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: SHIRT,
      upperShade: SHIRT_S,
      upperLight: SHIRT_L,
      skinBase: MAKER_SKIN.moreno.base,
      skinLight: MAKER_SKIN.moreno.light,
      skinShade: MAKER_SKIN.moreno.shade,
      cuffColor: VEST,
      cuffFinish: 'scale',
      sleeveEndY: -11,
      armThick: 0.98,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      const FRAME = 0x161a20;
      const SLIDE = 0x313947;
      // Polymer grip inside fist + trigger guard + 45-deg canted barrel/slide so extended shooting arm aims straight down-lane
      grid.fillBox(hx - 1, hy - 2, hz - 1, hx + 1, hy + 1, hz + 2, FRAME, 'scale');
      grid.fillBox(hx, hy - 3, hz + 2, hx, hy - 1, hz + 4, FRAME, 'scale');
      // Canted polymer dust-cover frame along (0, -1, +1) forward-down axis (100% in rightHand y <= -20)
      grid.fillTaperedSegment(
        hx,
        hy + 0.5,
        hz + 0.5,
        hx,
        hy - 8.5,
        hz + 9.5,
        1.05,
        0.95,
        0.95,
        0.95,
        0.9,
        0.9,
        FRAME,
        'scale',
        0.35
      );
      // Brushed gunmetal slide atop frame + steel muzzle tip + blade front/rear sights
      grid.fillTaperedSegment(
        hx,
        hy + 1.5,
        hz + 1.5,
        hx,
        hy - 7.5,
        hz + 10.5,
        1.05,
        0.95,
        0.95,
        0.95,
        0.9,
        0.9,
        SLIDE,
        'brass',
        0.35
      );
      grid.fillBox(hx, hy - 9, hz + 10, hx, hy - 8, hz + 12, STEEL, 'brass');
      grid.set(hx, hy - 6, hz + 11, GOLD, 'brass');
      grid.set(hx - 1, hy + 2, hz + 2, SLIDE, 'brass');
      grid.set(hx + 1, hy + 2, hz + 2, SLIDE, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: NAVY,
    pantsLight: NAVY_L,
    pantsShade: NAVY_S,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    shoeColor: 0x12151a,
    shoeLight: 0x242a33,
    soleColor: 0x0a0c0f,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.98,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: NAVY,
    pantsLight: NAVY_L,
    pantsShade: NAVY_S,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    shoeColor: 0x12151a,
    shoeLight: 0x242a33,
    soleColor: 0x0a0c0f,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.98,
  });

  return {
    definition: {
      id: 'pulis',
      name: 'Pulis',
      subtitle: 'Police Officer',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
      bodyBuild: 'athletic',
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
      leftArmBaseRot: [-0.16, 0, 0.14],
      rightArmBaseRot: [-0.24, 0.04, -0.10],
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

export function buildSundaloEntry(): UnitModelEntry {
  const U = 0.041;
  const legHipY = 36;
  const legX = 4.7;
  const shoulderX = 10.6;
  const shoulderY = 64;
  const headY = 70;

  const CAMO = 0x4c613c;
  const CAMO_L = 0x6b7d48;
  const CAMO_D = 0x36452a;
  const VEST = 0x28331f;
  const PACK = 0x2c3823;
  const GUN_DARK = 0x171a20;
  const GUN_STEEL = 0x232730;

  const torso = sculptWeaverTorsoBase({
    lowerColor: 0x3b4d30,
    lowerLight: CAMO,
    lowerShade: 0x28331f,
    upperColor: CAMO,
    upperLight: CAMO_L,
    upperShade: CAMO_D,
    beltColor: PACK,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    collarColor: CAMO_D,
    gender: 'male',
    bodyBuild: 'athletic',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Tactical plate carrier vest + 3 rifle mag pouches + chest radio + dog tags + field rucksack
  for (let y = 45; y <= 62; y++) {
    for (let x = -9; x <= 9; x++) {
      for (let z = -6; z <= 6; z++) {
        if (!torso.has(x, y, z)) continue;
        if (Math.abs(z) >= 4 || Math.abs(x) >= 6) {
          torso.set(x, y, z, CAMO_D, 'scale');
        }
      }
    }
  }
  for (const mx of [-5, 0, 5]) {
    torso.fillBox(mx - 1, 47, 4, mx + 1, 52, 7, VEST, 'scale');
  }
  torso.fillBox(-6, 56, 5, -3, 58, 7, CAMO_L, 'scale');
  torso.fillBox(-1, 61, 6, 1, 63, 7, 0xc2ccd6, 'brass');
  torso.fillBox(5, 57, 4, 7, 61, 6, 0x1b2116, 'scale');
  torso.fillBox(6, 61, 5, 6, 65, 5, 0x1b2116, 'scale');
  // Canteen + drop pouch on hips
  torso.fillBox(8, 37, -1, 10, 42, 3, CAMO_D, 'scale');
  torso.fillBox(-10, 37, -1, -8, 42, 3, VEST, 'scale');
  // Olive-drab tactical rucksack mounted cleanly on back
  torso.fillBox(-7, 44, -10, 7, 60, -5, PACK, 'scale');
  torso.fillBox(-6, 56, -11, 6, 60, -9, 0x3f5232, 'scale');
  torso.fillBox(-5, 44, -11, 5, 47, -9, 0x5c4730, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'highAndTight',
    hatFit: 'helmet',
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    lipColor: MAKER_SKIN.sun.lip,
    lipHighlight: MAKER_SKIN.sun.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    scarLeft: false,
  });
  sculptCombatHelmetOnHead(headGrid, {
    shellColor: 0x3f5232,
    shellLight: CAMO,
    bandColor: VEST,
    nvgColor: GUN_STEEL,
    lensColor: 0x3d8a7a,
    baseY: 14,
  });

  const leftArm = sculptWeaverArm(1, {
    upperColor: CAMO,
    upperShade: CAMO_D,
    upperLight: CAMO_L,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    sleeveEndY: -12,
    armThick: 1.0,
    pose: 'relaxed',
  });

  // Right arm gripping tactical assault rifle cleanly pointed forward along barrel axis (+Y/Z depending on baseRot)
  // Remember rightArmBaseRot = [-1.46, 0.08, -0.06], which pitches -Y forward to +Z!
  // Wait: let's look closely! When arm hangs down (-Y) and rightArmBaseRot[0] = -1.46 rad (-84°),
  // rotating around X by -84° swings -Y FORWARD to +Z and +Z UPWARD to +Y!
  // So in arm-local coordinates, extending the barrel DOWNWARD along -Y (-22 down to -42) points it FORWARD horizontally!
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: CAMO,
      upperShade: CAMO_D,
      upperLight: CAMO_L,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      sleeveEndY: -12,
      armThick: 1.0,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Pistol grip held straight in palm + compact tactical carbine clearing right forearm
      grid.fillBox(hx - 2, hy - 1, hz - 2, hx + 1, hy + 1, hz + 3, GUN_DARK, 'scale');
      const rx = hx - 2;
      // Compact buttstock extending along forearm (+Y)
      grid.fillBox(rx - 1, hy + 2, hz + 2, rx + 1, hy + 10, hz + 6, GUN_STEEL, 'scale');
      grid.fillBox(rx - 1, hy + 9, hz + 1, rx + 1, hy + 12, hz + 6, GUN_DARK, 'scale');
      // Slim carbine receiver + red-dot optic + curved magazine + barrel along -Y
      grid.fillBox(rx - 1, hy - 12, hz + 2, rx + 1, hy + 2, hz + 6, GUN_STEEL, 'brass');
      grid.fillBox(rx - 1, hy - 6, hz + 6, rx + 1, hy - 2, hz + 8, GUN_DARK, 'brass');
      grid.fillBox(rx - 1, hy - 8, hz - 3, rx + 1, hy - 5, hz + 2, GUN_DARK, 'scale');
      grid.fillSpline(
        [
          { x: rx, y: hy - 11, z: hz + 4.5, rx: 0.85, ry: 0.85, rz: 0.85 },
          { x: rx, y: hy - 24, z: hz + 4.5, rx: 0.75, ry: 0.75, rz: 0.75 },
        ],
        GUN_DARK,
        'brass',
        16
      );
      grid.fillBox(rx - 1, hy - 26, hz + 4, rx + 1, hy - 23, hz + 5, 0x3b424d, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: CAMO,
    pantsLight: CAMO_L,
    pantsShade: 0x3b4d30,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x262119,
    shoeLight: 0x3b3327,
    soleColor: 0x16130e,
    trimColor: PACK,
    pantsEndY: -27,
    thighThick: 1.02,
    calfThick: 1.0,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: CAMO,
    pantsLight: CAMO_L,
    pantsShade: 0x3b4d30,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x262119,
    shoeLight: 0x3b3327,
    soleColor: 0x16130e,
    trimColor: PACK,
    pantsEndY: -27,
    thighThick: 1.02,
    calfThick: 1.0,
  });

  return {
    definition: {
      id: 'sundalo',
      name: 'Sundalo',
      subtitle: 'Soldier',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
      bodyBuild: 'athletic',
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
      leftArmBaseRot: [-0.62, -0.24, 0.14],
      rightArmBaseRot: [-1.46, 0.08, -0.1],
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

export function buildArnisadorEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 4.1;
  const shoulderX = 8.8;
  const shoulderY = 64;
  const headY = 70;

  const GI = 0xf4efe4;
  const GI_L = 0xffffff;
  const GI_S = 0xded6c5;
  const NAVY = 0x1c3566;
  const CRIMSON = 0x992424;
  const CRIMSON_D = 0x7a1b1b;
  const PANTS = 0x1a1d24;
  const PANTS_L = 0x282d38;
  const PANTS_S = 0x101217;
  const YANTOK = 0xc99c52;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: GI,
    upperLight: GI_L,
    upperShade: GI_S,
    beltColor: CRIMSON,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    collarColor: NAVY,
    gender: 'male',
    bodyBuild: 'slender',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Traditional Arnis martial-arts navy collar lapels + gold chest patch + hanging crimson rank belt sash
  paintSurfaceBox(torso, -2, 2, 45, 66, 1, 0, NAVY, 'scale');
  paintSurfaceBox(torso, 3, 5, 54, 57, 1, 1, 0xdca84a, 'brass');
  paintSurfaceBox(torso, -2, 2, 41, 44, 1, 1, CRIMSON_D, 'scale');
  const sashZ = getSurfaceZ(torso, -2, 38, 1) ?? 4;
  torso.fillBox(-3, 33, sashZ, -1, 41, sashZ + 1, CRIMSON, 'scale');
  torso.fillBox(1, 35, sashZ, 3, 41, sashZ + 1, CRIMSON, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleLean',
    hairStyle: 'martialTail',
    hatFit: 'bandana',
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    lipColor: MAKER_SKIN.gold.lip,
    lipHighlight: MAKER_SKIN.gold.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    goatee: true,
    headBandana: {
      cloth: CRIMSON,
      clothShade: CRIMSON_D,
      band: CRIMSON,
      medallion: 0xe6be54,
    },
  });

  const buildYantokArm = (side: -1 | 1): VoxelSculptGrid =>
    sculptWeaverArm(
      side,
      {
        upperColor: GI,
        upperShade: GI_S,
        upperLight: GI_L,
        skinBase: MAKER_SKIN.gold.base,
        skinLight: MAKER_SKIN.gold.light,
        skinShade: MAKER_SKIN.gold.shade,
        cuffColor: NAVY,
        cuffFinish: 'scale',
        sleeveEndY: -11,
        armThick: 0.80,
        pose: 'holdSide',
      },
      (grid, [hx, hy, hz]) => {
        // Slim realistic rattan Yantok fighting stick (~28in) with grip wrap & node rings
        grid.fillSpline(
          [
            { x: hx, y: hy, z: hz - 4, rx: 0.85, ry: 0.85, rz: 0.85 },
            { x: hx, y: hy, z: hz + 19, rx: 0.85, ry: 0.85, rz: 0.85 },
          ],
          (_x, _y, z) => {
            if (z <= hz + 3) return 0x1f2229;
            if (z >= hz + 17) return CRIMSON;
            if (Math.abs(z - (hz + 9)) < 0.8 || Math.abs(z - (hz + 14)) < 0.8) return 0x7d5824;
            return YANTOK;
          },
          'scale',
          18
        );
      }
    );

  const leftArm = buildYantokArm(1);
  const rightArm = buildYantokArm(-1);

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    shoeColor: 0x2b241d,
    shoeLight: 0x40352b,
    soleColor: 0x14100d,
    trimColor: CRIMSON,
    pantsEndY: -28,
    thighThick: 0.86,
    calfThick: 0.80,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: PANTS_L,
    pantsShade: PANTS_S,
    skinBase: MAKER_SKIN.gold.base,
    skinLight: MAKER_SKIN.gold.light,
    skinShade: MAKER_SKIN.gold.shade,
    shoeColor: 0x2b241d,
    shoeLight: 0x40352b,
    soleColor: 0x14100d,
    trimColor: CRIMSON,
    pantsEndY: -28,
    thighThick: 0.86,
    calfThick: 0.80,
  });

  return {
    definition: {
      id: 'arnisador',
      name: 'Arnisador',
      subtitle: 'Arnis Practitioner',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'agile',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 3.52,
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
      leftArmBaseRot: [-0.82, 0.12, 0.16],
      rightArmBaseRot: [-0.65, 0.18, -0.12],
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

export function buildBumberoEntry(): UnitModelEntry {
  const U = 0.0415;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 12.2;
  const shoulderY = 64;
  const headY = 70;

  const COAT = 0xb52922;
  const COAT_L = 0xd9352b;
  const COAT_S = 0x8f1d17;
  const STRIPE = 0xebe038;
  const PANTS = 0x22262e;
  const PANTS_L = 0x313742;
  const PANTS_S = 0x16181c;
  const BRASS = 0xdca84a;
  const STEEL = 0xc2ccd6;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: COAT,
    upperLight: COAT_L,
    upperShade: COAT_S,
    beltColor: STRIPE,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    collarColor: COAT_S,
    gender: 'male',
    bodyBuild: 'muscular',
    hemY: 33,
    coatSkirtStyle: 'splitTunic',
  });

  // Storm flap + metallic snaps + hi-vis horizontal bunker band + chest radio
  paintSurfaceBox(torso, -1, 1, 44, 65, 1, 0, COAT_S, 'scale');
  for (const sy of [48, 54, 60]) {
    paintSurfaceBox(torso, 0, 0, sy, sy, 1, 1, STEEL, 'brass');
  }
  for (let x = -13; x <= 13; x++) {
    for (let z = -9; z <= 9; z++) {
      if (torso.has(x, 51, z)) {
        torso.set(x, 51, z, STRIPE, 'scale');
        torso.set(x, 52, z, STRIPE, 'scale');
      }
    }
  }
  paintSurfaceBox(torso, 6, 8, 58, 62, 1, 1, 0x181c24, 'scale');

  // Brass SCBA compressed-air cylinder on back + black harness straps + chest pressure dial
  const backZ = getSurfaceZ(torso, 0, 53, -1) ?? -6;
  for (let y = 45; y <= 61; y++) {
    for (let x = -4; x <= 4; x++) {
      for (let dz = 0; dz <= 5; dz++) {
        if (Math.hypot(x, dz - 2.5) <= 3.6) {
          const isStrap = y >= 51 && y <= 53;
          torso.set(x, y, backZ + 1 - dz, isStrap ? 0x1b2029 : BRASS, isStrap ? 'scale' : 'brass');
        }
      }
    }
  }
  torso.fillBox(-2, 62, backZ - 3, 2, 64, backZ - 1, 0x8d97a6, 'brass');
  // Flexible black rubber high-pressure supply hose routing cleanly from SCBA top valve to right hip brass manifold
  torso.fillSpline(
    [
      { x: -2, y: 63, z: backZ - 2, rx: 1.0, ry: 1.0, rz: 1.0 },
      { x: -8.5, y: 58, z: backZ - 2, rx: 1.05, ry: 1.05, rz: 1.05 },
      { x: -11.5, y: 51, z: -2, rx: 1.05, ry: 1.05, rz: 1.05 },
      { x: -11.5, y: 46, z: 2, rx: 1.05, ry: 1.05, rz: 1.05 },
    ],
    0x1b2029,
    'scale',
    16
  );
  torso.fillBox(-12, 45, 1, -10, 48, 4, BRASS, 'brass');
  const strapFrontZ = getSurfaceZ(torso, 4, 64, 1) ?? 5;
  for (const side of [-1, 1] as const) {
    torso.fillBox(side * 4, 64, backZ - 2, side * 5, 66, strapFrontZ + 1, 0x1b2029, 'scale');
  }
  paintSurfaceBox(torso, -6, -4, 55, 57, 1, 1, BRASS, 'brass');
  paintSurfaceBox(torso, -5, -5, 56, 56, 1, 2, 0xf4f1ea, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'taperedCrop',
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
    mustache: true,
  });
  sculptHardHatOnHead(headGrid, {
    shellColor: COAT_L,
    brimColor: 0xa8221c,
    ridgeColor: 0xa8221c,
    badgeColor: 0xf0c96e,
    badgeFinish: 'brass',
    strapColor: PANTS,
    rearNeckShield: true,
    earFlaps: true,
    baseY: 15,
  });

  // Relaxed left arm (no disconnected hose nozzle floating without a hose)
  const leftArm = sculptWeaverArm(1, {
    upperColor: COAT,
    upperShade: COAT_S,
    upperLight: COAT_L,
    skinBase: MAKER_SKIN.weath.base,
    skinLight: MAKER_SKIN.weath.light,
    skinShade: MAKER_SKIN.weath.shade,
    cuffColor: STRIPE,
    cuffFinish: 'scale',
    sleeveEndY: -13,
    armThick: 1.18,
    pose: 'relaxed',
  });

  // Right arm gripping brass-tipped pressurized fire-hose nozzle with curved black supply hose loop
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: COAT,
      upperShade: COAT_S,
      upperLight: COAT_L,
      skinBase: MAKER_SKIN.weath.base,
      skinLight: MAKER_SKIN.weath.light,
      skinShade: MAKER_SKIN.weath.shade,
      cuffColor: STRIPE,
      cuffFinish: 'scale',
      sleeveEndY: -13,
      armThick: 1.18,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Pistol grip handle inside fist + rear rubber supply hose curving neatly behind hand (kept <= -20 so 100% in rightHand)
      grid.fillBox(hx - 1, hy - 2, hz - 1, hx + 1, hy + 1, hz + 2, 0x1b2029, 'scale');
      grid.fillBox(hx - 1, hy + 0, hz - 3, hx + 1, hy + 2, hz - 1, BRASS, 'brass');
      grid.fillSpline(
        [
          { x: hx, y: hy + 1.0, z: hz - 2.5, rx: 1.05, ry: 1.05, rz: 1.05 },
          { x: hx - 1.5, y: hy + 1.5, z: hz - 6.5, rx: 1.05, ry: 1.05, rz: 1.05 },
          { x: hx - 2.5, y: hy + 1.5, z: hz - 9.5, rx: 1.0, ry: 1.0, rz: 1.0 },
        ],
        0x1b2029,
        'scale',
        12
      );
      // Heavy steel & brass pressure nozzle barrel canted ~38 deg forward-down along braced firing line + red bail valve + mist tip
      grid.fillTaperedSegment(
        hx,
        hy,
        hz + 1.5,
        hx,
        hy - 7.0,
        hz + 10.0,
        1.35,
        1.35,
        1.35,
        1.35,
        1.35,
        1.35,
        STEEL,
        'brass',
        0.35
      );
      grid.fillBox(hx - 1, hy - 2, hz + 4, hx + 1, hy, hz + 7, COAT_L, 'scale');
      grid.fillEllipsoid(hx, hy - 7.8, hz + 11.0, 1.85, 1.85, 1.8, BRASS, 'brass');
      grid.fillBox(hx - 1, hy - 9, hz + 12, hx + 1, hy - 7, hz + 13, 0x4ee2ff, 'scale');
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
    shoeColor: 0x16181c,
    shoeLight: 0x2a2e36,
    soleColor: 0x0b0c0f,
    trimColor: STRIPE,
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
    shoeColor: 0x16181c,
    shoeLight: 0x2a2e36,
    soleColor: 0x0b0c0f,
    trimColor: STRIPE,
    pantsEndY: -27,
    thighThick: 1.16,
    calfThick: 1.08,
  });

  return {
    definition: {
      id: 'bumbero',
      name: 'Bumbero',
      subtitle: 'Firefighter',
      unitClass: 'frontiers',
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
      leftArmBaseRot: [-0.26, 0.08, 0.12],
      rightArmBaseRot: [-0.30, 0.06, -0.14],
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

export function buildTanodEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 5.0;
  const shoulderX = 11.2;
  const shoulderY = 64;
  const headY = 70;

  const SHIRT = 0x285899;
  const SHIRT_L = 0x3970ba;
  const SHIRT_S = 0x1e4070;
  const PANTS = 0x2f3b4a;
  const PANTS_L = 0x3f4e61;
  const PANTS_S = 0x1f2733;
  const STRIPE = 0xebd14b;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: PANTS_L,
    lowerShade: PANTS_S,
    upperColor: SHIRT,
    upperLight: SHIRT_L,
    upperShade: SHIRT_S,
    beltColor: 0x1b2029,
    buckleColor: 0xdca84a,
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    collarColor: SHIRT_S,
    gender: 'male',
    bodyBuild: 'chubby',
    hemY: 34,
    coatSkirtStyle: 'none',
  });

  // Reflective yellow watchman stripe, barangay brass badge, whistle & hip pouch snapped onto chubby torso
  for (let x = -12; x <= 12; x++) {
    for (let z = -8; z <= 12; z++) {
      if (torso.has(x, 51, z)) {
        torso.set(x, 51, z, STRIPE, 'scale');
      }
    }
  }
  paintSurfaceBox(torso, 3, 5, 55, 58, 1, 1, 0xf0c96e, 'brass');
  paintSurfaceBox(torso, -5, -3, 56, 57, 1, 1, SHIRT_S, 'scale');
  paintSurfaceBox(torso, -1, 1, 59, 62, 1, 1, 0xd9e4f0, 'brass');
  torso.fillBox(9, 37, -1, 11, 42, 3, 0x141921, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleLean',
    hairStyle: 'saltPepperSidePart',
    hatFit: 'cap',
    skinBase: MAKER_SKIN.moreno.base,
    skinLight: MAKER_SKIN.moreno.light,
    skinShade: MAKER_SKIN.moreno.shade,
    lipColor: MAKER_SKIN.moreno.lip,
    lipHighlight: MAKER_SKIN.moreno.lipH,
    hairDeep: 0x3b332d,
    hairMid: 0x5c524a,
    hairHigh: 0x857b72,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    mustache: true,
    plumpCheeks: true,
  });
  sculptPeakedCapOnHead(headGrid, {
    visorColor: SHIRT_S,
    crownColor: SHIRT,
    pipeColor: SHIRT_S,
    bandColor: SHIRT_S,
    emblemColor: STRIPE,
    emblemFinish: 'scale',
    baseY: 15,
  });

  // Left arm gripping glowing heavy patrol flashlight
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
      armThick: 1.12,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Realistic handheld patrol flashlight
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 3, rx: 1.0, ry: 1.0, rz: 1.0 },
          { x: hx, y: hy, z: hz + 6, rx: 1.1, ry: 1.1, rz: 1.1 },
        ],
        0x2b323d,
        'scale',
        12
      );
      grid.fillEllipsoid(hx, hy, hz + 7.5, 2.0, 2.0, 1.5, 0x1b2029, 'scale');
      grid.fillEllipsoid(hx, hy, hz + 9.2, 1.5, 1.5, 0.8, 0xffe485, 'emissive');
    }
  );

  // Right arm gripping slim hardwood Batuta truncheon with brass tip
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
      armThick: 1.12,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 4, rx: 0.95, ry: 0.95, rz: 0.95 },
          { x: hx, y: hy, z: hz + 18, rx: 0.95, ry: 0.95, rz: 0.95 },
        ],
        (_x, _y, z) => (z <= hz + 2 ? 0x241710 : z >= hz + 16 ? 0xdca84a : 0x6b4528),
        (_x, _y, z) => (z >= hz + 16 ? 'brass' : 'scale'),
        18
      );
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
    shoeColor: 0x241d17,
    shoeLight: 0x382e25,
    soleColor: 0x14100d,
    pantsEndY: -28,
    thighThick: 1.16,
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
    shoeColor: 0x241d17,
    shoeLight: 0x382e25,
    soleColor: 0x14100d,
    pantsEndY: -28,
    thighThick: 1.16,
    calfThick: 1.06,
  });

  return {
    definition: {
      id: 'tanod',
      name: 'Tanod',
      subtitle: 'Barangay Watchman',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'chubby',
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
      headZ: 1,
      bodyTiltX: 0.06,
      emissiveColor: 0xffe485,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.22, 0.04, 0.10],
      rightArmBaseRot: [-0.24, -0.04, -0.10],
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

export function buildManggugubatEntry(): UnitModelEntry {
  const U = 0.041;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 12.2;
  const shoulderY = 64;
  const headY = 70;

  const BAHAG = 0x8a231c;
  const BAHAG_S = 0x6b1a14;
  const TATTOO = 0x212936;
  const GOLD = 0xf0c96e;
  const BRASS = 0xdca84a;
  const WOOD = 0x59361f;
  const STEEL = 0xe6edf5;

  const torso = sculptWeaverTorsoBase({
    lowerColor: BAHAG,
    lowerLight: 0xa62f26,
    lowerShade: BAHAG_S,
    upperColor: MAKER_SKIN.sun.base,
    upperLight: MAKER_SKIN.sun.light,
    upperShade: MAKER_SKIN.sun.shade,
    beltColor: BRASS,
    buckleColor: GOLD,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    collarColor: MAKER_SKIN.sun.shade,
    gender: 'male',
    bodyBuild: 'muscular',
    hemY: 35,
    coatSkirtStyle: 'none',
  });

  const pecZ = (getSurfaceZ(torso, 5, 56, 1) ?? 6) - 0.6;
  const abZ = (getSurfaceZ(torso, 2, 48, 1) ?? 5) - 0.5;
  for (const side of [-1, 1] as const) {
    torso.fillEllipsoid(side * 5.0, 56, pecZ, 3.6, 2.5, 1.5, MAKER_SKIN.sun.light, 'fin');
    for (const abY of [44, 48, 51]) {
      torso.fillEllipsoid(side * 1.8, abY, abZ, 1.25, 0.95, 0.85, MAKER_SKIN.sun.light, 'fin');
    }
  }

  // Intricate dark-indigo Pintados war tattoos painted flush across broad pectorals, obliques & back
  for (const side of [-1, 1] as const) {
    for (const ty of [52, 56, 60]) {
      paintSurfaceBox(torso, side * 2, side * 8, ty, ty, 1, 0, TATTOO, 'fin');
    }
    paintSurfaceBox(torso, side * 4, side * 4, 50, 61, 1, 0, TATTOO, 'fin');
    for (let y = 47; y <= 60; y++) {
      if (y % 3 === 0 || y % 3 === 1) {
        paintSurfaceBox(torso, side * 4, side * 5, y, y, -1, 0, TATTOO, 'fin');
      }
    }
  }
  // Hammered gold sun pectoral medallion & boar-tusk necklace
  paintSurfaceBox(torso, -4, 4, 62, 63, 1, 1, BRASS, 'brass');
  paintSurfaceBox(torso, -2, -2, 61, 61, 1, 1, 0xf7f2e2, 'fin');
  paintSurfaceBox(torso, 2, 2, 61, 61, 1, 1, 0xf7f2e2, 'fin');
  paintSurfaceBox(torso, -2, 2, 54, 57, 1, 1, GOLD, 'brass');
  // Front woven crimson Bahag loincloth flap centered cleanly between thighs with gold fringe
  paintSurfaceBox(torso, -3, 3, 36, 41, 1, 1, BAHAG, 'scale');
  const bahagZ = getSurfaceZ(torso, 0, 36, 1) ?? 5;
  torso.fillBox(-1, 29, bahagZ, 1, 35, bahagZ + 1, BAHAG, 'scale');
  torso.fillBox(-1, 28, bahagZ, 1, 29, bahagZ + 1, BRASS, 'brass');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'warriorLongBraids',
    hatFit: 'turban',
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    lipColor: MAKER_SKIN.sun.lip,
    lipHighlight: MAKER_SKIN.sun.lipH,
    hairDeep: HAIR,
    hairMid: 0x332117,
    hairHigh: 0x452f22,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    facePaintColor: TATTOO,
  });
  sculptPutongTurbanOnHead(headGrid, {
    cloth: BAHAG,
    clothShade: BAHAG_S,
    claspGold: GOLD,
    plumeBase: 0xc9352b,
    plumeTip: GOLD,
    baseY: 14,
  });

  // Left arm with hammered brass shoulder pauldron & forked Kalasag hardwood war shield
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: MAKER_SKIN.sun.base,
      upperShade: MAKER_SKIN.sun.shade,
      upperLight: MAKER_SKIN.sun.light,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      cuffColor: BRASS,
      cuffFinish: 'brass',
      sleeveEndY: -10,
      armThick: 1.18,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Rear handle grip anchored cleanly in palm
      grid.fillBox(hx - 1, hy - 1, hz - 3, hx + 1, hy + 1, hz + 4, WOOD, 'scale');
      grid.fillBox(hx - 1, hy - 5, hz - 5, hx + 1, hy - 1, hz - 3, 0x3b2313, 'scale');
      grid.fillBox(hx - 1, hy - 5, hz + 3, hx + 1, hy - 1, hz + 5, 0x3b2313, 'scale');
      // 2x Kalasag hardwood war shield body + deep forked prongs + crimson chevrons + raised gold boss
      const sx = hx + 1;
      grid.fillBox(sx - 12, hy - 7, hz - 20, sx + 12, hy - 4, hz + 20, WOOD, 'scale');
      for (const px of [-8, 8] as const) {
        grid.fillBox(sx + px - 2, hy - 7, hz + 20, sx + px + 2, hy - 4, hz + 28, WOOD, 'scale');
        grid.fillBox(sx + px - 2, hy - 7, hz - 28, sx + px + 2, hy - 4, hz - 20, WOOD, 'scale');
      }
      grid.fillBox(sx - 10, hy - 8, hz - 18, sx + 10, hy - 7, hz + 18, BAHAG, 'scale');
      grid.fillBox(sx - 2, hy - 8, hz - 16, sx + 2, hy - 7, hz + 16, 0xf4efe4, 'scale');
      grid.fillBox(sx - 8, hy - 8, hz + 10, sx + 8, hy - 7, hz + 12, 0xf4efe4, 'scale');
      grid.fillBox(sx - 8, hy - 8, hz - 12, sx + 8, hy - 7, hz - 10, 0xf4efe4, 'scale');
      grid.fillEllipsoid(sx, hy - 8, hz, 4.6, 2.0, 4.6, GOLD, 'brass');
    }
  );
  leftArm.fillEllipsoid(0.5, 1.2, 0, 4.4, 2.8, 4.6, BRASS, 'brass');

  // Right arm with brass pauldron wielding well-proportioned Kampilan split-tip war sword
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: MAKER_SKIN.sun.base,
      upperShade: MAKER_SKIN.sun.shade,
      upperLight: MAKER_SKIN.sun.light,
      skinBase: MAKER_SKIN.sun.base,
      skinLight: MAKER_SKIN.sun.light,
      skinShade: MAKER_SKIN.sun.shade,
      cuffColor: BRASS,
      cuffFinish: 'brass',
      sleeveEndY: -10,
      armThick: 1.18,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Forked hardwood hilt + brass crossguard + sleek curved Kampilan steel blade
      grid.fillBox(hx - 1, hy - 1, hz - 4, hx + 1, hy + 1, hz + 4, WOOD, 'scale');
      grid.fillBox(hx - 1, hy - 2, hz - 6, hx + 1, hy + 2, hz - 4, BAHAG, 'scale');
      grid.fillBox(hx - 1, hy - 3, hz + 4, hx + 1, hy + 3, hz + 5, GOLD, 'brass');
      grid.fillTaperedSegment(hx, hy, hz + 5, hx, hy + 1, hz + 29, 0.85, 1.5, 1.0, 0.7, 2.4, 1.0, STEEL, 'brass', 0.45);
      grid.fillBox(hx - 1, hy + 2, hz + 28, hx + 1, hy + 4, hz + 31, STEEL, 'brass');
      grid.fillBox(hx - 1, hy - 1, hz + 28, hx + 1, hy + 1, hz + 30, STEEL, 'brass');
    }
  );
  rightArm.fillEllipsoid(-0.5, 1.2, 0, 4.4, 2.8, 4.6, BRASS, 'brass');

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: BAHAG,
    pantsLight: 0xa62f26,
    pantsShade: BAHAG_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b2313,
    shoeLight: MAKER_SKIN.sun.light,
    soleColor: 0x26150a,
    trimColor: BRASS,
    pantsEndY: -14,
    thighThick: 1.14,
    calfThick: 1.06,
    barefoot: true,
    clawColor: MAKER_SKIN.sun.shade,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: BAHAG,
    pantsLight: 0xa62f26,
    pantsShade: BAHAG_S,
    skinBase: MAKER_SKIN.sun.base,
    skinLight: MAKER_SKIN.sun.light,
    skinShade: MAKER_SKIN.sun.shade,
    shoeColor: 0x3b2313,
    shoeLight: MAKER_SKIN.sun.light,
    soleColor: 0x26150a,
    trimColor: BRASS,
    pantsEndY: -14,
    thighThick: 1.14,
    calfThick: 1.06,
    barefoot: true,
    clawColor: MAKER_SKIN.sun.shade,
  });

  return {
    definition: {
      id: 'manggugubat',
      name: 'Manggugubat',
      subtitle: 'Pre-Colonial Warrior',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'vanguard',
      bodyBuild: 'muscular',
      voxelScale: U,
      targetHeight: 3.66,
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
      leftArmBaseRot: [-1.24, -0.18, 0.16],
      rightArmBaseRot: [-0.65, 0, -0.14],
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
