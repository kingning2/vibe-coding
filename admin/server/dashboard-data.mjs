import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');
const ACCOUNTS_DIR = path.join(REPO_ROOT, 'accounts');

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function readJson(file) {
  try {
    return JSON.parse(readText(file).replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function statSafe(file) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}

function toMediaUrl(relPath) {
  if (!relPath) return undefined;
  const norm = relPath.split(path.sep).join('/').replace(/^\/+/, '');
  return `/media/${norm.split('/').map(encodeURIComponent).join('/')}`;
}

function relFromRepo(absPath) {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/');
}

function parseAgents(md) {
  const row = (label) => {
    const re = new RegExp(`^\\|\\s*${label}\\s*\\|\\s*(.+?)\\s*\\|\\s*$`, 'm');
    const m = md.match(re);
    return m ? m[1].trim() : '';
  };
  const platformsRaw = row('平台');
  return {
    typeName: row('类型'),
    tagline: row('调性'),
    audience: row('目标受众'),
    goal: row('转化目标'),
    platforms: platformsRaw
      ? platformsRaw
          .split(/[、,，]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
  };
}

function parsePublish(md) {
  const result = { platforms: [], firstComment: '' };
  const head = /^##\s*附：平台发布文案.*$/m.exec(md);
  if (!head) return result;
  let rest = md.slice(head.index + head[0].length);
  const nextH2 = rest.search(/^##\s+/m);
  if (nextH2 >= 0) rest = rest.slice(0, nextH2);

  const blocks = [];
  let current = null;
  for (const line of rest.split(/\r?\n/)) {
    const heading = line.match(/^###\s+(.+?)\s*$/);
    if (heading) {
      if (current) blocks.push(current);
      current = { heading: heading[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) blocks.push(current);

  for (const block of blocks) {
    if (/^首评/.test(block.heading)) {
      result.firstComment = block.lines.join('\n').trim();
      continue;
    }
    const item = { platform: block.heading, title: '', body: '', tagsText: '', tags: [] };
    for (const raw of block.lines) {
      const fm = raw.trim().match(/^[-*]\s*(?:\*\*)?(标题|正文|标签)(?:\*\*)?\s*[：:]\s*(.*)$/);
      if (!fm) continue;
      const value = fm[2].trim().replace(/^\*\*(.*)\*\*$/, '$1').trim();
      if (fm[1] === '标题') item.title = value;
      else if (fm[1] === '正文') item.body = value;
      else {
        item.tagsText = value;
        item.tags = [...new Set(value.match(/#[^\s#]+/g) || [])];
      }
    }
    if (item.title || item.body || item.tagsText) result.platforms.push(item);
  }
  return result;
}

function parseChecklist(md) {
  const head = /^##\s*附：.*自查清单.*$/m.exec(md);
  if (!head) return [];
  let rest = md.slice(head.index + head[0].length);
  const nextH2 = rest.search(/^##\s+/m);
  if (nextH2 >= 0) rest = rest.slice(0, nextH2);
  return rest
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^[-*]\s*\[[ xX]\]\s*/.test(l))
    .map((l) => l.replace(/^[-*]\s*\[[ xX]\]\s*/, '').trim())
    .filter(Boolean);
}

function parseAccount(slug) {
  const dir = path.join(ACCOUNTS_DIR, slug);
  const theme = readJson(path.join(dir, 'theme.json')) || {};
  const meta = parseAgents(readText(path.join(dir, 'AGENTS.md')));
  const fixed = theme.fixedAssets || {};
  const character = fixed.character || {};
  const tts = fixed.tts || {};

  let characterUrl;
  if (character.source) {
    const abs = path.isAbsolute(character.source) ? character.source : path.resolve(REPO_ROOT, character.source);
    const rel = path.relative(REPO_ROOT, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(abs)) {
      characterUrl = toMediaUrl(rel.split(path.sep).join('/'));
    }
  }

  const episodesDir = path.join(dir, 'episodes');
  let episodeIds = [];
  try {
    episodeIds = fs
      .readdirSync(episodesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
  } catch {
    // account without episodes yet
  }

  return {
    slug,
    name: theme.name || meta.typeName || slug,
    typeName: meta.typeName || theme.name || slug,
    tagline: meta.tagline || '',
    audience: meta.audience || '',
    goal: meta.goal || '',
    platforms: meta.platforms.length ? meta.platforms : ['抖音', '小红书', '视频号'],
    canvas: theme.canvas || { width: 1920, height: 1080, fps: 30 },
    palette: theme.palette || {},
    fixedAssets: {
      character: {
        status: character.status || 'unset',
        id: character.id || '',
        name: character.name || '',
        previewUrl: characterUrl,
      },
      tts: {
        status: tts.status || 'unset',
        provider: tts.provider || '',
        model: tts.model || '',
        voiceId: tts.voiceId || '',
        name: tts.name || '',
        speed: Number(tts.speed ?? 1),
      },
    },
    episodeIds,
  };
}

function parseEpisode(account, episodeId) {
  const epDir = path.join(ACCOUNTS_DIR, account.slug, 'episodes', episodeId);
  const scriptPath = path.join(epDir, 'script.md');
  const vsPath = path.join(epDir, 'visual-script.json');
  const manPath = path.join(epDir, 'manifest.json');

  const scriptMd = readText(scriptPath);
  const visual = readJson(vsPath);
  const manifest = readJson(manPath);
  if (!scriptMd && !visual && !manifest) return null;

  const h1 = (scriptMd.match(/^#\s+(.+)$/m) || [])[1] || '';
  const fallbackTitle = h1.replace(/\s*[—–-]\s*爆款口播脚本\s*$/, '').trim() || episodeId;
  const title = (visual && visual.title) || (manifest && manifest.title) || fallbackTitle;
  const code = (visual && visual.code) || (manifest && manifest.code) || '';
  const canvas = (manifest && manifest.canvas) || (visual && visual.canvas) || account.canvas;

  const durationSec = Number((manifest && manifest.totalDurationSec) || (visual && visual.totalDurationSec) || 0);
  const sections = Array.isArray(manifest?.sections) ? manifest.sections : [];
  const shots = sections.length
    ? sections.flatMap((s) => (Array.isArray(s.shots) ? s.shots : []))
    : Array.isArray(visual?.shots)
      ? visual.shots
      : [];
  const captions = Array.isArray(manifest?.captions)
    ? manifest.captions
    : Array.isArray(visual?.captions)
      ? visual.captions
      : [];
  const animeShots = shots.filter((s) => (s.scene || s.component) === 'anime-panel').length;
  const infoShots = shots.filter((s) => (s.scene || s.component) === 'info-board').length;

  const finalPath = path.join(epDir, 'out', 'final.mp4');
  const finalStat = statSafe(finalPath);
  const coverPath = [path.join(epDir, 'out', 'cover.png'), path.join(epDir, 'assets', 'cover.png')].find((p) =>
    fs.existsSync(p),
  );
  const cacheDir = path.join(epDir, 'cache');
  let cacheSegments = 0;
  try {
    cacheSegments = fs.readdirSync(cacheDir).filter((n) => n.toLowerCase().endsWith('.mp3')).length;
  } catch {
    // no cache yet
  }

  const publish = parsePublish(scriptMd);
  const checklist = parseChecklist(scriptMd);
  const mtimes = [
    finalStat?.mtimeMs,
    statSafe(manPath)?.mtimeMs,
    statSafe(vsPath)?.mtimeMs,
    statSafe(scriptPath)?.mtimeMs,
  ].filter(Boolean);
  const updatedAt = mtimes.length ? new Date(Math.max(...mtimes)).toISOString() : new Date(0).toISOString();

  const hasVideo = Boolean(finalStat && finalStat.size > 0);
  const status = hasVideo ? 'rendered' : manifest && visual ? 'ready' : 'draft';
  const videoRel = hasVideo ? relFromRepo(finalPath) : undefined;
  const coverRel = coverPath ? relFromRepo(coverPath) : undefined;

  return {
    id: `${account.slug}--${episodeId}`,
    account: account.slug,
    accountName: account.name,
    episodeId,
    title,
    code,
    durationSec,
    fps: canvas.fps || account.canvas.fps || 30,
    width: canvas.width || account.canvas.width || 1920,
    height: canvas.height || account.canvas.height || 1080,
    shotsCount: shots.length,
    captionsCount: captions.length,
    animeShots,
    infoShots,
    status,
    hasVideo,
    videoUrl: videoRel ? toMediaUrl(videoRel) : undefined,
    videoSize: finalStat?.size || 0,
    coverUrl: coverRel ? toMediaUrl(coverRel) : undefined,
    updatedAt,
    publish: { platforms: publish.platforms, firstComment: publish.firstComment },
    checklist,
    cacheSegments,
    scriptMarkdown: scriptMd,
    paths: {
      script: relFromRepo(scriptPath),
      visualScript: relFromRepo(vsPath),
      manifest: relFromRepo(manPath),
      video: videoRel,
    },
  };
}

export function buildDashboardData() {
  const empty = {
    generatedAt: new Date().toISOString(),
    accounts: [],
    videos: [],
    stats: {
      accounts: 0,
      videos: 0,
      rendered: 0,
      platformCopies: 0,
      firstComments: 0,
      copyItems: 0,
      totalDurationSec: 0,
      totalVideoBytes: 0,
    },
  };
  if (!fs.existsSync(ACCOUNTS_DIR)) return empty;

  const slugs = fs
    .readdirSync(ACCOUNTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((slug) => {
      const dir = path.join(ACCOUNTS_DIR, slug);
      return fs.existsSync(path.join(dir, 'theme.json')) || fs.existsSync(path.join(dir, 'AGENTS.md'));
    });

  const accounts = slugs.map(parseAccount);
  const videos = [];
  for (const account of accounts) {
    for (const episodeId of account.episodeIds) {
      const ep = parseEpisode(account, episodeId);
      if (ep) videos.push(ep);
    }
  }
  videos.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  for (const account of accounts) {
    const list = videos.filter((v) => v.account === account.slug);
    account.counts = {
      episodes: list.length,
      rendered: list.filter((v) => v.status === 'rendered').length,
      copyItems: list.reduce((n, v) => n + v.publish.platforms.length + (v.publish.firstComment ? 1 : 0), 0),
      durationSec: list.reduce((n, v) => n + (v.durationSec || 0), 0),
    };
  }
  accounts.sort(
    (a, b) =>
      b.counts.rendered - a.counts.rendered ||
      b.counts.episodes - a.counts.episodes ||
      a.slug.localeCompare(b.slug),
  );

  const platformCopies = videos.reduce((n, v) => n + v.publish.platforms.length, 0);
  const firstComments = videos.filter((v) => v.publish.firstComment).length;
  const stats = {
    accounts: accounts.length,
    videos: videos.length,
    rendered: videos.filter((v) => v.status === 'rendered').length,
    platformCopies,
    firstComments,
    copyItems: platformCopies + firstComments,
    totalDurationSec: videos.reduce((n, v) => n + (v.durationSec || 0), 0),
    totalVideoBytes: videos.reduce((n, v) => n + (v.videoSize || 0), 0),
  };

  return { generatedAt: new Date().toISOString(), accounts, videos, stats };
}
