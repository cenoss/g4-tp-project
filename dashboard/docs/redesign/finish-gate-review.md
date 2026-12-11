# ET Lighthouse redesign: finish-gate review (spec stage)

Reviewer: UI Finish-Gate Reviewer · Date: 2026-12-11
Reviewed: `docs/redesign/ui-design-spec.md` ("Newsroom Ledger"), checked against `docs/redesign/ux-interaction-spec.md`
Evidence used: the live dev site (`#/harbor`, measured at a 500 px viewport and inside a 1440 × 900 frame), `src/styles.css`, `src/lib/theme.js`, `src/lib/i18n.jsx`, `index.html`, `package.json`, the installed `lucide-react` icon set, and my own WCAG 2.x contrast run over every token pair the spec states.

## Decision: APPROVE WITH CHANGES

The spec is grounded and specific enough to build from. It is not template styling: the main idea ("colour is data") comes from a real defect it found (brand indigo `#4f46e5` sits between partner blue and the violet used for "both", and the filled indigo "Do first" chip reads as a second verdict). The audit (24 numbered inconsistencies with file and line) checks out against `styles.css`. The serif "masthead" headline fits a newsroom audience and the weekly-headline job. Verdict and chart hues are unchanged. The dark card returns to `#111827`, the surface the chart palette was validated on (`styles.css` line 14 confirms this). Motion tokens match the UX spec exactly.

It cannot go to a developer as written, for three reasons. (1) The new Harbor order moves the Watch Tower below the fold. (2) The paste-ready token block leaves out tokens that the recipes use, so a developer copying it gets classes that resolve to nothing. (3) Three visual rules conflict with each other or fail contrast in dark mode. All of these are quick to fix in the document.

### Product lens (what the gate is judged against)

Newsroom strategy and management staff open the dashboard about once a week, just after a run. The first thing they must read is **this week's headline sentence**, then **what changed and which moves need a response** (Watch Tower, then Radio Satellite). Platform ratings (Transponder) are high-stakes but rarely change: each platform has one verdict record today. People decide every rating. The dashboard only shows those decisions. The main action is **opening a move or card to see its evidence**, and the next most common one is marking it read.

## Contrast spot-check (my numbers vs the spec)

| Pair | Light (spec / measured) | Dark (spec / measured) |
|---|---|---|
| ink / surface | 17.9 / 17.92 | 16.1 / 16.12 |
| ink-2 / surface | 9.9 / 9.92 | 11.2 / 11.22 |
| muted / surface | 5.84 / 5.84 | 6.97 / 6.97 |
| muted / surface-hover (worst neutral) | 5.03 / 5.03 | n/a / 6.25 |
| control-border / surface | 3.46 / 3.46 | 3.57 / 3.57 (3.14 light on page: passes) |
| partner-, rival-, both-, lowpri-ink on soft | 5.76, 5.74, 6.23, 6.69 / match | 7.43, 7.48, 8.02, 6.96 / match |
| good / warn / danger ink on soft | 6.4 / 6.4 / 5.74, match | 8.8 / 10.2 / 7.48, match |
| V1 chip hue border on surface | 4.42 / 3.95 / 4.73, match (≥3:1) | 4.88 / 5.49 / 5.52 |
| on-ink on `ink/90` hover, count bubble in an "on" chip | 13.6 / 9.6 | 13.2 / 10.6 |
| **lamp `#f2b632` on brand tile `bg-ink`** | 9.82 (spec says 9.8) | **1.66: fails** (in dark, `--ink` is `#f3f4f6`) |
| **focus ring (`--ink`) on toast (`bg-ink`)** | **1:1, invisible** | **1:1, invisible** |

Every stated number I checked is correct for light mode. The two failures come from tokens that flip in dark mode, which the spec did not check.

## Required changes (before implementation starts)

