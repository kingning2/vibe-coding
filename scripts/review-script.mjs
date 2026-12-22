#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const MAX_ROUNDS = 2;
const STEP_CJK = ["一", "二", "三", "四"];
const DEFAULT_REVIEWER_MODEL =
  process.env.SCRIPT_REVIEW_REVIEWER_MODEL || "opencode-go/claude-haiku-5-5";
const DEFAULT_CHALLENGER_MODEL =
  process.env.SCRIPT_REVIEW_CHALLENGER_MODEL ||
  "opencode/deepseek-v4.1-flash";
const DEFAULT_DISCLAIMER =
  "内容基于公开案例与机制拆解，旨在提升防骗识别能力，不构成法律意见；涉及具体案件以官方通报为准。";
const DEFAULT_PLATFORMS = ["抖音", "小红书", "视频号", "YouTube Shorts"];
const TRANSITION_LINE =
  "跟着我的视角，我将带你们走进这个套路，正片开始。";
const TITLE_LIMITS = { 抖音: 20, 小红书: 20, 视频号: 18 };
const INTERNAL_TERMS =
  /钩子|筹备层|筹备|干货|收尾层|收尾|悬念|分镜|转折/g;
const COMPLIANCE_BLOCK =
  /加微信|加\s*QQ|加\s*Telegram|私加|私下交易|绕过人脸|规避风控|规避审核|规避封禁|教你操作/gi;
const COMPLIANCE_WARN =
  /涉诈|涉黄|判刑|洗钱|诈骗团伙|稳赚|包过|保本|零风险|必爆|单号日入过千|一定能追回/gi;
const SUSPENSE_RE =
  /[？?]|你猜|换作是你|品出味道|你敢|你心动|怕什么|为什么/;
const HOOK_SELLING_POINTS = ["不找客户", "不投广告", "不用露脸", "不露脸"];

function parseArgs(argv) {
  const args = {
    positional: [],
    reviewerModel:
      process.env.SCRIPT_REVIEW_REVIEWER_MODEL || "opencode-go/claude-haiku-5-5",
    challengerModel:
      process.env.SCRIPT_REVIEW_CHALLENGER_MODEL ||
      "opencode-go/deepseek-v4.1-flash",
    rounds: MAX_ROUNDS,
    out: null,
    reference: null,
    timeoutSec: 300,
    localOnly: false,
    strict: false,
    help: false,
  };
  const valueKeys = {
    "--reviewer-model": "reviewerModel",
    "--challenger-model": "challengerModel",
    "--rounds": "rounds",
    "--out": "out",
    "--reference": "reference",
    "--timeout": "timeoutSec",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (token === "--local-only") {
      args.localOnly = true;
      continue;
    }
    if (token === "--strict") {
      args.strict = true;
      continue;
    }
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      const key = eq === -1 ? token : token.slice(0, eq);
      const field = valueKeys[key];
      if (!field) throw new Error(`未知参数: ${key}`);
      const value = eq === -1 ? argv[++i] : token.slice(eq + 1);
      if (value === undefined) throw new Error(`参数缺少取值: ${key}`);
      args[field] = value;
      continue;
    }
    args.positional.push(token);
  }
  const rawRounds = Number.parseInt(args.rounds, 10);
  args.roundsClipped = Number.isFinite(rawRounds) && rawRounds > MAX_ROUNDS;
  args.rounds = Math.min(
    MAX_ROUNDS,
    Math.max(1, rawRounds || MAX_ROUNDS),
  );
  args.timeoutSec = Math.max(30, Number.parseInt(args.timeoutSec, 10) || 300);
  return args;
}

function printHelp() {
  console.log(
    [
      "用法:",
      "  node scripts/review-script.mjs <slug> <episode-id> [选项]",
      "  node scripts/review-script.mjs <script.md 路径> [选项]",
      "",
      "选项:",
      "  --reviewer-model <id>   审查模型，默认 $SCRIPT_REVIEW_REVIEWER_MODEL",
      `                          ｜ ${DEFAULT_REVIEWER_MODEL}`,
      "  --challenger-model <id> 对抗模型（DeepSeek V4.1 Flash），默认 $SCRIPT_REVIEW_CHALLENGER_MODEL",
      `                          ｜ ${DEFAULT_CHALLENGER_MODEL}`,
      "  --rounds <1|2>          对抗轮数，默认 2（硬上限 2，避免把文案锐气磨平）",
      "  --reference <path>      风格参考定稿，默认 accounts/<slug>/episodes/ep-01/script.md",
      "  --out <dir>             报告输出目录，默认 <episode-dir>/out",
      "  --local-only            只跑本地确定性规则，不调用 AI",
      "  --timeout <秒>          单次模型调用超时，默认 300",
      "  --strict                本地规则或建议稿出现 BLOCK 时退出码 2",
      "  --help, -h              显示帮助",
      "",
      "环境变量（项目根 .env，可在 .env.example 查看示例）:",
      "  OPENCODE_API_KEY        OpenCode Go 套餐 API Key（调用 opencode-go/claude-haiku-5-5",
      "                          与 opencode-go/deepseek-v4.1-flash 模型必填）",
      "",
      "产物:",
      "  <out>/script-review.md      完整校验报告",
      "  <out>/script-review.json    机器可读结果",
      "  <out>/script.reviewed.md    AI 双模型打磨后的建议稿（不覆盖 script.md）",
    ].join("\n"),
  );
}

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
}

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of readText(envPath).split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    if (process.env[key] !== undefined && process.env[key] !== "") continue;
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value) process.env[key] = value;
  }
}

function hasOpencodeAuth() {
  const authPath = path.join(
    os.homedir(),
    ".local",
    "share",
    "opencode",
    "auth.json",
  );
  if (!fs.existsSync(authPath)) return false;
  try {
    const auth = JSON.parse(readText(authPath));
    const entry = auth.opencode;
    return Boolean(entry && (entry.key || entry.token || entry.type));
  } catch {
    return false;
  }
}

function rel(filePath) {
  return path.relative(ROOT_DIR, filePath).split(path.sep).join("/");
}

function stripWs(value) {
  return String(value || "").replace(/\s+/g, "");
}

