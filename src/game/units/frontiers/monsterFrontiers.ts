import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  getSurfaceZ,
  sculptBruteSculptArm,
  sculptColossusBarrelTorso,
  sculptFableLeg,
} from '../makerFrontierSculpt';

export function buildTikbalangEntry(): UnitModelEntry {
  // Horse-Headed Forest Trickster Beast Giant (>= 4.7u targetHeight ~5.86u)
  const U = 0.062;
  const legHipY = 36;
  const legX = 7.0;
  const shoulderX = 13.4;
  const shoulderY = 62;
  const headY = 69;

  const HIDE = 0x4f3827;
  const HIDE_L = 0x634834;
  const HIDE_D = 0x2e2017;
  const MANE = 0x17120e;
  const HARNESS = 0x21140d;
  const BRASS = 0xdca84a;
  const BRASS_L = 0xf5cf76;
  const BLAZE = 0xd9cdb8;

  // Lean muscular equine-beast torso + crossed chest harness + midnight dorsal mane
  const torso = new VoxelSculptGrid();
  for (let y = 33; y <= 70; y++) {
    const t = (y - 33) / 37;
    const rx = t < 0.28 ? 9.8 + t * 2.0 : t < 0.82 ? 10.4 + ((t - 0.28) / 0.54) * 3.0 : 13.4 - ((t - 0.82) / 0.18) * 6.0;
    const rz = t < 0.28 ? 6.6 + t * 1.4 : t < 0.82 ? 7.0 + ((t - 0.28) / 0.54) * 1.6 : 8.6 - ((t - 0.82) / 0.18) * 3.0;

    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = HIDE;
        let finish: 'scale' | 'fin' | 'brass' = 'scale';
        if (y <= 38) {
          color = 0x3b291c;
        } else if (y >= 39 && y <= 41) {
          if (z > 4 && Math.abs(x) <= 2) {
            color = BRASS;
            finish = 'brass';
          } else {
            color = HARNESS;
          }
        } else if (z > 4 && y >= 50 && y <= 62 && Math.abs(x) >= 2 && Math.abs(x) <= 8) {
          color = HIDE_L;
        } else if (z > 4 && y >= 43 && y <= 49 && (y === 44 || y === 48)) {
          color = HIDE_D;
        } else if (z < -4) {
          color = HIDE_D;
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }
  // Crossed leather chest harness + brass central chest ring + dorsal spiked stallion mane
  for (const side of [-1, 1] as const) {
    torso.fillSpline(
      [
        { x: side * 7, y: 65, z: -4, rx: 1.5, ry: 1.2, rz: 1.8 },
        { x: side * 4, y: 58, z: 7, rx: 1.3, ry: 1.1, rz: 1.1 },
        { x: -side * 4, y: 44, z: 7, rx: 1.3, ry: 1.1, rz: 1.1 },
      ],
      HARNESS,
      'scale',
      10
    );
    torso.set(side * 6, 62, 6, BRASS_L, 'brass');
  }
  torso.fillEllipsoid(0, 52, 7.6, 2.2, 2.2, 1.0, BRASS, 'brass');
  torso.fillBox(-1, 41, -9, 1, 67, -6, MANE, 'scale');

  // Elongated stallion skull head with nasal cream blaze, brass bridle, tall equine ears & wild black mane
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8.0, 0, 7.4, 7.0, 7.6, 0x453124, 'scale');
  // Long tapered horse muzzle reaching z = 17
  headGrid.fillTaperedSegment(0, 6.0, 4, 0, 3.0, 16.5, 4.8, 4.0, 3.4, 3.2, 2.8, 2.4, 0x332218, 'scale', 0.35);
  // White nasal blaze stripe + dark nostrils + bared teeth grin
  headGrid.fillBox(-1, 6, 8, 1, 8, 15, BLAZE, 'fin');
  headGrid.set(-2, 4, 17, MANE, 'scale');
  headGrid.set(2, 4, 17, MANE, 'scale');
  headGrid.fillBox(-2, 1, 14, 2, 2, 16, 0xf4efe2, 'fin');
  // Brass horse bridle bit rings & leather noseband
  headGrid.fillBox(-4, 4, 10, 4, 6, 12, HARNESS, 'scale');
  headGrid.fillBox(-4, 4, 11, -4, 6, 12, BRASS_L, 'brass');
  headGrid.fillBox(4, 4, 11, 4, 6, 12, BRASS_L, 'brass');

  // Tall pointed stallion ears (up to y = 22 -> total ~91*0.062 = 5.64u) + wild black mane ridge
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(
      side * 4.5,
      12.5,
      -1,
      side * 6.0,
      22.0,
      -2.5,
      1.6,
      1.6,
      1.6,
      0.5,
      0.7,
      0.5,
      (_x, _y, z) => (z > -1.2 ? HIDE_L : HIDE_D),
      'scale',
      0.4
    );
  }
  headGrid.fillSpline(
    [
      { x: 0, y: 15, z: 5, rx: 1.8, ry: 2.0, rz: 2.2 },
      { x: 0, y: 17, z: -2, rx: 2.2, ry: 2.4, rz: 3.0 },
      { x: 0, y: 10, z: -8, rx: 2.2, ry: 3.0, rz: 2.4 },
      { x: 0, y: 1, z: -8, rx: 1.8, ry: 2.4, rz: 2.0 },
    ],
    MANE,
    'scale',
    12
  );

  // Carve non-overlapping glowing amber stallion eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 8; y <= 10; y++) {
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 8, 7, side * 5, 9, 7, 0xffd166, 'emissive');
    eyesOpenGrid.set(side * 4, 9, 7, 0xfff5d1, 'emissive');
    eyesClosedGrid.fillBox(side * 3, 8, 7, side * 5, 8, 7, HIDE_D, 'scale');
  }

  // Reverse-jointed digitigrade stallion hind legs with fetlocks & steel horseshoes grounded at -legHipY (-36)
  const buildTikbalangLeg = (side: -1 | 1): VoxelSculptGrid => {
    const leg = new VoxelSculptGrid();
    leg.fillSpline(
      [
        { x: 0, y: 1.5, z: 0, rx: 3.8, ry: 3.5, rz: 3.8 },
        { x: side * 0.5, y: -10, z: 2.4, rx: 4.0, ry: 3.8, rz: 4.0 },
        { x: side * 0.5, y: -20, z: -3.2, rx: 3.0, ry: 3.2, rz: 3.4 },
        { x: side * 0.4, y: -31, z: -0.5, rx: 2.4, ry: 2.4, rz: 2.6 },
      ],
      (_x, y, z) => (y <= -24 && y >= -26 ? 0xa87c38 : z > 1.5 ? HIDE_L : HIDE),
      'scale',
      24
    );
    // Black equine fetlock tuft + cloven stallion hoof + steel horseshoe grounded at -36
    leg.fillBox(-1, -21, -6, 1, -19, -4, MANE, 'scale');
    leg.fillBox(-3, -legHipY + 1, -3, 3, -legHipY + 4, 4, 0x1a1512, 'scale');
    leg.fillBox(-3, -legHipY, -3, 3, -legHipY, 4, 0x8d97a6, 'brass');
    return leg;
  };
  const leftLeg = buildTikbalangLeg(1);
  const rightLeg = buildTikbalangLeg(-1);

  const leftArm = sculptBruteSculptArm(1, {
    upperColor: HIDE,
    upperShade: HIDE_D,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    bracerColor: 0xa87c38,
    bracerFinish: 'scale',
    armThick: 1.24,
    pose: 'clawed',
    clawColor: MANE,
    skinFinish: 'scale',
  });
  const rightArm = sculptBruteSculptArm(-1, {
    upperColor: HIDE,
    upperShade: HIDE_D,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    bracerColor: 0xa87c38,
    bracerFinish: 'scale',
    armThick: 1.24,
    pose: 'clawed',
    clawColor: MANE,
    skinFinish: 'scale',
  });

  // Coarse midnight stallion tail with brass tail ring
  const tail = new VoxelSculptGrid();
  tail.fillSpline(
    [
      { x: 0, y: 0, z: 2, rx: 1.8, ry: 1.8, rz: 2.0 },
      { x: 0, y: -2, z: -6, rx: 1.8, ry: 1.8, rz: 1.8 },
      { x: 0, y: -11, z: -9, rx: 2.4, ry: 2.6, rz: 2.4 },
      { x: 0, y: -20, z: -10, rx: 1.5, ry: 2.0, rz: 1.6 },
    ],
    (_x, y, z) => (z <= -5 && y >= -3 ? BRASS : MANE),
    (_x, y, z) => (z <= -5 && y >= -3 ? 'brass' : 'scale'),
    12
  );

  return {
    definition: {
      id: 'tikbalang',
      name: 'Tikbalang',
      subtitle: 'Equine Forest Trickster',
      unitClass: 'frontiers',
      rigArchetype: 'brute',
      bodyArchetype: 'beast',
      bodyBuild: 'beast',
      voxelScale: U,
      targetHeight: 5.86,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0xffb833,
      emissiveIntensity: 0.95,
      strideSpeed: 7.4,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      tailPos: [0, 36, -6],
      leftArmBaseRot: [-0.35, 0, 0.1],
      rightArmBaseRot: [-0.35, 0, -0.1],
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

export function buildKapreEntry(): UnitModelEntry {
  // Towering Tabako-Smoking Black Giant Colossus (>= 4.7u and < 8.5u, targetHeight ~7.4u)
  const U = 0.08;
  const legHipY = 34;
  const legX = 7.6;
  const shoulderX = 15.8;
  const shoulderY = 60;
  const headY = 67;

  const SKIN = 0x1e1a1d;
  const SKIN_L = 0x2e282d;
  const SKIN_S = 0x110e10;
  const HAIR = 0x0d0c10;
  const HAIR_L = 0x1c1a22;
  const SHORTS = 0x3b271c;
  const BELT = 0x22150e;
  const EMBER = 0xff5a1f;
  const BRASS = 0xdca84a;

  const torso = sculptColossusBarrelTorso({
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    loinColor: SHORTS,
    beltColor: BELT,
    buckleColor: BRASS,
    skinFinish: 'fin',
    shape: 'hulk',
  });

  // Diagonal leather chest baldric & brass clasp contoured cleanly onto unmodified torso surface
  const baldricWrites: Array<{ x: number; y: number; z: number; color: number; finish: 'scale' | 'brass' }> = [];
  for (let sy = 41; sy <= 63; sy++) {
    const t = (62 - sy) / 20;
    const centerX = -10 + t * 19;
    const minBx = Math.round(centerX - 1.3);
    const maxBx = Math.round(centerX + 1.3);
    for (let sx = minBx; sx <= maxBx; sx++) {
      const fz = getSurfaceZ(torso, sx, sy, 1);
      if (fz !== null) {
        baldricWrites.push({ x: sx, y: sy, z: fz + 1, color: BELT, finish: 'scale' });
      }
      const bz = getSurfaceZ(torso, sx, sy, -1);
      if (bz !== null) {
        baldricWrites.push({ x: sx, y: sy, z: bz - 1, color: BELT, finish: 'scale' });
      }
    }
  }
  for (const w of baldricWrites) {
    torso.set(w.x, w.y, w.z, w.color, w.finish);
  }
  const claspZ = getSurfaceZ(torso, -2, 53, 1);
  if (claspZ !== null) {
    torso.fillBox(-3, 52, claspZ, -1, 54, claspZ + 1, BRASS, 'brass');
  }

  // Broad-jawed human giant head with wavy black hair, beard, gold earring, glowing eyes & mouth Tabako
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8.4, 0, 7.6, 7.2, 7.6, SKIN, 'fin');
  headGrid.fillEllipsoid(0, 3.8, 1.4, 6.4, 4.0, 6.2, SKIN, 'fin');
  // Nose bridge & brow ridge
  headGrid.fillBox(-1, 6, 7, 1, 9, 8, SKIN_L, 'fin');
  headGrid.fillBox(-1, 5, 7, 1, 6, 9, SKIN_L, 'fin');
  headGrid.fillEllipsoid(-3.4, 10.6, 6.0, 2.4, 1.0, 1.6, HAIR, 'scale');
  headGrid.fillEllipsoid(3.4, 10.6, 6.0, 2.4, 1.0, 1.6, HAIR, 'scale');
  // Ears & brass hoop earring
  headGrid.fillEllipsoid(-8, 7.5, -0.5, 1.4, 2.2, 1.6, SKIN, 'fin');
  headGrid.fillEllipsoid(8, 7.5, -0.5, 1.4, 2.2, 1.6, SKIN, 'fin');
  headGrid.fillBox(8, 4, -1, 9, 5, 0, BRASS, 'brass');
  // Thick curly black hair & sculpted beard
  headGrid.fillEllipsoid(0, 14.8, -0.6, 8.6, 4.2, 8.4, HAIR, 'scale');
  headGrid.fillEllipsoid(-5.2, 14.2, 1.2, 4.2, 3.2, 4.6, HAIR_L, 'scale');
  headGrid.fillEllipsoid(5.2, 14.2, 1.2, 4.2, 3.2, 4.6, HAIR_L, 'scale');
  headGrid.fillEllipsoid(0, 16.8, -1.0, 6.6, 2.6, 6.4, HAIR_L, 'scale');
  headGrid.fillEllipsoid(0, 8.5, -6.2, 7.2, 5.8, 2.6, HAIR, 'scale');
  headGrid.fillEllipsoid(0, 4.0, 5.8, 3.4, 1.1, 1.8, HAIR, 'scale');
  headGrid.fillEllipsoid(0, 1.2, 4.8, 5.2, 2.4, 3.4, HAIR, 'scale');
  headGrid.fillEllipsoid(0, -1.0, 5.2, 3.2, 2.0, 2.2, HAIR_L, 'scale');

  // Lit Tabako cigarette clamped in corner of mouth with cork filter, paper body & glowing ember tip
  headGrid.fillSpline(
    [
      { x: 2.6, y: 2.6, z: 6.2, rx: 1.05, ry: 1.05, rz: 1.05 },
      { x: 3.4, y: 3.1, z: 12.2, rx: 1.05, ry: 1.05, rz: 1.05 },
      { x: 4.0, y: 3.6, z: 18.8, rx: 1.0, ry: 1.0, rz: 1.0 },
    ],
    (_x, _y, z) => {
      if (z >= 17.2) return EMBER;
      if (z >= 16.0) return 0x7a7672;
      if (z <= 10.0) return 0x8f562b;
      return 0xeae5db;
    },
    (_x, _y, z) => (z >= 17.2 ? 'emissive' : 'scale'),
    16
  );

  // Carve non-overlapping glowing ember eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 7; y <= 9; y++) {
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
      }
    }
    eyesOpenGrid.fillBox(side * 2, 7, 7, side * 4, 8, 7, EMBER, 'emissive');
    eyesOpenGrid.set(side * 3, 8, 7, 0xffc864, 'emissive');
    eyesClosedGrid.fillBox(side * 2, 7, 7, side * 4, 7, 7, SKIN_S, 'fin');
  }

  // Left brute arm with leather/brass bracer and free clenched fist
  const leftArm = sculptBruteSculptArm(1, {
    upperColor: SKIN,
    upperShade: SKIN_S,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    bracerColor: BELT,
    bracerFinish: 'scale',
    armThick: 1.46,
    pose: 'relaxed',
    skinFinish: 'fin',
  });

  // Right brute arm wielding massive carved hardwood club with brass bands
  const rightArm = sculptBruteSculptArm(
    -1,
    {
      upperColor: SKIN,
      upperShade: SKIN_S,
      skinBase: SKIN,
      skinLight: SKIN_L,
      skinShade: SKIN_S,
      bracerColor: BELT,
      bracerFinish: 'scale',
      armThick: 1.46,
      pose: 'gripForward',
      skinFinish: 'fin',
    },
    (grid, [hx, hy, hz]) => {
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 8, rx: 1.5, ry: 1.5, rz: 1.5 },
          { x: hx, y: hy, z: hz + 13, rx: 2.2, ry: 2.2, rz: 2.2 },
          { x: hx, y: hy, z: hz + 22, rx: 4.0, ry: 4.0, rz: 3.8 },
        ],
        (_x, _y, z) =>
          Math.abs(z - (hz + 12)) < 1.2 || Math.abs(z - (hz + 19)) < 1.0
            ? BRASS
            : z > hz + 17
              ? 0x2e1d10
              : 0x452d19,
        (_x, _y, z) =>
          Math.abs(z - (hz + 12)) < 1.2 || Math.abs(z - (hz + 19)) < 1.0 ? 'brass' : 'scale',
        16
      );
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: SHORTS,
    pantsLight: 0x4d3426,
    pantsShade: BELT,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: SKIN_S,
    shoeLight: SKIN,
    soleColor: 0x0a080a,
    trimColor: BRASS,
    pantsEndY: -14,
    thighThick: 1.46,
    calfThick: 1.38,
    barefoot: true,
    clawColor: SKIN_S,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: SHORTS,
    pantsLight: 0x4d3426,
    pantsShade: BELT,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: SKIN_S,
    shoeLight: SKIN,
    soleColor: 0x0a080a,
    trimColor: BRASS,
    pantsEndY: -14,
    thighThick: 1.46,
    calfThick: 1.38,
    barefoot: true,
    clawColor: SKIN_S,
  });

  // Warm floating cigar embers around Kapre shoulders
  const aura = new VoxelSculptGrid();
  aura.fillBox(-15, 2, -4, -14, 3, -3, EMBER, 'emissive');
  aura.fillBox(14, 5, 4, 15, 6, 5, 0xff9a2e, 'emissive');

  return {
    definition: {
      id: 'kapre',
      name: 'Kapre',
      subtitle: 'Smoking Shadow Giant',
      unitClass: 'frontiers',
      rigArchetype: 'brute',
      bodyArchetype: 'colossus',
      bodyBuild: 'colossus',
      voxelScale: U,
      targetHeight: 7.4,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0xff4019,
      emissiveIntensity: 0.9,
      strideSpeed: 5.0,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      auraPos: [0, 67, 0],
      leftArmBaseRot: [-0.28, 0.06, 0.14],
      rightArmBaseRot: [-0.5, 0, -0.14],
      animatedProps: [
        {
          attach: 'head',
          kind: 'smokePlume',
          localVoxels: [4, 3.6, 18.8],
          scale: 0.72,
          primaryColor: 0xc2cad4,
          secondaryColor: 0xff4514,
          accentColor: 0x8a939e,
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

export function buildBungisngisEntry(): UnitModelEntry {
  // One-Eyed Laughing Forest Cyclops Giant (>= 4.7u targetHeight ~6.55u)
  const U = 0.072;
  const legHipY = 34;
  const legX = 7.4;
  const shoulderX = 14.8;
  const shoulderY = 60;
  const headY = 67;

  const SKIN = 0x8a5b3e;
  const SKIN_L = 0x9c6b4c;
  const SKIN_S = 0x734930;
  const HIDE = 0x4f3827;
  const FUR = 0x36261a;
  const BRASS = 0xdca84a;
  const BONE = 0xe6dec8;
  const TUSK = 0xf7f3e8;

  const torso = sculptColossusBarrelTorso({
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    loinColor: HIDE,
    beltColor: FUR,
    buckleColor: 0xf0c96e,
    skinFinish: 'fin',
    shape: 'barrel',
  });

  // Bone-and-fang trophy necklace on dark leather cord + asymmetric dark beast-fur pelt across left shoulder & back
  torso.fillBox(-6, 59, 8, 6, 61, 9, FUR, 'scale');
  for (const fx of [-4, -2, 0, 2, 4]) {
    torso.fillBox(fx, fx === 0 ? 56 : 57, 9, fx, 59, 9, TUSK, 'fin');
  }
  torso.fillEllipsoid(9, 63, 0, 4.8, 3.2, 6.2, FUR, 'scale');
  torso.fillBox(-9, 44, -9, 9, 61, -7, FUR, 'scale');
  torso.fillBox(8, 66, -1, 9, 68, 0, TUSK, 'fin');

  // Huge laughing cyclops skull with SINGLE central eye socket, wide grinning maw & massive tusks
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8.5, 0, 8.2, 8.0, 8.0, SKIN, 'fin');
  headGrid.fillEllipsoid(0, 3.6, 1.5, 7.6, 4.4, 7.2, SKIN_L, 'fin');
  // Thick single furrowed cyclops brow ridge well above eye socket (y=14..15)
  headGrid.fillEllipsoid(0, 14.5, 6.6, 5.2, 1.3, 1.8, SKIN_S, 'fin');
  // Broad flat nose bridge below single eye + rosy grin cheeks
  headGrid.fillBox(-2, 6, 7, 2, 8, 9, SKIN_S, 'fin');
  // Massive open laughing dark mouth + prominent upward ivory tusks & grin teeth
  headGrid.fillBox(-6, 2, 7, 6, 5, 9, 0x2b1114, 'fin');
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 4.5, 2.5, 8.5, side * 5.0, 7.2, 9.8, 1.2, 1.2, 1.2, 0.45, 0.65, 0.45, TUSK, 'fin', 0.35);
    headGrid.set(side * 2, 3, 9, TUSK, 'fin');
    // Cheek beard & brass hoop earrings
    headGrid.fillBox(side * 7, 3, 2, side * 8, 7, 5, 0x241710, 'scale');
    headGrid.fillBox(side < 0 ? -9 : 7, 4, 0, side < 0 ? -7 : 9, 6, 1, BRASS, 'brass');
  }
  // Wild spiky dark hair crown flowing naturally down temples & nape
  headGrid.fillEllipsoid(0, 16.0, -1, 8.2, 3.0, 7.8, 0x241710, 'scale');
  headGrid.fillBox(-8, 10, -6, -7, 16, 1, 0x241710, 'scale');
  headGrid.fillBox(7, 10, -6, 8, 16, 1, 0x241710, 'scale');
  headGrid.fillBox(-6, 7, -8, 6, 15, -6, 0x241710, 'scale');
  for (const tx of [-4, 0, 4]) {
    headGrid.fillTaperedSegment(tx, 17, 0, tx * 1.15, 21, -1, 1.8, 1.8, 1.8, 0.75, 0.9, 0.75, 0x3b261a, 'scale', 0.3);
  }

  // Carve ONE single giant central cyclops eye pocket at x = -3..3, y = 9..12, z = 6..9
  for (let x = -3; x <= 3; x++) {
    for (let y = 9; y <= 12; y++) {
      headGrid.unset(x, y, 6);
      headGrid.unset(x, y, 7);
      headGrid.unset(x, y, 8);
      headGrid.unset(x, y, 9);
    }
  }
  headGrid.fillBox(-3, 13, 7, 3, 13, 8, SKIN_S, 'fin');
  eyesOpenGrid.fillBox(-3, 9, 7, 3, 12, 7, TUSK, 'fin');
  eyesOpenGrid.fillBox(-1, 9, 7, 1, 12, 7, 0xff991f, 'emissive');
  eyesOpenGrid.fillBox(0, 10, 7, 0, 11, 7, 0x24120a, 'fin');
  eyesOpenGrid.set(1, 11, 7, 0xfff8e7, 'emissive');
  eyesClosedGrid.fillBox(-3, 10, 7, 3, 10, 7, 0x241710, 'scale');

  const leftArm = sculptBruteSculptArm(1, {
    upperColor: FUR,
    upperShade: 0x241710,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    bracerColor: HIDE,
    bracerFinish: 'scale',
    armThick: 1.38,
    pose: 'clawed',
    clawColor: BONE,
  });

  // Right arm wielding heavy iron-banded spiked stone boulder mace
  const rightArm = sculptBruteSculptArm(
    -1,
    {
      upperColor: SKIN,
      upperShade: SKIN_S,
      skinBase: SKIN,
      skinLight: SKIN_L,
      skinShade: SKIN_S,
      bracerColor: HIDE,
      bracerFinish: 'scale',
      armThick: 1.38,
      pose: 'gripForward',
    },
    (grid, [hx, hy, hz]) => {
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 8, rx: 1.5, ry: 1.5, rz: 1.5 },
          { x: hx, y: hy, z: hz + 16, rx: 1.5, ry: 1.5, rz: 1.5 },
        ],
        (_x, _y, z) => (z <= hz - 5 || Math.abs(z - (hz + 13)) < 1.2 ? BRASS : 0x5c361d),
        (_x, _y, z) => (z <= hz - 5 || Math.abs(z - (hz + 13)) < 1.2 ? 'brass' : 'scale'),
        14
      );
      // Proportionate iron-banded boulder head
      grid.fillEllipsoid(hx, hy, hz + 20, 4.6, 4.6, 4.6, 0x6b707a, 'scale');
      grid.fillBox(hx - 5, hy - 1, hz + 19, hx + 5, hy + 1, hz + 21, 0x9aa3ad, 'brass');
      grid.fillBox(hx - 1, hy - 5, hz + 19, hx + 1, hy + 5, hz + 21, 0x9aa3ad, 'brass');
      grid.fillBox(hx - 1, hy - 1, hz + 24, hx + 1, hy + 1, hz + 26, 0xc2ccd6, 'brass');
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: HIDE,
    pantsLight: SKIN,
    pantsShade: 0x3b2313,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: 0x3b2313,
    shoeLight: HIDE,
    soleColor: 0x241710,
    trimColor: BRASS,
    pantsEndY: -18,
    thighThick: 1.4,
    calfThick: 1.32,
    barefoot: true,
    clawColor: BONE,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: HIDE,
    pantsLight: SKIN,
    pantsShade: 0x3b2313,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: 0x3b2313,
    shoeLight: HIDE,
    soleColor: 0x241710,
    trimColor: BRASS,
    pantsEndY: -18,
    thighThick: 1.4,
    calfThick: 1.32,
    barefoot: true,
    clawColor: BONE,
  });

  return {
    definition: {
      id: 'bungisngis',
      name: 'Bungisngis',
      subtitle: 'One-Eyed Laughing Giant',
      unitClass: 'frontiers',
      rigArchetype: 'brute',
      bodyArchetype: 'colossus',
      bodyBuild: 'colossus',
      voxelScale: U,
      targetHeight: 6.55,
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
      strideSpeed: 5.5,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.25, 0, 0.12],
      rightArmBaseRot: [-0.55, 0, -0.12],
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

export function buildSiyokoyEntry(): UnitModelEntry {
  // Amphibious Sea-Fiend Warrior Beast (targetHeight ~4.41u)
  const U = 0.049;
  const legHipY = 35;
  const legX = 5.1;
  const shoulderX = 11.0;
  const shoulderY = 62;
  const headY = 68;

  const TEAL = 0x266b6b;
  const TEAL_L = 0x348c8a;
  const TEAL_D = 0x15374d;
  const FIN = 0x45b89d;
  const FIN_L = 0x72e3bd;
  const BELLY = 0x70b8a8;
  const CYAN = 0x78f0ff;

  // Sleek streamlined swimmer torso with dorsal sail fin & bioluminescent gill slits
  const torso = new VoxelSculptGrid();
  for (let y = 33; y <= 69; y++) {
    const t = (y - 33) / 36;
    const rx = t < 0.25 ? 7.0 : t < 0.82 ? 7.0 + ((t - 0.25) / 0.57) * 4.2 : 11.2 - ((t - 0.82) / 0.18) * 5.2;
    const rz = t < 0.25 ? 4.8 : t < 0.82 ? 4.8 + ((t - 0.25) / 0.57) * 1.6 : 6.4 - ((t - 0.82) / 0.18) * 2.2;

    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = TEAL;
        let finish: 'scale' | 'fin' | 'emissive' = 'scale';
        if (y <= 38) {
          color = TEAL_D;
        } else if (z > 3.5 && Math.abs(x) <= 4 && y >= 43 && y <= 59) {
          color = y % 4 === 0 ? FIN : BELLY;
        } else if (z > 2 && Math.abs(x) >= 5 && (y === 53 || y === 56)) {
          color = CYAN;
          finish = 'emissive';
        } else if (z < -3.5) {
          color = TEAL_D;
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }
  // Tall dorsal sail fin along back spine anchored solidly to surface
  for (let y = 41; y <= 63; y++) {
    const backZ = getSurfaceZ(torso, 0, y, -1) ?? -5;
    const reach = Math.round(4 + Math.sin(((y - 41) / 22) * Math.PI) * 3.5);
    for (let dz = 0; dz <= reach; dz++) {
      const z = backZ - dz;
      const isTip = dz === reach && y >= 46 && y <= 58;
      torso.fillBox(-1, y, z, 1, y, z, isTip ? CYAN : dz >= reach - 1 ? FIN_L : FIN, isTip ? 'emissive' : 'scale');
    }
  }
  // Hip swing clearance so muscular amphibious legs clear lower pelvis
  for (let y = 33; y <= 34; y++) {
    for (let x = -8; x <= 8; x++) {
      if (Math.abs(x) < 2) continue;
      for (let z = -6; z <= 6; z++) {
        torso.unset(x, y, z);
      }
    }
  }

  // Sea-monster cranium with flared webbed gill ears, tall dorsal head crest & glowing cyan angler lure
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 7.5, 0, 7.0, 6.8, 7.0, TEAL, 'scale');
  headGrid.fillEllipsoid(0, 3.0, 1.8, 5.4, 3.4, 5.6, TEAL_L, 'scale');
  headGrid.fillEllipsoid(-3.2, 10.6, 5.6, 2.6, 1.1, 1.8, TEAL_D, 'scale');
  headGrid.fillEllipsoid(3.2, 10.6, 5.6, 2.6, 1.1, 1.8, TEAL_D, 'scale');
  headGrid.fillBox(-3, 2, 6, 3, 3, 7, 0x14333d, 'fin');
  // Webbed gill-fin ears & tall dorsal sea-fin crest (peaks y = 21 -> ~4.36u)
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 6.5, 7, 0, side * 11, 10, -2, 1.4, 2.4, 1.0, 0.5, 1.2, 0.5, FIN, 'scale', 0.4);
  }
  headGrid.fillSpline(
    [
      { x: 0, y: 13.5, z: 3, rx: 1.0, ry: 1.8, rz: 2.2 },
      { x: 0, y: 18.5, z: 0, rx: 0.9, ry: 2.6, rz: 3.4 },
      { x: 0, y: 20.5, z: -5, rx: 0.8, ry: 2.2, rz: 3.0 },
    ],
    (_x, y, z) => (y >= 19 && z >= -1 && z <= 2 ? CYAN : FIN_L),
    (_x, y, z) => (y >= 19 && z >= -1 && z <= 2 ? 'emissive' : 'scale'),
    10
  );
  headGrid.fillBox(-1, 15, 5, 1, 17, 7, CYAN, 'emissive');

  // Carve non-overlapping glowing cyan amphibious eyes
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 7; y <= 9; y++) {
        headGrid.unset(side * x, y, 5);
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
      }
    }
    eyesOpenGrid.fillBox(side * 2, 7, 6, side * 5, 9, 6, CYAN, 'emissive');
    eyesOpenGrid.set(side * 3, 8, 6, 0xe0fcff, 'emissive');
    eyesClosedGrid.fillBox(side * 2, 8, 6, side * 5, 8, 6, TEAL_D, 'scale');
  }

  // Clawed forearm-finned left arm
  const leftArm = sculptBruteSculptArm(1, {
    upperColor: FIN,
    upperShade: TEAL_D,
    skinBase: TEAL,
    skinLight: TEAL_L,
    skinShade: TEAL_D,
    bracerColor: FIN_L,
    bracerFinish: 'scale',
    armThick: 0.98,
    pose: 'clawed',
    clawColor: FIN_L,
    skinFinish: 'scale',
  });
  leftArm.fillBox(2, -16, -3, 3, -9, 0, FIN, 'scale');

  // Right arm gripping ornate 3-prong bamboo & coral sea Trident
  const rightArm = sculptBruteSculptArm(
    -1,
    {
      upperColor: FIN,
      upperShade: TEAL_D,
      skinBase: TEAL,
      skinLight: TEAL_L,
      skinShade: TEAL_D,
      bracerColor: FIN_L,
      bracerFinish: 'scale',
      armThick: 0.98,
      pose: 'gripForward',
      skinFinish: 'scale',
    },
    (grid, [hx, hy, hz]) => {
      // Weathered bamboo & brass sea trident shaft with tapered bone butt-spike
      grid.fillSpline(
        [
          { x: hx, y: hy, z: hz - 11.5, rx: 0.95, ry: 0.95, rz: 0.95 },
          { x: hx, y: hy, z: hz + 20.5, rx: 0.95, ry: 0.95, rz: 0.95 },
        ],
        (_x, _y, z) => (Math.abs(z - (hz + 6)) < 1.2 || Math.abs(z - (hz + 19.5)) < 1.2 ? 0xdca84a : 0x5c422c),
        (_x, _y, z) => (Math.abs(z - (hz + 6)) < 1.2 || Math.abs(z - (hz + 19.5)) < 1.2 ? 'brass' : 'scale'),
        52
      );
      grid.fillTaperedSegment(hx, hy, hz - 11.5, hx, hy, hz - 14.5, 0.95, 0.95, 0.95, 0.45, 0.45, 0.55, 0x3b2a1c, 'scale', 0.4);
      // Curved coral-and-brass trident crown yoke + luminous cyan sea-pearl
      grid.fillEllipsoid(hx, hy, hz + 21.0, 1.45, 1.25, 1.25, 0xdca84a, 'brass');
      grid.fillEllipsoid(hx, hy, hz + 23.0, 1.3, 1.15, 1.3, CYAN, 'emissive');
      for (const side of [-1, 1] as const) {
        grid.fillSpline(
          [
            { x: hx + side * 0.8, y: hy, z: hz + 21.5, rx: 0.85, ry: 0.8, rz: 0.85 },
            { x: hx + side * 3.4, y: hy, z: hz + 23.6, rx: 0.8, ry: 0.75, rz: 0.8 },
            { x: hx + side * 4.1, y: hy, z: hz + 26.8, rx: 0.7, ry: 0.7, rz: 0.7 },
            { x: hx + side * 3.5, y: hy, z: hz + 34.0, rx: 0.42, ry: 0.42, rz: 0.55 },
          ],
          (_x, _y, z) => (z > hz + 25.8 ? 0xe6dec8 : BELLY),
          (_x, _y, z) => (z > hz + 25.8 ? 'brass' : 'scale'),
          10
        );
        // Outer trident prong backward barb
        grid.fillTaperedSegment(
          hx + side * 3.9,
          hy,
          hz + 30.2,
          hx + side * 5.0,
          hy,
          hz + 28.5,
          0.5,
          0.45,
          0.5,
          0.4,
          0.4,
          0.4,
          0xe6dec8,
          'brass',
          0.35
        );
      }
      // Tall center spear tine
      grid.fillTaperedSegment(
        hx,
        hy,
        hz + 24.0,
        hx,
        hy,
        hz + 37.0,
        0.95,
        0.85,
        0.95,
        0.42,
        0.42,
        0.55,
        0xe6dec8,
        'brass',
        0.35
      );
    }
  );

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: TEAL_D,
    pantsLight: TEAL,
    pantsShade: 0x0d2230,
    skinBase: TEAL,
    skinLight: TEAL_L,
    skinShade: TEAL_D,
    shoeColor: TEAL_D,
    shoeLight: FIN,
    soleColor: 0x0d2230,
    trimColor: FIN,
    pantsEndY: -18,
    thighThick: 1.06,
    calfThick: 1.0,
    barefoot: true,
    clawColor: BELLY,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: TEAL_D,
    pantsLight: TEAL,
    pantsShade: 0x0d2230,
    skinBase: TEAL,
    skinLight: TEAL_L,
    skinShade: TEAL_D,
    shoeColor: TEAL_D,
    shoeLight: FIN,
    soleColor: 0x0d2230,
    trimColor: FIN,
    pantsEndY: -18,
    thighThick: 1.06,
    calfThick: 1.0,
    barefoot: true,
    clawColor: BELLY,
  });

  // Webbed amphibious tail + broad paddle tailfin
  const tail = new VoxelSculptGrid();
  tail.fillSpline(
    [
      { x: 0, y: 0, z: 2, rx: 2.2, ry: 2.0, rz: 2.2 },
      { x: 0, y: -1, z: -7, rx: 1.8, ry: 1.6, rz: 2.0 },
      { x: 0, y: -2, z: -13, rx: 3.8, ry: 0.9, rz: 2.4 },
      { x: 0, y: -2, z: -17, rx: 5.2, ry: 0.75, rz: 1.6 },
    ],
    (_x, _y, z) => (z <= -15 ? FIN_L : z <= -10 ? FIN : TEAL),
    'scale',
    12
  );

  return {
    definition: {
      id: 'siyokoy',
      name: 'Siyokoy',
      subtitle: 'Amphibious Sea-Fiend',
      unitClass: 'frontiers',
      rigArchetype: 'biped',
      bodyArchetype: 'beast',
      bodyBuild: 'beast',
      voxelScale: U,
      targetHeight: 4.41,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      emissiveColor: 0x4cd9e6,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      tailPos: [0, 34, -5],
      leftArmBaseRot: [-0.35, 0, 0.12],
      rightArmBaseRot: [-0.65, 0, -0.08],
      animatedProps: [
        {
          attach: 'rightHand',
          kind: 'waterSparkles',
          localVoxels: [-1, -21, 32.5],
          scale: 0.85,
          primaryColor: CYAN,
          secondaryColor: 0xe6dec8,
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
        tail,
      },
    },
  };
}
