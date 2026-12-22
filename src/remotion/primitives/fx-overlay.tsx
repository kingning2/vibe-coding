import React from "react";
import { AbsoluteFill, OffthreadVideo } from "remotion";
import type { FxOverlayBlendMode } from "@/remotion/schema";

export type FxOverlayProps = {
  /** Staged overlay URL (`staticFile(resolved.videoSrcs["<shotId>:overlay"])`). */
  src: string;
  /** First source frame of the baked clip (`inSec × fps`). */
  trimBefore: number;
  /** How many frames of the clip to play (1× playback, already capped to the shot). */
  durationInFrames: number;
  opacity?: number;
  blendMode?: FxOverlayBlendMode;
};

/**
 * Baked effect overlay (HyperFrames-rendered transparent WebM) painted above a
 * shot's scene and below captions / code badge / badge character. Purely
 * frame-sequenced by the surrounding `<Sequence>`; no CSS animation here.
 */
export const FxOverlay: React.FC<FxOverlayProps> = ({
  src,
  trimBefore,
  durationInFrames,
  opacity = 1,
  blendMode = "normal",
}) => {
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        opacity,
        mixBlendMode: blendMode,
      }}
    >
      <OffthreadVideo
        src={src}
        trimBefore={trimBefore}
        durationInFrames={durationInFrames}
        playbackRate={1}
        transparent
        muted
        volume={0}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
      />
    </AbsoluteFill>
  );
};
