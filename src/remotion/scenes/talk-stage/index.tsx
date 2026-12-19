import { loadFont } from "@remotion/google-fonts/Inter";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CODE_THEMES } from "@/remotion/lib/code-syntax";
import { getSafeAreaPadding } from "@/remotion/lib/layout";
import { EASING } from "@/remotion/lib/motion-tokens";

const { fontFamily } = loadFont("normal", {
  weights: ["400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
});

export type TalkStageProps = {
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
 * Pure-narration page: no picture, the mascot slides to the center of the
 * frame (character layer is handled globally in `Episode`). Optional kicker /
 * headline / subtitle sit in the top band so they never cover the mascot.
 */
export const TalkStage: React.FC<TalkStageProps> = ({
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

  const kickerIn = interpolate(
    frame,
    [Math.round(fps * 0.05), Math.round(fps * 0.4)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );
  const titleIn = interpolate(
    frame,
    [Math.round(fps * 0.14), Math.round(fps * 0.62)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );
  const subtitleIn = interpolate(
    frame,
    [Math.round(fps * 0.36), Math.round(fps * 0.78)],
    [0, 1],
    { ...CLAMP, easing: EASING.enter },
  );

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
          background: `radial-gradient(ellipse 62% 42% at 50% 54%, ${accentColor}20, transparent 68%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            theme === "dark"
              ? "radial-gradient(ellipse 130% 95% at 50% 45%, transparent 42%, rgba(0,0,0,0.55) 100%)"
              : "radial-gradient(ellipse 130% 95% at 50% 45%, transparent 52%, rgba(15,18,25,0.08) 100%)",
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
                fontSize: Math.round(54 * u),
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "-0.01em",
                opacity: titleIn,
                transform: `translateY(${(1 - titleIn) * 20 * u}px)`,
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
                transform: `translateY(${(1 - subtitleIn) * 12 * u}px)`,
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
