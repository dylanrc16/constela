import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp, direccion } from '../server/app.js';
import { cargarMalla } from '../server/malla.js';

let dir;
let app;
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'malla-'));
  const dist = path.join(dir, 'dist');
  mkdirSync(path.join(dist, 'assets'), { recursive: true });
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><p>hola</p><meta content="__URL__/compartir.png">');
  writeFileSync(path.join(dist, 'assets', 'a.js'), '1');
  writeFileSync(path.join(dir, 'secreto.txt'), 'secreto');
  app = crearApp({ dist, url: 'https://ejemplo.net' });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('servidor', () => {
  it('entrega la malla', async () => {
    const r = await request(app).get('/api/malla').expect(200);
    expect(r.body).toEqual(cargarMalla());
  });
  it('responde salud', () => request(app).get('/api/salud').expect(200, { ok: true }));
  it('entrega la app con la caché correcta', async () => {
    const index = await request(app).get('/').expect(200);
    expect(index.headers['cache-control']).toBe('no-cache');
    const js = await request(app).get('/assets/a.js').expect(200);
    expect(js.headers['cache-control']).toMatch('immutable');
  });
  it('pone la dirección pública en la vista previa', async () => {
    for (const ruta of ['/', '/index.html']) expect((await request(app).get(ruta).expect(200)).text).toContain('https://ejemplo.net/compartir.png');
    expect(direccion({ WEBSITE_HOSTNAME: 'app.azurewebsites.net' })).toBe('https://app.azurewebsites.net');
    expect(direccion({ WEBSITE_HOSTNAME: '"><script>', PORT: '80' })).toBe('http://localhost:80');
  });
  it('manda encabezados de seguridad', async () => {
    const { headers } = await request(app).get('/');
    expect(headers['content-security-policy']).toMatch("default-src 'none'");
    expect(headers['content-security-policy']).not.toMatch('unsafe');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['strict-transport-security']).toBeDefined();
    expect(headers['x-powered-by']).toBeUndefined();
  });
  it.each(['post', 'put', 'patch', 'delete'])('rechaza %s', (m) => request(app)[m]('/api/malla').expect(405));
  it.each(['/api/otra', '/nada', '/.env', '/../secreto.txt', '/%2e%2e/secreto.txt', '/assets/..%2f..%2fsecreto.txt'])('no entrega %s', async (ruta) => {
    const r = await request(app).get(ruta);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.text).not.toMatch(/^secreto/);
  });
  it('una ruta mal codificada no revela detalles', async () => {
    const r = await request(app).get('/%E0%A4%A').expect(404);
    expect(r.text).not.toMatch(/node_modules|at /);
  });
  it('no arranca con una malla mala', () => {
    const ruta = path.join(dir, 'mala.json');
    writeFileSync(ruta, '{"cursos":[{"codigo":"x"}]}');
    expect(() => cargarMalla(ruta)).toThrow('errores');
  });
});
