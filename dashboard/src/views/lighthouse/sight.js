import { Frustum, Matrix4, PerspectiveCamera, Sphere } from 'three';

const rad = (deg) => (deg * Math.PI) / 180;
const spread = (from, to) => [from, (from + to) / 2, to];

/**
 * What the camera can ever see. The view only swings a little way, so most of the sea never comes into
 * it, and no water is built or drawn there. (The island and the spray are not cut down this way: nearly
 * all of both lies in view already.)
 * `view` is the camera (`target`, `distance`, `fov`, `near`, `far`, and `widest`, the widest window it is
 * drawn for) and `swing` the bearings and tilts it may turn between, in degrees.
 * Returns a test: is anything within `margin` metres of (x, y, z) in view at some allowed swing?
 */
export function createSight(view, swing) {
  const camera = new PerspectiveCamera(view.fov, view.widest, view.near, view.far);
  const matrix = new Matrix4();
  const frusta = [];
  for (const bearing of spread(swing.left, swing.right)) {
    for (const tilt of spread(swing.highest, swing.lowest)) {
      camera.position.setFromSphericalCoords(view.distance, rad(tilt), rad(bearing)).add(view.target);
      camera.lookAt(view.target);
      camera.updateMatrixWorld();
      frusta.push(new Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
    }
  }
  const ball = new Sphere();
  return (x, y, z, margin) => {
    ball.center.set(x, y, z);
    ball.radius = margin;
    return frusta.some((frustum) => frustum.intersectsSphere(ball));
  };
}

/** Drops from an indexed geometry every triangle with no corner in sight. `margin` must cover the size of its triangles, and anything that moves them. */
export function trim(geometry, sight, margin) {
  const position = geometry.getAttribute('position');
  const seen = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i++) seen[i] = sight(position.getX(i), position.getY(i), position.getZ(i), margin);
  const index = geometry.getIndex().array;
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    if (seen[index[i]] || seen[index[i + 1]] || seen[index[i + 2]]) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  geometry.setIndex(kept);
  return geometry;
}
