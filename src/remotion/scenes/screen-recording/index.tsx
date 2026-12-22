import React from "react";
import {
  AbsoluteFill,
  Easing,
  Freeze,
  OffthreadVideo,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { RecordingCamera, VideoClip } from "@/remotion/schema";

export type ScreenRecordingProps = {
  /** Staged recording URL (`staticFile(resolved.videoSrcs[shotId])`). */
  src: string;
  /** Playback window + optional digital camera (`from` → `to` eased over the shot). */
  clip: VideoClip;
  /** Length of the shot in composition frames; the source window is time-fitted to it. */
  durationInFrames: number;
  backgroundColor?: string;
};

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const IDENTITY_CAMERA: RecordingCamera = { x: 0.5, y: 0.5, zoom: 1 };

function clampUnit(value: number, half: number): number {
  // Keep the zoomed viewport inside the source frame (zoom >= 1 → half <= 0.5).
  return Math.min(1 - half, Math.max(half, value));
}

/**
 * Real screen recording played as-is from its original file. The clip never
 * cuts the source: `videoClip.startSec` / `endSec` select the source window,
 * and the whole window is fitted onto the shot's own duration through
 * `playbackRate`, so later re-timing of the narration keeps the same range.
 * `camera` is a frame-driven digital zoom/pan (no CSS transitions).
 */
export const ScreenRecording: React.FC<ScreenRecordingProps> = ({
  src,
  clip,
  durationInFrames,
  backgroundColor = "#05070A",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const shotFrames = Math.max(2, durationInFrames);
  const lastFrame = shotFrames - 1;

  // Source window → media frames at the composition fps, fitted to the shot.
  const trimBefore = Math.max(0, Math.round(clip.startSec * fps));
  const sourceFrames = Math.max(1, Math.round((clip.endSec - clip.startSec) * fps));
  const playbackRate = Math.min(4, Math.max(0.25, sourceFrames / shotFrames));

  const from = clip.camera?.from ?? IDENTITY_CAMERA;
  const to = clip.camera?.to ?? from;
  const progress = interpolate(frame, [0, lastFrame], [0, 1], {
    ...CLAMP,
    easing: Easing.inOut(Easing.cubic),
  });
  const zoom = Math.max(1, from.zoom + (to.zoom - from.zoom) * progress);
  const half = 0.5 / zoom;
  const cx = clampUnit(from.x + (to.x - from.x) * progress, half);
  const cy = clampUnit(from.y + (to.y - from.y) * progress, half);
  const translateX = width * 0.5 - cx * zoom * width;
  const translateY = height * 0.5 - cy * zoom * height;

  const video = (
    <OffthreadVideo
      src={src}
      trimBefore={trimBefore}
      durationInFrames={sourceFrames}
      playbackRate={playbackRate}
      muted={clip.muted ?? true}
      volume={0}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        objectFit: "cover",
      }}
    />
  );

  // The episode lets non-final shots linger for the cross-dissolve (overlap
  // frames). Hold the last frame of the window there instead of going blank.
  const frozen = frame > lastFrame;

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height,
          transformOrigin: "0 0",
          transform: `translate(${translateX}px, ${translateY}px) scale(${zoom})`,
        }}
      >
        {frozen ? <Freeze frame={lastFrame}>{video}</Freeze> : video}
      </div>
    </AbsoluteFill>
  );
};
