// Datos inventados para la demo. No corresponden a ninguna persona.
import { VERSION } from './datos.js';
import { sumarDias } from './fechas.js';

const cursando = (evaluaciones, meta = 70) => ({ estado: 'cursando', meta, termino: null, evaluaciones });
const aprobado = (nota) => ({ estado: 'aprobado', nota });

/** Las fechas se calculan desde hoy para que la demo siempre tenga algo próximo. */
export function crearDemo(hoy) {
  const ev = (id, nombre, porcentaje, nota = null, dias = null) => ({ id, nombre, porcentaje, nota, fecha: dias === null ? null : sumarDias(hoy, dias) });
  return {
    version: VERSION,
    plan: '412',
    cursos: {
      CI0200: aprobado(null),
      CI0202: { estado: 'eximido', nota: null },
      MA0101: { estado: 'eximido', nota: null },
      CI1106: aprobado(85),
      IC1400: aprobado(80),
      IC1802: aprobado(90),
      IC1803: aprobado(95),
      MA1403: aprobado(75),
      SE1100: aprobado(null),
      CI1107: aprobado(90),
      CI1230: aprobado(85),
      IC2001: aprobado(80),
      IC2101: aprobado(85),
      IC3101: aprobado(75),
      MA1102: aprobado(70),
      SE1200: aprobado(null),
      IC3002: cursando([
        ev('a1', 'Primer parcial', 25, 58),
        ev('a2', 'Tarea 1', 10, 80),
        ev('a3', 'Segundo parcial', 25, null, 5),
        ev('a4', 'Proyecto', 25, null, 24),
        ev('a5', 'Quices', 15, 65),
      ]),
      IC4301: cursando([
        ev('b1', 'Proyecto 1', 20, 92),
        ev('b2', 'Parcial', 25, 81),
        ev('b3', 'Tareas', 15, 88),
        ev('b4', 'Proyecto 2', 25, null, 12),
        ev('b5', 'Examen final', 15, null, 30),
      ], 85),
      IC5821: cursando([
        ev('c1', 'Entrevistas', 20, 95),
        ev('c2', 'Especificación', 35, null, 1),
        ev('c3', 'Exposición', 15, null, 16),
        ev('c4', 'Proyecto final', 30, null, 33),
      ]),
      MA1103: cursando([
        ev('d1', 'Primer parcial', 30, 74),
        ev('d2', 'Segundo parcial', 30, 69),
        ev('d3', 'Tercer parcial', 30, null, 9),
        ev('d4', 'Quices', 10),
      ]),
    },
    planificador: { maximo: 18, fijos: {} },
    historial: [{ codigo: 'MA1102', resultado: 'perdido', nota: 55, fecha: '2025-06-20', evaluaciones: [] }],
  };
}
