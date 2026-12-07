import React from "react";
import { interpolateColors, useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { Lighthouse } from "../components/Lighthouse";
import { Token } from "../components/Token";
import { COPY } from "../copy";
import { COLORS, FONTS, SIGNAL } from "../theme";
import { localStart } from "../timeline";
import { ease, ramp } from "../anim";

const LH = { x: 960, base: 830, height: 470 };
const LAMP = { x: LH.x, y: LH.base - LH.height * 0.72 - LH.height * 0.1 };
const PLATFORMS: [string, number, number][] = [["Google", 1260, 410], ["Meta", 1520, 410], ["LINE", 1260, 520], ["YouTube", 1520, 520]];
const RIVALS: [string, number, number][] = [["NOWnews", 660, 410], ["TVBS", 400, 410], ["SETN", 530, 520]];

const angleTo = (x: number, y: number): number => (Math.atan2(y - LAMP.y, x - LAMP.x) * 180) / Math.PI;
/** Smallest signed difference between two angles in degrees. */
const diff = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

/** S3 Why We Built ET Lighthouse: the lighthouse rises and its beam sweeps across the platforms and rivals. */
export const S3Why: React.FC = () => {
  const frame = useCurrentFrame();
  const rise = ease(frame, 4, 50);
  const beamDeg = 22 * Math.sin(frame / 38);
  const title = ease(frame, localStart(9), localStart(9) + 22);
  const card = ease(frame, localStart(9) + 20, localStart(9) + 46);

  const lit = (x: number, y: number): number => {
    const a = angleTo(x, y);
    const d = Math.min(Math.abs(diff(a, beamDeg)), Math.abs(diff(a, beamDeg + 180)));
    return Math.exp(-Math.pow(d / 8, 2)) * ramp(frame, 50, 70);
  };
  const colour = (g: number, base: string): string => interpolateColors(g, [0, 1], [base, COLORS.cyan]);

  return (
    <Stage>
      <div style={{ position: "absolute", left: 96, width: 1728, top: 60, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, color: COLORS.text, opacity: title, transform: `translateY(${(1 - title) * 20}px)` }}>{COPY.s3.title}</div>
      <div style={{ transform: `translateY(${(1 - rise) * 320}px)`, opacity: 0.2 + 0.8 * rise }}>
        <Lighthouse id="s3" x={LH.x} y={LH.base} height={LH.height} beamDeg={beamDeg} beamOn={ramp(frame, 50, 70)} beamLen={900} spread={7} />
      </div>
      {PLATFORMS.map(([n, x, y]) => {
        const g = lit(x, y);
        return <Token key={n} label={n} colour={colour(g, SIGNAL.neutral)} x={x} y={y} w={220} h={70} glow={g} />;
      })}
      {RIVALS.map(([n, x, y]) => {
        const g = lit(x, y);
        return <Token key={n} label={n} colour={colour(g, SIGNAL.neutral)} x={x} y={y} w={200} h={70} glow={g} />;
      })}
      <div style={{ position: "absolute", left: 240, width: 1440, top: 160, boxSizing: "border-box", padding: "18px 36px", textAlign: "center", fontFamily: FONTS.en, fontWeight: 700, fontSize: 42, lineHeight: 1.25, color: COLORS.text, borderRadius: 24, background: COLORS.panel, border: `4px solid ${COLORS.cyan}`, opacity: card, transform: `translateY(${(1 - card) * 20}px)` }}>{COPY.s3.question}</div>

      <div style={{ position: "absolute", left: 1150, top: 600, width: 480, textAlign: "center", fontFamily: FONTS.en, fontSize: 32, color: COLORS.textDim, opacity: ramp(frame, 70, 90) }}>Platforms</div>
      <div style={{ position: "absolute", left: 300, top: 600, width: 480, textAlign: "center", fontFamily: FONTS.en, fontSize: 32, color: COLORS.textDim, opacity: ramp(frame, 70, 90) }}>Rivals</div>
    </Stage>
  );
};
