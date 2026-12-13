# 01 · UX research: the analyst control room

Author: UX Researcher · 2026-12-11 · Input to 02 (UI Design) and 03 (UX Architecture). The fixed decisions in `00-brief.md` are not reopened here.

**Method and limits.** I reviewed the code, the PRD and the data. I tested no participants. The behavioural evidence comes from the artefacts the product leaves behind: `data_staging/decisions_log.csv`, `review_log.csv`, `review.csv`, `jobs.json` and the review fields in `public/data/*.json`. Each claim is tagged:
- **[O] Observed**: seen in the code, data or PRD, with a reference.
- **[I] Inferred**: a hypothesis to confirm with two or three of the five reviewers (§9).

---

## 1. Who the analysts are

| | Analysts (this room) | Management (Main page) |
|---|---|---|
| Who | The Group 4 strategy team. The server has a fixed reviewer list: Peter, Adam, Calista, Bella, Helena (`scripts/review/items.mjs:8`) [O] | EMI senior management and function owners (PRD §1.3) [O] |
| Job | "Prepares": check data (H2), approve ratings, cards and briefs (H3, H4), start agent runs, explain evidence (PRD §1.3) [O] | "Decides": reads the Monday summary in about 10 minutes (PRD §1.3) [O] |
| Cadence | Thursday H2 and Friday H3/H4 sessions, plus ad-hoc runs (PRD §5) [O] | About once a week, after a run (`docs/redesign/ux-interaction-spec.md:24`) [O] |
| Mode | Works through a queue, makes many small decisions in a row, and keeps checking state | Reads, shares, prints |
| Skill | Technical. Already runs `npm` scripts and reads logs; the existing copy assumes this (`i18n.jsx:88` "start it with npm run review-mode") [O] | Domain experts, not dashboard power users [O] |

**Peter is a distinct role.** Only he may apply H2 rows. This is enforced on both client and server (`Inbox.jsx:66`, `server.mjs:79`). The review server runs on "Peter's Mac" (PRD §4.1). Every apply-review signs rows as "Peter" (`lib.mjs:10`) [O]. Because writes reach only 127.0.0.1, a second member can sign only at that machine or from their own local clone with the data [I]. "Sign-in on the published site for approvals" is still listed under Next (PRD §9, item 5) [O]. So **the second approval is the step most likely to stall** [I], and the data supports this (§3).

**Identity is self-declared.** Anyone holding the one shared team PIN can pick any name from the dropdown (`ReviewBar.jsx:14-18`, `server.mjs:63`) [O]. That means the two-member rule rests on the honour system [I]. The room cannot fix this (the decision is fixed), but it must show **who is signed in** at all times so a wrong name is caught at once.

## 2. Jobs-to-be-done and the core loop

| # | When… | I want to… | So that… |
|---|---|---|---|
| J1 | I sit down for H3/H4 | see what is waiting for me, and why | I can start on the right item without hunting across pages |
| J2 | I open an item | see its claim next to its evidence and the rule checks, in both languages | I can decide in seconds and defend the decision |
| J3 | An item is wrong but fixable | send a precise note to the right agent and watch the fix happen | I don't have to edit JSON |
| J4 | An agent finishes | re-review exactly what changed | I approve the revision, not the old version |
| J5 | A colleague has signed once | add the second sign-off quickly | the item reaches management |
| J6 | It is Thursday (H2) | keep, drop or fix the staged rows, then have Peter apply them | only checked rows reach `public/data` |
| J7 | Something is off (server down, agent halted, wrong PIN) | know at once, and know what to do | I don't lose work or decide into a void |
| J8 | I am away from Peter's Mac (published site) | see where the queue stands and who signed what | I can plan the second review and brief others |

**The core loop as built (H3/H4).** Rules from `items.mjs:77-118`, `jobs.mjs:144-159`, `server.mjs:66-73`:

```
draft (0/N) ──approve──▶ draft (1/N) ──approve (different member)──▶ approved (N/N)
   │  ▲                      │                                        │ (if N=1: "second review pending" until a 2nd sign-off, ReviewActions.jsx:56)
   │  │                      ├──reject (reason)──▶ rejected ── only "request changes" reopens it (items.mjs:85)
   │  │                      └──request changes (note)──▶ draft 0/N + queued job for owning agent
   │  │                                                        │ someone clicks Run now (jobs never auto-start, PRD §4.3)
   │  └──── revision applied, sign-offs cleared, logged "revised" ◀── running ──▶ failed / stopped_limit (halts queue)
```

