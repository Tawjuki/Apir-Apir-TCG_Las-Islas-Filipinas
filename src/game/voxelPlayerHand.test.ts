import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createCardDropZone3D,
  DROP_ZONE_LOCAL_MIN_X,
} from './cardDropZone3d';
import {
  CARD_RACK_LOCAL_X,
  CARD_RACK_SLOT_COUNT,
  createCardRack3D,
} from './cardRack3d';
import {
  CARD_BOX_LOCAL_X,
  CARD_BOX_LOCAL_Z,
  CARD_BOX_MAX_DISPLAY_CARDS,
  createCardBox3D,
  createCardPickFlightPool,
} from './cardBox3d';
import { createFloatingIslandMonuments } from './islandMonuments';
import {
  SANCTUARY_FLOOR_Y,
  SANCTUARY_TABLE_TOP_Y,
} from './sanctuaryTableAndHall';
import { buildVoxelCardGeometryByClass } from './voxelCard';
import {
  createPlayerHandModel,
  evaluateChessGripFpsArmPose,
  evaluateCursorHandPose,
  evaluateHandPosePreset,
  evaluateMinecraftFpsArmPose,
  evaluateSlotRightHandPose,
  type CursorHandMode,
  type PlayerHandPoseId,
} from './voxelPlayerHand';

test('voxelPlayerHand builds arm-less right hand without cuff/palm seam overlap and preserves geometry integrity', () => {
  const hand = createPlayerHandModel({ castShadow: true, initialPose: 'idle', showSampleCard: false });

  assert.equal(hand.partCount, 16);
  assert.ok(hand.voxelCount >= 2000, `Expected sculpted hand voxel detail >= 2000, got ${hand.voxelCount}`);

  // Confirm no upper-arm / forearm arm meshes or left-hand card fan remain
  for (const deletedName of [
    'UpperArmSleeve_PBR',
    'UpperArmMidCuff_PBR',
    'ForearmProximal_PBR',
    'ForearmBracer_PBR',
    'HandCardFan',
  ]) {
    assert.equal(
      hand.group.getObjectByName(deletedName),
      undefined,
      `Mesh ${deletedName} must not exist on floating cursor hand`
    );
  }

  const cuffMesh = hand.group.getObjectByName('HandWristCuff_PBR') as THREE.Mesh | undefined;
  const palmMesh = hand.group.getObjectByName('HandPalm_PBR') as THREE.Mesh | undefined;
  assert.ok(cuffMesh, 'Sculpted wrist cuff must exist');
  assert.ok(palmMesh, 'Sculpted palm must exist');

  // Verify cuff and palm never share overlapping Y bounds (eliminates Z-fighting/mesh flicker at wrist seam)
  cuffMesh.geometry.computeBoundingBox();
  palmMesh.geometry.computeBoundingBox();
  const cuffBox = cuffMesh.geometry.boundingBox!;
  const palmBox = palmMesh.geometry.boundingBox!;
  assert.ok(
    cuffBox.max.y <= palmBox.min.y + 0.001,
    `Wrist cuff maxY (${cuffBox.max.y.toFixed(4)}) must sit strictly below palm minY (${palmBox.min.y.toFixed(4)})`
  );

  const cardDisp: THREE.BufferGeometry[] = [];
  const normalCard = buildVoxelCardGeometryByClass(0.48, cardDisp, { depthScale: 1 });
  const slimCard = buildVoxelCardGeometryByClass(0.48, cardDisp, { depthScale: 0.26 });
  assert.ok(
    slimCard['makers:1'].thickness < normalCard['makers:1'].thickness * 0.35,
    `Expected slim voxel card thickness < 35% of normal, got ${slimCard['makers:1'].thickness} vs ${normalCard['makers:1'].thickness}`
  );
  for (const g of cardDisp) g.dispose();

  let meshCount = 0;
  let totalVertices = 0;
  hand.group.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      (obj.name.endsWith('_PBR') || obj.name.endsWith('_Emissive'))
    ) {
      meshCount++;
      const pos = obj.geometry.getAttribute('position');
      const norm = obj.geometry.getAttribute('normal');
      const color = obj.geometry.getAttribute('color');
      const uv = obj.geometry.getAttribute('uv');
      const finish = obj.geometry.getAttribute('aFinish');
      const isPbr = obj.name.endsWith('_PBR');
      assert.ok(pos && pos.count > 0, `Mesh ${obj.name} missing positions`);
      assert.ok(norm && norm.count === pos.count, `Mesh ${obj.name} missing normals`);
      assert.ok(color && color.count === pos.count, `Mesh ${obj.name} missing vertex colors`);
      if (isPbr) {
        assert.ok(uv && uv.count === pos.count, `Mesh ${obj.name} missing uvs`);
        assert.ok(finish && finish.count === pos.count, `Mesh ${obj.name} missing aFinish`);
      }
      for (let i = 0; i < pos.count; i++) {
        assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
      }
      totalVertices += pos.count;
    }
  });

  assert.ok(meshCount >= 16, `Expected at least 16 rendered voxel hand meshes, got ${meshCount}`);
  assert.ok(totalVertices > 2000, `Expected high-detail vertex count > 2000, got ${totalVertices}`);

  hand.group.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(hand.group);
  const size = new THREE.Vector3();
  bbox.getSize(size);
  assert.ok(size.y > 0.7 && size.y < 1.45, `Unexpected floating hand height ${size.y}`);
  assert.ok(size.x > 0.25 && size.z > 0.15, `Unexpected floating hand cross-section ${size.x} x ${size.z}`);

  hand.dispose();
});

