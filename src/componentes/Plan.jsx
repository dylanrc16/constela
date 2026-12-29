import { useId, useMemo, useState } from 'react';
import { LIMITES, fijarEnPlan, planSugerido } from '../../compartido/datos.js';
import { hoy } from '../../compartido/fechas.js';
import { armarPlan, atraso, masTemprano, nombreTermino, proximoTermino, sumarTerminos } from '../../compartido/plan.js';
import { Hoja, enLista, plural } from './ui.jsx';

const { minimo, maximo } = LIMITES.creditos;
const MAXIMOS = Array.from({ length: (maximo - minimo) / 2 + 1 }, (_, i) => minimo + i * 2);

export function usePlan(malla, datos, info) {
  const inicio = proximoTermino(hoy(), info.cuenta.cursando > 0);
  const plan = useMemo(() => armarPlan(malla, datos.cursos, datos.planificador, inicio), [malla, datos.cursos, datos.planificador, inicio]);
  return { inicio, plan };
}

export default function Plan({ malla, almacen, info, alAbrir }) {
  const { datos, cambiar } = almacen;
  const { cursos, planificador } = datos;
  const { inicio, plan } = usePlan(malla, datos, info);
  const [moviendo, setMoviendo] = useState(null);
  const id = useId();
  const nombre = (c) => malla.porCodigo.get(c).nombre;
  const { terminos } = plan;
  const llevando = malla.cursos.filter((c) => cursos[c.codigo]?.estado === 'cursando');
  const movidos = terminos.flatMap((t) => t.cursos).filter((c) => planificador.fijos[c]);

  // Lo que se lleva ahora o, si no hay nada matriculado, lo primero del plan.
  const cuidado = useMemo(() => {
    const cerca = llevando.length ? llevando.map((c) => c.codigo) : terminos[0]?.cursos ?? [];
    return cerca.filter((c) => atraso(malla, cursos, planificador, inicio, plan, c) > 0);
    // llevando y terminos salen de cursos y plan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [malla, cursos, planificador, inicio, plan]);

  if (terminos.length === 0) {
    return <p className="plan-final">{llevando.length ? <>Con lo que estás llevando, <b>terminás la carrera</b>.</> : <b>Ya terminaste la carrera.</b>}</p>;
  }
  return (
    <div className="plan">
      <div className="plan-resumen">
        <p className="plan-final">Terminarías en el <b>{nombreTermino(terminos.at(-1).termino)}</b></p>
        <p className="tenue">{plural(terminos.length, 'semestre más', 'semestres más')}{llevando.length > 0 && ', si aprobás lo que estás llevando'}.</p>
        <p className="meta">
          <label htmlFor={id}>Créditos por semestre, máximo</label>
          <select id={id} value={planificador.maximo} onChange={(e) => cambiar((d) => ({ ...d, planificador: { ...d.planificador, maximo: Number(e.target.value) } }))}>
            {(MAXIMOS.includes(planificador.maximo) ? MAXIMOS : [planificador.maximo, ...MAXIMOS].sort((a, b) => a - b)).map((m) => <option key={m}>{m}</option>)}
          </select>
        </p>
        {cuidado.length > 0 && <p>Perder {cuidado.length === 1 ? '' : 'cualquiera de estos '}te atrasa la graduación: {enLista(cuidado.map(nombre))}.</p>}
      </div>

      <ol className="plan-semestres">
        {terminos.map((t) => (
          <li key={t.termino}>
            <header>
              <h2>{nombreTermino(t.termino)}</h2>
              <span className="tenue">{plural(t.creditos, 'crédito', 'créditos')}</span>
            </header>
            {t.cursos.length === 0 && <p className="tenue">Sin cursos, por los que moviste.</p>}
            <ul>
              {t.cursos.map((c) => (
                <li key={c}>
                  <button type="button" data-codigo={c} onClick={() => setMoviendo(c)}>
                    {nombre(c)}{planificador.fijos[c] && <small>Movido por vos</small>}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="tenue">
        Tocá un curso para moverlo.
        {movidos.length > 0 && <> <button type="button" className="enlace" onClick={() => cambiar(planSugerido, 'Volvió el plan sugerido.')}>Volver al plan sugerido</button>.</>}
        {' '}El cálculo supone que todos los cursos se abren cada semestre: confirmalo antes de matricular.
      </p>

      {moviendo && terminos.some((t) => t.cursos.includes(moviendo)) && (
        <HojaMover key={moviendo} codigo={moviendo} {...{ malla, datos, cambiar, inicio, plan }} alCerrar={() => setMoviendo(null)} alAbrir={() => { setMoviendo(null); alAbrir(moviendo); }} />
      )}
    </div>
  );
}

function HojaMover({ codigo, malla, datos, cambiar, inicio, plan, alCerrar, alAbrir }) {
  const id = useId();
  const { cursos, planificador } = datos;
  const actual = plan.terminos.find((t) => t.cursos.includes(codigo)).termino;
  const escogido = planificador.fijos[codigo];
  const opciones = [];
  const ultima = sumarTerminos(plan.terminos.at(-1).termino, 2);
  for (let t = masTemprano(malla, cursos, inicio).get(codigo); t <= ultima; t = sumarTerminos(t, 1)) opciones.push(t);
  const semestres = atraso(malla, cursos, planificador, inicio, plan, codigo);
  const c = malla.porCodigo.get(codigo);
  return (
    <Hoja titulo={c.nombre} alCerrar={alCerrar}>
      <p className="ficha"><span>{codigo}</span><span>{plural(c.creditos, 'crédito', 'créditos')}</span></p>
      <p className="meta">
        <label htmlFor={id}>Llevarlo en</label>
        <select id={id} value={actual} onChange={(e) => cambiar((d) => fijarEnPlan(d, codigo, e.target.value), `Moviste ${c.nombre}.`)}>
          {opciones.map((t) => <option key={t} value={t}>{nombreTermino(t)}</option>)}
        </select>
      </p>
      {escogido && escogido < actual && <p className="tenue">Lo querías en el {nombreTermino(escogido)}, pero no cabe por los créditos o por lo que pide antes.</p>}
      <p>{semestres === 0 ? 'Correrlo un semestre no atrasa la graduación.' : `Perderlo atrasa la graduación ${plural(semestres, 'semestre', 'semestres')}.`}</p>
      <div className="acciones">
        <button type="button" className="boton principal" onClick={alCerrar}>Listo</button>
        <button type="button" className="boton" onClick={alAbrir}>Ver curso</button>
        {escogido && <button type="button" className="boton" onClick={() => cambiar((d) => fijarEnPlan(d, codigo, null), `${c.nombre} volvió a su lugar sugerido.`)}>Quitar el cambio</button>}
      </div>
    </Hoja>
  );
}
