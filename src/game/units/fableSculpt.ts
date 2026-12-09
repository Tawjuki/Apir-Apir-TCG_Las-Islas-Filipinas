import { VoxelSculptGrid, lerpHex } from '../mythics/voxelGrid';
import type { MythicFinish } from '../mythics/shared';
import {
  buildMagicaHeadAndEyes,
  type MagicaFaceArchetype,
  type MagicaHeadPalette,
} from '../mythics/humanoidSculpt';

export { lerpHex };

export function shadeFableHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

export interface FableHeadOptions extends MagicaHeadPalette {
  mustache?: boolean;
  goatee?: boolean;
  boxedBeard?: boolean;
  stubbleBeard?: boolean;
  heavyBrows?: boolean;
  ruggedJaw?: boolean;
  fangs?: boolean;
  pointedEars?: boolean;
  longHairCascade?: boolean;
  wildHairTufts?: boolean;
  scarLeft?: boolean;
  plumpCheeks?: boolean;
}

/**
 * Sculpts a crisp high-res MagicaVoxel humanoid head + non-Z-fighting carved eye sockets.
 */
export function buildFableHumanoidHead(opts: FableHeadOptions): {
  headGrid: VoxelSculptGrid;
  eyesOpenGrid: VoxelSculptGrid;
  eyesClosedGrid: VoxelSculptGrid;
} {
  const headGrid = new VoxelSculptGrid();
  const { eyesOpenGrid, eyesClosedGrid } = buildMagicaHeadAndEyes(headGrid, opts);

  if (opts.ruggedJaw) {
    // Broad square mandible corners, angular zygomatic ridge, strong chin cleft & furrowed brow
    for (const side of [-1, 1] as const) {
      headGrid.fillBox(side * 6, 1, 1, side * 7, 3, 6, opts.skinBase, 'fin');
      headGrid.set(side * 7, 2, 4, opts.skinLight, 'fin');
      headGrid.set(side * 6, 1, 7, opts.skinShade, 'fin');
      headGrid.set(side * 6, 4, 7, opts.skinShade, 'fin');
      headGrid.set(side * 5, 4, 7, opts.skinShade, 'fin');
      headGrid.set(side * 2, 3, 7, opts.skinShade, 'fin');
      headGrid.set(side * 2, 4, 7, opts.skinShade, 'fin');
    }
    headGrid.fillBox(-2, 0, 7, 2, 1, 7, opts.skinBase, 'fin');
    headGrid.fillBox(-1, 1, 8, 1, 1, 8, opts.skinLight, 'fin');
    headGrid.set(0, 0, 7, opts.skinShade, 'fin');
    // Strong nose bridge & muscular brow overhang
    headGrid.fillBox(-1, 5, 8, 1, 7, 8, opts.skinBase, 'fin');
    headGrid.set(0, 6, 9, opts.skinLight, 'fin');
    headGrid.set(0, 5, 9, opts.skinBase, 'fin');
    headGrid.fillBox(-5, 13, 8, 5, 13, 8, opts.skinShade, 'fin');
    headGrid.set(0, 12, 7, opts.skinShade, 'fin');
  }

  if (opts.heavyBrows) {
    const eyeMaxX = opts.archetype === 'maleLean' ? 5 : 6;
    for (const eyeGrid of [eyesOpenGrid, eyesClosedGrid] as const) {
      for (const side of [-1, 1] as const) {
        const minX = side === 1 ? 2 : -eyeMaxX;
        const maxX = side === 1 ? eyeMaxX : -2;
        // Bold thick horizontal masculine eyebrows (2 rows high across y=10..11, lowered inner scowl)
        eyeGrid.fillBox(minX, 11, 7, maxX, 11, 7, opts.hairDeep, 'scale');
        eyeGrid.set(side * 2, 10, 7, opts.hairDeep, 'scale');
        eyeGrid.set(side * 3, 10, 7, opts.hairDeep, 'scale');
        eyeGrid.set(side * 4, 11, 7, opts.hairMid, 'scale');
        eyeGrid.set(side * 5, 12, 7, opts.skinLight, 'fin');
        eyeGrid.set(side * eyeMaxX, 12, 7, opts.skinBase, 'fin');
      }
    }
  }

  if (opts.stubbleBeard) {
    const stubble = lerpHex(opts.skinShade, opts.hairDeep, 0.48);
    const stubbleDark = lerpHex(opts.skinShade, opts.hairDeep, 0.68);
    headGrid.fillBox(-6, 0, 4, 6, 1, 7, stubble, 'fin');
    for (const side of [-1, 1] as const) {
      headGrid.fillBox(side * 6, 1, 1, side * 7, 4, 6, stubble, 'fin');
      headGrid.fillBox(side * 7, 4, 0, side * 8, 7, 3, stubbleDark, 'fin');
      headGrid.set(side * 5, 2, 7, stubbleDark, 'fin');
      headGrid.set(side * 4, 1, 7, stubbleDark, 'fin');
    }
    headGrid.fillBox(-2, 0, 7, 2, 1, 7, stubbleDark, 'fin');
  }

  if (opts.boxedBeard) {
    // Rugged trimmed construction-worker chin & jawline beard with clean cheek trim
    headGrid.fillBox(-6, 0, 3, 6, 1, 7, opts.hairDeep, 'scale');
    headGrid.fillBox(-3, 0, 7, 3, 1, 8, opts.hairDeep, 'scale');
    headGrid.fillBox(-2, 1, 8, 2, 1, 8, opts.hairMid, 'scale');
    for (const side of [-1, 1] as const) {
      headGrid.fillBox(side * 6, 1, 1, side * 7, 5, 6, opts.hairDeep, 'scale');
      headGrid.fillBox(side * 5, 2, 6, side * 6, 3, 7, opts.hairMid, 'scale');
      headGrid.fillBox(side * 7, 5, 0, side * 8, 10, 3, opts.hairDeep, 'scale');
    }
  }

  if (opts.mustache) {
    // Rich sculpted handlebar mustache curving past mouth corners
    headGrid.fillBox(-3, 3, 7, 3, 4, 8, opts.hairDeep, 'scale');
    headGrid.set(-4, 3, 7, opts.hairMid, 'scale');
    headGrid.set(4, 3, 7, opts.hairMid, 'scale');
    headGrid.set(-4, 2, 7, opts.hairDeep, 'scale');
    headGrid.set(4, 2, 7, opts.hairDeep, 'scale');
    // Subtle lighter mustache ridge
    headGrid.fillBox(-2, 4, 8, 2, 4, 8, opts.hairMid, 'scale');
  }

  if (opts.goatee) {
    headGrid.fillBox(-2, 0, 7, 2, 1, 8, opts.hairDeep, 'scale');
    headGrid.set(0, -1, 7, opts.hairMid, 'scale');
  }

  if (opts.fangs) {
    headGrid.set(-2, 1, 8, 0xf7f4eb, 'fin');
    headGrid.set(2, 1, 8, 0xf7f4eb, 'fin');
    headGrid.set(-2, 2, 8, 0xf7f4eb, 'fin');
    headGrid.set(2, 2, 8, 0xf7f4eb, 'fin');
  }

  if (opts.pointedEars) {
    for (const side of [-1, 1] as const) {
      headGrid.fillTaperedSegment(
        side * 7.5,
        7,
        0,
        side * 11.5,
        10,
        -2,
        1.15,
        1.2,
        0.95,
        0.65,
        0.75,
        0.65,
        (_x, y) => (y > 8 ? opts.skinShade : opts.skinBase),
        'fin',
        0.32
      );
    }
  }

  if (opts.longHairCascade) {
    // Wind-swept raven hair cascade down back & framing cheeks cleanly
    for (let y = -9; y <= 15; y++) {
      const wave = Math.round(Math.sin(y * 0.35) * 0.9);
      const halfW = y < -3 ? 6 : 8;
      for (let x = -halfW; x <= halfW; x++) {
        for (let z = -9; z <= -7; z++) {
          if (Math.abs(x) === halfW && z === -9) continue;
          const streak = (Math.abs(x + wave) + y) % 5 === 0;
          headGrid.set(x, y, z, streak ? opts.hairHigh : opts.hairDeep, 'scale');
        }
      }
    }
    // Cheek-framing locks
    for (const side of [-1, 1] as const) {
      headGrid.fillTaperedSegment(
        side * 8,
        12,
        3,
        side * 9,
        1,
        2,
        1.0,
        1.2,
        1.2,
        0.65,
        0.8,
        0.8,
        opts.hairMid,
        'scale',
        0.45
      );
    }
  }

  if (opts.wildHairTufts) {
    for (let i = -3; i <= 3; i++) {
      headGrid.fillTaperedSegment(
        i * 2.1,
        17,
        1 - Math.abs(i),
        i * 2.5,
        21 - Math.abs(i) * 0.5,
        -1 - Math.abs(i),
        1.4,
        1.2,
        1.3,
        0.6,
        0.8,
        0.6,
        i % 2 === 0 ? opts.hairHigh : opts.hairMid,
        'scale',
        0.45
      );
    }
  }

  if (opts.scarLeft) {
    // Subtle clean vertical crease along outer brow edge without lower-cheek pixel dots
    headGrid.set(-6, 10, 7, opts.skinShade, 'fin');
    headGrid.set(-6, 9, 7, opts.skinShade, 'fin');
  }

  if (opts.plumpCheeks) {
    // Soft fuller cheeks & double-jaw contour for chubby characters (stays well within head bounds)
    for (const side of [-1, 1] as const) {
      headGrid.fillEllipsoid(side * 6.5, 4.0, 2.2, 2.6, 2.6, 4.2, opts.skinBase, 'fin');
      headGrid.fillBox(side * 8, 3, 0, side * 8, 5, 5, opts.skinLight, 'fin');
    }
    headGrid.fillBox(-5, 0, 2, 5, 1, 7, opts.skinShade, 'fin');
    headGrid.fillBox(-4, 1, 5, 4, 2, 7, opts.skinBase, 'fin');
  }

  return { headGrid, eyesOpenGrid, eyesClosedGrid };
}

