import { useMemo, useState, useSyncExternalStore } from 'react';
import { cadena, estaGanado } from '../../compartido/malla.js';
import { trazarMapa } from '../../compartido/mapa.js';
import { NOMBRE_ESTADO, plural } from './ui.jsx';

const ancha = window.matchMedia('(min-width: 1100px)');
const seguir = (f) => { ancha.addEventListener('change', f); return () => ancha.removeEventListener('change', f); };

const FORMAS = {
  ganado: <path d="M12 0L15 9L24 12L15 15L12 24L9 15L0 12L9 9Z" />,
  cursando: <><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="9.5" className="aro" /></>,
  disponible: <circle cx="12" cy="12" r="7" className="aro" />,
  bloqueado: <circle cx="12" cy="12" r="4" />,
};
const CLAVES = [['ganado', 'Aprobado'], ['cursando', 'Cursando'], ['disponible', 'Disponible'], ['bloqueado', 'Bloqueado']];
const formaDe = (estado) => (estaGanado(estado) ? 'ganado' : estado);
const Forma = ({ de }) => <svg viewBox="0 0 24 24" aria-hidden="true">{FORMAS[de]}</svg>;

export default function Mapa({ malla, almacen, info, alAbrir }) {
  const { estrellas, lineas } = useMemo(() => trazarMapa(malla), [malla]);
  // En la compu el camino va de izquierda a derecha; en el celular, de arriba hacia abajo.
  const acostado = useSyncExternalStore(seguir, () => ancha.matches);
  const [elegida, setElegida] = useState(null);
  const [senalada, setSenalada] = useState(null);
  const foco = senalada ?? elegida;
  const camino = useMemo(() => (foco ? cadena(malla, foco) : null), [malla, foco]);
  const { estados } = info;

  // Se deja aire en los bordes para que ninguna estrella ni su nombre se corten.
  const punto = (codigo) => {
    const { largo, ancho } = estrellas.get(codigo);
    const a = 6 + ancho * 86;
    const l = 4 + largo * 95;
    return acostado ? { x: largo * 100, y: a } : { x: a, y: l };
  };
  const enCamino = (codigo) => codigo === foco || camino.antes.has(codigo) || camino.despues.has(codigo);
  /** Una línea es parte del camino si las dos puntas están del mismo lado. */
  const claseLinea = ({ de, a }) => {
    if (camino) {
      const antes = (c) => c === foco || camino.antes.has(c);
      const despues = (c) => c === foco || camino.despues.has(c);
      return (antes(de) && antes(a)) || (despues(de) && despues(a)) ? 'camino' : 'lejos';
    }
    if (estaGanado(estados.get(de)) && estaGanado(estados.get(a))) return 'encendida';
    return almacen.abiertos.includes(a) && estaGanado(estados.get(de)) ? 'encendida nueva' : '';
  };

  return (
    <div className="mapa-marco">
      <p className="tenue">Tocá una estrella para ver su camino. Las más grandes abren más cursos.</p>
      <ul className="mapa-claves">
        {CLAVES.map(([f, n]) => <li key={f} className={f}><Forma de={f} />{n}</li>)}
      </ul>
      <div className="mapa" role="group" aria-label="Mapa de la carrera">
        <svg className="mapa-lineas" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {lineas.map((l) => {
            const [p, q] = [punto(l.de), punto(l.a)];
            return <line key={l.de + l.a} className={`${claseLinea(l)}${l.junto ? ' junto' : ''}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
          })}
        </svg>
        {malla.cursos.map((c) => {
          const estado = estados.get(c.codigo);
          const { x, y } = punto(c.codigo);
          const clase = !camino ? '' : c.codigo === foco ? ' foco' : enCamino(c.codigo) ? ' cerca' : ' lejos';
          return (
            <button
              key={c.codigo}
              type="button"
              data-codigo={c.codigo}
              className={`estrella ${formaDe(estado)}${clase}${almacen.abiertos.includes(c.codigo) ? ' nueva' : ''}`}
              style={{ left: `${x}%`, top: `${y}%`, '--talla': `${14 + estrellas.get(c.codigo).peso * 14}px` }}
              aria-pressed={elegida === c.codigo}
              onClick={() => { setSenalada(null); setElegida(elegida === c.codigo ? null : c.codigo); }}
              onPointerMove={(e) => e.pointerType === 'mouse' && setSenalada(c.codigo)}
              onPointerLeave={() => setSenalada(null)}
            >
              <Forma de={formaDe(estado)} />
              <span className="estrella-nombre">{c.nombre}</span>
              <span className="solo-lector">, {NOMBRE_ESTADO[estado].toLowerCase()}</span>
            </button>
          );
        })}
      </div>
      <div className="mapa-panel" role="status">
        {elegida && <Ficha codigo={elegida} {...{ malla, estados, alAbrir }} />}
      </div>
    </div>
  );
}

function Ficha({ codigo, malla, estados, alAbrir }) {
  const { antes, despues } = cadena(malla, codigo);
  const faltan = [...antes].filter((c) => !estaGanado(estados.get(c))).length;
  const previos = antes.size === 0
    ? 'No pide nada antes.'
    : `Antes van ${plural(antes.size, 'curso', 'cursos')}${faltan ? `, ${faltan === 1 ? 'te falta 1' : `te faltan ${faltan}`}` : ' y ya los tenés'}.`;
  return (
    <div className="mapa-ficha">
      <div>
        <h2>{malla.porCodigo.get(codigo).nombre}</h2>
        <p>{NOMBRE_ESTADO[estados.get(codigo)]}. {previos} {despues.size === 0 ? 'No abre otros.' : `Lleva a ${plural(despues.size, 'curso', 'cursos')}.`}</p>
      </div>
      <button type="button" className="boton" onClick={() => alAbrir(codigo)}>Ver curso</button>
    </div>
  );
}

const ANCHO = 640;
const ALTO = 440;

/** La constelación en pequeño, para Inicio. Es un dibujo: al tocarla se abre el mapa completo. */
export function MiniMapa({ malla, almacen, info }) {
  const { estrellas, lineas } = useMemo(() => trazarMapa(malla), [malla]);
  const { estados, cuenta } = info;
  const ganado = (codigo) => estaGanado(estados.get(codigo));
  const punto = (codigo) => {
    const { largo, ancho } = estrellas.get(codigo);
    return { x: largo * ANCHO, y: 28 + ancho * (ALTO - 56) };
  };
  return (
    <a className="mini" href="#/carrera/mapa" aria-label={`Tu constelación: ${cuenta.aprobado + cuenta.eximido} de ${malla.cursos.length} cursos encendidos. Abrir el mapa`}>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} aria-hidden="true">
        <g className="mapa-lineas">
          {lineas.map(({ de, a, junto }) => {
            const [p, q] = [punto(de), punto(a)];
            const clase = ganado(de) && ganado(a) ? 'encendida' : '';
            return <line key={`${de}${a}${clase}`} className={`${clase}${clase && almacen.abiertos.length ? ' nueva' : ''}${junto ? ' junto' : ''}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
          })}
        </g>
        {malla.cursos.map((c) => {
          const { x, y } = punto(c.codigo);
          const forma = formaDe(estados.get(c.codigo));
          const talla = 12 + estrellas.get(c.codigo).peso * 14;
          return <svg key={c.codigo} className={`estrella-mini ${forma}`} x={x - talla / 2} y={y - talla / 2} width={talla} height={talla} viewBox="0 0 24 24">{FORMAS[forma]}</svg>;
        })}
      </svg>
    </a>
  );
}
