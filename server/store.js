'use strict';
// Almacenamiento en disco: usuarios, sesiones y proyectos dentro de DATA_DIR.
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA = path.resolve(process.env.DATA_DIR || '/data');
const F_USERS = path.join(DATA, 'users.json');
const F_SESS = path.join(DATA, 'sessions.json');
const D_PROJ = path.join(DATA, 'projects');

const ID_RE = /^[a-z0-9]{6,40}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const MIN_PW = 10;

async function readJson(f, def) {
  try { return JSON.parse(await fsp.readFile(f, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return def; throw e; }
}
async function writeAtomic(f, data) {
  await fsp.mkdir(path.dirname(f), { recursive: true, mode: 0o700 });
  const t = `${f}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fsp.writeFile(t, data, { mode: 0o600 });
  await fsp.rename(t, f);
}

/* ---------- contraseñas (scrypt) ---------- */
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
function scrypt(pw, salt) {
  return new Promise((ok, no) => crypto.scrypt(String(pw).normalize('NFKC'), salt, 64, SCRYPT, (e, k) => e ? no(e) : ok(k)));
}
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return { salt: salt.toString('base64'), hash: (await scrypt(pw, salt)).toString('base64') };
}
const DUMMY = { salt: crypto.randomBytes(16).toString('base64'), hash: crypto.randomBytes(64).toString('base64') };
async function verifyPassword(user, pw) {
  const u = user || DUMMY; // misma duración aunque el usuario no exista
  const k = await scrypt(pw, Buffer.from(u.salt, 'base64'));
  const ok = crypto.timingSafeEqual(k, Buffer.from(u.hash, 'base64'));
  return !!user && ok;
}
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < MIN_PW) return `La contraseña debe tener al menos ${MIN_PW} caracteres.`;
  if (pw.length > 200) return 'La contraseña es demasiado larga.';
  return null;
}

/* ---------- usuarios ---------- */
let uCache = { mtime: -1, list: [] };
async function getUsers() {
  let st;
  try { st = await fsp.stat(F_USERS); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  if (st.mtimeMs !== uCache.mtime) uCache = { mtime: st.mtimeMs, list: await readJson(F_USERS, []) };
  return uCache.list;
}
async function saveUsers(list) { await writeAtomic(F_USERS, JSON.stringify(list, null, 1)); uCache.mtime = -1; }
const normEmail = e => String(e || '').trim().toLowerCase();
async function findUser(email) { const e = normEmail(email); return (await getUsers()).find(u => u.email === e) || null; }
async function findUserById(id) { return (await getUsers()).find(u => u.id === id) || null; }
async function createUser(email, pw) {
  const e = normEmail(email);
  if (!EMAIL_RE.test(e)) throw new Error('Correo no válido.');
  const p = passwordProblem(pw); if (p) throw new Error(p);
  const list = [...await getUsers()];
  if (list.some(u => u.email === e)) throw new Error('Ese correo ya existe.');
  const u = { id: crypto.randomBytes(12).toString('hex'), email: e, ...(await hashPassword(pw)), created: Date.now(), pwChanged: Date.now() };
  list.push(u); await saveUsers(list); return u;
}
async function setPassword(id, pw) {
  const p = passwordProblem(pw); if (p) throw new Error(p);
  const list = (await getUsers()).map(u => ({ ...u }));
  const u = list.find(x => x.id === id); if (!u) throw new Error('Usuario no encontrado.');
  Object.assign(u, await hashPassword(pw), { pwChanged: Date.now() });
  await saveUsers(list);
}
async function deleteUser(id) {
  await saveUsers((await getUsers()).filter(u => u.id !== id));
  await fsp.rm(path.join(D_PROJ, id), { recursive: true, force: true });
}

/* ---------- proyectos ---------- */
const pdir = uid => path.join(D_PROJ, uid);
const pfile = (uid, id, ext) => {
  if (!/^[a-f0-9]{24}$/.test(uid) || !ID_RE.test(id)) throw Object.assign(new Error('id'), { status: 400 });
  return path.join(pdir(uid), `${id}.${ext}`);
};

module.exports = {
  DATA, F_SESS, ID_RE, readJson, writeAtomic, hashPassword, verifyPassword, passwordProblem,
  getUsers, findUser, findUserById, createUser, setPassword, deleteUser, normEmail, pdir, pfile
};