test('voxelPlayerHand verifies joint separation, distinct poses, and continuous non-flipping transitions', () => {
  const hand = createPlayerHandModel({ initialPose: 'idle', showSampleCard: true });
  const { rig } = hand;

  assert.ok(rig.wristPivot.children.includes(rig.cardAnchor));
  assert.ok(rig.wristPivot.children.includes(rig.thumb.basePivot));
  assert.ok(rig.thumb.basePivot.children.includes(rig.thumb.distalPivot));

  for (const finger of [rig.index, rig.middle, rig.ring, rig.pinky]) {
    assert.ok(rig.wristPivot.children.includes(finger.proximalPivot));
    assert.ok(finger.proximalPivot.children.includes(finger.midPivot));
    assert.ok(finger.midPivot.children.includes(finger.distalPivot));
  }

  // Ensure adjacent finger phalanges do not overlap/Z-fight along the joint axis
  hand.setPose('idle', true);
  hand.group.updateMatrixWorld(true);
  for (const name of ['Index', 'Middle', 'Ring', 'Pinky']) {
    const prox = hand.group.getObjectByName(`${name}Proximal_PBR`) as THREE.Mesh;
    const mid = hand.group.getObjectByName(`${name}Mid_PBR`) as THREE.Mesh;
    const midPivot = mid.parent!.parent!; // FingerMid_PBR -> FingerMid group -> midPivot
    prox.geometry.computeBoundingBox();
    mid.geometry.computeBoundingBox();
    const proxMaxY = prox.geometry.boundingBox!.max.y;
    const midMinYInProx = midPivot.position.y + mid.geometry.boundingBox!.min.y;
    assert.ok(
      proxMaxY <= midMinYInProx + 0.002,
      `${name} proximal top (${proxMaxY.toFixed(4)}) overlaps mid base (${midMinYInProx.toFixed(4)})`
    );
  }

  const poses: PlayerHandPoseId[] = ['idle', 'hover', 'pinch_card', 'place_card', 'chess_grip'];
  const wristSignatures = new Set<string>();
  for (const pose of poses) {
    const preset = evaluateHandPosePreset(pose);
    wristSignatures.add(
      `${preset.wrist[0].toFixed(2)}:${preset.wrist[1].toFixed(2)}:${preset.wrist[2].toFixed(2)}:${preset.index[1].toFixed(2)}`
    );
    hand.setPose(pose, true);
    hand.update(0.016, 0.5);
    assert.ok(Number.isFinite(rig.wristPivot.rotation.x));
  }
  assert.equal(wristSignatures.size, 5);

  const cardMeshGroup = rig.cardAnchor.children[0];
  assert.equal(cardMeshGroup.visible, true);
  hand.setSampleCardVisible(false);
  assert.equal(cardMeshGroup.visible, false);
  hand.setSampleCardVisible(true);
  assert.equal(cardMeshGroup.visible, true);

  // Showcase hand (fpsArm: false) in pinch_card must also seat card between front thumb pad and opposing index pad
  hand.setPose('pinch_card', true);
  hand.update(0, 0, 'pinch_card');
  hand.group.updateMatrixWorld(true);
  const showcaseInvCard = cardMeshGroup.matrixWorld.clone().invert();
  const showcaseThumbPad = new THREE.Vector3(0, 0.55 * 4.6 * 0.042, 0)
    .applyMatrix4(rig.thumb.distalPivot.matrixWorld)
    .applyMatrix4(showcaseInvCard);
  const showcaseIndexPad = new THREE.Vector3(0, 0.55 * 3.8 * 0.042, 0)
    .applyMatrix4(rig.index.distalPivot.matrixWorld)
    .applyMatrix4(showcaseInvCard);
  assert.ok(
    showcaseThumbPad.z > 0.025 &&
      showcaseIndexPad.z < -0.025 &&
      Math.hypot(showcaseThumbPad.x - showcaseIndexPad.x, showcaseThumbPad.y - showcaseIndexPad.y) < 0.065,
    `Showcase pinch_card should sandwich card between thumb and index pads, thumb=(${showcaseThumbPad.x.toFixed(3)},${showcaseThumbPad.y.toFixed(3)},${showcaseThumbPad.z.toFixed(3)}) index=(${showcaseIndexPad.x.toFixed(3)},${showcaseIndexPad.y.toFixed(3)},${showcaseIndexPad.z.toFixed(3)})`
  );

  hand.dispose();
});

