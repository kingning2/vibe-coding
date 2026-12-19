#!/usr/bin/env node
/**
 * One-command episode build for a new session:
 *   voiceover (fixed account TTS) -> SFX -> BGM -> cover -> manifest compile
 *   -> sync -> typecheck -> render final.mp4
 *
 * Usage: node scripts/build-episode.mjs <slug> <episode-id> [--skip-render] [--skip-typecheck]
 * Prerequisite: accounts/<slug>/episodes/<episode-id>/visual-script.json and all
 * referenced assets already exist (run `compile-visual-script.mjs --check` first).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const [slug, episodeId] = argv.filter((a) => !a.startsWith("--"));

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
}

function step(label, cmd, args, opts = {}) {
  console.log(`\n[build] ${label}: ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
    ...opts,
  });
  if (res.error) throw new Error(`${label} 无法启动 ${cmd}: ${res.error.message}`);
  if (res.status !== 0) throw new Error(`${label} 失败 (exit ${res.status})`);
}

function main() {
  if (!slug || !episodeId) {
    console.log("用法: node scripts/build-episode.mjs <slug> <episode-id> [--skip-render] [--skip-typecheck]");
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(path.join(ROOT, ".env"))) {
    console.warn("[build] 警告：未找到 .env（配音/生图可能缺少 ARK_API_KEY）");
  }
  const accountDir = path.join(ROOT, "accounts", slug);
  const episodeDir = path.join(accountDir, "episodes", episodeId);
  const visualPath = path.join(episodeDir, "visual-script.json");
  if (!fs.existsSync(visualPath)) throw new Error(`找不到 ${path.relative(ROOT, visualPath)}`);
  const visual = readJson(visualPath);
  const theme = readJson(path.join(accountDir, "theme.json"));
  const tts = theme?.fixedAssets?.tts;
  if (!tts || tts.status !== "set") {
    throw new Error(`accounts/${slug}/theme.json → fixedAssets.tts.status 不为 "set"，禁止生成配音`);
  }

  // 1. voiceover with the account's fixed TTS provider
  if (tts.provider === "doubao") {
    step("配音（豆包 doubao-seed-tts-2.0）", process.execPath, ["scripts/generate-voiceover-doubao.mjs", slug, episodeId]);
  } else if (tts.provider === "edge") {
    step("配音（edge-tts）", process.execPath, ["scripts/generate-voiceover.mjs", slug, episodeId]);
  } else {
    throw new Error(`不支持的 fixedAssets.tts.provider: ${tts.provider}`);
  }

  // 2. global SFX library (idempotent, lives in public/sfx)
  step("音效库", process.execPath, ["scripts/generate-sfx.mjs"]);

  // 3. procedural BGM sized to the new total duration
  step("背景音乐", process.execPath, ["scripts/generate-bgm.mjs", slug, episodeId]);

  // 4. cover (optional: only when visual.cover exists)
  if (visual.cover?.path) {
    const python = process.platform === "win32" ? "python" : "python3";
    step("封面", python, ["scripts/generate-cover.py", slug, episodeId]);
  }

  // 5. compile -> sync -> typecheck -> render
  step("编译 manifest", process.execPath, ["scripts/compile-visual-script.mjs", slug, episodeId]);
  step("同步素材与校验", process.execPath, ["scripts/sync-manifests.mjs"]);
  if (!flags.has("--skip-typecheck")) {
    step("类型检查", process.execPath, [path.join("node_modules", "typescript", "bin", "tsc"), "--noEmit"]);
  }
  if (!flags.has("--skip-render")) {
    step("渲染成片", process.execPath, ["scripts/render-episode.mjs", slug, episodeId]);
  }
  const coverAsset = path.join(episodeDir, "assets", "cover.png");
  if (fs.existsSync(coverAsset)) {
    const outDir = path.join(episodeDir, "out");
    fs.mkdirSync(outDir, { recursive: true });
    fs.copyFileSync(coverAsset, path.join(outDir, "cover.png"));
  }
  console.log("\n[build] PASS");
}

try {
  main();
} catch (err) {
  console.error(`\n[build] BLOCK: ${err?.message || err}`);
  process.exitCode = 1;
}
