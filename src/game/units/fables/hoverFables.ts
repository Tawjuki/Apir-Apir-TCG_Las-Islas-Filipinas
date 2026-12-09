import { VoxelSculptGrid } from '../../mythics/voxelGrid';
import type { UnitModelEntry } from '../types';
import {
  buildFableHumanoidHead,
  lerpHex,
  sculptBatWingGrid,
  sculptFableArm,
  sculptRaptorWingGrid,
} from '../fableSculpt';

export function buildSantelmoEntry(): UnitModelEntry {
  // CRITICAL COLOR INVARIANT: Every voxel in torso, head, leftArm, rightArm MUST satisfy r > b + 0.3
  const U = 0.041;
  const shoulderX = 12.0;
  const shoulderY = 47;
  const headY = 52;

  const CRUST = 0x5e0a06; // dark crimson-obsidian (r=0.37, b=0.02 -> r-b=0.35 > 0.3)
  const CRIMSON = 0x8a1008;
  const SCARLET = 0xc91e12;
  const VERMILION = 0xff4517;
  const ORANGE = 0xff7b1c;
  const AMBER = 0xffb833;
  const GOLD = 0xffe066;

  const torso = new VoxelSculptGrid();
  // Swirling flame tornado vortex tail rising into broad muscular fiery chest (y = 0..53)
  const flameSpine = [
    { x: 0, y: 1, z: 0, rx: 1.6, ry: 1.6, rz: 1.6 },
    { x: 1.6, y: 6, z: 1.2, rx: 2.6, ry: 2.4, rz: 2.6 },
    { x: -1.8, y: 12, z: -1.4, rx: 3.8, ry: 3.0, rz: 3.8 },
    { x: 1.4, y: 18, z: 1.2, rx: 5.2, ry: 3.5, rz: 5.0 },
    { x: 0, y: 26, z: 0, rx: 7.4, ry: 4.5, rz: 6.2 },
    { x: 0, y: 36, z: 0, rx: 9.8, ry: 5.5, rz: 7.2 },
    { x: 0, y: 46, z: 0, rx: 11.8, ry: 5.2, rz: 7.6 },
    { x: 0, y: 52, z: 0, rx: 5.8, ry: 2.5, rz: 5.0 },
  ];
  torso.fillSpline(
    flameSpine,
    (x, y, z) => {
      if (y < 22) {
        return y < 8 ? ORANGE : y < 15 ? VERMILION : SCARLET;
      }
      // Sculpted magma chest pecs & abs bordered by crimson obsidian crust plates
      if (y >= 34 && y <= 47 && z > 4) {
        if (Math.abs(x) <= 1 && y <= 44) return AMBER; // Glowing sternum fissure
        if (Math.abs(x) >= 3 && Math.abs(x) <= 7 && y >= 39) return CRUST;
        if (Math.abs(x) >= 2 && Math.abs(x) <= 5 && y < 39 && (y === 37 || y === 34)) return CRIMSON;
        return VERMILION;
      }
      if (z < -4 && Math.abs(x) <= 2 && y >= 28 && y <= 48) return AMBER;
      return z > 2 ? ORANGE : Math.abs(x) > 8 ? CRUST : SCARLET;
    },
    (x, y, z) => {
      if (y >= 34 && y <= 47 && z > 4 && Math.abs(x) >= 3 && Math.abs(x) <= 7 && y >= 39) {
        return 'scale';
      }
      if (Math.abs(x) > 8 && z <= 4 && z >= -3) return 'scale';
      return 'emissive';
    },
    14
  );

  // Sculpted shoulder blaze crests rising behind traps
  for (const side of [-1, 1] as const) {
    torso.fillTaperedSegment(
      side * 9,
      48,
      -1,
      side * 12,
      58,
      -4,
      2.2,
      2.0,
      2.2,
      0.7,
      1.2,
      0.7,
      (_x, y) => (y > 54 ? GOLD : y > 51 ? AMBER : ORANGE),
      'emissive',
      0.4
    );
  }
  // Glowing heart furnace core on sternum
  torso.fillEllipsoid(0, 41, 6.2, 2.2, 2.8, 1.4, GOLD, 'emissive');

  // Sculpted fiery demon-spirit skull with swept flame horns & carved dark-crimson eye sockets
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  // Cranium & jaw (y = 0..17)
  headGrid.fillEllipsoid(0, 9.5, 0, 7.6, 7.8, 7.6, CRIMSON, 'scale');
  headGrid.fillEllipsoid(0, 4.2, 1.2, 5.6, 4.4, 6.2, SCARLET, 'scale');
  // Angled fierce flame-brow ridges flanking carved sockets (no flat maroon bar)
  headGrid.fillBox(-6, 12, 5, -2, 13, 7, CRUST, 'scale');
  headGrid.fillBox(2, 12, 5, 6, 13, 7, CRUST, 'scale');
  headGrid.fillBox(-5, 11, 6, -2, 12, 7, CRIMSON, 'scale');
  headGrid.fillBox(2, 11, 6, 5, 12, 7, CRIMSON, 'scale');
  headGrid.fillBox(-1, 8, 6, 1, 13, 8, ORANGE, 'emissive');
  // Jagged blazing grin
  headGrid.fillBox(-3, 2, 7, 3, 4, 7, AMBER, 'emissive');
  // Swept blazing flame-horns & crown
  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(
      side * 5,
      14,
      1,
      side * 8.5,
      23,
      -5,
      2.2,
      2.2,
      2.2,
      0.7,
      1.4,
      0.8,
      (_x, y) => (y > 20 ? GOLD : y > 17 ? AMBER : VERMILION),
      'emissive',
      0.4
    );
  }
  headGrid.fillTaperedSegment(
    0,
    16,
    -1,
    0,
    24,
    -4,
    2.6,
    2.2,
    2.4,
    0.8,
    1.5,
    0.8,
    (_x, y) => (y > 21 ? GOLD : ORANGE),
    'emissive',
    0.4
  );

  // Carve non-overlapping eye sockets at x = ±3..5, y = 8..10, z = 6..8
  for (const side of [-1, 1] as const) {
    for (let x = 2; x <= 5; x++) {
      for (let y = 8; y <= 10; y++) {
        headGrid.unset(side * x, y, 6);
        headGrid.unset(side * x, y, 7);
        headGrid.unset(side * x, y, 8);
      }
    }
    eyesOpenGrid.fillBox(side * 3, 8, 7, side * 5, 10, 7, GOLD, 'emissive');
    eyesOpenGrid.set(side * 4, 9, 7, 0xffea8a, 'emissive');
    eyesClosedGrid.fillBox(side * 3, 9, 7, side * 5, 9, 7, CRIMSON, 'scale');
    eyesClosedGrid.set(side * 4, 9, 7, ORANGE, 'emissive');
  }

  // Muscular arms with dark-crimson magma bracers & blazing hand fireballs
  const buildSantelmoArm = (side: -1 | 1): VoxelSculptGrid => {
    const arm = sculptFableArm(side, {
      upperColor: SCARLET,
      upperShade: CRUST,
      upperLight: VERMILION,
      skinBase: VERMILION,
      skinLight: ORANGE,
      skinShade: CRIMSON,
      cuffColor: CRUST,
      cuffFinish: 'scale',
      sleeveEndY: -9,
      armThick: 1.18,
      pose: 'flameReach',
    });
    // Keep compact fiery palm ember focus (r > b + 0.3) while animated fireballs swirl above both palms
    arm.fillEllipsoid(side * 1.2, -19.2, 11.4, 2.0, 1.8, 2.0, ORANGE, 'emissive');
    return arm;
  };
  const leftArm = buildSantelmoArm(1);
  const rightArm = buildSantelmoArm(-1);

  // Twin cohesive orbiting fire-ribbon arcs framing crown & shoulders (never crossing front chest)
  const aura = new VoxelSculptGrid();
  for (const offset of [0, Math.PI]) {
    const pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
    for (let i = 0; i <= 12; i++) {
      const ang = offset + (i / 12) * Math.PI * 0.65;
      pts.push({
        x: Math.cos(ang) * 18.5,
        y: -2 + Math.sin((i / 12) * Math.PI) * 5.0,
        z: Math.sin(ang) * 18.5,
        rx: 0.9,
        ry: 1.0,
        rz: 0.9,
      });
    }
    aura.fillSpline(
      pts,
      (_x, y) => (y > 2 ? GOLD : y > 0 ? AMBER : ORANGE),
      'emissive',
      12
    );
  }

  return {
    definition: {
      id: 'santelmo',
      name: 'Santelmo',
      subtitle: 'Living Fireball Spirit',
      unitClass: 'fables',
      rigArchetype: 'hover',
      bodyArchetype: 'hover',
      bodyBuild: 'muscular',
      voxelScale: U,
      targetHeight: 3.45,
    },
    blueprint: {
      voxelScale: U,
      legHipY: 22,
      legX: 4.5,
      shoulderX,
      shoulderY,
      headY,
      hoverBaseY: 0.52,
      emissiveColor: 0xa6160c,
      emissiveIntensity: 0.56,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.25, 0, 0.22],
      rightArmBaseRot: [-0.25, 0, -0.22],
      auraPos: [0, 58, 0],
      animatedProps: [
        {
          attach: 'leftHand',
          kind: 'fireball',
          localVoxels: [1.2, -15.8, 13.0],
          scale: 0.78,
          primaryColor: AMBER,
          secondaryColor: VERMILION,
          accentColor: GOLD,
        },
        {
          attach: 'rightHand',
          kind: 'fireball',
          localVoxels: [-1.2, -15.8, 13.0],
          scale: 0.78,
          primaryColor: AMBER,
          secondaryColor: VERMILION,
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
        aura,
      },
    },
  };
}

