import { useId, useRef, useState } from 'react';
import { cambiarMeta, guardarEvaluacion, limpiarNombre, quitarEvaluacion, revisarEvaluacion } from '../../compartido/datos.js';
import { fechaCorta } from '../../compartido/fechas.js';
import { calcularNotas, leerNumero, mostrar } from '../../compartido/notas.js';
import { describir } from '../componentes/situacion.js';
import { Barra, Campo, CampoNumero, Icono } from '../componentes/ui.jsx';

export default function Notas({ malla, almacen, info, codigo }) {
  const cursos = malla.cursos.filter((c) => info.estados.get(c.codigo) === 'cursando');
  const actual = cursos.find((c) => c.codigo === codigo) ?? cursos[0];

  return (
    <>
      <div className="titulo">
        <h1>Notas</h1>
        {!actual && <p>Para poner notas, primero matriculá un curso.</p>}
      </div>
      {!actual && <a className="boton principal" href="#/semestre">Ir a mi semestre</a>}
      {actual && (
        <>
          <nav className="pestanas" aria-label="Cursos del semestre">
            {cursos.map((c) => (
              <a key={c.codigo} href={`#/notas/${c.codigo}`} aria-current={c === actual ? 'page' : undefined}>{c.nombre}</a>
            ))}
          </nav>
          <Curso key={actual.codigo} curso={actual} almacen={almacen} />
        </>
      )}
    </>
  );
}

function Curso({ curso, almacen }) {
  const { datos, cambiar } = almacen;
  const { evaluaciones, meta } = datos.cursos[curso.codigo];
  const calculo = calcularNotas(evaluaciones, meta);
  const { cifra, texto, tono } = describir(calculo, meta);
  const guardar = (e, aviso) => cambiar((d) => guardarEvaluacion(d, curso.codigo, e), aviso);

  return (
    <div className="notas">
      <section className={`necesita ${tono}`} aria-live="polite">
        <h2 className="solo-lector">{curso.nombre}</h2>
        <p className="cifra">{cifra}</p>
        <p>{texto}</p>
        <Barra calculo={calculo} />
        <p className="tenue">{mostrar(calculo.evaluado)} % evaluado, {mostrar(calculo.acumulado)} puntos ganados</p>
        <Meta meta={meta} alCambiar={(m) => cambiar((d) => cambiarMeta(d, curso.codigo, m))} />
      </section>

      <section className="evaluaciones">
        <h2>Evaluaciones</h2>
        <p className="fila encabezado" aria-hidden="true"><span>Evaluación</span><span>Vale</span><span>Nota</span></p>
        {evaluaciones.length > 0 && (
          <ul>
            {evaluaciones.map((e) => (
              <Fila
                key={e.id}
                evaluacion={e}
                todas={evaluaciones}
                alGuardar={guardar}
                alQuitar={() => cambiar((d) => quitarEvaluacion(d, curso.codigo, e.id), `Quitaste ${e.nombre}.`)}
              />
            ))}
          </ul>
        )}
        <p className="tenue">
          {evaluaciones.length === 0
            ? 'Copiá las evaluaciones del programa del curso. La nota puede quedar vacía.'
            : calculo.sinDefinir > 0
              ? `Falta definir ${mostrar(calculo.sinDefinir)} %. Ese porcentaje cuenta como pendiente.`
              : 'Las evaluaciones suman 100 %.'}
        </p>
        {calculo.sinDefinir > 0 && <Nueva todas={evaluaciones} alGuardar={guardar} />}
      </section>
    </div>
  );
}

const METAS = [70, 75, 80, 85, 90, 95, 100];

function Meta({ meta, alCambiar }) {
  const id = useId();
  const opciones = METAS.includes(meta) ? METAS : [meta, ...METAS].sort((a, b) => a - b);
  return (
    <p className="meta">
      <label htmlFor={id}>Mi meta</label>
      <select id={id} value={meta} onChange={(e) => alCambiar(Number(e.target.value))}>
        {opciones.map((m) => <option key={m} value={m}>{mostrar(m)}</option>)}
      </select>
    </p>
  );
}

const textoDe = (n) => (n === null ? '' : mostrar(n));
const borradorDe = (e) => ({ nombre: e.nombre, porcentaje: textoDe(e.porcentaje), nota: textoDe(e.nota) });

/** Convierte lo escrito y junta los errores. Un campo vacío de nota significa "sin evaluar". */
function interpretar(borrador, todas, { id = null, fecha = null } = {}) {
  const nota = borrador.nota.trim() ? leerNumero(borrador.nota) : null;
  const evaluacion = { id, nombre: borrador.nombre, porcentaje: leerNumero(borrador.porcentaje), nota, fecha };
  const errores = revisarEvaluacion(todas, evaluacion);
  if (borrador.nota.trim() && nota === null) errores.nota = 'Entre 0 y 100.';
  return { evaluacion, errores };
}

