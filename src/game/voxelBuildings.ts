import * as THREE from 'three';
import type { LaneBuildingSlot } from './lanes';
import { fract, getCrayonPastelTextures, type CrayonPastelTextureSet } from './crayonTextures';
import {
  createSpring2DState,
  resetSpring2DState,
  sampleSettlementWind,
  SECONDARY_SPRING_PRESETS,
  stepSpring2D,
  type SettlementWindSample,
  type Spring2DState,
} from './secondarySpring';
import { AabbFaceCuller, type AabbBounds } from './voxelSpatialCuller';
import {
  BUILDING_FINISH_ORDER,
  BUILDING_LOT_SIZE,
  type BuildingDefinition,
  type BuildingFinish,
  type BuildingId,
  type BuildingVoxelBox,
  type VoxelBuildingVisual,
} from './buildings/types';
import {
  buildFarmhouseCoreBoxes,
  buildFishingDockBoxes,
  buildSariSariStoreBoxes,
  buildSquareFarmhouseLotBoxes,
  buildVendorStallBoxes,
} from './buildings/civicBuildings';
import {
  buildForgeBoxes,
  buildLumberMillBoxes,
  buildWatchtowerBoxes,
} from './buildings/craftBuildings';
import {
  buildMiningCampBoxes,
  buildPunsoShrineBoxes,
  buildUndergroundDenBoxes,
} from './buildings/folkBuildings';

export {
  BUILDING_FINISH_ORDER,
  BUILDING_LOT_HALF,
  BUILDING_LOT_SIZE,
  BUILDING_SKILL_SPECS,
  getBuildingSkillSpec,
  type BuildingDefinition,
  type BuildingFinish,
  type BuildingId,
  type BuildingPassiveTargeting,
  type BuildingSkillSpec,
  type BuildingVoxelBox,
  type VoxelBuildingVisual,
} from './buildings/types';
export { buildFarmhouseCoreBoxes } from './buildings/civicBuildings';

const _tmpColor = new THREE.Color();
const _pastelPaperColor = new THREE.Color(0xfcf4e6);

const BUILDING_FACE_NORMALS: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const BUILDING_FACE_CORNERS: readonly (readonly [number, number, number][])[] = [
  [
    [0.5, 0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, -0.5, -0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, -0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, -0.5, 0.5],
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0.5, -0.5, 0.5],
  ],
  [
    [-0.5, 0.5, 0.5],
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
  ],
  [
    [0.5, 0.5, -0.5],
    [0.5, -0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, 0.5, -0.5],
  ],
];

