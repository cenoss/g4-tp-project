# Architecture page: facts (input for the design agents)

The user's request: "Add a section called Architecture. Use UI Designer, UX Researcher, UX Architect, UI Finish Gate
Reviewer agents to design an interactive 3D map of site architecture. Include all the tech stack we have."

## The product

ET Lighthouse: a bilingual (English / Traditional Chinese) dashboard for ETtoday's senior management (EMI) that watches
four platforms (Google, Meta, LINE, YouTube) and three rival outlets (TVBS, SETN, NOWnews). A university course team
project (Group 4, NCNU). Live at https://cenoss.github.io/g4-tp-project/.

Audiences for this page: EMI senior management (non-technical), the two professors grading the project, and the
team. They want to see, at a glance, how the parts fit and what each part is built with.

## The architecture (every box and arrow is real)

Zones and their parts:

1. **Public sources** (where data comes from)
   - Platform blogs and newsrooms (RSS, sitemaps); TVBS and SETN sites (sitemaps); LINE TODAY pages
   - YouTube Data API; Apple App Store and Google Play ratings
   - Team uploads: Reuters Institute Digital News Report, MOPS filings (Taiwan market observation post), manual records
2. **Cloudflare** (Workers Paid plan) — the backend
   - Worker `psd-review-api`: public address, CORS, cron Monday 09:00 / 09:20 / 09:40 Taipei (Cloudflare Cron Triggers)
   - Durable Object `ReviewApi` that owns the container
   - Container (`standard-1`: ½ vCPU, 4 GB; image `nousresearch/hermes-agent`; sleeps after 10 min idle):
     - FastAPI review API on Uvicorn (Python; httpx, pydantic): jobs, review gates, sign-in (scrypt password hashes, signed short-lived tokens)
     - Collector: Node.js scripts, robots.txt check
     - Hermes CLI with three agent profiles (Evidence Analyst, Research Synthesist, Business Strategist); the agents get no tools
   - D1 database `psd` (SQLite): records, decisions, jobs, H2 inbox, password hashes
   - R2 object storage: bucket `cdps-tp-video` (the 2-minute explainer MP4) and `cdps-tp-team` (team photos)
   - Worker secrets: OpenRouter key, GitHub token, session secret, YouTube key
3. **AI models**: OpenRouter → Claude Sonnet 5.5 (main), Claude Haiku 5.5 (fallback)
4. **GitHub**
   - Repository `cenoss/g4-tp-project`: code and the published data snapshot (`dashboard/public/data`, JSON)
   - The API commits a data snapshot through the GitHub Git Data API about 1 minute after any change (fine-grained token, never force-pushes)
   - GitHub Actions builds and deploys on every push to main
   - GitHub Pages hosts the site
