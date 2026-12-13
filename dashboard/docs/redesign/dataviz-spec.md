# ET Lighthouse: data visualisation spec (redesign)

Owner: Data Visualization Engineer. Date: 2026-12-11. Status: proposal for owner approval. No app code was changed.

Companions:
- `ui-design-spec.md` (appearance, tokens, ChartFrame 3.24, Meter 3.16, KPI 3.15). This spec follows its tokens and does not change any validated hue.
- `ux-interaction-spec.md` (behaviour, keyboard, motion §6). Where this spec proposes interaction, the UX spec and the UX Researcher's `dataviz-interaction-spec.md` decide behaviour. That file did not exist when this was written, so §6 lists the interaction hooks each chart needs rather than defining them.

Owner's goal: interactive, compelling and immersive data visualisation. This spec reads "immersive" as follows. The reader moves through the week's story (headline, then the move, then the response, then the evidence) inside the charts, with every link one click away and every mark traceable to a record. It does not mean decoration, 3D, ambient motion or tweened data.

Hard limits on every chart:
1. Ordinal ratings (High / Moderate / Low / Insufficient evidence) are never drawn as numbers, never averaged, never placed on a continuous axis, and never interpolated.
2. No invented numbers, no forecasts and no trend lines extended past the data. A derived figure (a difference in percentage points, a count, a day lag) is allowed only when it is computed from loaded records and the chart says how.
3. Ratings and verdicts are always credited to people ("Rated by people · {date}"). No chart may suggest the tool scores or decides.
4. Absence of a mark must mean "no record in a covered period". Periods or sources the collection has not covered are drawn as not collected, never as empty.

---

## 1. The data actually loaded (real release `2026.12.06-real`)

| File | Rows | What it really contains | Consequence for charts |
|---|---|---|---|
| `events.json` | 33 verified moves | 2026-09-01 to 2026-12-05 (6 / 11 / 11 / 5 per month; December is 5 days). Actors: Google 11, Meta 5, YouTube 4, LINE 3, SETN 3, TVBS 2, Government 2, ETtoday 2, CNA 1. 30 of 33 have `target: "market"`. Only **3 `responds_to` links**, and all 3 are a platform following up its own earlier move (Google→Google twice, Meta→Meta). | Lanes are sparse. Response curves never cross lanes in real data. Alliance edges are almost absent. |
| `manifest.json` `coverage` | per source | Platforms covered from 2026-09-01, **except LINE (from 2026-12-04)**. Rivals: **TVBS from 2026-12-03, SETN from 2026-12-04, NOWnews never reached**. Earlier rival moves are team-added. 2025-01-01 to 2026-08-31 is "pending" (not collected). | **The single biggest honesty risk.** An empty rival or LINE lane before December means "not collected", not "quiet". No chart reads `coverage` today (`grep coverage src/**/*.jsx` finds nothing). |
| `verdicts.json` | 4 | One rating round per platform, all dated 2026-12-06. Google, LINE, YouTube: Moderate / Moderate → Both. Meta: Insufficient evidence / Moderate → no verdict. | No rating history yet: V1's ghost "previous" chips never appear. 3 of 4 platforms sit in the same V1 cell. |
| `outlets.json` | 4 | ETtoday (draft, unrated), NOWnews (all Insufficient evidence), TVBS (High / Moderate → Priority), SETN (Moderate / Moderate → Priority). Response likelihood is Insufficient evidence for every rival. | V2 has 2 rated rivals, both in one quadrant; 3 quadrants are empty. |
| `figures.csv` | 85 | `weekly_use_pct` and `trust_pct`: 7 brands × 2024–2026 (Yahoo News has **no trust figure**). `youtube_subscribers`, `youtube_views`: **one snapshot (2026-12-05)** for 4 outlets. `youtube_videos`: monthly, 2026-09 to 2026-12, `all` and `shorts`, 4 outlets (**December is partial, to 12-05**). `app_rating`: one snapshot, App Store (ETtoday "3", reported to whole units) and Google Play (3.73, 4.57). **No `traffic_share_pct` rows.** | C2 is always empty. C3 is always a single period. The only real monthly series (uploads) and the app ratings are drawn by no chart; they are buried as prose in the V2 profile table ("YouTube uploads 723 / 878 / 957 a month"). |
| `recommendations.json` | 9 | 5 approved, 4 draft; 1 approved `players` lever (SETN). | V4's "alliance options" list has 1 item. |
| `watch_briefs.json` | 4 weeks | W45–W48. `rating_changes` always empty; `triggers_fired` lists platform-move triggers. Only W48 approved. | A weekly rhythm exists (4 weeks) and is the natural time unit for Harbor. |

The fictional sample (`?data=sample`) has 140 monthly subscriber rows and traffic-mix rows. The charts were designed against it, which is why they misbehave on the real release. Every chart below has a rule for both cases: what it draws now, and what it switches to when the data grows.

Volume: tens of marks everywhere. **SVG throughout; canvas or WebGL are not needed** and should not be considered unless events pass about 2,000.

---

## 2. Inventory and audit

Shorthand: **Q** = the question it answers; **Fit** = chart type and encoding against data and question; **Honesty**; **Colour**; **Labels**; **Density / responsive**.

### 2.1 Harbor: KPI tiles (`src/views/Harbor.jsx` `Kpis`)
- **Q:** How big is this watch? Four counts: moves in 90 days (32), high-relevance moves (14), action cards awaiting review (4), platforms rated (3/4).
- **Fit:** Plain counts are the right form. "3/4" reads like a score or a fraction of quality. It means 3 of 4 platforms have a verdict other than "none".
- **Honesty:** "Moves in the last 90 days: 32" ignores coverage. Rivals were collected for 3 of those 90 days and NOWnews for none, so the number is mostly platform activity. It needs a qualifier ("platforms 90 days · rivals since 12-03").
- **Missing:** No time dimension at all. The reader can't tell whether 32 is busy or quiet.
- **Labels / responsive:** Fine. The `<dl>` semantics are good.

