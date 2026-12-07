import React from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { staticFile } from "remotion";
import { SubtitleBand } from "./components/SubtitleBand";
import { cueAt } from "./cues";
import { CROSSFADE, SCENES, SENTENCE_SPANS, SceneId } from "./timeline";
import { S1Hook } from "./scenes/S1Hook";
import { S2Game } from "./scenes/S2Game";
import { S3Why } from "./scenes/S3Why";
import { S4Users } from "./scenes/S4Users";
import { S5Factory } from "./scenes/S5Factory";
import { S6Charts } from "./scenes/S6Charts";
import { S7Monday } from "./scenes/S7Monday";
import { S8Close } from "./scenes/S8Close";

export const SCENE_COMPONENTS: Record<SceneId, React.FC> = {
  S1Hook, S2Game, S3Why, S4Users, S5Factory, S6Charts, S7Monday, S8Close,
};

// Scene i fades in over its first CROSSFADE frames on top of scene i-1. Scene i-1 keeps playing
// (fully visible) for CROSSFADE frames past its end, so there is no dark gap. Local frame 0 of every
// scene is its narration start, and the scenes still tile exactly 3,600 frames.
export const ETLighthouse: React.FC = () => (
  <AbsoluteFill>
    {SCENES.map((s, i) => {
      const Scene = SCENE_COMPONENTS[s.id];
      const tail = i === SCENES.length - 1 ? 0 : CROSSFADE;
      return (
        <Sequence key={s.id} from={s.start} durationInFrames={s.duration + tail} name={`${s.number} ${s.title}`} layout="none">
          <FadeIn frames={i === 0 ? 0 : CROSSFADE}>
            <Scene />
          </FadeIn>
        </Sequence>
      );
    })}
    {SENTENCE_SPANS.map((s) => (
      <Audio key={s.n} src={staticFile(`audio/${s.file}`)} from={s.start} durationInFrames={s.frames + 15} volume={0.72} name={`Sentence ${s.n}`} />
    ))}
    <Subtitles />
  </AbsoluteFill>
);

const Subtitles: React.FC = () => {
  const cue = cueAt(useCurrentFrame());
  return cue ? <SubtitleBand en={cue.en} zh={cue.zh} /> : null;
};

const FadeIn: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const opacity = frames === 0 ? 1 : interpolate(frame, [0, frames], [0, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};
