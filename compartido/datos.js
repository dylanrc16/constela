// Los datos del usuario: forma, validación y cambios. Cada cambio devuelve un objeto nuevo.
import { esFecha, hoy } from './fechas.js';
import { faltantes, paraLlevarALaVez } from './malla.js';
import { NOTA_MINIMA } from './notas.js';
import { esTermino, terminoDeMatricula } from './plan.js';

export const VERSION = 1;
export const LIMITES = { nombre: 60, evaluaciones: 40, historial: 300, archivo: 1024 * 1024, creditos: { minimo: 6, maximo: 24 } };
const planInicial = () => ({ maximo: 18, fijos: {} });
const ESTADOS = new Set(['aprobado', 'eximido', 'cursando']);

export const datosVacios = (malla) => ({ version: VERSION, plan: malla.plan, cursos: {}, historial: [], planificador: planInicial() });
export const estaVacio = (d) => Object.keys(d.cursos).length === 0 && d.historial.length === 0;

const esObjeto = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const enRango = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const redondear = (n) => Math.round(n * 100) / 100;

/** Una sola línea, sin caracteres de control ni marcas invisibles de dirección. */
export function limpiarNombre(texto) {
  if (typeof texto !== 'string') return '';
  return texto
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITES.nombre)
    .trim();
}

export const nuevoId = () => globalThis.crypto.randomUUID();

function validarEvaluaciones(lista, donde, errores) {
  if (!Array.isArray(lista)) {
    errores.push(`${donde}: las evaluaciones no son una lista.`);
    return [];
  }
  if (lista.length > LIMITES.evaluaciones) {
    errores.push(`${donde}: tiene más de ${LIMITES.evaluaciones} evaluaciones.`);
    return [];
  }
  const ids = new Set();
  const limpias = [];
  let suma = 0;
  for (const e of lista) {
    const nombre = limpiarNombre(e?.nombre);
    if (!esObjeto(e) || !nombre) {
      errores.push(`${donde}: hay una evaluación sin nombre.`);
    } else if (!enRango(e.porcentaje, 0.01, 100)) {
      errores.push(`${donde}, ${nombre}: el porcentaje debe estar entre 0,01 y 100.`);
    } else if (e.nota !== null && !enRango(e.nota, 0, 100)) {
      errores.push(`${donde}, ${nombre}: la nota debe estar entre 0 y 100.`);
    } else if ((e.fecha ?? null) !== null && !esFecha(e.fecha)) {
      errores.push(`${donde}, ${nombre}: la fecha no es válida.`);
    } else {
      const id = typeof e.id === 'string' && /^[\w-]{1,64}$/.test(e.id) && !ids.has(e.id) ? e.id : nuevoId();
      ids.add(id);
      const porcentaje = redondear(e.porcentaje);
      suma += Math.round(porcentaje * 100);
      limpias.push({ id, nombre, porcentaje, nota: e.nota === null ? null : redondear(e.nota), fecha: e.fecha ?? null });
    }
  }
  if (suma > 10000) errores.push(`${donde}: los porcentajes suman más de 100.`);
  return limpias;
}

/**
 * Valida datos que vienen de afuera (archivo importado o navegador) y arma una copia solo con lo conocido.
 * @returns {{ ok: true, datos: object } | { ok: false, errores: string[] }}
 */
