#!/usr/bin/env node
/**
 * One AI image (an N-panel storyboard sheet) → slice into frames → loop GIF.
 *
 * Usage:
 *   node scripts/generate-visual.mjs \
 *     --prompt "画面主体描述" \
 *     --motion "连续动作描述" \
 *     --out accounts/anti-fraud/episodes/ep-01/assets/step-1.gif \
 *     [--frames 4] [--cols 2] [--rows 2] [--size 1024x1024] [--fps 8] [--seed 42]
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

// frames → [cols, rows] storyboard grid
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
      "用法: node scripts/generate-visual.mjs --prompt \"<画面主体>\" --out <gif 输出路径> [选项]",
      "",
      "  --prompt  <文本>   画面主体 / 场景 / 风格描述（必填）",
      "  --out     <路径>   输出 GIF 路径，期目录内相对路径（必填）",
      "  --motion  <文本>   连续动作描述（如：放大镜缓缓抬起，对准表壳）",
      "  --frames  <数量>   分镜帧数，支持 2 / 4 / 6 / 8 / 9，默认 4",
      "  --cols / --rows    自定义分镜网格（cols*rows 必须等于 frames）",
      "  --size    1024x1024  分镜大图尺寸（模型支持时可用 2048x2048 提高清晰度）",
      "  --fps     8        GIF 播放帧率",
      "  --seed    <数字>   生图种子（多帧一致时建议固定）",
      "  --model   <模型>   默认读 ARK_IMAGE_MODEL 或 doubao-seedream-5-0-flash",
      "",
      "流程：AI 生成 1 张多格分镜大图 → 等分切出各帧 → ffmpeg 合成循环 GIF。",
      "保留中间产物：<out 同目录>/<basename>-sheet.png 与 <basename>-frames/。",
    ].join("\n"),
  );
}

function run(command, args, label) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error) {
    throw new Error(
      `${label} 启动失败（${command}）：${result.error.message}`,
    );
  }
  if (result.status !== 0) {
    throw new Error(
      `${label} 失败（exit ${result.status}）：\n${(result.stderr || "").trim().slice(-1200)}`,
    );
  }
  return result.stdout;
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
  );
  const [width, height] = out.trim().split(",").map(Number);
  if (!width || !height) {
    throw new Error(`ffprobe 无法读取图片尺寸: ${file}`);
  }
  return { width, height };
}

function buildSheetPrompt({ prompt, motion, frames, cols, rows }) {
  const order =
    cols > 1 ? "从左到右、从上到下" : "从上到下";
  const parts = [prompt.trim().replace(/[。.\s]+$/, "") + "。"];
  parts.push(
    `请把这段连续动画画成一张严格等分的 ${cols} 列 × ${rows} 行 共 ${frames} 格的连续分镜图。`,
  );
  parts.push(
    `每一格是一帧，${order}依次为第 1 帧到第 ${frames} 帧，展示同一个画面的连续动作过程。`,
  );
  if (motion && String(motion).trim()) {
    const clean = String(motion).trim().replace(/[。.\s]+$/, "");
    parts.push(
      `连续动作：${clean}。每格只表现该动作在对应时刻的瞬间，动作要连贯自然、首尾可循环。`,
    );
  }
  parts.push(
    "所有格子的主体造型、视角、构图、光线、配色和画风必须严格一致，只改变动作进度；格子之间大小完全相等、整齐对齐，用细白边分隔；画面中不要出现任何文字、数字、标注、水印或边框装饰。",
  );
  return parts.join("\n");
}

function resolveRepoPath(value) {
  const absolute = path.resolve(ROOT_DIR, value);
  const relative = path.relative(ROOT_DIR, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`路径必须位于项目根目录内: ${value}`);
  }
  return absolute;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) {
    printUsage();
    return;
  }
  const prompt = typeof args.prompt === "string" ? args.prompt.trim() : "";
  const outArg = typeof args.out === "string" ? args.out.trim() : "";
  if (!prompt || !outArg) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const frames = Number(args.frames ?? 4);
  if (!Number.isInteger(frames) || frames < 2 || frames > 9) {
    throw new Error(`--frames 必须是 2–9 的整数（当前 ${args.frames}）`);
  }
  let cols;
  let rows;
  if (args.cols !== undefined || args.rows !== undefined) {
    cols = Number(args.cols);
    rows = Number(args.rows);
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) {
      throw new Error("--cols / --rows 必须同时给出正整数");
    }
    if (cols * rows !== frames) {
      throw new Error(`--cols × --rows (${cols}×${rows}) 必须等于 --frames (${frames})`);
    }
  } else {
    const preset = GRID_PRESETS[frames];
    if (!preset) {
      throw new Error(
        `--frames ${frames} 没有默认分镜网格，请使用 ${Object.keys(GRID_PRESETS).join(" / ")} 或显式传 --cols/--rows`,
      );
    }
    [cols, rows] = preset;
  }

  const gifFps = Number(args.fps ?? 8);
  if (!(gifFps > 0 && gifFps <= 30)) {
    throw new Error(`--fps 必须在 (0, 30] 内（当前 ${args.fps}）`);
  }
  const seed = args.seed !== undefined ? Number(args.seed) : undefined;

  const outPath = resolveRepoPath(outArg);
  if (path.extname(outPath).toLowerCase() !== ".gif") {
    throw new Error("--out 必须是 .gif 路径");
  }
  const outDir = path.dirname(outPath);
  const base = path.basename(outPath, path.extname(outPath));
  const sheetPath = path.join(outDir, `${base}-sheet.png`);
  const framesDir = path.join(outDir, `${base}-frames`);
  fs.mkdirSync(framesDir, { recursive: true });

  const sheetPrompt = buildSheetPrompt({ prompt, motion: args.motion, frames, cols, rows });
  console.log(`[visual] 生成 ${cols}×${rows} 分镜大图 → ${path.relative(ROOT_DIR, sheetPath)}`);
  const sheetResult = await generateImage({
    prompt: sheetPrompt,
    out: sheetPath,
    model: args.model,
    size: args.size ?? "1024x1024",
    seed,
    watermark: false,
  });

  const { width, height } = probeSize(sheetPath);
  const cellW = Math.floor(width / cols);
  const cellH = Math.floor(height / rows);
  const cell = Math.min(cellW, cellH);
  // trim a thin strip at each cell edge so the sheet's gutters never show in frames
  const inset = Math.max(2, Math.round(cell * 0.012));

  const frameFiles = [];
  for (let i = 0; i < frames; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = c * cellW + inset;
    const y = r * cellH + inset;
    const w = cellW - inset * 2;
    const h = cellH - inset * 2;
    const frameFile = path.join(framesDir, `frame-${String(i + 1).padStart(2, "0")}.png`);
    run(
      "ffmpeg",
      ["-y", "-v", "error", "-i", sheetPath, "-vf", `crop=${w}:${h}:${x}:${y}`, frameFile],
      `切帧 ${i + 1}/${frames}`,
    );
    frameFiles.push(frameFile);
  }

  const framePattern = path.join(framesDir, "frame-%02d.png");
  run(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-framerate",
      String(gifFps),
      "-start_number",
      "1",
      "-i",
      framePattern,
      "-vf",
      "split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
      "-loop",
      "0",
      outPath,
    ],
    "合成 GIF",
  );

  const summary = {
    status: "PASS",
    out: path.relative(ROOT_DIR, outPath),
    sheet: path.relative(ROOT_DIR, sheetPath),
    framesDir: path.relative(ROOT_DIR, framesDir),
    grid: `${cols}x${rows}`,
    frames,
    frameSize: `${cellW - inset * 2}x${cellH - inset * 2}`,
    gifFps,
    model: sheetResult.model,
    prompt: sheetPrompt,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(`BLOCK generate-visual failed: ${error?.message || error}`);
  process.exitCode = 1;
});
