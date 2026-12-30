import { must } from '../lib.js';

export const isAdmin = async ({ db, env, me }) => !!me && !!env.ADMIN_EMAIL && me.email === env.ADMIN_EMAIL.toLowerCase()
  && !!await db.one('select 1 from verified where user=?', me.id);
const guard = async c => must(await isAdmin(c), 'Not allowed.');

export default {
  async admin_reports(c) {
    await guard(c);
    const threads = await c.db.all('select t.id,t.alias,u.username from threads t join users u on u.id=t.owner where reported=1 order by last_at desc limit 30');
    for (const t of threads) t.messages = (await c.db.all('select from_owner,body from messages where thread=? order by id desc limit 20', t.id)).reverse();
    return threads;
  },
  async admin_resolve(c) {
    await guard(c);
    const id = String(c.body.t);
    if (c.body.a === 'ban') await c.db.run('insert or ignore into banned select ip_hash from threads where id=? and ip_hash is not null', id);
    if (c.body.a === 'remove') await c.db.run('delete from threads where id=?', id);
    else await c.db.run('update threads set reported=0 where id=?', id);
    return true;
  },
};
