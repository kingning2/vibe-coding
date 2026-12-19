#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import {
  ensureBrowser,
  renderMedia,
  selectComposition,
} from "@remotion/renderer";
import { syncManifests } from "./sync-manifests.mjs";

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const GL = "angle";

function printUsage() {
  console.log(
    [
      "用法: node scripts/render-episode.mjs <slug> <episode-id>",
      "",
      "示例: node scripts/render-episode.mjs anti-fraud ep-01",
      "",
      "读取 accounts/<slug>/episodes/<episode-id>/manifest.json，",
      "输出 accounts/<slug>/episodes/<episode-id>/out/final.mp4",
    ].join("\n"),
  );
}

function parseArgs(argv) {
  const positional = [];
  for (const token of argv) {
    if (token === "--help" || token === "-h") {
      return { help: true };
    }
    if (token.startsWith("--")) {
      throw new Error(`未知参数: ${token}`);
    }
    positional.push(token);
  }
  return { slug: positional[0], episodeId: positional[1] };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (!args.slug || !args.episodeId) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  const { slug, episodeId } = args;

  const index = syncManifests({ rootDir: ROOT_DIR, quiet: true });
  const blocked = index.blocked.filter(
    (entry) =>
      entry.slug === slug &&
      (entry.episodeId === episodeId || entry.episodeId === null),
  );
  if (blocked.length > 0) {
    console.error(`BLOCK ${slug}/${episodeId}`);
    for (const reason of blocked.flatMap((entry) => entry.reasons)) {
      console.error(`  - ${reason}`);
    }
    process.exitCode = 1;
    return;
  }

  const entry = index.episodes.find(
    (candidate) =>
      candidate.slug === slug && candidate.episodeId === episodeId,
  );
  if (!entry) {
    console.error(
      `BLOCK 未找到可渲染的 manifest: accounts/${slug}/episodes/${episodeId}/manifest.json`,
    );
    process.exitCode = 1;
    return;
  }

  const fps = entry.manifest.fps ?? entry.theme.canvas.fps;
  console.log(
    `[render] ${entry.compositionId} · ${entry.manifest.totalDurationSec}s @ ${fps}fps · ${entry.manifest.canvas.width}x${entry.manifest.canvas.height}`,
  );

  await ensureBrowser();

  let lastBundleStep = -1;
  const bundled = await bundle({
    entryPoint: path.join(ROOT_DIR, "src", "index.ts"),
    publicDir: path.join(ROOT_DIR, "public"),
    webpackOverride: (config) => {
      config.resolve ??= {};
      config.resolve.alias ??= {};
      config.resolve.alias["@"] = path.join(ROOT_DIR, "src");
      return config;
    },
    onProgress: (progress) => {
      const step = Math.floor(progress * 10);
      if (step > lastBundleStep) {
        lastBundleStep = step;
        console.log(`[bundle] ${progress}%`);
      }
    },
  });

  const inputProps = {
    manifest: entry.manifest,
    theme: entry.theme,
    resolved: entry.resolved,
  };

  const composition = await selectComposition({
    serveUrl: bundled,
    id: entry.compositionId,
    inputProps,
    chromiumOptions: { gl: GL },
  });

  const outputDir = path.join(
    ROOT_DIR,
    "accounts",
    slug,
    "episodes",
    episodeId,
    "out",
  );
  fs.mkdirSync(outputDir, { recursive: true });
  const outputLocation = path.join(outputDir, "final.mp4");

  let lastProgress = -1;
  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: "h264",
    outputLocation,
    inputProps,
    overwrite: true,
    chromiumOptions: { gl: GL },
    onProgress: ({ progress }) => {
      const percent = Math.floor(progress * 100);
      if (percent >= lastProgress + 10 || percent === 100) {
        lastProgress = percent;
        console.log(`[render] ${percent}%`);
      }
    },
  });

  const { size } = fs.statSync(outputLocation);
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        outputPath: outputLocation,
        compositionId: entry.compositionId,
        totalFrames: composition.durationInFrames,
        fps: composition.fps,
        durationSec: Number(
          (composition.durationInFrames / composition.fps).toFixed(2),
        ),
        width: composition.width,
        height: composition.height,
        bytes: size,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`BLOCK render failed: ${error?.stack || error}`);
  process.exitCode = 1;
});
