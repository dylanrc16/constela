import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { direccionPublica } from './compartido/direccion.js';
import { cargarMalla } from './server/malla.js';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** Publica la malla como un archivo, ya revisada, y la configuración de Azure. */
function archivosDeDatos() {
  const malla = () => JSON.stringify(cargarMalla());
  return {
    name: 'archivos-de-datos',
    configureServer(servidor) {
      servidor.middlewares.use('/malla.json', (_req, res) => { res.setHeader('Content-Type', 'application/json'); res.end(malla()); });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'malla.json', source: malla() });
      this.emitFile({ type: 'asset', fileName: 'staticwebapp.config.json', source: readFileSync('staticwebapp.config.json', 'utf8') });
    },
  };
}

/** La vista previa al compartir necesita la dirección completa. */
const conDireccion = () => ({
  name: 'direccion-publica',
  transformIndexHtml: (html) => html.replaceAll('__URL__', direccionPublica(process.env.URL_PUBLICA)),
});

/** Escribe sw.js con la lista de archivos y una versión que cambia si cambia cualquiera de ellos. */
function sinInternet() {
  return {
    name: 'sin-internet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opciones, paquete) {
      const publicos = readdirSync('public').filter((a) => a !== 'compartir.png'); // esa solo la piden las redes
      const archivos = ['/', ...publicos.map((a) => `/${a}`), ...Object.keys(paquete).filter((a) => !['index.html', 'staticwebapp.config.json'].includes(a)).map((a) => `/${a}`)];
      const plantilla = readFileSync('src/sw.js', 'utf8');
      const huella = createHash('sha256').update(plantilla);
      for (const a of publicos) huella.update(readFileSync(`public/${a}`));
      for (const [nombre, a] of Object.entries(paquete)) huella.update(nombre).update(a.code ?? a.source);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: plantilla
          .replace("'__VERSION__'", JSON.stringify(huella.digest('hex').slice(0, 12)))
          .replace("['__ARCHIVOS__']", JSON.stringify(archivos)),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), conDireccion(), archivosDeDatos(), sinInternet()],
  // La política de seguridad no permite data:, así que nada se incrusta.
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.js'] },
});
