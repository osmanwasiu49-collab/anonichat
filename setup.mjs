// One command: logs in, creates the database, loads the tables, deploys. Safe to run again.
import{createInterface}from'node:readline/promises';import{execSync}from'node:child_process';import{readFileSync,writeFileSync}from'node:fs';
const sh=c=>execSync('npx wrangler '+c,{stdio:'inherit'});
const find=()=>JSON.parse(execSync('npx wrangler d1 list --json').toString()).find(d=>d.name==='anonichat');
sh('login');
if(!find())sh('d1 create anonichat');
const id=find().uuid;
writeFileSync('wrangler.toml',readFileSync('wrangler.toml','utf8').replace(/database_id = ".*"/,`database_id = "${id}"`));
sh('d1 execute anonichat --remote --yes --file=schema.sql');
const rl=createInterface({input:process.stdin,output:process.stdout});
const from=(await rl.question('\nEmail address you verified as a sender in Brevo: ')).trim();rl.close();
if(!/^[^\s@"$]+@[^\s@"$]+$/.test(from))throw Error('That is not an email address. Run setup again.');
writeFileSync('wrangler.toml',readFileSync('wrangler.toml','utf8').replace(/MAIL_FROM = ".*"/,`MAIL_FROM = "${from}"`));
sh('deploy');
console.log('\nPaste your Brevo API key when asked:');
sh('secret put BREVO_API_KEY');
