import React from "react";
import { Gif } from "@remotion/gif";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import type {
  CaptionCue,
  CharacterPosition,
  EpisodeProps,
  Manifest,
  ManifestSection,
  ResolvedAssets,
  SceneName,
  Theme,
} from "@/remotion/schema";
import { HookCard } from "@/remotion/scenes/hook-card";
import { AutoFitTitle } from "@/remotion/scenes/auto-fit-title";
import { FeatureList } from "@/remotion/scenes/feature-list";
import { TimelineSteps } from "@/remotion/scenes/timeline-steps";
import { StatCard } from "@/remotion/scenes/stat-card";
import { EndCard } from "@/remotion/scenes/end-card";
import { MediaCard } from "@/remotion/scenes/media-card";
import { TalkStage } from "@/remotion/scenes/talk-stage";
import { AnimePanel } from "@/remotion/scenes/anime-panel";
import { InfoBoard } from "@/remotion/scenes/info-board";
import { ScreenRecording } from "@/remotion/scenes/screen-recording";
import { TvScreenOverlay } from "@/remotion/primitives/tv-screen-overlay";
import { FxOverlay } from "@/remotion/primitives/fx-overlay";

type SceneTheme = "dark" | "light";
type TimelineStepProp = { title: string; description?: string };

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

export const calculateEpisodeMetadata: CalculateMetadataFunction<
  EpisodeProps
> = ({ props }) => {
  const { manifest, theme } = props;
  const fps = manifest.fps ?? theme.canvas.fps;
  return {
    durationInFrames: Math.max(
      1,
      Math.round(manifest.totalDurationSec * fps),
    ),
    fps,
    width: manifest.canvas.width,
    height: manifest.canvas.height,
  };
};

