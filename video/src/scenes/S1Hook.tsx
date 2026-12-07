import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { SourceLine } from "../components/SourceLine";
import { Tag } from "../components/Tag";
import { COPY } from "../copy";
import { COLORS, FONTS, SIGNAL } from "../theme";
import { localStart } from "../timeline";
import { ease, keys, ramp } from "../anim";

const CRATE_LANE = 330, CLICK_LANE = 610, BOX_X = 980, BOX_W = 420, SITE_X = 1690;

/** S1 Hook: ETtoday stories and readers' clicks both end inside the AI Answer box; none reach ETtoday's site. */
export const S1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const pulse = 0.5 + 0.5 * Math.sin(frame / 18);
  const s2 = ease(frame, localStart(2), localStart(2) + 20);
  const s3 = ease(frame, localStart(3), localStart(3) + 24);

  const stories = Array.from({ length: 8 }, (_, i) => ({ spawn: 6 + i * 48, i }));
  const clicks = Array.from({ length: 22 }, (_, i) => ({ spawn: 4 + i * 15, i }));

  return (
    <Stage>
      {/* belts and lanes */}
      <div style={{ position: "absolute", left: 96, top: CRATE_LANE + 62, width: BOX_X - 96, height: 8, background: COLORS.panelEdge, borderRadius: 4 }} />
      <div style={{ position: "absolute", left: 96, top: CLICK_LANE + 4, width: BOX_X - 96, height: 4, background: COLORS.panelEdge, opacity: 0.7 }} />
      <div style={{ position: "absolute", left: 96, top: CLICK_LANE + 40, fontFamily: FONTS.en, fontSize: 30, color: COLORS.textDim }}>Readers' Clicks</div>

      {/* ETtoday story crates slide toward the box */}
      {stories.map(({ spawn, i }) => {
        const x = 130 + (frame - spawn) * 7;
        if (frame < spawn || x > BOX_X - 30) return null;
        const into = ramp(x, BOX_X - 200, BOX_X - 30);
        return (
          <div key={i} style={{ position: "absolute", left: x, top: CRATE_LANE - 55, width: 300, height: 110, boxSizing: "border-box", borderRadius: 14, background: COLORS.panel, border: `4px solid ${COLORS.panelEdge}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 32, color: COLORS.text, opacity: 1 - into, transform: `scale(${1 - 0.3 * into})` }}>
            {COPY.s1.crate}
          </div>
        );
      })}

      {/* clicks stop at the box */}
      {clicks.map(({ spawn, i }) => {
        const x = 260 + (frame - spawn) * 8;
        if (frame < spawn || x > BOX_X + 10) return null;
        const into = ramp(x, BOX_X - 70, BOX_X + 10);
        return <div key={i} style={{ position: "absolute", left: x, top: CLICK_LANE - 11, width: 22, height: 22, borderRadius: 11, background: COLORS.cyan, opacity: 1 - into, boxShadow: `0 0 12px ${COLORS.cyan}` }} />;
      })}

      {/* the AI Answer box */}
      <div style={{ position: "absolute", left: BOX_X, top: 210, width: BOX_W, height: 500, boxSizing: "border-box", borderRadius: 28, background: COLORS.panel, border: `6px solid ${COLORS.cyan}`, boxShadow: `0 0 ${50 + pulse * 40}px ${10 + pulse * 10}px ${COLORS.cyan}66`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, color: COLORS.text, textAlign: "center", padding: 24 }}>
        {COPY.s1.box}
      </div>

      {/* empty path to ETtoday's site, with the Link Limits gate (sentence 2) */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={BOX_X + BOX_W + 10} y1={CLICK_LANE} x2={SITE_X - 130} y2={CLICK_LANE} stroke={COLORS.textDim} strokeWidth={5} strokeDasharray="4 22" strokeLinecap="round" opacity={0.7} />
      </svg>
      <div style={{ position: "absolute", left: 1500, top: CLICK_LANE - 100 + (1 - s2) * -60, width: 16, height: 200, borderRadius: 8, background: SIGNAL.competition, opacity: s2 }} />
      <div style={{ position: "absolute", left: 1390, top: CLICK_LANE + 120, width: 240, textAlign: "center", fontFamily: FONTS.en, fontWeight: 700, fontSize: 32, color: COLORS.text, opacity: s2 }}>Link Limits</div>

      {/* ETtoday's site icon: a browser window */}
      <div style={{ position: "absolute", left: SITE_X - 130, top: CRATE_LANE - 20, width: 260, height: 220, borderRadius: 18, background: COLORS.panel, border: `5px solid ${COLORS.panelEdge}`, opacity: 1 - 0.45 * s3, overflow: "hidden", fontFamily: FONTS.en }}>
        <div style={{ height: 38, background: COLORS.panelEdge, display: "flex", alignItems: "center", gap: 8, paddingLeft: 14 }}>
          {[0, 1, 2].map((d) => <div key={d} style={{ width: 14, height: 14, borderRadius: 7, background: COLORS.bgTop }} />)}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 170, fontSize: 36, fontWeight: 800, color: COLORS.text }}>{COPY.s1.site}</div>
      </div>
      <div style={{ position: "absolute", left: SITE_X - 260, top: CRATE_LANE + 220, width: 520, textAlign: "center", opacity: s3, fontFamily: FONTS.en, fontWeight: 700, fontSize: 36, color: COLORS.text }}>
        Fewer Clicks <Tag kind="unverified" style={{ marginLeft: 8 }} />
      </div>

      <SourceLine text={COPY.s1.source} opacity={keys(frame, [[0, 0], [30, 1]])} />
    </Stage>
  );
};
