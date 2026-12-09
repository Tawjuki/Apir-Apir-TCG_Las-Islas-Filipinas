import * as THREE from 'three';

export interface CrayonPastelTextureSet {
  albedoMap: THREE.DataTexture;
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

let cachedCrayonTextures: CrayonPastelTextureSet | null = null;
let cachedAnisotropy = 1;

export function fract(v: number): number {
  return v - Math.floor(v);
}

function tileHash2D(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  const h = Math.sin(px * 127.1 + py * 311.7 + seed * 74.7) * 43758.5453123;
  return fract(h);
}

function periodicValueNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = tileHash2D(ix, iy, freq, seed);
  const n10 = tileHash2D(ix + 1, iy, freq, seed);
  const n01 = tileHash2D(ix, iy + 1, freq, seed);
  const n11 = tileHash2D(ix + 1, iy + 1, freq, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

export function getCrayonPastelTextures(maxAnisotropy = 4): CrayonPastelTextureSet {
  const targetAniso = Math.max(1, Math.min(16, maxAnisotropy));
  if (cachedCrayonTextures) {
    if (targetAniso > cachedAnisotropy) {
      cachedAnisotropy = targetAniso;
      cachedCrayonTextures.albedoMap.anisotropy = targetAniso;
      cachedCrayonTextures.bumpMap.anisotropy = targetAniso;
      cachedCrayonTextures.roughnessMap.anisotropy = targetAniso;
      cachedCrayonTextures.albedoMap.needsUpdate = true;
      cachedCrayonTextures.bumpMap.needsUpdate = true;
      cachedCrayonTextures.roughnessMap.needsUpdate = true;
    }
    return cachedCrayonTextures;
  }

  const size = 256;
  const albedoData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);
  const roughnessData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const diagA = fract(u * 3 + v * 2);
      const diagB = fract(u * 2 - v * 3);

      const stroke1 = periodicValueNoise(diagA, fract(u + v), 18, 1.3);
      const stroke2 = periodicValueNoise(diagB, fract(u * 2 - v), 26, 4.7);
      const broadWash = periodicValueNoise(u, v, 6, 9.1);

      const paperCoarse = periodicValueNoise(u, v, 24, 15.2);
      const paperFine = periodicValueNoise(u, v, 64, 27.8);
      const weave =
        0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 32) * Math.cos(v * Math.PI * 2 * 32);
      const tooth = paperCoarse * 0.5 + paperFine * 0.35 + weave * 0.15;

      const strokeMix = stroke1 * 0.58 + stroke2 * 0.42;
      const waxCoverage = Math.min(
        1,
        Math.max(0, strokeMix * 0.72 + broadWash * 0.28 - (1 - tooth) * 0.24)
      );
      const paperFlecks = tooth < 0.34 ? (0.34 - tooth) * 0.85 : 0;

      const baseMul = 0.84 + waxCoverage * 0.15 - paperFlecks * 0.14;
      const warmShift = (broadWash - 0.5) * 0.045;
      const r = Math.min(
        255,
        Math.max(198, Math.round((baseMul + warmShift + paperFlecks * 0.08) * 255))
      );
      const g = Math.min(
        255,
        Math.max(198, Math.round((baseMul + paperFlecks * 0.07) * 255))
      );
      const b = Math.min(
        255,
        Math.max(198, Math.round((baseMul - warmShift * 0.8 + paperFlecks * 0.09) * 255))
      );

      const height = Math.min(
        255,
        Math.max(0, Math.round((tooth * 0.52 + strokeMix * 0.48) * 255))
      );

      const rough = Math.min(
        252,
        Math.max(176, Math.round((0.96 - waxCoverage * 0.24 + paperFlecks * 0.12) * 255))
      );

      const idx = (y * size + x) * 4;
      albedoData[idx] = r;
      albedoData[idx + 1] = g;
      albedoData[idx + 2] = b;
      albedoData[idx + 3] = 255;

      bumpData[idx] = height;
      bumpData[idx + 1] = height;
      bumpData[idx + 2] = height;
      bumpData[idx + 3] = 255;

      roughnessData[idx] = rough;
      roughnessData[idx + 1] = rough;
      roughnessData[idx + 2] = rough;
      roughnessData[idx + 3] = 255;
    }
  }

  const configure = (tex: THREE.DataTexture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = targetAniso;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedAnisotropy = targetAniso;
  cachedCrayonTextures = {
    albedoMap: configure(new THREE.DataTexture(albedoData, size, size, THREE.RGBAFormat), true),
    bumpMap: configure(new THREE.DataTexture(bumpData, size, size, THREE.RGBAFormat), false),
    roughnessMap: configure(
      new THREE.DataTexture(roughnessData, size, size, THREE.RGBAFormat),
      false
    ),
  };
  return cachedCrayonTextures;
}
