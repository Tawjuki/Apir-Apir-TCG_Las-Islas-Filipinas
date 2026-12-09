import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { MythicFinish } from '../../mythics/shared';
import type { UnitModelEntry } from '../types';
import {
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptButterflyWingGrid,
  sculptFableLeg,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
} from '../weaverSculpt';

const PALE = 0xd8e2e6;
const PALE_L = 0xe8f0f2;
const PALE_S = 0xb0bfc4;
const DIWATA_SKIN = 0xd8a882;
const DIWATA_SKIN_L = 0xe8bc98;
const DIWATA_SKIN_S = 0xb8845e;

export function buildDiwataEntry(): UnitModelEntry {
  const U = 0.041;
  const shoulderX = 8.8;
  const shoulderY = 63;
  const headY = 69;

  const IVORY = 0xe6e8e1;
  const IVORY_L = 0xf2eee2;
  const IVORY_S = 0xd9e0d8;
  const TEAL = 0x1e6b60;
  const EMERALD = 0x3b9666;
  const EMERALD_B = 0x6ce0a8;
  const GOLD = 0xd9ad42;

  // Sculpted slender hourglass Diwata lotus gown tapering into luminous emerald spirit hem (y = 3..70)
  const torso = new VoxelSculptGrid();
  for (let y = 3; y <= 70; y++) {
    let rx: number;
    let rz: number;
    if (y < 14) {
      // Tapered ethereal lower gown flowing down to luminous tip
      const u = (y - 3) / 11;
      rx = 3.6 + u * 4.6;
      rz = 2.8 + u * 3.2;
    } else if (y < 42) {
      // Flowing lotus-petal skirt tapering inward to slender waist
      const u = (y - 14) / 28;
      rx = 8.2 - u * 2.8;
      rz = 6.0 - u * 2.0;
    } else {
      const t = (y - 42) / 28;
      if (t < 0.24) {
        rx = 5.4 - (t / 0.24) * 0.3;
        rz = 4.0 - (t / 0.24) * 0.2;
      } else if (t < 0.78) {
        const u = (t - 0.24) / 0.54;
        rx = 5.1 + u * 3.3;
        rz = 3.8 + Math.sin(u * Math.PI) * 1.4;
      } else {
        const u = (t - 0.78) / 0.22;
        rx = 8.4 - u * 4.4;
        rz = 4.6 - u * 1.6;
      }
    }

    const maxXi = Math.ceil(rx);
    const maxZi = Math.ceil(rz);
    for (let x = -maxXi; x <= maxXi; x++) {
      for (let z = -maxZi; z <= maxZi; z++) {
        const groove = y >= 54 && y <= 63 && z > 0 && Math.abs(x) <= 1 ? 0.9 : 1.0;
        if ((x / rx) ** 2 + (z / (rz * groove)) ** 2 > 1.0) continue;

        let color = IVORY;
        let finish: MythicFinish = 'scale';

        if (y >= 67) {
          color = z > 0 ? DIWATA_SKIN_L : DIWATA_SKIN;
          finish = 'fin';
        } else if (y <= 7) {
          color = EMERALD_B;
          finish = 'emissive';
        } else if (y <= 17) {
          color = Math.abs(x) >= 3 && z > 1 ? GOLD : TEAL;
          finish = color === GOLD ? 'brass' : 'scale';
        } else if (y >= 41 && y <= 45) {
          // Golden sash belt + glowing center emerald
          if (z > 3 && Math.abs(x) <= 1) {
            color = EMERALD_B;
            finish = 'emissive';
          } else {
            color = GOLD;
            finish = 'brass';
          }
        } else if (y < 41) {
          // Layered ivory & emerald lotus skirt pleats + back ribbon
          if (z > 3 && Math.abs(x) <= 1) {
            color = EMERALD;
          } else if (z < -3 && Math.abs(x) <= 2) {
            color = EMERALD;
          } else if (Math.abs(x) >= rx - 1.2) {
            color = EMERALD;
          } else {
            color = z > 2 ? IVORY_L : IVORY_S;
          }
        } else {
          // Upper bodice with golden filigree chest collar
          if (y >= 58 && z > 2 && Math.abs(x) <= 4) {
            color = GOLD;
            finish = 'brass';
          } else if (y >= 63 && z > 2) {
            color = DIWATA_SKIN_L;
            finish = 'fin';
          } else {
            color = z > 2 ? IVORY_L : IVORY;
          }
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }
  // Golden shoulder epaulets & flowing emerald back sash ribbons
  for (const side of [-1, 1] as const) {
    torso.fillEllipsoid(side * 7.2, 64, 0, 2.3, 1.4, 3.4, GOLD, 'brass');
    torso.fillTaperedSegment(side * 2, 42, -3.5, side * 3.2, 22, -5.5, 1.2, 1.0, 0.7, 0.8, 0.8, 0.5, EMERALD, 'scale', 0.4);
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'softRound',
    hairStyle: 'royalCurledWaves',
    hatFit: 'circlet',
    skinBase: DIWATA_SKIN,
    skinLight: DIWATA_SKIN_L,
    skinShade: DIWATA_SKIN_S,
    skinBlush: 0xe39b86,
    lipColor: 0xa84b52,
    lipHighlight: 0xc2636b,
    hairDeep: 0x1c1714,
    hairMid: 0x2b221d,
    hairHigh: 0x3b2f28,
    irisDeep: 0x168a82,
    irisBright: EMERALD_B,
    pointedEars: true,
    longHairCascade: true,
    diwataCrown: {
      gold: GOLD,
      gem: EMERALD_B,
      petal: IVORY_L,
      earring: GOLD,
    },
  });

  // Left arm with emerald ribbon trim & golden bracelet
  const leftArm = sculptWeaverArm(1, {
    upperColor: IVORY,
    upperShade: IVORY_S,
    upperLight: IVORY_L,
    skinBase: DIWATA_SKIN,
    skinLight: DIWATA_SKIN_L,
    skinShade: DIWATA_SKIN_S,
    cuffColor: GOLD,
    cuffFinish: 'brass',
    sleeveEndY: -10,
    armThick: 0.78,
    pose: 'relaxed',
  });

  // Right arm cradling luminous floating emerald spirit orb ringed in filigree gold
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: IVORY,
      upperShade: IVORY_S,
      upperLight: IVORY_L,
      skinBase: DIWATA_SKIN,
      skinLight: DIWATA_SKIN_L,
      skinShade: DIWATA_SKIN_S,
      cuffColor: GOLD,
      cuffFinish: 'brass',
      sleeveEndY: -10,
      armThick: 0.78,
      pose: 'cradle',
    },
    (grid, [hx, hy, hz]) => {
      // Gold filigree cradle on palm; animated multi-part spirit orb orbits cleanly above
      grid.fillBox(hx - 1, hy + 1, hz, hx + 2, hy + 3, hz + 3, GOLD, 'brass');
    }
  );

  const leftWing = sculptButterflyWingGrid(1, {
    gold: GOLD,
    emerald: EMERALD,
    emeraldBright: EMERALD_B,
    tealDeep: TEAL,
    ivory: IVORY_L,
  });
  const rightWing = sculptButterflyWingGrid(-1, {
    gold: GOLD,
    emerald: EMERALD,
    emeraldBright: EMERALD_B,
    tealDeep: TEAL,
    ivory: IVORY_L,
  });

  // 4 balanced sculpted emerald & gold spirit butterfly wisps
  const aura = new VoxelSculptGrid();
  for (const [ax, ay, az, col, fin] of [
    [15, 2, 7, EMERALD_B, 'emissive'],
    [-15, 6, 7, GOLD, 'brass'],
    [13, -4, -9, EMERALD_B, 'emissive'],
    [-13, 8, -9, IVORY_L, 'emissive'],
  ] as const) {
    aura.fillBox(ax, ay, az - 1, ax, ay, az + 1, GOLD, 'brass');
    aura.set(ax - 1, ay + 1, az, col, fin);
    aura.set(ax + 1, ay + 1, az, col, fin);
    aura.set(ax - 2, ay + 1, az + 1, col, fin);
    aura.set(ax + 2, ay + 1, az + 1, col, fin);
  }

  return {
    definition: {
      id: 'diwata',
      name: 'Diwata',
      subtitle: 'Forest Spirit Goddess',
      unitClass: 'weavers',
      rigArchetype: 'hover',
      bodyArchetype: 'hover',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 3.9,
    },
    blueprint: {
      voxelScale: U,
      legHipY: 36,
      legX: 4.0,
      shoulderX,
      shoulderY,
      headY,
      wingPos: [3.8, 56, -4.5],
      hoverBaseY: 0.55,
      emissiveColor: 0x45c994,
      emissiveIntensity: 0.72,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 50, 0],
      leftArmBaseRot: [-0.22, 0, 0.14],
      rightArmBaseRot: [-0.32, 0.12, -0.22],
      animatedProps: [
        {
          attach: 'rightHand',
          kind: 'spiritOrb',
          localVoxels: [3, -7.2, 13],
          scale: 0.74,
          primaryColor: EMERALD_B,
          secondaryColor: 0xa8ffda,
          accentColor: GOLD,
        },
      ],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftWing,
        rightWing,
        aura,
      },
    },
  };
}

