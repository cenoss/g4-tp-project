# Evidence requests for the Evidence Analyst

Written 2026-12-06. Requests only: the agents below do not browse or collect (PRD §3.3). The Evidence Analyst collects from permitted sources (PRD §2.2) and the data pair verifies each row at H2. Nothing here is a finding.

## Research Synthesist

Source: the "Missing" lines of the draft verdicts in `dashboard/public/data/verdicts.json` (rated 2026-12-06), plus a short run on 2026-12-06 that checked Meta's verdict against the PRD §2.3 rule.

### Meta (verdict stays "none")

The rule gives "No verdict yet": cooperation value is Insufficient evidence (no verified record shows a gain for ETtoday), and competition pressure is Moderate on one episode with two independent records (EV-20261023-001, EV-20261119-004). To move Meta off "none", the cooperation side needs two independent verified records:

1. Reuters Institute Digital News Report, Taiwan: the share of people using Facebook, Instagram and Threads for news (a channel figure, PRD §2.3).
2. Meta Newsroom: any Taiwan news partnership, payment or licensing scheme, and any change to link or referral policy, 2025 to 2026.
3. Meta Newsroom: whether the paused commercial terms update (EV-20261119-004) resumes or is dropped. A drop would lower competition pressure; a resumption would raise it.
4. ETtoday's own site: statements on Meta traffic, partnership or Facebook or Threads distribution.
5. MOPS filings for EMI (2614), downloaded by a team member: any disclosure of social-media traffic or platform revenue.
6. Fair Trade Commission and Legislative Yuan records, downloaded by a team member: proceedings on platforms paying for news in Taiwan that involve Meta.
7. Optional manual record: ETtoday's Facebook follower count as a dated, sourced figure. The PRD figure is not a verified record.

Not usable as evidence: "Meta One link limits". The Meta One launch (EV-20260915-001) was rejected at review as "not about news or publishers" (`data_staging/review_log.csv`, line 83), and its excerpt does not mention link limits. If a source for link limits exists, submit it as a new row.

### Google

- ETtoday traffic by channel (EMI annual report), to test whether AI answers in Search hit ETtoday's readers (competition pressure) and what Search sends (cooperation value).
- News fund terms: what Google pays or offers publishers in Taiwan.

### LINE

- ETtoday's carriage and referrals on LINE TODAY.

### YouTube

- ETtoday's revenue from YouTube (not in the verified data).
- A second dated subscriber figure for ETtoday, so that subscribers are more than a single snapshot.

## Business Strategist

No evidence requests are recorded for this agent. `dashboard/public/data/recommendations.json` has no request or missing-evidence field, and the repository has no run-log entry from it. This section stays empty until the agent writes its requests.
