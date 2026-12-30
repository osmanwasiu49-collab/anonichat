import { $, state, esc, toast, rpc, saved, on, app, base } from '../core.js';
import { route } from '../main.js';

export function settings(p){
 state.run++;clearTimeout(state.timer);
 app.innerHTML=`${p.username?'<button class="link" id="cancel">Back</button>':''}<h2>${p.username?'Edit profile':'Choose your link'}</h2>
 <label for="u">Username</label><input id="u" maxlength="20" autocapitalize="none" value="${esc(p.username)}"><small id="pre"></small>
 <label for="n">Display name</label><input id="n" maxlength="40" value="${esc(p.name)}">
 <label for="b">Short bio (optional)</label><input id="b" maxlength="160" value="${esc(p.bio)}">
 <label><input id="a" type="checkbox" ${p.accepting===false?'':'checked'}> Accept new messages</label>${p.username?'<small>Changing your username breaks links you already shared.</small>':''}<button class="main" id="save">Save profile</button>`;
 const pre=()=>{$('u').value=$('u').value.toLowerCase().replace(/[^a-z0-9_]/g,'');$('pre').textContent='Your link: '+base+'#u/'+($('u').value||'yourname')};$('u').oninput=pre;pre();
 if($('cancel'))$('cancel').onclick=route;
 on('save',async()=>{await rpc('save_profile',{u:$('u').value,n:$('n').value,b:$('b').value,open:$('a').checked});toast('Profile saved');route()});
}