export function validarDatos(crudo, malla) {
  if (!esObjeto(crudo)) return { ok: false, errores: ['El archivo no tiene datos de Constela.'] };
  if (crudo.version !== VERSION) return { ok: false, errores: ['La versión del archivo no es compatible.'] };
  if (crudo.plan !== malla.plan) return { ok: false, errores: [`Los datos no son del plan ${malla.plan}.`] };
  if (!esObjeto(crudo.cursos)) return { ok: false, errores: ['Falta la lista de cursos.'] };
  const errores = [];
  const datos = datosVacios(malla);

  for (const [codigo, c] of Object.entries(crudo.cursos)) {
    if (!malla.porCodigo.has(codigo)) {
      errores.push(`El curso ${codigo.slice(0, 20)} no está en la malla.`);
      continue;
    }
    if (!esObjeto(c) || !ESTADOS.has(c.estado)) {
      errores.push(`${codigo}: estado desconocido.`);
      continue;
    }
    if (c.estado === 'cursando') {
      if (!enRango(c.meta, 1, 100)) errores.push(`${codigo}: la meta debe estar entre 1 y 100.`);
      else if ((c.termino ?? null) !== null && !esTermino(c.termino)) errores.push(`${codigo}: el semestre no es válido.`);
      else {
        datos.cursos[codigo] = {
          estado: 'cursando',
          meta: redondear(c.meta),
          termino: c.termino ?? null,
          evaluaciones: validarEvaluaciones(c.evaluaciones, codigo, errores),
        };
      }
    } else {
      const nota = c.nota ?? null;
      if (nota !== null && !enRango(nota, 0, 100)) errores.push(`${codigo}: la nota debe estar entre 0 y 100.`);
      else datos.cursos[codigo] = { estado: c.estado, nota: nota === null ? null : redondear(nota) };
    }
  }

  const historial = crudo.historial ?? [];
  if (!Array.isArray(historial) || historial.length > LIMITES.historial) errores.push('El historial no es válido.');
  else {
    for (const h of historial) {
      const notaOk = esObjeto(h) && ((h.nota ?? null) === null || enRango(h.nota, 0, 100));
      if (!esObjeto(h) || !malla.porCodigo.has(h.codigo) || !['aprobado', 'perdido'].includes(h.resultado) || !esFecha(h.fecha) || !notaOk) {
        errores.push('Hay un curso cerrado con datos inválidos en el historial.');
        continue;
      }
      datos.historial.push({
        codigo: h.codigo,
        resultado: h.resultado,
        nota: (h.nota ?? null) === null ? null : redondear(h.nota),
        fecha: h.fecha,
        evaluaciones: validarEvaluaciones(h.evaluaciones, `Historial de ${h.codigo}`, errores),
      });
    }
  }

  // Los archivos de antes del planificador no lo traen.
  const plan = crudo.planificador ?? planInicial();
  const { minimo, maximo } = LIMITES.creditos;
  if (!esObjeto(plan) || !Number.isInteger(plan.maximo) || !enRango(plan.maximo, minimo, maximo) || !esObjeto(plan.fijos)
    || !Object.entries(plan.fijos).every(([c, t]) => malla.porCodigo.has(c) && esTermino(t))) {
    errores.push('El plan de semestres no es válido.');
  } else datos.planificador = { maximo: plan.maximo, fijos: { ...plan.fijos } };
  return errores.length ? { ok: false, errores: [...new Set(errores)] } : { ok: true, datos };
}

/** Lee el texto de un archivo exportado. */
export function leerArchivo(texto, malla) {
  if (typeof texto !== 'string' || texto.length > LIMITES.archivo) return { ok: false, errores: ['El archivo pesa más de 1 MB.'] };
  let crudo;
  try {
    crudo = JSON.parse(texto.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, errores: ['El archivo no es un JSON válido.'] };
  }
  return validarDatos(crudo, malla);
}

// ---------- Cambios ----------

const conCurso = (datos, codigo, curso) => ({ ...datos, cursos: { ...datos.cursos, [codigo]: curso } });

function sinCurso(datos, codigo) {
  const cursos = { ...datos.cursos };
  delete cursos[codigo];
  return { ...datos, cursos };
}

const matriculado = (termino) => ({ estado: 'cursando', meta: NOTA_MINIMA, termino, evaluaciones: [] });

/** Matricula el curso y los correquisitos que hay que llevar a la vez. Un curso ya marcado no cambia. */
export function matricular(datos, malla, codigo, termino = terminoDeMatricula(hoy())) {
  if (datos.cursos[codigo]) return datos;
  return [codigo, ...paraLlevarALaVez(malla, datos.cursos, codigo)].reduce(
    (d, c) => conCurso(d, c, matriculado(termino)),
    datos,
  );
}

/** Cierra un curso que se está llevando. Perdido vuelve a quedar pendiente. */
export function cerrar(datos, codigo, resultado, nota = null, fecha = hoy()) {
  const curso = datos.cursos[codigo];
  if (curso?.estado !== 'cursando') return datos;
  if (!['aprobado', 'perdido'].includes(resultado)) throw new Error('Resultado inválido');
  const cierre = { codigo, resultado, nota, fecha, evaluaciones: curso.evaluaciones };
  const base = { ...datos, historial: [...datos.historial, cierre].slice(-LIMITES.historial) };
  return resultado === 'aprobado' ? conCurso(base, codigo, { estado: 'aprobado', nota }) : sinCurso(base, codigo);
}