export interface HumanArmSculptOpts {
  upperColor: number;
  upperShade: number;
  upperLight: number;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  cuffColor?: number;
  cuffFinish?: MythicFinish;
  wristWatchColor?: number;
  sleeveEndY?: number; // arm-local y where sleeve ends (e.g. -10)
  armThick?: number;
  pose: 'relaxed' | 'clawed' | 'guitarFret' | 'guitarStrum' | 'flameReach';
  clawColor?: number;
}

/**
 * Sculpts a muscular or athletic MagicaVoxel arm anchored around shoulder pivot (0, 0, 0).
 * Overlaps smoothly inward at shoulder (`x = -side * 1`) to attach cleanly into torso socket.
 */
export function sculptFableArm(side: -1 | 1, opts: HumanArmSculptOpts): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const dir = side;
  const th = opts.armThick ?? 1.0;
  const sleeveEndY = opts.sleeveEndY ?? -11;

  let pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }>;
  let handPos: [number, number, number];

  if (opts.pose === 'guitarFret') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.1 * th, ry: 2.9 * th, rz: 3.1 * th },
      { x: dir * 1.4, y: -5.8, z: 1.6, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th },
      { x: dir * 2.8, y: -11.4, z: 3.6, rx: 2.2 * th, ry: 2.1 * th, rz: 2.2 * th },
      { x: dir * 5.2, y: -9.6, z: 6.2, rx: 1.9 * th, ry: 1.85 * th, rz: 1.9 * th },
      { x: dir * 6.6, y: -5.2, z: 8.6, rx: 1.7 * th, ry: 1.65 * th, rz: 1.7 * th },
      { x: dir * 6.8, y: -2.2, z: 10.2, rx: 1.55 * th, ry: 1.55 * th, rz: 1.55 * th },
    ];
    handPos = [Math.round(dir * 6.8), -1, 11];
  } else if (opts.pose === 'guitarStrum') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.1 * th, ry: 2.9 * th, rz: 3.1 * th },
      { x: dir * 2.0, y: -4.8, z: 2.4, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th },
      { x: dir * 3.6, y: -9.2, z: 6.2, rx: 2.2 * th, ry: 2.1 * th, rz: 2.2 * th },
      { x: dir * 3.8, y: -11.0, z: 12.0, rx: 1.95 * th, ry: 1.9 * th, rz: 1.95 * th },
      { x: -dir * 0.6, y: -13.2, z: 14.5, rx: 1.8 * th, ry: 1.75 * th, rz: 1.8 * th },
      { x: -dir * 5.2, y: -14.0, z: 14.2, rx: 1.55 * th, ry: 1.55 * th, rz: 1.55 * th },
    ];
    handPos = [Math.round(-dir * 7.6), -14, 14];
  } else if (opts.pose === 'flameReach') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.3 * th, ry: 3.1 * th, rz: 3.3 * th },
      { x: dir * 1.4, y: -7.5, z: 1.8, rx: 2.75 * th, ry: 2.65 * th, rz: 2.75 * th },
      { x: dir * 1.8, y: -14.2, z: 5.2, rx: 2.35 * th, ry: 2.25 * th, rz: 2.35 * th },
      { x: dir * 1.2, y: -18.5, z: 9.8, rx: 2.05 * th, ry: 2.0 * th, rz: 2.05 * th },
    ];
    handPos = [Math.round(dir * 1.2), -19, 10];
  } else if (opts.pose === 'clawed') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.25 * th, ry: 3.0 * th, rz: 3.25 * th },
      { x: dir * 1.2, y: -7.8, z: 0.6, rx: 2.75 * th, ry: 2.7 * th, rz: 2.8 * th },
      { x: dir * 1.4, y: -14.5, z: 2.2, rx: 2.3 * th, ry: 2.25 * th, rz: 2.3 * th },
      { x: dir * 0.8, y: -21.0, z: 4.5, rx: 1.9 * th, ry: 1.9 * th, rz: 1.9 * th },
    ];
    handPos = [Math.round(dir * 0.8), -22, 5];
  } else {
    // relaxed arm hanging cleanly alongside hip (caps deltoid Z/Y for relaxed-arm bounds)
    pts = [
      { x: -dir * 1.4, y: 0, z: 0, rx: 3.15 * th, ry: Math.min(3.4, 2.85 * th), rz: Math.min(3.55, 3.05 * th) },
      { x: dir * 1.1, y: -7.5, z: 0.4, rx: 2.75 * th, ry: 2.7 * th, rz: 2.75 * th },
      { x: dir * 1.2, y: -14.5, z: 1.2, rx: 2.25 * th, ry: 2.2 * th, rz: 2.25 * th },
      { x: dir * 0.8, y: -21.8, z: 2.2, rx: 1.85 * th, ry: 1.85 * th, rz: 1.85 * th },
    ];
    handPos = [Math.round(dir * 0.8), -22, 2];
  }

  grid.fillSpline(
    pts,
    (x, y, z) => {
      if (y >= sleeveEndY) {
        if (Math.abs(y - sleeveEndY) < 1.3) return opts.upperShade;
        return z > 1.2 ? opts.upperLight : opts.upperColor;
      }
      if (opts.cuffColor !== undefined && y <= -18.2 && y >= -20.6) {
        return opts.cuffColor;
      }
      if (opts.wristWatchColor !== undefined && y <= -19.2 && y >= -20.6) {
        return opts.wristWatchColor;
      }
      return x * dir > 1.4 || z > 1.4 ? opts.skinLight : opts.skinBase;
    },
    (_x, y) => {
      if (y >= sleeveEndY) return 'scale';
      if (opts.cuffColor !== undefined && y <= -18.2 && y >= -20.6) {
        return opts.cuffFinish ?? 'brass';
      }
      if (opts.wristWatchColor !== undefined && y <= -19.2 && y >= -20.6) {
        return 'brass';
      }
      return 'fin';
    },
    10
  );

  // Sculpted shoulder deltoid cap (clamped in relaxed pose so thicker arms remain cleanly within socket bounds)
  const deltRx = 3.35 * th;
  const deltRy = opts.pose === 'relaxed' ? Math.min(3.45, 2.9 * th) : 3.0 * th;
  const deltRz = opts.pose === 'relaxed' ? Math.min(3.6, 3.1 * th) : 3.35 * th;
  grid.fillEllipsoid(
    dir * 0.1,
    0.1,
    0,
    deltRx,
    deltRy,
    deltRz,
    opts.upperLight,
    'scale'
  );

  const [hx, hy, hz] = handPos;
  if (opts.pose === 'guitarFret') {
    // Cupped palm under guitar neck + thumb on upper edge + curled fingers wrapping onto fretboard
    grid.fillEllipsoid(hx, hy, hz, 1.45, 1.45, 1.3, opts.skinBase, 'fin');
    grid.fillBox(hx - dir * 1, hy + 1, hz, hx, hy + 1, hz + 1, opts.skinLight, 'fin');
    grid.fillBox(hx - dir * 1, hy - 1, hz + 1, hx + dir * 1, hy, hz + 2, opts.skinBase, 'fin');
    grid.fillBox(hx - dir * 2, hy - 1, hz + 2, hx - dir * 1, hy, hz + 3, opts.skinLight, 'fin');
    grid.fillBox(hx, hy - 1, hz + 2, hx + dir * 1, hy, hz + 3, opts.skinLight, 'fin');
  } else if (opts.pose === 'guitarStrum') {
    // Compact strumming palm + top thumb + tapered fingers hovering cleanly over soundhole strings
    grid.fillEllipsoid(hx, hy, hz, 1.55, 1.35, 1.25, opts.skinBase, 'fin');
    grid.fillBox(hx - dir * 1, hy, hz + 1, hx + dir * 1, hy + 1, hz + 1, opts.skinLight, 'fin');
    grid.fillBox(hx, hy + 1, hz - 1, hx - dir * 1, hy + 2, hz, opts.skinLight, 'fin');
    grid.fillBox(hx - dir * 1, hy - 1, hz - 1, hx - dir * 3, hy, hz, opts.skinBase, 'fin');
    grid.fillBox(hx - dir * 2, hy - 2, hz - 1, hx - dir * 3, hy - 1, hz, opts.skinShade, 'fin');
  } else {
    grid.fillEllipsoid(hx, hy, hz, 1.85 * th, 1.95 * th, 1.85 * th, opts.skinBase, 'fin');
    grid.fillBox(hx - 1, hy, hz + 1, hx + 1, hy + 1, hz + 2, opts.skinLight, 'fin');

    if (opts.pose === 'clawed') {
      const clawCol = opts.clawColor ?? 0x1a1218;
      // Knuckle ridge in skinBase before tapered individual claws extend cleanly
      grid.fillBox(hx - 1, hy - 1, hz, hx + 1, hy, hz + 1, opts.skinShade, 'fin');
      for (const dx of [-1.5, 0, 1.5]) {
        grid.fillTaperedSegment(
          hx + dx,
          hy - 1.5,
          hz + 1,
          hx + dx * 1.15,
          hy - 3.8,
          hz + 2.6,
          0.34,
          0.38,
          0.34,
          0.22,
          0.24,
          0.22,
          clawCol,
          'scale',
          0.35
        );
      }
    } else if (opts.pose === 'relaxed') {
      // Sculpted thumb + relaxed fingers
      grid.fillBox(hx - 1, hy - 2, hz, hx + 1, hy - 1, hz + 1, opts.skinShade, 'fin');
      grid.set(hx - dir * 2, hy, hz + 1, opts.skinLight, 'fin');
    }
  }

  return grid;
}

