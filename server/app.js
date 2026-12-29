// Servidor para usar la app en la compu y para las pruebas. En internet la entrega Azure Static Web Apps.
// Los dos sacan los encabezados de staticwebapp.config.json, así lo que se prueba es lo que se publica.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const { globalHeaders, routes } = JSON.parse(readFileSync(new URL('../staticwebapp.config.json', import.meta.url), 'utf8'));

export function crearApp({ dist = DIST } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set(globalHeaders);
    // Solo entrega archivos: nunca recibe datos del usuario.
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(405).set('Allow', 'GET, HEAD').json({ error: 'Método no permitido' });
    }
    next();
  });
  app.use(compression());
  app.get('/api/salud', (_req, res) => res.set('Cache-Control', 'no-store').json({ ok: true }));

  for (const { route, headers } of routes) {
    const carpeta = route.replace('/*', '');
    app.use(carpeta, express.static(path.join(dist, carpeta), { index: false, cacheControl: false, setHeaders: (res) => res.set(headers) }));
  }
  app.use(express.static(dist, { cacheControl: false }));
  app.use((_req, res) => res.status(404).type('text').send('No existe'));

  // Express identifica el manejo de errores por sus cuatro parámetros.
  app.use((err, _req, res, _next) => {
    const estado = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (estado === 500) console.error(err);
    res.status(estado).json({ error: estado === 500 ? 'Error interno' : 'Petición inválida' });
  });
  return app;
}
