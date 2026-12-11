# ET Lighthouse: UX interaction spec (redesign)

Status: proposal for the redesign. Research and spec only; no app code has been changed.
Scope: every page in the dashboard frame: Harbor `#/harbor`, Port `#/watch`, Warehouse `#/analytics`, Video Overview `#/video`. The dev-only Runs and Inbox review pages are out of scope.
Companion: `docs/redesign/ui-design-spec.md` (UI Designer, visual components). It did not exist when this spec was written. Where the two specs overlap, this one owns behaviour (what happens, states, keyboard, screen reader, motion) and the UI spec owns appearance.

Method:
- Walked the live dev site (http://localhost:5173) in English, Summary mode, light theme, at a 1450 px wide viewport.
- Read `src/App.jsx`, `src/views/**`, `src/components/**`, `src/charts/**`, `src/lib/{model,tracking,i18n,evidence,visibility}.js(x)` and `src/styles.css`.
- Measured with in-page scripts: tab stops per page, skip link, `role="img"` regions that contain focusable children, and live regions.

Limits: this is an expert walkthrough and code review. No participants were tested. Friction rated "observed" was seen on the live site or in the code. Friction rated "inferred" is a hypothesis to check with two or three newsroom strategy staff before building (see §8).

Hard rules this spec keeps throughout:
1. No invented data or numbers. Every count, badge and preview is computed from the records already loaded (`events`, `verdicts`, `outlets`, `recommendations`, `watch_briefs`, `figures`, `manifest`).
2. The dashboard never decides. Ratings, verdicts, chosen responses and action cards are made by people. Copy separates **"Suggested by the response rules"** (§5.3, not yet assessed) from **"Chosen in the 2026-Wnn brief"** (a person decided). No interaction lets a reader change a rating, verdict or response, and none suggests that the tool would.
3. Marks (read, followed up, "since your last visit") stay **in this browser only** and are labelled that way wherever they appear, including toasts and printouts.
4. WCAG 2.2 AA, full keyboard access, `prefers-reduced-motion`, and en / zh-TW parity for every new string.

---

## 1. Users and core tasks

Users: ETtoday newsroom strategy and management staff. They visit about once a week, usually just after a weekly run, mostly on desktop, sometimes on a laptop in a meeting. They are domain experts but not dashboard power users. They need to brief others, so they share and print.

| # | Task (user's words) | Where it is answered today | Friction today | Evidence |
|---|---|---|---|---|
| T1 | "What changed since I last looked?" | Harbor Watch Tower "New" tags and "{n} new"; Port week headline; Port "Verdict status / Rating changes" | (a) "New" exists only in the Watch Tower; rating changes, new action cards and new briefs are never marked new. (b) `tracking.js` stamps `lastVisit = today` on every page load, so a second load on the same day erases every "New" tag, which looks like data vanished. (c) The KPI strip (32 / 14 / 4 / 3/4) is not clickable and does not say what changed. (d) Rating changes appear only on Port, not next to the Harbor platform cards. | Observed (code and live) |
| T2 | "Which moves need a response from us?" | Watch Tower filters (signal, High relevance, All/Chosen/Suggested, Hide read) | (a) "Needs a response" (high relevance, no chosen response, not yet read) takes three separate filter clicks, and "Chosen / Suggested" is jargon. (b) Filters and platform focus are lost on navigation and reload, and cannot be shared as a link. (c) The Watch Tower has its own inner scroll box inside a scrolling page (scroll trap; the last moves are easy to miss). (d) Each move has 3–4 buttons, so Harbor has about 150 tab stops and no skip link. | Observed |
| T3 | "Why is Meta rated this way?" | Transponder card (ratings, reason clamped to four lines, evidence IDs); V1 grid; "How the verdict works" | (a) A platform's logo and name does different things in different places: on the Transponder a click narrows the page to that platform; in V1, rows, chips and tags it does nothing. (b) No single place shows a platform's ratings, reason, evidence, recent moves and cards together. (c) Who rated it and when is shown only partly (Detail mode). (d) The previous position is shown only as a ghost chip in V1. | Observed |
| T4 | "What should my team do next?" | Radio Satellite (Now / Next / Later tabs), action cards on Port | (a) Action cards on Port and in the move drawer are not links to their home; Port cards have no "Followed up" control. (b) You cannot see "what I haven't followed up yet". (c) There is no way to copy a card's link or text to send to an owner. | Observed |
| T5 | "How do the rivals compare?" | V2 competitor matrix and rival profile table; V3 timeline lanes | (a) The rival names in V2 do not link to their moves. (b) In V3, clicking a dot only fills the strip under the chart; it never opens the move, its responses or its cards. (c) The 12-month default squeezes almost every dot into the last quarter, so lag labels overlap ("53d 68d"). (d) The V3 dots are 40+ separate tab stops inside a `role="img"`, so screen readers hide them. | Observed |
| T6 | "Brief my boss on this week" | Port `#/watch/2026-W48` (deep link exists) | (a) No print stylesheet (`@media print` is missing): the sidebar, toolbar and clamped text print as on screen. (b) No "copy link" or "copy as text" for a week, a move or a card. (c) Draft and approved status must survive printing. | Observed |
| T7 | "Is this sourced? Show me." | Evidence IDs open the evidence dialog; drawer shows source and tier | Mostly works. Friction: (a) an evidence ID inside the move drawer opens a second modal on top of the first, and two Esc presses are needed; (b) there is no preview, so checking five IDs takes ten clicks; (c) the dialog's "Open in Harbor" leaves the current page. | Observed |
| T8 | "Find that Google AI Mode move from last month" | Scroll and filter only | No search. Moves exist in en and zh; a reader may remember either. | Inferred |

Secondary findings for the UI Designer (content and IA, not behaviour):
- Port headings "Ships" and "Containers" have no plain-language label. Harbor pairs each themed name with a plain eyebrow ("Recent moves / Watch Tower"); Port should do the same ("Moves this week / Ships", "All weeks / Containers").
- zh `marksLocal` is missing the sentence "They are not approvals." Fix: `你的標記（已讀、已跟進）只儲存在此瀏覽器，並非核可。`
- C3 "YouTube subscribers by outlet" currently has a single date, so the line chart shows one column of dots. With fewer than two periods, show it as a bar or table and keep the chart for when a second period exists (empty-state rule, §4.8).

---

## 2. The interaction grammar (one gesture, one result, everywhere)

This is the core of the redesign. Every page and component follows the same table. When a component cannot follow it, the component changes, not the rule.

### 2.1 Object types and what "activating" them does

| Object (as it appears) | Activate (click, tap, Enter) | Hover or keyboard focus (pointer: 400 ms delay; focus: no preview, see §4.4) | Secondary actions | Never |
|---|---|---|---|---|
| **Actor**: logo + name as a label (chip, card title, table cell, timeline lane label, V1/V2/V4 node) | Opens the **Actor panel** (§3.2) for that actor, in the drawer | Preview card: verdict or monitoring category, the two ratings with rated date, "Rated by people · not set by this tool" | In the Actor panel: "Show only {actor} on Harbor" | Does not quietly filter the page. Narrowing is always an explicit, labelled control. |
| **Move**: a move's summary or title line in any list (Watch Tower, Port Ships, drawer "Related moves", timeline dot, evidence panel for an `EV-` record) | Opens the **Move panel** (today's Move drawer, made global) | Timeline dots only: the existing detail strip, plus the response curve highlighted | "Mark as read (only you)", "Copy link" | Never a dead end: every move rendered anywhere can be opened. |
| **Evidence ID**: `EV-…` or `FIG-…` | Opens the **Evidence panel**. If a panel is already open, it opens inside that panel (stacked, §3.1) | Preview card: actor or subject, date or period, first line of the summary or the value, source name and tier, "Unverified" flag if any | "Copy ID", "Open source" (external link) | Never a second modal on top of a modal |
| **Action card** (full or compact, anywhere) | Its action sentence is a link that opens the **Card panel** (the full card, its cited moves and evidence, the "Followed up (only you)" toggle) | None: cards are already the detail | "Followed up (only you)", "Copy link", "Copy as text" | The card is never a click target as a whole (it holds links and IDs) |
| **Week ID** (`2026-W48`) anywhere | Navigates to Port for that week | None | "Copy link" on Port | |
| **Dates** (event date, rated date, as-of) | **Not interactive.** Dates are plain text everywhere | None | | Dates are never links: a date that sometimes opens a move and sometimes nothing breaks the grammar |
| **Tags**: signal, action type, relevance, priority, horizon, draft status | **Not interactive** | Native `title` only where meaning is not obvious (for example "Suggested" response chip: "Suggested by the response rules; not yet assessed by the team") | | Tags are not filters. Filters live only in toolbars (keeps tab stops down, avoids accidental filtering) |
| **Verdict badge / rating bars** | Not interactive on their own. Inside an Actor chip or card, the surrounding Actor link applies | Rating bars carry their text value already ("Moderate"); no preview | | Never editable, never a slider, never a "what-if" |
| **Filter control** (toolbar chip, segmented button) | Toggles that filter; updates the URL (§4.2) and the live result count | None | "Reset filters" appears when any filter is on | Never applied by clicking content |
| **KPI tile** | Applies the matching Watch Tower filter and moves focus to the list (§4.9) | None | | Never animated, never a count-up |

