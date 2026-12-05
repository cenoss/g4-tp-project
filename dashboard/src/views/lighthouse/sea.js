import { BufferAttribute, BufferGeometry, Mesh, Points, ShaderMaterial, Vector3 } from 'three';
import { HAZE, MOON, PALETTE, SKY_GLSL, f, rgb, vec3 } from './atmosphere.js';
import { trim } from './sight.js';

const TAU = Math.PI * 2;
const GRAVITY = 9.81;
const rad = (deg) => (deg * Math.PI) / 180;
const vec2 = (x, y) => `vec2(${f(x)}, ${f(y)})`;

/**
 * The island's waterline, shared by the rock and by everything the water does around it: how far the shore
 * lies from the island's middle on each bearing. A circle of `mean` metres, pushed in and out by a few
 * lobes: [how many round the island, metres, where the first one starts in degrees].
 * Bearings run from straight out to sea (+Z) round towards +X. Mean sea level is y = 0.
 */
const SHORE = { mean: 84, lobes: [[2, 12, -90], [3, 7, 30], [5, 4.5, 140], [9, 2, 20], [14, 1, 75]] };
const SHORE_FARTHEST = SHORE.lobes.reduce((r, [, metres]) => r + metres, SHORE.mean);
export const shoreRadius = (a) => SHORE.lobes.reduce((r, [n, metres, start]) => r + metres * Math.sin(n * a + rad(start)), SHORE.mean);
const shoreSlope = (a) => SHORE.lobes.reduce((s, [n, metres, start]) => s + n * metres * Math.cos(n * a + rad(start)), 0); // metres per radian
const lobes = (wave, weight) => SHORE.lobes.map(([n, metres, start]) => `${f(weight(n) * metres)} * ${wave}(${f(n)} * a + ${f(rad(start))})`).join(' + ');

/** Which way the shore faces on bearing `a`: a unit [x, z]. */
function shoreFacing(a) {
  const lean = shoreSlope(a) / shoreRadius(a);
  const x = Math.sin(a) - lean * Math.cos(a);
  const z = Math.cos(a) + lean * Math.sin(a);
  const length = Math.hypot(x, z);
  return [x / length, z / length];
}

/** The swell: the waves that break on the rocks. It runs in from the open sea, a little from the +X side. */
const SWELL = { dir: [-0.3, -0.954], length: 55, height: 4.6 };
const SWELL_K = TAU / SWELL.length;
const SWELL_W = Math.sqrt(GRAVITY * SWELL_K); // in deep water a wave's length fixes its speed

// Smaller waves crossing the swell so the surface never quite repeats: [length m, heading off the swell in degrees, amplitude m].
const CHOP = [[26, 28, 0.55], [15, -35, 0.3], [9, 62, 0.15]];
// Finer still: too small for the mesh to carry, so they only steer the shading.
const RIPPLES = [[5.5, -70, 0.03], [3.4, 40, 0.02], [2.1, 115, 0.012]];
const swellHeading = Math.atan2(SWELL.dir[1], SWELL.dir[0]);
const waves = (list) => list.map(([length, turn, amp]) => {
  const k = TAU / length;
  const a = swellHeading + rad(turn);
  return `y += ${f(amp)} * sin(dot(p, ${vec2(k * Math.cos(a), k * Math.sin(a))}) - ${f(Math.sqrt(GRAVITY * k))} * uTime);`;
}).join('\n    ');

/**
 * One description of the sea, included by everything that has to agree with it: the water's shape and
 * shading, the spray thrown up where a crest strikes, and the wet rock of the shore.
 */