export function buildTigmamanukanEntry(): UnitModelEntry {
  const U = 0.042;
  const shoulderX = 6;
  const shoulderY = 30;
  const headY = 39;

  const DEEP_BLUE = 0x12477d;
  const AZURE = 0x1c6eb8;
  const SKY = 0x3b9be0;
  const PALE_BLUE = 0x82ccf7;
  const GOLD = 0xf2c94c;
  const CYAN_GLOW = 0x6ef2ff;

  // Aerodynamic sculpted teardrop raptor chest + gold collar ruff + tucked talon legs
  const torso = new VoxelSculptGrid();
  torso.fillSpline(
    [
      { x: 0, y: 12, z: -12, rx: 3.8, ry: 3.0, rz: 4.2 },
      { x: 0, y: 19, z: -5, rx: 6.4, ry: 5.5, rz: 6.8 },
      { x: 0, y: 27, z: 2, rx: 7.4, ry: 6.8, rz: 7.8 },
      { x: 0, y: 35, z: 7, rx: 6.2, ry: 5.6, rz: 6.2 },
      { x: 0, y: 40, z: 10, rx: 3.8, ry: 3.6, rz: 3.8 },
    ],
    (x, y, z) => {
      if (y >= 34 && z >= 6 && Math.abs(x) <= 5) return GOLD;
      if (z > 4 && y >= 21 && y <= 33 && Math.abs(x) <= 4) {
        return Math.abs(x) <= 1 && y >= 25 && y <= 30 ? CYAN_GLOW : PALE_BLUE;
      }
      if (y > 28 && z < 0) return DEEP_BLUE;
      return z > 0 ? SKY : AZURE;
    },
    (x, y, z) => {
      if (z > 4 && y >= 25 && y <= 30 && Math.abs(x) <= 1) return 'emissive';
      if (y >= 34 && z >= 6 && Math.abs(x) <= 5) return 'brass';
      return 'scale';
    },
    14
  );

  // Tucked muscular thighs & curled golden raptor talons slung directly beneath torso belly
  for (const side of [-1, 1] as const) {
    torso.fillTaperedSegment(
      side * 4.5,
      16,
      -2,
      side * 4.8,
      7,
      0,
      2.3,
      2.2,
      2.3,
      1.2,
      1.2,
      1.2,
      DEEP_BLUE,
      'scale',
      0.4
    );
    torso.fillTaperedSegment(
      side * 4.8,
      7,
      0,
      side * 4.8,
      2,
      3.5,
      1.1,
      1.0,
      1.2,
      0.7,
      0.7,
      0.9,
      GOLD,
      'brass',
      0.4
    );
    torso.set(side * 4, 1, 5, 0xf7f2e3, 'fin');
    torso.set(side * 5, 1, 5, 0xf7f2e3, 'fin');
  }

  // Eagle head, hooked gold beak, prophetic azure/gold crest plumes & carved glowing eyes
  const headGrid = new VoxelSculptGrid();
  const eyesOpenGrid = new VoxelSculptGrid();
  const eyesClosedGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 6, 0, 5.4, 5.2, 6.2, AZURE, 'scale');
  headGrid.fillEllipsoid(0, 8.5, -1, 4.4, 3.2, 5.2, SKY, 'scale');
  // Hooked golden raptor beak jutting forward at z = 6..12
  headGrid.fillTaperedSegment(
    0,
    5.5,
    5,
    0,
    4.2,
    11.5,
    2.3,
    2.2,
    1.8,
    0.8,
    1.2,
    0.8,
    (_x, _y, z) => (z > 9.5 ? 0xf5d77f : GOLD),
    'brass',
    0.35
  );
  headGrid.fillBox(0, 1, 11, 0, 3, 12, 0xf5d77f, 'brass');
  // Swept triple prophetic feather crest crowning head
  for (const [cx, cy, cz, col, fin] of [
    [0, 16, -11, CYAN_GLOW, 'emissive'],
    [-3, 14, -9, SKY, 'scale'],
    [3, 14, -9, SKY, 'scale'],
  ] as const) {
    headGrid.fillTaperedSegment(
      cx * 0.4,
      9.5,
      -1,
      cx,
      cy,
      cz,
      1.4,
      1.1,
      1.4,
      0.55,
      0.6,
      0.7,
      col,
      fin,
      0.4
    );
  }
  // Carved raptor eye sockets on head flanks (x = ±5, y = 6..7, z = 2..3)
  for (const side of [-1, 1] as const) {
    for (let y = 6; y <= 7; y++) {
      for (let z = 2; z <= 3; z++) {
        headGrid.unset(side * 5, y, z);
        headGrid.unset(side * 4, y, z);
      }
    }
    eyesOpenGrid.fillBox(side * 5, 6, 2, side * 5, 7, 3, GOLD, 'emissive');
    eyesOpenGrid.set(side * 5, 6, 3, 0x0b0f17, 'fin');
    eyesClosedGrid.fillBox(side * 5, 6, 2, side * 5, 6, 3, DEEP_BLUE, 'scale');
  }

  // Swept cambered raptor wings (Minokawa-style)
  const leftWing = sculptRaptorWingGrid(1, {
    baseColor: AZURE,
    deepColor: DEEP_BLUE,
    brightColor: SKY,
    goldColor: GOLD,
    glowColor: CYAN_GLOW,
  });
  const rightWing = sculptRaptorWingGrid(-1, {
    baseColor: AZURE,
    deepColor: DEEP_BLUE,
    brightColor: SKY,
    goldColor: GOLD,
    glowColor: CYAN_GLOW,
  });

  // Fanned 5-plume sapphire & glowing prophecy tail rudder
  const tail = new VoxelSculptGrid();
  for (let i = -2; i <= 2; i++) {
    const spreadX = i * 3.8;
    const len = 18 - Math.abs(i) * 2.5;
    tail.fillTaperedSegment(
      i * 0.8,
      0,
      2,
      spreadX,
      -2 + Math.abs(i),
      -len,
      1.4,
      0.7,
      1.3,
      0.9,
      0.45,
      0.9,
      (_x, _y, z) => (z < -len + 4 ? (i === 0 ? CYAN_GLOW : GOLD) : i % 2 === 0 ? AZURE : DEEP_BLUE),
      (_x, _y, z) => (z < -len + 4 && i === 0 ? 'emissive' : 'scale'),
      0.4
    );
  }

  return {
    definition: {
      id: 'tigmamanukan',
      name: 'Tigmamanukan',
      subtitle: 'Omen Bird of Bathala',
      unitClass: 'fables',
      rigArchetype: 'hover',
      bodyArchetype: 'hover',
      bodyBuild: 'beast',
      voxelScale: U,
      targetHeight: 3.1,
    },
    blueprint: {
      voxelScale: U,
      legHipY: 16,
      legX: 4.5,
      shoulderX,
      shoulderY,
      headY,
      headZ: 11,
      wingPos: [5, 29, 0],
      tailPos: [0, 13, -10],
      hoverBaseY: 0.78,
      strideSpeed: 9.0,
      armSwingScale: 0,
      emissiveColor: 0x6ef2ff,
      emissiveIntensity: 0.95,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftWing,
        rightWing,
        tail,
      },
    },
  };
}

