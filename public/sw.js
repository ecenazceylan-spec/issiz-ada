// ISSIZ ADA servis çalışanı: oyunu "uygulama olarak yükle" ile kurulabilir yapar.
// Önbellek tutmaz; her istek doğrudan sunucuya gider, böylece güncellemeler hemen gelir.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { });
