import React from "react";
import { COLORS, FONTS } from "../theme";
import { Tag, TagKind } from "./Tag";

/** Verdict or rating plate: a label with a coloured edge (signal colour) and an optional status chip. (x, y) = top-left. */
export const Plate: React.FC<{
  x: number; y: number; w: number; label: string; colour: string; status?: TagKind; statusText?: string; progress?: number; dashed?: boolean; h?: number;
}> = ({ x, y, w, label, colour, status, statusText, progress = 1, dashed = false, h = 76 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", borderRadius: 16, background: COLORS.panel, border: `6px ${dashed ? "dashed" : "solid"} ${colour}`, padding: "0 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontFamily: FONTS.en, fontWeight: 800, fontSize: 30, color: COLORS.text, opacity: progress, transform: `scale(${0.92 + 0.08 * progress})` }}>
    <span style={{ whiteSpace: "nowrap" }}>{label}</span>
    {status ? <Tag kind={status} text={statusText} size={26} /> : null}
  </div>
);

/** Action card from the snapshot: id, short action, priority and horizon, status from the data. (x, y) = top-left. */
export const ActionCard: React.FC<{
  x: number; y: number; w?: number; id: string; title: string; priority: string; horizon: string; status: "approved" | "draft"; progress?: number; showStatus?: boolean;
}> = ({ x, y, w = 400, id, title, priority, horizon, status, progress = 1, showStatus = true }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, boxSizing: "border-box", borderRadius: 20, background: COLORS.panel, border: `5px solid ${status === "approved" ? "#22C55E" : "#F59E0B"}`, padding: "14px 18px", fontFamily: FONTS.en, color: COLORS.text, opacity: progress, transform: `translateY(${(1 - progress) * 24}px)` }}>
    <div style={{ fontSize: 30, fontWeight: 800, color: COLORS.cyan }}>{id}</div>
    <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2, marginTop: 4, minHeight: 80 }}>{title}</div>
    <div style={{ fontSize: 28, marginTop: 8, color: COLORS.textDim }}>{priority} · {horizon}</div>
    {showStatus ? <div style={{ marginTop: 10 }}><Tag kind={status} /></div> : <div style={{ marginTop: 10, height: 40 }} />}
  </div>
);