### 2.2 Harbor Transponder: rating meters (`Transponder.jsx` `VerdictCard`, `ui.jsx` `Rating`)
- **Q:** What are this platform's two ratings and its verdict?
- **Fit:** A three-segment ordinal meter is a good choice: discrete steps, no numeric axis.
- **Defect (seen live):** in `inline` + `showLabel` mode the value word ("Moderate") is `sr-only`. Sighted readers get only a label and segments, with **no gap between them** ("Cooperation value▬▬▭"). The level must be read from segment fill, and 2 of 3 filled segments invites "66 %". Spec 3.16 requires a visible value label.
- **Honesty:** The Insufficient-evidence meter (Meta) is drawn as three dashed empty boxes. That is good, but at 16 px wide the dashes blur into a grey smear (seen live). It needs the word.
- **Colour:** Cooperation is partner blue and competition is rival red. That is fine and is paired with labels.
- **Missing:** No history (only one round exists). No "rated by" name in Summary mode beyond the date.

### 2.3 V1 verdict board (`FrameworkViews.jsx` `V1VerdictGrid`)
- **Q:** Which platforms are partners, rivals or both?
- **Fit:** A 4×4 ordinal grid of cooperation × competition is the honest form (categorical cells, not a scatter). Keep it.
- **Density:** 16 cells for 4 chips. 15 cells are empty and 3 chips share one cell (seen live). The tinted cell washes dominate, so the reader sees a colour quilt before the platforms.
- **Honesty:** Chips inside a cell are flowed, not positioned, which is correct (no false within-cell precision). The "Insufficient evidence" row and column are hatched, which is correct. The "previous" ghost has no data to show yet. The `title` tooltip on cells names a verdict for empty cells, which is fine.
- **Colour:** The partner-blue and both-violet cell washes are hard to tell apart under protanopia (§2.11). Text labels exist only in the legend, not in the cells.
- **Responsive:** `min-width: 560px` gives horizontal scroll at 390 px. Acceptable, but a mobile list form is better.

### 2.4 V2 competitor matrix and rival profile (`V2CompetitorMatrix`)
- **Q:** Which rivals deserve the closest watch, and how do they compare?
- **Fit:** The 2×2 quadrant is fine as a categorical frame. The profile table is where the quantitative comparison lives, but as **prose in table cells**: "YouTube uploads 723 / 878 / 957 a month… Shorts 547 / 626 / 746", "Weekly online use 36% / 34% / 38%". These are the richest comparable series in the release, and they are unreadable as comparisons.
- **Honesty:** The **Activity row** ("moves per quarter, last 4 quarters") counts verified events. Rival collection covers 3 days, NOWnews 0, and earlier rival moves are ad hoc, so the counts compare collection effort, not rival behaviour. NOWnews shows `0` where it should show "not collected". This is the most misleading number in the app.
- **Density:** 3 of 4 quadrants empty. Two tiles show "Response likelihood ▭▭▭ Insufficient evidence", which is honest.
- **Responsive:** The profile table scrolls horizontally on desktop (SETN column clipped at 1440, seen live).

### 2.5 V3 action–response timeline (`Timeline.jsx` `TimelineLanes`, `V3Timeline`)
- **Q:** Who moved when, and who answered whom, how fast?
- **Fit:** Swim lanes by actor with dots on time are the right form. Keep them.
- **Honesty problems:**
  1. **Response links between moves on the same lane draw as flat lines** (cubic curve with y1 = y2). All 3 real links are same-lane, so they read as duration bars ("Google was busy from Sep 24 to Dec 1"). Two Google links overlap on one segment, and the lag labels are suppressed (`|y2−y1| > 4` fails), so the "how fast" part of the question is invisible.
  2. **No coverage encoding.** The LINE, TVBS, SETN and NOWnews lanes look quiet; they were simply not collected. "Since Jan 2025" draws 20 months of empty plot that is entirely "pending collection".
  3. **Dot size is relevance (ordinal)** with radii 3.5 / 5 / 6.5. Area ratio 1 : 2 : 3.4 overstates High. Size for an ordinal is acceptable only with fewer, clearly distinct steps (see §4 V3).
- **Axis:** At 90 days with `tickEvery = 3` there is **one tick label ("2026-10")** for the whole axis (seen live). Readers can't date a dot without hovering.
- **Colour:** Signal is encoded by fill hue only. **Cooperation (blue) and Both (violet) collapse under protanopia** (ΔE 5.5 light, 3.2 dark; §2.11). Neutral `#94a3b8` dots are 2.56:1 on white with no label, which breaks the UI spec's own rule ("never the only cue"). ETtoday's two neutral moves are the smallest, palest dots on the page.
- **Interaction:** Hover writes to a strip under the chart. Click opens the Move panel (good). The native `<title>` duplicates the strip.
- **Responsive:** At 390 px the zh header collapses the title to one character per line beside the range control, and dots collide (seen live in a 390 px frame). `LEFT = 104` px is fixed.

### 2.6 V4 alliance map (`V4AllianceMap`)
- **Q:** Who is allying with whom, and what alliance options does ETtoday have?
- **Fit:** A node-link diagram for **one edge** (LINE → "Other partners"). The large ink ETtoday node sits in the centre with **no edges**, which visually implies ETtoday is central to an alliance network it is absent from. The filter (`target !== 'market'`) drops Google's two alliance moves (News AI Lab, 400-publisher pilot) because their target is "market". So the map omits the most important alliance activity in the release.
- **Labels:** The note says "Blue lines involve ETtoday" but ETtoday lines are ink (the token was re-aliased); the copy is stale. The edge label shows "2026-11" only.
- **Verdict:** The chart is not justified by the data. Replace it (§4).

