# 04 · Finish gate and handover: the analyst control room

Author: UI Finish-Gate Reviewer · 2026-12-11 · Inputs: `00-brief.md` (fixed), `01-ux-research.md`, `02-ui-design.md`, `03-ux-architecture.md`, and the code at `fb8e26e` plus the uncommitted working tree. I checked every claim below against the code and data. Where I quote a number, I recomputed it.

---

## 1. Decision

**Design: PASS WITH REQUIRED CHANGES.** The room reads as its own analyst surface and is built from this product's objects, not from a dashboard template. It covers every Must requirement (M1–M12) once the 13 required changes in §3 and the reconciliations in §4 are applied. None of them needs another design round. They are decisions, and this document makes them.

**Implementation: HOLD until every item in the finish gate (§7.4) passes.** The Frontend Developer builds from this document. Where 02 or 03 disagree with it, this document wins.

---

## 2. Product lens and design contract

**Lens.** Five named analysts (Peter, Adam, Calista, Bella, Helena; `items.mjs:8`) work through a weekly queue. They first-review drafts, add the second sign-off that the two-member rule needs (PRD §3.4 H4), send items back to an agent and re-review the revision, and run the H2 inbox. The thing they must read first is **how many sign-offs are still missing, and which item needs mine**. Today that is 29 sign-offs across 21 items (recomputed from `public/data`). Their daily action is a run of approvals at about 23 s each (6 Dec log: 12 approvals in 4 min 42 s). The rare, high-risk actions are Request changes on an approved item (it clears every sign-off), Run now (up to 20 minutes, and it can hit the Pro limit) and Apply H2 rows (it writes `public/data` and cannot be undone). Writes happen only on Peter's Mac. Everyone else sees a read-only copy on GitHub Pages.

```markdown
# Control Room · Design Contract

**User + job:** a Group 4 analyst clears the review queue: first review, second sign-off, request changes, re-review
**First-read object:** the console band: connection, who is signed in, "29 sign-offs outstanding", job state
**Primary action:** Approve the selected item (one key, `a`, while the queue has focus)
**Density decision:** compact (13 px base, 52 px two-line rows): many small decisions in a row, keyboard-driven
**Hierarchy:** state band → room nav with outstanding counts → queue list → inspector (claim, rule check, evidence, sign-offs) → decision dock
**Interaction model:** keyboard listbox with master–detail inspector and a pinned decision dock; evidence opens in the shared drawer
**Responsive priority:** band and dock stay; queue narrows 360→288 px; under 768 px the panes stack
**References:** see below
**Forbidden defaults:** KPI tiles or 32 px figures, charts, serif headlines, gradients or glass, card grids, avatar photos, "welcome" copy, pulsing "live" dots, hidden zeros, title-only reasons on disabled buttons, write controls rendered where writing is impossible
**Finish evidence:** §7.4 checklist: counts with today's data, every state, both themes, zh/en, 768 px, axe, build greps
```

**Reference patterns** (the pattern and what it teaches; nothing is copied):

| Pattern | Job it serves there | Lesson applied here |
|---|---|---|
| Code-review queue with required approvals (pull-request review lists: approvals shown as reviewer slots, "changes requested" as its own state) | Show which items are blocked on whom | Sign-off pips with initials; a separate "Changes requested" group; "You signed, waiting on another member" |
| Email triage with single-key actions scoped to the list (archive or reply on the focused row, then advance) | Many small decisions in a row | Scoped `a / c / r` on the focused listbox; focus advances to the next actionable item |
| CI or job runner panel (status, elapsed time against a timeout, log tail) | Long jobs that can fail or hit quotas | Elapsed meter `MM:SS / 20:00` with a warning after 15:00; "Runs halted" until restart |
| Translation review with source and target side by side | Check both languages in one pass | `.rm-bi` en | zh blocks for H4 items |
| Ops console status bar (connection, identity, alarms always visible) | Never act on a dead or wrong connection | Dark console band; write controls disappear when the server drops |

---

## 3. Verdict evidence

### 3.1 Is it a different room from the Newsroom Ledger?

Yes, and the difference comes from the job, not from decoration (02 §1):
- **Frame.** No sidebar. A full-height workspace with panes that scroll on their own, against management's single document scroll. The analyst never loses the dock or the status.
- **Signature.** A dark console band in both themes holds state, not branding. The management topbar is white and holds navigation.
- **Density and type.** 13 px base text, mono for ids and timers, no serif and no headline. Management leads with a serif splash and 32 px KPI figures.
- **Same materials.** Same tokens, buttons, tags, drawer and evidence ids. It is not a second design system. The only new token family is `--console-*`.

### 3.2 Is it generic?

A dark top bar with a master–detail list is a common layout, so I tested whether its contents could belong to any SaaS product. They could not. Every element carries a product rule:
- the pips are the two-member rule (H4), with initials;
- "29 sign-offs outstanding" is the queue's real debt, computed independently of `REQUIRED_APPROVALS`;
- the 20:00 meter is the runner's `TIMEOUT_MS` (`jobs.mjs:19`);
- "Own outlet" marks ETtoday's row, which no UI can approve today (P2);
- the rule-check line uses the PRD rating rules (`verdictFor`, `monitoringFor`, `cardIssues`);
- "Deciding needs the local review server on Peter's Mac" states the real write path.

### 3.3 Keep (do not rewrite these)

