import { z } from "zod";

export const LAYERS = ["hook", "setup", "body", "outro"] as const;
export const layerSchema = z.enum(LAYERS);
export type Layer = z.infer<typeof layerSchema>;

export const MANIFEST_SCENES = [
  "hook-card",
  "auto-fit-title",
  "feature-list",
  "timeline-steps",
  "stat-card",
  "end-card",
  "media-card",
  "talk-stage",
  "anime-panel",
  "info-board",
  "screen-recording",
] as const;
export const sceneSchema = z.enum(MANIFEST_SCENES);
export type SceneName = z.infer<typeof sceneSchema>;

export const CHARACTER_POSITIONS = [
  "bottom-left",
  "bottom-right",
  "center",
] as const;
export const characterPositionSchema = z.enum(CHARACTER_POSITIONS);
export type CharacterPosition = z.infer<typeof characterPositionSchema>;

export const canvasSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const featureItemSchema = z.union([
  z.string().min(1),
  z.object({
    label: z.string().min(1),
    detail: z.string().min(1).optional(),
  }),
]);

export const timelineStepSchema = z.union([
  z.string().min(1),
  z.object({
    title: z.string().min(1),
    description: z.string().min(1).optional(),
  }),
]);

export const statSchema = z.object({
  value: z.number(),
  max: z.number().positive().optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  decimals: z.number().int().min(0).optional(),
  label: z.string().optional(),
  caption: z.string().optional(),
  delta: z.number().optional(),
  deltaSuffix: z.string().optional(),
});

export const barChartSchema = z
  .object({
    data: z
      .array(z.object({ label: z.string().min(1), value: z.number() }))
      .min(1),
    title: z.string().optional(),
    subtitle: z.string().optional(),
    highlightLabel: z.string().optional(),
    suffix: z.string().optional(),
  })
  .passthrough();

export const metricsSchema = z
  .array(
    z
      .object({
        label: z.string().min(1),
        value: z.number(),
        suffix: z.string().optional(),
        prefix: z.string().optional(),
        delta: z.string().optional(),
        trend: z.array(z.number()).optional(),
        color: z.string().optional(),
      })
      .passthrough(),
  )
  .min(1);

export const mapFlightSchema = z
  .object({
    from: z.tuple([z.number(), z.number()]),
    to: z.tuple([z.number(), z.number()]).optional(),
    fromLabel: z.string().optional(),
    toLabel: z.string().optional(),
    via: z
      .array(
        z.object({
          coord: z.tuple([z.number(), z.number()]),
          label: z.string().optional(),
        }),
      )
      .optional(),
    markers: z.array(z.tuple([z.number(), z.number()])).optional(),
  })
  .passthrough();

export const countdownSchema = z
  .object({
    from: z.number().positive(),
    label: z.string().optional(),
    zeroLabel: z.string().optional(),
    urgentUnder: z.number().optional(),
  })
  .passthrough();

export const emojisSchema = z
  .array(
    z
      .object({
        emoji: z.string().min(1),
        x: z.number(),
        y: z.number(),
        rotate: z.number().optional(),
        scale: z.number().optional(),
        atInFrames: z.number().int().min(0).optional(),
      })
      .passthrough(),
  )
  .min(1);

/**
 * Digital camera over a screen recording frame. `x`/`y` are the normalized
 * [0,1] source point kept at the centre of the canvas; `zoom` ≥ 1 magnifies
 * around it. `videoClip.camera.from` → `to` eases across the whole shot.
 */
export const recordingCameraSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    zoom: z.number().min(1),
  })
  .passthrough();
export type RecordingCamera = z.infer<typeof recordingCameraSchema>;

/**
 * A playback window into a (never physically cut) screen recording. Remotion
 * plays `[startSec, endSec)` of `src` across the shot's own duration: the
 * window is time-fitted to the shot (playbackRate = window ÷ shot length).
 */
export const videoClipSchema = z
  .object({
    src: z.string().min(1),
    startSec: z.number().min(0),
    endSec: z.number().positive(),
    camera: z
      .object({
        from: recordingCameraSchema,
        to: recordingCameraSchema.optional(),
      })
      .passthrough()
      .optional(),
    muted: z.boolean().optional(),
  })
  .passthrough()
  .refine((clip) => clip.endSec > clip.startSec, {
    message: "videoClip.endSec 必须大于 startSec",
  });