function marcarAprobado(datos, codigo) {
  const actual = datos.cursos[codigo]?.estado;
  if (actual === 'aprobado' || actual === 'eximido') return datos;
  return actual === 'cursando' ? cerrar(datos, codigo, 'aprobado') : conCurso(datos, codigo, { estado: 'aprobado', nota: null });
}

/** Marca aprobados varios cursos junto con todo lo que piden. */
export function aprobarConRequisitos(datos, malla, codigos) {
  const todos = new Set(codigos);
  for (const c of codigos) for (const f of faltantes(malla, datos.cursos, c)) todos.add(f);
  return [...todos].reduce(marcarAprobado, datos);
}

export const eximir = (datos, codigo) => conCurso(datos, codigo, { estado: 'eximido', nota: null });
export const desmarcar = sinCurso;

const enMatricula = (datos, codigo, cambio) => {
  const curso = datos.cursos[codigo];
  if (curso?.estado !== 'cursando') return datos;
  const nuevo = cambio(curso);
  return nuevo === curso ? datos : conCurso(datos, codigo, nuevo);
};

export const cambiarMeta = (datos, codigo, meta) => enMatricula(datos, codigo, (c) => ({ ...c, meta }));

/** Problemas de una evaluación antes de guardarla, por campo. */
export function revisarEvaluacion(evaluaciones, { id = null, nombre, porcentaje, nota, fecha = null }) {
  const errores = {};
  if (!limpiarNombre(nombre)) errores.nombre = 'Poné un nombre.';
  if (!enRango(porcentaje, 0.01, 100)) errores.porcentaje = 'Entre 0,01 y 100.';
  else {
    const otras = evaluaciones.filter((e) => e.id !== id).reduce((s, e) => s + Math.round(e.porcentaje * 100), 0);
    const libre = (10000 - otras) / 100;
    if (Math.round(porcentaje * 100) > 10000 - otras) {
      errores.porcentaje = libre > 0 ? `Solo queda ${String(libre).replace('.', ',')} % libre.` : 'Ya está asignado el 100 %.';
    }
  }
  if (nota !== null && !enRango(nota, 0, 100)) errores.nota = 'Entre 0 y 100.';
  if (fecha !== null && !esFecha(fecha)) errores.fecha = 'Fecha inválida.';
  if (id === null && evaluaciones.length >= LIMITES.evaluaciones) errores.nombre = `Máximo ${LIMITES.evaluaciones} evaluaciones.`;
  return errores;
}

/** Crea la evaluación, o la reemplaza si trae id. */
export function guardarEvaluacion(datos, codigo, evaluacion) {
  return enMatricula(datos, codigo, (c) => {
    if (Object.keys(revisarEvaluacion(c.evaluaciones, evaluacion)).length) return c;
    const limpia = {
      id: evaluacion.id ?? nuevoId(),
      nombre: limpiarNombre(evaluacion.nombre),
      porcentaje: evaluacion.porcentaje,
      nota: evaluacion.nota,
      fecha: evaluacion.fecha ?? null,
    };
    const existe = c.evaluaciones.find((e) => e.id === limpia.id);
    if (existe && ['nombre', 'porcentaje', 'nota', 'fecha'].every((k) => existe[k] === limpia[k])) return c;
    return {
      ...c,
      evaluaciones: existe
        ? c.evaluaciones.map((e) => (e.id === limpia.id ? limpia : e))
        : [...c.evaluaciones, limpia],
    };
  });
}

export const quitarEvaluacion = (datos, codigo, id) =>
  enMatricula(datos, codigo, (c) => ({ ...c, evaluaciones: c.evaluaciones.filter((e) => e.id !== id) }));

/** Mueve un curso a un semestre del plan. Con null vuelve a su lugar sugerido. */
export function fijarEnPlan(datos, codigo, termino) {
  const { [codigo]: _anterior, ...fijos } = datos.planificador.fijos;
  if (esTermino(termino)) fijos[codigo] = termino;
  return { ...datos, planificador: { ...datos.planificador, fijos } };
}
export const planSugerido = (datos) => ({ ...datos, planificador: { ...datos.planificador, fijos: {} } });

export const vecesPerdido = (datos, codigo) =>
  datos.historial.filter((h) => h.codigo === codigo && h.resultado === 'perdido').length;
