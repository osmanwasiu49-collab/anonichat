import { $, state, esc, toast, rpc, saved, on, ask, copy, when, icon, av, poll, app, base } from '../core.js';
import { authPage } from './auth.js';
import { settings } from './settings.js';
import { shareCard } from '../card.js';
import { route } from '../main.js';
import { subNow } from '../alerts.js';

const row = (href, name, preview, time, unread) =>
  `<a class="row" data-name="${esc((name + ' ' + preview).toLowerCase())}" href="${href}">${av(name)}<div><b>${esc(name)}</b><p>${esc(preview)}</p></div><span class="meta"><small>${time}</small>${unread ? `<span class="badge">${unread}</span>` : ''}</span></a>`;

export async function home(n) {
  const me = await rpc('me');
  if (n !== state.run) return;
  if (!me) return authPage();
  const p = me.profile;
  if (!p) return settings({});
  const link = base + '#u/' + p.username;
  let all = [], query = '', searching = false, menu = false;
  const filter = () => app.querySelectorAll('.row').forEach(r => { r.hidden = !r.dataset.name.includes(query); });

  const draw = data => {
    all = data;
    const live = all.filter(t => !t.archived);
    const lists = { Chats: live.filter(t => t.replied), New: live.filter(t => !t.replied), Archived: all.filter(t => t.archived) };
    if (!lists[state.tab]) state.tab = 'Chats';
    const sent = state.tab === 'Chats' ? saved() : [];
    const rows = lists[state.tab].map(t => row('#c/' + t.id, t.alias, t.preview, when(t.last_at), t.unread)).join('')
      + sent.map(c => row('#t/' + esc(c.token), c.to, 'You wrote to them anonymously', '', state.fresh[c.token])).join('');
    const empty = { Chats: 'Reply to a new message to start a chat.', New: 'No new messages. Share your link to get some.', Archived: 'Nothing archived.' };

    app.innerHTML = `<div class="home">
      <div class="greet"><div><small>Hello,</small><h2>${esc(p.name)}</h2></div>
        <button class="round" id="find" aria-label="Search">${icon('search')}</button>
        <button class="round" id="more" aria-label="Menu" aria-expanded="${menu}">${icon('dots')}</button></div>
      <div class="menu" id="menu" ${menu ? '' : 'hidden'}>
        <button id="card">Create share card</button><button id="edit">Edit profile</button><a href="#u/${p.username}">View my page</a><button class="alerts">Turn on alerts</button>
        ${me.verified ? '' : '<button id="resend">Confirm my email</button>'}${me.admin ? '<a href="#admin">Review reports</a>' : ''}<a href="/terms">Terms</a><a href="/privacy">Privacy</a><button id="out">Log out</button></div>
      <input id="search" type="search" placeholder="Search chats" aria-label="Search chats" value="${esc(query)}" ${searching ? '' : 'hidden'}>
      <nav class="tabs">${Object.keys(lists).map(t => {
        const unread = lists[t].reduce((s, x) => s + x.unread, 0);
        return `<button data-t="${t}" class="${t === state.tab ? 'on' : ''}">${t === 'Chats' ? 'All Chats' : t}${unread ? ` <span class="badge">${unread}</span>` : ''}</button>`;
      }).join('')}</nav>
      ${rows || `<p class="empty">${empty[state.tab]}</p>`}
      <button class="fab" id="share" aria-label="Share my link">${icon('share')}</button></div>`;

    app.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { state.tab = b.dataset.t; draw(all); }; });
    $('find').onclick = () => { searching = !searching; query = ''; draw(all); if (searching) $('search').focus(); };
    $('more').onclick = () => { menu = !menu; $('menu').hidden = !menu; $('more').setAttribute('aria-expanded', menu); };
    $('search').oninput = () => { query = $('search').value.toLowerCase(); filter(); };
    $('edit').onclick = () => settings(p);
    on('resend', async () => { await rpc('resend_verify'); toast('Check your email'); });
    on('card', () => shareCard(p, link));
    on('share', () => navigator.share
      ? navigator.share({ url: link, text: 'Send me an anonymous message' }).catch(() => {})
      : copy(link));
    on('out', async () => {
      if (await ask('Log out?')) { await rpc('logout', { endpoint: (await subNow())?.endpoint }); route(); }
    });
    filter();
    if (searching) $('search').focus();
  };
  await poll(() => rpc('inbox'), draw);
}
