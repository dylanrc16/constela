import { describe, expect, it } from 'vitest';
import * as D from '../compartido/datos.js';
import { crearDemo } from '../compartido/demo.js';
import { prepararMalla } from '../compartido/malla.js';
import { separar, trazarMapa } from '../compartido/mapa.js';
import { armarPlan, atraso, esTermino, inicioDelPlan, masTemprano, nombreTermino, proximoTermino, sumarTerminos, terminoDeMatricula } from '../compartido/plan.js';
import { cargarMalla } from '../server/malla.js';

const malla = prepararMalla(cargarMalla());
const { cursos } = crearDemo('2026-12-29');
const INICIO = '2027-1';
const ajustes = (maximo = 18, fijos = {}) => ({ maximo, fijos });
const mini = (...lista) => prepararMalla({ cursos: lista.map(([codigo, creditos, requisitos = [], correquisitos = []], i) => ({ codigo, nombre: codigo, creditos, horas: 1, bloque: i, requisitos, correquisitos })) });
const lugar = (plan, c) => plan.terminos.findIndex((t) => t.cursos.includes(c));

function revisar(plan, mapa, marcados, maximo) {
  const puestos = plan.terminos.flatMap((t) => t.cursos);
  const listo = (c) => Boolean(marcados[c]);
  expect(plan.sinLugar).toEqual([]);
  expect([...puestos].sort()).toEqual(mapa.cursos.map((c) => c.codigo).filter((c) => !listo(c)).sort());
  for (const [i, t] of plan.terminos.entries()) {
    expect(t.creditos).toBe(t.cursos.reduce((s, c) => s + mapa.porCodigo.get(c).creditos, 0));
    if (t.creditos > maximo) expect(t.cursos.filter((c) => mapa.porCodigo.get(c).creditos > 0).length).toBeLessThanOrEqual(3);
    for (const c of t.cursos) {
      const { requisitos, correquisitos } = mapa.porCodigo.get(c);
      for (const r of requisitos) expect(listo(r) || lugar(plan, r) < i, `${c} pide ${r}`).toBe(true);
      for (const r of correquisitos) expect(listo(r) || lugar(plan, r) <= i, `${c} con ${r}`).toBe(true);
    }
  }
}

describe('términos', () => {
  it('cuenta y nombra', () => {
    expect(sumarTerminos('2026-2', 1)).toBe('2027-1');
    expect(sumarTerminos('2027-1', 4)).toBe('2029-1');
    expect(nombreTermino('2027-2')).toBe('II semestre 2027');
    expect(['2027-1', '2027-2'].every(esTermino)).toBe(true);
    expect(['2027-3', '1999-1', '2027', null, 5].some(esTermino)).toBe(false);
  });
  it('sabe cuál es el próximo', () => {
    const casos = [['2027-01-15', true, '2027-1'], ['2027-02-10', true, '2027-2'], ['2027-02-01', false, '2027-1'], ['2027-05-01', true, '2027-2'], ['2026-12-29', true, '2027-1']];
    for (const [fecha, lleva, esperado] of casos) expect(proximoTermino(fecha, lleva)).toBe(esperado);
  });
  it('no cuenta dos veces el semestre matriculado', () => {
    expect(['2026-12-29', '2027-02-10', '2027-06-20', '2027-10-01'].map(terminoDeMatricula)).toEqual(['2027-1', '2027-1', '2027-2', '2027-2']);
    const con = (termino) => ({ IC1802: { estado: 'cursando', termino } });
    expect(inicioDelPlan(con('2027-1'), '2026-12-29')).toBe('2027-2'); // matriculó en vacaciones
    expect(inicioDelPlan(con('2026-2'), '2026-12-29')).toBe('2027-1'); // no ha cerrado el semestre
    expect(inicioDelPlan(con('2024-1'), '2026-12-29')).toBe('2027-1'); // se le olvidó cerrarlo
    expect(inicioDelPlan(con(null), '2026-12-29')).toBe('2027-1');
    expect(inicioDelPlan({}, '2027-02-01')).toBe('2027-1');
  });
  it('matricular en vacaciones no cambia la fecha de graduación', () => {
    const antes = armarPlan(malla, {}, ajustes(), INICIO);
    const d = antes.terminos[0].cursos.reduce((x, c) => D.matricular(x, malla, c, INICIO), D.datosVacios(malla));
    const despues = armarPlan(malla, d.cursos, ajustes(), inicioDelPlan(d.cursos, '2026-12-29'));
    expect(despues.terminos.at(-1).termino).toBe(antes.terminos.at(-1).termino);
    expect(D.validarDatos(d, malla).datos).toEqual(d);
    d.cursos.IC1802.termino = 'pronto';
    expect(D.validarDatos(d, malla).ok).toBe(false);
  });
});