### 2.2 Gesture rules
- **Single click / tap / Enter** = the primary action in the table. **Space** = the same for `role="button"` elements, as native buttons do.
- **No double-click and no long-press anywhere.** No right-click menus. No drag (no item can be reordered or re-rated).
- **Cmd/Ctrl-click or middle-click** on anything that opens a panel opens that panel's URL in a new tab. This works because panels are real links (§3.1).
- **Hover never does anything that click does not.** Hover only previews. Touch devices get no previews; a tap does the primary action.
- **Esc** closes the topmost layer only: a preview card first, then the palette, then the whole panel stack.
- **Browser Back** steps back one panel level, then closes the panel. It never leaves the page while a panel is open.

### 2.3 Wording grammar (decided by people, never by the tool)
| Situation | en | zh-TW |
|---|---|---|
| Response picked in a brief | Chosen in the {week} brief | 已於 {week} 週報選定 |
| Response from §5.3 rules | Suggested by the response rules · not yet assessed | 依回應規則建議 · 尚未評估 |
| Rating / verdict | Rated by people on {date} | 由團隊於 {date} 評定 |
| Draft record | Draft · not yet reviewed | 草稿 · 尚未審核 |
| Any personal mark | (only you · this browser) | （僅你 · 此瀏覽器） |

Forbidden phrasing in any new UI: "Lighthouse recommends", "AI suggests", "score", "auto-rated", "predicted".

---

## 3. Panels: one overlay system for move, actor, card and evidence

### 3.1 Global panel stack (Must · L)
**Task:** T3, T4, T5, T7. One way to go deeper from anywhere, without losing your place.

