import { readFileSync } from 'node:fs';
import { revisarMalla } from '../compartido/malla.js';

/** Lee la malla y no deja arrancar el servidor si está mala. */
export function cargarMalla(ruta = new URL('../datos/malla-412.json', import.meta.url)) {
  const malla = JSON.parse(readFileSync(ruta, 'utf8'));
  const errores = revisarMalla(malla);
  if (errores.length) throw new Error(`La malla tiene errores:\n- ${errores.join('\n- ')}`);
  return malla;
}
