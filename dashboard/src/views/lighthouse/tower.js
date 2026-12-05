import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Curve, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace,
  ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { PALETTE, f, lit, rgb } from './atmosphere.js';
import { instances } from './build.js';
import { EYE, SCALE, createBinoculars } from './binoculars.js';
import { HAILER, createControlRoom } from './room.js';

const TAU = Math.PI * 2;
const rad = (deg) => (deg * Math.PI) / 180;

// The tower, in metres: a real one's size, some thirty-four from the ground to the top of its roof. Heights up
// the shaft are measured from the top of the plinth; bearings, as everywhere, from +Z round towards +X.
// The door and the windows are on the side the view looks at (see VIEW in scene.js).
const PLINTH = 1.4;
const SHAFT = { height: 22, foot: 3.6, neck: 2.5, wall: 0.5, bands: 5 };
const DOOR = { bearing: 101, wide: 1.1, tall: 2.25 };
const WINDOW = { wide: 0.7, tall: 1.3, at: [[5.2, 40], [9.8, 112], [14.2, 62], [18.2, 96]] }; // each one: [height of its sill, bearing]
const STAIR = { rise: 0.19, turn: 14, reach: 1 }; // each tread: how much higher, how many degrees further round, how far it stands out from the wall
// The control room stands on the top of the shaft, above its highest window, and the gallery's deck on the room.
const ROOM = { tall: 3.2, parapet: 0.4, cornice: 0.2, facing: 76 }; // facing: the bearing of its main window, which looks at the viewer (VIEW in scene.js)
const ROOM_FLOOR = PLINTH + SHAFT.height;
const DECK = ROOM_FLOOR + ROOM.tall + 1.1; // the top of the gallery's deck, above the ground
const GALLERY = 3.9;                       // the deck's radius
// The binoculars stand on the deck on the seaward side, looking out to sea: how far from the tower's axis, and on what bearing.
const LOOKOUT = { reach: 3.1, bearing: 28 };
const LANTERN = { radius: 1.9, sill: 1, glass: 2.6 };
const LAMP = DECK + LANTERN.sill + LANTERN.glass / 2; // the light, at the middle of the glass
const LEAN = Math.atan((SHAFT.foot - SHAFT.neck) / SHAFT.height); // how far the wall leans in as it climbs
const radiusAt = (h) => SHAFT.foot + (SHAFT.neck - SHAFT.foot) * (h / SHAFT.height);

