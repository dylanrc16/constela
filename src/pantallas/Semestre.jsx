import { useState } from 'react';
import { masExigente } from '../../compartido/agenda.js';
import { matricular } from '../../compartido/datos.js';
import { avisos, paraLlevarALaVez } from '../../compartido/malla.js';
import { calcularNotas, mostrar, mostrarCorto, redondearNota } from '../../compartido/notas.js';
import HojaCerrar from '../componentes/HojaCerrar.jsx';
import { describir } from '../componentes/situacion.js';
import { Barra, enLista, plural } from '../componentes/ui.jsx';

const corto = (calculo, meta) => {
  switch (calculo.situacion) {
    case 'posible': return <>Necesitás <b>{mostrarCorto(calculo.necesita)}</b></>;
    case 'asegurada': return <b>{mostrar(meta)} asegurado</b>;
    case 'imposible': return <>Máximo posible <b>{redondearNota(calculo.maxima)}</b></>;
    default: return <>Nota final <b>{calculo.final}</b></>;
  }
};

export default function Semestre({ malla, almacen, info, codigo }) {
  const { datos, cambiar } = almacen;
  // Se puede llegar directo a cerrar un curso desde la malla: #/semestre/CODIGO
  const [cerrando, setCerrando] = useState(codigo);
  const nombre = (c) => malla.porCodigo.get(c).nombre;
  const cursos = malla.cursos
    .filter((c) => info.estados.get(c.codigo) === 'cursando')
    .map((c) => {
      const { evaluaciones, meta } = datos.cursos[c.codigo];
      return { ...c, meta, calculo: calcularNotas(evaluaciones, meta) };
    });
  const disponibles = malla.cursos.filter((c) => info.estados.get(c.codigo) === 'disponible');
  const juntos = avisos(malla, datos.cursos).filter((a) => a.tipo === 'correquisito');
  const apretado = masExigente(malla, datos.cursos);

  const alCerrar = () => {
    setCerrando(null);
    if (codigo) window.history.replaceState(null, '', '#/semestre');
  };

  return (
    <>
      <div className="titulo">
        <h1>Mi semestre</h1>
        <p>
          {cursos.length === 0
            ? 'Todavía no matriculaste cursos.'
            : `${plural(info.matriculados, 'crédito', 'créditos')}. ${apretado ? `Ponele atención a ${apretado.nombre}.` : ''}`}
        </p>
      </div>

      {juntos.map((a) => (
        <div className="franja suelta" key={a.codigo}>
          <span>{nombre(a.codigo)} se lleva junto con {enLista(a.faltan.map(nombre))}.</span>
          <button type="button" className="enlace" onClick={() => cambiar((d) => a.faltan.reduce((x, f) => matricular(x, malla, f), d), `Matriculaste ${enLista(a.faltan.map(nombre))}.`)}>Matricular también</button>
        </div>
      ))}

      {cursos.length > 0 && (
        <ul className="tarjetas">
          {cursos.map((c) => (
            <li key={c.codigo} className={`tarjeta ${describir(c.calculo, c.meta).tono}`}>
              <h2><a href={`#/notas/${c.codigo}`}>{c.nombre}</a></h2>
              <Barra calculo={c.calculo} />
              <p className="tarjeta-cifras">
                <span>{mostrar(c.calculo.evaluado)} % evaluado</span>
                <span>{corto(c.calculo, c.meta)}</span>
              </p>
              <button type="button" className="enlace" aria-label={`Cerrar curso ${c.nombre}`} onClick={() => setCerrando(c.codigo)}>Cerrar curso</button>
            </li>
          ))}
        </ul>
      )}
      <details className="agregar" open={cursos.length === 0}>
        <summary>Matricular un curso</summary>
        {disponibles.length === 0 ? (
          <p className="tenue">No hay más cursos disponibles. Se abren al aprobar los que estás llevando.</p>
        ) : (
          <ul>
            {disponibles.map((c) => {
              const junto = paraLlevarALaVez(malla, datos.cursos, c.codigo);
              return (
                <li key={c.codigo}>
                  <span>{c.nombre}<small>{c.codigo}, {plural(c.creditos, 'crédito', 'créditos')}{junto.length > 0 && `. Junto con ${enLista(junto.map(nombre))}`}</small></span>
                  <button type="button" className="boton" aria-label={`Matricular ${c.nombre}`} onClick={() => cambiar((d) => matricular(d, malla, c.codigo), `Matriculaste ${enLista([c.codigo, ...junto].map(nombre))}.`)}>Matricular</button>
                </li>
              );
            })}
          </ul>
        )}
      </details>

      {cerrando && datos.cursos[cerrando]?.estado === 'cursando' && <HojaCerrar malla={malla} almacen={almacen} codigo={cerrando} alCerrar={alCerrar} />}
    </>
  );
}