export function mergeBuildingBoxesByFinish(
  boxes: readonly BuildingVoxelBox[],
  pivot: readonly [number, number, number] = [0, 0, 0],
  keepAllFaces = false
): Record<BuildingFinish, THREE.BufferGeometry | null> {
  const buckets: Record<BuildingFinish, Array<{ box: BuildingVoxelBox; origIdx: number }>> = {
    matte: [],
    wood: [],
    stone: [],
    metal: [],
    water: [],
    emissive: [],
  };

  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    buckets[box.finish ?? 'matte'].push({ box, origIdx: i });
  }

  let culler: AabbFaceCuller | null = null;
  if (!keepAllFaces && boxes.length > 0) {
    const bounds: AabbBounds[] = new Array(boxes.length);
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const hx = b.sx * 0.5;
      const hz = b.sz * 0.5;
      bounds[i] = {
        x0: b.x - hx,
        x1: b.x + hx,
        y0: b.yBottom,
        y1: b.yBottom + b.sy,
        z0: b.z - hz,
        z1: b.z + hz,
      };
    }
    culler = new AabbFaceCuller(bounds, { epsOcc: 0.001, cullCoplanarCovered: false });
  }

  const result: Record<BuildingFinish, THREE.BufferGeometry | null> = {
    matte: null,
    wood: null,
    stone: null,
    metal: null,
    water: null,
    emissive: null,
  };

  const [px, py, pz] = pivot;
  const uvWorldScale = 0.58;

  BUILDING_FINISH_ORDER.forEach((finish) => {
    const list = buckets[finish];
    if (list.length === 0) return;

    const isEmissive = finish === 'emissive';
    const isWater = finish === 'water';
    const pastelBlend =
      finish === 'matte' ? 0.03 : finish === 'stone' ? 0.025 : finish === 'wood' ? 0.02 : 0;

    const keptQuads: number[] = [];
    for (let b = 0; b < list.length; b++) {
      const { box, origIdx } = list[b];
      const cullBottom = !keepAllFaces && !box.animTag && box.yBottom <= 0.001;
      for (let face = 0; face < 6; face++) {
        if (cullBottom && face === 3) continue;
        if (culler && culler.isFaceOccluded(origIdx, face)) continue;
        keptQuads.push(b, face);
      }
    }

    if (keptQuads.length === 0) return;

    const totalQuads = keptQuads.length / 2;
    const totalVerts = totalQuads * 4;
    const totalIndices = totalQuads * 6;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices =
      totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

    let lastListIdx = -1;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let offU = 0;
    let offV = 0;
    let boxJitter = 1;

    for (let q = 0; q < totalQuads; q++) {
      const b = keptQuads[q * 2];
      const face = keptQuads[q * 2 + 1];
      if (b !== lastListIdx) {
        lastListIdx = b;
        const box = list[b].box;
        cx = box.x - px;
        cy = box.yBottom + box.sy * 0.5 - py;
        cz = box.z - pz;
        sx = box.sx;
        sy = box.sy;
        sz = box.sz;

        offU =
          fract(Math.sin((b + 1) * 19.13 + box.x * 3.7 + box.yBottom * 5.3) * 437.54) * 0.35;
        offV =
          fract(Math.cos((b + 1) * 23.71 + box.z * 4.1 + box.yBottom * 2.9) * 291.17) * 0.35;
        boxJitter =
          isEmissive || isWater
            ? 1
            : 0.97 +
              fract(Math.sin((b + 1) * 31.7 + box.x * 7.3 + box.z * 11.1) * 437.54) * 0.06;

        _tmpColor.setHex(box.color);
        if (pastelBlend > 0) {
          _tmpColor.lerp(_pastelPaperColor, pastelBlend);
        }
      }

      const [nx, ny, nz] = BUILDING_FACE_NORMALS[face];
      const corners = BUILDING_FACE_CORNERS[face];
      const vOffset = q * 4;

      for (let c = 0; c < 4; c++) {
        const dst = (vOffset + c) * 3;
        const lx = corners[c][0];
        const ly = corners[c][1];
        const lz = corners[c][2];

        const wx = lx * sx + cx;
        const wy = ly * sy + cy;
        const wz = lz * sz + cz;

        positions[dst] = wx;
        positions[dst + 1] = wy;
        positions[dst + 2] = wz;

        normals[dst] = nx;
        normals[dst + 1] = ny;
        normals[dst + 2] = nz;

        let shadeR = 1;
        let shadeG = 1;
        let shadeB = 1;
        if (isEmissive) {
          const coreLift = ny > 0.5 ? 1.05 : ly > 0 ? 1.02 : 0.96;
          shadeR = coreLift;
          shadeG = coreLift;
          shadeB = coreLift;
        } else if (isWater) {
          const waterTone = ny > 0.5 ? 1.03 : 0.95;
          shadeR = waterTone;
          shadeG = waterTone;
          shadeB = waterTone;
        } else {
          const faceTone =
            ny > 0.5 ? 1.06 : ny < -0.5 ? 0.85 : nz > 0.5 ? 1.02 : nz < -0.5 ? 0.93 : 0.96;
          const warmLift = ny > 0.5 || nz > 0.5 ? 1.012 : 0.992;
          const coolBounce = ny < -0.5 ? 1.02 : 0.995;
          const vertGrad = ly > 0 ? 1.025 : 0.94;
          const combined = faceTone * vertGrad * boxJitter;
          shadeR = Math.min(1.12, combined * warmLift);
          shadeG = Math.min(1.12, combined);
          shadeB = Math.min(1.12, combined * coolBounce);
        }

        colors[dst] = Math.min(1, _tmpColor.r * shadeR);
        colors[dst + 1] = Math.min(1, _tmpColor.g * shadeG);
        colors[dst + 2] = Math.min(1, _tmpColor.b * shadeB);

        const uvX = wx + px;
        const uvY = wy + py;
        const uvZ = wz + pz;
        const uvDst = (vOffset + c) * 2;
        if (Math.abs(nx) > 0.5) {
          uvs[uvDst] = uvZ * uvWorldScale + offU;
          uvs[uvDst + 1] = uvY * uvWorldScale + offV;
        } else if (Math.abs(ny) > 0.5) {
          uvs[uvDst] = uvX * uvWorldScale + offU;
          uvs[uvDst + 1] = uvZ * uvWorldScale + offV;
        } else {
          uvs[uvDst] = uvX * uvWorldScale + offU;
          uvs[uvDst + 1] = uvY * uvWorldScale + offV;
        }
      }

      const iOffset = q * 6;
      indices[iOffset] = vOffset;
      indices[iOffset + 1] = vOffset + 1;
      indices[iOffset + 2] = vOffset + 2;
      indices[iOffset + 3] = vOffset;
      indices[iOffset + 4] = vOffset + 2;
      indices[iOffset + 5] = vOffset + 3;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    result[finish] = geo;
  });

  return result;
}

const BUILDING_BUILDERS: Record<BuildingId, () => BuildingVoxelBox[]> = {
  farmhouse: buildSquareFarmhouseLotBoxes,
  forge: buildForgeBoxes,
  fishing_dock: buildFishingDockBoxes,
  sari_sari_store: buildSariSariStoreBoxes,
  vendor_stall: buildVendorStallBoxes,
  watchtower: buildWatchtowerBoxes,
  lumber_mill: buildLumberMillBoxes,
  underground_den: buildUndergroundDenBoxes,
  punso_shrine: buildPunsoShrineBoxes,
  mining_camp: buildMiningCampBoxes,
};

