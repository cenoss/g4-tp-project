import React from "react";
import { Composition, Folder } from "remotion";
import { ETLighthouse, SCENE_COMPONENTS } from "./ETLighthouse";
import { loadFonts } from "./fonts";
import { SCENES } from "./timeline";
import { VIDEO } from "./theme";

loadFonts();

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="ETLighthouse" component={ETLighthouse} durationInFrames={VIDEO.frames} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Folder name="Scenes">
      {SCENES.map((s) => (
        <Composition key={s.id} id={s.id} component={SCENE_COMPONENTS[s.id]} durationInFrames={s.duration} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
      ))}
    </Folder>
  </>
);