/** A round patch of light fading outwards through `stops`: [how far out (0 to 1), how strong]. */
function glowTexture(stops) {
  const SIZE = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  for (const [stop, alpha] of stops) fade.addColorStop(stop, `rgba(255, 255, 255, ${alpha})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, SIZE, SIZE);
  return new CanvasTexture(canvas);
}

/**
 * The shaft's paintwork, unrolled (across: once round the tower; up: foot to neck): bands of white and
 * blue over courses of stone, with what the weather has done to them. Returns the colour, and the relief
 * of the joints between the stones.
 */
function paintwork() {
  const W = 1024;
  const H = 1024;
  const sheet = () => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    return canvas.getContext('2d');
  };
  const colour = sheet();
  const relief = sheet();
  for (let i = 0; i < SHAFT.bands; i++) {
    colour.fillStyle = i % 2 ? PALETTE.band : PALETTE.paint;
    colour.fillRect(0, Math.floor(H - ((i + 1) * H) / SHAFT.bands), W, Math.ceil(H / SHAFT.bands));
  }
  relief.fillStyle = '#fff';
  relief.fillRect(0, 0, W, H);

  // The joints: a course every 36 cm, 36 stones to a course, each course half a stone round from the last.
  const course = (0.36 / SHAFT.height) * H;
  const stone = W / 36;
  colour.fillStyle = PALETTE.iron;
  colour.globalAlpha = 0.06;
  relief.fillStyle = '#000';
  relief.globalAlpha = 0.4;
  for (let row = 0; row * course < H; row++) {
    const y = H - row * course;
    for (const ctx of [colour, relief]) {
      ctx.fillRect(0, y - 1, W, 1.5);
      for (let x = ((row % 2) * stone) / 2; x < W; x += stone) ctx.fillRect(x, y - course, 1.5, course);
    }
  }

  // Weather: patches where the paint has dulled, dirt run down the wall, rust from the gallery's ironwork, damp at the foot.
  const run = (ink, strength, x, y, length, wide) => {
    const fade = colour.createLinearGradient(0, y, 0, y + length);
    fade.addColorStop(0, ink);
    fade.addColorStop(1, `${ink}00`);
    colour.fillStyle = fade;
    colour.globalAlpha = strength;
    colour.fillRect(x, y, wide, length);
  };
  colour.fillStyle = PALETTE.grime;
  for (let i = 0; i < 500; i++) {
    colour.globalAlpha = 0.02 + 0.03 * Math.random();
    colour.beginPath();
    colour.arc(Math.random() * W, Math.random() * H, 8 + 50 * Math.random(), 0, TAU);
    colour.fill();
  }
  for (let i = 0; i < 260; i++) run(PALETTE.grime, 0.1 + 0.2 * Math.random(), Math.random() * W, Math.random() * H, 40 + 260 * Math.random(), 1 + 4 * Math.random());
  for (let i = 0; i < 70; i++) run(PALETTE.rust, 0.2 + 0.3 * Math.random(), Math.random() * W, 0, 30 + 170 * Math.random(), 1 + 3 * Math.random());
  const damp = colour.createLinearGradient(0, H, 0, 0.9 * H);
  damp.addColorStop(0, PALETTE.damp);
  damp.addColorStop(1, `${PALETTE.damp}00`);
  colour.fillStyle = damp;
  colour.globalAlpha = 0.5;
  colour.fillRect(0, 0.9 * H, W, 0.1 * H);

  const [map, bump] = [colour, relief].map((ctx) => {
    const texture = new CanvasTexture(ctx.canvas);
    texture.wrapS = RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });
  map.colorSpace = SRGBColorSpace;
  return [map, bump];
}

/**
 * One face of the shaft's wall with the door and the windows cut out of it: the outer face, or with
 * `inside` the inner one, which faces inwards. `openings` are [from, to, bearing, wide]: two heights,
 * degrees, metres. The tower is hollow, and these are real holes: what shows through them is the inside.
 */
function wallGeometry(openings, inside) {
  const { height, wall } = SHAFT;
  const radius = (h) => radiusAt(h) - (inside ? wall : 0);
  const holes = openings.map(([from, to, bearing, wide]) => {
    const half = wide / 2 / radius((from + to) / 2);
    return { from, to, left: rad(bearing) - half, right: rad(bearing) + half };
  });
  // A grid over the wall, with a line added along every edge of every hole, so that each cell is wall or hole and never both.
  const lines = (count, span, edges) => [...Array.from({ length: count + 1 }, (_, i) => (i * span) / count), ...edges].sort((a, b) => a - b);
  const heights = lines(22, height, holes.flatMap((hole) => [hole.from, hole.to]));
  const bearings = lines(72, TAU, holes.flatMap((hole) => [hole.left, hole.right]));
  const facing = inside ? -1 : 1;
  const position = [];
  const normal = [];
  const uv = [];
  for (const h of heights) {
    for (const a of bearings) {
      const r = radius(h);
      position.push(r * Math.sin(a), h, r * Math.cos(a));
      normal.push(facing * Math.cos(LEAN) * Math.sin(a), facing * Math.sin(LEAN), facing * Math.cos(LEAN) * Math.cos(a));
      uv.push(a / TAU, h / height);
    }
  }
  const index = [];
  const across = bearings.length;
  for (let i = 0; i < heights.length - 1; i++) {
    for (let j = 0; j < across - 1; j++) {
      const h = (heights[i] + heights[i + 1]) / 2;
      const a = (bearings[j] + bearings[j + 1]) / 2;
      if (holes.some((hole) => h > hole.from && h < hole.to && a > hole.left && a < hole.right)) continue;
      const p = i * across + j;
      if (inside) index.push(p, p + across + 1, p + 1, p, p + across, p + across + 1);
      else index.push(p, p + 1, p + across + 1, p, p + across + 1, p + across);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The lighthouse: a hollow stone tower painted in bands, with an open door at the head of a flight of
 * steps, windows, and a stair winding up inside it; a railed gallery; and a glazed lantern with the lens
 * turning in it. The inside is lit, so the door, the windows and the lantern's glass all show what is
 * behind them. `site` is the ground its foot stands on. Between the shaft and the gallery is the control
 * room (room.js).
 * Returns the group, `sweep(seconds, camera)` to turn the light, and `spots`: where the parts the page lays
 * a control over are in the world (`at`) and the `radius` of a ball round each that takes it in.
 */
export function createLighthouse(site) {
  const group = new Group();
  group.position.set(site.x, site.y, site.z);

  const [map, bumpMap] = paintwork();
  const paint = new MeshStandardMaterial({ map, bumpMap, bumpScale: 0.5, roughness: 0.8 });
  const white = new MeshStandardMaterial({ color: PALETTE.paint, roughness: 0.7 });
  const blue = new MeshStandardMaterial({ color: PALETTE.band, roughness: 0.6 });
  const iron = new MeshStandardMaterial({ color: PALETTE.iron, roughness: 0.6 });
  const stone = new MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.95 });
  const brass = new MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.4, emissive: PALETTE.lamp, emissiveIntensity: 0.25 });
  const glass = new MeshStandardMaterial({ color: PALETTE.glass, roughness: 0.05, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
  const plaster = lit(PALETTE.plaster, 0.42);
  const flags = lit(PALETTE.stone, 0.3);
  const stairIron = lit(PALETTE.iron, 0.16);

  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const copies = (count, geometry, material, put) => instances(group, count, geometry, material, put);
  /** Copies evenly spaced round a circle, each turned to face outwards. */
  const ring = (count, radius, y, geometry, material) => copies(count, geometry, material, (spot, i) => {
    const a = (i / count) * TAU;
    spot.position.set(radius * Math.sin(a), y, radius * Math.cos(a));
    spot.rotation.y = a;
  });

  // The plinth, and the steps up to the door: a landing level with the plinth's top, then a flight down to the grass.
  const { height, foot, neck, wall } = SHAFT;
  const SUNK = 0.8; // the stonework goes a little way into the ground, so no gap shows under it
  const ledge = foot + 0.9;
  const STEP = { wide: 2, rise: 0.2, going: 0.32, landing: 1.3 };
  part(group, new CylinderGeometry(ledge, ledge + 0.3, PLINTH + SUNK, 64), stone, 0, (PLINTH - SUNK) / 2);
  const porch = new Group(); // +Z runs straight out from the door
  porch.rotation.y = rad(DOOR.bearing);
  group.add(porch);
  const block = (top, from, to) => part(porch, new BoxGeometry(STEP.wide, top + SUNK, to - from), stone, 0, (top - SUNK) / 2, (from + to) / 2);
  block(PLINTH, ledge - 0.6, ledge + STEP.landing);
  for (let i = 1; i * STEP.rise < PLINTH - 0.01; i++) {
    block(PLINTH - i * STEP.rise, ledge + STEP.landing + (i - 1) * STEP.going, ledge + STEP.landing + i * STEP.going);
  }

  // The shaft: two faces of one wall, the weathered paint outside and lamplit plaster inside, and the floor between them.
  const openings = [[0, DOOR.tall, DOOR.bearing, DOOR.wide], ...WINDOW.at.map(([sill, bearing]) => [sill, sill + WINDOW.tall, bearing, WINDOW.wide])];
  part(group, wallGeometry(openings, false), paint, 0, PLINTH);
  part(group, wallGeometry(openings, true), plaster, 0, PLINTH);
  part(group, new CircleGeometry(foot - wall, 48).rotateX(-Math.PI / 2), flags, 0, PLINTH + 0.02);

  /** A place in the wall's thickness, at height `h` up the shaft and on `bearing`: +Z points out through the wall, and it leans as the wall does. */
  const setInWall = (h, bearing) => {
    const frame = new Group();
    const r = radiusAt(h) - wall / 2;
    frame.position.set(r * Math.sin(rad(bearing)), PLINTH + h, r * Math.cos(rad(bearing)));
    frame.rotation.set(-LEAN, rad(bearing), 0, 'YXZ');
    group.add(frame);
    return frame;
  };
  /** Dressed stone round an opening, through the whole thickness of the wall and a little proud of it. */
  const surround = (frame, wide, tall) => {
    const T = 0.14;
    for (const side of [-1, 1]) {
      part(frame, new BoxGeometry(T, tall + 2 * T, wall + 0.2), stone, (side * (wide + T)) / 2);
      part(frame, new BoxGeometry(wide + 2 * T, T, wall + 0.2), stone, 0, (side * (tall + T)) / 2);
    }
  };
  const doorway = setInWall(DOOR.tall / 2, DOOR.bearing);
  surround(doorway, DOOR.wide, DOOR.tall);
  const hinge = new Group(); // on the jamb further from the viewer, so the open door does not stand in the way
  hinge.position.set(DOOR.wide / 2, 0, wall / 2 + 0.1);
  hinge.rotation.y = rad(105);
  doorway.add(hinge);
  part(hinge, new BoxGeometry(DOOR.wide, DOOR.tall, 0.07), blue, -DOOR.wide / 2);
  for (const [sill, bearing] of WINDOW.at) {
    const frame = setInWall(sill + WINDOW.tall / 2, bearing);
    surround(frame, WINDOW.wide, WINDOW.tall);
    part(frame, new PlaneGeometry(WINDOW.wide, WINDOW.tall), glass);
    part(frame, new BoxGeometry(0.05, WINDOW.tall, 0.06), white);
    part(frame, new BoxGeometry(WINDOW.wide, 0.05, 0.06), white);
  }

  // The stair: iron treads standing out from the wall, winding up from beside the door, and a handrail on their open side.
  const treads = Math.floor((height - 2.6) / STAIR.rise);
  const tread = (i) => ({ h: (i + 1) * STAIR.rise, a: rad(DOOR.bearing + 50 + i * STAIR.turn) });
  const along = (spot, i, inward, lift) => {
    const { h, a } = tread(i);
    const r = radiusAt(h) - wall - inward;
    return spot.set(r * Math.sin(a), PLINTH + h + lift, r * Math.cos(a));
  };
  copies(treads, new BoxGeometry(0.62, 0.05, STAIR.reach), stairIron, (spot, i) => {
    along(spot.position, i, STAIR.reach / 2, 0);
    spot.rotation.y = tread(i).a;
  });
  copies(treads, new CylinderGeometry(0.018, 0.018, 0.95, 5), stairIron, (spot, i) => along(spot.position, i, STAIR.reach - 0.04, 0.475));
  const rail = new Curve();
  rail.getPoint = (t, at = new Vector3()) => along(at, t * (treads - 1), STAIR.reach - 0.04, 0.95);
  part(group, new TubeGeometry(rail, treads * 2, 0.03, 5), stairIron);

  // The control room: on the top of the shaft, which its floor closes.
  const room = createControlRoom({ radius: neck, ...ROOM, glass, iron, blue, white, brass });
  room.position.y = ROOM_FLOOR;
  group.add(room);

  // The gallery: a bracket flaring out from the neck, the deck, and a railing.
  part(group, new CylinderGeometry(GALLERY - 0.15, neck + 0.04, 0.9, 64), iron, 0, DECK - 0.7);
  part(group, new CylinderGeometry(GALLERY, GALLERY, 0.25, 64), iron, 0, DECK - 0.125);
  ring(24, GALLERY - 0.12, DECK + 0.55, new CylinderGeometry(0.03, 0.03, 1.1, 6), iron);
  for (const [h, thick] of [[0.38, 0.022], [0.74, 0.022], [1.1, 0.04]]) {
    part(group, new TorusGeometry(GALLERY - 0.12, thick, 6, 96).rotateX(Math.PI / 2), iron, 0, DECK + h);
  }

  // The binoculars on the gallery: on the seaward side, looking out.
  const binoculars = createBinoculars({ blue, iron, brass });
  binoculars.position.set(LOOKOUT.reach * Math.sin(rad(LOOKOUT.bearing)), DECK, LOOKOUT.reach * Math.cos(rad(LOOKOUT.bearing)));
  binoculars.rotation.y = rad(LOOKOUT.bearing);
  group.add(binoculars);

  // The lantern: a low wall, glass all the way round behind glazing bars, and a domed iron roof with its vent and rod.
  const { radius, sill, glass: pane } = LANTERN;
  const eaves = DECK + sill + pane;
  const crown = eaves + 0.3 + 0.8 * (radius + 0.3);
  part(group, new CylinderGeometry(radius + 0.05, radius + 0.05, sill, 48), white, 0, DECK + sill / 2);
  part(group, new CircleGeometry(radius - 0.02, 48).rotateX(-Math.PI / 2), flags, 0, DECK + sill + 0.01);
  part(group, new CylinderGeometry(radius, radius, pane, 48, 1, true), glass, 0, LAMP).renderOrder = 2;
  ring(12, radius, LAMP, new BoxGeometry(0.07, pane, 0.09), iron);
  part(group, new TorusGeometry(radius, 0.03, 6, 64).rotateX(Math.PI / 2), iron, 0, LAMP);
  part(group, new CylinderGeometry(radius + 0.25, radius + 0.1, 0.3, 48), iron, 0, eaves + 0.15);
  part(group, new SphereGeometry(radius + 0.3, 48, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.8, 1), iron, 0, eaves + 0.3);
  part(group, new CylinderGeometry(0.22, 0.3, 0.5, 16), iron, 0, crown + 0.15);
  part(group, new SphereGeometry(0.33, 16, 12), iron, 0, crown + 0.6);
  part(group, new CylinderGeometry(0.025, 0.025, 1.6, 6), iron, 0, crown + 1.6);
  const TIP = crown + 2.4; // the top of the rod, where a small lamp burns
  part(group, new SphereGeometry(0.09, 12, 8), new MeshBasicMaterial({ color: PALETTE.flame, fog: false }), 0, TIP);

  // The optic, which turns: a barrel of ribbed glass round the lamp, a bull's-eye on each side, and the beam each one throws.
  const optic = new Group();
  optic.position.y = LAMP;
  group.add(optic);
  part(group, new CylinderGeometry(0.5, 0.62, LAMP - 1.04 - DECK - sill, 24), iron, 0, (LAMP - 1.04 + DECK + sill) / 2);
  const RIBS = 36;
  const barrel = Array.from({ length: RIBS + 1 }, (_, i) => new Vector2(0.5 + 0.38 * Math.sin((Math.PI * i) / RIBS) ** 0.7 + 0.035 * (i % 2), -1 + (2 * i) / RIBS));
  part(optic, new LatheGeometry(barrel, 40), new MeshStandardMaterial({
    color: PALETTE.lamp, emissive: PALETTE.lamp, emissiveIntensity: 0.8, roughness: 0.15, transparent: true, opacity: 0.78, fog: false,
  })).renderOrder = 1;
  part(optic, new SphereGeometry(0.2, 16, 12), new MeshBasicMaterial({ color: PALETTE.flame, fog: false }));
  for (const end of [-1, 1]) {
    part(optic, new CylinderGeometry(0.56, 0.56, 0.08, 32), brass, 0, end * 1.02);
    for (const r of [0.16, 0.3, 0.44]) part(optic, new TorusGeometry(r, 0.025, 6, 32).rotateY(Math.PI / 2), brass, end * 0.93);
  }

  // The light: two beams, back to back, thinning with distance and soft at their edges like light in haze.
  const BEAM = 150;  // length
  const NEAR = 0.45; // radius at the lamp
  const FAR = 9;     // radius at the far end
  const cone = new CylinderGeometry(NEAR, FAR, BEAM, 48, 1, true).translate(0, -BEAM / 2, 0).rotateZ(Math.PI / 2); // narrow end at the lamp, pointing along +X
  const light = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec3 vAt;    // position in the beam's own frame: x runs along it, from the lamp
      varying vec3 vEye;   // the eye, in the same frame
      void main() {
        vAt = position;
        vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vAt;
      varying vec3 vEye;
      void main() {
        float along = vAt.x / ${f(BEAM)};
        vec3 outward = normalize(vec3(${f(-(FAR - NEAR) / BEAM)}, normalize(vAt.yz)));   // which way the cone's surface faces here
        float through = abs(dot(outward, normalize(vEye - vAt)));                // 1 looking through the middle of the beam, 0 along its edge
        float strength = pow(through, 1.5) * pow(1.0 - along, 2.2) * smoothstep(0.0, 0.02, along);
        gl_FragColor = vec4(${rgb(PALETTE.lamp)}, 0.24 * strength);
        #include <colorspace_fragment>
      }
    `,
  });
  for (const turn of [0, Math.PI]) {
    const beam = new Mesh(cone, light);
    beam.rotation.y = turn;
    beam.renderOrder = 3;
    optic.add(beam);
  }

  // Lamplight where it falls outside: on the deck round the lantern, and on the grass in front of the open door.
  const pool = (parent, geometry, stops, strength, y, z = 0) => {
    const mesh = new Mesh(geometry.rotateX(-Math.PI / 2), new MeshBasicMaterial({
      map: glowTexture(stops), color: PALETTE.lamp, blending: AdditiveBlending, transparent: true, opacity: strength, depthWrite: false, fog: false,
    }));
    mesh.position.set(0, y, z);
    parent.add(mesh);
  };
  pool(group, new CircleGeometry(GALLERY - 0.15, 48), [[0, 1], [radius / GALLERY, 1], [1, 0.08]], 0.3, DECK + 0.02);
  pool(porch, new PlaneGeometry(5, 7), [[0, 1], [0.45, 0.35], [1, 0]], 0.4, 0.05, ledge + 3.4);

  // The glare of the lamp: small while the beams point elsewhere, so the lens shows through it.
  const glow = new Sprite(new SpriteMaterial({
    map: glowTexture([[0, 1], [0.1, 0.7], [0.3, 0.2], [0.6, 0.05], [1, 0]]),
    color: PALETTE.lamp, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  glow.position.y = LAMP;
  glow.renderOrder = 4;
  const tipGlow = new Sprite(glow.material.clone());
  tipGlow.position.y = TIP;
  tipGlow.scale.setScalar(1.6);
  tipGlow.renderOrder = 4;
  group.add(glow, tipGlow);

  const lamp = new Vector3(site.x, site.y + LAMP, site.z);
  const toEye = new Vector3();
  /**
   * One turn every 12 seconds, so a beam comes round every 6. The glare flares as a beam passes the viewer.
   * Returns how many beams have passed the viewer by now.
   */
  const sweep = (seconds, camera) => {
    const turn = (seconds * TAU) / 12;
    optic.rotation.y = turn;
    toEye.subVectors(camera.position, lamp).setY(0).normalize();
    const flare = Math.abs(Math.cos(turn) * toEye.x - Math.sin(turn) * toEye.z) ** 60;
    glow.scale.setScalar(5 + 20 * flare);
    glow.material.opacity = 0.35 + 0.65 * flare;
    return Math.floor((turn - Math.atan2(-toEye.z, toEye.x)) / Math.PI); // a beam points at the viewer when the turn is that bearing, or half a turn on
  };

  // The parts the page lays a control over: where each is, and how big (metres).
  const spots = {
    light: { at: lamp, radius: Math.hypot(LANTERN.radius, LANTERN.glass / 2) },
    pole: { at: new Vector3(site.x, site.y + TIP, site.z), radius: 0.3 },
    binoculars: { at: new Vector3(site.x + LOOKOUT.reach * Math.sin(rad(LOOKOUT.bearing)), site.y + DECK + EYE * SCALE, site.z + LOOKOUT.reach * Math.cos(rad(LOOKOUT.bearing))), radius: 0.9 },
    hailer: { at: new Vector3(site.x + (neck + HAILER.out) * Math.sin(rad(HAILER.bearing)), site.y + ROOM_FLOOR + HAILER.height + 0.1, site.z + (neck + HAILER.out) * Math.cos(rad(HAILER.bearing))), radius: HAILER.radius },
    room: { at: new Vector3(site.x, site.y + ROOM_FLOOR + 0.6, site.z), radius: 2 }, // low, because the glass the viewer sees is the near side of the room, which from above is lower than its middle
  };
  return { group, sweep, spots };
}