export interface HumanLegSculptOpts {
  legHipY: number;
  pantsColor: number;
  pantsLight: number;
  pantsShade: number;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  shoeColor: number;
  shoeLight: number;
  soleColor: number;
  trimColor?: number;
  pantsEndY?: number; // leg-local y (negative) where pants end, e.g. -21
  thighThick?: number;
  calfThick?: number;
  hipZOffset?: number;
  barefoot?: boolean;
  clawColor?: number;
}

/**
 * Sculpts muscular MagicaVoxel leg anchored at hip pivot (0, 0, 0), grounded cleanly at y = -legHipY.
 */
export function sculptFableLeg(side: -1 | 1, opts: HumanLegSculptOpts): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const hipY = opts.legHipY;
  const th = opts.thighThick ?? 1.0;
  const cf = opts.calfThick ?? 1.0;
  const hipZ = opts.hipZOffset ?? 0;
  const pantsEndY = opts.pantsEndY ?? -Math.round(hipY * 0.56);

  // Main muscular spline from hip socket down to ankle
  grid.fillSpline(
    [
      { x: 0, y: 1.5, z: hipZ, rx: 3.6 * th, ry: 3.2 * th, rz: 3.6 * th },
      { x: side * 0.3, y: -hipY * 0.25, z: 0.4 + hipZ * 0.25, rx: 3.7 * th, ry: 3.4 * th, rz: 3.8 * th },
      { x: side * 0.4, y: -hipY * 0.48, z: 0.3, rx: 3.1 * th, ry: 2.9 * th, rz: 3.2 * th },
      { x: side * 0.4, y: -hipY * 0.68, z: -0.4, rx: 3.1 * cf, ry: 2.9 * cf, rz: 3.3 * cf },
      { x: side * 0.3, y: -hipY + 3, z: -0.2, rx: 2.3 * cf, ry: 2.2 * cf, rz: 2.4 * cf },
    ],
    (x, y, z) => {
      if (y >= pantsEndY) {
        if (Math.abs(y - pantsEndY) < 1.1 && opts.trimColor !== undefined) return opts.trimColor;
        if (z > 2.2) return opts.pantsLight;
        if (z < -2.0 || Math.abs(x) > 3.1 * th) return opts.pantsShade;
        return opts.pantsColor;
      }
      if (!opts.barefoot && y <= -hipY + 8) {
        return y <= -hipY + 4 ? opts.shoeColor : opts.shoeLight;
      }
      return z > 1.4 || x * side > 1.4 ? opts.skinLight : z < -1.8 ? opts.skinShade : opts.skinBase;
    },
    (_x, y) => (y >= pantsEndY || (!opts.barefoot && y <= -hipY + 8) ? 'scale' : 'fin'),
    10
  );

  // Quad & knee highlight
  grid.fillEllipsoid(
    side * 0.5,
    -hipY * 0.28,
    1.9,
    2.1 * th,
    3.5,
    1.8 * th,
    opts.pantsLight,
    'scale'
  );

  // Foot grounded cleanly so minY = -hipY (occupies row y = -hipY at lowest cell)
  if (opts.barefoot) {
    grid.fillBox(-2, -hipY, -2, 3, -hipY + 2, 4, opts.skinShade, 'fin');
    grid.fillBox(-2, -hipY + 1, -1, 2, -hipY + 2, 3, opts.skinBase, 'fin');
    const clawCol = opts.clawColor ?? 0x1a1218;
    for (const dx of [-1, 0, 1]) {
      grid.fillBox(dx * 1, -hipY, 4, dx * 1, -hipY + 1, 6, clawCol, 'scale');
    }
  } else {
    grid.fillBox(-3, -hipY, -3, 3, -hipY, 5, opts.soleColor, 'scale');
    grid.fillBox(-2, -hipY + 1, -2, 2, -hipY + 3, 5, opts.shoeColor, 'scale');
    grid.fillBox(-2, -hipY + 2, 2, 2, -hipY + 3, 4, opts.shoeLight, 'scale');
    if (opts.trimColor !== undefined) {
      grid.fillBox(-2, -hipY + 4, -2, 2, -hipY + 4, 2, opts.trimColor, 'scale');
    }
  }

  return grid;
}

