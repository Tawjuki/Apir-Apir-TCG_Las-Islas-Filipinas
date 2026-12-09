import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  lerpHex,
  sculptFableArm,
  sculptFableLeg,
} from '../fableSculpt';
import { getSurfaceZ } from '../weaverSculpt';

export function buildTiyanakEntry(): UnitModelEntry {
  // Small skinny gaunt demonic infant (< 2.5u targetHeight)
  const U = 0.032;
  const legHipY = 20;
  const legX = 3.8;
  const shoulderX = 7.2;
  const shoulderY = 38;
  const headY = 43;

  const SKIN = 0xa86b66;
  const SKIN_L = 0xbf7d78;
  const SKIN_S = 0x7d4b48;
  const SKIN_D = 0x5c302e;
  const CLOTH = 0xede6d5;
  const CLOTH_S = 0x998e7a;
  const STAIN = 0x8f2436;
  const HAIR = 0x1a1216;

  // Hunched gaunt skinny demon-infant torso with sculpted rib grooves, spine knobs & stained swaddle cloth
  const torso = new VoxelSculptGrid();
  for (let y = 19; y <= 43; y++) {
    const t = (y - 19) / 24;
    const rx = t < 0.3 ? 5.2 : t < 0.85 ? 5.2 + ((t - 0.3) / 0.55) * 1.6 : 6.8 - ((t - 0.85) / 0.15) * 3.0;
    const rz = t < 0.3 ? 3.4 : t < 0.85 ? 3.4 + ((t - 0.3) / 0.55) * 0.8 : 4.2 - ((t - 0.85) / 0.15) * 1.5;

    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = SKIN;
        if (y <= 26) {
          // Tattered swaddle diaper/wrap
          color = y === 26 ? CLOTH_S : (Math.abs(x) === 3 && z > 1 ? STAIN : CLOTH);
        } else if (y >= 40) {
          color = z > 0 ? SKIN : SKIN_S;
        } else if (z > 1 && Math.abs(x) >= 1 && (y === 30 || y === 33 || y === 36)) {
          // Carved rib shadows
          color = SKIN_S;
        } else if (z < -1 && Math.abs(x) <= 1 && y % 3 === 0) {
          color = SKIN_D;
        } else if (x >= 1 && y >= 27) {
          // Diagonal tattered shoulder swaddle sash
          if (Math.abs((y - 26) * 0.32 - (x - 1)) < 1.8 && Math.abs(z) > 0) {
            color = z > 0 ? CLOTH : 0xd9ceb8;
          }
        }
        torso.set(x, y, z, color, color === CLOTH || color === CLOTH_S || color === 0xd9ceb8 ? 'scale' : 'fin');
      }
    }
  }
  // Center jagged swaddle tatters clear of legs + hip socket carve + dorsal spine knobs
  for (let y = 19; y <= 21; y++) {
    for (let x = -6; x <= 6; x++) {
      if (Math.abs(x) < 2) continue;
      for (let z = -5; z <= 5; z++) {
        torso.unset(x, y, z);
      }
    }
  }
  torso.fillBox(-1, 17, 2, 1, 20, 3, 0xd9ceb8, 'scale');
  torso.fillBox(-1, 17, -3, 1, 20, -2, CLOTH, 'scale');
  for (const sy of [29, 34, 39]) {
    const bz = getSurfaceZ(torso, 0, sy, -1) ?? -4;
    torso.fillBox(-1, sy, bz - 1, 1, sy + 1, bz, SKIN_S, 'fin');
  }

  // Fierce goblin-baby cranium with carved glowing crimson eyes, snarling fangs & pointed ears
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 7.5, 0, 7.4, 7.4, 6.8, SKIN, 'fin');
  headGrid.fillEllipsoid(0, 3.2, 1.4, 5.6, 3.6, 5.8, SKIN_L, 'fin');
  // Furrowed demon brow
  headGrid.fillBox(-5, 10, 5, -1, 11, 7, SKIN_S, 'fin');
  headGrid.fillBox(1, 10, 5, 5, 11, 7, SKIN_S, 'fin');
  // Wide snarling mouth with 4 ivory fangs
  headGrid.fillBox(-3, 2, 6, 3, 3, 7, 0x3b1318, 'fin');
  headGrid.set(-2, 2, 7, 0xf7f4eb, 'fin');
  headGrid.set(2, 2, 7, 0xf7f4eb, 'fin');
  headGrid.set(-1, 3, 7, 0xf7f4eb, 'fin');
  headGrid.set(1, 3, 7, 0xf7f4eb, 'fin');
  // Pointed goblin ears
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(
      side * 6.5,
      6.5,
      0,
      side * 11,
      9.5,
      -2,
      1.2,
      1.3,
      1.0,
      0.45,
      0.7,
      0.5,
      SKIN_S,
      'fin',
      0.4
    );
  }
  // Wild messy dark hair cap & tufts
  headGrid.fillEllipsoid(0, 12.2, -1.2, 7.2, 3.2, 6.4, HAIR, 'scale');
  for (const [tx, tz] of [
    [-3, 1],
    [0, 2],
    [3, 0],
    [-2, -3],
    [2, -3],
  ] as const) {
    headGrid.fillTaperedSegment(tx, 14, tz, tx * 1.2, 17, tz - 1, 1.1, 1.0, 1.1, 0.5, 0.6, 0.5, HAIR, 'scale', 0.4);
  }

  // Carve non-overlapping eye sockets at x = ±2..5, y = 7..9, z = 5..7
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 7; y <= 9; y++) {
        headGrid.unset(side * x, y, 5);
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
      }
    }
    eyesOpenGrid.fillBox(side * 2, 7, 6, side * 4, 8, 6, 0xff2b3d, 'emissive');
    eyesOpenGrid.set(side * 3, 8, 6, 0xffd1d6, 'emissive');
    eyesClosedGrid.fillBox(side * 2, 7, 6, side * 4, 7, 6, SKIN_D, 'fin');
  }

  // Outstretched clawed arms + ragged wrist cloth
  const leftArm = sculptFableArm(1, {
    upperColor: CLOTH,
    upperShade: CLOTH_S,
    upperLight: CLOTH,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    sleeveEndY: -4,
    armThick: 0.68,
    pose: 'clawed',
    clawColor: HAIR,
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: CLOTH,
    upperShade: CLOTH_S,
    upperLight: CLOTH,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    sleeveEndY: -4,
    armThick: 0.68,
    pose: 'clawed',
    clawColor: HAIR,
  });

  // Grounded barefoot clawed demon legs with steel ankle shackles
  const buildTiyanakLeg = (side: -1 | 1): VoxelSculptGrid => {
    const leg = sculptFableLeg(side, {
      legHipY,
      pantsColor: CLOTH,
      pantsLight: 0xd9ceb8,
      pantsShade: CLOTH_S,
      skinBase: SKIN,
      skinLight: SKIN_L,
      skinShade: SKIN_S,
      shoeColor: SKIN_S,
      shoeLight: SKIN,
      soleColor: SKIN_D,
      pantsEndY: -6,
      thighThick: 0.74,
      calfThick: 0.66,
      barefoot: true,
      clawColor: HAIR,
    });
    // Steel ankle shackle ring at y = -15..-14
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        if (Math.hypot(x, z) >= 2.2 && Math.hypot(x, z) <= 3.3) {
          leg.set(x, -15, z, 0x3b3f4a, 'brass');
        }
      }
    }
    return leg;
  };
  const leftLeg = buildTiyanakLeg(1);
  const rightLeg = buildTiyanakLeg(-1);

  return {
    definition: {
      id: 'tiyanak',
      name: 'Tiyanak',
      subtitle: 'Demonic Infant',
      unitClass: 'fables',
      rigArchetype: 'beast',
      bodyArchetype: 'sprite',
      bodyBuild: 'skinny',
      voxelScale: U,
      targetHeight: 1.95,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      headZ: 1,
      shadowRadius: 0.7,
      strideSpeed: 11.5,
      emissiveColor: 0xff2b3d,
      emissiveIntensity: 0.9,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.62, 0, 0.18],
      rightArmBaseRot: [-0.62, 0, -0.18],
      walkLegAmp: 0.42,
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

export function buildSigbinEntry(): UnitModelEntry {
  // Curved kangaroo-hyena shadow beast with digitigrade hind legs & ember vertebrae
  const U = 0.044;
  const legHipY = 27;
  const legX = 5.4;
  const shoulderX = 8.4;
  const shoulderY = 46;
  const headY = 48;

  const HIDE = 0x261f2e;
  const HIDE_L = 0x352b40;
  const HIDE_D = 0x17121c;
  const BONE = 0x7a7082;
  const BONE_D = 0x564e5e;
  const EMBER = 0xff6b2b;
  const CLAW = 0xe6dfd1;

  // S-curved prowling beast torso (hips around y=25, hunched chest arching forward up to neck at z=7..10)
  const torso = new VoxelSculptGrid();
  torso.fillSpline(
    [
      { x: 0, y: 27.5, z: -1.5, rx: 3.8, ry: 2.2, rz: 3.8 },
      { x: 0, y: 33, z: -0.5, rx: 6.8, ry: 5.5, rz: 5.8 },
      { x: 0, y: 41, z: 1.5, rx: 7.8, ry: 6.0, rz: 6.4 },
      { x: 0, y: 47, z: 4.5, rx: 6.0, ry: 4.4, rz: 5.6 },
      { x: 0, y: 50, z: 6.5, rx: 4.4, ry: 3.2, rz: 4.4 },
    ],
    (x, y, z) => {
      // Exposed bone ribcage grooves on front flanks & central ember sternum
      if (z > 4 && y >= 32 && y <= 43 && Math.abs(x) <= 1) {
        return y === 35 || y === 40 ? EMBER : BONE;
      }
      if (z > 2 && Math.abs(x) >= 2 && Math.abs(x) <= 6 && (y === 34 || y === 38 || y === 42)) {
        return BONE_D;
      }
      return z < -3 ? HIDE_D : z > 3 ? HIDE_L : HIDE;
    },
    (x, y, z) => (z > 4 && (y === 35 || y === 40) && Math.abs(x) <= 1 ? 'emissive' : 'scale'),
    14
  );
  // Hip socket clearance so digitigrade hind thighs pivot cleanly
  for (let y = 21; y <= 27; y++) {
    for (let x = -8; x <= 8; x++) {
      if (Math.abs(x) < 3) continue;
      for (let z = -8; z <= 8; z++) {
        torso.unset(x, y, z);
      }
    }
  }

  // Dorsal ash-bone vertebra crest & glowing ember gaps along hunched spine
  for (let i = 0; i < 6; i++) {
    const sy = 28 + i * 4;
    const sz = -6 + i * 1.1;
    torso.fillTaperedSegment(
      0,
      sy,
      sz + 1.5,
      0,
      sy + 1.8,
      sz - 2.6,
      1.3,
      1.4,
      1.3,
      0.5,
      0.7,
      0.5,
      i % 2 === 1 ? EMBER : BONE,
      i % 2 === 1 ? 'emissive' : 'scale',
      0.4
    );
  }

  // Hyena-wolf predator head with elongated snarling snout & tall curved bat-ears
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 6.5, 0, 6.2, 5.4, 6.4, HIDE, 'scale');
  // Elongated beast snout jutting forward z = 5..14
  headGrid.fillTaperedSegment(
    0,
    4.5,
    3,
    0,
    3.5,
    13.5,
    3.6,
    2.8,
    2.4,
    2.1,
    1.7,
    1.4,
    (_x, y, z) => (z >= 12 && y >= 4 ? 0x100b14 : HIDE_L),
    'scale',
    0.4
  );
  // Crimson maw + prominent bared fangs
  headGrid.fillBox(-2, 1, 11, 2, 2, 13, 0x8f2436, 'fin');
  headGrid.set(-2, 1, 13, CLAW, 'fin');
  headGrid.set(2, 1, 13, CLAW, 'fin');
  headGrid.set(-1, 2, 13, CLAW, 'fin');
  headGrid.set(1, 2, 13, CLAW, 'fin');

  // Tall flared bat-like ears with inner plum pinna
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(
      side * 5,
      9,
      -1,
      side * 9.5,
      20,
      -3,
      2.0,
      2.2,
      1.5,
      0.7,
      1.4,
      0.6,
      (x, _y, z) => (z > -1.8 && Math.abs(x) < side * 8.5 && Math.abs(x) > 5.5 ? 0x6b3a4b : HIDE_L),
      'scale',
      0.4
    );
  }

  // Carve non-overlapping glowing amber beast eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 6; y <= 8; y++) {
        headGrid.unset(side * x, y, 5);
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 6, 6, side * 5, 7, 6, EMBER, 'emissive');
    eyesOpenGrid.set(side * 4, 7, 6, 0xffe0a8, 'emissive');
    eyesClosedGrid.fillBox(side * 3, 6, 6, side * 5, 6, 6, HIDE_D, 'scale');
  }

  // Digitigrade reverse-jointed kangaroo-hyena hind legs grounded at y = -legHipY
  const buildDigitigradeLeg = (side: -1 | 1): VoxelSculptGrid => {
    const leg = new VoxelSculptGrid();
    leg.fillSpline(
      [
        { x: 0, y: 1.5, z: 0, rx: 3.4, ry: 3.0, rz: 3.6 },
        { x: side * 0.5, y: -7, z: 2.2, rx: 3.5, ry: 3.4, rz: 3.8 }, // Muscular thigh forward
        { x: side * 0.5, y: -15, z: -3.8, rx: 2.5, ry: 2.6, rz: 3.0 }, // Reverse-joint hock back
        { x: side * 0.4, y: -24, z: -0.5, rx: 2.0, ry: 2.0, rz: 2.2 }, // Slender lower shin forward
      ],
      (_x, y, z) => (z < -3.5 && y <= -13 && y >= -17 ? BONE : z > 1 ? HIDE_L : HIDE),
      'scale',
      24
    );
    // Bone hock spur & heavy 3-clawed shadow paw grounded at y = -27
    leg.set(0, -15, -7, BONE, 'scale');
    leg.fillBox(-2, -legHipY, -2, 2, -legHipY + 3, 5, HIDE_D, 'scale');
    for (const dx of [-2, 0, 2]) {
      leg.fillBox(dx, -legHipY, 5, dx, -legHipY + 1, 7, CLAW, 'fin');
    }
    return leg;
  };
  const leftLeg = buildDigitigradeLeg(1);
  const rightLeg = buildDigitigradeLeg(-1);

  // Tucked predatory clawed forelimbs (sleek dark shadow-hide without light forearms)
  const leftArm = sculptFableArm(1, {
    upperColor: HIDE,
    upperShade: HIDE_D,
    upperLight: HIDE_L,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    sleeveEndY: -8,
    armThick: 0.76,
    pose: 'clawed',
    clawColor: 0x3b3248,
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: HIDE,
    upperShade: HIDE_D,
    upperLight: HIDE_L,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    sleeveEndY: -8,
    armThick: 0.76,
    pose: 'clawed',
    clawColor: 0x3b3248,
  });

  // Long sinuous whip tail arcing back and up with glowing ember spines
  const tail = new VoxelSculptGrid();
  tail.fillSpline(
    [
      { x: 0, y: 0, z: 1.5, rx: 2.1, ry: 2.1, rz: 2.2 },
      { x: 0, y: 2, z: -7, rx: 1.7, ry: 1.7, rz: 2.0 },
      { x: 0, y: 6, z: -15, rx: 1.35, ry: 1.35, rz: 1.8 },
      { x: 0, y: 11, z: -21, rx: 1.0, ry: 1.0, rz: 1.4 },
      { x: 0, y: 14, z: -25, rx: 0.9, ry: 1.2, rz: 1.4 },
    ],
    (_x, y, z) => {
      if (z <= -22) return EMBER;
      if (Math.abs(z + 11) < 1.2 || Math.abs(z + 18) < 1.2) return EMBER;
      return y > 7 ? BONE_D : HIDE;
    },
    (_x, _y, z) => (z <= -22 || Math.abs(z + 11) < 1.2 || Math.abs(z + 18) < 1.2 ? 'emissive' : 'scale'),
    12
  );

  return {
    definition: {
      id: 'sigbin',
      name: 'Sigbin',
      subtitle: 'Shadow Beast',
      unitClass: 'fables',
      rigArchetype: 'beast',
      bodyArchetype: 'beast',
      bodyBuild: 'beast',
      voxelScale: U,
      targetHeight: 3.12,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      headZ: 7,
      strideSpeed: 10.5,
      emissiveColor: 0xff6b2b,
      emissiveIntensity: 0.9,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      tailPos: [0, 26, -3],
      leftArmBaseRot: [-0.88, 0, 0.16],
      rightArmBaseRot: [-0.88, 0, -0.16],
      walkLegAmp: 0.46,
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

export function buildAswangEntry(): UnitModelEntry {
  // Muscular nocturnal shapeshifter beast in jagged crimson-lined shadow shroud
  const U = 0.046;
  const legHipY = 32;
  const legX = 4.9;
  const shoulderX = 10.6;
  const shoulderY = 57;
  const headY = 62;

  const HIDE = 0x2a1f29;
  const HIDE_L = 0x3b2c3a;
  const HIDE_D = 0x1a121a;
  const CAPE = 0x140f17;
  const CRIMSON = 0x7d1424;
  const CLAW = 0xe8e0d5;

  const torso = new VoxelSculptGrid();
  // Muscular V-taper hunter torso + jagged flowing crimson-lined back shroud
  for (let y = 31; y <= 63; y++) {
    const t = (y - 31) / 32;
    const rx = t < 0.25 ? 7.2 : t < 0.82 ? 7.2 + ((t - 0.25) / 0.57) * 3.4 : 10.6 - ((t - 0.82) / 0.18) * 4.5;
    const rz = t < 0.25 ? 4.8 : t < 0.82 ? 4.8 + ((t - 0.25) / 0.57) * 1.5 : 6.3 - ((t - 0.82) / 0.18) * 1.8;

    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = HIDE;
        if (y <= 35) {
          color = Math.abs(x) >= 3 && (x + y) % 2 === 0 ? CRIMSON : CAPE;
        } else if (z > 3 && y >= 50 && y <= 58 && Math.abs(x) >= 2 && Math.abs(x) <= 7) {
          // Muscular sculpted chest pecs
          color = HIDE_L;
        } else if (z > 3 && y >= 38 && y <= 49 && Math.abs(x) <= 4) {
          // Ribbed hunter abs
          color = y % 3 === 0 ? HIDE_D : HIDE_L;
        } else if (y >= 59) {
          color = z > 0 ? HIDE_L : HIDE_D;
        } else if (z < -3) {
          color = CAPE;
        }
        torso.set(x, y, z, color, 'scale');
      }
    }
  }

  // Carve hip sockets so walking thighs never clip pelvis
  for (let y = 31; y <= 33; y++) {
    for (let x = -8; x <= 8; x++) {
      if (Math.abs(x) < 2) continue;
      for (let z = -6; z <= 6; z++) {
        torso.unset(x, y, z);
      }
    }
  }

  // Draped tattered crimson-lined cloak sweeping back cleanly clear of walking legs
  for (let y = 24; y <= 60; y++) {
    const t = (60 - y) / 36;
    const halfW = Math.round(9.2 - t * 2.2);
    const cz = Math.round(-5.5 - t * 5.2);
    for (let x = -halfW; x <= halfW; x++) {
      if (y <= 26 && Math.abs(x) % 3 === 1) continue; // Vertically connected jagged hem teeth
      torso.set(x, y, cz, HIDE_D, 'scale');
      torso.set(x, y, cz - 1, Math.abs(x) >= halfW - 1 || y <= 28 ? CRIMSON : CAPE, 'scale');
    }
  }
  // High collar shoulders framing neck
  for (const side of [-1, 1] as const) {
    torso.fillTaperedSegment(side * 6, 59, -3, side * 9, 65, -4, 2.0, 2.0, 1.5, 1.0, 1.2, 0.8, CRIMSON, 'scale', 0.4);
  }

  // Predator wolf-fiend skull with jutting snout, fangs, tufted midnight mane & crimson eyes
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8, 0, 7.2, 6.8, 7.2, HIDE, 'scale');
  // Predator snout
  headGrid.fillTaperedSegment(0, 4.5, 4, 0, 3.8, 11.5, 4.2, 3.2, 2.8, 2.4, 2.0, 1.6, HIDE_L, 'scale', 0.4);
  headGrid.fillBox(-3, 2, 10, 3, 3, 11, CRIMSON, 'fin');
  headGrid.set(-2, 2, 12, CLAW, 'fin');
  headGrid.set(2, 2, 12, CLAW, 'fin');
  // Tall pointed fiend ears & jagged midnight mane
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 6, 10, 0, side * 9.5, 19, -3, 1.8, 2.0, 1.5, 0.6, 1.2, 0.6, HIDE_L, 'scale', 0.4);
  }
  headGrid.fillEllipsoid(0, 13.5, -2.5, 6.8, 4.0, 6.5, CAPE, 'scale');
  headGrid.fillBox(-6, 1, -8, 6, 13, -5, CAPE, 'scale');

  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 7; y <= 9; y++) {
        headGrid.unset(side * x, y, 5);
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 7, 6, side * 5, 9, 6, 0xff2b3d, 'emissive');
    eyesOpenGrid.set(side * 4, 8, 6, 0xffc7cc, 'emissive');
    eyesClosedGrid.fillBox(side * 3, 8, 6, side * 5, 8, 6, HIDE_D, 'scale');
  }

  const leftArm = sculptFableArm(1, {
    upperColor: HIDE_D,
    upperShade: CAPE,
    upperLight: HIDE_L,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    cuffColor: CRIMSON,
    cuffFinish: 'scale',
    sleeveEndY: -9,
    armThick: 1.05,
    pose: 'clawed',
    clawColor: 0x3b2c3a,
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: HIDE_D,
    upperShade: CAPE,
    upperLight: HIDE_L,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    cuffColor: CRIMSON,
    cuffFinish: 'scale',
    sleeveEndY: -9,
    armThick: 1.05,
    pose: 'clawed',
    clawColor: 0x3b2c3a,
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: CAPE,
    pantsLight: HIDE_D,
    pantsShade: 0x0e0a10,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    shoeColor: HIDE_D,
    shoeLight: HIDE,
    soleColor: CAPE,
    trimColor: CRIMSON,
    pantsEndY: -18,
    thighThick: 1.08,
    calfThick: 1.02,
    barefoot: true,
    clawColor: CLAW,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: CAPE,
    pantsLight: HIDE_D,
    pantsShade: 0x0e0a10,
    skinBase: HIDE,
    skinLight: HIDE_L,
    skinShade: HIDE_D,
    shoeColor: HIDE_D,
    shoeLight: HIDE,
    soleColor: CAPE,
    trimColor: CRIMSON,
    pantsEndY: -18,
    thighThick: 1.08,
    calfThick: 1.02,
    barefoot: true,
    clawColor: CLAW,
  });

  // Lashed nocturnal tail attached smoothly at lower spine
  const tail = new VoxelSculptGrid();
  tail.fillSpline(
    [
      { x: 0, y: 0, z: 1.5, rx: 1.6, ry: 1.6, rz: 1.8 },
      { x: 0, y: 1.5, z: -7, rx: 1.2, ry: 1.2, rz: 1.4 },
      { x: 1.5, y: 4.5, z: -15, rx: 0.9, ry: 0.9, rz: 1.1 },
      { x: 0, y: 8.0, z: -20, rx: 0.7, ry: 0.8, rz: 0.9 },
    ],
    (_x, _y, z) => (z < -17 ? CRIMSON : HIDE),
    'scale',
    10
  );

  return {
    definition: {
      id: 'aswang',
      name: 'Aswang',
      subtitle: 'Nocturnal Shapeshifter',
      unitClass: 'fables',
      rigArchetype: 'beast',
      bodyArchetype: 'beast',
      bodyBuild: 'beast',
      voxelScale: U,
      targetHeight: 3.85,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      headZ: 2,
      strideSpeed: 9.8,
      emissiveColor: 0xff2b3d,
      emissiveIntensity: 0.9,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      tailPos: [0, 32, -4],
      leftArmBaseRot: [-0.42, 0, 0.16],
      rightArmBaseRot: [-0.42, 0, -0.16],
      walkLegAmp: 0.42,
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

export { lerpHex };