### 2.7 C1 weekly use and trust (`FigureCharts.jsx` `C1UseTrust`)
- **Q:** How does ETtoday's reach and trust compare with other brands?
- **Fit:** Grouped bars of two different measures (weekly use: % of all respondents; trust: % of those aware of the brand) on one axis invite a use-vs-trust bar comparison that is not like-for-like. The **year selector hides the 3-year change**, which is the actual story (ETtoday use 36 → 34 → 38; trust 51 → 49 → 46).
- **Honesty:** Zero baseline and value labels are good. **Yahoo News has no trust value and simply shows no bar**, which reads as "zero" or "forgot". It must say "not measured". The "Indicative · annual points" tag is good. There is no caution that 1–2 point year-on-year moves may be within survey error.
- **Colour:** The trust series is `--neutral-1` `#94a3b8`, a whole data series below 3:1. Value labels rescue it, but it reads as "disabled".
- **Labels:** Only TVBS and SETN have logos on the axis. ETtoday is bolded (good). EBC, LTN and UDN are plain.

### 2.8 C2 ETtoday traffic mix (`C2TrafficMix`)
- **Q:** How much of ETtoday's traffic comes from owned vs platform channels?
- **Data:** None in the real release. The card is a permanent empty box that leaves a hole in the two-column grid (seen live).
- **Fit when data exists:** A 100 % stacked horizontal bar per year is acceptable for 4 parts. Owned blues against platform orange and amber is a good semantic split.

### 2.9 C3 YouTube subscribers (`C3YouTube`)
- **Q:** How does ETtoday's YouTube audience compare and trend?
- **Data:** One snapshot. The card correctly falls back to a one-row table with "Chart appears once there are two periods". That is honest but dead: a sorted bar of 4 values is the obvious chart, and lifetime views and monthly uploads sit unused next to it.
- **When data exists:** The line chart with end labels and collision avoidance is good. Note that series-2 vs series-4 (TVBS vs NOWnews) is ΔE 11.4 under deuteranopia in dark mode; the end labels carry it.

### 2.10 Port weekly brief (`WatchBrief.jsx`)
- Rating changes use `from → to` inline meters (good form) but are always empty in real data. No chart of the week's moves. The week is the reader's unit of attention and has no visual.

### 2.11 Colour-vision check (Machado 2009, severity 1.0; CIELAB ΔE76; script in `/tmp/dvcheck/cvd.py`)

| Pair | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| cooperation (partner) vs both, light | 31.2 | **5.5** | **10.4** | — |
| cooperation (partner) vs both, dark | 29.4 | **3.2** | 14.9 | — |
| rival vs series-2 (orange), light | 22.0 | 23.9 | 16.2 | **11.3** |
| series-2 vs series-4, dark | 33.9 | 20.0 | **11.4** | 31.0 |

A ΔE below about 10–12 is not reliably distinguishable for a small mark. **Keep every hue** (they are contrast-validated); fix this with **redundant encoding**: shape for signal, labels for verdicts and series. No hue change is truly needed.

### 2.12 Top issues (ranked)
1. **Coverage gaps drawn as inactivity:** V3 lanes, the V2 Activity row, and the Harbor KPI "moves in 90 days". NOWnews shows 0 instead of "not collected".
2. **V3 same-lane response links render as flat bars**, hiding the lag and implying duration.
3. **Signal hue alone on V3 dots**; partner vs both fails protanopia; neutral dots are under 3:1 and unlabeled.
4. **V4 map shows an isolated ETtoday node and one edge, and drops Google's alliance moves.** The form is not justified.
5. **The best numeric series are buried in prose** (V2 profile table: uploads, Shorts, use and trust history), while C2 is permanently empty and C3 is a one-row table.
6. **C1 hides the 3-year change behind a year select** and mixes two non-comparable measures in one grouped bar; Yahoo's missing trust is silent.
7. **Meter value words are hidden visually** on the Transponder; the label and segments touch.
8. **V3 axis has one tick at 90 days**; the zh mobile header breaks.
9. **Nothing on Harbor shows time or the week's key move visually**: the headline is text only, and the reader's weekly unit (brief week) has no chart.

---

## 3. Redesigned visualisation set at a glance

