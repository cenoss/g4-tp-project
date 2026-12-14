# Review API

The live control room's backend, on Cloudflare (Workers Paid plan):

| Piece | What it is |
|---|---|
| Worker (`worker/index.js`) | The public address. It forwards the room's requests to the container, gives the container the database, and runs the weekly cron. |
| Container (`Dockerfile`) | FastAPI (Python) and the Hermes CLI with the three agent profiles, in the official `nousresearch/hermes-agent:latest` image. Size `standard-1` (½ vCPU, 4 GB). One instance only. |
| D1 database `psd` | SQLite: the site data, decisions with their private notes, jobs, the H2 inbox, password hashes. Only the Worker can reach it; the container asks through the Worker. |

The site stays on GitHub Pages. The control room (`#/review`) reads and writes through this API. The management pages read the static `public/data` files. About a minute after the last change, the API commits a fresh copy of those files to GitHub, and the Pages deploy publishes them.

The agents run through Hermes with OpenRouter. They use Claude Sonnet 5.5 (`HERMES_MODEL`, $2 in / $10 out per million tokens; it follows the JSON formats reliably, where a free model did not) and fall back to Claude Haiku 5.5 (`HERMES_FALLBACK_MODEL`, $0.10 / $0.50) when it is unavailable. A run costs a few US cents. They get no tools (no terminal, files, web or memory) and see none of the API's secrets: they read the data in the prompt and answer with JSON, and the API checks every answer before writing anything.

**The Evidence Analyst's run (one job, two steps):** step 1, the collector (code, no AI; `dashboard/scripts/collect`, copied into the image) reads the permitted sources for the last two weeks, checks robots.txt and stages new candidate events and figures; step 2, the Evidence Analyst tags each new event or rejects it with a reason. It runs by itself every Monday at 01:00 UTC (09:00 Taipei, a Cron Trigger, which keeps the container awake until the run ends), and any time from the room: **Run now** on the Evidence Analyst, or **Collect**. Files for `data_inbox` are uploaded in the room (Inbox → **Upload a file**): the same loader (`inbox.mjs`) checks and stages them.

**Monday drafting:** every Monday the cron fires at 01:00, 01:20 and 01:40 UTC (09:00, 09:20, 09:40 Taipei). The Evidence Analyst collects and tags first. Once the collected rows are checked (H2 empty: Peter has applied them), the Research Synthesist's fresh check of draft ratings starts, then the Business Strategist's run. That run first drafts the brief for the last full week (Monday to Sunday), and for any week since the newest brief that has none (backfill, up to 8 weeks): code fills in the verified platform and rival moves with their §2.3 responses, rating changes and fired triggers; the agent writes the headline, watch_next and the card links. If last week's brief is still an unapproved draft and rows checked later changed its moves, a new run rebuilds those parts and clears the headline for the agent to write again. A run whose day has passed still starts later that week when the API is awake. The brief and its headline go to H4; the Harbor shows the headline only when the last full week's brief is approved by two members, otherwise "Awaiting approval". Each cron keeps calling while a run is going or the next one is due, for at most 14 minutes.

**Sleep:** to keep the bill down, the container sleeps after 10 minutes without requests. The next visitor waits for it to start (usually well under a minute), then it answers normally. Nothing is lost by sleeping: the data is in D1. The control room polls while it is open, which keeps the container awake during a job; a job cut off by sleep (for example the Monday run with nobody watching) is marked failed at the next start and can be run again with **Run now**.

## Secrets: names only

Set each with `npx wrangler secret put <NAME>` in your own terminal window (it asks for the value and waits; nothing is saved in files). Not through Claude Code's `!`: that cannot answer the prompt, and an empty value is saved. Never commit or paste them anywhere.

| Name | What it is | Where it comes from |
|---|---|---|
| `OPENROUTER_API_KEY` | Pays for the agent runs | openrouter.ai → Keys. Set a credit limit on the key (for example $5). |
| `GITHUB_TOKEN` | Lets the API commit the data snapshot | GitHub → Settings → Developer settings → Fine-grained tokens. Repository access: only `cenoss/g4-tp-project`. Permissions: **Contents: Read and write**. Expiry: 30 days. |
| `SESSION_SECRET` | Signs reviewers' sign-in tokens, and the cron's call | `openssl rand -hex 32` |
| `YOUTUBE_API_KEY` (optional) | YouTube figures in the collector's step (subscribers, views) | The key in your local `dashboard/.env`. Without it the run skips YouTube figures and logs it. |

Reviewers' passwords are not Worker secrets: each one is hashed on your computer (step 5), and D1 keeps only the scrypt hash.

Settings, not secrets, are in `wrangler.jsonc` under `vars`:
- `REQUIRED_APPROVALS`: 2, or 1 for a night with one reviewer.
- `ALLOWED_ORIGINS`: `https://cenoss.github.io`.
- `HERMES_MODEL` and `HERMES_FALLBACK_MODEL`. Model IDs are as listed at openrouter.ai/models. Change them here and `npx wrangler deploy`; the next container start uses them.

## Setup (from the Mac, in `backend/`)

You need Docker Desktop (or OrbStack) running, and Node.js. Wrangler builds the image with Docker and uploads it.

### 1. Sign in and create the database

```
npm install
npx wrangler login
npx wrangler d1 create psd
```

Copy the `database_id` it prints into `wrangler.jsonc` (in `d1_databases`, replacing the zeros).

### 2. Secrets

```
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put SESSION_SECRET
```

### 3. Deploy

```
npx wrangler deploy
```

The first deploy builds and uploads the image (about 4 GB, so it takes a while). It prints the address, `https://psd-review-api.<your-subdomain>.workers.dev`. To use your own domain instead: Cloudflare dashboard → **Workers & Pages → psd-review-api → Settings → Domains & Routes → Add → Custom domain**, for example `review-api.<your-domain>`.

