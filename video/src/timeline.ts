// All scene start frames and durations in one place. 30 fps, 3,600 frames in total.
// Storyboard targets (brief, Section 2). Phase D re-fits these to the measured narration clips.
import { VIDEO } from "./theme";

export type SceneId = "S1Hook" | "S2Game" | "S3Why" | "S4Users" | "S5Factory" | "S6Charts" | "S7Monday" | "S8Close";

export type SceneSpan = { id: SceneId; number: number; title: string; start: number; duration: number };

// Durations only; starts are computed so scenes always tile the video with no gap.
const DURATIONS: [SceneId, string, number][] = [
  ["S1Hook", "Hook", 360],
  ["S2Game", "The Game Keeps Changing", 540],
  ["S3Why", "Why We Built ET Lighthouse", 300],
  ["S4Users", "Who Uses It", 300],
  ["S5Factory", "The News Factory", 1140],
  ["S6Charts", "Business Intelligence", 540],
  ["S7Monday", "How EMI Uses It", 300],
  ["S8Close", "Close", 120],
];

export const SCENES: SceneSpan[] = DURATIONS.reduce<SceneSpan[]>((acc, [id, title, duration], i) => {
  const start = i === 0 ? 0 : acc[i - 1].start + acc[i - 1].duration;
  return [...acc, { id, number: i + 1, title, start, duration }];
}, []);

const total = SCENES.reduce((n, s) => n + s.duration, 0);
if (total !== VIDEO.frames) {
  throw new Error(`Scene durations add up to ${total} frames, expected ${VIDEO.frames}`);
}

export const scene = (id: SceneId): SceneSpan => SCENES.find((s) => s.id === id)!;

/** Cross-fade length in frames (scene fades in over the previous scene). */
export const CROSSFADE = 12;
