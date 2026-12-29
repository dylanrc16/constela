// Fechas como texto AAAA-MM-DD, sin horas ni zonas: una entrega es un día, no un instante.
const DIA = 86400000;

export const hoy = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Acepta solo días que existen: 2026-02-30 no pasa. */
export function esFecha(texto) {
  if (typeof texto !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(texto)) return false;
  const t = Date.parse(`${texto}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === texto;
}

export const sumarDias = (fecha, dias) => new Date(Date.parse(fecha) + dias * DIA).toISOString().slice(0, 10);
export const diasEntre = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);

const corta = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const larga = new Intl.DateTimeFormat('es-CR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const fechaCorta = (f) => corta.format(new Date(f));
export const fechaLarga = (f) => {
  const t = larga.format(new Date(f)).replace(',', '');
  return t[0].toUpperCase() + t.slice(1);
};

export function cuando(desde, hasta) {
  const d = diasEntre(desde, hasta);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  return d > 0 ? `En ${d} días` : `Hace ${-d} días`;
}