Owning agent: verdict or outlet goes to research-synthesist; rec or brief goes to business-strategist (`items.mjs:24-27`) [O]. Request changes on an *approved* item also clears its sign-offs (`items.mjs:110`) [O].

## 3. Frequencies, priorities and evidence from real use

**The only recorded session** (6 Dec 2026) [O]:
- **H2.** 159 staged rows were decided in one session: 74 events (33 kept, 41 dropped) and 85 figures (all kept), all by Peter (`review_log.csv`). H2 is a **bulk-decision task**. At 159 rows with about 7 controls each, the current table has roughly 1,100 tab stops [I: from `Inbox.jsx:92-106`].
- **H3/H4.** There were 12 approvals in **4 min 42 s** (14:17:30 to 14:22:12), about 23 s per decision, all by Peter (`decisions_log.csv`). There were **0 rejects, 0 change requests and 0 agent jobs** (`jobs.json` is empty). The request-changes, revise and re-review loop has **never been used with real data**. Treat its usability as unvalidated.
- **Second approvals.** All 13 approved items carry exactly one name (Peter). REQUIRED_APPROVALS was evidently 1 that night [I: `.env` now has it blank, which defaults to 2, `items.mjs:16`]. Harbor shows the one-reviewer note (`Harbor.jsx:82`).
- **History gap.** The W48 brief is approved (`approved_by: Peter`), yet `decisions_log.csv` has no brief line [O]. The log is not a complete history; the record fields are the source of truth.

**The queue today** (from `public/data`) [O]:

| | Count | Items |
|---|---|---|
| Draft, 0 sign-offs | 8 | outlet ETtoday; REC-002, 003, 004, 006; briefs W45, W46, W47 |
| Approved by one, second pending | 13 | 4 verdicts, 3 rival outlets, REC-001, 005, 007, 008, 009, brief W48 |
| Rejected / change requested / jobs | 0 / 0 / 0 | |
| H2 inbox rows | 0 | `review.csv` holds only its header |

At REQUIRED_APPROVALS = 2, the queue still needs **29 sign-offs** (8 × 2 + 13). That is the number the room should lead with.

**Task priority** (frequency × consequence) [I, weighted by the data above]:

| Priority | Task | Frequency | Why |
|---|---|---|---|
| 1 | Second sign-off on one-approved items | Every cycle | 13 waiting now; this gates management's view |
| 2 | First review of drafts (inspect, then approve or reject) | Every cycle, about 10–25 items | The core H3/H4 work |
| 3 | H2 bulk keep/drop/fix, then Peter applies | Weekly, about 160 rows | Highest volume; apply cannot be undone |
| 4 | Request changes, run the agent, re-review | Rare so far (0), expected to grow | Most steps, most failure modes |
| 5 | Fresh agent run, data scripts (collect, load, refresh) | Weekly | One click each, but long-running |
| 6 | Read history / brief others (published) | Ad hoc | Sole job in the read-only state |

## 4. At a glance: what a control room must show

Always visible, in this order. Values come from data that exists today (`/api/status`, `/api/jobs`, record fields):

1. **Connection state.** One of: Connected · Connected, not signed in · Server not reachable · Published (read-only). The server's `running` and `halted` flags (`server.mjs:55`) belong here.
2. **Who is signed in.** Reviewer name, plus whether a PIN is entered. The PIN is not checked until the first write (§6).
3. **Queue depth by state.** Drafts needing a first review · items with a second sign-off pending · rejected · changes requested. Show the total outstanding sign-offs (29 today).
4. **Agent jobs.** Running (agent, item, elapsed time against the 20-minute limit, `jobs.mjs:19`) · queued (waiting for Run now) · last failure · **halted** (Pro limit; only a server restart clears it, `jobs.mjs:234`).
5. **My work.** Items I can act on: not signed by me, not rejected. Items waiting on someone else: signed by me, waiting for a second member.
6. **H2 inbox.** Rows staged · undecided · marked keep/drop · unsaved edits · whether apply is available (Peter only).

