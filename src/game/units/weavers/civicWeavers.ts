import type { UnitModelEntry } from '../types';
import {
  buildWeaverHumanoidHead,
  paintSurfaceBox,
  sculptFableLeg,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../weaverSculpt';

const HAIR = 0x1e140e;
const FAIR = 0xe8bc96;
const FAIR_L = 0xf5cfb0;
const FAIR_S = 0xc4946e;
const GOLD = 0xc9966b;
const GOLD_L = 0xdcae84;
const GOLD_S = 0xa1714b;

export function buildDoktorEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 4.6;
  const shoulderX = 10.6;
  const shoulderY = 64;
  const headY = 70;

  const COAT = 0xf2f5f7;
  const COAT_L = 0xffffff;
  const COAT_S = 0xdbe3ea;
  const SCRUB = 0x3b6e94;
  const SCRUB_L = 0x4b87b3;
  const STEEL = 0xcfd8e3;
  const DARK_TUBE = 0x263238;
  const RED = 0xd13636;

  const torso = sculptWeaverTorsoBase({
    lowerColor: SCRUB,
    lowerLight: SCRUB_L,
    lowerShade: 0x2c5675,
    upperColor: COAT,
    upperLight: COAT_L,
    upperShade: COAT_S,
    beltColor: 0x26303d,
    skinBase: FAIR,
    skinLight: FAIR_L,
    collarColor: COAT_S,
    lapelColor: COAT_S,
    gender: 'male',
    bodyBuild: 'athletic',
    hemY: 28,
    coatSkirtStyle: 'labCoat',
  });

  // Blue scrubs V-neck visible inside open lab coat chest (y=50..67)
  for (let y = 50; y <= 67; y++) {
    const halfW = y > 63 ? 2 : 3;
    torso.fillBox(-halfW, y, 4, halfW, y, 6, y >= 65 ? SCRUB : SCRUB_L, 'scale');
  }
  // White coat lapel ridges & silver coat buttons
  for (let y = 52; y <= 65; y++) {
    torso.set(-3, y, 6, COAT_S, 'scale');
    torso.set(3, y, 6, COAT_S, 'scale');
  }
  for (const by of [44, 49, 54]) {
    torso.fillBox(-2, by, 4, -2, by, 5, STEEL, 'brass');
  }
  // Chest pocket anchored solidly into front chest + red cross & pen clip
  torso.fillBox(4, 53, 4, 6, 57, 6, COAT_S, 'scale');
  torso.fillBox(5, 54, 6, 5, 56, 7, RED, 'scale');
  torso.fillBox(4, 55, 6, 6, 55, 7, RED, 'scale');
  torso.fillBox(4, 58, 5, 4, 60, 5, DARK_TUBE, 'scale');
  torso.fillBox(5, 58, 5, 5, 60, 5, STEEL, 'brass');
  // Draped stethoscope resting flush on shoulders and chest + metallic diaphragm disk
  for (let y = 54; y <= 67; y++) {
    torso.fillBox(-4, y, 5, -4, y, 6, DARK_TUBE, 'scale');
    torso.fillBox(4, y, 5, 4, y, 6, DARK_TUBE, 'scale');
  }
  torso.fillBox(-4, 66, -4, -3, 68, 5, DARK_TUBE, 'scale');
  torso.fillBox(3, 66, -4, 4, 68, 5, DARK_TUBE, 'scale');
  torso.fillBox(-4, 66, -5, 4, 68, -4, DARK_TUBE, 'scale');
  torso.fillBox(-4, 53, 5, 4, 54, 6, DARK_TUBE, 'scale');
  torso.fillBox(-1, 51, 6, 1, 53, 7, STEEL, 'brass');
  torso.set(0, 52, 7, SCRUB_L, 'scale');
  // Coat rear belt strap + studs
  torso.fillBox(-6, 42, -6, 6, 44, -4, COAT_S, 'scale');
  torso.set(-5, 43, -6, STEEL, 'brass');
  torso.set(5, 43, -6, STEEL, 'brass');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'sweptDoctor',
    hatFit: 'circlet',
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    lipColor: 0x995745,
    lipHighlight: 0xb56d59,
    hairDeep: HAIR,
    hairMid: 0x2b1d15,
    hairHigh: 0x3b2a1f,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    glassesColor: 0x262e3a,
    headMirror: {
      bandColor: DARK_TUBE,
      rimColor: 0xd9e4ec,
      centerColor: 0x8ea4b5,
    },
  });

  // Relaxed empty hands — white lab coat, scrubs, draped stethoscope & head mirror define Doktor cleanly
  const leftArm = sculptWeaverArm(1, {
    upperColor: COAT,
    upperShade: COAT_S,
    upperLight: COAT_L,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    cuffColor: COAT_S,
    cuffFinish: 'scale',
    sleeveEndY: -17,
    armThick: 0.96,
    pose: 'relaxed',
  });

  const rightArm = sculptWeaverArm(-1, {
    upperColor: COAT,
    upperShade: COAT_S,
    upperLight: COAT_L,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    cuffColor: COAT_S,
    cuffFinish: 'scale',
    sleeveEndY: -17,
    armThick: 0.96,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: SCRUB,
    pantsLight: SCRUB_L,
    pantsShade: 0x2c5675,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0xe8edf0,
    shoeLight: 0xffffff,
    soleColor: 0x9aa8b8,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.95,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: SCRUB,
    pantsLight: SCRUB_L,
    pantsShade: 0x2c5675,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0xe8edf0,
    shoeLight: 0xffffff,
    soleColor: 0x9aa8b8,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.95,
  });

  return {
    definition: {
      id: 'doktor',
      name: 'Doktor',
      subtitle: 'Doctor',
      unitClass: 'weavers',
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
      leftArmBaseRot: [-0.14, 0, 0.14],
      rightArmBaseRot: [-0.18, 0, -0.14],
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

export function buildGuroEntry(): UnitModelEntry {
  const U = 0.0395;
  const legHipY = 36;
  const legX = 4.1;
  const shoulderX = 8.8;
  const shoulderY = 64;
  const headY = 70;

  const BLOUSE = 0xf3ead4;
  const BLOUSE_L = 0xfaf5e8;
  const BLOUSE_S = 0xe0d2b1;
  const SLACKS = 0x243042;
  const SLACKS_L = 0x344359;
  const SLACKS_S = 0x18212e;
  const GOLD_B = 0xcfa44e;

  const torso = sculptWeaverTorsoBase({
    lowerColor: SLACKS,
    lowerLight: SLACKS_L,
    lowerShade: SLACKS_S,
    upperColor: BLOUSE,
    upperLight: BLOUSE_L,
    upperShade: BLOUSE_S,
    beltColor: 0x2b1e16,
    buckleColor: GOLD_B,
    skinBase: GOLD,
    skinLight: GOLD_L,
    collarColor: BLOUSE_S,
    gender: 'female',
    bodyBuild: 'slender',
    hemY: 35,
    coatSkirtStyle: 'none',
  });

  // Embroidered Filipiniana chest placket with brass filigree & pearl buttons
  paintSurfaceBox(torso, -2, 2, 46, 65, 1, 0, BLOUSE_S, 'scale');
  paintSurfaceBox(torso, -1, 1, 52, 63, 1, 1, GOLD_B, 'brass');
  for (const py of [52, 57, 62]) {
    paintSurfaceBox(torso, 0, 0, py, py, 1, 2, 0xf7f5ef, 'fin');
  }
  // Structured upward-arching Filipiniana butterfly sleeves around slender shoulders
  for (const side of [-1, 1] as const) {
    torso.fillTaperedSegment(
      side * 6.8,
      62,
      0,
      side * 9.8,
      67,
      0,
      2.4,
      2.2,
      4.0,
      1.1,
      2.0,
      3.0,
      (_x, y) => (y >= 65.5 ? BLOUSE_L : BLOUSE_S),
      'scale',
      0.4
    );
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'softRound',
    hairStyle: 'softWaveBun',
    hatFit: 'none',
    skinBase: GOLD,
    skinLight: GOLD_L,
    skinShade: GOLD_S,
    skinBlush: 0xd48e72,
    lipColor: 0x9e4249,
    lipHighlight: 0xb85860,
    hairDeep: HAIR,
    hairMid: 0x2b1d15,
    hairHigh: 0x3b2a1f,
    irisDeep: 0x1a110b,
    irisBright: 0x3d2a1c,
    glassesColor: GOLD_B,
    hairBun: { pinColor: GOLD_B, pearlColor: 0xf7f5ef },
  });

  // Relaxed empty hands — Filipiniana butterfly sleeves, glasses & bun naturally define Guro
  const leftArm = sculptWeaverArm(1, {
    upperColor: BLOUSE,
    upperShade: BLOUSE_S,
    upperLight: BLOUSE_L,
    skinBase: GOLD,
    skinLight: GOLD_L,
    skinShade: GOLD_S,
    cuffColor: BLOUSE_S,
    cuffFinish: 'scale',
    sleeveEndY: -8,
    armThick: 0.78,
    pose: 'relaxed',
  });

  const rightArm = sculptWeaverArm(-1, {
    upperColor: BLOUSE,
    upperShade: BLOUSE_S,
    upperLight: BLOUSE_L,
    skinBase: GOLD,
    skinLight: GOLD_L,
    skinShade: GOLD_S,
    cuffColor: BLOUSE_S,
    cuffFinish: 'scale',
    sleeveEndY: -8,
    armThick: 0.78,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: SLACKS,
    pantsLight: SLACKS_L,
    pantsShade: SLACKS_S,
    skinBase: GOLD,
    skinLight: GOLD_L,
    skinShade: GOLD_S,
    shoeColor: 0x241913,
    shoeLight: 0x3b2a20,
    soleColor: 0x140e0b,
    pantsEndY: -28,
    thighThick: 0.84,
    calfThick: 0.78,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: SLACKS,
    pantsLight: SLACKS_L,
    pantsShade: SLACKS_S,
    skinBase: GOLD,
    skinLight: GOLD_L,
    skinShade: GOLD_S,
    shoeColor: 0x241913,
    shoeLight: 0x3b2a20,
    soleColor: 0x140e0b,
    pantsEndY: -28,
    thighThick: 0.84,
    calfThick: 0.78,
  });

  return {
    definition: {
      id: 'guro',
      name: 'Guro',
      subtitle: 'Teacher',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'agile',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 3.5,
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
      leftArmBaseRot: [-0.14, 0, 0.14],
      rightArmBaseRot: [-0.18, 0, -0.14],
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

export function buildAbogadoEntry(): UnitModelEntry {
  const U = 0.0405;
  const legHipY = 36;
  const legX = 4.6;
  const shoulderX = 10.6;
  const shoulderY = 64;
  const headY = 70;

  const SUIT = 0x262e3a;
  const SUIT_L = 0x323d4d;
  const SUIT_S = 0x1a2029;
  const SHIRT = 0xf4f4f2;
  const TIE = 0x7a1f2b;
  const BRASS = 0xd9b24c;

  const torso = sculptWeaverTorsoBase({
    lowerColor: 0x1e242e,
    lowerLight: SUIT,
    lowerShade: 0x14171d,
    upperColor: SUIT,
    upperLight: SUIT_L,
    upperShade: SUIT_S,
    beltColor: 0x14171d,
    buckleColor: BRASS,
    skinBase: FAIR,
    skinLight: FAIR_L,
    collarColor: SHIRT,
    lapelColor: SUIT_S,
    tieColor: TIE,
    gender: 'male',
    bodyBuild: 'athletic',
    hemY: 31,
    coatSkirtStyle: 'splitTunic',
  });

  // Crisp white shirt V-front & burgundy tie + brass tie clip
  for (let y = 49; y <= 67; y++) {
    const hw = y > 63 ? 2 : 3;
    torso.fillBox(-hw, y, 4, hw, y, 6, SHIRT, 'scale');
  }
  torso.fillBox(-1, 47, 6, 1, 66, 7, TIE, 'scale');
  torso.fillBox(-1, 64, 7, 1, 66, 7, 0x631722, 'scale');
  torso.fillBox(-1, 55, 7, 1, 56, 7, BRASS, 'brass');
  // White chest pocket square
  torso.fillBox(4, 57, 6, 6, 59, 6, SHIRT, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'pompExecutive',
    hatFit: 'none',
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    lipColor: 0x854938,
    lipHighlight: 0x9c5a47,
    hairDeep: HAIR,
    hairMid: 0x454347,
    hairHigh: 0x8d8d94, // distinguished salt-and-pepper crown highlights
    irisDeep: 0x1a110b,
    irisBright: 0x3b281c,
    scarLeft: false,
  });

  // Left arm carrying sleek mahogany leather legal briefcase with brass handle & clasps
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: SUIT,
      upperShade: SUIT_S,
      upperLight: SUIT_L,
      skinBase: FAIR,
      skinLight: FAIR_L,
      skinShade: FAIR_S,
      cuffColor: SHIRT,
      cuffFinish: 'scale',
      sleeveEndY: -17,
      armThick: 0.98,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Open brass U-handle with visible fingers clasping the center grip cleanly
      grid.fillBox(hx, hy - 2, hz - 4, hx + 3, hy, hz - 3, BRASS, 'brass');
      grid.fillBox(hx, hy - 2, hz + 3, hx + 3, hy, hz + 4, BRASS, 'brass');
      grid.fillBox(hx + 1, hy - 1, hz - 3, hx + 2, hy, hz + 3, BRASS, 'brass');
      // Re-wrap fingers & thumb around middle of handle so hand doesn't disappear inside brass
      grid.fillBox(hx - 1, hy - 1, hz - 1, hx + 2, hy + 1, hz + 2, FAIR, 'fin');
      grid.fillBox(hx - 1, hy, hz, hx + 1, hy + 1, hz + 2, FAIR_L, 'fin');
      grid.fillBox(hx - 1, hy - 14, hz - 8, hx + 5, hy - 2, hz + 8, 0x4f2e18, 'scale');
      grid.fillBox(hx - 1, hy - 5, hz - 8, hx + 5, hy - 2, hz + 8, 0x3b2010, 'scale');
      grid.fillBox(hx - 1, hy - 7, hz + 3, hx + 5, hy - 5, hz + 5, BRASS, 'brass');
      grid.fillBox(hx - 1, hy - 7, hz - 5, hx + 5, hy - 5, hz - 3, BRASS, 'brass');
    }
  );

  // Relaxed empty right hand (no cartoonish Scales of Justice)
  const rightArm = sculptWeaverArm(-1, {
    upperColor: SUIT,
    upperShade: SUIT_S,
    upperLight: SUIT_L,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    cuffColor: SHIRT,
    cuffFinish: 'scale',
    sleeveEndY: -17,
    armThick: 0.98,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: 0x1e242e,
    pantsLight: SUIT,
    pantsShade: 0x14171d,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x161210,
    shoeLight: 0x2b2420,
    soleColor: 0x0d0a09,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.96,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: 0x1e242e,
    pantsLight: SUIT,
    pantsShade: 0x14171d,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x161210,
    shoeLight: 0x2b2420,
    soleColor: 0x0d0a09,
    pantsEndY: -28,
    thighThick: 1.0,
    calfThick: 0.96,
  });

  return {
    definition: {
      id: 'abogado',
      name: 'Abogado',
      subtitle: 'Lawyer',
      unitClass: 'weavers',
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
      leftArmBaseRot: [-0.14, 0, 0.18],
      rightArmBaseRot: [-0.18, 0, -0.14],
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

export function buildPariEntry(): UnitModelEntry {
  const U = 0.0405;
  const legHipY = 36;
  const legX = 5.0;
  const shoulderX = 11.2;
  const shoulderY = 64;
  const headY = 70;

  const CASSOCK = 0x1e2028;
  const CASSOCK_L = 0x2b2e3a;
  const CASSOCK_S = 0x14161c;
  const STOLE = 0xf4efe2;
  const STOLE_S = 0xd9d2c1;
  const BRASS = 0xd9b24c;

  const torso = sculptWeaverTorsoBase({
    lowerColor: CASSOCK,
    lowerLight: CASSOCK_L,
    lowerShade: CASSOCK_S,
    upperColor: CASSOCK,
    upperLight: CASSOCK_L,
    upperShade: CASSOCK_S,
    beltColor: CASSOCK_S,
    buckleColor: BRASS,
    skinBase: FAIR,
    skinLight: FAIR_L,
    collarColor: 0xf7f7f7,
    gender: 'male',
    bodyBuild: 'chubby',
    hemY: 16,
    coatSkirtStyle: 'cassock',
  });

  // Crisp white clerical collar with black tab notch at throat
  torso.fillBox(-4, 66, -3, 4, 68, 4, 0xf7f7f7, 'scale');
  torso.fillBox(-1, 66, 4, 1, 68, 5, CASSOCK_S, 'scale');

  // Draped ivory liturgical stole curving cleanly over rotund belly & cassock hem (y = 20..65)
  for (const side of [-1, 1] as const) {
    paintSurfaceBox(torso, side * 4 - 1, side * 4 + 1, 22, 64, 1, 1, STOLE, 'scale');
    paintSurfaceBox(torso, side * 4 - 1, side * 4 + 1, 20, 22, 1, 1, BRASS, 'brass');
    // Embroidered golden liturgical crosses near lower stole ends
    paintSurfaceBox(torso, side * 4, side * 4, 25, 29, 1, 2, BRASS, 'brass');
    paintSurfaceBox(torso, side * 4 - 1, side * 4 + 1, 27, 28, 1, 2, BRASS, 'brass');
  }
  // Central cassock brass buttons
  for (const by of [28, 34, 40, 48, 54, 60]) {
    paintSurfaceBox(torso, 0, 0, by, by, 1, 1, BRASS, 'brass');
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'friarTonsure',
    hatFit: 'none',
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    lipColor: 0x995745,
    lipHighlight: 0xb56d59,
    hairDeep: HAIR,
    hairMid: 0x2b1d15,
    hairHigh: 0x453226,
    irisDeep: 0x1a110b,
    irisBright: 0x3b281c,
    plumpCheeks: true,
  });

  // Left arm cradling sacred leather-bound Bible with brass cross
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: CASSOCK,
      upperShade: CASSOCK_S,
      upperLight: CASSOCK_L,
      skinBase: FAIR,
      skinLight: FAIR_L,
      skinShade: FAIR_S,
      cuffColor: STOLE_S,
      cuffFinish: 'scale',
      sleeveEndY: -16,
      armThick: 1.14,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // Leather-bound Bible cradled outboard of chubby chest with subtle gilded cross
      grid.fillBox(hx - 2, hy + 1, hz - 2, hx + 8, hy + 4, hz + 7, 0x5c2c1d, 'scale');
      grid.fillBox(hx - 1, hy + 2, hz - 1, hx + 7, hy + 3, hz + 7, 0xfbf7eb, 'scale');
      grid.fillBox(hx + 2, hy + 4, hz, hx + 3, hy + 5, hz + 5, BRASS, 'brass');
      grid.fillBox(hx, hy + 4, hz + 2, hx + 5, hy + 5, hz + 3, BRASS, 'brass');
    }
  );

  // Relaxed empty right hand (no fantasy battle-staff)
  const rightArm = sculptWeaverArm(-1, {
    upperColor: CASSOCK,
    upperShade: CASSOCK_S,
    upperLight: CASSOCK_L,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    cuffColor: STOLE_S,
    cuffFinish: 'scale',
    sleeveEndY: -16,
    armThick: 1.14,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: CASSOCK,
    pantsLight: CASSOCK_L,
    pantsShade: CASSOCK_S,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x161414,
    shoeLight: 0x262222,
    soleColor: 0x0d0b0b,
    pantsEndY: -28,
    thighThick: 1.16,
    calfThick: 1.06,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: CASSOCK,
    pantsLight: CASSOCK_L,
    pantsShade: CASSOCK_S,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x161414,
    shoeLight: 0x262222,
    soleColor: 0x0d0b0b,
    pantsEndY: -28,
    thighThick: 1.16,
    calfThick: 1.06,
  });

  return {
    definition: {
      id: 'pari',
      name: 'Pari',
      subtitle: 'Priest',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'chubby',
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
      leftArmBaseRot: [-0.36, 0, 0.14],
      rightArmBaseRot: [-0.18, 0, -0.14],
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