- Write controls are **not rendered** in A1 and B. They are disabled, with a visible reason, only in A0, where one step (sign in) makes them usable (02 §6.1, §7).
- Approve is the only primary button. Reject sits behind a divider at the far end and uses `rm-btn-danger` with an `X` icon (02 §6.1).
- Request changes is an inline note form that names whose sign-offs it clears and relabels its submit. There is no extra dialog (02 §6.2).
- The Revision section's job card runs the whole loop (Run now, elapsed time, Revised, Re-review) without leaving the item (02 §6.4). This answers AC5.
- Calm zeros: `0` in muted text, never hidden. B shows a lock glyph and "available on the local review server" for runs and inbox, never "0".
- The 02 contrast table. I re-ran the key pairs and the numbers match: band text 16.28 / 13.29, control boundary 4.56 / 4.08, muted on hover 5.03 / 6.25, danger on surface 6.55 / 8.30, empty pip 3.46 / 3.57.
- 03's architecture: one poller, a pure reducer with `canWrite` / `lockReason`, write code dev-only, the cleaned decisions log, error codes mapped to i18n, and the inbox merge and block fixes.

### 3.4 Required changes I found (beyond the 02/03 conflicts)

| # | Finding (evidence) | Required change |
|---|---|---|
| R1 | **Approve during a pending revision is unsafe.** `applyDecision('approve')` deletes `change_request` (`items.mjs:97`). A revise job, however, has `protectApproved: false` (`jobs.mjs:217`), so running it later clears the new sign-offs. 02 §6.1 allows Approve while "Waiting for agent" | While a `revise` job for the item is `queued` or `running` (state A, from `/jobs`), Approve is **not rendered**. Line 2 reads `lockAgentPending` ("The agent's revision is pending. Run it or wait for it before approving."). Once the job is done, failed or stopped, Approve and Reject come back |
| R2 | **`.tab` does not style `aria-current="page"`.** It styles only `aria-selected` and `aria-current='location'` (`styles.css:196`). 02 §4.2 uses `aria-current="page"` | Keep `aria-current="page"` (it is correct for navigation). Add `.rm-nav .tab[aria-current='page']` in `room.css` with the same ink underline and weight |
| R3 | **CSS from a lazy chunk stays loaded** after the analyst returns to Harbor. A generic class like `.btn-danger` or a `:root` token in `room.css` would then leak into management pages | Every selector in `room.css` starts with `.rm-` or is nested under `.rm-scope`. Tokens are declared on `.rm-scope` and `[data-theme='dark'] .rm-scope`, never on `:root`. The class is `rm-btn-danger`, not `btn-danger` |
| R4 | **The `--console-*` tokens cannot become Tailwind utilities** (`bg-console`) unless they are added to `@theme` in the user-modified `styles.css` | `room.css` is plain CSS using `var(--console…)` in `.rm-*` classes. JSX may use only the Tailwind utilities that already exist (`text-meta`, `bg-surface`, …). Avoid `@apply` in `room.css`. If it is unavoidable, the first line is `@reference "../styles.css";`, and the built room CSS chunk must not contain a second copy of the Tailwind preflight |
| R5 | **The h1 must be inside `<main>`.** `App.jsx:183` focuses `main h1` after a view or section change. 02 puts the h1 in the console band, which is outside main | The band shows the room name as plain text, not a heading. Each sub-view's `<main id="main">` holds one h1: the first pane title ("Queue", "Agent runs", "H2 inbox", "History"), with an `sr-only` prefix "Control room: ". The inspector title is h2 |
| R6 | **Mock-up numbers contradict the data.** 02 shows "Done 4 / Approved · 4" and fresh-run scope "checks 4 verdicts, 4 outlets" | Today: Approved = **0**. Fresh-run scope = drafts in the newest round (`draftItems`, `jobs.mjs:84`): Research Synthesist **1** (ETtoday), Business Strategist **7** (4 cards, 3 briefs). Job ids look like `J-20261211150200-001` (`jobs.mjs:176`), not `7f3a` |
| R7 | **Focus after a decision** (02 vs 03 conflict). 03 sends focus to the inspector heading, which breaks the one-key `a`, `a`, `a` run | The listbox keeps or regains DOM focus, and the active descendant becomes the next actionable item (§4, item 12) |
| R8 | **"Next" must not land on change-requested items.** 03's `nextActionable` includes `changes`. Approving those runs into R1 and skips the agent loop | `nextActionable` walks only the revised, second and first groups, in display order |
| R9 | **History "Note" column** (02 §9.4 T) contradicts D4 (no notes published) | No Note column. Revised and apply-review rows show their job id. Rejection reasons and change notes appear only in the inspector, from the record fields |
| R10 | **"Main page ↗"** uses `ArrowUpRight`, which signals a new tab or external link. It navigates in the same tab | Label "Main page", icon `ArrowLeft`. Behaviour per 03 §1.4: go to the stored return hash, otherwise `#/harbor` |
| R11 | **No Lock in 02.** 03 has Lock (clears the unlock and the PIN) | Add a "Lock" ghost button in the band's utilities (icon `Lock`, label visible at ≥1024 px, `aria-label` below) |
| R12 | **Dark band edge.** The band against the dark page is 1.32:1. `--console-rule` against the page is 2.00:1 (recomputed) | Keep 02's values. Gate check FG-V3: a 1440 px dark screenshot must read as a band. If it does not, the band's bottom edge in dark theme becomes `--console-control` (5.38:1 against the page). No other change |
| R13 | **The access code may equal or resemble the PIN.** Someone who brute-forces the published hash would then learn the PIN | `.env.example` and README say: use a passphrase unrelated to `REVIEW_PIN` (§5) |

---

## 4. Reconciliation: one decision per conflict or open item

"02" = UI design, "03" = architecture. File names and mechanisms come from 03. Look, copy and the key map come from 02. The exceptions are listed.

