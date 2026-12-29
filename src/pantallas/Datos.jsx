import { useState } from 'react';
import { LIMITES, datosVacios, estaVacio, leerArchivo } from '../../compartido/datos.js';
import { hoy } from '../../compartido/fechas.js';
import { mostrar } from '../../compartido/notas.js';
import { CLAVE_RESPALDO } from '../almacen.js';
import { useInstalar } from '../instalar.js';
import { Hoja, plural } from '../componentes/ui.jsx';

function descargar(texto, nombre) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const leerRespaldo = () => {
  try { return localStorage.getItem(CLAVE_RESPALDO); } catch { return null; }
};

const contar = (d) => {
  const cursos = Object.values(d.cursos);
  const llevando = cursos.filter((c) => c.estado === 'cursando').length;
  return `${plural(cursos.length - llevando, 'curso ganado', 'cursos ganados')} y ${llevando} en curso`;
};

const fecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'UTC' });

export default function Datos({ malla, almacen }) {
  const { datos, enDemo, cambiar, verDemo, salirDemo } = almacen;
  const { instalada, instalar } = useInstalar();
  const [errores, setErrores] = useState([]);
  const [importados, setImportados] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [respaldo] = useState(leerRespaldo);

  const alElegir = async (e) => {
    const archivo = e.target.files[0];
    e.target.value = ''; // permite elegir el mismo archivo otra vez
    setErrores([]);
    if (!archivo) return;
    if (archivo.size > LIMITES.archivo) return setErrores(['El archivo pesa más de 1 MB.']);
    let r;
    try {
      r = leerArchivo(await archivo.text(), malla);
    } catch {
      r = { ok: false, errores: ['No se pudo leer el archivo.'] };
    }
    if (!r.ok) return setErrores(r.errores);
    setImportados(r.datos);
  };

  const historial = [...datos.historial].reverse();

  return (
    <>
      <div className="titulo">
        <h1>Mis datos</h1>
        <p>Todo queda en este navegador. No hay cuentas y nada se envía a un servidor.</p>
      </div>

      <div className="ajustes">
        {!instalada && (
          <section>
            <div>
              <h2>Instalar</h2>
              <p>{instalar ? 'Queda con su propio ícono y ventana, y abre sin internet.' : 'Desde el menú del navegador, con «Instalar» o «Agregar a inicio». Abre sin internet.'}</p>
            </div>
            {instalar && <button type="button" className="boton" onClick={instalar}>Instalar Constela</button>}
          </section>
        )}
        <section>
          <div>
            <h2>Exportar</h2>
            <p>Guardá una copia para respaldo o para pasarla a otro dispositivo. Trae tus notas: cuidá con quién la compartís.</p>
          </div>
          <button type="button" className="boton principal" disabled={estaVacio(datos)} onClick={() => descargar(JSON.stringify(datos, null, 2), `constela-${enDemo ? 'demo' : hoy()}.json`)}>Exportar mis datos</button>
        </section>
        <section>
          <div>
            <h2>Importar</h2>
            <p id="ayuda-importar">Un archivo .json exportado desde aquí, de hasta 1 MB. Reemplaza lo que tengás ahora.</p>
            {errores.length > 0 && (
              <div role="alert" className="errores">
                <p>No se importó nada:</p>
                <ul>{errores.slice(0, 5).map((e) => <li key={e}>{e}</li>)}{errores.length > 5 && <li>Y {errores.length - 5} más.</li>}</ul>
              </div>
            )}
          </div>
          <label className="boton">Elegir archivo<input type="file" accept=".json,application/json" className="solo-lector" aria-describedby="ayuda-importar" onChange={alElegir} /></label>
        </section>
        <section>
          <div>
            <h2>Demo</h2>
            <p>Un estudiante inventado de tercer semestre, para probar sin tocar tus datos.</p>
          </div>
          <button type="button" className="boton" onClick={enDemo ? salirDemo : verDemo}>{enDemo ? 'Salir de la demo' : 'Ver la demo'}</button>
        </section>
        {respaldo && !enDemo && (
          <section>
            <div>
              <h2>Copia dañada</h2>
              <p>Los datos que no se pudieron abrir, tal como estaban.</p>
            </div>
            <button type="button" className="boton" onClick={() => descargar(respaldo, 'constela-copia-danada.json')}>Descargar copia</button>
          </section>
        )}
        <section>
          <div>
            <h2>Borrar todo</h2>
            <p>Quita los cursos, las notas y el historial de este navegador.</p>
          </div>
          <button type="button" className="boton peligro" disabled={estaVacio(datos)} onClick={() => setBorrando(true)}>Borrar mis datos</button>
        </section>
      </div>

      <section className="historial">
        <h2>Cursos cerrados</h2>
        {historial.length === 0 ? <p className="tenue">Aquí quedan los cursos que cerrés, con su nota.</p> : (
          <ul>
            {historial.map((h, i) => (
              <li key={historial.length - i}>
                <span>{malla.porCodigo.get(h.codigo).nombre}<small>{h.codigo}, {fecha.format(new Date(h.fecha))}</small></span>
                <span>{h.resultado === 'aprobado' ? 'Aprobado' : 'Perdido'}{h.nota !== null && <b>{mostrar(h.nota)}</b>}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {importados && (
        <Hoja titulo="¿Reemplazar tus datos?" alCerrar={() => setImportados(null)}>
          <p>El archivo trae {contar(importados)}. Ahora tenés {contar(datos)}.</p>
          <div className="acciones">
            <button type="button" className="boton principal" onClick={() => { cambiar(() => importados, 'Datos importados.'); setImportados(null); }}>Reemplazar</button>
            <button type="button" className="boton" onClick={() => setImportados(null)}>Cancelar</button>
          </div>
        </Hoja>
      )}
      {borrando && (
        <Hoja titulo="¿Borrar todo?" alCerrar={() => setBorrando(false)}>
          <p>Se borran {contar(datos)}, con sus notas. Si querés conservarlos, exportalos antes.</p>
          <div className="acciones">
            <button
              type="button"
              className="boton peligro"
              onClick={() => {
                if (!enDemo) try { localStorage.removeItem(CLAVE_RESPALDO); } catch { /* sin acceso, no hay nada que borrar */ }
                cambiar(() => datosVacios(malla), 'Se borraron los datos.');
                setBorrando(false);
              }}
            >
              Borrar
            </button>
            <button type="button" className="boton" onClick={() => setBorrando(false)}>Cancelar</button>
          </div>
        </Hoja>
      )}
    </>
  );
}
