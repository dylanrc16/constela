// Dónde va cada estrella. Los semestres dan el eje largo; en el ancho, cada curso busca
// quedar cerca de los que pide y de los que abre, sin pegarse a sus vecinos.
import { cadena } from './malla.js';

const SEPARACION = 0.19;
const VUELTAS = 60;
const VAIVEN = [0, 0.1, -0.1]; // corre un poco cada estrella para que no queden en fila

/** Acomoda una lista ordenada de posiciones deseadas entre 0 y 1 con una distancia mínima. */
export function separar(deseos, minimo) {
  const n = deseos.length;
  const ida = [...deseos];
  const vuelta = [...deseos];
  for (let i = 1; i < n; i += 1) ida[i] = Math.max(ida[i], ida[i - 1] + minimo);
  for (let i = n - 2; i >= 0; i -= 1) vuelta[i] = Math.min(vuelta[i], vuelta[i + 1] - minimo);
  const p = ida.map((v, i) => (v + vuelta[i]) / 2);
  for (let i = 0; i < n; i += 1) p[i] = Math.max(p[i], i ? p[i - 1] + minimo : 0);
  for (let i = n - 1; i >= 0; i -= 1) p[i] = Math.min(p[i], i < n - 1 ? p[i + 1] - minimo : 1);
  return p;
}

/**
 * @returns {{ estrellas: Map<string, { largo: number, ancho: number, peso: number }>, lineas: { de: string, a: string, junto: boolean }[] }}
 * largo y ancho van de 0 a 1; peso (0 a 1) dice cuántos cursos dependen de este, en cadena.
 */
export function trazarMapa(malla) {
  const lineas = malla.cursos.flatMap((c) => [
    ...c.requisitos.map((r) => ({ de: r, a: c.codigo, junto: false })),
    ...c.correquisitos.map((r) => ({ de: r, a: c.codigo, junto: true })),
  ]);
  const vecinos = new Map(malla.cursos.map((c) => [c.codigo, []]));
  for (const { de, a } of lineas) { vecinos.get(de).push(a); vecinos.get(a).push(de); }

  const ancho = new Map();
  for (const { cursos } of malla.bloques) cursos.forEach((c, i) => ancho.set(c.codigo, (i + 0.5) / cursos.length));
  for (let v = 0; v < VUELTAS; v += 1) {
    for (const { cursos } of malla.bloques) {
      const deseos = cursos
        .map((c) => {
          const cerca = vecinos.get(c.codigo);
          const centro = cerca.length ? cerca.reduce((s, x) => s + ancho.get(x), 0) / cerca.length : ancho.get(c.codigo);
          return { codigo: c.codigo, centro };
        })
        .sort((a, b) => a.centro - b.centro);
      separar(deseos.map((d) => d.centro), Math.min(SEPARACION, 1 / cursos.length))
        .forEach((p, i) => ancho.set(deseos[i].codigo, p));
    }
  }

  const dependen = new Map(malla.cursos.map((c) => [c.codigo, cadena(malla, c.codigo).despues.size]));
  const mayor = Math.max(1, ...dependen.values());
  const estrellas = new Map();
  malla.bloques.forEach(({ cursos }, b) => {
    [...cursos]
      .sort((x, y) => ancho.get(x.codigo) - ancho.get(y.codigo))
      .forEach((c, i) => estrellas.set(c.codigo, {
        largo: (b + 0.5 + VAIVEN[(i + b) % VAIVEN.length]) / malla.bloques.length,
        ancho: ancho.get(c.codigo),
        peso: dependen.get(c.codigo) / mayor,
      }));
  });
  return { estrellas, lineas };
}