**Behaviour**
- One right-side drawer (today's `.drawer` native `<dialog>`, which already gives focus trapping, Esc and the backdrop) hosts four panel kinds: `move`, `actor`, `card`, `evidence`.
- **It works on every page.** Today only Harbor can open the Move drawer. The drawer moves up to `Shell`, next to `EvidenceProvider`, which it replaces and extends.
- **URL:** a query part on the hash, so every page keeps its own path: `#/watch/2026-W48?open=move:EV-20261124-001`. A stack is comma-separated: `?open=move:EV-…,evidence:FIG-0001`. The old `#/harbor/move-EV-…` and `#/harbor/rec-…` links keep working (they redirect to the new form, `replace`).
- **Stacking:** activating an object inside a panel pushes a new level, pushes a history entry, and replaces the panel content (there is never a second modal). The panel header shows a breadcrumb, for example `Move 2026-11-24 › Card REC-012 › FIG-0001`. Each crumb is a button that returns to that level. At most 4 levels; going deeper replaces the oldest.
- **Previous / Next** (Move panel only, as today) steps through the list the panel was opened from: Watch Tower filtered list, Port week list or timeline order. If opened from elsewhere (palette, evidence), Previous/Next is hidden, not disabled.
- **Close:** X button, Esc, or a backdrop click closes the whole stack, restores the URL without `open=` (`replace` if the panel was reached by a pasted link, `history.back()` if it was pushed), and returns focus to the element that opened the first level.

**States:** loading is not needed (data is in memory). **Not found:** "{id} is not in the verified data." with a "Close" button. **Rejected record in Summary mode:** show the panel with "Rejected · hidden in Summary" and a "Show in Detail mode" button. Rejected records are never silently not found.

**Keyboard and screen reader**
- On open, focus goes to the panel heading (`tabindex="-1"`), not to the X, so the screen reader reads the title first.
- `aria-labelledby` points to the current level's heading. On a level change, focus moves to the new heading and a polite live region announces "{kind}: {title}" (en/zh).
- Shortcuts inside the panel: `j` / `k` (and the existing ◀ ▶ buttons) for Previous/Next; `Alt+←` or Backspace (when not in a field) for breadcrumb back.

**Motion:** the drawer slides in from the right with the `--dur-slow` and `--ease-out` tokens (§6). Level changes inside it cross-fade content over `--dur-fast`; the drawer does not slide again. Reduced motion: no slide, opacity only over 100 ms.

### 3.2 Actor panel (Must · M)
**Task:** T3 "why is Meta rated this way", T5 "rivals".
**Content (all from existing records):**
- Platform: current verdict badge, meaning line (`vm_*`), the two ratings with "Rated by people on {date}", draft or approved status, full reason (no clamp) with linked evidence IDs, previous verdict and ratings if different ("Changed from Both on 2026-11-02"), and a mini history list of earlier verdict records from `verdicts.json` (date · verdict · ratings). The schema allows several dated records per platform, but today each platform has one, so the list shows only when an earlier record exists. It is never padded. The last 5 moves involving the actor open as Move levels, then "See all {n} on Harbor", which applies the URL filter `?actor=Meta`. Action cards for this player or "all" go below that.
- Rival outlet: monitoring category, market commonality, resource similarity, response likelihood (rated date and status), profile rows from V2, last 5 moves, and cards.
- Government, Other, reference outlets: name, moves, cards only (no ratings, and none are invented).
- Footer button: **"Show only {actor} on Harbor"** (replaces today's click-the-Transponder-card focus).

The Transponder card keeps a visible, labelled toggle button **"Focus Harbor on {actor}"** (`aria-pressed`), so the old "focus" behaviour stays one click away and is honest about what it does. Clicking the card's name opens the Actor panel, as everywhere else.

---

## 4. Patterns

Each pattern lists: task · behaviour (trigger → feedback → states) · keyboard / screen reader · reduced motion · where it applies · priority · effort.

### 4.1 Skip link, landmarks, tab-stop diet (Must · M)
- **Task:** all; T2(d).
- **Behaviour:**
  1. Add a "Skip to content" link as the first focusable element, visible on focus, targeting `#main`.
  2. Add `aria-label`s to the regions on Harbor: "Recent moves", "What to do next", "Platform verdicts".
  3. Per Watch Tower move, drop from 3–4 tab stops to 2: the summary line becomes the Move link (it replaces the separate "Details" button), plus "Mark as read (only you)". "Action cards ({n})" moves into the Move panel and shows as a count in the row (text, not a button).
  4. Target: under 70 tab stops on Harbor with the default filters (about 150 today).
- **Screen reader:** each move row is an `<article aria-labelledby>` inside a `<ul>`, so list navigation works. The row's accessible name is "{date}, {actor} → {target}: {summary}".
- **Where:** Harbor, Port Ships list (same row component), drawer related-moves list.

### 4.2 Filter and focus state in the URL (Must · M)
- **Task:** T2(b), T6. Bring back a view, share "the moves that need a response" with a colleague.
- **Behaviour:**
  - The Harbor state is encoded in the hash query: `#/harbor?actor=Meta&signal=competition,both&rel=high&resp=suggested&hide=read`. Each filter click updates it with `history.replaceState` (filter clicks do not flood Back).
  - Arriving with parameters applies them. Arriving without parameters shows the defaults. **No silent restore from localStorage**: weekly users who come back to a narrowed list without noticing would conclude moves are missing.
  - An **active-filter summary** sits above the list whenever any filter is on: "Showing 6 of 32 moves · Competition, Both · High relevance · Meta ✕ · Reset filters". Each token is a remove button ("Remove filter: High relevance").
  - Unknown or invalid parameter values are dropped, and a dismissible inline note appears: "Some filters in this link are no longer available and were ignored."
- **Screen reader:** the count ("6 of 32 moves") is in the existing polite live region. It is announced once per change, debounced by 300 ms.
- **Also in the URL:** Port week (already), V3 range (`?range=90d|12m|all`), V1–C3 table/chart toggle (`?view=table`), Radio Satellite tab (`?h=next`).

### 4.3 "Since your last visit" (Must · M)
- **Task:** T1.
- **Data model fix (browser-local):** store `{ lastDay, previousDay, seenRecIds }` in `psd.tracking.v1`. On load: if `today ≠ lastDay`, set `previousDay = lastDay` and `lastDay = today`. "New" means `checked_date (or event_date) > previousDay`. Same-day reloads keep the tags stable; the comparison moves only on a new calendar day. Keep existing keys and add fields, so current marks survive.
- **Behaviour:** a compact **Since-last-visit bar** at the top of Harbor, above the KPI strip, only when `previousDay` exists and at least one count is above zero:
  "Since your last visit on 2026-12-01 (this browser): **5 new moves** · **1 rating change** · **2 new action cards** · **1 new weekly brief**". Each count is a link: moves → `?new=1` filter; rating change → opens that Actor panel; cards → Radio Satellite with the new ones marked; brief → Port week.
  Moves, ratings and briefs are counted from data dates (`checked_date` or `event_date`, `rated_date`, `brief.run_date`) compared with `previousDay`. Action cards have no date field, so "new card" means a `rec_id` this browser had not seen on a previous day: store `seenRecIds` with the visit stamp and compare. Nothing is estimated. If a count cannot be computed (first visit, storage blocked), that item is left out, not shown as 0.
- **"New" tag everywhere it applies:** Watch Tower rows (exists), Transponder cards ("Updated" when `rated_date > previousDay`), action cards, Port archive rows.
- **Dismiss:** "Mark all as caught up" sets `previousDay = today` and shows an Undo toast (§4.6). A per-visit ✕ hides the bar for this page load only.
- **First visit:** no bar. One line under the KPI strip instead: "From your next visit, new moves are marked here (kept in this browser only)."
- **Screen reader:** the bar is a `<section aria-label="Since your last visit">`, not a live region (it is present at load; announcing it would interrupt).

### 4.4 Hover and focus previews (Should · M)
- **Task:** T3, T7: check a source or a rating without leaving the list.
- **Applies to:** evidence IDs, Actor labels (outside the Actor panel itself), the "Suggested" response chip.
- **Trigger:** pointer hover for 400 ms (cancel if the pointer leaves first). Keyboard: **no preview on plain focus** (it would fire on every Tab and bury screen-reader output); instead, **Shift+Space or the `i` key** on a focused trigger opens the preview. A one-time hint in the shortcut sheet explains this.
- **WCAG 1.4.13:** the preview is **dismissible** (Esc closes it without moving focus), **hoverable** (the pointer can move into it; a 150 ms grace period on leaving), and **persistent** (it stays until the pointer leaves both trigger and card, or Esc).
- **Content:** read-only and short (max 4 lines), no buttons except "Open" (= the primary action). No nested previews.
- **Screen reader:** the trigger gets `aria-describedby` pointing to the preview while it is open. The preview is `role="tooltip"` when it holds no interactive content; with "Open" it is a non-modal `role="dialog"` with a label.
- **Touch:** none. A tap opens the panel.
- **Motion:** fade + 4 px rise over `--dur-base`; reduced motion: fade only, 80 ms.
- **Package:** `@floating-ui/react` for placement, flip and shift near edges (see §7).

### 4.5 Keyboard shortcuts and shortcut sheet (Should · S/M)
- **Task:** weekly scanning speed for frequent users; T2.
- **Map:**

| Keys | Action | Scope |
|---|---|---|
| `Ctrl/⌘ K`, or `/` | Open the search palette (§4.7) | Global |
| `?` | Open the shortcut sheet | Global |
| `g` then `h` / `p` / `w` / `v` | Go to Harbor / Port / Warehouse / Video | Global |
| `j` / `k` | Next / previous move (list focus moves; in a panel: Previous/Next) | Move lists, Move panel |
| `o` or Enter | Open the focused move | Move lists |
| `x` | Toggle "Mark as read (only you)" on the focused or open move | Move lists, Move panel |
| `[` / `]` | Older / newer week | Port |
| `Esc` | Close top layer | Global |

- **Safety (WCAG 2.1.4):** single-character shortcuts never fire while focus is in a text input, select, textarea or `contenteditable`, or while a modifier other than Shift is held. The shortcut sheet has a switch **"Single-key shortcuts: On/Off"** (stored in this browser). `Ctrl/⌘ K` and `Esc` always work.
- **Discoverability:** the palette lists shortcuts next to the commands. Buttons with a shortcut show it in their `title` ("Mark as read (only you) · X") and use `aria-keyshortcuts`.
- **Screen reader:** shortcuts do not replace any control; every action still has a button.
- **zh-TW note:** while a Chinese input method is composing (`event.isComposing`), shortcuts must not fire.

### 4.6 Toasts and Undo for marks (Must · S)
- **Task:** recover from "Mark all as read", "Clear my marks" and "Mark all as caught up". These are bulk changes with no confirmation today; "Clear my marks" wipes everything at once.
- **When to toast:** bulk or destructive mark actions, "Link copied", "Text copied". **Not** for single toggles: their button state changes in place and `aria-pressed` announces it.
- **Behaviour:** one toast region, bottom-left, above content and outside the drawer. One toast at a time; a new one replaces the old. Text example: "Marked 12 moves as read (only you, this browser). **Undo**". Stays 8 s; **the timer pauses while the pointer is over the toast or focus is inside it**; ✕ to dismiss. Undo restores the exact previous mark state (snapshot) and confirms with "Restored."
- **"Clear my marks"** keeps working in one click (no confirmation dialog). The Undo toast is the safety net, with a 12 s timeout for this action.
- **Screen reader:** a permanent `<div role="status" aria-live="polite" aria-atomic="true">` in `Shell`, so it exists before content is injected. Focus is never moved to the toast. `Alt+Z` (shown in the toast) triggers the last Undo while the toast is visible.
- **Motion:** slide 8 px + fade over `--dur-base`; reduced motion: fade only.

### 4.7 Search and command palette (Should · M)
- **Task:** T8 find a move; T3/T5 jump to an actor; fast navigation.
- **Trigger:** `Ctrl/⌘ K`, `/`, or a visible search button in the toolbar labelled "Search" (with the shortcut shown).
- **Groups (in order):** Actors (opens Actor panel) · Moves (summary, en and zh both searched regardless of UI language; shows date, actor and signal) · Action cards (action sentence) · Weekly briefs (week and headline) · Evidence (exact match on `EV-…` / `FIG-…`, a prefix is enough) · Pages and sections · Commands: language, theme, Summary/Detail, reset Harbor filters, open shortcut sheet.
- **Matching:** case- and width-insensitive substring match on normalised text (NFKC, lowercase; full-width and half-width folded), ranked: ID exact > title prefix > word prefix > substring. The data set is small (hundreds of records), so no fuzzy-search library is needed. Searching 中文 works by substring; no segmentation is needed.
- **Empty query:** shows "Recent" (the last 5 objects opened, this browser only) and Pages.
- **No results:** "No match for '{q}'. Try an actor name, an ID such as EV-20261124-001, or a week such as 2026-W48."
- **Keyboard / screen reader:** modal `<dialog>` holding the ARIA 1.2 combobox pattern (`input role="combobox" aria-expanded aria-controls aria-activedescendant` + `role="listbox"` with group labels). ↑/↓ move, Enter opens, Esc closes and returns focus. A polite status announces the result count ("8 results").
- **Never:** results are not ranked by "importance", so there is no implied judgment.

### 4.8 Uniform states: loading, empty, filtered-empty, error, quiet (Must · S/M)
One `<State kind>` component used everywhere, replacing the scattered `.state`, `FileError`, `quiet-state` and "Awaiting data" variants.

| Kind | When | Content | Action |
|---|---|---|---|
| `loading` | First load before data (today a full-page "Loading data…") | Layout skeleton of the page's panels, **static** (no shimmer) + visually hidden "Loading data…" in `role="status"` | none |
| `error` | A file failed (`errors.*`) | "Could not load {file}. This panel stays empty until the file is fixed." + time of attempt | **Retry** (calls `reload`) |
| `empty` | File loaded, no records | What is missing in plain words, for example "No verified figure for ETtoday's traffic mix yet." No guessing which card would fill the gap. | none |
| `filtered` | Filters hide everything | "No moves match these filters." + the active-filter tokens | **Reset filters** |
| `quiet` | A week with no moves (exists) | "A quiet week: no verified moves." | none |
| `insufficient` | Chart has fewer than two periods (C3 now) | Shows the table instead of the chart, with "Chart appears once there are two periods." | Table / Chart toggle disabled for the chart side, with the reason in its `title` |

Screen reader: `error` uses `role="alert"` only when it appears after an action (Retry failed); at load it is plain text, so a broken file does not shout over the page.

### 4.9 KPI tiles as entry points (Should · S)
- **Task:** T1/T2: "14 high-relevance moves, show me".
- Tiles become links: "Moves in the last 90 days" → reset filters; "High-relevance moves" → `?rel=high`; "Action cards awaiting review" → Radio Satellite review list (only when review mode is on; otherwise plain text); "Platforms rated" → Transponder. Activating one applies the filter, scrolls to the panel and moves focus to the panel heading.
- The number **is the same computation** the filter uses (no second source of truth). Tiles are never animated.

### 4.10 Watch Tower: no nested scroll (Should · S)
- **Task:** T2(c).
- Remove the inner scroll box. Show the first 10 moves of the current filter, then a button "Show {n} more" that reveals the rest in place. Focus moves to the first newly shown row, and a polite status says "{n} more moves shown". The reveal state is not stored. With `?new=1` or any filter on, show all matches (the list is already short).

### 4.11 Charts (Should · S/M unless noted)
- **V3 action-response timeline** (Should · M)
  - Click, Enter or Space on a dot **opens the Move panel**. Hover or focus updates the detail strip (existing) and highlights the dot's response curve and its partner dot.
  - **Range presets:** "Last 90 days" (new; matches the Watch Tower), "Last 12 months", "Since Jan 2025". Default 90 days on first view. Stored in the URL (§4.2).
  - **Roving tabindex:** the plot is one tab stop (`role="group"` with `aria-label="Action-response timeline, {n} moves. Use arrow keys."` and `aria-roledescription="timeline"`). ←/→ move along time within a lane, ↑/↓ change lane (nearest date), Home/End jump to first/last, Enter opens. The SVG's current `role="img"` wrapper goes, because it hides the dots from screen readers.
  - Lane labels (logo + name) are Actor links (grammar).
  - Overlapping lag labels: hide a label when it would collide; it is always in the detail strip and the table.
  - **Brushing: rejected for now.** The range presets cover the need with far less complexity and keyboard cost. Revisit if the history grows past about 2 years.
- **V1 verdict board** (Could · S): platform chips are Actor links. Hover or focus on a chip draws a thin arrow from its ghost (previous) position to the current one, and the other chips dim to 40 %. Cells are not interactive (they show the rule, not data).
- **V2 competitor matrix** (Could · S): rival chips are Actor links. Hovering or focusing a rival highlights its column in the profile table (background tint only). The profile table gets a sticky first column and header.
- **V4 alliance map** (Could · S): nodes are Actor links. Edges get a `<title>` with date and the move; clicking an edge opens that Move. Keyboard: nodes in tab order (there are few).
- **C1–C3 (Recharts)** (Must · S, accessibility fix): Recharts 3 enables its keyboard `accessibilityLayer` by default (the chart is focusable with `role="application"`; ←/→ move the tooltip). Today `ChartCard` wraps every chart in `role="img"`, which hides that layer. Change the wrapper to `role="group"` with the same label, and keep the Table toggle as the full alternative. Tooltips use the same `ChartTooltip` content and show source ID and period. **No zoom or brush on C1–C3** (annual points; brushing adds nothing).
- **Chart/Table toggle:** keep it. It becomes URL state, and focus stays on the toggle after switching.

### 4.12 Linked highlight within a view (Could · S)
Hovering or focusing an action card's "Based on" chip highlights that move's row in the Watch Tower if it is visible (outline only, no scroll). **Rejected across distant panels** (for example, Transponder hover highlighting Watch Tower rows): the panels are far apart on screen, the effect reads as flicker, and the explicit focus toggle already covers it.

### 4.13 Share and print the weekly brief (Should · M)
- **Task:** T6.
- **Copy link** buttons on: Port week bar, Move panel, Card panel, Actor panel, Evidence panel. They copy the canonical URL (with `open=` and filters) and show the toast "Link copied". If the Clipboard API fails, a fallback selects the URL in a read-only field.
- **Copy as text** on the Port week bar and the Card panel. It builds plain text from records only:
  ```
  ET Lighthouse · Weekly brief 2026-W48 (2026-11-23 to 2026-11-29) · Approved by 1 member, second review pending
  Headline: …
  Moves:
  - 2026-11-24 Google: … → Cooperate or adapt (chosen in the 2026-W48 brief)
  Triggers fired: A platform moves (Google)
  Watch next: 2026-12-10 …
  Evidence: EV-…, FIG-…
  An outside view built from public data; ETtoday's internal data could change it. Not investment advice.
  <link>
  ```
  Text follows the current UI language. Draft status and the disclaimer are **always included** and are not optional.
- **Print** (`@media print`), for Port first and Harbor second: hide the sidebar, toolbar, filters, toasts, previews and buttons. Expand clamped text and `<details>`. Print the external URL after each source name. Add a header with week, period, run date, version and approval status. If the brief is not approved, print a "DRAFT · not yet reviewed" band on every page. Add a footer with the disclaimer and "Personal marks are not printed." Charts print as their tables when the table is shorter. Use `break-inside: avoid` on cards. A "Print" button on the Port week bar calls `window.print()`.
- **Rejected:** PDF export libraries (the browser's print to PDF is enough) and "email this brief" (sending is out of scope, and the copied text covers it).

### 4.14 Scroll-spy for Warehouse sub-navigation (Should · S)
`IntersectionObserver` marks the section in view with `aria-current="location"` in the sidebar sub-list. The URL is **not** rewritten on scroll (it would flood history and fight deep links). Clicking a sub-link scrolls with `scroll-behavior: smooth`, or instantly under reduced motion, and moves focus to the section heading.

### 4.15 Follow-up view for action cards (Could · S)
A segmented filter in Radio Satellite: "All · Not followed up (only you) · Followed up (only you)", in the URL as `?fu=open|done`. The Port linked action cards gain the same "Followed up (only you)" toggle, bound to the same browser-local mark.

### 4.16 Onboarding hints (Could · S)
- **Rejected: guided tours and coach-mark sequences.** Weekly expert users dismiss them, and they cover the content they explain.
- **Accepted:**
  1. Each page header gets a "How to read this page" `<details>`, collapsed and remembered per browser, in the style of the existing "How the verdict works".
  2. The first time a reader uses any mark, an inline note appears next to the button once: "Saved in this browser only. Your team does not see it." It is also announced by the toast region.
  3. The shortcut sheet (`?`).

### 4.17 Reading mode and language toggles (Must · S, consistency)
- Summary/Detail, language and theme keep their place and stay browser-local, as now. Switching **keeps scroll position and the open panel**. The panel re-renders in the new language; the focus target is kept by ID.
- When switching language, `lang` on `<html>` updates (exists). The palette and previews also re-read strings; nothing is cached in the old language.

---

## 5. Priority summary

| ID | Pattern | Task | Priority | Effort |
|---|---|---|---|---|
| 2 | Interaction grammar (adopt the table in §2) | all | Must | M (spread across items below) |
| 3.1 | Global panel stack with URL `open=` and breadcrumb | T3 T4 T5 T7 | Must | L |
| 3.2 | Actor panel + explicit "Focus Harbor on {actor}" toggle | T3 T5 | Must | M |
| 4.1 | Skip link, landmarks, tab-stop diet | all | Must | M |
| 4.2 | Filter and focus state in URL + active-filter summary | T2 T6 | Must | M |
| 4.3 | Since-your-last-visit model fix + bar + New/Updated tags | T1 | Must | M |
| 4.6 | Toast region + Undo for bulk marks | T1 T2 | Must | S |
| 4.8 | Uniform state component (loading/error/empty/filtered/quiet/insufficient) | all | Must | S/M |
| 4.11 C | Recharts wrapper `role="group"` (keyboard layer reachable) | T5 | Must | S |
| 6 | Motion tokens + reduced-motion clean-up | all | Must | S |
| 4.4 | Hover/explicit-key previews (evidence, actor, suggested chip) | T3 T7 | Should | M |
| 4.5 | Keyboard shortcuts + sheet + single-key switch | T2 | Should | S/M |
| 4.7 | Search and command palette | T8 T3 | Should | M |
| 4.9 | KPI tiles as filter entry points | T1 T2 | Should | S |
| 4.10 | Watch Tower "Show more" instead of nested scroll | T2 | Should | S |
| 4.11 V3 | Timeline: click opens move, 90-day preset, roving keys, lane links | T5 | Should | M |
| 4.13 | Copy link, copy as text, print stylesheet | T6 | Should | M |
| 4.14 | Warehouse scroll-spy | nav | Should | S |
| 4.11 V1/V2/V4 | Chart chips as Actor links, movement arrow, column highlight | T3 T5 | Could | S each |
| 4.12 | Linked highlight "Based on" → Watch Tower row | T4 | Could | S |
| 4.15 | Follow-up filter + toggle on Port cards | T4 | Could | S |
| 4.16 | "How to read this page" + first-mark note | onboarding | Could | S |

Suggested build order: 6 → 4.8 → 4.1 → 3.1 → 3.2 → 4.2 → 4.3 → 4.6 → 4.11 C → then the Should items. Panels and URL state come first because previews, palette, shortcuts and copy-link all depend on them.

### Rejected ideas (and why)
| Idea | Why not |
|---|---|
| Guided product tour | Weekly expert users; it blocks content; "How to read this page" covers it |
| Count-up / animated KPI numbers | Implies live or estimated values; distracting; no data value |
| "What-if" sliders for ratings or response | Implies the dashboard decides or that ratings are adjustable; breaks rule 2 |
| Drag-to-reorder or pin action cards | Priority is set by people in the data; personal reordering would look like a team decision |
| Live "pulse" indicators or auto-refresh | Data changes weekly per run; a pulse falsely suggests real time |
| Push or email notifications | Needs accounts and a server; marks are browser-local by rule |
| Shared notes or comments on moves | Would no longer be browser-local; review happens in the review workflow |
| Brushing or zoom on C1–C3 | Annual points; nothing to brush |
| Infinite scroll | Lists are short; it breaks print and "end of list" certainty |
| Silent restore of last filters | Returning weekly readers would read a narrowed list as missing data |
| Cross-panel hover highlighting on Harbor | Far-apart panels; reads as flicker; the explicit focus toggle already exists |
| Clickable tags as filters | Doubles the tab stops, invites accidental filtering, and blurs the grammar |
| Skeleton shimmer, celebratory confetti on "all read" | Motion noise; nothing to celebrate in a risk watch |
| Rival "compare mode" picker | Only three rivals, already side by side in V2 |

---

## 6. Motion language

### 6.1 Tokens (CSS custom properties in `:root`)
| Token | Value | Used for |
|---|---|---|
| `--dur-instant` | 0 ms | focus ring, aria-pressed state, selection, data changes |
| `--dur-fast` | 120 ms | hover and press colour, panel content cross-fade, chip tint |
| `--dur-base` | 200 ms | previews, toasts, tab underline, "Show more" reveal (opacity only), `<details>` open |
| `--dur-slow` | 280 ms | drawer enter, sidebar collapse |
| `--dur-exit` | 180 ms | drawer exit, toast exit, preview exit (exits are faster than entries) |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | everything entering |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | everything leaving |
| `--ease-standard` | `cubic-bezier(.4,0,.2,1)` | in-place changes (underline, highlight) |

Current values to change: drawer 320 ms → 280 ms (`--dur-slow`); tab underline 280 ms → 200 ms; sidebar 260 ms → 280 ms with the same easing as the drawer.

### 6.2 What animates
- Entering and leaving layers: drawer (slide ≤ 100 % width), previews and toasts (fade + ≤ 8 px).
- In-place state colour: hover, pressed, selected tab underline.
- Deep-link arrival: the target card or section gets **one** 1.2 s focus-colour outline pulse (today it is 1.6 s × 2).

### 6.3 What never animates
- **Data:** numbers, KPI values, rating bars, verdict badges, chart marks on filter or range change (they redraw instantly, with no tweening of positions that would imply motion in the data).
- Focus rings (instant, so they are never late).
- Page content on route change: **remove the staggered `rise` on every navigation** (`.content > *` delays up to 150 ms). Weekly scanning makes every page change feel slower. Keep at most a single 120 ms opacity fade on first app load only.
- Layout reflow from filtering (no list-item FLIP animations).
- **Continuous motion:** the headline card's `beam` runs 12 s on loop. It is decorative motion lasting more than 5 s, so WCAG 2.2.2 requires a way to pause it. Make it run **once** on first load and then rest, or make it static. Never loop.

### 6.4 Reduced motion (`prefers-reduced-motion: reduce`)
- All transforms (slide, rise, scale) removed; opacity fades ≤ 100 ms remain, so state changes are still perceivable.
- `scroll-behavior: auto`; `scrollIntoView({ behavior: 'auto' })` in JS (check `matchMedia` before passing `'smooth'`).
- Deep-link pulse replaced by a static 2 px focus-colour outline for 3 s.
- The existing global rule (`transition-duration: 0.01ms !important`) stays as a backstop, but components declare their own reduced variants so fades survive (today the global rule kills them too).

---

## 7. Packages

| Package | Use | Why | Size / risk |
|---|---|---|---|
| **`@floating-ui/react`** (recommended) | Preview cards (§4.4), shortcut hints, chart-adjacent popovers | Robust placement with flip, shift and size near viewport and drawer edges; built-in hover delays, `safePolygon` (hoverable previews for WCAG 1.4.13) and dismiss on Esc. CSS anchor positioning is not yet reliable in every browser the newsroom may use. | Well-known, MIT, tree-shakeable; only the hooks we use ship |
| `cmdk` (optional) | Palette (§4.7) | Saves building the combobox. Only worth it if the team prefers it to about 150 lines on native `<dialog>` + ARIA combobox. If adopted, check that its listbox semantics and our en/zh normalisation hook fit. | Small, MIT |
| Not needed | Toasts, fuzzy search, focus trap, router | Toasts: one live region + about 60 lines. Search: the data set is small; substring + NFKC is enough and handles 中文. Focus trap: native `<dialog>`. Routing: the existing hash router plus a `?query` parser. | Fewer dependencies |

Recharts stays (v3 accessibility layer used as described in §4.11).

---

## 8. Validation plan (before and after building)

**Research questions**
1. Do weekly users understand "since your last visit (this browser)", and does the bar change what they open first?
2. Does the click-an-actor-to-open-its-panel grammar beat the current click-to-focus behaviour for "why is X rated this way"?
3. Is the "Suggested by the rules · not yet assessed" vs "Chosen in the brief" distinction read correctly (rule 2)?

**Method:** moderated task-based test, 5 participants (newsroom strategy or management; at least 2 who read mainly in zh-TW, 1 keyboard-only or screen-reader user if one can be recruited inside ETtoday). 30 minutes, remote or in person, think-aloud, consent to record the screen only.

**Tasks** (same on current build and prototype; counterbalance order):
1. "Something changed since last week. What is it?" (T1). Success: names at least one new move and the rating change, if any, within 90 s.
2. "Which moves still need a response from ETtoday?" (T2). Success: gets to high relevance + no chosen response; can send that view as a link.
3. "Why is Meta not rated?" (T3). Success: states the insufficient-evidence reason and opens one evidence record.
4. "Send the partnerships owner the card they should act on now." (T4/T6). Success: copies the link or text of the right card.
5. "Find the move about Google's Personal Intelligence." (T8). Success: opens it in under 30 s.

**Measures:** task success, time on task, wrong turns (clicks that land on an unintended view), SEQ (single ease question, 7-point) per task, and one comprehension probe per task on who decided the rating or response (rule 2).
**Ship bar:** success ≥ 4/5 on every task; no participant attributes a rating or response to "the system"; keyboard-only completion of tasks 1–3 is possible.

**Accessibility checks:** axe on each page (zero serious or critical issues), keyboard-only pass, VoiceOver (macOS Safari) and NVDA (Windows Chrome) passes of panels, palette, toasts and V3, a 200 % zoom / 320 px reflow check, and contrast of the focus ring and "New" tag in both themes.

---

## 9. New strings (en / zh-TW)

| Key | en | zh-TW |
|---|---|---|
| `skipToContent` | Skip to content | 跳至主要內容 |
| `sinceLastVisit` | Since your last visit on {date} (this browser) | 自你上次造訪（{date}，此瀏覽器）以來 |
| `newMovesN` | {n} new moves | {n} 項新動態 |
| `ratingChangesN` | {n} rating changes | {n} 項評等變動 |
| `newCardsN` | {n} new action cards | {n} 張新行動卡 |
| `newBriefsN` | {n} new weekly briefs | {n} 份新週報 |
| `caughtUp` | Mark all as caught up | 全部標為已掌握 |
| `firstVisitHint` | From your next visit, new moves are marked here (kept in this browser only). | 下次造訪時，新動態會在此標示（僅存於此瀏覽器）。 |
| `updatedTag` | Updated | 已更新 |
| `activeFilters` | Showing {n} of {total} moves | 顯示 {total} 項中的 {n} 項動態 |
| `removeFilter` | Remove filter: {name} | 移除篩選：{name} |
| `filtersIgnored` | Some filters in this link are no longer available and were ignored. | 此連結中的部分篩選條件已不適用，已略過。 |
| `showNMore` | Show {n} more | 再顯示 {n} 項 |
| `nMoreShown` | {n} more moves shown | 已再顯示 {n} 項動態 |
| `focusHarborOn` | Focus Harbor on {who} | 讓 Harbor 聚焦於 {who} |
| `showOnlyOnHarbor` | Show only {who} on Harbor | 在 Harbor 只顯示 {who} |
| `ratedByPeople` | Rated by people on {date} | 由團隊於 {date} 評定 |
| `notSetByTool` | Set by people, not by this tool | 由團隊決定，而非本工具 |
| `chosenInBrief` | Chosen in the {week} brief | 已於 {week} 週報選定 |
| `suggestedNotAssessed` | Suggested by the response rules · not yet assessed | 依回應規則建議 · 尚未評估 |
| `changedFromOn` | Changed from {v} on {date} | 已於 {date} 由「{v}」變更 |
| `seeAllOnHarbor` | See all {n} on Harbor | 在 Harbor 查看全部 {n} 項 |
| `panelBack` | Back to {title} | 返回「{title}」 |
| `rejectedHidden` | Rejected · hidden in Summary mode | 已退回 · 摘要模式中隱藏 |
| `showInDetail` | Show in Detail mode | 以詳細模式顯示 |
| `search` | Search | 搜尋 |
| `searchPlaceholder` | Search actors, moves, cards, weeks or IDs | 搜尋對象、動態、行動卡、週次或編號 |
| `searchNoMatch` | No match for "{q}". Try an actor name, an ID such as EV-20261124-001, or a week such as 2026-W48. | 找不到「{q}」。請試試對象名稱、編號（如 EV-20261124-001）或週次（如 2026-W48）。 |
| `searchResultsN` | {n} results | {n} 筆結果 |
| `recent` | Recent (this browser) | 最近開啟（此瀏覽器） |
| `shortcuts` | Keyboard shortcuts | 鍵盤快速鍵 |
| `singleKeyShortcuts` | Single-key shortcuts | 單鍵快速鍵 |
| `markedNRead` | Marked {n} moves as read (only you, this browser). | 已將 {n} 項動態標為已讀（僅你，此瀏覽器）。 |
| `marksCleared` | Your marks were cleared (this browser). | 已清除你的標記（此瀏覽器）。 |
| `undo` | Undo | 復原 |
| `restored` | Restored. | 已復原。 |
| `linkCopied` | Link copied | 已複製連結 |
| `textCopied` | Text copied | 已複製文字 |
| `copyLink` | Copy link | 複製連結 |
| `copyAsText` | Copy as text | 複製為文字 |
| `print` | Print | 列印 |
| `draftBand` | DRAFT · not yet reviewed | 草稿 · 尚未審核 |
| `marksNotPrinted` | Personal marks are not printed. | 個人標記不會列印。 |
| `howToRead` | How to read this page | 如何閱讀本頁 |
| `firstMarkNote` | Saved in this browser only. Your team does not see it. | 只儲存在此瀏覽器，團隊成員看不到。 |
| `insufficientPeriods` | Chart appears once there are two periods. | 有兩個以上期間時才會顯示圖表。 |
| `retry` | Retry | 重試 |
| `range90` | Last 90 days | 近 90 天 |
| `fuOpen` | Not followed up (only you) | 尚未跟進（僅你） |
| `fuDone` | Followed up (only you) | 已跟進（僅你） |
| `moveShortPortSub` | Moves this week | 本週動態 |
| `allWeeksSub` | All weeks | 所有週次 |

Fix existing: zh `marksLocal` → `你的標記（已讀、已跟進）只儲存在此瀏覽器，並非核可。`

---

## 10. Acceptance checklist (for the Frontend Developer)
- [ ] Any actor label on any page opens the Actor panel; nothing else on it filters the page silently.
- [ ] Any move, card or evidence ID opens in the single drawer from any page; the breadcrumb and Back work; Esc closes all; focus returns to the opener.
- [ ] `#/harbor?…` reproduces the exact filtered view in a fresh tab; old `#/harbor/move-…` and `#/harbor/rec-…` links still work.
- [ ] Reloading twice on the same day keeps the "New" tags; the since-last-visit counts match a manual count from the data.
- [ ] Every bulk or destructive mark action shows an Undo toast that restores the exact prior state; every toast and mark label says "this browser".
- [ ] Harbor has a skip link and fewer than 70 tab stops by default; no `role="img"` element contains a focusable child.
- [ ] V3 is one tab stop and navigable with arrow keys; Enter opens the move.
- [ ] Single-key shortcuts can be turned off and never fire in inputs or during IME composition.
- [ ] Printing Port shows the status band (if draft), sources with URLs, the disclaimer, and no controls.
- [ ] With `prefers-reduced-motion: reduce`: no transforms, no looping animation, no smooth scroll; state changes are still visible.
- [ ] Every new string exists in en and zh-TW; no string implies the tool rated, decided or recommended anything.
