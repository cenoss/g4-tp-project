import React from "react";
import { COLORS, FONTS, SAFE, SIZES } from "../theme";

/** Bilingual subtitle: English (white, semi-bold) over Traditional Chinese (light cyan) on a translucent navy band.
 * Bottom-centred inside the title-safe area. English lines are pre-wrapped (`\n`) by cues.ts. */
export const SubtitleBand: React.FC<{ en: string; zh: string }> = ({ en, zh }) => (
  <div style={{ position: "absolute", left: SAFE.x, width: SAFE.width, bottom: 1080 - (SAFE.y + SAFE.height), display: "flex", justifyContent: "center" }}>
    <div style={{ background: COLORS.bandBg, borderRadius: 16, padding: "10px 32px 12px", textAlign: "center", maxWidth: SAFE.width }}>
      <div style={{ fontFamily: FONTS.en, fontWeight: 600, fontSize: SIZES.subtitle, lineHeight: 1.28, color: COLORS.text, whiteSpace: "pre-line" }}>{en}</div>
      <div style={{ fontFamily: FONTS.zh, fontWeight: 500, fontSize: SIZES.subtitle, lineHeight: 1.28, color: COLORS.subZh, whiteSpace: "nowrap" }}>{zh}</div>
    </div>
  </div>
);
