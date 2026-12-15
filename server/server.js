'use strict';
// Servidor de Estudio de stencils: archivos de la app + API con sesión.
// Sin dependencias externas: solo módulos de Node.
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./store');

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const PUB = path.resolve(__dirname, '..', 'public');
const SECURE = process.env.COOKIE_SECURE !== 'false';
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';
const MAX_IMG = (+process.env.MAX_IMAGE_MB || 20) * 1048576;
const MAX_JSON = 6 * 1048576;
const SESSION_MS = (+process.env.SESSION_DAYS || 30) * 864e5;
const PUBLIC_ORIGIN = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).origin : null;
const COOKIE = SECURE ? '__Host-sid' : 'sid';

const log = (...a) => console.log(new Date().toISOString(), ...a);

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:",
  "font-src 'self'", "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'",
  "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"
].join('; ');

function secHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (SECURE) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}
function send(res, code, obj, headers = {}) {
  const b = obj === undefined ? '' : JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(b);
}
const err = (status, msg) => Object.assign(new Error(msg), { status, expose: true });

function clientIp(req) {
  if (TRUST_PROXY) { const f = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(); if (f) return f; }
  return req.socket.remoteAddress || '?';
}
function readBody(req, max) {
  return new Promise((ok, no) => {
    const len = +req.headers['content-length'];
    if (len > max) { req.resume(); return no(err(413, 'Archivo demasiado grande.')); }
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > max) { no(err(413, 'Archivo demasiado grande.')); req.destroy(); } else ch.push(c); });
    req.on('end', () => ok(Buffer.concat(ch)));
    req.on('error', no);
  });
}
async function readJsonBody(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw err(415, 'Formato no válido.');
  try { return JSON.parse((await readBody(req, MAX_JSON)).toString('utf8')); }
  catch (e) { if (e.status) throw e; throw err(400, 'Datos no válidos.'); }
}

/* ---------- límites de intentos ---------- */
const hits = new Map(); // ip -> {n,t}  (todas las peticiones a la API)
const fails = new Map(); // clave -> {n,t} (inicios de sesión fallidos)
function tooMany(map, key, max, win) { const f = map.get(key); if (!f || Date.now() - f.t > win) return false; return f.n >= max; }
function bump(map, key, win) { const now = Date.now(); let f = map.get(key); if (!f || now - f.t > win) { f = { n: 0, t: now }; map.set(key, f); } f.n++; }
setInterval(() => { const now = Date.now(); for (const [m, w] of [[hits, 60e3], [fails, 15 * 60e3]]) for (const [k, f] of m) if (now - f.t > w) m.delete(k); }, 60e3).unref();

/* ---------- sesiones ---------- */
const sessions = new Map(); // sha256(token) -> {h, uid, created, exp}
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
let sessT = null;
function persistSessions() {
  clearTimeout(sessT);
  sessT = setTimeout(() => S.writeAtomic(S.F_SESS, JSON.stringify([...sessions.values()])).catch(e => log('sesiones', e.message)), 300);
}
async function loadSessions() {
  const now = Date.now();
  for (const s of await S.readJson(S.F_SESS, [])) if (s.exp > now) sessions.set(s.h, s);
}
function getCookie(req, name) {
  for (const p of String(req.headers.cookie || '').split(';')) {
    const i = p.indexOf('='); if (i > 0 && p.slice(0, i).trim() === name) return p.slice(i + 1).trim();
  }
  return null;
}
function cookieHeader(val, maxAge) {
  return `${COOKIE}=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`;
}
async function auth(req) {
  const t = getCookie(req, COOKIE); if (!t || t.length > 100) return null;
  const s = sessions.get(sha(t)); if (!s) return null;
  if (s.exp < Date.now()) { sessions.delete(s.h); persistSessions(); return null; }
  const u = await S.findUserById(s.uid);
  if (!u || (u.pwChanged || 0) > s.created) { sessions.delete(s.h); persistSessions(); return null; }
  if (s.exp - Date.now() < SESSION_MS - 864e5) { s.exp = Date.now() + SESSION_MS; persistSessions(); } // renovación diaria
  return { user: u, session: s };
}

