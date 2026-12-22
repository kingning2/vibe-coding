#!/usr/bin/env node
/**
 * Generate one full anime illustration for an `anime-panel` story page, using
 * the account's fixed anime hero as the character reference.
 *
 * Usage:
 *   node scripts/generate-anime-scene.mjs --slug anti-fraud \
 *     --scene "主角坐在深夜的小办公室电脑前，对着屏幕发愁" \
 *     --out accounts/anti-fraud/episodes/ep-01/assets/anime/S001.png \
 *     [--size 1280x720] [--seed 42] [--ref <path|url>]
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generateImage } from "./generate-image.mjs";

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const eq = key.indexOf("=");
    if (eq !== -1) {
      args[key.slice(0, eq)] = key.slice(eq + 1);
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true;
      continue;
    }
    args[key] = next;
    i += 1;
  }
  return args;
}

function printUsage() {
  console.log(
    [
      "用法: node scripts/generate-anime-scene.mjs --slug <账号> --scene \"<场景+主角动作>\" --out <png> [选项]",
      "",
      "  --slug   <slug>   账号目录名（读 theme.json → fixedAssets.character）",
      "  --scene  <文本>   画面场景与主角动作/表情描述（必填）",
      "  --out    <路径>   输出 PNG（期目录内相对路径，必填）",
      "  --size   1280x720  生图尺寸（横屏 16:9 推荐）",
      "  --ref    <路径|URL> 角色参考图；默认 fixedAssets.character.source",
      "  --seed   <数字>   生图种子",
      "  --model  <模型>   默认读 ARK_IMAGE_MODEL",
    ].join("\n"),
  );
}

function resolveRepoPath(value) {
  const absolute = path.resolve(ROOT_DIR, value);
  const relative = path.relative(ROOT_DIR, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`路径必须位于项目根目录内: ${value}`);
  }
  return absolute;
}

function probeSize(file) {
  const r = spawnSync(
    "ffprobe",
    [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height",
      "-of", "csv=p=0",
      file,
    ],
    { encoding: "utf8" },
  );
  if (r.error || r.status !== 0) {
    throw new Error(`ffprobe 失败：${r.error?.message || (r.stderr || "").slice(-400)}`);
  }
  const [width, height] = r.stdout.trim().split(",").map(Number);
  if (!width || !height) throw new Error(`ffprobe 无法读取尺寸: ${file}`);
  return `${width}x${height}`;
}

function loadReference(ref, character) {
  const value = typeof ref === "string" && ref.trim() ? ref.trim() : "";
  const candidate = value || character.source;
  if (!candidate) {
    throw new Error("缺少角色参考图：theme.json → fixedAssets.character.source 为空");
  }
  if (/^https?:\/\//i.test(candidate)) return candidate;
  const absolute = path.isAbsolute(candidate)
    ? candidate
    : path.resolve(ROOT_DIR, candidate);
  if (!fs.existsSync(absolute)) {
    throw new Error(`角色参考图不存在: ${candidate}`);
  }
  const ext = path.extname(absolute).toLowerCase().replace(".", "") || "png";
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
  return `data:${mime};base64,${fs.readFileSync(absolute).toString("base64")}`;
}

const DEFAULT_PAPER_COLOR = "#F3F1E8";
const DEFAULT_CHARACTER_DESCRIPTION =
  "白色圆圆的头、黑色简笔圆眼睛、深灰色连帽卫衣";

function buildScenePrompt(
  scene,
  paperColor = DEFAULT_PAPER_COLOR,
  characterDescription = DEFAULT_CHARACTER_DESCRIPTION,
) {
  const paper =
    typeof paperColor === "string" && /^#[0-9a-fA-F]{6}$/.test(paperColor)
      ? paperColor
      : DEFAULT_PAPER_COLOR;
  const warm = paper.toUpperCase() === DEFAULT_PAPER_COLOR;
  const paperTone = warm ? "奶油米白纸底" : "浅色纸底";
  const paletteLine = warm
    ? "低饱和暖灰与柔和淡彩配色"
    : "低饱和柔和淡彩配色，整体色调与纸底协调统一";
  const character =
    typeof characterDescription === "string" && characterDescription.trim()
      ? characterDescription.trim()
      : DEFAULT_CHARACTER_DESCRIPTION;
  return [
    `日系动漫 Q 版角色插画，绘本水彩风，整体明亮柔和，${paperTone}（${paper}），${paletteLine}，干净细腻的黑色描边。`,
    `参考图中的同一个主角（${character}），保持角色造型与画风完全一致，只改变动作、表情与场景。`,
    `画面内容：${scene.trim()}。`,
    `主角位于画面中央附近，动作与表情清楚可见；即使表现夜晚或紧张情节，也保持${paperTone}（${paper}）背景与柔和明亮淡彩，不使用大面积深色；横屏构图，画面为单一完整插画，无分格、无文字、无字母、无数字、无水印、无对话框。`,
  ].join("");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) {
    printUsage();
    return;
  }
  const slug = typeof args.slug === "string" ? args.slug.trim() : "";
  const scene = typeof args.scene === "string" ? args.scene.trim() : "";
  const outArg = typeof args.out === "string" ? args.out.trim() : "";
  if (!slug || !scene || !outArg) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  const themePath = path.join(ROOT_DIR, "accounts", slug, "theme.json");
  if (!fs.existsSync(themePath)) {
    throw new Error(`找不到账号主题: accounts/${slug}/theme.json`);
  }
  const theme = JSON.parse(fs.readFileSync(themePath, "utf8").replace(/^﻿/, ""));
  const character = theme?.fixedAssets?.character;
  if (!character || character.status !== "set") {
    throw new Error(`fixedAssets.character.status 不为 "set"（accounts/${slug}/theme.json）`);
  }
  const outPath = resolveRepoPath(outArg);
  if (path.extname(outPath).toLowerCase() !== ".png") {
    throw new Error("--out 必须是 .png 路径");
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const reference = loadReference(args.ref, character);
  const prompt = buildScenePrompt(
    scene,
    theme?.palette?.paper,
    character?.description,
  );
  const size = args.size ?? "1280x720";
  const seed = args.seed !== undefined ? Number(args.seed) : undefined;
  console.log(`[anime] ${scene.slice(0, 28)}… → ${path.relative(ROOT_DIR, outPath)}`);
  const result = await generateImage({
    prompt,
    out: outPath,
    image: reference,
    model: args.model,
    size,
    seed,
    watermark: false,
  });
  const actualSize = probeSize(outPath);
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        out: path.relative(ROOT_DIR, outPath),
        size: actualSize,
        requestedSize: size,
        model: result.model,
        bytes: fs.statSync(outPath).size,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`BLOCK generate-anime-scene failed: ${error?.message || error}`);
  process.exitCode = 1;
});
