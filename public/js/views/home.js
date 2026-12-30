import { holdAndSwipe, sheet } from '../gestures.js';
import { $, state, esc, toast, rpc, store, mine, on, ask, copy, when, icon, av, poll, app, base } from '../core.js';
import { authPage } from './auth.js';
import { settings } from './settings.js';
import { route, badge } from '../main.js';
import { subNow } from '../alerts.js';

const searchable = (...parts) => esc(parts.join(' ').toLowerCase());
const tick = read => `<span class="tick ${read ? 'read' : ''}"><svg class="i" viewBox="0 0 24 18"><path d="${read ? 'M2 9l5 5L17 4M11 13l1 1L22 4' : 'M5 9l5 5L20 4'}"/></svg></span>`;
const row = ({ href, name, preview, time = '', unread = 0, sent, read }) => `
  <a class="row ${unread ? 'unread' : ''}" data-name="${searchable(name, preview)}" href="${href}">${av(name)}
    <div><span class="name">${esc(name)}</span><p>${sent ? tick(read) : ''}${esc(preview)}</p></div>
    <span class="meta"><small>${time}</small>${unread ? `<span class="badge">${unread}</span>` : ''}</span></a>`;
const feature = (t, pinned) => `
  <a class="feature" data-name="${searchable(t.alias, t.preview)}" href="#c/${t.id}">
    <small>${pinned ? 'Pinned' : 'Waiting for you'}</small><h2>${esc(t.alias)}</h2><small>${when(t.last_at)}</small>
    <div class="bar"><span>${esc(t.preview)}</span><b>${t.replied ? 'Open' : 'Reply'}</b></div></a>`;

export async function home(n) {
  const me = await rpc('me');
  if (n !== state.run) return;
  if (!me) return authPage();
  const p = me.profile;
  if (!p) return settings({});
  state.me = p.username;
  const link = base + '#u/' + p.username;
  const short = link.replace(/^https?:\/\//, '');
  const share = () => navigator.share
    ? navigator.share({ url: link, text: 'Send me an anonymous message' }).catch(() => {})
    : copy(link);
  let all = [], view = 'chats', query = '', searching = false, shown = '';
  const filter = () => app.querySelectorAll('[data-name]').forEach(el => { el.hidden = !el.dataset.name.includes(query); });

  const chats = () => {
    const live = all.filter(t => !t.archived);
    const lists = { Chats: live, New: live.filter(t => !t.replied), Archived: all.filter(t => t.archived) };
    if (!lists[state.tab]) state.tab = 'Chats';
    const main = state.tab === 'Chats';
    const pin = store(localStorage, 'pin');
    const top = main && live.find(t => t.id === pin);
    const rows = lists[state.tab].filter(t => t !== top)
      .map(t => row({ href: '#c/' + t.id, name: t.alias, preview: t.preview || '', time: when(t.last_at), unread: t.unread, sent: t.last_mine, read: t.seen })).join('')
      + (main ? mine().map(c => row({ href: '#t/' + esc(c.token), name: c.to, preview: 'You wrote to them', unread: state.fresh[c.token] })).join('') : '');
    const empty = { Chats: 'No chats yet. Share your link and messages will land here.', New: 'You’re all caught up.', Archived: 'Nothing archived.' };
    const invite = `<section class="feature"><small>Your link</small><h2>Get messages</h2><small>Put it on your status. They write, you reply.</small>
      <div class="bar"><span>${esc(short)}</span><button id="copy">Copy</button></div></section>`;

    return `<div class="title"><h1>chats</h1>
        <button class="round" id="find" aria-label="Search">${icon('search')}</button>
        <button class="round" id="share" aria-label="Share my link">${icon('share')}</button></div>
      <input id="search" type="search" placeholder="Search" aria-label="Search chats" value="${esc(query)}" ${searching ? '' : 'hidden'}>
      ${top ? feature(top, top.id === pin) : main ? invite : ''}
      <nav class="tabs">${Object.keys(lists).map(k => `<button data-t="${k}" class="${k === state.tab ? 'on' : ''}">${k === 'Chats' ? 'All' : k}${k === 'New' && lists.New.length ? ' ' + lists.New.length : ''}</button>`).join('')}</nav>
      ${rows || (top ? '' : `<p class="empty">${empty[state.tab]}</p>`)}`;
  };

  const profile = () => `<div class="profile">${av(p.name)}<h2>${esc(p.name)}</h2><small>@${esc(p.username)}</small><p>${esc(p.bio)}</p>
    <div class="list"><button id="edit">Edit profile</button><button id="copy">Copy my link</button><a href="#u/${p.username}">Preview my page</a>
      <button class="alerts">Turn on alerts</button>${me.verified ? '' : '<button id="resend">Confirm my email</button>'}
<a href="/terms">Terms</a><a href="/privacy">Privacy</a><button id="out">Log out</button></div>
    <small>Anonichat by WasiuTech</small></div>`;

  const draw = () => {
    const unread = all.filter(t => !t.archived).reduce((s, t) => s + t.unread, 0);
    const enter = shown !== view + state.tab;
    shown = view + state.tab;
    app.innerHTML = `<div class="home ${enter ? 'enter' : ''}">${view === 'chats' ? chats() : profile()}</div>
      <nav class="dockbar">
        <button id="toChats" class="${view === 'chats' ? 'on' : ''}">${icon('chats')}Chats${unread ? ` (${unread})` : ''}</button>
        <button id="card" class="create" aria-label="Create share card">${icon('plus')}</button>
        <button id="toMe" class="${view === 'me' ? 'on' : ''}">${icon('me')}Profile</button></nav>`;

    holdAndSwipe(app.firstElementChild, '.row[href^="#c/"]', async el => {
      const t = all.find(x => '#c/' + x.id === el.getAttribute('href'));
      const pinned = store(localStorage, 'pin') === t.id;
      const choice = await sheet({ pin: pinned ? 'Unpin' : 'Pin to top', [t.archived ? 'restore' : 'archive']: t.archived ? 'Restore' : 'Archive', delete: 'Delete chat' });
      if (!choice) return;
      try {
        if (choice === 'pin') store(localStorage, 'pin', pinned ? '' : t.id);
        else {
          if (choice === 'delete' && !await ask('Delete this chat? This can’t be undone.')) return;
          await rpc('act', { t: t.id, a: choice });
          all = await rpc('inbox');
        }
        draw();
      } catch (x) { toast(x.message); }
    });
    const go = (id, fn) => { if ($(id)) $(id).onclick = fn; };
    app.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { state.tab = b.dataset.t; draw(); }; });
    go('toChats', () => { view = 'chats'; draw(); });
    go('toMe', () => { view = 'me'; draw(); });
    go('find', () => { searching = !searching; query = ''; draw(); if (searching) $('search').focus(); });
    if ($('search')) $('search').oninput = () => { query = $('search').value.toLowerCase(); filter(); };
    go('edit', () => settings(p));
    go('card', () => { location.hash = 'card'; });
    on('share', share);
    on('copy', () => copy(link));
    on('resend', async () => { await rpc('resend_verify'); toast('Check your email'); });
    on('out', async () => {
      if (await ask('Log out?')) { await rpc('logout', { endpoint: (await subNow())?.endpoint }); route(); }
    });
    filter();
    if (searching) $('search')?.focus();
  };
  await poll(() => rpc('inbox'), data => { all = data; draw(); badge(); }, { inbox: true });
}
