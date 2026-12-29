import { describe, expect, it } from 'vitest';
import { avisos, cadena, calcularEstados, faltantes, paraLlevarALaVez, prepararMalla, resumen, revisarMalla } from '../compartido/malla.js';
import { cargarMalla } from '../server/malla.js';

const malla = prepararMalla(cargarMalla());
const ap = (...codigos) => Object.fromEntries(codigos.map((c) => [c, { estado: 'aprobado' }]));
const estado = (cursos, c) => calcularEstados(malla, cursos).get(c);
const curso = (codigo, requisitos = [], correquisitos = []) => ({ codigo, nombre: codigo, creditos: 1, horas: 1, bloque: 1, requisitos, correquisitos });

describe('malla 412', () => {
  it('es válida y está completa', () => {
    expect(revisarMalla(cargarMalla())).toEqual([]);
    expect(malla.cursos).toHaveLength(45);
    expect(malla.bloques.map((b) => b.numero)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(malla.creditos).toBe(137);
  });
  it('se puede terminar matriculando siempre lo disponible', () => {
    const cursos = {};
    let vueltas = 0;
    while (Object.keys(cursos).length < 45 && vueltas++ < 20) {
      for (const [c, e] of calcularEstados(malla, cursos)) if (e === 'disponible') cursos[c] = { estado: 'aprobado' };
    }
    expect(Object.keys(cursos)).toHaveLength(45);
    expect(vueltas).toBeLessThanOrEqual(9);
  });
  it('detecta mallas malas', () => {
    expect(revisarMalla(null)).toHaveLength(1);
    expect(revisarMalla({ cursos: [curso('IC0001', ['IC9999'])] })[0]).toMatch('no existe');
    expect(revisarMalla({ cursos: [curso('IC0001', ['IC0002']), curso('IC0002', ['IC0001'])] })[0]).toMatch('Ciclo');
    expect(revisarMalla({ cursos: [curso('IC0001'), curso('IC0001')] })[0]).toMatch('repetido');
    expect(revisarMalla({ cursos: [curso('x')] })[0]).toMatch('inválido');
  });
});

describe('estados', () => {
  it('abre los cursos al aprobar sus requisitos', () => {
    expect(estado({}, 'IC2101')).toBe('bloqueado');
    expect(estado(ap('IC1802'), 'IC2101')).toBe('bloqueado');
    expect(estado(ap('IC1802', 'IC1803'), 'IC2101')).toBe('disponible');
  });
  it('un requisito que solo se está cursando no alcanza', () => {
    expect(estado({ ...ap('IC1802'), IC1803: { estado: 'cursando' } }, 'IC2101')).toBe('bloqueado');
  });
  it('eximido cuenta como aprobado', () => {
    expect(estado({ MA0101: { estado: 'eximido' }, ...ap('MA1403') }, 'MA1102')).toBe('disponible');
  });
  it('encadena correquisitos: IC5821 → IC4301 → MA1103', () => {
    const base = ap('IC2001');
    expect(estado(base, 'IC5821')).toBe('bloqueado'); // MA1103 pide MA1102
    const listo = { ...base, ...ap('MA1102') };
    for (const c of ['MA1103', 'IC4301', 'IC5821']) expect(estado(listo, c)).toBe('disponible');
    expect(estado(ap('MA1102'), 'IC5821')).toBe('bloqueado'); // falta IC2001 para IC4301
    expect(estado({ ...base, MA1103: { estado: 'cursando' } }, 'IC5821')).toBe('disponible');
    expect(estado({ IC4301: { estado: 'cursando' } }, 'IC5821')).toBe('disponible');
    expect(estado(ap('IC4301'), 'IC5821')).toBe('disponible');
  });
  it('acepta correquisitos mutuos', () => {
    const m = prepararMalla({ cursos: [curso('IC0001', [], ['IC0002']), curso('IC0002', [], ['IC0001']), curso('IC0003', ['IC0001']), curso('IC0004', [], ['IC0003'])] });
    expect([...calcularEstados(m, {}).values()]).toEqual(['disponible', 'disponible', 'bloqueado', 'bloqueado']);
  });
});

describe('consultas', () => {
  it('dice qué se matricula a la vez y qué falta', () => {
    const cursos = ap('IC2001', 'MA1102');
    expect(paraLlevarALaVez(malla, cursos, 'IC5821').sort()).toEqual(['IC4301', 'MA1103']);
    expect(paraLlevarALaVez(malla, { ...cursos, MA1103: { estado: 'cursando' } }, 'IC5821')).toEqual(['IC4301']);
    expect(faltantes(malla, ap('IC1802'), 'IC2101')).toEqual(['IC1803']);
  });
  it('arma la cadena de un curso', () => {
    const { antes, despues } = cadena(malla, 'IC2101');
    expect([...antes].sort()).toEqual(['IC1802', 'IC1803']);
    expect(despues.has('IC8842')).toBe(true);
  });
  it('avisa lo que no calza', () => {
    const a = avisos(malla, { IC2101: { estado: 'aprobado' }, IC2001: { estado: 'cursando' }, IC5821: { estado: 'cursando' }, MA1102: { estado: 'eximido' } });
    expect(a).toEqual([
      { codigo: 'IC2101', estado: 'aprobado', tipo: 'requisito', faltan: ['IC1802', 'IC1803'] },
      { codigo: 'IC5821', estado: 'cursando', tipo: 'correquisito', faltan: ['IC4301'] },
    ]);
  });
  it('suma créditos', () => {
    const r = resumen(malla, { ...ap('IC1802'), MA0101: { estado: 'eximido' }, MA1403: { estado: 'cursando' } });
    expect([r.ganados, r.matriculados, r.total]).toEqual([5, 4, 137]);
    expect(Object.values(r.cuenta).reduce((a, b) => a + b)).toBe(45);
  });
});
