// Copies the open-licence (OFL-1.1) font files from fontsource into public/fonts/
// and writes public/fonts/fonts.json (family, file, unicode-range) for src/fonts.ts.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "fonts");
mkdirSync(out, { recursive: true });

const sources = [
  // Inter: only the Latin slices are needed (English labels, numbers).
  { pkg: "inter", family: "Inter Variable", keep: (f) => /-(latin|latin-ext)-wght-normal/.test(f) },
  // Noto Sans TC: every slice, so any Traditional Chinese character renders.
  { pkg: "noto-sans-tc", family: "Noto Sans TC Variable", keep: () => true },
];

const faces = [];
for (const { pkg, family, keep } of sources) {
  const dir = join(root, "node_modules", "@fontsource-variable", pkg);
  const css = readFileSync(join(dir, "wght.css"), "utf8");
  for (const block of css.match(/@font-face\s*{[^}]*}/g) ?? []) {
    const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1];
    const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
    if (!file || !range || !keep(file)) continue;
    copyFileSync(join(dir, "files", file), join(out, file));
    faces.push({ family, file, unicodeRange: range.trim() });
  }
  copyFileSync(join(dir, "LICENSE"), join(out, `LICENSE-${pkg}.txt`));
}
writeFileSync(join(out, "fonts.json"), JSON.stringify(faces));
console.log(`fonts: ${faces.length} faces copied to public/fonts/`);
