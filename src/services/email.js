export async function mail(env,url,to,subject,line,link){
 if(!env.BREVO_API_KEY){if(url.hostname==='localhost'||url.hostname==='127.0.0.1')console.log('MAIL',link);return}
 const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':env.BREVO_API_KEY,'content-type':'application/json'},
  body:JSON.stringify({sender:{name:'Anonichat',email:env.MAIL_FROM},to:[{email:to}],subject,textContent:line+'\n\n'+link})});
 if(!r.ok)console.error('Brevo',r.status,await r.text());
}
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const alg={name:'ECDSA',namedCurve:'P-256'};
