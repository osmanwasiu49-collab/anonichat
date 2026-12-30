import { $, state, esc, toast, rpc, store, on, ask, icon, av, composer, wire, poll, bubbles, app } from '../core.js';

const screen = (name, actions) => `<div class="chat">
  <div class="chat-top"><a class="back" href="#" aria-label="Back">${icon('back')}</a>
    <div class="who">${av(name)}<div><b>${esc(name)}</b><small id="sub">Anonymous chat</small></div></div>
    <details><summary class="round" aria-label="Options">${icon('dots')}</summary><div class="menu">${actions}</div></details></div>
  <div id="log" aria-live="polite"></div><p id="closed" hidden></p>
  <div id="box">${composer('Send')}</div></div>`;

const closed = text => { $('closed').textContent = text; $('closed').hidden = !text; $('box').hidden = !!text; };

export async function anonChat(token, n) {
  const first = await rpc('anon_thread', { token });
  if (n !== state.run) return;
  if (!first) { app.innerHTML = '<h2>This chat no longer exists</h2><p><a href="#">Back</a></p>'; return; }
  app.innerHTML = screen(first.to, '<button class="alerts">Turn on alerts</button><button id="end">End conversation</button>');
  const key = 't:' + token;
  let again;
  wire(key, async body => { await rpc('anon_send', { token, body }); store(sessionStorage, key, ''); await again(); });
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
  app.innerHTML = screen(info.alias, Object.entries(actions).map(([a, l]) => `<button id="a_${a}">${l}</button>`).join(''));
  const key = 'c:' + id;
  let again;
  wire(key, async body => { await rpc('reply', { t: id, body }); store(sessionStorage, key, ''); await again(); });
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