/* ---------- archivos estáticos ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'
};
async function serveStatic(req, res, p) {
  if (p === '/') p = '/index.html';
  let f;
  try { f = path.join(PUB, path.normalize(decodeURIComponent(p))); } catch { return send(res, 400, { error: 'Ruta no válida' }); }
  const type = MIME[path.extname(f)];
  if (!f.startsWith(PUB + path.sep) || !type || f.endsWith('.map')) return send(res, 404, { error: 'No encontrado' });
  let st; try { st = await fsp.stat(f); } catch { return send(res, 404, { error: 'No encontrado' }); }
  if (!st.isFile()) return send(res, 404, { error: 'No encontrado' });
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const h = { 'Content-Type': type, ETag: etag, 'Cache-Control': 'no-cache' };
  if (p === '/sw.js') h['Service-Worker-Allowed'] = '/';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, { ...h, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
}

/* ---------- validación ---------- */
function sniffImage(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
function cleanProject(b) {
  const num = (v, a, z) => typeof v === 'number' && isFinite(v) && v >= a && v <= z;
  if (!b || typeof b !== 'object') throw err(400, 'Datos no válidos.');
  if (typeof b.name !== 'string' || b.name.length > 100) throw err(400, 'Nombre no válido.');
  if (typeof b.state !== 'string' || b.state.length > 5 * 1048576) throw err(400, 'Diseño no válido.');
  try { const s = JSON.parse(b.state); if (!s || typeof s !== 'object' || Array.isArray(s)) throw 0; } catch { throw err(400, 'Diseño no válido.'); }
  if (typeof b.thumb !== 'string' || b.thumb.length > 300000 || (b.thumb && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.thumb))) throw err(400, 'Miniatura no válida.');
  if (!num(b.wmm, 1, 5000) || !num(b.hmm, 1, 5000)) throw err(400, 'Medidas no válidas.');
  return { name: b.name.trim() || 'Sin nombre', state: b.state, thumb: b.thumb, wmm: b.wmm, hmm: b.hmm, created: num(b.created, 0, 1e14) ? b.created : Date.now() };
}

/* ---------- API ---------- */
function expectedOrigin(req) {
  if (PUBLIC_ORIGIN) return PUBLIC_ORIGIN;
  const proto = TRUST_PROXY ? String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() : (req.socket.encrypted ? 'https' : 'http');
  return `${proto}://${req.headers.host}`;
}
async function api(req, res, p) {
  const ip = clientIp(req);
  if (tooMany(hits, ip, 600, 60e3)) return send(res, 429, { error: 'Demasiadas solicitudes. Espera un momento.' });
  bump(hits, ip, 60e3);

  // Protección CSRF: cabecera propia + origen correcto en todo lo que cambia datos.
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (req.headers['x-stencil'] !== '1') return send(res, 403, { error: 'Solicitud no permitida.' });
    const o = req.headers.origin;
    if (o && o !== expectedOrigin(req)) return send(res, 403, { error: 'Origen no permitido.' });
  }

  if (p === '/api/login' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const email = S.normEmail(b.email), pw = typeof b.password === 'string' ? b.password : '';
    if (tooMany(fails, 'ip:' + ip, 10, 15 * 60e3) || tooMany(fails, 'em:' + email, 8, 15 * 60e3))
      return send(res, 429, { error: 'Demasiados intentos. Prueba otra vez en 15 minutos.' });
    const u = await S.findUser(email);
    if (!(await S.verifyPassword(u, pw.slice(0, 200)))) {
      bump(fails, 'ip:' + ip, 15 * 60e3); bump(fails, 'em:' + email, 15 * 60e3);
      log('login fallido', ip);
      return send(res, 401, { error: 'Correo o contraseña incorrectos.' });
    }
    fails.delete('em:' + email);
    const tok = crypto.randomBytes(32).toString('base64url'), now = Date.now();
    const s = { h: sha(tok), uid: u.id, created: now, exp: now + SESSION_MS };
    sessions.set(s.h, s); persistSessions();
    log('login', u.email, ip);
    return send(res, 200, { email: u.email }, { 'Set-Cookie': cookieHeader(tok, Math.floor(SESSION_MS / 1000)) });
  }

  const a = await auth(req);
  if (p === '/api/logout' && req.method === 'POST') {
    if (a) { sessions.delete(a.session.h); persistSessions(); }
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0) });
  }
  if (!a) return send(res, 401, { error: 'Inicia sesión.' });
  const uid = a.user.id;

  if (p === '/api/me' && req.method === 'GET') return send(res, 200, { email: a.user.email });

  if (p === '/api/password' && req.method === 'POST') {
    const b = await readJsonBody(req);
    if (tooMany(fails, 'pw:' + uid, 8, 15 * 60e3)) return send(res, 429, { error: 'Demasiados intentos. Espera 15 minutos.' });
    if (!(await S.verifyPassword(a.user, String(b.current || '').slice(0, 200)))) { bump(fails, 'pw:' + uid, 15 * 60e3); return send(res, 400, { error: 'La contraseña actual no es correcta.' }); }
    const prob = S.passwordProblem(b.next); if (prob) return send(res, 400, { error: prob });
    await S.setPassword(uid, b.next);
    // cerrar las demás sesiones y dejar esta abierta con una nueva
    for (const [h, s] of sessions) if (s.uid === uid) sessions.delete(h);
    const tok = crypto.randomBytes(32).toString('base64url'), now = Date.now() + 1;
    const s = { h: sha(tok), uid, created: now, exp: now + SESSION_MS }; sessions.set(s.h, s); persistSessions();
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader(tok, Math.floor(SESSION_MS / 1000)) });
  }

  if (p === '/api/projects' && req.method === 'GET') {
    let names = [];
    try { names = await fsp.readdir(S.pdir(uid)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const out = [];
    for (const n of names) {
      if (!n.endsWith('.json')) continue;
      try { const r = JSON.parse(await fsp.readFile(path.join(S.pdir(uid), n), 'utf8')); out.push({ id: n.slice(0, -5), name: r.name, thumb: r.thumb, wmm: r.wmm, hmm: r.hmm, created: r.created, updated: r.updated }); } catch { /* archivo dañado: se omite */ }
    }
    return send(res, 200, out);
  }

  const m = p.match(/^\/api\/projects\/([a-z0-9]{6,40})(\/image)?$/);
  if (m) {
    const id = m[1];
    if (m[2]) {
      const f = S.pfile(uid, id, 'img');
      if (req.method === 'GET') {
        let b; try { b = await fsp.readFile(f); } catch { return send(res, 404, { error: 'No encontrado' }); }
        res.writeHead(200, { 'Content-Type': sniffImage(b) || 'application/octet-stream', 'Cache-Control': 'private, no-cache', 'Content-Length': b.length });
        return res.end(b);
      }
      if (req.method === 'PUT') {
        const b = await readBody(req, MAX_IMG);
        if (!sniffImage(b)) return send(res, 415, { error: 'Solo se aceptan imágenes JPG, PNG o WebP.' });
        await S.writeAtomic(f, b);
        return send(res, 200, { ok: true });
      }
    } else {
      const f = S.pfile(uid, id, 'json');
      if (req.method === 'GET') {
        try { return send(res, 200, { id, ...JSON.parse(await fsp.readFile(f, 'utf8')) }); }
        catch { return send(res, 404, { error: 'No encontrado' }); }
      }
      if (req.method === 'PUT') {
        const rec = { ...cleanProject(await readJsonBody(req)), updated: Date.now() };
        await S.writeAtomic(f, JSON.stringify(rec));
        return send(res, 200, { id, updated: rec.updated });
      }
      if (req.method === 'DELETE') {
        await fsp.rm(f, { force: true }); await fsp.rm(S.pfile(uid, id, 'img'), { force: true });
        return send(res, 200, { ok: true });
      }
    }
  }
  return send(res, 404, { error: 'No encontrado' });
}

/* ---------- arranque ---------- */
const server = http.createServer(async (req, res) => {
  secHeaders(res);
  try {
    const p = new URL(req.url, 'http://x').pathname;
    if (p === '/healthz') return send(res, 200, { ok: true });
    if (p.startsWith('/api/')) return await api(req, res, p);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Método no permitido' });
    return await serveStatic(req, res, p);
  } catch (e) {
    if (!e.expose && e.status !== 400) log('error', e.stack || e.message);
    if (res.headersSent) return res.destroy();
    send(res, e.status || 500, { error: e.expose || e.status ? e.message : 'Error interno del servidor.' });
  }
});
server.headersTimeout = 20e3;
server.requestTimeout = 120e3;
server.keepAliveTimeout = 5e3;

(async () => {
  await fsp.mkdir(S.DATA, { recursive: true, mode: 0o700 });
  await loadSessions();
  if (!(await S.getUsers()).length && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await S.createUser(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    log('usuario inicial creado:', S.normEmail(process.env.ADMIN_EMAIL));
  }
  if (!(await S.getUsers()).length) log('AVISO: no hay usuarios. Crea uno con: node server/cli.js crear-usuario tu@correo.com');
  server.listen(PORT, HOST, () => log(`Estudio de stencils escuchando en ${HOST}:${PORT}`));
})().catch(e => { log('no se pudo iniciar:', e.message); process.exit(1); });

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  log('cerrando…');
  S.writeAtomic(S.F_SESS, JSON.stringify([...sessions.values()])).finally(() => server.close(() => process.exit(0)));
  setTimeout(() => process.exit(0), 8000).unref();
});
