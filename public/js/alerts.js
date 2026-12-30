import { toast, rpc, saved, on, app } from './core.js';
import { settings } from './views/settings.js';

export const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
if(canPush)navigator.serviceWorker.register('/sw.js');
export const subNow=async()=>canPush?(await navigator.serviceWorker.ready).pushManager.getSubscription():null;
export async function syncPush(){
 if(!canPush||Notification.permission!=='granted')return;
 const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
 if(!s){const k=await rpc('push_key');s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))})}
 await rpc('subscribe',{endpoint:s.endpoint,tokens:saved().map(c=>c.token)});
}
export async function enableAlerts(){
 if(!canPush)return toast('On iPhone, first add the app to your Home Screen, then open it from there.');
 if(await Notification.requestPermission()!=='granted')return toast('Notifications are blocked. Allow them in your browser settings.');
 await syncPush();toast('Alerts are on');
}
document.addEventListener('click',e=>{if(e.target.closest('.alerts'))enableAlerts().catch(x=>toast(x.message))});
syncPush().catch(()=>{});
