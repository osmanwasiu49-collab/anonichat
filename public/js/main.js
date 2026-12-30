import './side.js';
import './install.js';
import { mine } from './core.js';
import { cardPage } from './views/card.js';
import { $, state, esc, rpc, saved, app } from './core.js';
import { publicPage } from './views/public.js';
import { anonChat, ownerChat } from './views/chat.js';
import { home } from './views/home.js';
import { verifyPage, resetPage } from './views/auth.js';
import './alerts.js';

export async function route(){const n=++state.run;clearTimeout(state.timer);state.socket?.close();scrollTo(0,0);app.innerHTML='<div class="skeleton"><i></i><i></i><i></i></div>';const[k,v]=location.hash.slice(1).split('/');
 try{if(k==='u')await publicPage(v,n);else if(k==='t')await anonChat(v,n);else if(k==='c')await ownerChat(v,n);else if(k==='verify')await verifyPage(v,n);else if(k==='reset')resetPage(v);else if(k==='card')await cardPage(v,n);else await home(n)}
 catch(e){app.innerHTML=`<h2>Couldn’t load this page</h2><p>${esc(e.message)}</p><button class="main" id="retry">Try again</button>`;$('retry').onclick=route}}

export async function badge(){try{const d=await rpc('badge',{tokens:mine().map(c=>c.token)});state.me=d.user;state.fresh=d.sent;const n=d.count>99?'99+':d.count||'';$('dot').textContent=n;document.title=(n?`(${n}) `:'')+'Anonichat'}catch{}}
setInterval(badge,8000);document.addEventListener('visibilitychange',badge);
onhashchange=()=>{route();setTimeout(badge,1000)};route();badge();setTimeout(()=>$('splash').remove(),2100);
