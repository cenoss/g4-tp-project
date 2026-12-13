# 03 · UX architecture: the analyst control room

Author: UX Architect · 2026-12-11 · Inputs: `00-brief.md` (fixed), `01-ux-research.md` (requirements M/S/C, states A/A0/A1/A2/B, gate failures G1–G8, AC1–AC12), the code as of `fb8e26e` plus the uncommitted working tree.
Scope: routes, shell, modules, gate, data model, state machine, server deltas, i18n keys, deploy, docs and tests. Layout, visual hierarchy, key map and copy tone belong to `02-ui-design.md`; where this document names a key or a string, 02 may change the wording but not the mechanism.

---

## 0. Decisions (fixed by the lead, plus the two left to me)

| # | Decision | Source |
|---|---|---|
| D1 | The control room is the only place to review. Per-item controls (`ReviewActions`, `ReviewList`) leave the management pages. The existing read-only tags (`DraftTag`, `RejectedTag`, approval labels) stay. | Lead |
| D2 | ETtoday's own outlet row is a queue item like any other. | Lead |
| D3 | The access-code gate applies whenever `REVIEW_ACCESS_CODE` is set at build or dev start, in dev and on the published site. If it is unset, the room is not offered at all (no route, no nav entry, no history file, no room chunk loaded). | Lead |
| D4 | **A cleaned decisions log ships, without notes.** At build time (and live in dev) `data_staging/decisions_log.csv` becomes `data/decisions.json` with `time, reviewer, item, decision, job` only. | Mine, §6 |
| D5 | **Write code stays dev-only.** Everything that calls the review server sits behind `import.meta.env.DEV` in lazy chunks, as today. The published bundle holds the read-only room and nothing that can reach `/review-api`. | Mine, §7 |

### Why D4 (publish a cleaned log)
1. The brief asks for "the decisions history from the published data" in state B. Without a log, B can only show current sign-offs (research §5).
2. Names and times are not new exposure. `approved_by` already publishes reviewer names in `public/data/*.json`. `data_staging/decisions_log.csv` is committed (`.gitignore` whitelists it) to a **public** repository, notes included.
3. Notes are the risky part, so they are dropped. They are free text, may be candid, and are only useful in context. The current rejection reason and change request are already on the record (`rejected_reason`, `change_request.note`); the inspector shows them from there. Old notes stay in the CSV.
4. The log is known to be incomplete (the W48 brief has no line). The file carries `complete: false` and the UI says the record fields are the source of truth (§5.6).
5. The file is generated from one committed source by the build. No second copy is committed, and the server code that writes the log does not change.

Flag for the lead (not a blocker): the committed CSV already makes every note public. The README section in §11 says so and asks the team to keep notes factual.

### Why D5 (write code dev-only)
1. B is read-only by product decision. Shipping write UI to a place where it can never work only creates the risk of rendering a live-looking control (AC7).
2. The published site has no route to the server. `/review-api` exists only on the Vite dev server's proxy. On GitHub Pages it is a 404. A build gains nothing from write code.
3. It keeps a testable invariant: `dist/` contains no `review-api` and no `x-review-pin` (§13.3).
4. Cost: state A needs `npm run dev`, not `vite preview`. That is today's workflow and the README already says so.

---

## 1. Routes, entry and exit

### 1.1 Hash grammar (uses the existing `lib/route.js`, no router added)

| Hash | Sub-view | Dev | Published |
|---|---|---|---|
| `#/review` | Queue with inspector (default) | ✓ | ✓ read-only |
| `#/review/history` | Decisions timeline | ✓ (live log) | ✓ (`data/decisions.json`) |
| `#/review/runs` | Agent jobs | ✓ (A/A0/A2), "local server" panel in A1 | "available on the local review server" panel |
| `#/review/inbox` | H2 inbox | ✓ (A/A0), panel in A1 | "available on the local review server" panel |

Query keys (all optional, all shareable, C1):
- `item=<id>`: the selected item, e.g. `item=rec:REC-003`, `item=outlet:ETtoday:2026-12-06`. Ids are the server's ids (`items.mjs` `itemId`).
- `bucket=first|second|changes|rejected|done`: queue filter.
- `who=mine|waiting`: S1 filter (needs a signed-in reviewer; ignored otherwise).
- `kind=verdict|outlet|rec|brief`: kind filter.
- `open=`: the existing panel stack (`PanelProvider`), so evidence opens in the shared drawer.

Use `setQuery(patch)` (replace) for selection and filters, so Back does not step through every item. Sub-view changes use `navigate(buildHash('review', sub, query))` (push).

**Section ids must not collide with the room's DOM ids.** `Shell` scrolls to `document.getElementById(route.section)` on route change (`App.jsx:178`). Do not give any element in the room the ids `history`, `runs` or `inbox`.

**Old links.** `#/runs` and `#/inbox` redirect (replace) to `#/review/runs` and `#/review/inbox`. If the room is disabled, they go to Harbor as now.

### 1.2 Fail-closed routing (D3)
- `src/review/gateConfig.js` exports `REVIEW_GATE` (64-hex string or `null`) and `ROOM_ENABLED = REVIEW_GATE !== null`.
- `App.jsx`: `const ControlRoom = ROOM_ENABLED ? lazy(() => import('./review/ControlRoom.jsx')) : null;`
- `route.view === 'review'` with `ROOM_ENABLED` false is rewritten to `#/harbor` (replace). Same fallback as an unknown view, but the URL no longer shows a dead route.
- Check after building without the key: `dist/` holds no room chunk and no `data/decisions.json` (§13.3). `REVIEW_GATE` is a `define` constant, so the dead `import()` branch is removed. If Rollup still emits the chunk, it is harmless (read-only code over public data), but record that in the PR.

### 1.3 Entry (never in the management nav while locked)
- **Locked visitors see no entry point.** That covers the management sidebar, the top nav, the command palette and the shortcut sheet. Analysts open the room by URL (`…/#/review`, bookmarked or shared as a deep link).
- **Unlocked in this browser session:** one quiet "Control room" link appears in the sidebar (`NavLinks`, a new group `navGroupAnalysts`), and the command palette gains an "Open control room" item. Both read `useUnlocked()` (§3.4), so they appear and disappear without a reload.
- The top bar (`.topnav`) never shows the room. The management surface stays calm.
- Optional per-item jump: `ReviewLink` (§8.2) replaces each removed `ReviewActions` and renders only when unlocked and not already in the room.

### 1.4 Exit
- "Back to dashboard" in the room header goes to the management hash the analyst came from, stored in `sessionStorage['psd.review.return']` when the view changes from a non-room view to `review`, else `#/harbor`.
- "Lock" clears the gate unlock and the stored PIN (§3.5, §4), then shows the gate on the same URL. The reviewer name and any inbox draft are kept; they are not secrets.
- Esc never leaves the room. It closes dialogs, drawers and forms, as elsewhere.

### 1.5 Its own shell, inside the shared providers
The room replaces the management `.shell` markup (sidebar, top bar, Summary/Detail switch) with its own frame. It **keeps the provider tree**, because the shared evidence drawer (`PanelHost`) needs `DashContext`, `WatchProvider`, `TrackingProvider` and `PanelProvider` (`PanelHost.jsx:5-6`).

```
App
└─ I18nProvider
   └─ Shell (App.jsx)                       theme, data, route, palette, shortcut sheet
      └─ DashContext → Toast → Tracking → Watch → PanelProvider
         ├─ skip link (#main)
         ├─ inRoom ? <Suspense><ControlRoom display={<Display/>} onLeave=…/></Suspense>
         │         : <div className="shell"> … management … </div>
         ├─ NavSheet (management only)
         ├─ PanelHost            (shared: evidence, moves, cards open in the same drawer)
         ├─ CommandPalette       (shared)
         └─ ShortcutSheet        (shared; the room adds its section, see §9)
```

- `ReviewGate` (the old dev-only provider wrapper around the whole app) is **removed** from `App.jsx`. The review provider now mounts **inside** the room, after unlock. Management pages make no review-server traffic and do not depend on `ReviewContext`.
- `Display` (language and theme `Segmented`) stays defined in `App.jsx` and is passed to the room as a `display` element prop. That avoids a new shared file.
- The room's `<main id="main">` holds one `h1` per sub-view, so the existing focus-on-route-change effect (`App.jsx:181-185`) keeps working.
- Document title: `t('navRoom') · t('appName')`, added to the title map in `App.jsx:191`.
- The room always reads `allData` (with rejected items), never the Summary-filtered `data`. Summary/Detail does not apply in the room.
- The room always shows evidence ids. `Ids` gets an `always` prop (§8.1), replacing its `review.available` condition.

---

## 2. File and module structure

Legend: **new**, *moved*, ~~retired~~, (edit). Files marked **dirty** have uncommitted user changes: make surgical, hunk-sized edits only (see §12).