| # | Item | 02 says | 03 says | **Decision** |
|---|---|---|---|---|
| 1 | Where room styles live | Paste tokens and the `.surface-console` rule into `styles.css` | New `src/review/room.css`; `styles.css` untouched | **`src/review/room.css`, imported by `ControlRoom.jsx`.** `styles.css` is not edited at all, not even appended. Tokens, `.surface-console` focus rule, `rm-*` recipes and `rm-btn-danger` all go in `room.css`, scoped per R3/R4. Unused `.review-*` CSS stays for a later cleanup |
| 2 | PIN check timing | Covers both | `POST /api/session` at sign-in | **At sign-in** (03 §5.3). Silent re-check on offline→online with a stored reviewer and PIN. A later 401 sets `pin_rejected`: the dock shows `lockPinRejected` + "Sign in again", and any drafted note is kept. Drop 02's "PIN checked on first decision" chip line |
| 3 | History in B: T or S | Designs both | Publish a cleaned log (D4) | **T everywhere**, from `data/decisions.json` (live middleware in dev, emitted asset in the build). **S only as a fallback** when the file is missing or failed, or in sample mode, with the `historyUnavailable` notice. No Note column (R9). Times are shown in Asia/Taipei, matching `taipeiToday` dates |
| 4 | Probe cadence and A1 copy | "next check in 8 s" countdown | 3 s tick, 2.5 s timeout, one failure means offline | **03's numbers** (worst case 5.5 s, AC6 ≤ 10 s). Pause while the tab is hidden; tick at once on focus, visible, Retry and after each write. **Drop the countdown.** The banner says "Last checked {time} · checking every 3 s" (`connLastChecked`) |
| 5 | Changed-field marks | `.rm-changed` if 03 exposes field names | `job.fields = { [itemId]: [field…] }` persisted in `jobs.json` | **03's `job.fields`.** In **A**, a revised item marks each inspector block that renders a changed key (for example `action_en`/`action_zh` → Claim·Action block), plus "Changed: action, rationale". In **B** (no `jobs.json`) only the item-level "Revised · re-review" flag shows, from the published log |
| 6 | "Checking" vs A1 | Distinct "Checking" label | `probing` renders as A1 | **`probing` is read-only with the Checking label and no banner.** The A1 banner appears only when `conn === 'offline'`. No write controls in either |
| 7 | Queue groups and buckets | Re-review, Second, First, Waiting for agent, Rejected, Approved | Buckets second, first, changes, rejected, done; revised as a flag | **Display groups, in order: `revised` (bucket first + `revisedFlag`), `second`, `first`, `changes`, `rejected`, `done`.** Labels per 02, except `changes` is labelled **"Changes requested / 已要求修改"** (a failed job also sits there, so "Waiting for agent" would mislead). Row line 2 carries the job state ("Queued for Business Strategist", "Agent running"). `done` is collapsed in the Needs action view |
| 8 | Order inside a group | Revised first, oldest date, then id | Kind order, then key | **03's order: `KIND_ORDER`, then key.** It is deterministic and tested. `nextActionable` and the rendered list use the same function |
| 9 | Counts | Queue (n) = needs action | `open` includes changes | **Queue tab and the "Needs action" chip = revised + second + first** (21 today). **Outstanding sign-offs = Σ need over first + second + changes** (29 today). `forReviewer.canSign` is taken over the needs-action set |
| 10 | Nav entry while locked | Sidebar group with a `Lock` glyph whenever the key was set at build | No entry until unlocked; the URL is the way in | **03.** Locked visitors see nothing: no sidebar link, topnav item, palette item or shortcut-sheet section. After unlock, the sidebar group "Analysts / 分析團隊" › "Control room" and the palette item "Open control room" appear (`useUnlocked()`). The README gives the URL |
| 11 | Per-item link on management pages | None | `ReviewLink` when unlocked | **None (02). `ReviewLink` is cut.** The removed `ReviewActions`/`ReviewList` calls are deleted, not replaced. Fewer edits in dirty files |
| 12 | Focus after a decision | Listbox keeps focus; active row = next | Focus the inspector heading | **02** (R7). After a decision from the listbox or the dock, DOM focus is on the listbox and the active descendant is `nextActionable`. The live region says "Approved REC-005, 2 of 2. Next: Meta platform verdict." If nothing is left: the listbox shows the empty state, focus stays on it, and `queueAllDone` is announced |
| 13 | Single-letter keys and WCAG 2.1.4 | Scoped keys on by default; room-wide `1–4` opt-in | Honour the `psd.singlekey` opt-in | **02.** Keys scoped to a focused widget are exempt under 2.1.4 ("active only on focus") and are **on**. Room-wide `1–4` follow `psd.singlekey` (off by default). The "List keys" off-switch is **cut** (not required by 2.1.4) |
| 14 | Locked key press | Not specified | Not specified | `a`/`c`/`r` on an item where the action is locked does nothing and announces its `lockReason` text once (polite) |
| 15 | Clearing sign-offs before Request changes | Inline warn notice + relabelled submit | `confirmClearSignoffs` step + `confirmContinue` | **02's inline pattern**, using the `confirmClearSignoffs` key for the notice text (02 wording). `confirmContinue` is not created |
| 16 | G3 (`crypto.subtle` missing) | Field and button not rendered; alert instead | Field rendered, submit disabled | **02.** No dead controls. Only the alert, plus "Back to the Main page" |
| 17 | Wrong-code delay | "fixed short delay" | 600 ms | **600 ms on a wrong code only.** It is UX pacing, not rate-limiting, and nothing may describe it as protection |
| 18 | Header exit and Lock | "Main page ↗" | "Back to dashboard" to the stored return hash; Lock | "Main page" + `ArrowLeft`, going to the return hash (R10). Lock button added (R11) |
| 19 | h1 location | Band h1 "Control room" | One h1 per sub-view in main | **03 / R5.** The h1 is inside main per sub-view. On unlock, focus goes to that h1, or to the inspector h2 when `item=` is set |
| 20 | Room nav order and hashes | Queue, Runs, Inbox H2, History; keys 1–4 | `#/review`, `/runs`, `/inbox`, `/history` | 02's order with 03's hashes. `#/runs` and `#/inbox` redirect (replace). No room element uses the ids `history`, `runs` or `inbox` |
| 21 | Inbox tab count | Undecided rows | `/inbox` not polled | In A: GET `/inbox` once on entering state A and again after each `script` job finishes (`inboxEpoch`). The tab shows the undecided count. In A1, B and A0 before the first load: lock glyph (A1/B) or no count (A0 before load). Never a fake `0` |
| 22 | i18n key names vs copy | `room*` and `gate*` suggestions with strings | Key table with strings | **03's key names are the contract** (tests depend on `err_*`). **02's wording wins** wherever 02 gives a string for the same meaning. Mapping in §7.3 |
| 23 | Product name | "Control room / 審閱控制室" | "Review control room", nav zh "控制室" | **"Control room / 審閱控制室"** for `roomTitle`, `navRoom` and the band. Group "Analysts / 分析團隊" |
| 24 | Kind labels | Platform / Outlet / Card / Brief (平台／媒體／行動卡／週報) | Platform verdict / … | **02's short labels** for `kind_*` (tags, breadcrumb). The option's accessible name uses the same word |
| 25 | Sample mode | Not covered | `canWrite` false, `lockSample` | **03.** Read-only presentation, as in B, but the band's connection segment keeps its live state. The dock area shows `lockSample` as a read-only footer. History uses the S fallback |
| 26 | Tablet `⋯` Display menu | Language, theme and `?` move into a popover at 768–1023 | — | **Cut.** At <1024 px the band utilities become icon-only buttons with `aria-label`. At 768 px, en and zh, the band must fit without overflow (FG-R2) |
| 27 | <768 px single-pane mode with "← Queue" | Specified | — | **Cut to a stacked fallback.** The panes stack in normal page scroll. Choosing an item scrolls the inspector into view and focuses its h2. The dock is `position: sticky; bottom: 0` |
| 28 | Room motion (row collapse, cross-fade, form reveal) | 120–200 ms | — | **Cut. All state changes are instant.** Only the existing spinners rotate, and the global reduced-motion rule (`styles.css:133`) stops them |
| 29 | Retired `.review-*` CSS, unused i18n keys | Retire | Leave for later | **Leave** (03). Out of scope |
| 30 | Approve while a revision is pending | Allowed | Not covered | **Not rendered** (R1) |