Rule: each count is a link that filters the queue. A zero is shown as a calm zero, not hidden [I: hidden zeros make "done" indistinguishable from "not loaded"].

## 5. The two states (plus their sub-states)

| State | How it arises | What the analyst needs | What must be absent |
|---|---|---|---|
| **A. Connected, signed in** | Dev server + `npm run review-mode` + reviewer + PIN (`ReviewProvider.jsx:40`) | Full loop: decide, request changes, run jobs, live job state, H2 editing, apply (Peter) | Ambiguity about who is writing |
| **A0. Connected, not signed in** | Server answers; no reviewer or PIN | Everything in A shown, actions visibly locked, one obvious "sign in to review" step | Disabled buttons with no visible reason |
| **A1. Local, server not reachable** | Dev, but the `/status` probe failed | Read-only room as in B, plus the exact command to start the server and a Retry | Write controls; stale "connected" state |
| **A2. Halted** | A job hit the Pro limit | Decisions still possible; agent runs blocked; "restart the review server" stated wherever runs are offered | Run buttons that look available |
| **B. Published, read-only** | GitHub Pages build | Queue, item detail with evidence, statuses, who signed, and history, with one plain line: "Deciding needs the local review server on Peter's Mac" | Any control that looks clickable but cannot write; job/inbox panels that look empty rather than unavailable |

**Data availability differs by state** [O]. This is a design constraint, not only a styling one:
- Published data holds the review fields on each record: `status`, `approvals`, `approved_by`, `approved_date`, `rejected_reason`, `rejected_by`, `change_request` (`items.mjs:55`).
- **`decisions_log.csv`, `jobs.json` and `review.csv` live in `data_staging/`** and are not published (`server.mjs:26`, `jobs.mjs:163`). The brief asks for "the decisions history from the published data". Today that history can only come from record fields (current state, not a timeline), and the log is incomplete anyway (§3).
- Decision for 03: either publish a sanitized decisions log into `public/data` at build time, or label the B-state history as "current sign-offs" and not as a timeline. Jobs and the H2 inbox should read as **"available on the local server"** in B, never as "0".

## 6. Access-code gate and identity layers

**There are three credentials, and they must not be conflated** [O]:

| Layer | What it guards | Where it lives | Checked |
|---|---|---|---|
| Access code (new) | *Viewing* the room | SHA-256 in the bundle, unlocked flag in `sessionStorage` | Client, at the gate |
| Reviewer name | *Attribution* | `sessionStorage` `psd.review.session.v1` (`ReviewProvider.jsx:6`) | Server checks it against REVIEWERS (`items.mjs:78`) |
| Team PIN | *Writing* | Typed, kept in `sessionStorage` | Server, per write (`server.mjs:63`) |

**Gate flow:**
1. If `REVIEW_ACCESS_CODE` was unset at build time, there is no nav entry, and `#/review` falls back to Harbor. The fallback behaviour exists today (`App.jsx:167`).
2. The analyst opens the room → gate screen → types the code → hash and compare → unlock → focus moves to the room's first heading → the originally requested deep link is restored.
3. Closing the tab or browser re-locks the room (sessionStorage).

**Failure states the design must cover:**

| # | Failure | Expected behaviour |
|---|---|---|
| G1 | Wrong code | Inline error tied to the field (`aria-describedby`); the field keeps focus and its text is selected; no lockout drama. A short fixed delay is enough [I] |
| G2 | Empty submit | Field-level message; no hashing attempted |
| G3 | `crypto.subtle` unavailable (insecure context, e.g. `vite preview` opened over a LAN `http://` IP) | Clear message: "This browser blocked the check here; open via https or localhost". Never fail open |
| G4 | `sessionStorage` blocked | Unlock for this page view only, with a note that a reload will ask again |
| G5 | Code rotated after unlock | Store the hash, not a boolean. The next load re-checks and re-asks if it no longer matches [I] |
| G6 | Deep link while locked (`#/review?item=rec:REC-003`) | After unlock, land on that item |
| G7 | Unlocked, server unreachable | State A1 or B, not a gate error. The gate is about viewing, not connectivity |
| G8 | Unlocked, PIN wrong | Today this surfaces only on the first write, as a raw `401 Wrong or missing PIN` (`server.mjs:63`). The room must say so next to the sign-in control and keep the analyst's drafted note |