```
dashboard/
├─ vite.config.js                         (edit) loadEnv, gate hash → define, decisions plugin, REVIEW_PORT fix
├─ .env.example                           (edit) REVIEW_ACCESS_CODE block
├─ README.md                              (edit) "Review control room" section replaces "Review mode"
├─ scripts/review/
│  ├─ decisions.mjs                       new   publishDecisions(csvText) → { generated, complete:false, rows }
│  ├─ decisions.test.mjs                  new
│  ├─ items.mjs                           (edit) ReviewError(message, status, code); codes on throws
│  ├─ jobs.mjs                            (edit) codes on throws; job.fields = { [itemId]: [field…] }
│  ├─ inbox.mjs                           (edit) codes on throws
│  ├─ server.mjs                          (edit) POST /api/session; error body carries code
│  └─ server.test.mjs                     (edit) new cases (§13.1); existing cases unchanged
├─ src/
│  ├─ App.jsx                             (edit) room branch, aliases, nav entry when unlocked, ReviewGate removed
│  ├─ lib/
│  │  ├─ data.js                          (edit) reload() resolves when the reload has actually finished
│  │  ├─ gate.js                          new   pure: normalize, material, digest, check, storage helpers
│  │  ├─ gate.test.mjs                    new
│  │  ├─ queue.js                         new   pure: items, buckets, counts, filters, next, history, rule checks
│  │  ├─ queue.test.mjs                   new
│  │  ├─ reviewConn.js                    new   pure reducer: connection/session state machine + derived room state
│  │  ├─ reviewConn.test.mjs              new
│  │  ├─ reviewErrors.js                  new   ERROR_CODES (shared with the server), errorKey(code)
│  │  ├─ inboxDraft.js                    new   pure: merge edits over reloads, sent-snapshot clearing, apply summary
│  │  ├─ inboxDraft.test.mjs              new
│  │  └─ i18n.jsx                         (edit, dirty) append keys (§10) to en and zh; delete nothing
│  ├─ components/
│  │  ├─ ui.jsx                           (edit, dirty) Ids: `always` prop replaces review.available; drop useReview import
│  │  ├─ cards.jsx                        (edit) ReviewActions → ReviewLink
│  │  ├─ CommandPalette.jsx               (edit) "Open control room" when unlocked
│  │  └─ Shortcuts.jsx                    (edit) export isTyping; useGlobalKeys({ inRoom }) pauses h/p/w/v/d in the room
│  ├─ views/
│  │  ├─ Harbor.jsx                       (edit, dirty) ReviewActions → ReviewLink (one line + import)
│  │  ├─ WatchBrief.jsx                   (edit, dirty) ReviewActions → ReviewLink; TriggersFired uses `detail` only
│  │  └─ harbor/
│  │     ├─ Transponder.jsx               (edit) ReviewActions → ReviewLink
│  │     └─ RadioSatellite.jsx            (edit) remove the review-mode "awaiting approval" list; keep the stillInReview tag
│  ├─ charts/FrameworkViews.jsx           (edit, dirty) remove the two ReviewList lines + import
│  └─ review/                             the room
│     ├─ context.js                       (edit) ReviewContext, PUBLISHED value, useReview
│     ├─ gateConfig.js                    new   REVIEW_GATE / ROOM_ENABLED from __REVIEW_GATE__
│     ├─ gateStore.js                     new   useUnlocked(), unlock(), lock(): sessionStorage + memory fallback
│     ├─ ReviewLink.jsx                   new   quiet "review in control room" link (main bundle, tiny)
│     ├─ ControlRoom.jsx                  new   lazy default: Gate → provider → frame → sub-view
│     ├─ GateScreen.jsx                   new
│     ├─ RoomFrame.jsx                    new   header (StatusStrip, identity slot, display, Lock, Back), sub-nav, live region
│     ├─ StatusStrip.jsx                  new   read-only; from context + queue counts
│     ├─ QueueView.jsx                    new   list + filters + inspector; selection and next-item focus
│     ├─ ItemInspector.jsx                new   read-only detail of one item; hosts the DecisionPanel slot
│     ├─ HistoryView.jsx                  new
│     ├─ LocalOnly.jsx                    new   "available on the local review server" panel (B and A1)
│     ├─ useDecisionsLog.js               new   fetch data/decisions.json; refetch on demand
│     ├─ slots.jsx                        (edit) dev-only lazy write pieces; published fallbacks
│     ├─ room.css                         new   room-only styles, imported by ControlRoom (keeps dirty styles.css untouched)
│     └─ write/                           dev-only: imported ONLY by slots.jsx
│        ├─ api.js                        *from ReviewProvider.jsx* call() with timeout, code-aware errors
│        ├─ ReviewProvider.jsx            *moved + rewritten*: poller, session, writes, jobs, announce
│        ├─ SignIn.jsx                    *from ReviewBar.jsx*
│        ├─ DecisionPanel.jsx             *from ReviewActions.jsx*
│        ├─ RunsView.jsx                  *from Runs.jsx*
│        └─ InboxView.jsx                 *from Inbox.jsx*, with the data-loss fixes
│     ~~ReviewActions.jsx~~ ~~ReviewBar.jsx~~ ~~Runs.jsx~~ ~~Inbox.jsx~~ ~~ReviewProvider.jsx~~ (moved into write/, then deleted)
└─ .github/workflows/deploy-pages.yml     (edit) secret → build env
```

Rules for the boundary:
- `src/review/write/**` is imported only from `src/review/slots.jsx`, and only through `import.meta.env.DEV ? lazy(() => import(…)) : null`. Check: `grep -rn "review/write" src | grep -v slots.jsx` is empty.
- Pure logic lives in `src/lib/*.js` so `npm test` (`node --test scripts/ src/lib/`) covers it without changing `package.json`. `package.json` is dirty and needs no change: no new dependencies, same test script.
- `src/lib/reviewErrors.js` is imported by both the client and `scripts/review/*.mjs`. `jobs.mjs` already imports `src/lib/model.js`, so this direction is established.

---

## 3. The gate

### 3.1 Build/dev-time injection (`vite.config.js`)

```js
import { createHash } from 'node:crypto';
import { defineConfig, loadEnv } from 'vite';
import { gateMaterial } from './src/lib/gate.js';
import { decisionsPlugin } from './scripts/review/decisions.mjs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');           // .env files + process.env (CI secret wins)
  const code = (env.REVIEW_ACCESS_CODE ?? '').normalize('NFC').trim();
  const gate = code ? createHash('sha256').update(gateMaterial(code), 'utf8').digest('hex') : null;
  console.info(`[review] control room ${gate ? 'on' : 'off: REVIEW_ACCESS_CODE is not set'}`);
  if (gate && code.length < 16) console.warn('[review] REVIEW_ACCESS_CODE is short; use a long passphrase (see .env.example)');
  return {
    plugins: [react(), tailwindcss(), decisionsPlugin({ enabled: !!gate, staging: env.ETL_STAGING })],
    base: './',
    define: { __REVIEW_GATE__: JSON.stringify(gate) },
    server: { proxy: { '/review-api': { target: `http://127.0.0.1:${env.REVIEW_PORT || 39217}`, rewrite: (p) => p.replace(/^\/review-api/, '/api') } } },
  };
});
```

Rules:
- **Never** put the plain code into `define`, `import.meta.env`, a log line or an emitted file. Print only "on" or "off".
- Keep `envPrefix` at its default `VITE_`. `REVIEW_ACCESS_CODE` has no prefix, so Vite never exposes it as `import.meta.env.*`. The README and `.env.example` warn never to rename it `VITE_REVIEW_ACCESS_CODE`.
- Fix while here: the proxy read `process.env.REVIEW_PORT`, but Vite does not load `.env` into `process.env`. A `REVIEW_PORT` in `.env` moved the server (which uses `process.loadEnvFile`) but not the proxy. Use `env.REVIEW_PORT`.
- `gate.js` must have no browser globals at module top level, because `vite.config.js` imports it in Node.

### 3.2 Hash scheme (`src/lib/gate.js`)
- `GATE_CONTEXT = 'et-lighthouse/review-room/v1\n'` is a fixed domain-separation prefix. It stops generic precomputed tables. It is not a secret and not a defence against a targeted brute force; §11 says so.
- `normalizeCode(s) = String(s ?? '').normalize('NFC').trim()`. Codes are case-sensitive, inner spaces count, and the same rule applies at build and in the browser.
- `gateMaterial(code) = GATE_CONTEXT + normalizeCode(code)`, encoded as UTF-8 on both sides (`createHash().update(_, 'utf8')` and `TextEncoder`).
- Digest is SHA-256, lowercase hex, 64 chars.

```js
export async function checkCode(input, expected, { subtle = globalThis.crypto?.subtle } = {}) {
  if (!expected) return 'disabled';                 // room not offered (never reached in practice)
  const code = normalizeCode(input);
  if (!code) return 'empty';                        // G2: no hashing attempted
  if (!subtle) return 'unsupported';                // G3: insecure context; never fails open
  try {
    const hex = await digestHex(gateMaterial(code), subtle);
    return hex === expected ? 'ok' : 'wrong';       // G1
  } catch { return 'unsupported'; }
}
export const gateSupported = (g = globalThis) => !!g.crypto?.subtle && g.isSecureContext !== false;
```

A timing-safe comparison is pointless client-side (the expected hash is in the bundle), so use plain `===`.

### 3.3 Gate screen behaviour (`GateScreen.jsx`; visuals in 02)
| Case | Behaviour |
|---|---|
| Render | If `!gateSupported()`, show the G3 message at once (`gateUnsupported`) and keep the submit disabled. The field still renders, so the analyst sees what is blocked. |
| G2 empty submit | `gateEmpty` on the field (`aria-invalid`, `aria-describedby`). Focus stays. No hash. |
| G1 wrong | Wait a fixed 600 ms with the button busy (`gateChecking`), then `gateWrong`, keep focus, select the text. No lockout or counter. |
| ok | `unlock(expected)` → the room mounts on the **same URL** (deep link kept, G6) → focus goes to the room `h1`, or to the inspector heading when `item=` is set. |
| G4 storage blocked | `unlock` returns `{ persisted: false }`. The room opens and a one-line `gateNoStorage` notice shows in the frame. A reload asks again. |
| G5 code rotated | The stored value is the hash, so on load `stored !== REVIEW_GATE` → locked → gate. Nothing to migrate. |
| G7 server down after unlock | Not a gate concern. The room opens in A1 or B (§5). |
| G8 PIN wrong | Not a gate concern. It is handled by the session state (§5.3). |
| Unset key (D3) | The gate never renders: there is no route. |

The gate screen is a `<form>` with one labelled `type="password"` input, `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"` and a submit button. Enter submits.

