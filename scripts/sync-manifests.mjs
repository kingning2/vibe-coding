#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  manifestIndexSchema,
  manifestSchema,
  themeSchema,
} from "../src/remotion/schema.ts";

const DEFAULT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const EPS = 1e-3;
const LAYER_ORDER = { hook: 0, setup: 1, body: 2, outro: 3 };
const REQUIRED_BODY_STEPS = 4;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^﻿/, ""));
}

function formatZodError(error) {
  return error.issues
    .slice(0, 6)
    .map(
      (issue) =>
        `${issue.path.length ? issue.path.join(".") : "(root)"}: ${issue.message}`,
    )
    .join("; ");
}

function isSafeRelative(assetPath) {
  if (typeof assetPath !== "string" || assetPath.length === 0) {
    return false;
  }
  if (
    path.isAbsolute(assetPath) ||
    /^[A-Za-z]:/.test(assetPath) ||
    assetPath.startsWith("/") ||
    assetPath.startsWith("\\")
  ) {
    return false;
  }
  return !assetPath.split(/[\\/]+/).some((segment) => segment === "..");
}

function checkFourLayerStructure(manifest, reasons) {
  const { sections, totalDurationSec } = manifest;
  const seenIds = new Set();

  for (const section of sections) {
    if (seenIds.has(section.id)) {
      reasons.push(`sections: id 重复 "${section.id}"`);
    }
    seenIds.add(section.id);
    if (section.endSec <= section.startSec) {
      reasons.push(`section ${section.id}: endSec 必须大于 startSec`);
    }
    if (section.endSec > totalDurationSec + EPS) {
      reasons.push(
        `section ${section.id}: endSec ${section.endSec} 超出 totalDurationSec ${totalDurationSec}`,
      );
    }
    if (section.layer === "body" && !section.stepTerm) {
      reasons.push(`section ${section.id}: body 层必须提供 stepTerm`);
    }
    if (
      section.emphasis &&
      !(section.headline ?? "").includes(section.emphasis)
    ) {
      reasons.push(
        `section ${section.id}: emphasis "${section.emphasis}" 必须是 headline 的子串`,
      );
    }
    if (section.shots?.length) {
      const shots = [...section.shots].sort((a, b) => a.startSec - b.startSec);
      if (shots[0].startSec > section.startSec + 0.05) {
        reasons.push(
          `section ${section.id}: 第一个 shot 必须从 section.startSec ${section.startSec} 开始（当前 ${shots[0].id} 为 ${shots[0].startSec}）`,
        );
      }
      if (
        Math.abs(shots[shots.length - 1].endSec - section.endSec) > 0.05
      ) {
        reasons.push(
          `section ${section.id}: 最后一个 shot 的 endSec ${shots[shots.length - 1].endSec} 必须等于 section.endSec ${section.endSec}`,
        );
      }
      shots.forEach((shot, index) => {
        if (seenIds.has(shot.id)) {
          reasons.push(`shots: id 重复 "${shot.id}"`);
        }
        seenIds.add(shot.id);
        if (shot.endSec <= shot.startSec) {
          reasons.push(`shot ${shot.id}: endSec 必须大于 startSec`);
        }
        if (shot.startSec < section.startSec - EPS) {
          reasons.push(
            `shot ${shot.id}: startSec ${shot.startSec} 早于所属 section ${section.id} 的 startSec ${section.startSec}`,
          );
        }
        if (shot.endSec > section.endSec + EPS) {
          reasons.push(
            `shot ${shot.id}: endSec ${shot.endSec} 超出所属 section ${section.id} 的 endSec ${section.endSec}`,
          );
        }
        if (
          shot.emphasis &&
          !(shot.headline ?? "").includes(shot.emphasis)
        ) {
          reasons.push(
            `shot ${shot.id}: emphasis "${shot.emphasis}" 必须是 headline 的子串`,
          );
        }
        if (index > 0) {
          const previousShot = shots[index - 1];
          if (shot.startSec < previousShot.endSec - EPS) {
            reasons.push(
              `shots 时间重叠: ${previousShot.id} 与 ${shot.id}（section ${section.id}）`,
            );
          } else if (shot.startSec > previousShot.endSec + 0.05) {
            reasons.push(
              `shots 时间不连续: ${previousShot.id} 结束于 ${previousShot.endSec}，${shot.id} 开始于 ${shot.startSec}（section ${section.id}）`,
            );
          }
        }
      });
    }
  }

  const sorted = [...sections].sort((a, b) => a.startSec - b.startSec);
  if (sorted[0].startSec > EPS) {
    reasons.push("sections: 第一页 startSec 必须为 0");
  }
  if (
    Math.abs(sorted[sorted.length - 1].endSec - totalDurationSec) > 0.05
  ) {
    reasons.push(
      `sections: 最后一页 endSec ${sorted[sorted.length - 1].endSec} 必须等于 totalDurationSec ${totalDurationSec}`,
    );
  }
  for (let i = 1; i < sorted.length; i += 1) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (current.startSec < previous.endSec - EPS) {
      reasons.push(`sections 时间重叠: ${previous.id} 与 ${current.id}`);
    } else if (current.startSec > previous.endSec + 0.05) {
      reasons.push(
        `sections 时间不连续: ${previous.id} 结束于 ${previous.endSec}，${current.id} 开始于 ${current.startSec}`,
      );
    }
    if (LAYER_ORDER[current.layer] < LAYER_ORDER[previous.layer]) {
      reasons.push(
        `sections 层级顺序错误: ${current.layer}(${current.id}) 不得排在 ${previous.layer}(${previous.id}) 之后`,
      );
    }
  }

  const counts = { hook: 0, setup: 0, body: 0, outro: 0 };
  for (const section of sections) {
    counts[section.layer] += 1;
  }
  if (counts.hook < 1) reasons.push("四层结构缺失 hook 层");
  if (counts.setup < 1) reasons.push("四层结构缺失 setup 层");
  if (counts.body !== REQUIRED_BODY_STEPS) {
    reasons.push(
      `干货层必须恰好 ${REQUIRED_BODY_STEPS} 步（当前 ${counts.body} 步）`,
    );
  }
  if (counts.outro < 1) reasons.push("四层结构缺失 outro 层");
}