| ID | Where | Decision | Form | Compelling moment |
|---|---|---|---|---|
| **H1 Week ribbon** | Harbor, under Headline + KPIs | **Add** | 13-week unit strip: one glyph per verified move, stacked per week, signal by shape + hue, uncovered spans hatched | The headline's move is ringed and annotated in its week; hovering a week lights its moves in the Watch Tower |
| **KPI tiles** | Harbor | **Change** | Same counts, with coverage qualifier; "3 of 4" with 4 pips | Click narrows the Watch Tower and the ribbon together |
| **Meter** | Transponder, V2, Port, panels | **Change** | Visible value word; optional round history pips | — |
| **V1 Verdict board** | Analytics | **Keep, restyle** | 4×4 ordinal grid, verdict *regions* labelled in place, quiet empty cells | Focus a chip: its region outlines, its evidence count and rater appear; with ≥2 rounds a step arrow shows the move |
| **V1b Rating ledger** | Analytics (under V1), Actor panel | **Add** | Per-platform round-by-round ordinal strip (columns = rating dates) | "First round: history starts at the next rating" now; later, the round where a verdict flipped is marked |
| **V2 Matrix** | Analytics | **Keep, trim** | 2×2 with empty quadrants collapsed to a label | — |
| **V2b Rival scoreboard** | Analytics (replaces prose numbers in V2 table) | **Add** | Small multiples: uploads per month (bars) and Shorts share (dot-line), shared scales, partial month marked | TVBS uploads more than 5× ETtoday (5,382 vs 957 in November) shown as length, side by side |
| **V2 Activity row** | V2 table | **Change** | "Moves recorded · collected since {date}" or "not collected" | — |
| **V3 Moves & responses** | Analytics, Actor panel | **Keep, rebuild marks** | Swim lanes with coverage bands, monthly or weekly ticks, signal shapes, same-lane arcs with lag labels, week bands | Focus a move: its arc draws in, lag label shows, linked list row highlights; the brief's key move carries an annotation flag |
| **V4 Alliances** | Analytics | **Replace** | "Alliance moves" ledger: dated strip of alliance/partnership moves (all targets) + options list; node-link only when ≥5 named pairs | Google's AI Lab and 400-publisher pilot appear, which the map hid |
| **C1 Reach and trust** | Analytics | **Replace** | Two-panel dot plot (use \| trust), 2024 → 2026 per brand, sorted, ETtoday row emphasised | ETtoday: use up 4 pts since 2025 while trust down 3 pts, annotated from the data |
| **C2 Traffic mix** | Analytics | **Keep form, hide when empty** | 100 % stacked bars; card absent (listed under "Awaiting data") until rows exist | — |
| **C3 YouTube reach** | Analytics | **Change** | Snapshot: sorted bars for subscribers + lifetime views; line chart auto when ≥2 periods | Snapshot reads instantly; ETtoday's gap to TVBS and SETN is length |
| **C4 App store ratings** | Analytics (Figures) | **Add (small)** | Dot plot on a fixed 1–5 axis, two stores | — |
| **Port week strip** | Port | **Add** | The H1 ribbon zoomed to one week (7 day columns) | Moves in the brief, triggers fired flagged |

Removed: none of the IDs. V4 changes form, keeping its ID and anchor.

---

## 4. Specifications per visualisation

Shared rules (frame, axes, tooltip, states, a11y, palette) are in §5 and are not repeated here.

### H1 Week ribbon (new, Harbor)
- **Question:** "What happened this watch, week by week, and where is this week's key move?"
- **Data:** `events.json` verified moves in the last 13 ISO weeks to `run_date`; `watch_briefs.json` weeks; `manifest.coverage`; `manifest.headline_*` plus the latest brief's moves for the key move.
- **Form:** A horizontal strip of 13 week columns. Each move is **one glyph** (unit chart: no aggregation, so a count is visible as glyphs and needs no axis). Glyphs stack upward inside their week, ordered cooperation, both, competition, neutral, so stacks read as composition. The week label sits below (`W45`, with the Monday date on hover and in the table). Weeks that have a brief get a small underline tick, labelled "Brief" in the legend.
- **Encodings:** x = ISO week (ordinal, equal width). Stack height = count (each glyph 10 px with a 2 px gap, so length is honest). Shape + hue = signal (§5.7). Relevance High = glyph outlined in `--ink` 1.5 px. **No size encoding.**
- **Coverage:** For each week, if any actor group was not collected for part of it, draw a hatched band behind the column's upper area with a footnote marker. The legend says "Hatched: some sources not collected (rivals from 12-03, LINE from 12-04, NOWnews not reached)". The text comes from `coverage`, never hard-coded.
- **Annotation (the compelling moment):** The move behind the approved headline gets a ringed glyph and a one-line leader label: actor + 6–8 word short summary ("TVBS · election-night live stream"). If the headline isn't approved, no annotation; the slot shows "Headline pending".
- **Linking:** Hover or focus a week to highlight its glyphs and emphasise the same moves in the Watch Tower (others dim to 40 %); click filters the Watch Tower to that week (behaviour owned by the UX specs). Click a glyph to open the Move panel.
- **States:** fewer than 2 weeks of data gives no ribbon (the KPIs carry it). A loading skeleton shows 13 empty week slots.
- **Responsive:** Under 640 px show the last 8 weeks with a "13 weeks" toggle. Columns are at least 24 px wide.
- **Why it is honest:** Each glyph is a record. No smoothing, no rate, no "activity score".

### KPI tiles (change)
- "Moves in the last 90 days: 32" gets a `text-label` qualifier under the label, generated from `coverage`: "Platforms since 09-01 · rivals since 12-03". This applies whenever any source group's `covered_from` is later than the window start.
- "Platforms rated: 3/4" becomes **"3 of 4"** with four 8 px pips (filled = has verdict). The tooltip names the unrated platform ("Meta: no verdict yet").
- No sparkline in tiles; H1 carries the time view. That avoids two competing mini-charts.

### Meter (change, `ui.jsx` `Rating`)
- Always render the value word visibly (`text-label font-semibold`), including `inline` + `showLabel`. Add `gap-2` between label and track (fixes the live "value▬▬▭" collision).
- Insufficient evidence: show the word "Insufficient evidence" in italic `--muted`, and replace the three dashed boxes with **one dashed track** spanning the three-segment width (no illusory segments).
- Optional `history` prop: up to the last 4 rounds as small pips before the track, oldest at left (High ●●●, Moderate ●●, Low ●), with dates in the tooltip. Render only with 2 or more rounds.
- Never print a fraction, percent or number next to a meter.