### 3.4 Unlock state (`src/review/gateStore.js`)
- Key `sessionStorage['psd.review.gate.v1']` holds the expected hash string.
- `isUnlocked() = memory === REVIEW_GATE || safeGet(KEY) === REVIEW_GATE`.
- `unlock(hash)`: set `memory = hash`; try `sessionStorage.setItem`; return `{ persisted }`.
- `lock()`: clear memory and the key; also clear the PIN from `psd.review.session.v1` (keep `reviewer`).
- `useUnlocked()` is a `useSyncExternalStore` over an in-module emitter plus the `storage` event, so the sidebar link and the palette item react at once.
- The storage helpers take the storage object as an argument (`readUnlocked(storage, expected)`, `writeUnlocked(storage, expected)`) and live in `src/lib/gate.js`, so they are unit-tested with a fake or throwing storage.

### 3.5 What the gate is not
It hides the room from casual visitors and keeps the code out of the bundle text. It does not protect data: `public/data/*.json` and `data/decisions.json` are public files, and the hash can be brute-forced offline. The UI never says "secure" or "protected" (research §6). §11 has the README and `.env.example` text.

---

## 4. Credentials and session storage

| Key (`sessionStorage`) | Value | Written by | Cleared by |
|---|---|---|---|
| `psd.review.gate.v1` | gate hash | gate unlock | Lock, tab close, code rotation (mismatch) |
| `psd.review.session.v1` | `{ reviewer, pin }` (existing key and shape) | SignIn | Lock clears `pin`; Sign out clears both |
| `psd.review.inbox.v1` | `{ edits: { "<kind>:<id>": { col: value } } }` | InboxView on every edit | successful save of those rows; Discard |
| `psd.review.return` | management hash | App on entering the room | never (overwritten) |

The PIN is kept in `sessionStorage`, as today. The room does not widen that exposure. `localStorage` is not used for any review credential.

---

## 5. Connection, session and room state

### 5.1 Pure reducer (`src/lib/reviewConn.js`)

```
state = {
  mode: 'published' | 'local',
  conn: 'published' | 'probing' | 'online' | 'offline',
  server: { reviewers, required, running, halted } | null,
  session: 'signed_out' | 'checking' | 'signed_in' | 'pin_rejected',
  lastOkAt: number | null,
}
events:
  PROBE_OK(status)    conn → online; server = status
                      (if it was offline/probing and a reviewer and PIN are stored → caller sends SESSION_CHECK)
  PROBE_FAIL          conn → offline; server = null              (session kept, but canWrite becomes false at once)
  WRITE_NET_FAIL      same as PROBE_FAIL                         (a write that hit a network error or a 5xx from the proxy)
  SESSION_CHECK       session → checking
  SESSION_OK          session → signed_in
  SESSION_REJECTED    session → pin_rejected                     (POST /api/session or any write returned 401 pin_wrong)
  SIGN_OUT            session → signed_out
```

Derived values (pure functions, unit-tested):

```js
roomState(s)   = s.mode === 'published' ? 'B'
               : s.conn !== 'online'     ? 'A1'        // 'probing' renders as A1 with the "checking" label
               : s.session === 'signed_in' ? 'A' : 'A0';
halted(s)      = s.conn === 'online' && !!s.server?.halted;          // A2 is a flag on A/A0, not its own state
canWrite(s, { isSample, reviewer }) = s.mode === 'local' && s.conn === 'online'
               && s.session === 'signed_in' && !!reviewer && !isSample;
canRun(s, ctx) = canWrite(s, ctx) && !halted(s) && !s.server?.running;
lockReason(s, ctx) → 'published' | 'offline' | 'checking' | 'signed_out' | 'pin_rejected' | 'sample' | null
```

`lockReason` drives the visible explanation next to every locked action (M4, P10). No reason may be shown only through `title`.

**Sample mode guard (new finding).** With `?data=sample` the room would show the fictional data set, while the server writes to the real files. Ids could overlap (`rec:REC-003`). So `canWrite` is false in sample mode, with the reason `lockSample`.

### 5.2 The one poller (`write/ReviewProvider.jsx`, dev only)
- **Tick every 3 s** while the document is visible: `GET /status`. When `conn === 'online'`, also `GET /jobs` in parallel. That one jobs poller replaces the separate 2-second pollers in Runs and Inbox (C3, P18).
- **GET timeout 2.5 s** (`AbortController`). A timeout, network error, non-2xx, or a body without `ok: true` counts as `PROBE_FAIL`. The Vite proxy answers 500 when the server is down, so that is covered.
- **One failure goes offline.** No retry streak: the server is local, and a false "offline" costs one tick while a false "online" risks deciding into a void.
- **Detection bound (AC6):** worst case = interval + timeout = 3 + 2.5 = **5.5 s ≤ 10 s**. On `PROBE_FAIL`, every write control re-renders disabled in the same React commit, because they all read `canWrite`.
- **Pause** the interval on `visibilitychange → hidden`. On `visible`, `window focus`, the Retry button, and after every write, tick at once.
- **While offline** keep ticking at 3 s, so a server started later is picked up without a reload (P3). On `offline → online` with a stored reviewer and PIN, send `POST /api/session` silently to re-verify.
- **Writes** use a 15 s timeout. A network error or 5xx dispatches `WRITE_NET_FAIL` and maps to `err_offline`. A 401 dispatches `SESSION_REJECTED`. The form keeps its text in every failure case (G8).
- **Announcements:** one polite live region in `RoomFrame`. The provider calls `announce()` **only on transitions**: online↔offline, a job starting, finishing or failing, halted becoming true, and a decision done. Polling errors never re-announce (P18).

### 5.3 Sign-in (A0 → A) and the PIN check
- `SignIn` (from `ReviewBar`) offers the reviewer from `server.reviewers` and the PIN. Submit sends `POST /api/session` with `{ reviewer }` and the `x-review-pin` header.
- 200 → `SESSION_OK`. 401 → `SESSION_REJECTED`, shown next to the PIN field (`pinRejected`). 403 → `err_not_reviewer`.
- This new endpoint (§6.4) writes nothing. It moves the PIN check from "first write" to sign-in (P5, G8).
- The signed-in name is part of the status strip at all times (research §1, S6). "Switch reviewer" is Sign out followed by SignIn.

### 5.4 Data refresh after writes
- `lib/data.js` `reload()` today resolves after a fixed 300 ms whether or not the load finished. Change it to resolve when the reload triggered by that call has set its state: keep a ref of pending resolvers and resolve them at the end of the effect run for the new `tick`. Callers are unchanged, and `await reload()` becomes reliable.
- After a decision: `await post('/decide')` → `await reload()` → `decisions.refetch()` → compute next item (§5.5).
- After a job leaves `running` (seen by the poller as `running` changing from an id to null): `reload()` and `decisions.refetch()`. Only when the finished job was a `script` job does the provider also bump `inboxEpoch` so InboxView reloads its rows (§9.3).

### 5.5 Focus after a decision (AC4, M12)
1. Before sending, remember the queue order (ids) and the current index.
2. After the reload, recompute `reviewQueue(allData)`. Call `nextActionable(items, currentId, reviewer)`: the first item after the current one, in queue order and wrapping, that the reviewer can act on (`bucket ∈ {second, first, changes}` and not signed by them). Return `null` if none.
3. `setQuery({ item: next?.id ?? null })`, then focus the inspector heading (`tabIndex=-1`). If `null`, focus the queue heading and announce `queueAllDone`.
4. A second sign-off is therefore: focus item → Approve (1) → focus lands on the next item. With the confirm-free approve path that is 1–2 actions, inside AC4's ≤ 3.

---

## 6. Data model

### 6.1 Queue items (`src/lib/queue.js`)

```js
export const FULL_REVIEW = 2;                                  // re-export of lib/approval.js
export const KIND_ORDER = ['verdict', 'outlet', 'rec', 'brief'];
export const BUCKET_ORDER = ['second', 'first', 'changes', 'rejected', 'done']; // priority order (research §3)
export const OWNER = { verdict: 'research-synthesist', outlet: 'research-synthesist', rec: 'business-strategist', brief: 'business-strategist' };
export const ITEM_KEY = {                                      // must equal scripts/review/items.mjs KINDS[k].key
  verdict: (r) => `${r.platform}:${r.rated_date}`,
  outlet:  (r) => `${r.outlet}:${r.rated_date}`,
  rec:     (r) => r.rec_id,
  brief:   (r) => r.week,
};

/** Every reviewable item: the CURRENT round of each platform and outlet (incl. ETtoday), every card, every brief. */
export function reviewQueue(data) → Item[]
// Item = { id, kind, key, record, status, approvals, bucket, need, owner, round }

export const signOffs = (r) => r.approvals ?? approversOf(r.approved_by);   // W48 brief has only approved_by
export function bucketOf(r) {
  const status = r.status ?? 'draft', n = signOffs(r).length;
  if (status === 'rejected') return 'rejected';
  if (r.change_request) return 'changes';                       // applyDecision clears approvals when it sets this
  if (n >= FULL_REVIEW) return 'done';
  if (n === 1) return 'second';                                 // approved-by-one OR draft with one of two
  return 'first';
}
export const needOf = (bucket, r) => (['first', 'second', 'changes'].includes(bucket) ? FULL_REVIEW - signOffs(r).length : 0);
```

