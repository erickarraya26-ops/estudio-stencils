'use strict';
// Administración de usuarios desde la terminal.
//   node server/cli.js crear-usuario correo@ejemplo.com
//   node server/cli.js cambiar-clave correo@ejemplo.com
//   node server/cli.js borrar-usuario correo@ejemplo.com
//   node server/cli.js listar
// La contraseña se pide por teclado (sin mostrarse) o se lee de STENCIL_PASSWORD.
const S = require('./store');

function ask(q) {
  return new Promise(ok => {
    const { stdin, stdout } = process;
    stdout.write(q);
    if (!stdin.isTTY) { let d = ''; stdin.setEncoding('utf8'); stdin.on('data', c => d += c); stdin.on('end', () => ok(d.split('\n')[0])); return; }
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let s = '';
    const on = c => {
      for (const ch of c) {
        if (ch === '\r' || ch === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); stdout.write('\n'); return ok(s); }
        if (ch === '\u0003') process.exit(1);
        if (ch === '\u007f') s = s.slice(0, -1); else s += ch;
      }
    };
    stdin.on('data', on);
  });
}
async function newPassword() {
  if (process.env.STENCIL_PASSWORD) return process.env.STENCIL_PASSWORD;
  const a = await ask('Contraseña nueva (mínimo 10 caracteres): ');
  const b = await ask('Repite la contraseña: ');
  if (a !== b) throw new Error('Las contraseñas no coinciden.');
  return a;
}

(async () => {
  const [cmd, email] = process.argv.slice(2);
  if (cmd === 'listar') {
    const us = await S.getUsers();
    if (!us.length) console.log('No hay usuarios.');
    for (const u of us) console.log(`${u.email}  (creado ${new Date(u.created).toLocaleDateString('es-BO')})`);
    return;
  }
  if (!email) throw new Error('Uso: node server/cli.js crear-usuario|cambiar-clave|borrar-usuario correo  |  listar');
  if (cmd === 'crear-usuario') { await S.createUser(email, await newPassword()); console.log('Usuario creado:', S.normEmail(email)); return; }
  const u = await S.findUser(email); if (!u) throw new Error('No existe ese usuario.');
  if (cmd === 'cambiar-clave') { await S.setPassword(u.id, await newPassword()); console.log('Contraseña cambiada. Se cerraron sus sesiones abiertas.'); return; }
  if (cmd === 'borrar-usuario') { await S.deleteUser(u.id); console.log('Usuario y sus diseños borrados.'); return; }
  throw new Error('Comando desconocido: ' + cmd);
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
