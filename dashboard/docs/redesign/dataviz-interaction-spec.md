# ET Lighthouse: data-interaction spec (charts and data views)

Status: proposal. Research and spec only; no app code has been changed.
Owner of this document: UX Researcher. It covers **behaviour**: what users can do with the data, the states, keyboard, screen reader, URL and motion.
Companions:
- `ux-interaction-spec.md`: the global interaction grammar (§2), panels (§3), patterns (§4) and motion tokens (§6). **It still applies.** This spec extends it to chart marks and amends one motion rule (§4.3 below, marked *Amendment*).
- `ui-design-spec.md`: visual components (ChartFrame, Tooltip, Legend, Meter, DataTable).
- `dataviz-spec.md` (Data Visualization Engineer, in parallel; it did not exist when this was written): chart **forms and encodings**. Where this spec needs a visual decision (for example, how a same-lane response curve is drawn), it names it in §10 "Handoffs" and does not decide it.

Scope: Warehouse `#/analytics` (V1 verdict board, V2 rivals, V3 moves and responses, V4 alliances, C1–C3 figures), Harbor KPI tiles and Transponder meters, Port `#/watch` (Ships, Verdict status, week pager).

## 0. Method and limits

- Walked the live dev site (http://localhost:5173) in my own Chrome tab at 1450 × 840, English, Summary mode, light theme, then closed the tab. Hovered and keyboard-probed V3 dots, C1 bars and the Harbor and Port pages. Listed every focusable element inside each chart with an in-page script.
- Read `src/charts/{FrameworkViews,FigureCharts,Timeline,common}.js(x)`, `src/views/**`, `src/panels/PanelHost.jsx`, `src/components/{ui,Preview,ObjectLink}.jsx`, `src/lib/{model,route}.js` and `src/views/harbor/watch.js`.
- Profiled the loaded data in `public/data/` (counts below come from those files on 2026-12-11; manifest `2026.12.06-real`).
- This is an expert review with no participants. Questions in §2 are inferred from the PRD tasks and the first UX spec (T1–T8). They should be checked with two or three strategy staff before building the Should and Could items (§9).

Hard rules kept throughout (same as the first spec, applied to charts):
1. **No invented data.** Every value, count, label, band and marker comes from a loaded record. No forecasts, trend lines, smoothing, interpolation across missing periods, or "projected" anything.
2. **Ordinal ratings stay ordinal.** Cooperation value, competition pressure, market commonality, resource similarity and response likelihood are shown as words (Low / Moderate / High / Insufficient evidence) with the existing three-segment meter. Never as a number, a score, "2 of 3", an average, a sum or a trend line. Sorting by a rating uses the rating order, and the column says so ("sorted by rating order, not a score").
3. **People decide.** No interaction changes a rating, verdict, response or card. Readouts say "Rated by people on {date}" and "Chosen in the {week} brief" / "Suggested by the response rules · not yet assessed".
4. **WCAG 2.2 AA**, full keyboard, screen-reader access to every value a chart shows, `prefers-reduced-motion`, en and zh-TW parity.

---

## 1. What the data can and cannot answer today

Interactions must fit the data that exists. Building a scrubber over one period, or a history view over one rating round, would be noise. Each limit below has a state in this spec.

| Data | What is loaded | Consequence for interaction |
|---|---|---|
| `events.json` | 33 verified moves, 2026-09-02 → 2026-12-02, 12 ISO weeks with moves (W36–W49). Google 11, Meta 5, YouTube 4, LINE 3, SETN 3, TVBS 2, Government 2, ETtoday 2, CNA 1. | Time filtering is useful at week scale, not year scale. V3 presets "Last 12 months" and "Since Jan 2025" show the **same 33 moves**, and "Last 90 days" shows 32. Today the presets look broken (D17). |
| Response links (`responds_to`) | 3 links, all within one actor: Google → Google twice (53 d, 68 d, both answer EV-20260924-001), Meta → Meta once (27 d). No rival or ETtoday move answers anyone. | On V3 the curves run flat along a lane and pass through other dots. Lag labels never render (they need a vertical gap). "Which moves drew an answer" cannot be read from the chart (D5). |
| Responses chosen in briefs (`watch_briefs[].moves[].response`) | 9 moves across W45–W48 (W48 approved, W45–W47 draft): 5 Cooperate or adapt, 3 Monitor, 1 Respond selectively (TVBS, W48). | This is the only record of "what we responded to". No chart shows it today (D8). |
| Platform ratings (`verdicts.json`) | **One rating round per platform**, all rated 2026-12-06. Google, LINE, YouTube: Moderate / Moderate (Both). Meta: Insufficient evidence / Moderate (No verdict yet). Evidence IDs per platform: 10, 15, 4, 4. | "How did the rating get here" can be answered with **its evidence**, not with a history. A rating-history view must stay hidden until a second round exists (D6). |
| Rival ratings (`outlets.json`) | One round each. TVBS and SETN Priority, NOWnews unrated (all Insufficient evidence), ETtoday self profile. | Same as above. |
| Coverage (`manifest.coverage`) | Platform sources from 2026-09-01. Rival sources checked systematically only from 2026-12-03 (TVBS) and 2026-12-04 (SETN); earlier rival moves were added by the team. NOWnews sources **not reached**. | "Which rival moved most" cannot be answered fairly by counting. Every rival count needs its coverage beside it (D7). |
| `figures.csv` DNR | Weekly use and trust for 7 brands × 2024, 2025, 2026 (Yahoo News has no trust figure). | Year stepping and year-over-year comparison are meaningful here (D10). |
| `figures.csv` YouTube | Subscribers and views: **one snapshot** (2026-12-05). Video uploads (`youtube_videos`, all and Shorts) monthly for 2026-09 → 2026-12, **December partial** (to 2026-12-05). Not charted anywhere today. | "Does TVBS's YouTube lead grow" cannot be answered for subscribers yet. Uploads per month can be shown, with the partial month flagged (handoff §10). |
| `figures.csv` traffic mix | None (C2 empty). | C2 keeps its empty state; no interaction. |
| Alliances (V4) | 3 alliance moves; only 1 has a named partner (LINE → Other, 2026-11-13). | V4 has one edge. Graph interactions (drag, force layout, filtering) would be decoration (rejected, §6). |

---

## 2. Analytical questions and today's friction

| # | Question (user's words) | Where it is answered today | Friction | Evidence | Fix |
|---|---|---|---|---|---|
| Q1 | "How did Meta's rating get here?" | Transponder card (meters, reason clamped to 2 lines); Actor panel (full reason, evidence IDs as a list). | The four evidence records are a list of IDs. To see what happened and when, the user opens each ID one by one (8 clicks for Meta, 30 for YouTube). Nothing places the evidence in time or next to the other moves. There is one rating round, and nothing says so, so readers may assume a history exists somewhere. | Observed | D6, D1 |
| Q2 | "Which rival moved most this quarter?" | V2 profile table, "Activity" row (verified moves in the last 4 quarters): TVBS 2, SETN 3, NOWnews 0. | The counts read as a ranking, but NOWnews sources were never reached and the other rivals were checked systematically only from 2026-12-03/04. "0" for NOWnews means "not looked", not "did nothing". The count is not interactive, so the user cannot see which moves are counted. | Observed (data + code) | D7, D2 |
| Q3 | "Does TVBS's YouTube lead grow?" | C3: a table with one date. | Correct today (single period, table shown). But nothing tells the user that monthly upload counts exist (Sep–Dec), and when a second subscriber snapshot arrives there is no way to compare two dates. | Observed | D10 (pattern), §10 handoff |
| Q4 | "Which moves did we respond to?" | Port Ships (per week), Watch Tower "Chosen / Suggested" filter on Harbor. | Warehouse V3 does not show which moves have a chosen response, so the "moves & responses" view does not answer the response question. "Responses" on V3 means another actor's follow-up move, which is a different idea under the same word. | Observed | D8, D5 |
| Q5 | "What evidence backs this cell / bar / tile?" | V2 profile cells show up to 3 IDs (Detail mode). C1 tooltip shows values only. V1 chips open the actor. | C1 and C3 values have figure IDs (FIG-0047…) but the chart never exposes them; the user has to switch to Detail mode and read the card foot, which lists IDs without saying which bar they belong to. | Observed (C1 tooltip: "TVBS · 31% Weekly use · 52% Trust", no ID, no year, no source) | D1, D2 |
| Q6 | "What happened in week 48, in context?" | Port week (list of moves). | Port shows the week's moves as a list; there is no way to see that week against the 90 days around it. V3 has no week concept. | Observed | D9 |
| Q7 | "Did ETtoday's weekly use rise or fall against TVBS?" | C1 year select. | Changing the year **re-sorts the bars** by that year's weekly use, so brands jump position and the eye cannot track change. There is no "versus last year" anywhere. | Observed (code: `.sort((a, b) => b.use - a.use)` per year) | D10 |
| Q8 | "Show me everything about TVBS across these charts." | Actor panel (moves, ratings, profile). | Fine for one actor in the drawer. In Warehouse the user must find TVBS separately in V2, V3, C1 and C3. | Inferred | D11 |
| Q9 | "Did anyone answer Google's AI Mode move, and how fast?" | V3 curves, Move panel "answers". | On V3 the two answers to EV-20260924-001 are a flat line along the Google lane; it crosses three other Google dots and has no lag label. Hovering a dot thickens only links that touch it, which is hard to see on a flat line. | Observed (zoomed screenshot) | D5 |
| Q10 | "Can a keyboard or screen-reader user read the charts?" | V3 roving dots; C1 Recharts keyboard layer; table toggles. | (a) C1's SVG is `role="application"` (Recharts accessibility layer), which turns off the screen reader's reading keys, and arrow keys only move the tooltip; Enter does nothing. (b) V3's detail strip is `aria-live="polite"` **and** the focused dot has the same text as its name, so every arrow press is announced twice. (c) V4 is `role="img"` named with raw keys ("LINE|Other"). (d) The chart/table toggle and V3 range are local state, not URL state as UX §4.2 required, so a shared link loses them. | Observed | D3, D4, D12 |

---

## 3. Chart-interaction grammar (uniform across every chart)

This extends `ux-interaction-spec.md` §2.1 to marks inside charts. One gesture, one result, in every chart.

### 3.1 What each chart object does

| Object in a chart | Hover (pointer) | Keyboard focus (roving, §3.3) | Activate (click, tap, Enter, Space) | Never |
|---|---|---|---|---|
| **Actor label**: lane label (V3), chip (V1), tile name (V2), node (V4), category tick with logo (C1), column header (C3 table, V2 profile) | Actor preview (existing, 400 ms) | Focus ring; no preview unless `i` / Shift+Space | Opens **Actor panel** | Never filters the chart on click. Highlighting an actor is the explicit Lens control (D11). |
| **Move mark**: V3 dot, V4 edge | **Datum readout** (§3.2), immediate | Focus ring + datum readout (readout is `aria-hidden`; the mark's name carries the text) | Opens **Move panel**, with Previous/Next stepping in the chart's time order | — |
| **Figure mark**: C1 bar, C3 point/cell, uploads bar (if built) | Datum readout, immediate | Focus ring + readout | Opens **Evidence panel** for that `FIG-…` | Never opens a second modal; inside an open drawer it stacks (UX §3.1). |
| **Missing value slot** (e.g. Yahoo News has no trust figure) | Readout: "No trust figure for Yahoo News in 2026." | Focusable, same readout as its name | Nothing (no action, no error) | Never drawn as 0. Never interpolated. |
| **Rule cell** (V1 grid cell, V2 quadrant background) | Native `title` with the rule ("Both: cooperation and competition are equal") | Not focusable | Nothing | Cells are not data and not filters. |
| **Evidence ID** inside a readout | Shown as text only | — | — | No links inside readouts (§6, rejected). The mark itself opens the evidence. |
| **Axis, gridline, legend key** | Nothing | Not focusable | Nothing | Legends are not toggles (§6). |
| **Dates, tags, verdict badges, meters** | Nothing (native `title` where meaning is unclear) | Not focusable | Nothing | UX §2.1 unchanged: dates and badges are never interactive. |
| **Annotation** (week band, rated-date marker, coverage shading, watch-next marker) | Readout with its source record ("2026-W48 brief · approved") | Reached in the roving order only if it opens something (a week band opens nothing; it is labelled in the summary instead) | Week band: nothing. Watch-next marker: nothing (its text is the whole content). | Annotations never come from the tool; each names the record it comes from. |

### 3.2 The datum readout (chart tooltip)

The readout is the chart's value preview. It differs from the 400 ms preview cards (UX §4.4): it is a direct read of a value, so it appears at once, follows the focused or hovered mark, and has no buttons.

**Content order (every chart):**
1. Title line: actor logo + name, then date or period (`2026-11-24` / `2026` / `2026-12-05`).
2. Values: each with its series key, the value with unit, and for figures a change line when Compare is on (D10: "+4 pts vs 2025"). Ratings as words with the meter, never a number.
3. Status line, only when it applies: `Draft · not yet reviewed`, `Unverified`, `Indicative · annual points`, `Partial month (to 2026-12-05)`, `Outside checked coverage` (D7), `Chosen in the 2026-W48 brief: Cooperate or adapt` / `Suggested by the response rules · not yet assessed` (D8).
4. Source line: record ID(s) in mono · source name · tier (`FIG-0073 · Reuters Institute DNR · Tier 1`).
5. Hint line, pointer only: "Click to open" (en) / "點擊開啟" (zh). Keyboard users get it from the chart's group description, not the readout.

**Behaviour**
- Pointer: shows when the pointer enters the mark's hit area (min 24 × 24 px, larger than small dots; WCAG 2.5.8), moves between marks without re-fading, and hides 150 ms after the pointer leaves both mark and readout. The pointer can move into the readout (WCAG 1.4.13 hoverable); Esc hides it without moving focus (dismissible); it stays while hovered (persistent).
- Keyboard: shows for the focused mark while focus is inside the chart. Esc hides it; the next arrow key shows it again.
- Touch: first tap on a mark shows the readout and selects the mark; a second tap on the same mark (or the readout's "Open" row, touch only) opens the panel. This is the one exception to "a tap does the primary action" (UX §2.2), because chart marks are too small and dense to open on first contact. It applies only inside charts.
- Placement: `@floating-ui/react` (already installed) with flip and shift; never covers the focused mark; stays inside the chart card.
- Screen reader: the readout is `aria-hidden="true"`. The focused mark's accessible name carries the same content in the same order (so it is read once). The V3 detail strip stops being `aria-live` (Q10 b); it stays as a visual readout.

### 3.3 Keyboard model (one model for every chart)

| Key | Result |
|---|---|
| Tab | Enters the chart as **one tab stop** (roving tabindex), on the last focused mark, else the first mark in reading order. Next Tab leaves the chart. Charts with 6 or fewer interactive objects (V1 chips, V2 tiles, V4) may keep natural tab order instead. |
| ← / → | Previous / next mark along the main axis (time for V3; brand for C1; period for C3). At the start of a V3 lane, ← moves to the lane label (exists). |
| ↑ / ↓ | Change series or lane: V3 lanes (nearest date, exists); C1 weekly use ↔ trust within a brand; C3 outlet. |
| Home / End | First / last mark in the current lane or series. |
| PageUp / PageDown | V3 only: previous / next ISO week that has moves (pairs with the week scrubber, D9). |
| Enter / Space | Activate (§3.1). |
| `i` or Shift+Space | Open the 400 ms-style preview for an actor label (UX §4.4). On marks, the readout is already shown. |
| Esc | Hide the readout; second Esc leaves nothing open (focus stays on the mark). |

- The chart's group: `role="group"`, `aria-roledescription` ("timeline", "bar chart", "line chart"), `aria-label` = title, `aria-describedby` → the summary sentence (D4) and a one-line key hint ("Use arrow keys to move between moves; Enter opens one.").
- Marks: `role="button"` (move, figure) or `role="link"` (actor label, as today). Name format, en: `{date}, {actor}: {summary}. {signal}, {relevance}. {status}.`; figures: `{brand}, {metric} {period}: {value}. {source}.`
- **Recharts:** set `accessibilityLayer={false}` on C1/C3 and draw the roving layer ourselves (custom `shape` with `tabIndex`, or an overlay of focusable `<rect>`s from the chart scales). This removes `role="application"`, which hides the screen reader's reading keys and offers no Enter.
- Focus return: when a panel opened from a mark closes, focus returns to that mark and it stays the roving stop.
- Selected state: while the drawer shows a move or figure opened from a chart, that mark keeps a 2 px `--focus` ring (selected), so the user sees where they are when the drawer is narrow.

### 3.4 States of a mark

| State | Trigger | Visual (form owned by DataViz spec) | Rule |
|---|---|---|---|
| Rest | — | Encoded per dataviz spec | — |
| Hovered / focused | pointer or roving focus | 2 px `--focus` ring | Instant (0 ms). |
| Selected | its panel is open | Same ring, kept | Cleared when the drawer closes. |
| Related | part of the focused mark's response chain (D5), or of the highlighted evidence set (D6) | Full opacity, ink connector | Others drop to Dimmed. |
| Dimmed | a highlight or Lens is active and the mark is not in it | 35 % opacity, keeps a 1 px `--axis` outline so position stays perceivable | Dimmed marks stay focusable and keep their full name, plus "(not highlighted)". |
| Filtered out | a filter excludes it (range, week, response status) | **Removed**, not dimmed | Filters remove; highlights dim. Never mix the two. The count in the header changes ("Showing 12 of 33 moves"). |

### 3.5 Shared state lives in the URL

Every chart state a user can set is in the hash query (`setQuery`, `replaceState`), so a link reproduces the view. Registry in §8. Invalid values are dropped and the existing "Some filters in this link are no longer available and were ignored." note appears in the chart card.

---

## 4. Motion rules for data

Tokens are the existing `--dur-*` / `--ease-*` set (UX §6.1). This section decides what data may do.

### 4.1 May animate
| What | Duration / easing | Notes |
|---|---|---|
| Readout appear / hide | 80 ms fade in, `--dur-exit` (180 ms) fade out | No movement. Moving between marks: position jumps, no re-fade. |
| Dimming for highlight, Lens, response chain | `--dur-fast` (120 ms) opacity | Opacity only. |
| Selected / focus ring | 0 ms | Rings are never late. |
| **Period change on the same marks** (C1 year step, C3 period step when two periods exist) | ≤ 250 ms, `--ease-standard`, no stagger | *Amendment* to UX §6.3 (below). Value labels swap at the end of the tween; they never count up. |
| Week band move (D9) | `--dur-fast` position | The band is an annotation, not data. |
| Story step outline (D14) | the existing single 1.2 s `--focus` outline pulse | Same as deep-link arrival. |

### 4.2 Never animates
- Marks appearing or disappearing on a filter, range or week change (instant redraw; no fade-in of new dots, no exit transitions).
- First render of any chart: no draw-on lines, growing bars or fading-in dots (`isAnimationActive={false}` stays on every Recharts series).
- Numbers: KPI tiles, counts, labels and readout values never count up or roll.
- Sort reorder in tables and charts: rows jump (no FLIP).
- Ratings and meters: never animate between levels.
- Nothing loops, pulses or "breathes" (no live indicators).
- Scroll: `scrollIntoView` passes `behavior: 'smooth'` only when `prefers-reduced-motion` is not set.

### 4.3 *Amendment* to UX §6.3 "chart marks never tween"
UX §6.3 said chart marks redraw instantly on filter or range change. That stays for **filters** (a different set of marks). It changes for **period stepping on the same marks**: when the user steps C1 from 2025 to 2026, the same seven brand bars change height. A short tween keeps object constancy, so the eye can follow the change of each bar. The research on animated transitions in statistical graphics supports this for same-object changes and warns against it for set changes. It is allowed only when (a) the marks keep their identity and position order (D10 fixes the order), (b) the user caused the change, and (c) reduced motion is off. The tween shows a real change between two recorded values; it implies no values in between, so nothing is drawn mid-way as a value (labels hide during the tween).

### 4.4 Reduced motion (`prefers-reduced-motion: reduce`)
- Period tweens: off (instant).
- Dimming: instant.
- Readout: fade ≤ 80 ms remains (state change still perceivable).
- Story steps and deep links: instant scroll, then a static 2 px outline for 3 s (UX §6.4).

---

## 5. Proposed interactions

Each item: question · behaviour (trigger → feedback → states) · keyboard and screen reader · reduced motion · where · priority · effort. Priorities: **Must** (needed for the charts to answer their own question, or for access), **Should** (clear value, data supports it now), **Could** (nice; check with users first).

### D1. Uniform datum readout with record IDs (Must · M)
- **Question:** Q5 "what evidence backs this bar", Q1, Q9.
- **Behaviour:** replace `ChartTooltip` content in C1/C3 and the V3 detail strip content with the §3.2 readout. C1 rows carry both figure IDs (today `rows[].ids` holds only the weekly-use ID; add the trust ID). V3 readout adds lag and chain ("Answered 53 d and 68 d later by Google"), chosen or suggested response (D8), and coverage status (D7). V1 chip and V2 tile readouts are the existing actor preview, completed as the finish gate asked: both meters as words, "Rated by people on {date} · Set by people, not by this tool", and "{n} evidence records".
- **States:** missing value → "No {metric} figure for {brand} in {year}." Unverified → status line. Draft rating → status line.
- **Keyboard / SR:** §3.2, §3.3. Readout `aria-hidden`; names carry content.
- **Reduced motion:** fade ≤ 80 ms.
- **Where:** V3, C1, C3 (table cells keep plain text), V1 chips, V2 tiles, Transponder names (actor preview).

### D2. Mark → drawer drill-down everywhere (Must · S)
- **Question:** Q5, Q2, Q9. "Show me the record."
- **Behaviour (map):**

| Mark | Opens | Stack note |
|---|---|---|
| V3 dot | Move panel, Previous/Next in V3's current visible time order (pass the `list` that `ObjectLink` already supports; today `TimelineLanes` calls `open('move', id)` with no list) | — |
| V3 lane label, V1 chip, V2 tile name or profile header, V4 node, C1 tick, C3 header | Actor panel | — |
| V4 edge | Move panel (the alliance move; with 2+ moves on one edge, the newest, with Previous/Next across that edge's moves) | — |
| C1 bar | Evidence panel for that `FIG-…` | — |
| C3 table value / point | Evidence panel for that `FIG-…` | — |
| V2 profile "Activity" count | Actor panel, scrolled to "Latest moves" (heading focused) | The count becomes a link: "{n} moves · see which" |
| Harbor KPI tile | unchanged (filters Watch Tower) | — |
| Transponder meter, Port Verdict-status meters | nothing (meters are values, grammar) | The actor name beside them opens the Actor panel (exists). |
- **States:** a figure or move that is not in the verified data → existing NotFound panel.
- **Keyboard / SR:** Enter/Space on the focused mark; Cmd/Ctrl-click opens the panel URL in a new tab (UX §2.2) for marks rendered as `<a href>`; SVG marks without `href` support Cmd/Ctrl-click by calling `window.open(hrefFor(...))`.
- **Reduced motion:** drawer per UX §3.1.
- **Where:** all Warehouse charts.

### D3. One roving keyboard model, Recharts layer replaced (Must · M)
- **Question:** Q10. Keyboard and screen-reader users read and open every value.
- **Behaviour:** apply §3.3 to C1 (bars, including missing slots), C3 (cells or points), V3 (exists; add PageUp/PageDown and Home/End), V4 edges (few; natural tab order is fine). Remove `role="application"` by setting `accessibilityLayer={false}` and providing the roving overlay. V4: change `role="img"` to `role="group"`; nodes and the edge become focusable (3 objects today).
- **SR:** names per §3.3; `aria-roledescription`; one key-hint line in `aria-describedby`.
- **Where:** all charts. **Effort:** M (C1 overlay is the main work).

### D4. Chart summaries and table parity (Must · S)
- **Question:** Q10, and "give me the gist" for everyone.
- **Behaviour:** each ChartFrame gets a one-sentence summary computed from the data shown, visible in Detail mode under the title and always referenced by `aria-describedby`. Templates (values filled from records; no adjectives such as "strong" or "surge"):
  - V1: "{platform list}: {verdict} ({coop} cooperation, {comp} competition). Rated by people on {date}."
  - V2: "{rivals} are Priority. {unrated} has no monitoring priority yet (Insufficient evidence)."
  - V3: "{n} verified moves from {from} to {to} by {k} actors; {m} answered by a later move; {c} have a response chosen in a weekly brief."
  - C1: "{metric pair} for {k} brands, {year}. ETtoday: weekly use {v} %, trust {w} %."
  - C3: "YouTube subscribers on {date} for {k} outlets. One date so far, so no change can be shown."
  - Strings in §11. Numbers come from the same computations as the chart.
- The table view is the full alternative. Its toggle state goes in the URL (D12).
- V3 detail strip: remove `aria-live` (it doubles every announcement, Q10 b). Live announcements are kept for **result-count changes only** ("Showing 12 of 33 moves"), debounced 300 ms, through the existing polite region.
- **Where:** all ChartFrames.

### D5. Response-chain highlight on V3 (Must · S)
- **Question:** Q9 "did anyone answer, and how fast"; Q4 (the "responses" half of "moves & responses").
- **Behaviour:** hovering or focusing a dot that has answers, or that answers another move, marks the whole chain as Related (source + every answer + connectors) and dims everything else (§3.4). The readout lists the chain: "Answers EV-20260924-001 (2026-09-24), 53 d later." / "Answered 2 times: 53 d (2026-11-16), 68 d (2026-12-01)." Lag text lives in the readout and the table, so the chart no longer needs to fit lag labels on flat curves.
- Click still opens the move (grammar); the Move panel already lists answers.
- Header toggle (segmented): **"All moves · Moves with answers"** (`v3chain=1`). "Moves with answers" is a filter: it removes moves that neither answer nor are answered (5 moves remain today). Header count updates.
- **States:** a move with no chain: no dimming on hover (nothing to relate), readout says "No recorded answer."
- **SR:** the chain is in the focused dot's name ("Answered 2 times: 53 days, 68 days").
- **Reduced motion:** dimming instant.
- **Where:** V3. The visual of same-lane curves is a handoff (§10.1).

### D6. Evidence trail for a rating (Must · M)
- **Question:** Q1 "how did Meta's rating get here", Q5.
- **Behaviour:**
  1. In the Actor panel (platform or rival), under the reason and evidence IDs, add a button **"Show this rating's evidence on the timeline"**. It navigates to `#/analytics/timeline?ev=Meta&range=all` (closing the drawer), where V3 marks the rating's `EV-` records as Related and dims the rest. A banner in the V3 card reads: "Highlighted: the 4 moves cited for Meta's rating (rated by people on 2026-12-06). Figures cited: none. ✕ Clear". For records that are figures (`FIG-…`; YouTube's rating cites 15 records, rivals cite many figures), the banner lists them as ID links that open the Evidence panel ("Figures cited: FIG-0001, FIG-0002 … +6").
  2. Cited moves outside the current range: the link sets `range=all`, so all cited moves are visible; if a cited `EV-` is not in the loaded data, the banner says "{n} cited records are not in the verified data."
  3. **Rating history:** the Actor panel shows "One rating round on record ({date})." when `history.length === 1` (today, every platform and rival). The step-history list it already has (`earlierRatings`) appears only with two or more rounds. When it appears, it is a list of dated rounds with words and meters. **Never a line chart of ratings** (ordinal; a line implies numeric distance and a trend).
- **States:** no evidence IDs → button hidden. `ev` names an actor with no rating → param dropped with the ignored-filters note.
- **Keyboard / SR:** button is a normal link. On arrival, focus goes to the banner (`tabindex="-1"`, `role="region"`, labelled), so screen-reader users hear what is highlighted. Related dots' names start with "Cited for Meta's rating:".
- **Reduced motion:** instant scroll to V3.
- **Where:** Actor panel → V3. Also from the V1 chip readout? No: keep the entry point in the Actor panel (one path).

### D7. Coverage and partial-period honesty layer (Must · S)
- **Question:** Q2 "which rival moved most", Q3; protects every count and comparison.
- **Behaviour:**
  - **V2 Activity row:** caption under the row header, from `manifest.coverage`: "Rival sources checked systematically from {rival_from}; earlier moves were added by the team. Not reached: NOWnews." NOWnews's cell shows "— (sources not reached)" instead of "0". Each count is a link (D2).
  - **V3 rival lanes:** the part of a rival lane before that rival's `covered_from` is marked as "not checked systematically" (form: handoff §10.2). Moves in that span get the readout status line "Outside checked coverage (added by the team)". A lane whose source was never reached (NOWnews, if it ever has a lane) carries "Sources not reached" after its label.
  - **Partial periods:** any monthly figure whose period is the run month (`youtube_videos` 2026-12) carries "Partial month (to {checked or period date})" in readouts and tables, and must not be compared with full months in any change line.
  - **Rival sort:** if a table is sorted by Activity (D12), the coverage caption stays visible above the table (sticky caption).
- **SR:** captions are text, read in order; the NOWnews cell name is "NOWnews: sources not reached".
- **Where:** V2, V3, any figure table. **Effort:** S (data is in the manifest).

### D8. Response status on V3: chosen, suggested, neither (Should · S)
- **Question:** Q4 "which moves did we respond to".
- **Behaviour:** a segmented filter in the V3 header: **"All · Chosen in a brief · Suggested by the rules · Neither"** (`v3resp=chosen|suggested|none`), using the same `watch.kindOf()` as the Watch Tower (one source of truth). Filtering removes marks (§3.4). Readout line: "Chosen in the 2026-W48 brief: Cooperate or adapt" or "Suggested by the response rules · not yet assessed: Monitor". Today: 9 chosen.
- The encoding of "chosen" on a dot (ring, glyph) is a handoff (§10.3). The filter works without it.
- **SR:** count announced; names include the response line.
- **Where:** V3. Harbor's Watch Tower already has this filter; keep the words identical.

### D9. Week scrubber and "this week on the timeline" (Should · M)
- **Question:** Q6 "week 48 in context"; period scrubbing at the scale the data supports.
- **Behaviour:**
  - V3 header gets a week stepper: `◀ 2026-W48 ▶` plus "All weeks". Choosing a week draws a band over that week on V3 (annotation) and Relates its moves (dims others; does **not** remove them, so context stays). The readout of a band-week move adds "In the 2026-W48 brief" when a brief lists it.
  - Steps go through ISO weeks that have at least one move or a brief (12 + any brief-only week), oldest to newest; weeks with no moves are skipped by ◀ ▶ and shown in the menu as "(no moves)".
  - Keyboard: the stepper buttons, plus PageUp/PageDown inside the chart (§3.3).
  - URL `wk=2026-W48`. The week band also appears when V3 is opened from Port: Port's week bar gets a link **"See this week on the timeline"** → `#/analytics/timeline?wk=2026-W48&range=all`.
  - If the DataViz Engineer adds a compact 90-day strip to Port (§10.4), the Port week pager moves its band (same behaviour, no separate control).
- **States:** a week with a brief but no moves → band with "No verified moves this week" in the V3 summary. Week outside the range preset → the range switches to "All" and a note says so.
- **SR:** stepper announces "2026-W48: 2 moves" (polite). Band is described in the summary ("Week 2026-W48 highlighted: 2 moves").
- **Reduced motion:** band moves instantly.
- **Rejected alternative:** drag brushing (§6).

### D10. C1 year stepping with stable order and Compare (Should · M)
- **Question:** Q7 "did ETtoday's weekly use rise or fall against TVBS".
- **Behaviour:**
  - Replace the year `<select>` with a segmented control of the loaded years (2024 · 2025 · 2026), URL `c1y`. ←/→ on the control step years.
  - **Stable order:** brands keep one order across years: the latest year's weekly use, descending. A small "Order: by 2026 weekly use" note sits in the legend row. Changing the year never re-sorts (fixes Q7's jumping bars).
  - **Compare with previous year** toggle (`c1cmp=1`, `aria-pressed`): shows the previous year's value for each bar as a reference mark (form: handoff §10.5) and adds a change line to readouts and the table: "+4 pts vs 2025" (percentage points, computed from two recorded values). For the first year, the toggle is disabled with `title` "No earlier year loaded."
  - Year change tweens bar heights per §4.3 (≤ 250 ms; instant under reduced motion).
  - Table view gets "Change vs {prev}" columns when Compare is on.
- **States:** a brand missing in one of the years → no reference mark, readout "No 2025 figure".
- **Copy guard:** "Indicative · annual points" stays in the foot. No trend line through three years (§6).
- **SR:** the control is a radio group; on change, the summary sentence updates and a polite message says "Showing 2025".
- **Where:** C1. The same stepper pattern applies to C3 when a second subscriber date exists.

### D11. Actor Lens across Warehouse (Should · M)
- **Question:** Q8 "everything about TVBS across these charts", in context.
- **Behaviour:** a sticky control at the top of Warehouse (inside the existing section nav row): **"Highlight: None · ETtoday · Google · Meta · LINE · YouTube · TVBS · SETN · NOWnews"** (`hl=TVBS`). With a Lens on, every chart Relates that actor's marks and dims the rest: V1 chip, V2 tile and profile column, V3 lane (and moves targeting the actor), V4 node and edges, C1 category, C3 column. A chart that does not contain the actor shows a one-line note in its header: "TVBS is not in this chart." Lens is explicit, sticky, in the URL, and cleared with ✕ or "None".
- It is **not** hover-driven across charts (the first spec rejected cross-panel hover; charts are far apart and off-screen highlights are invisible).
- Lens and D6 evidence highlight are mutually exclusive in V3: setting one clears the other, with a polite note.
- **SR:** the control is a radio group labelled "Highlight an actor in every chart"; on change, a polite message: "Highlighting TVBS in 6 charts; not in 1." Dimmed marks keep full names plus "(not highlighted)".
- **Reduced motion:** dimming instant.
- **Where:** Warehouse only. On Harbor the existing "Focus Harbor on {actor}" filter covers this.
- **Check with users first** (§9): it may duplicate the Actor panel for weekly readers.

### D12. Sortable tables and chart/table state in the URL (Must · S)
- **Question:** Q2, Q10; carry-over from UX §4.2, not built.
- **Behaviour:**
  - The ChartFrame Table/Chart toggle writes `view=V3,C1` (chart IDs currently showing the table). Focus stays on the toggle.
  - V3 range writes `range=r90|r12|all` (today local state).
  - DataTable headers become sort buttons (`aria-sort` on the `th`). Order cycles: default → ascending → descending → default. Default is the chart's own order (time descending for moves, stable brand order for C1). URL `sort=V3.lag_days.desc`.
  - Rating columns sort by rating order (Insufficient evidence, Low, Moderate, High) and their header `title` says "Sorted by rating order, not a score". Text columns use locale collation (`Intl.Collator(lang)`, zh uses stroke order).
  - Sorting never reorders the chart (only the table).
- **SR:** sort buttons are named "Sort by {column}"; `aria-sort` announces the state; a polite message "Sorted by Lag, descending".
- **Where:** every ChartFrame table, V2 profile table (columns are outlets; sort the Activity row? No: the profile table is transposed; no sort there).

### D13. Record-based annotations on V3 (Could · S/M)
- **Question:** Q1 and Q6 context: "when were the ratings set, and which weeks were briefed?"
- **Behaviour:** an "Annotations" toggle in the V3 header (default **on**, `v3ann=0` to hide). Three kinds, each from a record and labelled with it:
  1. Brief weeks: a faint band per ISO week that has a brief, labelled with the week ID and status (approved / draft).
  2. Rating dates: a tick on each rated actor's lane at its `rated_date` ("Rated by people on 2026-12-06"). Today all four platforms and three rivals were rated on 2026-12-06, which is after the last move; the axis extends to the run date (2026-12-06) so the ticks are visible.
  3. Watch-next dates from the latest brief, after the run date, as a dashed marker labelled "Watch next (2026-W48 brief): SETN anchors due to leave". This is a date recorded by people in the brief, not a forecast. The axis extends only as far as the latest watch-next date.
- **States:** no briefs / no watch-next → that kind is absent, not empty.
- **SR:** annotations are listed in the summary ("2 annotations: rated on 2026-12-06; watch next 2026-12-10"); not separate tab stops.
- **Reduced motion:** n/a (static).
- **User-written annotations: rejected** (§6).

### D14. Week walkthrough on Port (Could · M)
- **Question:** "brief my boss on this week" (T6), presenting in a meeting.
- **Behaviour:** Port week bar gets **"Walk through this week"**. It opens a slim step bar under the week bar (not a modal, not a coach mark): "Step 2 of 6 · Move · Google · 2026-11-24 · ◀ Back · Next ▶ · ✕ End". Steps come only from the brief's own records, in the page's order: headline → each move in Ships (with its chosen response and cards) → triggers fired → rating changes (step skipped when there are none) → watch next. Each step scrolls to that block and gives it the single 1.2 s outline pulse; nothing else on the page changes. No auto-advance, no timer, no generated narration.
- Draft weeks: the step bar carries "Draft · not yet reviewed" on every step.
- **Keyboard / SR:** ← / → or the buttons step (only while focus is in the step bar); Esc ends and returns focus to the trigger. Each step moves focus to the block's heading and announces "Step 2 of 6: Move, Google, 2026-11-24".
- **Reduced motion:** instant scroll, static outline.
- **Why Could:** Port is already a linear brief; this helps presenters but may be unused. Test first (§9).

### D15. "New since your last visit" on V3 (Could · S)
- **Question:** T1 "what changed", in the chart.
- **Behaviour:** toggle "Mark new since your last visit (this browser)" (`v3new=1`), using the same `tracking.isNew` as the Watch Tower; new moves are Related, others dimmed. Hidden on a first visit (no `previousDay`).
- **Data note:** every event today has `checked_date` 2026-12-06, so on the first later visit all 33 are "new". The toggle reports the count ("33 of 33 new") so the user is not misled into thinking the highlight failed.
- **Where:** V3.

### D16. V2 matrix ↔ profile column link (Could · S, carry-over UX §4.11)
- Hover or focus a rival tile in the matrix → its profile column gets a background tint (no scroll). Reverse: hovering a profile header tints the tile. Local to V2, so it does not break the "no cross-panel hover" rule.

### D17. V3 range presets that reflect the data (Should · S)
- **Question:** Q6/Q10: the presets look broken because "Last 12 months" and "Since Jan 2025" show the same 33 moves.
- **Behaviour:** compute each preset's move count. Show the count in each option ("Last 90 days · 32", "Last 12 months · 33"). When two presets give the same set, keep both enabled (the range label still matters for print and links) but show the counts so the sameness is visible and honest. Default stays "Last 90 days" (matches Watch Tower).
- Month ticks: at the 90-day scale the axis shows one tick ("2026-10") because `tickEvery = 3`. Behaviour need: a tick per month at ≤ 6 months (form detail, handoff §10.1).

### D18. Transponder and Harbor additions (Should · S)
- Transponder actor preview: complete per finish gate (both meters as words, "Set by people, not by this tool", "{n} evidence records"). No new controls on the card: the card stays compact and the meters stay non-interactive.
- KPI tiles: no new interaction, no animation. If the DataViz Engineer adds a moves-per-week sparkline to "Moves in the last 90 days", it is **not** interactive (the tile is already the button) and its values are in the tile's accessible description ("Moves per week, W36 to W49: 1, 0, 2, …").

---

## 6. Rejected ideas (and why)

| Idea | Why not |
|---|---|
| Drag-to-brush on V3 | 33 moves in 13 weeks; presets plus the week scrubber cover it with far better keyboard and touch access. Revisit past about 2 years of moves. |
| Zoom / pan, semantic zoom on V3 or V4 | The data fits at full width. Zoom adds a mode, a reset problem and poor keyboard parity. |
| Clickable legends that toggle series | Hidden affordance; legend keys look like labels; conflicts with "tags are not filters". Explicit header filters do this job (D5, D8). |
| Links or buttons inside tooltips, pinned or "sticky" tooltips | Creates a second, hover-dependent interaction model. The mark itself opens the drawer, which holds every link. Keeps "hover only previews". |
| Cross-chart hover sync | Charts are stacked far apart; off-screen highlights are invisible and on-screen ones read as flicker. The explicit Lens (D11) replaces it. |
| Rival or platform "compare mode" picker | Three rivals and four platforms already sit side by side in V2 and V1. C1's year Compare (D10) is the one comparison that adds information. |
| Rating trend lines, rating history as a line chart, averaged or summed ratings, "2/3"-style scores | Ratings are ordinal and set by people. A line implies numeric distance and a trend. History appears as a dated list only when 2+ rounds exist (D6). |
| Trend lines, regression or forecasts on C1 (3 annual points) or C3 | Rule 1 (no forecasts). Three survey points cannot carry a trend claim. |
| "Most active rival" badge or auto-ranking | Coverage is uneven (NOWnews not reached; rivals checked systematically only from December). A badge would state a conclusion the data cannot support (D7). |
| What-if sliders on ratings or responses | Implies the tool decides or that ratings are adjustable (rule 3). |
| Auto-playing story, scroll-driven "scrollytelling" Warehouse | Weekly expert users scan; autoplay takes control away, fails WCAG 2.2.2 without pause, and scrollytelling breaks print, deep links and scanning. D14 is user-paced and optional. |
| Force-directed, draggable alliance graph | One edge today. Motion with no information. |
| 3D, particles, parallax, ambient motion for "immersion" | Decorative motion competes with data and implies liveness. Immersion here comes from depth: every mark opens its record, and the chart and drawer stay in step. |
| Count-up numbers, draw-on lines, growing bars on load | Implies live or estimated values; delays reading. |
| User-written annotations or notes on charts | Would look like team notes; marks must stay browser-local and personal (UX rule 3); review happens in the review workflow. |
| Sound or haptics on data events | No value for a weekly reading task; distracting in meetings. |
| Sorting the V2 profile table | It is transposed (rows are dimensions, columns are outlets); sorting columns by a text profile is meaningless. |

---

## 7. Priority summary and build order

| ID | Interaction | Questions | Priority | Effort |
|---|---|---|---|---|
| §3 | Chart grammar (objects, readout, keyboard, states, URL) | all | Must | spread across items |
| D1 | Datum readout with record IDs, status, source | Q1 Q5 Q9 | Must | M |
| D2 | Mark → drawer drill-down map (+ Previous/Next in chart order) | Q2 Q5 Q9 | Must | S |
| D3 | One roving keyboard model; Recharts `role="application"` removed; V4 `role="group"` | Q10 | Must | M |
| D4 | Data-driven summaries; no double announcements | Q10 | Must | S |
| D5 | Response-chain highlight + "Moves with answers" filter | Q4 Q9 | Must | S |
| D6 | Evidence trail from Actor panel to V3; "one rating round on record" | Q1 Q5 | Must | M |
| D7 | Coverage and partial-period honesty layer | Q2 Q3 | Must | S |
| D12 | Sortable tables; chart/table and range in URL | Q2 Q10 | Must | S |
| D8 | Response status filter on V3 (chosen / suggested / neither) | Q4 | Should | S |
| D9 | Week scrubber + "See this week on the timeline" from Port | Q6 | Should | M |
| D10 | C1 year stepper, stable order, Compare with previous year | Q7 | Should | M |
| D11 | Actor Lens across Warehouse | Q8 | Should | M |
| D17 | Range presets show their counts; monthly ticks | Q6 | Should | S |
| D18 | Transponder preview completion; KPI sparkline non-interactive | Q1 | Should | S |
| D13 | Record-based annotations (brief weeks, rated dates, watch-next) | Q1 Q6 | Could | S/M |
| D14 | Week walkthrough on Port | T6 | Could | M |
| D15 | New-since-last-visit highlight on V3 | T1 | Could | S |
| D16 | V2 matrix ↔ profile column link | Q2 | Could | S |

**Build order:** D3 → D4 → D1 → D2 → D12 → D7 → D5 → D6 → then Should items (D8, D17, D9, D10, D11, D18), then Could. Keyboard and readout come first because every later highlight and filter reuses the roving layer, the state model (§3.4) and the URL registry (§8).

**Packages:** none new. `@floating-ui/react` (installed) places readouts; Recharts 3 stays with `accessibilityLayer={false}` and a custom roving overlay. If the roving overlay on Recharts proves brittle, the fallback is to draw C1 as hand-made SVG like V3 (no package). Any new package would be a recommendation for the owner to approve first; none is needed.

---

## 8. URL parameter registry (Warehouse and Port additions)

All use `setQuery` with `replaceState`. Existing Harbor keys (`actor, signal, rel, resp, hide, new`) and the panel key `open` are unchanged. Invalid values are dropped with the existing ignored-filters note.

| Key | Values | Page | Item |
|---|---|---|---|
| `view` | comma list of chart IDs showing their table (`V3,C1`) | Warehouse | D12 |
| `range` | `r90` · `r12` · `all` | Warehouse V3 | D12 / D17 |
| `sort` | `{chartId}.{column}.{asc|desc}` | Warehouse tables | D12 |
| `v3chain` | `1` | V3 | D5 |
| `v3resp` | `chosen` · `suggested` · `none` | V3 | D8 |
| `wk` | ISO week `2026-W48` | V3 | D9 |
| `ev` | actor name whose rating evidence is highlighted | V3 | D6 |
| `hl` | actor name (Lens) | Warehouse | D11 |
| `c1y` | loaded year | C1 | D10 |
| `c1cmp` | `1` | C1 | D10 |
| `v3ann` | `0` (annotations hidden; default shown) | V3 | D13 |
| `v3new` | `1` | V3 | D15 |

Example share link: `#/analytics/timeline?range=all&ev=Meta` ("the moves behind Meta's rating"), `#/analytics/figures?c1y=2026&c1cmp=1` ("weekly use and trust, 2026 against 2025").

---

## 9. Validation plan

**Research questions**
1. Does the evidence trail (D6) let readers explain a rating faster and more correctly than the evidence-ID list?
2. Do readers read V2's activity counts as a ranking, and does the coverage caption (D7) stop that?
3. Is the Lens (D11) used, or does the Actor panel already cover "everything about X"? (Decides whether D11 ships.)
4. Do presenters use the week walkthrough (D14)? (Decides whether it ships.)

**Method:** 5 moderated sessions (newsroom strategy or management; at least 2 who read mainly in zh-TW; 1 keyboard-only or screen-reader user if one can be recruited), 30 minutes, think-aloud, screen-only recording with consent. Prototype on the dev build behind a flag; same tasks on the current build for comparison, order counterbalanced.

**Tasks**
1. "Why is Meta not rated? Show the moves behind that." Success: names "cooperation value: insufficient evidence" and opens at least one cited move in under 90 s.
2. "Which rival has been most active?" Success: the answer mentions that NOWnews was not checked (correct reading), not "NOWnews did nothing".
3. "Did anyone answer Google's 24 September move? How long did it take?" Success: finds both answers and states 53 and 68 days.
4. "Which moves has ETtoday chosen a response to in November?" Success: lists the chosen moves for W45–W48 with the right response type.
5. "Did ETtoday's weekly use go up or down from 2025 to 2026, compared with TVBS?" Success: +4 pts vs +5 pts, read from the chart or table.
6. Keyboard-only: tasks 3 and 5 without a pointer.

**Measures:** success, time on task, wrong turns, SEQ per task, one probe per task on who set the rating or chose the response (rule 3), and for task 2, whether the participant ranks rivals by count.
**Ship bar:** ≥ 4/5 success per task; nobody attributes a rating or response to "the system"; nobody ranks NOWnews last on activity after D7; keyboard-only completion of tasks 3 and 5.

**Accessibility checks:** VoiceOver (Safari) and NVDA (Chrome) on V3 and C1: each mark read once, with its full content; no `role="application"`; summaries read; readouts dismiss with Esc; 24 px targets; 200 % zoom. axe on Warehouse in both themes once the owner approves a tool (finish gate item C1).

---

## 10. Handoffs to the Data Visualization Engineer (form decisions this spec depends on)

1. **V3 same-lane response curves:** today links within one lane are flat lines through other dots (Q9). Needs a form that separates them (for example an arc above the lane) and a per-month tick at ≤ 6 months. Behaviour (D5) does not depend on the choice.
2. **Coverage marking on rival lanes** (D7): how to show "before systematic coverage" without implying no activity. Must keep the dots in that span fully legible.
3. **"Chosen in a brief" encoding on dots** (D8): optional; the filter works without it. Must not rely on colour alone (signal colour is already used).
4. **Optional Port 90-day strip** (D9) with a week band.
5. **C1 previous-year reference mark** (D10) and the stable brand order.
6. **YouTube uploads per month** (all / Shorts, Sep–Dec, December partial): the only monthly series for the "YouTube lead" question. If charted, it follows this spec's grammar (bars open `FIG-…`; partial month flagged; no change line against a partial month). Label it as uploads, not audience.
7. **Dimmed state** (§3.4): confirm 35 % opacity plus 1 px `--axis` outline keeps marks perceivable in both themes.

---

## 11. New strings (en / zh-TW)

| Key | en | zh-TW |
|---|---|---|
| `clickToOpen` | Click to open | 點擊開啟 |
| `chartKeysHint` | Use the arrow keys to move between items; Enter opens one. | 使用方向鍵在項目之間移動，按 Enter 開啟。 |
| `noFigureFor` | No {metric} figure for {who} in {period}. | {who} 在 {period} 沒有{metric}數據。 |
| `notHighlighted` | (not highlighted) | （未標示） |
| `partialMonth` | Partial month (to {date}) | 未滿一個月（至 {date}） |
| `outsideCoverage` | Outside checked coverage (added by the team) | 不在系統檢查範圍內（由團隊補入） |
| `coverageCaption` | Rival sources checked systematically from {date}; earlier moves were added by the team. Not reached: {list}. | 對手來源自 {date} 起系統性檢查；更早的動態由團隊補入。尚未涵蓋：{list}。 |
| `sourcesNotReached` | sources not reached | 尚未涵蓋來源 |
| `seeWhichMoves` | {n} moves · see which | {n} 項動態 · 查看明細 |
| `answersMove` | Answers {id} ({date}), {n} d later. | 回應 {id}（{date}），相隔 {n} 天。 |
| `answeredTimes` | Answered {n} times: {list}. | 已被回應 {n} 次：{list}。 |
| `noRecordedAnswer` | No recorded answer. | 沒有記錄到回應。 |
| `allMoves` | All moves | 全部動態 |
| `movesWithAnswers` | Moves with answers | 有回應的動態 |
| `respChosenFilter` | Chosen in a brief | 已於週報選定 |
| `respSuggestedFilter` | Suggested by the rules | 依規則建議 |
| `respNeither` | Neither | 皆無 |
| `showEvidenceOnTimeline` | Show this rating's evidence on the timeline | 在時間軸上顯示此評等的依據 |
| `evidenceBanner` | Highlighted: the {n} moves cited for {who}'s rating (rated by people on {date}). | 已標示：{who} 評等所引用的 {n} 項動態（由團隊於 {date} 評定）。 |
| `figuresCited` | Figures cited: {list} | 引用的數據：{list} |
| `figuresCitedNone` | Figures cited: none | 引用的數據：無 |
| `citedMissing` | {n} cited records are not in the verified data. | 有 {n} 筆引用紀錄不在已驗證資料中。 |
| `citedFor` | Cited for {who}'s rating: | {who} 評等引用： |
| `oneRound` | One rating round on record ({date}). | 目前只有一輪評等紀錄（{date}）。 |
| `clearHighlight` | Clear highlight | 清除標示 |
| `allWeeks` | All weeks | 所有週次 |
| `noMovesWeek` | (no moves) | （無動態） |
| `weekMovesN` | {week}: {n} moves | {week}：{n} 項動態 |
| `seeWeekOnTimeline` | See this week on the timeline | 在時間軸上查看本週 |
| `weekHighlighted` | Week {week} highlighted: {n} moves | 已標示 {week}：{n} 項動態 |
| `inWeekBrief` | In the {week} brief | 列於 {week} 週報 |
| `rangeSwitchedAll` | The range was set to "Since Jan 2025" to show this week. | 為顯示此週，範圍已改為「2025 年 1 月起」。 |
| `compareWithPrev` | Compare with previous year | 與前一年比較 |
| `noEarlierYear` | No earlier year loaded. | 沒有更早年份的資料。 |
| `changeVsPts` | {sign}{n} pts vs {year} | 較 {year} {sign}{n} 個百分點 |
| `changeVsCol` | Change vs {year} | 與 {year} 相比 |
| `orderByLatest` | Order: by {year} weekly use | 排序：依 {year} 每週使用比例 |
| `showingYear` | Showing {year} | 顯示 {year} |
| `noYearFigure` | No {year} figure | 無 {year} 數據 |
| `lensLabel` | Highlight an actor in every chart | 在所有圖表中標示一個對象 |
| `lensNone` | None | 不標示 |
| `lensNotInChart` | {who} is not in this chart. | 此圖表不含 {who}。 |
| `lensAnnounce` | Highlighting {who} in {n} charts; not in {m}. | 已在 {n} 個圖表中標示 {who}；{m} 個圖表不含。 |
| `sortBy` | Sort by {col} | 依{col}排序 |
| `sortedBy` | Sorted by {col}, {dir} | 已依{col}排序（{dir}） |
| `ascending` | ascending | 遞增 |
| `descending` | descending | 遞減 |
| `ratingOrderNote` | Sorted by rating order, not a score | 依評等順序排列，並非分數 |
| `annotations` | Annotations | 標註 |
| `briefWeekAnn` | {week} brief · {status} | {week} 週報 · {status} |
| `watchNextAnn` | Watch next ({week} brief): {label} | 下週關注（{week} 週報）：{label} |
| `walkThroughWeek` | Walk through this week | 逐步檢視本週 |
| `stepOf` | Step {i} of {n} | 第 {i} 步，共 {n} 步 |
| `endWalkthrough` | End | 結束 |
| `markNewV3` | Mark new since your last visit (this browser) | 標示自上次造訪以來的新動態（此瀏覽器） |
| `newOfTotal` | {n} of {total} new | {total} 項中有 {n} 項為新 |
| `presetCount` | {label} · {n} | {label} · {n} |
| `evidenceRecordsN` | {n} evidence records | {n} 筆依據紀錄 |
| `sumV1` | {list}: {verdict} ({coop} cooperation, {comp} competition). Rated by people on {date}. | {list}：{verdict}（合作價值{coop}，競爭壓力{comp}）。由團隊於 {date} 評定。 |
| `sumV2` | {list} are Priority. {unrated} has no monitoring priority yet (Insufficient evidence). | {list} 為優先監測。{unrated} 尚無監測優先級（證據不足）。 |
| `sumV3` | {n} verified moves from {from} to {to} by {k} actors; {m} answered by a later move; {c} have a response chosen in a weekly brief. | {from} 至 {to} 共 {n} 項已驗證動態，來自 {k} 個對象；{m} 項有後續回應；{c} 項已於週報選定回應。 |
| `sumC1` | Weekly use and trust for {k} brands, {year}. ETtoday: weekly use {use} %, trust {trust} %. | {year} 年 {k} 個品牌的每週使用與信任度。ETtoday：每週使用 {use}%，信任度 {trust}%。 |
| `sumC3` | YouTube subscribers on {date} for {k} outlets. One date so far, so no change can be shown. | {date} 共 {k} 家媒體的 YouTube 訂閱數。目前只有一個日期，無法顯示變化。 |

Notes for i18n: `{sign}` is "+" or "−" (U+2212); zh keeps the full-width parentheses already used in the app; `{dir}` uses `ascending` / `descending`. "Suggested by the response rules · not yet assessed" and "Chosen in the {week} brief" reuse the existing keys `suggestedNotAssessed` / `chosenInBrief`.

---

## 12. Acceptance checklist (for the Frontend Developer)

- [ ] Every chart is one tab stop (or ≤ 6 natural stops), arrows move between marks, Enter opens the right panel kind (§3.1), Esc hides the readout, focus returns to the mark after the drawer closes.
- [ ] No element in any chart has `role="application"`; V4 is `role="group"`; no `role="img"` contains focusable children.
- [ ] Each mark is announced once (no live strip duplicating the focused name), with date/period, actor, value or summary, status and source.
- [ ] Every C1/C3 value shows its `FIG-…` ID, period and source in the readout and opens the Evidence panel.
- [ ] Missing values are focusable, say "No … figure", and are never drawn as 0.
- [ ] V3: hovering or focusing a chained move relates its chain and lists lags in the readout; "Moves with answers" filter works and updates the count.
- [ ] Actor panel: "One rating round on record" when there is one round; "Show this rating's evidence on the timeline" highlights exactly the cited `EV-` moves and lists cited `FIG-` IDs.
- [ ] V2 Activity shows the coverage caption and "sources not reached" for NOWnews instead of 0; counts link to the moves.
- [ ] C1: changing the year never reorders brands; Compare shows "± n pts vs {year}" from recorded values only; tween ≤ 250 ms and none under reduced motion.
- [ ] Chart/table, range, sort, Lens, week, evidence highlight and C1 year are in the URL; a pasted link reproduces the view; invalid values show the ignored note.
- [ ] Filters remove marks; highlights dim marks; the two are never mixed.
- [ ] No count-up, draw-on, growing bars, looping or pulsing motion; nothing animates under reduced motion except ≤ 80 ms fades.
- [ ] No rating appears as a number, average, line or score anywhere; rating sorts say "rating order, not a score".
- [ ] Every new string exists in en and zh-TW; nothing implies the tool rated, decided, ranked or predicted.