/**
 * Scan accounts/<slug>/episodes/<episode-id>/manifest.json, validate against
 * the Zod schema + four-layer structure + fixed-asset/asset gates, stage
 * referenced files into public/, and write src/data/manifest.json.
 */
export function syncManifests({ rootDir = DEFAULT_ROOT, quiet = false } = {}) {
  const log = (...args) => {
    if (!quiet) console.log(...args);
  };
  const publicDir = path.join(rootDir, "public");
  const accountsDir = path.join(rootDir, "accounts");

  // public/episodes and public/fixed-assets are generated staging directories.
  fs.rmSync(path.join(publicDir, "episodes"), { recursive: true, force: true });
  fs.rmSync(path.join(publicDir, "fixed-assets"), {
    recursive: true,
    force: true,
  });
  fs.mkdirSync(publicDir, { recursive: true });

  const episodes = [];
  const blocked = [];
  const seenCompositionIds = new Set();

  const accountDirs = fs.existsSync(accountsDir)
    ? fs
        .readdirSync(accountsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];

  for (const slug of accountDirs) {
    const accountDir = path.join(accountsDir, slug);
    const episodesDir = path.join(accountDir, "episodes");
    if (!fs.existsSync(episodesDir)) continue;

    let theme = null;
    let themeError = null;
    const themePath = path.join(accountDir, "theme.json");
    if (!fs.existsSync(themePath)) {
      themeError = "缺少 theme.json";
    } else {
      try {
        const parsedTheme = themeSchema.safeParse(readJson(themePath));
        if (!parsedTheme.success) {
          themeError = `theme.json 校验失败: ${formatZodError(parsedTheme.error)}`;
        } else if (parsedTheme.data.slug !== slug) {
          themeError = `theme.slug "${parsedTheme.data.slug}" 与目录名 "${slug}" 不一致`;
        } else {
          theme = parsedTheme.data;
        }
      } catch (error) {
        themeError = `theme.json 解析失败: ${error.message}`;
      }
    }

    const episodeIds = fs
      .readdirSync(episodesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const episodeId of episodeIds) {
      const episodeDir = path.join(episodesDir, episodeId);
      const manifestPath = path.join(episodeDir, "manifest.json");
      const relativeManifestPath = toPosix(
        path.relative(rootDir, manifestPath),
      );
      // A script.md-only episode folder is not yet an episode (no manifest).
      if (!fs.existsSync(manifestPath)) continue;

      if (themeError) {
        blocked.push({
          slug,
          episodeId,
          path: relativeManifestPath,
          reasons: [themeError],
        });
        log(`BLOCK ${slug}/${episodeId}: ${themeError}`);
        continue;
      }

      let manifest;
      try {
        const parsedManifest = manifestSchema.safeParse(readJson(manifestPath));
        if (!parsedManifest.success) {
          const reason = `manifest.json 校验失败: ${formatZodError(parsedManifest.error)}`;
          blocked.push({
            slug,
            episodeId,
            path: relativeManifestPath,
            reasons: [reason],
          });
          log(`BLOCK ${slug}/${episodeId}: ${reason}`);
          continue;
        }
        manifest = parsedManifest.data;
      } catch (error) {
        const reason = `manifest.json 解析失败: ${error.message}`;
        blocked.push({
          slug,
          episodeId,
          path: relativeManifestPath,
          reasons: [reason],
        });
        log(`BLOCK ${slug}/${episodeId}: ${reason}`);
        continue;
      }

      const reasons = [];
      if (manifest.account !== slug) {
        reasons.push(
          `manifest.account "${manifest.account}" 与账号目录 "${slug}" 不一致`,
        );
      }
      if (manifest.episodeId !== episodeId) {
        reasons.push(
          `manifest.episodeId "${manifest.episodeId}" 与期目录 "${episodeId}" 不一致`,
        );
      }
      if (!SLUG_RE.test(manifest.archetype)) {
        reasons.push(
          `manifest.archetype "${manifest.archetype}" 必须为小写 kebab-case`,
        );
      }
      checkFourLayerStructure(manifest, reasons);

      for (const [index, cue] of manifest.captions.entries()) {
        if (cue.endSec <= cue.startSec) {
          reasons.push(`captions[${index}]: endSec 必须大于 startSec`);
        }
        if (cue.endSec > manifest.totalDurationSec + EPS) {
          reasons.push(
            `captions[${index}]: endSec ${cue.endSec} 超出 totalDurationSec ${manifest.totalDurationSec}`,
          );
        }
        for (const word of cue.emphasis ?? []) {
          if (!cue.text.includes(word)) {
            reasons.push(
              `captions[${index}]: emphasis "${word}" 不是 text 的子串`,
            );
          }
        }
      }

      const resolved = {
        assetSrcs: {},
        visualSrcs: {},
        characterSrcs: {},
        videoSrcs: {},
        characterSrc: null,
      };

      if (Object.prototype.hasOwnProperty.call(manifest.assets, "voiceover")) {
        if (theme.fixedAssets.tts.status !== "set") {
          reasons.push(
            `fixedAssets.tts.status 不为 "set"，禁止生成/渲染配音（先确认音色并回填 accounts/${slug}/theme.json）`,
          );
        }
      }

      if (manifest.useCharacter) {
        const character = theme.fixedAssets.character;
        if (character.status !== "set") {
          reasons.push(
            `fixedAssets.character.status 不为 "set"，禁止渲染人物小人（先确认角色并回填 accounts/${slug}/theme.json）`,
          );
        } else if (
          !character.source ||
          !fs.existsSync(character.source) ||
          !fs.statSync(character.source).isFile()
        ) {
          reasons.push(
            `fixedAssets.character.source 文件不存在: ${character.source || "(空)"}`,
          );
        } else {
          const destinationRelative = toPosix(
            path.join("fixed-assets", slug, path.basename(character.source)),
          );
          const destination = path.join(publicDir, destinationRelative);
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          fs.copyFileSync(character.source, destination);
          resolved.characterSrc = destinationRelative;
        }
      }

      const stageFile = (relativePath, bucket, key) => {
        if (!isSafeRelative(relativePath)) {
          reasons.push(`素材路径必须是期目录内的相对路径: ${relativePath}`);
          return;
        }
        const absolutePath = path.resolve(episodeDir, relativePath);
        const relativeToEpisode = path.relative(episodeDir, absolutePath);
        if (
          relativeToEpisode.startsWith("..") ||
          path.isAbsolute(relativeToEpisode)
        ) {
          reasons.push(`素材路径越出期目录: ${relativePath}`);
          return;
        }
        if (
          !fs.existsSync(absolutePath) ||
          !fs.statSync(absolutePath).isFile()
        ) {
          reasons.push(`缺失素材: ${relativePath}`);
          return;
        }
        const destinationRelative = toPosix(
          path.join(
            "episodes",
            slug,
            episodeId,
            toPosix(relativeToEpisode),
          ),
        );
        const destination = path.join(publicDir, destinationRelative);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.copyFileSync(absolutePath, destination);
        bucket[key] = destinationRelative;
      };

      for (const [key, relativePath] of Object.entries(manifest.assets)) {
        stageFile(relativePath, resolved.assetSrcs, key);
      }
      for (const section of manifest.sections) {
        if (section.visualAsset) {
          stageFile(section.visualAsset, resolved.visualSrcs, section.id);
        }
        if (section.characterAsset) {
          stageFile(section.characterAsset, resolved.characterSrcs, section.id);
        }
        if (section.videoClip?.src) {
          stageFile(section.videoClip.src, resolved.videoSrcs, section.id);
        }
        for (const shot of section.shots ?? []) {
          if (shot.visualAsset) {
            stageFile(shot.visualAsset, resolved.visualSrcs, shot.id);
          }
          if (shot.characterAsset) {
            stageFile(shot.characterAsset, resolved.characterSrcs, shot.id);
          }
          if (shot.videoClip?.src) {
            stageFile(shot.videoClip.src, resolved.videoSrcs, shot.id);
          }
          if (shot.overlay?.src) {
            stageFile(shot.overlay.src, resolved.videoSrcs, `${shot.id}:overlay`);
          }
        }
      }

      const compositionId = `${manifest.archetype}--${episodeId}`;
      if (reasons.length === 0 && seenCompositionIds.has(compositionId)) {
        reasons.push(`Composition id 重复: ${compositionId}`);
      }

      if (reasons.length > 0) {
        fs.rmSync(path.join(publicDir, "episodes", slug, episodeId), {
          recursive: true,
          force: true,
        });
        blocked.push({
          slug,
          episodeId,
          path: relativeManifestPath,
          reasons,
        });
        log(`BLOCK ${slug}/${episodeId}: ${reasons.join("; ")}`);
        continue;
      }

      seenCompositionIds.add(compositionId);
      episodes.push({
        compositionId,
        slug,
        archetype: manifest.archetype,
        episodeId,
        manifest,
        theme,
        resolved,
      });
      const fps = manifest.fps ?? theme.canvas.fps;
      log(
        `OK ${compositionId} (${manifest.totalDurationSec}s @ ${fps}fps, ${manifest.canvas.width}x${manifest.canvas.height}, sections: ${manifest.sections.length})`,
      );
    }
  }

  const index = manifestIndexSchema.parse({
    schemaVersion: 1,
    episodes,
    blocked,
  });
  const outputPath = path.join(rootDir, "src", "data", "manifest.json");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(index, null, 2)}\n`, "utf8");
  log(
    `[sync] ${episodes.length} episode(s) registered, ${blocked.length} blocked -> src/data/manifest.json`,
  );
  return index;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    syncManifests();
  } catch (error) {
    console.error(`[sync] failed: ${error?.stack || error}`);
    process.exitCode = 1;
  }
}
