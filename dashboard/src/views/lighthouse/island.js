import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { PALETTE, rgb } from './atmosphere.js';
import { SEA_GLSL, shoreRadius } from './sea.js';

const TAU = Math.PI * 2;
const rad = (deg) => (deg * Math.PI) / 180;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (from, to, x) => ease(Math.min(Math.max((x - from) / (to - from), 0), 1));

// Noise that comes out the same every time, so the island does too.
function lattice(x, y, z) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const u = ease(x - ix);
  const v = ease(y - iy);
  const layer = (k) => mix(mix(lattice(ix, iy, iz + k), lattice(ix + 1, iy, iz + k), u), mix(lattice(ix, iy + 1, iz + k), lattice(ix + 1, iy + 1, iz + k), u), v);
  return mix(layer(0), layer(1), ease(z - iz));
}
const fbm = (x, y, z) => (noise(x, y, z) + 0.5 * noise(2.03 * x + 17, 2.03 * y + 5, 2.03 * z + 31) + 0.25 * noise(4.1 * x + 43, 4.1 * y + 11, 4.1 * z + 7)) / 1.75;
const ridged = (x, y, z) => 1 - Math.abs(2 * noise(x, y, z) - 1); // sharp crests
const rounded = (x, y, z) => 1 - (2 * noise(x, y, z) - 1) ** 2; // the same crests, worn smooth
/** Random numbers in [0, 1) that come out the same every time. */
function sequence(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The island in section, measured in from the waterline (which sea.js keeps): rocks run out under the
 * sea, a cliff stands up from them, and the ground above rolls up to a peak. Metres.
 */
const SEABED = { reach: 20, depth: 8 }; // how far out the rocks run, and how deep they are there
const CLIFF = { foot: 4, footHeight: 2.2, edge: 11, lip: 1.6 }; // where the face starts and where its top edge is; the ground dips by `lip` towards the edge
const TOP = { height: 48, peaks: [{ x: -25, z: -20, rise: 32, spread: 34 }, { x: 35, z: -40, rise: 13, spread: 20 }] }; // the ground at the middle, and the hills that stand on it

/** [x, z] on bearing `a`, `inland` metres in from the waterline. */
const shorePoint = (a, inland) => {
  const r = shoreRadius(a) - inland;
  return [r * Math.sin(a), r * Math.cos(a)];
};

function rollingGround(x, z) {
  let y = TOP.height - 0.04 * z - 0.07 * x + 3 * (fbm(x / 18, 0, z / 18) - 0.5); // the whole top tilts: lower to seaward and towards +X
  for (const peak of TOP.peaks) {
    const hill = Math.exp(-((x - peak.x) ** 2 + (z - peak.z) ** 2) / (2 * peak.spread ** 2));
    y += hill * (peak.rise + 4 * (ridged(x / 14, 0, z / 14) - 0.5) + 6 * (fbm(x / 9, 3, z / 9) - 0.5)); // rougher the higher it goes
  }
  return y;
}

/** Where the lighthouse stands: on the headland that faces the swell, in from the cliff's edge by about the tower's own width. */
const [siteX, siteZ] = shorePoint(rad(20), 20);
export const SITE = { x: siteX, y: rollingGround(siteX, siteZ), z: siteZ };

/** Height of the island's top at (x, z): rolling ground rising to the peak, levelled where the tower stands. */
function ground(x, z) {
  const y = rollingGround(x, z);
  return mix(SITE.y, y, ramp(11, 20, Math.hypot(x - SITE.x, z - SITE.z)));
}

/** Height of the rocks at the cliff's foot and out under the sea: a slope, broken into reefs and boulders. */
function apron(x, z, inland) {
  const slope = inland < 0 ? -SEABED.depth * (-inland / SEABED.reach) ** 0.8 : CLIFF.footHeight * (inland / CLIFF.foot) ** 0.9;
  const reef = (size, dx) => (Math.max(0, ridged((x + dx) / size, 0, z / size) - 0.4) / 0.6) ** 2;
  const broken = 0.3 + 0.7 * ramp(-SEABED.reach, -SEABED.reach / 2, inland) - 0.4 * ramp(1, CLIFF.foot, inland);
  return slope + broken * (3 * reef(5.5, 0) + 1.2 * reef(2.1, 40) - 0.3);
}

/**
 * How far the cliff face stands out (+) or is cut back (−) at a point: buttresses, the flutes that rain
 * cuts down it, the ledges of its harder beds (no two alike, and none running all the way round), and grain.
 */
function relief(x, y, z) {
  const buttress = 13 * (fbm(x / 30, y / 45, z / 30) - 0.5);
  const flute = 4.2 * (rounded(x / 6, y / 40, z / 6) - 0.6);
  const course = y / 3.4 + 2 * fbm(x / 40, 0, z / 40);
  const bed = Math.floor(course);
  const hard = (0.15 + 0.75 * lattice(bed, 7, 0)) * ramp(0.35, 0.6, noise(x / 15, 7.3 * bed, z / 15));
  const ledge = hard * (ramp(0, 0.25, course - bed) - ramp(0.55, 0.8, course - bed) - 0.5);
  const grain = noise(x / 2.6, y / 2.6, z / 2.6) - 0.5;
  return buttress + flute + ledge + grain;
}

/** The island as one skin, drawn spoke by spoke from the seabed up: the apron of rocks, the cliff face, then the top in to the middle. */
function islandGeometry() {
  const SPOKES = 512;
  const APRON = 30; // rows in each part
  const FACE = 84;
  const TOPS = 50;
  const ROWS = APRON + 1 + FACE + TOPS;
  const position = new Float32Array(ROWS * SPOKES * 3);
  const top = new Float32Array(ROWS * SPOKES).fill(1, (APRON + 1 + FACE) * SPOKES); // 1 on the ground above the cliff
  for (let s = 0; s < SPOKES; s++) {
    const a = (s / SPOKES) * TAU;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const shore = shoreRadius(a);
    const put = (row, r, y) => position.set([r * sin, y, r * cos], (row * SPOKES + s) * 3);

    for (let i = 0; i <= APRON; i++) {
      const inland = mix(-SEABED.reach, CLIFF.foot, i / APRON);
      const r = shore - inland;
      put(i, r, apron(r * sin, r * cos, inland));
    }
    // The face leans back a little as it climbs, the sea has cut a notch into its foot, and its relief
    // dies away at the foot and at the edge so the three parts meet. The edge itself wanders in and out.
    const footR = shore - CLIFF.foot;
    const footY = apron(footR * sin, footR * cos, CLIFF.foot);
    const edge = CLIFF.edge + 3 * (fbm(6 * sin, 5, 6 * cos) - 0.5);
    const edgeR = shore - edge;
    const edgeY = ground(edgeR * sin, edgeR * cos) - CLIFF.lip;
    for (let i = 1; i <= FACE; i++) {
      const v = i / FACE;
      const r = mix(footR, edgeR, v ** 1.2);
      const y = mix(footY, edgeY, v);
      const notch = 2.2 * ramp(0.01, 0.05, v) * (1 - ramp(0.07, 0.2, v));
      put(APRON + i, r + relief(r * sin, y, r * cos) * ramp(0, 0.07, v) * (1 - ramp(0.92, 1, v)) - notch, y);
    }
    for (let i = 1; i <= TOPS; i++) {
      const inland = mix(edge, shore, (i / TOPS) ** 1.3);
      const r = shore - inland;
      put(APRON + FACE + i, r, ground(r * sin, r * cos) - CLIFF.lip * Math.exp(-(inland - edge) / 2.5));
    }
  }
  const index = [];
  for (let row = 0; row < ROWS - 1; row++) {
    for (let s = 0; s < SPOKES; s++) {
      const a = row * SPOKES + s;
      const b = row * SPOKES + ((s + 1) % SPOKES);
      index.push(a, b, a + SPOKES, b, b + SPOKES, a + SPOKES);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('aTop', new BufferAttribute(top, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** One boulder: a ball knocked out of round. Every loose rock is this one, turned and stretched differently. */
function boulderGeometry() {
  const geometry = new IcosahedronGeometry(1, 1);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const size = 0.62 + 0.85 * fbm(1.1 * x + 9, 1.1 * y, 1.1 * z - 4);
    position.setXYZ(i, x * size, y * size, z * size);
  }
  geometry.computeVertexNormals(); // its faces share no corners, so this leaves each one flat: broken stone
  return geometry;
}

/** Loose rocks: boulders heaped at the cliff's foot and scattered out into the surf, and a few stacks standing off the shore. */
function createBoulders(material) {
  const COUNT = 420;
  const STACKS = [[-12, -10, 6], [34, -13, 7.5], [58, -7, 5], [-38, -9, 4.5], [5, -15, 4]]; // [bearing in degrees, metres in from the waterline, size]
  const random = sequence(7);
  const rocks = new InstancedMesh(boulderGeometry(), material, COUNT + STACKS.length);
  const spot = new Object3D();
  const place = (i, a, inland, size) => {
    const [x, z] = shorePoint(a, inland);
    // On the rocks, or, where the seabed is too deep for it to show, standing just high enough that no trough uncovers its underside.
    spot.position.set(x, Math.max(apron(x, z, inland) + 0.25 * size, 0.5 * size - 2.4), z);
    spot.rotation.set(random() * TAU, random() * TAU, random() * TAU);
    spot.scale.set(size * (0.8 + 0.45 * random()), size * (0.55 + 0.35 * random()), size * (0.8 + 0.45 * random()));
    spot.updateMatrix();
    rocks.setMatrixAt(i, spot.matrix);
  };
  for (let i = 0; i < COUNT; i++) place(i, random() * TAU, CLIFF.foot + 0.5 - 14 * random() ** 1.6, 0.7 + 3.4 * random() ** 2.5);
  STACKS.forEach(([bearing, inland, size], i) => place(COUNT + i, rad(bearing), inland, size));
  return rocks;
}

/**
 * The island's surface, coloured from position alone: red sandstone laid down in beds on the faces, grass
 * on the level ground above, dark weed at the tide line, and white water running off wherever a crest
 * has just struck. Lighting, shadows and haze stay the standard material's.
 */
function rockMaterial(time) {
  const material = new MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTop;\nvarying float vTop;\nvarying vec3 vWorld;\nvarying vec3 vWorldNormal;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvTop = aTop;\nvWorldNormal = transformNormalByInverseViewMatrix(transformedNormal, viewMatrix);')
      .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
        vec4 world = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          world = instanceMatrix * world;
        #endif
        vWorld = (modelMatrix * world).xyz;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying float vTop;   // 1 on the ground above the cliff, 0 on the faces and the loose rocks
        varying vec3 vWorld;
        varying vec3 vWorldNormal;
        ${SEA_GLSL}
        float dry = 1.0;    // 0 where the sea keeps the rock wet, which gives it a sheen
        float turf = 0.0;   // 1 where grass covers the rock

        vec3 terrain(vec3 at, vec3 n) {
          float girth = atan(at.x, at.z) * SHORE_MEAN;                       // metres round the island, near enough
          float bed = 0.42 * at.y + 2.5 * fbm(0.035 * at.xz);                // which bed of the sandstone this is
          float joint = smoothstep(0.0, 0.1, fract(bed));                    // each bed is in shadow just above the one it sits on
          vec3 rock = mix(${rgb(PALETTE.rockDark)}, ${rgb(PALETTE.rock)}, 0.65 + 0.35 * hash11(floor(bed) + 31.0)) * (0.85 + 0.15 * joint);
          float wander = 3.0 * valueNoise(0.04 * vec2(girth, at.y));
          rock *= 0.86 + 0.28 * mix(fbm(vec2(0.3 * girth + wander, 0.045 * at.y)), fbm(0.09 * at.xz), vTop);   // the faces are streaked by what runs down them
          rock *= 0.93 + 0.14 * valueNoise(1.3 * vec2(girth, at.y));

          // Grass takes the ground above the cliff wherever it is not too steep, and on the faces only the widest ledges.
          turf = smoothstep(mix(0.78, 0.6, vTop), mix(0.92, 0.8, vTop), n.y) * smoothstep(10.0, 16.0, at.y);
          vec3 grass = mix(${rgb(PALETTE.grassDeep)}, ${rgb(PALETTE.grass)}, fbm(0.11 * at.xz)) * (0.85 + 0.3 * valueNoise(2.1 * at.xz));
          vec3 color = mix(rock, grass, turf);
          if (at.y > 26.0) return color;                                     // above anything the sea reaches

          vec3 shore = coast(at.xz);
          float open = exposure(shore.yz);
          float wave = swellPhase(at.xz) - 0.5;
          float struck = waveSize(wave) * open * (1.0 - fract(wave));        // strong just after a crest hit here, gone by the next
          float reach = mix(2.0, 11.0, open) + 2.0 * (fbm(vec2(0.2 * girth, 3.0)) - 0.5);   // how high the sea keeps the rock wet
          dry = smoothstep(reach - 1.5, reach + 2.5, at.y);
          color *= mix(0.4, 1.0, dry);
          color = mix(color, ${rgb(PALETTE.weed)}, 0.6 * (1.0 - smoothstep(0.4, 2.8, at.y)));
          float lace = fbm(vec2(0.45 * girth, 0.6 * at.y + 1.6 * uTime));    // streaks running down
          float sheet = 1.0 - smoothstep(0.0, 0.5 + 7.5 * struck * struck, at.y - seaHeight(at.xz) + 2.2 * (lace - 0.45));
          dry = max(dry, sheet);
          return mix(color, ${rgb(PALETTE.foam)} * 0.9, 0.85 * sheet);
        }
      `)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = terrain(vWorld, normalize(vWorldNormal));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.55, roughnessFactor, dry);')
      // Rock breaks along flat faces: lean the shading towards each triangle's own face. Grass stays smooth.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), 0.4 * (1.0 - turf)));');
  };
  return material;
}

/** The island and the loose rocks round it. Its waterline is the one the sea reads, so the waves break where the rock is. */
export function createIsland(time) {
  const rock = rockMaterial(time);
  const group = new Group();
  for (const part of [new Mesh(islandGeometry(), rock), createBoulders(rock)]) {
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  }
  return group;
}
