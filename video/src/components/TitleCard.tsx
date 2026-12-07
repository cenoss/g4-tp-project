import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS, SIZES } from "../theme";

/** Navy night background used by every scene. */
export const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: `linear-gradient(160deg, ${COLORS.bgTop}, ${COLORS.bgBottom})`, fontFamily: FONTS.en, color: COLORS.text }}>
    {children}
  </AbsoluteFill>
);

/** Large centred title that springs in (damping 200 = smooth, no bounce). */
export const TitleCard: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = spring({ frame, fps, config: { damping: 200 } });
  return (
    <Stage>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 192px" }}>
        <div style={{ fontSize: SIZES.title, fontWeight: 700, opacity: t, transform: `translateY(${(1 - t) * 24}px)` }}>{title}</div>
        {sub ? <div style={{ fontSize: SIZES.body, marginTop: 24, color: COLORS.textDim, opacity: t }}>{sub}</div> : null}
      </AbsoluteFill>
    </Stage>
  );
};
