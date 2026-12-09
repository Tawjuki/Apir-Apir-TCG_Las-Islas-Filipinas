import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  MAKER_SKIN,
  buildWeaverHumanoidHead,
  getSurfaceZ,
  sculptBruteSculptArm,
  sculptColossusBarrelTorso,
  sculptFableLeg,
  sculptWeaverArm,
} from '../makerFrontierSculpt';

export function buildDuwendeEntry(): UnitModelEntry {
  // Diminutive Earth Dwarf (< 2.5u targetHeight ~1.9u)
  const U = 0.031;
  const legHipY = 20;
  const legX = 4.6;
  const shoulderX = 9.2;
  const shoulderY = 38;
  const headY = 42;

  const TUNIC = 0x4b7336;
  const TUNIC_L = 0x5c8a43;
  const TUNIC_S = 0x3b5c2a;
  const BELT = 0x5c361d;
  const BRASS = 0xf0c96e;
  const CAP = 0xc9352b;
  const CAP_S = 0x991f19;
  const CREAM = 0xf7eed7;
  const BEARD = 0xede6d5;

  // Squat potbelly forest-green dwarf tunic torso (y = 19..43)
  const torso = new VoxelSculptGrid();
  for (let y = 19; y <= 43; y++) {
    const t = (y - 19) / 24;
    const rx = t < 0.45 ? 9.8 + Math.sin(t * Math.PI) * 1.4 : 10.6 - ((t - 0.45) / 0.55) * 4.8;
    const rzFront = t < 0.48 ? 7.6 + Math.sin(t * Math.PI) * 1.6 : 8.4 - ((t - 0.48) / 0.52) * 3.6;
    const rzBack = t < 0.48 ? 6.2 + Math.sin(t * Math.PI) * 0.6 : 6.4 - ((t - 0.48) / 0.52) * 2.4;

    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rzBack); z <= Math.ceil(rzFront); z++) {
        const rz = z >= 0 ? rzFront : rzBack;
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = TUNIC;
        let finish: 'scale' | 'brass' = 'scale';

        if (y <= 21) {
          color = TUNIC_S;
        } else if (y >= 24 && y <= 27) {
          if (z > rzFront - 2.6 && Math.abs(x) <= 2) {
            color = BRASS;
            finish = 'brass';
          } else {
            color = BELT;
          }
        } else if (z > rzFront - 2.4 && Math.abs(x) <= 2 && y >= 29 && y <= 37) {
          color = y % 4 === 0 ? BRASS : TUNIC_L;
          if (y % 4 === 0) finish = 'brass';
        } else if (z > 2) {
          color = TUNIC_L;
        } else if (z < -3) {
          color = TUNIC_S;
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }
  // Leather belt coin pouch + rolled expedition backpack & brass buckle on back
  torso.fillBox(-10, 22, -2, -8, 27, 3, 0x734b28, 'scale');
  torso.fillBox(-6, 25, -8, 6, 36, -5, BELT, 'scale');
  torso.fillBox(-7, 36, -9, 7, 39, -5, 0x734b28, 'scale');
  torso.fillBox(-4, 28, -9, 4, 30, -8, 0x8f6622, 'brass');
  // Hip socket clearance so walking dwarf legs never clip tunic hem
  for (let y = 19; y <= 21; y++) {
    for (let x = -11; x <= 11; x++) {
      if (Math.abs(x) < 2) continue;
      for (let z = -8; z <= 9; z++) {
        torso.unset(x, y, z);
      }
    }
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'softRound',
    hairStyle: 'gnomeCurls',
    hatFit: 'wideHat',
    skinBase: MAKER_SKIN.fair.base,
    skinLight: MAKER_SKIN.fair.light,
    skinShade: MAKER_SKIN.fair.shade,
    lipColor: 0x8a4d42,
    lipHighlight: 0xa66458,
    hairDeep: BEARD,
    hairMid: 0xf7f3e8,
    hairHigh: 0xffffff,
    irisDeep: 0x1a110b,
    irisBright: 0x3a281c,
    pointedEars: true,
    elderBeard: true,
    plumpCheeks: true,
  });

  // Spotted red-and-cream toadstool mushroom cap hat (peaks around y = 26 -> total 68*0.031 = 2.10u < 2.5u)
  const capBaseY = 14;
  for (let y = capBaseY; y <= capBaseY + 11; y++) {
    const u = (y - capBaseY) / 11;
    const r = u < 0.25 ? 12.2 : 12.2 * (1 - ((u - 0.25) / 0.75) * 0.85);
    const ceilR = Math.ceil(r);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        const d = Math.hypot(x, z);
        if (d > r) continue;
        if (y === capBaseY) {
          headGrid.set(x, y, z, 0xe3dccd, 'scale'); // pale mushroom gills underneath
        } else if (
          ((Math.abs(x + 4) <= 1 && Math.abs(z - 5) <= 1) ||
            (Math.abs(x - 5) <= 1 && Math.abs(z + 4) <= 1) ||
            (Math.abs(x - 6) <= 1 && Math.abs(z - 2) <= 1) ||
            (Math.abs(x + 5) <= 1 && Math.abs(z + 3) <= 1)) &&
          y >= capBaseY + 3 &&
          y <= capBaseY + 8
        ) {
          headGrid.set(x, y, z, CREAM, 'scale');
        } else {
          headGrid.set(x, y, z, y >= capBaseY + 9 ? CAP_S : CAP, 'scale');
        }
      }
    }
  }
  headGrid.fillBox(-1, capBaseY + 2, 9, 1, capBaseY + 4, 10, BRASS, 'brass');

  // Left arm gripping hooked brass handle & hanging gnome lantern cage
  const leftArm = sculptWeaverArm(
    1,
    {
      upperColor: TUNIC,
      upperShade: TUNIC_S,
      upperLight: TUNIC_L,
      skinBase: MAKER_SKIN.fair.base,
      skinLight: MAKER_SKIN.fair.light,
      skinShade: MAKER_SKIN.fair.shade,
      sleeveEndY: -12,
      armThick: 0.88,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Handle grip inside palm + forward hook arm + drop peg (stays on leftHand)
      grid.fillBox(hx, hy - 1, hz - 1, hx + 1, hy + 1, hz + 3, 0xdca84a, 'brass');
      grid.fillBox(hx + 1, hy - 1, hz + 3, hx + 1, hy, hz + 5, 0xdca84a, 'brass');
      grid.set(hx + 1, hy - 2, hz + 5, BRASS, 'brass');

      // Hanging brass lantern assembly pivoted at ring (hx + 1, hy - 3, hz + 5)
      grid.set(hx + 1, hy - 3, hz + 5, BRASS, 'brass'); // suspension bail ring
      grid.fillBox(hx, hy - 4, hz + 4, hx + 2, hy - 4, hz + 6, 0xdca84a, 'brass');
      grid.fillBox(hx - 1, hy - 5, hz + 3, hx + 3, hy - 5, hz + 7, 0xdca84a, 'brass');
      for (const px of [hx - 1, hx + 3]) {
        for (const pz of [hz + 3, hz + 7]) {
          grid.fillBox(px, hy - 11, pz, px, hy - 6, pz, 0x8f6622, 'brass');
        }
      }
      grid.fillBox(hx - 1, hy - 12, hz + 3, hx + 3, hy - 11, hz + 7, 0x8f6622, 'brass');
      grid.set(hx + 1, hy - 13, hz + 5, 0xdca84a, 'brass'); // bottom finial
    }
  );

  // Right arm gripping realistically proportioned miner's pickaxe
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: TUNIC,
      upperShade: TUNIC_S,
      upperLight: TUNIC_L,
      skinBase: MAKER_SKIN.fair.base,
      skinLight: MAKER_SKIN.fair.light,
      skinShade: MAKER_SKIN.fair.shade,
      sleeveEndY: -12,
      armThick: 0.88,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      grid.fillBox(hx, hy, hz - 5, hx + 1, hy + 1, hz + 15, 0x6b4528, 'scale');
      grid.fillBox(hx - 1, hy - 1, hz - 6, hx + 1, hy + 1, hz - 5, 0xdca84a, 'brass');
      grid.fillTaperedSegment(hx, hy, hz + 15, hx - 7, hy, hz + 12, 1.3, 1.3, 1.3, 0.5, 0.6, 0.5, 0xf5cf76, 'brass', 0.4);
      grid.fillTaperedSegment(hx, hy, hz + 15, hx + 7, hy, hz + 12, 1.3, 1.3, 1.3, 0.5, 0.6, 0.5, 0xf5cf76, 'brass', 0.4);
      grid.fillBox(hx - 1, hy - 2, hz + 14, hx + 1, hy + 2, hz + 17, 0x8f6622, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: 0x3b2c1d,
    pantsLight: 0x4f3b28,
    pantsShade: 0x261c12,
    skinBase: MAKER_SKIN.fair.base,
    skinLight: MAKER_SKIN.fair.light,
    skinShade: MAKER_SKIN.fair.shade,
    shoeColor: BELT,
    shoeLight: 0x734b28,
    soleColor: 0x361e10,
    trimColor: TUNIC,
    pantsEndY: -11,
    thighThick: 1.04,
    calfThick: 1.0,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: 0x3b2c1d,
    pantsLight: 0x4f3b28,
    pantsShade: 0x261c12,
    skinBase: MAKER_SKIN.fair.base,
    skinLight: MAKER_SKIN.fair.light,
    skinShade: MAKER_SKIN.fair.shade,
    shoeColor: BELT,
    shoeLight: 0x734b28,
    soleColor: 0x361e10,
    trimColor: TUNIC,
    pantsEndY: -11,
    thighThick: 1.04,
    calfThick: 1.0,
  });

  const aura = new VoxelSculptGrid();
  for (const [ax, ay, az, col] of [
    [13, 3, 4, 0xffb347],
    [-13, 6, -5, 0xffe484],
    [6, 9, -11, 0xffb347],
    [-7, -2, 11, 0xffe484],
  ] as const) {
    aura.fillBox(ax, ay, az, ax + 1, ay + 1, az + 1, col, 'emissive');
  }

  return {
    definition: {
      id: 'duwende',
      name: 'Duwende',
      subtitle: 'Earth Dwarf',
      unitClass: 'makers',
      rigArchetype: 'beast',
      bodyArchetype: 'sprite',
      bodyBuild: 'chubby',
      voxelScale: U,
      targetHeight: 1.9,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0xff9e2c,
      emissiveIntensity: 0.95,
      strideSpeed: 10.5,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 38, 0],
      leftArmBaseRot: [-0.36, 0, 0.2],
      rightArmBaseRot: [-0.5, -0.2, -0.28],
      walkLegAmp: 0.34,
      animatedProps: [
        {
          attach: 'leftHand',
          kind: 'lanternFlame',
          localVoxels: [2, -30, 8],
          scale: 0.54,
          primaryColor: 0xffd166,
          secondaryColor: 0xff8a1f,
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

export function buildNunoSaPunsoEntry(): UnitModelEntry {
  // Termite Mound Elder Spirit (< 2.5u targetHeight ~1.85u)
  const U = 0.0305;
  const legHipY = 19;
  const legX = 4.6;
  const shoulderX = 9.6;
  const shoulderY = 37;
  const headY = 41;

  const EARTH = 0x614e3a;
  const EARTH_L = 0x755f48;
  const EARTH_D = 0x453526;
  const MOSS = 0x46733b;
  const MOSS_L = 0x568a46;
  const FUNGUS = 0xc47b2b;
  const RUNE = 0xffa62b;
  const BEARD = 0xbec7c2;

  // Terraced earthen termite-mound torso with glowing rune belt & mossy ledges
  const torso = new VoxelSculptGrid();
  for (let y = 18; y <= 42; y++) {
    const t = (y - 18) / 24;
    const rx = 10.4 - t * 4.0 + Math.sin(t * Math.PI * 2) * 0.5;
    const rz = 8.4 - t * 3.0;
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
        let color = EARTH;
        let finish: 'scale' | 'emissive' = 'scale';
        if (y <= 22) {
          color = EARTH_D;
        } else if (y >= 28 && y <= 30) {
          if (Math.abs(z) >= rz - 2.2 && (Math.abs(x) <= 1 || Math.abs(x) === 5)) {
            color = RUNE;
            finish = 'emissive';
          } else {
            color = EARTH_D;
          }
        } else if ((x < -5 && y > 31) || (x > 5 && y < 27)) {
          color = MOSS;
        } else if (z > 4) {
          color = EARTH_L;
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }
  // Moss cluster ledges & shelf fungi on mound back
  torso.fillEllipsoid(-7, 32, -5, 3.0, 2.5, 2.5, MOSS_L, 'scale');
  torso.fillEllipsoid(6, 26, 6, 2.5, 2.2, 2.0, MOSS, 'scale');
  torso.fillEllipsoid(5, 31, -7, 2.4, 1.4, 1.6, FUNGUS, 'scale');
  // Hip socket clearance so mound spirit legs never clip lower mound
  for (let y = 18; y <= 20; y++) {
    for (let x = -11; x <= 11; x++) {
      if (Math.abs(x) < 2) continue;
      for (let z = -9; z <= 9; z++) {
        torso.unset(x, y, z);
      }
    }
  }

  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildWeaverHumanoidHead({
    archetype: 'softRound',
    hairStyle: 'mossyWisps',
    hatFit: 'wideHat',
    skinBase: 0x8a745c,
    skinLight: 0x9c866d,
    skinShade: 0x6e5a45,
    lipColor: 0x4a3b2c,
    lipHighlight: 0x66523e,
    hairDeep: BEARD,
    hairMid: 0xcbd4cf,
    hairHigh: 0xd9e0dc,
    sclera: 0xffd166,
    pupil: 0xfff8dc,
    irisDeep: 0xffa62b,
    irisBright: 0xfff3c4,
    pointedEars: true,
    elderBeard: true,
  });

  // Terraced mossy termite-mound hat crowned with shelf fungi & glowing rune sigil
  const hatY = 14;
  for (let y = hatY; y <= hatY + 11; y++) {
    const u = (y - hatY) / 11;
    const r = 11.4 * (1 - u * 0.78);
    const ceilR = Math.ceil(r);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        if (Math.hypot(x, z) <= r) {
          const isMossTier = y >= hatY + 4 && y <= hatY + 8;
          headGrid.set(x, y, z, isMossTier ? MOSS : y > hatY + 8 ? MOSS_L : 0x6b5640, 'scale');
        }
      }
    }
  }
  headGrid.fillBox(-1, hatY + 1, 9, 1, hatY + 3, 10, RUNE, 'emissive');
  headGrid.fillEllipsoid(-6, hatY + 5, 4, 2.2, 1.2, 2.0, FUNGUS, 'scale');
  headGrid.fillEllipsoid(6, hatY + 4, -4, 2.0, 1.2, 2.0, 0xd99e38, 'scale');
  headGrid.fillEllipsoid(0, hatY + 11, 0, 2.2, 1.2, 2.2, FUNGUS, 'scale');

  const leftArm = sculptWeaverArm(1, {
    upperColor: EARTH,
    upperShade: EARTH_D,
    upperLight: EARTH_L,
    skinBase: 0x8a745c,
    skinLight: 0x9c866d,
    skinShade: 0x6e5a45,
    cuffColor: MOSS,
    cuffFinish: 'scale',
    sleeveEndY: -12,
    armThick: 0.9,
    pose: 'relaxed',
  });

  // Right arm gripping gnarled earthen staff crowned with glowing amber crystal
  const rightArm = sculptWeaverArm(
    -1,
    {
      upperColor: EARTH,
      upperShade: EARTH_D,
      upperLight: EARTH_L,
      skinBase: 0x8a745c,
      skinLight: 0x9c866d,
      skinShade: 0x6e5a45,
      cuffColor: MOSS,
      cuffFinish: 'scale',
      sleeveEndY: -12,
      armThick: 0.9,
      pose: 'holdSide',
    },
    (grid, [hx, hy, hz]) => {
      // Subtle gnarled earthen root shaft with moss grip wrap
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 12, rx: 0.7, ry: 0.7, rz: 0.7 },
          { x: hx - 0.3, y: hy + 0.2, z: hz - 5, rx: 0.9, ry: 0.9, rz: 0.9 },
          { x: hx, y: hy, z: hz + 3, rx: 0.95, ry: 0.95, rz: 0.95 },
          { x: hx + 0.4, y: hy - 0.2, z: hz + 11, rx: 1.0, ry: 1.0, rz: 1.0 },
          { x: hx, y: hy, z: hz + 16.5, rx: 1.1, ry: 1.1, rz: 1.1 },
        ],
        (_x, _y, z) => (z >= hz - 2 && z <= hz + 3 ? MOSS_L : z > hz + 11 ? 0x5c3d22 : 0x452d19),
        'scale',
        36
      );
      // Organic curved wooden root-tendrils cradling a sculpted glowing amber earth-crystal
      for (const side of [-1, 1] as const) {
        grid.fillSpline(
          [
            { x: hx + side * 0.5, y: hy, z: hz + 15.5, rx: 0.8, ry: 0.8, rz: 0.8 },
            { x: hx + side * 2.5, y: hy, z: hz + 18.2, rx: 0.7, ry: 0.7, rz: 0.7 },
            { x: hx + side * 2.2, y: hy, z: hz + 21.8, rx: 0.5, ry: 0.5, rz: 0.5 },
          ],
          0x452d19,
          'scale',
          8
        );
      }
      grid.fillTaperedSegment(
        hx,
        hy,
        hz + 16.5,
        hx,
        hy,
        hz + 23.5,
        1.5,
        1.5,
        1.5,
        0.55,
        0.55,
        0.75,
        (_x, _y, z) => (z > hz + 20 ? 0xffe082 : 0xffc44d),
        'emissive',
        0.4
      );
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: EARTH_D,
    pantsLight: EARTH,
    pantsShade: 0x382c20,
    skinBase: 0x8a745c,
    skinLight: 0x9c866d,
    skinShade: 0x6e5a45,
    shoeColor: 0x382c20,
    shoeLight: 0x4d3d2d,
    soleColor: 0x261d14,
    trimColor: MOSS,
    pantsEndY: -11,
    thighThick: 1.02,
    calfThick: 0.98,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: EARTH_D,
    pantsLight: EARTH,
    pantsShade: 0x382c20,
    skinBase: 0x8a745c,
    skinLight: 0x9c866d,
    skinShade: 0x6e5a45,
    shoeColor: 0x382c20,
    shoeLight: 0x4d3d2d,
    soleColor: 0x261d14,
    trimColor: MOSS,
    pantsEndY: -11,
    thighThick: 1.02,
    calfThick: 0.98,
  });

  const aura = new VoxelSculptGrid();
  for (const [ax, ay, az, col] of [
    [13, 2, -4, 0xffc44d],
    [-12, 5, 5, 0x7ef5a8],
    [1, 8, 12, 0xffc44d],
    [-9, -3, -9, 0x7ef5a8],
  ] as const) {
    aura.fillBox(ax, ay, az, ax + 1, ay + 1, az + 1, col, 'emissive');
  }

  return {
    definition: {
      id: 'nuno_sa_punso',
      name: 'Nuno sa Punso',
      subtitle: 'Mound Spirit Elder',
      unitClass: 'makers',
      rigArchetype: 'beast',
      bodyArchetype: 'sprite',
      bodyBuild: 'chubby',
      voxelScale: U,
      targetHeight: 1.78,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0xffa62b,
      emissiveIntensity: 0.95,
      strideSpeed: 7.2,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 37, 0],
      leftArmBaseRot: [-0.25, 0, 0.14],
      rightArmBaseRot: [-1.08, 0, -0.14],
      walkLegAmp: 0.34,
      animatedProps: [
        {
          attach: 'rightHand',
          kind: 'earthRunes',
          localVoxels: [-1, -22, 24.5],
          scale: 0.76,
          primaryColor: 0xffe082,
          secondaryColor: 0x7ef5a8,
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

export function buildSarangayEntry(): UnitModelEntry {
  // Carabao-Headed Bull Giant Colossus (>= 4.7u targetHeight ~5.6u)
  const U = 0.061;
  const legHipY = 34;
  const legX = 7.4;
  const shoulderX = 15.6;
  const shoulderY = 60;
  const headY = 67;

  const HIDE = 0x2b2e36;
  const HIDE_L = 0x3b3f4a;
  const HIDE_D = 0x1d1f24;
  const STEEL = 0x454a54;
  const STEEL_L = 0x727c8c;
  const STEEL_E = 0xc2ccd6;
  const BRASS = 0xdca84a;
  const BRASS_L = 0xf5cf76;
  const LEATHER = 0x593a22;
  const BONE = 0xe6d7b8;

  const torso = sculptColossusBarrelTorso({
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    loinColor: 0x3b2c1e,
    beltColor: LEATHER,
    buckleColor: BRASS,
    skinFinish: 'scale',
    shape: 'vTaper',
  });

  // Steel war-loin apron + brass sun crest + heavy leather shoulder bandolier straps flush on V-taper chest
  const apronZ = getSurfaceZ(torso, 0, 34, 1) ?? 8;
  torso.fillBox(-4, 28, apronZ - 1, 4, 36, apronZ + 1, STEEL, 'brass');
  torso.fillBox(-2, 30, apronZ, 2, 34, apronZ + 2, BRASS, 'brass');
  for (const side of [-1, 1] as const) {
    const fz55 = getSurfaceZ(torso, side * 6, 55, 1) ?? 9;
    const fz42 = getSurfaceZ(torso, side * 2, 42, 1) ?? 8;
    torso.fillSpline(
      [
        { x: side * 8, y: 65, z: -5, rx: 1.9, ry: 1.3, rz: 1.9 },
        { x: side * 6, y: 55, z: fz55 + 0.3, rx: 1.6, ry: 1.2, rz: 1.2 },
        { x: side * 2, y: 42, z: fz42 + 0.3, rx: 1.6, ry: 1.2, rz: 1.2 },
      ],
      LEATHER,
      'scale',
      10
    );
    torso.set(side * 6, 55, fz55 + 1, BRASS_L, 'brass');
  }
  const spineZ = getSurfaceZ(torso, 0, 47, -1) ?? -8;
  torso.fillBox(-4, 43, spineZ - 1, 4, 52, spineZ, STEEL, 'brass');

  // Sculpted carabao bull skull with steel brow plate, brass nose ring & swept curved horns
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8.5, 0, 8.2, 7.6, 8.2, HIDE_D, 'scale');
  // Elongated heavy carabao snout & flared nostrils
  headGrid.fillTaperedSegment(0, 5.5, 4, 0, 3.8, 13.5, 6.4, 4.4, 3.6, 4.8, 3.4, 2.8, HIDE_L, 'scale', 0.35);
  headGrid.fillBox(-3, 4, 14, -2, 5, 15, 0x16171a, 'scale');
  headGrid.fillBox(2, 4, 14, 3, 5, 15, 0x16171a, 'scale');
  // Heavy hammered brass nose ring
  headGrid.fillBox(-3, 0, 14, 3, 2, 16, BRASS_L, 'brass');
  headGrid.unset(-1, 1, 15);
  headGrid.unset(0, 1, 15);
  headGrid.unset(1, 1, 15);

  // Steel brow armor plate + central brass sun boss
  headGrid.fillBox(-6, 11, 7, 6, 13, 9, STEEL, 'brass');
  headGrid.fillBox(-1, 11, 9, 1, 13, 9, BRASS, 'brass');

  // Pointed bull ears + broad curved sweeping carabao horns with brass bands & cream bone tips
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 7.5, 8.5, -1, side * 11.5, 9.5, -2, 1.5, 1.4, 1.4, 0.7, 0.8, 0.7, HIDE_D, 'scale', 0.4);
    headGrid.fillSpline(
      [
        { x: side * 6.5, y: 12.5, z: 0, rx: 2.3, ry: 2.1, rz: 2.3 },
        { x: side * 13.0, y: 15.0, z: 1.5, rx: 1.9, ry: 1.8, rz: 1.9 },
        { x: side * 15.5, y: 19.5, z: 3.0, rx: 1.5, ry: 1.5, rz: 1.5 },
        { x: side * 12.5, y: 24.5, z: 4.5, rx: 0.9, ry: 1.0, rz: 0.9 },
      ],
      (_x, y) => (y >= 20.5 ? BONE : y >= 17.5 ? BRASS : 0x16171a),
      (_x, y) => (y >= 17.5 && y < 20.5 ? 'brass' : 'scale'),
      14
    );
  }

  // Carve non-overlapping glowing amber bull eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 3; x <= 6; x++) {
      for (let y = 8; y <= 10; y++) {
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
      }
    }
    eyesOpenGrid.fillBox(side * 4, 8, 7, side * 6, 9, 7, 0xffaa2b, 'emissive');
    eyesOpenGrid.set(side * 5, 9, 7, 0xffe49e, 'emissive');
    eyesClosedGrid.fillBox(side * 4, 8, 7, side * 6, 8, 7, HIDE_D, 'scale');
  }

  // Heavy bull arms with steel & brass shoulder pauldrons; right arm wields massive battle-axe
  const addBullPauldron = (arm: VoxelSculptGrid, side: -1 | 1) => {
    arm.fillEllipsoid(side * 0.5, 1.5, 0, 5.2, 3.6, 5.2, STEEL, 'brass');
    arm.fillBox(side * 1 - 1, 2, -4, side * 1 + 1, 4, 4, BRASS, 'brass');
    arm.fillTaperedSegment(side * 3.5, 3, 0, side * 4.5, 6.5, 0, 1.0, 1.0, 1.0, 0.4, 0.5, 0.4, BONE, 'scale', 0.35);
  };

  const leftArm = sculptBruteSculptArm(1, {
    upperColor: HIDE,
    upperShade: HIDE_D,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    bracerColor: STEEL,
    bracerFinish: 'brass',
    armThick: 1.38,
    pose: 'relaxed',
    skinFinish: 'scale',
  });
  addBullPauldron(leftArm, 1);

  const rightArm = sculptBruteSculptArm(
    -1,
    {
      upperColor: HIDE,
      upperShade: HIDE_D,
      skinBase: HIDE,
      skinLight: HIDE_L,
      skinShade: HIDE_D,
      bracerColor: STEEL,
      bracerFinish: 'brass',
      armThick: 1.38,
      pose: 'gripForward',
      skinFinish: 'scale',
    },
    (grid, [hx, hy, hz]) => {
      // Proportionate carabao steel battle-axe
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 12, rx: 1.35, ry: 1.35, rz: 1.35 },
          { x: hx, y: hy, z: hz + 26, rx: 1.35, ry: 1.35, rz: 1.35 },
        ],
        0x5c361d,
        'scale',
        20
      );
      grid.fillBox(hx - 2, hy - 2, hz - 13, hx + 2, hy + 2, hz - 11, BRASS, 'brass');
      grid.fillBox(hx - 2, hy - 2, hz + 16, hx + 2, hy + 2, hz + 18, BRASS, 'brass');
      // Slim double-crescent beveled axe head
      grid.fillBox(hx - 4, hy - 5, hz + 18, hx + 4, hy + 5, hz + 27, STEEL_L, 'brass');
      grid.fillBox(hx - 3, hy - 8, hz + 19, hx + 3, hy - 5, hz + 27, STEEL_E, 'brass');
      grid.fillBox(hx - 3, hy + 5, hz + 19, hx + 3, hy + 8, hz + 27, STEEL_E, 'brass');
      grid.fillBox(hx - 2, hy - 2, hz + 27, hx + 2, hy + 2, hz + 30, STEEL_E, 'brass');
    }
  );
  addBullPauldron(rightArm, -1);

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: HIDE,
    pantsLight: HIDE_L,
    pantsShade: HIDE_D,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    shoeColor: 0x16171a,
    shoeLight: HIDE_L,
    soleColor: 0x0e0f12,
    trimColor: BRASS,
    pantsEndY: -22,
    thighThick: 1.44,
    calfThick: 1.34,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: HIDE,
    pantsLight: HIDE_L,
    pantsShade: HIDE_D,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    shoeColor: 0x16171a,
    shoeLight: HIDE_L,
    soleColor: 0x0e0f12,
    trimColor: BRASS,
    pantsEndY: -22,
    thighThick: 1.44,
    calfThick: 1.34,
  });

  // Braided bull tail with brass ring & dark tuft
  const tail = new VoxelSculptGrid();
  tail.fillSpline(
    [
      { x: 0, y: 0, z: 2, rx: 1.4, ry: 1.4, rz: 1.5 },
      { x: 0, y: -1, z: -6, rx: 1.1, ry: 1.1, rz: 1.2 },
      { x: 0, y: -7, z: -8, rx: 1.0, ry: 1.0, rz: 1.1 },
      { x: 0, y: -12, z: -9, rx: 1.8, ry: 2.0, rz: 1.8 },
    ],
    (_x, y, z) => (z <= -5 && y >= -2 ? BRASS : y <= -10 ? 0x16171a : HIDE_D),
    (_x, y, z) => (z <= -5 && y >= -2 ? 'brass' : 'scale'),
    10
  );

  return {
    definition: {
      id: 'sarangay',
      name: 'Sarangay',
      subtitle: 'Carabao Bull Colossus',
      unitClass: 'makers',
      rigArchetype: 'brute',
      bodyArchetype: 'colossus',
      bodyBuild: 'colossus',
      voxelScale: U,
      targetHeight: 5.59,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0xffa62b,
      emissiveIntensity: 0.95,
      strideSpeed: 5.6,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      tailPos: [0, 32, -6],
      leftArmBaseRot: [-0.25, 0, 0.1],
      rightArmBaseRot: [-0.55, 0, -0.1],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        tail,
      },
    },
  };
}
