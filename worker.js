const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const enc=s=>new TextEncoder().encode(s);
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc(s)));
const pbkdf=async(pw,salt)=>hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc(salt),iterations:100000},
 await crypto.subtle.importKey('raw',enc(pw),'PBKDF2',false,['deriveBits']),256));
class Fail extends Error{}
const must=(x,m)=>{if(!x)throw new Fail(m)};
const text=s=>{s=String(s??'').trim();must(s&&s.length<=1000,'Messages must be 1 to 1000 characters.');return s};

async function mail(env,url,to,subject,line,link){
 if(!env.BREVO_API_KEY){if(url.hostname==='localhost'||url.hostname==='127.0.0.1')console.log('MAIL',link);return}
 const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':env.BREVO_API_KEY,'content-type':'application/json'},
  body:JSON.stringify({sender:{name:'Anonichat',email:env.MAIL_FROM},to:[{email:to}],subject,textContent:line+'\n\n'+link})});
 if(!r.ok)console.error('Brevo',r.status,await r.text());
}
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const alg={name:'ECDSA',namedCurve:'P-256'};
// The push signing key is created on first use and kept in D1
async function vapid(env){
 const get=()=>env.DB.prepare('select jwk from vapid where id=1').first();let r=await get();
 if(!r){const k=await crypto.subtle.generateKey(alg,true,['sign']);
  await env.DB.prepare('insert or ignore into vapid values(1,?)').bind(JSON.stringify(await crypto.subtle.exportKey('jwk',k.privateKey))).run();r=await get()}
 const j=JSON.parse(r.jwk);return{j,pub:b64(new Uint8Array([4,...unb64(j.x),...unb64(j.y)]))};
}
// Pushes carry no content: the phone only learns that something new arrived
async function push(env,target){
 try{
  const subs=(await env.DB.prepare('select endpoint from push where target=?').bind(target).all()).results;if(!subs.length)return;
  const{j,pub}=await vapid(env), key=await crypto.subtle.importKey('jwk',j,alg,false,['sign']);
  for(const{endpoint}of subs){
   const data=[{typ:'JWT',alg:'ES256'},{aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:'mailto:'+env.MAIL_FROM}].map(o=>b64(enc(JSON.stringify(o)))).join('.');
   const sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc(data)));
   const r=await fetch(endpoint,{method:'POST',headers:{authorization:`vapid t=${data}.${sig}, k=${pub}`,ttl:'86400',urgency:'high'}});
   if(r.status===404||r.status===410)await env.DB.prepare('delete from push where endpoint=?').bind(endpoint).run();
   else if(!r.ok)console.error('Push',r.status);
  }
 }catch(e){console.error('Push',e.message)}
}
export default{async fetch(req,env,ctx){
 const url=new URL(req.url);
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
 const q=(sql,...a)=>env.DB.prepare(sql).bind(...a);
 const one=(s,...a)=>q(s,...a).first(), run=(s,...a)=>q(s,...a).run(), all=async(s,...a)=>(await q(s,...a).all()).results;
 const headers={'content-type':'application/json','cache-control':'no-store'};
 const out=(d,status=200)=>new Response(JSON.stringify(d??null),{status,headers});
 try{
  must(req.method==='POST'&&req.headers.get('content-type')==='application/json','Bad request.');
  const origin=req.headers.get('origin');must(!origin||origin===url.origin,'Bad origin.');
  const a=await req.json(), fn=url.pathname.slice(5), now=Date.now();
  const ip=await sha(req.headers.get('cf-connecting-ip')||'local');
  const limit=async(key,max)=>{
   await run('delete from hits where at<?',now-86400000);
   must((await one('select count(*) n from hits where key=? and at>?',key,now-600000)).n<max,'Too many attempts. Try again in a few minutes.');
   await run('insert into hits values(?,?)',key,now)};
  const sid=(req.headers.get('cookie')||'').match(/(?:^|; )sid=([\w-]+)/)?.[1];
  const me=sid&&await one('select u.* from sessions s join users u on u.id=s.user where s.hash=? and expires>?',await sha(sid),now);
  const login=async id=>{const s=crypto.randomUUID()+crypto.randomUUID();
   await run('insert into sessions values(?,?,?)',await sha(s),id,now+30*86400000);
   headers['set-cookie']=`sid=${s}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`};
  const messages=(id,owner)=>all('select from_owner=? mine,body,at,at<=coalesce((select at from seen where thread=m.thread and side=?),0) read from messages m where thread=? order by id',owner,1-owner,id);
  // Writes only when there is something new from the other person
  const markSeen=(id,side)=>run('insert into seen select ?1,?2,?3 where exists(select 1 from messages where thread=?1 and from_owner!=?2 and at>coalesce((select at from seen where thread=?1 and side=?2),0)) on conflict(thread,side) do update set at=?3',id,side,now);
  const add=(id,owner,body)=>run('insert into messages(thread,from_owner,body,at) values(?,?,?,?)',id,owner,body,now);

  const emailLink=async(u,kind,subject,line,mins)=>{const t=crypto.randomUUID()+crypto.randomUUID();
   await run('delete from tokens where expires<? or (user=? and kind=?)',now,u.id,kind);
   await run('insert into tokens values(?,?,?,?)',await sha(t),u.id,kind,now+mins*60000);
   ctx.waitUntil(mail(env,url,u.email,subject,line,`${url.origin}/#${kind}/${t}`))};
  const sendVerify=u=>emailLink(u,'verify','Confirm your email','Open this link to confirm your Anonichat email. It works for 24 hours.',1440);
  // At most one alert per inbox every 10 minutes, only to confirmed emails, never with message text
  const alertOwner=async id=>{const u=await one('select email from users join verified on user=id where id=?',id);
   if(!u||(await one('select count(*) n from hits where key=? and at>?','alert'+id,now-600000)).n)return;
   await run('insert into hits values(?,?)','alert'+id,now);
   ctx.waitUntil(mail(env,url,u.email,'You have a new anonymous message','Someone wrote to you on Anonichat.',url.origin))};
  if(fn==='request_reset'){
   const email=String(a.email||'').trim().toLowerCase();await limit('reset'+ip,5);await limit('reset'+email,3);
   const u=await one('select id,email from users where email=?',email);
   if(u)await emailLink(u,'reset','Reset your password','Open this link to choose a new password. It works for 1 hour. Ignore this if you did not ask.',60);
   return out(true);
  }
  if(fn==='reset'||fn==='verify'){
   await limit('token'+ip,20);
   const k=await one('select * from tokens where hash=? and kind=? and expires>?',await sha(String(a.token)),fn,now);
   must(k,'This link has expired or was already used.');
   if(fn==='reset'){const pw=String(a.password||'');must(pw.length>=8&&pw.length<=200,'Use 8 or more characters.');const salt=crypto.randomUUID();
    await run('update users set salt=?,hash=? where id=?',salt,await pbkdf(pw,salt),k.user);await run('delete from sessions where user=?',k.user)}
   await run('insert or ignore into verified values(?)',k.user);await run('delete from tokens where hash=?',k.hash);return out(true);
  }
  if(fn==='signup'||fn==='login'){
   await limit('auth'+ip,15);
   const email=String(a.email||'').trim().toLowerCase(), pw=String(a.password||'');
   must(/^\S+@\S+\.\S+$/.test(email)&&pw.length>=8&&pw.length<=200,'Enter a valid email and a password of 8+ characters.');
   const u=await one('select * from users where email=?',email);
   if(fn==='login'){must(u&&await pbkdf(pw,u.salt)===u.hash,'Wrong email or password.');await login(u.id)}
   else{must(!u,'That email already has an account.');const id=crypto.randomUUID(),salt=crypto.randomUUID();
    await run('insert into users(id,email,salt,hash) values(?,?,?,?)',id,email,salt,await pbkdf(pw,salt));await login(id);await sendVerify({id,email})}
   return out(true);
  }
  if(fn==='push_key')return out((await vapid(env)).pub);
  if(fn==='subscribe'){
   const e=String(a.endpoint);let host='';try{const x=new URL(e);if(x.protocol==='https:')host=x.hostname}catch{}
   must(e.length<600&&/(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.notify\.windows\.com|\.push\.apple\.com)$/.test(host),'This browser’s alert service is not supported.');
   await limit('sub'+ip,60);const add_=t=>run('insert or ignore into push values(?,?)',e,t);
   await run("delete from push where endpoint=? and target like 'u:%'",e);if(me)await add_('u:'+me.id);
   for(const token of (Array.isArray(a.tokens)?a.tokens:[]).slice(0,20)){const h=await sha(String(token));if(await one('select 1 from threads where token_hash=?',h))await add_('t:'+h)}
   return out(true);
  }
  if(fn==='logout'){if(me&&a.endpoint)await run('delete from push where endpoint=? and target=?',String(a.endpoint),'u:'+me.id);if(sid)await run('delete from sessions where hash=?',await sha(sid));headers['set-cookie']='sid=; Path=/; Max-Age=0';return out(true)}
  if(fn==='get_profile')return out(await one('select name,bio,accepting from users where username=?',String(a.u).toLowerCase()));
  if(fn==='send_first'){
   must(String(a.token).length>=32,'Invalid link.');const body=text(a.body);
   const o=await one('select id from users where username=? and accepting=1',String(a.u).toLowerCase());
   must(o,'This inbox is not taking messages.');await limit('msg'+ip,20);
   const blocked=await one('select 1 from threads where owner=? and blocked=1 and ip_hash=?',o.id,ip)?1:0;
   const names=['Quiet Fox','Night Owl','Paper Moon','Velvet Echo','Hidden Comet','Soft Static'], id=crypto.randomUUID();
   await run('insert into threads(id,owner,token_hash,ip_hash,alias,blocked,last_at) values(?,?,?,?,?,?,?)',id,o.id,await sha(a.token),ip,
    names[Math.floor(Math.random()*6)]+' '+Math.floor(100+Math.random()*900),blocked,now);
   await add(id,0,body);if(!blocked){await alertOwner(o.id);ctx.waitUntil(push(env,'u:'+o.id))}return out(true);
  }
  if(fn==='badge'){
   let count=me?(await one('select coalesce(sum(unread),0) n from threads where owner=? and blocked=0',me.id)).n:0;const sent={};
   for(const token of (Array.isArray(a.tokens)?a.tokens:[]).slice(0,20)){
    const n=(await one('select count(*) n from threads t join messages m on m.thread=t.id where t.token_hash=? and m.from_owner=1 and m.at>coalesce((select at from seen where thread=t.id and side=0),0)',await sha(String(token)))).n;
    if(n){sent[token]=n;count+=n}}
   return out({count,sent});
  }
  if(fn.startsWith('anon_')){
   const t=await one('select t.*,u.name to_name from threads t join users u on u.id=t.owner where token_hash=?',await sha(String(a.token)));
   if(fn==='anon_thread'&&t&&a.visible)await markSeen(t.id,0);
   if(fn==='anon_thread')return out(t&&{to:t.to_name,alias:t.alias,replied:t.replied,ended:t.ended&&!t.blocked,messages:await messages(t.id,0)});
   must(t,'This chat no longer exists.');
   if(fn==='anon_end'){await run('update threads set ended=1 where id=?',t.id);return out(true)}
   if(fn==='anon_send'){
    must(!t.ended||t.blocked,'This conversation is closed.');must(t.replied,'You can write again once they reply.');
    const body=text(a.body);await limit('msg'+ip,20);
    if(!t.blocked){await add(t.id,0,body);await run('update threads set unread=unread+1,last_at=?,archived=0 where id=?',now,t.id);await alertOwner(t.owner);ctx.waitUntil(push(env,'u:'+t.owner))}
    return out(true);
   }
  }
  if(fn==='me')return out(me&&{verified:!!await one('select 1 from verified where user=?',me.id),profile:me.username?{username:me.username,name:me.name,bio:me.bio,accepting:!!me.accepting}:null});
  must(me,'Please log in again.');
  if(fn==='resend_verify'){await limit('verify'+me.id,3);await sendVerify(me);return out(true)}
  if(fn==='save_profile'){
   const u=String(a.u).toLowerCase(), n=String(a.n).trim(), b=String(a.b||'').slice(0,160);
   must(/^[a-z0-9_]{3,20}$/.test(u),'Usernames are 3 to 20 letters, numbers or _.');must(n&&n.length<=40,'Enter a display name.');
   must(!await one('select 1 from users where username=? and id!=?',u,me.id),'That username is taken.');
   await run('update users set username=?,name=?,bio=?,accepting=? where id=?',u,n,b,a.open?1:0,me.id);return out(true);
  }
  if(fn==='inbox')return out(await all(`select id,alias,replied,ended,archived,unread,last_at,
   (select body from messages m where m.thread=t.id order by m.id desc limit 1) preview,
   (select count(*) from messages m where m.thread=t.id and from_owner=0) received
   from threads t where owner=? and blocked=0 order by last_at desc`,me.id));
  const t=await one('select * from threads where id=? and owner=? and blocked=0',String(a.t),me.id);
  must(t,'Conversation not found.');
  if(fn==='open_thread'){if(a.visible){await markSeen(t.id,1);if(t.unread)await run('update threads set unread=0 where id=?',t.id)}return out(await messages(t.id,1))}
  if(fn==='reply'){must(!t.ended,'This conversation is closed.');const body=text(a.body);await add(t.id,1,body);
   await run('update threads set replied=1,last_at=? where id=?',now,t.id);ctx.waitUntil(push(env,'t:'+t.token_hash));return out(true)}
  if(fn==='act'){
   const set={archive:'archived=1',restore:'archived=0',end:'ended=1',report:'reported=1',block:'ended=1,blocked=1'}[a.a];
   if(a.a==='delete')await run('delete from threads where id=?',t.id);
   else{must(set,'Unknown action.');await run(`update threads set ${set} where id=?`,t.id)}
   return out(true);
  }
  must(false,'Unknown request.');
 }catch(e){
  if(!(e instanceof Fail))console.error(e);
  return out({error:e instanceof Fail?e.message:'Something went wrong. Try again.'},400);
 }
}};
