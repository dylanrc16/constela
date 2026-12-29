import { describe, expect, it } from 'vitest';
import * as D from '../compartido/datos.js';
import { crearDemo } from '../compartido/demo.js';
import { avisos, calcularEstados, prepararMalla } from '../compartido/malla.js';
import { cargarMalla } from '../server/malla.js';

const malla = prepararMalla(cargarMalla());
const demo = crearDemo('2026-03-10');
const vacio = () => D.datosVacios(malla);
const aprobados = (...c) => c.reduce((d, x) => D.aprobarConRequisitos(d, malla, [x]), vacio());
const base = (extra) => ({ version: 1, plan: '412', cursos: {}, historial: [], ...extra });
const cursando = (evaluaciones, meta = 70) => base({ cursos: { IC1802: { estado: 'cursando', meta, evaluaciones } } });
const ev = (x) => ({ id: 'a', nombre: 'Parcial', porcentaje: 30, nota: 80, fecha: null, ...x });

describe('importar', () => {
  it('ida y vuelta sin perder nada', () => {
    expect(D.leerArchivo(JSON.stringify(demo), malla)).toEqual({ ok: true, datos: demo });
    expect(D.leerArchivo('\uFEFF' + JSON.stringify(vacio()), malla).ok).toBe(true);
  });
  it('la demo es coherente', () => expect(avisos(malla, demo.cursos)).toEqual([]));
  it.each([
    ['no JSON', '{hola'],
    ['null', 'null'],
    ['lista', '[]'],
    ['otra versión', JSON.stringify(base({ version: 2 }))],
    ['otro plan', JSON.stringify(base({ plan: '411' }))],
    ['sin cursos', JSON.stringify({ version: 1, plan: '412' })],
    ['curso ajeno', JSON.stringify(base({ cursos: { XX0000: { estado: 'aprobado' } } }))],
    ['estado raro', JSON.stringify(base({ cursos: { IC1802: { estado: 'ganado' } } }))],
    ['nota fuera de rango', JSON.stringify(cursando([ev({ nota: 101 })]))],
    ['nota como texto', JSON.stringify(cursando([ev({ nota: '80' })]))],
    ['nota ausente', JSON.stringify(cursando([ev({ nota: undefined })]))],
    ['fecha imposible', JSON.stringify(cursando([ev({ fecha: '2026-02-30' })]))],
    ['porcentaje cero', JSON.stringify(cursando([ev({ porcentaje: 0 })]))],
    ['suman más de 100', JSON.stringify(cursando([ev({ porcentaje: 60 }), ev({ porcentaje: 41 })]))],
    ['nombre vacío', JSON.stringify(cursando([ev({ nombre: ' \u200b ' })]))],
    ['evaluación nula', JSON.stringify(cursando([null]))],
    ['meta cero', JSON.stringify(cursando([], 0))],
    ['demasiadas evaluaciones', JSON.stringify(cursando(Array.from({ length: 41 }, () => ev({ porcentaje: 1 }))))],
    ['historial malo', JSON.stringify(base({ historial: [{ codigo: 'IC1802', resultado: 'perdido', nota: null, fecha: 'ayer', evaluaciones: [] }] }))],
    ['historial nulo', JSON.stringify(base({ historial: [null] }))],
    ['prototipo', '{"version":1,"plan":"412","cursos":{"__proto__":{"estado":"aprobado"}},"historial":[]}'],
    ['muy grande', ' '.repeat(D.LIMITES.archivo + 1)],
  ])('rechaza: %s', (_n, texto) => {
    const r = D.leerArchivo(texto, malla);
    expect(r.ok).toBe(false);
    expect(r.errores.length).toBeGreaterThan(0);
  });
  it('descarta campos desconocidos y corrige ids repetidos', () => {
    const r = D.validarDatos({ ...cursando([ev({ extra: 1 }), ev({}), ev({ id: '<b>' })]), otro: 1 }, malla);
    expect(r.ok).toBe(true);
    expect(r.datos).not.toHaveProperty('otro');
    const { evaluaciones } = r.datos.cursos.IC1802;
    expect(evaluaciones[0]).toEqual(ev({}));
    expect(new Set(evaluaciones.map((e) => e.id)).size).toBe(3);
  });
  it('acepta archivos de antes de que hubiera fechas', () => {
    const { fecha: _f, ...vieja } = ev({});
    expect(D.validarDatos(cursando([vieja]), malla).datos.cursos.IC1802.evaluaciones[0].fecha).toBeNull();
  });
  it('limpia nombres', () => {
    expect(D.limpiarNombre('  Parcial\n\u202e  1 ')).toBe('Parcial 1');
    expect(D.limpiarNombre('x'.repeat(200))).toHaveLength(60);
    expect(D.limpiarNombre(5)).toBe('');
  });
});

