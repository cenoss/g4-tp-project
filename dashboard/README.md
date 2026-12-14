# ET Lighthouse

Co-opetitive Dynamics Analysis for ETtoday · Group 4

Dashboard for the Group 4 term project, Track 1 Co-opetitive Dynamics (PRD v3, `../G4_PRD_v3.md`). It answers one question: **Which platforms should ETtoday partner with, and which should it treat as rivals?**
React + Vite + Recharts. Bilingual (中 / EN toggle), light and dark themes, deep-linkable views.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/ (deploy anywhere; base path is relative)
npm run sample-data  # regenerate the SAMPLE files in public/data
```

## Views

| Route | Contents | PRD |
|---|---|---|
| `#/harbor` (old `#/brief` links redirect) | **Harbor**, the dashboard home page (the §5.5 executive brief): headline (from `manifest.json`); below it two columns, the Watch Tower and the Transponder (verdict board: two ratings, verdict, reason, change since the last round) with Radio Satellite (top actions in Now / Next / Later tabs: at most three per horizon, ranked Do first → Strategic bet → Quick win → Deprioritise) below it. The Watch Tower lists the last 90 days of platform, rival, alliance and rule moves, each with its most likely response (ETtoday's response as chosen in a weekly brief, else suggested by the §5.3 rules; for ETtoday's own moves, the rival most likely to answer). **Interactive:** click a platform to focus both columns on it; filter moves by signal, relevance and response; open any move in a drawer (`#/harbor/move-<event id>`; Back or Esc closes it) with its source, related moves and action cards; try other ratings on a platform to see the scenario verdict and which top action cards would reopen; mark moves reviewed and cards followed up. | §5.5 |
| `#/watch` (`#/watch/YYYY-Www`) | Weekly Platform Watch Brief: headline, this week's moves (response + linked action cards), verdict status and rating changes, triggers fired, watch next week; week selector and archive | §5.7 |
| `#/analytics` | V0 Value Net, V1 verdict board, V2 competitor matrix + rival profile, C1–C4 charts. Sections: `/valuenet`, `/verdicts`, `/rivals`, `/figures`; each visual also by ID, e.g. `#/analytics/V2` | §4.5 |

**Summary / Detail** (top bar, remembered per browser). Summary is the default for management meetings: no page, section or card descriptions, record IDs, file names or field codes. Detail adds evidence IDs, card IDs, impact/feasibility, revisit triggers and the release manifest. Tags for sample data, indicative figures and context-only data stay visible in both.

Every visual shows its ID, its question, a source line and the as-of date; charts have a **Table** toggle (the accessible fallback). Verdict colours (blue Partner, violet Both, red Rival, gray Low priority, dashed No verdict yet) always come with an icon and a label.

## How the data works

The app reads only `public/data/*` (the PRD §4.4 `/data` folder): `events.json`, `figures.csv`, `verdicts.json`, `outlets.json`, `recommendations.json`, `watch_briefs.json`, `manifest.json`. **Real data is the default.** `public/data-sample/` holds a fictional sample (`npm run sample-data` writes it); open the site at `?data=sample` to see it, with its SAMPLE banner.

- Nothing unreviewed reaches `public/data`: staged rows get there only through `npm run apply-review`, which signs them `checked_by` "Peter". Wherever `checked_by` is empty the site shows **Unverified**. An empty source shows **Awaiting data**, never zero.
- Every page shows what the loaded events cover (`manifest.json` → `coverage`; this release: 1 Sep – 5 Dec 2026, January 2025 – August 2026 to follow in weekly batches).
- Ratings and action cards the agents propose carry `status: "draft"` and show "Draft, not yet reviewed (H3/H4)" in both Summary and Detail modes.
- The fictional sample is a set of scenarios (moves, ratings, action cards and figures that tell a consistent story); none of it is a finding. Source links point to `example.org`.

## Collecting and loading real data (run in `dashboard/`)

| Command | What it does |
|---|---|
| `npm run collect` | Reads the permitted sources for `EVENTS_FROM`..`EVENTS_TO` (`.env`; default 2026-09-01..2026-12-05) and stages rows in `../data_staging/`. Options: `-- --source id,id --from YYYY-MM-DD --to YYYY-MM-DD --dry-run`. robots.txt is checked before every site; skips are logged. Never opens UDN, LTN, CNA or other reference outlets |
| `npm run load-inbox` | Stages what is in `../data_inbox/` (see its README) and reports what is missing |
| `npm run review` | Writes `../data_staging/review.csv` from the tagged staged rows. Fill `ok` (y or n) and `note` |
| `npm run apply-review` | Moves `y` rows into `public/data`, logs `n` rows in `review_log.csv`, rebuilds `manifest.json` |
| `npm run manifest` | Rebuilds row counts and checksums in `manifest.json` (keeps the headline) |
| `npm run sample-data` | Regenerates `public/data-sample/` |
| `npm test` | Tests for robots.txt rules and the keep, drop and deduplicate rules |

