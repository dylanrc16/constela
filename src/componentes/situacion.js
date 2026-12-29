import { mostrar, mostrarCorto, redondearNota } from '../../compartido/notas.js';

/** La situación de un curso en palabras. */
export function describir(calculo, meta) {
  const m = mostrar(meta);
  const nota = calculo.acumulado === calculo.final ? 'Nota final.' : `Nota final: ${mostrar(calculo.acumulado)} se redondea a ${calculo.final}.`;
  switch (calculo.situacion) {
    case 'lograda': return { cifra: mostrar(calculo.final), texto: `${nota} Llegaste a ${m}.`, tono: 'bien' };
    case 'no-lograda': return { cifra: mostrar(calculo.final), texto: `${nota} No alcanzó para ${m}.`, tono: 'mal' };
    case 'asegurada': return { cifra: '0', texto: `Ya tenés asegurado el ${m}.`, tono: 'bien' };
    case 'imposible': return { cifra: 'No alcanza', texto: `Aun con 100 en lo que falta, quedás en ${redondearNota(calculo.maxima)}, no en ${m}.`, tono: 'mal' };
    default: return { cifra: mostrarCorto(calculo.necesita), texto: `Necesitás ese promedio en el ${mostrar(calculo.restante)} % que falta para quedar en ${m}, ya con redondeo.`, tono: calculo.necesita > 85 ? 'justo' : 'normal' };
  }
}