1. **Harbor order: keep the Watch Tower in the first viewport.** At 1440 × 900 the current Watch Tower heading sits at y≈641. The spec puts the Transponder row (cards measure ≈339 px today) plus a header and a disclosure above it, which pushes the feed to about y≈1,090. On 390, four Transponder cards also come before Radio Satellite and the feed. The spec's reason ("the cards sit above what they filter") is about component logic. It does not fit the reader's weekly job, and the UX spec already demoted the focus toggle. Fix: keep headline + KPI → Watch Tower | Radio Satellite → Transponder at 1440 and 1024. If ratings must be visible early, add a **one-line verdict strip** under the headline (ActorLabel + VerdictBadge `sm` + two `inline` meters per platform, ≤ 64 px tall, each actor opens the Actor panel) and keep the full cards below. On 390: headline, KPI, Radio Satellite, Watch Tower, then Transponder as compact rows.
2. **Make the token block complete and literal.** `text-meta`, `text-label`, `text-eyebrow`, `text-kpi`, `text-page`, `text-section`, `text-card`, `text-headline` are used throughout but no `--text-*` (with `--line-height`) tokens are defined in `@theme`. `--font-ui`, `--font-headline` and `--font-code` are referenced but never declared. `--shadow-pop`, `--shadow-overlay`, `--scrim`, `--r-*` and all `--dur-*` / `--ease-*` are missing from the paste-ready CSS. The verdict, series, grid, axis, owned and neutral values appear only as a comment ("unchanged"). Write them out, light and dark, copied from today's `:root`. The acceptance rule is "byte-identical", and a comment does not let anyone check that.
3. **Radius names collide with Tailwind v4.** In Tailwind v4, `rounded-md` is 6 px, but the spec's `--r-md` is 8 px. Inset cards, tiles, Alert, State, Toast, Preview and the brand mark all say `rounded-md`, so nobody can tell whether 6 or 8 px is meant. Either define `--radius-*` in `@theme` to match the spec's scale, or write each recipe as an explicit `rounded-[Npx]`. State which value inset cards use.
4. **The accent top rule cannot be built as written.** `border-t-4 border-t-[var(--accent)]` on a card with an 8 px radius and 1 px side borders gives slanted, tapered corners. `border-t-dashed` is not a Tailwind utility (border style applies to all sides). Specify an inset shadow (`shadow-[inset_0_4px_0_var(--accent)]`) or a clipped `::before` bar, and give the dashed `none` variant its own recipe.
5. **The brand mark fails in dark mode.** `bg-ink` flips to `#f3f4f6`, so the lamp is 1.66:1. Pin the brand tile to a fixed dark value in both themes (e.g. `--brand-tile: #14171f`) and record the dark contrast.
6. **Focus ring inside ink surfaces.** The global ring is `--ink`, so it disappears on the toast (Undo, close) and on any ink-filled container. Add the rule: inside `bg-ink` surfaces the ring is `--on-ink`. Apply it to the toast, the inverse kbd, and any child of an ink-filled control.
7. **A pressed per-row toggle must not look like a primary button.** ToggleButton "on" is ink fill at radius 6, exactly the primary button. After "Mark all as read", every Watch Tower row shows a filled ink button. That brings back inconsistency 21 (a column of filled buttons), and the loudest element ends up on the rows the reader is *done* with. Keep the ink fill for FilterChips (toolbar). Per-row mark toggles in the "on" state: `bg-surface-2 text-ink-2 border-rule` with a filled check icon and the "Read" / "Followed up" label. The same reasoning applies to the `inverse` Tag ("New", "Do first"). Its ink fill at 22 px is close to a small primary button, and the 4 vs 6 px radius difference cannot be seen. Make "New" ink text + a 6 px ink dot (or an outlined tag), and make "Do first" `strong` + an icon. Ink fill then means "selected filter or main action" and nothing else.
8. **Resolve the VerdictCard contradiction.** §3.23 says the card is not interactive, but §3.11 (`interactive` replaces `.verdict-card.focusable`) and the §3.29 map (`.verdict-card` → Card `interactive` + `accent`) say it is. It should be `default` + `accent` everywhere.
9. **Pick one eyebrow casing rule.** §2.3 says uppercase "only via `:lang(en)`" and also "no transform by default; add `uppercase` per instance". Simplest correct rule: no uppercase transform anywhere, with sentence-case strings. This removes the brand-casing risk ("ETTODAY") for good.
10. **Finish the migration map for layout and composite classes.** These selectors in `styles.css` have no target: `harbor-cols`, `grid-2/3/4`, `span-2`, `span-all`, `watch-card`, `watch-wrap`, `watch-status`, `watch-filters-card`, `filterbar`, `trigger-*`, `vstatus-*`, `verdict-top/-reason/-foot`, `archive-week/-headline`, `v1-grid/-cell/-tick/-wrap/-x/ylabel`, `v2-layout/-matrix/-profile/-cells/-unrated`, `v3-box`, `v4-box/-options`, `seg-list/-row`, `stat-delta/-label`, `rating-label/-value`, `outlet-logo`, `tracking-note`, `sidebar-foot`, `hero-date`, `headline-meta/-q/-top`. One line each (new class or "delete, replaced by page grid §4.x") is enough. Also state that `.sr-only` stays.
11. **Add the missing i18n keys this spec creates.** Panel kind labels for the drawer eyebrow and for the live-region announcement "{kind}: {title}" (move / actor / card / evidence). The aria-label of the since-last-visit ✕. The panel breadcrumb `aria-label`. Each needs en and zh-TW. (`clearFocus`, `closeDrawer`, `resetFilters`, `showingFor` already exist.)
12. **Make the theme pre-paint rule exact.** `index.html` currently stamps `data-theme` only when a value is stored. The spec deletes the `prefers-color-scheme` CSS block, so the script must **always** stamp (stored value, else `matchMedia`), or first paint is light for OS-dark users. Write that as a requirement, not a note.
13. **Phase the scope so the gate is reachable.** The spec styles every UX item, Could ones included (palette, previews, shortcut sheet, V1 arrow, V2 column highlight, print). Add a line to §5.5: Phase 1 = tokens, primitives, shell, the four pages, drawer + panels, State, toasts, since-last-visit bar, Watch Tower changes, C3 fallback. Phase 2 = palette, previews, shortcuts, print, V1/V2/V4 extras. The finish gate below marks Phase 2 items, and they do not block a PASS for Phase 1.

