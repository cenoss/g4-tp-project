# Architecture (`#/architecture`): UI design

UI Designer · 2026-12-15 · from `00-facts.md`. The UX specs decide behaviour; this spec decides appearance.

## 1. Concept: "From sea to lamp"

The map is a lighthouse hill built in **terraces**. Data climbs from the sea to the lamp, which is the site. Each terrace is higher *and* further back than the one before, so nothing is hidden from the default camera. Each level rises 56 px.

| Level | Plate | Parts |
|---|---|---|
| 0 | **Sources** (the sea) | RSS blogs, TVBS/SETN sitemaps, LINE TODAY, YouTube API, App Store, Google Play, Team uploads |
| 0 | **Offshore** (3 dashed islands, front left) | Local fallback · Video production · Team videos |
| 1 | **Cloudflare** (largest) | Worker, Cron, Durable Object, Secrets, D1, R2; raised **Container** sub-plate (+16 px): FastAPI/Uvicorn, Collector, Hermes |
| 2 | **GitHub** · **Shipyard** (tooling) · **AI models** (to the right, like the Radio Satellite) | Repo, Git Data API, Actions, Pages · ESLint, Prettier, TypeScript, node:test, pytest, wrangler, Docker/OrbStack · OpenRouter, Claude Sonnet/Haiku |
| 3 | **Site** | Main site and Control room, split by a dashed "no API" fence. The **lamp** stands over Main site. |

- **Camera.** Default view is `rotateX(58deg) rotateZ(-36deg)` with `perspective: 1600px`. Yaw is limited to ±60° and pitch to 30–75°. Zoom runs 0.6–1.8. **Top view** sets pitch to 0° and gives a flat 2D map.
- **Plate.** Plates are laid out on a 24 px grid and are 8 px thick. Top face is `color-mix(in srgb, var(--z) 12%, var(--surface))`; dark theme uses 16%. Border is 1.5 px `--z-edge`; side faces are `--z-edge` at 40%. Each plate casts a soft shadow onto the sea.
- **Node ("buoy").** A 48 px tinted footprint lies on the plate. A 12 px stem holds an **upright card** that always faces the viewer: `--surface`, 1 px `--rule`, `--radius-md`, `--elev-pop`, 44 px tall, with a 32 px logo chip and the name. Footprints keep a gap of at least 24 px.
- **Zone label.** An upright flag at the plate's front-left corner: a 4 px `--z` bar, a mono number, then the name.
- **Flows.** SVG paths on the plates. Between levels a flow rises as a 2 px **light pillar**. At rest a flow is a 1.5 px dash at 45% opacity, in the source zone's `--z-edge`.
- **Stage.** `--surface-2` with a 24 px dot grid in `--grid`. In dark theme the lamp adds the `.tm-lamp` glow.

## 2. Colour

`--z-edge: color-mix(in srgb, var(--z) 65%, var(--ink))`. The `--ink` token flips with the theme, so one formula works in both. Lowest ratios, measured against the plate fill and `--surface-2`:

| Zone | `--z` | Light / dark |
|---|---|---|
| Sources | `--series-1` | 6.4 / 6.2 |
| Cloudflare | `--series-2` (matches brand) | 5.2 / 6.0 |
| GitHub | `--series-3` | 4.7 / 6.4 |
| AI models | `--series-5` | 4.6 / 6.0 |
| Site | `--lamp` | 3.5 / 8.4 |
| Shipyard (solid), Offshore (dashed) | `--neutral-1` | 4.4 / 5.7 |

All edges are at least 3:1. `--series-4` (too close to the lamp) and the verdict tokens are not used. Text is only ever `--ink`, `--ink-2` or `--muted` (13–16:1), and every zone is named in text.

**States:**
- **Hover / focus:** card lifts 6 px; footprint gets a 2 px `--z-edge` ring. Focus adds a 2 px `--focus` outline with a 2 px offset.
- **Selected:** 2 px `--lamp` border plus a 6 px `rgb(242 182 50/.18)` halo.
- **Dimmed:** footprint, logo and plate drop to 35% opacity. The label turns `--muted` but stays opaque, so it still passes 4.5:1.
- **In flow:** solid 2.5 px path with pulses.
- **Legend isolate:** other plates drop to 25% opacity.

## 3. Typography and labels

Labels are DOM text on billboards, counter-rotated as in `Orbit.jsx` and counter-scaled against zoom (`1/zoom`, clamped 0.85–1.15). Nothing renders under 12 px.

- **Zone flag:** mono `--text-micro`, uppercase, `.08em` tracking (zh `.02em`), then serif 15 px/600.
- **Card:** name in Inter 13 px/600. The kind line ("Worker" / "資料庫") is 12 px `--muted` and shows in Detail mode only.
- **Width:** cards are at most 168 px and wrap to at most 2 balanced lines. zh needs line-height 1.4, so its cards grow to 52 px tall.
- **Zoom below 0.8:** only zone flags and key parts keep labels.

## 4. Logos

One tile style: a 32 px chip with `--surface-2` fill, 1 px `--rule` border and radius 6, holding a 20 px mark. **On the map every mark is monochrome `--ink`**, so the zone hues carry the colour. Brand colour appears only in the detail panel, and only where it reaches 3:1.