export const SEA_GLSL = /* glsl */`
  uniform float uTime;

  const vec2 SWELL_DIR = ${vec2(...SWELL.dir)};
  const float SWELL_H = ${f(SWELL.height)};
  const float SWELL_T = ${f(TAU / SWELL_W)};   // seconds between crests
  const float SHORE_MEAN = ${f(SHORE.mean)};

  float hash11(float n) { n = fract(n * 0.1031); n *= n + 33.33; n *= n + n; return fract(n); }
  float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 u = fract(p);
    u = u * u * (3.0 - 2.0 * u);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) { return (valueNoise(p) + 0.5 * valueNoise(p * 2.03 + 17.0) + 0.25 * valueNoise(p * 4.1 + 43.0)) / 1.75; }

  float shoreRadius(float a) { return SHORE_MEAN + ${lobes('sin', () => 1)}; }
  float shoreSlope(float a) { return ${lobes('cos', (n) => n)}; }

  // Distance from a point on the sea (XZ) to the island's waterline, and which way the shore faces there: (distance, facing.x, facing.z).
  vec3 coast(vec2 p) {
    float r = max(length(p), 0.001);
    vec2 spoke = p / r;
    if (r > ${f(SHORE_FARTHEST + 90)}) return vec3(r - SHORE_MEAN, spoke);   // far out only the swell matters: skip the shore's detail
    float a = atan(p.x, p.y);
    vec2 uphill = spoke - (shoreSlope(a) / r) * vec2(spoke.y, -spoke.x);     // the way the distance grows fastest
    float steep = length(uphill);
    return vec3((r - shoreRadius(a)) / steep, uphill / steep);
  }

  // How squarely a shore meets the swell: 1 head-on, 0 side-on or turned away.
  float exposure(vec2 facing) { return max(-dot(facing, SWELL_DIR), 0.0); }

  // How far a point lies in the lee of the island: 0 on the open sea, 1 in the calm behind it.
  float shelter(vec2 p) {
    float behind = dot(p, SWELL_DIR);
    float aside = abs(SWELL_DIR.x * p.y - SWELL_DIR.y * p.x);
    return smoothstep(-10.0, 45.0, behind) * (1.0 - smoothstep(35.0, 80.0, aside));
  }

  // The swell counted in waves: the whole part names one wave for its whole life, the fraction is where a
  // point sits in it (0.5 = the crest). Each wave has its own size, so every so often a big one comes in.
  float swellPhase(vec2 p) { return (${f(SWELL_W)} * uTime - ${f(SWELL_K)} * dot(SWELL_DIR, p)) / ${f(TAU)}; }
  float waveSize(float phase) { return 0.6 + 0.4 * hash11(floor(phase)); }

  // Height of the sea at p. Crests are narrower than troughs, and against a shore that faces the swell
  // they pile up to nearly twice their height, which is where they break. The surface carries on under
  // the rock, where it is never seen.
  float seaHeight(vec2 p) {
    vec3 shore = coast(p);
    float phase = swellPhase(p);
    float crest = pow(max(0.5 - 0.5 * cos(${f(TAU)} * phase), 0.0), 1.6);
    float pileUp = 1.0 + 0.9 * exposure(shore.yz) * exp(-max(shore.x, 0.0) / 5.0);
    float y = SWELL_H * (waveSize(phase) * crest * pileUp - 0.33);
    ${waves(CHOP)}
    return y * (1.0 - 0.8 * shelter(p));
  }
`;

const HAZE_GLSL = `smoothstep(${f(HAZE.near)}, ${f(HAZE.far)}, depth)`;

/**
 * The sea, as far as it is in `sight`: rings that follow the waterline, closely spaced where the waves
 * meet the rocks and wider towards the rim, which lies out where haze has already taken over. The
 * innermost rings lie under the rock, so the water can rise and fall against it without showing an edge.
 */
