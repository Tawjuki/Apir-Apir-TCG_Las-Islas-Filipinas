import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptFableLeg,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../weaverSculpt';

const WEATH = 0xb5815a;
const WEATH_L = 0xc9966e;
const WEATH_S = 0x8a5e3e;
const ASH = 0x9c8c96;
const ASH_L = 0xb5a4ae;
const ASH_S = 0x73636d;

export function buildAlbularyoEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 3.9;
  const shoulderX = 8.4;
  const shoulderY = 63;
  const headY = 69;

  const TUNIC = 0x73563c;
  const TUNIC_L = 0x876749;
  const TUNIC_S = 0x543d29;
  const PANTS = 0x4b3828;
  const HERB = 0x3b8c4e;
  const HERB_L = 0x56a346;
  const BRASS = 0xd9b24c;
  const GLOW = 0xffe49c;

  const torso = sculptWeaverTorsoBase({
    lowerColor: PANTS,
    lowerLight: 0x5c4632,
    lowerShade: 0x362417,
    upperColor: TUNIC,
    upperLight: TUNIC_L,
    upperShade: TUNIC_S,
    beltColor: 0x3b2a1c,
    buckleColor: BRASS,
    skinBase: WEATH,
    skinLight: WEATH_L,
    collarColor: 0x4a2e18,
    gender: 'male',
    bodyBuild: 'skinny',
    hemY: 29,
    coatSkirtStyle: 'splitTunic',
  });

  // Rustic leather shawl collar + glowing brass healing talisman amulet snapped to slender chest
  paintSurfaceBox(torso, -4, 4, 58, 66, 1, 0, 0x4a2e18, 'scale');
  paintSurfaceBox(torso, -3, -2, 62, 66, 1, 1, 0xb59663, 'scale');
  paintSurfaceBox(torso, 2, 3, 62, 66, 1, 1, 0xb59663, 'scale');
  paintSurfaceBox(torso, -2, 2, 57, 61, 1, 1, BRASS, 'brass');
  paintSurfaceBox(torso, -1, 1, 58, 60, 1, 2, GLOW, 'emissive');

  // Side hip herb satchel & clay flask attached cleanly into skinny hip belt
  torso.fillBox(-8, 36, -2, -5, 42, 3, 0x6b4b2e, 'scale');
  torso.fillBox(5, 36, -2, 8, 42, 3, HERB, 'scale');
  torso.fillBox(5, 42, -1, 8, 45, 1, HERB_L, 'scale');

  // Woven dorsal herb basket attached cleanly to upper back brimming with fresh leaves
  const backZ = getSurfaceZ(torso, 0, 50, -1) ?? -4;
  torso.fillBox(-5, 44, backZ - 4, 5, 56, backZ + 1, 0x6b4b2e, 'scale');
  torso.fillBox(-4, 46, backZ - 5, 4, 54, backZ - 4, 0x8f6b43, 'scale');
  torso.fillBox(-3, 55, backZ - 4, -1, 60, backZ - 1, HERB, 'scale');
  torso.fillBox(1, 55, backZ - 4, 3, 59, backZ - 1, HERB_L, 'scale');

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleLean',
    hairStyle: 'elderWaveLocks',
    hatFit: 'bandana',
    skinBase: WEATH,
    skinLight: WEATH_L,
    skinShade: WEATH_S,
    lipColor: 0x6b3e29,
    lipHighlight: 0x85523a,
    hairDeep: 0x615e5b,
    hairMid: 0x7a7672,
    hairHigh: 0xaba7a2,
    irisDeep: 0x1a110b,
    irisBright: 0x3b281c,
    elderBeard: true,
    headBandana: {
      cloth: 0x5c4028,
      clothShade: 0x4a321e,
      band: 0x8f6b43,
      medallion: BRASS,
    },
  });

  // Left arm cradling fresh medicinal herb bundle + ceramic salve pot
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: TUNIC,
      upperShade: TUNIC_S,
      upperLight: TUNIC_L,
      skinBase: WEATH,
      skinLight: WEATH_L,
      skinShade: WEATH_S,
      cuffColor: 0x5c4028,
      cuffFinish: 'scale',
      sleeveEndY: -14,
      armThick: 0.74,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // Bound fresh green herb sprig bundle + ceramic salve pot resting cleanly on upturned palm
      grid.fillTaperedSegment(hx + 1, hy + 1, hz - 2, hx + 2, hy + 5, hz + 5, 1.8, 1.8, 1.8, 1.0, 1.0, 1.0, HERB, 'scale', 0.45);
      grid.fillBox(hx, hy + 1, hz - 1, hx + 2, hy + 3, hz + 2, 0x6b4528, 'scale');
      // Compact ceramic salve jar resting beside herbs atop palm
      grid.fillBox(hx - 4, hy + 1, hz - 1, hx, hy + 4, hz + 3, 0x6b4528, 'scale');
      grid.fillBox(hx - 4, hy + 4, hz - 1, hx, hy + 5, hz + 3, 0xf4efe4, 'scale');
    }
  );

  // Relaxed empty right hand (no fantasy orb-staff; keeps herbs, salve jar & woven herb basket)
  const rightArm = sculptWeaverArm(-1, {
    upperColor: TUNIC,
    upperShade: TUNIC_S,
    upperLight: TUNIC_L,
    skinBase: WEATH,
    skinLight: WEATH_L,
    skinShade: WEATH_S,
    cuffColor: 0x5c4028,
    cuffFinish: 'scale',
    sleeveEndY: -14,
    armThick: 0.74,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: 0x5c4632,
    pantsShade: 0x362417,
    skinBase: WEATH,
    skinLight: WEATH_L,
    skinShade: WEATH_S,
    shoeColor: 0x362417,
    shoeLight: 0x4b3828,
    soleColor: 0x24170e,
    pantsEndY: -26,
    thighThick: 0.78,
    calfThick: 0.74,
    barefoot: true,
    clawColor: WEATH_S,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: 0x5c4632,
    pantsShade: 0x362417,
    skinBase: WEATH,
    skinLight: WEATH_L,
    skinShade: WEATH_S,
    shoeColor: 0x362417,
    shoeLight: 0x4b3828,
    soleColor: 0x24170e,
    pantsEndY: -26,
    thighThick: 0.78,
    calfThick: 0.74,
    barefoot: true,
    clawColor: WEATH_S,
  });

  return {
    definition: {
      id: 'albularyo',
      name: 'Albularyo',
      subtitle: 'Folk Healer',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'skinny',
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
      emissiveColor: GLOW,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.35, 0, 0.14],
      rightArmBaseRot: [-0.18, 0, -0.14],
      animatedProps: [
        {
          attach: 'leftHand',
          kind: 'healingWisps',
          localVoxels: [-3.5, -5.5, 12.5],
          scale: 0.72,
          primaryColor: GLOW,
          secondaryColor: 0x6ce0a8,
          accentColor: BRASS,
        },
      ],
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

export function buildMangkukulamEntry(): UnitModelEntry {
  const U = 0.04;
  const legHipY = 36;
  const legX = 4.1;
  const shoulderX = 8.8;
  const shoulderY = 63;
  const headY = 69;

  const ROBE = 0x291c33;
  const ROBE_L = 0x3b2447;
  const ROBE_D = 0x1e1326;
  const CRIMSON = 0x5c2330;
  const VIOLET = 0xd46bff;
  const FLAME = 0xffa64d;
  const BONE = 0xebe0c7;

  const torso = sculptWeaverTorsoBase({
    lowerColor: ROBE,
    lowerLight: ROBE_L,
    lowerShade: ROBE_D,
    upperColor: ROBE_L,
    upperLight: 0x4d305c,
    upperShade: ROBE,
    beltColor: CRIMSON,
    skinBase: ASH,
    skinLight: ASH_L,
    collarColor: 0x211429,
    gender: 'female',
    bodyBuild: 'slender',
    hemY: 16,
    coatSkirtStyle: 'mysticRobe',
  });

  // Draped dark hex cowl across slender shoulders + glowing violet brooch
  torso.fillEllipsoid(0, 65, -0.5, 9.4, 3.0, 5.8, 0x211429, 'scale');
  paintSurfaceBox(torso, -3, 3, 56, 62, 1, 0, CRIMSON, 'scale');
  paintSurfaceBox(torso, -1, 1, 58, 60, 1, 1, VIOLET, 'emissive');
  // Bone fang charm tassels hanging from crimson waist sash
  const sashZ = getSurfaceZ(torso, 0, 39, 1) ?? 4;
  for (const [fx, len] of [
    [-4, 4],
    [0, 5],
    [4, 4],
  ] as const) {
    torso.fillBox(fx, 39 - len, sashZ, fx, 40, sashZ + 1, BONE, 'fin');
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'femaleFierce',
    hairStyle: 'hexerStrands',
    hatFit: 'hood',
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    lipColor: 0x4d1d2e,
    lipHighlight: 0x6e2b42,
    hairDeep: 0x1a141c,
    hairMid: 0x2b1d2e,
    hairHigh: 0x3d2a42,
    sclera: 0xf2d9ff,
    irisDeep: 0x9c2be0,
    irisBright: VIOLET,
    facePaintColor: CRIMSON,
    facePaintFinish: 'scale',
    hexerHood: {
      dark: 0x211429,
      mid: ROBE,
      trim: CRIMSON,
    },
  });

  // Left arm cradling stitched cloth voodoo doll pierced by red hex pin
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: ROBE_L,
      upperShade: ROBE,
      upperLight: 0x4d305c,
      skinBase: ASH,
      skinLight: ASH_L,
      skinShade: ASH_S,
      cuffColor: ROBE_D,
      cuffFinish: 'scale',
      sleeveEndY: -15,
      armThick: 0.78,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // 2x Burlap voodoo doll body & round stitched head pushed forward clear of torso
      grid.fillBox(hx - 3, hy + 1, hz - 3, hx + 4, hy + 5, hz + 5, 0xd9c29c, 'scale');
      grid.fillEllipsoid(hx + 0.5, hy + 4, hz + 8, 3.2, 3.2, 3.2, 0xd9c29c, 'scale');
      grid.set(hx - 1, hy + 7, hz + 8, 0x1a1218, 'scale');
      grid.set(hx + 2, hy + 7, hz + 8, 0x1a1218, 'scale');
      // Oversized red hex pin stuck upright in doll chest
      grid.fillBox(hx, hy + 5, hz + 1, hx + 1, hy + 11, hz + 2, 0xd94848, 'scale');
    }
  );

  // Relaxed right hand (keeps stitched voodoo doll with red hex pin in left hand)
  const rightArm = sculptWeaverArm(-1, {
    upperColor: ROBE_L,
    upperShade: ROBE,
    upperLight: 0x4d305c,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    cuffColor: ROBE_D,
    cuffFinish: 'scale',
    sleeveEndY: -15,
    armThick: 0.78,
    pose: 'relaxed',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: ROBE,
    pantsLight: ROBE_L,
    pantsShade: ROBE_D,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    shoeColor: 0x1c141d,
    shoeLight: 0x4a2030,
    soleColor: 0x100b12,
    pantsEndY: -26,
    thighThick: 0.84,
    calfThick: 0.78,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: ROBE,
    pantsLight: ROBE_L,
    pantsShade: ROBE_D,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    shoeColor: 0x1c141d,
    shoeLight: 0x4a2030,
    soleColor: 0x100b12,
    pantsEndY: -26,
    thighThick: 0.84,
    calfThick: 0.78,
  });

  // Sculpted diamond violet & flame hex wisps
  const aura = new VoxelSculptGrid();
  for (const [ax, ay, az, col] of [
    [13, 2, 4, VIOLET],
    [-13, 6, -4, FLAME],
    [0, 10, -13, VIOLET],
  ] as const) {
    aura.set(ax, ay, az, col, 'emissive');
    aura.set(ax, ay + 1, az, col, 'emissive');
    aura.set(ax, ay - 1, az, col, 'emissive');
    aura.set(ax + 1, ay, az, col, 'emissive');
    aura.set(ax - 1, ay, az, col, 'emissive');
  }

  return {
    definition: {
      id: 'mangkukulam',
      name: 'Mangkukulam',
      subtitle: 'Hexer',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'slender',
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
      emissiveColor: FLAME,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 56, 0],
      leftArmBaseRot: [-0.34, 0, 0.14],
      rightArmBaseRot: [-0.18, 0, -0.14],
      walkLegAmp: 0.22,
      animatedProps: [
        {
          attach: 'leftHand',
          kind: 'hexSparks',
          localVoxels: [-1.5, -3.5, 12.5],
          scale: 0.72,
          primaryColor: VIOLET,
          secondaryColor: 0xff5468,
        },
      ],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        aura,
      },
    },
  };
}