describe('cambios', () => {
  it('matricular agrega la cadena de correquisitos', () => {
    const d = D.matricular(aprobados('IC2001', 'MA1102'), malla, 'IC5821', '2027-1');
    for (const c of ['IC5821', 'IC4301', 'MA1103']) expect(d.cursos[c]).toEqual({ estado: 'cursando', meta: 70, termino: '2027-1', evaluaciones: [] });
  });
  it('matricular no toca un curso ya marcado', () => {
    const d = aprobados('IC1802');
    expect(D.matricular(d, malla, 'IC1802')).toBe(d);
  });
  it('cerrar aprobado abre lo que sigue', () => {
    let d = D.matricular(aprobados('IC1802'), malla, 'IC1803');
    d = D.cerrar(d, 'IC1803', 'aprobado', 85, '2026-06-20');
    expect(d.cursos.IC1803).toEqual({ estado: 'aprobado', nota: 85 });
    expect(calcularEstados(malla, d.cursos).get('IC2101')).toBe('disponible');
    expect(d.historial).toHaveLength(1);
  });
  it('cerrar perdido lo deja disponible y lo cuenta', () => {
    let d = D.matricular(vacio(), malla, 'IC1802');
    d = D.guardarEvaluacion(d, 'IC1802', { nombre: 'Parcial', porcentaje: 30, nota: 40 });
    d = D.cerrar(d, 'IC1802', 'perdido', 50);
    expect(d.cursos.IC1802).toBeUndefined();
    expect(calcularEstados(malla, d.cursos).get('IC1802')).toBe('disponible');
    expect(D.vecesPerdido(d, 'IC1802')).toBe(1);
    expect(d.historial[0].evaluaciones).toHaveLength(1);
    expect(D.validarDatos(d, malla)).toEqual({ ok: true, datos: d });
  });
  it('aprobar con requisitos completa la cadena, respeta eximidos y archiva lo que se cursaba', () => {
    let d = D.eximir(vacio(), 'MA0101');
    d = D.matricular(d, malla, 'MA1403');
    d = D.aprobarConRequisitos(d, malla, ['MA1102']);
    expect(d.cursos.MA0101.estado).toBe('eximido');
    expect(d.cursos.MA1403.estado).toBe('aprobado');
    expect(d.historial.map((h) => h.codigo)).toEqual(['MA1403']);
    expect(avisos(malla, d.cursos)).toEqual([]);
  });
  it('valida las evaluaciones', () => {
    let d = D.matricular(vacio(), malla, 'IC1802');
    d = D.guardarEvaluacion(d, 'IC1802', { nombre: 'A', porcentaje: 70, nota: null });
    expect(D.guardarEvaluacion(d, 'IC1802', { nombre: 'B', porcentaje: 31, nota: null }).cursos.IC1802.evaluaciones).toHaveLength(1);
    const [a] = d.cursos.IC1802.evaluaciones;
    expect(D.revisarEvaluacion([a], { nombre: 'B', porcentaje: 31, nota: null }).porcentaje).toMatch('30');
    d = D.guardarEvaluacion(d, 'IC1802', { ...a, porcentaje: 100, nota: 90 });
    expect(d.cursos.IC1802.evaluaciones).toEqual([{ ...a, porcentaje: 100, nota: 90 }]);
    expect(D.quitarEvaluacion(d, 'IC1802', a.id).cursos.IC1802.evaluaciones).toEqual([]);
  });
  it('guardar una evaluación sin cambios no hace nada', () => {
    const d = D.guardarEvaluacion(D.matricular(vacio(), malla, 'IC1802'), 'IC1802', { nombre: 'A', porcentaje: 70, nota: null });
    expect(D.guardarEvaluacion(d, 'IC1802', { ...d.cursos.IC1802.evaluaciones[0] })).toBe(d);
  });
  it('nunca modifica el objeto original', () => {
    const d = Object.freeze({ ...vacio(), cursos: Object.freeze({}) });
    expect(() => D.aprobarConRequisitos(d, malla, ['IC8842'])).not.toThrow();
    expect(d.cursos).toEqual({});
  });
});