test('floating cursor hand avoids abrupt 180-degree flips and holds card cleanly in camera space', () => {
  const rightCursor = createPlayerHandModel({
    initialPose: 'hover',
    showSampleCard: false,
    fpsArm: true,
  });

  assert.equal(rightCursor.isSwinging(), false);
  rightCursor.triggerSwing(true, { kind: 'card' });
  assert.equal(rightCursor.isSwinging(), true);
  assert.equal(rightCursor.isSwingStartedFromGrab(), false);
  rightCursor.update(0.24, 0.24);
  assert.equal(rightCursor.isSwinging(), true);
  rightCursor.update(0.3, 0.54);
  assert.equal(rightCursor.isSwinging(), false);

  rightCursor.triggerSwing(false, { kind: 'chess', fromGrab: true });
  assert.equal(rightCursor.isSwinging(), true);
  assert.equal(rightCursor.isSwingStartedFromGrab(), true);
  rightCursor.update(0.2, 0.2);
  assert.equal(rightCursor.isSwinging(), true);
  rightCursor.update(0.2, 0.4);
  assert.equal(rightCursor.isSwinging(), false);

  // Verify no wild (> 75 deg) yaw snap across cursor hand transitions (idle <-> hold_card <-> card_place <-> grab_carry)
  const idleXform = evaluateCursorHandPose({
    aspect: 16 / 9,
    fovDeg: 46,
    targetNdcX: 0,
    targetNdcY: 0,
    mode: 'idle_cursor',
    elapsed: 0.3,
  });
  const holdXform = evaluateCursorHandPose({
    aspect: 16 / 9,
    fovDeg: 46,
    targetNdcX: 0,
    targetNdcY: 0,
    mode: 'hold_card',
    elapsed: 0.3,
  });
  const placeXform = evaluateCursorHandPose({
    aspect: 16 / 9,
    fovDeg: 46,
    targetNdcX: 0,
    targetNdcY: 0,
    mode: 'card_place',
    elapsed: 0.3,
    putProgress: 0.4,
  });
  const grabXform = evaluateCursorHandPose({
    aspect: 16 / 9,
    fovDeg: 46,
    targetNdcX: 0,
    targetNdcY: 0,
    mode: 'grab_carry',
    elapsed: 0.3,
    grabProgress: 1,
  });

  const maxYawDelta = Math.max(
    Math.abs(idleXform.rotation[1] - holdXform.rotation[1]),
    Math.abs(holdXform.rotation[1] - placeXform.rotation[1]),
    Math.abs(idleXform.rotation[1] - grabXform.rotation[1])
  );
  assert.ok(
    maxYawDelta < 1.15,
    `Hand yaw must stay continuous across states without flipping ~180deg, maxDelta=${maxYawDelta.toFixed(3)} rad`
  );

  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.3, 1850);
  camera.add(rightCursor.group);

  const aspects = [1.25, 4 / 3, 1.6, 16 / 9, 2.1];
  const cursorModes: CursorHandMode[] = [
    'idle_cursor',
    'hover_ally',
    'hold_card',
    'card_place',
    'grab_carry',
    'grab_release',
  ];
  const ptrCorners: Array<[number, number]> = [
    [0, 0],
    [-0.9, -0.8],
    [0.9, 0.8],
    [-0.9, 0.8],
    [0.9, -0.8],
  ];

  for (const aspect of aspects) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    for (const mode of cursorModes) {
      for (const [px, py] of ptrCorners) {
        const xform = evaluateCursorHandPose({
          aspect,
          fovDeg: 46,
          targetNdcX: px,
          targetNdcY: py,
          mode,
          elapsed: 0.4,
          grabProgress: 0.75,
          putProgress: 0.55,
        });
        assert.ok(xform.position[2] < -0.5, 'Cursor hand must sit in front of camera');
        rightCursor.group.position.set(...xform.position);
        rightCursor.group.rotation.set(...xform.rotation, 'YXZ');
        rightCursor.group.scale.setScalar(xform.scale);
        rightCursor.setPose(xform.pose, true);
        rightCursor.update(0, 0.4, xform.pose);
        camera.updateMatrixWorld(true);

        // In pointing modes (idle_cursor / hover_ally), the exact Index fingertip must land 1:1 on (px, py)
        if (mode === 'idle_cursor' || mode === 'hover_ally') {
          const tipWorld = new THREE.Vector3(0, 3.6 * 0.042, 0).applyMatrix4(
            rightCursor.rig.index.distalPivot.matrixWorld
          );
          const tipNdc = tipWorld.clone().project(camera);
          const err = Math.hypot(tipNdc.x - px, tipNdc.y - py);
          assert.ok(
            err < 0.015,
            `Index fingertip must track exact OS cursor (${mode}) at aspect=${aspect} ptr=(${px},${py}): got (${tipNdc.x.toFixed(4)}, ${tipNdc.y.toFixed(4)}), err=${err.toFixed(4)}`
          );
        }

        const wristWorld = new THREE.Vector3(0, 0.2, 0).applyMatrix4(
          rightCursor.rig.wristPivot.matrixWorld
        );
        const wristNdc = wristWorld.clone().project(camera);
        assert.ok(
          Math.abs(wristNdc.x) <= 1.6 && Math.abs(wristNdc.y) <= 1.65,
          `Cursor hand drifted excessively out of frame (${mode}) at aspect=${aspect}: ndc=(${wristNdc.x.toFixed(2)}, ${wristNdc.y.toFixed(2)})`
        );
      }
    }

    const chessGrab = evaluateChessGripFpsArmPose({
      aspect,
      fovDeg: 46,
      targetNdcX: -0.2,
      targetNdcY: 0.15,
      lifted: true,
      elapsed: 0.5,
      grabProgress: 1,
    });
    const chessPutRelease = evaluateChessGripFpsArmPose({
      aspect,
      fovDeg: 46,
      targetNdcX: -0.2,
      targetNdcY: 0.15,
      lifted: false,
      elapsed: 0.8,
      putProgress: 0.55,
      fromGrab: true,
    });
    assert.equal(chessGrab.pose, 'chess_grip');
    assert.equal(chessPutRelease.pose, 'hover');
  }

  // Verify held card upright facing and finger grip clearances across all viewports
  camera.aspect = 16 / 9;
  camera.updateProjectionMatrix();
  const rx = evaluateSlotRightHandPose({
    aspect: 16 / 9,
    fovDeg: 46,
    targetNdcX: 0,
    targetNdcY: 0,
    swingProgress: 0,
    elapsed: 0,
  });
  rightCursor.group.position.set(...rx.position);
  rightCursor.group.rotation.set(...rx.rotation, 'YXZ');
  rightCursor.group.scale.setScalar(rx.scale);
  rightCursor.update(0, 0, rx.pose);
  camera.updateMatrixWorld(true);

  const heldObj = rightCursor.rig.cardAnchor.getObjectByName('HeldCardGroup')!;
  const heldQ = new THREE.Quaternion();
  heldObj.getWorldQuaternion(heldQ);
  const heldUpCam = new THREE.Vector3(0, 1, 0).applyQuaternion(heldQ);
  const heldNormalCam = new THREE.Vector3(0, 0, 1).applyQuaternion(heldQ);
  assert.ok(heldUpCam.y > 0.72, `Held card should stand upright, got up.y=${heldUpCam.y.toFixed(2)}`);
  assert.ok(heldNormalCam.z > 0.72, `Held card should face camera, got norm.z=${heldNormalCam.z.toFixed(2)}`);
  assert.ok(rightCursor.rig.cardAnchor.getObjectByName('HeldVoxelCard_PBR'));
  assert.ok(rightCursor.rig.cardAnchor.getObjectByName('HeldVoxelCard_Emissive'));

  const checkBoxNdcInBounds = (obj: THREE.Object3D, label: string) => {
    const box = new THREE.Box3().setFromObject(obj);
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const p = new THREE.Vector3(x, y, z).project(camera);
          assert.ok(
            p.x >= -0.96 && p.x <= 0.96 && p.y >= -0.96 && p.y <= 0.96,
            `${label} corner out of viewport bounds: ndc=(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`
          );
        }
      }
    }
  };

  rightCursor.setSampleCardVisible(true);
  for (const aspect of aspects) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    for (const [px, py] of ptrCorners) {
      const rxA = evaluateCursorHandPose({
        aspect,
        fovDeg: 46,
        targetNdcX: px,
        targetNdcY: py,
        mode: 'hold_card',
        elapsed: 0.25,
      });
      rightCursor.group.position.set(...rxA.position);
      rightCursor.group.rotation.set(...rxA.rotation, 'YXZ');
      rightCursor.group.scale.setScalar(rxA.scale);
      rightCursor.update(0, 0.25, rxA.pose);
      camera.updateMatrixWorld(true);
      checkBoxNdcInBounds(heldObj, `RightCard(ptr=${px},${py}) aspect=${aspect}`);

      const invCard = heldObj.matrixWorld.clone().invert();
      const toCardLocal = (obj: THREE.Object3D, ly: number) =>
        new THREE.Vector3(0, ly, 0).applyMatrix4(obj.matrixWorld).applyMatrix4(invCard);

      const thumbPadLocal = toCardLocal(rightCursor.rig.thumb.distalPivot, 0.55 * 4.6 * 0.042);
      const indexPadLocal = toCardLocal(rightCursor.rig.index.distalPivot, 0.55 * 3.8 * 0.042);
      const indexMidJointLocal = toCardLocal(rightCursor.rig.index.midPivot, 0);
      const middleTipLocal = toCardLocal(rightCursor.rig.middle.distalPivot, 3.8 * 0.042);
      const ringTipLocal = toCardLocal(rightCursor.rig.ring.distalPivot, 3.6 * 0.042);
      const pinkyTipLocal = toCardLocal(rightCursor.rig.pinky.distalPivot, 2.9 * 0.042);

      // Card sits sandwiched in the middle between front thumb pad (+Z) and directly opposing index ("pointy") finger pad (-Z)
      assert.ok(
        thumbPadLocal.z > 0.025 &&
          thumbPadLocal.z < 0.075 &&
          thumbPadLocal.x > 0.11 &&
          thumbPadLocal.x < 0.21 &&
          Math.abs(thumbPadLocal.y) < 0.08,
        `Right thumb pad must pinch middle-right front bezel cleanly at aspect=${aspect} ptr=(${px},${py}), got (${thumbPadLocal.x.toFixed(3)}, ${thumbPadLocal.y.toFixed(3)}, ${thumbPadLocal.z.toFixed(3)})`
      );
      const oppDist = Math.hypot(
        indexPadLocal.x - thumbPadLocal.x,
        indexPadLocal.y - thumbPadLocal.y
      );
      assert.ok(
        indexPadLocal.z < -0.025 && indexPadLocal.z > -0.075 && oppDist < 0.065,
        `Right index pad must press squarely behind card opposite thumb pad at aspect=${aspect} ptr=(${px},${py}), idx=(${indexPadLocal.x.toFixed(3)}, ${indexPadLocal.y.toFixed(3)}, ${indexPadLocal.z.toFixed(3)}) oppDist=${oppDist.toFixed(3)}`
      );
      assert.ok(
        (indexMidJointLocal.x > 0.21 || indexMidJointLocal.z < -0.055) &&
          middleTipLocal.z < -0.02 &&
          middleTipLocal.y < 0.26 &&
          ringTipLocal.z < -0.02 &&
          pinkyTipLocal.z < -0.02,
        `Index knuckle/mid must clear card edge while middle, ring & pinky curl behind card at aspect=${aspect}`
      );
    }
  }

  const idleAnchored = evaluateMinecraftFpsArmPose({
    aspect: 16 / 9,
    fovDeg: 46,
    swingProgress: 0,
    elapsed: 0.5,
    slotsAnchored: true,
    clickTilt: 1,
  });
  assert.ok(idleAnchored.rotation[0] < -0.66, 'Idle anchored pose should respond to clickTilt');

  rightCursor.dispose();
});

