# ET Lighthouse: 2-Minute Explainer Video

Remotion project (1920×1080, 30 fps, 3,600 frames) with Kokoro narration and burned-in bilingual subtitles (English + Traditional Chinese).

## Commands

```bash
npm install
npm run fonts      # copy Inter and Noto Sans TC into public/fonts
npm run snapshot   # read dashboard/public/data and write src/data/snapshot.json
npm run voice      # regenerate narration (Kokoro) and src/data/audio.json
npm run studio     # preview
npm run stills     # one still per scene into out/stills/
npm run render     # out/et-lighthouse-2min.mp4
npm run srt        # out/et-lighthouse-2min.{en,zh-TW,bilingual}.srt
```

Rendering order after a change: `snapshot` → `voice` → `render` → `srt`.

## Data

Every number on screen is read from `src/data/snapshot.json`, which `npm run snapshot` builds from `dashboard/public/data` (and `G4_PRD_v4.md` for text). No scene hardcodes a figure. Items show as approved only if their status in the data is "approved"; otherwise "Draft". Claims the data does not verify are tagged "Unverified". Figures show their source ("Reuters Institute DNR 2026").

## Voice

Narration is **Kokoro TTS** (hexgrad/Kokoro-82M, **Apache-2.0**), voice `af_heart`, running locally in a Python virtual environment (`video/.venv`). **No online TTS service was used.** `scripts/pronounce.json` changes only what is spoken (for example "E-T today"); subtitles use the original text. Loudness is normalised to about -16 LUFS with ffmpeg loudnorm. Word timings from Kokoro drive the subtitle cue timing.

## Subtitles

`src/cues.ts` splits each sentence into cues (English up to 2 lines of 42 characters, Chinese one line of up to 20 characters) and times them to the spoken words. The build throws if the pieces do not match the narration text.

## Assets

Drawn SVG and CSS only, no logos, no people, no music. Fonts: Inter and Noto Sans TC (SIL OFL), copied with their licences into `public/fonts`.
