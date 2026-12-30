// Every route here requires a logged-in user
import { must, messageText, thread, markSeen, addMessage } from '../lib.js';
import { signal } from '../room.js';
import { push } from '../services/push.js';

const owned = async ({ db, me, body }) => {
  const t = await db.one('select * from threads where id=? and owner=? and blocked=0', String(body.t), me.id);
  must(t, 'Conversation not found.');
  return t;
};
const changes = { archive: 'archived=1', restore: 'archived=0', end: 'ended=1', report: 'reported=1', block: 'ended=1,blocked=1' };

export default {
  async save_profile({ db, me, body }) {
    const username = String(body.u).toLowerCase(), name = String(body.n).trim();
    must(/^[a-z0-9_]{3,20}$/.test(username), 'Usernames are 3 to 20 letters, numbers or _.');
    must(name && name.length <= 40, 'Enter a display name.');
    must(!await db.one('select 1 from users where username=? and id!=?', username, me.id), 'That username is taken.');
    await db.run('update users set username=?,name=?,bio=?,accepting=? where id=?', username, name, String(body.b || '').slice(0, 160), body.open ? 1 : 0, me.id);
    return true;
  },
  inbox: ({ db, me }) => db.all(`select id,alias,replied,ended,archived,unread,last_at,
    (select body from messages m where m.thread=t.id order by m.id desc limit 1) preview,
    (select from_owner from messages m where m.thread=t.id order by m.id desc limit 1) last_mine,
    coalesce((select at from seen where thread=t.id and side=0),0)>=(select max(at) from messages where thread=t.id) seen,
    (select count(*) from messages m where m.thread=t.id and from_owner=0) received
    from threads t where owner=? and blocked=0 order by last_at desc`, me.id),
  async open_thread(c) {
    const t = await owned(c);
    if (c.body.visible) {
      if (await markSeen(c.db, t.id, 1)) signal(c, t.id);
      if (t.unread) await c.db.run('update threads set unread=0 where id=?', t.id);
    }
    return thread(c.db, t.id, 1);
  },
  async reply(c) {
    const t = await owned(c);
    must(!t.ended, 'This conversation is closed.');
    await addMessage(c.db, t.id, 1, messageText(c.body.body), c.body.reply);
    await c.db.run('update threads set replied=1,last_at=? where id=?', Date.now(), t.id);
    signal(c, t.id);
    c.ctx.waitUntil(push(c.env, 't:' + t.token_hash));
    return true;
  },
  async delete_message(c) {
    const t = await owned(c);
    await c.db.run('delete from messages where id=? and thread=? and from_owner=1', Number(c.body.id), t.id);
    signal(c, t.id);
    return true;
  },
  async act(c) {
    const t = await owned(c);
    if (c.body.a === 'delete') await c.db.run('delete from threads where id=?', t.id);
    else {
      must(Object.hasOwn(changes, c.body.a), 'Unknown action.');
      await c.db.run(`update threads set ${changes[c.body.a]} where id=?`, t.id);
    }
    signal(c, t.id);
    return true;
  },
};
