import { saved } from '../core.js';
import { $, state, esc, rpc, store, on, copy, back, composer, wire, app, base } from '../core.js';
import { syncPush } from '../alerts.js';

export async function publicPage(u,n){
 const p=await rpc('get_profile',{u});if(n!==state.run)return;
 const me=await rpc('me');if(n!==state.run)return;state.me=me?.profile?.username||'';
 if(state.me&&state.me===String(u).toLowerCase())return app.innerHTML=`<h2>This is your page</h2><p>Friends see a message box here. You can’t message yourself.</p><p><a class="card" href="#card">Make a card to share your link</a></p>`+back('#','Back to chats');
 if(!p)return app.innerHTML='<h2>This link doesn’t exist</h2><p>Check the spelling and try again.</p>'+back('#','Get your own link');
 if(!p.accepting)return app.innerHTML=`<h2>${esc(p.name)} has paused messages</h2><p>Try again later.</p>`+back('#','Get your own link');
 const ideas=['What’s something you’re proud of?','I’ve always wanted to tell you…','What’s your unpopular opinion?'];
 app.innerHTML=`<h1>Tell ${esc(p.name)} something</h1><p>${esc(p.bio)}</p><p>${ideas.map(i=>`<button class="chip">${i}</button>`).join('')}</p>${composer('Send anonymously')}<small>By sending you confirm you’re 18+ and accept the <a href="/terms">Terms</a>. Your name isn’t shown to ${esc(p.name)}. The server keeps a scrambled form of your IP address to stop abuse.</small>`;
 wire('to:'+u,async body=>{const token=crypto.randomUUID()+crypto.randomUUID();await rpc('send_first',{u,body,token});
  store(localStorage,'chats',JSON.stringify([{token,to:p.name,by:state.me},...saved()]));store(sessionStorage,'to:'+u,'');
  const link=base+'#t/'+token;
  app.innerHTML=`<h1>Message sent</h1><p>To see a reply, keep this private link. Anyone who has it can read the chat.</p><p class="card">${esc(link)}</p><p><button class="chip alerts">Turn on alerts</button></p><button class="main" id="copy">Copy private link</button> <a href="#t/${token}">Open chat</a>${back('#','Get your own link')}`;
  on('copy',()=>copy(link));syncPush().catch(()=>{})});
 app.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{$('text').value=c.textContent;$('text').oninput();$('text').focus()});
}
