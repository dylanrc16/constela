import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prepararMalla, resumen, revisarMalla } from '../compartido/malla.js';
import { useAlmacen } from './almacen.js';
import { Icono, enLista } from './componentes/ui.jsx';
import { estaInstalada, useVersionNueva } from './instalar.js';
import Carrera from './pantallas/Carrera.jsx';
import Inicio from './pantallas/Inicio.jsx';
import Datos from './pantallas/Datos.jsx';
import Notas from './pantallas/Notas.jsx';
import Semestre from './pantallas/Semestre.jsx';

const PANTALLAS = [
  { id: 'inicio', nombre: 'Inicio', Pantalla: Inicio },
  { id: 'carrera', nombre: 'Carrera', Pantalla: Carrera },
  { id: 'semestre', nombre: 'Semestre', Pantalla: Semestre },
  { id: 'notas', nombre: 'Notas', Pantalla: Notas },
  { id: 'datos', nombre: 'Datos', Pantalla: Datos },
];

function leerRuta() {
  const [id, codigo = null] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { id: PANTALLAS.some((p) => p.id === id) ? id : 'inicio', codigo };
}

function useRuta() {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  return ruta;
}

export default function App() {
  const [malla, setMalla] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    fetch('/malla.json', { signal: control.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((m) => {
        if (revisarMalla(m).length) throw new Error('Malla inválida');
        setMalla(prepararMalla(m));
      })
      .catch((e) => e.name !== 'AbortError' && setFallo(true));
    return () => control.abort();
  }, [intento]);

  if (malla) return <Contenido malla={malla} />;
  return (
    <main className="espera">
      {fallo ? (
        <div role="alert">
          <h1>No se pudo cargar la malla</h1>
          <p>Tus datos siguen guardados en este navegador. Revisá la conexión y probá de nuevo.</p>
          <button type="button" className="boton principal" onClick={() => { setFallo(false); setIntento((n) => n + 1); }}>Reintentar</button>
        </div>
      ) : (
        <p role="status">Cargando la malla…</p>
      )}
    </main>
  );
}

function Contenido({ malla }) {
  const almacen = useAlmacen(malla);
  const { datos, enDemo, problema, salirDemo } = almacen;
  const ruta = useRuta();
  const versionNueva = useVersionNueva();
  const info = useMemo(() => resumen(malla, datos.cursos), [malla, datos.cursos]);
  const actual = PANTALLAS.find((p) => p.id === ruta.id);
  const principal = useRef(null);
  const primera = useRef(true);

  useEffect(() => {
    // Instalada, la ventana ya pone el nombre de la app por su cuenta.
    document.title = estaInstalada() ? actual.nombre : `${actual.nombre} · Constela`;
    if (primera.current) { primera.current = false; return; }
    window.scrollTo(0, 0);
    principal.current?.focus({ preventScroll: true });
  }, [actual]);

  const { Pantalla } = actual;
  return (
    <>
      <a className="saltar" href="#contenido" onClick={(e) => { e.preventDefault(); principal.current?.focus(); }}>Ir al contenido</a>
      <header className="tope">
        <a className="marca" href="#/inicio"><img src="/icono.svg" alt="" width="28" height="28" />Constela</a>
        <span className="tope-plan">Plan {malla.plan}, {malla.carrera}</span>
        <nav aria-label="Principal">
          {PANTALLAS.map((p) => (
            <a key={p.id} href={`#/${p.id}`} aria-current={p.id === actual.id ? 'page' : undefined}><Icono de={p.id} />{p.nombre}</a>
          ))}
        </nav>
      </header>

      {versionNueva && (
        <div className="franja" role="status">
          <span>Hay una versión nueva de Constela</span>
          <button type="button" className="enlace" onClick={() => window.location.reload()}>Actualizar</button>
        </div>
      )}
      {enDemo && (
        <div className="franja" role="status">
          <span>Demo con datos inventados</span>
          <button type="button" className="enlace" aria-label="Salir de la demo" onClick={salirDemo}>Salir</button>
        </div>
      )}
      {!enDemo && problema === 'sin-guardar' && (
        <div className="franja alerta" role="alert">El navegador no deja guardar datos. Exportá los tuyos antes de cerrar esta pestaña.</div>
      )}
      {!enDemo && problema === 'danados' && (
        <div className="franja alerta" role="alert">
          <span>Los datos guardados estaban dañados y no se pudieron abrir. Hay una copia en</span> <a href="#/datos">Datos</a>.
        </div>
      )}

      <main id="contenido" ref={principal} tabIndex={-1}>
        <Pantalla key={enDemo ? 'demo' : 'propio'} malla={malla} almacen={almacen} info={info} codigo={ruta.codigo} />
      </main>

      <footer className="pie">
        <p>Proyecto estudiantil. No es una página oficial del Tecnológico de Costa Rica. Antes de matricular, confirmá los requisitos en el <a href={malla.fuente} target="_blank" rel="noreferrer">plan de estudios del TEC</a>.</p>
      </footer>
      <Aviso malla={malla} almacen={almacen} />
    </>
  );
}

function Aviso({ malla, almacen }) {
  const { mensaje, cerrarMensaje, deshacer } = almacen;
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    if (!mensaje || quieto) return undefined;
    const t = setTimeout(cerrarMensaje, 9000);
    return () => clearTimeout(t);
  }, [mensaje, quieto, cerrarMensaje]);
  const cerrar = useCallback(() => { setQuieto(false); cerrarMensaje(); }, [cerrarMensaje]);
  const abiertos = mensaje?.abiertos ?? [];
  const nombres = abiertos.slice(0, 4).map((c) => malla.porCodigo.get(c).nombre);
  if (abiertos.length > 4) nombres.push(`${abiertos.length - 4} más`);
  return (
    <div className="aviso-zona" role="status">
      {mensaje && (
        <div
          key={mensaje.id}
          className="aviso"
          onMouseEnter={() => setQuieto(true)}
          onMouseLeave={() => setQuieto(false)}
          onFocus={() => setQuieto(true)}
          onBlur={() => setQuieto(false)}
        >
          <p>
            {mensaje.texto}
            {nombres.length > 0 && <span>{abiertos.length === 1 ? 'Se abre' : 'Se abren'} {enLista(nombres)}.</span>}
          </p>
          <button type="button" className="enlace" onClick={() => { setQuieto(false); deshacer(); }}>Deshacer</button>
          <button type="button" className="boton-icono" onClick={cerrar} aria-label="Cerrar aviso"><Icono de="cerrar" /></button>
        </div>
      )}
    </div>
  );
}
