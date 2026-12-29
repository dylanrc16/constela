import { describe, expect, it } from 'vitest';
import { calcularNotas, leerNumero, minimoPara, redondearNota } from '../compartido/notas.js';

const e = (porcentaje, nota = null) => ({ porcentaje, nota });

describe('calcularNotas', () => {
  it.each([[67.5, 70], [67.4, 65], [67.49, 65], [65, 65], [62.5, 65], [97.5, 100], [100, 100], [2.4, 0], [0, 0]])('redondea %d a %d', (n, r) => expect(redondearNota(n)).toBe(r));
  it('sabe el mínimo para cada meta', () => expect([70, 85, 100, 82].map(minimoPara)).toEqual([67.5, 82.5, 97.5, 82.5]));
  it('sin evaluaciones, necesita el mínimo', () => {
    expect(calcularNotas([], 70)).toMatchObject({ evaluado: 0, sinDefinir: 100, restante: 100, necesita: 67.5, promedio: null, situacion: 'posible' });
  });
  it('calcula lo que falta', () => {
    const r = calcularNotas([e(30, 60), e(20, 80), e(50)], 70); // 18 + 16 = 34; faltan 33,5 en 50 %
    expect(r).toMatchObject({ evaluado: 50, acumulado: 34, necesita: 67, promedio: 68, maxima: 84, situacion: 'posible' });
  });
  it('cuenta como pendiente lo que no se ha definido', () => {
    expect(calcularNotas([e(40, 70)], 70)).toMatchObject({ restante: 60, sinDefinir: 60, necesita: 65.9 });
  });
  it('redondea hacia arriba, para que la nota sí alcance', () => {
    const r = calcularNotas([e(70, 65)], 70); // 45,5; faltan 22 en 30 % = 73,333…
    expect(r.necesita).toBe(73.4);
    expect(45.5 + 0.3 * r.necesita).toBeGreaterThanOrEqual(67.5);
  });
  it('reconoce asegurada, imposible y justo 100', () => {
    expect(calcularNotas([e(80, 90)], 70)).toMatchObject({ situacion: 'asegurada', necesita: 0 });
    expect(calcularNotas([e(50, 30)], 70)).toMatchObject({ situacion: 'imposible', maxima: 65, final: 15 });
    expect(calcularNotas([e(50, 35)], 70)).toMatchObject({ situacion: 'posible', necesita: 100 });
  });
  it('no marca como posible algo apenas imposible', () => {
    expect(calcularNotas([e(50, 34.99)], 70).situacion).toBe('imposible');
  });
  it('cierra al 100 %', () => {
    expect(calcularNotas([e(50, 65), e(50, 70)], 70)).toMatchObject({ situacion: 'lograda', necesita: null, acumulado: 67.5, final: 70 });
    expect(calcularNotas([e(100, 67.49)], 70)).toMatchObject({ situacion: 'no-lograda', final: 65 });
  });
  it('no arrastra errores de decimales', () => {
    const tercios = [e(33.33, 70), e(33.33, 70), e(33.34, 70)];
    expect(calcularNotas(tercios, 70)).toMatchObject({ evaluado: 100, acumulado: 70, situacion: 'lograda' });
    expect(calcularNotas(Array.from({ length: 10 }, () => e(0.1, 100))).evaluado).toBe(1);
  });
  it('no redondea hacia arriba una nota que no llegó', () => {
    expect(calcularNotas([e(99.99, 67.5), e(0.01, 30)], 70)).toMatchObject({ situacion: 'no-lograda', acumulado: 67.49, final: 65 });
  });
  it('un cero cuenta como evaluado', () => {
    expect(calcularNotas([e(10, 0)], 70)).toMatchObject({ evaluado: 10, acumulado: 0, promedio: 0 });
  });
});

describe('leerNumero', () => {
  it.each([['87,5', 87.5], ['87.5', 87.5], [' 100 ', 100], ['0', 0], ['070', 70]])('acepta %j', (t, n) => expect(leerNumero(t)).toBe(n));
  it.each(['', 'abc', '-5', '101', '1e2', '12,345', '1,2,3', '0x10', 'Infinity', null, undefined])('rechaza %j', (t) => expect(leerNumero(t)).toBeNull());
  it('respeta el mínimo', () => expect(leerNumero('0', { min: 1 })).toBeNull());
});
