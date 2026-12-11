# ET Lighthouse redesign: finish-gate results (implemented build)

Reviewer: UI Finish-Gate Reviewer · Date: 2026-12-11
Build: working tree on `main` (uncommitted), dev server at http://localhost:5173, spec Revision 2.
Checklist: `finish-gate-review.md` § FINISH GATE. Sections A–E block release. F is Phase 2.
Owner decisions applied: the Transponder row stays above Watch Tower | Radio Satellite and is judged against the fold budget. @floating-ui/react, @fontsource and cmdk are approved.

## Decision: FIX THEN SHIP

The redesign does what it set out to do. Chrome is ink and paper; hue appears only on verdicts, signals, series and status. Harbor fits its job in the first viewport. Panels, URL state, toasts with Undo and the uniform states all behave as the UX spec describes. Every token pair I measured passes AA in both themes. Verdict and chart colours are byte-identical to HEAD.

Four defects keep it from SHIP. All are small:
- **D7.** The since-last-visit bar does not go away after "Mark all as caught up". It stays on screen showing four "0 …" counts.
- **B3.** In C1 dark mode the TVBS logo is a dark blue mark on `#111827`. The pale plate exists for `<img>` logos only, not for SVG chart logos.
- **B6.** One aria-label is not translated: the cmdk listbox reads "Suggestions" in zh.
- **F4.** Print is shipped, so it counts. Printing from dark mode gives light text on white paper, and evidence IDs disappear because every `button` is hidden.

None of these needs a design change.

### Method and limits

- I used my own Chrome tab and closed it afterwards. Same-origin iframes at 1440×900, 1024×768, 720×450 (1440 at 200 % zoom) and 390×844, in light, dark, en and zh. On-page scripts checked tab stops, focus rings, text contrast, `role="img"` focusables, untranslated strings, stacking and URLs. I used real key presses for the skip link, Enter, Esc, `/`, typing in the palette and hover.
- I did not install axe, per the instruction, so C1 rests on the manual checks below.
- Chrome cannot emulate `prefers-reduced-motion` or an OS dark setting from the extension. C7 and E3 are verified in the code, not by emulation.
- Print preview cannot be opened from the extension. F4 is a code review of the `@media print` rules.
- State I left behind: theme light, lang en, Summary mode, sidebar shown, personal marks cleared (as found: "Hide read 0"), and the palette "Recent" entry I created removed.

## Per-item results

### A. Product legibility and hierarchy

| Item | Result | Evidence |
|---|---|---|
| A1 headline + Watch Tower in the 1440×900 fold (Transponder above, per owner) | **PASS** | Headline h2 y=208. Transponder y=401 (compact row, about 130 px cards). Watch Tower and Radio Satellite headings both at y=660. First move row is visible above 900. Fold budget met. At 1024×768 the Watch Tower heading is at 756 and the first row below the fold. That is acceptable but tight. |
| A2 390 order, first move within 2 screens | **PASS** | Headline 270 → Radio Satellite 781 → Watch Tower 1336 → Transponder 5552. First feed row at 1509 (< 1688). |
| A3 Port fold, Triggers first in rail | **PASS** | WeekPager y=158, headline 294, Ships and "Triggers fired" both at 477 (rail top). Then Verdict status 804 and Watch next 983. |
| A4 one ink button per region; none per row after "Mark all as read" | **PASS** | After marking all 32 read, the only ink-filled control on Harbor is the skip link. Pressed "Read" toggles are `surface-2` / `ink-2` / hairline border. "Do first" is a strong tag with an icon, not an ink block. |
| A5 no hue on chrome | **PASS** | Screenshots of Harbor, Port and Warehouse (light) and Warehouse (dark, zh): nav, tabs, segmented controls, buttons and focus are monochrome. The brand lamp is the only warm colour. |
| A6 V1 does not repeat "Verdict board" | **PASS** | V1 card h3 is the question ("Which platforms are partners, rivals or both?" / zh equivalent). |

### B. Hard constraints

