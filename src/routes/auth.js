import { must, sha, hex, enc, uuid, limit } from '../lib.js';
import { mail } from '../services/email.js';

const hashPassword = async (password, salt) => hex(await crypto.subtle.deriveBits(
  { name: 'PBKDF2', hash: 'SHA-256', salt: enc(salt), iterations: 100000 },
  await crypto.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveBits']), 256));
const validPassword = p => { p = String(p || ''); must(p.length >= 8 && p.length <= 200, 'Use a password of 8 or more characters.'); return p; };
const cleanEmail = e => String(e || '').trim().toLowerCase();

async function startSession({ db, headers }, userId) {
  const token = uuid() + uuid();
  await db.run('insert into sessions values(?,?,?)', await sha(token), userId, Date.now() + 30 * 86400000);
  headers['set-cookie'] = `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
}
async function emailLink({ db, env, url, ctx }, user, kind, subject, line, minutes) {
  const token = uuid() + uuid();
  await db.run('delete from tokens where expires<? or (user=? and kind=?)', Date.now(), user.id, kind);
  await db.run('insert into tokens values(?,?,?,?)', await sha(token), user.id, kind, Date.now() + minutes * 60000);
  ctx.waitUntil(mail(env, url, user.email, subject, line, `${url.origin}/#${kind}/${token}`));
}
const sendVerification = (c, user) => emailLink(c, user, 'verify', 'Confirm your email', 'Open this link to confirm your Anonichat email. It works for 24 hours.', 1440);
async function redeem({ db, ip, body }, kind) {
  await limit(db, 'token' + ip, 20);
  const row = await db.one('select * from tokens where hash=? and kind=? and expires>?', await sha(String(body.token)), kind, Date.now());
  must(row, 'This link has expired or was already used.');
  return row;
}
async function consume({ db }, row) {
  await db.run('insert or ignore into verified values(?)', row.user);
  await db.run('delete from tokens where hash=?', row.hash);
  return true;
}

export default {
  async signup(c) {
    await limit(c.db, 'auth' + c.ip, 15);
    must(c.body.adult === true, 'You need to be 18 or older to use Anonichat.');
    const email = cleanEmail(c.body.email), password = validPassword(c.body.password);
    must(/^\S+@\S+\.\S+$/.test(email), 'Enter a valid email.');
    must(!await c.db.one('select 1 from users where email=?', email), 'That email already has an account.');
    const id = uuid(), salt = uuid();
    await c.db.run('insert into users(id,email,salt,hash) values(?,?,?,?)', id, email, salt, await hashPassword(password, salt));
    await startSession(c, id);
    await sendVerification(c, { id, email });
    return true;
  },
  async login(c) {
    await limit(c.db, 'auth' + c.ip, 15);
    const user = await c.db.one('select * from users where email=?', cleanEmail(c.body.email));
    must(user && await hashPassword(String(c.body.password), user.salt) === user.hash, 'Wrong email or password.');
    await startSession(c, user.id);
    return true;
  },
  async delete_account({ db, me, body, headers, ip }) {
    must(me, 'Please log in again.');
    await limit(db, 'auth' + ip, 15);
    must(await hashPassword(String(body.password), me.salt) === me.hash, 'Wrong password.');
    await db.run('delete from push where target=?', 'u:' + me.id);
    await db.run('delete from users where id=?', me.id);
    headers['set-cookie'] = 'sid=; Path=/; Max-Age=0';
    return true;
  },
  async logout({ db, me, sid, body, headers }) {
    if (me && body.endpoint) await db.run('delete from push where endpoint=? and target=?', String(body.endpoint), 'u:' + me.id);
    if (sid) await db.run('delete from sessions where hash=?', await sha(sid));
    headers['set-cookie'] = 'sid=; Path=/; Max-Age=0';
    return true;
  },
  async request_reset(c) {
    const email = cleanEmail(c.body.email);
    await limit(c.db, 'reset' + c.ip, 5);
    await limit(c.db, 'reset' + email, 3);
    const user = await c.db.one('select id,email from users where email=?', email);
    if (user) await emailLink(c, user, 'reset', 'Reset your password', 'Open this link to choose a new password. It works for 1 hour.', 60);
    return true;
  },
  async reset(c) {
    const row = await redeem(c, 'reset'), salt = uuid();
    await c.db.run('update users set salt=?,hash=? where id=?', salt, await hashPassword(validPassword(c.body.password), salt), row.user);
    await c.db.run('delete from sessions where user=?', row.user);
    return consume(c, row);
  },
  async verify(c) { return consume(c, await redeem(c, 'verify')); },
  async resend_verify(c) {
    must(c.me, 'Please log in again.');
    await limit(c.db, 'verify' + c.me.id, 3);
    await sendVerification(c, c.me);
    return true;
  },
};
