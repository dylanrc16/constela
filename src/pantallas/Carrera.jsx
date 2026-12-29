import { useMemo, useState } from 'react';
import { avisos, cadena } from '../../compartido/malla.js';
import Bienvenida from '../componentes/Bienvenida.jsx';
import HojaCurso from '../componentes/HojaCurso.jsx';
import Mapa from '../componentes/Mapa.jsx';
import Plan from '../componentes/Plan.jsx';
import { Icono, NOMBRE_ESTADO, enLista, nombreBloque, plural } from '../componentes/ui.jsx';

const FILTROS = [
  { id: 'aprobado', nombre: 'Aprobados', estados: ['aprobado', 'eximido'] },
  { id: 'cursando', nombre: 'Cursando', estados: ['cursando'] },
  { id: 'disponible', nombre: 'Disponibles', estados: ['disponible'] },
  { id: 'bloqueado', nombre: 'Bloqueados', estados: ['bloqueado'] },
];

const VISTAS = [
  { id: null, nombre: 'Malla', Vista: Malla },
  { id: 'mapa', nombre: 'Mapa', Vista: Mapa },
  { id: 'plan', nombre: 'Plan', Vista: Plan },
];

/** Carrera tiene tres vistas: #/carrera, #/carrera/mapa y #/carrera/plan. */
export default function Carrera({ malla, almacen, info, codigo: vista }) {
  const [elegido, setElegido] = useState(null);
  const actual = VISTAS.find((v) => v.id === vista) ?? VISTAS[0];
  const { Vista } = actual;
  const vacia = info.cuenta.aprobado + info.cuenta.eximido === 0;
  return (
    <>
      <div className="titulo">
        <h1>Mi carrera</h1>
        <p>{info.ganados} de {info.total} créditos</p>
        <div className="avance" aria-hidden="true"><span style={{ transform: `scaleX(${info.ganados / info.total})` }} /></div>
      </div>

      {vacia && !almacen.enDemo && <Bienvenida malla={malla} almacen={almacen} />}

      <nav className="pestanas vistas" aria-label="Vistas de la carrera">
        {VISTAS.map((v) => <a key={v.nombre} href={`#/carrera${v.id ? `/${v.id}` : ''}`} aria-current={v === actual ? 'page' : undefined}>{v.nombre}</a>)}
      </nav>
      <Vista malla={malla} almacen={almacen} info={info} alAbrir={setElegido} />

      {elegido && <HojaCurso key={elegido} malla={malla} almacen={almacen} info={info} codigo={elegido} alElegir={setElegido} alCerrar={() => setElegido(null)} />}
    </>
  );
}

function Malla({ malla, almacen, info, alAbrir }) {
  const { datos, abiertos } = almacen;
  const [senalado, setSenalado] = useState(null);
  const [filtro, setFiltro] = useState(null);
  const relacion = useMemo(() => (senalado ? cadena(malla, senalado) : null), [malla, senalado]);
  const pendientes = useMemo(() => avisos(malla, datos.cursos), [malla, datos.cursos]);
  const visibles = FILTROS.find((f) => f.id === filtro)?.estados;
  const { cuenta, estados } = info;
  const [desplegados, setDesplegados] = useState([]);

  const claseRelacion = (codigo) => {
    if (!relacion || codigo === senalado) return '';
    if (relacion.antes.has(codigo)) return ' antes';
    if (relacion.despues.has(codigo)) return ' despues';
    return ' aparte';
  };

  return (
    <>
      {pendientes.length > 0 && (
        <details className="revisar">
          <summary>{plural(pendientes.length, 'cosa por revisar', 'cosas por revisar')}</summary>
          <ul>
            {pendientes.map((a) => (
              <li key={a.codigo + a.tipo}>
                <button type="button" className="enlace" onClick={() => alAbrir(a.codigo)}>{malla.porCodigo.get(a.codigo).nombre}</button>
                {a.tipo === 'correquisito' ? ' se lleva junto con ' : a.estado === 'aprobado' ? ' está aprobado, pero no ' : ' pide haber aprobado '}
                {enLista(a.faltan.map((f) => malla.porCodigo.get(f).nombre))}.
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="filtros" role="group" aria-label="Filtrar cursos por estado">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className="filtro" aria-pressed={filtro === f.id} onClick={() => setFiltro(filtro === f.id ? null : f.id)}>
            <span className={`punto ${f.id}`} />{f.nombre} <b>{f.estados.reduce((s, e) => s + cuenta[e], 0)}</b>
          </button>
        ))}
      </div>

      <div className="malla">
        {malla.bloques.map((b) => {
          const cursos = visibles ? b.cursos.filter((c) => visibles.includes(estados.get(c.codigo))) : b.cursos;
          const completo = b.cursos.every((c) => ['aprobado', 'eximido'].includes(estados.get(c.codigo)));
          // En pantallas angostas, un semestre terminado se muestra en una sola línea.
          const plegado = completo && !visibles && !desplegados.includes(b.numero);
          const nombre = nombreBloque(b.numero);
          return (
            <section key={b.numero} className={`bloque${cursos.length ? '' : ' sin-cursos'}${plegado ? ' plegado' : ''}`} aria-labelledby={`bloque-${b.numero}`}>
              <header>
                <h2 id={`bloque-${b.numero}`}>{nombre}</h2>
                {completo && !visibles && (
                  <button
                    type="button"
                    className="enlace"
                    aria-expanded={!plegado}
                    onClick={() => setDesplegados((d) => (plegado ? [...d, b.numero] : d.filter((n) => n !== b.numero)))}
                  >
                    {plegado ? 'Completo' : 'Ocultar'}<span className="solo-lector">: cursos de {nombre}</span>
                  </button>
                )}
              </header>
              <ul>
                {cursos.map((c) => {
                  const estado = estados.get(c.codigo);
                  const nuevo = abiertos.includes(c.codigo);
                  return (
                    <li key={c.codigo}>
                      <button
                        type="button"
                        data-codigo={c.codigo}
                        className={`curso ${estado}${nuevo ? ' nuevo' : ''}${claseRelacion(c.codigo)}`}
                        onClick={() => { setSenalado(null); alAbrir(c.codigo); }}
                        onPointerMove={(e) => e.pointerType === 'mouse' && setSenalado(c.codigo)}
                        onPointerLeave={() => setSenalado(null)}
                      >
                        <span className="curso-nombre">{c.nombre}</span>
                        <span className="curso-pie">
                          <span>{nuevo ? 'Se abrió' : c.codigo}</span>
                          <span className="solo-lector">{NOMBRE_ESTADO[estado]}</span>
                          {(estado === 'aprobado' || estado === 'eximido') && <Icono de={estado} />}
                          {estado === 'bloqueado' && <Icono de="bloqueado" />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {visibles && visibles.every((e) => cuenta[e] === 0) && <p className="vacio">No hay cursos en este estado.</p>}
    </>
  );
}