| Item | Result | Evidence |
|---|---|---|
| B1 verdict and chart tokens unchanged | **PASS** | Diffed the `:root` and `[data-theme=dark]` values of partner/both/rival/lowpri (+soft/ink), series-1..5, owned, neutral, emphasis-muted, grid and axis against `HEAD:src/styles.css`: 25/25 identical in both themes. |
| B2 surface `#ffffff` / `#111827` | **PASS** | Computed card background is `rgb(255,255,255)` light and `rgb(17,24,39)` dark. |
| B3 logo + name in labels, plain in sentences, Google four-colour, SETN/TVBS visible in dark | **HOLD** | Drawer title, Transponder, V1 chips, feed rows, C1 ticks (TVBS, SETN logos above names, ETtoday text in ink 600) and the palette all carry logos. Google G keeps four fixed fills. **TVBS logo in the C1 x-axis on dark is a dark blue mark on `#111827`, barely visible.** `PlatformLogo.jsx` adds the pale plate only for the `<img>` branch (`DARK_MARKS`), not the SVG `<image>` branch. Minor: the C3 single-period table headers show names without logos. |
| B4 no "tool decided" wording | **PASS** | Rendered text scan (Harbor, en) found no "recommend", "AI suggests", "score", "predict" or "auto-rated". "Rated by people on …", "Set by people, not by this tool" (Actor panel) and "Suggested by the response rules · not yet assessed" all render. |
| B5 figures only from data, no 0 placeholders | **PASS (note)** | The since-last-visit counts match a manual count from `public/data`. The "32 new moves" since 2026-11-25 is correct by the rule, because all 33 events carry `checked_date` 2026-12-06. The bar does show "0 rating changes" as an item, which the spec says to leave out (see D7). |
| B6 every string switches language | **HOLD (minor)** | zh pass on all four pages: no English UI text except brand names and IDs. **The cmdk listbox `aria-label="Suggestions"` stays English in zh** (cmdk's default; `CommandPalette.jsx` passes no `label` to `Command.List`). Detail-mode action-card meta shows raw codes (`重新開啟條件: new_data`, `platform_move`, `rival_move`) in mono. These are data codes, so this is optional to fix. `<html lang>` follows the language (`en` / `zh-Hant-TW`). |
| B7 "ETtoday" casing | **PASS** | No "ETTODAY" on any page in en or zh. No element computes `text-transform: uppercase`. |

### C. Accessibility

| Item | Result | Evidence |
|---|---|---|
| C1 axe 0 serious/critical | **NOT RUN, manual pass** | axe not installed (instruction). Manual substitutes all pass: no `role="img"` with focusable children (0 on all 4 pages), landmarks and skip target present, every icon-only button has an `aria-label`, text-contrast sweep below. Run axe (CI or the browser extension) before tagging a release. |
| C2 contrast samples | **PASS** | Computed in the live build, light / dark: muted on surface-hover 5.03 / 6.25, muted on page 5.31 / 7.59, control border 3.46 / 3.57, **lamp on brand tile 9.82 / 9.82** (tile pinned to `#14171f`), toast text 17.92 / 16.12, partner-ink/soft 5.76 / 7.43, rival 5.74 / 7.48, warn 6.38 / 10.2, good 6.42 / 8.82. A sweep of every text node (non-SVG) on Harbor, Port, Warehouse and Video in both themes found no pair under 4.5:1. The one hit, V2 priority quadrant, was a parser artefact on a `color-mix` background; recomputed it is about 5.3:1. |
| C3 focus ring visible everywhere | **PASS** | Focused every tab stop on Harbor (72 in Detail), Port (64), Warehouse (111) and Video (19), in both themes. All show a 2 px solid ring that differs from the background behind it. Toast Undo ring computes white on ink (`.surface-ink` rule). Tabs and KPI tiles use −2 px inset rings. V3 dots get rings. The only flag was a `.table-wrap` inside the closed "How the verdict works" `<details>`, a false positive (not reachable while closed). Confirm it with real Tab once the disclosure is open. |
| C4 skip link first, < 70 tab stops | **PASS** | First Tab stop is "Skip to content" (`#main` exists). Tab stops: Harbor 68 in Summary at 1440, 72 in Detail. Developer reported 66. Still under 70. |
| C5 no focusable inside `role="img"`; Recharts in `role="group"` | **PASS** | 0 on all pages. V3 is `role="group"` "Action–response timeline". |
| C6 keyboard flow | **PASS** | Real keys: Enter on the Transponder "Google" actor link → Actor panel (`?open=actor:Google`), Esc closes, focus back on the actor link. Move link → Move panel, focus on h2. An evidence ID inside the Actor panel stacks (`?open=actor:Google,evidence:EV-20261006-002`) in **one** dialog, with breadcrumb "Actor Google › Evidence EV-…" and live region "Evidence: …". Browser Back steps one level, then closes. Close returns focus to the opener. |
| C7 reduced motion | **PASS (code)** | `styles.css` 131–134: global animation kill and `scroll-behavior: auto`. Drawer 347–351: opacity only, no transform. Toast 492: fade only. Disclosure chevron 318: no transition. Deep-link flash 389: static outline. No JS smooth scroll (`scrollIntoView` calls pass no `behavior`). Not emulated. |
| C8 hit targets | **PASS** | 390: filter chips 40, Read toggle 40, Menu 40, NavSheet controls 40 px. KPI tiles use a stretched `::after` over the 92 px tile (the inner button text is 19 px but not the target). 1440: compact controls 28–32 px. |
| C9 200 % zoom reflow | **PASS** | At 720×450 (1440 at 200 %): `scrollWidth − innerWidth` = 0, no sidebar, top-bar nav, single flow. |

### D. Components and states

| Item | Result | Evidence |
|---|---|---|
| D1 one button system | **PASS** | No `.link-btn`, `.icon-btn`, `.more-btn` or `.week-step` in `styles.css` or the DOM. Buttons are `.btn` primary/secondary/ghost/link. |
| D2 one selected signal per control type | **PASS** | Filter chips ink-filled when on. Segmented controls use a raised white segment. Radio Satellite tabs use an ink underline. Nav uses an ink left rule + `surface-hover`. |
| D3 static tags radius 4, "New"/"Do first" not ink blocks | **PASS** | `tag tag-new` computes white background, ink text. Verdict badges radius 4. |
| D4 clean 4 px accent rule, dashed `none` | **PASS** | Zoomed Transponder tops: square-cornered violet bar, Meta dashed grey. No slanted corners. |
| D5 states | **PASS (note)** | Error: `figures.csv` forced to 500 → three "Could not load figures.csv. This panel stays empty until the file is fixed." states with Retry, and Retry recovers. Filtered: "No moves match these filters." + Reset + removable tokens. C3 single period → table + "Chart appears once there are two periods.", with the Chart toggle disabled and the reason in `title`. C2 empty card is fixed at 160 px. Copy notes: the error state has no time of attempt (UX §4.8), and C2 says only "Awaiting data" / "等待資料" instead of naming what is missing. |
| D6 static loading skeleton | **PASS** | Data fetches delayed 4 s: 4 skeleton blocks, no running animations, "Loading data…" in `role="status"`. |
| D7 since-last-visit bar | **HOLD** | First visit: dismissible hint (in the page header, accepted deviation). With `previousDay` 2026-11-25 the bar shows correct counts and links. Undo after "Mark all as caught up" restores. **But after "Mark all as caught up" the bar stays, reading "Since your last visit on 2026-12-11 · 0 new moves · 0 rating changes · 0 new action cards · 0 new weekly briefs".** The spec says the bar shows only when at least one count is above 0. The confirming toast reads "Mark all as caught up" (the button label) instead of a result message. The "rating changes" link goes to `#/watch`, not to the Actor panel (UX §4.3). |
| D8 toast | **PASS** | Bottom-left (left 16, bottom 16). One at a time. Text says "(only you, this browser)". Undo restored exactly 10/10 rendered read marks after "Clear my marks", with a "Restored." confirmation. Focus ring visible inside. |
| D9 Watch Tower list | **PASS** | No inner scroll container. 10 rows + "Show 10 more", focus moves to the first new row. Chip click writes `?signal=competition`. `?signal=both&rel=high&resp=chosen&actor=Meta` reproduces "Showing 0 of 32" + four "Remove filter: …" tokens. An invalid `signal=bogus` is dropped with the "no longer available" note. The sticky toolbar stays under the TopBar and does not cover the card header. Deviation: "Show 10 more" reveals 10 at a time, not the rest (UX §4.10 says the rest). |
| D10 drawer | **PASS** | 520 px at 1440 (full width at 390 per CSS). Title shows the logo. Related moves are rows, not pills. No `<a>` wraps a card that holds buttons. Previous/Next are hidden when opened from the palette. |
| D11 Transponder card | **PASS** | No card click handler. The name is an actor link to the Actor panel. Visible "Focus" button with `aria-label="Focus Harbor on Google"` and `aria-pressed`. |
| D12 read rows dim by colour | **PASS** | Read row opacity 1, summary `#5f6573`. Logos and tags keep full colour. |

### E. Responsive and theme

| Item | Result | Evidence |
|---|---|---|
| E1 shell per breakpoint | **PASS** | 1440: 240 px sidebar, ink left rule on current item, Warehouse sub-items with scroll-spy (Figures marked when scrolled). 1024: no sidebar, top-bar Harbor · Port · Warehouse · Video Overview, sticky Warehouse section nav labelled "Warehouse sections". 390: TopBar = Menu, Search icon, Summary/Detail. NavSheet 300 px with nav and "Display" (中文 / English / Light / Dark). |
| E2 mobile header ≤ 120 px | **PASS** | h1 top at 80 px at 390 (was about 320). |
| E3 OS-dark first paint | **PASS (code)** | `index.html` pre-paint script always stamps `data-theme` (stored value, else `matchMedia`) and `lang`. Not emulated. |
| E4 no palette utilities, hex or inline spacing | **PASS** | grep: no `gray-*` / `indigo-*` / `slate-*` utilities. Hex in JSX only for the Google G fills (`PlatformLogo.jsx` 19–22, required). No inline `style` for margin, padding or gap. |
| E5 self-hosted fonts | **PASS** | `@fontsource-variable/inter`, `source-serif-4`, `jetbrains-mono` and `@fontsource/noto-serif-tc/600` imported in `main.jsx`. No `fonts.googleapis.com` in `index.html` or `src/`. Space Grotesk and Fira Code are gone. |

### F. Phase 2

| Item | Result | Evidence |
|---|---|---|
| F1 palette | **PASS (minor)** | `/` opens it. Typing 個人 in the en UI finds the Google Personal Intelligence move. Enter opens it in the Move panel. Groups: pages, actors, moves, cards, Port weeks. Count announced. Minor: "1 results" (no singular form); listbox label English in zh (B6). |
| F2 previews | **PASS (deviation)** | A 400 ms hover on a move summary shows a floating card (date, signal, actor, summary, "Click to open · Esc to close"), with `safePolygon`, `useDismiss`, and `i` / Shift+Space from the keyboard. Deviation: previews sit on move and card links, where they repeat the visible summary. UX §4.4 put them on **evidence IDs and actor labels**, where they add information. |
| F3 shortcuts | **PASS (deviation)** | `?` opens the sheet (verified with a real `?` key event). Single-key switch defaults to Off. Guards: `isComposing`, keyCode 229, inputs, cmdk root, modifiers. Deviation: the UX map's `j`/`k`/`o`/`x`/`[`/`]` and `g`-prefixed navigation are replaced by `h`/`p`/`w`/`v`/`d`. That is acceptable, but the UX spec should record it. |
| F4 print | **HOLD (shipped)** | Code review of `styles.css` 535–548: (a) light tokens are not forced, only backgrounds are set to white, so printing from dark mode gives `#f3f4f6` text on white paper; (b) `button { display:none }` also hides evidence-ID buttons, so sources' IDs disappear (spec: show them as plain mono text); (c) clamped reasons and `<details>` are not expanded; (d) the draft band prints once, not on every page. Disclaimer and "Personal marks are not printed." are present. Not previewed. |
| F5 V3 | **PASS** | One tab stop (roving), `role="group"` labelled. ArrowRight moves to the next dot. Enter opens `?open=move:EV-20261014-003`. 90-day preset is the default. No overlapping text boxes. Lane labels are not actor links (UX Should, not done). |
| — V1 arrow, V2 column highlight, V4 polish | Not built | As the developer self-reported. Could items. |

## Fix list for the developer

Blocking (needed for SHIP):

1. **Since-last-visit bar (D7).** In `src/views/harbor/SinceLastVisit.jsx`, return `null` (or the first-visit hint) when every computed count is 0. Drop individual items whose count is 0 instead of showing "0 rating changes". After "Mark all as caught up" the bar must disappear. Undo must bring it back.
2. **Caught-up toast copy (D7).** Replace `toast.show(t('caughtUp'))` with a result message, e.g. new key `caughtUpDone`: "Marked as caught up (this browser)." / zh "已標為已掌握（此瀏覽器）。"
3. **TVBS/SETN logos in SVG charts on dark (B3).** In `PlatformLogo.jsx`, apply the `DARK_MARKS` pale plate to the SVG `<image>` branch as well (a `rect` with `fill="#fff" fill-opacity=".95"` and r 3 behind the image). Verify the C1 x-axis in dark.
4. **cmdk listbox label (B6).** In `CommandPalette.jsx`, pass `label={t('searchResults')}` (or similar, en + zh) to `Command.List` so the listbox is not "Suggestions" in zh. Scan any other cmdk defaults the same way.
5. **Print (F4, shipped feature).** In `@media print`: force the light token set (`:root, [data-theme=dark] { --ink:#000; --ink-2:#333; --muted:#555; --surface:#fff; --page:#fff; … }`). Exempt evidence IDs from `button { display:none }` (e.g. `.evidence-id { display:inline !important; border:0; }`). Expand line clamps (`-webkit-line-clamp: unset`) and force `<details>` content visible. Then do one real print preview of Port in light and dark, draft and approved weeks.

Non-blocking (fix in the same pass if cheap):

6. Pluralise `searchResultsN` ("1 result" / "{n} results"). zh is unaffected.
7. "Rating changes" link in the since-last-visit bar: open the Actor panel of the changed platform (UX §4.3) instead of `#/watch`.
8. Empty and error copy (D5): C2 "Awaiting data" should name what is missing (UX §4.8 example: "No verified figure for ETtoday's traffic mix yet."). Add the time of attempt to the file-error state.
9. "Show 10 more" (D9): reveal all remaining moves in one step, as UX §4.10 specifies, or have UX record the change.
10. Previews (F2): add them to evidence IDs and actor labels (UX §4.4). Consider removing them from move summaries, where they only repeat the visible text.
11. V3 lane labels and the Move-panel title actor as actor links (UX grammar §2.1), if the tab-stop budget allows.
12. Run axe once (CI, or the browser extension on a machine where installing it is approved) on the four pages and the open drawer, both themes, and attach the result. C1 stays "manual pass" until then.
13. Detail-mode action-card meta: map the `reopen` codes (`new_data`, `platform_move`, `rival_move`) to i18n labels.

Once items 1–5 are done I will re-run D7, B3, B6 and F4 only. Everything else above has passed and does not need re-testing unless those files change.

---

## Re-check after fixes (2026-12-11, second pass)

Scope: re-ran D7, B3, B6 and F4, plus a look at non-blocking fixes 6–11 and 13. Fix 12 (axe) was skipped because no new packages were allowed. Same method as before: my own Chrome tab (closed afterwards), same-origin iframes at 1440×900, the app's own theme toggle for dark mode (so the chart tokens re-read), and real key presses and hover for the palette and previews. I left theme light, lang en, Summary mode and the sidebar shown. Personal marks are 0 reviewed and 0 followed, as found. My test `previousDay` was restored, and so were the palette "Recent" entries.

### Final decision: SHIP

All four blocking items now pass. The one print defect still open affects only the Warehouse charts when printing from dark mode. The print scope is Port first, then Harbor, and neither page contains a chart, so it does not block.

### Blocking items

| Item | Result | Evidence |
|---|---|---|
| D7 since-last-visit bar | **PASS** | `previousDay` 2026-11-25: the bar reads "32 new moves · 9 new action cards · 4 new weekly briefs". "0 rating changes" is now left out. "Mark all as caught up" removes the bar (`null`), and the toast reads "Marked as caught up (this browser only)." with Undo. Undo brings the bar back with the 2026-11-25 date. |
| B3 dark-mark logos in SVG charts | **PASS** | C1 in dark (real toggle): TVBS and SETN marks sit on `rect.logo-plate-rect` with a `rgba(255,255,255,.95)` fill. Zoomed screenshot: both clearly legible next to the names. ETtoday label in ink 600. |
| B6 untranslated cmdk label | **PASS** | zh: listbox `aria-label` is "搜尋結果". The only remaining English `aria-label` is "English" on the EN language button, which is correct (language names are given in their own language). |
| F4 print | **PASS for Port and Harbor, with limits (below)** | Emulated by copying every `@media print` rule from the live CSSOM into an unconditional `<style>`. Port W48 and W47 tested, **printed from dark mode**: body white, sidebar/topbar/controls hidden, **0 text nodes under 4.5:1 against white** (light tokens are forced). Evidence IDs and actor names stay visible as plain text (7/7 IDs). Draft week W47 shows the in-page band "Draft · not yet reviewed" and sets `--print-draft` for the `@page` header. "Personal marks are not printed." and the disclaimer are present. `<details>` content becomes visible (Warehouse "How the verdict works"). |

**F4: what is still unverified or open**
- **No real print preview was opened**, by the developer or by me. The following could only be checked in the CSS, not on paper: pagination and `break-inside`, the repeating `@page { @top-center { content: var(--print-draft) } }` header (margin boxes need Chrome ≥ 131, and custom-property inheritance into `@page` is not guaranteed in every engine), and how Safari and Firefox handle `details::details-content`. The in-page band covers the first page in every browser.
- **Warehouse printed from dark mode: chart SVG text is light grey on white paper.** Chart colours are read in JS (`useChartTokens`) and the print block does not re-declare them. Measured fills: `#f3f4f6` ×4, `#c8ced9` ×21, `#9aa3b2` ×12, all below 3:1 on white. Port and Harbor have no charts, so the stated print scope is not affected.
- Port's printout shows evidence IDs but no source URLs, because sources and their links live in the panels, which are hidden in print. UX §4.13 asks for "the external URL after each source name". This applies only where a source link appears on the page.

### Non-blocking fixes

| Fix | Result | Evidence |
|---|---|---|
| 6 singular result count | PASS | Palette query 個人 announces "1 result". |
| 7 rating-change link | PASS (code) | Rating item now carries `players` and opens the Actor panel (`SinceLastVisit.jsx` 34, 48). Not exercised live: the data has 0 rating changes. |
| 8 empty and error copy | PASS | C2: "No verified data yet for "ETtoday traffic mix"." The error state now reads `attemptedAt` and shows the time (`ui.jsx` 279–280). |
| 9 Show more | PASS | zh: "再顯示 22 項" reveals all 32 rows, and no further button remains. |
| 10 previews | PASS | 400 ms hover on evidence ID `EV-20261201-003` shows a preview card (date, signal, actor, summary, "Click to open · Esc to close"). Hover on the Transponder "Google" actor link shows the actor preview (logo + name, Both badge, "Rated by people on 2026-12-06"). Optional polish: UX §4.4 also lists source name + tier (evidence) and the two meters + "Set by people, not by this tool" (actor). |
| 11 actor links in V3 lanes | PASS | 8 lane labels (`role="link"`, "Open {actor}") reached by ArrowLeft from the first dot of a lane, not as extra tab stops. Focus ring visible (2 px). Enter → `?open=actor:Meta`. Feed-row actor names remain plain labels (accepted tab-stop trade-off). |
| 13 Detail-mode codes | PASS | zh Detail mode: no `new_data` / `platform_move` / `rival_move` in rendered text. The reopen condition shows as translated text. |
| 12 axe | Not run | Still outstanding. C1 remains "manual pass". |

### Remaining items (none block SHIP)

1. **Print charts from dark mode:** in `@media print`, re-declare the chart tokens (`--series-*`, `--grid`, `--axis`, `--emphasis-muted`, `--owned-*`, `--neutral-*`) with their light values. Also have charts re-read tokens on `beforeprint` / `afterprint` (e.g. `matchMedia('print')` listener calling `readTokens()`), so SVG text and marks print in the light palette.
2. **Real print preview:** do one in Chrome (and Safari if the newsroom uses it) of Port W47 (draft) and W48 (approved). Confirm the per-page draft header, page breaks, and that nothing is cut off.
3. **Run axe once** (C1) on the four pages and the open drawer in both themes when a tool is approved.
4. Optional: add source URLs to Port print (e.g. a print-only source list per move) to meet UX §4.13 fully. Add source/tier to evidence previews, and meters to actor previews.
