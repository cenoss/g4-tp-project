import React from "react";
import { COLORS, FONTS } from "../theme";

/** Shield-and-check icon. */
export const ShieldCheck: React.FC<{ size?: number; colour?: string; check?: number }> = ({ size = 96, colour = COLORS.cyan, check = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 8 L86 22 V50 C86 72 70 88 50 94 C30 88 14 72 14 50 V22 Z" fill="none" stroke={colour} strokeWidth={7} strokeLinejoin="round" />
    <path d="M32 52 L45 65 L70 38" fill="none" stroke={colour} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={80} strokeDashoffset={80 * (1 - check)} />
  </svg>
);

/** A human review step, drawn as a console with a shield-and-check screen and a role label. No people are drawn. (x, y) = top-left. */
export const InspectionStation: React.FC<{ x: number; y: number; label: string; light?: number; check?: number; w?: number }> = ({ x, y, label, light = 0, check = 1, w = 420 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, fontFamily: FONTS.en }}>
    <div style={{ height: 190, borderRadius: 22, background: COLORS.panel, border: `5px solid ${COLORS.panelEdge}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${light * 40}px ${light * 6}px ${COLORS.cyan}66` }}>
      <div style={{ width: w - 120, height: 130, borderRadius: 14, background: "#0A1228", border: `3px solid ${COLORS.cyan}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <ShieldCheck size={104} check={check} />
      </div>
    </div>
    <div style={{ height: 22, width: w - 160, margin: "0 auto", background: COLORS.panelEdge }} />
    <div style={{ width: w, textAlign: "center", marginTop: 6, fontSize: 30, fontWeight: 700, color: COLORS.text }}>{label}</div>
  </div>
);
