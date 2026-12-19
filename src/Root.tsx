import React from "react";
import { Composition } from "remotion";
import rawIndex from "@/data/manifest.json";
import { episodePropsSchema, manifestIndexSchema } from "@/remotion/schema";
import {
  Episode,
  calculateEpisodeMetadata,
} from "@/remotion/scenes/episode";

const index = manifestIndexSchema.parse(rawIndex);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {index.episodes.map((entry) => {
        const fps = entry.manifest.fps ?? entry.theme.canvas.fps;
        return (
          <Composition
            key={entry.compositionId}
            id={entry.compositionId}
            component={Episode}
            schema={episodePropsSchema}
            defaultProps={{
              manifest: entry.manifest,
              theme: entry.theme,
              resolved: entry.resolved,
            }}
            calculateMetadata={calculateEpisodeMetadata}
            durationInFrames={Math.max(
              1,
              Math.round(entry.manifest.totalDurationSec * fps),
            )}
            fps={fps}
            width={entry.manifest.canvas.width}
            height={entry.manifest.canvas.height}
          />
        );
      })}
    </>
  );
};
