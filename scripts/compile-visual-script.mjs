#!/usr/bin/env node
/**
 * Compile a reviewed `visual-script.json` (shot-level page script) into the
 * extended `manifest.json`:
 *
 *   sections[]  = 7 four-layer pages (hook / setup / body ×4 / outro)
 *   sections[].shots[] = per-shot segments (component, on-screen text,
 *                        visualAsset, characterPosition/Pose/Asset, sfx)
 *
 * Usage:
 *   node scripts/compile-visual-script.mjs <slug> <episode-id> [--check]
 *
 * --check only validates and prints the pending-asset list (never writes).
 * Without --check, every referenced visual/pose asset must already exist;
 * otherwise it exits BLOCK and writes nothing.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function parseArgs(argv) {
  const positional = [];
  let check = false;
  for (const token of argv) {
    if (token === "--check") check = true;
    else if (token.startsWith("--")) throw new Error(`未知参数: ${token}`);
    else positional.push(token);
  }
  return { slug: positional[0], episodeId: positional[1], check };
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^﻿/, ""));
}

function isSafeRelative(p) {
  if (typeof p !== "string" || !p) return false;
  if (path.isAbsolute(p) || /^[A-Za-z]:/.test(p) || p.startsWith("/") || p.startsWith("\\")) {
    return false;
  }
  return !p.split(/[\\/]+/).some((seg) => seg === "..");
}

function main() {
  const { slug, episodeId, check } = parseArgs(process.argv.slice(2));
  if (!slug || !episodeId) {
    console.log("用法: node scripts/compile-visual-script.mjs <slug> <episode-id> [--check]");
    process.exitCode = 1;
    return;
  }
  const episodeDir = path.join(ROOT_DIR, "accounts", slug, "episodes", episodeId);
  const visualPath = path.join(episodeDir, "visual-script.json");
  const manifestPath = path.join(episodeDir, "manifest.json");
  const themePath = path.join(ROOT_DIR, "accounts", slug, "theme.json");
  if (!fs.existsSync(visualPath)) {
    throw new Error(`找不到页面脚本: ${path.relative(ROOT_DIR, visualPath)}`);
  }
  if (!fs.existsSync(themePath)) {
    throw new Error(`找不到账号主题: accounts/${slug}/theme.json`);
  }
  const visual = readJson(visualPath);
  const theme = readJson(themePath);
  if (visual.kind !== "matrix-visual-script") {
    throw new Error(`visual-script.json 的 kind 不是 matrix-visual-script`);
  }
  if (visual.account !== slug || visual.episodeId !== episodeId) {
    throw new Error(
      `visual-script.json 的 account/episodeId (${visual.account}/${visual.episodeId}) 与参数 (${slug}/${episodeId}) 不一致`,
    );
  }

  const globalCode = typeof visual.code === "string" ? visual.code.trim() : "";
  if (globalCode) {
    const legacyCodeShots = (visual.shots ?? [])
      .filter((shot) => shot.screenText && shot.screenText.code)
      .map((shot) => shot.id);
    if (legacyCodeShots.length) {
      throw new Error(
        `右上角标题已改为全集全局设置 visual-script.json → code（"${globalCode}"）；请移除 shot.screenText.code：${legacyCodeShots.slice(0, 6).join(", ")}${legacyCodeShots.length > 6 ? ` 等 ${legacyCodeShots.length} 个镜头` : ""}`,
      );
    }
  }

  const missing = [];
  const seenAssetPaths = new Set();
  const requireAsset = (relativePath, label) => {
    if (!relativePath) return false;
    if (!isSafeRelative(relativePath)) {
      throw new Error(`${label}: 素材路径必须是期目录内相对路径: ${relativePath}`);
    }
    const key = `${relativePath}`;
    if (seenAssetPaths.has(key)) {
      // already checked
    } else {
      seenAssetPaths.add(key);
      const absolute = path.join(episodeDir, relativePath);
      if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
        missing.push(relativePath);
      }
    }
    return true;
  };

  const shotsByPage = new Map();
  for (const shot of visual.shots ?? []) {
    if (!shotsByPage.has(shot.pageId)) shotsByPage.set(shot.pageId, []);
    shotsByPage.get(shot.pageId).push(shot);
  }

  // Screen-recording playback window: keep the original file untouched and let
  // Remotion play [startSec, endSec) across the shot's own duration.
  const compileVideoClip = (shot) => {
    const clip = shot.videoClip;
    if (!clip) return null;
    if (clip.camera && !clip.camera.from) {
      throw new Error(`shot ${shot.id}.videoClip.camera 需要 from（{x,y,zoom}）`);
    }
    requireAsset(clip.src, `shot ${shot.id}.videoClip.src`);
    const shotSeconds = shot.time.endSec - shot.time.startSec;
    const windowSeconds = clip.endSec - clip.startSec;
    if (!(shotSeconds > 0)) {
      throw new Error(`shot ${shot.id}: time.endSec 必须大于 time.startSec`);
    }
    if (!(windowSeconds > 0)) {
      throw new Error(`shot ${shot.id}.videoClip: endSec 必须大于 startSec`);
    }
    const rate = windowSeconds / shotSeconds;
    if (rate < 0.5 || rate > 2) {
      console.log(
        `[videoClip] ${shot.id}: 源区间 ${clip.startSec}–${clip.endSec}s (${windowSeconds.toFixed(2)}s) 适配 ${shotSeconds.toFixed(2)}s 镜头，playbackRate=${rate.toFixed(2)}（建议 0.5–2.0）`,
      );
    }
    return {
      src: clip.src,
      startSec: clip.startSec,
      endSec: clip.endSec,
      ...(clip.camera
        ? {
            camera: {
              from: clip.camera.from,
              ...(clip.camera.to ? { to: clip.camera.to } : {}),
            },
          }
        : {}),
      ...(clip.muted === true ? { muted: true } : {}),
    };
  };

  // Baked effect overlay (HyperFrames clip): plays 1× over the shot, no time-fitting.
  const compileOverlay = (shot) => {
    const fx = shot.overlay;
    if (!fx) return null;
    requireAsset(fx.src, `shot ${shot.id}.overlay.src`);
    if (!(fx.durationSec > 0)) {
      throw new Error(`shot ${shot.id}.overlay.durationSec 必须大于 0`);
    }
    const inSec = fx.inSec ?? 0;
    if (!(fx.durationSec > inSec)) {
      throw new Error(`shot ${shot.id}.overlay: durationSec 必须大于 inSec`);
    }
    if (fx.opacity !== undefined && (fx.opacity < 0 || fx.opacity > 1)) {
      throw new Error(`shot ${shot.id}.overlay.opacity 必须在 0–1`);
    }
    return {
      src: fx.src,
      durationSec: fx.durationSec,
      ...(fx.atSec ? { atSec: fx.atSec } : {}),
      ...(inSec ? { inSec } : {}),
      ...(fx.opacity !== undefined ? { opacity: fx.opacity } : {}),
      ...(fx.blendMode && fx.blendMode !== "normal"
        ? { blendMode: fx.blendMode }
        : {}),
    };
  };

  const pages = (visual.pages ?? []).map((page) => {
    const shots = shotsByPage.get(page.id) ?? [];
    if (shots.length === 0) {
      throw new Error(`页面 ${page.id} 没有 shots`);
    }
    const section = {
      id: page.id,
      layer: page.layer,
      ...(page.stepTerm ? { stepTerm: page.stepTerm } : {}),
      startSec: page.startSec,
      endSec: page.endSec,
      narration: page.narration,
      shots: shots.map((shot) => {
        const st = shot.screenText ?? {};
        const character = shot.character ?? {};
        const hasVisual = requireAsset(shot.visualAsset, `shot ${shot.id}.visualAsset`);
        const hasPose = requireAsset(character.poseAsset, `shot ${shot.id}.characterAsset`);
        const videoClip = compileVideoClip(shot);
        const overlay = compileOverlay(shot);
        return {
          id: shot.id,
          layer: shot.layer,
          ...(shot.stepTerm ? { stepTerm: shot.stepTerm } : {}),
          startSec: shot.time.startSec,
          endSec: shot.time.endSec,
          narration: shot.narration,
          ...st,
          scene: shot.component,
          ...(character.position ? { characterPosition: character.position } : {}),
          ...(character.pose ? { characterPose: character.pose } : {}),
          ...(hasPose ? { characterAsset: character.poseAsset } : {}),
          visual: shot.visual ?? "",
          ...(hasVisual ? { visualAsset: shot.visualAsset } : {}),
          ...(videoClip ? { videoClip } : {}),
          ...(overlay ? { overlay } : {}),
          ...(Array.isArray(shot.sfx) && shot.sfx.length ? { sfx: shot.sfx } : {}),
        };
      }),
    };
    return section;
  });

  const bgmPath = visual.bgm?.path;
  if (bgmPath) requireAsset(bgmPath, "bgm.path");
  const coverPath = visual.cover?.path;
  if (coverPath) requireAsset(coverPath, "cover.path");
  const voiceoverPath = "assets/voiceover.mp3";
  const hasVoiceover = fs.existsSync(path.join(episodeDir, voiceoverPath))
    ? requireAsset(voiceoverPath, "voiceover")
    : false;

  const useCharacter = theme?.fixedAssets?.character?.status === "set";

  if (missing.length > 0) {
    console.log("待生成素材（未找到文件）:");
    for (const m of missing) console.log(`  - ${m}`);
  }

  if (check) {
    console.log(
      JSON.stringify(
        {
          status: missing.length ? "PENDING_ASSETS" : "READY",
          slug,
          episodeId,
          pages: pages.length,
          shots: pages.reduce((a, p) => a + p.shots.length, 0),
          missingAssets: missing.length,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (missing.length > 0) {
    console.error(
      `BLOCK 缺少 ${missing.length} 个素材文件，未写入 manifest.json（请先生成/补齐素材，或先跑 --check 查看清单）`,
    );
    process.exitCode = 1;
    return;
  }

  const manifest = {
    schemaVersion: 1,
    episodeId,
    account: slug,
    archetype: slug,
    title: visual.title,
    ...(globalCode ? { code: globalCode } : {}),
    fps: visual.canvas?.fps ?? theme.canvas.fps,
    canvas: {
      width: visual.canvas?.width ?? theme.canvas.width,
      height: visual.canvas?.height ?? theme.canvas.height,
    },
    totalDurationSec: visual.totalDurationSec,
    assets: {
      ...(hasVoiceover ? { voiceover: voiceoverPath } : {}),
      ...(bgmPath ? { bgm: bgmPath } : {}),
      ...(coverPath ? { cover: coverPath } : {}),
    },
    useCharacter,
    sections: pages,
    captions: (visual.captions ?? []).map((cue) => ({
      startSec: cue.startSec,
      endSec: cue.endSec,
      text: cue.text,
      ...(Array.isArray(cue.emphasis) && cue.emphasis.length
        ? { emphasis: cue.emphasis }
        : {}),
    })),
    ...(visual.bgm ? { bgm: visual.bgm } : {}),
    assumptions: visual.assumptions ?? [],
  };

  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        out: path.relative(ROOT_DIR, manifestPath),
        pages: manifest.sections.length,
        shots: manifest.sections.reduce((a, s) => a + (s.shots?.length ?? 0), 0),
        captions: manifest.captions.length,
        bytes: fs.statSync(manifestPath).size,
      },
      null,
      2,
    ),
  );
}

try {
  main();
} catch (error) {
  console.error(`BLOCK compile-visual-script failed: ${error?.message || error}`);
  process.exitCode = 1;
}
