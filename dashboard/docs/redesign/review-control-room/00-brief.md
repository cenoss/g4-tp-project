# Brief: Review mode as an analyst control room

## Goal
Turn review mode into its own view: a **control room for analysts** running the human-in-the-loop process.
It is a different product surface from the Main page (Harbor / Watch / Analytics / Video), which is for **management**.
Management reads a finished, calm newsroom ledger. Analysts work a queue: triage, decide, request changes, start and watch agent runs.

## Decisions already made by the user (do not reopen)
1. The control room ships on the **published GitHub Pages site** as well as in dev ("it is part of the overall product").
2. It is **private behind an access code that comes from `dashboard/.env`**.
3. Design: UI Designer, UX Researcher, UX Architect -> UI Finish-Gate Reviewer -> Frontend Developer implements.

## Security facts the design must respect
- A static site cannot keep a secret. Plan: a new `.env` key, `REVIEW_ACCESS_CODE`, is read at build time by `vite.config.js`;
  only its **SHA-256 hash** is injected into the bundle (never the plain code). The gate hashes what the analyst types with
  `crypto.subtle` and compares. Unlocked state lives in `sessionStorage` for the browser session. This keeps casual
  visitors out and keeps the code out of the bundle text; it is **not** real protection (the hash can be brute-forced
  and the published data JSON is already public). Say this in the README and `.env.example`; do not overclaim in the UI.
- If `REVIEW_ACCESS_CODE` is unset at build time, the control room route is not offered at all (fail closed).
- The GitHub Pages workflow (`.github/workflows/deploy-pages.yml`) must pass it from a repo secret
  `REVIEW_ACCESS_CODE` into `npm run build`.
- **Writes stay local.** Decisions, inbox edits and agent runs go through the local review server
  (`npm run review-mode`, 127.0.0.1:39217, via the dev server's `/review-api` proxy), and each write still needs
  `REVIEW_PIN`. On the published site the control room is **read-only**: it shows the queue, items, statuses,
  approvals and the decisions history from the published data, and clearly states that deciding needs the local
  review server. The design must have both states (connected/writable vs. published/read-only) as first-class.
- The existing rule "the built site has no write code" (`src/review/slots.jsx`, `import.meta.env.DEV`) changes: the
  read-only room ships; write code (calls to the review server) may ship too since it only works against 127.0.0.1
  through the dev proxy — the architect decides and documents which.

## Existing code to read (Group 4 / ETtoday project, React + Vite + Tailwind v4, bilingual zh/en, light/dark)
- `dashboard/src/App.jsx` — shell, NAV, routes, sidebar, topbar.
- `dashboard/src/review/*` — ReviewProvider (status probe, PIN session), ReviewBar, ReviewActions (per-item decide),
  Inbox, Runs, slots (dev-only lazy loading).
- `dashboard/scripts/review/*` — server API: `/api/status`, `/api/inbox`, `/api/jobs`, POST decisions, jobs; items.mjs
  (REVIEWERS, REQUIRED_APPROVALS, decide), jobs.mjs (agent runner).
- `dashboard/src/styles.css`, `dashboard/src/lib/theme.js`, `dashboard/src/components/ui.jsx` — the "Newsroom Ledger"
  design system. The control room should be visibly its own room (denser, operational) while reusing tokens and
  components where they fit; no second design system.
- `dashboard/src/lib/i18n.jsx` — every string in zh and en.
- `dashboard/docs/redesign/*` — earlier redesign and dataviz specs.
- `G4_PRD_v4.md` — §3.4 (review, approvals H4) and the review-mode lines.

## Constraints
- The working tree has **uncommitted user changes** across `dashboard/`. Never revert, reformat or overwrite them.
- Accessibility: keyboard-first (analysts live on the keyboard), WCAG AA contrast in both themes, focus management,
  reduced motion, screen-reader labels.
- Keep it simple: no new dependencies unless clearly justified.

## Deliverables (all in `dashboard/docs/redesign/review-control-room/`)
- `01-ux-research.md` — UX Researcher
- `02-ui-design.md` — UI Designer
- `03-ux-architecture.md` — UX Architect
- `04-finish-gate.md` — UI Finish-Gate Reviewer (verdict + the consolidated handover spec for the Frontend Developer)
- Code — Frontend Developer
