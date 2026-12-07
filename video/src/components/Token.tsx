import React from "react";
import { COLORS, FONTS } from "../theme";

/** Platform or outlet shown as a text label on a neutral token (no logos). Colour = signal. */
export const Token: React.FC<{
  label: string; colour: string; x: number; y: number; w?: number; h?: number; glow?: number; opacity?: number; dim?: boolean; size?: number;
}> = ({ label, colour, x, y, w = 200, h = 72, glow = 0, opacity = 1, dim = false, size = 32 }) => (
  <div
    style={{
      position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: h / 2, boxSizing: "border-box",
      background: COLORS.bgTop, border: `5px solid ${colour}`, color: COLORS.text, fontFamily: FONTS.en, fontWeight: 700, fontSize: size,
      display: "flex", alignItems: "center", justifyContent: "center", opacity: opacity * (dim ? 0.55 : 1),
      boxShadow: `0 0 ${12 + glow * 36}px ${glow * 6}px ${colour}${glow > 0.05 ? "88" : "00"}`,
    }}
  >
    {label}
  </div>
);
