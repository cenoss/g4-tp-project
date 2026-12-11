# ET Lighthouse — UI design spec (redesign)

Status: ready for Frontend implementation · Author: UI Designer · Date: 2026-12-11
Scope: visual system, component system and page layout. Interaction behaviour (flows, keyboard models, what opens where) lives in `docs/redesign/ux-interaction-spec.md` (UX Researcher). Where the two overlap, the UX spec decides behaviour and this spec decides appearance. This spec has been reconciled with the UX spec's decisions: one global drawer with stacked panels (move / actor / card / evidence), the Watch Tower without nested scroll, move summaries and action sentences as links (no per-row "Details" button), actor labels that open the Actor panel, a separate "Focus Harbor on {who}" toggle, the since-last-visit bar, toasts with Undo, hover previews, the search palette, the shortcut sheet, print, and the UX motion tokens. Section 3.31–3.38 give those pieces their visual form.

Stack stays: React 19, Vite 8, Tailwind v4, HyperUI recipes as the base component style, lucide-react icons, Recharts, simple-icons.

---

## 0. How to use this document

Revision 2 (after `finish-gate-review.md`, APPROVE WITH CHANGES): resolves required changes 2–13 and applies the owner decisions (Harbor order kept with a compact Transponder row and a fallback; @fontsource, @floating-ui/react and cmdk approved; nautical names kept with plain-language subtitles; zh label fixes). Item 1 of the review (Harbor order) was overridden by the owner. Work is split into Phase 1 and Phase 2 (5.5).

1. Section 1 is the audit: what exists, and where the same thing is styled differently. Use it as the migration checklist.
2. Section 2 is the visual direction and the full token set (light and dark), ready to paste.
3. Section 3 is the component system. Each component lists variants, states, sizes, tokens, the Tailwind/HyperUI recipe, and the classes it replaces.
4. Section 4 is page layout at 1440, 1024 and 390 px.
5. Section 5 is accessibility, i18n and the implementation order.

Rules that never bend (from the brief):

- Chart series colours and verdict colours keep their hues. The chart surfaces they were validated on (`#ffffff` light, `#111827` dark) become the card surface again (the current dark card `#0c1426` had drifted off the validated value; this spec returns it to `#111827`).
- Logos: platform, outlet and Government logo + name only in titles and labels; plain text inside sentences. Google stays four-colour.
- WCAG AA in both themes, visible focus ring, full keyboard access, `prefers-reduced-motion` respected.
- Every UI string goes through `src/lib/i18n.jsx` in both `en` and `zh`. No invented data: figures shown only from the loaded files.

---

## 1. Audit

Read: `src/styles.css` (1,048 lines), `src/components/*`, `src/views/**`, `src/charts/*`, `src/App.jsx`, `index.html`. Live site checked at 1440 px in light and dark, in `en` and `zh`, and at 390 px (in a 390 px frame).

### 1.1 Structural finding

`styles.css` is two stylesheets stacked: a HyperUI layer (lines 1–758, Tailwind `@apply` with `gray-*`/`indigo-*` palette utilities and `dark:` variants) and a "Night watch" layer (lines 760–1048) that redefines most of the same selectors with CSS custom properties. Roughly 25 selectors are defined twice with different values, so what renders depends on source order, and dark mode is handled two ways (Tailwind `dark:` variants and token swaps). The redesign must collapse this into one token layer and one component layer.

### 1.2 Pattern inventory

| Pattern | Where it appears | Current classes / components |
|---|---|---|
| Buttons (action) | Move rows, drawer, card footers, toolbar, chart cards, review mode | `.link-btn`, `.link-btn.primary`, `.icon-btn`, `.more-btn`, `.week-step`, `.sidebar-toggle`, `.platform-toggle` |
| Toggle buttons (aria-pressed) | Mark read / followed up, platform focus | `.link-btn[aria-pressed]`, `.platform-toggle[aria-pressed]` |
| Filter chips with counts | Watch Tower toolbar | `.filter-chip`, `.filter-chip.signal-tag`, `.pill-count` |
| Segmented controls | Summary/Detail, language, theme, response filter, V3 range | `.segmented`, `.watch-filters .segmented`, `.watch-toolbar .segmented` |
| Tabs | Radio Satellite horizons | `.horizon-tabs`, sliding `::after` underline |
| Selects | C1 year, week picker, review bar | `.select`, `.week-select` |
| Static tags / chips / badges | Everywhere | `.tag`, `.tag.strong`, `.tag.estimate`, `.tag.draft`, `.tag.rejected`, `.tag.status-ok`, `.tag.rel-high`, `.tag.mono`, `.new-tag`, `.focus-chip`, `.foot-chip`, `.hero-week`, `.id-badge`, `.monitor-tag`, `.priority-chip`, `.response-chip`, `.verdict-badge`, `.v1-chip`, `.signal-tag`, `.status-text`, `.flag-inline` |
| Cards / panels | Every page | `.card`, `.panel`, `section.section.panel`, `.verdict-card`, `.action-card`, `.action-card.compact`, `.headline-card`, `.v2-quad`, `.v2-tile`, `.job`, `.review-box`, `.evidence-link`, `.archive-list a`, `.kpi-strip`, `.how-score`, `.video-card` |
| Section / card headers | Every page | `.page-head`, `.section-head`, `.card-head`, `.card-head-text`, `.card-title-lg`, `.eyebrow`, `.subhead`, `.horizon-head`, `.v2-quad-head`, `.drawer-head` |
| Links | Section links, card links, evidence IDs | `.section-link`, `.card-link`, `.link-btn.ev-id`, `.ids .ev-id`, `.drawer-card-link`, raw `<a>` in drawers |
| Tables | Chart table views, V2 profile, How-verdict | `.table-wrap`, `table.data`, `.profile-table`, `.compact-table`, `td.wrap`, `td.num` |
| Drawer / dialog | Move drawer, evidence panel | `.drawer`, `.drawer-body`, `.drawer-head`, `.drawer-title`, `.drawer-sec`, `.drawer-links` |
| Empty / loading / error states | Every data panel | `.state`, `.state.empty-state`, `.state.compact`, `.quiet-state`, `<p class="muted small">`, `FileError` |
| Notices | Sample banner, alerts, disclaimers | `.sample-banner`, `.alert-inline` (`Alert`), `.disclaimer` (`Disclaimer`) |
| KPI tiles | Harbor KPI strip; old stat tiles | `.kpi-strip`, `.kpi`, `.kpi-value`, `.stat-tile`, `.stat-value`, `.link-tile` |
| Logos with names | Titles, chips, tables, chart labels | `PlatformName`, `Actor`, `.platform-label`, `.platform-name`, `.move-actor`, `.v1-chip .platform-logo` |
| Meters | Verdict ratings, likelihood, (legacy) segment bars | `Rating`, `.rating`, `.rating-bars`, `.rating-pair`, `.seg-track` |
| Timelines / feeds | Watch Tower, Port moves, V3 lanes, watch next | `MoveRow`, `.move-row`, `.watch-move`, `.likely-response`, `.linked-cards`, `.next-list`, `TimelineLanes` |
| Chart frames | Warehouse V1–V4, C1–C3 | `ChartCard`, `.chart-box`, `.legend`, `.key-*`, `.tooltip`, `CardFoot` |
| Navigation | Sidebar, mobile | `.sidebar`, `.nav`, `.nav-label`, `.nav .sub`, `.brand`, `.brand-mark`, `.toolbar` |

### 1.3 Inconsistencies (file + class)

Ordered by how much visual noise they cause. The first ten are the summary list.

1. **Five button classes for one job, each with its own height, radius and hover.** `.link-btn` (`styles.css` 638 and again 873: 28 px, r 8), `.icon-btn` (287 and 881: 32 px, r 8 then r 6 from `@apply rounded-md`), `.week-step` (936: 30 px circle), `.more-btn` (884: text-only underline), `.platform-toggle` (667: no chrome). Hover uses `gray-50` in one layer and `var(--surface-hover)` in the other. Disabled exists only on `.icon-btn` (445) and `.week-step` (938).
2. **Pressed / selected is styled three ways.** `.link-btn[aria-pressed=true]` and `.filter-chip[aria-pressed=true]` fill with ink (647, 877, 655, 866); `.segmented button[aria-pressed=true]` uses a grey fill (227, 985); `.platform-toggle[aria-pressed]` (669) only recolours its icon; `.horizon-tabs [aria-selected]` uses an indigo underline. A reader cannot learn one "this is on" signal.
3. **Selectors defined twice with conflicting values (cascade fights).** `.card` (256 HyperUI `p-6 rounded-lg` vs 790 `r 12, 20/22 px`), `.filter-chip` (650 vs 863), `.link-btn` (638 vs 873), `.segmented` (219 vs 982), `.headline-card` (339 vs 799), `.brand-mark` (192 vs 962), `.nav a` (202 vs 971), `.archive-list a` (463 vs 944), `.tag` (278 vs 795), `.state` (295 vs 796), `.drawer[open]` + `@keyframes drawer-in` (678/679 vs 990/991), `.section-head h2` (16 px at 245, 18 px at 773), `.card-head h3` (14 px at 262, 15 px at 774).
4. **Static labels have eight shapes.** Radius: `.tag` 999, `.verdict-badge` 999, `.response-chip` 999, `.foot-chip` 999, `.hero-week` 999, `.monitor-tag` 4, `.priority-chip` 4, `.id-badge` 5. Heights: 20 (`.monitor-tag`, `.priority-chip`, `.verdict-badge.sm`), 22 (`.response-chip`, `.foot-chip`, `.id-badge`), 24 (`.verdict-badge`), 26 (`.v1-chip`), 28 (`.verdict-card .verdict-badge` at 894). Font sizes 11, 11.5, 12, 12.5, 13.
5. **The brand indigo competes with the verdict palette.** `--brand #4f46e5 / --brand-2 #4338ca` sits between partner blue `#2a78d6` and both violet `#8a5cc7`, and it is used for the primary button, the "Do first" chip (`.priority-chip.do_first`, 520, filled indigo), `.focus-chip` and `.new-tag` (658–659, raw `indigo-*` utilities), the tab underline, the nav indicator with glow (974), `.id-badge`, `.ref-chip` and evidence links. On Harbor, a filled indigo "Do first" chip next to a violet "Both" badge reads as two verdicts. Colour must be reserved for meaning.
6. **Verdict chips fail contrast.** `.v1-chip.partner/.rival/.both` (590–593) put white 12.5 px text on the solid verdict hue: white on rival `#e34948` = **3.95:1**, white on partner `#2a78d6` = **4.42:1**, both below 4.5:1. The hues stay; the chip treatment changes (3.9).
7. **Surface hierarchy has no rule.** `.panel` (r 14 + `--elev` shadow), `.card` (r 12, no shadow), `.verdict-card` (r 14 + elev + lift on hover), `.action-card` (r 10, `--surface-2`, 3 px left rule), `.v2-quad`/`.v2-tile` (r 6), `.job`/`.review-box` (r 8), `.archive-list a` (r 10 + lift), `.evidence-link` (r 8 + lift), `.kpi-strip` (r 14), `.headline-card` (r 18). Ten radii are in use (3, 4, 5, 6, 8, 10, 12, 13, 14, 18).
8. **Header patterns and heading levels drift.** `.section-head` (eyebrow + h2 + p + tags + `.section-link`), `.card-head` (`.id-badge` + h3 + `.q` + controls), `.card-title-lg` (an h2 inside `.card-head`, `WatchTower.jsx`), `.horizon-head` (2 px rule), `.subhead` (uppercase 12 px), `.v2-quad-head`. Port's "Ships" is an h3 in a card (`WatchBrief.jsx` `Moves`) while Harbor's Watch Tower is an h2. Warehouse prints the same words twice: section h2 "Verdict board" and V1 card title "Verdict board" (`Analytics.jsx` + `FrameworkViews.jsx` `V1VerdictGrid`).
9. **Uppercase transforms mangle the brand name.** `.subhead` and `.eyebrow` use `text-transform: uppercase`, so "ETtoday's likely response" renders "ETTODAY'S LIKELY RESPONSE", and in zh "ETTODAY 最可能的回應" (`WatchTower.jsx` `MoveResponse`). Brand names must keep their casing.
10. **Logo rule broken in a title.** The move drawer title uses plain `actor()` text (`MoveDrawer.jsx`, `h2#drawer-title`) while the evidence panel title uses `<Actor>` logo + name (`EvidenceDialog.jsx`). Chart labels also skip logos: C1 x-axis ticks and C3 legend/end labels print plain outlet names (`FigureCharts.jsx`), although `PlatformLogo.jsx` says chart labels carry logos.
11. **Sticky layers collide.** `.watch-toolbar` is `sticky; top: 57px` (856) and covers the Watch Tower header ("Recent moves", "Last 90 days") once the page scrolls; the move list also scrolls inside its own box (`.watch-scroll` / `.watch-moves`), giving three scroll contexts on one screen.
12. **Meta text uses five sizes.** 11 px (`.ids` at 480, `.pill-count`), 11.5 px (`.filter-hint`, `.trigger-cards`, `.flag-inline`, `.status-text`), 12 px (most meta), 12.5 px (`.card-head .q` at 263, `.verdict-meaning`, `.action-why`, `.change-list`), 13 px (`.section-head p`). Line 776–777 then forces many of them to 12 px, but not all.
13. **Focus ring has four implementations.** Global `:focus-visible` outline (163) plus a glow `box-shadow` (767); per-component outlines (648); inset outline on tabs (700, offset −2); SVG stroke for timeline dots (617); `.headline-card :focus-visible { outline-color: #fff }` (843).
14. **Accent bars sit on different edges.** Verdict card: 3 px top bar (`::before`, 889). Action card: 3 px left border (397). Archive current row: 3 px left bar in brand (948). Nav current: 3 px left bar with glow (974). Changed verdict row: amber gradient (`.vstatus-list li.changed`, 554).
15. **Response chip reuses the "unverified / sample" amber.** `.response-chip.respond_selectively` (515) uses `--sample-bg/--sample-ink`, the same colour as "Not yet signed" and "Sample data" tags. A response type should not look like a data-quality warning.
16. **Red means four things.** Rival verdict, `Alert` (integrity issue, `.alert-inline` uses `--rival-soft`), fired trigger (`.trigger-icon.fired`, `--critical-ink` = `--rival-ink`), rejected tag. Always paired with icon and label today, but the alert treatment needs a distinct shape.
17. **Five empty-state patterns.** `.state` (dashed box, min-height 220), `.state.empty-state` (icon + text, 120), `.state.compact`, `.quiet-state` (leaf icon inline), and bare `<p className="muted small">` for "No actions", "No rating change", "Nothing scheduled", "None yet".
18. **Mixed colour sources.** Tailwind palette utilities (`text-gray-900` in `.page-head h1` 240, `bg-white dark:bg-gray-900` in `table.data th` 324, `indigo-*` in `.focus-chip`/`.new-tag`/`.review-bar`) next to tokens. Hard-coded colours: hero `#e8eefb`, `#9fb4d9`, `#c3d1ea`; `.v1-chip .platform-logo { background:#fff }`; V4 node label `fill="#ffffff"` (`FrameworkViews.jsx`).
19. **Inline styles in JSX.** `Alert`/`Disclaimer` icons `style={{ flex:'none', marginTop:2 }}` (`ui.jsx`), Languages icon `style={{ margin:'0 4px 0 6px' … }}` (`App.jsx`), `style={{ marginTop: 4 }}` (`WatchBrief.jsx` `TriggersFired`), `style={{ maxHeight:'none' }}` (`FrameworkViews.jsx` V2).
20. **Nested interactive elements.** `.drawer-card-link` wraps a whole `ActionCard` in an `<a>` while the card contains `EvidenceId` `<button>`s (`MoveDrawer.jsx`). `.verdict-card` puts a click handler on the `<article>` around a real `<button>` (`Harbor.jsx` `VerdictCard`).
21. **One primary per row, repeated.** Every Watch Tower row carries a filled "Details" button (`WatchTower.jsx` `.link-btn.primary`), producing a column of filled buttons down the feed.
22. **Chart edge cases.** C3 draws a line chart from a single period (live data has one month, so it renders four dots and floating labels); C2's empty card leaves a hole in the two-column grid; V3 lag labels collide on close links ("53d68d" on the Google lane); the V3 12-month range leaves 9 empty months when moves cluster late.
23. **Naming mismatches (content, flag to owner).** Nav "Port" vs page title "Weekly Platform Watch Brief"; zh `navHarbor` and `briefTitle` are the untranslated "Harbor" (`i18n.jsx` 239, 344) while Port/Warehouse are translated (港口, 倉庫). Not changed by this spec; listed so the owner can decide.
24. **Mobile header costs ~320 px.** At 390 px the sidebar becomes a wrapped row (brand, nav with the Video item clipped), then the toolbar wraps to three rows before the page title. `.likely-response` keeps its 96 px left indent on mobile (632), and Watch Tower filters wrap to four rows.