### V1 Verdict board (keep, restyle)
- **Grid stays** 4 × 4 (Insufficient evidence, Low, Moderate, High), High at the top and right.
- **Regions instead of washes:** Cells keep a very light verdict tint (`-soft` at 35 % instead of 70 %). Each contiguous verdict region is outlined by a 1 px verdict-colour border with **an in-place region label** in the top-left cell of the region (VerdictBadge `sm`: Partner, Rival, Both, Low priority; No verdict on the hatched row and column). Hue then never stands alone (fixes the protan blue/violet issue), and the reader sees "zones", not 16 boxes.
- **Chips:** logo + name, border in verdict colour plus the verdict icon (from `VERDICT_ICON`) at 12 px. When 3 or more chips share a cell, stack them vertically in a fixed order (alphabetical); chip position within a cell carries no meaning, and the legend says so ("Position inside a cell has no meaning").
- **Rated-by line** under the grid: "Rated by people · 2026-12-06 · 4 platforms · approved by {name}". It replaces the generic source line duplicating it.
- **History (when 2+ rounds exist):** a ghost chip at the previous cell, with a single orthogonal step arrow (horizontal then vertical, never diagonal, so it reads as category steps, not distance) from ghost to current. It shows on chip focus or hover; under the "Show changes" toggle all arrows show at once. Arrival animation: none (UX §6: data changes are instant). The arrow itself is static.
- **Focus moment:** focusing a chip outlines its region, dims other chips to 40 %, and shows a callout below the grid with the two meters, the verdict, the reason (clamped to 2 lines), the evidence count and "Open {platform}". Behaviour per the interaction spec.
- **Mobile (<640 px):** replace the grid with a list grouped by verdict region (badge heading, then chips with meters). Same data, no horizontal scroll.

### V1b Rating ledger (new, under V1 and in the Actor panel)
- **Question:** "How have this platform's ratings moved over rating rounds, and who rated them?"
- **Form:** One row per platform. Columns are **rating rounds in date order** (not a time axis, because rounds are irregular and the change happens at a round, not between rounds). Each cell holds two stacked mini meters (cooperation, competition) with value words, and the round's VerdictBadge. A column header gives the date and approval state (DraftTag when draft).
- **Change marking:** where a verdict changes between consecutive rounds, the later cell gets a 2 px ink left rule and the label "Changed". No connecting line between rounds (a line would imply a continuous path between ordinal states).
- **Now (1 round):** a single column, with a quiet note: "First rating round. History starts at the next rating." This is honest and it tells the reader the feature exists.
- **Also for rivals:** the same component with market commonality, resource similarity and response likelihood.

### V2 Competitor matrix (keep, trim)
- Empty quadrants collapse to a one-line label row ("Potential competition: none rated") and the populated quadrant expands. The 2×2 axes and labels stay visible as a small key, so the frame is still legible.
- Tiles keep their meters (with the Meter fix). Unrated rivals (NOWnews) are listed under the matrix with "Insufficient evidence on both ratings · source not reached", taking the "not reached" fact from `coverage.not_reached`.

### V2b Rival scoreboard (new; the numbers move out of the profile prose)
- **Question:** "How do the outlets compare on what we can actually measure?"
- **Panels** (small multiples, one column per outlet with ETtoday first, then TVBS, SETN, NOWnews; shared y per row):
  1. **Uploads per month**: vertical bars, months 2026-09 to 2026-12, zero baseline, shared y across outlets. The partial month (December, to 12-05) is drawn as an **outline-only bar** labelled "to 12-05". It is never connected or compared as a full month. Value labels on top.
  2. **Shorts share of uploads**: computed as shorts ÷ all per month (a derived percentage; the method appears in the panel note and in the table). Dots joined by a line for full months only, on a fixed 0–100 % axis. The partial month is a hollow dot, unjoined.
  3. **Snapshot row** (as of 2026-12-05): subscribers and lifetime views as horizontal bars sharing one scale across outlets, plus app ratings (see C4) as text with store names.
- **Why shared scales:** management needs to see that TVBS uploads more than 5× ETtoday and about 17× NOWnews (November). Independent scales would make NOWnews look like TVBS. Where a small series becomes illegible, the value label carries it.
- **Profile table:** cells keep the qualitative text. Numeric facts become references to V2b ("see scoreboard"), so the table stops being the place numbers are read.
- **Activity row (change):** "Moves recorded" shows the count **plus the collection window** ("2 · collected since 12-03"), or **"Not collected"** when the source was never reached (NOWnews). Drop the "last 4 quarters" framing until collection spans 4 quarters. If the window is under 30 days, show the count in `--muted` with the note "Too short a window to compare".

### V3 Moves and responses (keep, rebuild the marks)
- **Lanes:** ETtoday first (tinted band, as now), then platforms, rivals, reference, Government, Other. Sticky lane labels on horizontal scroll.
- **Coverage bands (new, mandatory):** behind each lane, spans where that actor's sources were not collected are drawn as a light diagonal hatch (`--rule` at 60 %, the same hatch as V1's insufficient cells) with a lane-end label "not collected before 12-03" or "not reached". The "Since Jan 2025" range shows the pending span 2025-01 to 2026-08 hatched across all lanes with one centred label "Collection pending for this period". Team-added moves inside an uncovered span still draw (they are verified records); the legend explains "Moves can appear in hatched spans when the team added them by hand."
- **Time axis:** UTC month ticks every month for ranges up to 12 months; every quarter beyond. Week ticks (minor, no labels) at 90 days. Label format `Oct` / `10月`, with the year on January and on the first tick. ISO **brief weeks** are drawn as alternating very light column bands (`--surface-2`) labelled `W45`… at the top, so moves read in the reader's weekly unit.
- **Marks:** signal by **shape + hue** (§5.7). Relevance by **two sizes plus an outline**: Low and Moderate at 8 px, High at 11 px with a 1.5 px `--ink` outline. That gives three distinguishable steps without area exaggeration; the legend shows all three. Minimum hit target 24 × 24 px (invisible hit circle).
- **Response links (fix):**
  - Different lanes: keep the S-curve.
  - **Same lane: an arc above the lane** (quadratic, height proportional to `log(lag_days)`, capped at 0.8 lane height), so it can never be mistaken for a bar. Multiple arcs from one source nest by lag.
  - Lag label always on the arc apex ("53 d"), with `paint-order: stroke` halo. Collision rule: if two labels' boxes overlap within 28 px, keep the shorter lag visible and show the other on focus only.
  - Arrowhead (4 px) at the answering move, so direction is explicit.
