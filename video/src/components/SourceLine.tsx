import React from "react";
import { COLORS, FONTS, SIZES } from "../theme";

/** Small source line, kept above the subtitle band. */
export const SourceLine: React.FC<{ text: string; opacity?: number; left?: number; top?: number }> = ({ text, opacity = 1, left = 96, top = 804 }) => (
  <div style={{ position: "absolute", left, top, fontFamily: FONTS.en, fontSize: SIZES.label, color: COLORS.textDim, opacity }}>{text}</div>
);