---

## 2. Visual direction: "Newsroom Ledger"

### 2.1 Rationale

ET Lighthouse is read once a week by newsroom strategy and management staff who need one answer quickly (which platforms to partner with, which to treat as rivals, and what to do next) and then the evidence behind it. The current night-sky look gives the hero drama but spends its colour on decoration, and its indigo brand colour sits right between the partner blue and the "both" violet that carry the dashboard's meaning. Newsroom Ledger borrows from the thing these readers handle every day, the printed front page: a warm paper page, white sheets, ink-black type, hairline rules instead of shadows, and a serif headline set like a splash. The chrome (buttons, tabs, selection, focus) is monochrome ink, so the only colour on screen is colour that means something: partner, rival, both, cooperation, competition, and the chart series. This makes the verdict colours read faster, keeps the validated chart surfaces exactly as tested, and stays calm enough for a weekly decision meeting on a projector or a phone.

Principles:

- **Colour is data.** UI chrome is ink and paper. Hue appears only for verdicts, signals, chart series, status (approved, unverified, error) and the brand mark.
- **Rules, not boxes.** Hairline rules separate content; cards are flat sheets with a 1 px border. Shadows only for things that float (tooltip, drawer, menu).
- **Type carries hierarchy.** Serif for the weekly headline only; a neutral sans for everything else; tabular numerals everywhere numbers sit in columns.
- **Static vs interactive is visible from shape.** Static labels are squared (radius 4). Interactive toggles are pills. Buttons are radius 6.

### 2.2 Colour tokens

All UI text pairs below were computed (WCAG 2.x relative luminance). Chart series and verdict hues are unchanged.

#### Neutrals and UI

| Token | Light | Dark | Use | Contrast notes |
|---|---|---|---|---|
| `--page` | `#f5f4f0` | `#0b0e14` | App background (paper) | — |
| `--surface` | `#ffffff` | `#111827` | Cards, drawer, table body, **chart surface** | Validated chart surfaces |
| `--surface-2` | `#f7f6f3` | `#0d1320` | Inset areas, table header, zebra, meter tracks' container | — |
| `--surface-hover` | `#efeee9` | `#1a2233` | Row / button hover | — |
| `--rule` | `#e3e1db` | `#253041` | Hairlines, card borders, dividers | decorative |
| `--rule-strong` | `#c9c6bd` | `#3a4558` | Section underline, hover border | decorative |
| `--control-border` | `#858a96` | `#667085` | Input, select, outline-button boundary | 3.46 / 3.57:1 on surface (≥3:1, WCAG 1.4.11) |
| `--ink` | `#14171f` | `#f3f4f6` | Primary text, primary button fill, selected fill, focus ring | 17.9 / 16.1:1 on surface |
| `--ink-2` | `#3d4350` | `#c8ced9` | Secondary text | 9.9 / 11.2:1 |
| `--muted` | `#5f6573` | `#9aa3b2` | Meta text, captions, axis labels | 5.84 / 6.97:1 on surface, ≥5.0 on every neutral |
| `--on-ink` | `#ffffff` | `#111827` | Text on ink fills | 17.9 / 16.1:1 |
| `--focus` | `= --ink` | `= --ink` | 2 px focus ring | ≥16:1 vs page and surface |
| `--focus-on-ink` | `= --on-ink` | `= --on-ink` | Focus ring inside ink-filled surfaces (toast, inverse kbd, children of ink controls) | 17.9 / 16.1:1 vs ink |
| `--brand-tile` | `#14171f` | `#14171f` (pinned, not flipped) | Brand mark tile only | dark: 1 px `--rule` border so the tile separates from the `#0b0e14` page |
| `--lamp` | `#f2b632` | `#f2b632` | Brand mark lamp only | 9.82:1 on `--brand-tile` in **both** themes (it was 1.66:1 in dark when the tile used `--ink`) |

#### Status (always with icon + label)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--good-ink` / `--good-soft` | `#166534` / `#eaf6ee` | `#4ade80` / `#0f2a1a` | Approved, trigger clear (6.4 / 8.8:1) |
| `--warn-ink` / `--warn-soft` / `--warn-rule` | `#8a4b00` / `#fff7e6` / `#f3d18a` | `#f5c766` / `#2a1f0a` / `#5c4310` | Sample data, not yet signed, indicative (6.4 / 10.2:1). Same values as today's `--sample-*` |
| `--danger-ink` / `--danger-soft` | `#b42323` / `#fdecec` | `#f19a9a` / `#3a1717` | Alerts, fired trigger, rejected. Same values as `--rival-ink/-soft`; distinguished by shape (3.12) |

#### Verdicts and signals (hues unchanged, contrast-validated)

| Token | Light | Dark |
|---|---|---|
| `--partner` / `-soft` / `-ink` | `#2a78d6` / `#e7f0fb` / `#1c5cab` | `#3987e5` / `#13233f` / `#86b6ef` |
| `--both` / `-soft` / `-ink` | `#8a5cc7` / `#f1ebfa` / `#6a3fa8` | `#a47ce0` / `#261a3a` / `#c7a9f0` |
| `--rival` / `-soft` / `-ink` | `#e34948` / `#fdecec` / `#b42323` | `#e66767` / `#3a1717` / `#f19a9a` |
| `--lowpri` / `-soft` / `-ink` | `#94a3b8` / `#eef1f5` / `#475569` | `#64748b` / `#1a2230` / `#a3acb9` |

Signal mapping stays: cooperation → partner, competition → rival, both → both, neutral → `--neutral-1`. Ink-on-soft pairs: partner 5.76 / 7.43, rival 5.74 / 7.48, both 6.23 / 8.02, low priority 6.69 / 6.96 (light / dark).

Flag (not a hue change): the low-priority / neutral mark `#94a3b8` is 2.56:1 on white, under the 3:1 non-text minimum. It is always paired with a text label, so it passes by redundancy; do not use it as the only cue anywhere (for example a dot without a label).

#### Chart series (unchanged)

`--series-1..5`, `--owned-1/2`, `--neutral-1..3`, `--emphasis-muted`, `--grid`, `--axis`: keep current light and dark values exactly. Keep `--grid` `#e5e7eb` / `#1a2742` and `--axis` `#d1d5db` / `#34435f`. Light slots 3–5 remain below 3:1, so the existing relief rule (table view + direct labels on every chart) stays mandatory.

`--brand-2` is read by `useChartTokens` (`lib/theme.js`) and used for the ETtoday node and lines in V4. Alias it: `--brand-2: var(--ink)`. The V4 ETtoday node label must then use `tk.surface` instead of the hard-coded `#ffffff` so it stays legible in dark mode (ink node becomes light).

#### Token CSS (paste-ready, complete)

Every value is written out. The verdict, signal, series, owned, neutral, emphasis, grid and axis values are copied from today's `styles.css` (`:root` lines 48–82 and the `[data-theme='dark']` block lines 126–139); the finish-gate check B1 diffs them against the running app. Raw tokens live on `:root` / `[data-theme='dark']`; `@theme` and `@theme inline` turn them into Tailwind utilities.

```css
@import "tailwindcss";
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));

/* ── Raw tokens: light ── */
:root {
  color-scheme: light;
  /* neutrals */
  --page:#f5f4f0; --surface:#ffffff; --surface-2:#f7f6f3; --surface-hover:#efeee9;
  --rule:#e3e1db; --rule-strong:#c9c6bd; --control-border:#858a96;
  --ink:#14171f; --ink-2:#3d4350; --muted:#5f6573; --on-ink:#ffffff;
  --focus:var(--ink); --focus-on-ink:var(--on-ink);
  /* brand mark: pinned, identical in both themes */
  --brand-tile:#14171f; --lamp:#f2b632;
  /* status */
  --good-ink:#166534; --good-soft:#eaf6ee;
  --warn-ink:#8a4b00; --warn-soft:#fff7e6; --warn-rule:#f3d18a;
  --danger-ink:#b42323; --danger-soft:#fdecec;
  /* verdicts (unchanged) */
  --partner:#2a78d6; --both:#8a5cc7; --rival:#e34948; --lowpri:#94a3b8;
  --partner-soft:#e7f0fb; --both-soft:#f1ebfa; --rival-soft:#fdecec; --lowpri-soft:#eef1f5;
  --partner-ink:#1c5cab; --both-ink:#6a3fa8; --rival-ink:#b42323; --lowpri-ink:#475569;
  /* chart series and encodings (unchanged) */
  --series-1:#2a78d6; --series-2:#eb6834; --series-3:#1baf7a; --series-4:#eda100; --series-5:#e87ba4;
  --owned-1:#2a78d6; --owned-2:#184f95;
  --neutral-1:#94a3b8; --neutral-2:#b8c2d1; --neutral-3:#d5dce6; --emphasis-muted:#b8c2d1;
  --grid:#e5e7eb; --axis:#d1d5db;
  /* elevation */
  --elev-pop: 0 1px 2px rgb(20 23 31 / .06), 0 8px 24px -8px rgb(20 23 31 / .18);
  --elev-overlay: -16px 0 48px -12px rgb(20 23 31 / .28);
  --scrim: rgb(20 23 31 / .40);
  /* motion (= UX spec §6.1) */
  --dur-instant:0ms; --dur-fast:120ms; --dur-base:200ms; --dur-slow:280ms; --dur-exit:180ms;
  /* zh leading: switched by :lang below */
  --lh-headline:1.15; --lh-page:1.2; --lh-section:1.3; --lh-card:1.35; --lh-body:1.55; --lh-meta:1.45; --lh-label:1.35;
  /* legacy aliases, delete at the end of Phase 1 (read by lib/theme.js and old selectors) */
  --border:var(--rule); --brand-2:var(--ink);
  --sample-bg:var(--warn-soft); --sample-border:var(--warn-rule); --sample-ink:var(--warn-ink);
  --critical-ink:var(--danger-ink); --good:var(--good-ink);
}

/* ── Raw tokens: dark ── */
:root[data-theme='dark'] {
  color-scheme: dark;
  --page:#0b0e14; --surface:#111827; --surface-2:#0d1320; --surface-hover:#1a2233;
  --rule:#253041; --rule-strong:#3a4558; --control-border:#667085;
  --ink:#f3f4f6; --ink-2:#c8ced9; --muted:#9aa3b2; --on-ink:#111827;
  /* --brand-tile and --lamp intentionally not overridden */
  --good-ink:#4ade80; --good-soft:#0f2a1a;
  --warn-ink:#f5c766; --warn-soft:#2a1f0a; --warn-rule:#5c4310;
  --danger-ink:#f19a9a; --danger-soft:#3a1717;
  --partner:#3987e5; --both:#a47ce0; --rival:#e66767; --lowpri:#64748b;
  --partner-soft:#13233f; --both-soft:#261a3a; --rival-soft:#3a1717; --lowpri-soft:#1a2230;
  --partner-ink:#86b6ef; --both-ink:#c7a9f0; --rival-ink:#f19a9a; --lowpri-ink:#a3acb9;
  --series-1:#3987e5; --series-2:#d95926; --series-3:#199e70; --series-4:#c98500; --series-5:#d55181;
  --owned-1:#3987e5; --owned-2:#86b6ef;
  --neutral-1:#64748b; --neutral-2:#475569; --neutral-3:#334155; --emphasis-muted:#475569;
  --grid:#1a2742; --axis:#34435f;
  --elev-pop: 0 1px 0 rgb(0 0 0 / .5), 0 12px 32px -8px rgb(0 0 0 / .7);
  --elev-overlay: -16px 0 48px -12px rgb(0 0 0 / .8);
  --scrim: rgb(0 0 0 / .60);
}
/* No @media (prefers-color-scheme) copy of the dark block: index.html always stamps data-theme before first
   paint (requirement in 5.5, Phase 1 step 1). This removes the duplicated dark block (styles.css 104–125). */

:lang(zh-Hant), :lang(zh-Hant-TW) {
  --lh-headline:1.35; --lh-page:1.3; --lh-section:1.4; --lh-card:1.45; --lh-body:1.7; --lh-meta:1.6; --lh-label:1.4;
}

/* ── Literal theme values: fonts, type scale, radius, easing ── */
@theme {
  --font-sans: 'Inter Variable', 'Inter', ui-sans-serif, system-ui, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif;
  --font-serif: 'Source Serif 4 Variable', 'Source Serif 4', 'Noto Serif TC', 'Songti TC', Georgia, serif;
  --font-mono: 'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Radius: Tailwind v4's own defaults, restated so they cannot drift. Spec names = Tailwind names. */
  --radius-sm: 0.25rem;  /* 4 px  static labels, kbd, meter segments */
  --radius-md: 0.375rem; /* 6 px  buttons, inputs, selects, segmented, list rows, inset cards, tiles, alerts, states */
  --radius-lg: 0.5rem;   /* 8 px  cards, tables, drawer blocks, video, toast, preview, palette */
  /* rounded-full (pill): filter chips and count bubbles only */

  --ease-out: cubic-bezier(.2,.8,.2,1);
  --ease-in: cubic-bezier(.4,0,1,1);
  --ease-standard: cubic-bezier(.4,0,.2,1);
}

/* ── Variable-backed utilities (follow theme and language) ── */
@theme inline {
  /* type scale: text-headline … text-kpi */
  --text-headline: clamp(1.75rem, 2.4vw + 0.5rem, 2.5rem); --text-headline--line-height: var(--lh-headline); --text-headline--font-weight: 600;
  --text-page: 1.75rem;    --text-page--line-height: var(--lh-page);       --text-page--font-weight: 600;
  --text-section: 1.25rem; --text-section--line-height: var(--lh-section); --text-section--font-weight: 600;
  --text-card: 1rem;       --text-card--line-height: var(--lh-card);       --text-card--font-weight: 600;
  --text-body: 0.875rem;   --text-body--line-height: var(--lh-body);
  --text-meta: 0.8125rem;  --text-meta--line-height: var(--lh-meta);
  --text-label: 0.75rem;   --text-label--line-height: var(--lh-label);     --text-label--font-weight: 500;
  --text-micro: 0.6875rem; --text-micro--line-height: 1.3;             --text-micro--font-weight: 600;
  --text-kpi: 2rem;        --text-kpi--line-height: 1.05; --text-kpi--letter-spacing: -0.02em; --text-kpi--font-weight: 600;

  /* colours */
  --color-page: var(--page); --color-surface: var(--surface); --color-surface-2: var(--surface-2); --color-surface-hover: var(--surface-hover);
  --color-rule: var(--rule); --color-rule-strong: var(--rule-strong); --color-control: var(--control-border);
  --color-ink: var(--ink); --color-ink-2: var(--ink-2); --color-muted: var(--muted); --color-on-ink: var(--on-ink);
  --color-brand-tile: var(--brand-tile); --color-lamp: var(--lamp);
  --color-partner: var(--partner); --color-partner-soft: var(--partner-soft); --color-partner-ink: var(--partner-ink);
  --color-both: var(--both); --color-both-soft: var(--both-soft); --color-both-ink: var(--both-ink);
  --color-rival: var(--rival); --color-rival-soft: var(--rival-soft); --color-rival-ink: var(--rival-ink);
  --color-lowpri: var(--lowpri); --color-lowpri-soft: var(--lowpri-soft); --color-lowpri-ink: var(--lowpri-ink);
  --color-good: var(--good-ink); --color-good-soft: var(--good-soft);
  --color-warn: var(--warn-ink); --color-warn-soft: var(--warn-soft); --color-warn-rule: var(--warn-rule);
  --color-danger: var(--danger-ink); --color-danger-soft: var(--danger-soft);

  /* elevation: shadow-pop, shadow-overlay */
  --shadow-pop: var(--elev-pop);
  --shadow-overlay: var(--elev-overlay);
}

/* ── Base ── */
@layer base {
  body { @apply bg-page text-ink font-sans text-body; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; }
  :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  /* Focus inside ink-filled surfaces (toast, inverse kbd, children of ink-filled controls) */
  .surface-ink :focus-visible, .surface-ink:focus-visible { outline-color: var(--focus-on-ink); }
  dialog::backdrop { background: var(--scrim); }
  img, svg { display: inline-block; }
}
```