function isLightColor(color: string): boolean {
  const hex = color.trim().replace(/^#/, "");
  if (hex.length !== 6) return false;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150;
}

function normalizeSteps(
  section: ManifestSection,
  sections: ManifestSection[],
): TimelineStepProp[] {
  if (section.steps?.length) {
    return section.steps.map((step) =>
      typeof step === "string" ? { title: step } : step,
    );
  }
  return sections
    .filter((candidate) => candidate.layer === "body" && candidate.stepTerm)
    .map((candidate) => ({
      title: candidate.stepTerm as string,
      description: candidate.headline,
    }));
}

function sceneHasData(
  scene: SceneName,
  section: ManifestSection,
  sections: ManifestSection[],
): boolean {
  switch (scene) {
    case "hook-card":
      return Boolean(section.headline);
    case "auto-fit-title":
      return Boolean(section.headline ?? section.stepTerm);
    case "feature-list":
      return Boolean(section.points?.length);
    case "timeline-steps":
      return normalizeSteps(section, sections).length >= 2;
    case "stat-card":
      return Boolean(section.stat);
    case "end-card":
      return Boolean(section.headline);
    case "media-card":
      return Boolean(section.visualAsset);
    case "talk-stage":
      return true;
    case "anime-panel":
      return Boolean(section.visualAsset);
    case "info-board":
      return true;
    case "screen-recording":
      return Boolean(section.videoClip);
  }
}

function pickScene(
  section: ManifestSection,
  sections: ManifestSection[],
): SceneName | null {
  if (section.scene && sceneHasData(section.scene, section, sections)) {
    return section.scene;
  }
  switch (section.layer) {
    case "hook":
      if (section.headline) return "hook-card";
      break;
    case "setup":
      if (normalizeSteps(section, sections).length >= 2) {
        return "timeline-steps";
      }
      break;
    case "outro":
      if (
        section.headline &&
        (section.cta || section.handles?.length)
      ) {
        return "end-card";
      }
      break;
    case "body":
      break;
  }
  if (section.points?.length) return "feature-list";
  if (section.stat) return "stat-card";
  if (section.headline ?? section.stepTerm) return "auto-fit-title";
  return null;
}

const SectionVisual: React.FC<{
  section: ManifestSection;
  sections: ManifestSection[];
  theme: Theme;
  resolved: ResolvedAssets;
  sceneTheme: SceneTheme;
  motionVariant: number;
}> = ({ section, sections, theme, resolved, sceneTheme, motionVariant }) => {
  const { fps } = useVideoConfig();
  const scene = pickScene(section, sections);
  const backgroundColor = theme.palette.background;
  const accentColor = theme.palette.accent;
  const visualSrc = resolved.visualSrcs[section.id]
    ? staticFile(resolved.visualSrcs[section.id])
    : null;
  const videoSrc = resolved.videoSrcs[section.id]
    ? staticFile(resolved.videoSrcs[section.id])
    : null;

  if (!scene) {
    if (!visualSrc) return null;
    return (
      <AbsoluteFill style={{ backgroundColor }}>
        <Img
          src={visualSrc}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    );
  }

  const title = section.headline ?? section.stepTerm ?? "";

  switch (scene) {
    case "hook-card":
      return (
        <HookCard
          headline={title}
          kicker={section.kicker}
          subtitle={section.subtitle}
          emphasis={section.emphasis}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "auto-fit-title":
      return (
        <AutoFitTitle
          title={title}
          subtitle={
            section.subtitle ??
            (section.headline ? section.stepTerm : undefined)
          }
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "feature-list":
      return (
        <FeatureList
          title={title}
          eyebrow={
            section.kicker ?? (section.headline ? section.stepTerm : undefined)
          }
          items={section.points ?? []}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "timeline-steps":
      return (
        <TimelineSteps
          steps={normalizeSteps(section, sections)}
          title={section.headline}
          eyebrow={section.kicker ?? section.stepTerm}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "stat-card": {
      const stat = section.stat;
      if (!stat) return null;
      return (
        <StatCard
          value={stat.value}
          max={stat.max}
          prefix={stat.prefix}
          suffix={stat.suffix}
          decimals={stat.decimals}
          label={stat.label ?? section.headline}
          caption={stat.caption ?? section.subtitle}
          delta={stat.delta}
          deltaSuffix={stat.deltaSuffix}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    }
    case "end-card":
      return (
        <EndCard
          title={title}
          subtitle={section.subtitle}
          eyebrow={section.kicker}
          cta={section.cta}
          url={section.url}
          handles={section.handles}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "media-card": {
      if (!visualSrc) return null;
      const assetPath = resolved.visualSrcs[section.id] ?? "";
      return (
        <MediaCard
          mediaSrc={visualSrc}
          isGif={assetPath.toLowerCase().endsWith(".gif")}
          headline={section.headline}
          kicker={section.kicker}
          subtitle={section.subtitle}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    }
    case "talk-stage":
      return (
        <TalkStage
          headline={section.headline}
          kicker={section.kicker}
          subtitle={section.subtitle}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          theme={sceneTheme}
        />
      );
    case "anime-panel": {
      if (!visualSrc) return null;
      return (
        <AnimePanel
          mediaSrc={visualSrc}
          code={section.code}
          kicker={section.kicker}
          headline={section.headline}
          subtitle={section.subtitle}
          variant={section.variant}
          motionVariant={motionVariant}
          emojis={section.emojis}
          paperColor={theme.palette.paper ?? "#F3F1E8"}
          inkColor={theme.palette.paperInk ?? "#2B2A26"}
          accentColor={theme.palette.paperAccent ?? theme.palette.accent}
        />
      );
    }
    case "info-board":
      return (
        <InfoBoard
          variant={section.variant}
          code={section.code}
          chapterNo={section.chapterNo}
          kicker={section.kicker}
          headline={section.headline}
          subtitle={section.subtitle}
          points={section.points}
          steps={section.steps}
          stat={section.stat}
          cta={section.cta}
          mediaSrc={visualSrc}
          itemTimingsSec={section.itemTimingsSec}
          barChart={section.barChart}
          metrics={section.metrics}
          countdown={section.countdown}
          mapFlight={section.mapFlight}
          durationFrames={Math.max(2, Math.round((section.endSec - section.startSec) * fps))}
          accentColor={accentColor}
          chapterNoColor={theme.palette.chapterNo ?? accentColor}
          surfaceColor={theme.palette.surface ?? "#131A22"}
          backgroundColor={backgroundColor}
          textColor={theme.palette.text ?? "#F2F4F7"}
          mutedColor={theme.palette.muted ?? "#94A3B8"}
          paperColor={theme.palette.paper ?? "#F3F1E8"}
        />
      );
    case "screen-recording": {
      if (!videoSrc || !section.videoClip) return null;
      return (
        <ScreenRecording
          src={videoSrc}
          clip={section.videoClip}
          durationInFrames={Math.max(
            2,
            Math.round((section.endSec - section.startSec) * fps),
          )}
          backgroundColor={backgroundColor}
        />
      );
    }
    default:
      return null;
  }
};

type SmoothTransition = "mixed" | "fade" | "slide-up";

// Rule: page switches are never hard cuts. Any theme value that is not a
// supported smooth transition falls back to "mixed".
function resolveSceneTransition(value: string | undefined): SmoothTransition {
  return value === "fade" || value === "slide-up" ? value : "mixed";
}

const SectionEntrance: React.FC<{
  transition: string;
  maxFrames: number;
  variantIndex: number;
  children: React.ReactNode;
}> = ({ transition, maxFrames, variantIndex, children }) => {
  const frame = useCurrentFrame();
  if (transition === "cut" || maxFrames <= 0) {
    return <>{children}</>;
  }
  const duration = transition === "mixed" ? Math.max(maxFrames, 10) : maxFrames;
  const progress = interpolate(frame, [0, duration], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  if (transition === "slide-up") {
    return (
      <AbsoluteFill
        style={{
          opacity: progress,
          transform: `translateY(${(1 - progress) * 48}px)`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }
  if (transition === "mixed") {
    // Cross-dissolve focused: the new screen always fades in over the still
    // visible previous screen (the previous Sequence overlaps by these frames),
    // so the old picture dims out instead of vanishing on a hard cut.
    const pattern = ((variantIndex % 6) + 6) % 6;
    const inv = 1 - progress;
    let style: React.CSSProperties;
    if (pattern === 0) {
      style = { opacity: progress };
    } else if (pattern === 1) {
      style = { opacity: progress, transform: `scale(${0.955 + 0.045 * progress})` };
    } else if (pattern === 2) {
      style = { opacity: progress, transform: `translateY(${inv * 46}px)` };
    } else if (pattern === 3) {
      style = { opacity: progress, transform: `translateX(${inv * 64}px)` };
    } else if (pattern === 4) {
      style = { opacity: progress, transform: `scale(${1.045 - 0.045 * progress})` };
    } else {
      style = { opacity: progress, transform: `translateY(${-inv * 36}px)` };
    }
    return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
  }
  return <AbsoluteFill style={{ opacity: progress }}>{children}</AbsoluteFill>;
};

function resolveCharacterPosition(section: ManifestSection): CharacterPosition {
  if (section.characterPosition) return section.characterPosition;
  if (section.scene === "talk-stage") return "center";
  return "bottom-left";
}

type CharacterAnchor = { cx: number; cy: number; height: number };

function characterAnchor(
  position: CharacterPosition,
  width: number,
  height: number,
): CharacterAnchor {
  const cornerHeight = Math.min(width * 0.44, height * 0.3);
  const centerHeight = Math.min(width * 0.62, height * 0.42);
  if (position === "bottom-left") {
    const left = width * 0.04;
    const bottom = height * 0.035;
    return {
      cx: left + cornerHeight / 2,
      cy: height - bottom - cornerHeight / 2,
      height: cornerHeight,
    };
  }
  if (position === "bottom-right") {
    const right = width * 0.04;
    const bottom = height * 0.035;
    return {
      cx: width - right - cornerHeight / 2,
      cy: height - bottom - cornerHeight / 2,
      height: cornerHeight,
    };
  }
  return { cx: width / 2, cy: height * 0.53, height: centerHeight };
}

const CharacterLayer: React.FC<{
  src: string;
  poseSrcs: Record<string, string>;
  sections: ManifestSection[];
  transitionFrames: number;
}> = ({ src, poseSrcs, sections, transitionFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (sections.length === 0) return null;

  const timeSec = frame / fps;
  let index = sections.findIndex(
    (section) => timeSec >= section.startSec && timeSec < section.endSec,
  );
  if (index === -1) {
    index = timeSec < sections[0].startSec ? 0 : sections.length - 1;
  }
  const current = sections[index];
  const previous = index > 0 ? sections[index - 1] : null;
  const currentPosition = resolveCharacterPosition(current);
  const previousPosition = previous
    ? resolveCharacterPosition(previous)
    : currentPosition;
  const currentAnchor = characterAnchor(
    currentPosition,
    width,
    height,
  );
  const previousAnchor = characterAnchor(previousPosition, width, height);

  const resolvePose = (
    section: ManifestSection | null,
  ): { src: string; isGif: boolean } => {
    if (section) {
      const staged = poseSrcs[section.id];
      if (staged) {
        return {
          src: staticFile(staged),
          isGif: staged.toLowerCase().endsWith(".gif"),
        };
      }
    }
    return { src, isGif: false };
  };
  const currentPose = resolvePose(current);
  const previousPose = previous ? resolvePose(previous) : currentPose;
  const poseChanged =
    Boolean(previous) &&
    (previousPose.src !== currentPose.src ||
      previousPose.isGif !== currentPose.isGif);

  const startFrame = Math.round(current.startSec * fps);
  const t =
    previous && previousPosition !== currentPosition
      ? interpolate(
          frame,
          [startFrame, startFrame + Math.max(1, transitionFrames)],
          [0, 1],
          { ...CLAMP, easing: Easing.inOut(Easing.cubic) },
        )
      : 1;
  const poseFadeFrames = Math.max(
    1,
    Math.min(transitionFrames, Math.round(fps * 0.4)),
  );
  const poseT = poseChanged
    ? interpolate(
        frame,
        [startFrame, startFrame + poseFadeFrames],
        [0, 1],
        { ...CLAMP, easing: Easing.out(Easing.cubic) },
      )
    : 1;
  const cx = interpolate(t, [0, 1], [previousAnchor.cx, currentAnchor.cx]);
  const cy = interpolate(t, [0, 1], [previousAnchor.cy, currentAnchor.cy]);
  const charHeight = interpolate(
    t,
    [0, 1],
    [previousAnchor.height, currentAnchor.height],
  );

  const enter = spring({
    frame,
    fps,
    config: { damping: 200, stiffness: 120, mass: 0.8 },
  });
  const opacity = interpolate(enter, [0, 1], [0, 1], CLAMP);
  const rise = interpolate(enter, [0, 1], [height * 0.04, 0], CLAMP);
  const poseStyle: React.CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    height: charHeight,
    width: "auto",
    objectFit: "contain",
    transform: `translate(${cx}px, ${cy}px) translate(-50%, -50%) translateY(${rise}px)`,
  };

  const renderPose = (
    pose: { src: string; isGif: boolean },
    opacityValue: number,
    key: string,
  ) =>
    pose.isGif ? (
      <Gif
        key={key}
        src={pose.src}
        width={Math.max(1, Math.round(charHeight))}
        height={Math.max(1, Math.round(charHeight))}
        fit="contain"
        loopBehavior="loop"
        style={{
          ...poseStyle,
          width: charHeight,
          height: charHeight,
          opacity: opacityValue,
        }}
      />
    ) : (
      <Img
        key={key}
        src={pose.src}
        style={{ ...poseStyle, opacity: opacityValue }}
      />
    );

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {poseChanged && poseT < 1
        ? renderPose(previousPose, opacity * (1 - poseT), "prev")
        : null}
      {renderPose(currentPose, poseChanged ? opacity * poseT : opacity, "cur")}
    </AbsoluteFill>
  );
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderCaptionText(
  text: string,
  emphasis: string[] | undefined,
  highlightColor: string,
): React.ReactNode {
  const words = (emphasis ?? []).filter((word) => word.length > 0);
  if (words.length === 0) return text;
  const pattern = new RegExp(
    `(${[...words]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|")})`,
    "g",
  );
  return text.split(pattern).map((part, index) =>
    words.includes(part) ? (
      <span key={index} style={{ color: highlightColor }}>
        {part}
      </span>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    ),
  );
}

const EpisodeCaptions: React.FC<{
  captions: CaptionCue[];
  theme: Theme;
  plain?: boolean;
}> = ({ captions, theme, plain = false }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const timeSec = frame / fps;
  const cue = captions.find(
    (candidate) => timeSec >= candidate.startSec && timeSec < candidate.endSec,
  );
  if (!cue) return null;

  const startFrame = Math.round(cue.startSec * fps);
  const appearFrames = Math.max(1, Math.round(fps * 0.12));
  const opacity = interpolate(frame, [startFrame, startFrame + appearFrames], [0, 1], CLAMP);
  const scale = width / 1080;
  const fontSize = Math.max(16, Math.round(theme.typography.bodySizePx * scale));
  const safeBottom = Math.round(theme.captions.safeBottomPx * scale);
  const position = theme.captions.position;

  return (
    <AbsoluteFill
      style={{
        justifyContent:
          position === "top"
            ? "flex-start"
            : position === "center"
              ? "center"
              : "flex-end",
        alignItems: "center",
        paddingTop: position === "top" ? safeBottom : undefined,
        paddingBottom: position === "top" ? undefined : safeBottom,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity,
          boxSizing: "border-box",
          maxWidth: `min(88%, ${theme.captions.maxCharsPerLine}em)`,
          padding: plain
            ? `${Math.round(fontSize * 0.06)}px ${Math.round(fontSize * 0.3)}px`
            : `${Math.round(fontSize * 0.28)}px ${Math.round(fontSize * 0.55)}px`,
          borderRadius: plain ? 0 : Math.round(fontSize * 0.28),
          background: plain ? "transparent" : theme.captions.background,
          color: plain ? "#FFFFFF" : theme.captions.color,
          fontFamily: `"${theme.typography.bodyFont}", "Microsoft YaHei", sans-serif`,
          fontSize,
          fontWeight: plain ? 700 : theme.typography.bodyWeight,
          lineHeight: theme.typography.lineHeight,
          textAlign: "center",
          whiteSpace: "normal",
          wordBreak: "break-word",
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: theme.captions.maxLines,
          overflow: "hidden",
          textShadow: plain
            ? "0 3px 16px rgba(0,0,0,0.92), 0 1px 3px rgba(0,0,0,0.9)"
            : undefined,
        }}
      >
        {renderCaptionText(cue.text, cue.emphasis, theme.captions.highlightColor)}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Flatten the page-level four-layer sections into renderable segments. A
 * section with `shots` renders each shot as its own timed segment (absolute
 * startSec/endSec); a section without `shots` renders as one segment, exactly
 * like before.
 */
function buildRenderSegments(manifest: Manifest): ManifestSection[] {
  return manifest.sections.flatMap((section) => {
    if (!section.shots?.length) return [section];
    return section.shots.map(
      (shot) =>
        ({
          ...shot,
          layer: shot.layer ?? section.layer,
          stepTerm: shot.stepTerm ?? section.stepTerm,
        }) as ManifestSection,
    );
  });
}

const CharacterBadge: React.FC<{
  src: string;
  startSec: number;
  accentColor: string;
  paperColor: string;
  inkColor: string;
}> = ({ src, startSec, accentColor, paperColor, inkColor }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const u = width / 1920;
  const local = frame - Math.round(startSec * fps);
  const pop = spring({
    frame: local,
    fps,
    config: { damping: 16, stiffness: 180, mass: 0.7 },
  });
  const size = Math.round(186 * u);
  const left = Math.round(72 * u);
  const bottom = Math.round(52 * u);
  // Top-to-bottom fan pointing out to the right of the face, like the reference.
  const ticks = [
    { deg: -32, bottomOffset: 46 },
    { deg: -10, bottomOffset: 16 },
    { deg: 12, bottomOffset: -14 },
    { deg: 34, bottomOffset: -44 },
  ];
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left,
          bottom,
          width: size,
          height: size,
          borderRadius: "50%",
          overflow: "hidden",
          background: paperColor,
          border: `${Math.max(3, Math.round(4 * u))}px solid ${inkColor}`,
          boxShadow: `0 ${Math.round(10 * u)}px ${Math.round(26 * u)}px rgba(0,0,0,0.45)`,
          transform: `scale(${0.72 + 0.28 * pop})`,
          opacity: Math.min(1, pop * 1.4),
          transformOrigin: "50% 100%",
        }}
      >
        <Img
          src={src}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center 22%",
          }}
        />
      </div>
      {ticks.map((tick, i) => {
        const t = spring({
          frame: local - Math.round(fps * (0.06 + i * 0.05)),
          fps,
          config: { damping: 18, stiffness: 190, mass: 0.6 },
        });
        // Speaking "sound-wave" motion: each bar pulses with its own phase and
        // length, so the fan keeps moving while narration is playing.
        const beat = Math.sin(frame * 0.52 + i * 1.45 + Math.sin(frame * 0.11 + i * 0.8) * 1.2);
        const lenScale = 0.62 + 0.58 * (0.5 + 0.5 * beat);
        const wobble = Math.sin(frame * 0.34 + i * 1.2) * 2.6;
        const glow = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(frame * 0.46 + i * 2.1));
        return (
          <div
            key={tick.deg}
            style={{
              position: "absolute",
              left: left + size - Math.round(4 * u),
              bottom:
                bottom +
                Math.round(size * 0.52) -
                Math.round(7 * u) +
                Math.round(tick.bottomOffset * u),
              width: Math.round(64 * u),
              height: Math.round(13 * u),
              borderRadius: Math.round(8 * u),
              background: accentColor,
              boxShadow: `0 0 ${Math.round(12 * u)}px ${accentColor}55`,
              transformOrigin: "left center",
              transform: `rotate(${tick.deg + wobble}deg) scaleX(${Math.max(0, t) * lenScale})`,
              opacity: Math.min(1, t * 1.5) * glow,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const SFX_IDS = new Set([
  "whoosh", "pop", "impact", "tick", "paper", "notify", "alarm",
  "cash", "stamp", "riser", "heartbeat", "siren", "click", "ding", "thud",
]);

const SFX_GAIN: Record<string, number> = {
  whoosh: 0.26,
  pop: 0.24,
  impact: 0.4,
  tick: 0.22,
  paper: 0.3,
  notify: 0.3,
  alarm: 0.34,
  cash: 0.34,
  stamp: 0.4,
  riser: 0.28,
  heartbeat: 0.36,
  siren: 0.3,
  click: 0.26,
  ding: 0.28,
  thud: 0.4,
};

const EpisodeCodeBadge: React.FC<{
  code: string;
  onPaper: boolean;
  inkColor: string;
  mutedColor: string;
}> = ({ code, onPaper, inkColor, mutedColor }) => {
  const { width } = useVideoConfig();
  const u = width / 1920;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 60 }}>
      <div
        style={{
          position: "absolute",
          top: Math.round(35 * u),
          right: Math.round(68 * u),
          fontFamily: 'Consolas, "Courier New", monospace',
          fontSize: Math.round(21 * u),
          letterSpacing: "0.18em",
          color: onPaper ? inkColor : mutedColor,
          opacity: onPaper ? 0.62 : 0.75,
          whiteSpace: "nowrap",
        }}
      >
        {code}
      </div>
    </AbsoluteFill>
  );
};

export const Episode: React.FC<EpisodeProps> = ({
  manifest,
  theme,
  resolved,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const totalFrames = Math.max(
    1,
    Math.round(manifest.totalDurationSec * fps),
  );
  const sceneTheme: SceneTheme = isLightColor(theme.palette.background)
    ? "light"
    : "dark";
  const renderSegments = buildRenderSegments(manifest);
  const timeSec = frame / fps;
  const activeSegment =
    renderSegments.find(
      (section) => timeSec >= section.startSec && timeSec < section.endSec,
    ) ?? renderSegments[renderSegments.length - 1];
  const activeScene = activeSegment
    ? pickScene(activeSegment, manifest.sections)
    : null;
  const activeStartSec = activeSegment?.startSec ?? 0;
  // Opening cover fades into the first shot (soft page switch, not a cut).
  const coverFadeFrames = Math.max(8, Math.round(fps * 0.4));
  const sfxEvents = manifest.sections.flatMap((section) =>
    (section.shots ?? []).flatMap((shot) =>
      (shot.sfx ?? []).map((cue) => ({
        id: cue.id,
        atSec: cue.atSec ?? shot.startSec + (cue.offsetSec ?? 0),
      })),
    ),
  );

  return (
    <AbsoluteFill style={{ backgroundColor: theme.palette.background }}>
      {resolved.assetSrcs.voiceover ? (
        <Audio src={staticFile(resolved.assetSrcs.voiceover)} />
      ) : null}
      {resolved.assetSrcs.bgm ? (
        <Audio
          src={staticFile(resolved.assetSrcs.bgm)}
          volume={resolved.assetSrcs.voiceover ? 0.24 : 0.55}
          loop
        />
      ) : null}
      {sfxEvents.map((cue, cueIndex) => {
        const gain = SFX_GAIN[cue.id];
        if (!gain || !SFX_IDS.has(cue.id)) return null;
        return (
          <Sequence
            key={`sfx-${cueIndex}-${cue.id}`}
            from={Math.max(0, Math.round(cue.atSec * fps))}
            durationInFrames={Math.max(1, Math.round(fps * 3))}
          >
            <Audio src={staticFile(`sfx/${cue.id}.wav`)} volume={gain} />
          </Sequence>
        );
      })}

      {renderSegments.map((section, segmentIndex) => {
        const overlapFrames = Math.max(
          theme.motion.maxTransitionFrames,
          Math.round(fps * 0.45),
        );
        const startFrame = Math.max(
          0,
          Math.min(totalFrames - 1, Math.round(section.startSec * fps)),
        );
        const baseEndFrame = Math.max(
          startFrame + 1,
          Math.min(totalFrames, Math.round(section.endSec * fps)),
        );
        const isLast = segmentIndex === renderSegments.length - 1;
        const endFrame = isLast
          ? baseEndFrame
          : Math.min(totalFrames, baseEndFrame + overlapFrames);
        const overlaySpec = section.overlay;
        const overlayStaged = resolved.videoSrcs[`${section.id}:overlay`];
        const overlaySrc =
          overlaySpec && overlayStaged ? staticFile(overlayStaged) : null;
        const shotFrames = endFrame - startFrame;
        const overlayAtFrames = overlaySpec
          ? Math.max(0, Math.round((overlaySpec.atSec ?? 0) * fps))
          : 0;
        const overlayInFrames = overlaySpec
          ? Math.max(0, Math.round((overlaySpec.inSec ?? 0) * fps))
          : 0;
        const overlayFrames = overlaySpec
          ? Math.max(
              0,
              Math.min(
                Math.round(overlaySpec.durationSec * fps) - overlayInFrames,
                shotFrames - overlayAtFrames,
              ),
            )
          : 0;
        return (
          <Sequence
            key={section.id}
            from={startFrame}
            durationInFrames={Math.max(1, endFrame - startFrame)}
          >
            <SectionEntrance
              transition={resolveSceneTransition(
                theme.motion.defaultTransition,
              )}
              maxFrames={overlapFrames}
              variantIndex={segmentIndex}
            >
              <SectionVisual
                section={section}
                sections={manifest.sections}
                theme={theme}
                resolved={resolved}
                sceneTheme={sceneTheme}
                motionVariant={segmentIndex}
              />
            </SectionEntrance>
            {overlaySpec && overlaySrc && overlayFrames > 0 ? (
              <Sequence
                from={overlayAtFrames}
                durationInFrames={overlayFrames}
              >
                <FxOverlay
                  src={overlaySrc}
                  trimBefore={overlayInFrames}
                  durationInFrames={overlayFrames}
                  opacity={overlaySpec.opacity ?? 1}
                  blendMode={overlaySpec.blendMode ?? "normal"}
                />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}

      {activeScene === "info-board" ? (
        <TvScreenOverlay strength={0.042} vignette={0.42} glare={false} />
      ) : null}

      {manifest.code ? (
        <EpisodeCodeBadge
          code={manifest.code}
          onPaper={activeScene === "anime-panel"}
          inkColor={theme.palette.paperInk ?? "#2B2A26"}
          mutedColor={theme.palette.muted ?? "#94A3B8"}
        />
      ) : null}

      {manifest.useCharacter && resolved.characterSrc ? (
        activeScene === "anime-panel" || activeScene === "screen-recording" ? null : activeScene === "info-board" ? (
          <CharacterBadge
            key={activeSegment?.id ?? "badge"}
            src={staticFile(resolved.characterSrc)}
            startSec={activeStartSec}
            accentColor={theme.palette.accent}
            paperColor={theme.palette.paper ?? "#F3F1E8"}
            inkColor={theme.palette.paperInk ?? "#2B2A26"}
          />
        ) : (
          <CharacterLayer
            src={staticFile(resolved.characterSrc)}
            poseSrcs={resolved.characterSrcs ?? {}}
            sections={renderSegments}
            transitionFrames={Math.max(
              theme.motion.maxTransitionFrames,
              Math.round(fps * 0.5),
            )}
          />
        )
      ) : null}

      {manifest.captions.length > 0 ? (
        <EpisodeCaptions
          captions={manifest.captions}
          theme={theme}
          plain={
            activeScene === "info-board" || activeScene === "screen-recording"
          }
        />
      ) : null}

      {frame < coverFadeFrames && resolved.assetSrcs.cover ? (
        <AbsoluteFill
          style={{
            zIndex: 100,
            opacity: interpolate(frame, [0, coverFadeFrames], [1, 0], {
              ...CLAMP,
              easing: Easing.inOut(Easing.cubic),
            }),
          }}
        >
          <Img
            src={staticFile(resolved.assetSrcs.cover)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
