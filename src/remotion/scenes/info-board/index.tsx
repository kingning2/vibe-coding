import React from "react";
import {
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AnimatedBarChart } from "@/remotion/scenes/animated-bar-chart";
import { CountdownTimer } from "@/remotion/scenes/countdown-timer";
import { MetricTicker } from "@/remotion/scenes/metric-ticker";
import { DeviceMockup3D } from "@/remotion/scenes/device-mockup-3d";
import { OfflineMap } from "./offline-map";
import { DynamicGrid } from "@/remotion/primitives/dynamic-grid";
import { LightRays } from "@/remotion/primitives/light-rays";

type FeatureItem = string | { label: string; detail?: string };
type TimelineStep = string | { title: string; description?: string };
type Stat = {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label?: string;
  caption?: string;
  delta?: number;
  deltaSuffix?: string;
};

export type InfoBoardProps = {
  variant?: string;
  code?: string;
  chapterNo?: string;
  kicker?: string;
  headline?: string;
  subtitle?: string;
  points?: FeatureItem[];
  steps?: TimelineStep[];
  stat?: Stat;
  cta?: string;
  mediaSrc?: string | null;
  itemTimingsSec?: number[];
  barChart?: {
    data: { label: string; value: number }[];
    title?: string;
    subtitle?: string;
    highlightLabel?: string;
    suffix?: string;
  };
  metrics?: {
    label: string;
    value: number;
    suffix?: string;
    prefix?: string;
    delta?: string;
    trend?: number[];
    color?: string;
  }[];
  countdown?: {
    from: number;
    label?: string;
    zeroLabel?: string;
    urgentUnder?: number;
  };
  mapFlight?: {
    from: [number, number];
    to?: [number, number];
    fromLabel?: string;
    toLabel?: string;
    via?: { coord: [number, number]; label?: string }[];
    markers?: [number, number][];
  };
  durationFrames?: number;
  accentColor: string;
  chapterNoColor?: string;
  surfaceColor: string;
  backgroundColor: string;
  textColor: string;
  mutedColor: string;
  paperColor?: string;
};

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const FONT = '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';
const MONO = 'Consolas, "Courier New", monospace';

const EASE_OUT = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

