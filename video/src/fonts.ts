import { continueRender, delayRender, staticFile } from "remotion";

type Face = { family: string; file: string; unicodeRange: string };

// Loads the local Inter and Noto Sans TC files (public/fonts/, made by `npm run fonts`).
// Render waits until every slice is ready, so no frame is drawn with a fallback font.
export const loadFonts = async (): Promise<void> => {
  const handle = delayRender("Loading fonts");
  try {
    const faces: Face[] = await (await fetch(staticFile("fonts/fonts.json"))).json();
    await Promise.all(
      faces.map(async (f) => {
        const face = new FontFace(f.family, `url(${staticFile(`fonts/${f.file}`)}) format('woff2')`, {
          weight: "100 900",
          unicodeRange: f.unicodeRange,
        });
        document.fonts.add(await face.load());
      }),
    );
  } finally {
    continueRender(handle);
  }
};
