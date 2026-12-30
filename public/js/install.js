// Offers one-tap install where the browser supports it, and shows when you are offline
let prompt;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  prompt = e;
  if (document.getElementById('install')) return;
  const b = Object.assign(document.createElement('button'), { id: 'install', className: 'main', textContent: 'Install app' });
  b.onclick = async () => { b.remove(); await prompt.prompt(); };
  document.querySelector('header').append(b);
});
const network = () => document.body.classList.toggle('offline', !navigator.onLine);
addEventListener('online', network);
addEventListener('offline', network);
network();
