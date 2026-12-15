# 04 · Revision: brand logos, no connecting lines

2026-12-15 · Requested by the team after the first version went live, with a reference image: glass blocks in an isometric night scene.

## What changed

1. **Logos are the products' own, in colour.** Each mark comes from simple-icons (CC0) in its brand colour, on a white chip like an app icon, so dark marks (GitHub, SQLite) stay visible. A part may show two logos: Tests (Node.js, pytest), Build tools (Cloudflare, Docker), Claude via OpenRouter, Review API (FastAPI, Python), App stores (App Store, Google Play), Video production (FFmpeg).
   - simple-icons has no mark for Cloudflare's own products (D1, R2, Durable Objects, Containers, Cron Triggers), so they use a lucide icon in Cloudflare orange.
   - It also has none for Hermes, Remotion, Kokoro, D-ID, Uvicorn, httpx, Recharts, cmdk, Floating UI, PapaParse, Fontsource or OrbStack. These keep a lucide icon or a two-letter mark.
   - GitHub Pages' simple-icons mark is a wordmark that is unreadable at chip size, so it uses a globe.
2. **No connecting lines.** The 3D arcs are gone.
   - Selecting a part lights its block in lamp light and the parts it connects to in their zone colours, and dims the rest. The panel still lists what the part receives from and sends to.
   - In a journey, the step's sending part glows in its zone colour and the receiving part pulses in lamp light. Parts from earlier steps stay half-lit, so the path can be traced.
3. **The reference's look.**
   - A night stage in both themes, like Meet the Team's harbour, with soft violet, pink and teal glows and a faint floor grid.
   - The zone plates are glass slabs with glowing edges.
   - Each part is a three-layer glass block in its zone's colour, with its card (logos and name) floating above.

## Unchanged

- Layout ("from sea to lamp" terraces) and camera.
- Keyboard model, URL state, List view, journeys, stack index.
- EN/ZH, Summary/Detail, reduced motion. The night stage is the same in light and dark themes.

The board is now 210 units wide, so the middle row's two-logo cards have room. Verified: no two cards overlap at 1180, 1366, 1440 or 1920 px, in English or Chinese.
