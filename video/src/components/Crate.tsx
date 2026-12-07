import React from "react";
import { COLORS, FONTS, SIGNAL } from "../theme";
import { SIGNAL_LABEL, SignalKey } from "../data";

export const CRATE_W = 380;
export const CRATE_H = 170;

/** A "move" on the belt: player, short description, date. After tagging it carries a signal stamp and a relevance light. */
export const Crate: React.FC<{
  x: number; y: number; player: string; desc: string; date: string;
  signal?: SignalKey; stamp?: number; relevance?: "high" | "moderate" | "low";
  mark?: { text: string; colour: string; progress: number };
  scale?: number; rotate?: number; opacity?: number;
}> = ({ x, y, player, desc, date, signal, stamp = 0, relevance, mark, scale = 1, rotate = 0, opacity = 1 }) => {
  const dots = relevance === "high" ? 3 : relevance === "moderate" ? 2 : 1;
  return (
    <div style={{ position: "absolute", left: x - CRATE_W / 2, top: y - CRATE_H / 2, width: CRATE_W, height: CRATE_H, transform: `rotate(${rotate}deg) scale(${scale})`, opacity, fontFamily: FONTS.en }}>
      <div style={{ position: "absolute", inset: 0, boxSizing: "border-box", background: COLORS.panel, border: `4px solid ${COLORS.panelEdge}`, borderRadius: 14, padding: "10px 16px", color: COLORS.text }}>
        <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.15 }}>{player}</div>
        <div style={{ fontSize: 28, lineHeight: 1.15, marginTop: 4, color: COLORS.text }}>{desc}</div>
        <div style={{ position: "absolute", left: 16, bottom: 6, fontSize: 28, color: COLORS.textDim }}>{date}</div>
      </div>
      {signal && stamp > 0 ? (
        <div style={{ position: "absolute", right: -14, top: -22, transform: `scale(${0.6 + 0.4 * stamp}) rotate(-6deg)`, opacity: stamp, background: COLORS.bgTop, border: `5px solid ${SIGNAL[signal]}`, borderRadius: 10, padding: "2px 14px", fontSize: 28, fontWeight: 800, color: COLORS.text }}>
          {SIGNAL_LABEL[signal]}
        </div>
      ) : null}
      {relevance && stamp > 0 ? (
        <div style={{ position: "absolute", right: 16, bottom: 14, display: "flex", gap: 8, opacity: stamp }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ width: 22, height: 22, borderRadius: 11, background: i < dots ? COLORS.cyan : "transparent", border: `3px solid ${COLORS.cyan}`, boxShadow: i < dots ? `0 0 12px ${COLORS.cyan}` : "none" }} />
          ))}
        </div>
      ) : null}
      {mark && mark.progress > 0 ? (
        <div style={{ position: "absolute", left: 40, top: 62, transform: `rotate(-8deg) scale(${1.4 - 0.4 * mark.progress})`, opacity: mark.progress, background: COLORS.bgTop, border: `6px solid ${mark.colour}`, borderRadius: 12, padding: "2px 22px", fontSize: 44, fontWeight: 800, color: COLORS.text }}>
          {mark.text}
        </div>
      ) : null}
    </div>
  );
};