## Optional suggestions

- `Crosshair` is used for both the `respond_selectively` chip and the "Focus Harbor on {who}" toggle. Use `Focus` / `ScanEye` for the toggle so one icon does not carry two meanings.
- The "Changed from Both" Callout uses warn amber, which is the colour the spec just took away from response chips because amber means data quality. Consider ink 600 + `History` icon for rating changes.
- §5.1 says `<html lang>` is fixed. `i18n.jsx` line 482 already updates it. Correct the note so nobody "fixes" it twice.
- `respond_selectively` `border-rival/40` is about 1.6:1 against the surface. That is fine because the icon and text carry the meaning, but the fill-vs-outline difference from `respond_fast` is thin at 22 px. A heavier 1.5 px border would help.
- Specify the 640–1023 band explicitly (it inherits the 390 layout up to 1024, which is plausible on a tablet but is not stated).
- KPI tiles: say how a single `interactive` tile shows hover and focus *inside* the one-card divided strip (tile background `surface-hover`, ring inset −2 px so the card border does not clip it).
- Keep a little of the lighthouse identity beyond the lamp, for example the maritime section names as eyebrows, as they are today. Do not add decorative motion back.

## Keep (do not rewrite these)

- "Colour is data": chrome in ink and paper, hue only for verdicts, signals, series and status.
- Dark card back to `#111827`. `--brand-2` aliased to ink with the V4 label on `tk.surface`.
- V1 chip moved from white-on-hue (3.95 / 4.42:1) to ink on surface with the hue in the border.
- One focus ring, one "selected" signal, verdict accents on the top edge only, "current" markers in ink.
- ObjectLink for move summaries and action sentences. No per-row "Details" button. No card that is itself a click target.
- Watch Tower without the inner scroll box, toolbar sticky *inside* the card.
- Static skeletons, no shimmer, no rise cascade, no beam. The motion tokens are identical to the UX spec.
- Serif headline as the masthead. Tabular figures. Self-hosted fonts.

## Consistency with the UX spec

