import { push } from './push.js';
import { signal } from '../room.js';
import { mail } from './email.js';

// Push plus an occasional email (confirmed addresses only). Never includes message text.
export async function notifyOwner({ db, env, url, ctx }, id) {
  ctx.waitUntil(push(env, 'u:' + id));
  signal({ env, ctx }, 'user:' + id);
  const user = await db.one('select email from users join verified on user=id where id=?', id);
  if (!user) return;
  const recent = await db.one('select count(*) n from hits where key=? and at>?', 'alert' + id, Date.now() - 600000);
  if (recent.n) return;
  await db.run('insert into hits values(?,?)', 'alert' + id, Date.now());
  ctx.waitUntil(mail(env, url, user.email, 'You have a new anonymous message', 'Someone wrote to you on Anonichat.', url.origin));
}
