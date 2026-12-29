// Instalación como app y funcionamiento sin internet.
import { useSyncExternalStore } from 'react';

let invitacion = null; // la da el navegador cuando la app se puede instalar
let versionNueva = false; // ya se bajó otra versión, pero esta ventana sigue con la anterior
const oyentes = new Set();
const poner = (e) => { invitacion = e; oyentes.forEach((f) => f()); };

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); poner(e); });
window.addEventListener('appinstalled', () => poner(null));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const { serviceWorker } = navigator;
  // La primera vez también cambia el control, pero ahí no hay nada viejo que reemplazar.
  let yaHabia = Boolean(serviceWorker.controller);
  serviceWorker.addEventListener('controllerchange', () => {
    if (yaHabia) { versionNueva = true; oyentes.forEach((f) => f()); }
    yaHabia = true;
  });
  serviceWorker.register('/sw.js').then((registro) => {
    // Una app instalada puede quedar abierta por días: se revisa cada vez que vuelve a verse.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registro.update().catch(() => { /* sin conexión */ });
    });
  }).catch(() => { /* sin él, la app igual funciona con conexión */ });
}

const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

export const useVersionNueva = () => useSyncExternalStore(suscribir, () => versionNueva);
export const estaInstalada = () => window.matchMedia('(display-mode: standalone)').matches;

export function useInstalar() {
  const evento = useSyncExternalStore(suscribir, () => invitacion);
  return {
    instalada: estaInstalada(),
    instalar: evento && (async () => { await evento.prompt(); poner(null); }),
  };
}
