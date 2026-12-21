#!/usr/bin/env node
/**
 * Build the self-contained audition page (voice-audition/index.html) from
 * voice-audition/voices.json + voice-audition/results.json.
 *
 * Usage: node scripts/build-voice-audition-page.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "voice-audition");
const meta = JSON.parse(fs.readFileSync(path.join(DIR, "voices.json"), "utf8"));
const results = fs.existsSync(path.join(DIR, "results.json"))
  ? JSON.parse(fs.readFileSync(path.join(DIR, "results.json"), "utf8"))
  : {};
const DEFAULT_VOICE_ID = "zh_male_m191_uranus_bigtts";

const voices = meta.voices.map((v) => {
  const r = results[v.voiceType] || {};
  return {
    ...v,
    status: r.status || "pending",
    bytes: r.bytes || 0,
    error: r.error || "",
    file: r.status === "ok" ? v.file : "",
  };
});

const data = {
  source: meta.source,
  sourceTitle: meta.sourceTitle,
  updatedAt: meta.updatedAt,
  model: meta.model,
  resourceId: meta.resourceId,
  sampleText: meta.sampleText,
  defaultVoiceId: DEFAULT_VOICE_ID,
  voices,
};

const esc = (s) => String(s).replace(/</g, "\\u003c");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>豆包 Seed-TTS 2.0 中文音色试听</title>
<style>
  :root {
    --bg: #0B0F14; --surface: #131A22; --surface2: #1A232E; --line: #253140;
    --text: #F2F4F7; --muted: #94A3B8; --accent: #F5A524; --danger: #E5484D; --ok: #2F9E6E;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); }
  body { font-family: "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif; font-size: 14px; line-height: 1.5; padding-bottom: 84px; }
  .wrap { max-width: 1320px; margin: 0 auto; padding: 24px 20px 0; }
  h1 { font-size: 26px; margin: 0 0 6px; letter-spacing: .5px; }
  .sub { color: var(--muted); font-size: 13px; }
  .sub a { color: var(--accent); text-decoration: none; }
  .cards { display: grid; grid-template-columns: 1.1fr 1fr; gap: 14px; margin: 18px 0 14px; }
  @media (max-width: 860px) { .cards { grid-template-columns: 1fr; } }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
  .card h2 { font-size: 13px; font-weight: 600; color: var(--accent); margin: 0 0 8px; letter-spacing: 1px; }
  .sample-text { font-size: 17px; font-weight: 600; line-height: 1.6; }
  .kv { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; color: var(--muted); font-size: 13px; }
  .kv b { color: var(--text); font-weight: 500; }
  code { font-family: Consolas, "SFMono-Regular", Menlo, monospace; font-size: 12px; background: var(--surface2); padding: 1px 6px; border-radius: 4px; color: #CBD5E1; }
  .toolbar { position: sticky; top: 0; z-index: 10; background: rgba(11,15,20,.94); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); padding: 12px 0; margin: 0 -20px 8px; padding-left: 20px; padding-right: 20px; }
  .toolbar-inner { max-width: 1320px; margin: 0 auto; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  input[type=search] { background: var(--surface2); border: 1px solid var(--line); color: var(--text); border-radius: 8px; padding: 8px 12px; width: 260px; font-size: 14px; outline: none; }
  input[type=search]:focus { border-color: var(--accent); }
  .chip { background: var(--surface2); border: 1px solid var(--line); color: var(--muted); border-radius: 999px; padding: 6px 12px; font-size: 13px; cursor: pointer; user-select: none; }
  .chip:hover { color: var(--text); }
  .chip.on { background: var(--accent); color: #101418; border-color: var(--accent); font-weight: 600; }
  .count { color: var(--muted); font-size: 13px; margin-left: auto; }
  .list { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  .row { display: grid; grid-template-columns: 44px 250px 220px minmax(80px, 1fr) 250px 74px; grid-template-areas: "idx name vid desc audio pick"; gap: 12px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px; }
  .idx { grid-area: idx; }
  .name-cell { grid-area: name; min-width: 0; }
  .vid-cell { grid-area: vid; min-width: 0; }
  .desc { grid-area: desc; min-width: 0; }
  .audio-cell { grid-area: audio; min-width: 0; }
  .pick { grid-area: pick; justify-self: end; }
  .row.default { border-color: rgba(245,165,36,.55); }
  .row.selected { border-color: var(--accent); background: #1B2330; box-shadow: 0 0 0 1px rgba(245,165,36,.35) inset; }
  .row.failed { opacity: .62; }
  .idx { color: var(--muted); font-variant-numeric: tabular-nums; font-size: 13px; }
  .name { font-weight: 600; font-size: 15px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .badge { font-size: 11px; font-weight: 500; padding: 1px 7px; border-radius: 999px; background: var(--surface2); color: var(--muted); border: 1px solid var(--line); white-space: nowrap; }
  .badge.def { color: var(--accent); border-color: rgba(245,165,36,.5); }
  .badge.rec { color: #7DD3FC; border-color: rgba(125,211,252,.4); }
  .vid { color: #94A3B8; word-break: break-all; }
  .desc { color: var(--muted); font-size: 12.5px; }
  .desc .t { color: #CBD5E1; }
  audio { width: 100%; height: 34px; }
  .pick { background: var(--surface2); border: 1px solid var(--line); color: var(--text); border-radius: 8px; padding: 6px 10px; font-size: 12.5px; cursor: pointer; white-space: nowrap; }
  .pick:hover { border-color: var(--accent); color: var(--accent); }
  .pick.on { background: var(--accent); border-color: var(--accent); color: #101418; font-weight: 600; }
  .err { color: var(--danger); font-size: 12px; word-break: break-all; }
  .pending { color: var(--muted); font-size: 12px; }
  .bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; background: rgba(19,26,34,.97); border-top: 1px solid var(--line); padding: 12px 20px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; backdrop-filter: blur(8px); }
  .bar .inner { max-width: 1320px; width: 100%; margin: 0 auto; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .bar .lbl { color: var(--muted); font-size: 13px; }
  .bar .val { font-weight: 600; color: var(--accent); }
  .bar button { background: var(--accent); border: 0; color: #101418; font-weight: 600; border-radius: 8px; padding: 7px 14px; font-size: 13px; cursor: pointer; }
  @media (max-width: 1180px) {
    .row {
      grid-template-columns: 30px minmax(0, 1fr) auto;
      grid-template-areas: "idx name pick" ". vid vid" ". desc desc" ". audio audio";
      row-gap: 6px;
    }
  }
  @media (max-width: 720px) {
    input[type=search] { width: 100%; }
    .count { margin-left: 0; width: 100%; }
  }
</style>
</head>
<body>
<div class="wrap">
  <h1>豆包 Seed-TTS 2.0 · 中文音色试听</h1>
  <div class="sub">模型 <code>${esc(data.model)}</code> · 资源 <code>${esc(data.resourceId)}</code> · 音色来源：<a href="${esc(data.source)}" target="_blank" rel="noreferrer">${esc(data.sourceTitle)}</a>（更新于 ${esc(data.updatedAt)}）</div>

  <div class="cards">
    <div class="card">
      <h2>试听文案（所有音色同一句 · 语速 1.0）</h2>
      <div class="sample-text">${esc(data.sampleText)}</div>
    </div>
    <div class="card">
      <h2>说明</h2>
      <div class="kv">
        <span>当前默认</span><span><b>云舟 2.0</b> · <code>${esc(DEFAULT_VOICE_ID)}</code></span>
        <span>调用方式</span><span>逐镜请求豆包 TTS（WebSocket 单流），每个音色仅替换 speaker</span>
        <span>选用方式</span><span>点右侧「选用」，把底部显示的 voice_type 告诉我即可回填账号 <code>theme.json</code></span>
      </div>
    </div>
  </div>
</div>

<div class="toolbar">
  <div class="toolbar-inner">
    <input id="q" type="search" placeholder="搜索音色名 / voice_type / 场景…" />
    <span class="chip on" data-f="all">全部</span>
    <span class="chip" data-f="recommended">解说推荐</span>
    <span class="chip" data-f="male">男声</span>
    <span class="chip" data-f="female">女声</span>
    <span class="chip" data-f="通用场景">通用场景</span>
    <span class="chip" data-f="角色扮演">角色扮演</span>
    <span class="chip" data-f="视频配音">视频配音</span>
    <span class="chip" data-f="有声阅读">有声阅读</span>
    <span class="count" id="count"></span>
  </div>
</div>

<div class="wrap" style="padding-top:0">
  <div class="list" id="list"></div>
</div>

<div class="bar">
  <div class="inner">
    <span class="lbl">已选：</span>
    <span class="val" id="selText">尚未选择</span>
    <span class="lbl" id="selId"></span>
    <button id="copyBtn" style="display:none">复制 voice_type</button>
    <button id="clearBtn" style="display:none;background:var(--surface2);color:var(--text);border:1px solid var(--line)">取消</button>
  </div>
</div>

<script>
const DATA = ${esc(JSON.stringify(data))};
const list = document.getElementById("list");
const countEl = document.getElementById("count");
const qEl = document.getElementById("q");
const selText = document.getElementById("selText");
const selId = document.getElementById("selId");
const copyBtn = document.getElementById("copyBtn");
const clearBtn = document.getElementById("clearBtn");
let filter = "all";
let selected = localStorage.getItem("audition-selected") || "";

function matches(v) {
  const q = qEl.value.trim().toLowerCase();
  if (q && !(v.name + " " + v.voiceType + " " + v.scene + " " + v.language + " " + v.tags).toLowerCase().includes(q)) return false;
  if (filter === "all") return true;
  if (filter === "recommended") return !!v.recommended;
  if (filter === "male") return v.gender === "male";
  if (filter === "female") return v.gender === "female";
  return v.scene === filter;
}

function render() {
  const rows = DATA.voices.filter(matches);
  const frag = document.createDocumentFragment();
  for (const v of rows) {
    const row = document.createElement("div");
    row.className = "row" + (v.voiceType === DATA.defaultVoiceId ? " default" : "") + (v.voiceType === selected ? " selected" : "") + (v.status === "failed" ? " failed" : "");
    row.dataset.id = v.voiceType;

    const idx = document.createElement("div");
    idx.className = "idx";
    idx.textContent = String(v.index).padStart(2, "0");

    const nameCell = document.createElement("div");
    nameCell.className = "name-cell";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = v.name;
    if (v.voiceType === DATA.defaultVoiceId) {
      const b = document.createElement("span"); b.className = "badge def"; b.textContent = "当前默认"; name.appendChild(b);
    }
    if (v.recommended) {
      const b = document.createElement("span"); b.className = "badge rec"; b.textContent = "解说推荐"; name.appendChild(b);
    }
    const scene = document.createElement("span");
    scene.className = "badge";
    scene.textContent = (v.gender === "female" ? "女声 · " : "男声 · ") + v.scene;
    nameCell.appendChild(name);
    nameCell.appendChild(scene);

    const vidCell = document.createElement("div");
    vidCell.className = "vid-cell";
    const code = document.createElement("code");
    code.textContent = v.voiceType;
    vidCell.appendChild(code);

    const desc = document.createElement("div");
    desc.className = "desc";
    if (v.tags) {
      const t = document.createElement("span"); t.className = "t"; t.textContent = "同款：" + v.tags;
      desc.appendChild(t);
    } else {
      desc.textContent = "通用 2.0 音色";
    }

    const audioCell = document.createElement("div");
    audioCell.className = "audio-cell";
    if (v.status === "ok" && v.file) {
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "none";
      audio.src = v.file;
      audio.addEventListener("play", () => {
        document.querySelectorAll("audio").forEach((a) => { if (a !== audio && !a.paused) a.pause(); });
      });
      audioCell.appendChild(audio);
    } else if (v.status === "failed") {
      const err = document.createElement("div");
      err.className = "err";
      err.textContent = "生成失败：" + (v.error || "未知错误");
      audioCell.appendChild(err);
    } else {
      const p = document.createElement("div");
      p.className = "pending";
      p.textContent = "生成中…";
      audioCell.appendChild(p);
    }

    const pickCell = document.createElement("button");
    pickCell.className = "pick" + (v.voiceType === selected ? " on" : "");
    pickCell.textContent = v.voiceType === selected ? "已选" : "选用";
    pickCell.addEventListener("click", () => {
      selected = selected === v.voiceType ? "" : v.voiceType;
      localStorage.setItem("audition-selected", selected);
      render();
      updateBar();
    });

    row.append(idx, nameCell, vidCell, desc, audioCell, pickCell);
    frag.appendChild(row);
  }
  list.replaceChildren(frag);
  countEl.textContent = "显示 " + rows.length + " / " + DATA.voices.length + " 个音色";
  updateBar();
}

function updateBar() {
  const v = DATA.voices.find((x) => x.voiceType === selected);
  if (!v) {
    selText.textContent = "尚未选择";
    selId.textContent = "";
    copyBtn.style.display = "none";
    clearBtn.style.display = "none";
    return;
  }
  selText.textContent = v.name;
  selId.textContent = "voice_type：" + v.voiceType;
  copyBtn.style.display = "";
  clearBtn.style.display = "";
}

copyBtn.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(selected); copyBtn.textContent = "已复制"; setTimeout(() => (copyBtn.textContent = "复制 voice_type"), 1200); } catch {}
});
clearBtn.addEventListener("click", () => {
  selected = "";
  localStorage.removeItem("audition-selected");
  render();
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
    chip.classList.add("on");
    filter = chip.dataset.f;
    render();
  });
});
qEl.addEventListener("input", render);
render();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIR, "index.html"), html, "utf8");
const ok = voices.filter((v) => v.status === "ok").length;
console.log(`Wrote voice-audition/index.html (${voices.length} voices, ${ok} ready)`);