Name clash check: colour names (`ink`, `muted`, `surface`, `rule`, …) and size names (`headline`, `page`, `section`, `card`, `body`, `meta`, `label`, `micro`, `kpi`) do not overlap, so `text-ink` is a colour and `text-meta` a size. Recipes below write `shadow-pop` / `shadow-overlay` (utilities), and `bg-[var(--scrim)]` for the backdrop.

With `@theme inline`, utilities such as `bg-surface`, `text-ink-2`, `border-rule`, `bg-partner-soft` resolve to the live variable, so one class works in both themes and the `dark:` variant is needed only for rare exceptions. Do not use raw `gray-*` / `indigo-*` palette utilities anywhere after migration.

### 2.3 Typography

| Role | Family | Fallback stack |
|---|---|---|
| UI and body (`--font-sans`, utility `font-sans`) | **Inter** (variable) | `'Inter', ui-sans-serif, system-ui, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif` |
| Weekly headline only (`--font-serif`, utility `font-serif`) | **Source Serif 4** (Latin) + **Noto Serif TC** (zh) | `'Source Serif 4', 'Noto Serif TC', 'Songti TC', Georgia, serif` |
| IDs and code (`--font-mono`, utility `font-mono`) | **JetBrains Mono** | `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` |

Retire Space Grotesk and Fira Code. CJK body text uses the system Traditional Chinese sans (PingFang TC / Microsoft JhengHei), which avoids downloading a full CJK sans; only the headline serif is loaded for zh, at weight 600.

Global numeric rule: `font-variant-numeric: tabular-nums` on `body` (already present), plus `font-feature-settings: "cv11", "ss01"` on Inter for the single-storey a and open digits (optional).

Scale (px / line-height / weight), implemented as the `--text-*` tokens in the block above. en and zh share sizes; zh gets more leading through the `:lang(zh-Hant)` override of `--lh-*`.

| Token | Size | LH en / zh | Weight | Use |
|---|---|---|---|---|
| `text-headline` | `clamp(28px, 2.4vw + 8px, 40px)` | 1.15 / 1.35 | 600 serif | Weekly headline sentence (Harbor, Port) |
| `text-page` | 28 | 1.2 / 1.3 | 600 | Page title (h1). 24 at <640 |
| `text-section` | 20 | 1.3 / 1.4 | 600 | Section title (h2) |
| `text-card` | 16 | 1.35 / 1.45 | 600 | Card title (h3), drawer section titles |
| `text-body` | 14 | 1.55 / 1.7 | 400 | Body, summaries, reasons |
| `text-meta` | 13 | 1.45 / 1.6 | 400 | Descriptions, captions, card foot, chips with sentence text |
| `text-label` | 12 | 1.35 / 1.4 | 500 | Tags, chip labels, table header, legend, axis text in HTML |
| `text-micro` | 11 | 1.3 | 600, no tracking, no transform | Smallest labels only: `id` Tag, `kbd`, `sm` tags, V1 `sm` chips. (Replaces the old "eyebrow" token; there are no eyebrows. Heading subtitles use `text-meta` / `text-label`, 3.12) |
| `text-kpi` | 32 | 1.05 | 600, tracking −0.02em | KPI figures (24 at <640) |

Only 11 / 12 / 13 / 14 / 16 / 20 / 28 / 32 (KPI) / headline are allowed. Remove 11.5, 12.5, 15, 17, 18, 22, 30. Emphasis inside `text-body` uses `font-medium` / `font-semibold`, not another size.

Casing rule (fixes inconsistency 9): **no `text-transform: uppercase` anywhere in the app.** Heading subtitles, subheads, group labels and tags are written in sentence case in `i18n.jsx` and render exactly as written. This removes the "ETTODAY" risk for good and keeps CJK untouched. No letter-spacing on eyebrows either (it hurts CJK and is unnecessary without capitals).

### 2.4 Spacing, radius, elevation, motion

**Spacing** (4 px base, Tailwind default scale): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 (`1, 2, 3, 4, 5, 6, 8, 10, 12, 16`). Card padding 20 (16 at <640). Section gap 32. Page gutters `clamp(16px, 3vw, 32px)`. Gap between cards in a grid 24 (16 at <640).