export type VideoClip = z.infer<typeof videoClipSchema>;

/** CSS `mix-blend-mode` choices for a baked effect overlay. */
export const FX_OVERLAY_BLEND_MODES = [
  "normal",
  "screen",
  "lighten",
  "soft-light",
  "overlay",
  "hard-light",
  "multiply",
] as const;
export type FxOverlayBlendMode = (typeof FX_OVERLAY_BLEND_MODES)[number];

/**
 * A baked effect clip (rendered by HyperFrames, e.g. a transparent WebM
 * light leak / grain / ray sweep) laid over one shot. The clip plays at 1×
 * from `inSec` for at most its own length (`durationSec`) minus the shot's
 * remaining time; it is the opposite of `videoClip` (which time-fits a
 * recording to the shot). `atSec` delays the overlay inside the shot.
 */
export const fxOverlaySchema = z
  .object({
    src: z.string().min(1),
    /** Seconds after the shot starts before the overlay begins playing. */
    atSec: z.number().min(0).optional(),
    /** In-point inside the baked clip (default 0). */
    inSec: z.number().min(0).optional(),
    /** Total baked clip length in seconds; the overlay unmounts at clip end. */
    durationSec: z.number().positive(),
    opacity: z.number().min(0).max(1).optional(),
    blendMode: z.enum(FX_OVERLAY_BLEND_MODES).optional(),
  })
  .passthrough()
  .refine((fx) => fx.durationSec > (fx.inSec ?? 0), {
    message: "overlay.durationSec 必须大于 inSec",
  });
export type FxOverlaySpec = z.infer<typeof fxOverlaySchema>;

export const sfxCueSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().optional(),
    category: z.string().optional(),
    description: z.string().optional(),
    trigger: z.string().optional(),
    atSec: z.number().min(0).optional(),
    atFrame: z.number().int().min(0).optional(),
    offsetSec: z.number().min(0).optional(),
    status: z.string().optional(),
  })
  .passthrough();
export type SfxCue = z.infer<typeof sfxCueSchema>;

/**
 * A sub-shot inside a page (section). Pages keep the four-layer skeleton
 * (`hook / setup / body ×4 / outro`); each page may split its time range into
 * one or more shots with their own component, on-screen text, media asset,
 * character position/pose and sfx. When a section has no `shots`, the whole
 * section renders as a single shot (legacy behavior).
 */
export const shotSchema = z
  .object({
    id: z.string().min(1),
    layer: layerSchema.optional(),
    stepTerm: z.string().min(1).optional(),
    startSec: z.number().min(0),
    endSec: z.number().positive(),
    text: z.string().default(""),
    narration: z.string().optional(),
    headline: z.string().min(1).optional(),
    kicker: z.string().min(1).optional(),
    subtitle: z.string().min(1).optional(),
    emphasis: z.string().min(1).optional(),
    points: z.array(featureItemSchema).min(1).optional(),
    steps: z.array(timelineStepSchema).min(2).optional(),
    stat: statSchema.optional(),
    cta: z.string().min(1).optional(),
    url: z.string().min(1).optional(),
    handles: z.array(z.string().min(1)).optional(),
    scene: sceneSchema.optional(),
    characterPosition: characterPositionSchema.optional(),
    characterPose: z.string().min(1).optional(),
    characterAsset: z.string().min(1).optional(),
    visual: z.string().default(""),
    visualAsset: z.string().min(1).optional(),
    /** Screen-recording playback window (scene `screen-recording`). */
    videoClip: videoClipSchema.optional(),
    /** Baked effect overlay (HyperFrames-rendered clip) laid over the shot. */
    overlay: fxOverlaySchema.optional(),
    sfx: z.array(sfxCueSchema).optional(),
    /** Legacy per-shot top-right code; new episodes set the global `manifest.code` instead. */
    code: z.string().min(1).optional(),
    /** Large chapter number for info-board chapter variants, e.g. "01". */
    chapterNo: z.string().min(1).optional(),
    /** info-board layout: chapter | cards | biglist | compare | flow | quote | stat | window | window-right (default cards). */
    variant: z.string().min(1).optional(),
    /** Relative seconds (from shot start) at which each numbered card/step should appear. */
    itemTimingsSec: z.array(z.number().min(0)).optional(),
    barChart: barChartSchema.optional(),
    metrics: metricsSchema.optional(),
    countdown: countdownSchema.optional(),
    mapFlight: mapFlightSchema.optional(),
    emojis: emojisSchema.optional(),
  })
  .passthrough();