---

## 5. Security posture: verified and honest

| Claim | Verified against | Status and condition |
|---|---|---|
| Only the SHA-256 hash reaches the bundle | 03 §3.1: `define: { __REVIEW_GATE__: JSON.stringify(hash) }`; `REVIEW_ACCESS_CODE` has no `VITE_` prefix | **Holds, if** `define` contains only that key and the config never spreads `env` anywhere (`loadEnv(…, '')` loads every `.env` value into the config process, including `REVIEW_PIN` and `YOUTUBE_API_KEY`). Gate FG-B4 greps `dist/` for **every** `.env` value, not just the code |
| Fail closed when unset | `ROOM_ENABLED = REVIEW_GATE !== null`; route rewritten to Harbor; no lazy import; `checkCode` returns `disabled`, never `ok`; no `data/decisions.json` emitted | **Holds.** It also applies in dev: an analyst without the key has no room locally. The README says so |
| Write code dev-only | Today `slots.jsx` gates every write import behind `import.meta.env.DEV`. The only `review-api` / `x-review-pin` strings in `src/` are in `ReviewProvider.jsx` | **Holds** under 03's D5 (`src/review/write/**` imported only from `slots.jsx`). Gate FG-B2/B3 |
| Server-side protection is unchanged | `server.mjs`: 127.0.0.1 only, Host check against DNS rebinding, constant-time PIN compare on every POST | **Holds.** `POST /api/session` adds a PIN check and writes nothing |
| README and `.env.example` state the limits | 03 §11.2, §11.3 | **Holds, with R13 added.** Required wording: "courtesy lock, not security"; "the hash can be tried offline"; "everything the room shows is downloadable"; "never rename it `VITE_…`"; "use a long passphrase **unrelated to `REVIEW_PIN`**"; "rotating it locks everyone out" |
| The UI does not overclaim | 02 §13 copy | **Holds.** No "secure", "protected" or "encrypted" anywhere in the room or the gate (FG-I3) |
| Sample mode cannot write | `canWrite(…, { isSample })` false; reason `lockSample` | **Holds client-side.** The server cannot tell sample from real. That is acceptable because the room is its only caller |
| Unlock storage | `sessionStorage['psd.review.gate.v1']` holds the hash, so rotation re-locks. Lock clears the unlock and the PIN | **Holds.** The PIN stays in `sessionStorage` as today. This is not widened, and the README notes it |

**Flag for the lead (no action taken by this review or by the developer):** `data_staging/decisions_log.csv` is tracked in this **public** repository (`.gitignore` whitelists it, and `git ls-files` lists it), including its free-text `note` column. Today its 12 rows are all approvals with empty notes. But reject reasons, change-request notes and `revised` lines (`J-…; Adam asked: <note>`, `server.mjs:32`) are appended to it, so they become public the next time the file is committed. The published `data/decisions.json` drops notes; the committed CSV does not. Whether to untrack it, scrub notes before commits, or accept it is the lead's call. The README must state it plainly either way (03 §11.3).

---

## 6. Requirements coverage after reconciliation

