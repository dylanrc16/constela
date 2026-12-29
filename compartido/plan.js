// Reparte lo que falta de la carrera en semestres.
// Supone que se aprueba todo lo que se lleva y que cada curso se abre todos los semestres.
import { estaGanado } from './malla.js';

const TOPE_TERMINOS = 40;

// Un término es 'AAAA-1' o 'AAAA-2'. Por dentro se cuenta como un número corrido.
export const esTermino = (t) => typeof t === 'string' && /^20\d{2}-[12]$/.test(t);
const aNumero = (t) => Number(t.slice(0, 4)) * 2 + Number(t.slice(5)) - 1;
const aTermino = (n) => `${Math.floor(n / 2)}-${(n % 2) + 1}`;
export const sumarTerminos = (t, n) => aTermino(aNumero(t) + n);
export const nombreTermino = (t) => `${t.endsWith('1') ? 'I' : 'II'} semestre ${t.slice(0, 4)}`;

/** El próximo semestre que se puede planear. El primero empieza en febrero y el segundo en julio. */
export function proximoTermino(fecha, llevaCursos) {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (mes === 1 || (mes === 2 && !llevaCursos)) return `${anio}-1`;
  return mes <= 7 ? `${anio}-2` : `${anio + 1}-1`;
}

/** El semestre para el que se matricula: en noviembre y diciembre ya es para el año siguiente. */
export function terminoDeMatricula(fecha) {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (mes >= 11) return `${anio + 1}-1`;
  return mes <= 5 ? `${anio}-1` : `${anio}-2`;
}

/** Desde cuándo se reparte lo que falta: después de lo que se está llevando. */
export function inicioDelPlan(cursos, fecha) {
  const llevando = Object.values(cursos).filter((c) => c.estado === 'cursando');
  const terminos = llevando.map((c) => c.termino).filter(Boolean).sort();
  if (terminos.length === 0) return proximoTermino(fecha, llevando.length > 0);
  const siguiente = sumarTerminos(terminos.at(-1), 1);
  const porFecha = proximoTermino(fecha, false);
  return siguiente > porFecha ? siguiente : porFecha;
}

/** Recorre requisitos (cuentan un semestre) y correquisitos (pueden ir juntos) hasta que nada cambie. */
function propagar(malla, valores, paso) {
  for (let i = 0, cambio = true; cambio && i <= malla.cursos.length; i += 1) {
    cambio = false;
    for (const c of malla.cursos) {
      for (const [lista, costo] of [[c.requisitos, 1], [c.correquisitos, 0]]) {
        for (const r of lista) if (paso(c.codigo, r, costo)) cambio = true;
      }
    }
  }
  return valores;
}

/** Cuántos semestres, como mínimo, quedan después de cada curso. Los de cadena más larga van primero. */
function alturas(malla) {
  const h = new Map(malla.cursos.map((c) => [c.codigo, 0]));
  return propagar(malla, h, (c, r, costo) => {
    if (h.get(c) + costo <= h.get(r)) return false;
    h.set(r, h.get(c) + costo);
    return true;
  });
}

const yaEsta = (cursos, codigo) => estaGanado(cursos[codigo]?.estado) || cursos[codigo]?.estado === 'cursando';

/** El primer semestre en que cabría cada curso si solo importaran los requisitos. */
export function masTemprano(malla, cursos, inicio) {
  const base = aNumero(inicio);
  const t = new Map(malla.cursos.map((c) => [c.codigo, base]));
  propagar(malla, t, (c, r, costo) => {
    if (yaEsta(cursos, r) || t.get(r) + costo <= t.get(c)) return false;
    t.set(c, t.get(r) + costo);
    return true;
  });
  return new Map([...t].map(([c, n]) => [c, aTermino(n)]));
}

/**
 * @param ajustes { maximo: créditos por semestre, fijos: { [codigo]: término escogido por la persona } }
 * @returns {{ terminos: { termino: string, cursos: string[], creditos: number }[], sinLugar: string[] }}
 */
