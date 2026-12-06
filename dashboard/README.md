# ET Lighthouse

Co-opetitive Dynamics Analysis for ETtoday · Group 4

Dashboard for the Group 4 term project, Track 1 Co-opetitive Dynamics (PRD v3, `../G4_PRD_v3.md`). It answers one question: **Which platforms should ETtoday partner with, and which should it treat as rivals?**
React + Vite + Recharts (plus three.js, loaded only by the Lighthouse page). Bilingual (中 / EN toggle), light and dark themes, deep-linkable views.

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
| `#/analytics` | V1 verdict board, V2 competitor matrix + rival profile, V3 action–response timeline, V4 alliance map, C1–C3 charts. Sections: `/verdicts`, `/rivals`, `/timeline`, `/alliances`, `/figures`; each visual also by ID, e.g. `#/analytics/V3` | §4.5 |
| `#/lighthouse` (the plain address `/lighthouse` redirects here) | A 3D lighthouse on the edge of a red sandstone sea cliff at dusk, seen from one fixed place: in the air off the cliff top, a little above the lantern and close to (the tower stands over half the window high), with the swell breaking on the rocks at the cliff's foot. The tower is life-size (about 34 m), hollow and lit inside: its open door, windows and lantern glass show the stair and the turning lens, the glazed control room between the shaft and the gallery shows its desks, screens and radio gear, a hailer horn is bolted under its glass, and a pair of viewing binoculars stands on the gallery. **Stands alone:** the scene fills the window, outside the dashboard's frame (no sidebar, toolbar or sample-data notice); leave it with the browser's Back button. Drag or press the arrow keys to look around; the view turns only a few degrees each way, so the sea outside it is never built, and while nobody is turning it the scene is drawn about 30 times a second, to go easy on the GPU. The parts of the tower that can be clicked are each marked by a ring that pulses until it has been used once; each opens a card beside it, one at a time, and clicking the part again, the card's close button or Esc puts the card away. **Click the lit tip of the rod on the roof** to show the dashboard's headline, from `manifest.json`, with an "Open the dashboard" link to Harbor. **Click the control room** (the glass room under the gallery) to open the Transponder: each platform's verdict, ratings and reason from `verdicts.json`, one at a time; tune between platforms with the buttons, and the link opens that platform's card on Harbor (`#/harbor/verdict-<platform>`) with the page focused on it. **Click the hailer horn** bolted under the control room's glass to open the Radio Satellite: the top actions from `recommendations.json` as Harbor ranks them (approved cards only, at most three a horizon), one horizon at a time (Now / Next / Later); each action links to its card on Harbor (`#/harbor/rec-<id>`), which opens at that horizon, and a last link opens the section. **Click the binoculars** on the gallery's seaward side to read the rival outlets' (NOWnews, TVBS, SETN) moves of the last 90 days, from `events.json`, newest first; the reader steps through them with Previous / Next (they do not change by themselves), and each links to its drawer on Harbor. **Click the light** to show the Watch Tower's high-relevance moves of the last 90 days, from `events.json`, newest first and one at a time: the next shows each time a beam comes round (every 6 seconds), unless the pointer is on the card or the reader has paused it or stepped through the moves with Previous / Next (with reduced motion the light stands still, so stepping is the only way). Each move links to its drawer on Harbor. **Not in the sidebar on purpose:** it is reached by its address only. three.js loads only when this page opens. | n/a |

**Summary / Detail** (top bar, remembered per browser). Summary is the default for management meetings: no page, section or card descriptions, record IDs, file names or field codes. Detail adds evidence IDs, card IDs, levers, impact/feasibility, revisit triggers and the release manifest. Tags for sample data, indicative figures and context-only data stay visible in both.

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
  - verdict from cooperation value vs competition pressure; monitoring priority from the 2×2 (Moderate reads as High); response likelihood = lowest of awareness, motivation, capability;
  - action priority from impact × feasibility; a card whose verdict no longer matches the platform, or that rests on a platform with no verdict yet, is flagged;
  - §5.3 rule order: a move by a platform rated Partner or Both answered with a fast/selective response is flagged;
  - the weekly brief's `rating_changes` and `triggers_fired` are recomputed for the week and compared.
- `npm run sample-data` imports the same `model.js`, so there is one copy of each rule.

### Schema additions and interpretations (please confirm)