| Req | Covered by | Note |
|---|---|---|
| M1 one queue incl. ETtoday | `queue.js reviewQueue`, groups per §4 item 7 | P2 fixed |
| M2 status strip | Console band (02 §4.1) + nav summary | AC3 zero clicks |
| M3 inspector | 02 §5.5 + 03 §9.2 | bilingual, rule checks, evidence drawer, record sign-offs, log timeline |
| M4 visible lock reasons, distinct reject, clear-sign-off warning | `lockReason`, dock line 2, §4 item 15 | plus R1 |
| M5 inline job, Run now, re-review, changed fields | 02 §6.4, `job.fields` (A) | B: item-level flag only |
| M6 states A/A0/A1/A2/B | reducer + slots + 02 §7 | Checking added (§4 item 6) |
| M7 re-probe, degrade | 3 s poller | ≤ 5.5 s |
| M8 gate G1–G8 | `gate.js`, `GateScreen` | G3 per 02 |
| M9 / M10 inbox safety, apply summary | `inboxDraft.js`, block + merge, Apply dialog | AC9 |
| M11 zh/en incl. server errors | `ERROR_CODES` → `err_*` | test enforces both dictionaries |
| M12 keyboard, focus, AA, reduced motion, one live region | §7.2 key map, focus table, R5, R7 | motion cut to none |
| S1, S2, S3, S5, S6 | kept | — |
| S4 | **partly**: filters and row keys `y/n/u/e` kept; bulk selection cut | §7.5 |
| S7 | scoped keys on by default; `1–4` opt-in | — |
| C1 deep link + Copy link | kept | cheap |
| C2 session summary | **cut** | — |
| C3 one poller | kept (part of M7) | — |

AC1–AC11 map to the gate items in §7.4. AC12 (timed session) and the research §10 validation sessions happen with the team after the build. They are not a developer gate.

---

## 7. Handover spec for the Frontend Developer

### 7.1 Working-tree rules (non-negotiable)

The tree has **uncommitted user changes** in: `package.json`, `package-lock.json`, `src/charts/{FigureCharts,FrameworkViews,Timeline}.jsx`, `src/components/{Preview,ui}.jsx`, `src/lib/{i18n.jsx,theme.js}`, `src/panels/PanelHost.jsx`, `src/styles.css`, `src/views/{Analytics,Harbor,WatchBrief}.jsx`, `src/views/harbor/{WatchTower.jsx,watch.js}`. It also has the untracked `src/charts/{Scoreboard,WeekRibbon,kit}.jsx`, `src/lib/viz.js`, `src/lib/viz.test.mjs`, the docs and the agents.

1. **Before the first edit**, save the current diff of every dirty file. For example, run `git diff -- <file> > <scratch>/before-<name>.patch` for each one, into the session scratchpad, not the repo. At the end, `git diff -- styles.css package.json package-lock.json` must be **byte-identical** to the saved patches. For the other dirty files, the diff must equal the saved patch plus only your hunks.
2. Never run `git checkout -- …`, `git restore`, `git stash`, `git reset`, `git clean`, or a formatter or `eslint --fix` over a whole file. Never revert, stash or reformat user changes.
3. In dirty files, make exact-string, hunk-sized edits only, after reading the current file (line numbers in 02 and 03 are from a snapshot). Do not move or reformat neighbouring code. `i18n.jsx` is **append-only**: add one block at the end of `en` and one at the end of `zh`.
4. Do not touch `styles.css`, `package.json` or `package-lock.json`. Add no dependency. Everything here uses React, Vite, `node:crypto`, Web Crypto, `papaparse` and `lucide-react`, which are all present.
5. Never restore `public/data` or `data_staging` with git. For manual write tests, use copies (§7.4, FG-W).
6. Do not act on `decisions_log.csv` being tracked (§5 flag).

### 7.2 Ordered build plan

Each step ends with `npm test` green. File paths are under `dashboard/`. "(dirty)" marks a file with user changes.

**Step 1: pure logic and tests (no UI)**
- `src/lib/gate.js` + `gate.test.mjs`: per 03 §3.2 and §3.4, storage helpers taking a storage argument. No browser globals at module top level.
- `src/lib/queue.js` + `queue.test.mjs`: per 03 §6.1–6.3, **with these overrides**:
  - `groupOf(item, rows)` returns `revised | second | first | changes | rejected | done`;
  - `displayOrder()` is the single sort used by the list and by next;
  - `nextActionable` walks only revised/second/first (R8);
  - `queueCounts` returns `needsAction` (revised+second+first) and `outstanding` (Σ need over first+second+changes);
  - `forReviewer` is taken over the needs-action set;
  - `inspOlderRound` handling is dropped (an unknown id goes to `inspNotFound`);
  - also `freshScope(items, agent)` = drafts in the newest round for that agent's kinds.
- `src/lib/reviewConn.js` + `reviewConn.test.mjs`: per 03 §5.1. Add `hasPendingRevision(itemId, jobs)` and a lock reason `agent_pending` (R1).
- `src/lib/reviewErrors.js` + `reviewErrors.test.mjs`: per 03 §6.4 table.
- `src/lib/inboxDraft.js` + `inboxDraft.test.mjs`: per 03 §9.3.

**Step 2: server deltas (backwards compatible, no change to existing assertions)**
- `scripts/review/items.mjs`, `jobs.mjs`, `inbox.mjs`, `server.mjs`:
  - `ReviewError(message, status, code)` with codes on every throw;
  - the server's catch sends `{ ok:false, error, code }`;
  - `POST /api/session`;
  - `job.fields` collected in `applyReply` and persisted.
- `scripts/review/decisions.mjs` + `decisions.test.mjs`: `publishDecisions` and `decisionsPlugin`, per 03 §6.3. It must not import `items.mjs` or `collect/config.mjs`. The default CSV path is `<repo>/data_staging/decisions_log.csv`, or `ETL_STAGING`.
- `scripts/review/server.test.mjs`: add the 03 §13.1 cases. Keep the 11 existing tests unchanged.
- `scripts/review/queue-parity.test.mjs`: per 03 §13.1.

**Step 3: build and deploy plumbing**
- `vite.config.js`: per 03 §3.1 (`loadEnv`, hash `define`, decisions plugin, `env.REVIEW_PORT` proxy fix). `define` holds `__REVIEW_GATE__` and nothing else.
- `.env.example`: per 03 §11.2 + R13 sentence.
- `../.github/workflows/deploy-pages.yml`: `env: REVIEW_ACCESS_CODE: ${{ secrets.REVIEW_ACCESS_CODE }}` on the build step only.

