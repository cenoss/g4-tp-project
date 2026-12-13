# 02 · UI design: the analyst control room

Author: UI Designer · 2026-12-11 · Inputs: `00-brief.md` (fixed decisions), `01-ux-research.md` (requirement IDs M1–M12, S1–S7, C1–C3, gate failures G1–G8, acceptance criteria AC1–AC12), the Newsroom Ledger system (`src/styles.css`, `docs/redesign/ui-design-spec.md`, `ux-interaction-spec.md`).
Parallel doc: `03-ux-architecture.md` (UX Architect) owns routes, file structure, data flow, polling and gate mechanics. This doc owns what the room looks like and how it responds to the hand and keyboard. Where a visual state depends on a data or mechanism decision, it is marked **[03]**.

Lead decisions treated as fixed:
- The room is the **only** place to decide. Management pages lose their per-item review controls and keep at most a quiet, read-only status tag (§12).
- ETtoday's own outlet row is reviewable in the queue.
- The access-code gate applies whenever `REVIEW_ACCESS_CODE` is set, in dev and on the published site.
- History is designed for both **T** (timeline available) and **S** (current sign-offs only) (§9.4).

---

## 0. Summary for the Frontend Developer

1. **Same system, another room.** Every colour, type size, radius, motion duration and component comes from the Newsroom Ledger. The room adds **one token family** (`--console-*`, a dark band), **five layout tokens**, **one generic button variant** (`btn-danger`) and **nine room recipes** prefixed `rm-` (§3). No new fonts, no new packages.
2. **What makes it read as a different room** (§1): a full-height workspace with panes that scroll on their own (management pages scroll as one document); a dark **console band** at the top in both themes; 13 px base text and 52 px two-line rows; no serif, no headline, no 32 px KPI figures; mono type for ids, timers and counts.
3. **Layout:** console band (44 px) → room nav (40 px) → section workspace. The Queue section is master–detail: **queue list** (360 px) | **inspector** (fluid) with a **decision dock** pinned to its bottom. Runs is master–detail too, Inbox H2 is a full-width grid, History is a full-width table.
4. **States are first-class:** the console band's connection segment always says one of *Checking*, *Connected*, *Connected · not signed in*, *Server not reachable*, *Published · read-only*. Write controls are **not rendered** (not just disabled) whenever writing is impossible (states A1 and B).
5. **Keyboard-first:** the queue is one tab stop (a listbox). `↑ ↓ / j k` move, `Enter` jumps to the dock, and `a` / `c` / `r` decide while the queue has focus. A second sign-off takes 1 keystroke (`a`) or 2 (`Enter`, `Enter`). Focus then lands on the next item that needs action (AC4).

---

## 1. Direction: "Control Room", one desk over from the Ledger

Management reads a finished front page: warm paper, lots of air, a serif splash headline, one document scroll. Analysts work the desk behind it: a queue, a live line to the review server, a clock running on an agent. The room keeps the Ledger's materials (paper, ink, hairline rules, colour reserved for meaning) and changes the **arrangement** and **density**. That way it reads as a different room without being a second design system.

| | Management (Newsroom Ledger pages) | Control room |
|---|---|---|
| Frame | Sidebar 240 px + topbar 56 px, centred content `max-width:1344px`, the document scrolls | No sidebar. Console band 44 px + room nav 40 px, then **full-bleed panes** filling `100dvh`, each pane scrolls itself |
| Top of screen | White topbar (`--surface/95`) | **Console band** (`--console`, dark in both themes, §2.1) |
| Base text | 14 px `text-body` | **13 px `text-meta`**; 12 px `text-label` for row metadata; 11 px `text-micro` mono for ids |
| Headline | Serif `text-headline` sentence | **None.** No serif anywhere in the room |
| Numbers | 32 px `text-kpi` tiles | 13–16 px semibold **tabular** counts inline; mono for timers (`04:12 / 20:00`) |
| Rows | Feed items, 16 px vertical padding | **52 px two-line rows**, 8 px vertical padding, sticky group headers |
| Cards | Flat 8 px sheets with 20 px padding | Panes separated by 1 px rules, few cards. Inset blocks (6 px) only inside the inspector |
| Interaction | Point and read; drawers for depth | Keyboard queue with a pinned decision dock; drawers only for evidence |
| Colour | Verdicts, signals, series | Same, plus **status** used for operational state (connected, halted, needs action), always icon + label |

Principles specific to the room:
- **State before content.** Connection, identity, outstanding sign-offs and job state are visible at zero clicks, in that order (AC3).
- **No dead buttons.** A control that cannot act now shows *why* in visible text next to it (M4, P10). A control that can never act in this state is not rendered (M6, AC7).
- **One loud thing per pane.** Approve is the only primary (ink-filled) button in the dock. *Save choices* is the only primary in the Inbox toolbar, and only while there are unsaved edits.
- **Calm zeros.** A zero count renders as `0` in `--muted`. It is never hidden (research §4).

---

## 2. Tokens

### 2.1 New: the console family

The console band is the room's signature. Its light-theme value is the brand tile's ink (`#14171f`, the same pinned dark as the logo tile). In dark theme it is **lifted** to slate so the band reads above the near-black page instead of sinking into it. The status inks inside the band are the existing **dark-theme** status values in both themes, because the band is dark in both.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--console` | `#14171f` | `#1e293b` | Band background |
| `--console-2` | `#262c38` | `#2a3649` | Hover/pressed fill of band controls; the raised reviewer chip |
| `--console-rule` | `#343a47` | `#3a4558` | Separators between band segments; band bottom edge (decorative) |
| `--console-control` | `#79818f` | `#7d8899` | Boundary of outline controls in the band (≥3:1, WCAG 1.4.11) |
| `--console-ink` | `#f3f4f6` | `#f3f4f6` | Band text, icons, **focus ring inside the band** |
| `--console-muted` | `#a3acb9` | `#a3acb9` | Secondary band text (labels such as "Jobs") |
| `--console-good` | `#4ade80` | `#4ade80` | Connected |
| `--console-warn` | `#f5c766` | `#f5c766` | Not signed in; checking; timer past 15 min |
| `--console-danger` | `#f19a9a` | `#f19a9a` | Server not reachable; runs halted |

### 2.2 New: room layout tokens (raw, not themed)

| Token | Value | Use |
|---|---|---|
| `--room-band` | `44px` | Console band height |
| `--room-nav` | `40px` | Room nav height |
| `--room-queue` | `360px` (≥1440) · `340px` (1280–1439) · `320px` (1024–1279) · `288px` (768–1023) | Queue pane width (set per breakpoint) |
| `--room-row` | `52px` | Queue row minimum height (grows when text wraps) |
| `--room-dock` | `56px` | Decision dock minimum height (single row of buttons) |

### 2.3 Paste-ready CSS (add to the raw-token blocks and `@theme inline` in `styles.css`)

```css
/* :root (light) */
--console:#14171f; --console-2:#262c38; --console-rule:#343a47; --console-control:#79818f;
--console-ink:#f3f4f6; --console-muted:#a3acb9;
--console-good:#4ade80; --console-warn:#f5c766; --console-danger:#f19a9a;
--room-band:44px; --room-nav:40px; --room-queue:360px; --room-row:52px; --room-dock:56px;

/* :root[data-theme='dark'] (only these four change) */
--console:#1e293b; --console-2:#2a3649; --console-rule:#3a4558; --console-control:#7d8899;

/* @theme inline */
--color-console: var(--console); --color-console-2: var(--console-2); --color-console-rule: var(--console-rule);
--color-console-control: var(--console-control); --color-console-ink: var(--console-ink); --color-console-muted: var(--console-muted);
--color-console-good: var(--console-good); --color-console-warn: var(--console-warn); --color-console-danger: var(--console-danger);
```

Print block: no change needed (the room is `no-print`, §11.6).

### 2.4 Contrast, checked with the actual values

Computed with the WCAG 2.x relative-luminance formula (script run on the hex values above; no estimates).

**Console band**

| Pair | Light | Dark | Need | Result |
|---|---|---|---|---|
| `--console-ink` on `--console` | 16.28 | 13.29 | 4.5 | Pass |
| `--console-ink` on `--console-2` | 12.72 | 11.08 | 4.5 | Pass |
| `--console-muted` on `--console` | 7.81 | 6.38 | 4.5 | Pass |
| `--console-muted` on `--console-2` | 6.11 | 5.32 | 4.5 | Pass |
| `--console-good` on `--console` / `-2` | 10.28 / 8.04 | 8.40 / 7.00 | 4.5 | Pass |
| `--console-warn` on `--console` / `-2` | 11.30 / 8.83 | 9.23 / 7.69 | 4.5 | Pass |
| `--console-danger` on `--console` / `-2` | 8.39 / 6.55 | 6.85 / 5.71 | 4.5 | Pass |
| `--console-control` boundary on `--console` | 4.56 | 4.08 | 3.0 | Pass |
| Focus ring `--console-ink` on `--console` | 16.28 | 13.29 | 3.0 | Pass |
| Band vs page edge | 16.28 | 1.32 | — | Decorative. In dark theme the band carries a 1 px `--console-rule` bottom edge. The edge is not needed to operate anything |

**Room surfaces (existing tokens in new pairings)**

