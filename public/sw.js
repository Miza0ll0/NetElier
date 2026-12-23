// Service worker minimal pour rendre Netelier installable.
// Aucun cache : les requetes passent normalement par le reseau.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Laisse le navigateur gerer la requete (pas de cache, pas d'interception).
});