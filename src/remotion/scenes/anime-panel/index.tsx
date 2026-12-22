import React from "react";
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedNoiseGrain } from "@/remotion/primitives/animated-noise-grain";
import { CaptionEmojiBeat } from "@/remotion/primitives/caption-emoji-beat";
import { TvScreenOverlay } from "@/remotion/primitives/tv-screen-overlay";

export type AnimePanelProps = {
  mediaSrc: string;
  code?: string;
  kicker?: string;
  headline?: string;
  subtitle?: string;
  /** full | editorial | strip */
  variant?: string;
  /** cycles the Ken Burns motion: 0 zoom-in, 1 zoom-out, 2 pan-right, 3 pan-left */
  motionVariant?: number;
  paperColor?: string;
  inkColor?: string;
  accentColor?: string;
  emojis?: {
    emoji: string;
    x: number;
    y: number;
    rotate?: number;
    scale?: number;
    atInFrames?: number;
  }[];
};

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const MONO = 'Consolas, "Courier New", monospace';
const FONT = '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';

function mixHex(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const channel = (x: number, y: number) =>
    Math.round(x * t + y * (1 - t))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

/**
 * Cream-paper anime story page. Three compositions share the same assets:
 * - full: big rounded illustration frame across the page (code top-right)
 * - editorial: illustration on the left, cream title card on the right
 * - strip: big title on top, wide illustration strip below
 */
export const AnimePanel: React.FC<AnimePanelProps> = ({
  mediaSrc,
  code,
  kicker,
  headline,
  subtitle,
  variant = "full",
  motionVariant = 0,
  paperColor = "#F3F1E8",
  inkColor = "#2B2A26",
  accentColor = "#F5A524",
  emojis,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const u = width / 1920;
  const mode = ((motionVariant % 4) + 4) % 4;
  const kickerColor = mixHex(accentColor, inkColor, 0.62);
  const subtitleColor = mixHex(inkColor, paperColor, 0.72);

  const enter = spring({
    frame,
    fps,
    config: { damping: 200, stiffness: 140, mass: 0.8 },
  });
  const enterOpacity = interpolate(enter, [0, 1], [0, 1], CLAMP);

  const pan = interpolate(frame, [0, fps * 10], [0, 1], CLAMP);
  let scale = 1.04;
  let translateX = 0;
  let translateY = 0;
  if (mode === 0) {
    scale = 1.035 + pan * 0.05;
  } else if (mode === 1) {
    scale = 1.09 - pan * 0.05;
  } else if (mode === 2) {
    scale = 1.085;
    translateX = (pan - 0.5) * 30 * u;
  } else {
    scale = 1.085;
    translateX = (0.5 - pan) * 30 * u;
    translateY = (pan - 0.5) * 10 * u;
  }

  const side = Math.round(64 * u);
  const top = Math.round(72 * u);
  const bottomReserve = Math.round(224 * u);
  const contentHeight = height - top - bottomReserve; // ends above the subtitle pill

  const imageStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: variant === "full" ? "center 35%" : "center",
    transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
  };

  const codeEl = code ? (
    <div
      style={{
        position: "absolute",
        top: Math.round(34 * u),
        right: Math.round(70 * u),
        fontFamily: MONO,
        fontSize: Math.round(21 * u),
        letterSpacing: "0.18em",
        color: inkColor,
        opacity: 0.62,
      }}
    >
      {code}
    </div>
  ) : null;

  const grainLayer = (
    <AnimatedNoiseGrain
      opacity={0.08}
      size={240}
      density={0.72}
      detail={2}
      holdInFrames={3}
      blendMode="multiply"
      vignette={0.12}
    />
  );
  const emojiLayer = emojis?.length ? (
    <CaptionEmojiBeat
      beats={emojis.map((e, i) => ({
        emoji: e.emoji,
        x: e.x,
        y: e.y,
        rotate: e.rotate,
        scale: e.scale,
        atInFrames: e.atInFrames ?? 12 + i * 6,
      }))}
      size={Math.round(120 * u)}
      landInFrames={8}
      holdInFrames={60}
      overshoot={1.35}
      wobbleInDegrees={9}
    />
  ) : null;

  const frameBox = (style: React.CSSProperties) => (
    <div
      style={{
        position: "relative",
        borderRadius: Math.round(30 * u),
        overflow: "hidden",
        border: `${Math.max(2, Math.round(4 * u))}px solid ${inkColor}`,
        background: paperColor,
        boxShadow: `0 ${Math.round(12 * u)}px ${Math.round(32 * u)}px ${inkColor}2E, inset 0 0 0 ${Math.round(6 * u)}px rgba(255,255,255,0.22), inset 0 0 ${Math.round(48 * u)}px ${inkColor}38`,
        opacity: enterOpacity,
        ...style,
      }}
    >
      <Img src={mediaSrc} style={imageStyle} />
      <TvScreenOverlay strength={0.05} vignette={0.24} glare />
    </div>
  );

  const kickerEl = kicker ? (
    <div
      style={{
        color: kickerColor,
        fontFamily: MONO,
        fontSize: Math.round(24 * u),
        fontWeight: 700,
        letterSpacing: "0.18em",
        marginBottom: Math.round(18 * u),
      }}
    >
      {kicker}
    </div>
  ) : null;

  if (variant === "editorial") {
    const imageW = Math.round(width * 0.57);
    const imageH = Math.min(contentHeight, Math.round(imageW / (16 / 9)));
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: paperColor, fontFamily: FONT }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 75% 70% at 40% 45%, rgba(255,255,255,0.5), rgba(255,255,255,0) 70%)" }} />
        {codeEl}
        {frameBox({
          position: "absolute",
          left: side,
          top: top + Math.round((contentHeight - imageH) / 2),
          width: imageW,
          height: imageH,
        })}
        <div
          style={{
            position: "absolute",
            left: side + imageW + Math.round(56 * u),
            right: side,
            top,
            height: contentHeight,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            opacity: enterOpacity,
          }}
        >
          {kickerEl}
          <div
            style={{
              width: Math.round(72 * u),
              height: Math.round(8 * u),
              borderRadius: Math.round(5 * u),
              background: accentColor,
              marginBottom: Math.round(26 * u),
            }}
          />
          <div
            style={{
              color: inkColor,
              fontSize: Math.round(56 * u),
              fontWeight: 800,
              lineHeight: 1.22,
              letterSpacing: "-0.01em",
            }}
          >
            {headline ?? ""}
          </div>
          {subtitle ? (
            <div
              style={{
                color: subtitleColor,
                fontSize: Math.round(28 * u),
                lineHeight: 1.45,
                marginTop: Math.round(22 * u),
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
        {grainLayer}
        {emojiLayer}
      </div>
    );
  }

  if (variant === "strip") {
    const imageTop = top + Math.round(150 * u);
    const stripH = Math.max(120, contentHeight - (imageTop - top));
    const imageW = Math.min(width - side * 2, Math.round(stripH * (16 / 9)));
    const imageLeft = Math.round((width - imageW) / 2);
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: paperColor, fontFamily: FONT }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 70% at 50% 45%, rgba(255,255,255,0.5), rgba(255,255,255,0) 70%)" }} />
        {codeEl}
        <div
          style={{
            position: "absolute",
            left: side,
            right: side,
            top,
            height: Math.round(140 * u),
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            opacity: enterOpacity,
          }}
        >
          {kickerEl}
          <div
            style={{
              color: inkColor,
              fontSize: Math.round(58 * u),
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.01em",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {headline ?? ""}
          </div>
        </div>
        {frameBox({
          position: "absolute",
          left: imageLeft,
          top: imageTop,
          width: imageW,
          height: stripH,
        })}
        {grainLayer}
        {emojiLayer}
      </div>
    );
  }

  // full (default)
  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: paperColor, fontFamily: FONT }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 70% at 50% 40%, rgba(255,255,255,0.5), rgba(255,255,255,0) 70%)" }} />
      {codeEl}
      {frameBox({
        position: "absolute",
        left: side,
        top,
        width: width - side * 2,
        height: contentHeight,
      })}
      {grainLayer}
      {emojiLayer}
    </div>
  );
};
