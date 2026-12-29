import { aprobarConRequisitos } from '../../compartido/datos.js';
import { nombreBloque } from './ui.jsx';

export default function Bienvenida({ malla, almacen }) {
  const terminar = (hasta) => {
    const cursos = malla.cursos.filter((c) => c.bloque <= hasta).map((c) => c.codigo);
    almacen.cambiar((d) => aprobarConRequisitos(d, malla, cursos), `${nombreBloque(hasta)} terminado.`);
  };
  return (
    <section className="bienvenida">
      <h2>¿Cuál fue el último semestre que terminaste?</h2>
      <div className="opciones">
        {malla.bloques.map((b) => (
          <button key={b.numero} type="button" className="boton" aria-label={nombreBloque(b.numero)} onClick={() => terminar(b.numero)}>{b.numero === 0 ? 'Ingreso' : b.numero}</button>
        ))}
      </div>
      <p className="tenue">Después tocás cada curso en Carrera para ajustarlo. También podés <button type="button" className="enlace" onClick={almacen.verDemo}>ver una demo</button>.</p>
    </section>
  );
}
