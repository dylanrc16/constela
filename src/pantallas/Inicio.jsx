import { useEffect, useState } from 'react';
import { agenda, masExigente } from '../../compartido/agenda.js';
import { cuando, fechaCorta, fechaLarga, hoy } from '../../compartido/fechas.js';
import { matricular } from '../../compartido/datos.js';
import { mostrar, mostrarCorto } from '../../compartido/notas.js';
import { nombreTermino } from '../../compartido/plan.js';
import Bienvenida from '../componentes/Bienvenida.jsx';
import { MiniMapa } from '../componentes/Mapa.jsx';
import { usePlan } from '../componentes/Plan.jsx';
import { plural } from '../componentes/ui.jsx';

/** El día de hoy. Se actualiza solo, porque la app puede quedar abierta toda la noche. */
function useHoy() {
  const [dia, setDia] = useState(() => hoy());
  useEffect(() => {
    const revisar = () => setDia(hoy());
    const t = setInterval(revisar, 60000);
    document.addEventListener('visibilitychange', revisar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', revisar); };
  }, []);
  return dia;
}

function Lista({ evaluaciones, dia }) {
  return (
    <ul className="agenda">
      {evaluaciones.map((e) => (
        <li key={e.id + e.codigo}>
          <a href={`#/notas/${e.codigo}`}>
            <span>{e.nombre}<small>{e.curso}, vale {mostrar(e.porcentaje)} %</small></span>
            <span className="agenda-dia">{cuando(dia, e.fecha)}<small>{fechaCorta(e.fecha)}</small></span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Sin nada matriculado, lo útil es ver qué toca después según el plan. */
function Siguiente({ semestre, malla, almacen }) {
  const { termino, cursos, creditos } = semestre;
  if (cursos.length === 0) return <a className="boton principal" href="#/semestre">Matricular cursos</a>;
  const alMatricular = () => almacen.cambiar(
    (d) => cursos.reduce((x, c) => matricular(x, malla, c, termino), d),
    `Matriculaste ${plural(cursos.length, 'curso', 'cursos')}.`,
  );
  return (
    <section>
      <h2>Para el {nombreTermino(termino)}</h2>
      <p className="tenue">{plural(creditos, 'crédito', 'créditos')}, según tu <a href="#/carrera/plan">plan</a>.</p>
      <ul className="agenda siguiente">{cursos.map((c) => <li key={c}>{malla.porCodigo.get(c).nombre}<small>{plural(malla.porCodigo.get(c).creditos, 'crédito', 'créditos')}</small></li>)}</ul>
      <div className="opciones">
        <button type="button" className="boton principal" onClick={alMatricular}>{cursos.length === 1 ? 'Matricular este curso' : `Matricular estos ${cursos.length}`}</button>
        <a className="boton" href="#/semestre">Escoger otros</a>
      </div>
      <p className="tenue">Solo los marca en Constela: la matrícula oficial se hace con el TEC.</p>
    </section>
  );
}

export default function Inicio({ malla, almacen, info }) {
  const dia = useHoy();
  const { cursos } = almacen.datos;
  const { proximas, sinNota } = agenda(malla, cursos, dia);
  const exigente = masExigente(malla, cursos);
  const { plan } = usePlan(malla, almacen.datos);
  const vacio = Object.keys(cursos).length === 0;

  return (
    <div className="inicio">
      <div className="titulo">
        <h1>{fechaLarga(dia)}</h1>
        {!vacio && <p>{info.cuenta.cursando === 0 ? 'No estás llevando cursos ahora.' : `Estás llevando ${info.cuenta.cursando} ${info.cuenta.cursando === 1 ? 'curso' : 'cursos'}.`}</p>}
      </div>

      {vacio && <Bienvenida malla={malla} almacen={almacen} />}
      {!vacio && info.cuenta.cursando === 0 && plan.terminos.length > 0 && <Siguiente semestre={plan.terminos[0]} {...{ malla, almacen }} />}

      {info.cuenta.cursando > 0 && (
        <section>
          <h2>Lo próximo</h2>
          {proximas.length > 0
            ? <Lista evaluaciones={proximas.slice(0, 4)} dia={dia} />
            : <p className="tenue">No hay evaluaciones con fecha. Se ponen en <a href="#/notas">Notas</a>.</p>}
          {proximas.length > 4 && <p className="tenue">Y {proximas.length - 4} más adelante.</p>}
        </section>
      )}
      <MiniMapa malla={malla} almacen={almacen} info={info} />
      {sinNota.length > 0 && (
        <section>
          <h2>Falta poner la nota</h2>
          <Lista evaluaciones={sinNota.slice(0, 4)} dia={dia} />
        </section>
      )}
      {exigente && (
        <section>
          <h2>Ponele atención</h2>
          <p>
            <a href={`#/notas/${exigente.codigo}`}>{exigente.nombre}</a>: necesitás {mostrarCorto(exigente.calculo.necesita)} en lo que falta para quedar en {mostrar(exigente.meta)}.
          </p>
        </section>
      )}
      {!vacio && (
        <section>
          <h2>Tu carrera</h2>
          <p>{info.ganados} de {info.total} créditos.{plan.terminos.length > 0 && <> Terminarías en el <a href="#/carrera/plan">{nombreTermino(plan.terminos.at(-1).termino)}</a>.</>}</p>
          <div className="avance" aria-hidden="true"><span style={{ transform: `scaleX(${info.ganados / info.total})` }} /></div>
        </section>
      )}
    </div>
  );
}
