import { $, state, esc, toast, rpc, store, on, ask, icon, av, composer, wire, poll, bubbles, app } from '../core.js';

const screen = (name, actions) => `<div class="chat">
  <div class="chat-top"><a class="back" href="#" aria-label="Back">${icon('back')}</a>
    <div class="who">${av(name)}<div><b>${esc(name)}</b><small id="sub">Anonymous chat</small></div></div>
    <details><summary class="round" aria-label="Options">${icon('dots')}</summary><div class="menu">${actions}</div></details></div>
  <div id="log" aria-live="polite"></div><p id="typing" class="typing" hidden aria-label="Typing"><i></i><i></i><i></i></p><p id="closed" hidden></p>
  <div id="box">${composer('Send')}</div></div>`;

// Tell the other side we are typing, and let people delete their own messages
function extras(remove) {
  let sent = 0;
  $('text').addEventListener('input', () => {
    if (state.socket?.readyState === 1 && Date.now() - sent > 1500) { state.socket.send('typing'); sent = Date.now(); }
  });
  $('log').onclick = async e => {
    const m = e.target.closest('.m.me[data-id]');
    if (m && await ask('Delete this message for both of you?')) try { await remove(Number(m.dataset.id)); } catch (x) { toast(x.message); }
  };
}
const closed = text => { $('closed').textContent = text; $('closed').hidden = !text; $('box').hidden = !!text; };

export async function anonChat(token, n) {
  const first = await rpc('anon_thread', { token });
  if (n !== state.run) return;
  if (!first) { app.innerHTML = '<h2>This chat no longer exists</h2><p><a href="#">Back</a></p>'; return; }
  app.innerHTML = screen(first.to, '<button class="alerts">Turn on alerts</button><button id="report">Report</button><button id="end">End conversation</button>');
  const key = 't:' + token;
  let again;
  wire(key, async body => { await rpc('anon_send', { token, body }); store(sessionStorage, key, ''); await again(); });
  extras(async id => { await rpc('anon_delete', { token, id }); await again(); });
  on('report', async () => { if (await ask('Report this conversation to the Anonichat team?')) { await rpc('anon_report', { token }); toast('Reported'); } });
  on('end', async () => {
    if (await ask('End this conversation for both of you?')) { await rpc('anon_end', { token }); await again(); }
  });
  again = await poll(() => rpc('anon_thread', { token, visible: !document.hidden }), t => {
    if (!t) return closed('This chat no longer exists.');
    $('sub').textContent = 'You appear as ' + t.alias;
    closed(t.ended ? 'This conversation has ended.' : t.replied ? '' : 'You can write again once they reply.');
    bubbles(t.messages);
  }, { token });
}

export async function ownerChat(id, n) {
  const info = (await rpc('inbox')).find(t => t.id === id);
  if (n !== state.run) return;
  if (!info) return void (location.hash = '');
  const actions = {
    [info.archived ? 'restore' : 'archive']: info.archived ? 'Restore' : 'Archive',
    end: 'End chat', report: 'Report', block: 'Block sender', delete: 'Delete',
  };
  app.innerHTML = screen(info.alias, `<button id="tocard">Share as card</button><button id="pin">${store(localStorage, 'pin') === id ? 'Unpin' : 'Pin to top'}</button>` + Object.entries(actions).map(([a, l]) => `<button id="a_${a}">${l}</button>`).join(''));
  on('tocard', () => { location.hash = 'card/' + id; });
  on('pin', async () => {
    const pinned = store(localStorage, 'pin') === id;
    store(localStorage, 'pin', pinned ? '' : id);
    $('pin').textContent = pinned ? 'Pin to top' : 'Unpin';
    toast(pinned ? 'Unpinned' : 'Pinned');
  });
  const key = 'c:' + id;
  let again;
  wire(key, async body => { await rpc('reply', { t: id, body }); store(sessionStorage, key, ''); await again(); });
  extras(async m => { await rpc('delete_message', { t: id, id: m }); await again(); });
  closed(info.ended ? 'This conversation has ended.' : '');
  for (const [a, label] of Object.entries(actions)) {
    on('a_' + a, async () => {
      if (['end', 'block', 'delete'].includes(a) && !await ask(label + '? This can’t be undone.')) return;
      await rpc('act', { t: id, a });
      toast('Done: ' + label.toLowerCase());
      location.hash = '';
    });
  }
  again = await poll(() => rpc('open_thread', { t: id, visible: !document.hidden }), bubbles, { thread: id });
}