function seaGeometry(sight) {
  const SPOKES = 512;
  const offsets = []; // metres out from the waterline
  for (let d = -14; d < HAZE.far + 100; d += Math.max(0.75, 0.75 * ((d + 20) / 55) ** 1.3)) offsets.push(d);

  const position = new Float32Array(offsets.length * SPOKES * 3);
  offsets.forEach((d, ring) => {
    for (let s = 0; s < SPOKES; s++) {
      const a = (s / SPOKES) * TAU;
      const r = shoreRadius(a) + d;
      position.set([r * Math.sin(a), 0, r * Math.cos(a)], (ring * SPOKES + s) * 3);
    }
  });
  const index = [];
  for (let ring = 0; ring < offsets.length - 1; ring++) {
    for (let s = 0; s < SPOKES; s++) {
      const a = ring * SPOKES + s;
      const b = ring * SPOKES + ((s + 1) % SPOKES);
      index.push(a, a + SPOKES, b, b, a + SPOKES, b + SPOKES);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setIndex(index);
  return trim(geometry, sight, 30); // the widest rings are some 20 m apart, and the swell lifts the surface a few more
}

/** The water. `time` is the shared `{ value: seconds }` uniform; `sight` tells what is in view. */
export function createWater(time, sight) {
  const water = new Mesh(seaGeometry(sight), new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      varying float vDepth;
      ${SEA_GLSL}
      void main() {
        // The mesh sits at the origin, so its coordinates are the world's.
        vWorld = vec3(position.x, seaHeight(position.xz), position.z);
        vec4 view = viewMatrix * vec4(vWorld, 1.0);
        vDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vWorld;
      varying float vDepth;
      ${SEA_GLSL}
      ${SKY_GLSL}

      float ripples(vec2 p) {
        float y = 0.0;
        ${waves(RIPPLES)}
        // ...and more that follow no pattern, which matter most: seen from above, regular ripples would glint in a grid
        y += 0.16 * valueNoise(0.45 * p + uTime * vec2(0.3, -0.2)) + 0.09 * valueNoise(1.1 * p - uTime * vec2(0.25, 0.4)) + 0.04 * valueNoise(2.6 * p + uTime * vec2(-0.2, 0.3));
        return y;
      }

      void main() {
        vec2 p = vWorld.xz;
        float depth = vDepth;

        // The surface normal, from the same height function that shaped the mesh, plus the ripples.
        // Ripples melt away with distance instead of shimmering.
        const float E = 0.2;
        float fine = 1.0 - smoothstep(140.0, 600.0, depth);
        float h = seaHeight(p);
        float r = ripples(p);
        vec3 swell = vec3(h - seaHeight(p + vec2(E, 0.0)), E, h - seaHeight(p + vec2(0.0, E)));
        vec3 rippled = fine * vec3(r - ripples(p + vec2(E, 0.0)), 0.0, r - ripples(p + vec2(0.0, E)));
        vec3 normal = normalize(swell + rippled);

        // Where this water is in the life of the wave that last broke on the nearest shore.
        vec3 shore = coast(p);
        float away = max(shore.x, 0.0);
        float open = exposure(shore.yz);
        float phase = swellPhase(p);
        float struck = waveSize(phase - 0.5) * open * (1.0 - fract(phase - 0.5));   // strong just after a crest hit here, gone by the next

        // Water is dark where you look down into it and a mirror of the sky where you look along it.
        // Where a wave has just broken on the rocks it is full of air, and paler.
        vec3 toEye = normalize(cameraPosition - vWorld);
        float mirror = 0.02 + 0.98 * pow(1.0 - max(dot(normal, toEye), 0.0), 5.0);
        vec3 body = mix(${rgb(PALETTE.seaDeep)}, ${rgb(PALETTE.seaLit)}, 0.35 * smoothstep(-0.8, 5.0, vWorld.y));
        body = mix(body, ${rgb(PALETTE.seaChurned)}, 0.7 * open * exp(-away / 11.0) * (0.3 + 0.7 * struck));
        vec3 color = mix(body, skyColor(reflect(-toEye, normal)), mirror);

        // The moon's glint. It follows the ripples more than the swell, so it lays a path of small sparkles
        // on the sea instead of lighting whole wave faces.
        const vec3 MOON = ${vec3(...new Vector3(...MOON).normalize())};
        vec3 facet = normalize(swell * vec3(0.3, 1.0, 0.3) + rippled);
        color += ${rgb(PALETTE.moon)} * 0.5 * pow(max(dot(facet, normalize(MOON + toEye)), 0.0), 500.0);

        // Foam. First how much of it there is: over the rocks and against them (solid as a wave breaks,
        // thinning to scraps before the next, and never ending at a clean line), in the water each wave
        // churns up there, and on and behind the biggest crests out at sea.
        float patches = fbm(0.1 * p + uTime * vec2(-0.16, -0.12));
        float off = max(shore.x + 3.0 * (patches - 0.5), 0.0);
        float band = (0.4 + 0.6 * max(struck, 0.35 * open)) * (1.0 - smoothstep(0.0, 1.5 + 7.0 * struck, off));
        float churn = open * exp(-away / 15.0) * (0.35 + 0.65 * struck) * (0.5 + patches);
        float within = fract(phase);
        float crest = pow(max(0.5 - 0.5 * cos(${f(TAU)} * phase), 0.0), 1.6);
        float trail = smoothstep(0.5, 0.54, within) * (1.0 - smoothstep(0.54, 0.95, within));   // what a broken crest leaves behind it
        float cap = max(smoothstep(0.8, 1.0, crest), 0.6 * trail) * smoothstep(0.75, 1.0, waveSize(phase)) * smoothstep(0.4, 0.62, patches) * (1.0 - shelter(p));
        float amount = clamp(max(band, max(churn, 0.75 * cap)), 0.0, 1.0);
        // Then its texture: solid where there is a lot, breaking into veins and lace as it thins.
        float lace = 0.6 * (1.0 - abs(2.0 * valueNoise(0.5 * p + uTime * vec2(0.1, -0.16)) - 1.0)) + 0.4 * valueNoise(1.7 * p - uTime * vec2(0.14, 0.1));
        float foam = smoothstep(1.0 - amount, 1.25 - amount, lace) * smoothstep(0.0, 0.12, amount);
        color = mix(color, ${rgb(PALETTE.foam)} * (0.5 + 0.5 * max(dot(normal, MOON), 0.0)), foam);

        gl_FragColor = vec4(mix(color, ${rgb(PALETTE.haze)}, ${HAZE_GLSL}), 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  water.frustumCulled = false;
  return water;
}

/** Droplets start among the rocks along every shore that faces the swell, most thickly where it faces it squarely. */
function sprayGeometry() {
  const COUNT = 26000;
  const position = new Float32Array(COUNT * 3);
  const shore = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT * 4).map(Math.random);
  for (let i = 0; i < COUNT; i++) {
    let a;
    let facing;
    do {
      a = Math.random() * TAU;
      facing = shoreFacing(a);
    } while (-(facing[0] * SWELL.dir[0] + facing[1] * SWELL.dir[1]) < Math.random());
    const r = shoreRadius(a) + 3 - 7.5 * Math.random(); // from just off the rocks in to the cliff's foot
    position.set([r * Math.sin(a), 0, r * Math.cos(a)], i * 3);
    shore.set([facing[0], facing[1], SHORE.mean * a], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('aShore', new BufferAttribute(shore, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
  return geometry;
}

/**
 * Spray. Every droplet's whole flight is worked out from the time alone: it leaves the rocks when a crest
 * arrives there, rises, is carried in against the cliff by the wind and falls. Nothing is simulated per frame.
 * Set `material.uniforms.uPixels` to the pixels one metre covers at a distance of one metre.
 */
export function createSpray(time) {
  const spray = new Points(sprayGeometry(), new ShaderMaterial({
    uniforms: { uTime: time, uPixels: { value: 1000 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec3 aShore;  // which way the shore faces where this droplet starts (x, z), and how far round the island that is
      attribute vec4 aSeed;   // four random numbers
      uniform float uPixels;
      varying float vAlpha;
      varying float vHaze;
      ${SEA_GLSL}

      void main() {
        vec2 from = position.xz;
        vec2 facing = aShore.xy;
        float wave = swellPhase(from) - 0.5;                    // whole part: the last crest to strike here
        float age = fract(wave) * SWELL_T - 0.5 * aSeed.x;      // seconds since it did; a burst takes a moment to leave

        // How hard that crest hit this stretch of shore: its size, how squarely it met the shore, and some unevenness along it.
        float id = floor(wave);
        float force = waveSize(wave) * exposure(facing) * (0.62 + 0.38 * sin(0.3 * aShore.z + 2.4 * id) * sin(0.11 * aShore.z + 5.1 * id + 1.3));

        // Thrown up and a little out to sea, then gravity and the wind behind the swell take over.
        float up = (9.0 + 17.0 * aSeed.y) * sqrt(force);
        float life = 0.7 + 0.15 * up;
        float t = age / life;
        vec2 off = facing * (1.0 + 3.0 * aSeed.z) + vec2(-facing.y, facing.x) * (aSeed.w - 0.5) * 5.0;
        vec3 velocity = vec3(off.x, up, off.y);
        vec3 push = vec3(SWELL_DIR.x, 0.0, SWELL_DIR.y) * (2.0 + 5.0 * aSeed.x) + vec3(0.0, -9.81, 0.0);
        float crestTop = SWELL_H * (waveSize(wave) * (1.0 + 0.9 * exposure(facing)) - 0.33);
        vec3 at = vec3(from.x, 0.6 * crestTop, from.y) + velocity * age + 0.5 * push * age * age;

        float alive = step(0.0, age) * step(t, 1.0) * step(0.1, force) * step(seaHeight(at.xz) - 0.5, at.y);
        vAlpha = alive * smoothstep(0.0, 0.05, t) * (1.0 - t) * (1.0 - t) * (0.35 + 0.65 * force) * (1.0 - 0.6 * aSeed.w);
        vec4 view = viewMatrix * vec4(at, 1.0);
        float depth = -view.z;
        vHaze = ${HAZE_GLSL};
        gl_Position = alive > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = (0.4 + 3.2 * aSeed.w * aSeed.w * aSeed.w) * (1.0 + 2.0 * t) * uPixels / depth;   // mostly fine droplets, a few broad puffs; all widen as they thin
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      varying float vHaze;
      void main() {
        float soft = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(mix(${rgb(PALETTE.foam)} * 0.95, ${rgb(PALETTE.haze)}, vHaze), 0.85 * soft * soft * vAlpha);
        #include <colorspace_fragment>
      }
    `,
  }));
  spray.frustumCulled = false;
  return spray;
}