**Copy honesty** (brief, Security facts). The gate must not claim security. Suggested framing: "Team area. Enter the access code." Avoid "secure" or "protected". The README and `.env.example` carry the caveat.

## 7. Pain points in the current pages

Severity: **H** blocks or corrupts work · **M** slows or misleads · **L** polish.

**Global and review plumbing**

| # | Sev | Finding | Ref |
|---|---|---|---|
| P1 | H | Review controls are spread over five surfaces (Transponder, action cards, Harbor brief, Port brief, Analytics V1/V2), and there is no queue. The same verdict can be decided from both Transponder and V1. Briefs W45–W47 can be reached only through Port's week picker | `Transponder.jsx:46`, `cards.jsx:47`, `Harbor.jsx:140`, `WatchBrief.jsx:73,100`, `FrameworkViews.jsx:166,345` [O] |
| P2 | H | **Orphan item.** ETtoday's outlet row is a draft, but ETtoday is filtered out of V2, so no UI can ever approve it | `FrameworkViews.jsx:242,345`; `outlets.json` [O] |
| P3 | H | The server is probed once, on mount. If it starts later, review mode never appears without a reload. If it stops, write controls stay live and Inbox swallows the poll errors silently | `ReviewProvider.jsx:25-29`, `Inbox.jsx:25` [O] |
| P4 | M | `running` and `halted` from `/status` are not exposed to the app. Halted shows only on Runs, and job state is invisible from the pages where decisions happen | `server.mjs:55`, `ReviewProvider.jsx:32-44`, `Runs.jsx:36` [O] |
| P5 | M | The PIN is checked only on the first write. "Ready" means non-empty name and PIN. Picking another member's name is unguarded | `ReviewProvider.jsx:40`, `ReviewBar.jsx:14-18` [O] |
| P6 | M | Server errors are English-only and shown raw in the zh UI (e.g. "Rejected: request changes before approving again") | `items.mjs:84-86`, `server.mjs:63`; shown at `ReviewActions.jsx:75`, `Inbox.jsx:58`, `Runs.jsx:37` [O] |
| P7 | M | There is no decisions history in any UI; the log is a CSV on disk, and it is incomplete (W48 brief missing) | `server.mjs:26-29`; `decisions_log.csv` [O] |

**ReviewActions (per-item decide)**

| # | Sev | Finding | Ref |
|---|---|---|---|
| P8 | H | Request changes creates a job, but its result is discarded. Nothing says "queued for business-strategist, click Run now on Runs". The loop needs three page changes (item → Runs → back to the item) | `ReviewActions.jsx:33`, `server.mjs:71-72`, PRD §6.2 step 4 [O] |
| P9 | M | Approve, Reject and Request changes are all `btn-secondary` with equal weight. Reject (terminal until reopened) looks like Approve | `ReviewActions.jsx:48-51` [O] |
| P10 | M | Disabled buttons explain themselves only through `title`, which keyboard and touch users cannot reach. Why Approve is off (already yours, rejected, not signed in) is not visible | `ReviewActions.jsx:48-49,57-58` [O] |
| P11 | M | Request changes on an approved item silently clears all sign-offs; there is no warning before it does | `ReviewActions.jsx:60`, `items.mjs:110` [O] |
| P12 | M | The decision box shows status, not evidence. To inspect, the analyst reads the host card, and the zh/en pair needed for H4 ("both languages", PRD §5.1) is not shown side by side | `ReviewActions.jsx:38-45` [O] |
| P13 | L | The change-request note is shown only while the item is a draft, so the context is lost once it moves | `ReviewActions.jsx:44` [O] |
| P14 | L | "Awaiting approval (n)" counts only drafts but lists rejected items too | `RadioSatellite.jsx:64-67` [O] |

**Runs**

