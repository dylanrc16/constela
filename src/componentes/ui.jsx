import { useId, useLayoutEffect, useRef } from 'react';

const TRAZOS = {
  aprobado: 'M3.5 8.500l3 3 6-7',
  eximido: 'M3.5 8.500l3 3 6-7',
  cursando: 'M8 4.500V8l2.5 2M8 1.800a6.2 6.2 0 1 0 0 12.400A6.2 6.2 0 0 0 8 1.8',
  disponible: 'M4 8h8M8.5 4.500L12 8l-3.5 3.5',
  bloqueado: 'M4 7.500h8v6H4zM5.5 7.500V5.200a2.5 2.5 0 0 1 5 0v2.3',
  inicio: 'M2.5 7.5L8 2.8l5.5 4.7v6h-4v-4h-3v4h-4z',
  carrera: 'M2 2.500h4v4H2zM10 2.500h4v4h-4zM10 9.500h4v4h-4zM6 4.500h4M8 4.500v7h2',
  semestre: 'M2.5 3.500h11v10h-11zM2.5 6.500h11M5.5 2v3M10.5 2v3',
  notas: 'M3 13.500h10M4.5 11V8M8 11V3M11.5 11V6',
  datos: 'M8 2v7.500M5 7l3 3 3-3M2.5 11v2.500h11V11',
  cerrar: 'M4 4l8 8M12 4l-8 8',
  borrar: 'M3 4.500h10M6 4.500V3h4v1.500M4.5 4.500l.5 9h6l.5-9',
};
export const Icono = ({ de }) => (
  <svg className="icono" viewBox="0 0 16 16" aria-hidden="true"><path d={TRAZOS[de]} /></svg>
);

export const NOMBRE_ESTADO = {
  aprobado: 'Aprobado',
  eximido: 'Eximido',
  cursando: 'Cursando',
  disponible: 'Disponible',
  bloqueado: 'Bloqueado',
};

export const nombreBloque = (n) => (n === 0 ? 'Ingreso' : `Semestre ${n}`);
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const enLista = (textos) => new Intl.ListFormat('es', { type: 'conjunction' }).format(textos);

/** Hoja modal: sube desde abajo en el celular y sale al costado en pantallas grandes. */
export function Hoja({ titulo, alCerrar, children }) {
  const ref = useRef(null);
  const id = useId();
  // useLayoutEffect: se cierra antes de salir de la página y el foco vuelve a donde estaba.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    // El clic en el fondo es un atajo; con teclado se cierra con Escape o el botón.
    <dialog
      ref={ref}
      className="hoja"
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); alCerrar(); }}
      onClose={() => ref.current?.open === false && alCerrar()}
      onClick={(e) => e.target === ref.current && alCerrar()}
    >
      <div className="hoja-cuerpo">
        <header className="hoja-cabeza">
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar"><Icono de="cerrar" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Campo({ etiqueta, error, ayuda, oculta = false, sufijo, ...props }) {
  const id = useId();
  const nota = error || ayuda;
  return (
    <div className="campo">
      <label htmlFor={id} className={oculta ? 'solo-lector' : undefined}>{etiqueta}</label>
      <span className="entrada">
        <input
          id={id}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={nota ? `${id}-nota` : undefined}
          {...props}
        />
        {sufijo && <span aria-hidden="true">{sufijo}</span>}
      </span>
      {nota && <small id={`${id}-nota`} className={error ? 'error' : undefined}>{nota}</small>}
    </div>
  );
}
export const CampoNumero = (props) => <Campo inputMode="decimal" maxLength={6} {...props} />;

/** Barra que se llena según el porcentaje evaluado. */
export function Barra({ calculo }) {
  const { evaluado } = calculo;
  return (
    <div className="barra" role="progressbar" aria-label="Porcentaje evaluado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(evaluado)}>
      <span style={{ transform: `scaleX(${evaluado / 100})` }} />
    </div>
  );
}
