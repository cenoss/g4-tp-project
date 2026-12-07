import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { Lighthouse } from "../components/Lighthouse";
import { SourceLine } from "../components/SourceLine";
import { COPY } from "../copy";
import { COLORS, FONTS } from "../theme";
import { ease } from "../anim";

/** S8 Close: the lighthouse with its beam, the name and the tagline. */
export const S8Close: React.FC = () => {
  const f = useCurrentFrame();
  const t = ease(f, 6, 34), sub = ease(f, 26, 54);
  return (
    <Stage>
      <Lighthouse id="s8" x={960} y={800} height={520} beamDeg={f * 2.2 - 30} beamLen={760} spread={8} />
      <div style={{ position: "absolute", left: 360, width: 1200, top: 40, height: 250, borderRadius: 32, background: "rgba(11,21,48,0.88)" }} />
      <div style={{ position: "absolute", left: 96, width: 1728, top: 56, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 104, color: COLORS.text, opacity: t, transform: `translateY(${(1 - t) * 24}px)` }}>{COPY.s8.title}</div>
      <div style={{ position: "absolute", left: 96, width: 1728, top: 188, textAlign: "center", fontFamily: FONTS.en, fontWeight: 700, fontSize: 64, color: COLORS.cyan, opacity: sub, transform: `translateY(${(1 - sub) * 18}px)` }}>{COPY.s8.subtitle}</div>
      <SourceLine text={COPY.s8.footer} opacity={ease(f, 40, 70)} top={808} />
    </Stage>
  );
};