export type ManifestShot = z.infer<typeof shotSchema>;

export const sectionSchema = z
  .object({
    id: z.string().min(1),
    layer: layerSchema,
    stepTerm: z.string().min(1).optional(),
    startSec: z.number().min(0),
    endSec: z.number().positive(),
    text: z.string().default(""),
    narration: z.string().optional(),
    headline: z.string().min(1).optional(),
    kicker: z.string().min(1).optional(),
    subtitle: z.string().min(1).optional(),
    emphasis: z.string().min(1).optional(),
    points: z.array(featureItemSchema).min(1).optional(),
    steps: z.array(timelineStepSchema).min(2).optional(),
    stat: statSchema.optional(),
    cta: z.string().min(1).optional(),
    url: z.string().min(1).optional(),
    handles: z.array(z.string().min(1)).optional(),
    scene: sceneSchema.optional(),
    characterPosition: characterPositionSchema.optional(),
    characterPose: z.string().min(1).optional(),
    characterAsset: z.string().min(1).optional(),
    visual: z.string().default(""),
    visualAsset: z.string().min(1).optional(),
    videoClip: videoClipSchema.optional(),
    overlay: fxOverlaySchema.optional(),
    sfx: z.array(sfxCueSchema).optional(),
    code: z.string().min(1).optional(),
    chapterNo: z.string().min(1).optional(),
    variant: z.string().min(1).optional(),
    itemTimingsSec: z.array(z.number().min(0)).optional(),
    barChart: barChartSchema.optional(),
    metrics: metricsSchema.optional(),
    countdown: countdownSchema.optional(),
    mapFlight: mapFlightSchema.optional(),
    emojis: emojisSchema.optional(),
    shots: z.array(shotSchema).min(1).optional(),
  })
  .passthrough();
export type ManifestSection = z.infer<typeof sectionSchema>;

export const captionCueSchema = z
  .object({
    startSec: z.number().min(0),
    endSec: z.number().positive(),
    text: z.string().min(1),
    emphasis: z.array(z.string().min(1)).optional(),
  })
  .passthrough();
export type CaptionCue = z.infer<typeof captionCueSchema>;

export const manifestAssetsSchema = z
  .object({
    voiceover: z.string().min(1).optional(),
    bgm: z.string().min(1).optional(),
  })
  .catchall(z.string().min(1));

export const manifestSchema = z
  .object({
    schemaVersion: z.number().int().positive().optional(),
    episodeId: z.string().min(1),
    account: z.string().min(1),
    archetype: z.string().min(1),
    title: z.string().min(1).optional(),
    /** Global top-right label rendered on every page of the episode, e.g. "案卷 07 · 借名空壳卖货链". */
    code: z.string().min(1).optional(),
    description: z.string().optional(),
    fps: z.number().positive().optional(),
    canvas: canvasSchema,
    totalDurationSec: z.number().positive(),
    assets: manifestAssetsSchema.default({}),
    useCharacter: z.boolean().default(false),
    sections: z.array(sectionSchema).min(1),
    captions: z.array(captionCueSchema).default([]),
    bgm: z.record(z.string(), z.unknown()).optional(),
    assumptions: z.array(z.string()).default([]),
  })
  .passthrough();
export type Manifest = z.infer<typeof manifestSchema>;

export const fixedStatusSchema = z.enum(["set", "unset"]);

export const fixedCharacterSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    kind: z.string(),
    source: z.string(),
    sheet: z.string().optional(),
    status: fixedStatusSchema,
  })
  .passthrough();

