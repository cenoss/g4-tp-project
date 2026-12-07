// All scene and sentence timing in one place. 30 fps, exactly 3,600 frames.
// The narration drives timing: every scene is as long as its sentences need (lead-in + clips + gaps +
// tail), and The News Factory (S5) takes up the remaining frames so the total is exactly 3,600.
// Re-run `npm run voice` after a wording change and everything below follows.
import audio from "./data/audio.json" with { type: "json" };
import { SENTENCES } from "./narration.ts";
import { VIDEO } from "./theme.ts";

export type SceneId = "S1Hook" | "S2Game" | "S3Why" | "S4Users" | "S5Factory" | "S6Charts" | "S7Monday" | "S8Close";
export type SceneSpan = { id: SceneId; number: number; title: string; start: number; duration: number };
export type SentenceSpan = { n: number; scene: number; file: string; start: number; frames: number; end: number };

/** Silence before the first sentence of a scene (0.5 s). */
export const LEAD = 15;
/** Silence between sentences (0.3 s; the brief allows 0.3 to 0.5 s). */
export const GAP = 9;
/** Silence after the last sentence of a scene (0.5 s); with LEAD this gives 1 s at every scene change. */
export const TAIL = 15;
/** Cross-fade length in frames (scene fades in over the previous scene). */
export const CROSSFADE = 12;
/** The News Factory needs at least this long after sentence 22 starts for the Publication Check and the lighthouse. */
const MIN_FACTORY_AFTER_S22 = 150;

const SCENE_LIST: [SceneId, string][] = [
  ["S1Hook", "Hook"],
  ["S2Game", "The Game Keeps Changing"],
  ["S3Why", "Why We Built ET Lighthouse"],
  ["S4Users", "Who Uses It"],
  ["S5Factory", "The News Factory"],
  ["S6Charts", "Business Intelligence"],
  ["S7Monday", "How EMI Uses It"],
  ["S8Close", "Close"],
];

const clipFrames = (n: number): { file: string; frames: number } => {
  const c = audio.clips.find((x) => x.n === n);
  if (!c) throw new Error(`No audio clip for sentence ${n}. Run npm run voice.`);
  return { file: c.file, frames: c.frames };
};

const speechFrames = (scene: number): number => {
  const list = SENTENCES.filter((s) => s.scene === scene);
  return LEAD + list.reduce((t, s) => t + clipFrames(s.n).frames, 0) + GAP * (list.length - 1) + TAIL;
};

const minimums = SCENE_LIST.map((_, i) => speechFrames(i + 1));
const slack = VIDEO.frames - minimums.reduce((a, b) => a + b, 0);
const durations = minimums.map((m, i) => (SCENE_LIST[i][0] === "S5Factory" ? m + slack : m));
if (slack < 0) {
  throw new Error(`Narration is ${-slack} frames too long for ${VIDEO.frames} frames. Shorten pauses, raise Kokoro speed (max 1.1), or cut a line.`);
}

export const SCENES: SceneSpan[] = SCENE_LIST.reduce<SceneSpan[]>((acc, [id, title], i) => {
  const start = i === 0 ? 0 : acc[i - 1].start + acc[i - 1].duration;
  return [...acc, { id, number: i + 1, title, start, duration: durations[i] }];
}, []);

/** Global start frame of every sentence, from the measured clips. */
export const SENTENCE_SPANS: SentenceSpan[] = SCENES.flatMap((sc) => {
  let cursor = sc.start + LEAD;
  return SENTENCES.filter((s) => s.scene === sc.number).map((s) => {
    const { file, frames } = clipFrames(s.n);
    const span = { n: s.n, scene: sc.number, file, start: cursor, frames, end: cursor + frames };
    cursor += frames + GAP;
    return span;
  });
});

export const scene = (id: SceneId): SceneSpan => SCENES.find((s) => s.id === id)!;
export const sentence = (n: number): SentenceSpan => SENTENCE_SPANS.find((s) => s.n === n)!;
/** Start of sentence n relative to the start of its scene (use inside a scene component). */
export const localStart = (n: number): number => sentence(n).start - SCENES[sentence(n).scene - 1].start;
export const localEnd = (n: number): number => sentence(n).end - SCENES[sentence(n).scene - 1].start;

const s5 = scene("S5Factory");
if (s5.start + s5.duration - sentence(22).start < MIN_FACTORY_AFTER_S22) {
  throw new Error("Not enough frames left for The News Factory ending. Raise Kokoro speed or shorten pauses.");
}