**Radius** (Tailwind v4's default names and values, pinned in `@theme`; there is no separate `--r-*` scale)

| Utility | Value | Use |
|---|---|---|
| `rounded-sm` | 4 px | Static labels (tags, verdict badges, priority, monitor, response chips), ID tag, `kbd`, meter segments (`rounded-[2px]` for the 6 px-tall segments) |
| `rounded-md` | 6 px | Buttons, inputs, selects, segmented control and its items' container, list rows, **inset cards, tiles, Alert, Notice, State boxes, since-last-visit bar, tooltip, brand tile** |
| `rounded-lg` | 8 px | Cards (`default`), tables, drawer inner blocks, video, toast, preview card, palette, shortcut sheet |
| `rounded-full` | pill | Interactive toggles only: filter chips and their count bubbles. (The segmented control is a 6 px button group, not a pill.) |

Nested surfaces step down: an 8 px card holds 6 px inset cards, which hold 4 px labels. Delete radii 3, 5, 10, 12, 13, 14, 18. 

**Elevation**

| Level | Token | Light | Dark | Use |
|---|---|---|---|---|
| 0 | — | 1 px `--rule` border, no shadow | same | Cards, panels, tables |
| 1 | `shadow-pop` (`--elev-pop`) | `0 1px 2px rgb(20 23 31 / .06), 0 8px 24px -8px rgb(20 23 31 / .18)` | `0 1px 0 rgb(0 0 0 / .5), 0 12px 32px -8px rgb(0 0 0 / .7)` | Tooltip, popover, sticky toolbar when stuck |
| 2 | `shadow-overlay` (`--elev-overlay`) | `-16px 0 48px -12px rgb(20 23 31 / .28)` | `-16px 0 48px -12px rgb(0 0 0 / .8)` | Drawer, nav sheet |
| Backdrop | `--scrim` (`dialog::backdrop`) | `rgb(20 23 31 / .40)` | `rgb(0 0 0 / .60)` | Dialog backdrop, no blur |

No hover lift (`translateY`) on cards. Hover on an interactive card changes the border to `--rule-strong` and the background to `--surface-hover` for rows.

**Motion** (identical to UX spec §6.1; the UX spec owns what animates). Durations are raw `--dur-*` variables (use `duration-[var(--dur-fast)]`); easings are Tailwind theme values (`ease-out`, `ease-in`, `ease-standard`), overriding Tailwind's defaults for `ease-out` / `ease-in`.

| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 0 ms | Focus ring, `aria-pressed` state, selection, data changes |
| `--dur-fast` | 120 ms | Hover/press colour, panel content cross-fade, chip tint |
| `--dur-base` | 200 ms | Previews, toasts, tab underline, "Show more" reveal (opacity), `<details>` open |
| `--dur-slow` | 280 ms | Drawer and nav sheet enter, sidebar collapse |
| `--dur-exit` | 180 ms | Drawer, toast and preview exit |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Everything entering |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | Everything leaving |
| `--ease-standard` | `cubic-bezier(.4,0,.2,1)` | In-place changes (underline, highlight) |

Removed: the rotating lighthouse beam (`@keyframes beam`, and with it the whole night-sky hero), the page load `rise` cascade (`.content > *`), the `card-flash` double pulse (replaced by one 1.2 s `--focus` outline pulse on deep-link arrival; static 2 px outline for 3 s under reduced motion). Under `prefers-reduced-motion: reduce`: no transforms; opacity fades ≤100 ms remain; tab indicator jumps.

---

## 3. Component system

Implementation shape: keep the codebase's semantic-class approach. Each component below is (a) a class recipe in `@layer components` in `styles.css` built with `@apply` on the token utilities from 2.2, and (b) where noted, a React component in `src/components/` that owns the markup. HyperUI is the base: the recipes follow HyperUI's Buttons, Badges, Button Groups, Tabs, Tables, Inputs/Selects, Details/Accordions, Drawers (Slide-overs) and Stats patterns, re-coloured with the tokens.

Shared state rules for every interactive component:

| State | Treatment |
|---|---|
| Hover | Background `surface-hover` (neutral) or 8 % darker fill (ink), `--dur-fast` |
| Focus-visible | `outline: 2px solid var(--focus); outline-offset: 2px;` appears instantly (`--dur-instant`). Same everywhere, including SVG elements (use `outline` on the `<circle>`'s wrapper `<g>` or a 2 px `--focus` stroke). No glow box-shadow. **Inside ink-filled surfaces** (toast, inverse `kbd`, anything inside an element with class `surface-ink`) the ring colour is `--focus-on-ink` (= `--on-ink`), because an ink ring on an ink fill is 1:1. Ink-filled controls themselves (primary button, On filter chip) keep the ink ring: with the 2 px offset it is drawn on the page/surface behind them, not on the fill |
| Active (mouse down) | Background one step darker than hover; no scale |
| Pressed / selected (`aria-pressed`, `aria-selected`, `aria-current`) | **Ink fill is reserved for two things only: the primary button and an On filter chip** (a filter is a page-level mode, so it may be loud). Per-row toggles go quiet when On (3.2): `surface-2` fill, filled icon, changed label. Tabs: ink underline (2 px). Nav items: ink left rule (2 px) + `surface-hover`. Segmented: raised segment (3.4) |
| Disabled | `opacity: .45; cursor: not-allowed`, no hover change. Real `disabled` attribute on buttons |
| Loading | Label stays, a 14 px lucide `Loader2` spins (static under reduced motion), `aria-busy="true"` |

Minimum hit target: 32 px tall on desktop for compact controls; 44 px tall (or 44 px with padding) at <640 px.

### 3.1 Button

React: `<Button variant size icon iconOnly>` in `src/components/Button.jsx`, rendering a real `<button type="button">` (or `<a>` when `href` is given, for navigation only).

| Variant | Light / dark | Use | Rule |
|---|---|---|---|
| `primary` | `bg-ink text-on-ink`, hover `bg-ink/90` | The one main action of a view or dialog (for example "Open week", review "Approve") | One primary style in the whole app. At most one per region; **never repeated per row** |
| `secondary` | `bg-surface text-ink border border-control`, hover `bg-surface-hover` | Per-row and panel actions: "Based on" move references, "Mark all as read", "Show n more", "Retry", "Table" | Default button |
| `ghost` | `text-ink-2`, no border, hover `bg-surface-hover text-ink` | Low-weight actions in dense rows: toolbar icons, drawer prev/next/close, "Clear marks" | — |
| `link` (TextButton) | `text-ink underline decoration-rule-strong underline-offset-3`, hover `decoration-ink` | In-flow actions that read like text: "More / Less", "+3" evidence overflow | Replaces `.more-btn` |

Sizes: `sm` 28 px (px-2.5, text-label 12, icon 14), `md` 32 px (px-3, text-meta 13, icon 16), `lg` 40 px (px-4, text-body 14, icon 16; mobile primary). Icon-only: square (28/32/40), `aria-label` required, tooltip via `title` optional.

Recipe:

```css
@layer components {
  .btn { @apply inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium
         transition-colors duration-[var(--dur-fast)] ease-standard disabled:opacity-45 disabled:cursor-not-allowed; }
  .btn-sm { @apply h-7 px-2.5 text-label; }  .btn-md { @apply h-8 px-3 text-meta; }  .btn-lg { @apply h-10 px-4 text-body; }
  .btn-icon.btn-sm { @apply w-7 px-0; } .btn-icon.btn-md { @apply w-8 px-0; } .btn-icon.btn-lg { @apply w-10 px-0; }
  .btn-primary   { @apply bg-ink text-on-ink hover:bg-ink/90 active:bg-ink/80; }
  .btn-secondary { @apply border border-control bg-surface text-ink hover:bg-surface-hover active:bg-rule; }
  .btn-ghost     { @apply text-ink-2 hover:bg-surface-hover hover:text-ink active:bg-rule; }
  .btn-link      { @apply h-auto px-0 text-ink underline decoration-rule-strong underline-offset-[3px] hover:decoration-ink; }
}
```

Replaces: `.link-btn`, `.link-btn.primary`, `.icon-btn`, `.more-btn`, `.week-step`, `.sidebar-toggle` styling, `a.icon-btn`. The Watch Tower "Details" button goes away: per UX spec §4.1 the move summary becomes the Move link (ObjectLink, 3.31), which also removes the column of filled buttons (inconsistency 21).

### 3.2 ToggleButton

A `Button` with `aria-pressed`. Used for "Mark as read (only you)" / "Read", "Mark followed up" / "Followed up", and the platform focus control.

- Off: `secondary sm` with an outline icon: `Check` ("Mark as read (only you)"), `CircleCheck` ("Mark followed up"), `Focus` ("Focus Harbor on {who}").
- On (quiet, so it never reads as a primary button): `bg-surface-2 border-rule text-ink-2`, icon swaps to its filled/affirmed form (`CheckCheck` for Read, `CircleCheckBig` for Followed up, `Focus` stays with `text-ink`), label changes to the state ("Read", "Followed up", "Focused on {who}"). Hover `bg-surface-hover text-ink`.
- The label and icon change carry the state; there is no colour fill. Screen readers get `aria-pressed="true"`.
- The focus toggle uses lucide `Focus` (not `Crosshair`, which is the `respond_selectively` icon).

Replaces `.link-btn[aria-pressed]`, `.platform-toggle`.

### 3.3 FilterChip (+ Count)

HyperUI "Badges" shape, made interactive. Real `<button aria-pressed>`.

- Shape: pill, height 28 at ≥640 and 36 at <640 (touch), `px-3`, text-label 12/500, gap 6.
- Off: `bg-surface border border-rule text-ink-2`, hover `bg-surface-hover text-ink`.
- On: `bg-ink border-ink text-on-ink` (the one non-button ink fill; allowed because a filter is page-level state and the chip is pill-shaped, so it cannot be mistaken for the 6 px primary button). Focus ring stays `--focus` with 2 px offset.
- Signal chips carry a 8 px dot in the signal colour before the label (dot stays coloured in both states; in the On state it sits on a 12 px `surface` disc so the hue stays visible on ink).
- Count: `.count` bubble, min-width 18, height 18, `rounded-full`, text 11/600, `bg-surface-2 text-ink-2`; inside an On chip `bg-on-ink/20 text-on-ink`.

Replaces `.filter-chip`, `.filter-chip.signal-tag`, `.pill-count`.

### 3.4 SegmentedControl

HyperUI "Button Groups". Container `inline-flex h-8 rounded-md border border-rule bg-surface-2 p-0.5 gap-0.5`. Items `h-7 px-2.5 rounded-sm text-meta font-medium text-ink-2 hover:text-ink`. Selected: `bg-surface text-ink shadow-[0_0_0_1px_var(--rule)]` (a raised white segment, HyperUI style). This is the **one exception** to "selected = ink fill": a segmented control selects one mode out of a set, and a raised segment is the conventional affordance. Use `role="group"` + `aria-pressed` (as today) or `radiogroup` per the UX spec.

Sizes: `sm` 28 (inside toolbars), `md` 32 (page header). Icon-only items 28 px square with `aria-label`.

Replaces `.segmented` (both definitions), `.watch-filters .segmented`, `.watch-toolbar .segmented`, the inline-styled Languages icon (`App.jsx`; move the icon into a `.segmented-icon` slot with `text-muted mx-1`).

### 3.5 Tabs

HyperUI "Tabs" (underline). `role="tablist"`, items `h-10 px-3 text-meta font-medium text-ink-2 hover:text-ink border-b-2 border-transparent`. Selected: `text-ink font-semibold border-ink`. The list has a `border-b border-rule`. Optional sub-label (`0–3 months`) in `text-muted font-normal`; count after a middle dot in `text-muted tnum`. Indicator may slide (`--dur-base`) or jump; no slide under reduced motion. Overflow: horizontal scroll with no visible scrollbar and a 16 px fade mask at the edges.

Replaces `.horizon-tabs` and its `::after` indicator (keep the measured indicator if the developer likes; colour becomes `--ink`).

### 3.6 Select

HyperUI "Select". `h-8 rounded-md border border-control bg-surface px-2.5 pr-8 text-meta text-ink`, native chevron replaced by a lucide `ChevronDown` 14 px positioned right (or `appearance-auto` if simpler). Label above or inline-left in `text-label text-ink-2`.

The week picker is a Select inside the WeekPager (3.20), not a separate style. Replaces `.select`, `.week-select`.

### 3.7 Tag (static label) family

All static labels share one base: `inline-flex items-center gap-1 h-[22px] px-2 rounded-sm text-label font-medium whitespace-nowrap border`. One size for inline use (22 px); `sm` 20 px (`px-1.5 text-micro`) only inside dense table cells and V1 legend. Icons 12 px.

| Variant | Classes | Use | Replaces |
|---|---|---|---|
| `neutral` | `bg-surface-2 border-rule text-ink-2` | Action type, relevance, horizon, "Last 90 days", counts, "Ships 2" | `.tag`, `.tag.rel-*`, `.foot-chip`, `.hero-week` |
| `strong` | `bg-surface border-rule-strong text-ink font-semibold` | Player label on action cards, "High relevance", "Do first" (with `ChevronsUp` 12 px) | `.tag.strong`, `.tag.rel-high`, `.priority-chip.do_first` |
| `id` | `font-mono text-micro bg-surface-2 border-rule text-ink-2` | Record IDs (Detail mode), chart ID "V1" | `.tag.mono`, `.id-badge` |
| `new` | `bg-surface border-rule-strong text-ink font-semibold` + 6 px `bg-ink` dot before the label | "New" (since last visit / unread move) | `.new-tag` |
| `warn` | `bg-warn-soft border-warn-rule text-warn` | Sample data, Not yet signed, Indicative | `.tag.estimate`, `Unverified` |
| `draft` | `bg-transparent border-dashed border-control text-ink-2` | Draft · not yet reviewed | `.tag.draft`, `DraftTag` |
| `good` | `bg-good-soft border-transparent text-good` + 6 px dot | Approved | `.tag.status-ok` |
| `danger` | `bg-danger-soft border-transparent text-danger` + `XCircle` icon | Rejected | `.tag.rejected` |
| `focus` (removable) | `strong` + trailing `X` icon button (real `<button>`, 22 px, `aria-label` "Clear focus") | "Showing for Google" | `.focus-chip` |

No static label uses an ink fill: ink fill means "pressable primary" or "active filter", and a label must never look pressable (review change 7). The `focus` chip shows the actor as `ActorLabel` (logo + name), since the chip is a label (fixes part of inconsistency 10). The visible text stays the i18n template `showingFor`, rendered as: template text before `{who}` + `<ActorLabel>`.

### 3.8 Semantic labels (keep meaning, unify shape)

Same base as Tag (22 px, `rounded-sm`). Hues follow meaning.

**VerdictBadge** (`ui.jsx`, keep API). Sizes: `sm` 20 px, `md` 24 px, `lg` 28 px (Transponder card header only). Icon (Handshake / ArrowLeftRight / Swords / Minus / CircleHelp) 12/13/14 px + label. Fill `bg-{v}-soft text-{v}-ink border-transparent`; `none` = transparent + dashed `--lowpri` border + `text-lowpri-ink` (the dashed border is fine here: a tag has four equal 1 px sides, unlike the card accent in 3.11). Radius changes from pill to 4 px (static label rule). Replaces `.verdict-badge.*`, `.verdict-card .verdict-badge` override.

**SignalLabel** (was `SignalTag`). No box: 8 px dot in signal colour + label `text-label text-ink-2`. It is a legend-like label, not a chip; keep it that way and keep it identical in the move row, drawer, V3 legend and filter chips. Replaces `.signal-tag`.

**ResponseChip** (§5.3 responses). Base Tag. Fixes inconsistency 15:

| Response | Treatment | Rationale |
|---|---|---|
| `respond_fast` | `bg-rival-soft text-rival-ink` + `Zap` 12 px | Competition side, strongest |
| `respond_selectively` | `bg-surface border-[1.5px] border-rival/50 text-rival-ink` + `Crosshair` 12 px | Competition side, lighter; no longer amber. 1.5 px border so the outlined chip holds its own next to the filled `respond_fast` |
| `cooperate_adapt` | `bg-partner-soft text-partner-ink` + `Handshake` 12 px | Cooperation side |
| `monitor` | `neutral` + `Eye` 12 px | No action |
| `suggested` modifier | border becomes `1px dashed currentColor`, background `transparent` | Proposed by rules, not yet chosen (keep the existing meaning) |

(Icons are additions so colour is never the only cue; they need no new strings.)

**PriorityChip**: weight, not hue. `do_first` = `strong` + `ChevronsUp` 12 px; `strategic_bet` = `strong`; `quick_win` = `neutral`; `deprioritise` = `neutral` with `text-muted` and a `ArrowDown` 12 px icon. Replaces `.priority-chip.*`.

**MonitorTag** (V2 quadrants): `priority` = `bg-rival-soft text-rival-ink`; `differentiation`, `potential`, `routine` = `neutral`; `null` = `draft`. It must render as an inline tag (`inline-flex`, auto width), not the full-width bar seen today in the V2 quadrant headers. Replaces `.monitor-tag.*`.

### 3.9 V1 verdict chip (logo + name on the grid)

Fixes inconsistency 6. Chip: `h-7 px-2.5 rounded-sm text-meta font-semibold`, `bg-surface text-ink border-[1.5px] border-{v}` with a 4 px left inner bar in `{v}` (or a 10 px square swatch before the logo). Dark: same tokens. Logo sits directly on the surface, so the white disc hack (`.v1-chip .platform-logo { background:#fff }`) is no longer needed. Ghost (previous round): `border-dashed border-control text-muted bg-transparent`. `none`: `border-dashed border-lowpri`. Text contrast becomes ink on surface (≥16:1); the hue lives in the border (partner 4.42, rival 3.95, both 4.73 on white: all ≥3:1 non-text).

V1 cells keep `bg-{v}-soft` (light) and use `color-mix(in srgb, var(--{v}-soft) 70%, var(--surface))` as today. Empty insufficient-evidence cells: 1 px dashed `--rule` with the existing hatching at `--rule` colour.

### 3.10 ActorLabel (logo + name)

The only way to show an actor in a title or label. Wraps `PlatformName` / `Actor`.

- Layout: `inline-flex items-center gap-[0.4em] whitespace-nowrap align-[-0.15em]`.
- Logo size follows text: 1.15 em by default; in card titles 20 px; in the Transponder header 24 px; in chips 14 px; in chart labels 14 px (SVG `<image>`/`<svg>` at x/y, as `PlatformLogo` already supports).
- Outlet PNGs: `rounded-[3px] object-contain`; in dark mode add `bg-white/95 p-px rounded-[3px]` only for logos whose mark is dark-on-transparent (SETN and TVBS marks are dark navy; check at implementation) so they stay visible on `#111827`.
- Google stays four-colour (the `GOOGLE_G` parts are fixed fills, do not tint). Meta/LINE/YouTube keep their brand hex.
- Government: lucide `Landmark` in `text-ink-2`.
- Name weight: inherits from the context (600 in titles, 500 in chips, 400 in table cells).
- **Interactive form** (UX spec §2.1: an actor label opens the Actor panel): render as `<button type="button" class="actor-link">` wrapping the same markup. Style: no box; name gets `underline decoration-transparent underline-offset-[3px] hover:decoration-current`; logo unchanged (never tinted); focus ring per 3.0. Inside chips (V1 chip, player Tag, focus Tag) the whole chip is the button and gains `hover:border-rule-strong`. Inside the Actor panel's own title it is not interactive. In SVG charts (V3 lane labels, V4 nodes) the label group is the focusable element (`role="button"`, `tabindex` per the UX spec's V3/V4 keyboard model) with the 2 px `--focus` stroke on focus.

Where it must be used (title/label) and is not today: move drawer title (`MoveDrawer.jsx`), focus chip and "Showing for" tag (`WatchTower.jsx`, `RadioSatellite.jsx`), C1 x-axis ticks and C3 legend + end labels (`FigureCharts.jsx`; ETtoday has no logo and stays text). Where it must not be used: inside sentences (summaries, reasons, `respondedIn`, alerts, `noActionsFor`).

### 3.11 Card / Panel

One surface component: `<Card as variant padding>`; markup `section`/`article` as appropriate.

| Variant | Classes | Use | Replaces |
|---|---|---|---|
| `default` | `rounded-lg border border-rule bg-surface p-5` (16 px at <640) | Every content block | `.card`, `.panel`, `section.section.panel`, `.how-score` container, `.job` |
| `inset` | `rounded-md border border-rule bg-surface-2 p-3` | Nested blocks inside a card: action cards inside Radio Satellite and drawers, V2 quadrants, rating pair box, V3 detail line | `.action-card`, `.v2-quad`, `.rating-pair` (box), `.v3-detail`, `.review-box` |
| `tile` | `rounded-md border border-rule bg-surface p-3` | Small items inside an inset (V2 rival tile) | `.v2-tile` |
| `interactive` | `default` + `hover:border-rule-strong cursor-pointer` and the focusable element inside is a real link/button covering the card via `::after{inset:0}`; only for cards that hold **no other** interactive element | Port archive row, KPI tile (UX §4.9; a link only where it navigates, see 3.15), evidence link tile | `.archive-list a`, `.evidence-link`, `.link-tile` |
| `accent` | any variant + `--accent` as a **4 px top bar drawn with an inset shadow**: `shadow-[inset_0_4px_0_var(--accent)]` (follows the card radius, does not change the 1 px border, so card heights stay equal). The dashed `none` variant cannot be a shadow; it uses `.accent-dashed` below | Verdict-bearing cards: Transponder (verdict), action cards (verdict of the player) | `.verdict-card::before`, `.action-card` left border |

Accent edge rule (fixes inconsistency 14): verdict accents are always on the **top** edge. "Current" / "selected" markers (nav current, archive current week, focused Transponder card) are always an **ink 2 px ring or left rule**, never a verdict colour. `none` verdict accent = dashed top bar:

```css
.accent-dashed { position: relative; overflow: hidden; }   /* overflow clips the bar to the card radius */
.accent-dashed::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 4px; pointer-events: none;
  background: repeating-linear-gradient(90deg, var(--lowpri) 0 8px, transparent 8px 14px); }
```

The VerdictCard is **never** `interactive`: it holds an ActorLabel button, a focus ToggleButton and evidence links, so a whole-card link would nest interactives (UX spec §3.2 removes the card click). It is always `default` + `accent`.

Focused Transponder card (platform in focus): `outline: 2px solid var(--ink); outline-offset: 2px` plus its "Focus Harbor on {who}" ToggleButton in the On state. Do not use the verdict colour for the focus ring (current `.verdict-card.focused` uses `--v-color`).

Nested interactive fix (inconsistency 20): `.drawer-card-link` goes away. In the drawer, linked action cards render as `inset` cards whose action sentence is the Card link; evidence ID buttons stay inside.

### 3.12 SectionHeader, CardHeader, PageHeader

One header component with slots, used at three levels:

```
[title h1|h2|h3]  [meta tags…]   ────────  [action: link or button]
[subtitle]                                 (plain-language name, part of the heading, sentence case)
[description]                              (Detail mode only, existing rule)
```

| Level | Title | Description | Spacing |
|---|---|---|---|
| PageHeader | h1 `text-page` | `text-body text-ink-2 max-w-[72ch]` | mb 24; right slot holds page-level controls (WeekPager on Port) |
| SectionHeader | h2 `text-section` | `text-meta text-muted` | mb 16; a 1 px `--rule` line under the header row is optional for long pages (Warehouse) |
| CardHeader | h3 `text-card` | `text-meta text-muted` | mb 12; optional `id` Tag (V1…C3) before the title; controls right |
| Subhead (inside cards/drawers) | h4 `text-label font-semibold text-ink-2` (sentence case, no transform) | — | mt 16 mb 8 |

Rules:

- Heading levels follow the page outline: page h1 → section h2 → card h3 → subhead h4. Harbor's Watch Tower, Radio Satellite and Transponder are sections (h2) whether or not they sit in a card. Port's Ships/Verdict status/Triggers/Watch next/Archive are h2 (they are the page's sections) — change from h3.
- **Nautical name + plain-language subtitle (owner decision).** The nautical names stay as the titles (Harbor, Port, Warehouse, Ships, Containers, Transponder, Watch Tower, Radio Satellite). Each gets a plain-language subtitle directly **under** the title, inside the heading element so screen-reader heading lists read both: `<h2><span>Watch Tower</span><span class="heading-sub">Recent moves</span></h2>`, with `.heading-sub { @apply block mt-0.5 text-meta font-normal text-muted; }` (`text-label` under h3). The subtitle replaces the old eyebrow above the title, so the existing eyebrow keys are reused, not duplicated. Map: Harbor → `harborSub`; Port → `watchTitle` ("Weekly Platform Watch Brief"); Warehouse → `analyticsShort`; Ships → `moveShortPortSub` (UX §9); Containers → `eyebrowArchive`; Transponder → `eyebrowPlatforms`; Watch Tower → `eyebrowMoves`; Radio Satellite → `eyebrowActions`. New keys in 5.3.
- No other eyebrows. The Headline meta row (label · week · run date) is a meta line in `text-label text-muted`, sentence case. Warehouse V1–C3 sections have no subtitle (their titles are already plain).
- Duplicated title (inconsistency 8): when a ChartFrame's title equals its section's title (V1 "Verdict board"), the ChartFrame header shows the ID tag and the question (`V1q`) as its h3 instead of repeating the title. Implement as a `ChartCard` prop `titleAsQuestion`.
- Section action link ("V1 →"): `link` style, `text-meta font-medium`, trailing `ArrowRight` 14 px. Replaces `.section-link`, `.card-link`.

Replaces `.page-head`, `.section-head`, `.card-head`, `.card-head-text`, `.card-title-lg`, `.eyebrow` (→ `.heading-sub`), `.subhead`, `.horizon-head`, `.v2-quad-head`, `.drawer-sec h3.subhead`.

### 3.13 Notices: Alert, Notice, Disclaimer

| Component | Treatment | Use | Replaces |
|---|---|---|---|
| `Alert` (inline, `role="alert"`) | `flex gap-2 rounded-md border border-danger/30 bg-danger-soft p-2.5 text-meta text-danger` + `AlertTriangle` 16 px; title optional bold | Integrity issues, rule breach, unknown event/card, mismatches | `.alert-inline` |
| `Notice` (page banner, `role="note"`) | `flex gap-3 rounded-md border border-warn-rule bg-warn-soft px-4 py-3 text-meta text-warn` + `Info` 16 px | Sample-data banner | `.sample-banner` |
| `Disclaimer` | `flex gap-2 text-meta text-muted` + `ShieldCheck` 14 px, no box, separated from content by a 1 px `--rule` top border on the first one | Outside-view and one-reviewer notes at page end | `.disclaimer` |
| `Callout` (inline status, no box) | `inline-flex items-center gap-1 text-label font-medium text-ink` + `History` 14 px | "Changed from Both", "Changed this week" | `.flag-inline` |

Callout is ink, not amber: a rating change is news, not a caution, and amber stays reserved for sample/unverified data. Alert icon alignment uses `items-start` and `mt-0.5` on the icon via class, removing the inline `style` in `ui.jsx`.

### 3.14 State (loading, error, empty, filtered, quiet, insufficient)

One component `<State kind size>` (UX spec §4.8 defines when each kind shows and its copy; this is its look). Two sizes: `md` = boxed, `sm` = inline line with no box.

| Kind | Icon | Box (`md`) | Action |
|---|---|---|---|
| `loading` | none | **Static** skeleton of the panel: 2–4 `bg-surface-2 rounded-sm` bars (h 12/14) at the panel's real height; no shimmer, no pulse; visually hidden `loading` text in `role="status"` | — |
| `error` | `FileWarning` 18 px `text-danger` | `min-h-[160px] grid place-items-center gap-2 rounded-md border border-danger/30 bg-danger-soft/40 text-meta text-ink-2` | `retry` as `secondary sm` Button |
| `empty` | `Inbox` 18 px `text-muted` | `min-h-[160px] grid place-items-center gap-2 rounded-md border border-dashed border-rule bg-surface-2 text-meta text-muted` | — |
| `filtered` | `SearchX` 18 px | as `empty`, plus the active-filter tokens (removable `focus`-style Tags) | `resetFilters` as `secondary sm` |
| `quiet` | `Leaf` 16 px `text-good` | `sm` only: inline row, `text-meta text-ink-2` | — |
| `insufficient` | `Table2` 16 px | Renders the table view with an `sm` line above it (`insufficientPeriods`); the Chart side of the toggle is disabled with the reason in `title` | — |

Short "none" lines ("No rating change", "Nothing scheduled", "No actions", "None yet") use `empty` at `size=sm` (`text-meta text-muted`, no icon). Empty cards in grids do not stretch (`align-self: start`) and boxed states are a fixed 160 px, so a C2-style empty card does not leave a large hole.

### 3.15 KPI tile

HyperUI "Stats". Container: `grid grid-cols-2 lg:grid-cols-4` inside one `default` card with internal 1 px `--rule` dividers (no outer gaps), or a 2×2 grid beside the headline at 1440 (see 4.1). Tile: `p-4`, value `text-kpi tnum text-ink` first in visual order, label `text-meta text-muted` below. `<dl>` semantics stay (`dt` label, `dd` value; visual order via `flex-col-reverse` as today is fine).

Optional link: when a KPI corresponds to a filter (for example "High-relevance moves" → Watch Tower High relevance on), the tile becomes `interactive` with a real `<button>`; behaviour per UX spec. The "Action cards awaiting review" tile is a link **only in review mode** (dev); otherwise it is a static tile. Interactive tile states: hover `bg-surface-hover`; focus ring drawn **inset** (`outline-offset: -2px`) because tiles share divider edges and an outside ring would be clipped by the card. Static tiles have no hover. Values come only from loaded data (existing rule; "—" when missing).

Replaces `.kpi-strip`, `.kpi`, `.kpi-value`, `.stat-tile`, `.stat-value`, `.link-tile`.

### 3.16 Meter (Rating)

Keep `Rating` API. One visual for all three-step ratings (cooperation, competition, response likelihood, from/to in rating changes).

- Track: three segments, each `h-1.5 flex-1 max-w-[40px] rounded-[2px] bg-rule` (dark `bg-rule-strong`), gap 3 px.
- Fill: segments ≤ level in the meaning colour: cooperation → `--partner`, competition → `--rival`, response likelihood → `--ink-2`, neutral contexts → `--ink-2`. The colour is passed as a prop (`tone="partner|rival|neutral"`), not inferred from `:nth-child` (current `.verdict-card .rating:nth-child(1)` hack).
- Value label right-aligned `text-label font-semibold text-ink tnum`; insufficient evidence: segments `bg-transparent outline-1 outline-dashed outline-control -outline-offset-1`, value `italic font-medium text-muted`.
- Layout `row` (label | track | value, label min-width 8em) for cards ≥ 300 px wide; `stack` (label row, then track + value) for narrow cards and mobile.
- `inline` (rating changes "Moderate → High"): track 3 × 16 px, no label.

Replaces `.rating`, `.rating-bars`, `.rating-pair`, `.rating-pair.inline`, `.verdict-card .rating*` overrides, `.seg-track` (legacy).

### 3.17 DataTable

HyperUI "Tables" (divided rows). Wrapper `overflow-auto rounded-lg border border-rule` (focusable `tabIndex=0` with `role="region"` and `aria-label` = card title, so keyboard users can scroll it). Table `w-full text-meta`. Header `bg-surface-2 text-label font-semibold text-ink-2 text-left px-3 py-2 border-b border-rule sticky top-0`. Cells `px-3 py-2.5 border-b border-rule text-ink align-top`. Numeric columns `text-right tnum`. Wrap columns `whitespace-normal min-w-[180px]`. Row hover `bg-surface-hover`. Zebra off by default (hairlines are enough); keep zebra only in the V2 profile table where cells are long (`even:bg-surface-2/60`). ETtoday "self" column: `bg-surface-2` and a 2 px ink top border on its header cell (no indigo tint).

Row header cells (`th scope=row`) `text-ink-2 font-medium bg-surface-2 w-32`.

Replaces `.table-wrap`, `table.data`, `.profile-table`, `.compact-table`, `td.wrap`, `td.num`, `.profile-table .self`.

### 3.18 Drawer (dialog)

Keep native `<dialog>` with `showModal()` (focus trap, Esc, backdrop come from the browser; matches HyperUI "Slide-overs").

- Panel: right side, `w-[min(520px,100vw)] h-dvh bg-surface border-l border-rule shadow-overlay`. At <640: full width.
- Backdrop: `--scrim`, no blur.
- Enter: translateX(100%) → 0 in `--dur-slow` `--ease-out`; exit `--dur-exit` `--ease-in`; level changes inside cross-fade over `--dur-fast` (no second slide); reduced motion: opacity only.
- One drawer hosts four panel kinds (UX spec §3.1): `move`, `actor`, `card`, `evidence`. All share this shell; only the body differs.
- Header (sticky, `bg-surface border-b border-rule min-h-14 px-5 py-2`): row 1 = breadcrumb (when the stack has >1 level) in `<nav aria-label={t('panelBreadcrumb')}>`, as `text-label` ghost buttons separated by `ChevronRight` 12 px `text-muted`, current crumb `text-ink font-semibold` not a button; row 1 right = ghost icon buttons Previous / Next (Move only, hidden when not applicable) and Close (32 px). Row 2 (optional) = kind label (`panelKindMove` / `panelKindActor` / `panelKindCard` / `panelKindEvidence`, `text-label text-muted`, sentence case) + date (`text-meta text-muted tnum`) or ID Tag.
- Body `px-5 py-5 flex flex-col gap-5`. Title h2 `text-section` (`tabindex="-1"`, receives focus on open) with **ActorLabel** for actor and target (fixes inconsistency 10), then summary `text-body`, then the meta row (SignalLabel + Tags).
- Sections separated by `border-t border-rule pt-4`, each with a Subhead (3.12).
- Live region: when a level opens, the drawer's `role="status"` region announces `panelAnnounce` ("{kind}: {title}"), e.g. "Move: Google expands …".
- Related moves list: each a full-width ObjectLink row (3.31) with date, ActorLabel, summary, lag Tag; not pill-shaped `.link-btn`s.
- Linked action cards: `inset` ActionCards whose action sentence is the Card link (no wrapping `<a>`; fixes inconsistency 20).
- Footer (optional, sticky bottom, `border-t border-rule px-5 py-3 bg-surface`): panel-level actions, e.g. Actor panel "Show only {who} on Harbor" (`showOnlyOnHarbor`) as `secondary md`, Copy link as `ghost md`.
- External source link: inline link with `ExternalLink` 12 px icon, `target=_blank rel=noreferrer`.
- Not-found and rejected levels use `State` (`empty`) inside the body with the UX copy.

Replaces `.drawer*`, `.drawer-links`, `.drawer-card-link`, the separate Evidence panel shell in `EvidenceDialog.jsx`.

### 3.19 Disclosure

HyperUI "Details". `<details class="rounded-lg border border-rule bg-surface">`; `<summary class="flex items-center justify-between gap-2 px-4 py-3 text-meta font-medium text-ink cursor-pointer list-none">` with a `ChevronDown` 16 px that rotates 180° when open (`--dur-base`, none under reduced motion). Body `px-4 pb-4 text-meta text-ink-2`. Replaces `.how-score`.

### 3.20 WeekPager

`inline-flex items-center h-9 rounded-md border border-control bg-surface`: ghost icon button (Previous week, 36 px) · Select (week, `font-semibold tnum`, borderless inside) · ghost icon button (Next week). Dividers 1 px `--rule` between parts. Period and run date to its right in `text-meta text-ink-2`. Status Tag (`good` / `draft` / `danger`) then ghost `md` buttons "Copy link" (`copyLink`, `Link` icon) and "Print" (`print`, `Printer` icon) at the far right of the row (UX §4.13). Replaces `.week-bar`, `.week-pill`, `.week-step`, `.week-select`, `.week-period`.

### 3.21 Headline (hero)

Replaces the night-sky `.headline-card` (and its `::before` beam, `::after` stars, hard-coded colours).

- Container: `default` card with the masthead rule as an inset shadow `shadow-[inset_0_4px_0_var(--ink)]` (same technique as the verdict accent, 3.11), padding `px-8 py-7` (`px-5 py-6` at <640).
- Meta row (`text-label text-muted`, sentence case): `headline` label · week Tag `id` · run date `tnum`; DraftTag at the end when draft.
- Sentence: h2 `font-serif text-headline text-ink text-balance max-w-[34ch]` (en) / `max-w-[24em]` (zh). Pending state: `font-sans italic font-medium text-muted text-section` with `headlinePending`.
- Question line (`question`): `text-meta text-muted` (Detail mode only, existing rule).
- Detail meta (version): `id` Tag.

Port uses the same component with `size="md"` (headline clamp max 32 px).

### 3.22 FeedItem (MoveRow) and ActionCard

**FeedItem** (Watch Tower, Port Ships):

```
date (tnum, muted, 13)   ActorLabel  → ActorLabel   [id Tag, Detail]       [• New]
                         summary = Move link (ObjectLink, body 14, ink)  ›
                         SignalLabel · Tag(type) · Tag(relevance) · "2 action cards" (meta text, not a button)
                         ↳ responded-in lines (meta, muted)
                         ┌ Likely response (inset strip, no left indent on mobile) ┐
                         └ Subhead · ResponseChip · meaning · chosen/suggested line ┘
                                                                     [Mark as read (only you) — ToggleButton sm]
```

- Grid `grid-cols-[88px_1fr] gap-x-4` ≥640; single column <640 (date above actor).
- Row padding `py-4`, divider `border-b border-rule`. Two tab stops per row (Move link, Mark as read) plus actor links, per UX spec §4.1. No whole-row click target.
- Reviewed/read rows: summary and response at `text-muted` (not `opacity:.55`, which also dims tags and logos below contrast).
- Likely response: `inset` card, `mt-3 p-3`, aligned with the content column (no 96 px indent).

**ActionCard**: `inset` + `accent` (player verdict colour on top). Header row: player Tag `strong` with ActorLabel · VerdictBadge `sm` · PriorityChip · DraftTag · rejected Tag · `Updated` (`neutral` + `History` 12 px) / `New` (`new` Tag) (UX §4.3) · rec ID Tag (Detail). Action sentence = Card link (ObjectLink, `text-body font-semibold`). Rationale `text-meta text-ink-2`. Facts `dl` grid `grid-cols-[80px_1fr]` (stack at <400 px). Foot: "Based on" move references as `secondary sm` buttons with date + ActorLabel (pill `.ref-chip` goes away; they open Move levels, so they look like buttons), Follow-up ToggleButton right-aligned with the UX labels `fuOpen` / `fuDone`. `compact` variant: no rationale, `p-3`. The card itself is never a click target.

Replaces `.move-row`, `.watch-move`, `.move-*`, `.likely-response`, `.responder`, `.response-line`, `.linked-cards`, `.action-card*`, `.action-meta`, `.action-facts`, `.card-controls`, `.based-on`, `.link-btn.ref-chip`.

### 3.23 VerdictCard (Transponder tile, compact)

Always `default` + `accent` (inset-shadow top bar in the verdict colour; `.accent-dashed` for `none`). **Never `interactive`**: per UX spec §3.2 the card is not a click target, and it contains other controls. No click handler on `<article>`. Padding `p-4` (tighter than the default card) because the row sits above the feed (owner decision, 4.1).

Anatomy (Summary mode), top to bottom:

1. Header row: h3 with the platform as an interactive ActorLabel (20 px logo, `text-card`; opens the Actor panel) · VerdictBadge `md` pushed right (`ms-auto`; wraps under the name if the card is narrower than ~220 px) · `Updated` Tag when applicable.
2. Meters on **one line**: two `inline` Meters (3.16) with short labels, "Cooperation ▮▮▯ · Competition ▮▯▯" (`text-label text-ink-2`, tones partner / rival), values in each meter's `title` and in visually hidden text. No inset box.
3. Reason `text-meta text-ink-2`, **clamped to 2 lines**, `link`-style More/Less. In Detail mode: 3 lines plus the meaning line (`vm_*`) above it.
4. Foot row (`border-t border-rule pt-2.5 mt-3`, `flex items-center gap-2 flex-wrap`): ToggleButton `sm` "Focus Harbor on {who}" (`focusHarborOn`, `aria-pressed`, `Focus` icon; quiet On state per 3.2: "Focused on {who}") · Callout "Changed from …" (ink + `History`, 3.13) or "Rated …" `text-label text-muted`. Evidence IDs (Detail only).

Height budget: **≤ 200 px** at 1440 and 1024 in Summary mode (≈ 16 + 28 + 8 + 20 + 8 + 40 + 12 + 28 + 16). All four cards in a row stretch to the tallest (`grid auto-rows-fr` not needed; `items-stretch` default), and the foot row is pinned to the bottom (`mt-auto`).

Focused card (platform in focus): 2 px ink outline, offset 2 px (3.11), plus the toggle's On state. Never the verdict colour.
### 3.24 ChartFrame, Legend, Tooltip

**ChartFrame** (`ChartCard`): `default` card. Header: `id` Tag + h3 title (or question, 3.12) + controls (Segmented, Select) + "Table/Chart" `secondary sm` toggle (it is an `aria-pressed` toggle; label switches). Legend row under the header, `mb-3`. Plot area on `--surface` (validated). Note `text-meta text-ink-2`. Foot: `border-t border-rule pt-3 mt-4 text-label text-muted` with Source, As of, and Tags (`warn` for sample/unverified/indicative). Evidence IDs (Detail) right-aligned.

Chart styling (all charts, Recharts and hand-drawn SVG):

- Axis and tick text: 11 px `--muted`; gridlines `--grid`, horizontal only; axis line `--axis`.
- Direct labels and value labels: 11–12 px `--ink-2`; the focal entity (ETtoday) in `--ink` 600.
- Marks keep series/verdict colours; stroke separators use `--surface`.
- Focused SVG mark: 2 px `--focus` stroke (keeps the "one focus ring" rule).
- Hand-drawn SVG text gets `paint-order: stroke` with a 4 px `--surface` halo when it can overlap marks (V3 lag labels, V4 edge labels).
- Single-period data (C3 today): render a value row instead of a line (bar per outlet, or KPI tiles "YouTube subscribers · 2026-12-05"), switching automatically when `rows.length < 2`. Data unchanged.
- V3 lag labels: skip a label when it would overlap a previous label within 28 px horizontally on the same y band (or show only on focus).

**Legend**: `flex flex-wrap gap-x-4 gap-y-1.5 text-label text-ink-2`; keys 10 px square (rect), 14×2 line, 8 px dot, 10 px ring. Verdict legends reuse VerdictBadge `sm`; signal legends reuse SignalLabel.

**Tooltip**: `rounded-md border border-rule bg-surface shadow-pop px-3 py-2 text-label min-w-[140px]`; title `text-muted mb-1`; rows: 14×2 key line, value `font-semibold text-ink tnum`, name `text-ink-2`.

Replaces `.chart-box`, `.legend*`, `.key-*`, `.tooltip*`, `.card-foot`, `.card-note`.

### 3.25 App shell: Sidebar, TopBar, NavSheet

**Sidebar (≥1280 px)**: 240 px, `bg-surface border-r border-rule px-3 py-5`, sticky full height. Brand: 40 px mark (`bg-brand-tile rounded-md`, plus `dark:ring-1 dark:ring-rule` so the pinned dark tile separates from the dark page; lucide `Lighthouse` 24 px in `--lamp`, 9.82:1 in both themes; the only warm colour in the app) + `ET Lighthouse` `text-card font-semibold`. The tile never flips with the theme (`--brand-tile` is pinned, 2.2). Groups: label `text-label font-semibold text-muted px-3 pt-4 pb-1.5`, sentence case. Items: `min-h-9 py-1.5 px-3 rounded-md text-meta font-medium text-ink-2 hover:bg-surface-hover hover:text-ink`, icon 16 px. Top-level items show two lines: the nautical name, then its plain-language subtitle in `text-label font-normal text-muted` (Harbor / `harborSub`, Port / `navWatchSub`, Warehouse / `analyticsShort`, Video has none). The subtitle is part of the link's accessible name. Current (`aria-current="page"`): `bg-surface-hover text-ink font-semibold` + 2 px ink left rule inside the item (`shadow-[inset_2px_0_0_var(--ink)]`), no glow. Warehouse sub-items: `h-8 pl-9 text-meta`; current section via scroll-spy (UX spec). Foot: version `id` Tag and "Run 2026-12-06" `text-label text-muted`. Collapse control stays (ghost icon button in the TopBar).

**TopBar (all widths)**: `sticky top-0 z-30 h-14 bg-surface/95 border-b border-rule px-[gutter] flex items-center gap-3` (solid, no backdrop blur needed; blur allowed if performance is fine). Left: skip link target order starts here (3.37); sidebar toggle (≥1280) or menu button (<1280) + brand (at <1280). Centre-left: Search trigger (3.35). Right: Segmented Summary/Detail (md), Segmented language (中 / EN), Segmented theme (icons), ghost icon button "Keyboard shortcuts" (`Keyboard` icon, `shortcuts`). At <640 the language, theme and shortcuts controls move into the NavSheet; Summary/Detail stays visible in `sm` size and Search becomes an icon-only ghost button.

**NavSheet (<1280)**: a `<dialog>` drawer from the left (same shell as 3.18, 300 px), holding the nav groups, Warehouse sections, and at <640 the language/theme segmented controls under a "Display" subhead (`theme` / `language` existing keys suffice as labels). Primary nav items are also shown inline in the TopBar between 1024 and 1279 (Harbor · Port · Warehouse · Video as `h-9` tabs, name only; the subtitle is on each page's h1) so the sheet is only needed for sub-sections there. The NavSheet shows the two-line items like the sidebar.

Replaces `.shell`, `.sidebar*`, `.brand*`, `.nav*`, `.toolbar`, `.topbar-spacer` (use `ms-auto`), the 960 px sidebar-to-row media rule.

### 3.26 Sticky Watch Tower toolbar

Per UX spec §4.10 the inner scroll box goes away at every width: the feed flows with the page, shows the first 10 moves, then a full-width `secondary md` Button "Show {n} more" (`showNMore`) at the end of the list (`mt-2 w-full`).

The filter toolbar becomes the first row **inside** the Watch Tower card (not a separate slab above it): `sticky top-14 z-20 -mx-5 px-5 py-2.5 bg-surface border-b border-rule` so it sticks directly under the TopBar while the card is in view and never covers the card header (fixes inconsistency 11). When stuck, add `shadow-pop` on the bottom edge. Contents, left to right: signal FilterChips · High relevance FilterChip · response SegmentedControl `sm` · Hide read FilterChip; second line (only when filters are on): `activeFilters` count text + removable filter Tags + "Reset filters" `btn-link`. At <1024 the chips sit in one horizontally scrollable row (`overflow-x-auto`, 16 px edge fade masks), the second line wraps.

### 3.27 Video frame

`default` card with `p-0 overflow-hidden`; `<video>` `w-full aspect-video bg-black block`; caption `px-5 py-3 text-meta text-ink-2 border-t border-rule`. Max width 1080 px, centred in the content column. At <640: full-bleed (negative gutter margins, no radius, no side borders).

### 3.28 Review mode (dev only)

No new styles. `ReviewBar` = `inset` card inline in the TopBar with a Select; review buttons = `secondary sm` (Approve = `primary sm`, the single primary in that box); review box = `inset` with dashed `--control-border`; job log = `font-mono text-label bg-surface-2 rounded-md p-2`. Replaces `.review-*`, `.job*`.

### 3.29 Class migration map (summary)

| Old | New |
|---|---|
| `.link-btn` | `.btn .btn-secondary .btn-sm` |
| `.link-btn.primary` | `.btn .btn-secondary .btn-sm` in rows; `.btn-primary` only for the single main action |
| `.link-btn[aria-pressed]` | ToggleButton (3.2), quiet On state |
| `.link-btn.ref-chip` | `.btn .btn-secondary .btn-sm` |
| `.link-btn.ev-id` | `.evidence-id` (3.30) |
| `.icon-btn` | `.btn .btn-ghost .btn-icon .btn-md` (toolbar, drawer) or `.btn-secondary .btn-sm` (Table toggle) |
| `.more-btn` | `.btn .btn-link` |
| `.week-step`, `.week-pill`, `.week-select` | WeekPager |
| `.filter-chip`, `.pill-count` | FilterChip, `.count` |
| `.segmented` (×2) | SegmentedControl |
| `.horizon-tabs` | Tabs |
| `.tag.*`, `.foot-chip`, `.hero-week`, `.id-badge`, `.focus-chip` | Tag variants (3.7) |
| `.new-tag` | Tag `new` (outlined + 6 px ink dot; no ink fill) |
| `.verdict-badge.*`, `.v1-chip.*`, `.signal-tag`, `.response-chip.*`, `.monitor-tag.*` | 3.8 / 3.9 |
| `.priority-chip.*` | PriorityChip (3.8); `do_first` = Tag `strong` + `ChevronsUp` (no ink fill) |
| `.card`, `.panel`, `section.section.panel` | Card `default` |
| `.action-card`, `.v2-quad`, `.rating-pair`, `.v3-detail`, `.review-box` | Card `inset` |
| `.verdict-card`, `.verdict-card.focusable`, `.verdict-card.focused` | VerdictCard (3.23): Card `default` + `accent`, **not** interactive; focused = ink outline |
| `.archive-list a`, `.evidence-link`, `.link-tile` | Card `interactive` |
| `.headline-card` (+ `::before`, `::after`) | Headline (3.21) |
| `.kpi-strip`, `.kpi`, `.stat-*` | KPI tile |
| `.page-head`, `.section-head`, `.card-head`, `.subhead`, `.horizon-head` | Header component (3.12) |
| `.eyebrow` | `.heading-sub` (subtitle under the title, no uppercase) |
| `.state*`, `.quiet-state`, `FileError` | State (3.14) |
| `.alert-inline`, `.sample-banner`, `.disclaimer`, `.flag-inline` | Alert / Notice / Disclaimer / Callout |
| `.table-wrap`, `table.data`, `.profile-table` | DataTable |
| `.drawer*` | Drawer |
| `.how-score` | Disclosure |
| `.sidebar`, `.nav`, `.toolbar` | App shell (3.25) |
| `.section-link`, `.card-link` | `.text-link` + `ArrowRight` |
| `.sr-only` | **Stays** (Tailwind's `sr-only` utility is identical; either may be used) |

Layout and composite selectors (review change 10). "Page grid" means the Tailwind grid in section 4; those classes are deleted, not renamed.

| Old | New |
|---|---|
| `.harbor-cols` | Delete; page grid 4.1 (`grid grid-cols-12 gap-6`, Watch Tower `col-span-7`, Radio Satellite `col-span-5`) |
| `.grid-2`, `.grid-3`, `.grid-4` | Delete; `grid gap-6 sm:grid-cols-2`, `lg:grid-cols-3`, `lg:grid-cols-4` at the call site |
| `.span-2`, `.span-all` | Delete; `col-span-2`, `col-span-full` |
| `.watch-card` | Card `default` (Watch Tower section, 4.1) |
| `.watch-wrap` | Delete (inner scroll box removed, UX §4.10); feed is a plain `<ol>` with FeedItems |
| `.watch-status` | Status row inside the sticky toolbar (3.26): `text-meta text-muted` line with `activeFilters` |
| `.watch-filters-card`, `.filterbar` | Sticky Watch Tower toolbar (3.26) |
| `.trigger-*` | Trigger row (4.2): status disc + title + status Tag + rule text |
| `.vstatus-*` (incl. `li.changed`) | Verdict status row (4.2); changed = Callout (ink + `History`), no amber gradient |
| `.verdict-top` | VerdictCard header row (3.23) |
| `.verdict-reason` | VerdictCard reason, 2-line clamp (3.23) |
| `.verdict-foot` | VerdictCard foot row (3.23) |
| `.archive-week`, `.archive-headline` | Archive row cells (4.2): `font-semibold tnum` / `text-meta line-clamp-2` |
| `.v1-grid`, `.v1-cell`, `.v1-wrap` | Keep `.v1-grid` / `.v1-cell` as component classes, restyled per 3.9 (`bg-{v}-soft` mix, dashed `--rule` when empty); `.v1-wrap` → focusable `overflow-x-auto` region |
| `.v1-tick`, `.v1-xlabel`, `.v1-ylabel` | `text-label text-muted` (axis text in HTML, 3.24) |
| `.v2-layout` | Delete; `grid lg:grid-cols-12 gap-6` (matrix `col-span-5`, profile `col-span-7`), stacks below 1024 |
| `.v2-matrix`, `.v2-cells` | `grid grid-cols-2 gap-3`; quadrants are Card `inset` |
| `.v2-profile` | DataTable (3.17) with zebra |
| `.v2-unrated` | State `empty` `sm` |
| `.v3-box`, `.v4-box` | ChartFrame plot area (3.24); V3 `overflow-x-auto` region with sticky lane labels |
| `.v4-options` | Option rows under V4: `divide-y divide-rule`, player Tag + action sentence |
| `.seg-list`, `.seg-row` | Delete (legacy rating bars); Meter (3.16) |
| `.stat-delta`, `.stat-label` | KPI tile label `text-meta text-muted`; delta, if shown, `text-label` with icon (no colour-only up/down) |
| `.rating-label`, `.rating-value` | Meter label / value (3.16) |
| `.outlet-logo` | ActorLabel logo (3.10) |
| `.tracking-note` | Disclaimer (3.13) |
| `.sidebar-foot` | Sidebar foot (3.25): version `id` Tag + run date |
| `.hero-date` | Headline meta row (3.21) |
| `.headline-meta`, `.headline-q`, `.headline-top` | Headline meta row / question line / container (3.21) |

### 3.30 Links and evidence IDs

- **Inline link** (`.text-link`): `text-ink underline decoration-rule-strong underline-offset-[3px] hover:decoration-ink`. External: + `ExternalLink` 12 px. Navigation between pages/sections is always an `<a href="#/…">`.
- **Evidence ID** (stays an inline link-looking `<button>` because it opens a dialog, as today): `font-mono text-[0.92em] text-ink-2 underline decoration-dotted decoration-control underline-offset-2 hover:text-ink hover:decoration-solid`, no box, no padding, wraps with the text, focus ring per 3.0. It keeps `title={t('openEvidence', { id })}`. In the `Ids` list, separators " · " in `text-muted`; overflow "+3" uses the same style.
- No indigo link colour anywhere.

### 3.31 ObjectLink (move summary, action sentence, related-move row)

The text that opens a Move or Card level (UX spec §2.1). It is a block of content, not an inline link inside a sentence, so it can drop the permanent underline as long as its affordance is clear:

- Element: `<a href="…?open=move:EV-…">` (it changes the URL per UX §3.1) styled `text-ink` (weight from context), `underline decoration-transparent underline-offset-[3px] decoration-1 hover:decoration-current` + a trailing `ChevronRight` 14 px `text-muted` that turns `text-ink` on hover (`--dur-fast`). The chevron is `aria-hidden`.
- Visited state: none (weekly re-reading; visited colour would imply "done", which is what "Mark as read" is for).
- Focus: ring per 3.0 around the text block (`rounded-[2px]`, `outline-offset: 2px`).
- Reviewed/read rows: `text-muted`, chevron stays.
- Related-move rows in the drawer: full-width variant `flex gap-2 rounded-md px-2 py-2 hover:bg-surface-hover` containing date, ActorLabel (static here, not a nested button), summary and lag Tag.

### 3.32 Since-last-visit bar

UX spec §4.3. A `section` (not a live region) above the KPI strip on Harbor.

- Container: `flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-rule bg-surface px-4 py-2.5 shadow-[inset_3px_0_0_var(--ink)]` (a left ink rule drawn as an inset shadow so it follows the radius; marks "news for you", consistent with "current" markers).
- Text: lead `sinceLastVisit` in `text-meta text-ink-2`; each count (`newMovesN`, `ratingChangesN`, `newCardsN`, `newBriefsN`) is an inline text link (3.30) in `font-semibold text-ink`, separated by `·` in `text-muted`. Counts that cannot be computed are omitted (never 0 placeholders).
- Right: `caughtUp` as `btn-link`, then a ghost icon button `X` (28 px, `aria-label={t('dismissSinceLastVisit')}` "Hide for now").
- First visit: one `text-meta text-muted` line (`firstVisitHint`) under the KPI strip instead, no box.
- <640: lead text on its own line; counts wrap; actions on a third line.

### 3.33 Toast

UX spec §4.6. One region bottom-left (`fixed bottom-4 left-4 z-50`, at <640 `inset-x-3 bottom-3`), one toast at a time.

- Toast: `surface-ink flex items-center gap-3 max-w-[420px] rounded-lg bg-ink text-on-ink px-4 py-3 text-meta shadow-pop`. The toast stays ink (checked against review change 7): it is a floating status surface, not a control, it is the only ink surface away from the page flow, and its controls are text links, so it cannot be mistaken for the 6 px primary button. The `surface-ink` class switches every focus ring inside it to `--focus-on-ink` (an ink ring on ink would be 1:1).
- Undo: `btn-link` on ink → `text-on-ink underline decoration-on-ink/50 hover:decoration-on-ink font-semibold`; shortcut hint `Alt+Z` as a `kbd` (3.36) in its inverse variant.
- Close: ghost icon button 28 px, `text-on-ink/80 hover:text-on-ink hover:bg-on-ink/10`, focus ring `--focus-on-ink`.
- Motion: 8 px rise + fade in `--dur-base --ease-out`; exit `--dur-exit --ease-in`; reduced motion: fade only.
- Never `role="alert"`; the permanent `role="status"` region announces (UX).

### 3.34 Preview card (hover / `i` preview)

UX spec §4.4. **Phase 2.** Placement via `@floating-ui/react` (approved package): `useFloating` with `offset(8)`, `flip()`, `shift({ padding: 12 })`, `useHover` with the UX delays (`delay: { open: 400, close: 150 }`, `mouseOnly: true` so touch gets no preview) and `handleClose: safePolygon()`, `useFocus` for the keyboard trigger, `useDismiss` (Esc). Role: `useRole({ role: 'tooltip' })` when the card is text only; `role: 'dialog'` when it holds the Open link.

- Card: `w-[300px] max-w-[calc(100vw-24px)] rounded-lg border border-rule bg-surface p-3 shadow-pop text-meta text-ink-2`, 8 px offset from the trigger, no arrow (cleaner, avoids arrow/edge collisions).
- Content: line 1 = ActorLabel (static) or ID Tag + date `text-muted tnum`; lines 2–4 = summary/value, clamped to 4 lines; foot = source name + tier, `warn` Tag if unverified; optional "Open" `btn-link` (the only control).
- Actor preview: VerdictBadge `sm` + two inline Meters + `ratedByPeople` line + `notSetByTool` in `text-muted`.
- Motion: fade + 4 px rise over `--dur-base`; reduced motion: fade only, 80 ms.

### 3.35 Search trigger and command palette

UX spec §4.7. **Phase 2.** Built on **cmdk** (approved package): `Command.Dialog` supplies the combobox/listbox semantics, filtering and arrow-key selection; this section only styles it. Each `Command.Item` gets `value` = its title in the current language and `keywords` = the other language's name plus its ID and week, so en and zh match without a custom filter (UX §4.7); no new data.

- Trigger in the TopBar (≥640): `secondary md` Button styled as a field: `w-[240px] justify-between text-muted` with `Search` 16 px icon, `search` label, and `kbd` "⌘K" / "Ctrl K" right (platform-detected). <640: ghost icon button.
- `Command.Dialog` (composes Radix Dialog, which cmdk brings in; `label={t('search')}`): `overlayClassName` = `fixed inset-0 bg-[var(--scrim)]`; `contentClassName` = `fixed left-1/2 top-[12vh] -translate-x-1/2 w-[min(640px,calc(100vw-24px))] rounded-lg border border-rule bg-surface shadow-pop`. Enter: fade + 4 px rise over `--dur-base`; reduced motion: fade only.
- `Command.Input` row: `h-12 px-4 border-b border-rule flex items-center gap-3`, `Search` icon `text-muted`, borderless input `text-body text-ink placeholder:text-muted` (`searchPlaceholder`), `Esc` kbd right.
- `Command.List`: `max-h-[60vh] overflow-y-auto py-2`. `Command.Group` heading (`[cmdk-group-heading]`) `px-4 pt-3 pb-1 text-label font-semibold text-muted`, sentence case. `Command.Item` `mx-2 px-2 h-10 rounded-md flex items-center gap-3 text-meta text-ink`; selected (`[data-selected=true]`) `bg-surface-hover shadow-[inset_2px_0_0_var(--ink)]`. Row content: kind icon 16 px `text-muted` (Actor = logo via ActorLabel instead), title (clamp 1 line), meta right (`text-label text-muted tnum`: date, signal dot, ID).
- `Command.Empty`: `State` `empty` `sm` with `searchNoMatch`. Result count (`searchResultsN`) in a visually hidden `role="status"`.
- Focus: the input holds focus (cmdk uses `aria-activedescendant`), so the visible "focus" in the list is the selected-row style above; the input row shows no extra ring (the dialog is the focus context).

### 3.36 Keyboard shortcut sheet and `kbd`

`kbd` is Phase 1 (search trigger hint, toast). The sheet is **Phase 2**.


- `kbd`: `inline-flex items-center h-5 min-w-5 px-1.5 rounded-sm border border-rule-strong bg-surface-2 font-mono text-micro text-ink-2`. Inverse variant (inside `surface-ink`, e.g. the toast): `border-on-ink/30 bg-transparent text-on-ink/80`.
- Sheet: same dialog shell as the palette, `w-[min(560px,…)]`, title h2 `shortcuts`; two-column `dl` grid (`grid-cols-[1fr_auto] gap-y-2`), description `text-meta text-ink-2`, keys right. Section subheads per group. The "Single-key shortcuts" switch (`singleKeyShortcuts`) uses a ToggleButton (or a native checkbox styled with `accent-[var(--ink)]` and a visible label).

### 3.37 Skip link

First focusable element: `skipToContent`, visually hidden until focused, then `fixed top-2 left-2 z-[60] btn btn-primary btn-md` (the primary style is right here: it is the one action at that moment).

### 3.38 Print (`@media print`)

**Phase 2.** Visual rules for UX spec §4.13 (Port first, Harbor second):

- Page `--page` and `--surface` both `#ffffff`; all text `#000`/`#333`; rules `#bbb`; no shadows; light theme tokens forced regardless of the screen theme.
- Hide: Sidebar, TopBar, NavSheet, filters, toasts, previews and every Button; show evidence IDs as plain mono text; expand clamped text and `<details>`.
- Headline keeps the serif and the 4 px top rule (prints as a masthead; browsers usually drop box-shadows when printing, so under `@media print` every inset-shadow bar becomes `border-top: 4px solid <same colour>`; radius distortion does not matter on paper). Status band when draft (`draftBand`): full-width `border-2 border-dashed border-black px-3 py-1.5 text-[11pt] font-semibold` (sentence case, no transform; the en string becomes "Draft · not yet reviewed", see 5.3) at the top of every page (`position: running()` not needed; repeat via a fixed header block).
- Cards: `break-inside: avoid`; verdict accents print as solid top rules (colour kept; it is meaningful) and every verdict also has its text label, so greyscale printers lose nothing.
- Links: append the source URL after source names (`a[href^="http"]::after { content: " (" attr(href) ")" }`, `text-[9pt]`).
- Sizes in pt: body 10.5 pt, meta 9 pt, headline 20 pt.

---

## 4. Page layouts

Grid: 12 columns, gutter 24 (16 at <640), content max width 1280 inside the area right of the sidebar, page gutters `clamp(16px, 3vw, 32px)`. Breakpoints: `sm` 640, `lg` 1024, `xl` 1280 (Tailwind defaults). The three target widths: 1440 (sidebar shown, content ≈ 1136), 1024 (no sidebar, TopBar nav, content ≈ 976), 390 (single column, content 358).

Bands between the targets (so nothing is left to guesswork):

| Band | Shell | Harbor | Port | Warehouse |
|---|---|---|---|---|
| ≥1280 | Sidebar 240 px | as 1440 | as 1440 | as 1440 |
| 1024–1279 | TopBar with inline nav | as 1024 | as 1024 | as 1024 (sticky section Tabs) |
| 640–1023 | TopBar, menu button + NavSheet; TopBar keeps Search, Summary/Detail, language, theme | Headline full width; KPI 4-up strip; Transponder 2×2 compact cards; **Watch Tower full width, then Radio Satellite full width** (two columns would be < 360 px each) | Single column in the 390 order, but Archive keeps its 4-column row at ≥768 | Section Tabs scroll horizontally; V2 stacked; Figures 1-up below 768, 2-up from 768 |
| <640 | As 390 | as 390 | as 390 | as 390 |

Section order inside each page is specified so the most decision-relevant item comes first on mobile.

### 4.1 Harbor (#/harbor)

**1440**

```
PageHeader: h1 Harbor / sub "This week at a glance" (harborSub) · (desc in Detail)                              
Since-last-visit bar (full width, only when there is news)
┌ Headline (cols 1–8) ─────────────────────┐ ┌ KPI 2×2 (cols 9–12) ┐
│ meta: headline · week · run               │ │ 32       │ 14       │
│ Serif headline (max 34ch)                 │ │ moves    │ high-rel │
│                                           │ │ 4        │ 3/4      │
└───────────────────────────────────────────┘ └──────────┴──────────┘
SectionHeader h2 Transponder / sub "Platform verdicts" ……………… V1 →
┌ Google ┐ ┌ Meta ┐ ┌ LINE ┐ ┌ YouTube ┐   compact VerdictCards (3.23), 4-up, ≤ 200 px tall
Disclosure "How the verdict works" (collapsed, one 44 px line)
┌ Watch Tower (cols 1–7) ───────────────┐ ┌ Radio Satellite (cols 8–12) ─┐
│ h2 + sub "Recent moves"                │ │ h2 + sub "What to do next"    │
│ filter row (sticky under TopBar)       │ │ sticky top-[72px] while the   │
│ status row                             │ │ feed scrolls (if it fits in   │
│ feed: first 10 moves, flows with page  │ │ the viewport; else static)    │
│ [Show n more]                          │ │ Tabs Now / Next / Later       │
│ marks note · CardFoot                  │ │ ActionCards (inset+accent)    │
└────────────────────────────────────────┘ └───────────────────────────────┘
Disclaimers
```

**Order (owner decision): Transponder row above Watch Tower | Radio Satellite.** Each platform card holds the "Focus Harbor on {who}" toggle that narrows both columns below it, so the cards sit above what they filter, and in a 4-up row each card reads as a peer.

Cost and how it is contained: the row pushes the feed down. Budget at 1440 × 900 with the TopBar (56) and Summary mode: PageHeader ≈ 64, Headline + KPI ≈ 200, Transponder header + row ≈ 40 + 200, Disclosure 44, gaps ≈ 96 → the Watch Tower header starts near y ≈ 700, so its title, filter row and first move are above the fold. To hold that: the compact VerdictCard (3.23: `p-4`, meters on one line, reason clamped to 2 lines, ≤ 200 px), the since-last-visit bar only when there is news, and the Disclosure collapsed by default. In Detail mode the cards may grow (3-line reason, meaning line); the fold target applies to Summary.

Fallback, if usability testing shows people miss the feed: (a) collapse the Transponder to a **one-line verdict strip**: four `h-12` cells in one card with dividers, each = ActorLabel + VerdictBadge `sm` + focus ToggleButton icon-only (`aria-label` = `focusHarborOn`), the reason and meters moving to the Actor panel; or (b) restore the old order: Headline + KPI → Watch Tower | Radio Satellite → Transponder 2×2 under Radio Satellite with `row` meters. Option (a) keeps the owner's order and costs ≈ 150 px less; prefer it.

The KPI tiles that map to a filter are links (UX §4.9) and use the `interactive` tile treatment (3.15).

**1024** (sidebar hidden, TopBar nav)

- Headline full width; KPI as a 4-up strip under it (one card with dividers).
- Transponder stays one 4-up row of compact cards (≈ 226 px each; the VerdictBadge wraps under the name when needed), still ≤ 200 px tall.
- Watch Tower (cols 1–7) | Radio Satellite (cols 8–12) still side by side (≈552 / 400 px); Radio Satellite not sticky at this width. Action cards stack their facts.

**390**

1. TopBar (56 px): menu, brand mark, Summary/Detail `sm`.
2. h1 Harbor (24 px).
3. Headline card (serif 28 px, `px-5 py-6`).
4. KPI 2×2.
5. Transponder: single column of compact cards with the reason hidden behind More (name + badge row, meters line, foot row ≈ 132 px each). Behaviour per UX spec.
6. Radio Satellite (what to do next) before the feed: on a phone the action is the payoff.
7. Watch Tower: filter chips in one horizontally scrolling row sticky under the TopBar; FeedItem single column; Mark-as-read toggle `btn-md` (min 40 px tall); the summary link opens the full-width drawer; "Show n more" full width.
8. Disclaimers.

### 4.2 Port (#/watch)

**1440**

```
PageHeader: h1 Port / sub "Weekly Platform Watch Brief"   [WeekPager] period · run  [Status tag]
Headline (size md, full width)
┌ Ships (cols 1–8) ─────────────────────┐ ┌ Right rail (cols 9–12) ──────┐
│ h2 Ships / sub "Moves this week"      │
│ FeedItems with ResponseChip + nested  │ │ Triggers fired (h2)           │
│ ActionCards (compact, inset+accent)   │ │ Verdict status (h2)           │
│ CardFoot                              │ │ Watch next week (h2)          │
└───────────────────────────────────────┘ └───────────────────────────────┘
h2 Containers / sub "All weeks" (full width): rows as interactive list rows
Disclaimer
```

- Title fix (owner decision): the h1 is the nautical name `navWatch` ("Port" / 港口) and `watchTitle` ("Weekly Platform Watch Brief" / 每週平台觀察簡報) becomes its subtitle, so the nav label and the page title finally match. The document `<title>` reads "Port · Weekly Platform Watch Brief · ET Lighthouse".
- Triggers fired moves to the top of the rail (the fired/clear state is the week's first question). Trigger row: 28 px status icon disc (`danger-soft`/`good-soft`/`surface-2`), title `text-meta font-medium`, status word as Tag (`danger`/`good`/`neutral`), rule text `text-meta text-muted`.
- Verdict status: one row per platform (ActorLabel + VerdictBadge `sm`, `inline` meters). Changed rows: an ink Callout (`History` icon) "Changed this week" (`changedThisWeek`, 5.3) instead of the amber gradient (`.vstatus-list li.changed`).
- Archive row: `grid-cols-[96px_200px_1fr_auto]` week (`font-semibold tnum`), period (`text-meta text-muted tnum`), headline (`text-meta`, 2-line clamp), tags. Current week: 2 px ink left rule + `bg-surface-hover`, `aria-current="page"`. Hover `bg-surface-hover`, no lift.

**1024**: same structure, columns 8 / 4 (≈634 / 317). Archive row collapses period under the week.

**390**: PageHeader; WeekPager full width (sticky under TopBar, 48 px, so stepping weeks is always at hand); status Tag; Headline; Triggers fired; Ships; Verdict status; Watch next; Archive (rows: week + tags on line 1, headline on line 2, period on line 3).

### 4.3 Warehouse (#/analytics)

**1440**

- PageHeader (h1 Warehouse / sub "Charts and frameworks" (`analyticsShort`), description in Detail).
- Sticky section nav: none at ≥1280 (the sidebar sub-items do it, with scroll-spy). Sections separated by 48 px; each section header h2 with a 1 px rule below.
- Verdict board: V1 ChartFrame full width (`titleAsQuestion`), Disclosure "How the verdict works" below.
- Rival outlets: V2 full width; inside, matrix (5 cols) | profile table (7 cols) as today. Quadrants are `inset` cards; the priority quadrant uses `bg-rival-soft/60` with no extra red border; MonitorTag inline.
- Moves & responses: V3 full width; lane label column 120 px with ActorLabel; ETtoday lane on `--surface-2`.
- Alliances: V4 full width, 360 px tall; options list below as rows (player Tag + action sentence).
- Figures: 2-column grid of ChartFrames (C1, C2, C3), empty frames at 160 px and `align-self:start`; with `grid-auto-flow: dense`.

**1024**: no sidebar, so a sticky horizontal section nav appears under the TopBar (`top-14`, Tabs style, links to `#/analytics/verdicts|rivals|timeline|alliances|figures`, `aria-current` via scroll-spy) using the existing `secVerdicts…secFigures` keys. V2 stacks matrix above profile table (current 1180 px rule moves to 1024). Figures stay 2-up (≈476 px each).

**390**: section nav as a horizontally scrolling Tabs row. V1 grid: y tick column 64 px, chips `sm` (logo + name, `text-micro` 11 px) and allowed to wrap; consider defaulting V1 to its Table view below 400 px if chips overflow (behaviour per UX spec). V2: quadrants 2×2 then profile table with horizontal scroll and the row header column sticky-left. V3: horizontal scroll inside the frame with the lane label column sticky-left (`min-width: 640px` plot), plus the Table toggle. V4: 300 px tall. Figures single column.

### 4.4 Video (#/video)

**1440**: PageHeader; video frame max 1080 px centred; caption under it. **1024**: frame full content width. **390**: video full-bleed (edge to edge), caption padded 16 px; PageHeader description visible.

---

## 5. Accessibility, i18n, implementation

### 5.1 Accessibility checklist

- Contrast: all text tokens in 2.2 are ≥4.5:1 on every neutral surface in both themes (lowest: light `--muted` on `--surface-hover` 5.03:1). Brand lamp on the pinned tile 9.82:1 in both themes. Control boundaries ≥3:1 (`--control-border`). Verdict text uses `-ink` on `-soft` (≥5.7:1). V1 chips fixed (3.9).
- Focus: one ring, `2px solid var(--focus)`, offset 2 px, on every focusable element incl. SVG marks and the stretched-link cards. Never removed. Visible on ink buttons thanks to the offset gap on the page/surface colour. Inside ink surfaces (`surface-ink`: toast, inverse `kbd`) the ring is `--focus-on-ink`. KPI tiles use an inset ring (3.15).
- Keyboard: every action is a `<button>`; navigation is `<a>`; no click handlers on non-interactive containers (fixes `VerdictCard` article handler and `.drawer-card-link`). Tabs keep arrow-key roving (exists). Scrollable regions (`.table-wrap`, feed list, V3 plot) are focusable with `role="region"` + `aria-label`.
- Colour never alone: verdicts (icon + label), signals (dot + label), responses (icon + label, 3.8), statuses (icon + label), meters (value label).
- Motion: no ambient animation; transitions ≤280 ms; all transforms disabled under `prefers-reduced-motion`.
- Targets: ≥32 px desktop compact controls, ≥40–44 px at <640.
- Text scaling: layouts use rem-based Tailwind sizes; at 200 % zoom the 1440 layout must reflow to the 1024/390 layouts without horizontal scroll (except data tables and V3, which scroll inside their own focusable regions).
- `lang` attribute: `i18n.jsx` (line 482) already sets `<html lang>` when the language changes; keep it. The only gap is first paint: `index.html` hard-codes `lang="zh-Hant-TW"`, so the pre-paint script (5.5) also stamps `lang` from `psd.lang`, keeping the `:lang()` line-heights right before React mounts.

### 5.2 Typography and i18n details

- zh: line-height per 2.3 (switched by the `:lang(zh-Hant)` override of `--lh-*`, which needs `<html lang>` to follow the UI language; `i18n.jsx` line 482 already does this); no letter-spacing on CJK; no text transforms anywhere; headline uses Noto Serif TC 600.
- Mixed strings (zh with Latin brand names, for example "ETtoday 最可能的回應"): no transform, so brand casing is preserved.
- Numbers, dates and IDs: tabular figures; IDs in JetBrains Mono at 0.92 em.
- Text expansion: en strings are ~1.6× longer than zh in labels; every chip and button must allow wrapping to two lines in a column or truncate with `title`. Never fixed widths on labelled buttons.

### 5.3 New UI strings

Interaction strings (search, toasts, since-last-visit, print, `focusHarborOn`, `showNMore`, `retry`, `insufficientPeriods`, `skipToContent`, …) are listed in UX spec §9 and are not repeated here. This spec adds or changes the following; all need en and zh-TW in `src/lib/i18n.jsx`.

**New keys (visual layer)**

| Key | en | zh-TW | Where |
|---|---|---|---|
| `menu` | Menu | 選單 | Menu button `aria-label` (<1280) |
| `display` | Display | 顯示 | NavSheet subhead for language/theme (<640) |
| `changedThisWeek` | Changed this week | 本週變動 | Port verdict status row Callout |
| `sectionsNav` | Warehouse sections | 倉庫區段 | `aria-label` of the Warehouse section nav |
| `panelKindMove` | Move | 動態 | Drawer kind label; `{kind}` in `panelAnnounce` |
| `panelKindActor` | Actor | 對象 | same |
| `panelKindCard` | Action card | 行動卡 | same |
| `panelKindEvidence` | Evidence | 證據 | same |
| `panelAnnounce` | {kind}: {title} | {kind}：{title} | Drawer `role="status"` announcement when a level opens |
| `panelBreadcrumb` | Panel path | 面板路徑 | `aria-label` of the drawer breadcrumb `<nav>` |
| `dismissSinceLastVisit` | Hide for now | 暫時隱藏 | `aria-label` of the since-last-visit ✕ |

**Plain-language subtitles (owner decision: keep the nautical names, add subtitles)**

| Key | en | zh-TW | Subtitle of |
|---|---|---|---|
| `harborSub` (new) | This week at a glance | 本週一覽 | Harbor (nav item and page h1) |
| `navWatchSub` (new) | Weekly brief | 每週簡報 | Port nav item (the page h1 uses `watchTitle`) |
| `watchTitle` (existing, role changes) | Weekly Platform Watch Brief | 每週平台觀察簡報 | Port page h1 subtitle; the h1 itself becomes `navWatch` |
| `analyticsShort` (new) | Charts and frameworks | 圖表與分析架構 | Warehouse (nav item and page h1) |
| `moveShortPortSub` (UX §9) | Moves this week | 本週動態 | Ships |
| `eyebrowArchive` (existing) | All weeks | 所有週次 | Containers (UX §9's `allWeeksSub` has the same text; use this existing key instead) |
| `eyebrowPlatforms` (existing) | Platform verdicts | 平台判定 | Transponder |
| `eyebrowMoves` (existing) | Recent moves | 近期動態 | Watch Tower |
| `eyebrowActions` (existing) | What to do next | 下一步行動 | Radio Satellite |

The `eyebrow*` keys keep their names to avoid churn; they now render as subtitles under the title.

**Fixes to existing zh strings**

| Key | Today (zh) | Change to | Why |
|---|---|---|---|
| `navHarbor` | Harbor | 港灣 | Untranslated (line 239). 港灣 stays distinct from Port 港口 |
| `briefTitle` | Harbor | 港灣 | Untranslated (line 344) |
| `marksLocal` | 你的標記（已檢視、已跟進）只儲存在此瀏覽器。 | 你的標記（已讀、已跟進）只儲存在此瀏覽器，並非核可。 | Adds the missing "They are not approvals" sentence (en line 152 has it) and aligns 已檢視 with the "Read" label 已讀 |
| UX §9 `focusHarborOn`, `showOnlyOnHarbor`, `seeAllOnHarbor` (zh) | …Harbor… | replace "Harbor" with 港灣 (讓港灣聚焦於 {who}; 在港灣只顯示 {who}; 在港灣查看全部 {n} 項) | Follows the navHarbor translation |
| UX §9 `draftBand` (en) | DRAFT · not yet reviewed | Draft · not yet reviewed | No uppercase anywhere (2.3); the print band is bold and boxed, which is emphasis enough |

### 5.4 Packages (approved by the owner)

| Package | Phase | Use | Notes |
|---|---|---|---|
| `@fontsource-variable/inter` | 1 | UI and body font | Import once in `main.jsx`; family name `'Inter Variable'` (the `@theme` stack lists it first, then `'Inter'`) |
| `@fontsource-variable/source-serif-4` | 1 | Headline serif (Latin) | Family `'Source Serif 4 Variable'` |
| `@fontsource-variable/jetbrains-mono` | 1 | IDs and code | Family `'JetBrains Mono Variable'` |
| `@fontsource/noto-serif-tc` | 1 | Headline serif (zh) | Import the 600 weight only (`@fontsource/noto-serif-tc/600.css`); ships unicode-range subsets, so only the glyphs used are fetched |
| `@floating-ui/react` | 2 | Preview cards (3.34), shortcut hints | Placement and hover/dismiss hooks |
| `cmdk` | 2 | Command palette (3.35) | Brings Radix Dialog with it for `Command.Dialog`; that is the only Radix in the app |

Fonts replace the Google Fonts `<link>` (Fira Code, Space Grotesk, Noto Sans TC) and its two `preconnect` tags in `index.html`: delete all three. Self-hosting removes the third-party request from an internal newsroom tool, works offline and on GitHub Pages, and versions the fonts with the app. Check the exact family names against each package's README at install time.

Still not wanted: a component library (Radix primitives directly, shadcn) or a variant helper (`class-variance-authority`). If the developer wants a class joiner for `Button`/`Tag`, `clsx` (≈0.3 kB) is the only acceptable addition.

### 5.5 Implementation order and phases

**Phase 1** (blocks the finish gate): tokens, primitives, shell, the four pages, drawer + panels, State, toasts, since-last-visit bar, Watch Tower changes, C3 single-period fallback, the label/subtitle work in 5.3.
**Phase 2** (does not block a Phase 1 PASS; finish-gate items marked [P2]): command palette (cmdk, 3.35), preview cards (3.34), shortcut sheet (3.36), print stylesheet (3.38), V1/V2/V4 extras (V1 change arrow, V2 column highlight, V3 keyboard roving and label collision, V4 node label polish).

Phase 1 steps:

1. **Pre-paint theme and language (requirement).** Replace the script in `index.html` with one that **always** stamps `data-theme` before first paint (stored value, else the OS preference), and stamps `lang` from the stored language. The CSS no longer has a `prefers-color-scheme` block, so without this OS-dark users get a light first paint.

   ```html
   <script>
     (function () {
       var d = document.documentElement, t, l;
       try { t = localStorage.getItem('psd.theme'); l = localStorage.getItem('psd.lang'); } catch (e) {}
       if (t !== 'light' && t !== 'dark') {
         t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
       }
       d.dataset.theme = t;
       d.lang = l === 'en' ? 'en' : 'zh-Hant-TW';
     })();
   </script>
   ```

   The theme toggle keeps writing `psd.theme`; if a "System" option is offered later, it removes the key and listens to `matchMedia(...).change` to re-stamp `data-theme`.
2. **Tokens and fonts**: replace `:root` / dark blocks with the 2.2 block (raw tokens, `@theme`, `@theme inline`, base layer); keep the legacy aliases until step 8; install the @fontsource packages and delete the Google Fonts link.
3. **Delete the second layer**: remove the "Night watch" block (styles.css 760–1048) and the hero animations; resolve each duplicated selector once.
4. **Primitives**: Button, ToggleButton (quiet On), FilterChip, SegmentedControl, Tabs, Select, Tag family (`new`, no ink fill), semantic labels, ActorLabel, EvidenceId, text links, `kbd`.
5. **Containers**: Card variants (inset-shadow accent, `.accent-dashed`), Header with subtitles, State, Notice/Alert/Disclaimer/Callout, DataTable, Disclosure, Drawer with panel kinds, breadcrumb and live region.
6. **Composites**: FeedItem, ActionCard, compact VerdictCard, KPI, Meter, Headline, WeekPager, ChartFrame/Legend/Tooltip, since-last-visit bar, Toast.
7. **Shell and pages**: Sidebar/TopBar/NavSheet, then Harbor, Port, Warehouse, Video layouts (section 4, including the 640–1023 band); i18n changes from 5.3.
8. **Charts pass (Phase 1 part)**: V1 chip, V4 node label colour (`tk.surface`), C1/C3 logos on labels, C3 single-period fallback. Re-run the dataviz validator against `#ffffff` / `#111827` (should pass unchanged since the surfaces equal the validated ones). Remove the legacy aliases once `grep` finds no use.
9. **QA**: screenshots at 1440 / 1024 / 390 in light and dark, en and zh; keyboard pass (Tab through each page, Esc closes drawers, focus returns to the trigger, focus visible inside the toast); axe or Lighthouse a11y ≥ 95; `prefers-reduced-motion` emulation; first paint with OS dark and no stored theme is dark; grep that no `gray-*`, `indigo-*`, `uppercase`, hard-coded hex colours or inline `style=` for spacing remain in `src/`.

Phase 2 follows the same QA, plus the [P2] items in the finish-gate checklist.

Acceptance: every item in 1.3 is resolved or explicitly deferred with a reason; no component outside section 3 is introduced; chart and verdict hues are byte-identical to today's values.
