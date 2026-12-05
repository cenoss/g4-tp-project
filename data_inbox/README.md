# data_inbox: files a team member supplies

Government and survey records cannot be read automatically (PRD §2.2), so a member downloads them and puts them here.
`npm run load-inbox` (run in `dashboard/`) reads whatever is present, stages it in `data_staging/`, and lists what is
missing. A missing file is never an error. Nothing here reaches `public/data` until a person approves it (`npm run apply-review`).

Dates are `YYYY-MM-DD`. Percentages are plain numbers from 0 to 100. Leave a cell empty when the source does not state it; never estimate.
Every row needs a working `source_url` and a `source_tier` (1 official record, 2 company statement, 3 news report).

## The files

| Folder | File to put there | What it holds |
|---|---|---|
| `mops/` | `figures.csv` | ETtoday traffic by channel, `traffic_share_pct`, detail `direct`, `app`, `search` or `social`, for 2024, 2025, 2026 (EMI 2614 annual report); `revenue_ntd_m` and `capital_ntd_m` for EMI and for Gamania (6180, NOWnews) where stated |
| `mops/` | `events.csv` | Material disclosures: alliances, investments (monthly) |
| `mops/` | the downloaded reports (PDF or Excel) | Source documents the Evidence Analyst reads |
| `ncc_survey/` | `figures.csv` | NCC Communications Market Survey figures on how people get news. **Fields still to be confirmed (PRD §2.4).** |
| `reuters_dnr/` | `figures.csv` | `weekly_use_pct`, `trust_pct`, `news_use_pct` by brand for the 2024, 2025 and 2026 reports |
| `legislative_yuan/` | `events.csv` | Bargaining bill progress |
| `ncc_decisions/` | `events.csv` | NCC media decisions |
| `fair_trade_commission/` | `events.csv` | Merger and competition rulings |
| `company_registration/` | `figures.csv` | `capital_ntd_m` of NOWnews, TVBS, SETN. **Fields still to be confirmed (PRD §2.4).** |
| (this folder) | `manual_records.csv` | Events a member gathered by hand |

Any other file in a folder (a PDF, a spreadsheet) is listed in `data_staging/inbox_files.json` as a source document for the Evidence Analyst.

## Column layouts

`figures.csv` (any folder): `subject, metric, detail, period, value, unit, source_name, source_url, source_tier`

- `subject`: ETtoday, NOWnews, TVBS, SETN, a reference outlet, a platform, EMI, or market.
- `metric`: `weekly_use_pct, trust_pct, news_use_pct, traffic_share_pct, youtube_subscribers, youtube_views, youtube_videos, app_rating, revenue_ntd_m, capital_ntd_m`.
- `period`: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, 2024 to 2026. `unit`: `pct, count, rating, ntd_m`.

`events.csv` (government and MOPS folders): `event_date, actor, target, action_type, signal, relevance, summary_zh, summary_en, source_name, source_url, source_tier`

- `actor` may be left empty in the government folders (it becomes Government).
- `action_type, signal, relevance` may be left empty: the Evidence Analyst tags the row. If you fill them, use only the PRD §2.6 values.
- `event_date` must fall inside the event window (`EVENTS_FROM` to `EVENTS_TO`); rows outside it are reported and kept for a later batch.

`manual_records.csv`: the PRD §2.6 event columns plus `submitted_by` (required):
`event_id, event_date, actor, target, action_type, signal, relevance, responds_to, summary_zh, summary_en, source_name, source_url, source_tier, checked_by, checked_date, submitted_by`

- Leave `event_id` (assigned on load), `checked_by` and `checked_date` empty: only the reviewer signs.
- Manual rows go through the same keep, drop and check steps as collected rows.

## Never put here

Pages or files from UDN, LTN, CNA or other reference outlets, SimilarWeb, Ahrefs, CrowdTangle or NewsAPI (PRD §2.2).
