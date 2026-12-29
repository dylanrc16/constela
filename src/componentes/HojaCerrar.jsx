import { useState } from 'react';
import { cerrar } from '../../compartido/datos.js';
import { NOTA_MINIMA, calcularNotas, leerNumero, mostrar, redondearNota } from '../../compartido/notas.js';
import { CampoNumero, Hoja } from './ui.jsx';

export default function HojaCerrar({ malla, almacen, codigo, alCerrar }) {
  const { datos, cambiar } = almacen;
  const curso = datos.cursos[codigo];
  const { nombre } = malla.porCodigo.get(codigo);
  const calculo = calcularNotas(curso.evaluaciones, NOTA_MINIMA);
  const completa = calculo.restante === 0;
  const [texto, setTexto] = useState(completa ? mostrar(calculo.final) : '');
  const [error, setError] = useState(null);
  const escrita = leerNumero(texto);
  const nota = escrita === null ? null : redondearNota(escrita);
  const pasa = nota === null ? null : nota >= NOTA_MINIMA;

  const terminar = (resultado) => {
    if (texto.trim() && nota === null) return setError('Escribí una nota entre 0 y 100, o dejala vacía.');
    cambiar((d) => cerrar(d, codigo, resultado, nota), resultado === 'aprobado' ? `Aprobaste ${nombre}.` : `${nombre} quedó pendiente otra vez.`);
    alCerrar();
  };

  return (
    <Hoja titulo={`Cerrar ${nombre}`} alCerrar={alCerrar}>
      <p>
        {completa
          ? `Según tus evaluaciones, la nota es ${mostrar(calculo.acumulado)}${calculo.final === calculo.acumulado ? '' : `, que se redondea a ${calculo.final}`}.`
          : `Falta evaluar ${mostrar(calculo.restante)} %. Llevás ${mostrar(calculo.acumulado)} puntos.`}
      </p>
      <CampoNumero etiqueta="Nota final (opcional)" value={texto} error={error} onChange={(e) => { setTexto(e.target.value); setError(null); }} />
      {pasa !== null && <p className="tenue">{nota !== escrita && `${mostrar(escrita)} se redondea a ${nota}. `}{pasa ? `Con ${nota} se aprueba.` : `${nota} está por debajo de ${NOTA_MINIMA}. Si lo aprobaste con reposición, marcalo aprobado.`}</p>}
      <div className="acciones">
        <button type="button" className={`boton${pasa === false ? '' : ' principal'}`} onClick={() => terminar('aprobado')}>Lo aprobé</button>
        <button type="button" className={`boton${pasa === false ? ' principal' : ''}`} onClick={() => terminar('perdido')}>Lo perdí</button>
      </div>
      <p className="tenue">La malla se actualiza y las evaluaciones quedan en tu historial.</p>
    </Hoja>
  );
}
