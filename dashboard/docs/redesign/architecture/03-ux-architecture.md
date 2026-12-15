# Architecture page: UX architecture (`#/architecture`)

Input: `00-facts.md`. Structure only; visual style is the UI designer's, every colour a site token.

## 1. Rendering: CSS 3D transforms (recommended)

| | (a) CSS 3D on HTML | (b) three.js / react-three-fiber |
|---|---|---|
| New dependency | none | three (~150 KB gz) + r3f (~40 KB gz) + drei for text |
| Text | real DOM, crisp, site fonts | SDF text needs the font file; CJK fonts are megabytes |
| Accessibility | nodes are `<button>`s; focus, `aria-*`, find-in-page work | opaque canvas; a parallel DOM must be kept in sync |
| Fallback | flat 2D via `@supports not (transform-style: preserve-3d)` | a WebGL-lost fallback, in practice the CSS version anyway |
| Mobile | compositor-only transforms | WebGL context, battery, iOS memory limits |
| Team upkeep | same pattern as `charts/Orbit.jsx` | new model: scene graph, cameras, raycasting |

**Decision: (a).** The map is a tilted board with upright cards (2.5D), not free-flying geometry; CSS gives real perspective, depth sorting and drag-to-rotate with no new bytes and meets the bilingual, keyboard and screen-reader rules for free. Ship it as a lazy chunk (`lazy(() => import('./views/Architecture.jsx'))`, ≤ 30 KB gz with its icons), with a `<Suspense>` + `<State kind="loading">` around `<View />` in `App.jsx`.

## 2. Data model: one source of truth

`src/lib/architecture.js`: pure ES (no JSX, no icon imports) so `npm test` (`node --test scripts/ src/lib/`) covers it. Ids are short kebab-case (they appear in URLs).

```js
export const PLANE = { w: 160, h: 100 };              // logical units; the board is aspect-ratio 16/10
export const ZONES = [{ id: 'cloudflare', tone: 'series-1', rect: [44, 8, 60, 52], parent: null },
                      { id: 'container', tone: 'series-1', rect: [60, 26, 40, 30], parent: 'cloudflare' }, …];
export const NODES = [{ id: 'api', zone: 'container', at: [70, 40], logo: 'siFastapi',
                        stack: ['python', 'fastapi', 'uvicorn', 'httpx', 'pydantic', 'pytest'] }, …];
export const STACK = [{ id: 'fastapi', name: 'FastAPI', layer: 'api', logo: 'siFastapi' },
                      { id: 'd1', name: 'Cloudflare D1', layer: 'database', logo: 'lucide:Database' }, …];
export const EDGES = [{ id: 'api-d1', from: 'api', to: 'd1', kind: 'data', both: true }, …];
export const JOURNEYS = [{ id: 'data', steps: ['sources-collector', 'collector-d1', 'd1-api', 'api-room', …] },
                         { id: 'approval', steps: […] }, { id: 'monday', steps: ['cron-worker', 'worker-do', …] }];
```

- No text in the model: labels are i18n keys derived from ids (section 6). Product names (`STACK[].name`) stay untranslated, as member names do in `team/members.js`.
- `logo`: a simple-icons export name, `lucide:<Icon>`, or `mono:<AB>` lettermark (Remotion, D-ID, Kokoro, cmdk…). `views/architecture/logos.js` uses named imports only (tree-shaken).
- `kind` (`data | request | publish | schedule | ai | media | offline`) sets line style; `both: true` puts arrowheads at both ends.

**`src/lib/architecture.test.mjs`** asserts:
1. Unique ids; every `node.zone`, `zone.parent`, `edge.from/to`, `node.stack[]`, `journey.steps[]` resolves.
2. Journey steps chain (step *n*'s `to` = step *n+1*'s `from`, either end when `both`).
3. Each node's `at` lies inside its zone `rect`; nodes are ≥ 12 units apart.
4. Every STACK item is used by a node, and `EXPECTED_STACK` (the `00-facts.md` table, ~45 names) equals the set of `STACK[].name`.
5. Every simple-icons `logo` exists (`import * as si from 'simple-icons'`).
6. Every derived i18n key occurs at least twice (en + zh) in `i18n.jsx` read as text, as `reviewErrors.test.mjs` does.

