import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** Escribe sw.js con la lista de archivos y una versión que cambia si cambia cualquiera de ellos. */
function sinInternet() {
  return {
    name: 'sin-internet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opciones, paquete) {
      const publicos = readdirSync('public').filter((a) => a !== 'compartir.png'); // esa solo la piden las redes
      const archivos = ['/', '/api/malla', ...publicos.map((a) => `/${a}`), ...Object.keys(paquete).filter((a) => a !== 'index.html').map((a) => `/${a}`)];
      const plantilla = readFileSync('src/sw.js', 'utf8');
      const huella = createHash('sha256').update(plantilla).update(readFileSync('datos/malla-412.json'));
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
  plugins: [react(), sinInternet()],
  // La política de seguridad no permite data:, así que nada se incrusta.
  build: { assetsInlineLimit: 0 },
  server: { proxy: { '/api': 'http://localhost:3000' } },
  test: { include: ['tests/**/*.test.js'] },
});
