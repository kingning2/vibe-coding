#!/usr/bin/env node
/**
 * Animated character GIF: one AI storyboard sheet (N panels of the fixed
 * character doing one looping motion) → slice frames → cut out background →
 * transparent loop GIF. Scene / real-world material uses static images
 * (`scripts/generate-image.mjs`); GIFs are reserved for the mascot.
 *
 * Usage:
 *   node scripts/generate-character-gif.mjs --slug anti-fraud \
 *     --pose "摊开双手，掌心向上，表情无奈，微微耸肩" \
 *     --out accounts/anti-fraud/episodes/ep-01/assets/pose-open-hands.gif \
 *     [--frames 4] [--size 1024x1024] [--fps 8] [--seed 42] [--tolerance 40]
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

const GRID_PRESETS = {
  2: [2, 1],
  4: [2, 2],
  6: [3, 2],
  8: [4, 2],
  9: [3, 3],
};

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
      "用法: node scripts/generate-character-gif.mjs --slug <账号> --pose \"<动作描述>\" --out <gif 路径> [选项]",
      "",
      "  --slug    <slug>   账号目录名（读 accounts/<slug>/theme.json → fixedAssets.character）",
      "  --pose    <文本>   主角连续动作 / 表情描述（必填，如：摊开双手，掌心向上，表情无奈，微微耸肩）",
      "  --out     <路径>   输出透明底循环 GIF（期目录内相对路径，必填）",
      "  --frames  4        分镜帧数：2 / 4 / 6 / 8 / 9",
      "  --size    1024x1024  分镜大图尺寸",
      "  --fps     8        GIF 播放帧率",
      "  --seed    <数字>   生图种子",
      "  --tolerance 40     去背景色差容差（0–120）",
      "  --ref     <路径|URL> 参考图；默认用 fixedAssets.character.source",
      "  --model   <模型>   默认读 ARK_IMAGE_MODEL 或 doubao-seedream-5-0-flash",
      "",
      "流程：AI 生成 1 张多格角色动作分镜大图 → 等分切帧 → 逐帧去背景 → 合成透明底循环 GIF。",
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
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height",
      "-of", "csv=p=0",
      file,
    ],
    "ffprobe",
  ).stdout;
  const [width, height] = out.trim().split(",").map(Number);
  if (!width || !height) throw new Error(`ffprobe 无法读取图片尺寸: ${file}`);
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

function buildSheetPrompt({ character, pose, frames, cols, rows }) {
  const name = String(character.name || "").trim();
  const order = cols > 1 ? "从左到右、从上到下" : "从上到下";
  return [
    `参考图中的同一个卡通角色${name ? `（${name}）` : ""}：保持造型、头身比例、五官、发型、服装、配色、粗黑描边和画风完全一致，只改变动作与表情。`,
    `动作与表情：${pose.trim()}。`,
    `请画成严格等分的 ${cols} 列 × ${rows} 行 共 ${frames} 格连续动画分镜：${order}依次是第 1 到第 ${frames} 帧，表现该动作连贯自然、首尾可循环的过程，每格只改变动作进度。`,
    "日系动漫 Q 版角色动画分镜风格，平涂赛璐璐上色，粗黑描边；单人角色居中、每格构图与大小完全一致，角色完整不被裁切。",
    "背景为单一纯米白色（#FBF8EF），无场景、无文字、无水印、无边框装饰；格子之间用细白边分隔。",
  ].join("\n");
}

function floodFillFrame(pixels, width, height, tolerance) {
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
  const near = (i) =>
    Math.abs(pixels[i] - refR) <= tolerance &&
    Math.abs(pixels[i + 1] - refG) <= tolerance &&
    Math.abs(pixels[i + 2] - refB) <= tolerance;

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
  if (maxX < 0) throw new Error("去背景后没有剩下角色像素");
  return { minX, minY, maxX, maxY };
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
  const theme = JSON.parse(fs.readFileSync(themePath, "utf8").replace(/^﻿/, ""));
  const character = theme?.fixedAssets?.character;
  if (!character || character.status !== "set") {
    throw new Error(
      `fixedAssets.character.status 不为 "set"（accounts/${slug}/theme.json），禁止生成角色 GIF`,
    );
  }

  const outPath = resolveRepoPath(outArg);
  if (path.extname(outPath).toLowerCase() !== ".gif") {
    throw new Error("--out 必须是 .gif 路径（场景素材请用 scripts/generate-image.mjs 生成单张静态图）");
  }
  const outDir = path.dirname(outPath);
  const base = path.basename(outPath, path.extname(outPath));
  const sheetPath = path.join(outDir, `${base}-sheet.png`);
  const framesDir = path.join(outDir, `${base}-frames`);
  fs.mkdirSync(framesDir, { recursive: true });

  const frames = Number(args.frames ?? 4);
  const preset = GRID_PRESETS[frames];
  if (!preset) {
    throw new Error(
      `--frames 仅支持 ${Object.keys(GRID_PRESETS).join(" / ")}（当前 ${args.frames}）`,
    );
  }
  const [cols, rows] = preset;
  const gifFps = Number(args.fps ?? 8);
  if (!(gifFps > 0 && gifFps <= 30)) {
    throw new Error(`--fps 必须在 (0, 30] 内（当前 ${args.fps}）`);
  }
  const seed = args.seed !== undefined ? Number(args.seed) : undefined;
  const size = args.size ?? "1024x1024";
  const tolerance = Number(args.tolerance ?? 40);

  const reference = loadReference(args.ref, character);
  const prompt = buildSheetPrompt({ character, pose, frames, cols, rows });
  console.log(`[char-gif] ${slug} · ${pose} · ${cols}x${rows} → ${path.relative(ROOT_DIR, outPath)}`);
  const result = await generateImage({
    prompt,
    out: sheetPath,
    image: reference,
    model: args.model,
    size,
    seed,
    watermark: false,
  });

  const { width, height } = probeSize(sheetPath);
  const decoded = run(
    "ffmpeg",
    ["-v", "error", "-i", sheetPath, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    "解码分镜大图",
    { encoding: "buffer" },
  ).stdout;
  if (!Buffer.isBuffer(decoded) || decoded.length < width * height * 4) {
    throw new Error("解码分镜大图像素失败");
  }
  const sheetPixels = Buffer.from(decoded.subarray(0, width * height * 4));

  const cellW = Math.floor(width / cols);
  const cellH = Math.floor(height / rows);
  const inset = Math.max(2, Math.round(Math.min(cellW, cellH) * 0.012));
  const fw = cellW - inset * 2;
  const fh = cellH - inset * 2;

  const framePixels = [];
  let union = { minX: fw, minY: fh, maxX: -1, maxY: -1 };
  for (let i = 0; i < frames; i += 1) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x0 = c * cellW + inset;
    const y0 = r * cellH + inset;
    const buf = Buffer.alloc(fw * fh * 4);
    for (let y = 0; y < fh; y += 1) {
      const srcStart = ((y0 + y) * width + x0) * 4;
      sheetPixels.copy(buf, y * fw * 4, srcStart, srcStart + fw * 4);
    }
    const bbox = floodFillFrame(buf, fw, fh, tolerance);
    union = {
      minX: Math.min(union.minX, bbox.minX),
      minY: Math.min(union.minY, bbox.minY),
      maxX: Math.max(union.maxX, bbox.maxX),
      maxY: Math.max(union.maxY, bbox.maxY),
    };
    framePixels.push(buf);
  }

  const pad = Math.round(Math.min(fw, fh) * 0.022);
  const cx = Math.max(0, union.minX - pad);
  const cy = Math.max(0, union.minY - pad);
  const cw = Math.min(fw - cx, union.maxX - union.minX + 1 + pad * 2);
  const ch = Math.min(fh - cy, union.maxY - union.minY + 1 + pad * 2);

  const frameFiles = [];
  for (let i = 0; i < frames; i += 1) {
    const frameFile = path.join(framesDir, `frame-${String(i + 1).padStart(2, "0")}.png`);
    const encoded = spawnSync(
      "ffmpeg",
      [
        "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "rgba",
        "-s", `${fw}x${fh}`, "-i", "-",
        "-vf", `crop=${cw}:${ch}:${cx}:${cy}`,
        "-frames:v", "1",
        frameFile,
      ],
      { input: framePixels[i], maxBuffer: 128 * 1024 * 1024 },
    );
    if (encoded.error || encoded.status !== 0) {
      throw new Error(
        `写出第 ${i + 1} 帧失败：${encoded.error?.message || String(encoded.stderr || "").slice(-600)}`,
      );
    }
    frameFiles.push(frameFile);
  }

  const pattern = path.join(framesDir, "frame-%02d.png");
  run(
    "ffmpeg",
    [
      "-y", "-v", "error",
      "-framerate", String(gifFps),
      "-start_number", "1",
      "-i", pattern,
      "-filter_complex",
      "split[s0][s1];[s0]palettegen=reserve_transparent=1:stats_mode=full[p];[s1][p]paletteuse=alpha_threshold=128:diff_mode=rectangle",
      "-loop", "0",
      outPath,
    ],
    "合成透明 GIF",
  );
  const gifStat = fs.statSync(outPath);

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        out: path.relative(ROOT_DIR, outPath),
        sheet: path.relative(ROOT_DIR, sheetPath),
        framesDir: path.relative(ROOT_DIR, framesDir),
        grid: `${cols}x${rows}`,
        frames,
        frameSize: `${cw}x${ch}`,
        gifFps,
        bytes: gifStat.size,
        model: result.model,
        pose,
        prompt,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`BLOCK generate-character-gif failed: ${error?.message || error}`);
  process.exitCode = 1;
});
