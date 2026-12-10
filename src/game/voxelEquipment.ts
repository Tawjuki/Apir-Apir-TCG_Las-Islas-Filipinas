import * as THREE from 'three';
import {
  getEquipmentDefinition,
  type EquipmentCardId,
  type EquipmentCategory,
} from './equipment';
import type { QualityPreset } from './types';
import { getSharedUnitShowcaseMaterials } from './units/voxelRig';
import { EQUIPMENT_CELL_SIZE, type BuiltEquipmentParts } from './equipment/types';
import {
  buildFoodBananaCue,
  buildFoodBibingka,
  buildFoodChickenAdobo,
  buildFoodHaloHalo,
  buildFoodLechon,
  buildFoodNilagangItlog,
  buildFoodPandesal,
  buildFoodPuto,
  buildFoodSinigang,
  buildFoodTaho,
} from './equipment/foodModels';
import {
  buildToolItak,
  buildToolKalasag,
  buildToolKalawit,
  buildToolKampilan,
  buildToolLambat,
  buildToolPana,
  buildToolSalakot,
  buildToolSalapang,
  buildToolSibat,
  buildToolTungkod,
} from './equipment/toolModels';

export interface EquipmentVisual {
  readonly id: EquipmentCardId;
  readonly name: string;
  readonly category: EquipmentCategory;
  readonly qualityTier: QualityPreset;
  readonly group: THREE.Group;
  readonly hitMesh: THREE.Mesh;
  readonly heightWorldUnits: number;
  readonly widthWorldUnits: number;
  readonly voxelCount: number;
  readonly partCount: number;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export interface CreateEquipmentModelOptions {
  position?: { x: number; y: number; z: number };
  heading?: number;
  castShadow?: boolean;
  maxAnisotropy?: number;
  scale?: number;
  rotateSlowly?: boolean;
  qualityTier?: QualityPreset;
}

interface CachedEquipmentPartProto {
  readonly pbrGeo: THREE.BufferGeometry | null;
  readonly emissiveGeo: THREE.BufferGeometry | null;
  readonly basePos: readonly [number, number, number];
  readonly bobAmp: number;
  readonly bobFreq: number;
  readonly spinSpeed: number;
  readonly phaseOffset: number;
}

interface CachedEquipmentProto {
  readonly staticPbrGeo: THREE.BufferGeometry | null;
  readonly staticEmissiveGeo: THREE.BufferGeometry | null;
  readonly floatParts: readonly CachedEquipmentPartProto[];
  readonly centerX: number;
  readonly minY: number;
  readonly centerZ: number;
  readonly heightWorldUnits: number;
  readonly widthWorldUnits: number;
  readonly voxelCount: number;
  readonly partCount: number;
}

const equipmentProtoCache = new Map<string, CachedEquipmentProto>();

const EQUIPMENT_BUILDERS: Record<EquipmentCardId, () => BuiltEquipmentParts> = {
  banana_cue: buildFoodBananaCue,
  nilagang_itlog: buildFoodNilagangItlog,
  pandesal: buildFoodPandesal,
  chicken_adobo: buildFoodChickenAdobo,
  halo_halo: buildFoodHaloHalo,
  sinigang: buildFoodSinigang,
  lechon: buildFoodLechon,
  taho: buildFoodTaho,
  puto: buildFoodPuto,
  bibingka: buildFoodBibingka,
  itak: buildToolItak,
  kalasag: buildToolKalasag,
  pana: buildToolPana,
  salakot: buildToolSalakot,
  salapang: buildToolSalapang,
  sibat: buildToolSibat,
  kampilan: buildToolKampilan,
  lambat: buildToolLambat,
  tungkod: buildToolTungkod,
  kalawit: buildToolKalawit,
};

function getOrBuildEquipmentProto(
  id: EquipmentCardId,
  qualityTier: QualityPreset
): CachedEquipmentProto {
  const cacheKey = `${id}:${qualityTier}`;
  const cached = equipmentProtoCache.get(cacheKey);
  if (cached) return cached;

  const builtSpec = EQUIPMENT_BUILDERS[id]();
  const baseCellSize = builtSpec.cellSize ?? EQUIPMENT_CELL_SIZE;
  const isLow = qualityTier === 'low';
  const renderCellSize = isLow ? baseCellSize * 2 : baseCellSize;

  const staticGrid = isLow ? builtSpec.staticGrid.downsampleHalf() : builtSpec.staticGrid;
  let totalVoxels = staticGrid.size;
  let partCount = 1;

  const staticBuilt = staticGrid.buildUnitGeometries(renderCellSize);
  const bbox = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  const tmpPos = new THREE.Vector3();

  if (staticBuilt.pbr) {
    staticBuilt.pbr.computeBoundingBox();
    if (staticBuilt.pbr.boundingBox) bbox.union(staticBuilt.pbr.boundingBox);
  }
  if (staticBuilt.emissive) {
    staticBuilt.emissive.computeBoundingBox();
    if (staticBuilt.emissive.boundingBox) bbox.union(staticBuilt.emissive.boundingBox);
  }

  const floatParts: CachedEquipmentPartProto[] = [];
  if (builtSpec.floatParts) {
    for (let i = 0; i < builtSpec.floatParts.length; i++) {
      const fp = builtSpec.floatParts[i];
      const fpGrid = isLow ? fp.grid.downsampleHalf() : fp.grid;
      totalVoxels += fpGrid.size;
      partCount += 1;

      const fpGeo = fpGrid.buildUnitGeometries(renderCellSize);
      const bx = fp.pivot[0] * baseCellSize;
      const by = fp.pivot[1] * baseCellSize;
      const bz = fp.pivot[2] * baseCellSize;
      tmpPos.set(bx, by, bz);

      if (fpGeo.pbr) {
        fpGeo.pbr.computeBoundingBox();
        if (fpGeo.pbr.boundingBox) {
          tmpBox.copy(fpGeo.pbr.boundingBox).translate(tmpPos);
          bbox.union(tmpBox);
        }
      }
      if (fpGeo.emissive) {
        fpGeo.emissive.computeBoundingBox();
        if (fpGeo.emissive.boundingBox) {
          tmpBox.copy(fpGeo.emissive.boundingBox).translate(tmpPos);
          bbox.union(tmpBox);
        }
      }

      floatParts.push({
        pbrGeo: fpGeo.pbr,
        emissiveGeo: fpGeo.emissive,
        basePos: [bx, by, bz],
        bobAmp: (fp.bobAmp ?? 0.35) * baseCellSize,
        bobFreq: fp.bobFreq ?? 2.4,
        spinSpeed: fp.spinSpeed ?? 0,
        phaseOffset: fp.phaseOffset ?? i * 1.1,
      });
    }
  }

  const centerX = Number.isFinite(bbox.min.x) ? (bbox.min.x + bbox.max.x) * 0.5 : 0;
  const centerZ = Number.isFinite(bbox.min.z) ? (bbox.min.z + bbox.max.z) * 0.5 : 0;
  const minY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;
  const maxY = Number.isFinite(bbox.max.y) ? bbox.max.y : 1.5;
  const heightWorldUnits = Math.max(0.6, maxY - minY);
  const widthWorldUnits = Number.isFinite(bbox.max.x)
    ? Math.max(0.6, bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z)
    : 1.2;

  const proto: CachedEquipmentProto = {
    staticPbrGeo: staticBuilt.pbr,
    staticEmissiveGeo: staticBuilt.emissive,
    floatParts,
    centerX,
    minY,
    centerZ,
    heightWorldUnits,
    widthWorldUnits,
    voxelCount: totalVoxels,
    partCount,
  };
  equipmentProtoCache.set(cacheKey, proto);
  return proto;
}

export function createEquipmentModel(
  id: EquipmentCardId,
  options: CreateEquipmentModelOptions = {}
): EquipmentVisual {
  const def = getEquipmentDefinition(id);
  const qualityTier: QualityPreset = options.qualityTier === 'low' ? 'low' : 'high';
  const proto = getOrBuildEquipmentProto(id, qualityTier);
  const materials = getSharedUnitShowcaseMaterials(options.maxAnisotropy ?? 4);

  const rootGroup = new THREE.Group();
  rootGroup.name = `Equipment_${id}`;
  rootGroup.position.set(
    options.position?.x ?? 0,
    options.position?.y ?? 0,
    options.position?.z ?? 0
  );
  rootGroup.rotation.y = options.heading ?? 0;
  if (options.scale !== undefined) {
    rootGroup.scale.setScalar(options.scale);
  }

  const innerPivot = new THREE.Group();
  innerPivot.name = `EquipmentInner_${id}`;
  innerPivot.position.set(-proto.centerX, -proto.minY, -proto.centerZ);
  rootGroup.add(innerPivot);

  const castShadow = options.castShadow ?? qualityTier === 'high';

  if (proto.staticPbrGeo) {
    const mesh = new THREE.Mesh(proto.staticPbrGeo, materials[0]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = castShadow;
    innerPivot.add(mesh);
  }
  if (proto.staticEmissiveGeo) {
    const mesh = new THREE.Mesh(proto.staticEmissiveGeo, materials[1]);
    innerPivot.add(mesh);
  }

  const animatedNodes: Array<{
    group: THREE.Group;
    basePos: readonly [number, number, number];
    bobAmp: number;
    bobFreq: number;
    spinSpeed: number;
    phaseOffset: number;
  }> = [];

  for (let i = 0; i < proto.floatParts.length; i++) {
    const fp = proto.floatParts[i];
    const fpGroup = new THREE.Group();
    fpGroup.position.set(fp.basePos[0], fp.basePos[1], fp.basePos[2]);

    if (fp.pbrGeo) {
      const m = new THREE.Mesh(fp.pbrGeo, materials[0]);
      m.castShadow = castShadow;
      fpGroup.add(m);
    }
    if (fp.emissiveGeo) {
      const m = new THREE.Mesh(fp.emissiveGeo, materials[1]);
      fpGroup.add(m);
    }
    innerPivot.add(fpGroup);
    animatedNodes.push({
      group: fpGroup,
      basePos: fp.basePos,
      bobAmp: fp.bobAmp,
      bobFreq: fp.bobFreq,
      spinSpeed: fp.spinSpeed,
      phaseOffset: fp.phaseOffset,
    });
  }

  const hitGeo = new THREE.BoxGeometry(
    Math.max(1.0, proto.widthWorldUnits * 1.15),
    Math.max(1.0, proto.heightWorldUnits * 1.15),
    Math.max(1.0, proto.widthWorldUnits * 1.15)
  );
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = `EquipmentHit_${id}`;
  hitMesh.position.set(0, proto.heightWorldUnits * 0.5, 0);
  rootGroup.add(hitMesh);

  const rotateSlowly = options.rotateSlowly ?? false;

  const update = (dt: number, elapsed: number) => {
    if (rotateSlowly && dt > 0) {
      rootGroup.rotation.y += dt * 0.72;
    }
    for (let i = 0; i < animatedNodes.length; i++) {
      const node = animatedNodes[i];
      node.group.position.set(
        node.basePos[0],
        node.basePos[1] + Math.sin(elapsed * node.bobFreq + node.phaseOffset) * node.bobAmp,
        node.basePos[2]
      );
      if (node.spinSpeed !== 0) {
        node.group.rotation.y = elapsed * node.spinSpeed;
      }
    }
  };

  // Cached prototype geometries & shared showcase materials are retained across instances.
  const dispose = () => {
    hitGeo.dispose();
    hitMat.dispose();
  };

  return {
    id,
    name: def.name,
    category: def.category,
    qualityTier,
    group: rootGroup,
    hitMesh,
    heightWorldUnits: proto.heightWorldUnits,
    widthWorldUnits: proto.widthWorldUnits,
    voxelCount: proto.voxelCount,
    partCount: proto.partCount,
    update,
    dispose,
  };
}