**Step 4: reliable reload**
- `src/lib/data.js`: `reload()` resolves when the triggered load has set state (03 §5.4).

**Step 5: room plumbing**
- `src/review/gateConfig.js`, `gateStore.js`, `context.js` (new value shape and `PUBLISHED`), `slots.jsx` (rewritten per 03 §7).
- `src/review/write/api.js`, `src/review/write/ReviewProvider.jsx`: the poller per §4 item 4, the session check, jobs state, the inbox count (§4 item 21), and `announce()` on transitions only.

**Step 6: read-only room (state B must work end to end before any write UI)**
- `src/review/room.css` (R2–R4, 02 §2–3 tokens and recipes, dark-edge fallback R12 if FG-V3 fails).
- `ControlRoom.jsx`: wraps everything in `.rm-scope`; Gate → provider → frame → sub-view.
- `GateScreen.jsx` (02 §13 + §4 items 16–17).
- `RoomFrame.jsx`: band with room name as text (R5), Lock (R11), "Main page" (R10), `#room-live` polite region.
- `StatusStrip.jsx`.
- `QueueView.jsx`: listbox, filters, chips, My work, group headers, URL-owned selection.
- `ItemInspector.jsx`.
- `HistoryView.jsx` (T, with the S fallback; filters: decision chips and an item text filter).
- `LocalOnly.jsx`, `useDecisionsLog.js`.
- `useRoomKeys` (inside `QueueView.jsx`, or `src/review/keys.js` if shared).

**Step 7: write slots (dev only)**
- `src/review/write/SignIn.jsx` (02 §7.6, PIN checked at sign-in).
- `src/review/write/DecisionPanel.jsx`: dock states per 02 §6.1 + R1; inline note forms (02 §6.2); job card (02 §6.4); notes kept per item across offline and 401.
- `src/review/write/RunsView.jsx`: fresh-run buttons with scope; job list as a listbox; detail with a log `pre` and the elapsed meter (1 s ticker only while running).
- `src/review/write/InboxView.jsx`:
  - merge and block per 03 §9.3;
  - filters (All, Undecided, Keep, Drop, Has fix, Events, Figures);
  - one-tab-stop roving rows with `y/n/u/e`;
  - inline row editor with translated fix labels;
  - Apply dialog with focus on Cancel;
  - `⌘/Ctrl S`; `beforeunload` while dirty.
- Delete `src/review/{ReviewActions,ReviewBar,Runs,Inbox,ReviewProvider}.jsx` once their code has moved.

**Step 8: integration and management removals**
- `src/App.jsx`:
  - room branch outside `.shell`, inside the providers (03 §1.5);
  - remove `ReviewGate`, `ReviewBar`, the dev `runs`/`inbox` routes and the review nav group;
  - add aliases `runs`→`review/runs` and `inbox`→`review/inbox` (only when `ROOM_ENABLED`, else Harbor);
  - add the sidebar group shown only when unlocked (§4 item 10);
  - title map entry;
  - store the return hash;
  - `useGlobalKeys({ inRoom })`.
- `src/components/CommandPalette.jsx`: "Open control room" only when unlocked.
- `src/components/Shortcuts.jsx`: export `isTyping`; `inRoom` pauses `h/p/w/v/d`; `ShortcutSheet extraSections`.
- Removals (delete only, no `ReviewLink`; §4 item 11):
  - `src/components/cards.jsx`, `src/views/harbor/Transponder.jsx`, `src/views/harbor/RadioSatellite.jsx` (keep `stillInReview`);
  - `src/views/Harbor.jsx` (dirty), `src/views/WatchBrief.jsx` (dirty: `(detail || review.available)` → `detail`);
  - `src/charts/FrameworkViews.jsx` (dirty: two `ReviewList` lines + import);
  - `src/components/ui.jsx` (dirty: `Ids` gets `always`, drops `useReview`).
- After this, `grep -rn "useReview\|review/slots" src --include=*.jsx` matches only files under `src/review/`.

**Step 9: copy and docs**
- `src/lib/i18n.jsx` (dirty, append-only): keys per §7.3.
- `README.md`: replace "Review mode (team demo, local only)" with "Review control room", per 03 §11.3 + R13 + the decisions-log sentence.

**Step 10:** run the finish gate (§7.4) and attach the evidence to the PR.

### 7.3 i18n: key names (03) with wording (02)

Use 03 §10's keys. Where the two docs overlap, the text comes from 02:

