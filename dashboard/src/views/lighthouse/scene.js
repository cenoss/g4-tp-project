import { DirectionalLight, Fog, HemisphereLight, PerspectiveCamera, Scene, Vector2, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HAZE, MOON, PALETTE } from './atmosphere.js';
import { SITE, createIsland } from './island.js';
import { createSpray, createWater } from './sea.js';
import { createSight } from './sight.js';
import { createLighthouse } from './tower.js';

const rad = (deg) => (deg * Math.PI) / 180;

const deg = (r) => (r * 180) / Math.PI;

// The view is one place to stand: in the air off the cliff top, a little above the lantern and close
// enough that the tower fills the window from top to foot, looking down past it along the coast, with the
// cliff's edge and the surf at its foot on the seaward side. The camera circles the tower at a fixed
// distance, aimed at a point `above` its foot: high enough that the rod on the roof stays in the window,
// tip and all, however the view is turned. Near enough, and at a wide enough angle, that the lantern
// looms and the foot falls away: a building in front of you, not a model on a table.
// Bearings run from straight out to sea (+Z) round towards +X; tilt is down from overhead.
const VIEW = { fov: 50, distance: 50, bearing: 76, tilt: 44, above: 15.6, near: 2, far: HAZE.far + 50, widest: 2.4 };
// How far it may swing: a few degrees each way, enough to look round the tower. The view always points
// well below the horizon, so there is no sky in it and the sea is only ever seen out to the haze; the
// water outside this swing is never built (see sight.js). Widen it, and more of the sea is drawn.
const SWING = { left: 64, right: 88, highest: 38, lowest: 50 };
// With motion reduced, the sea is drawn at this one moment (seconds) and only redrawn when the view turns.
// At this one a crest has just broken under the tower, and the beams stand across the opening view, not into it.
const STILL = 465.3;
// Device pixels drawn per CSS pixel. The scene is soft: sharper than SHARPEST costs frames and shows nothing.
// A machine that cannot draw TOO_SLOW frames a second gets fewer pixels, scaled up, down to COARSEST.
const SHARPEST = 1.5;
const COARSEST = 0.6;
const TOO_SLOW = 27;
// While nobody is turning the view the scene is drawn about 30 times a second, whatever the screen can do:
// the swell is slow, and this is most of what the page saves the GPU. No two frames are drawn nearer
// together than IDLE_GAP (ms), which lands on 30 to 37 a second at every common refresh rate. For
// TURNING (ms) after the view last moved, every frame is drawn, so dragging stays smooth.
const IDLE_GAP = 25.5;
const TURNING = 400;

/**
 * Builds the scene inside `container` and keeps it running until `dispose()` is called.
 * `onLook` is called whenever the viewer starts to turn the view. `onSpotMoved(name, x, y, radius)` is called
 * with where each of the tower's spots ('light', the lantern; 'room', the control room; 'hailer', the horn
 * under its glass; 'binoculars', the pair on the gallery; and 'pole', the tip of the rod on its roof) is drawn (px, from the container's top left) before this returns and whenever that changes, so the page
 * can put its own controls on them. `onBeam` is called each time a beam of the light comes round to the
 * viewer: every 6 seconds, and never while motion is reduced. Throws if WebGL is unavailable.
 */