- **Annotation layer:** the approved headline's move gets a flag marker above its dot with a 1-line label (as H1). Fired triggers from the latest brief get a small ink tick under the dot. Annotations are toggleable ("Annotations on/off", default on) and are always derived from `watch_briefs.json` and the manifest, never free text.
- **Detail strip:** keep (it is the aria-live channel). Remove the duplicate native `<title>` once the shared tooltip exists (§5.5), to avoid double announcement.
- **Focus moment:** focusing a move draws its arcs in at full ink (opacity transition `--dur-fast`, no path tween), shows lag labels, and highlights the matching row in the table view and in the Watch Tower if both are on screen.
- **Responsive:** under 640 px the lane label column narrows to the logo + a 3-letter abbreviation (the full name stays in `aria-label` and the tooltip), and the default range drops to 90 days. The ChartFrame header puts controls on their own row below the title at <640 px (fixes the one-character-per-line zh title).

### V4 Alliances (replace the node-link map)
- **Question:** "Who is forming alliances that affect ETtoday, and what are ETtoday's options?"
- **Form now:** an **alliance ledger**, a single dated strip (same time axis as V3) of every verified move with `action_type = alliance_partnership`, **regardless of target** (fixes the dropped Google moves), plus alliance-relevant `ai_technology` moves where the summary names a partner (decided by people at tagging time; the chart does not guess). Each item: date, actor logo + name, a partner text label (from a new optional `partner_name` field; until it exists, the summary's first clause), and the signal shape.
- **Options:** below it, the approved `players`-lever action cards as now (1 item: SETN), with the action sentence as a link to the card.
- **Switch rule:** render the node-link diagram only when there are 5 or more alliance records with a named, structured partner on both ends. When it returns: ETtoday's node is ink but **the same size as other nodes**, sized by nothing; edge width = number of records (integer steps 1.5 / 3 / 4.5 px, legend shown); unconnected nodes are not drawn.
- Fix the stale note ("Blue lines involve ETtoday") in both languages.

### C1 Reach and trust (replace grouped bars)
- **Question:** "How have ETtoday's reach and trust moved against other brands, 2024 to 2026?"
- **Form:** Two side-by-side dot-plot panels sharing rows: **Weekly use (%)** on the left and **Trust (%)** on the right, each with its own x axis from 0 to 60 % (a 0 baseline keeps the dots honest about magnitude, and both axes share the same domain so panel widths compare). Rows are brands sorted by 2026 weekly use.
- **Per row:** a hollow ring for 2024 (`--muted` stroke), a small tick for 2025, and a filled dot for 2026, joined by a thin line from 2024 to 2026 with an arrowhead toward 2026 (direction of change). ETtoday's row has a `--surface-2` band, an `--ink` 600 label, and its dots in `--series-1`; other brands' dots use `--ink-2`. Hue therefore marks "us vs them", not years.
- **Values:** 2026 value labelled right of the dot. Earlier years go in the tooltip and table.
- **Missing:** Yahoo News trust shows a dashed empty row segment with the text "Not measured" in `--muted` italic. Never a blank.
- **Annotation (the compelling moment):** one computed sentence above the panels, in `--ink-2`: "ETtoday: weekly use 38 % (+4 pts on 2025); trust 46 % (−3 pts)". It is generated from the figures; when any input is missing the sentence is omitted. Next to it, a fixed caution: "Survey estimates; changes of a few points may be within sampling error." (No margin is stated because the source file has none.)
- The year selector is removed (all years are visible). The table view keeps every year.

### C2 Traffic mix (keep the form, change the empty behaviour)
- When `traffic_share_pct` has no rows, **do not render the card** in the Figures grid. Add a one-line "Awaiting data" list at the end of the Figures section: "C2 ETtoday traffic mix: no verified figures yet (EMI annual report)". The grid no longer has a hole.
- When there are rows: 100 % stacked horizontal bars per year, owned (blues) left and platform (orange, amber) right, with a bracket above the owned segments labelled "Owned {n}%" (sum computed). Labels inside segments when the segment is 7 % or more, otherwise in a leader label. One year only gives a single bar plus the table, no "trend".

### C3 YouTube reach (change)
- **Fewer than 2 periods (now):** "YouTube reach · as of 2026-12-05". Two aligned horizontal bar panels, **Subscribers** and **Lifetime views**, outlets sorted by subscribers, zero baseline, value labels (`3.34M`, `9.54B`; one decimal for M, two for B), and ETtoday's bar in `--series-1` with the others in `--ink-2` at 60 %. This replaces the one-row table. The note says "Snapshot: trend appears after the next collection."
- **2 or more periods:** the current line chart with end labels, ETtoday stroke 2.5 px. Add **point markers on every observation when there are 6 or fewer periods**, so nobody reads interpolation as data. Y axis from 0 by default; a "Zoom to range" toggle may drop the zero only with an axis break mark and a "y axis does not start at 0" label.

### C4 App store ratings (new, small)
- **Form:** a dot plot on a fixed axis from 1 to 5 stars (the full scale, so no truncation), one row per outlet, an App Store dot (filled) and a Google Play dot (hollow), shape-coded, with value labels. Values print **as reported**: ETtoday App Store "3" (the store reports whole stars here) and Google Play "3.7". Never "3.0", and never more decimals than the source has meaning for (one).
- **Note:** "Store ratings as of 2026-12-05; scales differ in rounding between stores."

### Port week strip (new)
- H1 zoomed to the brief's week: 7 day columns, same glyphs, the brief's assessed moves outlined, and the brief's `triggers_fired` marked with a tick and listed beside the strip. Shown above the brief's move list.

---

## 5. Shared chart system

### 5.1 Frame (`ChartCard` → ChartFrame, UI spec 3.24)
Keep the UI spec frame. Additions:
- **Header:** title (or question) + controls on one row at 640 px and wider; **at under 640 px controls wrap to their own row** under the title (fixes the zh V3 collapse).
- **Takeaway line (optional):** a `text-meta text-ink-2` sentence under the header, **generated from data** (C1 annotation, H1 key move). It is omitted when inputs are missing. Never hand-typed into a component.
- **Coverage line (new, foot):** "Collected: platforms from 09-01 · rivals from 12-03 · NOWnews not reached", generated from `manifest.coverage` for charts that use `events.json` (H1, V2 Activity, V3, V4).
- **People credit (foot, rating charts):** "Rated by people · {date}" on V1, V1b and V2. Never "computed", "score" or "model".

### 5.2 Axes and gridlines
- Tick text 11 px `--muted`; axis line `--axis`; gridlines `--grid` (horizontal only for vertical bars, vertical only for horizontal bars and dot plots). No minor gridlines.
- **Baselines:** bar charts always start at 0. Dot plots and lines start at 0 by default; a non-zero baseline needs an explicit toggle, a break mark and a label (§4 C3).
- **Percent axes** show `%` on ticks; fixed domains where the measure is bounded (0–100 % shares, 1–5 ratings).
- **Time axes** use UTC month boundaries (`d3-time`-style intervals; see §7). zh labels are `10月`, with the year on January.
- **Ordinal axes** (V1, V2) are category bands with text labels only; no tick marks, no numbers.

### 5.3 Marks
- Bars: max 22 px thick (vertical) or 30 px (horizontal), 3 px end radius on the value end only, separators `--surface` 1 px in stacks.
- Lines: 1.75 px; the focal entity 2.5 px; point markers when there are 6 periods or fewer.
- Dots: 8 px default, minimum 24 px hit target.
- **Partial periods** (current month or week not complete): outline-only bar or hollow dot, never joined to complete periods, labelled "to {date}".

### 5.4 Legend
- Above the plot, as UI spec 3.24. **Prefer direct labels** (end labels, in-place region labels, value labels); keep a legend only for encodings that can't be labelled in place (signal shapes, relevance outline, hatch).
- Every legend that uses hue shows the **shape too** (§5.7). The hatch key "Not collected" appears whenever any hatch is drawn.

### 5.5 Tooltip
- One shared `ChartTooltip` look for Recharts and hand-drawn SVG (a positioned HTML layer via `@floating-ui/react`, already a dependency).
- Content order: **value first** (or the move summary for events), then name, then period or date, then source ID (`FIG-0047` / `EV-…`) in Detail mode. For ratings: the word only, plus "Rated by people · {date}".
- It appears on hover (after 0 ms) and on keyboard focus; Esc dismisses it; it is hoverable (WCAG 1.4.13). It never holds the only copy of information that the chart or the table lacks.

### 5.6 Annotation
- One component, `Annotation`: a 1 px `--ink-2` leader, a 4 px end dot, and a label `text-label --ink` with a `--surface` halo. Max one primary annotation per chart, plus trigger ticks.
- Sources allowed: the approved headline move, `triggers_fired`, verdict changes between rounds, and computed differences. Forbidden: forecasts, editorial adjectives ("surging"), anything not traceable to a record.
- Toggle "Annotations" per chart (default on); the state lives in the URL per the interaction spec.

### 5.7 Data palette usage (values unchanged)

| Encoding | Hue token | Redundant cue (mandatory) |
|---|---|---|
| Signal: cooperation | `--partner` | **circle** ● |
| Signal: competition | `--rival` | **triangle** ▲ (point up) |
| Signal: both | `--both` | **diamond** ◆ |
| Signal: neutral | `--neutral-1` fill + `--muted` 1.5 px stroke | **hollow ring** ○ (the `--muted` stroke lifts it to ≥3:1 on both surfaces; this is a stroke-token use, not a hue change) |
| Verdict regions and chips | `--partner`, `--both`, `--rival`, `--lowpri` | VerdictBadge icon + word |
| Relevance | none | High = larger + `--ink` outline; legend |
| ETtoday vs others (C1, C3, V2b) | `--series-1` vs `--ink-2` | ETtoday label weight 600 + row band |
| Outlet identity (lines, when needed) | `--series-1..4` by `OUTLET_TOKEN` | end labels with logos |
| Owned vs platform channel (C2) | `--owned-1/2` vs `--series-2/4` | bracket label "Owned" |
| Not collected | `--rule` hatch | legend key + lane-end text |
| Insufficient evidence | dashed `--control-border` | the words "Insufficient evidence" |

Rules: no hue is introduced or changed. **Partner blue = ETtoday series-1 blue** is a known overlap; it is acceptable because the two never share a chart (V-charts use verdict hues, C-charts use outlet hues), and this spec keeps it that way (C1 uses `--ink-2` for non-ETtoday brands, not verdict colours). If a future chart needs both, use the shape and label rules above, not a new hue.

### 5.8 States
| State | Rule |
|---|---|
| Loading | Skeleton of the chart's own geometry (13 week slots, 4×4 grid, lane rules) in `--surface-2`; no spinner; `aria-busy="true"` on the frame. |
| Error | `FileError` (exists). |
| Empty (file loaded, no rows) | For figure charts: **card hidden, listed under "Awaiting data"**. For framework views: `State kind="empty"` inside the frame (the frame is part of the method). |
| Insufficient periods | Switch to the snapshot form (C3) or single-column form (V1b), not a disabled chart. The table remains available. |
| Not collected | Hatch + text (§5.7). Never a zero. |
| Partial period | Outline mark + "to {date}". |
| Filtered to nothing | `State kind="filtered"` with Reset (exists). |

### 5.9 Accessibility
- **Keyboard:** each chart is one tab stop (roving tabindex) with arrow keys between marks, Enter to open, Esc to leave, as V3 does now. Recharts charts sit in `role="group"` so the Recharts keyboard layer is reachable (UX spec §4.11).
- **Screen reader summary:** each frame gets a generated `aria-describedby` summary of 1–3 sentences from data, e.g. V3: "33 verified moves from 2026-09-01 to 2026-12-05. Most active: Google, 11. 3 follow-up moves, lag 27 to 68 days. Rivals collected from 2026-12-03." It is the same generator as the takeaway line, so text and visual cannot disagree.
- **Table view:** stays the full alternative for every chart, including H1, V1b and V2b; it includes the derived values with their method (Shorts share = shorts ÷ all) and "Not collected" and "Not measured" as text.
- **Contrast:** marks carrying meaning ≥3:1 against `--surface` or paired with text (the neutral ring stroke fix covers the one live failure); text ≥4.5:1 (existing tokens).
- **Reduced motion:** see §5.10; plus no arc draw-in, only an instant state change.
- **zh-TW:** all generated sentences, axis formats and annotations have zh templates; lane labels and abbreviations fit the CJK width (test 390 px).

### 5.10 Motion (within UX spec §6)
- **Data never tweens.** Range changes, filters and period switches redraw instantly (UX §6: no tweening that implies motion in the data). This is a deliberate refusal of "animated transitions between periods": a tweened bar passes through values that were never observed.
- **Allowed:** attention and orientation only. Highlight and dim at `--dur-fast` opacity; focus-arc emphasis at opacity `--dur-fast`; one deep-link pulse (UX spec). Under reduced motion: instant.
- "Immersive" therefore comes from **linked views and annotation**: hover a week in H1 and the Watch Tower answers; focus a move in V3 and its arc, lag, response and card light up; open a platform and V1, V1b and V3 filtered to it sit together in the Actor panel.

### 5.11 Responsiveness
- Every hand-drawn SVG measures its container (`useWidth`, exists) and sets text in px, not via viewBox scaling, so text stays 11–12 px.
- Breakpoints: under 640 px, V1 becomes a list, V3 uses short lane labels and a 90-day default, H1 shows 8 weeks, and C1 panels stack vertically (use above trust). V2b becomes one outlet per row.
- Print: charts render in light tokens, annotations on, hatch kept (it prints).

---

## 6. Interaction hooks each chart needs (for `dataviz-interaction-spec.md`)

So the UX Researcher's spec can decide behaviour, each chart exposes:

| Chart | Emits | Listens to |
|---|---|---|
| H1 | `week:hover`, `week:select`, `move:open` | Watch Tower filter state (dims unmatched glyphs) |
| V1 | `actor:focus`, `actor:open` | Harbor focus player |
| V1b | `round:focus` | `actor:focus` |
| V3 | `move:focus`, `move:open`, `range:change` | `actor:focus`, `week:select`, table-row focus |
| V4 ledger | `move:open`, `card:open` | `actor:focus` |
| C1 / C3 / V2b / C4 | `entity:focus` (outlet) | `entity:focus` (cross-highlight the same outlet across figure charts) |

State that should be shareable lives in the URL (range, view=table, annotations, focused actor), as the UX spec already does for V3 range and the table toggle.

---

## 7. Library recommendation

**Recharts 3 + hand-drawn SVG is enough.** The data is small (tens of marks), the bespoke views (V1, V1b, V3, H1, V4 ledger) are already hand-drawn, and Recharts covers the bar, dot and line charts (C1–C4, V2b) including its built-in keyboard layer.

Recommended (owner to approve before install):
- **`d3-scale` + `d3-time`** (small, tree-shakeable ES modules; no DOM manipulation, so they don't fight React). For the hand-drawn time axes in V3, H1 and the V4 ledger: `scaleUtc` for date → x, `utcMonth` / `utcWeek` intervals and `ticks(interval)` for month and week ticks. This replaces the hand-rolled tick loop in `Timeline.jsx` that produces one tick at 90 days. Confirm the exact API against the installed version at install time (checked against current d3 docs: `scaleUtc().ticks(d3.utcMonth.every(n))` is supported).

Not recommended:
- **visx**: duplicates what Recharts + small d3 modules do here, and adds a second charting idiom.
- **d3-selection / full d3**: DOM ownership conflicts with React.
- **Canvas / WebGL (deck.gl, regl)**: no volume justifies it.
- **Animation libraries** (Framer Motion, GSAP): the motion policy forbids data tweening, and CSS transitions cover the allowed opacity changes.

---

## 8. Implementation order (suggested)

1. **Honesty fixes (Must):** coverage bands and "Not collected" (V3, V2 Activity, KPI qualifier); V3 same-lane arcs + lag labels; signal shapes + neutral ring stroke; Meter value words; Yahoo "Not measured"; V4 filter fix + stale note; V3 monthly ticks; zh mobile header wrap.
2. **Replace weak forms (Should):** C3 snapshot bars; C2 hide-when-empty; C1 dot plot with computed annotation; V4 alliance ledger.
3. **Add the compelling layer (Should):** H1 Week ribbon with headline annotation and Watch Tower linking; V2b Rival scoreboard; V3 brief-week bands and annotation flags.
4. **Ready for history (Could):** V1b Rating ledger; V1 step arrows; Meter history pips; Port week strip; C4 app ratings.

Acceptance per chart: the §2 checklist passes (baseline, encoding, partial periods, coverage, CVD with shapes, contrast, labels, table parity, screen-reader summary, 390 px in en and zh, light and dark).
