import { $, state, esc, rpc, on, ask, app } from '../core.js';

export async function adminPage(n) {
  const list = await rpc('admin_reports');
  if (n !== state.run) return;
  app.innerHTML = '<p><a href="#">Back</a></p><h2>Reports</h2>' + (list.map(t => `<div class="card"><b>${esc(t.alias)}</b> to @${esc(t.username)}
    ${t.messages.map(m => `<p><small>${m.from_owner ? 'Owner' : 'Sender'}</small>${esc(m.body)}</p>`).join('')}
    <button id="dismiss_${t.id}">Dismiss</button> <button id="remove_${t.id}">Delete chat</button> <button id="ban_${t.id}">Ban sender</button></div>`).join('') || '<p class="empty">No open reports.</p>');
  for (const t of list) for (const a of ['dismiss', 'remove', 'ban']) {
    on(a + '_' + t.id, async () => {
      if (a !== 'dismiss' && !await ask('Are you sure?')) return;
      await rpc('admin_resolve', { t: t.id, a });
      await adminPage(n);
    });
  }
}
