self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Anonichat',{body:'You have a new message',icon:'/icon-192.png',badge:'/icon-192.png',tag:'msg',renotify:true})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(w=>w[0]?w[0].focus():clients.openWindow('/')))});
