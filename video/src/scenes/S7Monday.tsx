import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { COPY } from "../copy";
import { COLORS, FONTS } from "../theme";
import { localEnd, localStart } from "../timeline";
import { ease, ramp } from "../anim";

const COLS = [560, 970, 1380];
const CARD_W = 380, CARD_H = 170;

const Chip: React.FC<{ x: number; w: number; y: number; text: string; op: number }> = ({ x, w, y, text, op }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: 90, boxSizing: "border-box", borderRadius: 24, background: COLORS.panel, border: `5px solid ${COLORS.cyan}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 36, color: COLORS.text, opacity: op, transform: `translateY(${(1 - op) * 16}px)` }}>{text}</div>
);

/** S7 How EMI Uses It: Monday, six screens in ten minutes, then decide, owners act, triggers reopen cards. */
export const S7Monday: React.FC = () => {
  const f = useCurrentFrame();
  const s27a = localStart(27), s27b = localEnd(27);
  const hand = ease(f, s27a, s27b) * 60; // ten minutes = 60 degrees on the minute hand
  const clock = ease(f, 0, 24);
  const dim = ease(f, localStart(28), localStart(28) + 16);
  const chips = [ease(f, localStart(28), localStart(28) + 18), ease(f, localStart(28) + 26, localStart(28) + 44), ease(f, localStart(28) + 50, localStart(28) + 68)];
  const loop = ease(f, localStart(29), localStart(29) + 50);
  const Y = 650;
  // arrow geometry
  const chipX = [120, 680, 1200], chipW = [360, 360, 560];

  return (
    <Stage>
      {/* clock */}
      <div style={{ position: "absolute", left: 96, top: 150, width: 420, textAlign: "center", fontFamily: FONTS.en, color: COLORS.text, opacity: clock }}>
        <svg width={240} height={240} viewBox="0 0 240 240">
          <circle cx={120} cy={120} r={108} fill={COLORS.bgTop} stroke={COLORS.cyan} strokeWidth={8} />
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1={120} y1={24} x2={120} y2={38} stroke={COLORS.textDim} strokeWidth={5} transform={`rotate(${i * 30} 120 120)`} />)}
          <line x1={120} y1={120} x2={120} y2={48} stroke={COLORS.text} strokeWidth={7} strokeLinecap="round" transform={`rotate(${hand} 120 120)`} />
          <line x1={120} y1={120} x2={120} y2={76} stroke={COLORS.text} strokeWidth={10} strokeLinecap="round" transform="rotate(0 120 120)" />
          <circle cx={120} cy={120} r={9} fill={COLORS.cyan} />
        </svg>
        <div style={{ fontSize: 56, fontWeight: 800, marginTop: 10 }}>{COPY.s7.clockDay}</div>
        <div style={{ fontSize: 44, fontWeight: 700, color: COLORS.cyan }}>{COPY.s7.clockTime}</div>
      </div>

      {/* six screen cards flip in order */}
      {COPY.s7.screens.map((label, i) => {
        const t0 = s27a + i * 19;
        const flip = ease(f, t0, t0 + 14);
        const [num, ...rest] = label.split(" ");
        return (
          <div key={label} style={{ position: "absolute", left: COLS[i % 3], top: 180 + Math.floor(i / 3) * 200, width: CARD_W, height: CARD_H, perspective: 900, opacity: 1 - 0.55 * dim }}>
            <div style={{ width: "100%", height: "100%", boxSizing: "border-box", borderRadius: 20, background: COLORS.panel, border: `5px solid ${COLORS.panelEdge}`, display: "flex", alignItems: "center", gap: 16, padding: "0 20px", fontFamily: FONTS.en, color: COLORS.text, transform: `rotateY(${(1 - flip) * -90}deg)`, opacity: flip }}>
              <div style={{ flex: "none", width: 64, height: 64, borderRadius: 32, background: COLORS.cyan, color: COLORS.bgTop, fontWeight: 800, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>{num}</div>
              <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15 }}>{rest.join(" ")}</div>
            </div>
          </div>
        );
      })}

      {/* decide, owners act, triggers reopen cards, and loop back to the factory intake */}
      {COPY.s7.loop.map((t, i) => <Chip key={t} x={chipX[i]} w={chipW[i]} y={Y - 45} text={t} op={chips[i]} />)}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {[[480, 680], [1040, 1200]].map(([a, b], i) => (
          <g key={i} opacity={chips[i + 1]}>
            <line x1={a + 14} y1={Y} x2={b - 18} y2={Y} stroke={COLORS.cyan} strokeWidth={6} strokeLinecap="round" />
            <polygon points={`${b - 6},${Y} ${b - 24},${Y - 12} ${b - 24},${Y + 12}`} fill={COLORS.cyan} />
          </g>
        ))}
        <path d={`M1480 ${Y + 52} V765 H350`} fill="none" stroke={COLORS.cyan} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1500} strokeDashoffset={1500 * (1 - loop)} />
        <polygon points="336,765 354,753 354,777" fill={COLORS.cyan} opacity={ramp(loop, 0.95, 1)} />
      </svg>
      <div style={{ position: "absolute", left: 96, top: 737, width: 236, height: 56, boxSizing: "border-box", borderRadius: 14, background: COLORS.bgTop, border: `4px solid ${COLORS.cyan}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 30, color: COLORS.text, opacity: ramp(loop, 0.7, 1) }}>Back to Intake</div>
    </Stage>
  );
};
