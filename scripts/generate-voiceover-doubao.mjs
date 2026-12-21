#!/usr/bin/env node
/**
 * Generate the episode voiceover with Doubao Seed-TTS 2.0 via Agent Plan
 * (theme.json → fixedAssets.tts provider "doubao"), one clip per shot, then:
 *   1. concatenate clips into `assets/voiceover.mp3` (loudness-normalised)
 *   2. recalculate the whole timeline from the real audio durations
 *      (shot start/end, subtitle cues, sfx timestamps, pages, totalDurationSec)
 *   3. write the updated `visual-script.json`
 *
 * Per-shot clips are cached by text hash under `<episodeDir>/cache/` (override
 * with `MATRIX_TTS_CACHE_DIR`): unchanged shots are reused; only new/changed
 * shots are sent to the TTS API. `--warm-cache` fills the cache without
 * touching voiceover.mp3 / visual-script.json.
 *
 * Usage: node scripts/generate-voiceover-doubao.mjs <slug> <episode-id> [--warm-cache]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_MODEL = "doubao-seed-tts-2.0";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
}

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    process.loadEnvFile(envPath);
  } catch {
    // missing/broken .env surfaces via the ARK_API_KEY check below
  }
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
  if (res.error) throw new Error(`${cmd} 启动失败: ${res.error.message}`);
  if (res.status !== 0) {
    throw new Error(
      `${cmd} 失败 (exit ${res.status}): ${String(res.stderr || res.stdout || "").trim().slice(-800)}`,
    );
  }
  return res.stdout;
}

function probeDurationSec(file) {
  const out = run("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=nw=1:nk=1",
    file,
  ]);
  const d = Number(out.trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error(`无法读取时长: ${file}`);
  return d;
}

const spoken = (s) => (s.match(/[一-鿿A-Za-z0-9]/g) || []).length;
const round = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;

const TEMP_PATHS = [];
function cleanupTempPaths() {
  for (const target of TEMP_PATHS.splice(0)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  let prev = 0;
  const out = [];
  weights.forEach((w, i) => {
    acc += w;
    let end = i === weights.length - 1 ? total : round((acc / sum) * total, 2);
    if (end <= prev) end = Math.min(total, round(prev + 0.05, 2));
    out.push([prev, end]);
    prev = end;
  });
  out[out.length - 1][1] = total;
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const warmCache = argv.includes("--warm-cache");
  const [slug, episodeId] = argv.filter((a) => !a.startsWith("--"));
  if (!slug || !episodeId) {
    console.log("用法: node scripts/generate-voiceover-doubao.mjs <slug> <episode-id> [--warm-cache]");
    process.exitCode = 1;
    return;
  }
  loadDotEnv();
  if (!process.env.ARK_API_KEY) {
    throw new Error("缺少火山方舟 API Key：请在项目根目录 .env 中配置 ARK_API_KEY");
  }
  const accountDir = path.join(ROOT_DIR, "accounts", slug);
  const episodeDir = path.join(accountDir, "episodes", episodeId);
  const theme = readJson(path.join(accountDir, "theme.json"));
  const tts = theme?.fixedAssets?.tts;
  if (!tts || tts.status !== "set") {
    throw new Error(
      `theme.json → fixedAssets.tts.status 不为 "set"，禁止生成配音（先确认音色并回填 accounts/${slug}/theme.json）`,
    );
  }
  if (tts.provider !== "doubao") {
    throw new Error(`当前脚本仅支持 provider="doubao"（主题里是 "${tts.provider}"）`);
  }
  if (!tts.voiceId) throw new Error("theme.json → fixedAssets.tts.voiceId 为空");
  const model = tts.model || DEFAULT_MODEL;
  const visualPath = path.join(episodeDir, "visual-script.json");
  const visual = readJson(visualPath);
  const shots = visual.shots;
  if (!Array.isArray(shots) || !shots.length) throw new Error("visual-script.json 没有 shots");

  const assetsDir = path.join(episodeDir, "assets");
  const segDir = process.env.MATRIX_TTS_CACHE_DIR
    ? path.join(process.env.MATRIX_TTS_CACHE_DIR, slug, episodeId)
    : path.join(episodeDir, "cache");
  fs.mkdirSync(segDir, { recursive: true });

  const python = process.platform === "win32" ? "python" : "python3";
  const helper = path.join(ROOT_DIR, "scripts", "doubao_tts.py");
  const speed = Number(tts.speed ?? 1.0);

  const segFiles = [];
  const durations = [];
  let reusedCount = 0;
  let generatedCount = 0;
  for (let i = 0; i < shots.length; i += 1) {
    const shot = shots[i];
    const text = String(shot.narration ?? "").trim();
    if (!text) throw new Error(`shot ${shot.id} 没有 narration`);
    const hash = crypto
      .createHash("sha1")
      .update(`${tts.provider}|${model}|${tts.voiceId}|${speed}|${text}`)
      .digest("hex")
      .slice(0, 10);
    const base = `${String(i + 1).padStart(3, "0")}-${shot.id}`;
    const segFile = path.join(segDir, `${base}.mp3`);
    const metaFile = path.join(segDir, `${base}.json`);
    let reuse = false;
    if (fs.existsSync(segFile) && fs.existsSync(metaFile)) {
      try {
        reuse = readJson(metaFile).hash === hash && fs.statSync(segFile).size > 0;
      } catch {
        reuse = false;
      }
    }
    if (!reuse) {
      let ok = false;
      let lastErr = "";
      for (let attempt = 1; attempt <= 3 && !ok; attempt += 1) {
        const payload = JSON.stringify({ text, speaker: tts.voiceId, speed, out: segFile });
        const res = spawnSync(python, [helper], {
          cwd: ROOT_DIR,
          input: Buffer.from(payload, "utf8"),
          encoding: "utf8",
          env: process.env,
          maxBuffer: 16 * 1024 * 1024,
        });
        if (res.status === 0 && fs.existsSync(segFile) && fs.statSync(segFile).size > 0) {
          ok = true;
        } else {
          lastErr = `${String(res.stdout || "").trim()} ${String(res.stderr || res.error?.message || "").trim()}`.trim().slice(-500);
          spawnSync("node", ["-e", "setTimeout(()=>{},1500)"]);
        }
      }
      if (!ok) throw new Error(`豆包 TTS 失败 shot ${shot.id}: ${lastErr}`);
      fs.writeFileSync(metaFile, JSON.stringify({ hash, text, speaker: tts.voiceId, model, speed }, null, 2));
      generatedCount += 1;
      console.log(`[doubao-tts ${i + 1}/${shots.length}] ${shot.id} (${text.length} chars)`);
    } else {
      reusedCount += 1;
    }
    const dur = probeDurationSec(segFile);
    segFiles.push(segFile);
    durations.push(dur);
  }

  const pruneStaleSegments = () => {
    const expectedFiles = new Set(
      segFiles.flatMap((f) => [path.basename(f), path.basename(f).replace(/\.mp3$/i, ".json")]),
    );
    for (const name of fs.readdirSync(segDir)) {
      if (!expectedFiles.has(name)) {
        fs.rmSync(path.join(segDir, name), { recursive: true, force: true });
      }
    }
  };

  if (warmCache) {
    pruneStaleSegments();
    console.log(
      JSON.stringify(
        {
          status: "PASS",
          mode: "warm-cache",
          segments: shots.length,
          reusedSegments: reusedCount,
          generatedSegments: generatedCount,
          cacheDir: path.relative(ROOT_DIR, segDir),
        },
        null,
        2,
      ),
    );
    return;
  }

  // concat into one loudness-normalised voiceover mp3
  const voiceoverPath = path.join(assetsDir, "voiceover.mp3");
  const listFile = path.join(segDir, "concat.txt");
  const listContent = segFiles
    .map((f) => `file '${path.resolve(f).replace(/\\/g, "/").replace(/'/g, "'\\''")}'`)
    .join("\n");
  fs.writeFileSync(listFile, listContent + "\n", "utf8");
  run("ffmpeg", [
    "-y", "-v", "error",
    "-f", "concat", "-safe", "0", "-i", listFile,
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
    "-ar", "44100",
    "-c:a", "libmp3lame", "-b:a", "160k",
    voiceoverPath,
  ]);
  const totalVoiceDur = probeDurationSec(voiceoverPath);
  fs.rmSync(listFile, { force: true });
  pruneStaleSegments();
  cleanupTempPaths();
  console.log(
    `[doubao-tts] 复用未改动分段 ${reusedCount} 段，新生成 ${generatedCount} 段；缓存位于 ${path.relative(ROOT_DIR, segDir)}（下次仅重生成改动镜头）`,
  );

  // rebuild timeline from real durations
  const fps = visual.canvas?.fps ?? theme.canvas.fps ?? 30;
  let cursor = 0;
  const newShots = shots.map((shot, i) => {
    const dur = durations[i];
    const startSec = round(cursor, 3);
    const endSec = round(cursor + dur, 3);
    cursor = endSec;
    const cues = shot.subtitles ?? [];
    const weights = cues.map((c) => Math.max(1, spoken(c.text)));
    const times = allocate(dur, weights);
    const subtitles = cues.map((c, ci) => ({
      ...c,
      startSec: round(startSec + times[ci][0], 2),
      endSec: round(startSec + times[ci][1], 2),
    }));
    if (subtitles.length) subtitles[subtitles.length - 1].endSec = endSec;
    const sfx = (shot.sfx ?? []).map((cue) => {
      const maxOffset = Math.max(0, dur - 0.05);
      const offsetSec = Math.min(maxOffset, Math.max(0, Number(cue.offsetSec) || 0));
      const atSec = round(startSec + offsetSec, 3);
      return { ...cue, offsetSec: round(offsetSec, 3), atSec, atFrame: Math.round(atSec * fps) };
    });
    return {
      ...shot,
      sfx,
      time: {
        startSec,
        endSec,
        startFrame: Math.round(startSec * fps),
        endFrame: Math.round(endSec * fps),
        durationSec: round(dur, 2),
      },
      subtitles,
    };
  });
  const totalDurationSec = round(cursor, 3);
  const pages = visual.pages.map((p) => {
    const list = newShots.filter((s) => s.pageId === p.id);
    return {
      ...p,
      startSec: list[0]?.time.startSec ?? p.startSec,
      endSec: list[list.length - 1]?.time.endSec ?? p.endSec,
      shotIds: list.map((s) => s.id),
      narration: list.map((s) => s.narration).join(""),
    };
  });
  const captions = newShots.flatMap((s) =>
    (s.subtitles ?? []).map((c) => ({ ...c, shotId: s.id, pageId: s.pageId })),
  );

  visual.shots = newShots;
  visual.pages = pages;
  visual.captions = captions;
  visual.totalDurationSec = totalDurationSec;
  const totalSpoken = newShots.reduce((a, s) => a + spoken(s.narration), 0);
  visual.timing = {
    basis: "measured-tts",
    provider: "doubao",
    model,
    voiceId: tts.voiceId,
    voiceName: tts.name,
    speed,
    audioDurationSec: round(totalVoiceDur, 3),
    spokenChars: totalSpoken,
    charsPerSecond: round(totalSpoken / Math.max(1, totalDurationSec), 2),
    note: "已按逐镜头豆包 doubao-seed-tts-2.0 实测音频时长重算全片时间轴；字幕在各镜头内按字数比例分配。",
  };
  visual.appendix = visual.appendix ?? {};
  if (Array.isArray(visual.assetSummary?.assets)) {
    const list = visual.assetSummary.assets.filter((a) => a.role !== "voiceover");
    list.push({
      type: "audio",
      role: "voiceover",
      format: "mp3",
      path: "assets/voiceover.mp3",
      status: "generated",
      generator: `豆包语音合成 2.0（${tts.name ?? tts.voiceId} / ${tts.voiceId} / ${model} / speed ${speed}）`,
      note: `逐镜头生成 ${shots.length} 段后拼接并响度归一；总时长 ${round(totalDurationSec, 2)}s`,
      usedInShots: ["ALL"],
    });
    visual.assetSummary.assets = list;
    visual.assetSummary.totalAssets = list.length;
    visual.assetSummary.voiceoverCount = 1;
    visual.assetSummary.status = `全部 ${list.length} 个素材已生成（含配音 assets/voiceover.mp3）`;
  }
  visual.assumptions = [
    ...(visual.assumptions ?? []).filter((a) => !a.includes("暂无配音") && !a.includes("没有配音")),
    `配音：使用账号固定 TTS ${tts.name ?? ""}（豆包 ${model}，speaker ${tts.voiceId}，speed ${speed}）经 Agent Plan 语音接口逐镜头生成并拼接为 assets/voiceover.mp3；全片时长按实测音频重算为 ${round(totalDurationSec, 2)}s。`,
  ];
  visual.videoNote = `全片含配音 assets/voiceover.mp3（${tts.voiceId} / ${model}，已响度归一化 -16 LUFS）与背景音乐 assets/bgm.mp3；音效播放 public/sfx/*（manifest shots[].sfx）。`;
  visual.style = (visual.style ?? "").replace(/\+voiceover.*$/, "").replace(/\+doubao-tts.*$/, "") + "+voiceover+doubao-tts";
  fs.writeFileSync(visualPath, JSON.stringify(visual, null, 2) + "\n", "utf8");

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        voiceover: path.relative(ROOT_DIR, voiceoverPath),
        segments: shots.length,
        reusedSegments: reusedCount,
        generatedSegments: generatedCount,
        cacheDir: path.relative(ROOT_DIR, segDir),
        totalDurationSec,
        audioBytes: fs.statSync(voiceoverPath).size,
        provider: "doubao",
        model,
        speaker: tts.voiceId,
        speed,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  cleanupTempPaths();
  console.error(`BLOCK generate-voiceover-doubao failed: ${err?.message || err}`);
  process.exitCode = 1;
});
