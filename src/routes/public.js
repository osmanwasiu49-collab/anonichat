import { must, sha, uuid, limit, messageText, thread, markSeen, addMessage, notBanned } from '../lib.js';
import { notifyOwner } from '../services/notify.js';
import { signal } from '../room.js';
import { vapid } from '../services/push.js';

const find = async ({ db, body }) => db.one('select t.*,u.name to_name from threads t join users u on u.id=t.owner where token_hash=?', await sha(String(body.token)));
const names = ['Quiet Fox', 'Night Owl', 'Paper Moon', 'Velvet Echo', 'Hidden Comet', 'Soft Static'];
const tokens = body => (Array.isArray(body.tokens) ? body.tokens : []).slice(0, 20);

export default {
  get_profile: ({ db, body }) => db.one('select name,bio,accepting from users where username=?', String(body.u).toLowerCase()),
  async send_first(c) {
    const { db, ip, body } = c;
    must(String(body.token).length >= 32, 'Invalid link.');
    const text = messageText(body.body);
    const owner = await db.one('select id from users where username=? and accepting=1', String(body.u).toLowerCase());
    must(owner, 'This inbox is not taking messages.');
    must(c.me?.id !== owner.id, 'You can’t send a message to yourself.');
    await limit(db, 'msg' + ip, 20);
    await notBanned(db, ip);
    // Blocked senders see success, but nothing reaches the inbox
    const blocked = await db.one('select 1 from threads where owner=? and blocked=1 and ip_hash=?', owner.id, ip) ? 1 : 0;
    const id = uuid(), alias = names[Math.floor(Math.random() * names.length)] + ' ' + Math.floor(100 + Math.random() * 900);
    await db.run('insert into threads(id,owner,token_hash,ip_hash,alias,blocked,last_at) values(?,?,?,?,?,?,?)', id, owner.id, await sha(body.token), ip, alias, blocked, Date.now());
    await addMessage(db, id, 0, text);
    if (!blocked) await notifyOwner(c, owner.id);
    return true;
  },
  async anon_thread(c) {
    const t = await find(c);
    if (!t) return null;
    if (c.body.visible && await markSeen(c.db, t.id, 0)) signal(c, t.id);
    return { to: t.to_name, alias: t.alias, replied: t.replied, ended: t.ended && !t.blocked, messages: await thread(c.db, t.id, 0) };
  },
  async anon_send(c) {
    const t = await find(c);
    must(t, 'This chat no longer exists.');
    must(!t.ended || t.blocked, 'This conversation is closed.');
    must(t.replied, 'You can write again once they reply.');
    const text = messageText(c.body.body);
    await limit(c.db, 'msg' + c.ip, 20);
    await notBanned(c.db, c.ip);
    if (t.blocked) return true;
    await addMessage(c.db, t.id, 0, text, c.body.reply);
    await c.db.run('update threads set unread=unread+1,last_at=?,archived=0 where id=?', Date.now(), t.id);
    signal(c, t.id);
    await notifyOwner(c, t.owner);
    return true;
  },
  async anon_delete(c) {
    const t = await find(c);
    must(t, 'This chat no longer exists.');
    await c.db.run('delete from messages where id=? and thread=? and from_owner=0', Number(c.body.id), t.id);
    signal(c, t.id);
    return true;
  },
  async anon_report(c) {
    const t = await find(c);
    must(t, 'This chat no longer exists.');
    await c.db.run('update threads set reported=1 where id=?', t.id);
    return true;
  },
  async anon_end(c) {
    const t = await find(c);
    must(t, 'This chat no longer exists.');
    await c.db.run('update threads set ended=1 where id=?', t.id);
    signal(c, t.id);
    return true;
  },
  async badge({ db, me, body: a }) {
   let count=me?(await db.one('select coalesce(sum(unread),0) n from threads where owner=? and blocked=0',me.id)).n:0;const sent={};
   for(const token of tokens(a)){
    const n=(await db.one('select count(*) n from threads t join messages m on m.thread=t.id where t.token_hash=? and m.from_owner=1 and m.at>coalesce((select at from seen where thread=t.id and side=0),0)',await sha(String(token)))).n;
    if(n){sent[token]=n;count+=n}}
   return { count, sent, user: me?.username || '' };
  },
  push_key: async ({ env }) => (await vapid(env)).pub,
  async subscribe({ db, me, ip, body }) {
    const endpoint = String(body.endpoint);
    let host = '';
    try { const u = new URL(endpoint); if (u.protocol === 'https:') host = u.hostname; } catch {}
    must(endpoint.length < 600 && /(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.notify\.windows\.com|\.push\.apple\.com)$/.test(host), 'This browser’s alert service is not supported.');
    await limit(db, 'sub' + ip, 60);
    const add = target => db.run('insert or ignore into push values(?,?)', endpoint, target);
    await db.run("delete from push where endpoint=? and target like 'u:%'", endpoint);
    if (me) await add('u:' + me.id);
    for (const token of tokens(body)) {
      const hash = await sha(String(token));
      if (await db.one('select 1 from threads where token_hash=?', hash)) await add('t:' + hash);
    }
    return true;
  },
};