| # | Sev | Finding | Ref |
|---|---|---|---|
| P15 | M | Jobs name items by raw id (`rec:REC-003`), with no link to the item and no "re-review" path after a revision | `Runs.jsx:59,71` [O] |
| P16 | M | A running job shows no elapsed time against the 20-minute limit; duration appears only after the job finishes | `Runs.jsx:61`, `jobs.mjs:19,202` [O] |
| P17 | M | Fresh-run buttons give no preview of scope (how many drafts the agent will see). For evidence-analyst, "Fresh run" actually runs `npm run tag` | `Runs.jsx:42-45`, `jobs.mjs:84,246` [O] |
| P18 | L | Runs and Inbox each poll `/jobs` every 2 s independently. A persistent error re-sets a `role="alert"` every 2 s | `Runs.jsx:20-21`, `Inbox.jsx:26` [O]; repeated announcement [I] |

**Inbox (H2)**

| # | Sev | Finding | Ref |
|---|---|---|---|
| P19 | **H** | **Unsaved edits are wiped** when any script finishes. `load()` resets `edits`, the job-finished effect calls `load()`, and Collect/Load/Refresh stay enabled while edits are unsaved | `Inbox.jsx:24,30-33,63-65` [O] |
| P20 | H | "Apply approved rows" writes to `public/data` and drops "n" rows in one click, with no confirmation and no summary | `Inbox.jsx:66-69`, `apply-review.mjs:1-3` [O] |
| P21 | M | There are no filters (undecided, events or figures, has fix), no bulk keep/drop and no keyboard decisions. Each row has about 7 tab stops, about 1,100 for a 159-row batch | `Inbox.jsx:82-110`, `review_log.csv` [O/I] |
| P22 | M | Fix selects use raw column names as placeholders ("fix_actor", "fix_responds_to"), untranslated | `Inbox.jsx:101,104` [O] |
| P23 | L | "Saved" confirmation has no live region. Job status is shown as jargon ("npm run load-inbox · Done") | `Inbox.jsx:73,80` [O] |

**Also observed:** none of the existing review pages has keyboard shortcuts. The shell already has a shortcut system, with single keys off by default per WCAG 2.1.4 (`Shortcuts.jsx:10,28`), which the room should extend rather than replace.

## 8. Requirements

IDs are for traceability in 02, 03 and 04.

### Must

| ID | Requirement | Addresses |
|---|---|---|
| M1 | One queue of every reviewable item (verdict, outlet incl. ETtoday, rec, brief), grouped by what it needs: first review · second sign-off · changes requested · rejected · approved | P1, P2, J1, J5 |
| M2 | Status strip always visible: connection state, signed-in reviewer, outstanding sign-offs, running/queued/halted jobs | §4, P3, P4, J7 |
| M3 | Item inspector: claim, ratings, rule-check result (reusing `verdictFor`, `monitoringFor`, `cardIssues` from `lib/model.js`), evidence list that opens the existing evidence panel, sign-off history, change-request note; en and zh side by side for H4 items | P12, P13, J2 |
| M4 | Decisions in the inspector, with visible reasons for any locked action (no `title`-only explanations). Reject and request changes visually distinct from approve. A confirmation before request changes clears existing sign-offs | P9, P10, P11 |
| M5 | Request changes shows the created job inline (agent, queued) with a "Run now" action in place. When the revision lands, the item returns to the queue flagged "revised: re-review", with changed fields marked (`job.changed`, `jobs.mjs:201`) | P8, P15, J3, J4 |
| M6 | States A, A0, A1, A2 and B are each designed; in B no write affordance renders, and jobs/inbox read "available on the local review server" | §5 |
| M7 | Re-probe the server (on focus and on an interval) and degrade to A1 when it disappears; never leave write controls live against a dead server | P3 |
| M8 | Gate with failure states G1–G8; fails closed; honest copy | §6 |
| M9 | H2 inbox never loses unsaved edits (block scripts while edits are unsaved, or merge on reload) | P19 |
| M10 | Apply (Peter) needs a confirmation summary: rows kept, dropped and fixed, and what happens to each | P20 |
| M11 | All strings in zh and en, including server error messages mapped to i18n keys | P6, P22 |
| M12 | Keyboard-first: every queue and decision action reachable without a pointer; focus moves predictably after a decision (to the next item); WCAG AA contrast in both themes; reduced motion; status changes announced once through a polite live region | Brief, P18, P23 |

### Should