test('createCardRack3D places horizontal stacked floating board container facing the player cleanly in Slots POV', () => {
  const cardTrayPivot = new THREE.Group();
  cardTrayPivot.position.set(0, 0, 48);
  cardTrayPivot.rotation.y = Math.PI / 2;

  const dropZone = createCardDropZone3D(false, false, 1);
  const rack = createCardRack3D(false, false, 1);
  cardTrayPivot.add(dropZone.group, rack.group);

  assert.ok(rack.group.getObjectByName('FloatingCardBoardContainer'));
  assert.ok(rack.group.getObjectByName('FloatingBoardContainerMesh'));
  assert.ok(
    CARD_RACK_LOCAL_X < DROP_ZONE_LOCAL_MIN_X - 10,
    `Floating board rack (${CARD_RACK_LOCAL_X}) must sit cleanly in front/below Drop Zone (${DROP_ZONE_LOCAL_MIN_X})`
  );
  assert.equal(rack.cardHitMeshes.length, CARD_RACK_SLOT_COUNT);
  assert.equal(rack.getCardHitIndex(rack.cardHitMeshes[3]), 3);

  rack.syncHand(['magsasaka', 'manggugubat', 'sundalo', 'albularyo', 'arnisador'], {}, 1, 2);
  assert.equal(rack.cardHitMeshes[1].visible, true);
  assert.equal(rack.cardHitMeshes[2].visible, false);
  assert.equal(rack.cardHitMeshes[4].visible, true);

  // Restore all 5 cards visible so we verify every card's orientation and stacking order
  rack.syncHand(['magsasaka', 'manggugubat', 'sundalo', 'albularyo', 'arnisador'], {}, null, null);
  rack.update(0.75, null, null);
  cardTrayPivot.updateMatrixWorld(true);

  const worldQ = new THREE.Quaternion();
  const prevWorldPos = new THREE.Vector3();
  const currWorldPos = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const faceUp = new THREE.Vector3();

  for (let i = 0; i < CARD_RACK_SLOT_COUNT; i++) {
    const faceObj = rack.group.getObjectByName(`RackCardFace_${i}`)!;
    assert.ok(faceObj, `Missing RackCardFace_${i}`);
    faceObj.getWorldPosition(currWorldPos);
    faceObj.getWorldQuaternion(worldQ);
    faceNormal.set(0, 0, 1).applyQuaternion(worldQ);
    faceUp.set(0, 1, 0).applyQuaternion(worldQ);

    assert.ok(
      faceNormal.z > 0.45 && faceNormal.y > 0.72,
      `Card ${i} must face toward player (+Z,+Y), got normal=(${faceNormal.x.toFixed(2)}, ${faceNormal.y.toFixed(2)}, ${faceNormal.z.toFixed(2)})`
    );
    assert.ok(
      faceUp.y > 0.45 && faceUp.z < -0.65,
      `Card ${i} top must point up/away toward board header, got up=(${faceUp.x.toFixed(2)}, ${faceUp.y.toFixed(2)}, ${faceUp.z.toFixed(2)})`
    );
    assert.ok(
      currWorldPos.y > SANCTUARY_TABLE_TOP_Y + 0.5,
      `Card ${i} must hover cleanly above tabletop (${SANCTUARY_TABLE_TOP_Y}), got y=${currWorldPos.y.toFixed(2)}`
    );

    if (i > 0) {
      assert.ok(
        currWorldPos.x > prevWorldPos.x + 8.0 && currWorldPos.x < prevWorldPos.x + 12.8,
        `Card ${i} should stack horizontally overlapping previous card: dx=${(currWorldPos.x - prevWorldPos.x).toFixed(2)}`
      );
    }
    prevWorldPos.copy(currWorldPos);
  }

  // Verify Slots POV camera (0, 176, 274) looking at (0, -14.5, 194.5) frames both drop zone slots and floating board cards cleanly
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.3, 1850);
  cam.position.set(0, 176, 274);
  cam.lookAt(0, -14.5, 194.5);
  cam.updateMatrixWorld(true);

  const anchorTmp = new THREE.Vector3();
  for (const aspect of [4 / 3, 16 / 9]) {
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    for (let i = 0; i < CARD_RACK_SLOT_COUNT; i++) {
      rack.getCardAnchorLocal(i, anchorTmp).applyMatrix4(cardTrayPivot.matrixWorld).project(cam);
      assert.ok(
        Math.abs(anchorTmp.x) < 0.85 && Math.abs(anchorTmp.y) < 0.85,
        `Rack card ${i} out of Slots POV bounds at aspect=${aspect.toFixed(2)}: (${anchorTmp.x.toFixed(2)}, ${anchorTmp.y.toFixed(2)})`
      );
    }
  }
  const sampleSlot = dropZone.getSlotAnchor(0, 0);
  anchorTmp.set(sampleSlot.localX, sampleSlot.localY, sampleSlot.localZ).applyMatrix4(cardTrayPivot.matrixWorld).project(cam);
  assert.ok(
    Math.abs(anchorTmp.x) < 0.9 && Math.abs(anchorTmp.y) < 0.9,
    `Drop slot (0,0) out of Slots POV bounds: (${anchorTmp.x.toFixed(2)}, ${anchorTmp.y.toFixed(2)})`
  );

  rack.dispose();
  dropZone.dispose();
});

