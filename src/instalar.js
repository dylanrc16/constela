// Instalación como app y funcionamiento sin internet.
import { useSyncExternalStore } from 'react';

let invitacion = null; // la da el navegador cuando la app se puede instalar
const oyentes = new Set();
const poner = (e) => { invitacion = e; oyentes.forEach((f) => f()); };

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); poner(e); });
window.addEventListener('appinstalled', () => poner(null));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* sin él, la app igual funciona con conexión */ });
}

const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

export function useInstalar() {
  const evento = useSyncExternalStore(suscribir, () => invitacion);
  return {
    instalada: window.matchMedia('(display-mode: standalone)').matches,
    instalar: evento && (async () => { await evento.prompt(); poner(null); }),
  };
}