export function createLighthouseScene(container, { onLook, onSpotMoved, onBeam } = {}) {
  const renderer = new WebGLRenderer({ antialias: true });
  let sharpness = Math.min(window.devicePixelRatio, SHARPEST);
  renderer.setPixelRatio(sharpness);
  renderer.setClearColor(PALETTE.haze); // only ever seen past the far end of the sea, where everything is haze already
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves, so the shadows are drawn once
  renderer.shadowMap.needsUpdate = true;
  container.prepend(renderer.domElement);

  const time = { value: 0 }; // seconds; the one clock the sea, the spray and the wet rock all read
  const scene = new Scene();
  scene.fog = new Fog(PALETTE.haze, HAZE.near, HAZE.far);
  const target = new Vector3(SITE.x, SITE.y + VIEW.above, SITE.z);
  const sight = createSight({ ...VIEW, target }, SWING);
  const lighthouse = createLighthouse(SITE);
  const spray = createSpray(time);
  scene.add(createWater(time, sight), createIsland(time), lighthouse.group, spray);

  const moon = new DirectionalLight(PALETTE.moon, 3.6);
  moon.target.position.set(0, 40, 0);
  moon.position.set(...MOON).setLength(330).add(moon.target.position);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.3;
  Object.assign(moon.shadow.camera, { left: -125, right: 125, bottom: -110, top: 110, near: 180, far: 480 }); // the whole island
  moon.shadow.camera.updateProjectionMatrix();
  scene.add(moon, moon.target, new HemisphereLight(PALETTE.skyglow, PALETTE.seaDeep, 1.7));

  const camera = new PerspectiveCamera(VIEW.fov, 1, VIEW.near, VIEW.far);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  camera.position.setFromSphericalCoords(VIEW.distance, rad(VIEW.tilt), rad(VIEW.bearing)).add(controls.target);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.rotateSpeed = 0.25;
  controls.minAzimuthAngle = rad(SWING.left);
  controls.maxAzimuthAngle = rad(SWING.right);
  controls.minPolarAngle = rad(SWING.highest);
  controls.maxPolarAngle = rad(SWING.lowest);

  let beams = null; // how many beams had passed the viewer at the last frame drawn
  const draw = () => {
    const passed = lighthouse.sweep(time.value, camera);
    if (beams !== null && passed > beams) onBeam?.();
    beams = Math.max(beams ?? passed, passed); // turning the view can take the count back one: that beam has been told already
    renderer.render(scene, camera);
  };

  // Where the tower's spots are drawn. They only move when the view turns or the window changes.
  const drawnAt = new Vector3();
  const locate = () => {
    if (!onSpotMoved) return;
    camera.updateMatrixWorld();
    const { clientWidth, clientHeight } = container;
    for (const [name, { at, radius }] of Object.entries(lighthouse.spots)) {
      drawnAt.copy(at).project(camera);
      const drawnRadius = (radius / (at.distanceTo(camera.position) * Math.tan(rad(camera.fov / 2)))) * (clientHeight / 2);
      onSpotMoved(name, ((drawnAt.x + 1) / 2) * clientWidth, ((1 - drawnAt.y) / 2) * clientHeight, drawnRadius);
    }
  };

  const buffer = new Vector2();
  const resize = () => {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(sharpness);
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    // A window wider than the widest the world is built for sees no further to the sides: it loses height instead.
    camera.fov = deg(2 * Math.atan(Math.tan(rad(VIEW.fov / 2)) * Math.min(1, VIEW.widest / camera.aspect)));
    camera.updateProjectionMatrix();
    spray.material.uniforms.uPixels.value = renderer.getDrawingBufferSize(buffer).y / (2 * Math.tan(rad(camera.fov / 2)));
    locate();
    draw(); // resizing clears the canvas; redraw at once rather than flash
  };

  // Frames are counted a second at a time. Two slow seconds running, and the scene is drawn coarser.
  let counted = 0;
  let since = 0;
  let last = 0;
  let slowSeconds = 0;
  const pace = (now) => {
    if (now - last > 1000) {
      counted = 0; // a gap, not a slow frame: the tab was hidden. Start counting again.
      since = now;
    } else if (++counted && now - since >= 1000) {
      const rate = (counted * 1000) / (now - since);
      slowSeconds = rate < TOO_SLOW ? slowSeconds + 1 : 0;
      if (slowSeconds === 2 && sharpness > COARSEST) {
        sharpness = Math.max(COARSEST, sharpness * Math.max(0.6, Math.sqrt(rate / 36))); // the cost goes with the pixel count
        slowSeconds = 0;
        resize();
      }
      counted = 0;
      since = now;
    }
    last = now;
  };

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let started = null;
  if (still) {
    time.value = STILL;
    controls.addEventListener('change', draw);
  } else {
    let drawn = -Infinity;
    let turned = -Infinity;
    let frame = 0;
    controls.enableDamping = true;
    controls.addEventListener('change', () => { turned = frame; });
    renderer.setAnimationLoop((now) => {
      started ??= now;
      frame = now;
      controls.update();
      if (now - turned > TURNING && now - drawn < IDLE_GAP) return;
      drawn = now;
      time.value = (now - started) / 1000;
      pace(now);
      draw();
    });
  }
  controls.addEventListener('change', locate);
  controls.update();
  if (onLook) controls.addEventListener('start', onLook);

  // Arrow keys turn the view too, so it does not depend on a pointer.
  const onKey = (event) => {
    const turn = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!turn) return;
    event.preventDefault();
    controls.rotateLeft(turn[0] * rad(3));
    controls.rotateUp(turn[1] * rad(2));
    onLook?.();
  };
  container.addEventListener('keydown', onKey);

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  return {
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      container.removeEventListener('keydown', onKey);
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        for (const material of [object.material ?? []].flat()) {
          material.map?.dispose();
          material.bumpMap?.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss(); // hand the GPU context back now instead of waiting for garbage collection
      renderer.domElement.remove();
    },
  };
}