function normalizeForCompare(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function effectiveCount(value) {
  return String(value || "")
    .replace(
      /[\s，。！？、；：,.!?;:"'“”‘’（）()《》〈〉【】\[\]{}—\-–…·~～/\\]/g,
      "",
    )
    .length;
}

function firstSentence(text) {
  const firstParagraph = String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstParagraph) return "";
  const m = firstParagraph.match(/^[^。！？!?]+[。！？!?]?/);
  return m ? m[0].trim() : firstParagraph;
}

function loadAccountConfig(slug, episodeId, scriptText, rootDir = ROOT_DIR) {
  const agentsPath = path.join(rootDir, "accounts", slug, "AGENTS.md");
  const md = fs.existsSync(agentsPath) ? readText(agentsPath) : "";
  const row = (label) => {
    const m = md.match(
      new RegExp(`^\\|\\s*${label}\\s*\\|\\s*(.+?)\\s*\\|\\s*$`, "m"),
    );
    return m ? m[1].trim() : "";
  };
  const platformsRaw = row("平台");
  const platforms = platformsRaw
    ? platformsRaw
        .split(/[、,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
    : [...DEFAULT_PLATFORMS];
  // This account has two step tables. Select the requested one before parsing.
  const mode = slug === "ai-video-tutorial"
    ? scriptText.match(/^> 写作模式：(成长开篇|成长记录|作品拆解)\s*$/m)?.[1]
    : null;
  const launch = episodeId === "ep-01" && mode === "成长开篇";
  const growth = launch || mode === "成长记录";
  const stepsMarkdown = mode === "作品拆解" ? md.split(/^### 3\.8 /m)[0] : md;
  const stepTerms = {};
  for (const m of stepsMarkdown.matchAll(
    /^\|\s*(第[一二三四]步)\s*\|\s*([^|]+?)\s*\|/gm,
  )) {
    stepTerms[m[1]] = m[2].trim();
  }
  const disclaimerMatch = md.match(/固定免责声明[^\n]*?`([^`]+)`/);
  const transitionMatch = md.match(/固定转场句[^\n]*?`([^`]+)`/);
  const checklistMatch = md.match(/`(##\s*附：[^`]*自查清单)`/);
  return {
    agentsPath,
    launch,
    growth,
    wordRange: md.match(/有效口播约\s*(\d+)\s*[–—-]\s*(\d+)\s*字/)?.slice(1).map(Number),
    platforms,
    stepTerms,
    typeName: row("类型") || "反诈 / 黑灰产揭露",
    transitionLine: transitionMatch
      ? transitionMatch[1].trim()
      : TRANSITION_LINE,
    checklistHeading: checklistMatch
      ? checklistMatch[1].trim()
      : "## 附：防骗自查清单",
    disclaimer: disclaimerMatch
      ? disclaimerMatch[1].trim()
      : DEFAULT_DISCLAIMER,
  };
}

function contentLines(lines) {
  return lines.filter((line) => {
    const t = line.trim();
    if (!t) return false;
    if (t.startsWith(">") || t.startsWith("#")) return false;
    if (/^-{3,}$/.test(t)) return false;
    if (/^-\s*\[[ xX]\]/.test(t)) return false;
    if (/^\|/.test(t)) return false;
    return true;
  });
}

function parseSteps(bodySection) {
  const rawSteps = [];
  let cur = null;
  for (const line of bodySection?.lines ?? []) {
    if (/^###\s+/.test(line)) {
      cur = { title: line.replace(/^###\s+/, "").trim(), lines: [] };
      rawSteps.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  return rawSteps.map((step, index) => {
    const m = step.title.match(/第([一二三四五])步\s*[:：]?\s*([^（(\s]+)?/);
    const no = m ? STEP_CJK.indexOf(m[1]) + 1 : index + 1;
    const term = m?.[2] ? m[2].replace(/[：:].*$/, "").trim() : "";
    return {
      no,
      term,
      title: step.title,
      text: contentLines(step.lines).join("\n").trim(),
    };
  });
}

function parsePlatformSection(section) {
  const platforms = {};
  let pinned = null;
  let curKey = null;
  for (const line of section?.lines ?? []) {
    if (/^###\s+/.test(line)) {
      const heading = line.replace(/^###\s+/, "").trim();
      if (heading.includes("首评")) {
        curKey = "__pinned__";
        pinned = { heading, lines: [] };
      } else {
        curKey = heading;
        platforms[heading] = { heading, lines: [] };
      }
      continue;
    }
    if (curKey === "__pinned__") pinned.lines.push(line);
    else if (curKey) platforms[curKey].lines.push(line);
  }
  const pickField = (lines, label) => {
    for (const line of lines) {
      const m = line
        .trim()
        .match(new RegExp(`^[-*]\\s*${label}\\s*[:：]\\s*(.+)$`));
      if (m) return m[1].trim();
    }
    return "";
  };
  const parsedPlatforms = {};
  for (const [name, entry] of Object.entries(platforms)) {
    parsedPlatforms[name] = {
      title: pickField(entry.lines, "标题"),
      body: pickField(entry.lines, "正文"),
      tagsRaw: pickField(entry.lines, "标签"),
    };
  }
  let pinnedInfo = null;
  if (pinned) {
    const numberedItems = pinned.lines.filter((line) =>
      /^\s*\d+[.、)]\s*\S/.test(line),
    );
    pinnedInfo = {
      heading: pinned.heading,
      text: pinned.lines.join("\n").trim(),
      numberedCount: numberedItems.length,
      sourceLines: pinned.lines,
    };
  }
  return { platforms: parsedPlatforms, pinned: pinnedInfo };
}

function parseScriptMarkdown(text) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const titleLine = lines.find((line) => /^#\s+/.test(line)) || "";
  const sections = [];
  let cur = null;
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      cur = { heading: line.replace(/^##\s+/, "").trim(), lines: [] };
      sections.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  const findSection = (predicate) => sections.find((s) => predicate(s.heading));
  const hookSection = findSection((h) => h.includes("钩子层"));
  const setupSection = findSection((h) => h.includes("筹备层"));
  const bodySection = findSection((h) => h.includes("干货层"));
  const outroSection = findSection((h) => h.includes("收尾层"));
  const checklistSection = findSection((h) => h.includes("自查清单"));
  const platformSection = findSection((h) => h.includes("平台发布文案"));
  const steps = parseSteps(bodySection);
  const layers = {
    hook: hookSection ? contentLines(hookSection.lines).join("\n").trim() : "",
    setup: setupSection
      ? contentLines(setupSection.lines).join("\n").trim()
      : "",
    body: bodySection ? contentLines(bodySection.lines).join("\n").trim() : "",
    outro: outroSection
      ? contentLines(outroSection.lines).join("\n").trim()
      : "",
  };
  const narration = [layers.hook, layers.setup, layers.body, layers.outro]
    .filter(Boolean)
    .join("\n");
  return {
    raw: normalized,
    titleLine: titleLine.replace(/^#\s+/, "").trim(),
    sections,
    hookSection,
    setupSection,
    bodySection,
    outroSection,
    checklistSection,
    platformSection,
    layers,
    narration,
    steps,
    platformInfo: parsePlatformSection(platformSection),
  };
}

function scanContentLines(parsed) {
  const result = [];
  for (const section of parsed.sections) {
    for (const line of section.lines) {
      const t = line.trim();
      if (!t || t.startsWith(">") || t.startsWith("#")) continue;
      if (/^-{3,}$/.test(t) || /^\|/.test(t)) continue;
      result.push(t.replace(/^-\s*\[[ xX]\]\s*/, ""));
    }
  }
  return result;
}

function findAllMatches(regex, text) {
  const re = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : `${regex.flags}g`);
  return [...String(text).matchAll(re)].map((m) => m[0]);
}

function bodySnippet(text, index, radius = 14) {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ")}${end < text.length ? "…" : ""}`;
}

function analyzeScript(text, account, options = {}) {
  const { visualNarration = null, visualPathLabel = "" } = options;
  const parsed = parseScriptMarkdown(text);
  const checks = [];
  const add = (id, label, status, detail) => {
    checks.push({ id, label, status, detail });
  };
  const block = (id, label, detail) => add(id, label, "BLOCK", detail);
  const warn = (id, label, detail) => add(id, label, "WARN", detail);
  const pass = (id, label, detail) => add(id, label, "PASS", detail);
  const info = (id, label, detail) => add(id, label, "INFO", detail);

  // 1. 四层骨架与顺序
  const layerDefs = [
    ["hook", "钩子层", parsed.hookSection],
    ["setup", "筹备层", parsed.setupSection],
    ["body", "干货层", parsed.bodySection],
    ["outro", "收尾层", parsed.outroSection],
  ];
  const missingLayers = layerDefs.filter(([, , sec]) => !sec).map(([, name]) => name);
  const layerIndexes = layerDefs.map(([, name]) =>
    parsed.sections.findIndex((s) => s.heading.includes(name)),
  );
  const orderOk =
    missingLayers.length === 0 &&
    layerIndexes.every((idx, i) => idx >= 0 && (i === 0 || idx > layerIndexes[i - 1]));
  if (missingLayers.length) {
    block("layers", "四层骨架", `缺少层级：${missingLayers.join("、")}`);
  } else if (!orderOk) {
    block("layers", "四层骨架", "层级顺序不是 钩子层 → 筹备层 → 干货层 → 收尾层");
  } else {
    pass("layers", "四层骨架", "钩子层 → 筹备层 → 干货层 → 收尾层，顺序正确");
  }

  // 2. 四步与术语
  const expectedTerms = STEP_CJK.map(
    (cjk) => account.stepTerms[`第${cjk}步`] || "",
  );
  if (parsed.steps.length !== 4) {
    block("steps", "干货四步", `应有 4 步（第一步~第四步），实际 ${parsed.steps.length} 步`);
  } else {
    const orderNumbers = parsed.steps.map((s) => s.no).join(",");
    if (orderNumbers !== "1,2,3,4") {
      block("steps", "干货四步", `步骤编号异常：${orderNumbers}`);
    } else {
      const mismatches = parsed.steps
        .map((step, i) => {
          const expected = expectedTerms[i];
          if (!expected) return null;
          return step.term === expected || step.term.includes(expected)
            ? null
            : `第${STEP_CJK[i]}步应为「${expected}」，实际「${step.term || "未写"}」`;
        })
        .filter(Boolean);
      if (mismatches.length) {
        warn("steps", "干货四步", `${mismatches.join("；")}（对照账号 AGENTS.md 3.3）`);
      } else {
        pass(
          "steps",
          "干货四步",
          parsed.steps.map((s) => `第${STEP_CJK[s.no - 1]}步·${s.term}`).join(" / "),
        );
      }
    }
  }

  // 3. 有效字数与时长估算
  const layerCounts = {
    钩子层: effectiveCount(parsed.layers.hook),
    筹备层: effectiveCount(parsed.layers.setup),
    干货层: effectiveCount(parsed.layers.body),
    收尾层: effectiveCount(parsed.layers.outro),
  };
  const stepCounts = parsed.steps.map((step) => effectiveCount(step.text));
  const totalEffective = Object.values(layerCounts).reduce((a, b) => a + b, 0);
  const estimatedMinutes = (totalEffective / 1600) * 6;
  const countDetail = `有效口播 ${totalEffective} 字（估算约 ${estimatedMinutes.toFixed(1)} 分钟；分步 ${stepCounts.join("/")}）`;
  if (!account.wordRange) {
    info("word-count", "篇幅参考", countDetail);
  } else {
    const [low, high] = account.wordRange;
    const check = totalEffective >= low && totalEffective <= high ? pass
      : totalEffective >= low * 0.9 && totalEffective <= high * 1.1 ? warn : block;
    check("word-count", "账号指定字数", `${countDetail}；目标 ${low}–${high} 字`);
  }

  // 4. 钩子层
  if (parsed.hookSection) {
    const hookText = parsed.layers.hook;
    const hookFirst = firstSentence(hookText);
    const firstLooksHeavy =
      /[0-9]|千万|百万|亿|千[百]|百[万亿]|[零一二两三四五六七八九十百千万亿]+(?:块|元|万|亿|千)/.test(
        hookFirst,
      );
    if (firstLooksHeavy) {
      warn("hook-light", "钩子首句轻量", `首句疑似堆数字：「${hookFirst}」`);
    } else {
      pass("hook-light", "钩子首句轻量", `「${hookFirst}」`);
    }
    if (/[？?]/.test(hookText) || /你/.test(hookText)) {
      pass("hook-interaction", "钩子反问拉入", "含反问/「你」互动");
    } else {
      warn("hook-interaction", "钩子反问拉入", "钩子层未见反问句或「你」互动");
    }
    const hookCta = findAllMatches(/点赞|收藏|转发|转给|评论区/g, hookText);
    if (hookCta.length) {
      warn("hook-cta", "钩子层不做转发引导", `命中：${[...new Set(hookCta)].join("、")}`);
    } else {
      pass("hook-cta", "钩子层不做转发引导", "无前置 CTA");
    }
  }

  // 5. 筹备层
  const personInSetup = [];
  if (parsed.hookSection || parsed.setupSection) {
    const hookAndSetupText = `${parsed.layers.hook}\n${parsed.layers.setup}`;
    const thirdInSetup = findAllMatches(/[他她]/g, hookAndSetupText);
    const nameRe1 = /(?:^|[，。：；、“”"'！？\s])(老[\u4e00-\u9fff])/g;
    const nameRe2 =
      /(?:^|[，。：；、“”"'！？\s])([\u4e00-\u9fff]{1,2}(?:姐|哥|叔|总|先生|女士))/g;
    for (const m of hookAndSetupText.matchAll(nameRe1)) personInSetup.push(m[1]);
    for (const m of hookAndSetupText.matchAll(nameRe2)) personInSetup.push(m[1]);
    if (thirdInSetup.length || personInSetup.length) {
      block(
        "hook-setup-person",
        "钩子/筹备不出现人物与第三人称",
        [
          thirdInSetup.length ? `第三人称 ${thirdInSetup.length} 处` : "",
          personInSetup.length ? `疑似人物名：${[...new Set(personInSetup)].join("、")}` : "",
        ]
          .filter(Boolean)
          .join("；"),
      );
    } else {
      pass("hook-setup-person", "钩子/筹备不出现人物与第三人称", "无人物名、无「他/她」");
    }
  }
  if (parsed.setupSection) {
    const setupText = parsed.layers.setup;
    if (account.launch) {
      const question = /[？?]/.test(setupText) && /自媒体|副业|账号/.test(setupText);
      (question ? pass : warn)("setup-map", "首期选题", question ? "提出起号问题" : "缺少起号问题");
    } else if (/四步|4\s*步/.test(setupText)) {
      pass("setup-map", "筹备层四步地图", "含「四步」流程预告");
    } else {
      warn("setup-map", "筹备层四步地图", "筹备层未见「四步」流程预告");
    }
    const setupFirst = firstSentence(setupText);
    if (/门槛|只剩|只要|只要求|只需/.test(setupFirst) || (account.launch && /下班/.test(setupFirst))) {
      pass("setup-threshold", "筹备层首句给门槛", `「${setupFirst}」`);
    } else {
      warn("setup-threshold", "筹备层首句给门槛", `首句未直接给门槛：「${setupFirst}」`);
    }
    const repeated = HOOK_SELLING_POINTS.filter(
      (point) => parsed.layers.hook.includes(point) && setupText.includes(point),
    );
    if (repeated.length) {
      warn("setup-repeat", "筹备层不重复钩子卖点", `重复：${repeated.join("、")}`);
    } else {
      pass("setup-repeat", "筹备层不重复钩子卖点", "未重复钩子卖点");
    }
    if (/[？?]/.test(setupText) || /[0-9]|亿|万|千万/.test(setupText)) {
      pass("setup-anchor", "筹备层数字锚点/反问", "含数字锚点或反问");
    } else {
      warn("setup-anchor", "筹备层数字锚点/反问", "未见数字锚点或反问");
    }
  }

  // 6. 「正片开始」唯一转场
  const normalizedNarration = stripWs(parsed.narration);
  const transitionCount = (normalizedNarration.match(/正片开始/g) || []).length;
  const transitionLine = account.transitionLine || TRANSITION_LINE;
  const expectedTransition = stripWs(transitionLine);
  const hasExactTransition = normalizedNarration.includes(expectedTransition);
  const step1First = parsed.steps[0] ? firstSentence(parsed.steps[0].text) : "";
  const step1FirstNormalized = stripWs(step1First);
  if (
    transitionCount !== 1 ||
    !hasExactTransition ||
    !step1FirstNormalized.startsWith(expectedTransition)
  ) {
    const reasons = [];
    if (transitionCount !== 1) reasons.push(`「正片开始」出现 ${transitionCount} 次（应为 1 次）`);
    if (!hasExactTransition) reasons.push(`缺少固定转场句「${transitionLine}」`);
    if (step1FirstNormalized.startsWith(expectedTransition) === false)
      reasons.push("固定转场句不是第一步首段");
    block("transition", "「正片开始」唯一转场", reasons.join("；"));
  } else {
    pass("transition", "「正片开始」唯一转场", "正文第一步首段，全片仅一次");
  }

  // 7. 每步悬念/互动
  const suspenseByStep = parsed.steps.map((step) => ({
    no: step.no,
    term: step.term,
    hits: findAllMatches(SUSPENSE_RE, step.text),
  }));
  const missingSuspense = suspenseByStep.filter((s) => s.hits.length === 0);
  if (parsed.steps.length && missingSuspense.length) {
    warn(
      "step-suspense",
      "每步悬念提问/互动",
      `缺少：${missingSuspense.map((s) => `第${s.no}步`).join("、")}`,
    );
  } else if (parsed.steps.length) {
    pass("step-suspense", "每步悬念提问/互动", "四步均有悬念/反问");
  }
  if (parsed.steps.length === 4) {
    const min = Math.min(...stepCounts);
    if (min === 0) {
      block("step-balance", "正文完整性", "存在没有口播的步骤");
    } else {
      pass("step-balance", "正文完整性", `字数 ${stepCounts.join("/")}`);
    }
  }
  if (parsed.bodySection) {
    if (account.growth) {
      const personal = /我/.test(parsed.layers.body);
      (personal ? pass : warn)("body-first-person", "成长记录第一人称", personal ? "正文含「我」自述" : "未见第一人称自述");
    } else if (/他/.test(parsed.layers.body)) {
      pass("body-third-person", "故事第三人称「他」", "正文含「他」叙述");
    } else {
      warn("body-third-person", "故事第三人称「他」", "正文未见第三人称「他」");
    }
  }

  // 8. 收尾层 CTA
  if (parsed.outroSection) {
    const outro = parsed.layers.outro;
    const missing = [];
    if (!/[？?]/.test(outro)) missing.push("评论区提问");
    if (!/评论区|评论/.test(outro)) missing.push("评论区引导");
    if (!/转给|转发|分享/.test(outro)) missing.push("定向转发");
    if (!/收藏|清单/.test(outro)) missing.push("收藏/清单");
    if (missing.length) {
      warn("outro-cta", "收尾层互动 CTA", `缺少：${missing.join("、")}`);
    } else {
      pass("outro-cta", "收尾层互动 CTA", "提问 + 评论 + 转发 + 收藏齐全");
    }
  }

  // 9. 自查清单
  const checklistName = (account.checklistHeading || "## 附：防骗自查清单").replace(
    /^##\s*附：/,
    "",
  );
  if (!parsed.checklistSection) {
    block("checklist", checklistName, `缺少 \`${account.checklistHeading || "## 附：防骗自查清单"}\``);
  } else {
    const checklistLines = parsed.checklistSection.lines;
    const items = checklistLines.filter((line) =>
      /^\s*-\s*\[[ xX]\]/.test(line),
    );
    const hasDisclaimer = checklistLines.some((line) =>
      stripWs(line).includes(stripWs(account.disclaimer)),
    );
    const reasons = [];
    if (items.length < 4 || items.length > 6) reasons.push(`条目 ${items.length} 条（应为 4–6 条）`);
    if (!hasDisclaimer) reasons.push("缺少固定免责声明");
    if (reasons.length) {
      warn("checklist", checklistName, reasons.join("；"));
    } else {
      pass("checklist", checklistName, `${items.length} 条 + 固定免责声明`);
    }
  }

  // 10. 平台发布文案与首评
  if (!parsed.platformSection) {
    block(
      "platforms",
      "平台发布文案",
      "缺少 `## 附：平台发布文案（不朗读 · 不进入配音与时间轴）`",
    );
  } else {
    const issues = [];
    for (const platform of account.platforms) {
      const entry = parsed.platformInfo.platforms[platform];
      if (!entry) {
        block("platform-missing", "平台发布文案", `缺少平台小节：### ${platform}`);
        continue;
      }
      if (!entry.title) issues.push(`${platform} 缺标题`);
      if (!entry.body) issues.push(`${platform} 缺正文`);
      if (!entry.tagsRaw) issues.push(`${platform} 缺标签`);
      const titleLimit = TITLE_LIMITS[platform];
      if (entry.title && titleLimit && effectiveCount(entry.title) > titleLimit) {
        issues.push(`${platform} 标题 ${effectiveCount(entry.title)} 字（建议 ≤${titleLimit}）`);
      }
      if (entry.tagsRaw) {
        const tags = entry.tagsRaw.match(/#[^\s#]+/g) || [];
        if (tags.length < 3 || tags.length > 6) {
          issues.push(`${platform} 标签 ${tags.length} 个（应为 3–6）`);
        }
      }
      if (
        entry.body &&
        !stripWs(entry.body).includes(stripWs(account.disclaimer))
      ) {
        issues.push(`${platform} 正文缺固定免责声明`);
      }
    }
    if (issues.length) {
      warn("platforms", "平台发布文案", issues.join("；"));
    } else {
      pass(
        "platforms",
        "平台发布文案",
        `${account.platforms.join(" / ")} 三件套齐全且含免责声明`,
      );
    }
    const pinned = parsed.platformInfo.pinned;
    if (!pinned) {
      block("pinned", "首评（发布后置顶）", "缺少 `### 首评（发布后置顶）`");
    } else {
      const issues = [];
      if (pinned.numberedCount < 4 || pinned.numberedCount > 6) {
        issues.push(`编号清单 ${pinned.numberedCount} 条（应为 4–6 条）`);
      }
      if (!/[？?]/.test(pinned.text)) issues.push("缺少互动提问");
      if (!stripWs(pinned.text).includes(stripWs(account.disclaimer))) {
        issues.push("缺少固定免责声明");
      }
      if (issues.length) {
        warn("pinned", "首评（发布后置顶）", issues.join("；"));
      } else {
        pass("pinned", "首评（发布后置顶）", `${pinned.numberedCount} 条清单 + 提问 + 免责声明`);
      }
    }
  }

  // 11. 内部结构术语上屏
  const scanLines = scanContentLines(parsed);
  const internalHits = [];
  for (const line of scanLines) {
    const matches = findAllMatches(INTERNAL_TERMS, line);
    if (matches.length) {
      const idx = line.search(new RegExp(INTERNAL_TERMS.source));
      internalHits.push(`${matches[0]}（${bodySnippet(line, idx, 10)}）`);
    }
  }
  if (internalHits.length) {
    block(
      "internal-terms",
      "内部结构术语不上屏",
      `命中 ${internalHits.length} 处：${internalHits.slice(0, 4).join("；")}`,
    );
  } else {
    pass("internal-terms", "内部结构术语不上屏", "正文/附录未出现内部术语");
  }

  // 12. 合规禁词
  const contentText = scanLines.join("\n");
  const blockHits = [...new Set(findAllMatches(COMPLIANCE_BLOCK, contentText))];
  const warnHits = [...new Set(findAllMatches(COMPLIANCE_WARN, contentText))];
  if (blockHits.length) {
    block("compliance-block", "合规阻断词", `命中：${blockHits.join("、")}`);
  } else if (warnHits.length) {
    warn("compliance-warn", "合规告警词", `命中：${warnHits.join("、")}`);
  } else {
    pass("compliance", "合规禁词", "未命中阻断/告警词");
  }

  // 13. 固定免责声明
  if (stripWs(contentText).includes(stripWs(account.disclaimer))) {
    pass("disclaimer", "固定免责声明", "原文保留");
  } else {
    block("disclaimer", "固定免责声明", `未找到原文：${account.disclaimer}`);
  }

  // 14. 与 visual-script.json 一致性（若提供）
  if (visualNarration !== null) {
    const left = stripWs(parsed.narration);
    const right = stripWs(visualNarration);
    if (left === right) {
      pass("visual-sync", "与 visual-script.json 一致", visualPathLabel || "shots[].narration 拼接逐字一致");
    } else {
      let i = 0;
      while (i < left.length && i < right.length && left[i] === right[i]) i += 1;
      warn(
        "visual-sync",
        "与 visual-script.json 一致",
        `不一致（script ${left.length} 字 / visual ${right.length} 字；首个差异在第 ${i + 1} 字：script「${left.slice(i, i + 16)}」vs visual「${right.slice(i, i + 16)}」）；需按 script.md 同步 visual-script.json`,
      );
    }
  }

  // 指标（供 AI 与报告参考）
  const sentences = parsed.narration
    .split(/[。！？!?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceLengths = sentences.map((s) => [...s.replace(/\s+/g, "")].length);
  const avgSentence = sentenceLengths.length
    ? sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length
    : 0;
  const longestSentence = sentenceLengths.length ? Math.max(...sentenceLengths) : 0;
  const questionCount = (parsed.narration.match(/[？?]/g) || []).length;
  const interactionHits = findAllMatches(
    /你猜|换作是你|品出味道|你心动|你敢/g,
    parsed.narration,
  );
  const metrics = {
    layerCounts,
    stepCounts,
    totalEffective,
    estimatedMinutes,
    avgSentence: Number(avgSentence.toFixed(1)),
    longestSentence,
    questionCount,
    interactionHits,
  };

  const summary = checks.some((c) => c.status === "BLOCK")
    ? "BLOCK"
    : checks.some((c) => c.status === "WARN")
      ? "WARN"
      : "PASS";
  const counts = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    WARN: checks.filter((c) => c.status === "WARN").length,
    BLOCK: checks.filter((c) => c.status === "BLOCK").length,
    INFO: checks.filter((c) => c.status === "INFO").length,
  };
  return { parsed, checks, summary, counts, metrics };
}

function buildSharedContext({ slug, account, scriptText, referenceText, referenceLabel }) {
  const checklistHeading = account.checklistHeading || "## 附：防骗自查清单";
  const stepTermsLine =
    ["一", "二", "三", "四"]
      .map((cjk) => account.stepTerms?.[`第${cjk}步`])
      .filter(Boolean)
      .join(" / ") || "识局 / 拆链 / 留证 / 设防";
  const transitionLine = account.transitionLine || TRANSITION_LINE;
  const rules = [
    `账号：${account.typeName || "反诈 / 黑灰产揭露"}（${slug}）；1920x1080 / 30fps；${account.wordRange ? "账号指定字数：" + account.wordRange.join("–") + " 字。" : "篇幅按本期明确要求确定，未指定时按内容安排，不按字数或估算时长判定合格。"}`,
    "`>` 开头的引用块是制作批注，不朗读、不上屏；`## 附：…自查清单` 与 `## 附：平台发布文案` 不朗读但需按规则检查。",
    "",
    "【v12 悬念互动版模式硬规则】",
    `1. 固定四层骨架，顺序不可变：钩子层 → 筹备层 → 干货层四步（${stepTermsLine}）→ 收尾层。`,
    "2. 钩子层（前 5 秒完播）：首句只放轻量钩子（不堆高潮数字、不出现具体人物与第三人称、不放「正片开始」）；第二拍给工具/成本反差；再用反问拉入 + 案例结果数字 + 一个「为什么」的悬念；钩子层不做转发/收藏/评论引导。",
    account.launch
      ? "3. 筹备层：交代下班时间的限制，提出起号难题。四步用正文结构体现，不必口头预告。"
      : "3. 筹备层：首句只给门槛，不重复钩子已说过的卖点（如「不用露脸、不找客户、不投广告」）；给四步地图 + 一个数字锚点/反问；不出现具体人物与第三人称；每层只给新信息。",
    `4. 「正片开始」转场：筹备层全部说完后，正文第一镜固定口播「${transitionLine}」，全片只出现这一次。`,
    account.growth
      ? "5. 干货层：在职程序员第一人称自述，四步各留一问。让新手带走一个具体动作，不能虚构收益或履历。"
      : "5. 干货层：人物随出场交代身份；案例故事统一第三人称「他」，「你」只用于互动、反问和提醒；每步至少留一个悬念提问或选择题（先让观众猜、下一段揭晓），善用「换作是你」「你猜」「这句话，你品出味道了吗？」；保留避坑点、阶段盘点与清算；四步各有作用，按内容安排详略。",
    `6. 收尾层：举一反三 + 极简记忆句 + 评论区提问 + 定向转发 + 收藏清单；\`${checklistHeading}\` 4–6 条，不朗读；固定免责声明原文保留。`,
    "7. 平台发布文案（不朗读）：抖音 / 小红书 / 视频号 / YouTube Shorts 各写「标题 / 正文 / 标签」；标题带 1 个核心数字或反常识点、不做标题党（抖音/小红书约 20 字内，视频号约 18 字内）；正文 2–4 句、末尾原样附固定免责声明；标签 3–6 个 `#话题`；另附 `### 首评（发布后置顶）`：一句引入 + 4–6 条编号清单 + 一句互动提问 + 固定免责声明。",
    "8. 合规与事实：不改事实、不编数字，保留金额/时间/人数/道具/人物身份锚点；禁用「涉诈 / 判刑 / 洗钱 / 诈骗团伙 / 稳赚 / 包过 / 保本 / 零风险 / 必爆 / 单日入千 / 一定能追回 / 加微信 / 加QQ / Telegram / 私下交易 / 规避风控」等表达；屏上文案、口播与发布文案不得出现内部结构术语（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜）。",
    "9. 口播要口语化、短句、有自然标点，适合配音与字幕断句。",
  ].join("\n");
  const referenceBlock = referenceText
    ? `\n【风格参考：已验收定稿 ${referenceLabel}（只作为模式、易懂、感情互动水准的标杆，不要照抄内容）】\n<<<REFERENCE_SCRIPT>>>\n${referenceText}\n<<<REFERENCE_SCRIPT_END>>>\n`
    : "";
  return [
    "你是中文短视频口播文案的审稿专家。",
    rules,
    "",
    `固定免责声明：${account.disclaimer}`,
    referenceBlock,
    `【待审文案 script.md（${slug}）】`,
    "<<<TARGET_SCRIPT>>>",
    scriptText,
    "<<<TARGET_SCRIPT_END>>>",
    "",
  ].join("\n");
}

function buildReviewerR1Prompt(context) {
  return `${context}
【你的身份】审查模型。请独立审查上面的 script.md，不要参考任何其他模型的意见。

只审三件事：
A. 模式一致性：是否逐条符合上面的 v12 悬念互动版模式（四层骨架、钩子 5 秒结构、筹备层不重复卖点、正片开始唯一转场、四步各自悬念与互动、收尾 CTA、附录清单与平台文案、合规禁词、事实不改）。
B. 是否易懂：口语化程度、句子长短、指代是否清楚、数字是否有参照、有没有绕口/抽象/重复/理解门槛过高的地方。
C. 感情与互动：叙事张力、悬念节奏、冷峻克制的纪实感，以及反问、「换作是你」「你猜」「这句话，你品出味道了吗？」、评论区提问等互动；参考 ep-01 的水准。

【重要原则】
- 如果某一部分已经足够好，请直接保留，不要为了提意见而强行修改。
- 不要为了改而改；优先最小必要改动，保住原文的锐气、网感与节奏，绝不要改写成四平八稳、没有吸引力的“正确废话”。
- 只改真正有问题的句子；不改事实、数字、人物、金额、时间与免责声明。

【输出格式（中文，简洁，不要空话）】
第一行：评分：模式 X/10｜易懂 X/10｜感情互动 X/10｜总体 PASS/WARN/BLOCK
## 模式一致性
（逐条说是否一致；无问题就写“一致”）
## 易懂
（指出具体句子与原因；顺畅就写“已足够易懂”）
## 感情与互动
（指出强弱项；够好就写“已足够好”）
## 问题清单
- [BLOCK|WARN] 位置（引用原句 ≤30 字）→ 问题 → 最小修改建议
（没有真问题就写“无必须修改的问题”，不要凑数）
## 必须保留
- 写得好的原句摘录，并明确标注“这些不要动”
`;
}

function buildChallengerR1Prompt(context) {
  return `${context}
【你的身份】对抗质疑模型。请独立审查上面的 script.md，不要参考任何其他模型的意见。

只审三件事：
A. 模式一致性：是否逐条符合上面的 v12 悬念互动版模式（四层骨架、钩子 5 秒结构、筹备层不重复卖点、正片开始唯一转场、四步各自悬念与互动、收尾 CTA、附录清单与平台文案、合规禁词、事实不改）。
B. 是否易懂：口语化程度、句子长短、指代是否清楚、数字是否有参照、有没有绕口/抽象/重复/理解门槛过高的地方。
C. 感情与互动：叙事张力、悬念节奏、冷峻克制的纪实感，以及反问、「换作是你」「你猜」「这句话，你品出味道了吗？」、评论区提问等互动；参考 ep-01 的水准。

【重要原则】
- 请格外挑剔：指出一切模式偏差、说教感、像 AI 生成的空话、为模式而模式、以及节奏被拖慢的地方。
- 如果某一部分已经足够好，也要明确说“保持原样”，不要为了提意见而强行修改；不要改事实、数字、人物、金额、时间与免责声明。

【输出格式（中文，简洁，不要空话）】
第一行：评分：模式 X/10｜易懂 X/10｜感情互动 X/10｜总体 PASS/WARN/BLOCK
## 模式一致性
## 易懂
## 感情与互动
## 问题清单
- [BLOCK|WARN] 位置（引用原句 ≤30 字）→ 问题 → 最小修改建议
（没有真问题就写“无必须修改的问题”，不要凑数）
## 必须保留
- 写得好的原句摘录，并明确标注“这些不要动”
`;
}

function buildChallengerChallengePrompt({ context, reviewerR1, challengerR1 }) {
  return `${context}
【你的身份】对抗质疑模型。当前是第 2 轮（最后一轮对抗）：请对审查模型的第 1 轮意见逐条交叉质疑。这是多方互评，不是改写任务，不要把所有建议都说成必须改。

【审查模型的第 1 轮意见】
<<<REVIEWER_R1>>>
${reviewerR1}
<<<REVIEWER_R1_END>>>

【你自己的第 1 轮意见】
<<<CHALLENGER_R1>>>
${challengerR1}
<<<CHALLENGER_R1_END>>>

【任务】
1. 逐条回应审查模型问题清单中的每一条建议：给出 ACCEPT（采纳）/ REJECT（反对）/ AMEND（修正后采纳）+ 一句理由。
2. 特别指出：
   - 哪些建议是为了改而改、会磨平锐气/网感/节奏、过度修改，或误判了模式；
   - 哪些建议本身方向对但措辞会变得平淡，给出更有味道的改法。
3. 不要为了反对而反对；审查模型说得对的要明确接受。你自己第 1 轮里如果有不准确的地方，也直接承认。
4. 最后给出你坚持的「最小必要修改清单」：只列真正值得改的条目（引用原句 ≤30 字 → 改成什么 → 理由）；如果原文无需修改，就写「无需修改」。
5. 不改事实、数字、人物、金额、时间与免责声明。

【输出格式（中文，简洁）】
## 对审查模型意见的逐条回应
- 建议 X：ACCEPT/REJECT/AMEND — 理由
## 为了改而改 / 会磨平锐气的地方
...
## 我的最小必要修改清单
- 原句 → 建议改为 → 理由
`;
}

function buildReviewerFinalPrompt({
  context,
  reviewerR1,
  challengerR1,
  challengerChallenge,
  includeChallenge,
}) {
  const challengeBlock = includeChallenge
    ? `\n【对抗模型的第 2 轮质疑（含逐条回应与最小必要修改清单）】\n<<<CHALLENGER_R2>>>\n${challengerChallenge}\n<<<CHALLENGER_R2_END>>>\n`
    : "";
  return `${context}
【你的身份】审查模型。现在是定稿环节：综合两轮意见，做最小必要修订，产出「最佳文案」完整版。

【你自己的第 1 轮意见】
<<<REVIEWER_R1>>>
${reviewerR1}
<<<REVIEWER_R1_END>>>

【对抗模型的第 1 轮独立审查】
<<<CHALLENGER_R1>>>
${challengerR1}
<<<CHALLENGER_R1_END>>>
${challengeBlock}
【任务】
1. 先简短回应审查模型的质疑（包括它第 1 轮里你不认同的建议）：合理就采纳，不合理就驳回并给一句理由。不要为了迎合而全盘接受，也不要为了坚持而拒绝好建议。
2. 在原始 script.md 基础上做最小必要修订，产出完整「最佳文案」：保留原文 Markdown 结构（标题、四层、四步、附录自查清单、平台发布文案与首评），未改动处原样保留；不得改动事实、数字、人物、金额、时间与固定免责声明。
3. 再次提醒：如果某一部分已经足够好，请直接保留，不要为了改而强行修改；保住原文的锐气、网感与节奏，避免改写成四平八稳的正确废话。
4. 把完整最佳文案放在 \`<<<SCRIPT_BEGIN>>>\` 与 \`<<<SCRIPT_END>>>\` 之间（必须是可独立保存的完整 script.md，禁止用省略号省略）。
5. \`<<<SCRIPT_END>>>\` 之后依次输出：
## 改动清单
- 原文 → 新文 → 一句理由（逐条；未改处不要列）
## 保留说明
- 刻意保留的好句子/段落及理由
`;
}

function buildChallengerVerdictPrompt({ context, finalScript, challengerR1, challengerChallenge }) {
  const challengeBlock = challengerChallenge
    ? `\n【你自己的第 2 轮质疑】\n<<<CHALLENGER_R2>>>\n${challengerChallenge}\n<<<CHALLENGER_R2_END>>>\n`
    : "";
  return `${context}
【你的身份】对抗质疑模型。请对审查模型产出的「最佳文案」做终审（只审不改，不要输出改写稿，也不要为了改而改）。

【你第 1 轮的审查意见】
<<<CHALLENGER_R1>>>
${challengerR1}
<<<CHALLENGER_R1_END>>>
${challengeBlock}
【审查模型产出的最佳文案】
<<<REVISED_SCRIPT>>>
${finalScript}
<<<REVISED_SCRIPT_END>>>

【终审检查项】
1. 事实核对：与原始 script.md 相比，事实、数字、人物身份、金额、时间、固定免责声明是否被改动或丢失（逐项核对，任何改动都要指出）。
2. 模式一致性：四层骨架、钩子 5 秒结构、筹备层不重复卖点、正片开始唯一转场、四步各自悬念与互动、收尾 CTA、平台文案与首评。
3. 易懂与感情互动：是否比原稿更好；有没有被改平淡、磨平锐气或变成说教。

【输出格式（中文，简洁）】
第一行：终审：PASS/WARN/BLOCK
## 必须修正（仅 BLOCK 级）
- 引用原句 → 问题（没有问题写“无”）
## 建议（非必须）
- （没有写“无”）
## 是否比原稿更好：是/否/持平
- 一句理由
`;
}

function parseOpencodeEvents(stdout) {
  const texts = [];
  const errors = [];
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    let event;
    try {
      event = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (event.type === "text" && event.part?.text) texts.push(event.part.text);
    if (event.type === "error") {
      const err = event.error || {};
      const message =
        err.data?.message || err.message || err.name || "unknown error";
      errors.push(String(message));
    }
  }
  return { text: texts.join("").trim(), errors };
}

function resolveOpencodeBin() {
  if (process.env.OPENCODE_BIN) return process.env.OPENCODE_BIN;
  const exe =
    process.platform === "win32" ? "opencode.exe" : "opencode";
  const local = path.join(os.homedir(), ".opencode", "bin", exe);
  return fs.existsSync(local) ? local : "opencode";
}

const activeChildren = new Set();

function killActiveChildren() {
  for (const child of activeChildren) {
    try {
      child.kill();
    } catch {
      // 子进程可能已退出
    }
  }
  activeChildren.clear();
}

function callOpencode({ model, prompt, timeoutMs }) {
  const promptFile = path.join(
    os.tmpdir(),
    `review-script-${process.pid}-${crypto.randomUUID()}.md`,
  );
  fs.writeFileSync(promptFile, prompt, "utf8");
  const args = [
    "run",
    "--pure",
    "--agent",
    "plan",
    "--model",
    model,
    "--format",
    "json",
    "--dir",
    ROOT_DIR,
    "请不要使用任何工具，只阅读附件中的提示并按要求直接输出结果。",
    "-f",
    promptFile,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(resolveOpencodeBin(), args, {
      cwd: ROOT_DIR,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    activeChildren.add(child);
    let stdout = "";
    let stderr = "";
    let settled = false;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      activeChildren.delete(child);
      fs.rmSync(promptFile, { force: true });
      fn(value);
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (err) => finish(reject, err));
    child.on("close", (code) => {
      if (timedOut) {
        finish(reject, new Error(`调用超时（${Math.round(timeoutMs / 1000)}s）`));
        return;
      }
      const { text, errors } = parseOpencodeEvents(stdout);
      if (!text) {
        const detail =
          errors[0] || stderr.trim().slice(-500) || `无输出（exit ${code}）`;
        finish(
          reject,
          new Error(`${detail}${errors.length > 1 ? `（共 ${errors.length} 条错误）` : ""}`),
        );
        return;
      }
      finish(resolve, text);
    });
  });
}

function parseScores(text) {
  if (!text) return null;
  const m = text.match(
    /评分[：:]\s*模式\s*(\d+(?:\.\d+)?)\s*\/\s*10\s*[｜|]\s*易懂\s*(\d+(?:\.\d+)?)\s*\/\s*10\s*[｜|]\s*(?:感情互动|感情与互动)\s*(\d+(?:\.\d+)?)\s*\/\s*10\s*[｜|]\s*总体\s*(PASS|WARN|BLOCK)/i,
  );
  if (!m) return null;
  return {
    mode: Number(m[1]),
    clarity: Number(m[2]),
    emotion: Number(m[3]),
    overall: m[4].toUpperCase(),
  };
}

function parseVerdict(text) {
  if (!text) return null;
  const patterns = [
    /终审[：:]\s*(PASS|WARN|BLOCK)/i,
    /终审结论[^\n]{0,24}?(PASS|WARN|BLOCK)/i,
    /总体\s*(PASS|WARN|BLOCK)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

function parseBetter(text) {
  if (!text) return null;
  const m = text.match(/是否比原稿更好[：:]\s*(是|否|持平)/);
  return m ? m[1] : null;
}

function extractRevisedScript(text) {
  if (!text) return null;
  const marker = text.match(
    /<<<SCRIPT_BEGIN>>>\s*([\s\S]*?)\s*<<<SCRIPT_END>>>/,
  );
  if (marker && marker[1].trim()) {
    return `${marker[1].trim()}\n`;
  }
  const blocks = [...text.matchAll(/```(?:markdown|md)?\s*\n([\s\S]*?)```/g)].map(
    (m) => m[1].trim(),
  );
  const candidate = blocks
    .filter((b) => b.includes("## ") && /钩子层|筹备层|收尾层/.test(b))
    .sort((a, b) => b.length - a.length)[0];
  return candidate ? `${candidate}\n` : null;
}

function escapeCell(value) {
  return String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\n+/g, " ");
}

function renderCheckTable(analysis) {
  const lines = [
    "| 规则 | 结果 | 说明 |",
    "| :--- | :--- | :--- |",
  ];
  for (const check of analysis.checks) {
    if (check.status === "INFO") continue;
    lines.push(
      `| ${escapeCell(check.label)} | ${check.status} | ${escapeCell(check.detail)} |`,
    );
  }
  return lines.join("\n");
}

function renderMetrics(metrics) {
  const layers = Object.entries(metrics.layerCounts)
    .map(([k, v]) => `${k} ${v}`)
    .join(" / ");
  const hits = metrics.interactionHits.length
    ? [...new Set(metrics.interactionHits)].join("、")
    : "无";
  return [
    `- 有效口播：${metrics.totalEffective} 字（估算约 ${metrics.estimatedMinutes.toFixed(1)} 分钟）`,
    `- 分层字数：${layers}`,
    `- 分步字数：${metrics.stepCounts.join(" / ")}`,
    `- 句长：平均 ${metrics.avgSentence} 字，最长 ${metrics.longestSentence} 字`,
    `- 问号 ${metrics.questionCount} 个；互动词（你猜/换作是你/品出味道/你心动/你敢）${metrics.interactionHits.length} 处：${hits}`,
  ].join("\n");
}

function buildMarkdownReport({
  targetRel,
  slug,
  episodeId,
  reviewerModel,
  challengerModel,
  rounds,
  localOnly,
  analysis,
  reviewedAnalysis,
  reviewedPathRel,
  ai,
  aiError,
  startedAt,
}) {
  const lines = [];
  lines.push(`# script.md 校验报告 — ${slug} / ${episodeId}`);
  lines.push("");
  lines.push(`- 校验对象：\`${targetRel}\``);
  lines.push(`- 校验时间：${startedAt}`);
  lines.push(
    `- 模型：审查模型 \`${reviewerModel}\`；对抗模型 \`${challengerModel}\``,
  );
  lines.push(
    `- 对抗轮数：${localOnly ? 0 : rounds}（硬上限 ${MAX_ROUNDS} 轮，避免把文案锐气磨平）`,
  );
  lines.push("");
  lines.push("## 一、本地规则校验（确定性）");
  lines.push("");
  lines.push(
    `总体：**${analysis.summary}**（PASS ${analysis.counts.PASS} / WARN ${analysis.counts.WARN} / BLOCK ${analysis.counts.BLOCK}）`,
  );
  lines.push("");
  lines.push(renderCheckTable(analysis));
  lines.push("");
  lines.push("### 指标");
  lines.push("");
  lines.push(renderMetrics(analysis.metrics));
  lines.push("");

  if (localOnly) {
    lines.push("## 二、AI 互评");
    lines.push("");
    lines.push("已按 `--local-only` 跳过 AI 调用。");
    lines.push("");
    return lines.join("\n");
  }

  lines.push("## 二、AI 双模型互评");
  lines.push("");
  if (aiError) {
    lines.push(`**AI 调用失败（本地校验结果仍有效）**：${aiError}`);
    lines.push("");
    lines.push("排查建议：");
    lines.push("- OpenCode 套餐付费模型需要 API Key：在仓库根 `.env` 中填入 `OPENCODE_API_KEY=...`（见 `.env.example`），或先执行 `opencode auth login`。");
    lines.push("  仅当 `OPENCODE_API_KEY` 已配置时，`opencode-go/claude-haiku-5-5` 与 `opencode-go/deepseek-v4.1-flash` 才会出现在 OpenCode 模型列表中。");
    lines.push("- 如需临时换用其他可用模型：`--reviewer-model <id>` / `--challenger-model <id>`（或环境变量 `SCRIPT_REVIEW_REVIEWER_MODEL` / `SCRIPT_REVIEW_CHALLENGER_MODEL`）。");
    lines.push("- 可用 `node scripts/review-script.mjs <slug> <episode> --local-only` 只跑本地校验。");
    lines.push("");
    return lines.join("\n");
  }

  const reviewerScores = parseScores(ai.reviewerR1);
  const challengerScores = parseScores(ai.challengerR1);
  lines.push("### 评分对比");
  lines.push("");
  lines.push("| 模型 | 模式一致性 | 易懂 | 感情互动 | 总体 |");
  lines.push("| :--- | :--- | :--- | :--- | :--- |");
  lines.push(`| 审查模型（\`${reviewerModel}\`） | ${reviewerScores ? `${reviewerScores.mode}/10 | ${reviewerScores.clarity}/10 | ${reviewerScores.emotion}/10 | ${reviewerScores.overall}` : "见原文 | 见原文 | 见原文 | 见原文"} |`);
  lines.push(`| 对抗模型（\`${challengerModel}\`） | ${challengerScores ? `${challengerScores.mode}/10 | ${challengerScores.clarity}/10 | ${challengerScores.emotion}/10 | ${challengerScores.overall}` : "见原文 | 见原文 | 见原文 | 见原文"} |`);
  lines.push("");

  lines.push("### 第 1 轮：独立审查");
  lines.push("");
  lines.push(`#### 审查模型（\`${reviewerModel}\`）`);
  lines.push("");
  lines.push(ai.reviewerR1);
  lines.push("");
  lines.push(`#### 对抗模型（\`${challengerModel}\`）`);
  lines.push("");
  lines.push(ai.challengerR1);
  lines.push("");

  lines.push("### 第 2 轮：交叉质疑与定稿");
  lines.push("");
  if (ai.challengerChallenge) {
    lines.push(`#### 对抗模型（\`${challengerModel}\`）对审查模型的逐条质疑`);
    lines.push("");
    lines.push(ai.challengerChallenge);
    lines.push("");
  } else {
    lines.push("（`--rounds 1`：跳过交叉质疑，直接由审查模型综合两份独立意见定稿）");
    lines.push("");
  }
  lines.push(`#### 审查模型（\`${reviewerModel}\`）回应 + 最佳文案`);
  lines.push("");
  lines.push(ai.reviewerFinal);
  lines.push("");

  lines.push(`### 终审（\`${challengerModel}\`）`);
  lines.push("");
  lines.push(ai.challengerVerdict);
  lines.push("");
  const verdict = parseVerdict(ai.challengerVerdict);
  const better = parseBetter(ai.challengerVerdict);
  lines.push(
    `终审结论：**${verdict || "未解析"}**；是否比原稿更好：**${better || "未解析"}**`,
  );
  lines.push("");

  lines.push("## 三、AI 建议稿复检");
  lines.push("");
  if (reviewedAnalysis) {
    lines.push(
      `建议稿本地规则复检：**${reviewedAnalysis.summary}**（PASS ${reviewedAnalysis.counts.PASS} / WARN ${reviewedAnalysis.counts.WARN} / BLOCK ${reviewedAnalysis.counts.BLOCK}）`,
    );
    lines.push("");
    lines.push(renderCheckTable(reviewedAnalysis));
    lines.push("");
    if (reviewedPathRel) {
      lines.push(`建议稿已保存：\`${reviewedPathRel}\`（未覆盖 \`script.md\`）。`);
      lines.push("");
      lines.push("确认后请手动替换 `script.md`，并按仓库流程同步 `visual-script.json` 与后续增量配音/渲染。");
      lines.push("");
    }
  } else {
    lines.push("未能从审查模型输出中提取到完整最佳文案（缺少 `<<<SCRIPT_BEGIN>>>` / `<<<SCRIPT_END>>>` 标记或完整 Markdown 代码块）。");
    lines.push("");
  }
  return lines.join("\n");
}

function loadVisualNarration(episodeDir) {
  const visualPath = path.join(episodeDir, "visual-script.json");
  if (!fs.existsSync(visualPath)) return { visualNarration: null, visualPathLabel: "" };
  try {
    const visual = JSON.parse(readText(visualPath));
    const shots = Array.isArray(visual.shots) ? visual.shots : [];
    const narration = shots.map((shot) => shot.narration || "").join("");
    return {
      visualNarration: narration,
      visualPathLabel: `与 ${rel(visualPath)} 的 shots[].narration 拼接逐字一致`,
    };
  } catch {
    return {
      visualNarration: null,
      visualPathLabel: "",
    };
  }
}

async function runAiReview({
  slug,
  account,
  scriptText,
  referenceText,
  referenceLabel,
  reviewerModel,
  challengerModel,
  rounds,
  timeoutMs,
}) {
  const context = buildSharedContext({
    slug,
    account,
    scriptText,
    referenceText,
    referenceLabel,
  });
  const logCall = (label, model, fn) => {
    const started = Date.now();
    console.log(`[AI] ${label} · ${model} ...`);
    return fn().then(
      (text) => {
        console.log(
          `[AI] ${label} 完成（${((Date.now() - started) / 1000).toFixed(1)}s，${text.length} 字）`,
        );
        return text;
      },
      (err) => {
        throw new Error(`${label}（${model}）：${err.message}`);
      },
    );
  };

  let reviewerR1;
  let challengerR1;
  try {
    reviewerR1 = await logCall("第 1 轮·审查模型独立审查", reviewerModel, () =>
      callOpencode({
        model: reviewerModel,
        prompt: buildReviewerR1Prompt(context),
        timeoutMs,
      }),
    );
    challengerR1 = await logCall("第 1 轮·对抗模型独立审查", challengerModel, () =>
      callOpencode({
        model: challengerModel,
        prompt: buildChallengerR1Prompt(context),
        timeoutMs,
      }),
    );
  } catch (err) {
    killActiveChildren();
    throw err;
  }

  let challengerChallenge = null;
  if (rounds >= 2) {
    challengerChallenge = await logCall(
      "第 2 轮·对抗模型质疑审查意见",
      challengerModel,
      () =>
        callOpencode({
          model: challengerModel,
          prompt: buildChallengerChallengePrompt({
            context,
            reviewerR1,
            challengerR1,
          }),
          timeoutMs,
        }),
    );
  }

  const reviewerFinal = await logCall(
    rounds >= 2 ? "第 2 轮·审查模型回应并产出最佳文案" : "定稿·审查模型产出最佳文案",
    reviewerModel,
    () =>
      callOpencode({
        model: reviewerModel,
        prompt: buildReviewerFinalPrompt({
          context,
          reviewerR1,
          challengerR1,
          challengerChallenge: challengerChallenge || "",
          includeChallenge: rounds >= 2 && Boolean(challengerChallenge),
        }),
        timeoutMs,
      }),
  );

  const finalCopy = extractRevisedScript(reviewerFinal);
  let challengerVerdict = "";
  if (finalCopy) {
    challengerVerdict = await logCall(
      "终审·对抗模型检查最佳文案",
      challengerModel,
      () =>
        callOpencode({
          model: challengerModel,
          prompt: buildChallengerVerdictPrompt({
            context,
            finalScript: finalCopy,
            challengerR1,
            challengerChallenge: challengerChallenge || "",
          }),
          timeoutMs,
        }),
    );
  }

  return {
    reviewerR1,
    challengerR1,
    challengerChallenge,
    reviewerFinal,
    finalCopy,
    challengerVerdict,
  };
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (args.positional.length === 0) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  let scriptPath;
  let slug;
  let episodeId;
  if (args.positional.length >= 2) {
    slug = args.positional[0];
    episodeId = args.positional[1];
    scriptPath = path.join(
      ROOT_DIR,
      "accounts",
      slug,
      "episodes",
      episodeId,
      "script.md",
    );
  } else {
    scriptPath = path.resolve(process.cwd(), args.positional[0]);
  }
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`找不到 script.md: ${rel(scriptPath)}`);
  }
  const episodeDir = path.dirname(scriptPath);
  if (!slug || !episodeId) {
    const match = rel(scriptPath).match(
      /^accounts\/([^/]+)\/episodes\/([^/]+)\/script\.md$/,
    );
    if (match) {
      [, slug, episodeId] = match;
    } else {
      throw new Error(
        "无法从路径推断账号与期数，请用 `node scripts/review-script.mjs <slug> <episode-id>` 调用",
      );
    }
  }
  if (!fs.existsSync(path.join(ROOT_DIR, "accounts", slug, "AGENTS.md"))) {
    throw new Error(`找不到账号规范: accounts/${slug}/AGENTS.md`);
  }
  const scriptText = readText(scriptPath);
  const account = loadAccountConfig(slug, episodeId, scriptText);
  const visualInfo = loadVisualNarration(episodeDir);
  const outDir = args.out
    ? path.resolve(ROOT_DIR, args.out)
    : path.join(episodeDir, "out");
  fs.mkdirSync(outDir, { recursive: true });

  let referenceText = "";
  let referenceLabel = "";
  let referencePath = null;
  if (args.reference) {
    referencePath = path.resolve(ROOT_DIR, args.reference);
  } else if (episodeId !== "ep-01") {
    referencePath = path.join(
      ROOT_DIR,
      "accounts",
      slug,
      "episodes",
      "ep-01",
      "script.md",
    );
  }
  if (referencePath && fs.existsSync(referencePath)) {
    if (path.resolve(referencePath) === path.resolve(scriptPath)) {
      referencePath = null;
    } else {
      referenceText = readText(referencePath);
      referenceLabel = rel(referencePath);
    }
  }

  if (args.roundsClipped) {
    console.warn(`[提示] 对抗轮数硬上限为 ${MAX_ROUNDS}，已按 ${MAX_ROUNDS} 轮执行`);
  }
  console.log(`▶ 校验目标：${rel(scriptPath)}`);
  console.log(
    `▶ 模型：审查=${args.reviewerModel}｜对抗=${args.challengerModel}｜轮数=${args.localOnly ? 0 : args.rounds}`,
  );
  if (referenceText) console.log(`▶ 风格参考：${referenceLabel}`);

  const analysis = analyzeScript(scriptText, account, {
    visualNarration: visualInfo.visualNarration,
    visualPathLabel: visualInfo.visualPathLabel,
  });
  console.log(
    `[本地] ${analysis.summary} — PASS ${analysis.counts.PASS} / WARN ${analysis.counts.WARN} / BLOCK ${analysis.counts.BLOCK}｜有效口播 ${analysis.metrics.totalEffective} 字（约 ${analysis.metrics.estimatedMinutes.toFixed(1)} 分钟）`,
  );
  for (const check of analysis.checks) {
    if (check.status === "WARN" || check.status === "BLOCK") {
      console.log(`  [${check.status}] ${check.label}：${check.detail}`);
    }
  }

  const startedAt = new Date().toISOString();
  let ai = null;
  let aiError = "";
  if (!args.localOnly) {
    const planModels = [args.reviewerModel, args.challengerModel].filter(
      (model) =>
        model.startsWith("opencode/") || model.startsWith("opencode-go/"),
    );
    const hasApiKey = Boolean(process.env.OPENCODE_API_KEY?.trim());
    if (planModels.length && !hasApiKey && !hasOpencodeAuth()) {
      aiError = `缺少 OpenCode 套餐 API Key（OPENCODE_API_KEY）：请在仓库根 .env 中填入 OPENCODE_API_KEY=...（参考 .env.example）；当前需要鉴权的模型：${[...new Set(planModels)].join("、")}`;
      console.error(`[AI] ${aiError}`);
    } else {
      try {
        ai = await runAiReview({
          slug,
          account,
          scriptText,
          referenceText,
          referenceLabel,
          reviewerModel: args.reviewerModel,
          challengerModel: args.challengerModel,
          rounds: args.rounds,
          timeoutMs: args.timeoutSec * 1000,
        });
      } catch (err) {
        aiError = err.message;
        console.error(`[AI] 调用失败：${aiError}`);
      }
    }
  }

  let reviewedAnalysis = null;
  let reviewedPathRel = "";
  let reviewedRawPathRel = "";
  if (ai) {
    if (ai.finalCopy) {
      const reviewedPath = path.join(outDir, "script.reviewed.md");
      fs.writeFileSync(reviewedPath, ai.finalCopy, "utf8");
      reviewedPathRel = rel(reviewedPath);
      reviewedAnalysis = analyzeScript(ai.finalCopy, account, {
        visualNarration: visualInfo.visualNarration,
        visualPathLabel: visualInfo.visualPathLabel,
      });
      console.log(
        `[复检] 建议稿 ${reviewedAnalysis.summary} — PASS ${reviewedAnalysis.counts.PASS} / WARN ${reviewedAnalysis.counts.WARN} / BLOCK ${reviewedAnalysis.counts.BLOCK}（已写入 ${reviewedPathRel}）`,
      );
    } else {
      const rawPath = path.join(outDir, "script.reviewed.raw.md");
      fs.writeFileSync(rawPath, ai.reviewerFinal, "utf8");
      reviewedRawPathRel = rel(rawPath);
      console.warn(
        `[复检] 未从审查模型输出中提取到完整最佳文案，原文已保存到 ${reviewedRawPathRel}`,
      );
    }
  }

  const reportMarkdown = buildMarkdownReport({
    targetRel: rel(scriptPath),
    slug,
    episodeId,
    reviewerModel: args.reviewerModel,
    challengerModel: args.challengerModel,
    rounds: args.rounds,
    localOnly: args.localOnly,
    analysis,
    reviewedAnalysis,
    reviewedPathRel,
    ai,
    aiError,
    startedAt,
  });
  const reportPath = path.join(outDir, "script-review.md");
  fs.writeFileSync(reportPath, reportMarkdown, "utf8");

  const jsonPath = path.join(outDir, "script-review.json");
  const result = {
    target: rel(scriptPath),
    slug,
    episodeId,
    createdAt: startedAt,
    models: {
      reviewer: args.reviewerModel,
      challenger: args.challengerModel,
    },
    rounds: args.localOnly ? 0 : args.rounds,
    localOnly: args.localOnly,
    local: {
      summary: analysis.summary,
      counts: analysis.counts,
      checks: analysis.checks,
      metrics: analysis.metrics,
    },
    ai: ai
      ? {
          ...ai,
          scores: {
            reviewer: parseScores(ai.reviewerR1),
            challenger: parseScores(ai.challengerR1),
          },
          verdict: parseVerdict(ai.challengerVerdict),
          betterThanOriginal: parseBetter(ai.challengerVerdict),
        }
      : null,
    aiError: aiError || null,
    reviewed: reviewedAnalysis
      ? {
          summary: reviewedAnalysis.summary,
          counts: reviewedAnalysis.counts,
          checks: reviewedAnalysis.checks,
          metrics: reviewedAnalysis.metrics,
          path: reviewedPathRel || null,
        }
      : null,
    outputs: {
      report: rel(reportPath),
      json: rel(jsonPath),
      reviewed: reviewedPathRel || null,
      reviewedRaw: reviewedRawPathRel || null,
    },
  };
  fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2), "utf8");

  console.log(`▶ 报告：${rel(reportPath)}`);
  console.log(`▶ 数据：${rel(jsonPath)}`);
  if (aiError) {
    process.exitCode = 1;
    return;
  }
  if (
    args.strict &&
    (analysis.summary === "BLOCK" ||
      (reviewedAnalysis && reviewedAnalysis.summary === "BLOCK"))
  ) {
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exitCode = 1;
});
