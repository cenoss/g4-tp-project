# Animated Video: Claude Code Prompt

Send everything inside the code block below to Claude Code as one message.

```text
GOAL
Create a 2-minute animated explainer video about ET Lighthouse, Group 4's agent-run competitive watch for ETtoday, for our CDPS class presentation. Build it with Remotion (React video framework) in a new folder: g4-tp-project/video/.

Output: a 1920×1080, 30 fps MP4 of exactly 120 seconds (3,600 frames), with English narration and burned-in English and Traditional Chinese subtitles, plus subtitle files, a storyboard and a README.

Work in phases (A–F). Commit on the real-data branch after each phase. Don't push. Don't change anything outside video/ except .gitignore.

────────────────────────────────────────
0. RULES
────────────────────────────────────────
R1 Facts only from our project. Every number, date, verdict and card in the video must come from dashboard/public/data (events.json, figures.csv, verdicts.json, outlets.json, recommendations.json, watch_briefs.json, manifest.json) or from G4_PRD_v4.md. At build time, write video/src/data/snapshot.json from those files with a script (npm run snapshot) and read every value from it. Never hardcode a number in a scene. If a value quoted in this prompt differs from the data, use the data and tell me.
R2 Status honesty. Show an action card or verdict as approved only if its status is "approved" in the data; otherwise label it "Draft". Show figures with their source ("Reuters Institute DNR 2026").
R3 No real logos, no real people. Platforms and outlets appear as text labels on neutral coloured tokens (no Google, Meta, LINE, YouTube, TVBS, SETN or NOWnews logos or brand marks). Human reviewers appear as "inspection stations": a console with a shield-and-check icon and a role label ("H2 Data Check: Peter"), never drawn people or faces.
R4 No copyrighted audio or images. Use only shapes, icons you draw in SVG, and fonts with open licences (Inter or Noto Sans; Noto Sans TC for Chinese). No music. Optional sound effects only if generated in code (simple synth clicks or whooshes rendered to WAV), kept at least 18 dB below the voice.
R5 Plain English for an ESL audience. Narration and subtitles use the exact text in Section 3. On-screen titles, zone signs and labels are in English, in Title Case (initial caps). Subtitles are bilingual (Section 3).
R6 Readable on a classroom projector. Body text ≥ 36 px, labels ≥ 28 px, titles ≥ 64 px at 1080p. Contrast ratio ≥ 4.5:1. Keep all text inside a 90% title-safe area.
R7 Secrets. Don't read or print dashboard/.env.
R8 If a required tool is missing or blocked (a voice, ffmpeg, a permission), STOP and ask me. Don't fall back to a lower-quality method silently.

────────────────────────────────────────
1. VISUAL STYLE
────────────────────────────────────────
- Theme: a clean high-tech news factory at night, matching the site. Background deep navy (#0B1530 → #0F1E45 gradient), panels slightly lighter navy, accent cyan (#38BDF8) for machinery light and the lighthouse beam, white text.
- Signal colours (same meaning as the site's Watch Tower legend), used consistently everywhere:
  cooperation = blue (#3B82F6), competition = red (#EF4444), both = purple (#8B5CF6), neutral = grey (#94A3B8).
- Status colours: approved = green (#22C55E), draft = amber (#F59E0B), rejected = muted red outline.
- Agents are friendly flat-style robots (rounded rectangles, one "eye" light, a model badge on the chest: "Sonnet" or "Opus") with name plates: "Evidence Analyst", "Research Synthesist", "Business Strategist".
- "Moves" are crates on a conveyor belt. Each crate shows a player label, a 3–6 word description and a date. When tagged, it gets a coloured signal stamp and a relevance light (high, moderate, low).
- Motion: smooth springs (Remotion spring(), damping ~200), no flashing (nothing faster than 3 changes per second), gentle camera pans between factory zones.
- The ET Lighthouse logo: a simple drawn lighthouse with a rotating cyan beam (your own SVG).

────────────────────────────────────────
2. STORYBOARD (120 s at 30 fps)
────────────────────────────────────────
Scene timings are targets. The narration drives final timing (Section 3, N1), but the total must be exactly 3,600 frames. "Narration" refers to the numbered sentences in Section 3.

S1 Hook, 0:00–0:12 (frames 0–359). Narration 1–3.
- News crates labelled "ETtoday Story" slide toward a big glowing box labelled "AI Answer". Readers' clicks (small dots) stop at the box instead of reaching ETtoday's site icon.
- Small source line: "Google AI Overviews; Meta link limits for unsubscribed Pages (in test)".

S2 The Game Keeps Changing, 0:12–0:30 (360–899). Narration 4–8.
- A Value Net diagram: ETtoday in the centre; Customers (readers, advertisers) top, Suppliers (journalists, creators, tech) bottom, Competitors (NOWnews, TVBS, SETN) left, Complementors (Google, Meta, LINE, YouTube) right.
- The platform tokens FLIP: each complementor token slides from the Complementors side toward the Competitors side and back, changing colour from blue to purple to red, with one-line real examples from the data:
  - Google: "Sends Readers" → "AI Answers Keep Them"
  - Meta: "Page Reach" → "New Terms May Let It Crawl News Sites" (23 Oct 2026; put on hold 19 Nov)
  - LINE: "LINE TODAY Carries ETtoday" → "LINE TODAY Adds Reuters International News" (13 Nov 2026)
  - YouTube: "Video Reach" → "Rival TVBS Draws 6.59M Election-Night Views There" (28 Nov 2026, TVBS's own count)
- Big title: "Today Your Complementor. Tomorrow Your Biggest Rival."

S3 Why We Built ET Lighthouse, 0:30–0:40 (900–1199). Narration 9–10.
- The lighthouse rises; its beam sweeps across the four platform tokens and three rival tokens.
- Title: "One Question for EMI". Question card: "Which Platforms Should ETtoday Partner With, and Which Should It Treat as Rivals?"

S4 Who Uses It, 0:40–0:50 (1200–1499). Narration 11–14.
- Three consoles light up in a row, each with an icon and label:
  1. "EMI Senior Management: Decides" (reads the summary in about 10 minutes)
  2. "ETtoday Strategy Team (Group 4): Prepares" (checks data and approves)
  3. "Function Owners: Act" (partnerships, newsroom, product, video, legal)

S5 The News Factory, 0:50–1:28 (1500–2639). Narration 15–22. The core scene: one continuous left-to-right conveyor, camera panning zone by zone. Each zone has a sign in Title Case.
  Z1 "Intake" (1500–1649): crates arrive from source pipes labelled "Platform Newsrooms", "Rival Sites", "YouTube API", "App Stores", "Reuters Figures", "Team Records". A gate scans each pipe: "robots.txt Check: Allowed". One pipe ("Blocked Site") stays shut with a small lock. A wall clock reads "Daily Collect" with a small "Run Now" button glowing (scheduled or on demand).
  Z2 "Evidence Analyst (Sonnet)" (1650–1799): the robot scans each crate with a light beam and stamps it blue, red, purple or grey, plus a relevance light. One off-topic crate (a gadget launch) is pushed to a "Rejected" chute.
  Z3 "H2 Data Check" (1800–1919): an inspection station (shield-and-check console, label "Peter") compares each crate to a small "Source Page" card. Green check → the crate goes into a vault labelled "Verified Data: 32 Events, 85 Figures" (values from the snapshot). One crate gets "Drop".
  Z4 "Research Synthesist (Opus)" (1920–2069): the robot reads the vault and stamps verdict plates: "Google: Both", "LINE: Both", "YouTube: Both", "Meta: No Verdict Yet", and rival plates "TVBS: Priority", "SETN: Priority", "NOWnews: Insufficient Evidence" (from the snapshot).
  Z5 "H3 Ratings Check" (2070–2219): a two-key panel. Two keys turn ("Approve 1 of 2", "Approve 2 of 2") and a plate turns green. One plate gets "Request Changes": it rides a return loop back to the robot, the robot reworks it (a "Run Now" button and a 20-second timer icon), and it comes back amber "Draft 0 of 2".
  Z6 "Business Strategist (Opus)" (2220–2369): the robot assembles action cards from the plates. Show 3 real cards from the snapshot, for example "REC-001 Monthly Traffic-by-Channel Report: Do First, Now", "REC-003 Join the Google Taiwan News AI Lab: Quick Win, Now", "REC-007 Next Big Live Event as One Package: Do First, Next". Each card shows its status from the data.
  Z7 "H4 Publication Check" (2370–2489): the two-key panel again for cards, brief and headline. A small "Rejected" bin with a reason tag; approved items roll on.
  Z8 "ET Lighthouse" (2490–2639): approved items rise into the lighthouse; the beam lights up a laptop showing the Harbor page layout (Headline, Watch Tower, Transponder, Radio Satellite), drawn as a simplified wireframe in the site's colours. Small notes: "Published Site Is Read-Only" and "Pro Limit Reached? The Line Stops Safely." (a red stop light flashes once, then resets).

S6 Business Intelligence, 1:28–1:46 (2640–3179). Narration 23–26. Four quick charts, each about 4.5 s, built from snapshot data, each with a Title Case title and a source line:
  C1 "Weekly Online Use and Trust, 2026": grouped bars for ETtoday, TVBS, SETN (values from figures.csv; expected ETtoday 38% / 46%, TVBS 31% / 52%, SETN 20% / 36%). Callout: "Read More, Trusted Less". Then a small line: ETtoday trust 2024 → 2026 (expected 51% → 46%).
  V1 "Platform Verdicts": 2×2 grid, cooperation value × competition pressure; tokens settle: Google, LINE, YouTube in "Both"; Meta outside with "No Verdict Yet".
  V2 "Which Rivals to Watch": 2×2 market commonality × resource similarity; TVBS and SETN in "Priority"; NOWnews greyed "Insufficient Evidence".
  YouTube "Video Output, November 2026": bars of uploads (expected ETtoday 957, TVBS 5,382, SETN 3,490).
  Optional if time allows: V3 timeline snippet "Meta Terms (23 Oct) → Put on Hold (19 Nov): 27 Days".

S7 How EMI Uses It, 1:46–1:56 (3180–3479). Narration 27–29.
- A clock reads "Monday" and "10 Minutes". Six screen cards flip in order: "1 Headline", "2 Watch Tower", "3 Transponder", "4 Radio Satellite", "5 Weekly Watch", "6 Analytics (Only If Asked Why)".
- Then three icons: "Decide" → "Owners Act" → "Triggers Reopen Cards", looping back with an arrow to the factory intake.

S8 Close, 1:56–2:00 (3480–3599). Narration 30.
- Lighthouse with beam; title "ET Lighthouse"; subtitle "Agents Draft. People Decide."; small line "Group 4 · CDPS · NCNU · Built on Public Data".

────────────────────────────────────────
3. NARRATION AND SUBTITLES (required)
────────────────────────────────────────
N1 English narration for the whole video.
- Generate it with macOS `say`. First run `say -v '?'` and use the best English voice installed, in this order: any "(Premium)" voice, then any "(Enhanced)" voice, then "Samantha". If no Premium or Enhanced English voice is installed, STOP and ask me to download one in macOS's Spoken Content settings before continuing.
- Speaking rate about 150 words per minute (`say -r 150`); adjust per clip only if a line doesn't fit its scene.
- Generate one audio clip PER SENTENCE into video/public/audio/sNN_kk.aiff, convert to WAV with ffmpeg and normalise loudness to about -16 LUFS (ffmpeg loudnorm). If ffmpeg is missing, STOP and ask me to install it.
- Measure each clip with ffprobe. Place each clip with <Audio> at its sentence start. Leave 0.3–0.5 s of silence between sentences and at least 0.5 s at each scene change.
- Narration drives timing: scene lengths may shift by up to ±3 s from the storyboard to fit the speech, but the total must stay exactly 3,600 frames (120.0 s). If the narration doesn't fit, shorten pauses first, then raise the rate (max 165 wpm), then tell me which line to cut. Never cut a line yourself.

N2 Subtitles, burned into the video, in two languages on every cue:
- Line 1: English (white, Inter or Noto Sans, 38 px, semi-bold).
- Line 2: Traditional Chinese (zh-TW) (light cyan #BAE6FD, Noto Sans TC, 38 px).
- Bottom-centred inside the title-safe area, on a dark translucent band (#0B1530 at 75% opacity), never covering key factory labels (move the band up or the labels if they would overlap).
- One cue = one sentence or a short phrase, so that English is at most 2 lines (≤ 42 characters per line) and Chinese at most 1 line (≤ 20 characters). Split long sentences into several cues, timed to the words in the audio.
- Cue timing comes from the measured sentence clips; each cue shows for at least 1.5 s and never overlaps the next.
- Use the exact text below. Don't rewrite or retranslate it. Product and agent names stay in English inside the Chinese line.

N3 Subtitle files, all UTF-8: out/et-lighthouse-2min.en.srt, out/et-lighthouse-2min.zh-TW.srt, and out/et-lighthouse-2min.bilingual.srt (English line then Chinese line per cue).

N4 Narration and subtitle text (EN | zh-TW), by scene

S1 Hook
1. Search engines now answer readers' questions directly. | 搜尋引擎現在直接回答讀者的問題。
2. Social platforms limit links. | 社群平台限制貼文連結。
3. Fewer readers click through to news sites like ETtoday. | 點進 ETtoday 等新聞網站的讀者越來越少。

S2 The Game Keeps Changing
4. And the players keep changing roles. | 而且各方的角色不斷改變。
5. Google sends readers, but its AI answers keep them. | Google 帶來讀者，但它的 AI 回答也把讀者留住。
6. LINE TODAY carries ETtoday, and now carries Reuters too. | LINE TODAY 刊登 ETtoday，現在也刊登路透社。
7. Today a platform is your complementor. | 今天，平台是你的互補者。
8. Tomorrow it can be your biggest rival. | 明天，它可能是你最大的對手。

S3 Why We Built ET Lighthouse
9. So we built ET Lighthouse to answer one question for EMI: | 因此我們打造 ET Lighthouse，為東森國際回答一個問題：
10. which platforms to partner with, and which to treat as rivals? | 該與哪些平台合作，又該把哪些平台視為對手？

S4 Who Uses It
11. EMI senior management decides. | 東森國際高層負責決策。
12. Our strategy team prepares and checks. | 我們的策略團隊負責準備與審核。
13. Function owners act. | 各部門負責人負責執行。
14. The agents draft. People decide. | AI 代理負責起草，由人來做決定。

S5 The News Factory
15. Here is the news factory. | 這裡是新聞工廠。
16. Every day, scripts collect moves only from sites that allow us. | 每天，程式只從允許我們存取的網站收集動態。
17. The Evidence Analyst tags each move as cooperation, competition, or both. | Evidence Analyst 將每則動態標記為合作、競爭或兩者皆是。
18. A person checks every fact against its source. | 每項事實都由人對照來源查核。
19. The Research Synthesist rates each platform and rival. | Research Synthesist 為每個平台與對手評級。
20. Two members must approve, or send it back for changes. | 必須由兩位成員核准，或退回修改。
21. The Business Strategist turns the ratings into action cards. | Business Strategist 把評級轉成行動卡。
22. Two members approve again, and only approved work reaches management. | 兩位成員再次核准，只有核准的內容才會送到管理層。

S6 Business Intelligence
23. The charts show the picture. | 圖表呈現整體情況。
24. ETtoday is read more than TVBS, but trusted less. | ETtoday 的讀者比 TVBS 多，但信任度較低。
25. Google, LINE and YouTube are both partner and rival. | Google、LINE 和 YouTube 既是夥伴，也是對手。
26. TVBS and SETN need the closest watch, and they publish far more video. | TVBS 和三立最需要密切關注，而且它們發布的影片多得多。

S7 How EMI Uses It
27. Every Monday, management reads six screens in about ten minutes, | 每週一，管理層用約十分鐘看完六個畫面，
28. decides, and assigns owners. | 做出決定並指派負責人。
29. Then the factory watches again. | 接著，工廠再次開始監看。

S8 Close
30. ET Lighthouse. Agents draft. People decide. | ET Lighthouse：AI 代理起草，由人來決定。

N5 Facts check: sentences 5, 6, 24, 25 and 26 must match snapshot.json (the Google and LINE moves, Reuters use and trust, verdicts, rival priorities, November uploads). If the data says otherwise, STOP and show me the difference before rendering. Don't change the sentence yourself.

────────────────────────────────────────
PHASE A — Project Setup
────────────────────────────────────────
A1 In g4-tp-project/video/, scaffold non-interactively: `npx create-video --yes --blank .` (or into a subfolder if the CLI requires it, then move the contents up). TypeScript.
A2 Register one composition in src/Root.tsx: id "ETLighthouse", component ETLighthouse, durationInFrames 3600, fps 30, width 1920, height 1080. Also register each scene as its own composition (in a <Folder> "Scenes") for previewing.
A3 Structure: src/scenes/S1Hook.tsx … S8Close.tsx; src/components/ (Robot, Crate, Conveyor, InspectionStation, TwoKeyPanel, Lighthouse, ChartBar, Grid2x2, SubtitleBand, TitleCard, SourceLine); src/theme.ts (colours, fonts, sizes); src/data/snapshot.json; src/timeline.ts (all scene and sentence start frames and durations in one place); src/copy.ts (all on-screen titles, signs and labels); src/narration.ts (the 30 sentences from Section 3, English and Chinese). Use <Sequence> or TransitionSeries for scenes, with 10–15 frame cross-fades.
A4 Load Inter (or Noto Sans) and Noto Sans TC as local font files in public/fonts/.
A5 Add video/node_modules and video/out to .gitignore.
A6 npm scripts in video/package.json: "snapshot" (build snapshot.json from ../dashboard/public/data), "voice" (generate, convert, normalise and measure the narration clips, and write the measured durations into src/data/audio.json), "studio", "render" (npx remotion render ETLighthouse out/et-lighthouse-2min.mp4 --codec h264), "stills" (render one PNG per scene at its midpoint into out/stills/), "srt" (write the three subtitle files).

────────────────────────────────────────
PHASE B — Data Snapshot
────────────────────────────────────────
B1 scripts/snapshot.mjs reads the dashboard data and writes snapshot.json with: event and figure counts; verdicts (platform, verdict, ratings, status); outlet ratings; the 3 example cards (rec_id, short action, priority, horizon, status); Reuters 2026 use and trust for ETtoday, TVBS, SETN, plus ETtoday trust 2024–2026; YouTube uploads for Nov 2026 per outlet; the four S2 example events (date, actor, short label) found by date and actor; the W48 headline and its status.
B2 Print a table of every value used, and flag any difference from the expected values in this prompt (including the N5 facts check).

────────────────────────────────────────
PHASE C — Build Scenes
────────────────────────────────────────
C1 Build the components, then the scenes in order, following the storyboard and style exactly.
C2 All on-screen titles, signs and labels come from src/copy.ts; all spoken and subtitle text comes from src/narration.ts, so wording can be changed in one place.

────────────────────────────────────────
PHASE D — Narration
────────────────────────────────────────
D1 Run npm run voice (Section 3, N1). Report the voice used and each sentence clip's duration.
D2 Fit the timeline to the measured clips (Section 3, N1) and update src/timeline.ts.
D3 Build the SubtitleBand component and burn in the bilingual cues (Section 3, N2).

────────────────────────────────────────
PHASE E — Render and Check
────────────────────────────────────────
E1 Render stills (npm run stills), plus 3 extra stills showing subtitles over a busy factory shot, a chart and the close. Look at every still yourself. Check: text inside the safe area; nothing overlapping or cut off; font sizes per R6; subtitles readable; colours match the signal and status meanings; no logos or people.
E2 Render the MP4 (npm run render). Verify with ffprobe: duration 120.0 s (±0.1), 1920×1080, 30 fps, an AAC audio track, loudness about -16 LUFS.
E3 Watch the full render and confirm every subtitle cue appears while its sentence is spoken (±0.3 s), with no two cues on screen together.
E4 Write the three subtitle files (npm run srt; Section 3, N3).
E5 Fix anything that fails and re-render.

────────────────────────────────────────
PHASE F — Docs and Report
────────────────────────────────────────
F1 video/README.md: what this is; how to preview (npm run studio), refresh data (npm run snapshot), regenerate the voice (npm run voice), render (npm run render) and export subtitles (npm run srt); where every number comes from.
F2 video/storyboard.md: the final scene list with frame ranges, narration sentence numbers, on-screen text and data values used.
F3 Report back: the output path; the duration, audio and loudness checks; the voice used; each sentence clip's duration and the final scene lengths in frames; the snapshot value table; any data differences from this prompt; what was skipped (sound effects) and why; and the commit hashes (not pushed).
```

## After It Finishes

1. Open `video/out/stills/` first to check the look, then watch the MP4.
2. Ask a teammate who reads Chinese to check the subtitle lines in `video/src/narration.ts`.
3. To change wording, edit `copy.ts` (on-screen text) or `narration.ts` (speech and subtitles), then run `npm run voice` (only if the narration changed) and `npm run render`.
4. If the site data changes after another weekly run, run `npm run snapshot` before rendering, so the numbers stay current.