`YOUTUBE_API_KEY` goes in `dashboard/.env` (never committed; `.env.example` is the template). YouTube and app-store figures are current totals: the series starts on the day of the run and history is never rebuilt.

- Every file is schema-checked on load (`src/lib/schema.js`, shared with the review scripts) (enums from PRD §2.6/§4.4/§5.5/§5.7). A file that fails to load or fails the check blanks only its own panels (fail closed).
- **There are no scores or formulas** (§2.3). `src/lib/model.js` holds the rules, and the views use them to re-check stored values, flagging (never replacing) a disagreement:
  - verdict from cooperation value vs competition pressure; monitoring priority from the 2×2 (Moderate reads as High);
  - action priority from impact × feasibility; a card whose verdict no longer matches the platform, or that rests on a platform with no verdict yet, is flagged;
  - §5.3 rule order: a move by a platform rated Partner or Both answered with a fast/selective response is flagged;
  - the weekly brief's `rating_changes` and `triggers_fired` are recomputed for the week and compared.
- `npm run sample-data` imports the same `model.js`, so there is one copy of each rule.

### Schema additions and interpretations (please confirm)

1. **Bilingual action cards:** `recommendations.json` uses `action_en/_zh`, `rationale_en/_zh`, `goal_en/_zh`, `owner_role_en/_zh` instead of single text fields, because the site is bilingual (§3.1 overlay).
2. **Rival profile (`outlets.json.profile`):** an object with the five §4.2 dimensions (`audience_brand`, `content`, `channels`, `technology`, `finances_partners`), each `{ en, zh, ids }`.
3. **`events.json`** also carries `source_name`, `source_tier`, `checked_by`, `checked_date` from the §2.6 schema; only rows with `checked_by` are counted.
4. **`rating_changes`** covers the two platform ratings and, for rival outlets, market commonality and resource similarity (§5.6: any moved rating appears in the next brief). It compares the round in effect at `period_end` with the round in effect the day before `period_start`.
5. **Weekly trigger window:** only records dated inside the week count. `rules` = a Government `rules_policy` move (player null = all platforms). `new_data` = an **annual** figure (period `YYYY`) whose `checked_date` falls in the week; weekly API figures (YouTube) do not fire it.
7. **Draft briefs** are listed with a Draft tag and a pending headline, although §5.7 publishes only approved briefs.
8. **Linked action cards** are shown inline in the weekly brief, so drafts and cards below the top three are still visible there.
9. **Suggested responses on Harbor (§2.3):** for a platform or rival move no weekly brief has assessed, the rules run in order: relevance Low → Monitor; a platform rated Partner or Both at the move's date → Cooperate or adapt; relevance High → Respond fast; Moderate → Respond selectively. A platform with no verdict yet gets no suggestion. These are labelled "suggested", and a response chosen in a weekly brief always takes precedence.
10. **Horizon labels:** Next is shown as 3–6 months and Later as 6–12+ months, where §5.5 says 3–12 and more than 12. Only the labels changed; `horizon` stays `now`, `next` or `later`.
11. **What-if verdicts on Harbor** are worked out in the page from the §2.3 rule and shown as a dashed "scenario" badge. They are never saved and never replace a stored rating or verdict.
12. **Personal marks on Harbor** (moves reviewed, cards followed up, "new since your last visit") are kept in the reader's own browser (`localStorage`). They are not shared with the team and do not touch the data files. A move counts as new when its `checked_date` (else `event_date`) is after the reader's previous visit.

## Review control room

`#/review` is the analysts' room: one queue of every reviewable item (platform verdicts, outlet ratings including ETtoday's own row, action cards, weekly briefs), the item's detail with its evidence and rule checks, the decisions history, agent runs and the H2 inbox. Management pages no longer carry review buttons. Open it by URL (for example `http://localhost:5173/#/review` or the published site's `…/#/review`); after you unlock it, the side menu and search offer "Control room" for the rest of the browser session. Step-by-step for analysts: [docs/review-control-room-guide.md](docs/review-control-room-guide.md).

