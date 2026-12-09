import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  buildFableHumanoidHead,
  lerpHex,
  sculptFableArm,
  sculptFableLeg,
} from '../fableSculpt';
import { getSurfaceZ, paintSurfaceBox } from '../weaverSculpt';

const SKIN = 0xc98a5b;
const SKIN_L = 0xde9e6d;
const SKIN_S = 0x99603a;
const HAIR = 0x1c1410;

export function buildTsuperEntry(): UnitModelEntry {
  const U = 0.040;
  const legHipY = 36;
  const legX = 5.0;
  const shoulderX = 11.4;
  const shoulderY = 64;
  const headY = 70;

  const torso = new VoxelSculptGrid();
  const DENIM = 0x26354a;
  const DENIM_L = 0x334763;
  const DENIM_S = 0x1a2434;
  const POLO = 0x2b6cb5;
  const POLO_L = 0x3e82cf;
  const POLO_S = 0x1f508c;
  const BELT = 0x3b2416;
  const TOWEL_W = 0xf7f7f5;
  const TOWEL_S = 0xe3e1d8;

  // Chubby, pot-bellied jeepney driver torso (wide low belly bulge + gentler sloping shoulders, <= 0.9u depth)
  for (let y = 35; y <= 70; y++) {
    const t = (y - 35) / 35;
    let rx: number;
    let rzFront: number;
    let rzBack: number;
    let zShift = 0;

    if (t < 0.25) {
      // Wide padded hips & belted lower belly
      const u = t / 0.25;
      rx = 9.2 + u * 1.3;
      rzFront = 6.2 + u * 1.4;
      rzBack = 5.1 + u * 0.2;
      zShift = 1.0 + u * 1.1;
    } else if (t < 0.55) {
      // Peak protruding driver potbelly around navel/midriff (y ~ 44..54)
      const u = (t - 0.25) / 0.30;
      rx = 10.5 + Math.sin(u * Math.PI * 0.8) * 0.8;
      rzFront = 7.6 + Math.sin(u * Math.PI * 0.9) * 1.1;
      rzBack = 5.3 + u * 0.2;
      zShift = 2.1 + Math.sin(u * Math.PI * 0.85) * 1.1;
    } else if (t < 0.82) {
      // Belly softly tapers into padded chest & rounded sloping shoulders
      const u = (t - 0.55) / 0.27;
      rx = 11.1 - u * 1.0;
      rzFront = 8.1 - u * 2.2;
      rzBack = 5.5 - u * 0.2;
      zShift = 2.7 - u * 1.9;
    } else {
      const u = (t - 0.82) / 0.18;
      rx = 10.1 - u * 4.0;
      rzFront = 5.9 - u * 1.8;
      rzBack = 5.3 - u * 1.5;
      zShift = 0.8 * (1 - u);
    }

    const maxXi = Math.ceil(rx);
    const minZi = Math.floor(zShift - rzBack);
    const maxZi = Math.ceil(zShift + rzFront);
    for (let x = -maxXi; x <= maxXi; x++) {
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceRad = Math.sqrt(Math.max(0, 1 - xTerm));
      const sliceFront = zShift + rzFront * sliceRad;
      const sliceBack = zShift - rzBack * sliceRad;

      for (let z = minZi; z <= maxZi; z++) {
        const dz = z - zShift;
        const rzActive = dz > 0 ? rzFront : rzBack;
        if (xTerm + (dz / rzActive) ** 2 > 1.0) continue;

        const isFrontSurface = z >= sliceFront - 2.1;
        const isBackSurface = z <= sliceBack + 2.0;

        let color = POLO;
        let finish: 'scale' | 'fin' | 'brass' = 'scale';

        if (y <= 41) {
          // Denim jeans & back pockets
          color = isFrontSurface ? DENIM_L : isBackSurface ? DENIM_S : DENIM;
          if (y >= 36 && y <= 40 && isBackSurface && Math.abs(x) >= 2 && Math.abs(x) <= 5) {
            color = DENIM_S;
          }
        } else if (y <= 44) {
          // Leather belt + central brass buckle seated on curved belly surface
          color = BELT;
          if (isFrontSurface && Math.abs(x) <= 2) {
            color = Math.abs(x) <= 1 && y === 43 ? 0xe6b84d : 0xdca84a;
            finish = 'brass';
          }
        } else if (y >= 67) {
          // Short thicker neck rising from polo collar
          if (Math.abs(x) <= 3 && Math.abs(dz) <= 3) {
            color = dz > 0 ? SKIN_L : SKIN;
            finish = 'fin';
          } else {
            color = POLO_S;
          }
        } else {
          // Blue polo shirt with placket, buttons & collar lapels curving over belly
          if (isFrontSurface && Math.abs(x) <= 1) {
            color = POLO_S;
            if (x === 0 && (y === 53 || y === 58 || y === 63)) {
              color = 0xf4f1ea;
            }
          } else if (y >= 63 && isFrontSurface && Math.abs(x) >= 2 && Math.abs(x) <= 4) {
            color = POLO_S;
          } else {
            color = isFrontSurface ? POLO_L : isBackSurface ? POLO_S : POLO;
          }
        }

        torso.set(x, y, z, color, finish);
      }
    }
  }

  // Left-chest shirt pocket & sculpted red driver pen snapped flush onto rounded chest surface
  paintSurfaceBox(torso, -6, -3, 55, 60, 1, 0, (_x, y) => (y === 60 ? POLO_L : POLO_S), 'scale');
  const pocketZ = getSurfaceZ(torso, -5, 59, 1) ?? 7;
  torso.fillBox(-5, 59, pocketZ, -5, 62, pocketZ + 1, 0xc9352b, 'scale');
  torso.set(-5, 62, pocketZ + 1, 0xdca84a, 'brass');

  // Leather fare-coin pouch on right hip (-X) + steel key ring on left (+X) seated solidly on wide hip
  torso.fillEllipsoid(-9.8, 41.5, 1.5, 2.2, 2.8, 2.6, 0x4d2f1d, 'scale');
  torso.fillBox(-11, 43, 0, -9, 44, 3, 0x382012, 'scale');
  torso.set(-12, 42, 1, 0xdca84a, 'brass');

  torso.fillBox(10, 41, 1, 10, 43, 2, 0xc2ccd6, 'brass');
  torso.fillBox(10, 39, 1, 10, 40, 2, 0xdca84a, 'brass');

  // Classic crisp white/red/blue striped "Good Morning" shoulder towel draped flush over +X padded shoulder
  const tFrontLow = (getSurfaceZ(torso, 6, 49, 1) ?? 7) + 0.3;
  const tFrontMid = (getSurfaceZ(torso, 6, 58, 1) ?? 7) + 0.3;
  const tBackMid = (getSurfaceZ(torso, 6, 58, -1) ?? -5) - 0.3;
  const tBackLow = (getSurfaceZ(torso, 6, 50, -1) ?? -5) - 0.3;
  torso.fillSpline(
    [
      { x: 5.8, y: 49, z: tFrontLow, rx: 2.3, ry: 1.6, rz: 1.1 },
      { x: 5.8, y: 58, z: tFrontMid, rx: 2.4, ry: 1.8, rz: 1.1 },
      { x: 5.8, y: 66.8, z: 3.6, rx: 2.4, ry: 1.2, rz: 1.7 },
      { x: 5.8, y: 67.4, z: -2.2, rx: 2.4, ry: 1.2, rz: 1.8 },
      { x: 5.8, y: 58, z: tBackMid, rx: 2.3, ry: 1.8, rz: 1.1 },
      { x: 5.8, y: 50, z: tBackLow, rx: 2.2, ry: 1.5, rz: 1.1 },
    ],
    (_x, y, z) => {
      if (y === 51 || y === 52) return 0xc9352b;
      if (y === 49) return 0x224c82;
      return z < -3 ? TOWEL_S : TOWEL_W;
    },
    'scale',
    12
  );

  // Friendly round face with fuller cheeks + handlebar mustache + jeepney cap
  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildFableHumanoidHead({
    archetype: 'maleWarrior',
    hairStyle: 'tsuperCrop',
    hatFit: 'cap',
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    hairDeep: HAIR,
    hairMid: 0x2b1e16,
    hairHigh: 0x3b2a20,
    irisDeep: 0x1a110b,
    irisBright: 0x422a1b,
    lipColor: 0x7d472e,
    lipHighlight: 0x995a3d,
    mustache: true,
    scarLeft: false,
    plumpCheeks: true,
  });

  // Sculpted jeepney driver cap seated cleanly above brow (rounded crown, zero boxy temple overhangs)
  headGrid.fillEllipsoid(0, 15.6, -0.4, 8.8, 3.2, 8.8, 0x1e2b42, 'scale');
  headGrid.fillEllipsoid(0, 14.0, -0.6, 8.6, 1.8, 8.5, 0x1e2b42, 'scale');
  // Yellow visor curving forward at y = 13..14
  for (let x = -7; x <= 7; x++) {
    const zReach = Math.round(10.5 - (x * x) * 0.06);
    for (let z = 6; z <= zReach; z++) {
      headGrid.set(x, 13, z, z === zReach ? 0xdca84a : 0xf2c94c, 'scale');
    }
  }
  // Philippine sun emblem crest on cap front (y = 15..17, z = 7..8)
  headGrid.fillBox(-2, 15, 7, 2, 17, 7, 0xf2c94c, 'scale');
  headGrid.fillBox(-1, 15, 8, 1, 16, 8, 0xc9352b, 'scale');
  headGrid.set(0, 16, 8, 0xf0c96e, 'brass');
  headGrid.set(0, 19, 0, 0xf2c94c, 'brass');

  const leftArm = sculptFableArm(1, {
    upperColor: POLO,
    upperShade: POLO_S,
    upperLight: POLO_L,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    sleeveEndY: -10,
    wristWatchColor: 0xcfd8e3,
    armThick: 1.18,
    pose: 'relaxed',
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: POLO,
    upperShade: POLO_S,
    upperLight: POLO_L,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    sleeveEndY: -10,
    armThick: 1.18,
    pose: 'relaxed',
  });
  // Chrome mechanic wrench & spare golden-brass hex lug-nut gripped in right hand ([-1, -22, 2])
  rightArm.fillBox(-2, -22, -1, 0, -21, 10, 0xc2ccd6, 'brass');
  rightArm.fillBox(-4, -22, 10, 2, -21, 12, 0xc2ccd6, 'brass');
  rightArm.fillBox(-4, -22, 12, -2, -21, 15, 0xe6edf5, 'brass');
  rightArm.fillBox(1, -22, 12, 2, -21, 15, 0xe6edf5, 'brass');
  rightArm.fillBox(-3, -23, 3, -2, -21, 5, 0xdca84a, 'brass');

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: DENIM,
    pantsLight: DENIM_L,
    pantsShade: DENIM_S,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: 0x241913,
    shoeLight: 0x3b291e,
    soleColor: 0x161c26,
    pantsEndY: -28,
    thighThick: 1.18,
    calfThick: 1.08,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: DENIM,
    pantsLight: DENIM_L,
    pantsShade: DENIM_S,
    skinBase: SKIN,
    skinLight: SKIN_L,
    skinShade: SKIN_S,
    shoeColor: 0x241913,
    shoeLight: 0x3b291e,
    soleColor: 0x161c26,
    pantsEndY: -28,
    thighThick: 1.18,
    calfThick: 1.08,
  });

  return {
    definition: {
      id: 'tsuper',
      name: 'Tsuper',
      subtitle: 'Jeepney Driver',
      unitClass: 'fables',
      rigArchetype: 'biped',
      bodyArchetype: 'civic',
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
      leftArmBaseRot: [-0.14, 0, 0.16],
      rightArmBaseRot: [-0.2, 0, -0.16],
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

export function buildMusikeroEntry(): UnitModelEntry {
  const U = 0.0385;
  const legHipY = 36;
  const legX = 3.9;
  const shoulderX = 8.4;
  const shoulderY = 63;
  const headY = 69;

  const FAIR = 0xd69e74;
  const FAIR_L = 0xe8b68e;
  const FAIR_S = 0xa8714a;
  const SHIRT = 0xf4efe4;
  const SHIRT_S = 0xdcd2bc;
  const VEST = 0x73232c;
  const VEST_D = 0x54181f;
  const VEST_L = 0x8f2d38;
  const PANTS = 0x222026;
  const STRAP = 0x3b2112;

  // Skinny, narrow-framed indie folk musician torso (y = 35..69)
  const torso = new VoxelSculptGrid();
  for (let y = 35; y <= 69; y++) {
    const t = (y - 35) / 34;
    let rx: number;
    let rz: number;
    if (t < 0.25) {
      rx = 5.6 - (t / 0.25) * 0.7;
      rz = 3.5 - (t / 0.25) * 0.3;
    } else if (t < 0.82) {
      const u = (t - 0.25) / 0.57;
      rx = 4.9 + u * 2.8;
      rz = 3.2 + u * 0.7;
    } else {
      const u = (t - 0.82) / 0.18;
      rx = 7.7 - u * 4.4;
      rz = 3.9 - u * 1.4;
    }

    const maxXi = Math.ceil(rx);
    const maxZi = Math.ceil(rz);
    for (let x = -maxXi; x <= maxXi; x++) {
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceFront = rz * Math.sqrt(Math.max(0, 1 - xTerm));
      for (let z = -maxZi; z <= maxZi; z++) {
        if (xTerm + (z / rz) ** 2 > 1.0) continue;
        const isFrontShell = z >= sliceFront - 1.5;

        let color = SHIRT;
        let finish: 'scale' | 'fin' | 'brass' = 'scale';

        if (y <= 41) {
          color = z > 1 ? 0x2e2b33 : PANTS;
        } else if (y <= 43) {
          color = 0x1c1512;
          if (isFrontShell && Math.abs(x) <= 1) {
            color = 0xe6be54;
            finish = 'brass';
          }
        } else if (y >= 66) {
          if (Math.abs(x) <= 2 && Math.abs(z) <= 2) {
            color = z > 0 ? FAIR_L : FAIR;
            finish = 'fin';
          } else {
            color = SHIRT_S;
          }
        } else {
          // Open burgundy brocade vest over white rolled-sleeve shirt
          const inShirtV = z > 0 && Math.abs(x) <= (y > 57 ? 2 : 1);
          if (inShirtV) {
            color = Math.abs(x) === 0 ? SHIRT_S : SHIRT;
          } else {
            color = z > 1 && Math.abs(x) <= 3 ? VEST_L : z < -1 ? VEST_D : VEST;
            if (isFrontShell && Math.abs(x) === 2 && (y === 48 || y === 53 || y === 58)) {
              color = 0xe6be54;
              finish = 'brass';
            }
          }
        }

        torso.set(x, y, z, color, finish);
      }
    }
  }

  const backCinchZ = (() => {
    for (let z = -8; z <= 0; z++) {
      if (torso.has(0, 47, z)) return z;
    }
    return -3;
  })();
  // Back vest cinch + brass buckle flush on narrow spine
  torso.fillBox(-2, 47, backCinchZ - 1, 2, 48, backCinchZ, VEST_D, 'scale');
  torso.set(0, 47, backCinchZ - 1, 0xe6be54, 'brass');
  torso.set(0, 48, backCinchZ - 1, 0xe6be54, 'brass');

  const frontZ = (x: number, y: number) => {
    for (let z = 8; z >= -6; z--) if (torso.has(x, y, z)) return z;
    return 3;
  };
  const backZ = (x: number, y: number) => {
    for (let z = -8; z <= 6; z++) if (torso.has(x, y, z)) return z;
    return -3;
  };

  // Diagonal leather guitar strap hugging skinny torso
  torso.fillSpline(
    [
      { x: 4.4, y: 65.5, z: -1.0, rx: 1.2, ry: 0.9, rz: 1.5 },
      { x: 3.5, y: 60, z: frontZ(4, 60) + 0.5, rx: 1.1, ry: 0.9, rz: 0.9 },
      { x: 1.2, y: 54, z: frontZ(1, 54) + 0.5, rx: 1.1, ry: 0.9, rz: 0.9 },
      { x: -1.5, y: 47, z: frontZ(-1, 47) + 0.5, rx: 1.1, ry: 0.9, rz: 0.9 },
      { x: -4.4, y: 45, z: backZ(-4, 45) - 0.5, rx: 1.1, ry: 0.9, rz: 0.9 },
      { x: 0.5, y: 55, z: backZ(1, 55) - 0.5, rx: 1.1, ry: 0.9, rz: 0.9 },
      { x: 4.4, y: 65.5, z: -1.0, rx: 1.2, ry: 0.9, rz: 1.5 },
    ],
    (_x, y, z) => (y >= 60 && y <= 62 && z > 1 ? 0xe6be54 : STRAP),
    (_x, y, z) => (y >= 60 && y <= 62 && z > 1 ? 'brass' : 'scale'),
    10
  );

  // High-res 2x sculpted acoustic guitar in torsoProp space (z=3 remains dedicated brass string course)
  const guitar = new VoxelSculptGrid();
  const ROSEWOOD = 0x6b3819;
  const ROSEWOOD_D = 0x42220e;
  const SPRUCE = 0xd99b52;
  const CREAM = 0xf4efe4;
  // Lower & upper rounded bouts + pinched waist (z = -2..2, y = -15..15)
  for (let y = -15; y <= 15; y++) {
    const boutR =
      y < -2
        ? 10.6 * Math.sqrt(Math.max(0.08, 1 - ((y + 7.8) / 8.0) ** 2))
        : y < 3
          ? 6.4 + Math.abs(y) * 0.65
          : 9.0 * Math.sqrt(Math.max(0.08, 1 - ((y - 8.8) / 7.0) ** 2));
    const maxXi = Math.ceil(boutR);
    for (let x = -maxXi; x <= maxXi; x++) {
      for (let z = -2; z <= 2; z++) {
        const edge = Math.abs(x) >= maxXi - 1.0 || Math.abs(y) >= 14;
        if (z === 2) {
          guitar.set(x, y, z, edge ? CREAM : SPRUCE, 'scale');
        } else {
          guitar.set(x, y, z, z === -2 ? ROSEWOOD_D : ROSEWOOD, 'scale');
        }
      }
    }
  }
  // Larger soundhole (dark hollow), golden rosette ring & tortoise pickguard
  for (let x = -5; x <= 5; x++) {
    for (let y = 0; y <= 10; y++) {
      const d = Math.hypot(x, y - 5);
      if (d <= 3.3) {
        guitar.set(x, y, 2, 0x1a0f08, 'scale');
      } else if (d <= 4.7) {
        guitar.set(x, y, 2, 0xe6be54, 'brass');
      }
    }
  }
  guitar.fillBox(3, -2, 3, 6, 3, 3, 0x5c1f16, 'scale');
  // Rosewood bridge + cream saddle
  guitar.fillBox(-5, -9, 3, 5, -7, 3, 0x3b1f0e, 'scale');
  guitar.fillBox(-4, -8, 3, 4, -8, 3, CREAM, 'scale');
  // Long mahogany neck, ebony fretboard, steel frets & cream nut (y = 15..37)
  guitar.fillBox(-2, 15, 0, 2, 36, 1, 0x5c3116, 'scale');
  guitar.fillBox(-2, 13, 2, 2, 36, 2, 0x241710, 'scale');
  guitar.fillBox(-2, 36, 2, 2, 36, 2, CREAM, 'scale');
  for (const fy of [18, 22, 26, 30, 33]) {
    guitar.fillBox(-2, fy, 2, 2, fy, 2, 0xd9e4ec, 'brass');
  }
  // Sculpted continuous brass string courses on z = 3 spanning bridge (-7) to nut (+36)
  guitar.fillBox(-1, -7, 3, -1, 36, 3, 0xe6be54, 'brass');
  guitar.fillBox(1, -7, 3, 1, 36, 3, 0xe6be54, 'brass');
  // Headstock & brass tuning keys
  guitar.fillBox(-3, 37, 0, 3, 44, 2, ROSEWOOD_D, 'scale');
  for (const py of [38, 41, 43]) {
    guitar.fillBox(-4, py, 1, -4, py + 1, 1, 0xe6be54, 'brass');
    guitar.fillBox(4, py, 1, 4, py + 1, 1, 0xe6be54, 'brass');
  }

  // Head + Goatee + Woven Buntal straw hat
  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildFableHumanoidHead({
    archetype: 'maleLean',
    hairStyle: 'indieShag',
    hatFit: 'wideHat',
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: 0xc48a62,
    hairDeep: HAIR,
    hairMid: 0x2b1e16,
    hairHigh: 0x3b2a20,
    irisDeep: 0x241710,
    irisBright: 0x4f3425,
    lipColor: 0x8c4f3d,
    lipHighlight: 0xa6634f,
    goatee: true,
  });

  // Woven Buntal hat brim & pinched crown seated cleanly at y = 14..22
  const STRAW = 0xd9ba73;
  const STRAW_S = 0xc29e53;
  for (let x = -13; x <= 13; x++) {
    for (let z = -13; z <= 13; z++) {
      const r = Math.hypot(x, z);
      if (r <= 12.6) {
        headGrid.set(x, 15, z, r > 11.2 ? STRAW_S : STRAW, 'scale');
      }
      if (r <= 8.5) {
        for (let y = 16; y <= 21; y++) {
          if (y === 16 || y === 17) {
            headGrid.set(x, y, z, VEST, 'scale');
          } else if (y === 21 && r > 6.5) {
            continue;
          } else {
            headGrid.set(x, y, z, y === 21 ? STRAW_S : STRAW, 'scale');
          }
        }
      }
    }
  }
  // Crimson ribbon bow on hat side
  headGrid.fillBox(8, 16, -2, 9, 17, 2, VEST_L, 'scale');

  const leftArm = sculptFableArm(1, {
    upperColor: SHIRT,
    upperShade: SHIRT_S,
    upperLight: 0xffffff,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    sleeveEndY: -10,
    armThick: 0.74,
    pose: 'guitarFret',
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: SHIRT,
    upperShade: SHIRT_S,
    upperLight: 0xffffff,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    sleeveEndY: -10,
    cuffColor: 0xf0c96e,
    cuffFinish: 'brass',
    armThick: 0.74,
    pose: 'guitarStrum',
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: 0x333038,
    pantsShade: 0x16141a,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x211914,
    shoeLight: 0x382a20,
    soleColor: 0x14100d,
    pantsEndY: -29,
    thighThick: 0.8,
    calfThick: 0.75,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: PANTS,
    pantsLight: 0x333038,
    pantsShade: 0x16141a,
    skinBase: FAIR,
    skinLight: FAIR_L,
    skinShade: FAIR_S,
    shoeColor: 0x211914,
    shoeLight: 0x382a20,
    soleColor: 0x14100d,
    pantsEndY: -29,
    thighThick: 0.8,
    calfThick: 0.75,
  });

  // Cohesive golden harmonic ribbon orbiting high around crown/shoulders cleanly
  const aura = new VoxelSculptGrid();
  const arcPts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
  for (let i = 0; i <= 16; i++) {
    const ang = (i / 16) * Math.PI * 1.45;
    arcPts.push({
      x: Math.cos(ang) * 15,
      y: Math.sin(ang * 2) * 2.0,
      z: Math.sin(ang) * 15,
      rx: 0.75,
      ry: 0.75,
      rz: 0.75,
    });
  }
  aura.fillSpline(
    arcPts,
    (_x, y) => (y > 0.5 ? 0xffe073 : lerpHex(0xe6be54, 0xffe073, 0.5)),
    (_x, y) => (y > 0.5 ? 'emissive' : 'brass'),
    14
  );

  return {
    definition: {
      id: 'musikero',
      name: 'Musikero',
      subtitle: 'Musician',
      unitClass: 'fables',
      rigArchetype: 'biped',
      bodyArchetype: 'agile',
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
      emissiveColor: 0xffe073,
      emissiveIntensity: 0.95,
      armSwingScale: 0,
      rightArmStrumAmp: 0.08,
      torso: [],
      torsoProp: {
        pos: [-2.2, 48.0, 9.8],
        rot: [0, 0, -0.82],
        boxes: [],
      },
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [0, 0, 0],
      rightArmBaseRot: [0, 0, 0],
      auraPos: [0, 84, 0],
      sculpted: {
        torso,
        torsoProp: guitar,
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
