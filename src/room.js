import { DurableObject } from 'cloudflare:workers';
import { sha, database } from './lib.js';

// One room per conversation. It only says "something changed"; clients then fetch through the normal API.
export class Room extends DurableObject {
  webSocketMessage(from, message) {
    if (message !== 'typing') return;
    for (const ws of this.ctx.getWebSockets()) if (ws !== from) { try { ws.send('typing'); } catch {} }
  }
  async fetch(req) {
    if (req.method === 'POST') {
      for (const ws of this.ctx.getWebSockets()) { try { ws.send('changed'); } catch {} }
      return new Response();
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const protocol = req.headers.get('sec-websocket-protocol');
    return new Response(null, { status: 101, webSocket: client, headers: protocol ? { 'sec-websocket-protocol': protocol } : {} });
  }
}
const room = (env, id) => env.ROOMS.get(env.ROOMS.idFromName(id));
export const signal = ({ env, ctx }, id) => ctx.waitUntil(room(env, id).fetch('https://room/', { method: 'POST' }).catch(e => console.error('Room', e.message)));

// Owners prove access with their session cookie, anonymous senders with their private token
export async function connect(req, env, url) {
  if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== url.origin) return new Response('Forbidden', { status: 403 });
  const db = database(env.DB);
  const token = req.headers.get('sec-websocket-protocol');
  let thread;
  if (url.searchParams.has('inbox')) {
    const sid = (req.headers.get('cookie') || '').match(/(?:^|; )sid=([\w-]+)/)?.[1];
    const s = sid && await db.one('select user from sessions where hash=? and expires>?', await sha(sid), Date.now());
    return s ? room(env, 'user:' + s.user).fetch(req) : new Response('Forbidden', { status: 403 });
  }
  if (token) thread = await db.one('select id from threads where token_hash=?', await sha(token));
  else {
    const sid = (req.headers.get('cookie') || '').match(/(?:^|; )sid=([\w-]+)/)?.[1];
    if (sid) thread = await db.one('select t.id from threads t join sessions s on s.user=t.owner where s.hash=? and s.expires>? and t.id=? and t.blocked=0', await sha(sid), Date.now(), url.searchParams.get('t'));
  }
  return thread ? room(env, thread.id).fetch(req) : new Response('Forbidden', { status: 403 });
}
