import { $, state, esc, toast, rpc, mine, act, on, when, back, app } from '../core.js';
import { route } from '../main.js';

export function authPage(up=false){
 state.me='';const sent=mine();
 app.innerHTML=`<form class="auth" id="f"><h1>${up?'Create your account':'Welcome back'}</h1><p>Say it without revealing it.</p>${up||sent.length?'':'<ol class="steps"><li>Create your link</li><li>Share it on your status</li><li>Chat privately with whoever writes</li></ol>'}
 <label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
 <label for="pw">Password</label><input id="pw" type="password" autocomplete="${up?'new-password':'current-password'}" minlength="8" required>
 <button type="button" class="link" id="show">Show password</button>${up?'<small>Use at least 8 characters. </small>':''}
 ${up?'':'<button type="button" class="link" id="forgot">Forgot password?</button>'}
 ${up?'<label class="check"><input id="age" type="checkbox" required> I’m 18 or older and accept the <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a></label>':''}
 <button class="main" id="go">${up?'Create account':'Log in'}</button>
 <p>${up?'Already have an account?':'New here?'} <button type="button" class="link" id="swap">${up?'Log in':'Create account'}</button></p>
 ${sent.length?'<h2>Messages you sent</h2>'+sent.map(c=>`<a class="row" href="#t/${esc(c.token)}">To ${esc(c.to)}</a>`).join(''):''}</form>`;
 on('forgot',async()=>{const email=$('email').value;if(!email)return toast('Enter your email first');await rpc('request_reset',{email});toast('If that account exists, we sent a reset link')});
 $('swap').onclick=()=>authPage(!up);
 $('show').onclick=()=>{const h=$('pw').type==='password';$('pw').type=h?'text':'password';$('show').textContent=h?'Hide password':'Show password'};
 $('f').onsubmit=act($('go'),async()=>{await rpc(up?'signup':'login',{email:$('email').value,password:$('pw').value,adult:up&&$('age').checked});route()});
}
export async function verifyPage(token,n){
 await rpc('verify',{token});if(n!==state.run)return;app.innerHTML='<h2>Email confirmed</h2><p>You’ll get an alert when new messages arrive.</p>'+back('#','Continue');
}
export function resetPage(token){
 app.innerHTML=`<form class="auth" id="f"><h1>New password</h1><label for="pw">Password (8+ characters)</label><input id="pw" type="password" autocomplete="new-password" minlength="8" required><button class="main" id="go">Save password</button></form>`;
 $('f').onsubmit=act($('go'),async()=>{await rpc('reset',{token,password:$('pw').value});toast('Password saved. Log in.');await rpc('logout');location.hash=''});
}
