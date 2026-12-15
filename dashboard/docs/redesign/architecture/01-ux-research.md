# 01 · UX research: the Architecture page

Author: UX Researcher · 2026-12-15 · Input to 02 (UI Design) and 03 (UX Architecture). Based on `00-facts.md` and the code. Nobody has been tested yet, so these needs are guesses. Check them in a 5-minute hallway test (§6).

## 1. Readers and their questions

| Reader | Time spent | Top questions |
|---|---|---|
| **EMI management** | 1–2 min | Where does the data come from, and are we allowed to take it? What does the AI do, and who checks it? How fresh is it (Monday cron; snapshot about 1 min after an approval)? Can outsiders change what I see (no: the Main site only reads static JSON)? |
| **Professors** | 5–10 min | What is it built with (every stack row)? How do the parts connect? How is it tested and deployed (97 node:test, 19 pytest, Actions)? Where are the controls (scrypt, signed tokens, no force-push, schema checks on AI output)? |
| **The team** | Repeat | What happens when I approve something? What runs on a schedule? Where does X live when it breaks? Can I demo it live? |

Each reader's first question must be answerable without rotating anything.

## 2. Interaction model

**The depth must mean something.** Use a tilted, terraced board, not a free-floating scene. Depth shows distance from the reader: Public sources at the back, then Cloudflare (with AI models beside it, since only FastAPI calls them), then GitHub, and the Site at the front, so data moves toward the viewer. Local fallback, Video production and Team videos sit on a side shelf marked "offline / occasional". Build tools and tests sit on a "Build & tools" strip under the board.

- **Orientation.** The default view shows all eight zones with their names. A legend (solid = live request, dashed = scheduled, dotted = offline) and **Reset view** stay on screen. Rotation is limited to about ±25° plus two tilt presets; no free orbit.
- **Selecting.** Each part is a real `<button>`. Selecting it lights the part and its links and dims the rest. A panel opens (the `PanelHost` drawer; a bottom sheet under 640 px) with what it does, what it is built with, "Receives from / Sends to" links that move the selection, and one "Why it matters" line.
- **Flows: "Follow the data".** Five journeys with Prev/Next, "Step n of N" and a one-line caption per step:
  1. *Monday collection*: Cron Triggers → Worker `psd-review-api` → Durable Object `ReviewApi` wakes the Container → Collector (robots.txt) → D1 `psd` staged rows → H2 Data check.
  2. *An approval*: Control room → Worker → FastAPI → D1 → GitHub Git Data API commit → Actions → Pages → Main site reads JSON.
  3. *AI draft, checked by people*: FastAPI → Hermes (Evidence Analyst / Research Synthesist / Business Strategist) → OpenRouter → Claude Sonnet 5.5 (Haiku 5.5 as fallback) → schema and rule checks → review gate → two sign-offs.
  4. *A visitor's page load*: browser → GitHub Pages → static JSON, plus R2 (video, team photos) and youtube-nocookie (D-ID videos).
  5. *The explainer video*: Remotion 4 + Kokoro TTS + ffmpeg loudnorm + SRT → R2 `cdps-tp-video`.

  Offer journey 2 as the page's main call to action: it answers EMI's and the team's key questions in one pass.
- **Touch and 360 px.** One-finger drag scrolls the page, never rotates (`touch-action: pan-y`); rotation is by buttons only; pinch zoom is left alone. At 360 px the board becomes a vertical stack of zone "floors" in the same order. Labels at least 12 px, targets at least 44 px.
- **Keyboard and screen readers.** A `Segmented` **Map / List** switch, both from one data file. List view is the equivalent non-3D path: zones as headings, parts with "Built with / Receives from / Sends to" lines, journeys as ordered lists. In Map view, tab order follows the flow; Enter opens the panel, Esc returns focus to the part; rotate, tilt and reset are labelled buttons; lines are `aria-hidden`; journey steps are announced (`aria-live="polite"`).
- **Reduced motion.** No auto-rotation, idle drift or moving particles (static arrowheads instead); journey steps jump instead of glide. JavaScript-driven motion must check the media query itself, as Team.jsx does.

## 3. Known risks of 3D diagrams

| Risk | How the design avoids it |
|---|---|
| Occlusion | Terraced board, nothing stacked; selection dims the rest; List view shows everything. |
| Disorientation | Limited rotation, Reset view always visible, fixed zone names, whole map by default. |
| Motion sickness | Nothing moves unasked; short eased moves; jumps under reduced motion. |
| Unreadable labels | HTML labels that stay upright and face the reader (Orbit's `orbit-upright` precedent); never below 12 px. |
| Low discoverability | A one-line hint ("Select any part, or follow the data") and the journey CTA above the map; List one click away. |
| Gimmick, slow load | Depth carries meaning; lazy chunk; falls back to List if 3D fails. Any new 3D library needs a stated reason (Orbit shows CSS 3D transforms may suffice). |

## 4. Making "all the tech stack" findable

- **Two layers.** Parts show at most three logo chips plus "+n". The full **Stack index** sits under the map: the facts table's 15 layers, each technology once, with a "Used in →" link that selects its part (or the Build & tools strip for ESLint, Prettier, TypeScript, wrangler, Docker/OrbStack, node:test, pytest).
- **Filter chips** by layer group: Frontend · Backend · Data · AI · Hosting · Tooling · Media.
- **Search.** Add parts and technologies to the existing cmdk palette, so "D1" or "Kokoro" lands on the right part.
- **Logos.** simple-icons where available, a lettermark or lucide icon for the 14 without one. All logos in one ink colour so brand colours don't fight the `--series` tokens; a logo always has its name beside it.

## 5. Bilingual and reading modes

- Product names stay in Latin script in both languages; roles, captions, zones and journeys go through `t()`. No text baked into images.
- Chinese labels wrap differently: no fixed label widths; test `zh` at 360 px.
- Reuse the site's existing zh terms (control room, H2 Data check, agent names).
- **Summary**: zones, parts, logo chips, one-line journey captions, Stack index names. **Detail** (`.desc`) adds cron times, container size and sleep rule, secret names (names only), test counts, buckets and the H2–H4 gate rules. The whole stack is reachable in both modes.

## 6. Must-haves, nice-to-haves and acceptance checks

**Must-have:** Map/List with an equivalent List; five journeys; a panel per part; a Stack index covering every row; limited rotation plus Reset; the 360 px layout; reduced motion; full `en`/`zh`; a lazy route `#/architecture` under About.
**Nice-to-have:** filter chips; cmdk entries; deep links (`#/architecture?part=d1`); a "Who checks the AI" overlay marking the human gates; a printable List.

**Acceptance checks (in a browser):**
1. Every technology in the facts table is in the Stack index, and its "Used in" link selects a visible part.
2. Keyboard only: reach every part, open and close its panel (focus returns), run journey 2 to the end.
3. VoiceOver in List: each part's "Receives from / Sends to" is read; journey steps are announced.
4. At 360 px: no sideways scroll; a swipe scrolls the page; labels readable; targets at least 44 px.
5. Reduced motion on: nothing moves on load; journey steps jump.
6. In `zh`: no English except product names; no clipped labels.
7. Summary hides `.desc` but still lists every part and technology.
8. Hallway test: a non-technical reader answers "Where does the data come from?" and "Who checks the AI?" within 60 s.