function computeMaxHeight(boxes: readonly BuildingVoxelBox[]): number {
  let maxY = 0;
  for (const box of boxes) {
    maxY = Math.max(maxY, box.yBottom + box.sy);
  }
  return Number(maxY.toFixed(2));
}

export const BUILDING_DEFINITIONS: readonly BuildingDefinition[] = [
  {
    id: 'farmhouse',
    name: 'Farmhouse',
    makerUnitId: 'magsasaka',
    makerName: 'Magsasaka',
    subtitle: 'Bahay kubo homestead & palay harvest yard',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildSquareFarmhouseLotBoxes()),
    accentHex: 0x71b853,
  },
  {
    id: 'forge',
    name: 'Forge',
    makerUnitId: 'panday',
    makerName: 'Panday',
    subtitle: 'Stone blast furnace, iron anvil & quench smithy',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildForgeBoxes()),
    accentHex: 0xff7b29,
  },
  {
    id: 'fishing_dock',
    name: 'Fishing Dock',
    makerUnitId: 'mangingisda',
    makerName: 'Mangingisda',
    subtitle: 'Coastal timber wharf, fish traps & moored bangka',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildFishingDockBoxes()),
    accentHex: 0x2e8fa0,
  },
  {
    id: 'sari_sari_store',
    name: 'Sari-Sari Store',
    makerUnitId: 'tindera',
    makerName: 'Tindera',
    subtitle: 'Corner tindahan with open counter & snack jars',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildSariSariStoreBoxes()),
    accentHex: 0xd9485f,
  },
  {
    id: 'vendor_stall',
    name: 'Vendor Stall',
    makerUnitId: 'maglalako',
    makerName: 'Maglalako',
    subtitle: 'Covered market kariton & woven bilao produce trays',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildVendorStallBoxes()),
    accentHex: 0xf5b731,
  },
  {
    id: 'watchtower',
    name: 'Watchtower',
    makerUnitId: 'mason',
    makerName: 'Mason',
    subtitle: 'Crenellated basalt bastion & signal brazier tower',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildWatchtowerBoxes()),
    accentHex: 0xd9a13b,
  },
  {
    id: 'lumber_mill',
    name: 'Lumber Mill',
    makerUnitId: 'karpintero',
    makerName: 'Karpintero',
    subtitle: 'Timber saw-shed, circular steel saw & plank stacks',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildLumberMillBoxes()),
    accentHex: 0xd4a45e,
  },
  {
    id: 'underground_den',
    name: 'Underground Den',
    makerUnitId: 'duwende',
    makerName: 'Duwende',
    subtitle: 'Mossy toadstool burrow, glowing crystals & gold chest',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildUndergroundDenBoxes()),
    accentHex: 0x45e0c6,
  },
  {
    id: 'punso_shrine',
    name: 'Punso Shrine',
    makerUnitId: 'nuno_sa_punso',
    makerName: 'Nuno sa Punso',
    subtitle: 'Sacred earth mound, capiz dambana & spirit wisps',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildPunsoShrineBoxes()),
    accentHex: 0x5ef2a8,
  },
  {
    id: 'mining_camp',
    name: 'Mining Camp',
    makerUnitId: 'sarangay',
    makerName: 'Sarangay',
    subtitle: 'Quarry cliff shaft, steel rails & loaded ore cart',
    lotSize: BUILDING_LOT_SIZE,
    targetHeight: computeMaxHeight(buildMiningCampBoxes()),
    accentHex: 0xf2be42,
  },
];

const BUILDING_DEF_BY_ID: ReadonlyMap<BuildingId, BuildingDefinition> = new Map(
  BUILDING_DEFINITIONS.map((def) => [def.id, def])
);

export function getBuildingDefinition(buildingId: BuildingId): BuildingDefinition {
  const def = BUILDING_DEF_BY_ID.get(buildingId);
  if (!def) {
    throw new Error(`Unknown building ID: ${String(buildingId)}`);
  }
  return def;
}

export function buildBuildingVoxelBoxes(buildingId: BuildingId): BuildingVoxelBox[] {
  const builder = BUILDING_BUILDERS[buildingId];
  if (!builder) {
    throw new Error(`Unknown building ID: ${String(buildingId)}`);
  }
  return builder();
}

function applySubtleCrayonAlbedoBlend(
  mat: THREE.MeshStandardMaterial,
  albedoOpacity: number,
  cacheKey: string
): THREE.MeshStandardMaterial {
  const opacityLiteral = albedoOpacity.toFixed(2);
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        #ifdef DECODE_VIDEO_TEXTURE
          sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
        #endif
        diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, ${opacityLiteral} );
      #endif`
    );
  };
  return mat;
}