| Pair | Light | Dark | Need | Result |
|---|---|---|---|---|
| `--ink` on `--surface-hover` (selected row title) | 15.42 | 14.45 | 4.5 | Pass |
| `--muted` on `--surface-hover` (selected row meta) | 5.03 | 6.25 | 4.5 | Pass |
| `--muted` on `--surface-2` (group header count, inbox rows) | 5.40 | 7.30 | 4.5 | Pass |
| `--muted` on `--page` (gate footnote) | 5.31 | 7.59 | 4.5 | Pass |
| `--danger-ink` on `--surface` (Reject label) | 6.55 | 8.30 | 4.5 | Pass |
| `--danger-ink` on `--surface-hover` (Reject hover) | 5.64 | 7.44 | 4.5 | Pass |
| `--on-ink` on `--ink-2` (filled sign-off pip initial) | 9.92 | 11.22 | 4.5 | Pass |
| `--ink-2` filled pip vs `--surface` | 9.92 | 11.22 | 3.0 | Pass |
| `--control-border` empty pip / outline vs `--surface` | 3.46 | 3.57 | 3.0 | Pass |
| `--control-border` vs `--surface-2` / `--page` | 3.20 / 3.14 | 3.73 / 3.88 | 3.0 | Pass |
| Elapsed meter fill `--ink-2` vs track (`--rule` light, `--rule-strong` dark) | 7.59 | 6.12 | 3.0 | Pass |
| Elapsed meter warn fill `--warn-ink` vs track | 5.20 | 6.10 | 3.0 | Pass |
| Changed-field rule `--warn-ink` vs `--surface` | 6.80 | 11.19 | 3.0 | Pass |
| `tag-warn`, `tag-good`, `tag-danger` text on soft fill | 6.38 / 6.42 / 5.74 | 10.20 / 8.82 / 7.48 | 4.5 | Pass |
| Focus ring `--ink` vs `--surface-hover` (ring on a selected row) | 15.42 | 14.45 | 3.0 | Pass |

The room adds no pair below these minimums. The only sub-3:1 colour in the system (`--lowpri` `#94a3b8`) appears in the room only inside verdict badges that carry a text label, as on the management pages.

---

## 3. Components

### 3.1 Reused unchanged

