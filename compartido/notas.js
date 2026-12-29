// Cálculo de notas. Se trabaja en centésimas enteras de porcentaje y de nota para no arrastrar decimales.

export const NOTA_MINIMA = 70;

const cent = (n) => Math.round(n * 100);

// El TEC redondea la nota final al múltiplo de 5 más cercano: 67,5 queda en 70 y 67,4 en 65.
export const PASO = 5;
export const redondearNota = (n) => Math.floor((cent(n) + 250) / 500) * PASO;
/** Lo mínimo que hay que sacar para que, redondeado, quede en la meta. */
export const minimoPara = (meta) => Math.ceil(meta / PASO) * PASO - PASO / 2;

/**
 * @param evaluaciones [{ porcentaje, nota: number | null }]
 * @param meta nota final deseada, ya redondeada (de 5 en 5)
 */
export function calcularNotas(evaluaciones, meta = NOTA_MINIMA) {
  let evaluado = 0; // centésimas de porcentaje
  let asignado = 0;
  let puntos = 0; // porcentaje × nota, ambos en centésimas
  for (const e of evaluaciones) {
    const p = cent(e.porcentaje);
    asignado += p;
    if (e.nota !== null) {
      evaluado += p;
      puntos += p * cent(e.nota);
    }
  }
  const restante = 10000 - evaluado;
  const falta = cent(minimoPara(meta)) * 10000 - puntos;
  let situacion;
  let necesita = null;
  if (restante <= 0) {
    situacion = falta <= 0 ? 'lograda' : 'no-lograda';
  } else if (falta <= 0) {
    situacion = 'asegurada';
    necesita = 0;
  } else {
    // Se redondea hacia arriba a una décima: con esa nota la meta sí se alcanza.
    necesita = Math.ceil(falta / restante / 10) / 10;
    situacion = falta > restante * 10000 ? 'imposible' : 'posible';
  }
  return {
    evaluado: evaluado / 100,
    asignado: asignado / 100,
    sinDefinir: (10000 - asignado) / 100,
    restante: restante / 100,
    acumulado: Math.floor(puntos / 1e4) / 100, // puntos de la nota final; hacia abajo: 67,496 no es 67,5
    promedio: evaluado ? puntos / evaluado / 100 : null, // rendimiento en lo ya evaluado
    maxima: Math.floor((puntos + restante * 10000) / 1e4) / 100,
    necesita,
    final: redondearNota(Math.floor(puntos / 1e4) / 100), // la que queda en el expediente si todo está evaluado
    situacion,
  };
}

/** Lee un número escrito por una persona: acepta coma o punto decimal. Devuelve null si no es válido. */
export function leerNumero(texto, { min = 0, max = 100 } = {}) {
  const limpio = String(texto ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(limpio)) return null;
  const n = Number(limpio);
  return n >= min && n <= max ? n : null;
}

const formato = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 });
const formatoCorto = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 1 });
export const mostrar = (n) => formato.format(n);
export const mostrarCorto = (n) => formatoCorto.format(n);
