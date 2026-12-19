#!/usr/bin/env node
/**
 * Generate one character pose image for a page, using the account's fixed
 * character as reference, then cut out the solid background and crop it.
 *
 * Usage:
 *   node scripts/generate-character-pose.mjs --slug anti-fraud \
 *     --pose "摊开双手，掌心向上，无奈耸肩" \
 *     --out accounts/anti-fraud/episodes/ep-01/assets/pose-open-hands.png \
 *     [--size 1024x1024] [--seed 42] [--ref <path|url>] [--tolerance 40] [--no-cutout]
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
      "用法: node scripts/generate-character-pose.mjs --slug <账号> --pose \"<姿态描述>\" --out <png 路径> [选项]",
      "",
      "  --slug    <slug>   账号目录名（读 accounts/<slug>/theme.json → fixedAssets.character）",
      "  --pose    <文本>   主角姿态 / 表情描述（必填，如：摊开双手，掌心向上，表情无奈）",
      "  --out     <路径>   输出透明底 PNG（期目录内相对路径，必填）",
      "  --ref     <路径|URL> 参考图；默认用 fixedAssets.character.source（同一角色）",
      "  --size    1024x1024  生图尺寸",
      "  --seed    <数字>   生图种子",
      "  --tolerance 40     去背景色差容差（0–120，越大删得越多）",
      "  --no-cutout        不抠图，直接保存生图原始结果",
      "  --model   <模型>   默认读 ARK_IMAGE_MODEL 或 doubao-seedream-5-0-flash",
      "",
      "同一角色保持：参考 fixedAssets.character 的造型/画风，只改姿态表情；",
      "默认自动去除纯色背景并裁切到角色边缘。",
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

function run(command, args, label, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
    ...options,
  });
  if (result.error) {
    throw new Error(`${label} 启动失败（${command}）：${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `${label} 失败（exit ${result.status}）：\n${String(result.stderr || "").trim().slice(-1200)}`,
    );
  }
  return result;
}

function probeSize(file) {
  const out = run(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height",
      "-of",
      "csv=p=0",
      file,
    ],
    "ffprobe",
  ).stdout;
  const [width, height] = out.trim().split(",").map(Number);
  if (!width || !height) {
    throw new Error(`ffprobe 无法读取图片尺寸: ${file}`);
  }
  return { width, height };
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

function buildPosePrompt({ character, pose }) {
  const name = String(character.name || "").trim();
  return [
    `参考图中的同一个卡通角色${name ? `（${name}）` : ""}：保持造型、头身比例、五官、发型、服装、配色、描边粗细和画风完全一致，只改变动作与表情。`,
    `姿态与表情：${pose.trim()}。`,
    "单人角色居中，不出现其他人物或无关道具；背景为单一纯米白色（#FBF8EF），无场景、无文字、无水印、无边框；粗黑描边、扁平手绘插画风，半身像，角色完整不被裁切。",
  ].join("\n");
}

/**
 * Remove the near-uniform light background by flood-filling from the border,
 * then crop to the character's bounding box. Uses ffmpeg rawvideo frames so no
 * extra image library is required.
 */
