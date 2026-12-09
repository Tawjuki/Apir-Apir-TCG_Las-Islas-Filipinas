import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  lerpHex,
  sculptFableArm,
  sculptFableLeg,
} from '../fableSculpt';
import { getSurfaceZ, paintSurfaceBox } from '../weaverSculpt';

export function buildBerberokaEntry(): UnitModelEntry {
  // Colossal swamp water-ogre potbelly brute (>= 4.7u) with hanging belly, bamboo canteen & tusks
  const U = 0.062;
  const legHipY = 33;
  const legX = 7.8;
  const shoulderX = 13.8;
  const shoulderY = 58;
  const headY = 65;

  const SWAMP = 0x3b6e44;
  const SWAMP_L = 0x4f8a59;
  const SWAMP_D = 0x264a2d;
  const BELLY = 0x628f52;
  const MOSS = 0x2e4d26;
  const REED = 0xb89656;
  const CANTEEN = 0x8f6234;
  const TUSK = 0xf2ebd9;

  // Massive forward-hanging potbelly swamp ogre torso (y = 30..67)
  const torso = new VoxelSculptGrid();
  for (let y = 30; y <= 67; y++) {
    const t = (y - 30) / 37;
    const belly = Math.sin(Math.min(1, t / 0.82) * Math.PI);
    let rx: number;
    if (t < 0.45) {
      rx = 13.0 + Math.sin((t / 0.45) * Math.PI * 0.5) * 2.8;
    } else if (t < 0.82) {
      rx = 15.8 - ((t - 0.45) / 0.37) * 3.0;
    } else {
      rx = 12.8 - ((t - 0.82) / 0.18) * 5.2;
    }
    const rzFront = t < 0.82 ? 9.2 + belly * 3.2 : 9.2 - ((t - 0.82) / 0.18) * 3.2;
    const rzBack = t < 0.82 ? 7.6 + belly * 0.8 : 7.6 - ((t - 0.82) / 0.18) * 2.6;
    const zShift = t < 0.82 ? 1.4 + belly * 2.4 : 1.4 * (1 - (t - 0.82) / 0.18);

    const maxXi = Math.ceil(rx);
    const minZi = Math.floor(zShift - rzBack);
    const maxZi = Math.ceil(zShift + rzFront);
    for (let x = -maxXi; x <= maxXi; x++) {
      const groove = y >= 50 && y <= 60 && Math.abs(x) <= 1 ? 0.96 : 1.0;
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceRad = Math.sqrt(Math.max(0, 1 - xTerm));
      const sliceFront = zShift + rzFront * groove * sliceRad;
      const sliceBack = zShift - rzBack * sliceRad;

      for (let z = minZi; z <= maxZi; z++) {
        const dz = z - zShift;
        const rzActive = dz > 0 ? rzFront * groove : rzBack;
        if (xTerm + (dz / rzActive) ** 2 > 1.0) continue;

        const isFrontSurface = z >= sliceFront - 2.6;
        const isBackSurface = z <= sliceBack + 2.4;

        let color = SWAMP;
        if (y <= 38) {
          // Mossy swamp loincloth + braided reed belt
          color = y === 38 ? REED : MOSS;
        } else if (isFrontSurface && y >= 51 && y <= 60 && Math.abs(x) >= 2 && Math.abs(x) <= 9) {
          color = SWAMP_L;
        } else if (isFrontSurface && y >= 39 && y <= 50 && Math.abs(x) <= 7) {
          // Round bulging frog-ogre potbelly
          color = BELLY;
        } else if (y >= 62) {
          color = dz > 0 ? SWAMP_L : SWAMP_D;
        } else if (isBackSurface) {
          color = SWAMP_D;
        }
        torso.set(x, y, z, color, y <= 38 ? 'scale' : 'fin');
      }
    }
  }

  // Diagonal woven reed baldric flush-snapped to potbelly front/back surface
  const frontTopZ = getSurfaceZ(torso, 4, 56, 1) ?? 12;
  const frontMidZ = getSurfaceZ(torso, -3, 46, 1) ?? 15;
  const backMidZ = getSurfaceZ(torso, -4, 49, -1) ?? -7;
  torso.fillSpline(
    [
      { x: 6, y: 63, z: 0, rx: 1.8, ry: 1.2, rz: 2.0 },
      { x: 4, y: 56, z: frontTopZ - 0.1, rx: 1.5, ry: 1.2, rz: 1.5 },
      { x: -3, y: 46, z: frontMidZ - 0.1, rx: 1.5, ry: 1.2, rz: 1.5 },
      { x: -11, y: 40, z: 3, rx: 1.6, ry: 1.3, rz: 1.8 },
      { x: -4, y: 49, z: backMidZ + 0.1, rx: 1.5, ry: 1.2, rz: 1.5 },
      { x: 6, y: 63, z: 0, rx: 1.8, ry: 1.2, rz: 2.0 },
    ],
    REED,
    'scale',
    16
  );
  for (let y = 41; y <= 62; y++) {
    const cx = Math.round(-9 + ((y - 41) / 21) * 14);
    paintSurfaceBox(torso, cx - 1, cx + 1, y, y, 1, 0, REED, 'scale');
  }
  // 2x sculpted bamboo canteen flask anchored securely onto rear-right hip (-X, -Z) clear of arm swing
  torso.fillEllipsoid(-15.2, 41, -2.6, 4.6, 6.2, 4.2, CANTEEN, 'scale');
  torso.fillBox(-15, 47, -3, -13, 50, -1, 0x5c3c1e, 'scale');
  // Marsh reed bundles & moss fins sprouting along back surface
  for (const [rx, ry] of [
    [-8, 63],
    [8, 63],
    [0, 61],
  ] as const) {
    const rz = (getSurfaceZ(torso, rx, ry, -1) ?? -5) + 1;
    torso.fillTaperedSegment(rx, ry, rz, rx * 1.15, ry + 11, rz - 4, 1.3, 1.1, 1.3, 0.5, 0.6, 0.5, MOSS, 'scale', 0.4);
  }

  // Broad frog-ogre brute cranium with curved ivory tusks, webbed gill-fin ears & glowing amber eyes
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 8.2, -0.2, 8.2, 7.6, 8.2, SWAMP, 'fin');
  headGrid.fillEllipsoid(0, 3.6, 1.8, 7.4, 4.2, 7.2, SWAMP_L, 'fin');
  // Rounded sunken swamp-ogre brow ridges instead of boxy flat slab
  headGrid.fillEllipsoid(-3.8, 11.4, 6.2, 3.2, 1.4, 2.2, SWAMP_D, 'fin');
  headGrid.fillEllipsoid(3.8, 11.4, 6.2, 3.2, 1.4, 2.2, SWAMP_D, 'fin');
  // Wide snarling mouth + huge curved ivory tusks
  headGrid.fillBox(-5, 2, 8, 5, 3, 9, 0x2a1414, 'fin');
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 4.5, 2.5, 8.5, side * 5.2, 7.2, 10.2, 1.1, 1.1, 1.1, 0.45, 0.6, 0.45, TUSK, 'fin', 0.35);
    // Webbed swamp gill-fin ears
    headGrid.fillTaperedSegment(side * 8, 7, -1, side * 12.5, 10, -3, 1.6, 2.6, 1.2, 0.7, 1.4, 0.6, MOSS, 'scale', 0.4);
    // Short stubby marsh horns
    headGrid.fillTaperedSegment(side * 5, 13, 1, side * 7, 18, -1, 1.4, 1.3, 1.4, 0.5, 0.7, 0.5, REED, 'scale', 0.4);
  }

  // Carve non-overlapping amber-gold brute eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 6; x++) {
      for (let y = 7; y <= 10; y++) {
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
        headGrid.unset(side * x, y, 9);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 8, 8, side * 5, 9, 8, 0xffb330, 'emissive');
    eyesOpenGrid.set(side * 4, 8, 8, 0x1a120a, 'fin');
    eyesClosedGrid.fillBox(side * 3, 8, 8, side * 5, 8, 8, SWAMP_D, 'fin');
  }

  const leftArm = sculptFableArm(1, {
    upperColor: MOSS,
    upperShade: SWAMP_D,
    upperLight: SWAMP_L,
    skinBase: SWAMP,
    skinLight: SWAMP_L,
    skinShade: SWAMP_D,
    cuffColor: REED,
    cuffFinish: 'scale',
    sleeveEndY: -8,
    armThick: 1.42,
    pose: 'clawed',
    clawColor: SWAMP_D,
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: MOSS,
    upperShade: SWAMP_D,
    upperLight: SWAMP_L,
    skinBase: SWAMP,
    skinLight: SWAMP_L,
    skinShade: SWAMP_D,
    cuffColor: REED,
    cuffFinish: 'scale',
    sleeveEndY: -8,
    armThick: 1.42,
    pose: 'clawed',
    clawColor: SWAMP_D,
  });

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: MOSS,
    pantsLight: SWAMP,
    pantsShade: SWAMP_D,
    skinBase: SWAMP,
    skinLight: SWAMP_L,
    skinShade: SWAMP_D,
    shoeColor: SWAMP_D,
    shoeLight: SWAMP,
    soleColor: MOSS,
    trimColor: REED,
    pantsEndY: -12,
    thighThick: 1.42,
    calfThick: 1.32,
    hipZOffset: 1.4,
    barefoot: true,
    clawColor: TUSK,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: MOSS,
    pantsLight: SWAMP,
    pantsShade: SWAMP_D,
    skinBase: SWAMP,
    skinLight: SWAMP_L,
    skinShade: SWAMP_D,
    shoeColor: SWAMP_D,
    shoeLight: SWAMP,
    soleColor: MOSS,
    trimColor: REED,
    pantsEndY: -12,
    thighThick: 1.42,
    calfThick: 1.32,
    hipZOffset: 1.4,
    barefoot: true,
    clawColor: TUSK,
  });

  return {
    definition: {
      id: 'berberoka',
      name: 'Berberoka',
      subtitle: 'Swamp Giant',
      unitClass: 'fables',
      rigArchetype: 'brute',
      bodyArchetype: 'colossus',
      bodyBuild: 'colossus',
      voxelScale: U,
      targetHeight: 5.3,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      strideSpeed: 6.4,
      emissiveColor: 0xffb330,
      emissiveIntensity: 0.85,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.22, 0, 0.26],
      rightArmBaseRot: [-0.22, 0, -0.4],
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

export function buildBatibatEntry(): UnitModelEntry {
  // Colossal bottom-heavy pear Balete Tree-Spirit Giant (>= 4.7u, ~6.2u) with gnarled bark & glowing amber sap
  const U = 0.069;
  const legHipY = 34;
  const legX = 7.8;
  const shoulderX = 12.6;
  const shoulderY = 59;
  const headY = 66;

  const BARK = 0x3b2a1e;
  const BARK_L = 0x523c2c;
  const BARK_D = 0x261a12;
  const MOSS = 0x2d5426;
  const LEAF = 0x427834;
  const FUNGUS = 0xc96b2c;
  const SAP = 0xffa630;
  const TUSK = 0xe8dec8;

  const torso = new VoxelSculptGrid();
  for (let y = 31; y <= 68; y++) {
    const t = (y - 31) / 37;
    const sag = Math.sin(Math.min(1, t / 0.75) * Math.PI * 0.85);
    let rx: number;
    if (t < 0.32) {
      rx = 14.6 + (t / 0.32) * 1.2;
    } else if (t < 0.82) {
      rx = 15.8 - ((t - 0.32) / 0.5) * 4.2;
    } else {
      rx = 11.6 - ((t - 0.82) / 0.18) * 4.6;
    }
    const rzFront = t < 0.82 ? 9.8 + sag * 2.2 - t * 1.2 : 8.6 - ((t - 0.82) / 0.18) * 2.8;
    const rzBack = t < 0.82 ? 8.2 - t * 0.8 : 7.4 - ((t - 0.82) / 0.18) * 2.4;
    const zShift = t < 0.82 ? 1.8 + sag * 1.6 - t * 1.0 : 0.8 * (1 - (t - 0.82) / 0.18);

    const maxXi = Math.ceil(rx);
    const minZi = Math.floor(zShift - rzBack);
    const maxZi = Math.ceil(zShift + rzFront);
    for (let x = -maxXi; x <= maxXi; x++) {
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceRad = Math.sqrt(Math.max(0, 1 - xTerm));
      const sliceFront = zShift + rzFront * sliceRad;

      for (let z = minZi; z <= maxZi; z++) {
        const dz = z - zShift;
        const rzActive = dz > 0 ? rzFront : rzBack;
        if (xTerm + (dz / rzActive) ** 2 > 1.0) continue;

        const isFrontSurface = z >= sliceFront - 2.6;
        let color = BARK;
        const finish: 'scale' | 'fin' | 'emissive' = 'scale';

        if (y <= 39) {
          color = Math.abs(x) % 4 === 0 ? BARK_D : y === 39 ? BARK_L : MOSS;
        } else if (isFrontSurface && y >= 50 && y <= 61 && Math.abs(x) >= 3 && Math.abs(x) <= 9) {
          color = Math.abs(x) % 3 === 0 ? BARK : BARK_L;
        } else if (Math.abs(x) >= 9 && y >= 56 && y <= 61) {
          color = FUNGUS;
        } else {
          color = Math.abs(x) % 4 === 2 ? BARK_D : dz > 2 ? BARK_L : BARK;
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }

  // Glowing golden amber heartwood sap fissure painted flush onto curved front & back surfaces
  paintSurfaceBox(torso, -1, 1, 43, 59, 1, 0, (x) => (x === 0 ? SAP : BARK_D), (x) => (x === 0 ? 'emissive' : 'scale'));
  paintSurfaceBox(torso, -1, 1, 42, 60, -1, 0, (x) => (x === 0 ? SAP : BARK_D), (x) => (x === 0 ? 'emissive' : 'scale'));

  // Gnarled balete root shoulder ridges anchored into narrower pear shoulders
  for (const side of [-1, 1] as const) {
    torso.fillTaperedSegment(side * 8.5, 61, 0, side * 12, 66, -2, 2.2, 2.2, 2.2, 0.9, 1.1, 0.9, MOSS, 'scale', 0.4);
  }

  // Ancient gnarled bark-giant head with moss beard, tusks & towering balete branch antlers
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 7.5, 0, 8.0, 7.5, 7.8, BARK, 'scale');
  headGrid.fillEllipsoid(0, 3.0, 1.8, 6.6, 4.2, 6.4, BARK_L, 'scale');
  headGrid.fillBox(-6, 11, 6, 6, 12, 8, BARK_D, 'scale');
  // Hanging Spanish moss beard from chin
  headGrid.fillTaperedSegment(0, 1, 6, 0, -6, 6, 4.2, 1.8, 2.0, 1.4, 2.2, 1.0, MOSS, 'scale', 0.4);
  // Upward lower tusks
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 4, 2, 7.5, side * 4.5, 6, 9, 0.9, 0.9, 0.9, 0.4, 0.5, 0.4, TUSK, 'fin', 0.35);
  }
  // Towering twisted balete branch antlers + emerald leaf canopies (peaks ~y=24 -> total ~90*0.069 = 6.21u)
  for (const side of [-1, 1] as const) {
    headGrid.fillSpline(
      [
        { x: side * 5, y: 12, z: 0, rx: 1.8, ry: 1.8, rz: 1.8 },
        { x: side * 9, y: 17, z: -1, rx: 1.4, ry: 1.4, rz: 1.4 },
        { x: side * 12, y: 22, z: -2, rx: 1.0, ry: 1.1, rz: 1.0 },
      ],
      BARK_D,
      'scale',
      10
    );
    headGrid.fillTaperedSegment(side * 8, 16, 0, side * 5, 22, 2, 1.1, 1.1, 1.1, 0.6, 0.7, 0.6, BARK, 'scale', 0.4);
    headGrid.fillEllipsoid(side * 11, 21.5, -1.5, 3.6, 2.5, 3.4, LEAF, 'scale');
    headGrid.fillEllipsoid(side * 6, 21.5, 1.5, 2.6, 2.0, 2.4, MOSS, 'scale');
  }
  // Central amber sap third-eye bark knot on forehead
  headGrid.set(0, 13, 6, SAP, 'emissive');

  // Carve non-overlapping glowing amber heartwood eye sockets
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 7; y <= 9; y++) {
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 7, 7, side * 5, 9, 7, SAP, 'emissive');
    eyesOpenGrid.set(side * 4, 8, 7, 0xffe49e, 'emissive');
    eyesClosedGrid.fillBox(side * 3, 8, 7, side * 5, 8, 7, BARK_D, 'scale');
  }

  const buildBatibatArm = (side: -1 | 1): VoxelSculptGrid => {
    const arm = sculptFableArm(side, {
      upperColor: MOSS,
      upperShade: BARK_D,
      upperLight: LEAF,
      skinBase: BARK,
      skinLight: BARK_L,
      skinShade: BARK_D,
      cuffColor: SAP,
      cuffFinish: 'emissive',
      sleeveEndY: -8,
      armThick: 1.48,
      pose: 'clawed',
      clawColor: BARK_D,
    });
    return arm;
  };
  const leftArm = buildBatibatArm(1);
  const rightArm = buildBatibatArm(-1);

  const leftLeg = sculptFableLeg(1, {
    legHipY,
    pantsColor: BARK,
    pantsLight: BARK_L,
    pantsShade: BARK_D,
    skinBase: BARK,
    skinLight: BARK_L,
    skinShade: BARK_D,
    shoeColor: BARK_D,
    shoeLight: BARK,
    soleColor: MOSS,
    trimColor: MOSS,
    pantsEndY: -10,
    thighThick: 1.44,
    calfThick: 1.36,
    hipZOffset: 1.6,
    barefoot: true,
    clawColor: BARK_D,
  });
  const rightLeg = sculptFableLeg(-1, {
    legHipY,
    pantsColor: BARK,
    pantsLight: BARK_L,
    pantsShade: BARK_D,
    skinBase: BARK,
    skinLight: BARK_L,
    skinShade: BARK_D,
    shoeColor: BARK_D,
    shoeLight: BARK,
    soleColor: MOSS,
    trimColor: MOSS,
    pantsEndY: -10,
    thighThick: 1.44,
    calfThick: 1.36,
    hipZOffset: 1.6,
    barefoot: true,
    clawColor: BARK_D,
  });

  return {
    definition: {
      id: 'batibat',
      name: 'Batibat',
      subtitle: 'Balete Nightmare Giant',
      unitClass: 'fables',
      rigArchetype: 'brute',
      bodyArchetype: 'colossus',
      bodyBuild: 'colossus',
      voxelScale: U,
      targetHeight: 6.2,
    },
    blueprint: {
      voxelScale: U,
      legHipY,
      legX,
      shoulderX,
      shoulderY,
      headY,
      strideSpeed: 5.8,
      emissiveColor: 0xffa630,
      emissiveIntensity: 0.85,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.2, 0, 0.4],
      rightArmBaseRot: [-0.2, 0, -0.4],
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

export { lerpHex };
