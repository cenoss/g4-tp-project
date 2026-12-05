import { InstancedMesh, Mesh, Object3D } from 'three';

/** A mesh put at (x, y, z) in `parent`. It takes shadows; casting them is left to the caller. */
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

/** `count` copies of one part, drawn as one: each is put where `put(spot, i)` sets `spot`. They cast shadows. Returns the mesh. */
export function instances(parent, count, geometry, material, put) {
  const parts = new InstancedMesh(geometry, material, count);
  const spot = new Object3D();
  for (let i = 0; i < count; i++) {
    put(spot, i);
    spot.updateMatrix();
    parts.setMatrixAt(i, spot.matrix);
  }
  parts.castShadow = true;
  parent.add(parts);
  return parts;
}
