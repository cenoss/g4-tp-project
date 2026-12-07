// Writes the three subtitle files from the same cues the video burns in.
import { mkdirSync, writeFileSync } from "node:fs";
import { CUES } from "../src/cues.ts";

const FPS = 30;
const ts = (frame) => {
  const ms = Math.round((frame / FPS) * 1000);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const file = (text) => CUES.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${text(c)}\n`).join("\n");

mkdirSync("out", { recursive: true });
writeFileSync("out/et-lighthouse-2min.en.srt", file((c) => c.en), "utf8");
writeFileSync("out/et-lighthouse-2min.zh-TW.srt", file((c) => c.zh), "utf8");
writeFileSync("out/et-lighthouse-2min.bilingual.srt", file((c) => `${c.en}\n${c.zh}`), "utf8");
console.log(`Wrote 3 SRT files with ${CUES.length} cues each.`);
