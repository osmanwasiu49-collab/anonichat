export class Fail extends Error {}
export const must = (ok, message) => { if (!ok) throw new Fail(message); };
export const enc = s => new TextEncoder().encode(s);
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc(s)));
export const uuid = () => crypto.randomUUID();
export const messageText = s => {
  s = String(s ?? '').trim();
  must(s && s.length <= 1000, 'Messages must be 1 to 1000 characters.');
  must(!abusive.test(s), 'This message looks abusive, so it was not sent.');
  return s;
};
// A first line of defence only: easy to get around, so reporting still matters
const abusive = /\b(kill (yourself|urself)|kys|go (and )?die|i('| wi)?ll (kill|rape) (you|u))\b/i;
export const database = d1 => {
  const q = (sql, args) => d1.prepare(sql).bind(...args);
  return {
    one: (sql, ...args) => q(sql, args).first(),
    run: (sql, ...args) => q(sql, args).run(),
    all: async (sql, ...args) => (await q(sql, args).all()).results,
  };
};
// Sliding 10-minute window
export async function limit(db, key, max) {
  const now = Date.now();
  await db.run('delete from hits where at<?', now - 86400000);
  const { n } = await db.one('select count(*) n from hits where key=? and at>?', key, now - 600000);
  must(n < max, 'Too many attempts. Try again in a few minutes.');
  await db.run('insert into hits values(?,?)', key, now);
}
// side: 1 = inbox owner, 0 = anonymous sender
export const thread = (db, id, side) => db.all(
  'select id,from_owner=? mine,body,at,at<=coalesce((select at from seen where thread=m.thread and side=?),0) read,(select quote from replies where message=m.id) quote from messages m where thread=? order by id',
  side, 1 - side, id);
export const markSeen = async (db, id, side) => (await db.run(
  'insert into seen select ?1,?2,?3 where exists(select 1 from messages where thread=?1 and from_owner!=?2 and at>coalesce((select at from seen where thread=?1 and side=?2),0)) on conflict(thread,side) do update set at=?3',
  id, side, Date.now())).meta.changes > 0;
export async function addMessage(db, id, fromOwner, body, replyTo) {
  const { meta } = await db.run('insert into messages(thread,from_owner,body,at) values(?,?,?,?)', id, fromOwner, body, Date.now());
  // The quote is copied from the same conversation only
  if (replyTo) await db.run('insert into replies select ?,substr(body,1,140) from messages where id=? and thread=?', meta.last_row_id, Number(replyTo), id);
}
export const notBanned = async (db, ip) => must(!await db.one('select 1 from banned where ip_hash=?', ip), 'Sending is disabled on this connection.');