export const fixedTtsSchema = z
  .object({
    provider: z.string(),
    voiceId: z.string(),
    name: z.string(),
    speed: z.number(),
    status: fixedStatusSchema,
  })
  .passthrough();

export const fixedAssetsSchema = z
  .object({
    character: fixedCharacterSchema,
    tts: fixedTtsSchema,
  })
  .passthrough();

export const themeSchema = z
  .object({
    schemaVersion: z.number(),
    slug: z.string().min(1),
    name: z.string().min(1),
    canvas: canvasSchema.extend({ fps: z.number().positive() }),
    palette: z.record(z.string(), z.string()),
    typography: z
      .object({
        titleFont: z.string().min(1),
        bodyFont: z.string().min(1),
        titleWeight: z.number(),
        bodyWeight: z.number(),
        titleSizePx: z.number().positive(),
        bodySizePx: z.number().positive(),
        lineHeight: z.number().positive(),
      })
      .passthrough(),
    captions: z
      .object({
        position: z.string(),
        safeBottomPx: z.number().min(0),
        maxLines: z.number().int().positive(),
        maxCharsPerLine: z.number().int().positive(),
        color: z.string(),
        highlightColor: z.string(),
        background: z.string(),
        emphasisUnit: z.string(),
        style: z.string(),
      })
      .passthrough(),
    components: z
      .object({
        preferred: z
          .array(z.object({ role: z.string(), kind: z.string() }).passthrough())
          .default([]),
        avoid: z.array(z.string()).default([]),
      })
      .passthrough(),
    fixedAssets: fixedAssetsSchema,
    motion: z
      .object({
        pace: z.string(),
        // Rule: every page switch must be a smooth frame-driven transition
        // (never a hard cut). "mixed" = cross-dissolve + subtle scale/slide,
        // "fade" = pure cross-dissolve, "slide-up" = fade + rise. "cut" is rejected.
        defaultTransition: z.enum(["mixed", "fade", "slide-up"]),
        // At least 8 frames (~0.27s @30fps); the renderer also enforces a
        // 0.45s overlap floor so short themes cannot turn into hard cuts.
        maxTransitionFrames: z.number().int().min(8),
      })
      .passthrough(),
  })
  .passthrough();
export type Theme = z.infer<typeof themeSchema>;

export const resolvedAssetsSchema = z.object({
  /** manifest.assets key → path inside public/ (consumed via staticFile()). */
  assetSrcs: z.record(z.string(), z.string()),
  /** section or shot id → path inside public/ for visualAsset. */
  visualSrcs: z.record(z.string(), z.string()),
  /** section or shot id → path inside public/ for characterAsset (pose override). */
  characterSrcs: z.record(z.string(), z.string()),
  /** section/shot id → path inside public/ for videoClip.src and `<id>:overlay` → overlay.src. */
  videoSrcs: z.record(z.string(), z.string()).default({}),
  /** theme.fixedAssets.character → path inside public/, when staged. */
  characterSrc: z.string().nullable(),
});
export type ResolvedAssets = z.infer<typeof resolvedAssetsSchema>;

export const episodePropsSchema = z.object({
  manifest: manifestSchema,
  theme: themeSchema,
  resolved: resolvedAssetsSchema,
});
export type EpisodeProps = z.infer<typeof episodePropsSchema>;

export const episodeEntrySchema = episodePropsSchema.extend({
  compositionId: z.string().min(1),
  slug: z.string().min(1),
  archetype: z.string().min(1),
  episodeId: z.string().min(1),
});
export type EpisodeEntry = z.infer<typeof episodeEntrySchema>;

export const blockedEntrySchema = z.object({
  slug: z.string(),
  episodeId: z.string().nullable(),
  path: z.string(),
  reasons: z.array(z.string()),
});
export type BlockedEntry = z.infer<typeof blockedEntrySchema>;

export const manifestIndexSchema = z.object({
  schemaVersion: z.literal(1),
  episodes: z.array(episodeEntrySchema),
  blocked: z.array(blockedEntrySchema),
});
export type ManifestIndex = z.infer<typeof manifestIndexSchema>;
