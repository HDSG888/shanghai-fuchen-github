'use strict';

/**
 * 静态资源响应器：
 *  - 文本资源按 Accept-Encoding 自动 br / gzip 压缩（零第三方依赖）；
 *  - 返回 ETag / Last-Modified，支持 If-None-Match / If-Modified-Since → 304；
 *  - 压缩结果按「文件路径 + mtime + size」缓存，文件更新后自动失效；
 *  - 调用方决定 Cache-Control；推荐文本资源用 no-cache（每次校验但可复用 304）。
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const COMPRESSIBLE = new Set(['.html', '.htm', '.js', '.css', '.json', '.svg', '.xml', '.txt']);
const MIN_COMPRESS_BYTES = 1024;
const MAX_COMPRESS_BYTES = 8 * 1024 * 1024;
const variants = new Map();

function acceptsEncoding(header, encoding) {
  if (!header) return false;
  let explicit = null;
  let wildcard = null;
  String(header).split(',').forEach((part) => {
    const pieces = part.trim().toLowerCase().split(';');
    const name = pieces[0].trim();
    if (!name) return;
    let q = 1;
    pieces.slice(1).forEach((piece) => {
      const match = /^\s*q\s*=\s*([0-9.]+)\s*$/.exec(piece);
      if (match) q = Number(match[1]);
    });
    if (name === encoding) explicit = q;
    if (name === '*') wildcard = q;
  });
  if (explicit !== null) return explicit > 0;
  return wildcard !== null && wildcard > 0;
}

function chooseEncoding(req, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase();
  if (!COMPRESSIBLE.has(ext)) return '';
  if (stat.size < MIN_COMPRESS_BYTES || stat.size > MAX_COMPRESS_BYTES) return '';
  const header = req.headers['accept-encoding'];
  if (acceptsEncoding(header, 'br')) return 'br';
  if (acceptsEncoding(header, 'gzip')) return 'gzip';
  return '';
}

function makeEtag(stat) {
  return `W/"${Number(stat.size).toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
}

function cacheEntry(filePath, stat) {
  let entry = variants.get(filePath);
  if (!entry || entry.mtimeMs !== stat.mtimeMs || entry.size !== stat.size) {
    entry = { mtimeMs: stat.mtimeMs, size: stat.size, raw: null, encoded: new Map() };
    variants.set(filePath, entry);
  }
  return entry;
}

function compress(raw, encoding) {
  if (encoding === 'br') {
    return zlib.brotliCompressSync(raw, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length
      }
    });
  }
  return zlib.gzipSync(raw, { level: 6 });
}

function isFresh(req, etag, mtimeMs) {
  const ifNoneMatch = req.headers['if-none-match'];
  if (ifNoneMatch) {
    const tags = String(ifNoneMatch).split(',').map((tag) => tag.trim());
    if (tags.includes('*') || tags.includes(etag)) return true;
  } else {
    const since = req.headers['if-modified-since'];
    if (since) {
      const time = Date.parse(since);
      if (Number.isFinite(time)) return Math.floor(mtimeMs / 1000) * 1000 <= time;
    }
  }
  return false;
}

async function sendStatic(req, res, filePath, stat, contentType, cacheControl) {
  const etag = makeEtag(stat);
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'ETag': etag,
    'Last-Modified': stat.mtime.toUTCString(),
    'X-Content-Type-Options': 'nosniff'
  };
  const ext = path.extname(filePath).toLowerCase();
  if (COMPRESSIBLE.has(ext)) headers.Vary = 'Accept-Encoding';

  if (isFresh(req, etag, stat.mtimeMs)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  const encoding = chooseEncoding(req, filePath, stat);
  if (encoding) {
    const entry = cacheEntry(filePath, stat);
    if (!entry.raw) entry.raw = await fs.promises.readFile(filePath);
    let body = entry.encoded.get(encoding);
    if (!body) {
      body = compress(entry.raw, encoding);
      entry.encoded.set(encoding, body);
    }
    headers['Content-Encoding'] = encoding;
    headers['Content-Length'] = String(body.length);
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(body);
    return;
  }

  headers['Content-Length'] = String(stat.size);
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  await new Promise((resolve) => {
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      res.destroy();
      resolve();
    });
    res.on('close', resolve);
    stream.pipe(res);
  });
}

module.exports = { sendStatic, acceptsEncoding };
