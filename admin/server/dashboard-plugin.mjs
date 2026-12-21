import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, buildDashboardData } from './dashboard-data.mjs';

const ACCOUNTS_DIR = path.join(REPO_ROOT, 'accounts');

const MIME = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function serveMedia(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  const rel = pathname.slice('/media/'.length);
  if (!rel) {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }
  const filePath = path.resolve(REPO_ROOT, rel);
  const allowed = filePath === ACCOUNTS_DIR || filePath.startsWith(ACCOUNTS_DIR + path.sep);
  if (!allowed) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }
  if (!stat.isFile()) {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const total = stat.size;
  const mime = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (!m) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${total}`);
      res.end();
      return;
    }
    let start;
    let end;
    if (m[1] === '' && m[2] !== '') {
      const suffix = Number.parseInt(m[2], 10);
      start = Math.max(0, total - suffix);
      end = total - 1;
    } else {
      start = Number.parseInt(m[1] || '0', 10);
      end = m[2] ? Number.parseInt(m[2], 10) : total - 1;
    }
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${total}`);
      res.end();
      return;
    }
    end = Math.min(end, total - 1);
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', end - start + 1);
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'no-cache');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => res.destroy());
    stream.pipe(res);
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Length', total);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-cache');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

export function dashboardPlugin() {
  const middleware = (req, res, next) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    } catch {
      next();
      return;
    }

    if (pathname === '/api/dashboard') {
      try {
        sendJson(res, 200, buildDashboardData());
      } catch (err) {
        sendJson(res, 500, { error: err?.message || '扫描数据失败' });
      }
      return;
    }

    if (pathname.startsWith('/media/')) {
      serveMedia(req, res, pathname);
      return;
    }

    next();
  };

  return {
    name: 'matrix-dashboard-server',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