function appear(frame: number, fps: number, delaySec: number, durSec = 0.4) {
  const start = Math.round(fps * delaySec);
  const end = start + Math.round(fps * durSec);
  return interpolate(frame, [Math.max(0, start), Math.max(1, end)], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
}

/**
 * Dark grid information screen. Layout variants:
 * chapter | cards | biglist | compare | flow | quote | stat | window | window-right
 * Numbered items reveal in order using `itemTimingsSec` (seconds from shot start).
 */
export const InfoBoard: React.FC<InfoBoardProps> = ({
  variant,
  code,
  chapterNo,
  kicker,
  headline,
  subtitle,
  points,
  steps,
  stat,
  cta,
  mediaSrc,
  itemTimingsSec,
  barChart,
  metrics,
  countdown,
  mapFlight,
  durationFrames,
  accentColor,
  chapterNoColor,
  surfaceColor,
  backgroundColor,
  textColor,
  mutedColor,
  paperColor = "#F3F1E8",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const u = width / 1920;
  const chapterTint = chapterNoColor ?? accentColor;
  const deviceUiOpacity =
    variant === "device" && durationFrames
      ? interpolate(
          frame,
          [Math.floor(durationFrames * 0.55), Math.floor(durationFrames * 0.86)],
          [1, 0],
          CLAMP,
        )
      : 1;

  const isChapter =
    variant === "chapter" ||
    (!mediaSrc && !points?.length && !steps?.length && !stat && Boolean(chapterNo));
  const isStat =
    variant === "stat" ||
    Boolean(stat && !mediaSrc && !points?.length && !steps?.length);
  const isWindow = Boolean(mediaSrc);
  const isQuote = variant === "quote" && !isWindow;
  const isCompare = (variant === "compare" || variant === "window-compare") && (points?.length ?? 0) === 2 && !isWindow;
  const isBigList = variant === "biglist" && Boolean(points?.length);
  const isFlow = (variant === "flow" || Boolean(steps?.length)) && !isWindow && Boolean(steps?.length);
  const windowRight = variant === "window-right";

  const reveal = (i: number, fallback: number) =>
    itemTimingsSec?.[i] ?? fallback;

  const gridStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    backgroundImage: `linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)`,
    backgroundSize: `${Math.round(96 * u)}px ${Math.round(96 * u)}px`,
    backgroundPosition: "center top",
  };

  const header = (delay = 0.05) => {
    const kIn = appear(frame, fps, delay);
    const hIn = appear(frame, fps, delay + 0.08, 0.45);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: Math.round(14 * u) }}>
        {kicker ? (
          <div
            style={{
              color: accentColor,
              fontFamily: MONO,
              fontSize: Math.round(26 * u),
              letterSpacing: "0.16em",
              fontWeight: 700,
              opacity: kIn,
              transform: `translateY(${(1 - kIn) * 14 * u}px)`,
            }}
          >
            {kicker}
          </div>
        ) : null}
        {headline ? (
          <div
            style={{
              color: textColor,
              fontSize: Math.round(64 * u),
              fontWeight: 800,
              lineHeight: 1.14,
              letterSpacing: "-0.01em",
              opacity: hIn,
              transform: `translateY(${(1 - hIn) * 22 * u}px)`,
            }}
          >
            {headline}
          </div>
        ) : null}
        {subtitle ? (
          <div
            style={{
              color: mutedColor,
              fontSize: Math.round(28 * u),
              lineHeight: 1.4,
              opacity: appear(frame, fps, delay + 0.3),
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    );
  };

  const codeEl = code ? (
    <div
      style={{
        position: "absolute",
        top: Math.round(36 * u),
        right: Math.round(66 * u),
        fontFamily: MONO,
        fontSize: Math.round(21 * u),
        letterSpacing: "0.18em",
        color: mutedColor,
        opacity: 0.75 * (variant === "device" ? deviceUiOpacity : 1),
      }}
    >
      {code}
    </div>
  ) : null;

  const gridLayer = (
    <div style={{ position: "absolute", inset: 0 }}>
      <DynamicGrid
        backgroundColor={backgroundColor}
        lineColor="rgba(255,255,255,0.055)"
        sweepColor={`${accentColor}30`}
        spacing={Math.round(96 * u)}
        speed={0.45}
      />
    </div>
  );
  const raysLayer = (
    <div style={{ position: "absolute", inset: 0 }}>
      <LightRays
        backgroundColor={backgroundColor}
        color={accentColor}
        rayCount={9}
        spread={46}
        angle={22}
        originX={78}
        originY={-14}
        intensity={0.26}
        speed={0.5}
        blur={18}
        bloom={34}
      />
    </div>
  );

  if ((variant === "map-flight" || variant === "map-markers") && mapFlight) {
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        <OfflineMap
          mode={variant === "map-markers" ? "markers" : "flight"}
          from={mapFlight.from}
          to={mapFlight.to}
          via={mapFlight.via}
          fromLabel={mapFlight.fromLabel}
          toLabel={mapFlight.toLabel}
          markers={mapFlight.markers}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          surfaceColor={surfaceColor}
          textColor={textColor}
          mutedColor={mutedColor}
        />
        <div style={{ position: "absolute", left: Math.round(72 * u), top: Math.round(44 * u), pointerEvents: "none", zIndex: 5 }}>
          {kicker ? (
            <div style={{ color: accentColor, fontFamily: MONO, fontSize: Math.round(24 * u), letterSpacing: "0.16em", fontWeight: 700, marginBottom: Math.round(8 * u) }}>
              {kicker}
            </div>
          ) : null}
          {headline ? (
            <div style={{ color: textColor, fontSize: Math.round(50 * u), fontWeight: 800, lineHeight: 1.15, textShadow: "0 4px 24px rgba(0,0,0,0.85)" }}>
              {headline}
            </div>
          ) : null}
        </div>
        {codeEl}
      </div>
    );
  }

  if (variant === "bars" && barChart?.data?.length) {
    const fmt = barChart.suffix
      ? (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)}${barChart.suffix}`
      : undefined;
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        <AnimatedBarChart
          data={barChart.data}
          title={barChart.title ?? headline}
          subtitle={barChart.subtitle ?? subtitle}
          highlightLabel={barChart.highlightLabel}
          valueFormatter={fmt}
          barColor={surfaceColor}
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          maxBars={4}
          showAxis
        />
        {codeEl}
      </div>
    );
  }

  if (variant === "metrics" && metrics?.length) {
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        <MetricTicker
          metrics={metrics}
          title={headline}
          eyebrow={kicker}
          backgroundColor={backgroundColor}
          accentColor={accentColor}
          maxCards={4}
        />
        {codeEl}
      </div>
    );
  }

  if (variant === "countdown" && countdown) {
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        <CountdownTimer
          from={countdown.from}
          variant="ring"
          label={countdown.label ?? kicker ?? headline}
          zeroLabel={countdown.zeroLabel}
          accentColor={accentColor}
          urgentColor="#E5484D"
          urgentUnder={countdown.urgentUnder ?? 10}
          theme="dark"
          startDelaySeconds={0.2}
        />
        {codeEl}
      </div>
    );
  }

  if (variant === "device" && mediaSrc) {
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        <DeviceMockup3D src={mediaSrc} durationFrames={durationFrames} screenAspect={16 / 9} accentColor={accentColor} />
        <div style={{ position: "absolute", left: Math.round(72 * u), top: Math.round(46 * u), maxWidth: Math.round(1100 * u), pointerEvents: "none", zIndex: 5, opacity: deviceUiOpacity }}>
          {kicker ? (
            <div style={{ color: accentColor, fontFamily: MONO, fontSize: Math.round(24 * u), letterSpacing: "0.16em", fontWeight: 700, marginBottom: Math.round(10 * u) }}>
              {kicker}
            </div>
          ) : null}
          {headline ? (
            <div style={{ color: textColor, fontSize: Math.round(50 * u), fontWeight: 800, lineHeight: 1.15, textShadow: "0 4px 24px rgba(0,0,0,0.85)" }}>
              {headline}
            </div>
          ) : null}
        </div>
        {codeEl}
      </div>
    );
  }

  if (isChapter) {
    const noIn = spring({
      frame: frame - Math.round(fps * 0.08),
      fps,
      config: { damping: 200, stiffness: 120, mass: 0.9 },
    });
    const titleIn = appear(frame, fps, 0.28, 0.5);
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        {raysLayer}
        {gridLayer}
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 55% 50% at 50% 45%, ${accentColor}14, transparent 70%)` }} />
        {codeEl}
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingBottom: Math.round(60 * u), textAlign: "center" }}>
          {kicker ? (
            <div style={{ color: accentColor, fontFamily: MONO, fontSize: Math.round(26 * u), letterSpacing: "0.3em", fontWeight: 700, marginBottom: Math.round(22 * u), opacity: appear(frame, fps, 0.04) }}>
              {kicker}
            </div>
          ) : null}
          {chapterNo ? (
            <div
              style={{
                color: chapterTint,
                fontSize: Math.round(360 * u),
                fontWeight: 900,
                lineHeight: 0.82,
                letterSpacing: "-0.04em",
                opacity: Math.min(1, noIn * 1.2),
                transform: `translateY(${(1 - noIn) * 40 * u}px) scale(${0.92 + noIn * 0.08})`,
                textShadow: `0 0 ${Math.round(60 * u)}px ${chapterTint}33`,
              }}
            >
              {chapterNo}
            </div>
          ) : null}
          {headline ? (
            <div style={{ color: textColor, fontSize: Math.round(84 * u), fontWeight: 800, lineHeight: 1.12, marginTop: Math.round(26 * u), opacity: titleIn, transform: `translateY(${(1 - titleIn) * 26 * u}px)` }}>
              {headline}
            </div>
          ) : null}
          {subtitle ? (
            <div style={{ color: mutedColor, fontSize: Math.round(30 * u), marginTop: Math.round(18 * u), opacity: appear(frame, fps, 0.45) }}>
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (isStat && stat) {
    const countIn = appear(frame, fps, 0.12, 0.9);
    const counted = stat.value * countIn;
    const decimals = stat.decimals ?? (Number.isInteger(stat.value) ? 0 : 1);
    const shown = counted.toFixed(decimals);
    const label = stat.label ?? headline;
    const caption = stat.caption ?? subtitle;
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        {raysLayer}
        {gridLayer}
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 52% 48% at 50% 42%, ${accentColor}18, transparent 70%)` }} />
        {codeEl}
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingBottom: Math.round(60 * u), textAlign: "center" }}>
          {kicker ? (
            <div style={{ color: accentColor, fontFamily: MONO, fontSize: Math.round(26 * u), letterSpacing: "0.18em", fontWeight: 700, marginBottom: Math.round(26 * u), opacity: appear(frame, fps, 0.02) }}>
              {kicker}
            </div>
          ) : null}
          <div
            style={{
              color: textColor,
              fontSize: Math.round(190 * u),
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: "-0.03em",
              opacity: appear(frame, fps, 0.06),
              transform: `scale(${0.94 + 0.06 * appear(frame, fps, 0.06, 0.6)})`,
            }}
          >
            {stat.prefix ? <span style={{ fontSize: "0.55em" }}>{stat.prefix}</span> : null}
            {shown}
            {stat.suffix ? (
              <span style={{ color: accentColor, fontSize: "0.52em", marginLeft: Math.round(10 * u) }}>{stat.suffix}</span>
            ) : null}
          </div>
          {label ? (
            <div style={{ color: textColor, fontSize: Math.round(42 * u), fontWeight: 700, marginTop: Math.round(24 * u), opacity: appear(frame, fps, 0.35) }}>
              {label}
            </div>
          ) : null}
          {caption ? (
            <div style={{ color: mutedColor, fontSize: Math.round(28 * u), marginTop: Math.round(12 * u), opacity: appear(frame, fps, 0.5) }}>
              {caption}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (isQuote) {
    const qIn = appear(frame, fps, 0.1, 0.5);
    const first = points?.[0];
    const firstLabel = typeof first === "string" ? first : first?.label;
    return (
      <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
        {raysLayer}
        {gridLayer}
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 60% at 50% 45%, ${accentColor}16, transparent 70%)` }} />
        {codeEl}
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: `0 ${Math.round(160 * u)}px ${Math.round(70 * u)}px`, textAlign: "center" }}>
          {kicker ? (
            <div style={{ color: accentColor, fontFamily: MONO, fontSize: Math.round(26 * u), letterSpacing: "0.18em", fontWeight: 700, marginBottom: Math.round(30 * u), opacity: appear(frame, fps, 0.04) }}>
              {kicker}
            </div>
          ) : null}
          <div style={{ color: textColor, fontSize: Math.round(92 * u), fontWeight: 800, lineHeight: 1.2, letterSpacing: "-0.01em", opacity: qIn, transform: `translateY(${(1 - qIn) * 26 * u}px)` }}>
            {headline ?? firstLabel}
          </div>
          <div style={{ width: Math.round(160 * u), height: Math.round(8 * u), borderRadius: Math.round(6 * u), background: accentColor, marginTop: Math.round(34 * u), opacity: qIn, transform: `scaleX(${qIn})` }} />
          {subtitle ?? (points && points.length > 1 ? undefined : firstLabel) ? (
            <div style={{ color: mutedColor, fontSize: Math.round(34 * u), marginTop: Math.round(30 * u), opacity: appear(frame, fps, 0.35) }}>
              {subtitle ?? (points && points.length > 1 ? undefined : firstLabel)}
            </div>
          ) : null}
          {cta ? (
            <div style={{ marginTop: Math.round(34 * u), background: accentColor, color: backgroundColor, fontSize: Math.round(32 * u), fontWeight: 800, padding: `${Math.round(14 * u)}px ${Math.round(32 * u)}px`, borderRadius: Math.round(16 * u), opacity: appear(frame, fps, 0.5) }}>
              {cta}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // window / cards / compare / biglist / flow
  const hasCards = Boolean(points?.length);
  const hasSteps = Boolean(steps?.length);
  const windowOnLeft = isWindow && hasCards && !windowRight;

  const windowCard = isWindow ? (
    <div
      style={{
        flex: windowOnLeft || windowRight ? 1.55 : 1,
        borderRadius: Math.round(24 * u),
        overflow: "hidden",
        border: `2px solid ${accentColor}66`,
        background: surfaceColor,
        display: "flex",
        flexDirection: "column",
        opacity: appear(frame, fps, 0.18, 0.5),
        transform: `scale(${0.97 + 0.03 * appear(frame, fps, 0.18, 0.6)})`,
        boxShadow: `0 ${Math.round(20 * u)}px ${Math.round(50 * u)}px rgba(0,0,0,0.45)`,
      }}
    >
      <div
        style={{
          height: Math.round(46 * u),
          display: "flex",
          alignItems: "center",
          gap: Math.round(10 * u),
          padding: `0 ${Math.round(20 * u)}px`,
          background: "rgba(255,255,255,0.04)",
          borderBottom: `1px solid rgba(255,255,255,0.07)`,
        }}
      >
        {[accentColor, "#F2F4F7", mutedColor].map((c, i) => (
          <div key={i} style={{ width: Math.round(12 * u), height: Math.round(12 * u), borderRadius: "50%", background: c, opacity: 0.8 }} />
        ))}
        <div style={{ marginLeft: Math.round(10 * u), color: mutedColor, fontSize: Math.round(19 * u), fontFamily: MONO, letterSpacing: "0.08em" }}>
          {kicker ?? "CASE FILE"}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        <Img src={mediaSrc as string} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    </div>
  ) : null;

  const sideCards = isWindow && hasCards ? (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: Math.round(18 * u) }}>
      {points!.map((p, i) => {
        const item = typeof p === "string" ? { label: p } : p;
        const a = appear(frame, fps, reveal(i, 0.35 + i * 0.55), 0.42);
        return (
          <div
            key={`${item.label}-${i}`}
            style={{
              background: surfaceColor,
              border: `1px solid ${accentColor}33`,
              borderRadius: Math.round(18 * u),
              padding: `${Math.round(22 * u)}px ${Math.round(26 * u)}px`,
              opacity: a,
              transform: `translateY(${(1 - a) * 18 * u}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: Math.round(14 * u) }}>
              <span style={{ fontFamily: MONO, fontSize: Math.round(20 * u), color: accentColor, fontWeight: 700 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ color: textColor, fontSize: Math.round(32 * u), fontWeight: 700, lineHeight: 1.3 }}>
                {item.label}
              </span>
            </div>
            {item.detail ? (
              <div style={{ color: mutedColor, fontSize: Math.round(23 * u), marginTop: Math.round(8 * u), lineHeight: 1.35, paddingLeft: Math.round(36 * u) }}>
                {item.detail}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  ) : null;

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: backgroundColor, fontFamily: FONT }}>
      {gridLayer}
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 55% at 24% 20%, ${accentColor}12, transparent 70%)` }} />
      {codeEl}

      <div
        style={{
          position: "absolute",
          left: Math.round(96 * u),
          right: Math.round(96 * u),
          top: Math.round(72 * u),
          bottom: Math.round(150 * u),
          display: "flex",
          flexDirection: "column",
          gap: Math.round(26 * u),
        }}
      >
        {header()}

        {isWindow ? (
          <div style={{ flex: 1, display: "flex", gap: Math.round(28 * u), alignItems: "stretch", minHeight: 0 }}>
            {windowRight ? (
              <>
                {sideCards}
                {windowCard}
              </>
            ) : (
              <>
                {windowCard}
                {sideCards}
              </>
            )}
          </div>
        ) : null}

        {!isWindow && isCompare && points?.length === 2 ? (
          <div style={{ flex: 1, display: "flex", alignItems: "stretch", gap: Math.round(28 * u), minHeight: 0 }}>
            {points.map((p, i) => {
              const item = typeof p === "string" ? { label: p } : p;
              const a = appear(frame, fps, reveal(i, 0.25 + i * 1.4), 0.45);
              return (
                <React.Fragment key={`${item.label}-${i}`}>
                  {i === 1 ? (
                    <div style={{ display: "flex", alignItems: "center", color: accentColor, fontSize: Math.round(64 * u), fontWeight: 900, opacity: appear(frame, fps, reveal(1, 1.65) - 0.15, 0.35) }}>
                      →
                    </div>
                  ) : null}
                  <div
                    style={{
                      flex: 1,
                      background: surfaceColor,
                      border: `1px solid ${accentColor}44`,
                      borderRadius: Math.round(26 * u),
                      padding: `${Math.round(40 * u)}px ${Math.round(44 * u)}px`,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                      gap: Math.round(16 * u),
                      opacity: a,
                      transform: `translateX(${(1 - a) * (i === 0 ? -40 : 40) * u}px)`,
                    }}
                  >
                    <div style={{ fontFamily: MONO, fontSize: Math.round(24 * u), color: accentColor, fontWeight: 700, letterSpacing: "0.1em" }}>
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div style={{ color: textColor, fontSize: Math.round(54 * u), fontWeight: 800, lineHeight: 1.22 }}>
                      {item.label}
                    </div>
                    {item.detail ? (
                      <div style={{ color: mutedColor, fontSize: Math.round(28 * u), lineHeight: 1.4 }}>
                        {item.detail}
                      </div>
                    ) : null}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : null}

        {!isWindow && isBigList && points?.length ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 0 }}>
            {points.map((p, i) => {
              const item = typeof p === "string" ? { label: p } : p;
              const a = appear(frame, fps, reveal(i, 0.3 + i * 0.7), 0.42);
              const num = String(i + 1).padStart(2, "0");
              return (
                <div
                  key={`${item.label}-${i}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: Math.round(34 * u),
                    padding: `${Math.round(22 * u)}px 0`,
                    borderBottom: `1px solid rgba(255,255,255,0.10)`,
                    opacity: a,
                    transform: `translateX(${(1 - a) * 44 * u}px)`,
                  }}
                >
                  <div
                    style={{
                      color: accentColor,
                      fontFamily: MONO,
                      fontSize: Math.round(84 * u),
                      fontWeight: 800,
                      lineHeight: 1,
                      minWidth: Math.round(126 * u),
                    }}
                  >
                    {num}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: textColor, fontSize: Math.round(54 * u), fontWeight: 800, lineHeight: 1.2 }}>
                      {item.label}
                    </div>
                    {item.detail ? (
                      <div style={{ color: mutedColor, fontSize: Math.round(28 * u), marginTop: Math.round(8 * u), lineHeight: 1.35 }}>
                        {item.detail}
                      </div>
                    ) : null}
                  </div>
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: Math.round(150 * u),
                      fontWeight: 900,
                      lineHeight: 0.9,
                      letterSpacing: "-0.04em",
                      color: `${accentColor}22`,
                      textShadow: `0 0 ${Math.round(30 * u)}px ${accentColor}18`,
                      userSelect: "none",
                    }}
                  >
                    {num}
                  </div>
                  <div
                    style={{
                      width: Math.round(10 * u),
                      height: Math.round(54 * u),
                      borderRadius: Math.round(6 * u),
                      background: accentColor,
                      opacity: 0.85,
                      flexShrink: 0,
                    }}
                  />
                </div>
              );
            })}
          </div>
        ) : null}

        {!isWindow && !isCompare && !isBigList && !isFlow && hasCards ? (
          <div
            style={{
              flex: 1,
              display: "grid",
              gridTemplateColumns: points!.length >= 3 ? "1fr 1fr" : "1fr",
              gap: Math.round(22 * u),
              alignContent: "center",
              minHeight: 0,
            }}
          >
            {points!.map((p, i) => {
              const item = typeof p === "string" ? { label: p } : p;
              const a = appear(frame, fps, reveal(i, 0.3 + i * 0.65), 0.42);
              return (
                <div
                  key={`${item.label}-${i}`}
                  style={{
                    background: surfaceColor,
                    border: `1px solid ${accentColor}33`,
                    borderRadius: Math.round(22 * u),
                    padding: `${Math.round(28 * u)}px ${Math.round(32 * u)}px`,
                    display: "flex",
                    gap: Math.round(20 * u),
                    alignItems: "flex-start",
                    opacity: a,
                    transform: `translateY(${(1 - a) * 20 * u}px)`,
                  }}
                >
                  <div style={{ fontFamily: MONO, fontSize: Math.round(24 * u), color: accentColor, fontWeight: 700, letterSpacing: "0.08em", paddingTop: Math.round(4 * u), minWidth: Math.round(42 * u) }}>
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: textColor, fontSize: Math.round(38 * u), fontWeight: 700, lineHeight: 1.28 }}>{item.label}</div>
                    {item.detail ? (
                      <div style={{ color: mutedColor, fontSize: Math.round(25 * u), marginTop: Math.round(8 * u), lineHeight: 1.4 }}>{item.detail}</div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {!isWindow && isFlow && hasSteps ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 0 }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: Math.round(16 * u), position: "relative", padding: `0 ${Math.round(10 * u)}px` }}>
              {steps!.map((s, i) => {
                const item = typeof s === "string" ? { title: s } : s;
                const at = reveal(i, 0.35 + i * 0.7);
                const a = appear(frame, fps, at, 0.42);
                return (
                  <React.Fragment key={`${item.title}-${i}`}>
                    {i > 0 ? (
                      <div style={{ flex: 1, display: "flex", alignItems: "center", alignSelf: "flex-start", marginTop: Math.round(40 * u), minWidth: Math.round(24 * u) }}>
                        <div style={{ height: Math.round(4 * u), width: "100%", borderRadius: Math.round(3 * u), background: `${accentColor}55`, transformOrigin: "left center", transform: `scaleX(${a})` }} />
                      </div>
                    ) : null}
                    <div style={{ width: `${Math.max(18, 100 / steps!.length - 4)}%`, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * 22 * u}px)` }}>
                      <div
                        style={{
                          width: Math.round(80 * u),
                          height: Math.round(80 * u),
                          borderRadius: "50%",
                          background: accentColor,
                          color: backgroundColor,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontFamily: MONO,
                          fontSize: Math.round(36 * u),
                          fontWeight: 800,
                          boxShadow: `0 0 ${Math.round(30 * u)}px ${accentColor}44`,
                        }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </div>
                      <div style={{ color: textColor, fontSize: Math.round(38 * u), fontWeight: 800, marginTop: Math.round(20 * u), lineHeight: 1.25 }}>
                        {item.title}
                      </div>
                      {item.description ? (
                        <div style={{ color: mutedColor, fontSize: Math.round(25 * u), marginTop: Math.round(10 * u), lineHeight: 1.4 }}>
                          {item.description}
                        </div>
                      ) : null}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ) : null}

        {cta ? (
          <div style={{ alignSelf: "flex-start", background: accentColor, color: backgroundColor, fontSize: Math.round(34 * u), fontWeight: 800, padding: `${Math.round(16 * u)}px ${Math.round(34 * u)}px`, borderRadius: Math.round(16 * u), opacity: appear(frame, fps, 0.4) }}>
            {cta}
          </div>
        ) : null}
      </div>
    </div>
  );
};
