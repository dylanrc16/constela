import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { cargarMalla } from './malla.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));

/** La dirección pública, para la vista previa al compartir. Azure pone WEBSITE_HOSTNAME por su cuenta. */
export function direccion(entorno = process.env) {
  const anfitrion = entorno.WEBSITE_HOSTNAME ?? '';
  return /^[a-z0-9.-]+$/i.test(anfitrion) ? `https://${anfitrion}` : `http://localhost:${Number(entorno.PORT) || 3000}`;
}

export function crearApp({ malla = cargarMalla(), dist = DIST, url = direccion() } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          fontSrc: ["'self'"],
          imgSrc: ["'self'"],
          connectSrc: ["'self'"],
          workerSrc: ["'self'"],
          manifestSrc: ["'self'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      xFrameOptions: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use((req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(), payment=()');
    // El servidor solo entrega archivos: nunca recibe datos del usuario.
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(405).set('Allow', 'GET, HEAD').json({ error: 'Método no permitido' });
    }
    next();
  });
  app.use(compression());

  app.get('/api/salud', (_req, res) => res.set('Cache-Control', 'no-store').json({ ok: true }));
  app.get('/api/malla', (_req, res) => res.set('Cache-Control', 'no-cache').json(malla));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'No existe' }));

  if (existsSync(path.join(dist, 'index.html'))) {
    const pagina = readFileSync(path.join(dist, 'index.html'), 'utf8').replaceAll('__URL__', url);
    app.get(['/', '/index.html'], (_req, res) => res.set('Cache-Control', 'no-cache').type('html').send(pagina));
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', index: false }));
    app.use(express.static(dist, { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));
  }
  app.use((_req, res) => res.status(404).type('text').send('No existe'));

  // Express identifica el manejo de errores por sus cuatro parámetros.
  app.use((err, _req, res, _next) => {
    const estado = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (estado === 500) console.error(err);
    res.status(estado).json({ error: estado === 500 ? 'Error interno' : 'Petición inválida' });
  });
  return app;
}
