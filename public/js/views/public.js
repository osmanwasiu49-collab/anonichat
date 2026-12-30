import { toast, mine, saved } from '../core.js';
import { $, state, esc, rpc, store, on, copy, back, composer, wire, app, base } from '../core.js';
import { syncPush } from '../alerts.js';

export async function publicPage(u,n){
 const p=await rpc('get_profile',{u});if(n!==state.run)return;
 const me=await rpc('me');if(n!==state.run)return;state.me=me?.profile?.username||'';
 if(state.me&&state.me===String(u).toLowerCase())return app.innerHTML=`<h2>This is your page</h2><p>Friends see a message box here. You can’t message yourself.</p><p><a class="card" href="#card">Make a card to share your link</a></p>`+back('#','Back to chats');
 if(!p)return app.innerHTML='<h2>This link doesn’t exist</h2><p>Check the spelling and try again.</p>'+back('#','Get your own link');
 const old=mine().find(c=>c.u===u);
 if(old){const t=await rpc('anon_thread',{token:old.token});if(n!==state.run)return;if(t&&!t.ended)return location.replace('#t/'+old.token)}
 if(!p.accepting)return app.innerHTML=`<h2>${esc(p.name)} has paused messages</h2><p>Try again later.</p>`+back('#','Get your own link');
 const ideas=['What’s something you’re proud of?','I’ve always wanted to tell you…','What’s your unpopular opinion?'];
 app.innerHTML=`<h1>Tell ${esc(p.name)} something</h1><p>${esc(p.bio)}</p><p>${ideas.map(i=>`<button class="chip">${i}</button>`).join('')}</p>${composer('Send anonymously')}<small>By sending you confirm you’re 18+ and accept the <a href="/terms">Terms</a>. Your name isn’t shown to ${esc(p.name)}. The server keeps a scrambled form of your IP address to stop abuse.</small>`;
 wire('to:'+u,async body=>{const token=crypto.randomUUID()+crypto.randomUUID();await rpc('send_first',{u,body,token});
  store(localStorage,'chats',JSON.stringify([{token,to:p.name,u,by:state.me},...saved()]));store(sessionStorage,'to:'+u,'');
  location.hash='t/'+token;toast('Sent. To keep this chat, copy your private link from the menu.')});
 app.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{$('text').value=c.textContent;$('text').oninput();$('text').focus()});
}