test('createFloatingIslandMonuments builds carved Filipino hardwood table resting on sanctuary floor inside lantern-lit hall', () => {
  const monuments = createFloatingIslandMonuments(true, true, 1);
  const { tableGroup, boardGroup } = monuments;

  assert.ok(tableGroup.getObjectByName('HardwoodTableDeck'));
  assert.ok(tableGroup.getObjectByName('CarvedHardwoodTableAndSanctuaryHall'));
  assert.ok(tableGroup.getObjectByName('SanctuaryHallFloor'));
  assert.ok(tableGroup.getObjectByName('SanctuaryCapizScreenGlow'));
  assert.ok(tableGroup.getObjectByName('SanctuaryHangingLanternGlows'));
  assert.ok(boardGroup.children.length > 0);

  tableGroup.updateMatrixWorld(true);

  const tableHall = tableGroup.getObjectByName('CarvedHardwoodTableAndSanctuaryHall') as THREE.Mesh;
  tableHall.geometry.computeBoundingBox();
  const frameBox = tableHall.geometry.boundingBox!;
  assert.ok(
    Math.abs(frameBox.min.y - SANCTUARY_FLOOR_Y) <= 1.0,
    `Table legs & pillars must ground at SANCTUARY_FLOOR_Y (${SANCTUARY_FLOOR_Y}), got minY=${frameBox.min.y.toFixed(2)}`
  );
  assert.ok(
    frameBox.max.y >= SANCTUARY_TABLE_TOP_Y - 0.5,
    `Table & sanctuary pillars must rise cleanly above tabletop Y (${SANCTUARY_TABLE_TOP_Y}), got maxY=${frameBox.max.y.toFixed(2)}`
  );

  const floorMesh = tableGroup.getObjectByName('SanctuaryHallFloor') as THREE.Mesh;
  assert.ok(Math.abs(floorMesh.position.y - SANCTUARY_FLOOR_Y) <= 0.1);

  monuments.update(1.2);
  monuments.dispose();
});