`btn` (primary, secondary, ghost, link; sm/md), `btn-toggle`, `chip` + `.count`, `segmented`, `tag` family, `verdict-badge`, `response-chip`, `meter`, `card-inset`, `alert`, `notice`, `state` (loading, error, empty, filtered, quiet), `kbd`, `table.data`, `disclosure`, `dialog.drawer` (evidence and card panels via the existing panel stack), `dialog.palette` (also the base for the room's small dialogs), `toast`, `evidence-id`, `ActorLabel` with logos, `sr-only`.

**Retired once the per-item controls are removed:** `.review-bar`, `.review-box`, `.review-buttons`, `.review-form`, `.review-error`, `.review-state`, `.review-list`, `.job*`. Their jobs move to the `rm-*` recipes below.

### 3.2 New generic variant: `btn-danger`

For Reject and for Discard actions anywhere. It looks like the secondary button with danger text, so it never competes with the primary.

```
.btn-danger  = .btn-secondary + text-danger + hover:bg-danger-soft + active:bg-danger-soft (border stays --control-border)
```
Contrast: 6.55 / 8.30 on surface, 5.64 / 7.44 on hover (§2.4). The icon is always `X` (lucide) at 14 px, so the colour is never the only cue.

### 3.3 Room recipes (`@layer components`, prefix `rm-`)

| Recipe | Anatomy and spec |
|---|---|
| `.rm-room` | `display:grid; grid-template-rows: var(--room-band) var(--room-nav) minmax(0,1fr); height:100dvh; overflow:hidden; background:var(--page)`. Under 768 px: `height:auto; overflow:visible` (§10) |
| `.rm-console` | Band. `surface-console` (focus rings switch to `--console-ink`, §11.2). `flex items-center gap-0 px-3 bg-console text-console-ink text-meta border-b border-console-rule`. Segments are children `.rm-seg`: `flex items-center gap-2 h-full px-3 border-r border-console-rule last:border-r-0 min-w-0`. Band controls: `.rm-cbtn` = `btn btn-sm` with `bg-transparent text-console-ink border border-console-control hover:bg-console-2`; ghost variant without border. The segmented language/theme controls inside the band use `bg-console-2 border-console-rule`, and the selected segment is `bg-console text-console-ink` with `box-shadow:0 0 0 1px var(--console-control)` |
| `.rm-conn` | Connection indicator: a 16 px lucide icon in the state colour + label `text-meta font-semibold` in `--console-ink`. Only the icon is tinted; the label stays `--console-ink`, so meaning never rests on hue alone (icons per state in §4.1). `role="status"`; announcement rules in §11.4 |
| `.rm-nav` | Room nav. `flex items-stretch gap-1 px-3 bg-surface border-b border-rule`. Items reuse `.tab` (40 px, ink underline when `aria-current="page"`) with a trailing `.count` (`chip .count` styling: 18 px bubble, `text-micro`). Right side: `.rm-outstanding` = summary buttons (`btn-ghost btn-sm`, tabular numbers, §5.2) |
| `.rm-pane` | `flex flex-col min-h-0 bg-surface border-r border-rule`. `.rm-pane-head`: `flex flex-col gap-2 px-3 py-2.5 border-b border-rule bg-surface` (not scrolling). `.rm-pane-body`: `flex-1 min-h-0 overflow-y-auto overscroll-contain` |
| `.rm-qrow` | Queue option. `grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-0.5 min-h-[var(--room-row)] px-3 py-2 border-b border-rule text-meta cursor-pointer hover:bg-surface-hover`. Selected (`aria-selected="true"`): `bg-surface-hover` + `box-shadow: inset 2px 0 0 var(--ink)` (the nav grammar). Active descendant while the list has keyboard focus: `outline:2px solid var(--focus); outline-offset:-2px` (§11.2). Anatomy in §5.3 |
| `.rm-ghead` | Sticky group header in the queue. `sticky top-0 z-[1] flex items-center gap-2 h-7 px-3 bg-surface-2 border-b border-rule text-label font-semibold text-ink-2`; the count is `tnum text-muted ms-auto` |
| `.rm-pips` | Sign-off slots. `inline-flex gap-1`. Each `i` is 18 px round. Signed: `bg-ink-2 text-on-ink text-micro font-semibold grid place-items-center` showing the signer's initial. Empty: `border-[1.5px] border-dashed border-control bg-transparent`. Always paired with a text alternative ("1 of 2 signed: Peter"), as visible text in the inspector and as `sr-only` text in rows |
| `.rm-dock` | Decision dock. `sticky bottom-0 flex flex-col gap-1.5 px-4 py-2.5 bg-surface border-t border-rule min-h-[var(--room-dock)]`. Row 1: `flex flex-wrap items-center gap-2` with Approve (`btn-primary btn-md`), Request changes (`btn-secondary btn-md`), a flexible spacer, a 1 px × 24 px `--rule` divider, and Reject (`btn-danger btn-md`). Row 2: the reason or consequence line, `text-label text-ink-2` with a 14 px leading icon (§6.3) |
| `.rm-job` | Inline job card (inspector, Runs list). `card-inset` + `flex flex-col gap-1.5`. Top line: status icon + status label (`text-meta font-semibold`), agent name, item link, then the right-aligned action (Run now, or the elapsed meter) |
| `.rm-elapsed` | Running-time meter. `inline-flex items-center gap-2 font-mono text-label tnum`. Bar 64 × 4 px, `rounded-[2px]`. Track `--rule` (dark: `--rule-strong`), fill `--ink-2`, fill switches to `--warn-ink` after 15:00. Inside the console band: track `--console-rule`, fill `--console-ink`, fill `--console-warn` after 15:00. Text `MM:SS / 20:00`. `role="timer"` with `aria-live="off"` (it ticks every second and must not chatter) |
| `.rm-bi` | Bilingual claim block. Container `@container rm-insp`. Default: stacked (`flex flex-col gap-3`). At container width ≥ 640 px: `grid grid-cols-2 gap-4`. Each column is a `card-inset` with a header line `text-label font-semibold text-ink-2` ("English" / "中文"), the right `lang` attribute (`en`, `zh-Hant-TW`) and the right leading through `:lang()` |
| `.rm-changed` | Field changed by the last revision. `box-shadow: inset 2px 0 0 var(--warn-ink); padding-inline-start: 10px` on the field block + `Tag variant="warn" sm` "Changed" / "已修改" before the field label |
| `.rm-gate` | Gate card. `w-[min(400px,calc(100vw-32px))] rounded-lg border border-rule bg-surface p-6 flex flex-col gap-4 shadow-pop` on `--page` (§4.2) |

React component names, as a suggestion (file layout is **[03]**): `RoomConsole`, `ConnState`, `ReviewerChip`, `JobTicker`, `RoomNav`, `QueueList`, `QueueRow`, `SignoffPips`, `Inspector`, `DecisionDock`, `NoteForm`, `JobCard`, `ElapsedMeter`, `BilingualBlock`, `RuleCheck`, `EvidenceList`, `SignoffHistory`, `RunsSection`, `InboxGrid`, `ApplyDialog`, `SignInDialog`, `HistorySection`, `AccessGate`, `RoomShortcutSheet`.

---

## 4. The frame

### 4.1 Console band (always visible, 44 px)

Segments, left to right, at ≥1280 px:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room │ ✓ Connected │ (A) Reviewing as Adam ▾ │ Jobs ▶ Running · REC-003 ▬▬▬▭▭ 04:12 / 20:00 · 1 queued │ ? 中|EN ☀|☾  Main page ↗ │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| # | Segment | Content | Width rule |
|---|---|---|---|
| 1 | Room mark | 24 px tile (`bg-console-2 rounded-sm`) with lucide `RadioTower` 16 px in `--console-ink`, then **h1** "Control room / 審閱控制室" `text-card font-semibold` (16 px). The h1 has `tabindex="-1"`: it is the focus landing point after unlock (§11.3) | Fixed, about 150 px en / 128 px zh |
| 2 | Connection | `.rm-conn`: one of the states in the table below | Shrinks; uses the short label below 1280 |
| 3 | Reviewer | **Signed in:** a raised chip (`bg-console-2 rounded-md h-8 px-2`) with an initial pip (`--console-ink` fill, `--console` text) + "Reviewing as Adam" + `ChevronDown`; it opens the sign-in dialog in switch mode (§7.6). **Not signed in:** an outline band button "Sign in to review" with a `LogIn` icon in `--console-warn`. **A1 / B:** not rendered, replaced by the read-only line (state B) | Min 120 px |
| 4 | Jobs ticker | Label "Jobs" in `--console-muted`. Then one of: `▶ Running · {item} ` + `.rm-elapsed` + `· {n} queued`; `{n} queued · none running`; `Idle`; `Halted` (`OctagonX` in `--console-danger` + "Runs halted"); `On the local server` (B, muted). The whole segment is a link to the Runs section | Flexible; drops the item name below 1280, the meter below 1024 |
| 5 | Utilities | `?` shortcut sheet (ghost icon button), language segmented `中 / EN`, theme segmented, then **"Main page"** link with `ArrowUpRight` (back to Harbor) | Fixed |

**Connection states** (icon + label; the icon carries the tint):

| State (research §5) | Icon (lucide, 16 px) | Tint | Full label en / zh | Short label (<1280) en / zh |
|---|---|---|---|---|
| Checking (first probe, or re-probe after loss) | `LoaderCircle` (rotates; static under reduced motion) | `--console-warn` | Checking server… / 正在檢查伺服器… | Checking… / 檢查中… |
| **A** Connected, signed in | `CircleCheck` | `--console-good` | Connected / 已連線 | Connected / 已連線 |
| **A0** Connected, not signed in | `CircleDot` | `--console-warn` | Connected · not signed in / 已連線・未登入 | Not signed in / 未登入 |
| **A1** Server not reachable (dev) | `CircleOff` | `--console-danger` | Server not reachable / 無法連上審閱伺服器 | Offline / 離線 |
| **A2** Halted | Connection keeps showing A or A0; the **jobs** segment shows `OctagonX` "Runs halted" | `--console-danger` | Runs halted / 執行已停止 | Halted / 已停止 |
| **B** Published, read-only | `Eye` | `--console-ink` (neutral; read-only is a mode, not an error) | Published · read-only / 已發布版・唯讀 | Read-only / 唯讀 |

### 4.2 Room nav (40 px)

```
│ Queue (21) │ Runs (1) │ Inbox H2 (0) │ History │                 29 sign-offs outstanding · 8 first review · 13 second sign-off │
```

- Items are `.tab` links with `aria-current="page"`. The route names are **[03]**.
- Counts: Queue = items needing action. Runs = running + queued. Inbox = undecided rows. In **B**, Runs and Inbox show a lock glyph (`Lock`, 12 px) instead of a count, with the `sr-only` text "local server only". They are never `0` (AC7).
- The right side is a **summary of the outstanding work**. Each number is a `btn-ghost btn-sm` that opens Queue with that filter (research §4: every count is a link). `29` is `text-card font-semibold tnum` (16 px). The rest are `text-meta`.
- Under 1280 px the right side keeps only "29 sign-offs outstanding"; under 1024 px it moves into the queue pane head (§10).

### 4.3 Workspace

The workspace is the section's own layout below the nav. It fills the rest of the viewport. The section is a `<main id="main">` landmark with an `h2` per pane (visually small: `text-label font-semibold text-ink-2`, as pane titles).

---

## 5. Queue section (landing view)

### 5.1 Layout at 1440 × 900, state A (connected, signed in as Adam)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room │ ✓ Connected │ (A) Reviewing as Adam ▾ │ Jobs  Idle · 0 queued                    │ ? 中|EN ☀|☾ Main ↗ │ 44 console
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Queue (21) ▔▔▔ │ Runs (0) │ Inbox H2 (0) │ History            29 sign-offs outstanding · 8 first review · 13 second │ 40 nav
├────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────┤
│ Queue                         [⌕ /]│ Card · REC-005                                      rec:REC-005   [⧉ Copy link]│
│ [Filter by name or id…           ] │ Partner with LINE Today on verified election explainers                         │
│ (Needs action 21)(Second 13)(First │ [Approved · 1 of 2] (P)( )  Peter · 6 Dec 2026        Needs: second sign-off  │
│  8)(Agent 0)(Rejected 0)(Done 4)   │ ────────────────────────────────────────────────────────────────────────────── │
│ [◐ My work 21]                     │ Claim                                                                          │
├────────────────────────────────────┤ ┌ English ────────────────────────────┐ ┌ 中文 ────────────────────────────────┐ │
│ Second sign-off               13   │ │ Action: Offer LINE Today a verified │ │ 行動：向LINE Today提供已驗證的選舉     │ │
│▌Card  REC-005 Partner with LINE (P)│ │ election explainer feed…            │ │ 解說內容…                              │ │
│▌ rec:REC-005 · Peter signed     ( )│ │ Why: …                              │ │ 理由：…                               │ │
│ Platform  Google              (P)( )│ └─────────────────────────────────────┘ └──────────────────────────────────────┘ │
│  verdict:Google:2026-12-06 · Peter │ Ratings and rule check                                                         │
│ Platform  Meta                (P)( )│  Impact high · Feasibility moderate → Priority strategic_bet   ✓ Matches rule │
│  verdict:Meta:2026-12-06 · Peter   │ Evidence (4)                                                                   │
│ Outlet  NOWnews               (P)( )│  EV-20261124-001  LINE · LINE Today election hub · 24 Nov 2026      Tier 1     │
│  …                                 │  EV-20261201-002  …                                                            │
│ First review                   8   │  [Show all 4]                                                                  │
│ Outlet  ETtoday  [Own outlet] ( )( )│ Sign-offs                                                                     │
│  outlet:ETtoday:2026-12-06 · draft │  ✓ Peter · approved · 6 Dec 2026                                               │
│ Card  REC-002 …               ( )( )│ ────────────────────────────────────────────────────────────────────────────── │
│ Brief  Week 2026-W45          ( )( )│ [✓ Approve  a] [✎ Request changes  c]                          │ [✕ Reject  r] │ 56 dock
│ …                                  │ ✓ Signing as Adam. This makes 2 of 2: the card reaches the Main page as approved│
└────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────┘
   queue 360 px, scrolls itself              inspector, fluid, scrolls itself; dock pinned to the bottom
```

### 5.2 Queue pane head

| Element | Spec |
|---|---|
| Pane title | h2 "Queue / 審閱佇列", `text-label font-semibold text-ink-2`, plus the `kbd` `/` hint on the right (`max-lg:hidden`) |
| Filter field | `.input` full width, h-8, leading `Search` 14 px icon, placeholder "Filter by name or id… / 依名稱或編號篩選…". `/` focuses it (§8). `Esc` clears it and then returns focus to the list |
| Need chips | `FilterChip`s in a wrapping row (single select; *Needs action* is the default): **Needs action** (= re-review + second sign-off + first review) · Second sign-off · First review · Waiting for agent · Rejected · Approved. Each has its `.count`. A zero count renders `0` muted, and the chip stays clickable (it shows the calm empty state, §5.6) |
| My work | `ToggleButton` (quiet on-state) with lucide `UserCheck` + "My work / 我的工作" + count. On: shows only items the signed-in reviewer can sign (not signed by them, not rejected). An "Waiting on others" line appears at the foot of the list: "{n} you signed are waiting for a second member" (S1). Hidden in A0, A1 and B (there is no "me") |

### 5.3 Queue row anatomy (`.rm-qrow`, 52 px min)

```
┌──────────────────────────────────────────────────────┐
│ [Card] REC-005 Partner with LINE Today on ve…   (P)( )│  line 1: kind tag sm · title (1 line, truncate) · pips
│  rec:REC-005 · Peter signed · [Revised]              │  line 2: id (mono micro) · state text · flags
└──────────────────────────────────────────────────────┘
```

- **Line 1:** a `Tag sm` kind label (Platform / Outlet / Card / Brief; zh 平台 / 媒體 / 行動卡 / 週報). Then the title in `text-meta font-medium text-ink`, one line with `truncate` (the full title is in the inspector and in the option's accessible name). Then `.rm-pips` on the right.
  - Titles: verdict = platform name with its `PlatformLogo` 14 px; outlet = outlet name with its logo, plus `Tag sm` "Own outlet / 自家媒體" for ETtoday; card = `REC-005` (mono) + the first words of the action in the UI language; brief = "Week 2026-W45 / 2026-W45 週報".
- **Line 2** (`text-label text-muted`): the id in `font-mono text-micro`; the state in words ("Peter signed", "Draft", "Rejected by Bella", "Queued for Business Strategist"); flags as `Tag sm`: `tag-new` "Revised · re-review" / "已修訂・請重審"; a running-job flag ("Agent running" with `LoaderCircle` 11 px); `tag-good` "You signed" in the *Waiting on others* foot list.
- **Pips:** slots = 2 (the two-member rule). When `REQUIRED_APPROVALS` = 1 and one member signed, the row sits in *Second sign-off* and line 2 says "Approved · second review pending" (matching `ReviewActions.jsx:56`).
- **Rejected rows:** title in `text-ink-2`, a `tag-danger sm` "Rejected" on line 2. Not dimmed with opacity.
- Row accessible name (`aria-label` on the option, joined in the UI language): "Card REC-005, Partner with LINE Today…, 1 of 2 signed: Peter, needs second sign-off".

### 5.4 Group order and default

1. **Re-review (revised)** — a revision landed; sign-offs were cleared (M5, J4). Shown only when non-empty, at the top.
2. **Second sign-off** — priority 1 in the research (13 today).
3. **First review** — drafts with 0 sign-offs (8 today, ETtoday included).
4. **Waiting for agent** — change requested, job queued or running.
5. **Rejected.**
6. **Approved** (complete, 2 of 2). Collapsed under a `disclosure`-style group header ("Approved · 4 ▸") in the *Needs action* view. Shown flat when its chip is selected.

Inside a group: revised first, then the oldest `rated_date` / `run_date` first, then by id.

### 5.5 Inspector anatomy

The inspector is a container (`container-name: rm-insp`). Body content `max-width: 920px`. Padding 16 px (12 px under 1024).

**Header** (sticky inside the pane, `bg-surface border-b border-rule`):
- Line 1: kind + id breadcrumb `text-label text-muted` ("Card · REC-005"), right-aligned: the id `tag-id`, a "Copy link" ghost `btn-sm` (C1: copies the deep link; a toast confirms "Link copied").
- Line 2: **h2** title, `text-card font-semibold` (16 px), up to 2 lines then clamped. `tabindex="-1"` for focus landing (deep links, §11.3).
- Line 3: status `Tag` (draft → `tag-draft`; approved 1 of 2 → `tag-warn` "Approved · 1 of 2"; approved 2 of 2 → `tag-good`; rejected → `tag-danger`) · `.rm-pips` · signers with date · right: "Needs: second sign-off" `text-label font-semibold text-ink`.

**Body sections** (each an `h3` `text-label font-semibold text-ink-2`, sections separated by `border-t border-rule pt-3 mt-3`):

| Section | Content by kind |
|---|---|
| **Revision** (only when revised or change requested) | Requested state: `.rm-job` card (§6.4). Revised state: a `notice`-toned line "Revised by Business Strategist on 11 Dec 15:02 · your colleagues' sign-offs were cleared" plus "Changed: action, rationale" when field names are available. Every changed field below carries `.rm-changed`. **[03]**: `jobs.mjs` records changed *item ids* (`job.changed`); `applyRevision` returns field names but they are not stored. If 03 does not expose them, only the item-level "Revised" flag shows and `.rm-changed` is skipped |
| **Claim** (`.rm-bi`) | Verdict: `reason_en` / `reason_zh`. Outlet: the five profile blocks (audience and brand, content, channels, technology, finances and partners) en / zh, each with its evidence ids. Card: action, rationale, goal, owner role (en / zh). Brief: headline (or "No headline yet" in italic muted), then moves with their responses (`response-chip`) and card links, rating changes, triggers fired, watch next |
| **Ratings and rule check** | A `dl.facts` of the inputs (with `meter`s for ratings, as on the management pages), then one result row: `CircleCheck` in `--good-ink` + "Matches the rule: {computed}" or `TriangleAlert` in `--warn-ink` + "Stated {x}, rule gives {y}" (verdict via `verdictFor`, outlet via `monitoringFor`, card via `cardIssues`, which lists each issue). Briefs: "No rating rule for briefs" muted |
| **Evidence ({n})** | Rows of: `evidence-id` button (opens the existing evidence panel drawer over the room), actor · short title · date (`text-label text-ink-2`, 1 line, truncate), source tier `Tag sm`. First 5 shown, then "Show all {n}" (`btn-link`). Ids that are not in the data show `tag-danger sm` "Not in data" (a rule-check failure is worth seeing here) |
| **Sign-offs** | One line per sign-off: `Check` icon, name, "approved", date (and time in the T variant). A rejection: `X` icon in danger, name, "rejected", the reason in a `card-inset`. A change request: `MessageSquareWarning`, name, the note in a `card-inset` (kept after the item moves on, which fixes P13). In the S variant the section foot says "Current sign-offs only" (§9.4) |

### 5.6 Queue and inspector states

| State | Queue pane | Inspector |
|---|---|---|
| **Loading** (data not yet in memory) | `rm-ghead` skeleton + 6 row skeletons (two `.skel` bars each: 60 % and 35 % width), `role="status"` "Loading the queue" | Header skeleton + 4 body bars; the dock is not rendered |
| **Empty, all done** | `State kind="quiet"`: `Leaf` icon + "Nothing waiting. All {n} items have their sign-offs." / "沒有待辦項目。全部 {n} 個項目皆已完成簽核。" + `btn-link` "Show approved" | `State kind="empty"` "Pick an item from the queue" (also used when nothing is selected) |
| **Group chip with 0** | `State kind="empty" size="sm"` "No items need a second sign-off." + "Back to Needs action" link | Last selection kept if it is still in the data, otherwise the empty state |
| **Filtered, no match** | `State kind="filtered"` "No items match "{q}"." + "Clear filter" button | unchanged |
| **Data error** | `State kind="error"` "The queue could not be loaded ({file})." + `Retry` secondary button | empty |
| **Item no longer exists** (deep link to an unknown id) | the list as usual | `State kind="empty"` "{id} is not in the data." + "Back to queue" |

---

## 6. Deciding

### 6.1 Dock layout per item state (state A)

| Item state | Approve | Request changes | Reject | Line 2 (consequence or reason) |
|---|---|---|---|---|
| Draft, 0 of 2 | primary, enabled | secondary | danger | `Info` "Signing as Adam. This is the first of 2 sign-offs." |
| Approved 1 of 2, not mine | primary, enabled | secondary | danger | `Info` "Signing as Adam. This makes 2 of 2: the item reaches the Main page as approved." |
| Approved 1 of 2, **mine** | **disabled**, `aria-describedby` → line 2 | secondary | danger | `Lock` "You signed this on 6 Dec. A second member must approve." |
| Approved 2 of 2 | not rendered | secondary | not rendered | `CircleCheck` "Fully approved by Peter and Bella." |
| Rejected | not rendered | secondary ("Request changes" reopens it) | not rendered | `Lock` "Rejected items reopen only through Request changes." |
| Waiting for agent | primary (allowed by the rules) | not rendered (one open request at a time) | danger | `Bot` "Queued for Business Strategist. Run it in the Revision section above." |

Rules:
- **Approve** is the only `btn-primary` in the Queue section while the dock shows its buttons. When a note form is open it replaces the button row, and its submit becomes the one primary. Label "Approve / 核准" + `Check` icon + `kbd` `a` (the `kbd` is `aria-hidden`; the button has `aria-keyshortcuts="a"`).
- **Reject** sits after a divider at the far end, so a slip from Approve cannot land on it. It is never primary and never adjacent to Approve.
- A disabled button always has a visible reason on line 2. There are no `title`-only explanations.
- **A0 (not signed in):** all three buttons are rendered **disabled**. Line 2 becomes `LogIn` "Sign in to decide." + a `btn-link` "Sign in" that opens the sign-in dialog. This is the one state where disabled write controls show, because they become usable after one step (research A0).

### 6.2 Reject and Request changes: inline note form

The form opens **inside the dock** and replaces its button row; the dock grows upward (max 50 % of the pane height). It does not open a dialog, so the item stays visible while the analyst writes.

```
├──────────────────────────────────────────────────────────────────────────────────────┤
│ Request changes for REC-005                                                            │
│ ⚠ This clears 1 sign-off (Peter) and returns the card to draft.                        │  notice, only when sign-offs exist
│ Note for Business Strategist (required)                                                │
│ ┌────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ The goal lacks a baseline figure; cite FIG-… or say none exists.                    │ │  textarea, 3 rows, autofocus
│ └────────────────────────────────────────────────────────────────────────────────────┘ │
│ [Clear sign-off and request changes  ⌘↵]  [Cancel  Esc]                                 │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

- Title `text-meta font-semibold`. The field label names the receiving agent (research M5). Reject's label is "Reason for rejecting (required) / 退回理由（必填）".
- **Clearing sign-offs (M4, P11):** when the item has any sign-off, a `notice` (warn) states exactly whose sign-offs are cleared, and the submit label changes to "Clear sign-off and request changes" / "清除簽核並要求修改" (plural: "Clear 2 sign-offs and…"). Opening the form is step one; the explicitly labelled submit is step two. No extra dialog.
- Submit: `btn-primary btn-sm` for Request changes; `btn-danger btn-sm` for Reject ("Reject REC-005"). Disabled while the note is empty, with line "Write a note to continue." (G2 pattern).
- `⌘/Ctrl + Enter` submits; `Esc` cancels. **The draft note is kept per item** in memory: reopening the form restores it. It is also kept if the server drops (submit disabled, line "Server not reachable. Your note is kept.") and if the PIN is rejected (G8).
- Busy: the submit shows `Loader2` + "Sending…", the form is `aria-busy`, and Cancel is disabled until the server answers.
- Error: an `alert` inside the form, in the UI language (mapped server errors, M11), with a `disclosure` "Technical detail" holding the raw message. Focus moves to the alert's first line (`tabindex="-1"`).

### 6.3 After a decision

1. The row updates in place for 120 ms (`--dur-fast`): the pips fill and the state text changes. Then it leaves its group (height collapses over 120 ms). Under reduced motion it leaves instantly.
2. **Selection and focus advance** to the next item in the same group, or to the first item of the next non-empty group when the group is empty. The listbox keeps DOM focus. If the decision came from the dock, focus returns to the listbox (AC4).
3. The polite live region says: "Approved REC-005, 2 of 2. Next: Meta platform verdict." / "已核准 REC-005（2／2）。下一項：Meta 平台評等。"
4. A toast is **not** used for decisions (the live region and the row change are enough). There is no undo: the server has none. Approve is reversible through Request changes, which is why Approve needs no confirmation.

### 6.4 Request changes → Run now → re-review, in place (AC5)

After Request changes succeeds, the item moves to **Waiting for agent**, stays selected, and the inspector's **Revision** section shows the job card:

```
│ Revision                                                                                │
│ ┌──────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ ◷ Queued · Business Strategist · job 7f3a                              [▶ Run now]   │ │
│ │ Adam asked: The goal lacks a baseline figure; cite FIG-… or say none exists.          │ │
│ │ Nothing runs by itself. Run now starts the agent; it may take up to 20 minutes.       │ │
│ └──────────────────────────────────────────────────────────────────────────────────────┘ │
```

| Job state | Card top line | Action area | Notes |
|---|---|---|---|
| Queued | `Clock` "Queued" | `btn-secondary btn-sm` "Run now / 立即執行" + `Play` | Disabled with a visible reason when another job runs ("One run at a time: REC-003 is running (04:12)") or when halted (§7.4) |
| Running | `LoaderCircle` "Running" (static under reduced motion) | `.rm-elapsed` `04:12 / 20:00` | `disclosure` "Live log" (closed by default) with a `pre.font-mono text-label` tail, max-height 200 px, `role="log" aria-live="off"` |
| Done, changed | `CircleCheck` in `--good-ink` "Revised" | `btn-secondary btn-sm` "Re-review now" (moves focus to the inspector title of the revised item; secondary, so Approve stays the one primary) | The item jumps to **Re-review (revised)**. Live region: "Business Strategist revised REC-005. It is back in the queue for re-review." |
| Done, no change | `CircleMinus` "No change proposed" | `btn-link` "Request changes again" | Item returns to its earlier group |
| Failed | `CircleX` in `--danger-ink` "Failed" | `btn-link` "Open in Runs" | The message in the UI language + "Technical detail" disclosure |
| Stopped: Pro limit | `OctagonX` in `--danger-ink` "Stopped: Pro limit" | none | Halted notice (§7.4) |

When Run now starts, focus would otherwise be lost (the button is replaced). It moves to the card's status line (`tabindex="-1"`).

---

## 7. States of the whole room

### 7.1 A0 · Connected, not signed in

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room │ ◉ Connected · not signed in │ [→ Sign in to review] │ Jobs  Idle · 0 queued          │ ? 中|EN ☀|☾ Main ↗ │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Queue (21) │ Runs (0) │ Inbox H2 (0) │ History                                            29 sign-offs outstanding │
├────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────┤
│ (queue as in A; no My work toggle) │ (inspector as in A)                                                            │
│                                    │ ────────────────────────────────────────────────────────────────────────────── │
│                                    │ [✓ Approve] [✎ Request changes]                                    │ [✕ Reject]│ disabled
│                                    │ → Sign in to decide.  Sign in                                                  │
└────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────┘
```

The Runs section shows its buttons disabled with the same "Sign in to run agents" line. The Inbox shows rows read-only with "Sign in to keep, drop or fix rows".

### 7.2 A1 · Local, server not reachable

The room drops to the read-only layout of state B, plus a recovery banner. **No write control is rendered** (M6, M7, AC6). If focus was on a control that disappears, it moves to the banner heading (§11.3).

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room │ ⊘ Server not reachable │                         Jobs  Not available                 │ ? 中|EN ☀|☾ Main ↗│
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Queue (21) │ Runs 🔒 │ Inbox H2 🔒 │ History                                            29 sign-offs outstanding │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊘ The review server is not answering. Start it in a terminal:   ┌───────────────────────┐ [⧉ Copy]  [↻ Retry now]   │ alert band
│   Checked 15:04:31 · next check in 8 s                          │ npm run review-mode   │                            │
│                                                                 └───────────────────────┘                            │
├────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────┤
│ (queue, read-only)                 │ (inspector, read-only footer instead of the dock)                              │
│                                    │ ────────────────────────────────────────────────────────────────────────────── │
│                                    │ 👁 Read-only until the review server answers. Your unsent note is kept.         │
└────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────┘
```

- Banner: `alert` styling stretched full width (`rounded-none border-x-0`), with **h2** "The review server is not answering" (`tabindex="-1"`). The command sits in a `tag-id`-styled `code` block with a Copy button (toast "Copied"), then `Retry now` (`btn-secondary btn-sm`, busy while probing).
- "Next check in 8 s" counts down as text, `aria-live="off"`. The probe cadence is **[03]**.
- Recovery: when the probe succeeds, the banner is removed, the room returns to A or A0, and the live region says "Review server connected." once. Any kept note form reopens with its text.

### 7.3 B · Published, read-only

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room │ 👁 Published · read-only │ Deciding needs the local review server on Peter's Mac. │ Jobs  On the local server │ …│
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Queue (21) │ Runs 🔒 │ Inbox H2 🔒 │ History                                            29 sign-offs outstanding │
├────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────┤
│ (queue: full, with filters; no     │ (inspector: full content, evidence opens the drawer)                           │
│  My work toggle)                   │ ────────────────────────────────────────────────────────────────────────────── │
│                                    │ 👁 Read-only. To decide, open the room on the local review server               │
│                                    │    (npm run review-mode on Peter's Mac).                                       │
└────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────┘
```

- The reviewer segment holds the plain line "Deciding needs the local review server on Peter's Mac." (`text-label text-console-ink`). Under 1280 px it shortens to "Local server needed" with an `Info` button that opens a small popover with the full sentence.
- Read-only footer: same height and position as the dock (`.rm-dock` with no buttons), `Eye` icon, `text-label text-ink-2`. It is a footnote, not a disabled control.
- **Runs** and **Inbox H2** sections render a centred `State kind="empty"` with `Lock` icon: "Agent runs are available on the local review server." / "代理執行僅在本機審閱伺服器上提供。" and "The H2 inbox is available on the local review server." / "H2收件匣僅在本機審閱伺服器上提供。", each with the command in a `code` block. Never "0" or "No jobs" (AC7).
- History: variant T or S per **[03]** (§9.4).

### 7.4 A2 · Halted (Pro limit)

Decisions keep working; agent runs stop.

- Console jobs segment: `OctagonX` + "Runs halted" in `--console-danger` text (the band's danger ink, 8.39 / 6.85:1).
- Wherever a run could start (Runs section top, every queued job card in the inspector), a `alert` replaces the Run buttons: "Agent runs stopped: the Claude Pro limit was reached. Restart the review server to run again. Decisions still work." / "代理執行已停止：已達Claude Pro使用上限。重新啟動審閱伺服器後才能再執行。仍可做出審閱決定。". The Run buttons are **not rendered** (they cannot become usable without a restart).
- The live region announces the halt once.

### 7.5 Room loading (first entry after unlock)

The console band renders immediately with "Checking server…". The queue and inspector show skeletons (§5.6). The room nav counts render as `.skel` bubbles (18 × 18 px). Total skeleton time is bounded by the data load; there are no staged entrance animations.

### 7.6 Sign-in dialog (A0 → A; switch reviewer)

A `dialog.palette`-based modal, `width:min(420px, calc(100vw - 24px))`, opened from the reviewer segment or any "Sign in" link.

```
┌──────────────────────────────────────────────┐
│ Sign in to review                         ✕  │
│ Who is reviewing?                            │
│ ( ) Peter  (•) Adam  ( ) Calista             │  radio group, segmented-style buttons, 2 rows at narrow widths
│ ( ) Bella  ( ) Helena                        │
│ Team PIN                                     │
│ [••••••          ] [👁]                      │
│ ⚠ That PIN was not accepted. Check it with   │  G8 error, tied to the field
│   the team and try again.                    │
│ Your name is attached to every decision you  │  muted help text
│ make in this browser session.                │
│ [Sign in]  [Cancel]                          │
└──────────────────────────────────────────────┘
```

- Initial focus: the selected name, or the first name if none is selected. Arrow keys move within the radio group. Enter on the PIN field submits.
- Busy: "Checking…" with `Loader2`. **[03]** decides whether the PIN is checked at sign-in. If it is not, the dialog drops the error state and the reviewer chip shows a quiet second line "PIN checked on first decision" (`text-micro text-console-muted`), and a later 401 surfaces in the dock (G8) with a "Sign in again" link while the note is kept.
- **Switch mode** (opened from the signed-in chip): the title is "Switch reviewer", the current name is preselected, the PIN field is empty, and a `btn-link` "Sign out" sits at the foot. After success the live region says "Now reviewing as Bella."

---

## 8. Keyboard map

Conventions follow `Shortcuts.jsx` and UX spec §4.5. Shortcuts never fire while typing in a field, while an input method is composing (`isComposing` / keyCode 229), with Ctrl/⌘/Alt held (except the listed chords), or while a dialog is open.

**WCAG 2.1.4 approach.** Single-letter keys in the room are of two kinds:
1. **Scoped keys** fire only while a specific widget has focus: the queue listbox, the Runs job list, the Inbox grid. 2.1.4 permits these ("active only on focus"). They are **on by default**, and the room's shortcut sheet has a switch "List keys: On / Off" (stored in this browser) for anyone who wants them off.
2. **Room-wide keys** (section switching) follow the app's existing **opt-in** switch `psd.singlekey` (off by default), exactly like `h p w v d` on the management pages.

This refines research S7. The decision letters are focus-scoped rather than modifier chords, because the obvious chords collide with the platform: Alt+letter types characters on macOS, Alt+Shift switches the keyboard layout on Windows, and Ctrl+Shift+A opens Chrome's tab search.

| Keys | Action | Scope | Kind |
|---|---|---|---|
| `⌘/Ctrl K` | Open the search palette | Room | Always on |
| `?` | Open the room shortcut sheet | Room | Always on |
| `Esc` | Close the top layer → cancel an open note form → clear the queue filter → return focus from the inspector to the selected row | Room | Always on |
| `1` `2` `3` `4` | Go to Queue / Runs / Inbox H2 / History | Room | Opt-in (`psd.singlekey`) |
| `/` | Focus the queue filter (in the room this replaces the global "open search"; `⌘K` still opens search) | Queue section | Always on |
| `↑ ↓` · `j k` | Previous / next item (selection follows focus; the inspector updates) | Queue listbox | Scoped |
| `Home End` · `PageUp PageDown` | First / last item · jump 10 | Queue listbox | Scoped |
| `[` `]` | Previous / next group | Queue listbox | Scoped |
| `Enter` | Move focus to the dock's first enabled action (Approve when available) | Queue listbox | Scoped |
| `a` | Approve the selected item | Queue listbox | Scoped |
| `c` | Open the Request changes form | Queue listbox | Scoped |
| `r` | Open the Reject form | Queue listbox | Scoped |
| `m` | Toggle My work | Queue listbox | Scoped |
| `⌘/Ctrl Enter` | Submit the open note form | Note form | Always on |
| `↑ ↓` · `j k`, `Enter` | Move through jobs, open the job's detail | Runs job list | Scoped |
| `↑ ↓` · `j k` | Previous / next row | Inbox grid | Scoped |
| `y` / `n` / `u` | Keep / Drop / clear the decision on the focused row | Inbox grid | Scoped |
| `x` | Select or deselect the focused row | Inbox grid | Scoped |
| `Shift Y` / `Shift N` | Keep / Drop all selected rows | Inbox grid | Scoped |
| `e` or `Enter` | Open the row editor (note and fixes); `Esc` closes it | Inbox grid | Scoped |
| `⌘/Ctrl S` | Save choices | Inbox section | Always on (prevents the browser's save dialog) |

**Deliberately without a shortcut:** Run now, fresh agent runs, script runs and Apply H2 rows. These are expensive or cannot be undone, so they are always a visible button press.

**AC4 path:** a row needing a second sign-off is focused → `a` → done (1 keystroke). With list keys off: `Enter` → `Enter` (2). Focus then lands on the next item needing action.

**Shortcut sheet** (the existing `ShortcutSheet` pattern, with a room variant): groups "Room", "Queue", "Runs", "Inbox H2". Two switches at the foot: "List keys" (default On) and "Single-key shortcuts" (shared with the management pages, default Off). Buttons with a shortcut show the `kbd` in `max-lg:hidden` and set `aria-keyshortcuts`.

---

## 9. Other sections

### 9.1 Runs section

```
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Fresh run                                                                                                           │
│ [▶ Evidence Analyst · tag new rows]  [▶ Research Synthesist · checks 4 verdicts, 4 outlets]  [▶ Business Strategist │
│  · checks 4 draft cards, 3 briefs]                One run at a time. Nothing starts by itself.                      │
├──────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────────┤
│ Jobs                                 │ job 7f3a · Business Strategist · revise REC-005                              │
│ ▶ Running · Strategist · REC-005     │ ◷ Running  ▬▬▬▭▭ 04:12 / 20:00                                               │
│   04:12                              │ Adam asked: The goal lacks a baseline figure…                                │
│ ◷ Queued · Synthesist · Google       │ ┌ Live log ──────────────────────────────────────────────────────────────┐   │
│ ✓ Done · Strategist · fresh run      │ │ job 7f3a · business-strategist · revise rec:REC-005                    │   │
│   3 min 12 s · changed REC-002, 004  │ │ …                                                                      │   │
│ ✕ Failed · Evidence Analyst          │ └────────────────────────────────────────────────────────────────────────┘   │
│                                      │ Changed: REC-002 → Review   REC-004 → Review                                 │
└──────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────────┘
```

- Fresh-run buttons are `btn-secondary btn-md`, with the agent name in `font-medium` and the scope ("checks 4 draft cards, 3 briefs", S5) in `text-label text-muted` on a second line. The button height grows to 48 px when the label wraps. The scope text is computed from the data **[03]**.
- Job list rows: the `.rm-qrow` grammar (52 px, two lines, listbox, selection = inset ink rule). Line 1: status icon + status label + agent short name + item (or "Fresh run"). Line 2: elapsed (running) or duration, and changed items.
- Detail: header h2 "job {id} · {agent} · {type} {item}". Status line with `.rm-elapsed`. Requester note in a `card-inset`. The log is a `pre` filling the remaining height (`role="log"`, `aria-live="off"`, `tabindex="0"` so it can scroll by keyboard, `aria-label` "Log for job 7f3a"). "Changed" lists item links that open the item in Queue (P15).
- Item ids always render as human titles with the id in mono after them ("REC-005 · Partner with LINE…"), never as bare `rec:REC-005` (P15).
- **Empty** (A): `State kind="empty"` "No jobs yet. Request changes on an item, or start a fresh run above." **Halted:** §7.4. **B / A1:** §7.3.

### 9.2 Inbox H2 section

```
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ (All 159)(Undecided 12)(Keep 33)(Drop 41)(Has fix 5) │ (Events 74)(Figures 85) │ 3 selected [Keep] [Drop]          │
│ Scripts: [Collect] [Load inbox] [Refresh list]   ⚠ Save or discard your 4 changes first: a script reloads the list.  │
│                                                       [Discard 4]  [■ Save choices (4)]   [▶ Apply… (Peter only)]    │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ☐ │ Date       │ Who                │ What                                          │ Decision        │ Note │ Fix   │
│ ☐ │ 2026-12-04 │ LINE · LINE Today  │ Launches election hub… · LINE newsroom · T1   │ [Keep][Drop]    │ —    │ —     │
│▌☑ │ 2026-12-03 │ Google             │ …                                             │ [Keep][Drop] ●  │ ✎    │ actor │ edited row
│ ▸ row editor (open): Note [________________]  Actor [Google ▾]  Signal [— ▾]  Relevance [— ▾]  Responds to [___]   │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **One tab stop for the grid** (`role="grid"`, roving focus by row; fixes P21). The focused row gets the 2 px inset focus ring. The decision cell is a two-button `segmented.sm` (`aria-pressed`): "Keep / 保留", "Drop / 剔除". Undecided shows both unpressed and a `—` muted label.
- Edited, unsaved rows: `.rm-changed` left rule (warn) + a 6 px warn dot after the decision, with `sr-only` "edited, not saved".
- Row editor: an inline expansion below the row (`bg-surface-2`, `card-inset` inside). Fix selects use translated labels and a placeholder of "— no change —" (fixes P22; no raw column names).
- **Unsaved-edit guard (M9, AC9):** while there are unsaved edits, the three script buttons are **disabled** and the warn line explains why. *Discard* (`btn-danger btn-sm`) and *Save choices (n)* (`btn-primary btn-sm`, the only primary here) sit at the right. With no edits, Save is not shown, and the scripts are enabled.
- Running script: the scripts row shows `.rm-elapsed`-style status "Collect · Running 00:42" in plain words (not `npm run …` jargon, P23), with the npm command as `text-micro text-muted` after it.
- **Apply (Peter only):** for other reviewers the button is not rendered and the line "Only Peter applies H2 rows." shows in its place. Clicking Apply opens:

```
┌───────────────────────────────────────────────────────────┐
│ Apply H2 decisions?                                    ✕  │
│ This writes to the published data and cannot be undone.  │
│ ┌──────────┬───────┬────────────────────────────────────┐ │
│ │ Kept     │  33   │ Added to public/data               │ │
│ │ Fixed    │   5   │ Added with your corrections        │ │
│ │ Dropped  │  41   │ Removed from staging               │ │
│ │ Undecided│  12   │ Stay in the inbox                  │ │
│ └──────────┴───────┴────────────────────────────────────┘ │
│ Signing as Peter.                                         │
│ [Cancel]                     [Apply 33 kept, drop 41]     │
└───────────────────────────────────────────────────────────┘
```
  `dialog.palette` base, `table.data` summary with `num` cells. **Initial focus on Cancel.** The confirm button is `btn-primary` with the explicit counts in its label (M10). Esc cancels.
- **Empty** (A): `State kind="empty"` "The inbox is empty. Collect and Load inbox bring in new rows." Saved: the live region says "Choices saved (4 rows)." once (P23).

### 9.3 Item deep links and the panel stack

Evidence ids open the **existing** right-hand drawer (`dialog.drawer`, panel stack) on top of the room. Its scrim covers the panes, focus is trapped inside, and Esc returns focus to the evidence id. The drawer keeps its management styling, which is intended: it is the shared evidence surface.

### 9.4 History section: two variants

**T · Timeline available** (A from the local log, or B if 03 publishes a cleaned log):

```
│ (All)(Approved)(Rejected)(Changes requested)(Revised)   Reviewer [All ▾]   [Filter by item…]                         │
│ ┌──────────────────┬──────────┬───────────────────────────────┬────────────────────┬────────────────────────────────┐ │
│ │ Time             │ Reviewer │ Item                          │ Decision           │ Note                           │ │
│ │ 2026-12-06 14:22 │ Peter    │ Card REC-009 · Expand…        │ ✓ Approved         │ —                              │ │
│ │ 2026-12-06 14:21 │ Peter    │ Platform Google               │ ✓ Approved         │ —                              │ │
│ │ 2026-12-11 15:02 │ Strategist│ Card REC-005                 │ ↻ Revised (job 7f3a)│ Adam asked: …                 │ │
│ └──────────────────┴──────────┴───────────────────────────────┴────────────────────┴────────────────────────────────┘ │
│ Source: decisions log. The log can miss entries; each item's own sign-offs are the record.                            │
```
`table.data` with sticky header, newest first, day separators as `th scope="rowgroup"` rows (`bg-surface-2`). Decision cells use icon + label (approved `Check` good, rejected `X` danger, change requested `MessageSquareWarning` warn, revised `RefreshCw` ink-2). Item cells are links into Queue. The footnote states the research §3 caveat plainly.

**S · Current sign-offs only** (B without a published log):

```
│ ℹ Current sign-offs, not a timeline. The full decisions log stays on the local review server.                        │
│ ┌───────────────────────────────┬──────────────────────┬────────────────┬────────────┬──────────────────────────────┐ │
│ │ Item                          │ Status               │ Signed by      │ Date       │ Rejection or change request  │ │
│ │ Platform Google               │ Approved · 1 of 2    │ Peter          │ 2026-12-06 │ —                            │ │
│ │ Week 2026-W45 brief           │ Draft · 0 of 2       │ —              │ —          │ —                            │ │
│ └───────────────────────────────┴──────────────────────┴────────────────┴────────────┴──────────────────────────────┘ │
```
The notice (`notice`-styled, but with the `Info` icon in `--ink-2` and `--surface-2` fill, since this is information, not a warning) always shows in S, so a reader never takes the table for a timeline (J8). The columns sort with the existing `th.sortable` pattern. The default sort is status (draft first), then item.

The inspector's **Sign-offs** section follows the same variant: T shows times, S shows dates and the foot line "Current sign-offs only".

---

## 10. Responsive behaviour

| Width | Frame | Queue section | Console band | Room nav |
|---|---|---|---|---|
| **≥1440** | Full layout | Queue 360 px; inspector fluid, body ≤920 px; `.rm-bi` side by side | All segments, full labels, meter shown | Tabs + full summary |
| **1280–1439** | Same | Queue 340 px | Full labels | Tabs + full summary |
| **1024–1279** | Same | Queue 320 px; `.rm-bi` side by side only if the inspector is ≥640 px wide (container query) | Short connection labels; job ticker drops the item name; the reviewer shows the name only ("Adam ▾") | Tabs + "29 sign-offs outstanding" only |
| **768–1023** (tablet) | Same | Queue 288 px; `.rm-bi` stacked (en, then zh); dock buttons may wrap to two rows; Reject keeps its divider and moves to the end of the second row | Room mark collapses to the 24 px tile + `sr-only` h1 text; jobs ticker shows "▶ 1" / "Halted" icon + short label; language, theme and the shortcut button move into a **Display** menu button (`⋯`, a small popover) | Tabs scroll horizontally (`.tabs` already has `overflow-x:auto`); the summary moves into the queue pane head as one line |
| **<768** (supported, not optimised) | `.rm-room` becomes a normal scrolling page; the band stays sticky | **Single pane:** the list fills the width; choosing an item replaces it with the inspector, with a "← Queue" back button in the inspector header. The dock is `position:sticky; bottom:0` at the bottom of the viewport | Connection icon + short label, reviewer pip only, `⋯` menu | Tabs scroll |

Touch targets: `@media (pointer: coarse)` raises dock buttons, chips, queue-head controls and band controls to a 40 px minimum height (44 px under 640 px, matching the app's existing rule). Queue rows are already ≥52 px.

Inbox grid under 1024 px: Date and Who merge into one column. Under 768 px: each row becomes a stacked block (what, then decision buttons full width), the grid keeps its keyboard model.

200 % zoom: at 1440 CSS px with 200 % zoom the layout matches the 768–1023 band. The panes never need horizontal scrolling, except the History and Inbox tables, which scroll inside their own focusable regions.

---

## 11. Accessibility and motion

### 11.1 Landmarks and names
- The console band is a `<header>` with `aria-label` "Control room status / 審閱控制室狀態". The room nav is a `<nav aria-label="Control room sections">`. The workspace is `<main id="main">`. The skip link "Skip to content" targets `#main`.
- Queue: `role="listbox"` with `aria-label` "Queue, {n} items" and `aria-activedescendant`. Groups: `role="group"` with `aria-labelledby` pointing to the `.rm-ghead`. Options carry the accessible name in §5.3.
- Dock: `role="group" aria-label="Decision for {item}"`. Line 2 is the `aria-describedby` target of any disabled button.
- Pips: `aria-hidden`, with the text alternative next to them.

### 11.2 Focus
- One ring everywhere: `2px solid var(--focus)`, offset 2 px. Inside the console band the class `surface-console` sets `outline-color: var(--console-ink)` (16.28 / 13.29:1). Add next to the existing `.surface-ink` rule:
  ```css
  .surface-console :focus-visible, .surface-console:focus-visible { outline-color: var(--console-ink); }
  ```
- Queue listbox: the listbox element itself takes DOM focus. Its own outline is suppressed only when it has an active descendant; the active row then shows the ring at `outline-offset:-2px` (inside the row, so pane edges never clip it). An empty listbox shows the ring on the list.
- Selection (inset 2 px ink rule) and focus (2 px ring) are different marks and can appear together.

### 11.3 Focus moves

| Event | Focus goes to |
|---|---|
| Unlock (no deep link) | Console h1 "Control room" (`tabindex="-1"`), then Tab enters the queue filter |
| Unlock with a deep link (G6) | The item is selected; focus goes to the inspector h2 |
| Section change (room nav) | That section's first pane h2 |
| Decision done | Queue listbox, active row = next needing action |
| Note form opens / closes | Textarea / the button that opened it (or the listbox if opened by key) |
| Run now pressed | The job card status line |
| A write control disappears (A1, halt, sign-out) | The banner h2 (A1), the halt alert (A2), or the reviewer segment (sign-out) |
| Dialog closes | The control that opened it |
| Evidence drawer closes | The evidence id that opened it |

### 11.4 Announcements
One polite live region for the whole room (`#room-live`, `sr-only`). Each message is set once; repeated identical messages are not re-announced, and pollers never write to it on an unchanged state (fixes P18).
- Connection changes ("Review server connected." / "Review server not reachable. The room is read-only.")
- Decisions (§6.3), job transitions (queued, running, revised, failed, halted), "Choices saved (n rows)", "Now reviewing as {name}".
- `role="alert"` only for the error of an action the user just took (inline in the form or dialog).
- Timers and logs: `aria-live="off"`.

### 11.5 Motion (`--dur-*` tokens; the UX spec §6 rules apply)

| What | Motion | Reduced motion |
|---|---|---|
| Row leaves its group after a decision | Opacity 1→0 and height collapse, 120 ms `--ease-standard` | Instant |
| Inspector content on selection change | Cross-fade 120 ms | Instant |
| Note form opening in the dock | Height reveal 200 ms `--ease-out` | Instant |
| Connection or job state change | None (instant) | None |
| `LoaderCircle` / `Loader2` | Rotation 0.8 s linear | Static icon, label carries the state |
| Elapsed meter | Width updates once a second, no transition | Same |
| Drawer, dialogs, toast | Existing system motion | Existing reduced-motion rules |

No ambient animation: no pulsing "live" dots and no shimmer skeletons (skeletons are static, as in the app).

### 11.6 Print
The room is `no-print`, apart from the History table, which prints as a plain table (the existing `@media print` rules handle tables).

---

## 12. Management pages after the move (quiet status tag)

Per the lead's decision, management surfaces (Transponder, action cards, Harbor brief, Port brief, Analytics V1/V2) lose `ReviewActions` / `ReviewList`. They may keep one **read-only** status tag where a sign-off status is useful to management:

- `Tag sm`: draft → `tag-draft` "Draft"; approved by one → `tag-warn` "Approved · second review pending" (the existing `approvedLabel`); approved by two → no tag (approved is the normal state, so it stays calm); rejected → shown only in Detail mode, as today.
- No link into the room from management pages. The room has its own nav entry (below), so management pages stay free of analyst controls.
- **Nav entry** (only when the gate key was set at build): a last sidebar group "Analysts / 分析團隊" with "Control room / 審閱控制室", lucide `RadioTower` 17 px, plus a `Lock` 12 px glyph while locked (`sr-only` "locked"). In the topnav (1024–1279) it shows as the last item. The existing dev-only "Review mode → Runs / Inbox" group is removed; those pages become room sections. Route mechanics are **[03]**.

---

## 13. Access-code gate screen

Full viewport on `--page`. A minimal console band at the top (room mark + language + theme + "Main page" link, no status segments) keeps the room's identity, so the gate is recognisably the room's door.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ Control room                                                                                ? 中|EN ☀|☾  Main ↗   │ console
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                                     │
│                               ┌──────────────────────────────────────────┐                                         │
│                               │ 🔒 Team area                              │  h1 text-section (20/600)               │
│                               │ Enter the access code to open the        │  text-meta text-ink-2                   │
│                               │ control room.                            │                                         │
│                               │ After unlocking: Card REC-003            │  only with a deep link (G6), muted      │
│                               │                                          │                                         │
│                               │ Access code                              │  field-label                            │
│                               │ [••••••••••              ] [👁]          │  input h-10, type=password              │
│                               │ ⚠ That code didn't match. Check it and   │  G1 error, text-danger, aria-describedby│
│                               │   try again.                             │                                         │
│                               │ [            Open            ]           │  btn-primary btn-lg btn-block           │
│                               └──────────────────────────────────────────┘                                         │
│                                      ← Back to the Main page                                                        │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Card: `.rm-gate` (400 px, 24 px padding, `shadow-pop`), vertically centred at 40 % of the viewport height. Icon `LockKeyhole` 20 px in `--ink-2`.
- Field: `.input` raised to h-10 (40 px) for this single field, `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, with a show/hide toggle (`btn-ghost btn-icon btn-sm`, `aria-pressed`, label "Show code / 顯示存取碼"). Autofocus on load.
- Copy is honest and claims nothing (research §6): there are no words such as "secure", "protected" or "encrypted".

| Case | What shows |
|---|---|
| Default | As above, without the error line |
| **G2** empty submit | Field error "Enter the access code. / 請輸入存取碼。"; no hashing; focus stays in the field |
| Checking | Button busy "Checking… / 檢查中…" (fixed short delay **[03]**), field read-only for that moment |
| **G1** wrong code | Field error "That code didn't match. Check it and try again. / 存取碼不符，請確認後再試一次。"; the field keeps focus with its text selected; `aria-invalid="true"`; the field border becomes `--danger-ink` (6.55 / 8.30:1, also a ≥3:1 boundary). No lockout copy, no shaking animation |
| **G3** `crypto.subtle` unavailable | The field and button are **not rendered** (the gate can never pass here). In their place an `alert`: "This browser can't run the check at this address. Open the site over https or on localhost. / 此瀏覽器無法在這個網址進行檢查。請改用 https 或 localhost 開啟。" Fails closed |
| **G4** `sessionStorage` blocked | Unlock proceeds. A dismissible `notice` at the top of the room workspace: "This browser isn't keeping the unlock. A reload will ask for the code again. / 此瀏覽器不會保留解鎖狀態，重新整理後需再次輸入存取碼。" |
| **G5** code rotated | The gate reappears with an info line above the field: "The access code has changed. Enter the new code. / 存取碼已更新，請輸入新的存取碼。" (`Info` icon, `text-meta text-ink-2`) |
| **G6** deep link while locked | The muted line "After unlocking: {item title}" (resolved title, or the raw id if it is unknown) |
| **G7** unlocked, server unreachable | Not a gate state: the room opens in A1 or B |
| Gate key unset at build | No gate, no nav entry; the route falls back to Harbor **[03]** |

Contrast on the gate: `--ink` on `--surface` 17.9 / 16.1, `--ink-2` 9.9 / 11.2, `--muted` on `--page` 5.31 / 7.59, danger text 6.55 / 8.30.

---

## 14. Text and length (zh / en)

Inter at 13 px averages about 6.9 px per Latin character; CJK glyphs at 13 px are 13 px wide. Allowed widths assume the 1024–1279 layout (the tightest full layout). Any label that can exceed its width wraps (buttons, chips) or truncates with the full text in its accessible name and in the inspector. The room never uses fixed-width labelled buttons. New strings use a `room` key prefix; the final key list belongs to the developer's i18n pass.

| Key (suggested) | en | zh | en ≈ px | zh ≈ px | Space and rule |
|---|---|---|---|---|---|
| `roomTitle` | Control room | 審閱控制室 | 96 (16 px) | 80 (16 px) | Fixed |
| `roomConnSigned` | Connected | 已連線 | 70 | 39 | — |
| `roomConnNoSign` | Connected · not signed in | 已連線・未登入 | 172 | 91 | Short form under 1280: "Not signed in" / "未登入" |
| `roomConnDown` | Server not reachable | 無法連上審閱伺服器 | 138 | 117 | Short: "Offline" / "離線" |
| `roomConnPublished` | Published · read-only | 已發布版・唯讀 | 145 | 91 | Short: "Read-only" / "唯讀" |
| `roomConnChecking` | Checking server… | 正在檢查伺服器… | 112 | 104 | Short: "Checking…" / "檢查中…" |
| `roomSignIn` | Sign in to review | 登入以審閱 | 118 | 65 | Band button |
| `roomReviewingAs` | Reviewing as {name} | 審閱人：{name} | 132 | 104 | Name only under 1280 |
| `roomReadOnlyLine` | Deciding needs the local review server on Peter's Mac. | 做出決定需要Peter電腦上的本機審閱伺服器。 | 372 | 250 | Short under 1280: "Local server needed" / "需本機伺服器" + info popover |
| `roomOutstanding` | {n} sign-offs outstanding | 尚缺 {n} 個簽核 | 172 | 98 | — |
| `roomNeedsAction` | Needs action | 待處理 | 83 | 39 | Chip |
| `roomGroupSecond` | Second sign-off | 待第二位簽核 | 104 | 78 | Chip and group header |
| `roomGroupFirst` | First review | 待首次審閱 | 83 | 65 | — |
| `roomGroupAgent` | Waiting for agent | 等待代理修改 | 118 | 78 | — |
| `roomGroupRevised` | Re-review (revised) | 修訂後重審 | 132 | 65 | — |
| `roomMyWork` | My work | 我的工作 | 55 | 52 | — |
| `roomOwnOutlet` | Own outlet | 自家媒體 | 70 | 52 | Tag sm |
| `roomNeedSignIn` | Sign in to decide. | 登入後才能決定。 | 124 | 104 | Dock line 2 |
| `roomMineLocked` | You signed this on {date}. A second member must approve. | 你已於{date}簽核，需由另一位成員核准。 | ~390 | ~260 | Dock line 2 wraps (2 lines allowed) |
| `roomRejectedLocked` | Rejected items reopen only through Request changes. | 已退回的項目只能透過「要求修改」重新開啟。 | ~350 | ~260 | Wraps |
| `roomClearsSignoffs` | This clears {n} sign-off ({names}) and returns the item to draft. | 這會清除 {n} 個簽核（{names}），項目將回到草稿。 | ~430 | ~300 | Notice wraps |
| `roomClearAndRequest` | Clear sign-off and request changes | 清除簽核並要求修改 | 236 | 117 | Button; wraps on tablet |
| `roomQueuedFor` | Queued for {agent} | 已排入{agent} | ~180 | ~110 | — |
| `roomRevisedBy` | Revised by {agent} · re-review | {agent}已修訂・請重審 | ~230 | ~150 | Row flag uses "Revised" / "已修訂" |
| `roomServerDown` | The review server is not answering. Start it in a terminal: | 審閱伺服器沒有回應。請在終端機執行： | ~410 | ~230 | Banner h2 + text |
| `roomHalted` | Agent runs stopped: the Claude Pro limit was reached. Restart the review server to run again. Decisions still work. | 代理執行已停止：已達Claude Pro使用上限。重新啟動審閱伺服器後才能再執行。仍可做出審閱決定。 | — | — | Alert, wraps |
| `roomRunsLocal` | Agent runs are available on the local review server. | 代理執行僅在本機審閱伺服器上提供。 | — | — | State box |
| `roomInboxLocal` | The H2 inbox is available on the local review server. | H2收件匣僅在本機審閱伺服器上提供。 | — | — | State box |
| `roomHistoryCurrent` | Current sign-offs, not a timeline. The full decisions log stays on the local review server. | 這是各項目目前的簽核狀態，不是時間軸。完整決策記錄保留在本機審閱伺服器。 | — | — | Notice |
| `roomQueueEmpty` | Nothing waiting. All {n} items have their sign-offs. | 沒有待辦項目。全部 {n} 個項目皆已完成簽核。 | — | — | Quiet state |
| `roomApplyTitle` | Apply H2 decisions? | 套用H2決定？ | — | — | Dialog |
| `roomApplyConfirm` | Apply {k} kept, drop {d} | 套用 {k} 筆保留、剔除 {d} 筆 | ~170 | ~170 | Button |
| `roomOnlyPeter` | Only Peter applies H2 rows. | 僅Peter可套用H2資料列。 | — | — | Line |
| `roomSaveFirst` | Save or discard your {n} changes first: a script reloads the list. | 請先儲存或捨棄 {n} 項變更：執行腳本會重新載入清單。 | — | — | Warn line |
| `gateTitle` | Team area | 團隊專區 | — | — | — |
| `gateIntro` | Enter the access code to open the control room. | 輸入存取碼以開啟審閱控制室。 | — | — | — |
| `gateField` / `gateOpen` | Access code / Open | 存取碼／開啟 | — | — | — |
| `gateWrong`, `gateEmpty`, `gateNoCrypto`, `gateNoStorage`, `gateRotated`, `gateAfter` | §13 | §13 | — | — | — |

Kind labels, job statuses (`job_*`), agent names (`agentEvidence` and so on), Approve / Reject / Request changes / Run now / Cancel reuse existing keys. Server error messages are mapped to keys (M11); the raw text appears only inside "Technical detail".

zh specifics: `lang="zh-Hant-TW"` on zh columns of `.rm-bi` and `lang="en"` on English columns (so `:lang()` leading applies per column). No letter-spacing, no uppercase. Mixed strings keep brand casing ("Peter", "LINE Today", "Claude Pro").

---

## 15. Acceptance checks this design makes testable

| AC | Where the design answers it |
|---|---|
| AC1 · 21 items, 29 sign-offs | Room nav count "Queue (21)", summary "29 sign-offs outstanding", chips Second 13 / First 8 (§4.2, §5.2) |
| AC2 · ETtoday decidable | ETtoday row in First review with the "Own outlet" tag; standard dock (§5.3) |
| AC3 · four facts at zero clicks | Console band segments 2–4 + room nav summary (§4.1–4.2) |
| AC4 · ≤3 keystrokes, focus advances | `a`, or `Enter Enter`; §6.3 focus rule |
| AC5 · loop without leaving | Revision section job card with Run now, live state, Re-review now (§6.4) |
| AC6 · A1 ≤10 s, no write control | A1 layout renders no write controls (§7.2); timing **[03]** |
| AC7 · B has no enabled write control | B renders no dock buttons, Runs/Inbox are lock states (§7.3) |
| AC8 · gate cases | §13 table |
| AC9 · edits survive scripts | Scripts disabled while dirty, with a visible reason (§9.2) |
| AC10 · zh/en, no raw columns | §14, row editor labels (§9.2) |
| AC11 · contrast, keyboard, motion | §2.4, §8, §11 |
| AC12 · no page change for evidence | Evidence opens the drawer over the room (§9.3) |

## 16. Open items for 03 and the Finish-Gate review

1. **Changed fields (M5).** `job.changed` holds item ids. Field-level `.rm-changed` marks need `applyRevision`'s field names stored on the job or on the record **[03]**. Without them the design falls back to the item-level "Revised" flag.
2. **PIN check at sign-in** (§7.6). The design covers both "checked at sign-in" and "checked on first decision".
3. **History variant in B** (§9.4). T if 03 publishes a cleaned log, S otherwise. Both are specified.
4. **Fresh-run scope counts** (S5, §9.1) need a computed count per agent **[03]**.
5. **Probe cadence** behind "next check in {s} s" and the AC6 timing **[03]**.
6. Finish-gate reviewer: please check the dark-theme band against the dark page in a real browser. The numbers pass (the band's text 13.29:1), but the band-to-page step is 1.32:1 and relies on the `--console-rule` edge and the lighter slate to read as a band.
