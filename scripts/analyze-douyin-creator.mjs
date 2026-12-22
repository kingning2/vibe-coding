#!/usr/bin/env node
/**
 * 抖音博主分析工具：输入抖音分享链接（短链 / 视频页 / 主页链接均可），
 * 自动解析账号资料与作品列表，归类内容类型，拆解起号路径，输出 Markdown 报告 + 原始 JSON。
 *
 * 数据来源（按可靠性排序）：
 *  1. 分享页 SSR（window._ROUTER_DATA）：免登录稳定，含种子视频全量统计 + 作者字段 + 作品数。
 *  2. 用户主页分享页 SSR：尝试取粉丝数 / 获赞总数（可能被 JSVM 挑战拦截，失败不阻断）。
 *  3. 作品列表接口（iesdouyin / web aweme post）：尝试匿名拉全量作品（可能需要签名/登录 Cookie，失败不阻断）。
 *  4. --videos-file 手动导入：浏览器里导出的 aweme/post 响应 JSON，列表拿不到时用这个补齐。
 *
 * 用法：
 *   node scripts/analyze-douyin-creator.mjs "https://v.douyin.com/xxxxxx/"
 *   node scripts/analyze-douyin-creator.mjs "<整段分享文案，含链接>"
 *   node scripts/analyze-douyin-creator.mjs "<链接>" --videos-file ./post.json --max-videos 100
 *   环境变量 DOUYIN_COOKIE=<已登录抖音 Cookie> 可提高列表接口成功率（不要写进仓库）。
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// ---------- 参数 ----------
function parseArgs(argv) {
  const args = {
    inputs: [],
    maxVideos: 80,
    videosFile: null,
    out: null,
    jsonOut: null,
    cookie: process.env.DOUYIN_COOKIE || "",
    noList: false,
    debug: false,
    help: false,
  };
  const valueKeys = {
    "--max-videos": "maxVideos",
    "--videos-file": "videosFile",
    "--out": "out",
    "--json-out": "jsonOut",
    "--cookie": "cookie",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--no-list") args.noList = true;
    else if (a === "--debug") args.debug = true;
    else if (valueKeys[a]) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`参数 ${a} 缺少值`);
      args[valueKeys[a]] = a === "--max-videos" ? Number(v) : v;
    } else if (a.startsWith("--")) throw new Error(`未知参数 ${a}`);
    else args.inputs.push(a);
  }
  return args;
}

const HELP = `用法：node scripts/analyze-douyin-creator.mjs <抖音分享链接或整段分享文案> [选项]

选项：
  --max-videos <n>     最多拉取作品数（默认 80）
  --videos-file <path> 手动导入作品列表 JSON（aweme/post 响应或数组），列表接口失败时补齐
  --out <path>         Markdown 报告输出路径（默认 research/douyin-creators/<抖音号>.md）
  --json-out <path>    原始结构化数据 JSON 输出路径（默认同名 .json）
  --no-list            只分析分享链接里的种子视频，不尝试拉作品列表
  --cookie <string>    已登录抖音 Cookie（或环境变量 DOUYIN_COOKIE），可提高列表接口成功率
  --debug              打印每次抓取的尝试结果到 stderr
`;

// ---------- 小工具 ----------
function dbg(enabled, msg) {
  if (enabled) process.stderr.write(`[analyze-douyin] ${msg}\n`);
}
function fmtNum(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const v = Number(n);
  if (Math.abs(v) >= 10000) return `${(v / 10000).toFixed(1).replace(/\.0$/, "")}万`;
  return String(v);
}
function fmtDate(ts) {
  if (!ts) return "—";
  const d = new Date((Number(ts) + 8 * 3600) * 1000); // 东八区
  return d.toISOString().slice(0, 10);
}
function fmtDuration(sec) {
  const s = Math.round(Number(sec) || 0);
  return s >= 60 ? `${Math.floor(s / 60)}分${s % 60}秒` : `${s}秒`;
}
function escapeMd(s) {
  return String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}
function median(arr) {
  const a = arr.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  if (a.length % 2) return a[m];
  const v = (a[m - 1] + a[m]) / 2;
  return Math.max(...a) > 10 ? Math.round(v) : +v.toFixed(3);
}
function avg(arr) {
  const a = arr.filter((x) => typeof x === "number" && !Number.isNaN(x));
  return a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null;
}
function deepFind(obj, key, seen = new Set()) {
  if (!obj || typeof obj !== "object" || seen.has(obj)) return undefined;
  seen.add(obj);
  if (key in obj) return obj[key];
  for (const v of Object.values(obj)) {
    const hit = deepFind(v, key, seen);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

// ---------- 抓取层 ----------
async function fetchText(url, { ua = DESKTOP_UA, cookie = "", referer = "", redirect = "follow" } = {}) {
  const headers = { "User-Agent": ua, Accept: "text/html,application/json,*/*" };
  if (cookie) headers.Cookie = cookie;
  if (referer) headers.Referer = referer;
  const res = await fetch(url, { headers, redirect });
  const text = await res.text();
  return { status: res.status, finalUrl: res.url, location: res.headers.get("location"), text };
}