| 03 key | Text source (en / zh) |
|---|---|
| `roomTitle`, `navRoom` | Control room / 審閱控制室 |
| `navGroupAnalysts` | Analysts / 分析團隊 |
| `roomBack` | Main page / 主頁面 |
| `connOnline` / `connSignedOut` / `connOffline` / `connPublished` / `connChecking` | 02 §4.1 full labels. Add `connOnlineShort`, `connSignedOutShort`, `connOfflineShort`, `connPublishedShort`, `connCheckingShort` with 02's short labels |
| `connPublishedNote` | 02 `roomReadOnlyLine`; add `connPublishedNoteShort` "Local server needed / 需本機伺服器" |
| `connHalted` | 02 `roomHalted` |
| `connLastChecked` (new) | Last checked {time} · checking every 3 s / 上次檢查 {time}・每 3 秒檢查一次 |
| `outstandingSignoffs` | 02 `roomOutstanding` |
| `bucket_revised` (new), `bucket_second`, `bucket_first`, `bucket_changes`, `bucket_rejected`, `bucket_done`, `needsAction` (new) | 02 §14 group labels; `bucket_changes` = Changes requested / 已要求修改; `bucket_done` = Approved / 已核准 |
| `kind_*` | Platform / Outlet / Card / Brief; 平台／媒體／行動卡／週報 |
| `ownOutlet` (new), `myWork` (new), `waitingOnOthers` (new) | 02 `roomOwnOutlet`, `roomMyWork`; "{n} you signed are waiting for a second member" / "你已簽核的 {n} 項正等待另一位成員" |
| `lockSignedOut`, `lockMine` (takes `{date}`), `lockRejected`, `confirmClearSignoffs`, `inboxBlocked` | 02 `roomNeedSignIn`, `roomMineLocked`, `roomRejectedLocked`, `roomClearsSignoffs`, `roomSaveFirst` |
| `lockAgentPending` (new, R1) | The agent's revision is pending. Run it or wait for it before approving. / 代理修訂尚未完成。請先執行或等待完成後再核准。 |
| `clearAndRequest` (new) | 02 `roomClearAndRequest` (+ plural variant `clearNAndRequest`) |
| `jobsLocalOnly`, `inboxLocalOnly`, `historyUnavailable`, `applyConfirmTitle` | 02 `roomRunsLocal`, `roomInboxLocal`, `roomHistoryCurrent`, `roomApplyTitle` |
| `applyConfirm` (new) | 02 `roomApplyConfirm` |
| `queueNothingWaiting` (new) | 02 `roomQueueEmpty` |
| `gateLead`, `gateLabel`, `gateSubmit`, `gateWrong`, `gateEmpty`, `gateUnsupported`, `gateNoStorage` | 02 §13 / §14 strings; add `gateRotated`, `gateAfter` ("After unlocking: {item}"), `gateShow` (Show code) |
| `roomLock` | Lock / 上鎖 |

All other 03 keys keep 03's text. `confirmContinue` is not created. Nothing existing is deleted or reordered.

**Final key map** (02 §8, minus the cuts):
- **Room, always on:** `⌘/Ctrl K` search; `?` sheet; `Esc` chain (top layer → note form → queue filter → inspector back to row); `/` focuses the queue filter (Queue view only).
- **Room, opt-in** (`psd.singlekey`): `1–4` sections.
- **Queue listbox, scoped:** `↑ ↓ j k`, `Home End`, `Enter` (moves to the first enabled dock action), `a` `c` `r`, `m`.
- **Note form:** `⌘/Ctrl Enter`, `Esc`.
- **Runs list:** `↑ ↓ j k`, `Enter`.
- **Inbox rows:** `↑ ↓ j k`, `y n u`, `e`/`Enter` (editor), `Esc`; `⌘/Ctrl S` in the Inbox section.
- **No shortcut:** Run now, fresh runs, scripts, Apply.
- **Paused in the room:** `h/p/w/v/d`.

**Focus moves:** 02 §11.3, with two changes: "Decision done" goes to the listbox with active = next (R7), and "Unlock" goes to the sub-view h1 in main (R5).

### 7.4 The finish gate (all must pass; attach evidence)

**Counts with today's `public/data` (state A as Adam, then B)**
- FG-C1: Queue tab **21**. Chips: Needs action **21**, Second sign-off **13**, First review **8**, Changes requested **0**, Rejected **0**, Approved **0**. Zeros are muted and still clickable.
- FG-C2: "**29** sign-offs outstanding", identical in A, A0, A1 and B.
- FG-C3: `outlet:ETtoday:2026-12-06` is in First review with the "Own outlet" tag, and its Approve is enabled for a signed-in member (AC2). `brief:2026-W48` is in Second sign-off with pip "P".
- FG-C4: My work as Adam = **21**. As Peter = **8**, plus the foot line "13 you signed are waiting for a second member".
- FG-C5: History lists **12** rows, all Peter / approved, 6 Dec 2026 22:17–22:22 (Asia/Taipei). The W48 brief inspector shows the `logGap` note. No other item does.
- FG-C6: Fresh-run scope: Research Synthesist "Checks 1 draft item", Business Strategist "Checks 7 draft items", Evidence Analyst labelled as tagging.
- FG-C7: The Inbox in A shows the empty state, and its tab count is 0 (the real loaded value). Runs in A shows "No jobs yet" if `jobs.json` is empty.

**Every state rendered** (screenshot each one, en, light, 1440 px, unless noted)
- FG-S1: Gate: default, G1 wrong, G2 empty, Checking, G3 (open the dev server via a LAN `http://` address), G4 (storage blocked), G5 (key rotated), G6 deep link (`#/review?item=rec:REC-003` → unlock → REC-003 selected, focus on its h2).
- FG-S2: Room: Checking, A, A0, A1 banner (stop the server: ≤ 10 s, one announcement, no write control in the DOM), recovery (restart: re-connects and silently re-checks the PIN), A2 halted (stand-in runner printing the Pro-limit message, as in `server.test.mjs:206`), B (`vite preview`), sample mode (`?data=sample`: `lockSample`, History S fallback).
- FG-S3: Queue: loading, filtered-no-match, empty chip, data error (block `recommendations.json` in devtools → `countsIncomplete`, no partial total shown as complete), unknown `item=` id, nothing selected.
- FG-S4: Dock: every row of 02 §6.1, plus R1 (queued revise job → no Approve, `lockAgentPending`), A0 disabled with "Sign in", `pin_rejected` with "Sign in again". Note form: empty-disabled, busy, error with "Technical detail", the clears-sign-offs notice, note kept after server stop and after 401.
- FG-S5: Job card: queued, running (meter turns warn after 15:00, which can be checked with a stand-in that sleeps, or by unit-testing the threshold), done-changed with changed-field marks, done-no-change, failed, stopped-limit.
- FG-S6: Inbox: dirty → scripts blocked with the reason; save one row → Refresh list → the other edits survive (AC9); page reload → edits survive; Apply dialog with focus on Cancel and counts in the button; non-Peter sees "Only Peter applies H2 rows." and no Apply button. Inbox rows come from a scratch `ETL_STAGING` copy with a filled `review.csv`.
- FG-S7: B: Runs and Inbox show the lock panel with the command, never "0". The tabs show the lock glyph. The reviewer segment shows the read-only line. The DOM audit finds no enabled control that calls the server (AC7).