Sources and rules:
- Verdicts: `verdictBoard(data.verdicts).map((p) => p.current)`. Outlets: `outletBoard(data.outlets).map((o) => o.current)`, **which includes ETtoday** (D2, P2). Older rounds are history, not queue items, which matches the server's fresh-run scope (`jobs.mjs` `draftItems`, "newest round only").
- Cards: `data.recommendations`. Briefs: `data.watch_briefs`.
- Missing or failed files (`errors[key]`) contribute no items, and `queueCounts` returns `incomplete: ['recommendations', …]`. The strip then shows `countsIncomplete` and never presents a partial total as complete.
- **The outstanding count is independent of `REQUIRED_APPROVALS`.** H4's two-member rule means an approved-by-one item still needs a second sign-off, whatever the night's setting. So B (which cannot know `required`) and A compute the same number. In A, `server.required` is shown as context only.
- Status `approved` with zero sign-offs is a data fault. Put it in `first` with `inconsistent: true` for the inspector to flag.
- Sort: `BUCKET_ORDER`, then `KIND_ORDER`, then key ascending. Briefs are ordered by week ascending, because older drafts block nothing but are older debt; 02 may present groups differently, but `nextActionable` uses this order.

```js
export function queueCounts(items) → { first, second, changes, rejected, done, open, outstanding, total, incomplete }
// open = first + second + changes; outstanding = Σ need
export function forReviewer(items, name) → { canSign: Item[], waiting: Item[] }
// canSign: open && !approvals.includes(name); waiting: open && approvals.includes(name)
export function nextActionable(items, fromId, name) → Item | null
```

**Counts this must reproduce with today's `public/data` (AC1):**

| | n | Items |
|---|---|---|
| first | **8** | `outlet:ETtoday:2026-12-06`; `rec:REC-002`, `003`, `004`, `006`; `brief:2026-W45`, `W46`, `W47` |
| second | **13** | `verdict:Google/Meta/LINE/YouTube:2026-12-06`; `outlet:NOWnews/TVBS/SETN:2026-12-06`; `rec:REC-001`, `005`, `007`, `008`, `009`; `brief:2026-W48` (from `approved_by: "Peter"`, no `approvals` array) |
| changes / rejected / done | 0 / 0 / 0 | |
| **open** | **21** | |
| **outstanding** | **29** | 8 × 2 + 13 × 1 |
| `forReviewer(…, 'Peter')` | canSign 8, waiting 13 | |
| `forReviewer(…, 'Adam')` | canSign 21, waiting 0 | |