export function buildEngkantoEntry(): UnitModelEntry {
  const U = 0.0475;
  const legHipY = 36;
  const legX = 4.1;
  const shoulderX = 8.8;
  const shoulderY = 64;
  const headY = 70;

  const TUNIC = 0x275742;
  const TUNIC_L = 0x367358;
  const TUNIC_S = 0x1b4032;
  const CAPE = 0x163328;
  const GOLD = 0xebc254;
  const GEM = 0x7ef5c4;

  const torso = sculptWeaverTorsoBase({
    lowerColor: TUNIC_S,
    lowerLight: TUNIC,
    lowerShade: CAPE,
    upperColor: TUNIC,
    upperLight: TUNIC_L,
    upperShade: TUNIC_S,
    beltColor: GOLD,
    buckleColor: GEM,
    skinBase: PALE,
    skinLight: PALE_L,
    collarColor: GOLD,
    gender: 'male',
    bodyBuild: 'slender',
    hemY: 28,
    coatSkirtStyle: 'splitTunic',
  });

  // Royal golden chest filigree & glowing emerald gem snapped to tall slender torso
  paintSurfaceBox(torso, -2, 2, 47, 66, 1, 0, GOLD, 'brass');
  paintSurfaceBox(torso, -1, 1, 41, 44, 1, 1, GEM, 'emissive');
  paintSurfaceBox(torso, -5, 5, 58, 60, 1, 0, GOLD, 'brass');

  // High-collared dark forest velvet cape draping cleanly back behind swinging legs
  const capeAnchorZ = getSurfaceZ(torso, 0, 64, -1) ?? -4;
  for (let y = 24; y <= 67; y++) {
    const t = (67 - y) / 43;
    const hw = Math.round(6 + t * 2.5);
    const cz = Math.round(capeAnchorZ - 2 - t * 6.5);
    torso.fillBox(
      -hw,
      y,
      cz - 1,
      hw,
      y,
      y >= 64 ? capeAnchorZ : cz,
      y >= 64 ? GOLD : CAPE,
      y >= 64 ? 'brass' : 'scale'
    );
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleLean',
    hairStyle: 'elvenSilkenLocks',
    hatFit: 'none',
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    lipColor: 0x8fa8ad,
    lipHighlight: 0xaac0c4,
    hairDeep: 0x8f6b24,
    hairMid: 0xe3ba52,
    hairHigh: 0xf2d179,
    sclera: 0xf2ffff,
    irisDeep: 0x1bb8ae,
    irisBright: 0x3bf0e4,
    pointedEars: true,
    engkantoCirclet: {
      gold: GOLD,
      gem: 0x3b8c5e,
    },
  });

  const leftArm = sculptWeaverArm(1, {
    upperColor: TUNIC,
    upperShade: TUNIC_S,
    upperLight: TUNIC_L,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    cuffColor: GOLD,
    cuffFinish: 'brass',
    sleeveEndY: -15,
    armThick: 0.78,
    pose: 'relaxed',
  });

  // Right arm holding tall ornate golden Crystal Halberd/Spear
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: TUNIC,
      upperShade: TUNIC_S,
      upperLight: TUNIC_L,
      skinBase: PALE,
      skinLight: PALE_L,
      skinShade: PALE_S,
      cuffColor: GOLD,
      cuffFinish: 'brass',
      sleeveEndY: -15,
      armThick: 0.78,
      pose: 'raiseStaff',
    },
    (grid, [hx, hy, hz]) => {
      // Graceful collinear golden spear shaft passing cleanly through hand [hx, hy, hz]
      const bot = { x: hx + 1.8, y: hy - 16.5, z: hz - 2.3 };
      const top = { x: hx - 3.6, y: hy + 19.0, z: hz + 2.8 };
      grid.fillTaperedSegment(
        bot.x,
        bot.y,
        bot.z,
        top.x,
        top.y,
        top.z,
        0.85,
        0.85,
        0.85,
        0.85,
        0.85,
        0.85,
        (_x, _y, _z, u) => (u > 0.42 && u < 0.56 ? 0xc29238 : GOLD),
        'brass',
        0.45
      );
      // Tapered golden butt finial & emerald bead
      grid.fillTaperedSegment(
        bot.x,
        bot.y,
        bot.z,
        bot.x + 0.25,
        bot.y - 3.5,
        bot.z - 0.3,
        1.05,
        0.9,
        1.05,
        0.45,
        0.55,
        0.45,
        (_x, y) => (y < bot.y - 2.1 ? GEM : GOLD),
        (_x, y) => (y < bot.y - 2.1 ? 'emissive' : 'brass'),
        0.45
      );
      // Sculpted curved golden crescent cross-guard wings
      grid.fillEllipsoid(top.x, top.y, top.z, 1.55, 0.95, 1.25, GOLD, 'brass');
      for (const wSide of [-1, 1] as const) {
        grid.fillSpline(
          [
            { x: top.x + wSide * 1.0, y: top.y - 0.1, z: top.z, rx: 0.75, ry: 0.7, rz: 0.75 },
            { x: top.x + wSide * 2.5, y: top.y + 0.8, z: top.z + 0.1, rx: 0.6, ry: 0.6, rz: 0.6 },
            { x: top.x + wSide * 3.7, y: top.y + 2.1, z: top.z + 0.2, rx: 0.42, ry: 0.45, rz: 0.42 },
          ],
          GOLD,
          'brass',
          6
        );
      }
      // Sleek faceted mint-emerald crystal spearhead aligned cleanly on shaft axis
      grid.fillSpline(
        [
          { x: top.x, y: top.y + 0.6, z: top.z + 0.05, rx: 1.35, ry: 1.0, rz: 0.95 },
          { x: top.x - 0.2, y: top.y + 3.8, z: top.z + 0.2, rx: 1.85, ry: 1.3, rz: 1.05 },
          { x: top.x - 0.5, y: top.y + 7.5, z: top.z + 0.4, rx: 1.15, ry: 1.1, rz: 0.75 },
          { x: top.x - 0.8, y: top.y + 11.2, z: top.z + 0.6, rx: 0.45, ry: 0.85, rz: 0.45 },
        ],
        (_x, y) => (y < top.y + 2.2 ? GOLD : GEM),
        (_x, y) => (y < top.y + 2.2 ? 'brass' : 'emissive'),
        10
      );
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: TUNIC_S,
    pantsLight: TUNIC,
    pantsShade: CAPE,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    shoeColor: 0x242e2c,
    shoeLight: GOLD,
    soleColor: 0x151c1b,
    trimColor: GOLD,
    pantsEndY: -26,
    thighThick: 0.84,
    calfThick: 0.78,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: TUNIC_S,
    pantsLight: TUNIC,
    pantsShade: CAPE,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    shoeColor: 0x242e2c,
    shoeLight: GOLD,
    soleColor: 0x151c1b,
    trimColor: GOLD,
    pantsEndY: -26,
    thighThick: 0.84,
    calfThick: 0.78,
  });

  return {
    definition: {
      id: 'engkanto',
      name: 'Engkanto',
      subtitle: 'Noble Forest Spirit',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'agile',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 4.24,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: GEM,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.15, 0, 0.1],
      rightArmBaseRot: [-0.04, -0.32, -0.18],
      walkLegAmp: 0.42,
      animatedProps: [
        {
          attach: 'rightHand',
          kind: 'crystalMotes',
          localVoxels: [-4.9, 8.5, 13.2],
          scale: 0.78,
          primaryColor: GEM,
          secondaryColor: GOLD,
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

export function buildTamawoEntry(): UnitModelEntry {
  const U = 0.044;
  const legHipY = 36;
  const legX = 4.9;
  const shoulderX = 12.2;
  const shoulderY = 64;
  const headY = 70;

  const ROBE = 0x3b5c42;
  const ROBE_L = 0x4c7856;
  const ROBE_S = 0x2e4733;
  const BARK = 0x523c2c;
  const MOSS = 0x4c8544;
  const GOLD = 0xd9b85b;
  const GEM = 0x7ef5a8;

  const torso = sculptWeaverTorsoBase({
    lowerColor: ROBE_S,
    lowerLight: ROBE,
    lowerShade: 0x1f3323,
    upperColor: ROBE,
    upperLight: ROBE_L,
    upperShade: ROBE_S,
    beltColor: GOLD,
    buckleColor: GEM,
    skinBase: PALE,
    skinLight: PALE_L,
    collarColor: GOLD,
    gender: 'male',
    bodyBuild: 'muscular',
    hemY: 26,
    coatSkirtStyle: 'splitTunic',
  });

  // Golden noble breastplate placket + flanking wooden bark panels + glowing mint core
  paintSurfaceBox(torso, -3, 3, 47, 66, 1, 0, GOLD, 'brass');
  paintSurfaceBox(torso, -7, -4, 51, 62, 1, 0, BARK, 'scale');
  paintSurfaceBox(torso, 4, 7, 51, 62, 1, 0, BARK, 'scale');
  paintSurfaceBox(torso, -1, 1, 41, 44, 1, 1, GEM, 'emissive');
  paintSurfaceBox(torso, -1, 1, 56, 60, 1, 1, GEM, 'emissive');

  // Gnarled wooden bark & vibrant moss shoulder pauldrons anchored onto broad muscular shoulders
  for (const side of [-1, 1] as const) {
    torso.fillEllipsoid(side * 10.8, 65, 0, 4.0, 2.9, 5.0, BARK, 'scale');
    torso.fillEllipsoid(side * 11.4, 67.5, 0, 2.6, 1.5, 3.4, MOSS, 'scale');
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'wildForestMane',
    hatFit: 'circlet',
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    lipColor: 0x5c7378,
    lipHighlight: 0x769196,
    hairDeep: 0x243627,
    hairMid: 0x334736,
    hairHigh: 0x455e49,
    sclera: 0xffffff,
    irisDeep: 0x26b893,
    irisBright: 0x52f2c8,
    longHairCascade: true,
    tamawoAntlers: {
      bark: BARK,
      moss: MOSS,
      bud: GEM,
    },
  });

  const decorateTamawoArm = (arm: VoxelSculptGrid, side: -1 | 1) => {
    // Rugged bark forearm bracer + inlaid glowing emerald sap channel (y = -18..-15 -> forearm)
    for (let y = -18; y <= -15; y++) {
      for (let z = -1; z <= 4; z++) {
        arm.set(side * 2, y, z, BARK, 'scale');
        if (Math.abs(z) <= 2) {
          arm.set(side * 3, y, z, z === 0 || z === 1 ? GEM : BARK, z === 0 || z === 1 ? 'emissive' : 'scale');
        }
      }
    }
    // Swept thorny vine tendrils along outer rear forearm (clear of torso & wrist cut y = -19)
    arm.fillBox(side * 3, -17, -3, side * 4, -15, -1, MOSS, 'scale');
    arm.set(side * 4, -15, -4, GEM, 'emissive');
    // Glowing emerald sap knuckles & bark thorn-claws on palm (y = -23..-20 -> hand)
    const hx = Math.round(side * 0.8);
    arm.fillBox(hx - 1, -23, 3, hx + 1, -21, 5, GEM, 'emissive');
    arm.fillBox(hx + side * 1, -22, 1, hx + side * 2, -21, 4, BARK, 'scale');
    arm.set(hx + side * 2, -23, 5, MOSS, 'scale');
  };

  const leftArm = sculptWeaverArm(1, {
    upperColor: ROBE,
    upperShade: ROBE_S,
    upperLight: ROBE_L,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    cuffColor: BARK,
    cuffFinish: 'scale',
    sleeveEndY: -15,
    armThick: 1.16,
    pose: 'relaxed',
  });
  decorateTamawoArm(leftArm, 1);

  const rightArm = sculptWeaverArm(-1, {
    upperColor: ROBE,
    upperShade: ROBE_S,
    upperLight: ROBE_L,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    cuffColor: BARK,
    cuffFinish: 'scale',
    sleeveEndY: -15,
    armThick: 1.16,
    pose: 'relaxed',
  });
  decorateTamawoArm(rightArm, -1);

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: ROBE_S,
    pantsLight: ROBE,
    pantsShade: 0x1f3323,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    shoeColor: 0x38281c,
    shoeLight: BARK,
    soleColor: 0x241911,
    trimColor: GOLD,
    pantsEndY: -26,
    thighThick: 1.12,
    calfThick: 1.04,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: ROBE_S,
    pantsLight: ROBE,
    pantsShade: 0x1f3323,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    shoeColor: 0x38281c,
    shoeLight: BARK,
    soleColor: 0x241911,
    trimColor: GOLD,
    pantsEndY: -26,
    thighThick: 1.12,
    calfThick: 1.04,
  });

  // Sculpted diamond canopy spirit wisps
  const aura = new VoxelSculptGrid();
  for (const [ax, ay, az, col, fin] of [
    [15, 0, 5, GEM, 'emissive'],
    [-15, 4, -5, GOLD, 'brass'],
    [0, 10, -15, GEM, 'emissive'],
  ] as const) {
    aura.set(ax, ay, az, col, fin);
    aura.set(ax, ay + 1, az, col, fin);
    aura.set(ax, ay - 1, az, col, fin);
    aura.set(ax + 1, ay, az, col, fin);
    aura.set(ax - 1, ay, az, col, fin);
  }

  return {
    definition: {
      id: 'tamawo',
      name: 'Tamawo',
      subtitle: 'Visayan Tree-Spirit',
      unitClass: 'weavers',
      rigArchetype: 'biped',
      bodyArchetype: 'sage',
      bodyBuild: 'muscular',
      voxelScale: U,
      targetHeight: 3.95,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: GEM,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 56, 0],
      leftArmBaseRot: [-0.22, 0, 0.12],
      rightArmBaseRot: [-0.36, 0, -0.12],
      animatedProps: [
        {
          attach: 'torso',
          kind: 'forestLeaves',
          localVoxels: [0, 52, 0],
          scale: 1.0,
          primaryColor: GEM,
          secondaryColor: GOLD,
          accentColor: MOSS,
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