test('createCardBox3D sits grounded beside FloatingBrassRuneCardRack in Slots POV, displays stack depth, and disposes cleanly', () => {
  const cardTrayPivot = new THREE.Group();
  cardTrayPivot.position.set(0, 0, 48);
  cardTrayPivot.rotation.y = Math.PI / 2;

  const rack = createCardRack3D(false, false, 1);
  const box = createCardBox3D(false, false, 1);
  cardTrayPivot.add(rack.group, box.group);
  cardTrayPivot.updateMatrixWorld(true);

  assert.ok(box.group.getObjectByName('CardBoxChestBody'));
  assert.ok(box.group.getObjectByName('CardBoxOpenLidPivot'));
  assert.ok(box.group.getObjectByName('CardBoxTopCard'));
  assert.equal(box.hitMesh.name, 'CardBoxHitProxy');
  assert.equal(CARD_BOX_LOCAL_X, CARD_RACK_LOCAL_X);
  assert.ok(CARD_BOX_LOCAL_Z > 40, 'Card Box sits cleanly to the right of the 70-unit Floating Card Rack');

  const chestMesh = box.group.getObjectByName('CardBoxChestBody') as THREE.Mesh;
  chestMesh.geometry.computeBoundingBox();
  const chestBox = chestMesh.geometry.boundingBox!;
  assert.ok(
    Math.abs(chestBox.min.y) <= 0.1,
    `Card Box base must sit flush at mount local Y=0 (TABLE_TOP_Y), got minY=${chestBox.min.y.toFixed(2)}`
  );

  // Empty state hides stacked slabs and top card
  box.syncBox([], {});
  const topCardObj = box.group.getObjectByName('CardBoxTopCard')!;
  const layer0Obj = box.group.getObjectByName('CardBoxLayer_0')!;
  assert.equal(topCardObj.visible, false);
  assert.equal(layer0Obj.visible, false);

  // Syncing 3 cards shows 2 under-slabs + top card; syncing 8 caps at MAX_DISPLAY_CARDS
  box.syncBox(['panday', 'santelmo', 'sarangay'], {});
  assert.equal(topCardObj.visible, true);
  assert.equal(layer0Obj.visible, true);
  assert.equal(box.group.getObjectByName('CardBoxLayer_2')!.visible, false);

  box.syncBox(
    ['magsasaka', 'manggugubat', 'sundalo', 'albularyo', 'arnisador', 'panday', 'santelmo', 'sarangay'],
    {}
  );
  assert.equal(box.group.getObjectByName(`CardBoxLayer_${CARD_BOX_MAX_DISPLAY_CARDS - 2}`)!.visible, true);

  box.update(0.8, true, true);
  cardTrayPivot.updateMatrixWorld(true);

  // Verify Card Box is clearly visible within Slots POV camera frustum for both 4:3 and 16:9 aspects
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.3, 1850);
  cam.position.set(0, 176, 274);
  cam.lookAt(0, -14.5, 194.5);
  cam.updateMatrixWorld(true);

  const anchorTmp = new THREE.Vector3();
  for (const aspect of [4 / 3, 16 / 9]) {
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    box.getAnchorLocal(anchorTmp).applyMatrix4(cardTrayPivot.matrixWorld).project(cam);
    assert.ok(
      Math.abs(anchorTmp.x) < 0.85 && Math.abs(anchorTmp.y) < 0.85,
      `Card Box out of Slots POV bounds at aspect=${aspect.toFixed(2)}: (${anchorTmp.x.toFixed(2)}, ${anchorTmp.y.toFixed(2)})`
    );
  }

  // Verify Card Box pick & round-grant animations recoil lid/stack and Card Pick Flight Pool arcs cleanly to target rack slot
  const flightPool = createCardPickFlightPool(false, false, 1);
  cardTrayPivot.add(flightPool.group);
  assert.equal(flightPool.hasActiveFlights(), false);

  const startPos = new THREE.Vector3();
  const startQuat = new THREE.Quaternion();
  const endPos = new THREE.Vector3();
  const endQuat = new THREE.Quaternion();
  box.getTopCardTransformLocal(startPos, startQuat);

  rack.syncHand(['magsasaka', null, 'sundalo', null, 'arnisador'], {}, null, [1]);
  assert.equal(rack.cardHitMeshes[1].visible, false);
  assert.equal(rack.cardHitMeshes[0].visible, true);

  rack.getCardRestTransformLocal(1, endPos, endQuat);
  box.triggerPickAnimation();
  box.update(0.95, false, true, 0.12);
  const lidObj = box.group.getObjectByName('CardBoxOpenLidPivot')!;
  assert.ok(lidObj.rotation.x < -1.75, `Lid should recoil wider open on pick, got rotX=${lidObj.rotation.x.toFixed(3)}`);

  box.triggerRoundGrantAnimation();
  box.update(1.1, false, true, 0.16);
  const innerStackObj = box.group.getObjectByName('CardBoxInnerStack')!;
  assert.ok(innerStackObj.position.y > 0.5, `Inner card stack should pulse upward on round grant, got y=${innerStackObj.position.y.toFixed(2)}`);

  flightPool.launch('panday', 1, startPos, startQuat, endPos, endQuat, {}, 0.4);
  assert.equal(flightPool.hasActiveFlights(), true);
  const flightCardObj = flightPool.group.getObjectByName('PickFlightCard_0')!;
  assert.equal(flightCardObj.visible, true);

  const landedSlots: number[] = [];
  flightPool.update(0.2, (idx) => landedSlots.push(idx));
  assert.equal(landedSlots.length, 0);
  assert.ok(
    flightCardObj.position.y > startPos.y + 8 && flightCardObj.position.y > endPos.y + 8,
    `Flying card should arc cleanly overhead mid-flight, got y=${flightCardObj.position.y.toFixed(2)}`
  );

  flightPool.update(0.25, (idx) => landedSlots.push(idx));
  assert.deepEqual(landedSlots, [1]);
  assert.equal(flightPool.hasActiveFlights(), false);
  assert.equal(flightCardObj.visible, false);

  flightPool.dispose();
  box.dispose();
  rack.dispose();
});

