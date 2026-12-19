import React from "react";

export type TvScreenOverlayProps = {
  /** Brightness of the scanlines (0–0.12). */
  strength?: number;
  /** Corner darkening (0–0.8). */
  vignette?: number;
  /** Diagonal glass reflection. */
  glare?: boolean;
};

/**
 * Subtle CRT / TV-screen finish: scanlines, corner vignette and an optional
 * glass glare. Pure CSS, no timing APIs — safe under Remotion's frame renderer.
 */
export const TvScreenOverlay: React.FC<TvScreenOverlayProps> = ({
  strength = 0.05,
  vignette = 0.35,
  glare = true,
}) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundImage: `repeating-linear-gradient(0deg, rgba(255,255,255,${strength}) 0px, rgba(255,255,255,${strength}) 1px, rgba(0,0,0,0.06) 1px, rgba(0,0,0,0.06) 2px, transparent 2px, transparent 3px)`,
        mixBlendMode: "screen",
        opacity: 0.8,
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(ellipse at center, transparent 56%, rgba(0,0,0,${vignette}) 100%)`,
      }}
    />
    {glare ? (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(118deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.035) 22%, rgba(255,255,255,0) 40%)",
        }}
      />
    ) : null}
  </div>
);
