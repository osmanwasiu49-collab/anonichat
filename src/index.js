import { Fail, must, sha, database } from './lib.js';
import { Room, connect } from './room.js';
import auth from './routes/auth.js';
import open from './routes/public.js';
import ownerRoutes from './routes/owner.js';
import admin, { isAdmin } from './routes/admin.js';

const owner = { ...ownerRoutes, ...admin };

async function context(req, env, ctx, url) {
  const db = database(env.DB);
  const sid = (req.headers.get('cookie') || '').match(/(?:^|; )sid=([\w-]+)/)?.[1];
  const me = sid && await db.one('select u.* from sessions s join users u on u.id=s.user where s.hash=? and expires>?', await sha(sid), Date.now());
  const ip = await sha(req.headers.get('cf-connecting-ip') || 'local');
  return { db, env, ctx, url, sid, me, ip, body: await req.json(), headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } };
}
const session = {
  me: async c => { const { db, me } = c; return me && {
    admin: await isAdmin(c),
    verified: !!await db.one('select 1 from verified where user=?', me.id),
    profile: me.username ? { username: me.username, name: me.name, bio: me.bio, accepting: !!me.accepting } : null,
  }; },
};
const open_ = { ...auth, ...open, ...session };

export { Room };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/live') return connect(req, env, url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    let c;
    try {
      must(req.method === 'POST' && req.headers.get('content-type') === 'application/json', 'Bad request.');
      const origin = req.headers.get('origin');
      must(!origin || origin === url.origin, 'Bad origin.');
      c = await context(req, env, ctx, url);
      const name = url.pathname.slice(5);
      let route = Object.hasOwn(open_, name) && open_[name];
      if (!route) {
        must(Object.hasOwn(owner, name), 'Unknown request.');
        must(c.me, 'Please log in again.');
        route = owner[name];
      }
      return Response.json(await route(c) ?? null, { headers: c.headers });
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      return Response.json({ error: e instanceof Fail ? e.message : 'Something went wrong. Try again.' }, { status: 400 });
    }
  },
};