describe('armarPlan', () => {
  it.each([6, 12, 16, 18, 24])('respeta requisitos y créditos con máximo %i', (maximo) => {
    revisar(armarPlan(malla, {}, ajustes(maximo), INICIO), malla, {}, maximo);
    revisar(armarPlan(malla, cursos, ajustes(maximo), INICIO), malla, cursos, maximo);
  });
  it('desde cero no tarda más que el plan oficial', () => {
    expect(armarPlan(malla, {}, ajustes(18), INICIO).terminos).toHaveLength(8);
  });
  it('lo que pasa del máximo por sí solo va aparte', () => {
    const m = mini(['AA0001', 12], ['AA0002', 3]);
    expect(armarPlan(m, {}, ajustes(6), INICIO).terminos.map((t) => t.creditos)).toEqual([12, 3]);
  });
  it('junta correquisitos mutuos y avisa lo imposible sin quedarse pegado', () => {
    expect(armarPlan(mini(['AA0001', 3, [], ['AA0002']], ['AA0002', 3, [], ['AA0001']]), {}, ajustes(), INICIO).terminos).toHaveLength(1);
    const imposible = armarPlan(mini(['AA0001', 3, [], ['AA0002']], ['AA0002', 3, ['AA0001']]), {}, ajustes(), INICIO);
    expect(imposible.sinLugar).toEqual(['AA0001', 'AA0002']);
  });
  it('posponer un curso corre lo que depende de él, y adelantarlo le da prioridad', () => {
    const tarde = armarPlan(malla, cursos, ajustes(18, { IC4700: '2027-2' }), INICIO);
    revisar(tarde, malla, cursos, 18);
    expect(lugar(tarde, 'IC4700')).toBe(1);
    expect(lugar(armarPlan(malla, cursos, ajustes(18, { IC4003: '2027-1' }), INICIO), 'IC4003')).toBe(0);
  });
  it('aguanta un semestre vacío y uno escogido demasiado lejos', () => {
    const m = mini(['AA0001', 3]);
    expect(armarPlan(m, {}, ajustes(18, { AA0001: '2028-1' }), INICIO).terminos.map((t) => t.cursos.length)).toEqual([0, 0, 1]);
    expect(armarPlan(m, {}, ajustes(18, { AA0001: '2099-2' }), INICIO).sinLugar).toEqual([]);
  });
  it('sin nada pendiente no hay semestres', () => {
    const todo = Object.fromEntries(malla.cursos.map((c) => [c.codigo, { estado: 'aprobado', nota: null }]));
    expect(armarPlan(malla, todo, ajustes(), INICIO)).toEqual({ terminos: [], sinLugar: [] });
  });
  it('dice cuánto atrasa perder un curso y desde cuándo se puede llevar', () => {
    const plan = armarPlan(malla, cursos, ajustes(), INICIO);
    expect(atraso(malla, cursos, ajustes(), INICIO, plan, 'IC5821')).toBe(1);
    expect(atraso(malla, cursos, ajustes(), INICIO, plan, 'SE1400')).toBe(0);
    const t = masTemprano(malla, cursos, INICIO);
    expect([t.get('IC4700'), t.get('IC5701'), t.get('IC4003')]).toEqual(['2027-1', '2027-2', '2027-1']);
  });
});

describe('planificador guardado', () => {
  const con = (planificador) => D.validarDatos({ ...D.datosVacios(malla), planificador }, malla);
  it('acepta lo válido y archivos anteriores', () => {
    expect(con({ maximo: 12, fijos: { IC4700: '2027-2' } }).datos.planificador).toEqual({ maximo: 12, fijos: { IC4700: '2027-2' } });
    expect(con(undefined).datos.planificador).toEqual({ maximo: 18, fijos: {} });
  });
  it.each([[{ maximo: 0, fijos: {} }], [{ maximo: 18 }], [{ maximo: 18, fijos: { XX1: '2027-1' } }], [{ maximo: 18, fijos: { IC4700: 'ya' } }], ['x'], [[]]])('rechaza %j', (p) => {
    expect(con(p).ok).toBe(false);
  });
  it('mueve y devuelve', () => {
    const d = D.fijarEnPlan(D.datosVacios(malla), 'IC4700', '2027-2');
    expect(d.planificador.fijos).toEqual({ IC4700: '2027-2' });
    expect(D.fijarEnPlan(d, 'IC4700', null).planificador.fijos).toEqual({});
  });
});

describe('mapa', () => {
  it('separar respeta el orden, los bordes y la distancia', () => {
    const p = separar([0.5, 0.5, 0.5, 0.98, 0.99], 0.2);
    expect(p[0]).toBeGreaterThanOrEqual(0);
    expect(p.at(-1)).toBeLessThanOrEqual(1);
    for (let i = 1; i < p.length; i += 1) expect(p[i] - p[i - 1]).toBeGreaterThan(0.199);
  });
  it('pone todas las estrellas adentro, sin encimar, y una línea por requisito', () => {
    const { estrellas, lineas } = trazarMapa(malla);
    expect(estrellas.size).toBe(malla.cursos.length);
    expect(lineas).toHaveLength(malla.cursos.reduce((s, c) => s + c.requisitos.length + c.correquisitos.length, 0));
    for (const { cursos: fila } of malla.bloques) {
      const p = fila.map((c) => estrellas.get(c.codigo).ancho).sort((a, b) => a - b);
      for (let i = 1; i < p.length; i += 1) expect(p[i] - p[i - 1]).toBeGreaterThan(0.12);
    }
    for (const e of estrellas.values()) for (const v of Object.values(e)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
});
