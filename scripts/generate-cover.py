#!/usr/bin/env python
"""Render an episode's 16:9 Douyin cover from visual-script.json -> cover.

Usage:
  python scripts/generate-cover.py <slug> <episode-id>

Reads `visual.cover` config:
  { path, background, title, titleLines?, kicker?, subtitle?, pills?, meta?, titleSplit? }
and theme palette for colors. Output is 1920x1080 PNG (16:9, same as video).
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
F_REG = "C:/Windows/Fonts/msyh.ttc"
W, H = 1920, 1080


def hex_rgb(value, fallback):
    try:
        v = value.lstrip("#")
        return tuple(int(v[i : i + 2], 16) for i in (0, 2, 4))
    except Exception:
        return fallback


def shadow_text(draw, pos, text, font, fill, shadow=(0, 0, 0, 170), offset=(0, 6)):
    draw.text((pos[0] + offset[0], pos[1] + offset[1]), text, font=font, fill=shadow)
    draw.text(pos, text, font=font, fill=fill)


def main():
    if len(sys.argv) < 3:
        print("用法: python scripts/generate-cover.py <slug> <episode-id>")
        sys.exit(1)
    slug, episode_id = sys.argv[1], sys.argv[2]
    ep_dir = os.path.join(ROOT, "accounts", slug, "episodes", episode_id)
    visual = json.load(open(os.path.join(ep_dir, "visual-script.json"), encoding="utf-8-sig"))
    theme = json.load(open(os.path.join(ROOT, "accounts", slug, "theme.json"), encoding="utf-8-sig"))
    cfg = visual.get("cover") or {}
    if not cfg.get("path") or not cfg.get("background"):
        raise SystemExit("visual-script.json 缺少 cover.path / cover.background")
    palette = theme.get("palette", {})
    accent = hex_rgb(palette.get("accent", "#F5A524"), (245, 165, 36)) + (255,)
    ink = hex_rgb(palette.get("background", "#0B0F14"), (11, 15, 20)) + (255,)
    muted = hex_rgb(palette.get("muted", "#94A3B8"), (148, 163, 184)) + (255,)
    white = (255, 255, 255, 255)

    bg_path = os.path.join(ep_dir, cfg["background"])
    cover = Image.open(bg_path).convert("RGB").resize((W, H), Image.LANCZOS).convert("RGBA")

    # left dark scrim + top/bottom vignette
    scrim = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sp = scrim.load()
    for x in range(W):
        t = x / W
        a = int(232 * (1 - t / 0.58) ** 1.25) if t < 0.58 else 0
        if a:
            for y in range(H):
                sp[x, y] = (ink[0], ink[1], ink[2], a)
    cover = Image.alpha_composite(cover, scrim)
    vig = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vp = vig.load()
    for y in range(H):
        a = int(120 * max(0, 1 - y / 260) + 150 * max(0, 1 - (H - y) / 300))
        if a:
            for x in range(W):
                vp[x, y] = (ink[0], ink[1], ink[2], a)
    cover = Image.alpha_composite(cover, vig)

    draw = ImageDraw.Draw(cover)
    kw = cfg.get("kicker")
    if kw:
        draw.rounded_rectangle((104, 96, 116, 146), radius=6, fill=accent)
        draw.text((140, 96), kw, font=ImageFont.truetype(F_BOLD, 40), fill=accent)

    title = cfg.get("title", "")
    if cfg.get("titleLines"):
        lines = list(cfg["titleLines"])
    else:
        cut = cfg.get("titleSplit") or max(1, (len(title) + 1) // 2)
        lines = [title[:cut], title[cut:]] if len(title) > cut else [title]
        lines = [ln for ln in lines if ln]
    title_font = ImageFont.truetype(F_BOLD, 168)
    for i, line in enumerate(lines[:2]):
        shadow_text(draw, (98, 196 + i * 196), line, title_font, white if i == 0 else accent)
    underline_y = 196 + len(lines[:2]) * 196 + 22
    draw.rounded_rectangle((104, underline_y, 560, underline_y + 12), radius=6, fill=accent)

    sub = cfg.get("subtitle")
    if sub:
        shadow_text(draw, (104, underline_y + 48), sub, ImageFont.truetype(F_BOLD, 54), white)

    pills = cfg.get("pills") or []
    pill_font = ImageFont.truetype(F_BOLD, 36)
    x = 104
    for label in pills:
        bbox = draw.textbbox((0, 0), label, font=pill_font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        w = tw + 64
        h = 76
        draw.rounded_rectangle((x, 784, x + w, 784 + h), radius=38, fill=(accent[0], accent[1], accent[2], 235))
        draw.text((x + 32, 784 + (h - th) / 2 - bbox[1]), label, font=pill_font, fill=ink)
        x += w + 24

    meta = cfg.get("meta")
    if not meta:
        meta = f"案卷 {episode_id.upper()} · 灰色链路拆解"
    draw.text((104, 992), meta, font=ImageFont.truetype(F_REG, 28), fill=muted)

    out_path = os.path.join(ep_dir, cfg["path"])
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cover.convert("RGB").save(out_path, quality=95)
    print(json.dumps({"status": "PASS", "cover": os.path.relpath(out_path, ROOT), "size": [W, H]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