**Write path without touching real data (FG-W)**
- Run the review server with `ETL_VERIFIED` and `ETL_STAGING` pointing at scratch copies, using a throwaway launcher outside the repo for the stand-in hermes.
- If the UI needs to show writes, first confirm `git status --porcelain public/data` is empty. Copy `public/data` to the scratchpad, run the loop, copy the files back, and confirm `git status --porcelain public/data` is empty again. If `public/data` is dirty, skip the UI write check and mark AC5 "team session".

**Themes, languages, sizes**
- FG-V1: Queue A, Queue B and the gate in light and dark × en and zh at 1440 px. No truncated label without its full text in the accessible name.
- FG-V2: In zh, `.rm-bi` columns carry `lang="zh-Hant-TW"` / `lang="en"`. No letter-spacing or uppercase on CJK.
- FG-V3: Dark band reads as a band at 1440 px (R12; apply the fallback if not).
- FG-R1: At 768 × 1024: no horizontal page scroll. Queue 288 px. `.rm-bi` stacked. Dock buttons wrap with Reject last behind its divider.
- FG-R2: At 768 px the band fits in en and zh (icon-only utilities, short labels).
- FG-R3: At <768 px the panes stack and selecting an item scrolls to and focuses its h2. With `pointer: coarse`, band, dock, chips and queue-head controls are ≥ 40 px tall (≥ 44 px under 640 px).

**Keyboard and accessibility**
- FG-K1: Complete AC4 by keyboard only: focus a second-sign-off row, press `a`, and the next actionable row becomes active with listbox focus (1 keystroke). `Enter`, `Enter` works too (2).
- FG-K2: Every action in every section is reachable without a pointer. Locked keys announce their reason once. Typing in any field or during IME composition fires no shortcut.
- FG-K3: The queue listbox is one tab stop with `aria-activedescendant`. The inbox rows are one tab stop.
- FG-K4: Focus moves per §7.3 (unlock, deep link, section change, decision, form open/close, Run now, control disappears, dialog/drawer close).
- FG-A1: axe shows 0 serious or critical issues on the gate, Queue (A, A0, B), Runs, Inbox and History, in light and dark.
- FG-A2: No new colour pair below 4.5:1 for text or 3:1 for boundaries and focus. Any pair not in 02 §2.4 is measured and listed in the PR.
- FG-A3: One polite live region. Pollers never re-announce an unchanged state. `role="alert"` is used only for the error of the action just taken. Timers and logs use `aria-live="off"`.
- FG-A4: Under `prefers-reduced-motion: reduce`, nothing animates (spinners static). There is no room motion anyway (§4 item 28).

**Build, security and code checks** (scriptable; run from `dashboard/`)
- FG-B1: `npm test` passes: every existing test (`review.test.mjs`, the 11 `server.test.mjs` cases with unchanged assertions, `twice.test.mjs`, `visits.test.mjs`, `viz.test.mjs`, `inbox.test.mjs`, …) and every new test in 03 §13.1 plus `queue.test` cases for R8 and the `needsAction`/`outstanding` split.
- FG-B2: `REVIEW_ACCESS_CODE= npm run build` succeeds. `dist/data/decisions.json` does not exist. `grep -rlE "decisions.json|review-api|x-review-pin" dist` finds nothing. `#/review` redirects to Harbor in `vite preview`.
- FG-B3: `REVIEW_ACCESS_CODE='<long test phrase>' npm run build` succeeds. The phrase is absent from `dist/`. The 64-hex hash is present. `grep -rlE "review-api|x-review-pin" dist` finds nothing. `dist/data/decisions.json` has no `note` key on any row.
- FG-B4: No value from `dashboard/.env` appears in `dist/`. For each value, run `grep -rqF -- "$v" dist`, and never print the value.
- FG-B5: `grep -rn "review/write" src | grep -v slots.jsx` is empty. `grep -rn "useReview\|review/slots" src --include=*.jsx` matches only `src/review/`.
- FG-B6: Every selector in `src/review/room.css` starts with `.rm-` or `[data-theme='dark'] .rm-`. No `:root`, no bare element selectors. After visiting the room and returning to Harbor, the management pages look unchanged (screenshot compare).
- FG-B7: No UI or README string says "secure", "protected" or "encrypted" about the gate (`grep -rniE "secure|protected|encrypt" src/review src/lib/i18n.jsx` reviewed by hand).
- FG-B8: The working-tree check in §7.1 item 1 passes. `styles.css`, `package.json` and `package-lock.json` diffs are byte-identical to the saved patches.

### 7.5 Out of scope and explicit cuts

**Cut from this pass** (a later pass may add them; none blocks a Must requirement):
- `ReviewLink` on management pages.
- The tablet `⋯` Display menu.
- The <768 px single-pane switcher.
- All room motion.
- The "List keys" off-switch.
- `PageUp/PageDown` and `[ ]` group jumps.
- Inbox bulk selection (`x`, `Shift Y/N`).
- History reviewer dropdown, S-variant column sorting and History printing.
- `inspOlderRound`.
- C2 session summary.

**Out of scope entirely:**
- Real authentication or sign-in on the published site (PRD §9 item 5).
- Server-side sample-mode detection.
- Publishing `jobs.json` or `review.csv`.
- Changing `REVIEWERS`, `REQUIRED_APPROVALS` semantics or the two-member rule.
- Any change to the Newsroom Ledger styling or to `styles.css`.
- Removing unused `.review-*` CSS or unused i18n keys.
- Any action on the tracked `decisions_log.csv` (lead's decision, §5).
- New dependencies or `package.json` edits.
- The AC12 timed session and the research §10 validation sessions (the team runs these on the finished build).