**Where you can decide.**
- **Live site, with the review API** ([`backend/`](../backend/README.md): FastAPI and Hermes in a Cloudflare container, data in Cloudflare D1): everything, from any browser. Each reviewer signs in with their own password. The room reads the data live from the API; agent runs (Run now, fresh runs, the weekly Evidence Analyst run) use OpenRouter models through Hermes in the container. The API commits a snapshot of the data (`public/data/*`, decisions history without notes) to this repository about a minute after the last change, and the Pages deploy publishes it to the management pages. The site gets the API's address from the repo variable `REVIEW_API_URL`; without it the live room is read-only.
- **Your Mac, with the local review server** (`npm run review-mode` + `npm run dev`): the fallback. It works on the files in your working copy, with the team PIN. On the live site, `Load inbox` is **Upload a file** in the Inbox (one `data_inbox` CSV at a time, through the same loader), single records go in with **Add a record**, and `Collect` starts the Evidence Analyst's run (collect, then tag). The Mac is no longer needed for any step.

**One source of truth.** With the API live, the D1 database holds the data and `public/data` is its published copy: `git pull` before you push, so you never overwrite the API's snapshot commits. Use the Mac fallback only while the API is down, and then the API's data and your files differ.

```
# one-time, in dashboard/.env (never committed, never printed): REVIEW_PIN=<team PIN>  REVIEW_ACCESS_CODE=<access code>
npm run review-mode     # terminal 1: review server on 127.0.0.1:39217 (REVIEW_PORT to change it)
npm run dev             # terminal 2: http://localhost:5173/#/review
```

Without `REVIEW_ACCESS_CODE` the room is not offered, in dev or in a build (`#/review` goes to Harbor). The published build takes it from the GitHub repo secret `REVIEW_ACCESS_CODE`.

**Separate credentials.** On the live site each reviewer has their own password (set on the server, stored as a hash; five wrong tries lock that name for five minutes); the team PIN is only for the local review server. At the door you choose your name and enter the access code: whoever enters is the analyst, and that name attributes each decision for the browser session (Lock, then enter again, to work as someone else). The access code opens the room (checked in the browser). The password (live) or team PIN (local) authorises each write (checked by the server when you sign in, and on every write).

**What the access code does and does not do.** It is a courtesy lock, not security. The site is static: anyone can download the code's hash and try codes offline, and everything the room shows (`public/data/*.json`, including `decisions.json`) can be downloaded by anyone with the URL. Use a long passphrase (four or more random words) that is **unrelated to `REVIEW_PIN`**, never rename it `VITE_REVIEW_ACCESS_CODE` (`VITE_` variables are copied into the site as plain text), and remember that changing it locks everyone out until they enter the new one. The decisions history on the site lists who decided what and when, without notes; reviewer names were already public in `approved_by`. `data_staging/decisions_log.csv` (with notes) is **not** tracked in git: it stays on the machine that runs the review server. After every logged decision the server rewrites `public/data/decisions.json` without notes; commit it with the rest of `public/data` to update the published History. Rows committed before the log was untracked remain in the repository's history.

**Rules.**
- An item becomes **approved** only when **two different members** approve it. `REQUIRED_APPROVALS` in `dashboard/.env` (1 or 2, default 2) sets how many must approve; with 1, an approved item shows "Approved by Peter (one reviewer; second review pending)", Harbor shows a note, and a second member can still add the second sign-off. Back to 2 when the team is whole.
- Reject needs a reason. Request changes needs a note, clears the item's sign-offs (the room says whose first) and queues a job for the owning agent (Research Synthesist for verdicts and ratings; Business Strategist for cards and briefs). A rejected item reopens only through Request changes.
- Nothing runs by itself, except the review API's scheduled runs (09:00 Taipei): Monday the Evidence Analyst; then, once H2 is cleared, the Research Synthesist and the Business Strategist, which first drafts the brief for the last full week (and any missing week before it) and writes its headline. Otherwise **Run now** starts a job, one job at a time, up to 20 minutes. Hermes runs from `~/work/hermes-runs` (never inside the project). An agent's answer is checked against the schema and PRD rules, only the item named can change, and it returns as a draft for re-review, with the changed fields marked. A Claude Pro limit message stops every run until review mode is restarted (decisions still work). On the review API a model-provider limit pauses runs for 15 minutes instead. Logs: `data_staging/runs/`.
- Every decision and agent revision is appended to `data_staging/decisions_log.csv`.

**Inbox.** `data_staging/review.csv` as a list: Keep or Drop each row, add a note or fixes, then Collect, Load inbox and Refresh list. Unsaved choices survive script runs and reloads; the scripts are blocked until you save or discard. Apply (Peter only) shows a summary of what it will write first.

**Keyboard.** In the queue: ↑ ↓ (or j k) to move, `a` approve, `c` request changes, `r` reject, `Enter` to the decision buttons, `m` my work, `/` the filter. `?` lists every key.

**Old links** `#/runs` and `#/inbox` open the room's tabs.

Summary mode hides rejected items on the management pages; Detail mode shows them with the reason. "Mark as read (only you)" stays personal to the browser and is not an approval.
