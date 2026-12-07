// Subtitle cues: each sentence is split into short cues (English up to 2 lines of 42 characters,
// Traditional Chinese one line of up to 20 characters) and timed to the spoken words that Kokoro measured.
import audio from "./data/audio.json" with { type: "json" };
import pronounce from "../scripts/pronounce.json" with { type: "json" };
import { SENTENCES } from "./narration.ts";
import { SENTENCE_SPANS } from "./timeline.ts";
import { VIDEO } from "./theme.ts";

export type Cue = { n: number; k: number; start: number; end: number; en: string; zh: string };

/** Sentences whose Chinese is longer than one line are split into pairs of English and Chinese pieces. */
const SPLITS: Record<number, [string, string][]> = {
  3: [["Fewer readers click through", "點進 ETtoday 等新聞網站的"], ["to news sites like ETtoday.", "讀者越來越少。"]],
  5: [["Google sends readers,", "Google 帶來讀者，"], ["but its AI answers keep them.", "但它的 AI 回答也把讀者留住。"]],
  6: [["LINE TODAY carries", "LINE TODAY 刊登"], ["ETtoday, and now carries Reuters too.", "ETtoday，現在也刊登路透社。"]],
  9: [["So we built ET Lighthouse", "因此我們打造 ET Lighthouse"], ["to answer one question for EMI:", "為東森國際回答一個問題："]],
  10: [["which platforms to partner with,", "該與哪些平台合作，"], ["and which to treat as rivals?", "又該把哪些平台視為對手？"]],
  16: [["Every day, scripts collect moves", "每天，程式只從允許我們存取的"], ["only from sites that allow us.", "網站收集動態。"]],
  17: [["The Evidence Analyst", "Evidence Analyst"], ["tags each move as", "將每則動態標記為"], ["cooperation, competition, or both.", "合作、競爭或兩者皆是。"]],
  19: [["The Research Synthesist", "Research Synthesist"], ["rates each platform and rival.", "為每個平台與對手評級。"]],
  21: [["The Business Strategist", "Business Strategist"], ["turns the ratings into action cards.", "把評級轉成行動卡。"]],
  22: [["Two members approve again,", "兩位成員再次核准，"], ["and only approved work reaches management.", "只有核准的內容才會送到管理層。"]],
  24: [["ETtoday is read more than TVBS,", "ETtoday 的讀者比 TVBS 多，"], ["but trusted less.", "但信任度較低。"]],
  25: [["Google, LINE", "Google、LINE"], ["and YouTube are both partner and rival.", "和 YouTube 既是夥伴，也是對手。"]],
  26: [["TVBS and SETN need the closest watch,", "TVBS 和三立最需要密切關注，"], ["and they publish far more video.", "而且它們發布的影片多得多。"]],
  30: [["ET Lighthouse.", "ET Lighthouse："], ["Agents draft. People decide.", "AI 代理起草，由人來決定。"]],
};

export const MAX_EN_LINE = 42, MAX_ZH = 20, MIN_CUE_FRAMES = 45;
const FPS = VIDEO.fps;

const spoken = (text: string): string =>
  Object.entries(pronounce).filter(([k]) => !k.startsWith("_")).reduce((t, [w, s]) => t.replace(new RegExp(`\\b${w}\\b`, "g"), s as string), text);

/** Greedy wrap into lines of at most MAX_EN_LINE characters. */
const wrap = (text: string): string => {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    if (line && (line + " " + w).length > MAX_EN_LINE) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  return [...lines, line].join("\n");
};

const letters = (s: string): string => s.replace(/[^\p{L}\p{N}]/gu, "");

type Word = [string, number, number];

/** Character offsets (in the spoken text) of every timed word, rebuilt from Kokoro's tokens. */
const offsets = (words: Word[]): number[] => {
  let s = "";
  return words.map(([t]) => {
    if (s && /[A-Za-z0-9]/.test(t)) s += " ";
    const at = s.length;
    s += t;
    return at;
  });
};

const build = (): Cue[] => {
  const cues: Cue[] = [];
  let prevEnd = 0;
  for (const sent of SENTENCES) {
    const span = SENTENCE_SPANS.find((x) => x.n === sent.n)!;
    const clip = audio.clips.find((c) => c.n === sent.n)!;
    const words = clip.words as Word[];
    const pieces = SPLITS[sent.n] ?? [[sent.en, sent.zh]];
    // The pieces must be the original sentence (ignoring spaces and punctuation at the cut).
    if (letters(pieces.map((p) => p[0]).join("")) !== letters(sent.en) || letters(pieces.map((p) => p[1]).join("")) !== letters(sent.zh)) {
      throw new Error(`Cue pieces for sentence ${sent.n} do not match the narration text`);
    }
    const offs = offsets(words);
    let char = 0;
    pieces.forEach(([en, zh], k) => {
      if ([...zh].length > MAX_ZH) throw new Error(`Sentence ${sent.n} cue ${k + 1}: Chinese is ${[...zh].length} characters (max ${MAX_ZH})`);
      if (wrap(en).split("\n").length > 2) throw new Error(`Sentence ${sent.n} cue ${k + 1}: English is longer than 2 lines`);
      const first = Math.max(0, offs.findIndex((o) => o >= char - 1));
      const next = k === pieces.length - 1 ? words.length : Math.max(first + 1, offs.findIndex((o) => o >= char + spoken(en).length + 1 - 1));
      const lastIdx = (next === -1 ? words.length : next) - 1;
      let start = span.start + Math.round(words[first][1] * FPS) - 3;
      let end = span.start + Math.round(words[Math.max(first, lastIdx)][2] * FPS);
      start = Math.max(start, prevEnd);
      end = Math.max(end, start + MIN_CUE_FRAMES);
      cues.push({ n: sent.n, k, start, end, en: wrap(en), zh });
      prevEnd = end;
      char += spoken(en).length + 1;
    });
  }
  const last = cues[cues.length - 1];
  if (last.end > VIDEO.frames) last.end = VIDEO.frames;
  return cues;
};

export const CUES: Cue[] = build();

/** Cue on screen at a global frame, if any. */
export const cueAt = (frame: number): Cue | undefined => CUES.find((c) => frame >= c.start && frame < c.end);