### 6.2 Rule checks for the inspector (M3)
`ruleChecks(item, data) → string[]` returns issue codes. It mirrors the server's `checkRevised` so the analyst sees on screen what the server would refuse:
- verdict: `verdictFor(coop, comp) !== verdict` → `rule_verdict_mismatch`
- outlet, rival only: monitoring mismatch → `rule_monitoring_mismatch`; likelihood mismatch → `rule_likelihood_mismatch` (from `outletBoard`'s `mismatch` inputs)
- rec: `cardIssues(r, verdictBoard(data.verdicts))` → existing `issue_*` codes (existing i18n keys)
- brief: a move whose `event_id` is not in `events` → `rule_brief_unknown_event`; `rec_ids` not in the cards → `rule_brief_unknown_card`; one of `headline_en`/`headline_zh` missing → `rule_missing_language`
- any: an evidence id not among the verified event/figure ids → `rule_unknown_evidence`

### 6.3 History (`data/decisions.json`, D4)

Generated by `scripts/review/decisions.mjs`:

```js
export function publishDecisions(csvText, now = new Date()) → {
  generated: ISO, complete: false,
  rows: [{ time: ISO, reviewer: 'Peter', item: 'rec:REC-001', decision: 'approve', job: null }],
  dropped: <int>      // malformed rows skipped
}
```

- Parse with `papaparse` (existing dependency), header row `time,reviewer,item_id,decision,note`. **The `note` column is never read into the output.**
- Keep a row only if: `time` parses as a date; `decision ∈ {approve, reject, request_changes, revised, apply-review}`; `reviewer` matches `/^[A-Za-z][A-Za-z-]{0,39}$/` (a first name or an agent slug); `item` matches `/^(verdict|outlet|rec|brief):[^\s,]{1,80}$/` or equals `inbox`.
- `job`: only for `revised` and `apply-review` rows, taken as the first `/^J-[\dA-Za-z-]+/` match in the note. Nothing else from the note is used.
- `decisions.mjs` imports nothing from `items.mjs` or `collect/config.mjs`. Importing those would load `.env` and validate `EVENTS_*` inside Vite's config process, so a bad date in `.env` would break `npm run dev`. A test asserts that every `REVIEWERS` and `AGENTS` value passes the reviewer pattern.

`decisionsPlugin({ enabled, staging })`, exported from the same file:
- CSV path: `${staging || '<repo>/data_staging'}/decisions_log.csv`. A missing file gives `rows: []`.
- `configureServer`: if enabled, middleware at `/data/decisions.json` re-reads the CSV on **every request** (live in state A, `cache-control: no-store`).
- `generateBundle`: if enabled, `this.emitFile({ type: 'asset', fileName: 'data/decisions.json', source })`. It does not clash with `public/data/` (no such file there). It is not added to the manifest's `DATA_FILES`, so the checksums and `rebuildManifest` are untouched.
- In CI the CSV is present, because it is committed.

Client (`useDecisionsLog.js`): `fetch(\`${import.meta.env.BASE_URL}data/decisions.json\`, { cache: 'no-cache' })` gives `{ status: 'ready'|'missing'|'failed', rows, refetch }`. In sample mode (`SAMPLE_MODE`) it is `missing` without fetching.

`queue.js` helpers:
```js
export function itemHistory(id, rows) → rows for id, newest first
export function revisedFlag(id, rows, jobs?) → { at, agent, job, fields? } | null
// latest row for id is 'revised' and no later 'approve'/'reject'/'request_changes'. fields from jobs (A only, §6.4)
export function logGap(item, rows) → boolean
// item.approvals has a name with no matching 'approve' row since the last clearing event (W48 → true)
```

The inspector shows sign-offs **from the record** (source of truth), the timeline **from the log**, and a `logGap` note where they disagree. HistoryView lists all rows newest first, filterable by item, reviewer and decision. When the file is `missing`, both fall back to "current sign-offs" with `historyUnavailable`.

### 6.4 Server deltas (small, backwards compatible)
1. **Error codes.** `class ReviewError { constructor(message, status = 400, code = 'bad_request') }`. The server's catch sends `{ ok: false, error, code }`. Existing message text does not change, so existing assertions keep passing. Codes come from `src/lib/reviewErrors.js` `ERROR_CODES`:

| code | status | thrown at |
|---|---|---|
| `pin_wrong` | 401 | `server.mjs` PIN check |
| `not_local` | 403 | Host check |
| `not_reviewer` | 403 | `applyDecision` unknown reviewer; `/scripts` and `/runs` "Pick a reviewer first"; `/session` |
| `only_peter` | 403 | `/scripts` apply-review |
| `already_full` | 409 | "Already approved by two members" |
| `rejected_needs_changes` | 409 | approve on rejected |
| `already_signed` | 409 | same reviewer twice |
| `reason_required` / `note_required` | 400 | reject / request changes without text |
| `unknown_item` / `item_missing` | 400 / 404 | `parseId`, `locate`, inbox row not in review.csv |
| `job_missing` / `job_running` / `job_not_queued` / `halted` | 404 / 409 / 409 / 409 | `runner.run` |
| `bad_request` | 400 | unknown decision/agent/script, bad Keep/Drop value, body not JSON |
| `body_too_large` / `not_found` / `method_not_allowed` | 413 / 404 / 405 | server plumbing |
| `server_error` | 500 | anything else |
| `offline`, `timeout` | client only | `write/api.js` |

   `errorKey(code) = ERROR_CODES.includes(code) ? \`err_${code}\` : 'err_server_error'`. The raw English message is kept for an optional "technical detail" disclosure only. Job failure messages stored in `job.message` stay raw English inside the log disclosure; the job **status** is translated (`job_*`).

2. **`POST /api/session`.** After the PIN check: `if (!REVIEWERS.includes(body.reviewer)) throw not_reviewer; send 200 { ok: true, reviewer }`. It writes nothing and logs nothing.

3. **Changed fields per job (M5).** `applyRevision` already returns the changed field names; `applyReply` discards them. Collect them into `job.fields = { [itemId]: string[] }` (empty object by default, persisted in `jobs.json`). `job.changed` keeps its meaning (item ids). The inspector marks those fields on a revised item.

No other endpoint changes. `GET /status` and `GET /jobs` already carry `running`, `halted`, `reviewers`, `required` and the log tails.

---

## 7. Write slots (dev) and published fallbacks

`src/review/slots.jsx`:

```js
const dev = import.meta.env.DEV;
const Provider  = dev ? lazy(() => import('./write/ReviewProvider.jsx')) : null;
const SignInC   = dev ? lazy(() => import('./write/SignIn.jsx')) : null;
const Decision  = dev ? lazy(() => import('./write/DecisionPanel.jsx')) : null;
const Runs      = dev ? lazy(() => import('./write/RunsView.jsx')) : null;
const Inbox     = dev ? lazy(() => import('./write/InboxView.jsx')) : null;

export function RoomProvider({ children }) {            // build: static PUBLISHED context
  return Provider ? <Suspense fallback={null}><Provider>{children}</Provider></Suspense>
                  : <ReviewContext.Provider value={PUBLISHED}>{children}</ReviewContext.Provider>;
}
export const SignIn        = slot(SignInC);              // build: renders nothing
export const DecisionPanel = slot(Decision);             // build: renders nothing; inspector shows connPublishedNote
export const RunsPanel     = slot(Runs, LocalOnly);      // build: LocalOnly panel
export const InboxPanel    = slot(Inbox, LocalOnly);
```

`PUBLISHED` (in `context.js`) = `{ mode: 'published', conn: 'published', roomState: 'B', canWrite: false, canRun: false, lockReason: 'published', server: null, jobs: null, reviewer: '', announce: () => {} }`. Read-only components (StatusStrip, QueueView, ItemInspector, HistoryView) use only these fields, so the same code serves B and A.

In dev, the slots themselves render the A1 fallback (`LocalOnly` for runs and inbox, nothing for decisions) whenever `roomState === 'A1'`. Only `RunsView` and `InboxView` render their own controls, and those read `canWrite`/`canRun`. That satisfies M6 and AC7 in both builds.

### 7.1 Reuse, move or retire

| Existing | Fate |
|---|---|
| `review/context.js` | Kept. New value shape (§5.1). `OFF`/`available` removed once no management page reads it. |
| `review/ReviewProvider.jsx` | Moved to `write/ReviewProvider.jsx` and rewritten: reducer from `lib/reviewConn.js`, poller (§5.2), session check, `jobs` state, `decide`/`runJob`/`freshRun`/`runScript`/`saveInbox`, `announce`. `call()` moves to `write/api.js` with timeouts and `{ code }` errors. Session key and shape are kept, so a signed-in analyst stays signed in across the upgrade. |
| `review/ReviewBar.jsx` | Becomes `write/SignIn.jsx`, rendered in the room header only. It verifies the PIN on submit and shows `pin_rejected` beside the field. |
| `review/ReviewActions.jsx` `ReviewActions` | Becomes `write/DecisionPanel.jsx`, rendered only inside `ItemInspector`. It keeps the approve/reject/request-changes forms and adds: visible `lockReason` text per action; a confirm step before request changes on an item with sign-offs (`confirmClearSignoffs`, P11); the created job inline with Run now (M5); the note kept on any error (G8); errors through `errorKey`. Visual weights per 02. |
| `review/ReviewActions.jsx` `ReviewList` | Retired. The queue replaces it. |
| `review/Runs.jsx` | Becomes `write/RunsView.jsx`. It uses the provider's shared jobs state (no own interval). Item ids link to `#/review?item=…`. A running job shows elapsed time against 20 min (1 s ticker only while a job runs). Fresh-run scope comes from the queue (S5): drafts of that owner's kinds in the current round. The evidence-analyst button is labelled as tagging (`agentTagScope`, P17). |
| `review/Inbox.jsx` | Becomes `write/InboxView.jsx`, with the fixes in §9.3. |
| `review/slots.jsx` | Rewritten as above. `ReviewGate`, `ReviewActions`, `ReviewList`, `ReviewBar`, `RunsPage` and `InboxPage` exports are removed. |

---

## 8. Management pages after D1

### 8.1 Removals (exact sites)
| File | Line today | Change |
|---|---|---|
| `components/cards.jsx` | 7, 47 | `ReviewActions` → `<ReviewLink id={\`rec:${r.rec_id}\`} />` |
| `views/harbor/Transponder.jsx` | 7, 46 | → `<ReviewLink id={\`verdict:${p.platform}:${current.rated_date}\`} />` |
| `views/Harbor.jsx` **dirty** | 17, 140 | → `{brief && <ReviewLink id={\`brief:${brief.week}\`} />}` |
| `views/WatchBrief.jsx` **dirty** | 15–16, 100, 203, 222 | → `ReviewLink` at 100; drop `useReview`; `(detail \|\| review.available)` → `detail` |
| `charts/FrameworkViews.jsx` **dirty** | 22, 166, 345 | delete the import and both `ReviewList` lines (V2 drops ETtoday; the queue now covers it) |
| `views/harbor/RadioSatellite.jsx` | 7, 16, 63–69 | delete the review-mode "awaiting approval" block and `useReview`; keep `stillInReview` |
| `components/ui.jsx` **dirty** | 12, 155–157 | `Ids({ …, always = false })`: `if (!(detail \|\| always) …)`; drop `useReview` |
| `App.jsx` | 22–23, 27, 65, 89–95, 202/263, 237 | remove review imports, dev routes, the review nav group, `ReviewGate` and `ReviewBar`; add the room branch and the unlocked-only nav entry |

After this, `grep -rn "useReview\|review/slots" src --include=*.jsx` matches only files under `src/review/`.

### 8.2 `ReviewLink` (main bundle)
`ReviewLink({ id })` renders `null` unless `ROOM_ENABLED && useUnlocked() && route.view !== 'review'`. Otherwise it renders one quiet link to `buildHash('review', undefined, { item: id })`. It reveals nothing to locked visitors, and 02 decides its look. Inside the room, `ActionCard` is reused in the inspector and its `ReviewLink` renders nothing there.

Unused CSS (`.review-box`, `.review-bar`, `.review-list`) sits in the dirty `styles.css`. Leave it there for a later cleanup, not this change.

---

## 9. Sub-views: state ownership

### 9.1 Queue view
- The URL owns selection and filters (`item`, `bucket`, `who`, `kind`). Component state owns only transient UI (an open form, a busy flag).
- `const items = useMemo(() => reviewQueue(allData), [allData])`; filters apply over `items`; counts always come from the unfiltered `items`.
- Unknown `item=` (for example, decided away or a mistyped id) shows `inspNotFound` in the inspector, with the queue intact. A deep link to an older round (not in the queue) shows `inspOlderRound` and a link to the current round's id.
- Keyboard: the room registers its own handler (`useRoomKeys`) that reuses `isTyping` and the dialog/composition guards from `Shortcuts.jsx` and honours the single-key opt-in (`useSingleKey`, WCAG 2.1.4). `useGlobalKeys` takes `{ inRoom }` and skips its single-letter page keys (h/p/w/v/d) in the room, so letters stay free. `/`, `?` and Ctrl/Cmd-K keep working. The key map itself is 02's. The room adds a section to `ShortcutSheet` through a `extraSections` prop.

### 9.2 Inspector
Inputs: `item`, `allData`, decisions rows, `jobs` (A only). It renders the claim, ratings and fields (en and zh side by side for H4 kinds: `reason_*`, `action_*`, `rationale_*`, `goal_*`, `headline_*`), `ruleChecks`, evidence (`Ids always` → shared drawer), sign-offs from the record, history from the log with `logGap`, the change request (shown whatever the status, P13), the `revisedFlag` with changed fields, jobs for this item (`jobs.filter((j) => j.item === item.id)`), then the `DecisionPanel` slot. Reuse `VerdictBadge`, `Rating`, `MonitorTag`, `DraftTag`, `RejectedTag`, `ActionCard`, `LinkedText`, `Actor`.

### 9.3 Inbox: data-loss fixes (M9, M10, P19–P23)
All merge logic is pure, in `src/lib/inboxDraft.js`:

```js
mergeAfterReload(edits, rows) → { edits, dropped }
//   keep an edit only if its row still exists AND at least one edited column differs from the reloaded saved value;
//   edits for vanished rows are returned in `dropped` (announced: inboxDropped)
clearSent(edits, sent) → edits
//   after a successful save, remove only the columns whose current value equals what was sent
//   (anything typed during the request survives)
applySummary(rows, edits) → { keep, keepEvents, keepFigures, drop, fixed, undecided }
```

Behaviour:
1. **`load()` never wipes edits.** It replaces `rows`, then `setEdits((e) => mergeAfterReload(e, rows).edits)`. This removes the root cause of P19 (`Inbox.jsx:306` `setEdits({})`).
2. **Edits persist** to `sessionStorage['psd.review.inbox.v1']` on change, and are restored on mount through `mergeAfterReload`. Switching sub-view, a Vite full reload or a page refresh keeps them.
3. **Scripts are blocked while dirty.** Collect, Load inbox, Refresh list and Apply are disabled when `dirty > 0`, with the visible reason `inboxBlocked` and two actions: Save choices and Discard changes (Discard asks for confirmation). Blocking and merging are both kept as defence in depth. `build-review` already preserves `ok/note/fix_*` (`review.test.mjs`), so a merge after a script is safe even if blocking is bypassed.
4. **Reload trigger.** Reload only when a `type === 'script'` job transitions out of `running` (the provider's `inboxEpoch`), not on any job change.
5. **Apply confirmation (M10).** A modal dialog shows `applySummary`: rows kept (events, figures), dropped, rows with a fix, and undecided rows that stay in `review.csv` for next time. It states that this writes to `public/data`, signs as Peter and cannot be undone here. Confirm sends `runScript('apply-review')`. Apply needs `canRun && reviewer === 'Peter' && dirty === 0 && keep + drop > 0`. Each condition has a visible `lockReason` (`onlyPeter`, `inboxBlocked`, `applyNothing`).
6. **Labels.** Fix-column labels and placeholders use i18n keys (`fixActor`, `fixSignal`, `fixRelevance`, `fixRespondsTo`), never column names (P22). "Saved" and script results go through the live region (P23). Script status reads `t('script_<name>') · t('job_<status>')`, not `npm run …`.
7. **`beforeunload`** prompts while `dirty > 0`.

Filters, bulk selection and row keys (S4) are 02's interaction design. Hold selection as a `Set` of row keys in component state, and apply bulk Keep/Drop through the same `set()` so it lands in the draft.

### 9.4 Runs and inbox in B or A1
`LocalOnly` renders `jobsLocalOnly` / `inboxLocalOnly` and, in A1, the start command and Retry. Never a "0" (AC7, research §5). The status strip's jobs cell in B reads `jobsLocalOnlyShort`, not a count.

---

## 10. i18n keys (append to `en` and `zh` in `src/lib/i18n.jsx`)

`i18n.jsx` is dirty: **append** a block at the end of each dictionary, and do not reorder or delete existing keys. Existing keys reused unchanged: `approve`, `reject`, `requestChanges`, `rejectReason`, `changeNote`, `cancel`, `reviewer`, `pickReviewer`, `pin`, `runNow`, `logTail`, `changedItems`, `freshRun`, `jobQueue`, `noJobs`, `agentEvidence`, `agentSynthesist`, `agentStrategist`, `proLimit`, `job_*`, `collect`, `loadInbox`, `refreshList`, `applyRows`, `onlyPeter`, `keep`, `drop`, `keepOrDrop`, `saveChoices`, `inboxSaved`, `inboxEmpty`, `stagedRows`, `approvalsSoFar`, `rejectedBy`, `approvedByOne`, `approvedBy`, `issue_*`. Leave the keys that become unused (`reviewOff`, `reviewNeedsLogin`, `navRuns`, `navInbox`, `runsSub`, `inboxSub`, `awaitingApproval`, `reviewMode`) for a later cleanup.

02 may reword any string. The keys and placeholders are the contract.

| key | en | zh |
|---|---|---|
| navGroupAnalysts | Analysts | 分析師 |
| navRoom | Control room | 控制室 |
| openRoom | Open control room | 開啟控制室 |
| reviewInRoom | Review in control room | 在控制室審閱 |
| roomTitle | Review control room | 審閱控制室 |
| roomQueue / roomHistory / roomRuns / roomInbox | Queue / History / Agent runs / H2 inbox | 待審佇列／紀錄／代理人執行／H2收件匣 |
| roomBack | Back to dashboard | 返回儀表板 |
| roomLock | Lock | 上鎖 |
| gateTitle | Team area | 團隊專區 |
| gateLead | Enter the access code to open the analysts' control room. | 輸入存取碼以開啟分析師控制室。 |
| gateLabel | Access code | 存取碼 |
| gateSubmit | Open | 開啟 |
| gateChecking | Checking… | 驗證中… |
| gateEmpty | Enter the access code. | 請輸入存取碼。 |
| gateWrong | That code does not match. Check it and try again. | 存取碼不符，請確認後再試。 |
| gateUnsupported | This browser cannot run the check on this address. Open the site over https or on localhost. | 此瀏覽器無法在這個網址進行驗證。請改用 https 或 localhost 開啟。 |
| gateNoStorage | This browser will not keep the room open; a reload will ask for the code again. | 此瀏覽器不會保留開啟狀態，重新整理後需再次輸入存取碼。 |
| connPublished | Published (read-only) | 已發布（唯讀） |
| connPublishedNote | Deciding needs the local review server on Peter's Mac. | 需在 Peter 的 Mac 上啟動本機審閱伺服器才能做決定。 |
| connChecking | Checking the local review server… | 正在檢查本機審閱伺服器… |
| connOffline | Local review server not reachable | 無法連線到本機審閱伺服器 |
| connOfflineHelp | Start it with npm run review-mode, then Retry. | 請執行 npm run review-mode 後按「重試」。 |
| connRetry | Retry | 重試 |
| connOnline | Connected | 已連線 |
| connSignedOut | Connected, not signed in | 已連線，尚未登入 |
| connSignedInAs | Signed in as {who} | 目前登入：{who} |
| connRequired | Tonight one sign-off approves an item; a second is still pending. | 今晚一位成員核准即算核准；仍待第二位成員簽核。 |
| connHalted | Agent runs stopped at the Claude Pro limit. Restart the review server to run again. | 代理人執行已因 Claude Pro 上限停止。請重新啟動審閱伺服器後再執行。 |
| connLost | Local review server lost. Decisions are paused. | 與本機審閱伺服器的連線中斷，已暫停決定。 |
| connBack | Local review server is back. | 已重新連上本機審閱伺服器。 |
| signIn / signOut / switchReviewer | Sign in / Sign out / Switch reviewer | 登入／登出／切換審閱人 |
| pinChecking | Checking the PIN… | 正在確認PIN… |
| pinRejected | The team PIN was not accepted. Enter it again. | 團隊PIN未通過，請重新輸入。 |
| bucket_first | Needs a first review | 待初審 |
| bucket_second | Needs a second sign-off | 待第二位簽核 |
| bucket_changes | Changes requested | 已要求修改 |
| bucket_rejected | Rejected | 已退回 |
| bucket_done | Fully approved | 已完成核准 |
| kind_verdict / kind_outlet / kind_rec / kind_brief | Platform verdict / Outlet rating / Action card / Weekly brief | 平台判定／媒體評等／行動卡／每週簡報 |
| queueOpen | {n} items open | {n} 項待處理 |
| outstandingSignoffs | {n} sign-offs outstanding | 尚需 {n} 次簽核 |
| filterAll / filterMine / filterWaiting | All / I can sign / Waiting on another member | 全部／我可簽核／待其他成員 |
| queueEmptyBucket | Nothing here. | 這裡沒有項目。 |
| queueAllDone | Nothing left for you to sign. | 已沒有需要你簽核的項目。 |
| countsIncomplete | Counts leave out {file}, which did not load. | 計數未包含未能載入的 {file}。 |
| revisedFlag | Revised by {agent}: review again | 已由 {agent} 修訂：請重新審閱 |
| changedFields | Changed: {fields} | 已變更：{fields} |
| signedBy | Signed by {names} | 簽核：{names} |
| notSignedYet | No sign-offs yet | 尚無簽核 |
| logGap | Signed before the decisions log recorded it. | 此簽核早於決定紀錄。 |
| inspSelect | Pick an item from the queue. | 請從佇列選擇項目。 |
| inspNotFound | This item is not in the queue. | 佇列中沒有這個項目。 |
| inspOlderRound | This is an older rating round. Open the current one. | 這是較早的評等回合。開啟目前回合。 |
| inspClaim / inspRules / inspEvidence / inspSignoffs / inspHistory / inspJobs | Claim / Rule checks / Evidence / Sign-offs / History / Agent jobs | 主張／規則檢查／證據／簽核／紀錄／代理人工作 |
| rulesPass | Rule checks pass | 規則檢查通過 |
| rule_verdict_mismatch | The verdict does not follow the two ratings (PRD §2.3). | 判定與兩項評等不一致（PRD §2.3）。 |
| rule_monitoring_mismatch | Monitoring priority does not follow the two ratings. | 監測優先度與兩項評等不一致。 |
| rule_likelihood_mismatch | Response likelihood does not follow awareness, motivation and capability. | 回應可能性與察覺、動機、能力不一致。 |
| rule_brief_unknown_event | A move names an event that is not in the data. | 有動態引用了資料中不存在的事件。 |
| rule_brief_unknown_card | A move names an action card that does not exist. | 有動態引用了不存在的行動卡。 |
| rule_missing_language | One language is missing. | 缺少其中一種語言。 |
| rule_unknown_evidence | An evidence id is not a verified record. | 有證據編號不是已驗證紀錄。 |
| inspChangeNote | Change requested by {who}: {note} | {who} 要求修改：{note} |
| lockPublished | Deciding needs the local review server. | 需本機審閱伺服器才能做決定。 |
| lockOffline | The local review server is not reachable. | 無法連線到本機審閱伺服器。 |
| lockChecking | Waiting for the local review server. | 正在等待本機審閱伺服器。 |
| lockSignedOut | Sign in to decide. | 請登入後再做決定。 |
| lockPinRejected | Re-enter the team PIN to decide. | 請重新輸入團隊PIN後再做決定。 |
| lockSample | Sample data: decisions are off. | 範例資料：已停用決定。 |
| lockMine | You signed this; a different member must sign next. | 你已簽核；下一位須為其他成員。 |
| lockRejected | Rejected items reopen only through Request changes. | 已退回的項目只能透過「要求修改」重新開啟。 |
| lockFull | Two members have signed. | 已有兩位成員簽核。 |
| lockHalted | Agent runs are stopped until the review server restarts. | 審閱伺服器重新啟動前，代理人執行已停止。 |
| lockRunning | Another job is running; one at a time. | 另一項工作執行中；一次一項。 |
| confirmClearSignoffs | This clears {n} sign-off(s). Two members will need to sign again. | 這會清除 {n} 次簽核，之後需兩位成員重新簽核。 |
| confirmContinue | Continue | 繼續 |
| decidedApproved / decidedRejected / decidedChanges | Approved {item}. / Rejected {item}. / Changes requested for {item}. | 已核准 {item}。／已退回 {item}。／已要求修改 {item}。 |
| jobQueuedFor | Queued for {agent}. Nothing runs until someone clicks Run now. | 已排入 {agent}。需按「立即執行」才會開始。 |
| jobElapsed | {m} of 20 min | 已 {m}／20 分鐘 |
| jobsSummary | {running} running · {queued} queued | 執行中 {running}・排隊 {queued} |
| jobsLocalOnly | Agent runs are available on the local review server. | 代理人執行需在本機審閱伺服器上使用。 |
| jobsLocalOnlyShort | On the local server | 需本機伺服器 |
| freshScope | Checks {n} draft items | 檢查 {n} 項草稿 |
| agentTagScope | Tags untagged staged rows (npm run tag) | 為未標註的暫存資料加標籤（npm run tag） |
| inboxLocalOnly | The H2 inbox is available on the local review server. | H2收件匣需在本機審閱伺服器上使用。 |
| inboxUnsaved | {n} unsaved changes | {n} 項未儲存變更 |
| inboxDiscard | Discard changes | 捨棄變更 |
| inboxDiscardConfirm | Discard {n} unsaved changes? | 要捨棄 {n} 項未儲存變更嗎？ |
| inboxBlocked | Save or discard your changes before running a script. | 執行指令前請先儲存或捨棄變更。 |
| inboxDropped | {n} edits were dropped because their rows are gone. | 有 {n} 項變更因資料列已不存在而移除。 |
| applyNothing | Mark at least one row Keep or Drop first. | 請先將至少一列標為保留或捨棄。 |
| applyConfirmTitle | Apply the decided rows? | 要套用已決定的資料嗎？ |
| applySummary | Keep {keep} rows ({events} events, {figures} figures), drop {drop}, apply fixes on {fixed}. {left} undecided rows stay for next time. | 保留 {keep} 列（事件 {events}、數據 {figures}），捨棄 {drop} 列，套用修正 {fixed} 列。{left} 列未決定，留待下次。 |
| applyIrreversible | This writes to public/data, signed by Peter, and cannot be undone here. | 這會寫入 public/data 並以 Peter 簽核，無法在此復原。 |
| fixActor / fixSignal / fixRelevance / fixRespondsTo | Fix actor / Fix signal / Fix relevance / Answers move (event id) | 修正行動者／修正訊號／修正關聯度／回應的動態（事件編號） |
| script_collect / script_load-inbox / script_review / script_apply-review | Collect / Load inbox / Refresh list / Apply rows | 收集／載入收件匣／更新清單／套用資料 |
| historyIncomplete | This log is incomplete. Each item's own record is the source of truth for its sign-offs. | 此紀錄並不完整。各項目的簽核以其自身紀錄為準。 |
| historyUnavailable | No decisions log was published with this build; showing current sign-offs only. | 此版本未附決定紀錄；僅顯示目前簽核。 |
| decision_approve / decision_reject / decision_request_changes / decision_revised / decision_apply_review | approved / rejected / requested changes / revised / applied inbox rows | 核准／退回／要求修改／修訂／套用收件匣資料 |
| err_pin_wrong | The team PIN was not accepted. | 團隊PIN未通過。 |
| err_not_local | The review server only answers on this computer. | 審閱伺服器只接受本機連線。 |
| err_not_reviewer | Pick a reviewer from the team list. | 請從團隊名單選擇審閱人。 |
| err_only_peter | Only Peter may apply rows. | 僅 Peter 可套用資料。 |
| err_already_full | Two members have already approved this. | 已有兩位成員核准。 |
| err_rejected_needs_changes | Rejected: request changes before approving again. | 已退回：請先要求修改再核准。 |
| err_already_signed | You have already approved this; a different member must approve. | 你已核准；須由其他成員核准。 |
| err_reason_required | A reason is required to reject. | 退回需填寫原因。 |
| err_note_required | A note is required to request changes. | 要求修改需填寫說明。 |
| err_unknown_item / err_item_missing | This item is not known to the server. / This item was not found; reload the data. | 伺服器不認得此項目。／找不到此項目，請重新載入資料。 |
| err_job_missing / err_job_running / err_job_not_queued / err_halted | That job no longer exists. / Another job is running; one at a time. / That job is not waiting to run. / Runs are stopped at the Claude Pro limit; restart the review server. | 該工作已不存在。／另一項工作執行中；一次一項。／該工作不在等待執行。／已達 Claude Pro 上限而停止；請重新啟動審閱伺服器。 |
| err_bad_request / err_body_too_large / err_not_found / err_method_not_allowed | The server refused this request. / Too much data in one request. / Not found on the review server. / The server does not allow that. | 伺服器拒絕此請求。／單次請求資料過多。／審閱伺服器上找不到。／伺服器不允許此操作。 |
| err_server_error | The review server hit an error; see its terminal. | 審閱伺服器發生錯誤；請查看其終端機。 |
| err_offline | The local review server is not reachable. Nothing was saved. | 無法連線到本機審閱伺服器，未儲存任何內容。 |
| err_timeout | The review server did not answer in time. Check whether the change went through before retrying. | 審閱伺服器未及時回應。重試前請先確認變更是否已完成。 |
| errDetail | Technical detail | 技術細節 |

Note on `decision_apply_review`: the log value is `apply-review`. Map with `decision.replace('-', '_')`.

---

## 11. Deploy, `.env.example` and README

### 11.1 `.github/workflows/deploy-pages.yml`
```yaml
      - run: npm ci
      - run: npm run build
        env:
          # Analyst control room. Only its SHA-256 hash reaches the site; unset or empty = no control room (fail closed).
          REVIEW_ACCESS_CODE: ${{ secrets.REVIEW_ACCESS_CODE }}
```
An absent secret expands to an empty string, so the build has no room. GitHub masks the value in logs; the config prints only "on" or "off". Repo setup: Settings → Secrets and variables → Actions → New repository secret `REVIEW_ACCESS_CODE`.

### 11.2 `.env.example` (append)
```
# Access code for the analysts' control room (#/review). vite.config.js reads it when `npm run dev` or `npm run build`
# starts and puts only its SHA-256 hash into the site, never the code. Empty = the site has no control room at all.
# The published site takes it from the GitHub repo secret REVIEW_ACCESS_CODE (.github/workflows/deploy-pages.yml).
# This is a courtesy lock, not security: the site is static, so anyone can download the hash and try codes offline,
# and everything the room shows (public/data/*.json, data/decisions.json) can be downloaded by anyone with the URL.
# Use a long passphrase (four or more random words). Changing it locks everyone out until they enter the new one.
# Never rename it VITE_REVIEW_ACCESS_CODE: VITE_ variables are copied into the site as plain text.
REVIEW_ACCESS_CODE=
```

### 11.3 README: replace "Review mode (team demo, local only)" with "Review control room"
Content the section must carry (wording may be tightened):
- **What it is.** `#/review` is the analysts' room: one queue of every reviewable item (platform verdicts, outlet ratings including ETtoday's own row, action cards, weekly briefs), item detail with evidence and rule checks, decisions history, agent runs and the H2 inbox. Management pages no longer carry review buttons.
- **Two states.** On the published site the room is **read-only**: queue, items, sign-offs and history from the published data. Deciding, runs and the inbox need the local review server, and the room says so. Locally, with the server running, it is writable.
- **Run it locally:**
  ```
  # one-time, in dashboard/.env (never committed): REVIEW_PIN=<team PIN>  REVIEW_ACCESS_CODE=<access code>
  npm run review-mode     # terminal 1: review server on 127.0.0.1:39217 (REVIEW_PORT to change it)
  npm run dev             # terminal 2: http://localhost:5173/#/review
  ```
  Without `REVIEW_ACCESS_CODE` the room is not offered, in dev or in a build.
- **Three separate credentials:** the access code opens the room (checked in the browser); your name attributes a decision; the team PIN authorises each write (checked by the server). The PIN is checked when you sign in.
- **What the access code does and does not do.** Copy the caveat from `.env.example`, plus: the decisions history on the site lists who decided what and when, without notes. Reviewer names were already public in `approved_by`. **`data_staging/decisions_log.csv` is committed to this public repository with its notes**, so write notes as you would write in public.
- **Rules** (kept from today's section): the two-member rule and `REQUIRED_APPROVALS`; Reject needs a reason; Request changes needs a note and queues a job for the owning agent; nothing runs by itself; one job at a time; the Pro-limit halt until restart; where Hermes runs; the logs.
- **Inbox.** Unsaved Keep/Drop choices survive script runs and reloads. Scripts are blocked until you save or discard. Apply (Peter only) shows a summary first.
- **Old links** `#/runs` and `#/inbox` open the room's tabs.

---

## 12. Working tree rules for the Frontend Developer

- **Never** run `git checkout -- <file>`, `git restore`, `git stash`, `git reset`, or a formatter or `eslint --fix` over a whole file. The tree has uncommitted user work in: `package.json`, `package-lock.json`, `src/charts/{FigureCharts,FrameworkViews,Timeline}.jsx`, `src/components/{Preview,ui}.jsx`, `src/lib/{i18n.jsx,theme.js}`, `src/panels/PanelHost.jsx`, `src/styles.css`, `src/views/{Analytics,Harbor,WatchBrief}.jsx`, `src/views/harbor/{WatchTower.jsx,watch.js}`, and the untracked `Scoreboard.jsx`, `WeekRibbon.jsx`, `kit.jsx`, `viz.js`, `viz.test.mjs`, docs and agents.
- In those dirty files, edit only the hunks listed in §8.1 and §10, with exact-string edits. Read the current file first, because line numbers in this document are from the snapshot. Do not move or reformat neighbouring code.
- Do not touch `styles.css`. Room styles go in `src/review/room.css`, imported by `ControlRoom.jsx` (lazy, so management pages do not load it), using the existing CSS custom properties. If 02 needs a new **shared** token, add it as a new block at the very end of `styles.css` and say so in the PR.
- No change to `package.json`, and no new dependency. Everything here uses React, Vite, `node:crypto`, Web Crypto, `papaparse` and `lucide-react`, which are all present.
- `git diff` on each dirty file before committing must show only your hunks.

---

## 13. Test plan

`npm test` (`node --test scripts/ src/lib/`) must pass. That includes the **existing** `scripts/review/review.test.mjs`, `server.test.mjs` (all 11 cases, unchanged assertions), `twice.test.mjs`, and `src/lib/visits.test.mjs` and `viz.test.mjs`.

### 13.1 New and extended node tests
| File | Cases |
|---|---|
| `src/lib/gate.test.mjs` | (1) **Parity:** `node:crypto` `createHash('sha256').update(gateMaterial(c),'utf8')` equals `digestHex(gateMaterial(c), globalThis.crypto.subtle)` for ASCII, CJK (`審閱室2026`) and an emoji passphrase. (2) `normalizeCode`: trims, NFC-normalises (composed and decomposed `é` hash the same), is case-sensitive. (3) `checkCode`: right → `ok`; wrong → `wrong`; `''` and `'   '` → `empty`, and a spy `subtle` is **not called**; `subtle` undefined → `unsupported`; a `subtle.digest` that throws → `unsupported`; `expected` null → `disabled`. None of these returns `ok`. (4) Storage: matching stored hash → unlocked; different stored hash (rotation) → locked; `getItem` throws → locked; `setItem` throws → `{ persisted: false }`. (5) The vite-side helper never returns or logs the plain code: `gateMaterial` is the only exported way to build input, and the test asserts the hash string does not contain the code. |
| `src/lib/queue.test.mjs` | A fixture of today's 21 review records (the review fields only, plus the keys and ratings that `verdictBoard`/`outletBoard` need) → `queueCounts` = `{ first: 8, second: 13, changes: 0, rejected: 0, done: 0, open: 21, outstanding: 29 }`; ETtoday's outlet is in `first`; the W48 brief (only `approved_by`) is in `second`. Also: older rounds are excluded; `change_request` → `changes`; `rejected` → `rejected` with need 0; two sign-offs → `done`; status `approved` with zero sign-offs → `first` with `inconsistent`; `forReviewer` for Peter (8/13) and Adam (21/0); `nextActionable` skips items the reviewer signed, wraps, and returns `null` when none are left; a failed file → `incomplete` lists it; `ruleChecks` flags a verdict that contradicts its ratings, a brief with an unknown event, and a missing `headline_zh`; `itemHistory`, `revisedFlag` (a `revised` row followed by `approve` → null) and `logGap` (W48 with no log line → true). |
| `src/lib/reviewConn.test.mjs` | probing + `PROBE_OK` → online; online + `PROBE_FAIL` → offline **and `canWrite` false in the same state**; `WRITE_NET_FAIL` same; offline + `PROBE_OK` keeps the session but `canWrite` stays false until `SESSION_OK`; `SESSION_REJECTED` → `lockReason` `pin_rejected`; `roomState`: published → B, offline/probing → A1, online + signed out → A0, signed in → A; `halted` blocks `canRun` but not `canWrite`; `running` blocks `canRun`; sample mode blocks `canWrite`. |
| `src/lib/inboxDraft.test.mjs` | **AC9:** edits survive `mergeAfterReload` when rows are rebuilt with the same keys; an edit equal to the new saved value is dropped; an edit for a vanished row is in `dropped`; `clearSent` keeps a value typed after the snapshot; `applySummary` counts keep (events, figures), drop, fixed and undecided, accepting `yes/no/Y/N` like `apply-review`. |
| `scripts/review/decisions.test.mjs` | Notes never appear in the output, including a note with commas, quotes and a newline; rows with an unknown decision, a malformed time, a reviewer like `<script>` or an item like `rec:REC 1, x` are dropped and counted; `revised` and `apply-review` keep only the `J-…` job id; an empty file or one with only the header → `rows: []`; every `REVIEWERS` (from `items.mjs`) and `AGENTS` (from `jobs.mjs`) value passes the reviewer pattern; today's committed CSV yields at least 12 rows and drops none (the count grows with use, so the test asserts ≥ 12 and `dropped === 0`). |
| `scripts/review/server.test.mjs` (add cases) | `POST /api/session`: right PIN and known reviewer → 200; wrong PIN → 401 `code: 'pin_wrong'`; unknown reviewer → 403 `not_reviewer`; `verified/*.json` and `decisions_log.csv` are byte-identical before and after. Error codes: same reviewer twice → `already_signed`; approve on rejected → `rejected_needs_changes`; reject without reason → `reason_required`. Revision job: after the stand-in hermes revises `rec:REC-003`, `job.fields['rec:REC-003']` lists exactly the changed field names. |
| `scripts/review/queue-parity.test.mjs` | For every record in `public/data`, `queue.js` `ITEM_KEY[kind](r)` equals `items.mjs` `KINDS[kind].key(r)`, and `OWNER[kind] === KINDS[kind].agent`. This stops the client and server ids drifting apart. |
| `src/lib/reviewErrors.test.mjs` | Every `ERROR_CODES` entry has `err_<code>` in **both** dictionaries. `i18n.jsx` imports React, so the test reads it as text and counts `err_<code>:` occurrences, which must be ≥ 2. `errorKey('nope')` → `err_server_error`. |

### 13.2 Manual and acceptance checks (dev)
| AC | Procedure |
|---|---|
| AC1, AC2 | `.env` with code and PIN → `npm run review-mode` + `npm run dev` → `#/review`: strip shows 21 open, 29 outstanding; ETtoday is listed and its Approve is enabled for a signed-in member who has not signed it. To check the write without touching committed data, run the server against a copy (`ETL_VERIFIED=<tmp copy of public/data> npm run review-mode`) and confirm the 200 response and the change in the copy. The dev server still serves `public/data`, so the UI will not show it. The end-to-end UI check is the team's next real review session. Never restore `public/data` with git to undo a test. |
| AC4 | Keyboard only: select a second-sign-off item, approve, and focus lands on the next actionable item. Count the actions. |
| AC5 | Using the `server.test.mjs` stand-in runner (`REVIEW` server started with `runnerOptions.hermes` pointing at the fake): request changes → inline job → Run now → revised flag with changed fields → approve, all without leaving `#/review`. |
| AC6 | Room open and signed in; stop `npm run review-mode`. Within 10 s the strip reads offline, a polite announcement fires once, and every write control is disabled or absent. Restart the server: the room reconnects and re-verifies the PIN without a reload. |
| AC8 | Wrong, empty and right codes; open the dev server via a LAN `http://192.168…` address (no `crypto.subtle`) → `gateUnsupported`, no unlock; Safari private mode or devtools storage blocking → `gateNoStorage`; change `REVIEW_ACCESS_CODE`, restart dev and reload → gate again; unset it → `#/review` redirects to Harbor and no nav entry exists. |
| AC9 | Edit three inbox rows, try Collect (blocked with reason); save one row, run Refresh list, and the other two edits are still there; reload the page and they are still there. |
| G6 / C1 | Locked, open `#/review?item=rec:REC-003` → gate → unlock → REC-003 selected and focused. |
| G8 | Sign in with a wrong PIN → `pinRejected` beside the field; write a reject reason, then stop the server and submit → `err_offline` and the reason is still in the box. |

### 13.3 Build checks (scriptable shell, run before the PR)
```
REVIEW_ACCESS_CODE= npm run build
  test ! -e dist/data/decisions.json
  ! grep -rl "decisions.json\|review-api\|x-review-pin" dist/assets
REVIEW_ACCESS_CODE='correct horse battery staple' npm run build
  ! grep -rl "correct horse battery staple" dist          # plain code absent
  grep -rl "<expected 64-hex hash>" dist/assets             # hash present
  ! grep -rl "review-api\|x-review-pin" dist/assets         # no write code (D5, AC7)
  node -e "const d=require('./dist/data/decisions.json'); if(d.rows.some(r=>'note' in r)) process.exit(1)"
npx vite preview → #/review: gate → read-only room; runs and inbox show the local-server panel, never "0"
```
AC11 (axe, contrast, reduced motion) and AC12 (timed session) belong to 02/04 and the validation sessions in research §10.

---

## 14. Build order (dependencies first)

1. `src/lib/gate.js`, `queue.js`, `reviewConn.js`, `reviewErrors.js`, `inboxDraft.js` and their tests (pure, no UI).
2. Server deltas (§6.4) and `scripts/review/decisions.mjs` with tests. `npm test` green.
3. `vite.config.js` (gate define, decisions plugin, port fix); `.env.example`; workflow.
4. `lib/data.js` reliable `reload()`.
5. `review/gateConfig.js`, `gateStore.js`, `context.js`, `slots.jsx`, `write/api.js`, `write/ReviewProvider.jsx`.
6. `ControlRoom`, `GateScreen`, `RoomFrame`, `StatusStrip`, `QueueView`, `ItemInspector`, `HistoryView`, `LocalOnly` (read-only first: state B works end to end).
7. Write slots: `SignIn`, `DecisionPanel`, `RunsView`, `InboxView`.
8. `App.jsx` integration; management removals (§8.1); `ReviewLink`; palette and shortcut hooks.
9. i18n block (§10); README (§11.3).
10. §13.2 and §13.3 checks; hand to 04.

## 15. Traceability

| Requirement | Where |
|---|---|
| M1, P1, P2, AC1, AC2 | §6.1, §8 |
| M2, P3, P4, AC3 | §5, StatusStrip (§2) |
| M3, P12, P13 | §6.2, §9.2 |
| M4, P9–P11 | §5.1 `lockReason`, §7.1 DecisionPanel |
| M5, P8, P15, AC5 | §6.4 (job fields), §7.1, §9.2 |
| M6, AC7 | §5.1, §7, §9.4, §13.3 |
| M7, AC6 | §5.2 |
| M8, G1–G8, AC8 | §3, §5.3 |
| M9, M10, P19–P23, AC9 | §9.3 |
| M11, P6, P22, AC10 | §6.4 codes, §10 |
| M12, S7 | §5.5, §9.1 (key map in 02) |
| S1 | §6.1 `forReviewer`, `who=` |
| S2, S5, P16, P17 | §7.1 RunsView |
| S3, P7 | §0 D4, §6.3 |
| S6, P5 | §5.3 |
| C1 | §1.1, G6 |
| C3, P18 | §5.2 |
