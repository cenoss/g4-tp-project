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
| `#/brief` | Headline (from `manifest.json`), verdict board (two ratings, verdict, reason, change since the last round), top actions (at most three per horizon, ranked Do first → Strategic bet → Quick win → Deprioritise), competitive watch (monitoring priority per rival, recent moves with the chosen response), parent-company context, risks and triggers, evidence links | §5.5 |
| `#/watch` (`#/watch/YYYY-Www`) | Weekly Platform Watch Brief: headline, this week's moves (response + linked action cards), verdict status and rating changes, triggers fired, EMI context, watch next week; week selector and archive | §5.7 |
| `#/analytics` | V1 verdict board, V2 competitor matrix + rival profile, V3 action–response timeline, V4 alliance map, C1–C4 charts. Sections: `/verdicts`, `/rivals`, `/timeline`, `/alliances`, `/figures`; each visual also by ID, e.g. `#/analytics/V3` | §4.5 |

**Summary / Detail** (top bar, remembered per browser). Summary is the default for management meetings: no record IDs, file names or field codes. Detail adds evidence IDs, card IDs, levers, impact/feasibility, revisit triggers and the release manifest. Tags for sample data, indicative figures and context-only data stay visible in both.

Every visual shows its ID, its question, a source line and the as-of date; charts have a **Table** toggle (the accessible fallback). Verdict colours (blue Partner, violet Both, red Rival, gray Low priority, dashed No verdict yet) always come with an icon and a label.

## How the data works

The app reads only `public/data/*` (the PRD §4.4 `/data` folder): `events.json`, `figures.csv`, `emi_stock_daily.csv`, `verdicts.json`, `outlets.json`, `recommendations.json`, `watch_briefs.json`, `manifest.json`. **To go live, replace those files with verified exports that use the same field names.** Nothing else changes.

- The sample files are **fictional** scenarios (moves, ratings, action cards and figures that tell a consistent story); none of it is a finding. No real people are named; source links point to `example.org`; the EMI price series is a synthetic random walk.
- `manifest.json` with `"sample": true` (or a missing manifest) → SAMPLE banner and tags. A non-null `checked_by` shows "Verified data".
- Every file is schema-checked on load (enums from PRD §2.6/§4.4/§5.5/§5.7). A file that fails to load or fails the check blanks only its own panels (fail closed).
- **There are no scores or formulas** (§2.3). `src/lib/model.js` holds the rules, and the views use them to re-check stored values, flagging (never replacing) a disagreement:
  - verdict from cooperation value vs competition pressure; monitoring priority from the 2×2 (Moderate reads as High); response likelihood = lowest of awareness, motivation, capability;
  - action priority from impact × feasibility; a card whose verdict no longer matches the platform, or that rests on a platform with no verdict yet, is flagged;
  - §5.3 rule order: a move by a platform rated Partner or Both answered with a fast/selective response is flagged;
  - the weekly brief's `rating_changes`, `triggers_fired` and `emi_context` are recomputed for the week and compared.
- `npm run sample-data` imports the same `model.js`, so there is one copy of each rule.

### Schema additions and interpretations (please confirm)

1. **Bilingual action cards:** `recommendations.json` uses `action_en/_zh`, `rationale_en/_zh`, `goal_en/_zh`, `owner_role_en/_zh` instead of single text fields, because the site is bilingual (§3.1 overlay).
2. **Rival profile (`outlets.json.profile`):** an object with the five §4.2 dimensions (`audience_brand`, `content`, `channels`, `technology`, `finances_partners`), each `{ en, zh, ids }`.
3. **`events.json`** also carries `source_name`, `source_tier`, `checked_by`, `checked_date` from the §2.6 schema; only rows with `checked_by` are counted.
4. **`rating_changes`** covers the two platform ratings and, for rival outlets, market commonality, resource similarity and response likelihood (§5.6: any moved rating appears in the next brief). It compares the round in effect at `period_end` with the round in effect the day before `period_start`.
5. **Weekly trigger window:** only records dated inside the week count. `rules` = a Government `rules_policy` move (player null = all platforms). `new_data` = an **annual** figure (period `YYYY`) whose `checked_date` falls in the week; weekly API figures (YouTube) do not fire it.
6. **`emi_context.week_change_pct`** = last close in the week vs last close before it, in %, rounded to 2 decimals.
7. **Draft briefs** are listed with a Draft tag and a pending headline, although §5.7 publishes only approved briefs.
8. **Linked action cards** are shown inline in the weekly brief, so drafts and cards below the top three are still visible there.
