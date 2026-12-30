// Desktop only: keeps the chat list beside the open conversation
import { rpc, esc, av, when } from './core.js';

const wide = matchMedia('(min-width: 900px)');
const aside = document.body.appendChild(Object.assign(document.createElement('aside'), { id: 'side' }));

export async function refreshSide() {
  if (!wide.matches || !/^#[ct]\//.test(location.hash)) return;
  try {
    if (!await rpc('me')) return void (aside.innerHTML = '');
    const list = (await rpc('inbox')).filter(t => !t.archived);
    aside.innerHTML = '<h2>chats</h2>' + list.map(t => `<a class="row ${t.unread ? 'unread' : ''} ${location.hash === '#c/' + t.id ? 'open' : ''}" href="#c/${t.id}">${av(t.alias)}
      <div><span class="name">${esc(t.alias)}</span><p>${esc(t.preview || '')}</p></div>
      <span class="meta"><small>${when(t.last_at)}</small>${t.unread ? `<span class="badge">${t.unread}</span>` : ''}</span></a>`).join('');
  } catch {}
}
setInterval(refreshSide, 6000);
addEventListener('hashchange', refreshSide);
refreshSide();