Consistent: one global drawer with four panel kinds, breadcrumb, Previous/Next hidden (not disabled), focus on the heading, cross-fade between levels; Actor panel + explicit "Focus Harbor on {who}" toggle; the six State kinds; toasts bottom-left with a `role="status"` region and never `role="alert"`; preview card (hoverable, Esc, `i` / Shift+Space); palette as a combobox in a `<dialog>`; skip link; "Show n more"; active-filter summary; print rules; the motion table matches exactly. Gaps: the panel-kind strings and since-last-visit dismiss label (change 11). The UX spec's "Action cards awaiting review" KPI is a link only in review mode, and the UI spec should say so in §3.15.

---

## FINISH GATE (run on the implemented site)

Run at **1440 × 900, 1024 × 768, 390 × 844**, in **light and dark**, **en and zh**, Summary mode unless noted. Each item is PASS or HOLD. Items marked **[P2]** do not block a Phase 1 PASS.

### A. Product legibility and hierarchy
- [ ] A1. Harbor 1440 × 900: the headline sentence (serif) and the Watch Tower heading are both visible without scrolling. Radio Satellite starts in the first viewport.
- [ ] A2. Harbor 390: order is headline → KPI → Radio Satellite → Watch Tower → Transponder. The first move is reachable within 2 screen heights.
- [ ] A3. Port 1440: WeekPager, status Tag and headline are in the first viewport. Triggers fired is the top of the right rail.
- [ ] A4. No filled (ink) button appears more than once in any region. After "Mark all as read", no row shows an ink-filled control.
- [ ] A5. No colour outside ink/paper appears on chrome (buttons, tabs, nav, selection, focus). Hue appears only on verdicts, signals, series, status and the lamp. Verify by screenshot of each page.
- [ ] A6. Warehouse V1 card does not repeat the section title "Verdict board" (shows ID + question).

### B. Hard constraints
- [ ] B1. Computed `--partner/--both/--rival/--lowpri` (+ soft/ink) and `--series-1..5`, `--owned-*`, `--neutral-*`, `--emphasis-muted`, `--grid`, `--axis` equal today's values, light and dark (script: read `getComputedStyle(document.documentElement)` and diff).
- [ ] B2. Card / chart surface computes to `#ffffff` light and `#111827` dark.
- [ ] B3. Actors in titles and labels (drawer title, focus chip, V1/V2 chips, V3 lanes, C1 ticks, C3 legend/end labels, Transponder, verdict status rows) show logo + name. Sentences (summaries, reasons, alerts, `respondedIn`) show plain text only. Google G is four-colour in both themes. SETN/TVBS logos are visible on `#111827`.
- [ ] B4. No string says or implies the tool rated, decided, recommended, scored or predicted. "Suggested by the response rules · not yet assessed" and "Chosen in the {week} brief" both render where they apply. Search the rendered text in en and zh for "recommend", "AI", "score", "predict", "auto".
- [ ] B5. Every figure on screen traces to a loaded file. "—" or an omitted item where a value is missing (never 0 placeholders, e.g. the since-last-visit counts).
- [ ] B6. Every visible string switches with the language toggle (no English left in zh, other than brand names and IDs). `<html lang>` follows.
- [ ] B7. Brand casing intact: "ETtoday" never renders as "ETTODAY" (en and zh).

### C. Accessibility
- [ ] C1. axe: 0 serious/critical on Harbor, Port, Warehouse, Video, and with the drawer open, in both themes.
- [ ] C2. Contrast samples: muted text on surface-hover ≥ 4.5 (light 5.03), verdict ink on soft ≥ 4.5, control borders ≥ 3:1, **lamp on brand tile ≥ 3:1 in dark**, toast text ≥ 4.5.
- [ ] C3. Focus ring visible on every focusable element, including ink-filled chips, primary button, **toast Undo/close**, stretched-link cards (archive rows, KPI tiles), V3 dots and SVG labels. Instant (no transition).
- [ ] C4. Harbor: skip link is the first Tab stop and lands on `#main`. Under 70 Tab stops with default filters (today: 145 measured at 500 px).
- [ ] C5. No `role="img"` contains a focusable child (script check). Recharts charts sit in `role="group"`.
- [ ] C6. Keyboard only: open a move from the Watch Tower, open an evidence ID inside it (stacks, no second modal), breadcrumb back, Esc closes everything, focus returns to the opener.
- [ ] C7. Reduced motion emulated: drawer has no slide, no transforms anywhere, no smooth scroll, deep-link marker is a static outline. Hover/state changes are still visible.
- [ ] C8. Hit targets: compact controls ≥ 32 px tall at 1440. Mark-as-read, filter chips and drawer controls ≥ 40 px at 390.
- [ ] C9. 200 % zoom at 1440 reflows without page-level horizontal scroll (tables and V3 scroll inside their own focusable regions).