export function buildMambabarangEntry(): UnitModelEntry {
  const U = 0.0405;
  const legHipY = 36;
  const legX = 3.9;
  const shoulderX = 8.4;
  const shoulderY = 63;
  const headY = 69;

  const TUNIC = 0x2f3b2c;
  const TUNIC_L = 0x3b4d34;
  const TUNIC_S = 0x1f281d;
  const CHITIN = 0x524634;
  const BAMBOO = 0x9c8248;
  const JADE = 0x6dffb3;
  const AMBER = 0xd9a738;

  const torso = sculptWeaverTorsoBase({
    lowerColor: 0x242b23,
    lowerLight: TUNIC,
    lowerShade: 0x181c17,
    upperColor: TUNIC,
    upperLight: TUNIC_L,
    upperShade: TUNIC_S,
    beltColor: 0x453928,
    buckleColor: AMBER,
    skinBase: ASH,
    skinLight: ASH_L,
    collarColor: TUNIC_S,
    gender: 'male',
    bodyBuild: 'skinny',
    hemY: 28,
    coatSkirtStyle: 'splitTunic',
  });

  // Chest chitin carapace guard & glowing jade rune core snapped to lean torso
  paintSurfaceBox(torso, -3, 3, 52, 64, 1, 0, TUNIC_S, 'scale');
  paintSurfaceBox(torso, -1, 1, 56, 60, 1, 1, JADE, 'emissive');
  // Bamboo insect-scroll vial at skinny hip
  torso.fillBox(-8, 36, -1, -5, 43, 2, BAMBOO, 'scale');

  // Sculpted beetle-shell shoulder pauldrons anchored onto narrow shoulders
  for (const side of [-1, 1] as const) {
    torso.fillEllipsoid(side * 7.6, 65, 0, 3.0, 2.5, 4.6, CHITIN, 'scale');
    torso.fillEllipsoid(side * 7.6, 67, 0, 2.2, 1.3, 3.6, TUNIC_L, 'scale');
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'shaggySpikes',
    hatFit: 'circlet',
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    lipColor: 0x452d22,
    lipHighlight: 0x5c3e30,
    hairDeep: 0x161a14,
    hairMid: 0x232920,
    hairHigh: 0x333b2e,
    sclera: 0xd9ffeb,
    irisDeep: 0x1da863,
    irisBright: JADE,
    facePaintColor: TUNIC_L,
    facePaintFinish: 'scale',
    longHairCascade: true,
    hornedBand: {
      band: 0x242b23,
      horn: CHITIN,
      tip: JADE,
    },
  });

  const leftArm = sculptWeaverArm(1, {
    upperColor: TUNIC,
    upperShade: TUNIC_S,
    upperLight: TUNIC_L,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    cuffColor: 0x453928,
    cuffFinish: 'scale',
    sleeveEndY: -15,
    armThick: 0.74,
    pose: 'relaxed',
  });

  // Right arm gripping vertical bamboo insect containment tube with glowing emerald seal
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: TUNIC,
      upperShade: TUNIC_S,
      upperLight: TUNIC_L,
      skinBase: ASH,
      skinLight: ASH_L,
      skinShade: ASH_S,
      cuffColor: 0x453928,
      cuffFinish: 'scale',
      sleeveEndY: -15,
      armThick: 0.74,
      pose: 'raiseStaff',
    },
    (grid, [hx, hy, hz]) => {
      // Slim bamboo insect containment canister held cleanly in clasped fingers
      grid.fillTaperedSegment(
        hx,
        hy - 7,
        hz - 1,
        hx,
        hy + 9,
        hz + 4,
        1.55,
        1.55,
        1.55,
        1.65,
        1.65,
        1.65,
        (_x, y) => (Math.abs(y - (hy + 3)) < 1.4 || Math.abs(y - (hy - 3)) < 1.4 ? CHITIN : BAMBOO),
        'scale',
        0.5
      );
      // Visible fingers & thumb clasping the bamboo grip outside the canister
      grid.fillBox(hx - 2, hy - 1, hz - 1, hx + 2, hy + 1, hz + 1, ASH, 'fin');
      grid.fillBox(hx + 1, hy, hz + 1, hx + 2, hy + 1, hz + 3, ASH_L, 'fin');
      grid.fillBox(hx - 2, hy + 9, hz + 2, hx + 2, hy + 11, hz + 6, 0x3b2d1d, 'scale');
      grid.fillBox(hx - 1, hy + 11, hz + 3, hx + 1, hy + 13, hz + 5, 0x54e8a8, 'emissive');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: 0x242b23,
    pantsLight: TUNIC,
    pantsShade: 0x181c17,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    shoeColor: 0x191a16,
    shoeLight: TUNIC_L,
    soleColor: 0x10120e,
    trimColor: TUNIC_L,
    pantsEndY: -26,
    thighThick: 0.78,
    calfThick: 0.74,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: 0x242b23,
    pantsLight: TUNIC,
    pantsShade: 0x181c17,
    skinBase: ASH,
    skinLight: ASH_L,
    skinShade: ASH_S,
    shoeColor: 0x191a16,
    shoeLight: TUNIC_L,
    soleColor: 0x10120e,
    trimColor: TUNIC_L,
    pantsEndY: -26,
    thighThick: 0.78,
    calfThick: 0.74,
  });

  // 3 sculpted chitinous beetles with glowing emerald & amber spread wings in orbit
  const aura = new VoxelSculptGrid();
  for (const [bx, by, bz, wingCol] of [
    [13, 3, 5, JADE],
    [-13, 7, -5, AMBER],
    [4, 11, -13, 0x54e8a8],
  ] as const) {
    aura.fillBox(bx - 1, by - 1, bz - 1, bx + 1, by, bz + 1, 0x24211a, 'scale');
    aura.fillBox(bx - 3, by + 1, bz, bx - 1, by + 1, bz + 1, wingCol, 'emissive');
    aura.fillBox(bx + 1, by + 1, bz, bx + 3, by + 1, bz + 1, wingCol, 'emissive');
  }

  return {
    definition: {
      id: 'mambabarang',
      name: 'Mambabarang',
      subtitle: 'Insect Summoner',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'skinny',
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
      emissiveColor: AMBER,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 58, 0],
      leftArmBaseRot: [-0.24, 0, 0.14],
      rightArmBaseRot: [-0.34, -0.34, 0.18],
      animatedProps: [
        {
          attach: 'rightHand',
          kind: 'swarmBeetles',
          localVoxels: [-1, -1.8, 14],
          scale: 0.76,
          primaryColor: JADE,
          secondaryColor: AMBER,
        },
      ],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        aura,
      },
    },
  };
}
