import React, { useMemo } from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import worldRingsRaw from "@/remotion/data/world-110m.json";

type LngLat = [number, number];

export type OfflineMapProps = {
  mode: "flight" | "markers";
  from: LngLat;
  to?: LngLat;
  via?: { coord: LngLat; label?: string }[];
  fromLabel?: string;
  toLabel?: string;
  markers?: LngLat[];
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
};

const MAP_W = 3600;
const MAP_H = 1800;
const FONT = '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.inOut(Easing.cubic);
const smooth = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};

const project = ([lon, lat]: LngLat): [number, number] => [
  (lon + 180) * 10,
  (90 - lat) * 10,
];

let cachedWorldPath: string | null = null;
function worldPath(): string {
  if (cachedWorldPath) return cachedWorldPath;
  const rings = worldRingsRaw as unknown as number[][][];
  cachedWorldPath = rings
    .map((ring) =>
      ring
        .map(([lon, lat], i) => {
          const [x, y] = project([lon, lat]);
          return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(" "),
    )
    .join(" ");
  return cachedWorldPath;
}

const GRID_LINES: { x1: number; y1: number; x2: number; y2: number }[] = [];
for (let lon = -180; lon <= 180; lon += 30) {
  GRID_LINES.push({ x1: (lon + 180) * 10, y1: 0, x2: (lon + 180) * 10, y2: MAP_H });
}
for (let lat = -60; lat <= 75; lat += 30) {
  GRID_LINES.push({ x1: 0, y1: (90 - lat) * 10, x2: MAP_W, y2: (90 - lat) * 10 });
}

function buildLegPoints(a: LngLat, b: LngLat, steps = 36): [number, number][] {
  const p0 = project(a);
  const p2 = project(b);
  const mx = (p0[0] + p2[0]) / 2;
  const my = (p0[1] + p2[1]) / 2;
  const dx = p2[0] - p0[0];
  const dy = p2[1] - p0[1];
  const len = Math.hypot(dx, dy) || 1;
  // bow the route upward so it reads as an arc rather than a ruler line
  const p1: [number, number] = [mx - (dy / len) * len * 0.12, my + (dx / len) * len * 0.12];
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  return out;
}

function buildRoute(points: LngLat[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const leg = buildLegPoints(points[i], points[i + 1]);
    if (i > 0) leg.shift();
    out.push(...leg);
  }
  return out;
}

function sliceByFraction(route: [number, number][], fraction: number): [number, number][] {
  if (fraction <= 0) return [];
  if (fraction >= 1) return route;
  const exact = fraction * (route.length - 1);
  const idx = Math.floor(exact);
  const frac = exact - idx;
  const out = route.slice(0, idx + 1);
  if (idx < route.length - 1) {
    const a = route[idx];
    const b = route[idx + 1];
    out.push([a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac]);
  }
  return out;
}

const toPath = (pts: [number, number][]) =>
  pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/**
 * Deterministic offline map-flight / marker-network animation (no network
 * tiles): dark world outline, camera zoom-out/in over an amber route arc, or
 * a hub-and-dots network for multi-country money flows.
 */
export const OfflineMap: React.FC<OfflineMapProps> = ({
  mode,
  from,
  to,
  via,
  fromLabel,
  toLabel,
  markers,
  accentColor,
  backgroundColor,
  surfaceColor,
  textColor,
  mutedColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const u = width / 1920;
  const path = useMemo(() => worldPath(), []);

  const isMarkers = mode === "markers";

  const flightPoints: LngLat[] = useMemo(() => {
    if (isMarkers) return [from];
    const list: LngLat[] = [from];
    for (const v of via ?? []) list.push(v.coord);
    if (to) list.push(to);
    return list;
  }, [from, to, via, isMarkers]);

  const route = useMemo(() => buildRoute(flightPoints), [flightPoints]);

  const markerPts = (markers ?? []).map((m) => project(m));
  const hubPt = project(from);

  // ---- camera ----
  const p = interpolate(frame, [0, 128], [0, 1], { ...CLAMP, easing: ease });
  let span: number;
  let camX: number;
  let camY: number;

  if (isMarkers) {
    const pts = [hubPt, ...markerPts];
    const xs = pts.map((pt) => pt[0]);
    const ys = pts.map((pt) => pt[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const aspect = height / width;
    const needW = (maxX - minX) / 10 + 28;
    const needH = ((maxY - minY) / 10 + 22) / aspect;
    const fitSpan = Math.min(360, Math.max(46, needW, needH));
    const startSpan = Math.min(360, fitSpan * 1.38);
    span = interpolate(p, [0, 1], [startSpan, fitSpan], CLAMP);
    camX = (minX + maxX) / 2;
    camY = (minY + maxY) / 2;
  } else {
    const a = project(from);
    const b = project(to ?? from);
    const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const dist = Math.hypot(a[0] - b[0], a[1] - b[1]) / 10;
    const startSpan = 34;
    const midSpan = Math.max(46, Math.min(168, dist * 2.4 + 24));
    const endSpan = 34;
    if (p < 0.5) {
      const k = smooth(p / 0.5);
      span = startSpan + (midSpan - startSpan) * k;
      camX = a[0] + (mid[0] - a[0]) * k;
      camY = a[1] + (mid[1] - a[1]) * k;
    } else {
      const k = smooth((p - 0.5) / 0.5);
      span = midSpan + (endSpan - midSpan) * k;
      camX = mid[0] + (b[0] - mid[0]) * k;
      camY = mid[1] + (b[1] - mid[1]) * k;
    }
  }

  const vbW = Math.max(360, span * 10);
  const vbH = vbW * (height / width);
  const vbX = Math.max(0, Math.min(Math.max(0, MAP_W - vbW), camX - vbW / 2));
  const vbY = Math.max(0, Math.min(Math.max(0, MAP_H - vbH), camY - vbH / 2));

  const toPct = (pt: [number, number]) => ({
    left: `${((pt[0] - vbX) / vbW) * 100}%`,
    top: `${((pt[1] - vbY) / vbH) * 100}%`,
  });

  // ---- route drawing ----
  const routeProgress = isMarkers ? 1 : interpolate(p, [0.14, 0.86], [0, 1], CLAMP);
  const drawn = sliceByFraction(route, routeProgress);
  const head = drawn.length ? drawn[drawn.length - 1] : route[0];

  // waypoint reveal fractions along the whole route
  const routeCum: number[] = [];
  {
    const total = route.length - 1;
    const perLeg = total / Math.max(1, flightPoints.length - 1);
    for (let i = 0; i < flightPoints.length; i += 1) routeCum.push((i * perLeg) / Math.max(1, total));
  }
  const waypointReveal = (i: number) => {
    if (isMarkers) return 1;
    const threshold = routeCum[i] ?? 0;
    return interpolate(routeProgress, [Math.max(0, threshold - 0.04), Math.min(1, threshold + 0.04)], [0, 1], CLAMP);
  };

  const labels: { text?: string; pt: LngLat; reveal: number; hi?: boolean }[] = isMarkers
    ? []
    : flightPoints.map((pt, i) => ({
        text:
          i === 0
            ? fromLabel
            : i === flightPoints.length - 1
              ? toLabel
              : via?.[i - 1]?.label,
        pt,
        reveal: waypointReveal(i),
        hi: i === 0 || i === flightPoints.length - 1,
      }));

  const revealMarkers = isMarkers
    ? interpolate(frame, [8, 105], [0, markerPts.length], CLAMP)
    : 0;

  const dotR = vbW * 0.012;
  const strokeR = Math.max(1, vbW * 0.0055);

  return (
    <div style={{ position: "absolute", inset: 0, background: backgroundColor, overflow: "hidden", fontFamily: FONT }}>
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0 }}
      >
        <rect x={0} y={0} width={MAP_W} height={MAP_H} fill={backgroundColor} />
        {GRID_LINES.map((l, i) => (
          <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="rgba(255,255,255,0.045)" strokeWidth={Math.max(0.5, vbW * 0.0005)} />
        ))}
        <path d={path} fill={surfaceColor} fillOpacity={0.92} stroke={accentColor} strokeOpacity={0.28} strokeWidth={Math.max(0.6, vbW * 0.0007)} />

        {isMarkers ? (
          <>
            {markerPts.map((pt, i) => {
              const vis = Math.max(0, Math.min(1, revealMarkers - i));
              if (vis <= 0) return null;
              return (
                <line
                  key={`l-${i}`}
                  x1={hubPt[0]}
                  y1={hubPt[1]}
                  x2={pt[0]}
                  y2={pt[1]}
                  stroke={accentColor}
                  strokeOpacity={0.16 * vis}
                  strokeWidth={Math.max(1, vbW * 0.0012)}
                />
              );
            })}
            {markerPts.map((pt, i) => {
              const vis = Math.max(0, Math.min(1, revealMarkers - i));
              if (vis <= 0) return null;
              return (
                <g key={`m-${i}`} opacity={vis}>
                  <circle cx={pt[0]} cy={pt[1]} r={dotR * (2.6 - 1.2 * vis)} fill="#E5484D" fillOpacity={0.18} />
                  <circle cx={pt[0]} cy={pt[1]} r={dotR} fill="#E5484D" />
                </g>
              );
            })}
            <circle cx={hubPt[0]} cy={hubPt[1]} r={dotR * 3.4} fill={accentColor} fillOpacity={0.18} />
            <circle cx={hubPt[0]} cy={hubPt[1]} r={dotR * 1.3} fill={accentColor} />
          </>
        ) : (
          <>
            {drawn.length > 1 ? (
              <>
                <path d={toPath(drawn)} fill="none" stroke={accentColor} strokeOpacity={0.25} strokeWidth={strokeR * 2.6} strokeLinecap="round" />
                <path d={toPath(drawn)} fill="none" stroke={accentColor} strokeWidth={strokeR} strokeLinecap="round" />
              </>
            ) : null}
            {flightPoints.map((pt, i) => {
              const rev = waypointReveal(i);
              const [x, y] = project(pt);
              return (
                <g key={i} opacity={rev}>
                  <circle cx={x} cy={y} r={dotR * 3.2} fill={accentColor} fillOpacity={0.16} />
                  <circle cx={x} cy={y} r={dotR} fill={accentColor} />
                </g>
              );
            })}
            {drawn.length > 0 ? (
              <g>
                <circle cx={head[0]} cy={head[1]} r={dotR * 3.6} fill={accentColor} fillOpacity={0.22} />
                <circle cx={head[0]} cy={head[1]} r={dotR * 1.35} fill="#FFFFFF" stroke={accentColor} strokeWidth={strokeR * 0.5} />
              </g>
            ) : null}
          </>
        )}
      </svg>

      {/* labels pinned to their map points */}
      {labels.map((l, i) =>
        l.text && l.reveal > 0.01 ? (
          <div
            key={i}
            style={{
              position: "absolute",
              ...toPct(project(l.pt)),
              transform: `translate(-50%, -${l.hi ? 165 : 150}%) scale(${0.9 + 0.1 * l.reveal})`,
              opacity: l.reveal,
              padding: `${Math.round(8 * u)}px ${Math.round(18 * u)}px`,
              borderRadius: Math.round(12 * u),
              background: "rgba(11,15,20,0.86)",
              border: `1px solid ${accentColor}88`,
              color: textColor,
              fontSize: Math.round(26 * u),
              fontWeight: 700,
              whiteSpace: "nowrap",
              boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
            }}
          >
            {l.text}
          </div>
        ) : null,
      )}

      {isMarkers ? (
        <div
          style={{
            position: "absolute",
            right: Math.round(72 * u),
            bottom: Math.round(160 * u),
            color: mutedColor,
            fontSize: Math.round(22 * u),
            letterSpacing: "0.08em",
            fontFamily: 'Consolas, "Courier New", monospace',
          }}
        >
          {Math.min(markerPts.length, Math.floor(revealMarkers))} / {markerPts.length} 个资金节点
        </div>
      ) : null}
    </div>
  );
};