export function buildManananggalEntry(): UnitModelEntry {
  const U = 0.048;
  const shoulderX = 8.4;
  const shoulderY = 53;
  const headY = 59;

  const PALE = 0xd6c7c2;
  const PALE_L = 0xe8dcd7;
  const PALE_S = 0xa89691;
  const HAIR = 0x120f17;
  const BODICE = 0x18131d;
  const BODICE_L = 0x2a2133;
  const CRIMSON = 0x991b2e;
  const CRIMSON_D = 0x6e101f;
  const BONE = 0xe6dfd1;

  // Slender hourglass upper torso tapering organically into severed visceral spine & floating tendrils
  const torso = new VoxelSculptGrid();
  for (let y = 31; y <= 59; y++) {
    const t = (y - 31) / 28;
    let rx: number;
    let rz: number;
    if (t < 0.25) {
      // Torn jagged waist rim tapering inward
      const u = t / 0.25;
      rx = 3.8 + u * 1.4;
      rz = 2.8 + u * 0.9;
    } else if (t < 0.78) {
      // Slender hourglass waist -> sculpted ribcage & bust
      const u = (t - 0.25) / 0.53;
      rx = 5.2 + u * 2.6;
      rz = 3.7 + Math.sin(u * Math.PI) * 1.3;
    } else {
      const u = (t - 0.78) / 0.22;
      rx = 7.8 - u * 3.8;
      rz = 4.3 - u * 1.4;
    }

    const maxXi = Math.ceil(rx);
    const maxZi = Math.ceil(rz);
    for (let x = -maxXi; x <= maxXi; x++) {
      for (let z = -maxZi; z <= maxZi; z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;

        let color = BODICE;
        let finish: 'scale' | 'fin' | 'brass' = 'scale';

        if (y >= 56) {
          // Pale collarbone/neck emerging from bodice
          if (Math.abs(x) <= 3 && Math.abs(z) <= 3) {
            color = z > 0 ? PALE_L : PALE;
            finish = 'fin';
          } else {
            color = BODICE_L;
          }
        } else if (y >= 51 && z > 2 && Math.abs(x) <= 2) {
          // Deep collar V showing pale throat
          color = PALE;
          finish = 'fin';
        } else if (y <= 35) {
          // Torn crimson flesh edge & pale exposed rib tips
          if (Math.abs(x) >= 3 && (x + y) % 2 === 0 && z > 0) {
            color = BONE;
          } else {
            color = y === 31 ? CRIMSON_D : CRIMSON;
          }
        } else {
          color = z > 3 && Math.abs(x) >= 2 ? BODICE_L : BODICE;
          if (x === 0 && z > 3 && (y === 41 || y === 45 || y === 49)) {
            color = 0xc9a050;
            finish = 'brass';
          }
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }

  // Exposed severed ivory spine column + 5 sinuous visceral crimson tendrils hanging smoothly below waist (y = 3..33)
  torso.fillSpline(
    [
      { x: 0, y: 34, z: -1, rx: 1.8, ry: 2.0, rz: 1.8 },
      { x: 0.6, y: 24, z: -1.8, rx: 1.35, ry: 2.0, rz: 1.35 },
      { x: -0.5, y: 14, z: -0.8, rx: 1.1, ry: 1.8, rz: 1.1 },
      { x: 0.4, y: 4, z: 0.6, rx: 0.65, ry: 1.2, rz: 0.65 },
    ],
    (_x, y) => (Math.floor(y) % 4 === 0 ? CRIMSON : BONE),
    'scale',
    12
  );

  for (const [tx, tz, phase] of [
    [-3.2, 1.8, 0.4],
    [3.2, 1.8, -0.5],
    [-2.5, -1.8, 0.8],
    [2.5, -1.8, -0.7],
  ] as const) {
    torso.fillSpline(
      [
        { x: tx, y: 34, z: tz, rx: 1.3, ry: 1.5, rz: 1.3 },
        { x: tx + Math.sin(phase) * 2.0, y: 22, z: tz + 1.0, rx: 1.0, ry: 1.4, rz: 1.0 },
        { x: tx - Math.sin(phase) * 1.6, y: 11, z: tz - 1.0, rx: 0.85, ry: 1.2, rz: 0.85 },
        { x: tx * 0.7, y: 2, z: tz * 0.6, rx: 0.65, ry: 0.9, rz: 0.65 },
      ],
      (_x, y) => (y < 9 ? CRIMSON_D : CRIMSON),
      'scale',
      24
    );
  }

  // Female Fierce MagicaVoxel face + crimson cat-eyes + fangs + raven hair cascade + pointed ears
  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildFableHumanoidHead({
    archetype: 'femaleFierce',
    hairStyle: 'layeredNightWaves',
    hatFit: 'none',
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    hairDeep: HAIR,
    hairMid: 0x1d1626,
    hairHigh: 0x2a2038,
    sclera: 0xffe6ea,
    irisDeep: 0xb81028,
    irisBright: 0xff2b3d,
    pupil: 0x2e040c,
    lipColor: 0x7a1220,
    lipHighlight: 0xa31d30,
    pointedEars: true,
    fangs: true,
    longHairCascade: true,
  });

  // Curved prehensile crimson tongue flicking out from lower jaw
  headGrid.fillTaperedSegment(
    0,
    0,
    7,
    1.2,
    -5,
    11,
    0.75,
    0.75,
    0.75,
    0.45,
    0.55,
    0.55,
    0xc92647,
    'fin',
    0.35
  );

  // Athletic clawed female arms with plum ruffled baro sleeves
  const leftArm = sculptFableArm(1, {
    upperColor: BODICE_L,
    upperShade: BODICE,
    upperLight: 0x3a2e47,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    cuffColor: 0x3b2a42,
    cuffFinish: 'scale',
    sleeveEndY: -10,
    armThick: 0.78,
    pose: 'clawed',
    clawColor: 0x181014,
  });
  const rightArm = sculptFableArm(-1, {
    upperColor: BODICE_L,
    upperShade: BODICE,
    upperLight: 0x3a2e47,
    skinBase: PALE,
    skinLight: PALE_L,
    skinShade: PALE_S,
    cuffColor: 0x3b2a42,
    cuffFinish: 'scale',
    sleeveEndY: -10,
    armThick: 0.78,
    pose: 'clawed',
    clawColor: 0x181014,
  });

  // Dramatic gothic bat wings with ivory thumb spurs
  const leftWing = sculptBatWingGrid(1, {
    boneDark: 0x221b29,
    boneMid: 0x352b40,
    membraneDark: 0x3a202f,
    membraneEdge: 0x5c273d,
    clawIvory: BONE,
  });
  const rightWing = sculptBatWingGrid(-1, {
    boneDark: 0x221b29,
    boneMid: 0x352b40,
    membraneDark: 0x3a202f,
    membraneEdge: 0x5c273d,
    clawIvory: BONE,
  });

  return {
    definition: {
      id: 'manananggal',
      name: 'Manananggal',
      subtitle: 'Winged Night Terror',
      unitClass: 'fables',
      rigArchetype: 'hover',
      bodyArchetype: 'hover',
      bodyBuild: 'slender',
      voxelScale: U,
      targetHeight: 4.45,
    },
    blueprint: {
      voxelScale: U,
      legHipY: 22,
      legX: 4.5,
      shoulderX,
      shoulderY,
      headY,
      wingPos: [3.6, 51, -2.6],
      hoverBaseY: 0.65,
      emissiveColor: 0xff2b3d,
      emissiveIntensity: 0.9,
      torso: [],
      head: [],
      eyesOpen: [],
      eyesClosed: [],
      leftArm: [],
      rightArm: [],
      leftArmBaseRot: [-0.72, 0, 0.2],
      rightArmBaseRot: [-0.72, 0, -0.2],
      sculpted: {
        torso,
        head: headGrid,
        eyesOpen: eyesOpenGrid,
        eyesClosed: eyesClosedGrid,
        leftArm,
        rightArm,
        leftWing,
        rightWing,
      },
    },
  };
}

export { lerpHex };
