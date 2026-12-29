import { describe, expect, it } from 'vitest';
import { agenda, masExigente } from '../compartido/agenda.js';
import { crearDemo } from '../compartido/demo.js';
import { cuando, esFecha, fechaLarga, hoy, sumarDias } from '../compartido/fechas.js';
import { prepararMalla } from '../compartido/malla.js';
import { cargarMalla } from '../server/malla.js';

const malla = prepararMalla(cargarMalla());

describe('fechas', () => {
  it('solo acepta días reales', () => {
    expect(['2026-02-28', '2028-02-29'].every(esFecha)).toBe(true);
    expect(['2026-02-29', '2026-13-01', '1999-01-01', '26-1-1', '', null, 5].some(esFecha)).toBe(false);
  });
  it('usa el día local, aunque en UTC ya sea mañana', () => expect(hoy(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31'));
  it('dice cuándo', () => {
    expect(['2026-12-31', '2027-01-01', '2027-01-05', '2026-12-30', '2026-12-28'].map((f) => cuando('2026-12-31', f)))
      .toEqual(['Hoy', 'Mañana', 'En 5 días', 'Ayer', 'Hace 3 días']);
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(fechaLarga('2026-12-29')).toBe('Martes 29 de diciembre');
  });
});

describe('agenda', () => {
  const { cursos } = crearDemo('2026-03-10');
  it('ordena lo próximo y separa lo que ya pasó', () => {
    const a = agenda(malla, cursos, '2026-03-10');
    expect(a.proximas.slice(0, 3).map((e) => e.nombre)).toEqual(['Especificación', 'Segundo parcial', 'Tercer parcial']);
    expect(a.sinNota).toEqual([]);
    expect(agenda(malla, cursos, '2026-03-12').sinNota.map((e) => e.nombre)).toEqual(['Especificación']);
  });
  it('encuentra el curso más exigente', () => {
    expect(masExigente(malla, cursos).codigo).toBe('IC4301');
    expect(masExigente(malla, {})).toBeNull();
  });
});
