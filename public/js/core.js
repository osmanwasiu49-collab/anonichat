
export const $=id=>document.getElementById(id);
export const app=$('app');
export const base=location.origin+location.pathname;
export let toastT;
export const state={me:'',unreadFrom:0,run:0,timer:0,tab:'Chats',fresh:{}};
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const toast=m=>{$('toast').textContent=m;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').textContent='',3500)};
export const rpc=async(f,a={})=>{let r;try{r=await fetch('/api/'+f,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(a)})}catch{throw Error('You seem to be offline. Try again.')}
 const d=await r.json().catch(()=>({error:'Server unavailable. Try again.'}));if(!r.ok||d?.error)throw Error(d?.error||'Request failed');return d};
export const store=(s,k,v)=>{try{if(v===undefined)return s.getItem(k);s.setItem(k,v)}catch{}};
export const saved=()=>{try{return JSON.parse(store(localStorage,'chats')||'[]')}catch{return[]}};
export const act=(el,fn)=>async e=>{e?.preventDefault();if(el.disabled)return;el.disabled=true;try{await fn()}catch(x){toast(x.message)}finally{el.disabled=false}};
export const on=(id,fn)=>{const el=$(id);if(el)el.onclick=act(el,fn)};
export const ask=q=>new Promise(res=>{const d=$('ask');$('q').textContent=q;d.returnValue='';d.onclose=()=>res(d.returnValue==='yes');d.showModal()});
export const copy=async t=>{try{await navigator.clipboard.writeText(t);toast('Link copied')}catch{toast('Press and hold the link to copy it')}};
export const when=t=>{const d=new Date(t),mins=Math.floor((Date.now()-t)/6e4),days=Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);
 if(mins<1)return'now';if(mins<60)return mins+'m';if(days===0)return d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
 return days===1?'yesterday':d.toLocaleDateString([],days<7?{weekday:'short'}:{day:'numeric',month:'short'})};
export const back=(href='#',label='Back')=>`<p><a href="${href}">${label}</a></p>`;
// Only the chats sent by the current account (or while logged out)
export const mine=()=>saved().filter(c=>(c.by||'')===state.me);
export const av=name=>`<span class="av c${name.charCodeAt(0)%4}">${esc(name[0].toUpperCase())}</span>`;
export const paths={plus:'M12 5v14M5 12h14',search:'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',dots:'M12 5v.01M12 12v.01M12 19v.01',back:'M20 12H4M10 6l-6 6 6 6',send:'M3 20l18-8L3 4v6l12 2-12 2z',chats:'M4 5h16v11H9l-5 4z',inbox:'M4 5h16v14H4zM4 13h5l1 2h4l1-2h5',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',me:'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-8 15-8 16 0'};
export const icon=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
export const composer=(label,ph='Write a message')=>`<div class="dock"><textarea id="text" maxlength="1000" placeholder="${ph}" aria-label="Message"></textarea><div class="bar"><small id="count">0/1000</small><button class="main" id="send" aria-label="${label}">${label==='Send anonymously'?label:icon('send')}</button></div></div>`;
// Keeps unsent text for this screen, counts characters, sends with Ctrl/Cmd+Enter
export function wire(key,fn){const t=$('text');t.value=store(sessionStorage,key)||'';
 const up=()=>{$('count').textContent=t.value.length+'/1000';store(sessionStorage,key,t.value)};t.oninput=up;up();
 t.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&(e.ctrlKey||e.metaKey||(!e.shiftKey&&matchMedia('(pointer:fine)').matches))){e.preventDefault();$('send').click()}};
 on('send',async()=>{const v=t.value.trim();if(!v)return toast('Write something first');
  const log=$('log');let temp;if(log){temp=document.createElement('div');temp.className='m me pending';temp.textContent=v;log.append(temp);log.scrollTop=log.scrollHeight;t.value=''}
  try{await fn(v);if(t.value===v)t.value='';up();t.focus()}catch(e){temp?.remove();t.value=v;up();throw e}})}
// Refreshes every 4s, redraws only when something changed
// Redraws when data changes. With `live`, a WebSocket triggers it instantly and polling is only the fallback.
export async function poll(get,draw,live){const n=state.run;let last,socket,busy=false,again=false;
 const connect=()=>{if(!live||(socket&&socket.readyState<2))return;
  socket=new WebSocket(location.origin.replace(/^http/,'ws')+'/live'+(live.thread?'?t='+live.thread:live.inbox?'?inbox=1':''),live.token?[live.token]:[]);
  socket.onopen=()=>tick();socket.onmessage=e=>{if(e.data!=='typing')return tick();const s=$('typing');if(!s)return;s.hidden=false;clearTimeout(s.t);s.t=setTimeout(()=>s.hidden=true,2500)};state.socket=socket};
 const tick=async()=>{if(n!==state.run)return;if(busy){again=true;return}busy=true;clearTimeout(state.timer);
  try{const d=await get();if(n===state.run){const j=JSON.stringify(d);if(j!==last){last=j;draw(d)}}}catch(e){if(n===state.run)toast(e.message)}
  busy=false;if(n!==state.run)return;if(again){again=false;return tick()}
  connect();state.timer=setTimeout(tick,socket?.readyState===1?20000:4000)};
 await tick();return tick}
export function bubbles(m){const log=$('log'), near=log.scrollTop+log.clientHeight>log.scrollHeight-150, first=!$('log').childElementCount;
 let day='';log.innerHTML=m.map(x=>{const d=new Date(x.at),label=d.toDateString()===new Date().toDateString()?'Today':d.toLocaleDateString([],{day:'numeric',month:'long'});
  const sep=(label!==day?`<p class="day">${day=label}</p>`:'')+(x.id===state.unreadFrom?'<p class="day unreadline">Unread messages</p>':'');
  return sep+`<div class="m ${x.mine?'me':''}" data-id="${x.id}">${x.quote?`<span class="quote">${esc(x.quote)}</span>`:''}<span class="text">${esc(x.body)}</span><small>${d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}${x.mine?`<span class="tick ${x.read?'read':''}" title="${x.read?'Read':'Sent'}"><svg class="i" viewBox="0 0 24 18" aria-hidden="true"><path d="${x.read?'M2 9l5 5L17 4M11 13l1 1L22 4':'M5 9l5 5L20 4'}"/></svg></span>`:''}</small></div>`}).join('');if(first||near)log.scrollTop=log.scrollHeight}
