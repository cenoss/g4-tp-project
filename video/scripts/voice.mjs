// npm run voice              -> all 30 sentences: Kokoro -> loudnorm (-16 LUFS) -> ffprobe -> public/audio + src/data/audio.json
// npm run voice -- --samples -> sentences 1, 17, 24 in three voices, into out/voice-samples/ (to pick a voice)
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SENTENCES } from "../src/narration.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const p = (...a) => join(root, ...a);
const readJson = (f) => JSON.parse(readFileSync(p(f), "utf8"));
const config = readJson("scripts/voice.config.json");
const pronounce = Object.fromEntries(Object.entries(readJson("scripts/pronounce.json")).filter(([k]) => !k.startsWith("_")));
const samples = process.argv.includes("--samples");
const FPS = 30;
const LUFS = -16;
const FILTER = `loudnorm=I=${LUFS}:TP=-1.5:LRA=11`;

const sh = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} failed:\n${r.stderr}`);
  return r;
};

// Spoken text only: subtitles keep the original wording.
const spoken = (text) => Object.entries(pronounce).reduce((t, [w, s]) => t.replace(new RegExp(`\\b${w}\\b`, "g"), s), text);

const speedFor = (n) => {
  const s = config.overrides[n] ?? config.speed;
  if (s < config.speedRange[0] || s > config.speedRange[1]) throw new Error(`Sentence ${n}: speed ${s} is outside ${config.speedRange.join("-")}`);
  return s;
};

// Two-pass loudnorm in linear mode: measure, then apply the measured values. 24 kHz mono 16-bit out.
const normalise = (src, dst) => {
  const m = sh("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", `${FILTER}:print_format=json`, "-f", "null", "-"]).stderr;
  const j = JSON.parse(m.slice(m.lastIndexOf("{"), m.lastIndexOf("}") + 1));
  const af = `${FILTER}:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
  sh("ffmpeg", ["-hide_banner", "-nostats", "-y", "-i", src, "-af", af, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", dst]);
};

const duration = (f) => Number(sh("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", f]).stdout);

const renderAll = (jobs, rawDir) => {
  mkdirSync(rawDir, { recursive: true });
  const jobFile = join(rawDir, "jobs.json");
  writeFileSync(jobFile, JSON.stringify(jobs));
  const r = spawnSync(p(".venv/bin/python"), [p("scripts/kokoro_tts.py"), jobFile], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error("Kokoro rendering failed (see output above)");
};

if (samples) {
  const dir = p("out/voice-samples"), raw = p("out/voice-raw");
  rmSync(raw, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const jobs = config.sampleVoices.flatMap((voice) =>
    config.sampleSentences.map((n) => ({ n, voice, text: spoken(SENTENCES.find((s) => s.n === n).en), speed: speedFor(n), out: join(raw, `${voice}_s${String(n).padStart(2, "0")}.wav`) })),
  );
  renderAll(jobs, raw);
  for (const j of jobs) normalise(j.out, join(dir, j.out.split("/").pop()));
  console.log(`\nSamples in ${dir}:`);
  for (const j of jobs) console.log(`  ${j.out.split("/").pop()}  ${duration(join(dir, j.out.split("/").pop())).toFixed(2)} s  "${j.text}"`);
} else {
  const audioDir = p("public/audio"), raw = p("out/voice-raw");
  rmSync(raw, { recursive: true, force: true });
  rmSync(audioDir, { recursive: true, force: true });
  mkdirSync(audioDir, { recursive: true });
  const seen = {};
  const clips = SENTENCES.map((s) => {
    const k = (seen[s.scene] = (seen[s.scene] ?? 0) + 1);
    const name = `s${String(s.scene).padStart(2, "0")}_${String(k).padStart(2, "0")}.wav`;
    return { n: s.n, scene: s.scene, k, file: name, spoken: spoken(s.en), speed: speedFor(s.n) };
  });
  renderAll(clips.map((c) => ({ voice: config.voice, text: c.spoken, speed: c.speed, out: join(raw, c.file) })), raw);
  for (const c of clips) {
    normalise(join(raw, c.file), join(audioDir, c.file));
    c.words = JSON.parse(readFileSync(join(raw, `${c.file}.words.json`), "utf8"));
    c.seconds = Number(duration(join(audioDir, c.file)).toFixed(3));
    c.frames = Math.ceil(c.seconds * FPS);
  }
  writeFileSync(p("src/data/audio.json"), JSON.stringify({ engine: "Kokoro (hexgrad/Kokoro-82M, Apache-2.0)", voice: config.voice, speed: config.speed, lufs: LUFS, sampleRate: 24000, clips }, null, 2) + "\n");
  console.log("\n  n  clip         sec    spoken text");
  for (const c of clips) console.log(`${String(c.n).padStart(3)}  ${c.file}  ${c.seconds.toFixed(2).padStart(5)}  ${c.spoken}`);
  console.log(`\nTotal narration: ${clips.reduce((t, c) => t + c.seconds, 0).toFixed(1)} s of 120 s`);
}
