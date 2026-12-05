import { Color, MeshStandardMaterial } from 'three';

/**
 * The hour: just after sunset, when the sky still gives enough light to read the sea by and the lamp is
 * already lit. A cool, dim world with one warm light in it. Every colour in the scene comes from here.
 */
export const PALETTE = {
  zenith: '#070f2a',
  sky: '#1b2f66',
  haze: '#6a80b6', // the horizon, and what distance fades everything into
  skyglow: '#a9b8de', // the light the whole sky still gives
  seaDeep: '#081c36',
  seaLit: '#1a5a78', // water thin enough at a crest for light to come through
  seaChurned: '#3f8f9c', // water full of air, where a wave has just broken on the rocks
  foam: '#e6eeff',
  rock: '#a9654a', // red sandstone: its paler beds...
  rockDark: '#643428', // ...and its darker ones
  weed: '#1a201e', // what grows on the rocks the sea covers
  grass: '#55733f',
  grassDeep: '#344f2e',
  stone: '#7f8aa0', // the tower's plinth
  paint: '#f2f4f8',
  band: '#1e3a8a', // the dashboard's brand blue
  iron: '#111a2e',
  brass: '#b38a3c', // the lens's frame
  plaster: '#cfc3a8', // the tower's inside wall
  glass: '#bcd2ff',
  grime: '#3c3a3e', // what the weather leaves on the paint: dirt run down from above...
  rust: '#8c4e28', // ...rust from the gallery's ironwork...
  damp: '#283a30', // ...and the green that creeps up from the ground
  desk: '#2b3550', // the control room's furniture...
  deskTop: '#9aa8c6', // ...its pale work surfaces and metalwork...
  screenInk: '#04121c', // what its screens are drawn on...
  readout: '#58f0a0', // ...and in: green and cyan for what is well, amber for what is asked, red for what is not
  readout2: '#5cd6ff',
  warn: '#ffb347',
  alarm: '#ff6b5e',
  lamp: '#ffd08a',
  flame: '#fff3d0', // the lamp itself, inside the lens
  moon: '#f3efe9',
};

/** A surface indoors: it glows with the lamplight it stands in, which costs nothing: no light is cast, and no other surface in the scene has one more lamp to reckon with. */
export const lit = (color, glow) => new MeshStandardMaterial({ color, roughness: 0.9, emissive: PALETTE.lamp, emissiveIntensity: glow });

/** Distance haze: nothing nearer than `near` is touched; by `far` only haze is left, which is what hides the edge of the sea. */
export const HAZE = { near: 150, far: 650 };

/** Where the moon stands (a direction, towards it): out over the sea and to one side, so its light rakes across the cliff. */
export const MOON = [-0.7, 0.58, 0.42];

/** GLSL literals. Colours are converted to the renderer's linear working space, as every THREE.Color is. */
export const f = (n) => n.toFixed(4);
export const vec3 = (x, y, z) => `vec3(${f(x)}, ${f(y)}, ${f(z)})`;
export const rgb = (hex) => { const c = new Color(hex); return vec3(c.r, c.g, c.b); };

/** Colour of the sky in a direction. The sky itself is never in view; this is what the sea mirrors. */
export const SKY_GLSL = /* glsl */`
  vec3 skyColor(vec3 dir) {
    float up = max(dir.y, 0.0);
    vec3 low = mix(${rgb(PALETTE.haze)}, ${rgb(PALETTE.sky)}, smoothstep(0.0, 0.16, up));
    return mix(low, ${rgb(PALETTE.zenith)}, smoothstep(0.12, 0.7, up));
  }
`;