/**
 * Sculpts cambered V-dihedral feathered raptor wing (Minokawa-style) for Tigmamanukan.
 */
export function sculptRaptorWingGrid(
  side: 1 | -1,
  opts: {
    baseColor: number;
    deepColor: number;
    brightColor: number;
    goldColor: number;
    glowColor: number;
  }
): VoxelSculptGrid {
  const wg = new VoxelSculptGrid();
  // Leading edge wing bone spline arching out and back
  wg.fillSpline(
    [
      { x: -side * 1.5, y: 0, z: 0, rx: 2.1, ry: 1.7, rz: 2.3 },
      { x: side * 8, y: 5.5, z: -1.5, rx: 1.8, ry: 1.4, rz: 2.0 },
      { x: side * 17, y: 9.5, z: -4.2, rx: 1.4, ry: 1.1, rz: 1.6 },
      { x: side * 25, y: 12.0, z: -8.0, rx: 0.9, ry: 0.85, rz: 1.1 },
    ],
    (_x, y) => (y > 9.5 ? opts.glowColor : opts.goldColor),
    (_x, y) => (y > 9.5 ? 'emissive' : 'brass'),
    10
  );

  // Layered primary & secondary flight feathers trailing cleanly back
  for (let f = 0; f < 10; f++) {
    const u = f / 9;
    const fx = side * (2.5 + u * 21.5);
    const fy = u * 11.4;
    const fzStart = -0.5 - u * 7.2;
    const dropZ = 10.5 - u * 2.5 + (f % 2) * 1.2;
    const dropY = 3.2 - u * 1.4;
    wg.fillTaperedSegment(
      fx,
      fy,
      fzStart,
      fx + side * 2.2,
      fy - dropY,
      fzStart - dropZ,
      1.45,
      0.7,
      1.35,
      0.85,
      0.45,
      0.9,
      (_x, _y, z) =>
        z < fzStart - dropZ * 0.68
          ? f >= 5
            ? opts.glowColor
            : opts.brightColor
          : f % 2 === 0
            ? opts.baseColor
            : opts.deepColor,
      (_x, _y, z) => (z < fzStart - dropZ * 0.68 && f >= 5 ? 'emissive' : 'scale'),
      0.45
    );
    // Upper wing covert layer
    wg.fillTaperedSegment(
      fx,
      fy + 0.6,
      fzStart + 0.4,
      fx + side * 1.0,
      fy - dropY * 0.4,
      fzStart - dropZ * 0.45,
      1.5,
      0.65,
      1.2,
      1.0,
      0.45,
      0.85,
      f % 2 === 0 ? opts.brightColor : opts.baseColor,
      'scale',
      0.5
    );
  }
  return wg;
}

