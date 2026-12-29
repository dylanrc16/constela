// Lo que muestra la pantalla de inicio.
import { calcularNotas } from './notas.js';

/** Evaluaciones sin nota y con fecha: las que vienen y las que ya pasaron. */
export function agenda(malla, cursos, hoy) {
  const conFecha = malla.cursos
    .filter((c) => cursos[c.codigo]?.estado === 'cursando')
    .flatMap((c) => cursos[c.codigo].evaluaciones
      .filter((e) => e.fecha && e.nota === null)
      .map((e) => ({ ...e, codigo: c.codigo, curso: c.nombre })))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || b.porcentaje - a.porcentaje);
  return {
    proximas: conFecha.filter((e) => e.fecha >= hoy),
    sinNota: conFecha.filter((e) => e.fecha < hoy),
  };
}

/** El curso que pide la nota más alta en lo que falta, entre los que ya tienen algo evaluado. */
export function masExigente(malla, cursos) {
  return malla.cursos
    .filter((c) => cursos[c.codigo]?.estado === 'cursando')
    .map((c) => ({ ...c, meta: cursos[c.codigo].meta, calculo: calcularNotas(cursos[c.codigo].evaluaciones, cursos[c.codigo].meta) }))
    .filter((c) => c.calculo.situacion === 'posible' && c.calculo.evaluado > 0)
    .sort((a, b) => b.calculo.necesita - a.calculo.necesita)[0] ?? null;
}
