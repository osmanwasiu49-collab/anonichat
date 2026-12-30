import { copy, base } from '../core.js';
import { holdAndSwipe, sheet } from '../gestures.js';
import { $, state, esc, toast, rpc, store, on, ask, icon, av, composer, wire, poll, bubbles, app } from '../core.js';

const screen = (name, actions) => `<div class="chat">
  <div class="chat-top"><a class="back" href="#" aria-label="Back">${icon('back')}</a>
    <div class="who">${av(name)}<div><b>${esc(name)}</b><small id="sub">Anonymous chat</small></div></div>
    <details><summary class="round" aria-label="Options">${icon('dots')}</summary><div class="menu">${actions}</div></details></div>
  <div id="log" aria-live="polite"></div><p id="typing" class="typing" hidden aria-label="Typing"><i></i><i></i><i></i></p><p id="closed" hidden></p>
  <button class="round" id="down" aria-label="Latest messages" hidden>${icon('back')}</button><div id="quoting" hidden><span></span><button id="unquote">Cancel</button></div>
  <div id="box">${composer('Send')}</div></div>`;

// Tell the other side we are typing, and let people delete their own messages
function extras(remove) {
  let sent = 0;
  $('text').addEventListener('input', () => {
    if (state.socket?.readyState === 1 && Date.now() - sent > 1500) { state.socket.send('typing'); sent = Date.now(); }
  });
  const log = $('log'), down = $('down');
  log.onscroll = () => { down.hidden = log.scrollHeight - log.scrollTop - log.clientHeight < 200; };
  down.onclick = () => log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
  replyTo = null;
  $('unquote').onclick = () => setReply(null);
  const quote = m => { if ($('box').hidden) return; setReply(m); $('text').focus(); };
  holdAndSwipe(log, '.m[data-id]', async m => {
    const mineMessage = m.classList.contains('me'), text = m.querySelector('.text').textContent;
    const choice = await sheet({ reply: 'Reply', copy: 'Copy', ...(mineMessage ? { del: 'Delete for both' } : {}) });
    if (choice === 'reply') quote(m);
    if (choice === 'copy') { await navigator.clipboard.writeText(text).catch(() => {}); toast('Copied'); }
    if (choice === 'del' && await ask('Delete this message for both of you?')) try { await remove(Number(m.dataset.id)); } catch (x) { toast(x.message); }
  }, quote);
}
let replyTo = null;
function setReply(m) {
  replyTo = m ? Number(m.dataset.id) : null;
  $('quoting').hidden = !m;
  if (m) $('quoting').firstElementChild.textContent = m.querySelector('.text').textContent;
}
const takeReply = () => { const id = replyTo; setReply(null); return id; };
const closed = text => { $('closed').textContent = text; $('closed').hidden = !text; $('box').hidden = !!text; };

export async function anonChat(token, n) {
  const first = await rpc('anon_thread', { token });
  if (n !== state.run) return;
  if (!first) { app.innerHTML = '<h2>This chat no longer exists</h2><p><a href="#">Back</a></p>'; return; }
  app.innerHTML = screen(first.to, '<button class="alerts">Turn on alerts</button><button id="link">Copy private link</button><button id="report">Report</button><button id="end">End conversation</button>');
  const key = 't:' + token;
  let again;
  wire(key, async body => { await rpc('anon_send', { token, body, reply: takeReply() }); store(sessionStorage, key, ''); await again(); });
  state.unreadFrom = 0;
  on('link', () => copy(base + '#t/' + token));
  extras(async id => { await rpc('anon_delete', { token, id }); await again(); });
  on('report', async () => { if (await ask('Report this conversation to the Anonichat team?')) { await rpc('anon_report', { token }); toast('Reported'); } });
  on('end', async () => {
    if (await ask('End this conversation for both of you?')) { await rpc('anon_end', { token }); await again(); }
  });
  again = await poll(() => rpc('anon_thread', { token, visible: !document.hidden }), t => {
    if (!t) return closed('This chat no longer exists.');
    $('sub').textContent = 'You appear as ' + t.alias;
    closed(t.ended ? 'This conversation has ended.' : '');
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
  wire(key, async body => { await rpc('reply', { t: id, body, reply: takeReply() }); store(sessionStorage, key, ''); await again(); });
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
  state.unreadFrom = 0;
  let first = true;
  again = await poll(() => rpc('open_thread', { t: id, visible: !document.hidden }), messages => {
    if (first && info.unread) state.unreadFrom = messages.filter(m => !m.mine).at(-info.unread)?.id || 0;
    bubbles(messages);
    if (first) app.querySelector('.unreadline')?.scrollIntoView({ block: 'center' });
    first = false;
  }, { thread: id });
}