/**
 * Sculpts cambered gothic bat-wing with radial finger bone struts & thumb claw for Manananggal.
 */
export function sculptBatWingGrid(
  side: 1 | -1,
  opts: {
    boneDark: number;
    boneMid: number;
    membraneDark: number;
    membraneEdge: number;
    clawIvory: number;
  }
): VoxelSculptGrid {
  const wg = new VoxelSculptGrid();
  const wrist = { x: side * 17, y: 11.5, z: -2.0 };
  const tip = { x: side * 31, y: 13.0, z: -8.5 };

  // Main upper arm + forearm bone arch
  wg.fillSpline(
    [
      { x: -side * 1.5, y: 0, z: 0, rx: 1.8, ry: 1.6, rz: 1.8 },
      { x: side * 8, y: 6.5, z: -0.6, rx: 1.5, ry: 1.4, rz: 1.5 },
      { x: wrist.x, y: wrist.y, z: wrist.z, rx: 1.4, ry: 1.3, rz: 1.4 },
      { x: tip.x, y: tip.y, z: tip.z, rx: 0.85, ry: 0.8, rz: 0.9 },
    ],
    opts.boneDark,
    'scale',
    10
  );

  // Curved ivory thumb claw spur at wrist apex
  wg.fillTaperedSegment(
    wrist.x,
    wrist.y + 0.5,
    wrist.z + 0.4,
    wrist.x + side * 0.5,
    wrist.y + 4.4,
    wrist.z + 1.4,
    0.9,
    0.85,
    0.9,
    0.4,
    0.55,
    0.45,
    opts.clawIvory,
    'fin',
    0.4
  );

  // 3 radial wing finger bone struts + taut sculpted membrane panels between them
  const fingerTips: Array<[number, number, number]> = [
    [side * 28, 7.0, -14.5],
    [side * 19, 3.0, -15.5],
    [side * 10, -2.5, -13.5],
  ];

  // Fill continuous cambered membrane lattice spanning shoulder -> wrist -> tip -> fingers -> ribs
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const bx = side * (1.0 + u * 29.5);
    const by = u <= 0.55 ? (u / 0.55) * 11.5 : 11.5 + ((u - 0.55) / 0.45) * 1.5;
    const bz = u <= 0.55 ? -(u / 0.55) * 2.0 : -2.0 - ((u - 0.55) / 0.45) * 6.5;
    const spanZ = 9.0 + Math.sin(u * Math.PI) * 5.0;
    const dropY = 8.5 - u * 4.0;
    wg.fillTaperedSegment(
      bx,
      by,
      bz,
      bx + side * 0.5,
      by - dropY,
      bz - spanZ,
      1.15,
      0.55,
      1.05,
      0.95,
      0.45,
      0.95,
      (_x, _y, z) => (z < bz - spanZ * 0.84 ? opts.membraneEdge : opts.membraneDark),
      'scale',
      0.45
    );
  }

  for (const [fx, fy, fz] of fingerTips) {
    wg.fillTaperedSegment(
      wrist.x,
      wrist.y,
      wrist.z,
      fx,
      fy,
      fz,
      1.0,
      0.9,
      1.0,
      0.55,
      0.55,
      0.55,
      opts.boneMid,
      'scale',
      0.45
    );
  }

  return wg;
}

