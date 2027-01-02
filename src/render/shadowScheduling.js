import * as THREE from 'three';
import {
  COURT_LENGTH,
  COURT_WIDTH,
  HALL_FLOOR_PAD,
  HALL_WALL_H,
  HALL_WALL_T,
  HALL_DOOR_W,
  HALL_DOOR_H,
} from '../court/constants.js';

/**
 * Shadow maps only change the image where a lit shadow receiver is visible.
 * In this scene the only lit receivers (MeshStandardMaterial + receiveShadow)
 * are exterior-building meshes: the hall, court and lines are MeshBasicMaterial,
 * which ignores shadows, and the players and shuttle have receiveShadow = false.
 *
 * The hall is sealed except for the doorway on the near (-Z) wall. So when the
 * camera is inside the hall and the doorway rectangle is outside the view
 * frustum, nothing outside the hall can be on screen and the sun's shadow map
 * is not sampled by any visible pixel. Skip re-rendering it on those frames and
 * refresh it on the first frame it can matter again. The test is conservative:
 * any doubt keeps the shadow map updating.
 */
const ROOM_W = COURT_WIDTH + HALL_FLOOR_PAD * 2 + 0.2;
const ROOM_L = COURT_LENGTH + HALL_FLOOR_PAD * 2 + 0.2;
const NEAR_Z = -ROOM_L / 2;
const FAR_Z = ROOM_L / 2;

const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _doorBox = new THREE.Box3(
  new THREE.Vector3(-HALL_DOOR_W / 2, 0, NEAR_Z - HALL_WALL_T),
  new THREE.Vector3(HALL_DOOR_W / 2, HALL_DOOR_H, NEAR_Z + HALL_WALL_T),
);

export function shadowMapNeeded(scene, camera) {
  const p = camera.position;
  const insideHall =
    Math.abs(p.x) < ROOM_W / 2 - HALL_WALL_T &&
    p.z > NEAR_Z + HALL_WALL_T &&
    p.z < FAR_Z - HALL_WALL_T &&
    p.y > 0 &&
    p.y < HALL_WALL_H;
  if (!insideHall) return true;
  const exterior = scene.getObjectByName('ExteriorBuilding');
  if (!exterior || !exterior.visible) return false;
  camera.updateMatrixWorld();
  _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreen);
  return _frustum.intersectsBox(_doorBox);
}

/** Call once per frame before renderer.render. */
export function updateShadowScheduling(renderer, scene, camera, shadowLights) {
  const needed = !renderer.shadowMap.enabled || shadowMapNeeded(scene, camera);
  for (const light of shadowLights) {
    const shadow = light.shadow;
    if (needed) {
      if (!shadow.autoUpdate) {
        shadow.autoUpdate = true;
        shadow.needsUpdate = true;
      }
    } else if (shadow.autoUpdate) {
      shadow.autoUpdate = false;
    }
  }
  return needed;
}