5. **The site** (one React single-page app, hash routes)
   - Main site: Harbor (this week at a glance), Port (weekly brief, orbit of platforms), Warehouse (charts and frameworks: Value Net, Verdict board, Rival outlets, Figures), Video Overview, Meet the Team (with YouTube-embedded D-ID avatar videos)
   - Control room `#/review` (Group 4 only: team access code, then each member's own password): How to use, H2 Data check, H3 Ratings, H4 Publication, agent pages, History
   - The Main site never calls the API: it reads only the static JSON published with it. Only the control room talks to the API (HTTPS JSON, signed-in writes).
6. **Local fallback**: `npm run review-mode` + `npm run dev` on a member's Mac (127.0.0.1 only)
7. **Video production** (offline, made the explainer video): Remotion 4 (React), Kokoro TTS (Kokoro-82M, local), ffmpeg loudnorm, bilingual SRT subtitles; output uploaded to R2
8. **Team videos**: D-ID AI avatar videos hosted on YouTube, embedded via youtube-nocookie.com

Flows (arrows):
- Sources → Collector → D1 (staged rows) → H2 review in the control room
- Control room ⇄ Worker ⇄ FastAPI ⇄ D1
- FastAPI → Hermes → OpenRouter (Claude) → back, checked against schema and rules
- FastAPI → GitHub repo (data snapshot) → GitHub Actions → GitHub Pages → Main site reads static JSON
- Cron → Worker → wakes container → Evidence Analyst run
- Main site → R2 (video, team photos), → YouTube (team videos)

## Tech stack (complete)

| Layer | Technology |
|---|---|
| Frontend framework | React 19, Vite 8 (with @vitejs/plugin-react) |
| Styling | Tailwind CSS 4 (@tailwindcss/vite), CSS custom properties for light/dark themes |
| Charts | Recharts 3, plus hand-built SVG charts |
| UI libraries | lucide-react (icons), simple-icons (brand logos), cmdk (search palette), Floating UI (popovers), PapaParse (CSV) |
| Fonts | Inter, Source Serif 4, Noto Serif TC, JetBrains Mono (self-hosted via Fontsource) |
| Hosting | GitHub Pages; GitHub Actions CI/CD |
| API | Python, FastAPI, Uvicorn, httpx, pydantic |
| Compute | Cloudflare Workers, Durable Objects, Containers |
| Database | Cloudflare D1 (SQLite) |
| Storage | Cloudflare R2 |
| Scheduling | Cloudflare Cron Triggers |
| AI agents | Hermes CLI (Nous Research hermes-agent image), OpenRouter, Claude Sonnet 5.5, Claude Haiku 5.5 |
| Collector | Node.js |
| Publishing | GitHub Git Data API |
| Tests | node:test (97 tests), pytest (19 tests) |
| Tooling | wrangler 4 (Cloudflare CLI), Docker / OrbStack (local container builds), ESLint, Prettier, TypeScript (video project) |
| Video | Remotion 4, Kokoro TTS, ffmpeg |
| Team media | D-ID (AI avatars), YouTube embeds |

## The existing site (constraints the design must fit)

- Pages are React components in `dashboard/src/views/`, routed by hash (`#/harbor`, `#/watch`, `#/team`…), listed in the
  sidebar NAV in `dashboard/src/App.jsx` (groups: On watch, Analysis, Media, About). A new page would be `#/architecture`.
- Design tokens in `dashboard/src/styles.css`: `--surface`, `--surface-2`, `--ink`, `--ink-2`, `--muted`, `--rule`,
  `--series-1..5` (categorical), `--partner/--both/--rival`, `--lamp` (lighthouse yellow), good/warn/danger; light and
  dark themes via `[data-theme='dark']`. Components: `Header`, `Card`, `Tag`, `Button`, `Segmented` in `components/ui.jsx`.
  Fonts: Inter (UI), Source Serif 4 (headings), JetBrains Mono (ids).
- Every page has a "Summary" and "Detail" reading mode (`.shell[data-mode]`; `.desc` hidden in Summary).
- All text is bilingual through `t()` keys in `dashboard/src/lib/i18n.jsx` (`en` and `zh` dictionaries).
- Must work from 360 px wide, by keyboard, with screen readers, and with `prefers-reduced-motion` (global rule shortens
  animations to 0.01 ms).
- Current dependencies are listed above; anything new must be justified. Pages may be lazy-loaded chunks.
- Precedent: Meet the Team (`views/Team.jsx`) is a playful, high-craft interactive page; Port has an animated orbital
  diagram (`charts/Orbit.jsx`) built with plain HTML/CSS transforms.
- simple-icons (already a dependency, verified) has logos for: React, Vite, Tailwind CSS, Cloudflare, Cloudflare Workers,
  GitHub, GitHub Actions, GitHub Pages, Python, FastAPI, SQLite, Node.js, YouTube, Docker, ESLint, Prettier, TypeScript,
  FFmpeg, OpenRouter, Anthropic, Claude, Pydantic, Lucide, pytest, RSS, Google Play, App Store.
  No logo in simple-icons: Remotion, Recharts, Uvicorn, D-ID, Fontsource, OrbStack, Hermes/Nous Research, cmdk,
  Floating UI, PapaParse, Kokoro, D1, R2, Durable Objects (use a lucide icon or a lettermark for these).
