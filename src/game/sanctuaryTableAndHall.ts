import * as THREE from 'three';
import { mergeBoxSpecsToGeometry, type ColoredBoxSpec } from './voxelMeshOptimizer';

export const SANCTUARY_FLOOR_Y = -156;
export const SANCTUARY_TABLE_TOP_Y = -20.7;

export interface SanctuaryEnvironmentHandle {
  update: (elapsed: number) => void;
}

function createSanctuaryFloorTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#201815';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle carved basalt & warm sandstone tiles framed by dark timber inlay strips
  const tile = 128;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const px = gx * tile;
      const py = gy * tile;
      const alt = (gx + gy) % 2 === 0;
      ctx.fillStyle = alt ? '#29201c' : '#231b18';
      ctx.fillRect(px + 4, py + 4, tile - 8, tile - 8);

      ctx.strokeStyle = 'rgba(182, 134, 62, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 10, py + 10, tile - 20, tile - 20);

      // Subtle stone grain specks
      ctx.fillStyle = 'rgba(255, 228, 178, 0.03)';
      ctx.fillRect(px + 18, py + 22, 24, 14);
      ctx.fillRect(px + 74, py + 68, 22, 18);
    }
  }

  ctx.strokeStyle = '#150f0d';
  ctx.lineWidth = 6;
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildSanctuaryTableAndHall(
  tableGroup: THREE.Group,
  opts: {
    tableSize: number;
    tableCenterZ: number;
    tableSurfaceTex: THREE.Texture | null;
    castShadow: boolean;
    receiveShadow: boolean;
    maxAnisotropy: number;
    track: <T extends { dispose: () => void }>(item: T) => T;
  }
): SanctuaryEnvironmentHandle {
  const {
    tableSize,
    tableCenterZ,
    tableSurfaceTex,
    castShadow,
    receiveShadow,
    maxAnisotropy,
    track,
  } = opts;
  const tableHalf = tableSize * 0.5;
  const topY = SANCTUARY_TABLE_TOP_Y;
  const floorY = SANCTUARY_FLOOR_Y;

  const kamagongDeep = 0x1e1009;
  const kamagongDark = 0x2c180e;
  const narraMid = 0x4b2a17;
  const narraWarm = 0x613820;
  const molaveHighlight = 0x7b4a2b;
  const brassDark = 0x8f6626;
  const brassGold = 0xe0b354;
  const brassBright = 0xf4cf76;
  const stoneDark = 0x232026;
  const stoneMid = 0x353139;
  const stoneTrim = 0x4c4752;
  const capizAmber = 0xffcf78;
  const capizCream = 0xfff0cc;
  const tealJewel = 0x4de0dc;

  // =========================================================================
  // 1. CARVED FILIPINO HARDWOOD VOXEL TABLE WITH BRASS INLAYS & LEGS
  // =========================================================================
  const innerDeckSize = tableSize - 16;
  const deckMat = track(
    new THREE.MeshStandardMaterial({
      ...(tableSurfaceTex ? { map: tableSurfaceTex } : { color: narraMid }),
      roughness: 0.68,
      metalness: 0.07,
    })
  );
  const deckGeo = track(new THREE.BoxGeometry(innerDeckSize, 4.6, innerDeckSize));
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.name = 'HardwoodTableDeck';
  deckMesh.position.set(0, topY - 2.3, tableCenterZ);
  deckMesh.receiveShadow = receiveShadow;
  deckMesh.castShadow = castShadow;
  tableGroup.add(deckMesh);

  const tableSpecs: ColoredBoxSpec[] = [];
  const tableEmissiveSpecs: ColoredBoxSpec[] = [];

  // Stepped carved narra/kamagong border rails wrapping all 4 edges (top sits cleanly flush with topY)
  const railW = 10.5;
  const outerHalf = tableHalf + 1.5;
  const railCenterOffset = outerHalf - railW * 0.5;
  const borderSpan = outerHalf * 2 + 2;

  // Top hardwood molding + outer brass filigree inlay strip along the 4 edges
  for (const sz of [-1, 1] as const) {
    const rz = tableCenterZ + sz * railCenterOffset;
    tableSpecs.push(
      { x: 0, y: topY - 2.4, z: rz, sx: borderSpan, sy: 4.8, sz: railW, color: narraWarm },
      { x: 0, y: topY - 0.12, z: rz - sz * 2.2, sx: borderSpan - 12, sy: 0.34, sz: 1.5, color: brassGold },
      { x: 0, y: topY - 8.2, z: rz + sz * 1.4, sx: borderSpan - 6, sy: 7.4, sz: 6.2, color: kamagongDark },
      { x: 0, y: topY - 12.6, z: rz + sz * 0.6, sx: borderSpan - 10, sy: 2.2, sz: 4.2, color: kamagongDeep }
    );
    // Repeating carved brass medallions along the front/back table apron
    for (let ox = -240; ox <= 240; ox += 80) {
      tableSpecs.push(
        { x: ox, y: topY - 8.2, z: rz + sz * 4.8, sx: 14, sy: 3.4, sz: 1.2, color: brassDark },
        { x: ox, y: topY - 8.2, z: rz + sz * 5.4, sx: 6.4, sy: 1.8, sz: 0.9, color: brassBright }
      );
    }
  }
  for (const sx of [-1, 1] as const) {
    const rx = sx * railCenterOffset;
    tableSpecs.push(
      { x: rx, y: topY - 2.4, z: tableCenterZ, sx: railW, sy: 4.8, sz: borderSpan - railW * 2, color: narraWarm },
      { x: rx - sx * 2.2, y: topY - 0.12, z: tableCenterZ, sx: 1.5, sy: 0.34, sz: borderSpan - 16, color: brassGold },
      { x: rx + sx * 1.4, y: topY - 8.2, z: tableCenterZ, sx: 6.2, sy: 7.4, sz: borderSpan - 12, color: kamagongDark },
      { x: rx + sx * 0.6, y: topY - 12.6, z: tableCenterZ, sx: 4.2, sy: 2.2, sz: borderSpan - 16, color: kamagongDeep }
    );
    for (let oz = -240; oz <= 240; oz += 80) {
      tableSpecs.push(
        { x: rx + sx * 4.8, y: topY - 8.2, z: tableCenterZ + oz, sx: 1.2, sy: 3.4, sz: 14, color: brassDark },
        { x: rx + sx * 5.4, y: topY - 8.2, z: tableCenterZ + oz, sx: 0.9, sy: 1.8, sz: 6.4, color: brassBright }
      );
    }
  }

  // Carved Corner Brass Plates, Sanctuary Gems & Heavy Carved Corner Legs reaching floorY (-156)
  const legOffset = tableHalf - 28;
  const legHeight = topY - 5.0 - floorY; // ~130.3
  const stretcherY = floorY + 34;

  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const cx = sx * (outerHalf - 6);
      const cz = tableCenterZ + sz * (outerHalf - 6);
      tableSpecs.push(
        { x: cx, y: topY + 0.18, z: cz, sx: 18, sy: 0.55, sz: 18, color: brassDark },
        { x: cx, y: topY + 0.45, z: cz, sx: 11.5, sy: 0.38, sz: 11.5, color: brassBright }
      );
      tableEmissiveSpecs.push({
        x: cx,
        y: topY + 0.68,
        z: cz,
        sx: 4.2,
        sy: 0.25,
        sz: 4.2,
        color: tealJewel,
      });

      // Heavy stepped corner pillar leg
      const lx = sx * legOffset;
      const lz = tableCenterZ + sz * legOffset;
      tableSpecs.push(
        // Upper capital block + curved wooden corbels
        { x: lx, y: topY - 12.5, z: lz, sx: 36, sy: 16, sz: 36, color: kamagongDark },
        { x: lx - sx * 22, y: topY - 14.5, z: lz, sx: 14, sy: 11, sz: 22, color: narraMid },
        { x: lx, y: topY - 14.5, z: lz - sz * 22, sx: 22, sy: 11, sz: 14, color: narraMid },
        // Main fluted hardwood leg shaft
        { x: lx, y: floorY + legHeight * 0.5, z: lz, sx: 25, sy: legHeight - 16, sz: 25, color: narraWarm },
        // Brass collar bands along leg
        { x: lx, y: topY - 26, z: lz, sx: 29, sy: 3.4, sz: 29, color: brassGold },
        { x: lx, y: stretcherY, z: lz, sx: 31, sy: 7.5, sz: 31, color: kamagongDeep },
        { x: lx, y: stretcherY + 4.4, z: lz, sx: 29, sy: 2.2, sz: 29, color: brassDark },
        // Stepped carved foot plinth & brass shoe resting flush on floorY
        { x: lx, y: floorY + 7.5, z: lz, sx: 34, sy: 15, sz: 34, color: kamagongDeep },
        { x: lx, y: floorY + 2.0, z: lz, sx: 38, sy: 4.0, sz: 38, color: brassDark }
      );
    }
  }

  // Heavy lower H-frame timber stretchers linking all 4 table legs with central carved brass boss
  tableSpecs.push(
    { x: -legOffset, y: stretcherY, z: tableCenterZ, sx: 14, sy: 10, sz: legOffset * 2 - 26, color: narraMid },
    { x: legOffset, y: stretcherY, z: tableCenterZ, sx: 14, sy: 10, sz: legOffset * 2 - 26, color: narraMid },
    { x: 0, y: stretcherY, z: tableCenterZ, sx: legOffset * 2 - 14, sy: 11, sz: 16, color: kamagongDark },
    { x: 0, y: stretcherY + 5.8, z: tableCenterZ, sx: 32, sy: 2.8, sz: 32, color: brassGold },
    { x: 0, y: stretcherY + 7.6, z: tableCenterZ, sx: 16, sy: 2.2, sz: 16, color: molaveHighlight }
  );

  // =========================================================================
  // 2. WARM LANTERN-LIT SANCTUARY HALL (FLOOR, PILLARS, CAPIZ SCREENS, LANTERNS)
  // =========================================================================
  const floorTex = track(createSanctuaryFloorTexture(maxAnisotropy) ?? new THREE.Texture());
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      ...(floorTex.image ? { map: floorTex } : { color: 0x241c18 }),
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const floorGeo = track(new THREE.PlaneGeometry(2400, 2400));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.name = 'SanctuaryHallFloor';
  floorMesh.position.set(0, floorY, tableCenterZ);
  floorMesh.receiveShadow = receiveShadow;
  tableGroup.add(floorMesh);

  const hallSpecs: ColoredBoxSpec[] = [];
  const hallEmissiveSpecs: ColoredBoxSpec[] = [];
  const lanternGlowSpecs: ColoredBoxSpec[] = [];

  // 8 Towering Sanctuary Carved Pillars positioned cleanly beyond all camera orbits
  const pillarPositions: Array<[number, number, boolean]> = [
    [-510, -520, true],
    [-190, -560, true],
    [190, -560, true],
    [510, -520, true],
    [-540, -140, false],
    [540, -140, false],
    [-540, 240, false],
    [540, 240, false],
  ];
  const pillarHeight = 350;

  interface HangingLanternNode {
    x: number;
    y: number;
    z: number;
    phase: number;
  }
  const lanternNodes: HangingLanternNode[] = [];

  for (let i = 0; i < pillarPositions.length; i++) {
    const [px, pz, isRear] = pillarPositions[i];
    // Stepped basalt pedestal + carved kamagong timber shaft + upper timber capital
    hallSpecs.push(
      { x: px, y: floorY + 11, z: pz, sx: 64, sy: 22, sz: 64, color: stoneDark },
      { x: px, y: floorY + 26, z: pz, sx: 54, sy: 8, sz: 54, color: stoneTrim },
      { x: px, y: floorY + 33, z: pz, sx: 46, sy: 6, sz: 46, color: brassDark },
      { x: px, y: floorY + pillarHeight * 0.5 + 16, z: pz, sx: 36, sy: pillarHeight - 36, sz: 36, color: kamagongDark },
      // Brass collar rings at eye-level and upper frieze
      { x: px, y: -12, z: pz, sx: 41, sy: 4.5, sz: 41, color: brassGold },
      { x: px, y: 78, z: pz, sx: 42, sy: 5.5, sz: 42, color: brassGold },
      { x: px, y: 162, z: pz, sx: 52, sy: 14, sz: 52, color: narraWarm }
    );

    // Cantilever wooden lantern bracket pointing inward toward the sanctuary hall center
    const dirX = isRear ? 0 : px < 0 ? 1 : -1;
    const dirZ = isRear ? 1 : 0;
    const armX = px + dirX * 26;
    const armZ = pz + dirZ * 26;
    const lanX = px + dirX * 42;
    const lanZ = pz + dirZ * 42;
    const lanY = 38;

    hallSpecs.push(
      // Timber bracket arm + diagonal brace
      { x: armX, y: 66, z: armZ, sx: isRear ? 12 : 44, sy: 9, sz: isRear ? 44 : 12, color: narraWarm },
      { x: armX - dirX * 6, y: 54, z: armZ - dirZ * 6, sx: 8, sy: 18, sz: 8, color: kamagongDark },
      // Brass lantern suspension chain & roof cap
      { x: lanX, y: lanY + 20, z: lanZ, sx: 3.5, sy: 16, sz: 3.5, color: brassDark },
      { x: lanX, y: lanY + 11, z: lanZ, sx: 22, sy: 4.5, sz: 22, color: kamagongDeep },
      { x: lanX, y: lanY + 14.2, z: lanZ, sx: 13, sy: 3.2, sz: 13, color: brassGold },
      { x: lanX, y: lanY - 10, z: lanZ, sx: 18, sy: 3.5, sz: 18, color: kamagongDeep },
      { x: lanX, y: lanY - 13, z: lanZ, sx: 8, sy: 3.5, sz: 8, color: brassGold }
    );

    // Corner wooden muntins framing the glowing capiz core
    for (const mx of [-7.5, 7.5] as const) {
      for (const mz of [-7.5, 7.5] as const) {
        hallSpecs.push({
          x: lanX + mx,
          y: lanY,
          z: lanZ + mz,
          sx: 2.2,
          sy: 18,
          sz: 2.2,
          color: kamagongDark,
        });
      }
    }

    lanternGlowSpecs.push({
      x: lanX,
      y: lanY,
      z: lanZ,
      sx: 13.5,
      sy: 16.5,
      sz: 13.5,
      color: i % 2 === 0 ? capizAmber : capizCream,
    });
    lanternNodes.push({ x: lanX, y: lanY, z: lanZ, phase: i * 0.9 });
  }

  // Carved Perimeter Timber & Translucent Capiz Lattice Screen Bays along Rear & Side Walls
  const addScreenBay = (x: number, z: number, span: number, alongX: boolean) => {
    const baseY = floorY + 14;
    hallSpecs.push(
      // Low stone wainscoting wall
      {
        x,
        y: baseY,
        z,
        sx: alongX ? span : 18,
        sy: 28,
        sz: alongX ? 18 : span,
        color: stoneMid,
      },
      // Timber sill & header lintel
      {
        x,
        y: floorY + 32,
        z,
        sx: alongX ? span : 22,
        sy: 8,
        sz: alongX ? 22 : span,
        color: kamagongDark,
      },
      {
        x,
        y: 112,
        z,
        sx: alongX ? span : 24,
        sy: 16,
        sz: alongX ? 24 : span,
        color: narraWarm,
      },
      {
        x,
        y: 100,
        z,
        sx: alongX ? span - 8 : 16,
        sy: 4,
        sz: alongX ? 16 : span - 8,
        color: brassDark,
      }
    );

    // Subtle warm capiz lattice panels glowing behind timber muntins
    const panelCount = 3;
    const step = span / panelCount;
    for (let p = 0; p < panelCount; p++) {
      const offset = -span * 0.5 + (p + 0.5) * step;
      const px = alongX ? x + offset : x;
      const pz = alongX ? z : z + offset;
      const pSpan = step - 16;
      hallEmissiveSpecs.push({
        x: px,
        y: 14,
        z: pz,
        sx: alongX ? pSpan : 6,
        sy: 152,
        sz: alongX ? 6 : pSpan,
        color: 0xd9a864,
      });
      // Vertical timber divider post
      if (p > 0) {
        const postOff = -span * 0.5 + p * step;
        hallSpecs.push({
          x: alongX ? x + postOff : x,
          y: 14,
          z: alongX ? z : z + postOff,
          sx: alongX ? 10 : 16,
          sy: 164,
          sz: alongX ? 16 : 10,
          color: kamagongDark,
        });
      }
    }
  };

  // Rear sanctuary screen bays + Left & Right sanctuary gallery screens
  addScreenBay(-350, -540, 260, true);
  addScreenBay(0, -560, 320, true);
  addScreenBay(350, -540, 260, true);
  addScreenBay(-540, 50, 320, false);
  addScreenBay(540, 50, 320, false);
  addScreenBay(-525, -330, 320, false);
  addScreenBay(525, -330, 320, false);

  const mergedWoodAndStoneGeo = track(
    mergeBoxSpecsToGeometry([...tableSpecs, ...hallSpecs], false)
  );
  const woodAndStoneMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.22,
    })
  );
  const tableAndHallMesh = new THREE.Mesh(mergedWoodAndStoneGeo, woodAndStoneMat);
  tableAndHallMesh.name = 'CarvedHardwoodTableAndSanctuaryHall';
  tableAndHallMesh.castShadow = castShadow;
  tableAndHallMesh.receiveShadow = receiveShadow;
  tableGroup.add(tableAndHallMesh);

  if (tableEmissiveSpecs.length > 0) {
    const cornerGemGeo = track(mergeBoxSpecsToGeometry(tableEmissiveSpecs, false));
    const cornerGemMat = track(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
      })
    );
    const cornerGemMesh = new THREE.Mesh(cornerGemGeo, cornerGemMat);
    tableGroup.add(cornerGemMesh);
  }

  const screenGlowGeo = track(mergeBoxSpecsToGeometry(hallEmissiveSpecs, false));
  const screenGlowMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.26,
    })
  );
  const screenGlowMesh = new THREE.Mesh(screenGlowGeo, screenGlowMat);
  screenGlowMesh.name = 'SanctuaryCapizScreenGlow';
  tableGroup.add(screenGlowMesh);

  const lanternGlowGeo = track(mergeBoxSpecsToGeometry(lanternGlowSpecs, false));
  const lanternGlowMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
    })
  );
  const lanternGlowMesh = new THREE.Mesh(lanternGlowGeo, lanternGlowMat);
  lanternGlowMesh.name = 'SanctuaryHangingLanternGlows';
  tableGroup.add(lanternGlowMesh);

  // Subtle floating warm dust/ember motes in the hall perimeter around the table
  interface HallMote {
    x: number;
    baseY: number;
    z: number;
    phase: number;
    size: number;
  }
  const hallMotes: HallMote[] = [];
  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2 + (i % 3) * 0.21;
    const rad = 365 + (i % 5) * 42;
    hallMotes.push({
      x: Math.cos(angle) * rad,
      baseY: -45 + (i % 7) * 18,
      z: tableCenterZ + Math.sin(angle) * rad,
      phase: i * 0.63,
      size: 0.6 + (i % 3) * 0.25,
    });
  }
  const hallMoteGeo = track(new THREE.OctahedronGeometry(0.9, 0));
  const hallMoteMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffdca0,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const hallMoteMesh = track(new THREE.InstancedMesh(hallMoteGeo, hallMoteMat, hallMotes.length));
  hallMoteMesh.frustumCulled = false;
  tableGroup.add(hallMoteMesh);

  // Warm sanctuary perimeter lights illuminating the carved table edges & pillars
  const leftLanternLight = new THREE.PointLight(0xffb85c, 1.35, 920, 0.85);
  leftLanternLight.position.set(-410, 42, -90);
  tableGroup.add(leftLanternLight);

  const rightLanternLight = new THREE.PointLight(0xffbe68, 1.35, 920, 0.85);
  rightLanternLight.position.set(410, 42, -90);
  tableGroup.add(rightLanternLight);

  const rearLanternLight = new THREE.PointLight(0xffaa4c, 1.1, 980, 0.9);
  rearLanternLight.position.set(0, 46, -450);
  tableGroup.add(rearLanternLight);

  const dummy = new THREE.Object3D();

  return {
    update: (elapsed: number) => {
      const lanternPulse = 0.9 + 0.08 * Math.sin(elapsed * 2.1);
      lanternGlowMat.opacity = lanternPulse;
      leftLanternLight.intensity = 1.28 + 0.14 * Math.sin(elapsed * 2.3);
      rightLanternLight.intensity = 1.28 + 0.14 * Math.cos(elapsed * 2.0 + 0.8);

      for (let i = 0; i < hallMotes.length; i++) {
        const m = hallMotes[i];
        dummy.position.set(
          m.x + Math.sin(elapsed * 0.45 + m.phase) * 6,
          m.baseY + Math.sin(elapsed * 0.75 + m.phase) * 9,
          m.z + Math.cos(elapsed * 0.4 + m.phase) * 6
        );
        dummy.rotation.set(elapsed * 0.4, elapsed * 0.6 + m.phase, 0);
        dummy.scale.setScalar(m.size * (0.8 + 0.25 * Math.sin(elapsed * 1.4 + m.phase)));
        dummy.updateMatrix();
        hallMoteMesh.setMatrixAt(i, dummy.matrix);
      }
      hallMoteMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