function Fila({ evaluacion, todas, alGuardar, alQuitar }) {
  const [borrador, setBorrador] = useState(() => borradorDe(evaluacion));
  const [errores, setErrores] = useState({});
  const [previa, setPrevia] = useState(evaluacion);
  if (previa !== evaluacion) {
    setPrevia(evaluacion);
    // Si el cambio vino de otro lado (deshacer, otra pestaña), se muestra. Si es lo que se está escribiendo, no se toca.
    const { evaluacion: escrita } = interpretar(borrador, todas, evaluacion);
    const igual = limpiarNombre(escrita.nombre) === evaluacion.nombre && escrita.porcentaje === evaluacion.porcentaje && escrita.nota === evaluacion.nota;
    if (!igual) { setBorrador(borradorDe(evaluacion)); setErrores({}); }
  }
  // Lo válido se guarda mientras se escribe; los errores se muestran al salir de la fila.
  const campo = (c) => ({
    value: borrador[c],
    error: errores[c],
    onChange: (e) => {
      const nuevo = { ...borrador, [c]: e.target.value };
      setBorrador(nuevo);
      const r = interpretar(nuevo, todas, evaluacion);
      if (Object.keys(r.errores).length) return;
      setErrores({});
      alGuardar(r.evaluacion);
    },
  });
  const revisar = () => setErrores(interpretar(borrador, todas, evaluacion).errores);
  const { nombre } = evaluacion;
  return (
    <li>
      <form
        className="fila"
        noValidate
        aria-label={nombre}
        onSubmit={(e) => { e.preventDefault(); revisar(); }}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && revisar()}
      >
        <div className="fila-nombre">
          <Campo oculta etiqueta="Evaluación" maxLength={60} {...campo('nombre')} />
          <Fecha evaluacion={evaluacion} alCambiar={(fecha) => alGuardar({ ...evaluacion, fecha })} />
        </div>
        <CampoNumero oculta etiqueta="Vale" sufijo="%" {...campo('porcentaje')} />
        <CampoNumero oculta etiqueta="Nota" placeholder="–" {...campo('nota')} />
        <button type="submit" hidden>Revisar</button>
        <button type="button" className="boton-icono" aria-label={`Quitar ${nombre}`} onClick={alQuitar}><Icono de="borrar" /></button>
      </form>
    </li>
  );
}

/** Se ve como texto y solo se vuelve campo al tocarla, para no llenar la pantalla de cajas. */
function Fecha({ evaluacion, alCambiar }) {
  const { fecha, nombre } = evaluacion;
  const [editando, setEditando] = useState(false);
  if (editando) {
    return (
      <input
        type="date"
        className="fecha"
        autoFocus
        aria-label={`Fecha de ${nombre}`}
        defaultValue={fecha ?? ''}
        min="2000-01-01"
        max="2099-12-31"
        onChange={(e) => { if (e.target.value || !e.target.validity.badInput) alCambiar(e.target.value || null); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); setEditando(false); } }}
        onBlur={() => setEditando(false)}
      />
    );
  }
  return (
    <button type="button" className="fecha" onClick={() => setEditando(true)}>
      {fecha ? fechaCorta(fecha) : 'Poner fecha'}<span className="solo-lector">, {nombre}</span>
    </button>
  );
}

const VACIA = { nombre: '', porcentaje: '', nota: '' };

function Nueva({ todas, alGuardar }) {
  const [borrador, setBorrador] = useState(VACIA);
  const [errores, setErrores] = useState({});
  const formulario = useRef(null);
  const campo = (c) => ({
    value: borrador[c],
    error: errores[c],
    onChange: (e) => { setBorrador({ ...borrador, [c]: e.target.value }); setErrores({ ...errores, [c]: undefined }); },
  });
  const agregar = (e) => {
    e.preventDefault();
    const r = interpretar(borrador, todas);
    setErrores(r.errores);
    if (Object.keys(r.errores).length) return;
    alGuardar(r.evaluacion);
    setBorrador(VACIA);
    formulario.current.querySelector('input').focus();
  };
  return (
    <form ref={formulario} className="fila nueva" noValidate onSubmit={agregar} aria-label="Nueva evaluación">
      <Campo oculta etiqueta="Nueva evaluación" placeholder="Agregar otra" maxLength={60} {...campo('nombre')} />
      <CampoNumero oculta etiqueta="Vale" sufijo="%" {...campo('porcentaje')} />
      <CampoNumero oculta etiqueta="Nota" placeholder="–" {...campo('nota')} />
      <button type="submit" className="boton">Agregar</button>
    </form>
  );
}
