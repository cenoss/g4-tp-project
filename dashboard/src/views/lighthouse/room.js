import {
  BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, LatheGeometry, MeshBasicMaterial, PlaneGeometry,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2,
} from 'three';
import { PALETTE, lit } from './atmosphere.js';
import { instances, mesh } from './build.js';

const rad = (deg) => (deg * Math.PI) / 180;

/** The hailer horn, outside the room under its glass: on what bearing, how high above the room's floor, how far out its middle stands from the wall, and the radius of a ball round it (metres). */
export const HAILER = { bearing: 150, height: 0.3, out: 1.3, radius: 1.1 };

/** A box `[wide, tall, deep]` standing on `bottom`. */
const slab = (parent, [wide, tall, deep], material, x, bottom, z) => mesh(parent, new BoxGeometry(wide, tall, deep), material, x, bottom + tall / 2, z);

/** A tiny repeatable noise, so what is drawn on a screen is the same every time the page loads. */
const noise = (i) => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;

/** What the screens show: a radar scope, a chart, a page of text, a signal trace. Each is drawn once, on a sheet, and read as light. */
const SCREENS = {
  scope(ctx, w, h) {
    const [x, y] = [w / 2, h / 2];
    ctx.strokeStyle = PALETTE.readout;
    ctx.lineWidth = 1.5;
    for (const r of [24, 48, 72]) { ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 76, y); ctx.lineTo(x + 76, y); ctx.moveTo(x, y - 76); ctx.lineTo(x, y + 76); ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PALETTE.readout;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 72, rad(-70), rad(-20)); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 72 * Math.cos(rad(-20)), y + 72 * Math.sin(rad(-20))); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 2 ? PALETTE.warn : PALETTE.readout2;
      ctx.beginPath(); ctx.arc(x + (noise(i) - 0.5) * 120, y + (noise(i + 9) - 0.5) * 120, 3.5, 0, 2 * Math.PI); ctx.fill();
    }
  },
  chart(ctx, w, h) {
    ctx.strokeStyle = PALETTE.readout2;
    ctx.globalAlpha = 0.25;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(14, (i * h) / 5); ctx.lineTo(w - 14, (i * h) / 5); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const bars = 12;
    for (let i = 0; i < bars; i++) {
      const tall = 20 + 80 * noise(i + 3);
      ctx.fillStyle = i === 8 ? PALETTE.warn : PALETTE.readout2;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(18 + i * 18.5, h - 16 - tall, 12, tall);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = PALETTE.readout;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < bars; i++) ctx.lineTo(24 + i * 18.5, 70 - 38 * Math.sin(i / 2.2) - 6 * noise(i));
    ctx.stroke();
  },
  text(ctx, w) {
    ctx.fillStyle = PALETTE.warn;
    ctx.fillRect(14, 12, w - 28, 12);
    for (let row = 0; row < 9; row++) {
      let x = 14;
      for (let word = 0; word < 5 && x < w - 40; word++) {
        const wide = 14 + 40 * noise(row * 7 + word);
        ctx.fillStyle = row === 4 ? PALETTE.alarm : PALETTE.readout;
        ctx.globalAlpha = word === 0 ? 1 : 0.7;
        ctx.fillRect(x, 36 + row * 13, wide, 6);
        x += wide + 8;
      }
    }
  },
  trace(ctx, w, h) {
    ctx.strokeStyle = PALETTE.readout2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const swing = Math.sin(x / 7) * 26 * Math.sin(x / 41) ** 2 + (noise(x) - 0.5) * 8;
      ctx[x ? 'lineTo' : 'moveTo'](x, h * 0.4 + swing);
    }
    ctx.stroke();
    ctx.fillStyle = PALETTE.readout;
    for (let i = 0; i < 24; i++) ctx.fillRect(10 + i * 10, h - 14 - 36 * noise(i + 20) ** 2, 6, 36 * noise(i + 20) ** 2);
  },
};

