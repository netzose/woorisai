// 알림만 맡는다. 게임 파일은 건드리지 않는다
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('노아 자동 사냥이 끝났어요',{body:'4시간을 모두 채웠어요. 돌아와서 얻은 것을 확인해 보세요.',icon:'/icon192.png',tag:'noah-auto'})))
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.length?l[0].focus():self.clients.openWindow('/')))})