function cutoutCharacter(rawPath, outPath, tolerance) {
  const { width, height } = probeSize(rawPath);
  const decoded = run(
    "ffmpeg",
    ["-v", "error", "-i", rawPath, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    "解码生图结果",
    { encoding: "buffer" },
  ).stdout;
  const expected = width * height * 4;
  if (!Buffer.isBuffer(decoded) || decoded.length < expected) {
    throw new Error(
      `解码像素失败：期望 ${expected} 字节，实际 ${decoded?.length ?? 0}`,
    );
  }
  const pixels = Buffer.from(decoded.subarray(0, expected));

  // Sample background colour from the four corners.
  const corners = [
    [4, 4],
    [width - 5, 4],
    [4, height - 5],
    [width - 5, height - 5],
  ];
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (const [x, y] of corners) {
    const i = (y * width + x) * 4;
    sr += pixels[i];
    sg += pixels[i + 1];
    sb += pixels[i + 2];
  }
  const refR = sr / corners.length;
  const refG = sg / corners.length;
  const refB = sb / corners.length;
  const tol = tolerance;
  const near = (i) =>
    Math.abs(pixels[i] - refR) <= tol &&
    Math.abs(pixels[i + 1] - refG) <= tol &&
    Math.abs(pixels[i + 2] - refB) <= tol;

  const removed = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const push = (x, y) => {
    const idx = y * width + x;
    if (removed[idx]) return;
    if (!near(idx * 4)) return;
    removed[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (removed[idx]) {
        pixels[idx * 4 + 3] = 0;
      } else {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    throw new Error("去背景后没有剩下角色像素（容差过大或生图结果异常）");
  }
  const pad = Math.round(Math.min(width, height) * 0.018);
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(width - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(height - cy, maxY - minY + 1 + pad * 2);

  const encoded = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      `${width}x${height}`,
      "-i",
      "-",
      "-vf",
      `crop=${cw}:${ch}:${cx}:${cy}`,
      "-frames:v",
      "1",
      outPath,
    ],
    { input: pixels, maxBuffer: 128 * 1024 * 1024 },
  );
  if (encoded.error || encoded.status !== 0) {
    throw new Error(
      `裁剪输出失败：${encoded.error?.message || String(encoded.stderr || "").slice(-600)}`,
    );
  }
  return { width: cw, height: ch, removedRatio: tail / (width * height) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) {
    printUsage();
    return;
  }
  const slug = typeof args.slug === "string" ? args.slug.trim() : "";
  const pose = typeof args.pose === "string" ? args.pose.trim() : "";
  const outArg = typeof args.out === "string" ? args.out.trim() : "";
  if (!slug || !pose || !outArg) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const themePath = path.join(ROOT_DIR, "accounts", slug, "theme.json");
  if (!fs.existsSync(themePath)) {
    throw new Error(`找不到账号主题: accounts/${slug}/theme.json`);
  }
  const theme = JSON.parse(
    fs.readFileSync(themePath, "utf8").replace(/^﻿/, ""),
  );
  const character = theme?.fixedAssets?.character;
  if (!character || character.status !== "set") {
    throw new Error(
      `fixedAssets.character.status 不为 "set"（accounts/${slug}/theme.json），禁止生成角色姿态图`,
    );
  }

  const outPath = resolveRepoPath(outArg);
  if (path.extname(outPath).toLowerCase() !== ".png") {
    throw new Error("--out 必须是 .png 路径");
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const reference = loadReference(args.ref, character);
  const prompt = buildPosePrompt({ character, pose });
  const cutout = !args.noCutout;
  const seed = args.seed !== undefined ? Number(args.seed) : undefined;
  const size = args.size ?? "1024x1024";
  const rawPath = cutout
    ? path.join(
        path.dirname(outPath),
        `${path.basename(outPath, ".png")}.raw.png`,
      )
    : outPath;

  console.log(`[pose] ${slug} · ${pose} → ${path.relative(ROOT_DIR, outPath)}`);
  const result = await generateImage({
    prompt,
    out: rawPath,
    image: reference,
    model: args.model,
    size,
    seed,
    watermark: false,
  });

  let cutoutInfo = null;
  if (cutout) {
    const tolerance = Number(args.tolerance ?? 40);
    try {
      cutoutInfo = cutoutCharacter(rawPath, outPath, tolerance);
      fs.rmSync(rawPath, { force: true });
    } catch (error) {
      fs.copyFileSync(rawPath, outPath);
      fs.rmSync(rawPath, { force: true });
      console.warn(
        `[pose] 抠图失败，已保留原始白底图：${error?.message || error}`,
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        out: path.relative(ROOT_DIR, outPath),
        slug,
        pose,
        model: result.model,
        size: result.size ?? size,
        cutout: Boolean(cutoutInfo),
        cutoutSize: cutoutInfo
          ? `${cutoutInfo.width}x${cutoutInfo.height}`
          : null,
        reference:
          typeof args.ref === "string" && args.ref ? "custom --ref" : "fixedAssets.character.source",
        prompt,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`BLOCK generate-character-pose failed: ${error?.message || error}`);
  process.exitCode = 1;
});
