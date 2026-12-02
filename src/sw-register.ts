// The service worker caches the app so the host still loads with no internet,
// as long as it has been opened once on this device while online.
export function registerSW() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const root = new URL(location.pathname.includes('/host/') ? '../' : './', location.href);
  navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname }).catch(() => {});
}