### D. Components and states
- [ ] D1. One button system: every button matches primary / secondary / ghost / link at sm/md/lg. No legacy `.link-btn`, `.icon-btn`, `.more-btn`, `.week-step` in the DOM.
- [ ] D2. Selected = ink fill for filter chips; raised segment for segmented controls; ink underline for tabs; ink left rule for nav. No other selected styles.
- [ ] D3. Static tags are radius 4 with hairline border, never pill. Verdict badges are radius 4. "New" and "Do first" are not ink-filled blocks.
- [ ] D4. Verdict accent is a clean 4 px top rule with no slanted corners (zoom screenshot). `none` verdict is dashed.
- [ ] D5. States render with the State component: trigger a file error (rename a data file in dev) → error + Retry. Filters that match nothing → filtered + Reset. Quiet week. C3 with one period → table + `insufficientPeriods`, chart toggle disabled. C2-style empty card does not leave a tall hole.
- [ ] D6. Loading: static skeleton, no shimmer.
- [ ] D7. Since-last-visit bar: absent on first visit (hint line instead). Present after a simulated earlier `previousDay`. Counts match a manual count. "Mark all as caught up" → Undo toast restores.
- [ ] D8. Toast: bottom-left, one at a time, pauses on hover/focus, Undo restores the exact marks, text says "this browser".
- [ ] D9. Watch Tower: no inner scroll. 10 rows + "Show n more". Sticky toolbar never covers the card header. Active-filter summary with removable tokens. URL reflects filters and reproduces them in a fresh tab.
- [ ] D10. Drawer: 520 px at 1440, full width at 390. Title has ActorLabel. Related moves are rows (not pills). No `<a>` wrapping a card that contains buttons.
- [ ] D11. Transponder card: no click handler on the card. Name opens the Actor panel. "Focus Harbor on {who}" toggle + ink outline when on (never a verdict-coloured ring).
- [ ] D12. Read rows dim text to `--muted`, not via opacity (logos and tags keep full contrast).

### E. Responsive and theme
- [ ] E1. 1440: sidebar 240 px, current item ink left rule, Warehouse scroll-spy marks the section. 1024: no sidebar, top-bar nav, Warehouse sticky section tabs. 390: TopBar 56 px, menu opens the NavSheet with language/theme under "Display".
- [ ] E2. 390: mobile header before the h1 ≤ 120 px (today ≈ 320). No clipped nav item.
- [ ] E3. Dark mode on first paint for an OS-dark user with nothing stored (no light flash). Toggle persists.
- [ ] E4. No raw `gray-*` / `indigo-*` utilities, no hard-coded hex in JSX, no inline `style=` for spacing in `src/` (grep). One stylesheet layer (no duplicate selectors).
- [ ] E5. Fonts load from the bundle (no `fonts.googleapis.com` request). Space Grotesk and Fira Code are gone.

### F. Phase 2 (non-blocking unless shipped)
- [ ] F1. [P2] Palette: ⌘K / Ctrl K / `/`, en and zh matching, combobox semantics, result count announced.
- [ ] F2. [P2] Previews: 400 ms hover, hoverable, Esc, `i` / Shift+Space from keyboard, none on touch.
- [ ] F3. [P2] Shortcut sheet with single-key switch. No firing in inputs or during IME composition.
- [ ] F4. [P2] Print preview of Port: no controls, draft band if not approved, URLs after sources, disclaimer, "Personal marks are not printed."
- [ ] F5. [P2] V3: one Tab stop, arrow-key roving, Enter opens the move, no overlapping lag labels, 90-day default.

**PASS** requires every item in A–E to be PASS, or an explicit owner-accepted deferral with a reason. Any HOLD in A1, A4, B1–B4, C1, C3, C6 or C7 blocks release.