export function sculptGenericVTorso(
  grid: VoxelSculptGrid,
  opts: {
    waistRx: number;
    chestRx: number;
    waistRz: number;
    chestRz: number;
    height: number;
    colorFn: (x: number, y: number, z: number) => number;
    finishFn?: (x: number, y: number, z: number) => MythicFinish;
  }
): void {
  const { waistRx, chestRx, waistRz, chestRz, height, colorFn, finishFn } = opts;
  for (let y = 0; y <= height; y++) {
    const t = y / Math.max(1, height);
    const rx = t <= 0.8 ? waistRx + (t / 0.8) * (chestRx - waistRx) : chestRx - ((t - 0.8) / 0.2) * (chestRx * 0.22);
    const rz = t <= 0.8 ? waistRz + (t / 0.8) * (chestRz - waistRz) : chestRz - ((t - 0.8) / 0.2) * (chestRz * 0.22);
    const maxXi = Math.ceil(rx);
    const maxZi = Math.ceil(rz);
    for (let x = -maxXi; x <= maxXi; x++) {
      for (let z = -maxZi; z <= maxZi; z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 <= 1.0) {
          grid.set(x, y, z, colorFn(x, y, z), finishFn ? finishFn(x, y, z) : 'scale');
        }
      }
    }
  }
}

export type { MagicaFaceArchetype };