## 3. Components, state, interaction

```
src/views/Architecture.jsx          page: Header, toolbar, Scene | ListView, DetailPanel, JourneyStepper, StackIndex
src/views/architecture/
  Scene.jsx        camera wrapper (perspective) → .ar-plane (preserve-3d) → zones, EdgeLayer, nodes
  Node.jsx         one roving-tabindex <button>, billboarded upright
  EdgeLayer.jsx    one <svg> in the plane (§4)
  DetailPanel.jsx  <aside aria-labelledby>: name, zone, description, stack chips, in/out connections as buttons
  JourneyStepper.jsx  Segmented journey picker, Prev / Next, "Step 3 of 7", step text
  ListView.jsx     the accessible equivalent (below)
  StackIndex.jsx   table: layer → technology (logo + name) → "used in" node buttons
  CameraControls.jsx  rotate ⟲ ⟳, tilt, zoom −/+, Reset, Map/List Segmented
  useCamera.js     pointer drag, pinch, wheel; writes CSS variables
  logos.js, architecture.css
src/lib/archGeometry.js (+ .test.mjs)   edge trimming, curve control points, spatial nav
```

**State.** `selected`, `journey`, `step` and `view` (`map | list`) are read from the URL via `useRoute()` and written with `setQuery(…, { replace: true })`: `#/architecture?node=api`, `?journey=monday&step=3`, `?view=list`; unknown ids are ignored. The camera (`spin`, `tilt`, `zoom`) is ephemeral, in a ref, pushed to CSS.

**Keyboard model.**
- The map is one Tab stop (roving tabindex); controls, panel and list follow in DOM order.
- Arrows move to the nearest node in that *screen* direction (`getBoundingClientRect` read per keypress, so correct at any rotation). Home/End: first/last in reading order. Enter/Space selects. Esc clears the selection, then the journey; focus stays put.
- `+`, `−`, `0` (zoom, reset) only while focus is in the scene. No letter keys, so the global `/ ? h p w v d` keep working. Journey Prev/Next are plain buttons.

**Accessible equivalent.**
- `ListView`: zone `h3` → node `h4` with description, stack and "Sends data to Cloudflare D1" lines (buttons that select that node). Always one toggle away; the default under 640 px. `StackIndex` shows in both views.
- Nodes: `aria-label="FastAPI review API, in Container, 5 connections"`, `aria-pressed`. The SVG is `aria-hidden` (list and panel carry connections). One polite `aria-live` region announces the selection and each journey step.

**Reduced motion.** The global rule only shortens animations, so `architecture.css` adds `transition: none` on camera and cards: no intro fly-in, camera presets jump, journey edges are highlighted and numbered instead of flowing. Direct drag stays.

**360 px.** List is the default. In Map, the perspective wrapper sits inside an `overflow-x: auto` scroller (outside the 3D tree) with the plane at `min-width: 640px`, tilt fixed at 30°, rotation by buttons only so touch scrolls natively. `DetailPanel` stacks below the scene; beside it from 1024 px.

## 4. Edges in 3D

Edges live **inside the tilted plane**, so they share the nodes' transform exactly:

