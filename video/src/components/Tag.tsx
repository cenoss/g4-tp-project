import React from "react";
import { COLORS, FONTS, STATUS } from "../theme";

export type TagKind = "approved" | "draft" | "unverified" | "rejected";

/** Status chip. Approved and Draft are solid with navy text (7:1+); Unverified and Rejected are outlines. */
export const Tag: React.FC<{ kind: TagKind; text?: string; size?: number; style?: React.CSSProperties }> = ({ kind, text, size = 28, style }) => {
  const label = text ?? { approved: "Approved", draft: "Draft", unverified: "Unverified", rejected: "Rejected" }[kind];
  const solid = kind === "approved" || kind === "draft";
  const colour = kind === "approved" ? STATUS.approved : kind === "rejected" ? STATUS.rejected : STATUS.draft;
  return (
    <span
      style={{
        display: "inline-block", fontFamily: FONTS.en, fontWeight: 700, fontSize: size, lineHeight: 1.1, padding: "4px 14px", borderRadius: 999,
        background: solid ? colour : COLORS.bgTop, color: solid ? COLORS.bgTop : COLORS.text, border: `3px ${kind === "unverified" ? "dashed" : "solid"} ${colour}`,
        whiteSpace: "nowrap", ...style,
      }}
    >
      {label}
    </span>
  );
};