### 4. One-time import (data, staging rows, decisions with notes)

The admin commands run inside the api image and write a SQL file; Wrangler then runs it on D1.

```
docker build -t psd-review-api -f Dockerfile ..
docker run --rm -v "$PWD/../dashboard/public/data:/import/data:ro" -v "$PWD/../data_staging:/import/staging:ro" -v "$PWD:/out" \
  --entrypoint /opt/api/venv/bin/python psd-review-api -m app.manage import /import --sql /out/import.sql
npx wrangler d1 execute psd --remote --file import.sql
rm import.sql
```

`import.sql` holds the private notes: delete it right after. The import runs once: a second run stops at its first data line and changes nothing.

### 5. Reviewer passwords

Run this once per reviewer: Peter, Adam, Calista, Bella, Helena and ShihminLo. Use at least 10 characters. It asks for the password twice and never shows it; the file holds only the hash.

```
docker run --rm -it -v "$PWD:/out" --entrypoint /opt/api/venv/bin/python psd-review-api -m app.manage set-password ShihminLo --sql /out/pw.sql
npx wrangler d1 execute psd --remote --file pw.sql
rm pw.sql
```

### 6. Check it

```
curl https://<your-api-address>/api/health
```

The first call wakes the container (usually well under a minute; longer when Cloudflare first fetches the image onto a machine). Then it shows `"ok": true, "database": true`.

### 7. Point the live site at the API (GitHub)

1. Go to the repo → **Settings → Secrets and variables → Actions → Variables** and add `REVIEW_API_URL` = your API address (no trailing slash).
2. Under **Actions → Deploy to GitHub Pages**, click **Run workflow** (or push any commit).
3. Open `https://cenoss.github.io/g4-tp-project/#/review`, enter the access code, pick a name and **Sign in to review** with that reviewer's password.

## Running it

- **Health:** `curl https://<your-api-address>/api/health` shows the database, the running job and the last snapshot commit.
- **Logs:** `npx wrangler tail`, or in the dashboard **Workers & Pages → psd-review-api → Logs** (and **Containers** for the container's own).
- **Update the code:** `git pull && npx wrangler deploy`.
- **Look at the data:** `npx wrangler d1 execute psd --remote --command "SELECT item, decision, time FROM decisions ORDER BY id DESC LIMIT 10"`.
- **End of semester:** delete the `REVIEW_API_URL` variable on GitHub and re-run the deploy (the live room goes back to read-only), then `npx wrangler delete` and `npx wrangler d1 delete psd`.

Before you push from a laptop, run `git pull`. The API commits `dashboard/public/data` to `main`, so your local copy falls behind.

No backups are taken, as agreed. D1's Time Travel can still restore the database to an earlier minute (`npx wrangler d1 time-travel`).

## Testing locally

`npx wrangler dev` runs the same Worker, container and a local D1 on your computer (Docker must be running). Put throwaway values in a file `.dev.vars` (ignored by git):

```
SESSION_SECRET=any-long-throwaway-value
OPENROUTER_API_KEY=a-throwaway-value
ALLOWED_ORIGINS=https://cenoss.github.io,http://localhost:5173
```

Load data with the commands of steps 4 and 5, using `--local` instead of `--remote`, then run `npx wrangler dev --test-scheduled`. `curl "http://localhost:8787/__scheduled?cron=0+1+*+*+1"` fires the Monday cron. Delete `.wrangler/` afterwards: the local D1 holds a copy of the notes.

The API tests run inside the image, on a SQLite file, with a stand-in `hermes`:

```
docker build -t psd-review-api:dev -f Dockerfile ..
docker run --rm -u root --entrypoint /bin/sh -v "$PWD/tests:/opt/api/tests:ro" psd-review-api:dev \
  -c '/opt/api/venv/bin/pip install -q pytest && cd /opt/api && /opt/api/venv/bin/python -m pytest -q -p no:cacheprovider tests'
```

## Fallback: a laptop or a VM

The same image runs with Docker Compose and a plain SQLite file (`DATABASE=sqlite`), reached through a Cloudflare Tunnel. Use it only if Cloudflare Containers are unavailable.

1. Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** (Cloudflared, Docker). Its token is `CLOUDFLARE_TUNNEL_TOKEN`. Public hostname: `review-api.<your-domain>` → **HTTP** `api:8000`.
2. `cp .env.example .env`, fill in the four secrets, then `docker compose up -d --build`.
3. The import and passwords go straight into the SQLite file (no `--sql`):
   ```
   docker compose exec api /opt/api/venv/bin/python -m app.manage import /import
   docker compose exec api /opt/api/venv/bin/python -m app.manage set-password ShihminLo
   ```
4. The weekly run happens inside the API: every minute it checks whether Monday 09:00 Taipei has passed.

Only one of the two may serve the live site at a time; they do not share data.

## How it maps to the local review server

The routes and answers are the same as `dashboard/scripts/review/server.mjs`, so the control room works against either. The rules are ported from `src/lib/reviewRules.js`, `schema.js` and `model.js` (`app/rules.py`, `app/schema.py`, `app/model.py`), and the jobs from `scripts/review/jobs.mjs` and `scripts/tag/tag.mjs` (`app/jobs.py`). If you change a rule, change both copies.

Differences:
- **Sign-in:** a password per reviewer instead of the team PIN.
- **Inbox:** the H2 list is always current, so **Refresh list** only reports the count.
- **Collect** starts the Evidence Analyst's run (collect, then tag). **Load inbox** is **Upload a file**: one `data_inbox` CSV per upload, staged by the same loader.
- **Model limits:** a model-provider limit pauses runs for 15 minutes; locally it stops them until a restart.
