/**
 * Local demonstration API, Node.js 18+ (no dependencies / database).
 * Run from the extracted project with: node local-board-server.cjs
 * This server is intentionally loopback-only and is NOT a public inquiry service.
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const schema = require('./script/board-data.js');
const ROOT = __dirname;
const PORT = Number(process.env.BOARD_PORT || 8787);
const DATA = path.resolve(process.env.BOARD_DATA_PATH || path.join(os.homedir(), '.moonmoons-board-demo', 'inquiries.json'));
const HOST = '127.0.0.1';
const ALLOWED_HOST = HOST + ':' + PORT;
const ORIGIN = 'http://' + ALLOWED_HOST;
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
function atomicWrite(document) {
  fs.mkdirSync(path.dirname(DATA), { recursive: true, mode: 0o700 });
  const temp = DATA + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(document, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    fs.renameSync(temp, DATA);
  } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
function readDocument() {
  if (!fs.existsSync(DATA)) atomicWrite(schema.seed());
  if (fs.statSync(DATA).size > schema.MAX_BYTES) throw new Error('저장 파일이 너무 큽니다.');
  return schema.normalizeDocument(JSON.parse(fs.readFileSync(DATA, 'utf8')));
}
function json(res, code, value) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}
function sendError(res, code, error) { json(res, code, { error }); }
async function readBody(req) {
  let size = 0; const buffers = [];
  if (Number(req.headers['content-length']) > schema.MAX_BYTES) throw Object.assign(new Error('요청이 너무 큽니다.'), { code: 413 });
  for await (const chunk of req) {
    size += chunk.length;
    if (size > schema.MAX_BYTES) throw Object.assign(new Error('요청이 너무 큽니다.'), { code: 413 });
    buffers.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(buffers).toString('utf8')); }
  catch { throw Object.assign(new Error('JSON 형식이 올바르지 않습니다.'), { code: 400 }); }
}
const server = http.createServer(async (req, res) => {
  // Restrict Host and Origin to prevent cross-origin writes and DNS rebinding.
  if (req.headers.host !== ALLOWED_HOST) return sendError(res, 403, '로컬 주소만 허용합니다.');
  if (req.headers.origin && req.headers.origin !== ORIGIN) return sendError(res, 403, '다른 출처의 요청은 허용되지 않습니다.');
  let url;
  try { url = new URL(req.url, ORIGIN); } catch { return sendError(res, 400, '잘못된 요청입니다.'); }
  if (url.pathname === '/api/inquiries') {
    try {
      if (req.method === 'GET') return json(res, 200, readDocument());
      if (req.method !== 'PUT') return sendError(res, 405, 'GET, PUT만 허용합니다.');
      if (req.headers.origin !== ORIGIN || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return sendError(res, 403, '같은 출처에서 JSON으로 요청해 주세요.');
      const raw = await readBody(req);
      let next;
      try { next = schema.normalizeDocument(raw); }
      catch (err) { return sendError(res, 400, err.message); }
      const current = readDocument();
      if (current.revision !== next.revision) return sendError(res, 409, '다른 창에서 변경되었습니다. 새로고침 후 다시 시도해 주세요.');
      next.revision += 1;
      atomicWrite(next);
      return json(res, 200, next);
    } catch (err) {
      console.error('Local file API:', err.message);
      return sendError(res, Number.isInteger(err.code) ? err.code : 500, Number.isInteger(err.code) ? err.message : '파일 저장 또는 조회에 실패했습니다.');
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, '허용되지 않는 요청입니다.');
  let name;
  try { name = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'; }
  catch { return sendError(res, 400, '잘못된 경로입니다.'); }
  // Explicitly restrict assets: no dotfiles, backend source, JSON data, old résumé or arbitrary paths.
  const allowed = /^(?:[a-zA-Z0-9_-]+\.html|(?:history|layout|schedule|bootstrap)\/[a-zA-Z0-9_-]+\.html|css\/[a-zA-Z0-9_-]+\.css|script\/(?:vendor\/)?[a-zA-Z0-9_.-]+\.js|script\/vendor\/VUE-LICENSE\.txt|files\/skill_inventory\.docx|(?:images|img)\/[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp|svg|ico))$/i;
  if (!allowed.test(name)) return sendError(res, 404, '파일을 찾을 수 없습니다.');
  const file = path.resolve(ROOT, name);
  try {
    const real = fs.realpathSync(file);
    if (!real.startsWith(fs.realpathSync(ROOT) + path.sep) || !fs.statSync(real).isFile() || real === DATA) return sendError(res, 404, '파일을 찾을 수 없습니다.');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(real).on('error', () => res.destroy()).pipe(res);
  } catch { return sendError(res, 404, '파일을 찾을 수 없습니다.'); }
});
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error('BOARD_PORT는 1024~65535 사이여야 합니다.');
readDocument();
server.listen(PORT, HOST, () => console.log('Vue board: ' + ORIGIN + '/portfolio.html\nJSON file: ' + DATA + '\nCtrl+C to stop. Local demo only.'));