| ID | Requirement |
|---|---|
| S1 | "My work" filter: items I can sign (not mine, not rejected) vs. items waiting on another member |
| S2 | Running job shows elapsed time against the 20-minute limit and the live log tail; job ids link to their items |
| S3 | Decisions history view (timeline in A from the log; "current sign-offs" in B unless 03 publishes a sanitized log) |
| S4 | H2: filters (undecided, kind), bulk keep/drop on a selection, keyboard keep/drop on the focused row |
| S5 | Fresh-run buttons state their scope ("checks 4 draft cards and 3 briefs") before starting |
| S6 | Prominent signed-in identity with a one-step "switch reviewer", so a wrong name is noticed |
| S7 | Single-key decision shortcuts that follow the existing opt-in convention (`Shortcuts.jsx:10`); modifier-key versions always on |

### Could

| ID | Requirement |
|---|---|
| C1 | Deep link per item (`#/review?item=…`) shared between analysts, e.g. "please second-sign this" |
| C2 | Session summary after a run of decisions ("12 decided, 3 waiting on a second member") |
| C3 | One shared jobs poller for the whole room instead of one per page |

## 9. Acceptance criteria (measurable)

| AC | Criterion | Test |
|---|---|---|
| AC1 | With today's data, the queue lists **21** items: 8 needing a first review, 13 needing a second sign-off. Outstanding sign-offs read **29** at REQUIRED_APPROVALS=2 | Load `public/data`, count |
| AC2 | ETtoday's outlet row appears in the queue and can be decided in state A | Manual, state A |
| AC3 | From the room's landing view, the analyst can name connection state, signed-in reviewer, outstanding sign-offs and job state with **zero clicks** | Expert check + 5-second test with 2–3 reviewers |
| AC4 | A second sign-off on a one-approved item takes **≤ 3 keystrokes or clicks** after the item is focused, and focus then lands on the next item needing action | Keyboard walkthrough |
| AC5 | The request-changes → Run now → re-review loop completes **without leaving the room** (no navigation to another page) | Walkthrough with the test runner stand-in (`server.test.mjs`) |
| AC6 | Stopping the review server while the room is open switches it to A1 within **≤ 10 s**, and no write control stays enabled | Manual |
| AC7 | In state B, the DOM contains no enabled control that would call the review server; jobs and inbox say "available on the local review server", not "0" | DOM audit of the build |
| AC8 | Gate: wrong code, empty code, missing `crypto.subtle`, blocked `sessionStorage` and an unset build key each give the specified result; none unlocks | Unit tests + manual |
| AC9 | H2: unsaved edits survive a script finishing (Collect, Load, Refresh) | Reproduce P19; must pass |
| AC10 | Every string, including mapped server errors, has zh and en; no raw column names visible | i18n key check |
| AC11 | axe: 0 serious/critical issues in light and dark; text contrast ≥ 4.5:1, UI boundaries ≥ 3:1; every action works by keyboard alone; `prefers-reduced-motion` removes non-essential motion | axe + manual |
| AC12 | A full H3/H4 pass over the 21 current items takes no longer than the observed baseline (about 23 s per decision) and, by the reviewers' own report, inspecting evidence needs no page change | Timed session with 2–3 reviewers |

## 10. Open questions for 02/03, and a lightweight validation plan

1. **History in B.** Should a sanitized `decisions_log` ship in `public/data` (names, item, decision, time; notes possibly omitted)? Without it, B shows state, not history (§5).
2. Should the gate also apply in dev, or only in the published build? The brief says the room is private. I would apply it in both for one consistent flow [I].
3. Is ETtoday's own outlet row meant to be reviewed, or should it be excluded server-side? Either way, it must not stay an invisible draft (P2).
4. Should the existing per-item ReviewActions remain on Main pages once the room exists? Recommendation [I]: remove them from management surfaces and keep a "Review in control room" link in dev, so management pages stay calm and there is one place to decide.

**Validation, before build sign-off** (about 30 min each, 2–3 of Peter, Adam, Calista, Bella, Helena, on a clickable build with the stand-in runner):
- (a) 5-second test of the status strip (AC3).
- (b) Second-sign three items.
- (c) Request changes on one card and get the revision re-reviewed (AC5).
- (d) Keep or drop 20 inbox rows by keyboard.
- (e) In the published build, answer "what is still waiting and on whom?" (J8).

Record time on task, errors and the points where people hesitated.