function createPerVertexEmissiveMaterial(
  crayonTextures: CrayonPastelTextureSet,
  intensity = 1.15
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.006,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.04,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: intensity,
  });
  mat.customProgramCacheKey = () => 'building-per-vertex-emissive-v3';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, 0.24 );
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= diffuseColor.rgb;`
      );
  };
  return mat;
}

type StaticBuildingMaterialKey = Exclude<BuildingFinish, 'emissive'>;
const sharedStaticBuildingMatsCache = new Map<
  number,
  Record<StaticBuildingMaterialKey, THREE.MeshStandardMaterial>
>();

function getSharedStaticBuildingMaterials(
  maxAnisotropy?: number
): Record<StaticBuildingMaterialKey, THREE.MeshStandardMaterial> {
  const anisoKey = Math.max(1, Math.round(maxAnisotropy ?? 4));
  const cached = sharedStaticBuildingMatsCache.get(anisoKey);
  if (cached) return cached;

  const crayonTextures = getCrayonPastelTextures(anisoKey);
  const mats: Record<StaticBuildingMaterialKey, THREE.MeshStandardMaterial> = {
    matte: applySubtleCrayonAlbedoBlend(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: crayonTextures.albedoMap,
        bumpMap: crayonTextures.bumpMap,
        bumpScale: 0.018,
        roughnessMap: crayonTextures.roughnessMap,
        vertexColors: true,
        roughness: 0.95,
        metalness: 0.02,
      }),
      0.38,
      'building-crayon-matte-v1'
    ),
    wood: applySubtleCrayonAlbedoBlend(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: crayonTextures.albedoMap,
        bumpMap: crayonTextures.bumpMap,
        bumpScale: 0.016,
        roughnessMap: crayonTextures.roughnessMap,
        vertexColors: true,
        roughness: 0.82,
        metalness: 0.04,
      }),
      0.35,
      'building-crayon-wood-v1'
    ),
    stone: applySubtleCrayonAlbedoBlend(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: crayonTextures.albedoMap,
        bumpMap: crayonTextures.bumpMap,
        bumpScale: 0.022,
        roughnessMap: crayonTextures.roughnessMap,
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.06,
      }),
      0.4,
      'building-crayon-stone-v1'
    ),
    metal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: crayonTextures.bumpMap,
      bumpScale: 0.008,
      roughnessMap: crayonTextures.roughnessMap,
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.78,
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: crayonTextures.bumpMap,
      bumpScale: 0.006,
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.25,
    }),
  };

  sharedStaticBuildingMatsCache.set(anisoKey, mats);
  return mats;
}

function createBuildingMaterialMap(
  emissiveIntensity: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
  maxAnisotropy?: number
): Record<BuildingFinish, THREE.MeshStandardMaterial> {
  const staticMats = getSharedStaticBuildingMaterials(maxAnisotropy);
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  return {
    ...staticMats,
    emissive: track(createPerVertexEmissiveMaterial(crayonTextures, emissiveIntensity)),
  };
}

interface AnimatedSubNode {
  tag: string;
  parentTag?: string;
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  worldX: number;
  worldZ: number;
  phase: number;
  trailingIndex: number;
  spring?: Spring2DState;
}

interface BuildingAnimRuntime {
  prevElapsed: number | null;
  readonly wind: SettlementWindSample;
  readonly nodeByTag: ReadonlyMap<string, AnimatedSubNode>;
}

function isWindSpringTag(tag: string): boolean {
  return (
    tag === 'parol' ||
    tag === 'crops' ||
    tag.startsWith('crops_') ||
    tag.startsWith('banner_') ||
    tag.startsWith('daing_') ||
    tag.startsWith('awning_x_') ||
    tag.startsWith('awning_z_') ||
    tag.startsWith('lantern_') ||
    tag.startsWith('porch_lantern_') ||
    tag.startsWith('cart_lantern_') ||
    tag.startsWith('rod_line_')
  );
}

function hashTagPhase(tag: string): number {
  let h = 0;
  for (let i = 0; i < tag.length; i++) {
    h = (h * 31 + tag.charCodeAt(i)) % 997;
  }
  return (h / 997) * Math.PI * 2;
}

function parseTrailingIndex(tag: string): number {
  const parts = tag.split('_');
  const last = Number(parts[parts.length - 1]);
  return Number.isFinite(last) ? last : 0;
}

function buildBuildingSceneNodes(
  boxes: readonly BuildingVoxelBox[],
  matMap: Record<BuildingFinish, THREE.MeshStandardMaterial>,
  castShadow: boolean,
  rootGroup: THREE.Group,
  track: <T extends { dispose: () => void }>(item: T) => T
): BuildingAnimRuntime & { nodes: AnimatedSubNode[] } {
  const staticBoxes: BuildingVoxelBox[] = [];
  const animBuckets = new Map<
    string,
    {
      pivot: readonly [number, number, number];
      parentTag?: string;
      boxes: BuildingVoxelBox[];
      group: THREE.Group;
    }
  >();

  for (const box of boxes) {
    if (!box.animTag) {
      staticBoxes.push(box);
      continue;
    }
    let entry = animBuckets.get(box.animTag);
    if (!entry) {
      const subGroup = new THREE.Group();
      subGroup.name = box.animTag;
      entry = {
        pivot: box.pivot ?? [box.x, box.yBottom + box.sy * 0.5, box.z],
        parentTag: box.parentTag,
        boxes: [],
        group: subGroup,
      };
      animBuckets.set(box.animTag, entry);
    } else if (box.parentTag && !entry.parentTag) {
      entry.parentTag = box.parentTag;
    }
    entry.boxes.push(box);
  }

  const staticMerged = mergeBuildingBoxesByFinish(staticBoxes);
  BUILDING_FINISH_ORDER.forEach((finish) => {
    const geo = staticMerged[finish];
    if (!geo) return;
    track(geo);
    const mesh = new THREE.Mesh(geo, matMap[finish]);
    mesh.castShadow = castShadow && finish !== 'emissive' && finish !== 'water';
    mesh.receiveShadow = castShadow;
    rootGroup.add(mesh);
  });

  const unsortedNodes: AnimatedSubNode[] = [];
  const nodeByTag = new Map<string, AnimatedSubNode>();

  animBuckets.forEach((entry, tag) => {
    const subGroup = entry.group;
    const parentBucket = entry.parentTag ? animBuckets.get(entry.parentTag) : undefined;
    const baseX = parentBucket ? entry.pivot[0] - parentBucket.pivot[0] : entry.pivot[0];
    const baseY = parentBucket ? entry.pivot[1] - parentBucket.pivot[1] : entry.pivot[1];
    const baseZ = parentBucket ? entry.pivot[2] - parentBucket.pivot[2] : entry.pivot[2];
    subGroup.position.set(baseX, baseY, baseZ);

    const subMerged = mergeBuildingBoxesByFinish(entry.boxes, entry.pivot, true);
    BUILDING_FINISH_ORDER.forEach((finish) => {
      const geo = subMerged[finish];
      if (!geo) return;
      track(geo);
      const mesh = new THREE.Mesh(geo, matMap[finish]);
      mesh.castShadow = castShadow && finish !== 'emissive' && finish !== 'water';
      mesh.receiveShadow = castShadow;
      subGroup.add(mesh);
    });

    if (parentBucket) {
      parentBucket.group.add(subGroup);
    } else {
      rootGroup.add(subGroup);
    }

    const node: AnimatedSubNode = {
      tag,
      parentTag: parentBucket ? entry.parentTag : undefined,
      group: subGroup,
      baseX,
      baseY,
      baseZ,
      worldX: entry.pivot[0],
      worldZ: entry.pivot[2],
      phase: hashTagPhase(tag),
      trailingIndex: parseTrailingIndex(tag),
      spring: isWindSpringTag(tag) ? createSpring2DState() : undefined,
    };
    unsortedNodes.push(node);
    nodeByTag.set(tag, node);
  });

  // Topological order so parent tags always integrate before child tags
  const nodes: AnimatedSubNode[] = [];
  const visited = new Set<string>();
  const visit = (node: AnimatedSubNode) => {
    if (visited.has(node.tag)) return;
    if (node.parentTag) {
      const p = nodeByTag.get(node.parentTag);
      if (p) visit(p);
    }
    visited.add(node.tag);
    nodes.push(node);
  };
  for (let i = 0; i < unsortedNodes.length; i++) {
    visit(unsortedNodes[i]);
  }

  return {
    nodes,
    prevElapsed: null,
    wind: { windX: 0, windZ: 0, gust: 1 },
    nodeByTag,
  };
}

function stepWindSpringNodes(
  nodes: readonly AnimatedSubNode[],
  runtime: BuildingAnimRuntime,
  elapsed: number,
  stepDt: number
): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const spring = node.spring;
    if (!spring) continue;

    const { tag, group, baseY, worldX, worldZ, phase, trailingIndex } = node;
    const wind = sampleSettlementWind(worldX, worldZ, elapsed, phase, runtime.wind);

    if (tag.startsWith('banner_')) {
      const parentSpring = node.parentTag ? runtime.nodeByTag.get(node.parentTag)?.spring : undefined;
      const flutter =
        Math.sin(elapsed * 3.9 - trailingIndex * 0.85 + phase) *
        (0.09 + trailingIndex * 0.05) *
        wind.gust;
      const targetZ =
        wind.windZ * (0.22 + trailingIndex * 0.08) +
        flutter +
        (parentSpring ? parentSpring.angleZ * 0.42 - parentSpring.velZ * 0.035 : 0);
      const targetX =
        -0.04 * (1 - Math.min(1, wind.gust)) +
        Math.cos(elapsed * 2.9 - trailingIndex * 0.7) * 0.035;
      const preset =
        trailingIndex === 0
          ? SECONDARY_SPRING_PRESETS.flowingCloth
          : SECONDARY_SPRING_PRESETS.lightPlume;
      stepSpring2D(
        spring,
        stepDt,
        targetX,
        targetZ,
        0,
        parentSpring ? -parentSpring.velZ * 0.28 : 0,
        preset
      );
      group.rotation.y = spring.angleZ;
      group.rotation.z = spring.angleX * 0.35;
      continue;
    }

    if (
      tag.startsWith('lantern_') ||
      tag.startsWith('porch_lantern_') ||
      tag.startsWith('cart_lantern_')
    ) {
      const targetZ = wind.windX * 0.14 + Math.sin(elapsed * 2.1 + phase) * 0.038;
      const targetX = wind.windZ * 0.11 + Math.cos(elapsed * 1.7 + phase) * 0.028;
      const yawTarget = Math.sin(elapsed * 0.95 + phase) * 0.09 + wind.windZ * 0.06;
      stepSpring2D(
        spring,
        stepDt,
        targetX,
        targetZ,
        0,
        0,
        SECONDARY_SPRING_PRESETS.heavyPendulum,
        yawTarget
      );
      group.rotation.x = spring.angleX;
      group.rotation.z = spring.angleZ;
      group.rotation.y = spring.yaw;
      continue;
    }

    if (tag === 'parol') {
      const targetZ = wind.windX * 0.12 + Math.sin(elapsed * 1.6 + phase) * 0.045;
      const targetX = wind.windZ * 0.08;
      const yawTarget = Math.sin(elapsed * 0.95 + phase) * 0.16;
      stepSpring2D(
        spring,
        stepDt,
        targetX,
        targetZ,
        0,
        0,
        SECONDARY_SPRING_PRESETS.mediumLeather,
        yawTarget
      );
      group.rotation.x = spring.angleX;
      group.rotation.z = spring.angleZ;
      group.rotation.y = spring.yaw;
      continue;
    }

    if (tag.startsWith('daing_')) {
      const targetX = wind.windZ * 0.15 + Math.sin(elapsed * 1.9 + trailingIndex * 0.9) * 0.06;
      const targetZ = wind.windX * 0.1 + Math.cos(elapsed * 1.5 + trailingIndex) * 0.045;
      stepSpring2D(
        spring,
        stepDt,
        targetX,
        targetZ,
        0,
        0,
        SECONDARY_SPRING_PRESETS.mediumLeather
      );
      group.rotation.x = spring.angleX;
      group.rotation.z = spring.angleZ;
      continue;
    }

    if (tag.startsWith('rod_line_')) {
      const targetZ = wind.windX * 0.15 + Math.sin(elapsed * 2.2 + trailingIndex * 1.3) * 0.06;
      const targetX = wind.windZ * 0.12 + Math.cos(elapsed * 1.7 + trailingIndex * 0.8) * 0.042;
      stepSpring2D(
        spring,
        stepDt,
        targetX,
        targetZ,
        0,
        0,
        SECONDARY_SPRING_PRESETS.lightPlume
      );
      group.rotation.z = spring.angleZ;
      group.rotation.x = spring.angleX;
      group.position.y = baseY + Math.sin(elapsed * 2.8 + trailingIndex * 1.7) * 0.028;
      continue;
    }

    if (tag.startsWith('awning_x_')) {
      const targetZ = Math.abs(wind.windX) * 0.045 + Math.sin(elapsed * 2.4 + phase) * 0.032;
      stepSpring2D(spring, stepDt, 0, targetZ, 0, 0, SECONDARY_SPRING_PRESETS.mediumLeather);
      group.rotation.z = spring.angleZ;
      continue;
    }

    if (tag.startsWith('awning_z_')) {
      const targetX = wind.windZ * 0.055 + Math.sin(elapsed * 2.4 + phase) * 0.032;
      stepSpring2D(spring, stepDt, targetX, 0, 0, 0, SECONDARY_SPRING_PRESETS.mediumLeather);
      group.rotation.x = spring.angleX;
      continue;
    }

    if (tag === 'crops' || tag.startsWith('crops_')) {
      const targetZ = wind.windX * 0.065 + Math.sin(elapsed * 1.85 + trailingIndex * 0.7) * 0.03;
      const targetX = wind.windZ * 0.055 + Math.cos(elapsed * 1.45 + trailingIndex * 0.5) * 0.022;
      stepSpring2D(spring, stepDt, targetX, targetZ, 0, 0, SECONDARY_SPRING_PRESETS.lightPlume);
      group.rotation.z = spring.angleZ;
      group.rotation.x = spring.angleX;
    }
  }
}

function updateBuildingAnimations(
  nodes: readonly AnimatedSubNode[],
  runtime: BuildingAnimRuntime,
  emissiveMat: THREE.MeshStandardMaterial,
  elapsed: number,
  animate: boolean,
  baseEmissive: number
): void {
  if (!animate) {
    emissiveMat.emissiveIntensity = baseEmissive;
    runtime.prevElapsed = null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.group.position.set(n.baseX, n.baseY, n.baseZ);
      n.group.rotation.set(0, 0, 0);
      n.group.scale.set(1, 1, 1);
      if (n.spring) {
        resetSpring2DState(n.spring);
      }
    }
    return;
  }

  emissiveMat.emissiveIntensity = baseEmissive + Math.sin(elapsed * 3.8) * 0.18;

  // Integrate wind-spring nodes cleanly with bounded dt (and brief catch-up when seeking directly to elapsed > 0.25)
  if (runtime.prevElapsed === null) {
    if (elapsed > 0.25) {
      for (let k = 0; k < 3; k++) {
        stepWindSpringNodes(nodes, runtime, elapsed - (2 - k) * 0.04, 0.04);
      }
    } else if (elapsed > 0) {
      stepWindSpringNodes(nodes, runtime, elapsed, Math.min(0.05, elapsed));
    }
  } else {
    const delta = elapsed - runtime.prevElapsed;
    if (delta < -0.25) {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].spring) resetSpring2DState(nodes[i].spring!);
      }
      if (elapsed > 0.01) {
        stepWindSpringNodes(nodes, runtime, elapsed, Math.min(0.05, elapsed));
      }
    } else if (delta > 0.25) {
      for (let k = 0; k < 3; k++) {
        stepWindSpringNodes(nodes, runtime, elapsed - (2 - k) * 0.04, 0.04);
      }
    } else if (delta > 0) {
      stepWindSpringNodes(nodes, runtime, elapsed, Math.min(0.05, delta));
    }
  }
  runtime.prevElapsed = elapsed;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.spring) continue;
    const { tag, group, baseX, baseY, baseZ, trailingIndex } = node;

    if (tag === 'sawblade') {
      group.rotation.z = -elapsed * 5.2;
      continue;
    }

    if (tag === 'log_carriage') {
      group.position.x = baseX + Math.sin(elapsed * 1.15) * 0.28;
      continue;
    }

    if (tag === 'minecart') {
      group.position.x = baseX + Math.sin(elapsed * 1.05) * 0.65;
      continue;
    }

    if (tag === 'bangka') {
      group.position.y = baseY + Math.sin(elapsed * 1.65) * 0.06;
      group.rotation.x = Math.sin(elapsed * 1.35) * 0.04;
      group.rotation.z = Math.cos(elapsed * 1.1) * 0.025;
      continue;
    }

    if (tag === 'bellows_top') {
      const pump = 0.5 - 0.5 * Math.cos(elapsed * 2.5);
      group.rotation.z = pump * 0.22;
      continue;
    }

    if (tag === 'bellows_mid') {
      const pump = 0.5 - 0.5 * Math.cos(elapsed * 2.5);
      group.scale.y = 0.86 + pump * 0.44;
      continue;
    }

    if (tag === 'flame_core') {
      group.scale.y = 0.92 + Math.sin(elapsed * 7.4) * 0.16;
      group.scale.x = 1.0 + Math.cos(elapsed * 6.2) * 0.08;
      group.scale.z = 1.0 + Math.sin(elapsed * 5.8) * 0.08;
      continue;
    }

    if (tag === 'flame_tip') {
      group.position.y = baseY + Math.sin(elapsed * 8.4) * 0.075;
      group.rotation.y = elapsed * 1.8;
      const sc = 0.88 + Math.sin(elapsed * 9.5) * 0.22;
      group.scale.setScalar(sc);
      continue;
    }

    if (tag === 'door') {
      group.rotation.y = Math.sin(elapsed * 1.1) * 0.065;
      continue;
    }

    if (tag.startsWith('smoke_')) {
      const originY = baseY - trailingIndex * 0.34;
      const p = (elapsed * 0.42 + trailingIndex * 0.333) % 1;
      group.position.y = originY + p * 1.35;
      group.position.x = baseX + Math.sin(p * Math.PI * 2 + trailingIndex) * 0.12 + p * 0.2;
      group.position.z = baseZ + Math.cos(p * Math.PI * 1.5 + trailingIndex) * 0.09;
      const sc = 0.55 + Math.sin(p * Math.PI) * 0.68;
      group.scale.setScalar(sc);
      continue;
    }

    if (tag.startsWith('crystal_')) {
      group.position.y = baseY + Math.sin(elapsed * 2.15 + trailingIndex * 1.25) * 0.085;
      group.rotation.y = Math.sin(elapsed * 0.9 + trailingIndex) * 0.24;
      continue;
    }

    if (tag.startsWith('wisp_')) {
      group.position.x = baseX + Math.sin(elapsed * 1.5 + trailingIndex * 1.6) * 0.22;
      group.position.y = baseY + Math.sin(elapsed * 2.4 + trailingIndex * 1.3) * 0.16;
      group.position.z = baseZ + Math.cos(elapsed * 1.35 + trailingIndex * 1.6) * 0.22;
      group.rotation.y = elapsed * 1.4 + trailingIndex;
      continue;
    }

    if (tag.startsWith('candle_')) {
      group.scale.y = 0.9 + Math.sin(elapsed * 8.2 + trailingIndex * 2.1) * 0.18;
      group.scale.x = 0.95 + Math.cos(elapsed * 6.4 + trailingIndex) * 0.08;
    }
  }
}

export function createVoxelBuilding(
  buildingId: BuildingId,
  options: {
    position?: { x: number; y: number; z: number };
    castShadow?: boolean;
    maxAnisotropy?: number;
  } = {}
): VoxelBuildingVisual {
  const def = getBuildingDefinition(buildingId);
  const castShadow = options.castShadow ?? true;
  const pos = options.position ?? { x: 0, y: 0, z: 0 };

  const group = new THREE.Group();
  group.position.set(pos.x, pos.y, pos.z);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const baseEmissive = 1.15;
  const matMap = createBuildingMaterialMap(baseEmissive, track, options.maxAnisotropy);
  const boxes = buildBuildingVoxelBoxes(buildingId);
  const animBuild = buildBuildingSceneNodes(boxes, matMap, castShadow, group, track);

  return {
    group,
    heightWorldUnits: def.targetHeight,
    update: (elapsed: number, animate = true) => {
      updateBuildingAnimations(animBuild.nodes, animBuild, matMap.emissive, elapsed, animate, baseEmissive);
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

export interface FarmhouseCropPlotSpec {
  plotIndex: number;
  localX: number;
  localZ: number;
  size: number;
  status: 'grown' | 'empty';
}

export const FARMHOUSE_BACK_CROP_PLOTS: readonly FarmhouseCropPlotSpec[] = [
  { plotIndex: 0, localX: -6.8, localZ: -3.1, size: 2, status: 'grown' },
  { plotIndex: 1, localX: -6.8, localZ: 0.0, size: 2, status: 'grown' },
  { plotIndex: 2, localX: -6.8, localZ: 3.1, size: 2, status: 'empty' },
];

/**
 * Three 2x2 crop plots situated right beside the back (-X) of the 10x10 farmhouse slot:
 * two plots hold grown rice/maize crops while the third plot remains freshly tilled & empty.
 */
export function buildFarmhouseBackCropPlotBoxes(): BuildingVoxelBox[] {
  const TIMBER_MID = 0x633f24;
  const TIMBER_LIGHT = 0x7d5333;
  const SOIL = 0x4f3520;
  const SOIL_FURROW = 0x382414;
  const CROP_GREEN = 0x4f913d;
  const CROP_BRIGHT = 0x71b853;
  const CROP_GOLD = 0xe3b946;

  const boxes: BuildingVoxelBox[] = [];

  for (const plot of FARMHOUSE_BACK_CROP_PLOTS) {
    const px = plot.localX;
    const pz = plot.localZ;

    boxes.push({ x: px, yBottom: 0, z: pz, sx: plot.size, sy: 0.22, sz: plot.size, color: SOIL, finish: 'matte' });

    for (const sx of [-0.9, 0.9]) {
      for (const sz of [-0.9, 0.9]) {
        boxes.push({
          x: px + sx,
          yBottom: 0.22,
          z: pz + sz,
          sx: 0.2,
          sy: 0.26,
          sz: 0.2,
          color: TIMBER_MID,
          finish: 'wood',
        });
      }
    }

    boxes.push({ x: px, yBottom: 0.22, z: pz - 0.92, sx: 1.6, sy: 0.1, sz: 0.14, color: TIMBER_LIGHT, finish: 'wood' });
    boxes.push({ x: px, yBottom: 0.22, z: pz + 0.92, sx: 1.6, sy: 0.1, sz: 0.14, color: TIMBER_LIGHT, finish: 'wood' });

    if (plot.status === 'grown') {
      const offsets = [-0.46, 0.46];
      for (let rx = 0; rx < offsets.length; rx++) {
        for (let rz = 0; rz < offsets.length; rz++) {
          const cx = px + offsets[rx];
          const cz = pz + offsets[rz];
          const isGoldenTip = (plot.plotIndex + rx + rz) % 2 === 1;
          boxes.push({ x: cx, yBottom: 0.22, z: cz, sx: 0.56, sy: 0.46, sz: 0.56, color: CROP_GREEN, finish: 'matte' });
          boxes.push({
            x: cx,
            yBottom: 0.68,
            z: cz,
            sx: 0.38,
            sy: 0.36,
            sz: 0.38,
            color: isGoldenTip ? CROP_GOLD : CROP_BRIGHT,
            finish: 'matte',
            animTag: `crops_${plot.plotIndex}`,
            pivot: [px, 0.68, pz],
          });
        }
      }
    } else {
      for (const fz of [-0.45, 0.0, 0.45]) {
        boxes.push({
          x: px,
          yBottom: 0.22,
          z: pz + fz,
          sx: 1.56,
          sy: 0.08,
          sz: 0.24,
          color: SOIL_FURROW,
          finish: 'matte',
        });
      }
    }
  }

  return boxes;
}

export function buildFarmhouseVoxelBoxes(): BuildingVoxelBox[] {
  return [...buildFarmhouseCoreBoxes(), ...buildFarmhouseBackCropPlotBoxes()];
}

export function createVoxelFarmhouse(
  slot: LaneBuildingSlot,
  castShadow: boolean,
  maxAnisotropy?: number
): VoxelBuildingVisual {
  const group = new THREE.Group();
  group.position.set(slot.center.x, slot.center.y, slot.center.z);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const shadowGeo = track(new THREE.PlaneGeometry(9.6, 9.6));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x0b160d,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  shadowMesh.renderOrder = 1;
  group.add(shadowMesh);

  const baseEmissive = 1.2;
  const matMap = createBuildingMaterialMap(baseEmissive, track, maxAnisotropy);
  const boxes = buildFarmhouseVoxelBoxes();
  const animBuild = buildBuildingSceneNodes(boxes, matMap, castShadow, group, track);

  return {
    group,
    heightWorldUnits: computeMaxHeight(boxes),
    update: (elapsed: number, animate = true) => {
      updateBuildingAnimations(animBuild.nodes, animBuild, matMap.emissive, elapsed, animate, baseEmissive);
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