export function armarPlan(malla, cursos, { maximo, fijos }, inicio) {
  const altura = alturas(malla);
  const base = aNumero(inicio);
  const escogido = (c) => (Object.hasOwn(fijos, c) ? Math.min(aNumero(fijos[c]), base + TOPE_TERMINOS - 1) : null);
  // Los cursos sin créditos no cuentan para el máximo: se llevan tantos por semestre como en el plan oficial.
  const sinCreditos = (lista) => lista.filter((c) => malla.porCodigo.get(c).creditos === 0).length;
  const topeSinCreditos = Math.max(1, ...malla.bloques.map((b) => sinCreditos(b.cursos.map((c) => c.codigo))));

  const listos = new Set(malla.cursos.map((c) => c.codigo).filter((c) => yaEsta(cursos, c)));
  const pendientes = new Set(malla.cursos.map((c) => c.codigo).filter((c) => !listos.has(c)));
  const terminos = [];

  for (let t = base; pendientes.size > 0 && t < base + TOPE_TERMINOS; t += 1) {
    const ahora = new Set();
    let creditos = 0;
    const urgente = (c) => Number(escogido(c) !== null && escogido(c) <= t);
    const orden = [...pendientes].sort((a, b) => {
      const [x, y] = [malla.porCodigo.get(a), malla.porCodigo.get(b)];
      return urgente(b) - urgente(a) || altura.get(b) - altura.get(a) || x.bloque - y.bloque || y.creditos - x.creditos;
    });
    /** El curso con los correquisitos que todavía no están. */
    const conJuntos = (codigo, grupo = new Set()) => {
      grupo.add(codigo);
      for (const r of malla.porCodigo.get(codigo).correquisitos) {
        if (!listos.has(r) && !ahora.has(r) && !grupo.has(r)) conJuntos(r, grupo);
      }
      return [...grupo];
    };
    const cabe = (grupo) => {
      const suma = grupo.reduce((s, c) => s + malla.porCodigo.get(c).creditos, 0);
      const ceros = sinCreditos(grupo);
      // Si algo pasa del máximo por sí solo (la práctica, por ejemplo), va en un semestre propio.
      return (suma === 0 || creditos === 0 || creditos + suma <= maximo)
        && (ceros === 0 || sinCreditos([...ahora]) + ceros <= topeSinCreditos);
    };
    for (let cambio = true; cambio;) {
      cambio = false;
      for (const codigo of orden) {
        if (ahora.has(codigo)) continue;
        const grupo = conJuntos(codigo);
        const puede = grupo.every((c) => (escogido(c) ?? t) <= t && malla.porCodigo.get(c).requisitos.every((r) => listos.has(r)));
        if (!puede || !cabe(grupo)) continue;
        for (const c of grupo) { ahora.add(c); creditos += malla.porCodigo.get(c).creditos; }
        cambio = true;
      }
    }
    if (ahora.size === 0 && ![...pendientes].some((c) => escogido(c) > t)) break;
    for (const c of ahora) { listos.add(c); pendientes.delete(c); }
    terminos.push({ termino: aTermino(t), cursos: malla.cursos.map((c) => c.codigo).filter((c) => ahora.has(c)), creditos });
  }
  return { terminos, sinLugar: [...pendientes] };
}

/** Cuántos semestres se corre el final si se pierde un curso que se está llevando o que está en el plan. */
export function atraso(malla, cursos, ajustes, inicio, plan, codigo) {
  let otro;
  if (cursos[codigo]?.estado === 'cursando') {
    const { [codigo]: _perdido, ...resto } = cursos;
    otro = armarPlan(malla, resto, ajustes, inicio);
  } else {
    const { termino } = plan.terminos.find((t) => t.cursos.includes(codigo));
    otro = armarPlan(malla, cursos, { ...ajustes, fijos: { ...ajustes.fijos, [codigo]: sumarTerminos(termino, 1) } }, inicio);
  }
  return Math.max(0, otro.terminos.length - plan.terminos.length);
}