function extractRouterData(html) {
  const marker = "window._ROUTER_DATA = ";
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const start = i + marker.length;
  const end = html.indexOf("</script>", start);
  if (end < 0) return null;
  const raw = html.slice(start, end).trim().replace(/;$/, "");
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function loaderValues(routerData) {
  return routerData?.loaderData ? Object.values(routerData.loaderData) : [];
}

function extractDouyinUrls(text) {
  const urls = [];
  const re = /https?:\/\/[^\s"'<>，。！？、；）】)）]+/g;
  for (const m of String(text).matchAll(re)) {
    const u = m[0].replace(/[.,\]]+$/, "");
    if (/douyin\.com|iesdouyin\.com/.test(u)) urls.push(u);
  }
  return urls;
}
function videoIdFromUrl(url) {
  const m = url.match(/\/(?:share\/)?video\/(\d+)/) || url.match(/[?&]vid=(\d+)/);
  return m ? m[1] : null;
}
function secUidFromUrl(url) {
  const m = url.match(/[?&]sec_uid=([^&]+)/) || url.match(/\/user\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** 解析短链跳转，拿到数字视频 ID。 */
async function resolveVideoId(input, opts) {
  const id = videoIdFromUrl(input);
  if (id) return id;
  const r = await fetchText(input, { ua: MOBILE_UA, redirect: "manual", cookie: opts.cookie });
  const target = r.location || r.finalUrl || "";
  dbg(opts.debug, `短链解析 ${input} -> ${target.slice(0, 120)}`);
  const got = videoIdFromUrl(target);
  if (got) return got;
  // 有些短链手动模式拿不到 Location，退回跟随重定向再看最终 URL
  const r2 = await fetchText(input, { ua: MOBILE_UA, cookie: opts.cookie });
  const got2 = videoIdFromUrl(r2.finalUrl);
  if (got2) return got2;
  throw new Error(`无法从链接解析出视频 ID：${input.slice(0, 80)}（最终 URL：${r2.finalUrl.slice(0, 120)}）`);
}

/** 作品标准化（兼容 SSR item 与 aweme/post item 两种形状）。 */
function normalizeAweme(item) {
  if (!item || typeof item !== "object") return null;
  const stats = item.statistics || item.stats || {};
  const video = item.video || {};
  const hashtags = (item.text_extra || [])
    .filter((t) => t?.hashtag_name)
    .map((t) => t.hashtag_name);
  let durationSec = 0;
  if (typeof item.durationSec === "number" && item.durationSec > 0) durationSec = item.durationSec;
  else if (typeof video.duration === "number") durationSec = video.duration > 10000 ? video.duration / 1000 : video.duration;
  else if (typeof item.duration === "number") durationSec = item.duration > 10000 ? item.duration / 1000 : item.duration;
  return {
    id: String(item.aweme_id || item.id || ""),
    desc: item.desc || item.title || "",
    createTime: item.create_time || item.createTime || 0,
    durationSec: Math.round(durationSec),
    width: video.width || item.width || 0,
    height: video.height || item.height || 0,
    hashtags: hashtags.length ? hashtags : item.hashtags || [],
    stats: {
      digg: stats.digg_count ?? stats.digg ?? 0,
      comment: stats.comment_count ?? stats.comment ?? 0,
      share: stats.share_count ?? stats.share ?? 0,
      collect: stats.collect_count ?? stats.collect ?? 0,
      play: stats.play_count ?? stats.play ?? 0,
    },
    musicTitle: item.music?.title || item.musicTitle || "",
    isOriginalSound: item.isOriginalSound ?? (/原创|创作的原声/.test(item.music?.title || "")),
    // 只有声明文本明确写「AI 生成」才算 AI 生成；「个人观点，仅供参考」等其它声明不算
    aiGenerated: item.aiGenerated ?? /AI\s*生成/.test(item.risk_infos?.content || item.authorDeclaration || ""),
    authorDeclaration: item.authorDeclaration ?? item.risk_infos?.content ?? "",
    url: item.url || (item.aweme_id || item.id ? `https://www.douyin.com/video/${item.aweme_id || item.id}` : ""),
  };
}

/** 视频分享页 SSR -> { item, author } */
async function fetchVideoDetail(videoId, opts) {
  const url = `https://www.iesdouyin.com/share/video/${videoId}/`;
  const r = await fetchText(url, { ua: MOBILE_UA, cookie: opts.cookie });
  const data = extractRouterData(r.text);
  for (const page of loaderValues(data)) {
    const list = page?.videoInfoRes?.item_list;
    if (Array.isArray(list) && list[0]) {
      dbg(opts.debug, `视频页 SSR 命中 videoId=${videoId}`);
      return { item: list[0], source: "share-ssr" };
    }
  }
  // 兜底：meta description 里有一部分信息
  throw new Error(`视频页解析失败（videoId=${videoId}，可能被风控或链接已失效）`);
}

/** 用户主页 SSR -> 尽量补粉丝数/获赞总数（失败只是缺字段，不抛错）。 */
async function fetchUserProfile(secUid, opts) {
  const candidates = [
    `https://www.iesdouyin.com/share/user/${secUid}/?from_ssr=1`,
    `https://m.douyin.com/share/user/${secUid}`,
  ];
  for (const url of candidates) {
    try {
      const r = await fetchText(url, { ua: MOBILE_UA, cookie: opts.cookie });
      const challenged = r.text.includes("_$jsvmprt") && !r.text.includes("follower_count");
      const data = extractRouterData(r.text);
      const follower = deepFind(data, "follower_count");
      const totalFav = deepFind(data, "total_favorited");
      dbg(opts.debug, `主页尝试 ${url.slice(0, 60)}... status=${r.status} challenged=${challenged} follower=${follower ?? "无"}`);
      if (follower !== undefined || totalFav !== undefined) {
        return {
          followerCount: follower ?? null,
          followingCount: deepFind(data, "following_count") ?? null,
          totalFavorited: totalFav ?? null,
          source: url.includes("iesdouyin") ? "user-ssr" : "m-user-ssr",
        };
      }
    } catch (e) {
      dbg(opts.debug, `主页尝试失败 ${url.slice(0, 60)}: ${e.message}`);
    }
  }
  return null;
}

/** 作品列表接口分页拉取（失败返回已拿到部分 + 错误说明，不抛错）。 */
async function fetchPostList(secUid, opts) {
  const collected = [];
  let source = null;
  let lastError = "";
  const attempts = [
    {
      name: "ies-post",
      ua: MOBILE_UA,
      build: (cursor, count) =>
        `https://www.iesdouyin.com/web/api/v2/aweme/post/?sec_uid=${encodeURIComponent(secUid)}&count=${count}&max_cursor=${cursor}&aid=1128`,
    },
    {
      name: "web-post",
      ua: DESKTOP_UA,
      build: (cursor, count) =>
        `https://www.douyin.com/aweme/v1/web/aweme/post/?device_platform=webapp&aid=6383&channel=channel_pc_web&sec_uid=${encodeURIComponent(secUid)}&count=${count}&max_cursor=${cursor}&pc_client_type=1&version_code=170400&version_name=17.4.0`,
    },
  ];
  for (const att of attempts) {
    let cursor = 0;
    let got = 0;
    try {
      for (;;) {
        const count = Math.min(21, opts.maxVideos - got);
        if (count <= 0) break;
        const url = att.build(cursor, count);
        const r = await fetchText(url, {
          ua: att.ua,
          cookie: opts.cookie,
          referer: `https://www.douyin.com/user/${secUid}`,
        });
        let json = null;
        try {
          json = JSON.parse(r.text);
        } catch {
          lastError = `${att.name}: 非 JSON 响应（status=${r.status}, ${r.text.slice(0, 60)}）`;
          break;
        }
        const list = json?.aweme_list;
        if (!Array.isArray(list) || !list.length) {
          lastError = `${att.name}: aweme_list 为空（status_code=${json?.status_code ?? "?"}，可能需要签名/登录 Cookie）`;
          break;
        }
        if (!source) source = att.name;
        for (const it of list) {
          const v = normalizeAweme(it);
          if (v?.id) collected.push(v);
        }
        got += list.length;
        cursor = json.max_cursor ?? 0;
        if (!json.has_more || got >= opts.maxVideos) break;
      }
      dbg(opts.debug, `列表尝试 ${att.name}: 拿到 ${got} 条`);
      if (collected.length) break;
    } catch (e) {
      lastError = `${att.name}: ${e.message}`;
      dbg(opts.debug, `列表尝试 ${att.name} 失败: ${e.message}`);
    }
  }
  return { videos: collected, source, error: collected.length ? "" : lastError };
}

/** 手动导入的作品列表（浏览器导出的 aweme/post 响应 / 数组 / 本工具输出的 normalized 形状）。 */
function loadManualVideos(file) {
  const raw = JSON.parse(fs.readFileSync(path.resolve(file), "utf-8"));
  const list = Array.isArray(raw) ? raw : raw.aweme_list || raw.videos || raw.items || [];
  const out = [];
  for (const it of list) {
    const v = normalizeAweme(it);
    if (v?.id) out.push(v);
  }
  return out;
}

// ---------- 内容归类 ----------
const CATEGORY_RULES = [
  ["带货实操", /带货|电商|选品|橱窗|小店|开店|直播间|短视频带货/],
  ["教程复刻", /手把手|从零|复刻|教程|工作流|一步步|保姆级|全流程|教你做|实操/],
  ["工具测评", /工具|测评|推荐|安利|神器|平替|免费|开源|软件|AI工具|效率/],
  ["案例拆解", /拆解|案例|复盘|揭秘|扒一扒|解析|幕后/],
  ["资讯前沿", /首发|发布|上线|新规|政策|前沿|更新|大消息/],
  ["观点避坑", /为什么|误区|真相|避坑|风险|骗局|防骗|别再|警告/],
  ["成长记录", /从0到1|从零到1|边做边踩坑|踩坑记录|真实经历|成长记录|普通人学/],
  ["日常记录", /日常|vlog|记录生活|碎碎念/],
];
function classifyVideo(v) {
  const text = `${v.desc} ${(v.hashtags || []).join(" ")}`;
  let best = "其他干货";
  let bestScore = 0;
  for (const [name, re] of CATEGORY_RULES) {
    const hits = (text.match(new RegExp(re.source, "g")) || []).length;
    if (hits > bestScore) {
      bestScore = hits;
      best = name;
    }
  }
  return best;
}
function titleSignals(desc) {
  const t = String(desc || "");
  return {
    hasNumber: /\d+/.test(t),
    hasQuestion: /[？?]|为什么|怎么/.test(t),
    imperative: /手把手|从零|教你|学会|带你|一步步|复刻/.test(t),
    resultPromise: /爆款|带货|变现|赚钱|涨粉|起号|流量/.test(t),
  };
}
const PROGRAM_TAG_RE = /计划|首发|挑战赛|活动|大赛/;

// ---------- 分析 ----------
function analyze(creator, videos, gaps) {
  const sorted = [...videos].sort((a, b) => a.createTime - b.createTime);
  for (const v of sorted) {
    v.category = classifyVideo(v);
    v.signals = titleSignals(v.desc);
    v.collectRate = v.stats.digg ? +(v.stats.collect / v.stats.digg).toFixed(3) : null;
    v.shareRate = v.stats.digg ? +(v.stats.share / v.stats.digg).toFixed(3) : null;
  }
  const diggs = sorted.map((v) => v.stats.digg);
  const medDigg = median(diggs);
  const maxDigg = diggs.length ? Math.max(...diggs) : 0;
  const breakout = sorted.find((v) => v.stats.digg === maxDigg) || null;

  const firstAt = sorted[0]?.createTime || 0;
  const lastAt = sorted[sorted.length - 1]?.createTime || 0;
  const spanDays =
    firstAt && lastAt && sorted.length >= 2 ? Math.max(1, Math.round((lastAt - firstAt) / 86400)) : 0;
  const intervals = [];
  for (let i = 1; i < sorted.length; i++) {
    intervals.push(Math.round((sorted[i].createTime - sorted[i - 1].createTime) / 86400));
  }
  const perWeek = spanDays ? +((sorted.length / spanDays) * 7).toFixed(2) : null;

  // 起号曲线：按时间顺序三等分比较平均点赞
  const thirds = [];
  if (sorted.length >= 6) {
    const n = Math.floor(sorted.length / 3);
    for (let i = 0; i < 3; i++) {
      const slice = sorted.slice(i * n, i === 2 ? undefined : (i + 1) * n);
      thirds.push({ label: ["起号期", "成长期", "近期"][i], count: slice.length, avgDigg: avg(slice.map((v) => v.stats.digg)) });
    }
  }

  const catAgg = new Map();
  for (const v of sorted) {
    const c = catAgg.get(v.category) || { name: v.category, count: 0, diggs: [] };
    c.count++;
    c.diggs.push(v.stats.digg);
    catAgg.set(v.category, c);
  }
  const categories = [...catAgg.values()]
    .map((c) => ({ ...c, avgDigg: avg(c.diggs) }))
    .sort((a, b) => b.count - a.count);

  const tagAgg = new Map();
  for (const v of sorted) for (const t of v.hashtags || []) tagAgg.set(t, (tagAgg.get(t) || 0) + 1);
  const topTags = [...tagAgg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([name, count]) => ({ name, count }));
  const programTagSeen = new Set();
  const programTags = sorted
    .flatMap((v) => v.hashtags || [])
    .filter((t) => PROGRAM_TAG_RE.test(t))
    .filter((t) => {
      const k = t.toLowerCase();
      if (programTagSeen.has(k)) return false;
      programTagSeen.add(k);
      return true;
    });
  const programShare = sorted.length
    ? +(sorted.filter((v) => (v.hashtags || []).some((t) => PROGRAM_TAG_RE.test(t))).length / sorted.length).toFixed(2)
    : 0;

  const landscape = sorted.filter((v) => v.width > v.height && v.width > 0).length;
  const landscapeRatio = sorted.length ? Math.round((landscape / sorted.length) * 100) : 0;
  const avgDuration = avg(sorted.map((v) => v.durationSec));
  const form =
    landscapeRatio >= 60 && (avgDuration || 0) >= 120
      ? "横屏长教程（深度干货）"
      : landscapeRatio >= 60
        ? "横屏口播"
        : avgDuration !== null && avgDuration <= 60
          ? "竖屏短平快"
          : "竖屏中长视频";

  const medCollectRate = median(sorted.map((v) => v.collectRate).filter((x) => x !== null));
  const medShareRate = median(sorted.map((v) => v.shareRate).filter((x) => x !== null));

  // 账号类型映射（对到仓库已有账号类型，方便直接借鉴起号打法）
  const topCat = categories[0]?.name || "";
  const allText = sorted.map((v) => v.desc).join(" ");
  let accountType = "知识口播（待归类）";
  if (/防骗|诈骗|骗局|反诈|黑灰产/.test(allText) && topCat === "案例拆解") accountType = "anti-fraud（案例内容拆解）";
  else if (topCat === "带货实操" || (topCat === "教程复刻" && /带货|电商/.test(allText))) accountType = "ai-commerce（AI带货/工作流类）";
  else if (topCat === "工具测评") accountType = "tool-review（工具测评类）";
  else if (topCat === "教程复刻" && /视频|剪辑|动画|短片/.test(allText)) accountType = "ai-video-tutorial（AI视频教程类）";
  else if (topCat === "教程复刻") accountType = "教程复刻型知识口播";
  else if (topCat === "案例拆解") accountType = "案例拆解型知识口播";
  else if (topCat === "成长记录") accountType = "成长记录型知识口播（从0到1）";

  const tactics = [];
  if (/\d+\s*篇|发完|更新.*\d+|挑战.*\d+/.test(creator.signature || "")) tactics.push(`宣言式起号：简介用数量承诺（「${creator.signature}」）先立人设与更新预期`);
  if (programShare >= 0.2) tactics.push(`平台活动扶持：${Math.round(programShare * 100)}% 的作品挂了平台计划/首发话题（${programTags.join("、")}），借活动流量冷启动`);
  if (medCollectRate !== null && medCollectRate >= 0.3) tactics.push(`收藏型干货：收藏/点赞中位数 ${medCollectRate}，内容按「可复刻的操作手册」组织，先攒收藏权重再谈转化`);
  if (medShareRate !== null && medShareRate >= 0.15) tactics.push(`转发拉新：分享/点赞中位数 ${medShareRate}，选题自带「转给需要的人」属性`);
  if (breakout && medDigg && maxDigg >= medDigg * 5) {
    const idx = sorted.indexOf(breakout) + 1;
    tactics.push(`爆款带动：第 ${idx} 条作品破圈（${fmtNum(maxDigg)} 赞，为中位数 ${Math.round(maxDigg / medDigg)} 倍），起号靠单点爆发而非均匀流量`);
  }
  if (perWeek !== null && perWeek >= 2) tactics.push(`稳定高频更新：约 ${perWeek} 条/周，靠数量堆测试样本`);
  if (avgDuration !== null && avgDuration >= 180) tactics.push(`长内容建立信任：平均时长 ${fmtDuration(avgDuration)}，用深度换完播与收藏`);
  if (sorted.some((v) => v.aiGenerated)) tactics.push("AI 生成内容已按平台要求声明，选题本身与 AI 生产方式绑定（教程即演示）");
  if (!tactics.length) tactics.push("样本信号不足以判断起号打法，需补齐作品列表后复跑");

  return {
    generatedAt: new Date().toISOString(),
    videoCount: sorted.length,
    firstPostAt: firstAt ? fmtDate(firstAt) : null,
    lastPostAt: lastAt ? fmtDate(lastAt) : null,
    spanDays,
    perWeek,
    avgIntervalDays: intervals.length ? Math.round(avg(intervals) * 10) / 10 : null,
    maxGapDays: intervals.length ? Math.max(...intervals) : null,
    medianDigg: medDigg,
    maxDigg,
    breakout: breakout
      ? { at: fmtDate(breakout.createTime), title: breakout.desc, digg: breakout.stats.digg, collect: breakout.stats.collect, url: breakout.url, order: sorted.indexOf(breakout) + 1 }
      : null,
    thirds,
    categories,
    topTags,
    programTags,
    programShare,
    landscapeRatio,
    avgDurationSec: avgDuration,
    form,
    medianCollectRate: medCollectRate,
    medianShareRate: medShareRate,
    accountType,
    topCategory: topCat,
    tactics,
    gaps,
    videos: sorted,
  };
}

// ---------- 报告渲染 ----------
function renderReport(creator, a) {
  const lines = [];
  lines.push(`# 抖音博主分析：${creator.nickname}`);
  lines.push("");
  lines.push(`- 抖音号：\`${creator.uniqueId || "—"}\`｜作品数：${creator.awemeCount ?? a.videoCount}（本次取样 ${a.videoCount} 条）｜粉丝：${creator.followerCount ?? "未取到（接口限制）"}｜累计获赞：${creator.totalFavorited ?? "未取到"}`);
  lines.push(`- 简介：${creator.signature || "—"}`);
  lines.push(`- 主页：https://www.douyin.com/user/${creator.secUid}`);
  lines.push(`- 分析时间：${a.generatedAt.slice(0, 19).replace("T", " ")}（数据为抓取时快照）`);
  lines.push("");
  lines.push("## 一句话结论");
  lines.push("");
  lines.push(`**${a.accountType}**，呈现形态为「${a.form}」。${a.breakout ? `代表作是 ${a.breakout.at} 的《${a.breakout.title.slice(0, 40)}》（${fmtNum(a.breakout.digg)} 赞）。` : ""}`);
  lines.push("");
  lines.push("## 账号类型");
  lines.push("");
  lines.push(`- 主分类：${a.topCategory || "—"}（按标题+话题关键词归类，见下方占比）`);
  lines.push(`- 呈现形态：横屏占比 ${a.landscapeRatio}%｜平均时长 ${a.avgDurationSec !== null ? fmtDuration(a.avgDurationSec) : "—"}`);
  lines.push(`- 收藏/点赞中位数：${a.medianCollectRate ?? "—"}｜分享/点赞中位数：${a.medianShareRate ?? "—"}`);
  if (a.categories.length) {
    lines.push("");
    lines.push("| 内容类型 | 条数 | 平均点赞 |");
    lines.push("| --- | --- | --- |");
    for (const c of a.categories) lines.push(`| ${c.name} | ${c.count} | ${fmtNum(c.avgDigg)} |`);
  }
  lines.push("");
  lines.push("## 起号路径");
  lines.push("");
  lines.push(`- 起号时间：首作 ${a.firstPostAt || "—"}，最近一作 ${a.lastPostAt || "—"}，跨度 ${a.spanDays} 天`);
  lines.push(`- 更新节奏：约 ${a.perWeek ?? "—"} 条/周，平均间隔 ${a.avgIntervalDays ?? "—"} 天，最长断更 ${a.maxGapDays ?? "—"} 天`);
  if (a.breakout) lines.push(`- 破圈作：第 ${a.breakout.order} 条（${a.breakout.at}）${fmtNum(a.breakout.digg)} 赞 / ${fmtNum(a.breakout.collect)} 藏，《${escapeMd(a.breakout.title.slice(0, 60))}》`);
  if (a.thirds.length) {
    lines.push(`- 起号曲线（时间三等分平均点赞）：${a.thirds.map((t) => `${t.label} ${fmtNum(t.avgDigg)}赞`).join(" → ")}`);
  }
  lines.push("");
  lines.push("## 起号打法（信号归纳）");
  lines.push("");
  for (const t of a.tactics) lines.push(`- ${t}`);
  lines.push("");
  lines.push("## 话题策略");
  lines.push("");
  if (a.topTags.length) lines.push(`- 高频话题：${a.topTags.map((t) => `#${t.name}×${t.count}`).join(" ")}`);
  lines.push(`- 平台活动话题：${a.programTags.length ? a.programTags.map((t) => `#${t}`).join(" ") + `，覆盖约 ${Math.round(a.programShare * 100)}% 作品` : "未检出"}`);
  lines.push("");
  lines.push("## 代表作品（按点赞 Top 10；无播放量，点赞为唯一流量代理）");
  lines.push("");
  const top = [...a.videos].sort((x, y) => y.stats.digg - x.stats.digg).slice(0, 10);
  lines.push("| 日期 | 时长 | 类型 | 赞 | 藏 | 评 | 转 | 标题 |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const v of top) {
    lines.push(`| ${fmtDate(v.createTime)} | ${fmtDuration(v.durationSec)} | ${v.category} | ${fmtNum(v.stats.digg)} | ${fmtNum(v.stats.collect)} | ${fmtNum(v.stats.comment)} | ${fmtNum(v.stats.share)} | [${escapeMd(v.desc.slice(0, 40))}](${v.url}) |`);
  }
  lines.push("");
  lines.push("## 对矩阵账号的可借鉴点");
  lines.push("");
  lines.push("- 标题公式：`手把手/从零 + 动作 + 结果词`（如「从零复刻AI爆款带货工作流」），命令式 + 结果承诺，适合教程类冷启动。");
  lines.push("- 干货密度：长时长 + 高收藏比，说明观众为「可操作步骤」买单；拆解其结构（工具清单 → 步骤 → 成品演示）比学口播腔更值。");
  lines.push("- 冷启动杠杆：平台计划/首发话题是现成扶持入口，新号首批内容应主动挂当期官方活动话题。");
  lines.push("- 系列承诺：简介用数量目标立预期，配合稳定周更，把账号做成「连载手册」而非单条爆款。");
  lines.push("");
  if (a.gaps.length) {
    lines.push("## 数据缺口（诚实标注）");
    lines.push("");
    for (const g of a.gaps) lines.push(`- ${g}`);
    lines.push("");
  }
  lines.push("---");
  lines.push("*由 scripts/analyze-douyin-creator.mjs 生成；点赞/收藏等为抓取时快照，播放量抖音不对外公开。粉丝数取不到时不要用分享页的 mplatform_followers_count（常为 0）。*");
  lines.push("");
  return lines.join("\n");
}

// ---------- 主流程 ----------
async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  if (!args.inputs.length) {
    process.stderr.write(HELP);
    process.exitCode = 2;
    return;
  }
  const urls = extractDouyinUrls(args.inputs.join(" "));
  if (!urls.length && !secUidFromUrl(args.inputs.join(" "))) {
    throw new Error("未在输入里找到抖音链接（需要 v.douyin.com 短链 / douyin.com 视频或主页链接，或整段分享文案）");
  }
  const input = urls[0] || args.inputs.join(" ");

  const gaps = [];
  let seed = null;
  let secUid = secUidFromUrl(input);
  if (/video\//.test(input) || /v\.douyin\.com/.test(input)) {
    const videoId = await resolveVideoId(input, args);
    const detail = await fetchVideoDetail(videoId, args);
    seed = normalizeAweme(detail.item);
    const author = detail.item.author || {};
    secUid = secUid || author.sec_uid;
    var creator = {
      nickname: author.nickname || "",
      uniqueId: author.unique_id || author.short_id || "",
      secUid: secUid || "",
      signature: author.signature || "",
      awemeCount: author.aweme_count ?? null,
      followerCount: null,
      totalFavorited: null,
    };
  } else {
    var creator = { nickname: "", uniqueId: "", secUid: secUid || "", signature: "", awemeCount: null, followerCount: null, totalFavorited: null };
  }
  if (!creator.secUid) throw new Error("未能定位账号 sec_uid，无法继续分析");

  // 主页资料补齐（粉丝/获赞）
  const profile = args.noList ? null : await fetchUserProfile(creator.secUid, args);
  if (profile) {
    creator.followerCount = profile.followerCount;
    creator.totalFavorited = profile.totalFavorited;
  } else if (!args.noList) {
    gaps.push("粉丝数/累计获赞未取到：主页分享页被风控挑战拦截。可设置 DOUYIN_COOKIE（已登录 Cookie）后重试，或在抖音 App 主页手动补录。");
  }

  // 作品列表
  let videos = seed ? [seed] : [];
  let listSource = seed ? "seed-only" : "";
  if (!args.noList) {
    const list = await fetchPostList(creator.secUid, args);
    if (list.videos.length) {
      videos = list.videos;
      listSource = list.source;
      if (seed && !videos.some((v) => v.id === seed.id)) videos.push(seed);
    } else {
      gaps.push(`作品列表接口失败：${list.error || "未知"}。如需全量起号曲线，请用浏览器导出 aweme/post 响应 JSON 后加 --videos-file <path> 复跑。`);
    }
  }
  if (args.videosFile) {
    const manual = loadManualVideos(args.videosFile);
    const byId = new Map(videos.map((v) => [v.id, v]));
    for (const v of manual) byId.set(v.id, v);
    videos = [...byId.values()];
    listSource = `${listSource}+manual:${path.basename(args.videosFile)}`;
    dbg(args.debug, `手动导入 ${manual.length} 条`);
  }
  if (!videos.length) throw new Error("没有拿到任何作品数据，分析终止（见上方缺口说明）");
  if (videos.length === 1 && seed) {
    gaps.push("当前只有种子视频 1 条样本：类型/起号曲线判断仅基于该条，后续指标（中位数、节奏）暂不可靠，补齐列表后复跑。");
  }

  const analysis = analyze(creator, videos, gaps);
  const slug = creator.uniqueId || creator.secUid.slice(-8);
  const safeName = `${slug}-${creator.nickname || "creator"}`.replace(/[\\/:*?"<>|]/g, "_");
  const outDir = path.join(ROOT_DIR, "research", "douyin-creators");
  const reportPath = args.out ? path.resolve(args.out) : path.join(outDir, `${safeName}.md`);
  const jsonPath = args.jsonOut ? path.resolve(args.jsonOut) : path.join(outDir, `${safeName}.json`);

  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(reportPath, renderReport(creator, analysis), "utf-8");
  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ creator, listSource, analysis: { ...analysis, videos: undefined }, videos: analysis.videos }, null, 2),
    "utf-8",
  );

  process.stdout.write(
    [
      `账号：${creator.nickname}（抖音号 ${creator.uniqueId || "—"}）`,
      `类型判定：${analysis.accountType}｜形态：${analysis.form}`,
      `样本：${analysis.videoCount} 条（来源 ${listSource}）`,
      `首作 ${analysis.firstPostAt || "—"} → 最近 ${analysis.lastPostAt || "—"}｜约 ${analysis.perWeek ?? "—"} 条/周`,
      analysis.breakout ? `破圈作：${analysis.breakout.at} ${fmtNum(analysis.breakout.digg)} 赞《${analysis.breakout.title.slice(0, 40)}》` : "",
      `报告：${path.relative(ROOT_DIR, reportPath)}`,
      `数据：${path.relative(ROOT_DIR, jsonPath)}`,
      gaps.length ? `数据缺口 ${gaps.length} 项，见报告末尾` : "",
      "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

main().catch((e) => {
  process.stderr.write(`分析失败：${e.message}\n`);
  process.exitCode = 1;
});
