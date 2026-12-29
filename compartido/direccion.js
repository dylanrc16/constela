/** La dirección donde se publica la app, sin barra al final. Solo https y sin ruta; vacía es la de la compu. */
export function direccionPublica(texto) {
  if (!texto) return 'http://localhost:3000';
  const url = URL.canParse(texto) ? new URL(texto) : null;
  if (url?.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username) {
    throw new Error(`URL_PUBLICA debe ser como https://ejemplo.com, y es: ${texto}`);
  }
  return url.origin;
}
