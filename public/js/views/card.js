import { $, state, esc, rpc, on, copy, icon, app, base } from '../core.js';
import { drawCard, themes } from '../card.js';

const prompts = ['send me anonymous messages', 'send me a confession', 'what do you really think of me?', 'ask me anything'];

// #card makes an invitation; #card/<chat id> turns the first message of that chat into a card
export async function cardPage(id, n) {
  const me = await rpc('me');
  if (n !== state.run) return;
  if (!me?.profile) return void (location.hash = '');
  const link = base + '#u/' + me.profile.username;
  const message = id ? (await rpc('open_thread', { t: id })).find(m => !m.mine)?.body : '';
  if (n !== state.run) return;
  let prompt = me.profile.bio || prompts[0], theme = 'Sunset', file, url;

  app.innerHTML = `<div class="studio">
    <div class="title"><a class="round" href="${id ? '#c/' + esc(id) : '#'}" aria-label="Back">${icon('back')}</a><h2>${message ? 'Share message' : 'Your card'}</h2></div>
    <img id="preview" alt="Preview of your card">
    <button class="main wide" id="post">Post card</button>
    <div class="swatches">${Object.entries(themes).map(([name, [a, b]]) => `<button data-theme="${name}" aria-label="${name}" style="background:linear-gradient(135deg,${a},${b})"></button>`).join('')}</div>
    <div>${prompts.map(p => `<button class="chip" data-prompt="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <button class="wide" id="download">Save image</button>
    <button class="wide" id="copylink">Copy my link</button>
    <small>After posting, add your link with the link sticker so people can tap it.</small></div>`;

  let latest = 0;
  const render = async () => {
    const turn = ++latest;
    const blob = await drawCard({ prompt, message, link, theme });
    if (turn !== latest || n !== state.run) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    file = new File([blob], 'anonichat.png', { type: 'image/png' });
    $('preview').src = url;
    app.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b.dataset.theme === theme));
  };
  const save = () => { if (url) Object.assign(document.createElement('a'), { href: url, download: 'anonichat.png' }).click(); };
  app.querySelectorAll('[data-theme]').forEach(b => { b.onclick = () => { theme = b.dataset.theme; render(); }; });
  app.querySelectorAll('[data-prompt]').forEach(b => { b.onclick = () => { prompt = b.dataset.prompt; render(); }; });
  on('download', save);
  on('copylink', () => copy(link));
  on('post', async () => {
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    else save();
  });
  await render();
}
