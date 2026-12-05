import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from './atmosphere.js';
import { mesh } from './build.js';

/** How high the eyepieces are, in the binoculars' own metres, and how much bigger than life they are drawn so they read from the viewer's distance. */
export const EYE = 1.42;
export const SCALE = 1.25;

/**
 * A pair of coin-in-the-slot viewing binoculars on a post, the kind that stand on a lookout's deck: a base,
 * a post with a coin box, a swivel and two barrels, tilted a little down towards the sea. They are fixed:
 * they do not turn. They look along +Z (towards the sea, when put on the deck's seaward side); the viewer
 * stands at -Z. `blue`, `iron` and `brass` are the tower's own materials.
 */
export function createBinoculars({ blue, iron, brass }) {
  const group = new Group();
  const lens = new MeshStandardMaterial({ color: PALETTE.glass, roughness: 0.05, metalness: 0.4, emissive: PALETTE.glass, emissiveIntensity: 0.12 });
  const along = (geometry) => geometry.rotateX(Math.PI / 2); // a cylinder lies along Z

  mesh(group, new CylinderGeometry(0.22, 0.27, 0.07, 24), iron, 0, 0.035);
  mesh(group, new CylinderGeometry(0.07, 0.1, 1.2, 16), blue, 0, 0.65);
  mesh(group, new TorusGeometry(0.095, 0.02, 6, 20).rotateX(Math.PI / 2), brass, 0, 0.15);
  mesh(group, new BoxGeometry(0.15, 0.2, 0.06), brass, 0, 0.98, -0.1); // the coin box, on the viewer's side
  mesh(group, new SphereGeometry(0.12, 16, 12), iron, 0, 1.3);

  const head = new Group(); // tilted down a little, at the swivel
  head.position.y = EYE;
  head.rotation.x = 0.1;
  group.add(head);
  mesh(head, new BoxGeometry(0.14, 0.05, 0.22), iron, 0, 0, 0); // the bridge between the barrels
  for (const side of [-1, 1]) {
    const barrel = new Group();
    barrel.position.x = side * 0.1;
    head.add(barrel);
    mesh(barrel, along(new CylinderGeometry(0.075, 0.075, 0.5, 16)), iron, 0, 0, 0);
    mesh(barrel, along(new CylinderGeometry(0.1, 0.082, 0.14, 16)), iron, 0, 0, 0.3);                  // the objective bell
    mesh(barrel, along(new CylinderGeometry(0.055, 0.065, 0.1, 12)), brass, 0, 0, -0.3);               // the eyepiece
    mesh(barrel, new TorusGeometry(0.1, 0.012, 6, 20), brass, 0, 0, 0.37);
    mesh(barrel, new CircleGeometry(0.088, 16), lens, 0, 0, 0.368);
  }
  group.scale.setScalar(SCALE);
  group.traverse((part) => { part.castShadow = true; });
  return group;
}