- `.ar-plane` (`aspect-ratio: 16/10`) holds `<svg viewBox="0 0 160 100" preserveAspectRatio="none">` at `inset: 0`; nodes use the same units (`left: calc(x / 160 * 100%)`, `top: calc(y / 100 * 100%)`), so both scale together at every width with no resize code.
- Each node has a **pad** at `z = 0` (an SVG circle); its card stands on it via a 0×0 anchor counter-rotated `rotateZ(calc(var(--spin) * -1)) rotateX(calc(var(--tilt) * -1))`, so cards always face the viewer and never mirror.
- Edges join pads, not cards. `archGeometry.edgePath(a, b, { both, lane })` trims ends by the pad radius and bows paired edges with a perpendicular quadratic control point (unit-tested).
- `vector-effect: non-scaling-stroke`; `<marker orient="auto-start-reverse">` arrowheads; style per `.ar-edge[data-kind]`.
- Layering avoids Safari z-fighting: zones at `translateZ(0)`, the SVG at `1px`, cards from `2px`.

## 5. Performance and robustness

- **No React render per frame:** `useCamera` writes `--spin/--tilt/--zoom-z` via `style.setProperty` in `requestAnimationFrame`, committing on `pointerup`.
- **Transform only:** `perspective: 1400px` on the wrapper; plane `translateZ(var(--zoom-z)) rotateX(var(--tilt)) rotateZ(var(--spin))`. Zoom is `translateZ`, not `scale()`, keeping text sharp. No layout reads during motion.
- **`will-change: transform` only while `[data-moving]`**, removed after so text re-rasterises crisply.
- **Clamps:** spin ±40° (never the board's back), tilt 0–60°, zoom 0.7–1.8; Reset = 0°/50°/1.
- **Pointer:** `setPointerCapture`; horizontal drag spins, vertical tilts; wheel zooms only with Ctrl/⌘ (trackpad pinch), never hijacking scroll; two-pointer pinch zooms; `touch-action: pan-y`; a drag > 4 px suppresses the click.
- **Flatteners:** no `overflow`, `filter`, `opacity < 1` or `clip-path` on preserve-3d elements.
- **Resize:** all percentages, no handler; default view from `matchMedia('(max-width: 639.98px)')`.

## 6. i18n, CSS, acceptance

**Keys** (both dictionaries in `lib/i18n.jsx`, generated keys with underscores as in `team_<id>_role`):

| Key | Content |
|---|---|
| `navArchitecture`, `archTitle`, `archIntro` | page and menu text |
| `arch_zone_<id>`, `arch_zone_<id>_desc` | zone name and description |
| `arch_node_<id>`, `arch_node_<id>_desc` | node name and description |
| `arch_edge_<id>` | connection label, such as "commits data snapshot" |
| `arch_kind_<kind>`, `arch_layer_<layer>` | edge kinds and stack layers |
| `arch_journey_<id>`, `arch_journey_<id>_<n>` | journey name and step text |
| `archMap`, `archList`, `archReset`, `archRotateLeft`, `archZoomIn`, `archStep`, `archNodeAria`… | controls |

Descriptions use `.desc` (hidden in Summary); names and connections always show.

**CSS:** page-scoped `src/views/architecture/architecture.css` (imported like `team.css`), prefix `.ar-`, tokens only (`--surface`, `--rule`, `--series-*`, `--lamp` for the active journey). **Wiring:** `App.jsx` `ROUTES.architecture` (lazy), NAV About item (lucide `Network`), title map; `CommandPalette` `page:architecture`.

**Acceptance criteria.**
1. `npm test` passes the architecture tests in section 2. No new package appears in `package.json`.
2. `#/architecture` loads as its own chunk, and Harbor's bundle size is unchanged.
3. `?node=d1` opens with D1 selected and its panel filled; `?journey=monday&step=2` highlights that edge with its text; invalid ids do nothing.
4. Keyboard only: one Tab stop into the map, arrows reach every node, Enter selects, Esc clears, focus always visible.
5. Screen reader: List exposes every zone, node, technology and connection; selections and steps are announced.
6. 360 px: no page-level horizontal scroll, List by default, controls ≥ 40 px.
7. Reduced motion: no transition/animation over 0.01 ms; journeys still readable.
8. Clamps hold, the board never mirrors, and at every zoom each edge ends on its pad.
9. en/zh × light/dark: no raw keys, no clipped zh labels.