function screenMaterial(draw) {
  const [w, h] = [256, 160];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PALETTE.screenInk;
  ctx.fillRect(0, 0, w, h);
  draw(ctx, w, h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshBasicMaterial({ map, fog: false, toneMapped: false }); // a screen is a light: nothing in the scene dims it
}

/**
 * A large loudhailer: a driver, and a horn flaring from it like a trumpet's bell, on a bracket that bolts to the wall.
 * It points along +Z, away from the wall, and up a little. `white`, `iron` and `brass` are the tower's own materials.
 */
function createHailer({ white, iron, brass }) {
  const hailer = new Group();
  const [LENGTH, THROAT, MOUTH] = [1.4, 0.09, 0.7];
  const flare = Math.log(MOUTH / THROAT) / LENGTH; // the bell widens by a constant factor per metre
  const profile = (inset) => Array.from({ length: 25 }, (_, i) => new Vector2(THROAT * Math.exp((flare * LENGTH * i) / 24) - inset, (LENGTH * i) / 24));
  const along = (geometry) => geometry.rotateX(Math.PI / 2); // a cylinder lies along Z

  mesh(hailer, new BoxGeometry(0.46, 0.34, 0.04), iron, 0, 0, 0.02); // the plate on the wall
  mesh(hailer, new BoxGeometry(0.1, 0.1, 0.5), iron, 0, 0, 0.27);
  const inside = iron.clone(); // not the tower's own: it is seen from within
  inside.side = BackSide;
  const aimed = new Group(); // pivots at the bracket's end
  aimed.position.z = 0.4;
  aimed.rotation.x = -0.22;
  hailer.add(aimed);
  mesh(aimed, along(new CylinderGeometry(0.18, 0.2, 0.4, 20)), iron, 0, 0, 0.2);
  mesh(aimed, new SphereGeometry(0.2, 16, 10), iron, 0, 0, 0);
  mesh(aimed, new TorusGeometry(0.2, 0.03, 8, 24), brass, 0, 0, 0.2);                                  // the clamp
  mesh(aimed, along(new LatheGeometry(profile(0), 40)), white, 0, 0, 0.4);                                 // the horn...
  mesh(aimed, along(new LatheGeometry(profile(0.012), 40)), inside, 0, 0, 0.4);                            // ...and its dark inside
  mesh(aimed, new TorusGeometry(MOUTH, 0.03, 8, 48), brass, 0, 0, 0.4 + LENGTH);                           // the rim
  mesh(aimed, new TorusGeometry(0.12, 0.03, 8, 24), brass, 0, 0, 0.44);
  hailer.traverse((part) => { part.castShadow = true; });
  return hailer;
}

/**
 * The control room: the lantern's watch room, a glazed ring between the top of the shaft and the gallery's
 * deck. A low wall, then glass all the way round behind glazing bars, and inside, lit by lamp and by screens: two desks
 * at the window, each with two monitors, a keyboard, a chair and the radio on it, and a rack of
 * communications gear on the flank, its feed running up to the roof. It looks out of the main window, towards
 * the viewer, along `facing` (a bearing, degrees). Outside, a hailer horn is bolted to the wall under the glass
 * (HAILER). The room's floor is at the group's origin.
 * `glass`, `iron`, `blue`, `white` and `brass` are the tower's own materials.
 */
export function createControlRoom({ radius, tall, parapet, cornice, facing, glass, iron, blue, white, brass }) {
  const room = new Group();
  const pane = tall - parapet - cornice;
  // Dim, so the screens are the brightest things in the room and the furniture keeps its own colours.
  const desk = lit(PALETTE.desk, 0.1);
  const top = lit(PALETTE.deskTop, 0.18);
  const dark = lit(PALETTE.iron, 0.14);
  const seat = lit(PALETTE.band, 0.2);
  const metal = lit(PALETTE.deskTop, 0.14);
  const floor = lit(PALETTE.iron, 0.14);
  const light = (color) => new MeshBasicMaterial({ color, fog: false, toneMapped: false });
  const [scope, chart, text, trace] = ['scope', 'chart', 'text', 'trace'].map((name) => screenMaterial(SCREENS[name]));
  const readout = light(PALETTE.warn);

  // The shell: floor, wall (blue outside, plaster in), glass, glazing bars, and the cornice the gallery stands on.
  const inner = lit(PALETTE.plaster, 0.42);
  inner.side = BackSide;
  mesh(room, new CircleGeometry(radius - 0.05, 48).rotateX(-Math.PI / 2), floor, 0, 0.02);
  mesh(room, new CylinderGeometry(radius, radius, parapet, 48, 1, true), blue, 0, parapet / 2).castShadow = true;
  mesh(room, new CylinderGeometry(radius - 0.02, radius - 0.02, parapet, 48, 1, true), inner, 0, parapet / 2);
  mesh(room, new CylinderGeometry(radius, radius, pane, 48, 1, true), glass, 0, parapet + pane / 2).renderOrder = 2;
  const bar = new BoxGeometry(0.09, pane, 0.12);
  instances(room, 16, bar, iron, (spot, i) => {
    const a = (i / 16) * 2 * Math.PI;
    spot.position.set(radius * Math.sin(a), parapet + pane / 2, radius * Math.cos(a));
    spot.rotation.y = a;
  });
  for (const y of [parapet, parapet + pane / 2]) mesh(room, new TorusGeometry(radius, 0.03, 6, 96).rotateX(Math.PI / 2), iron, 0, y);
  mesh(room, new CylinderGeometry(radius + 0.04, radius, cornice, 48), iron, 0, tall - cornice / 2).castShadow = true;

  const hailer = createHailer({ white, iron, brass });
  hailer.position.set(radius * Math.sin(rad(HAILER.bearing)), HAILER.height, radius * Math.cos(rad(HAILER.bearing)));
  hailer.rotation.y = rad(HAILER.bearing);
  room.add(hailer);

  // Everything inside is set out from the window: +Z runs out through it, towards the viewer.
  const inside = new Group();
  inside.position.y = 0.02;
  inside.rotation.y = rad(facing);
  room.add(inside);
  const at = (parent, degrees, from) => {
    const spot = new Group();
    spot.position.set(from * Math.sin(rad(degrees)), 0, from * Math.cos(rad(degrees)));
    parent.add(spot);
    return spot;
  };

  /** A desk with a chair at its window side, turned so the screens face the window and the operator sits with their back to it. */
  const station = (degrees, screens, extra) => {
    const bay = at(inside, degrees, 1.35);
    bay.rotation.y = rad(degrees);
    slab(bay, [1.4, 0.05, 0.62], top, 0, 0.7, 0);
    for (const side of [-1, 1]) slab(bay, [0.34, 0.7, 0.58], desk, side * 0.52, 0, 0);
    slab(bay, [0.7, 0.62, 0.02], dark, 0, 0.05, -0.28);
    slab(bay, [0.2, 0.44, 0.46], metal, 0, 0.05, -0.02);                                  // the computer, under the desk
    mesh(bay, new BoxGeometry(0.03, 0.03, 0.01), light(PALETTE.readout), 0, 0.38, 0.215); // its power light
    screens.forEach((material, i) => {
      const side = i ? 1 : -1;
      const monitor = new Group();
      monitor.position.set(side * 0.26, 0.75, -0.14);
      monitor.rotation.y = side * 0.14; // turned in a little, to the chair
      bay.add(monitor);
      slab(monitor, [0.13, 0.02, 0.1], dark, 0, 0, 0);
      slab(monitor, [0.03, 0.14, 0.03], dark, 0, 0.02, 0);
      slab(monitor, [0.5, 0.33, 0.03], dark, 0, 0.14, 0);
      mesh(monitor, new PlaneGeometry(0.46, 0.288), material, 0, 0.305, 0.0165);
    });
    slab(bay, [0.4, 0.015, 0.14], metal, 0, 0.75, 0.16);                                  // keyboard
    slab(bay, [0.06, 0.02, 0.1], metal, 0.3, 0.75, 0.17);                                 // mouse
    // The radio: a display, two knobs, and a whip aerial.
    const radio = at(bay, 0, 0);
    radio.position.set(0.55, 0.75, 0.05);
    slab(radio, [0.24, 0.1, 0.2], metal, 0, 0, 0);
    mesh(radio, new PlaneGeometry(0.13, 0.04), readout, 0, 0.06, 0.1005);
    for (const side of [-1, 1]) mesh(radio, new CylinderGeometry(0.016, 0.016, 0.02, 10).rotateX(Math.PI / 2), dark, side * 0.085, 0.03, 0.11);
    const aerial = mesh(radio, new CylinderGeometry(0.004, 0.004, 0.55, 5), dark, 0.09, 0.37, -0.07);
    aerial.rotation.z = -0.06;
    extra(bay);
    const chair = at(bay, 0, 0);
    chair.position.z = 0.68;
    mesh(chair, new CylinderGeometry(0.26, 0.26, 0.04, 16), dark, 0, 0.03);
    mesh(chair, new CylinderGeometry(0.035, 0.035, 0.4, 8), dark, 0, 0.23);
    slab(chair, [0.5, 0.07, 0.48], seat, 0, 0.42, 0);
    slab(chair, [0.46, 0.5, 0.06], seat, 0, 0.5, 0.24);
  };
  station(-40, [scope, chart], (bay) => { // a gooseneck microphone
    mesh(bay, new CylinderGeometry(0.045, 0.05, 0.025, 12), dark, -0.55, 0.7625, 0.1);
    mesh(bay, new CylinderGeometry(0.006, 0.006, 0.3, 6), dark, -0.55, 0.925, 0.1);
    mesh(bay, new SphereGeometry(0.03, 10, 8), dark, -0.55, 1.085, 0.1);
  });
  station(40, [text, trace], (bay) => { // a headset, and a speaker
    const headset = at(bay, 0, 0);
    headset.position.set(-0.52, 0.78, 0.12);
    mesh(headset, new TorusGeometry(0.075, 0.009, 6, 18, Math.PI), dark, 0, 0.0);
    for (const side of [-1, 1]) mesh(headset, new CylinderGeometry(0.03, 0.03, 0.026, 10).rotateZ(Math.PI / 2), dark, side * 0.075, 0);
    slab(bay, [0.12, 0.2, 0.1], dark, -0.62, 0.75, -0.12);
    mesh(bay, new CircleGeometry(0.04, 12), metal, -0.62, 0.87, -0.0695);
  });

  // The rack on the flank, turned a little towards the middle of the room: a stack of units, their lights, and a
  // frequency trace on top. A cable runs from it, up the wall, to the aerial on the roof.
  const rack = at(inside, -76, 1.95);
  rack.rotation.y = rad(20);
  slab(rack, [0.64, 1.9, 0.5], dark, 0, 0, 0);
  const unit = new BoxGeometry(0.56, 0.15, 0.04);
  const units = 7;
  instances(rack, units, unit, desk, (spot, i) => spot.position.set(0, 0.16 + i * 0.19, 0.27));
  mesh(rack, new PlaneGeometry(0.5, 0.28), trace, 0, 1.6, 0.2905);
  const LEDS = [PALETTE.readout, PALETTE.readout, PALETTE.readout, PALETTE.warn, PALETTE.alarm];
  const leds = instances(rack, units * 4, new BoxGeometry(0.025, 0.025, 0.01), light('#ffffff'), (spot, i) => {
    spot.position.set(-0.2 + (i % 4) * 0.06, 0.16 + Math.floor(i / 4) * 0.19, 0.2925);
  });
  leds.castShadow = false;
  for (let i = 0; i < units * 4; i++) leds.setColorAt(i, new Color(LEDS[Math.floor(noise(i + 40) * LEDS.length)]));
  mesh(rack, new CylinderGeometry(0.025, 0.025, tall - 1.9, 6), dark, 0.2, 1.9 + (tall - 1.9) / 2, -0.1);

  return room;
}
