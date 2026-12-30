import { enc } from '../lib.js';
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const alg={name:'ECDSA',namedCurve:'P-256'};
// The push signing key is created on first use and kept in D1
export async function vapid(env){
 const get=()=>env.DB.prepare('select jwk from vapid where id=1').first();let r=await get();
 if(!r){const k=await crypto.subtle.generateKey(alg,true,['sign']);
  await env.DB.prepare('insert or ignore into vapid values(1,?)').bind(JSON.stringify(await crypto.subtle.exportKey('jwk',k.privateKey))).run();r=await get()}
 const j=JSON.parse(r.jwk);return{j,pub:b64(new Uint8Array([4,...unb64(j.x),...unb64(j.y)]))};
}
// Pushes carry no content: the phone only learns that something new arrived
export async function push(env,target){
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