- **simple-icons:** RSS, YouTube, App Store, Google Play, LINE, Cloudflare, Workers, Docker, Python, FastAPI, Pydantic, Node.js, SQLite (badge on D1), OpenRouter, Claude, Anthropic, GitHub, Actions, Pages, React, Vite, Tailwind, Lucide, ESLint, Prettier, TypeScript, pytest, FFmpeg.
- **lucide:** D1 `Database`, R2 `Archive`, Durable Object `Box`, Cron `AlarmClock`, Secrets `KeyRound`, Hermes `Bot`, Uploads `FileUp`, Local fallback `Laptop`, Kokoro `AudioLines`, D-ID `ScanFace`.
- **Lettermarks:** two mono letters (11 px/700) in the same chip: Re (Remotion), Rc (Recharts), Uv (Uvicorn), cm (cmdk), Fu (Floating UI), Pp (PapaParse), Fs (Fontsource), Ob (OrbStack).
- **Tech pips:** Main site shows 18 px pips for its libraries (up to 6, then `+n`), so every stack item is on the map.

## 5. Panel, legend, journeys, camera, index

**Detail panel.** On desktop it is docked to the right: 360 px, a sticky `.card`. On phone it is a non-modal bottom sheet of at most 60 dvh. Contents:
1. Zone eyebrow.
2. 40 px tile and name in serif 20 px.
3. Kind `Tag`.
4. **Role**: one sentence.
5. **Facts**: mono.
6. **Built with**: chips.
7. **Connects to**: 44 px rows, each with a direction glyph, logo, name and verb. Selecting a row selects that part.
8. **Journeys** through this part.

**Legend.** A row of zone chips above the stage. Pressing one isolates that zone.

**Journeys.** A `Segmented` control: News → brief · Asking the agents · Monday 09:00 · Photos & video · Making the explainer. A stepper sits below it: `‹ Step 3 of 9 ›` and Play. The step caption appears in the panel. On phone the journeys become chips that scroll sideways.

**Camera.** A cluster at the bottom right of the stage, on `--surface` at 92%. It holds `.btn-secondary.btn-icon` buttons:
- Rotate (`RotateCcw` / `RotateCw`)
- Zoom (`Minus` / `Plus`)
- Reset (`LocateFixed`)
- Top view (`Map`, `aria-pressed`)

Buttons are 36 px on desktop and 44 px on phone, where the cluster stacks vertically.

**Stack index.** A card under the stage listing every item by layer. Hovering an item lights its part on the map; clicking selects the part. 4, 3 or 2 columns; an accordion on phone.

## 6. Motion

- **Entrance (once):** plates rise 40 px and fade in, 480 ms `--ease-out`, 90 ms apart from sea to lamp. Cards scale up from .9 in 200 ms. The lamp then flares (1400 ms) and the beam sweeps once (2600 ms). The map can be used throughout.
- **Idle:** the camera drifts ±4° in yaw over 30 s and the lamp breathes over 4 s. Both pause on pointer or focus inside the stage and resume 10 s after the last input.
- **Select:** the camera frames the part in 600 ms `--ease-standard`. Dimming takes `--dur-base`; hover takes `--dur-fast`.
- **Pulses:** 8 px `--lamp` dots with a 12 px glow. In light theme they get a 1.5 px `--ink` ring, because the lamp is only 1.7:1 on the stage. They move along `offset-path` at 240 px/s.
  - A selection sends 3 looping dots per flow.
  - A journey sends 1 pulse per hop (1200 ms); Play advances every 2.4 s.

**Reduced motion** turns off the entrance, drift, breathing, beam, camera tween (the camera jumps instead; JS checks `matchMedia`) and pulses. Flows in use get static chevrons every 24 px, and Play is hidden.

## 7. Sketches

```
DESKTOP ≥1024
┌ Architecture · 系統架構 ──────────────────────────────────────────────┐
│ ● Sources ● Cloudflare ● AI ● GitHub ● Shipyard ● Site ◌ Offshore     │
│ Follow the data [News→brief|Agents|Mon 09:00|Media|Explainer] ‹3/9›▶ │
├────────────────────────────────────────────────┬──────────────────────┤
│                    ✦ lamp                       │ 02 · CLOUDFLARE      │
│           ╱▔ SITE (Main ┊ Control) ▔╲           │ [D1] D1 database     │
│   ╱▔ GITHUB ▔╲ ╱▔ SHIPYARD ▔╲     ╱▔ AI ▔╲      │ Role · Facts         │
│      ╱▔▔▔ CLOUDFLARE [Container] ▔▔▔╲  ┊        │ Built with           │
│ ◌◌◌ ╱▔▔▔▔▔ SOURCES (sea) ▔▔▔▔▔▔╲     pulses     │ Connects to →        │
│ Drag · ←→↑↓ · +− · 0        [⟲][⟳][−][+][⌖][▦] │ Journeys             │
├────────────────────────────────────────────────┴──────────────────────┤
│ Stack index (4 columns, grouped by layer)                             │
└───────────────────────────────────────────────────────────────────────┘

PHONE 360
┌ Architecture ───────────┐
│ ● ● ● ● ● ● ◌ (scroll)  │
│ [News→brief][Agents] →  │
│ ‹  Step 3 of 9  ›       │
├─────────────────────────┤
│       ✦          [⟲]    │ stage 420 px,
│   ▱ SITE ▱       [⟳]    │ shrinks while
│ ▱GITHUB▱ ▱AI▱    [−]    │ the sheet is open
│ ▱▱ CLOUDFLARE ▱▱ [+]    │
│ ▱▱▱ SOURCES ▱▱▱  [⌖][▦] │
├══ handle ═══════════════┤
│ [D1] D1 database        │
│ Role · Connects to …    │
└─────────────────────────┘
  Stack index (accordion)
```
