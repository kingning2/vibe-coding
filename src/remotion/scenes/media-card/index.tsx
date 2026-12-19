import { loadFont } from "@remotion/google-fonts/Inter";
import { Gif } from "@remotion/gif";
import {
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CODE_THEMES } from "@/remotion/lib/code-syntax";
import { getSafeAreaPadding } from "@/remotion/lib/layout";
import { EASING } from "@/remotion/lib/motion-tokens";

const { fontFamily } = loadFont("normal", {
  weights: ["400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
});

export type MediaCardProps = {
  /** Already-resolved staticFile() URL for the image or GIF. */
  mediaSrc: string;
  isGif?: boolean;
  headline?: string;
  kicker?: string;
  subtitle?: string;
  accentColor?: string;
  backgroundColor?: string;
  theme?: "dark" | "light";
};

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/**
 * Visual page: an AI-generated image / animated GIF in a framed panel, with an
 * optional header above it. The mascot is rendered globally in a bottom corner
 * on these pages, so the panel leaves the bottom band clear.
 */
export const MediaCard: React.FC<MediaCardProps> = ({
  mediaSrc,
  isGif = false,
  headline,
  kicker,
  subtitle,
  accentColor = "#F5A524",
  backgroundColor,
  theme = "dark",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const palette = CODE_THEMES[theme];
  const page = backgroundColor ?? palette.page;
  const safe = getSafeAreaPadding({ width, height });
  const u = width / 1080;

  const hasHeader = Boolean(kicker || headline || subtitle);
  const panelSize = Math.min(
    width - safe.paddingLeft - safe.paddingRight,
    Math.round(height * (hasHeader ? 0.44 : 0.5)),
  );
  const panelTop = hasHeader
    ? safe.paddingTop + Math.round(330 * u)
    : safe.paddingTop + Math.round(120 * u);

  const kickerIn = interpolate(
    frame,
    [Math.round(fps * 0.04), Math.round(fps * 0.4)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );
  const titleIn = interpolate(
    frame,
    [Math.round(fps * 0.12), Math.round(fps * 0.58)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );
  const subtitleIn = interpolate(
    frame,
    [Math.round(fps * 0.32), Math.round(fps * 0.72)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );
  const panelIn = spring({
    frame: frame - Math.round(fps * 0.1),
    fps,
    config: { damping: 200, stiffness: 110, mass: 0.9 },
  });
  const panelScale = interpolate(panelIn, [0, 1], [0.95, 1], CLAMP);

  return (
    <div
      style={{
        width,
        height,
        position: "relative",
        overflow: "hidden",
        background: page,
        color: palette.fg,
        fontFamily,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 70% 46% at 50% 34%, ${accentColor}18, transparent 70%)`,
        }}
      />

      {hasHeader ? (
        <div
          style={{
            position: "absolute",
            left: safe.paddingLeft,
            right: safe.paddingRight,
            top: safe.paddingTop,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: Math.round(14 * u),
          }}
        >
          {kicker ? (
            <div
              style={{
                color: accentColor,
                fontSize: Math.round(24 * u),
                fontWeight: 700,
                letterSpacing: "0.14em",
                opacity: kickerIn,
                transform: `translateY(${(1 - kickerIn) * 10 * u}px)`,
              }}
            >
              {kicker}
            </div>
          ) : null}
          {headline ? (
            <div
              style={{
                fontSize: Math.round(58 * u),
                fontWeight: 800,
                lineHeight: 1.14,
                letterSpacing: "-0.01em",
                maxWidth: "100%",
                opacity: titleIn,
                transform: `translateY(${(1 - titleIn) * 18 * u}px)`,
              }}
            >
              {headline}
            </div>
          ) : null}
          {subtitle ? (
            <div
              style={{
                color: palette.dim,
                fontSize: Math.round(28 * u),
                fontWeight: 500,
                lineHeight: 1.35,
                opacity: subtitleIn,
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: Math.round((width - panelSize) / 2),
          top: panelTop,
          width: panelSize,
          height: panelSize,
          borderRadius: Math.round(30 * u),
          overflow: "hidden",
          background: theme === "dark" ? "#0F151D" : "#FFFFFF",
          border: `2px solid ${accentColor}40`,
          boxShadow: `0 ${Math.round(24 * u)}px ${Math.round(64 * u)}px rgba(0,0,0,0.45)`,
          opacity: Math.min(1, panelIn * 1.1),
          transform: `scale(${panelScale})`,
        }}
      >
        {isGif ? (
          <Gif
            src={mediaSrc}
            width={panelSize}
            height={panelSize}
            fit="contain"
            loopBehavior="loop"
            style={{ display: "block", width: panelSize, height: panelSize }}
          />
        ) : (
          <Img
            src={mediaSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
            }}
          />
        )}
      </div>
    </div>
  );
};