1. **Bilingual action cards:** `recommendations.json` uses `action_en/_zh`, `rationale_en/_zh`, `goal_en/_zh`, `owner_role_en/_zh` instead of single text fields, because the site is bilingual (§3.1 overlay).
2. **Rival profile (`outlets.json.profile`):** an object with the five §4.2 dimensions (`audience_brand`, `content`, `channels`, `technology`, `finances_partners`), each `{ en, zh, ids }`.
3. **`events.json`** also carries `source_name`, `source_tier`, `checked_by`, `checked_date` from the §2.6 schema; only rows with `checked_by` are counted.
4. **`rating_changes`** covers the two platform ratings and, for rival outlets, market commonality, resource similarity and response likelihood (§5.6: any moved rating appears in the next brief). It compares the round in effect at `period_end` with the round in effect the day before `period_start`.
5. **Weekly trigger window:** only records dated inside the week count. `rules` = a Government `rules_policy` move (player null = all platforms). `new_data` = an **annual** figure (period `YYYY`) whose `checked_date` falls in the week; weekly API figures (YouTube) do not fire it.
7. **Draft briefs** are listed with a Draft tag and a pending headline, although §5.7 publishes only approved briefs.
8. **Linked action cards** are shown inline in the weekly brief, so drafts and cards below the top three are still visible there.
9. **Suggested responses on Harbor:** the AMC reading on ETtoday (§5.3) is not stored per move, so for a platform or rival move no weekly brief has assessed, the move's `relevance` stands in for awareness and motivation (low → Monitor; high → Respond fast; moderate → Respond selectively) and capability is taken as not Low; a platform rated Partner or Both at the move's date gives Cooperate or adapt. These are labelled "suggested", and a response chosen in a weekly brief always takes precedence.
10. **Horizon labels:** Next is shown as 3–6 months and Later as 6–12+ months, where §5.5 says 3–12 and more than 12. Only the labels changed; `horizon` stays `now`, `next` or `later`.
11. **What-if verdicts on Harbor** are worked out in the page from the §2.3 rule and shown as a dashed "scenario" badge. They are never saved and never replace a stored rating or verdict.
12. **Personal marks on Harbor** (moves reviewed, cards followed up, "new since your last visit") are kept in the reader's own browser (`localStorage`). They are not shared with the team and do not touch the data files. A move counts as new when its `checked_date` (else `event_date`) is after the reader's previous visit.

## Review mode (team demo, local only)

Review mode lets the team approve, reject or send back items in the site itself (PRD H2 to H4). It exists only in the local preview: the built and published site is read-only and contains no review code.

```
# one-time: add REVIEW_PIN=<the team PIN> to dashboard/.env (never committed, never printed)
npm run review-mode     # terminal 1: review server on 127.0.0.1:39217 (REVIEW_PORT to change it)
npm run dev             # terminal 2: the preview, http://localhost:5173
```

- Top bar: pick your name and enter the PIN (kept for the browser session). Without the PIN the server refuses every write.
- `REQUIRED_APPROVALS` in `dashboard/.env` (1 or 2, default 2) sets how many different members must approve. With 1, an approved item shows "Approved by Peter (one reviewer; second review pending)", Harbor shows a note, and a second member can still add the second sign-off. Back to 2 when the team is whole.
- An item (platform verdict, rival-outlet rating, action card, weekly brief with its headline, the Harbor headline) becomes **approved** only when **two different members** approve it. Reject needs a reason, Request changes needs a note and adds a job for the owning agent (Research Synthesist for verdicts and ratings; Business Strategist for cards, briefs and headlines).
- **Runs** page: the job queue, **Run now** per job, and a fresh run per agent. Nothing starts by itself; one job at a time; Hermes runs from `~/work/hermes-runs` (never inside the project). An agent's answer is checked against the schema and PRD rules, only the item named can change, and it returns as a draft with its sign-offs cleared. A Claude Pro limit message stops everything until review mode is restarted. Logs: `data_staging/runs/`.
- **Inbox** page: `data_staging/review.csv` as a table (Keep / Drop, note, fix tags), Collect, Load inbox, Refresh list, and Apply (Peter only).
- Every decision and agent revision is appended to `data_staging/decisions_log.csv`.
- Summary mode hides rejected items; Detail mode shows them with the reason. "Mark as read (only you)" stays personal to the browser and is not an approval.
