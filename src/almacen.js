// Guarda los datos en el navegador. Todo lo que se lee se valida igual que un archivo importado.
import { useCallback, useEffect, useState } from 'react';
import { calcularEstados } from '../compartido/malla.js';
import { datosVacios, leerArchivo } from '../compartido/datos.js';
import { crearDemo } from '../compartido/demo.js';
import { hoy } from '../compartido/fechas.js';

export const CLAVE = 'constela:datos';
export const CLAVE_RESPALDO = 'constela:datos-danados';

function leer(malla) {
  try {
    mudar();
    const texto = localStorage.getItem(CLAVE);
    if (texto === null) return { datos: datosVacios(malla), problema: null };
    const r = leerArchivo(texto, malla);
    if (r.ok) return { datos: r.datos, problema: null };
    localStorage.setItem(CLAVE_RESPALDO, texto);
    return { datos: datosVacios(malla), problema: 'danados' };
  } catch {
    return { datos: datosVacios(malla), problema: 'sin-guardar' };
  }
}

function escribir(datos) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
    return null;
  } catch {
    return 'sin-guardar';
  }
}

// La app se llamó Setenta por un rato: si quedaron datos con ese nombre, se pasan al nuevo.
const CLAVE_ANTERIOR = 'setenta:datos';
function mudar() {
  const anterior = localStorage.getItem(CLAVE_ANTERIOR);
  if (anterior === null) return;
  if (localStorage.getItem(CLAVE) === null) localStorage.setItem(CLAVE, anterior);
  localStorage.removeItem(CLAVE_ANTERIOR);
}

const disponibles = (malla, datos) =>
  new Set([...calcularEstados(malla, datos.cursos)].filter(([, e]) => e === 'disponible').map(([c]) => c));

export function useAlmacen(malla) {
  const [inicial] = useState(() => leer(malla));
  const [propios, setPropios] = useState(inicial.datos);
  const [problema, setProblema] = useState(inicial.problema);
  const [ficticios, setFicticios] = useState(null); // la demo vive solo en memoria
  const [mensaje, setMensaje] = useState(null);
  const [abiertos, setAbiertos] = useState([]); // cursos que se acaban de abrir

  const enDemo = ficticios !== null;
  const datos = ficticios ?? propios;

  const poner = useCallback(
    (nuevos) => {
      if (enDemo) return setFicticios(nuevos);
      setPropios(nuevos);
      const fallo = escribir(nuevos);
      setProblema((p) => fallo ?? (p === 'sin-guardar' ? null : p));
    },
    [enDemo],
  );

  // Si hay otra pestaña abierta, las dos muestran lo mismo.
  useEffect(() => {
    const alCambiar = (e) => {
      if (e.key !== CLAVE && e.key !== null) return;
      const r = e.newValue ? leerArchivo(e.newValue, malla) : { ok: true, datos: datosVacios(malla) };
      if (!r.ok) return;
      setPropios(r.datos);
      if (!enDemo) setMensaje(null); // deshacer ya no aplicaría sobre los datos nuevos
    };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, [malla, enDemo]);

  /** Aplica un cambio. Con texto, avisa y permite deshacer. */
  const cambiar = (cambio, texto = null) => {
    const nuevos = cambio(datos);
    if (nuevos === datos) return;
    const antes = disponibles(malla, datos);
    const nuevosAbiertos = [...disponibles(malla, nuevos)].filter((c) => !antes.has(c) && !datos.cursos[c]);
    poner(nuevos);
    setAbiertos(nuevosAbiertos);
    setMensaje(texto ? { id: Date.now(), texto, abiertos: nuevosAbiertos, anterior: datos } : null);
  };

  return {
    datos,
    enDemo,
    problema,
    mensaje,
    abiertos,
    cambiar,
    cerrarMensaje: useCallback(() => setMensaje(null), []),
    deshacer: () => {
      if (!mensaje?.anterior) return;
      poner(mensaje.anterior);
      setAbiertos([]);
      setMensaje(null);
    },
    verDemo: () => { setFicticios(crearDemo(hoy())); setMensaje(null); setAbiertos([]); },
    salirDemo: () => { setFicticios(null); setMensaje(null); setAbiertos([]); },
  };
}
