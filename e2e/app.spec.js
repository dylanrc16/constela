import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const CLAVE = 'constela:datos';
const curso = (page, codigo) => page.locator(`.curso[data-codigo=${codigo}]`);
const hoja = (page) => page.getByRole('dialog');
const archivo = (contenido) => ({ name: 'datos.json', mimeType: 'application/json', buffer: Buffer.from(contenido) });

// Cualquier error de consola (también los de la política de seguridad) hace fallar la prueba.
test.beforeEach(({ page }, info) => {
  info.errores = [];
  page.on('pageerror', (e) => info.errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && info.errores.push(m.text()));
});
test.afterEach(({ page: _page }, info) => {
  if (!info.title.includes('sin conexión')) expect(info.errores).toEqual([]);
});

async function abrirDemo(page, ruta = 'carrera') {
  await page.goto('/#/datos');
  await page.getByRole('button', { name: 'Ver la demo' }).click();
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: ruta }).click();
}

test('aprobar un curso abre los que siguen, se guarda y se puede deshacer', async ({ page }) => {
  await page.goto('/#/carrera');
  await expect(curso(page, 'IC2101')).toHaveClass(/bloqueado/);
  for (const c of ['IC1802', 'IC1803']) {
    await curso(page, c).click();
    await hoja(page).getByRole('button', { name: 'Ya lo aprobé' }).click();
  }
  await expect(curso(page, 'IC2101')).toHaveClass(/disponible.*nuevo/);
  await expect(page.getByText(/Se abren? .*Programación orientada a objetos/)).toBeVisible();
  await page.reload();
  await expect(curso(page, 'IC2101')).toHaveClass(/disponible/);
  await curso(page, 'IC1802').click();
  await hoja(page).getByRole('button', { name: 'Quitar aprobado' }).click();
  await expect(curso(page, 'IC2101')).toHaveClass(/bloqueado/);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(curso(page, 'IC2101')).toHaveClass(/disponible/);
});

test('matricular, poner notas y cerrar el curso', async ({ page }) => {
  await page.goto('/#/semestre');
  await page.getByRole('button', { name: 'Matricular Introducción a la programación' }).click();
  await page.getByRole('link', { name: 'Introducción a la programación' }).click();
  const nueva = page.getByRole('form', { name: 'Nueva evaluación' });
  const agregar = async (nombre, vale, nota) => {
    await nueva.getByLabel('Nueva evaluación').fill(nombre);
    await nueva.getByLabel('Vale').fill(vale);
    await nueva.getByLabel('Nota').fill(nota);
    await nueva.getByRole('button', { name: 'Agregar' }).click();
  };
  await agregar('Parcial', '30', '60');
  await agregar('Tareas', '20', '80');
  await expect(page.locator('.cifra')).toHaveText('67'); // 34 puntos; faltan 33,5 en 50 %
  await agregar('Extra', '51', '');
  await expect(nueva.getByText('Solo queda 50 % libre.')).toBeVisible();
  await agregar('Extra', '50', '105');
  await expect(nueva.getByText('Entre 0 y 100.')).toBeVisible();
  await agregar('Proyecto', '50', '');
  await expect(nueva).toHaveCount(0);

  await page.getByLabel('Mi meta').selectOption('80');
  await expect(page.locator('.cifra')).toHaveText('87');

  const proyecto = page.getByRole('form', { name: 'Proyecto' });
  await proyecto.getByLabel('Nota').click();
  await page.keyboard.type('87,5');
  await expect(page.locator('.cifra')).toHaveText('80'); // se actualiza mientras se escribe
  await expect(proyecto.getByLabel('Nota')).toBeFocused();
  await page.keyboard.type('55');
  await page.keyboard.press('Enter');
  await expect(proyecto.getByText('Entre 0 y 100.')).toBeVisible();
  await proyecto.getByLabel('Nota').fill('87,5');
  await expect(proyecto.getByText('Entre 0 y 100.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Quitar Tareas' }).click();
  await page.getByLabel('Nota', { exact: true }).first().click();
  await page.getByLabel('Mi meta').focus(); // entrar y salir sin cambiar nada conserva el deshacer
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('.cifra')).toHaveText('80');

  await page.goto('/#/semestre');
  await page.getByRole('button', { name: 'Cerrar curso Introducción' }).click();
  await expect(hoja(page).getByLabel('Nota final')).toHaveValue('80');
  await hoja(page).getByRole('button', { name: 'Lo aprobé' }).click();
  await page.goto('/#/carrera');
  await expect(curso(page, 'IC1802')).toHaveClass(/aprobado/);
  await page.goto('/#/datos');
  await expect(page.locator('.historial')).toContainText('80');
});

test('perder un curso lo deja disponible otra vez', async ({ page }) => {
  await abrirDemo(page);
  await curso(page, 'MA1103').click();
  await hoja(page).getByRole('link', { name: 'Cerrar curso' }).click();
  await hoja(page).getByLabel('Nota final').fill('67,5');
  await expect(hoja(page)).toContainText('67,5 se redondea a 70. Con 70 se aprueba.');
  await hoja(page).getByLabel('Nota final').fill('67,4');
  await expect(hoja(page)).toContainText('67,4 se redondea a 65.');
  await hoja(page).getByRole('button', { name: 'Lo perdí' }).click();
  await expect(page.getByText('Bases de datos I se lleva junto con Cálculo y álgebra lineal.')).toBeVisible();
  await page.getByRole('link', { name: 'Carrera' }).click();
  await expect(curso(page, 'MA1103')).toHaveClass(/disponible/);
  await curso(page, 'MA1103').click();
  await expect(hoja(page)).toContainText('Perdido 1 vez');
  await page.keyboard.press('Escape');
  await expect(hoja(page)).toHaveCount(0);
  await expect(curso(page, 'MA1103')).toBeFocused();
});

test('exportar, borrar e importar recupera los datos', async ({ page }) => {
  await page.goto('/#/carrera');
  await page.getByRole('button', { name: 'Semestre 2', exact: true }).click();
  const antes = await page.evaluate((k) => localStorage.getItem(k), CLAVE);
  await page.goto('/#/datos');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar mis datos' }).click();
  const texto = await readFile(await (await descarga).path(), 'utf8');
  await page.getByRole('button', { name: 'Borrar mis datos' }).click();
  await hoja(page).getByRole('button', { name: 'Borrar' }).click();
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).cursos, CLAVE)).toEqual({});
  await page.locator('input[type=file]').setInputFiles(archivo(texto));
  await hoja(page).getByRole('button', { name: 'Reemplazar' }).click();
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE)).toBe(antes);
});

test('un archivo malo no cambia nada', async ({ page }) => {
  await page.goto('/#/datos');
  await page.locator('input[type=file]').setInputFiles(archivo('{"version":1,"plan":"412","cursos":{"<img src=x>":{}}}'));
  await expect(page.getByRole('alert')).toContainText('El curso <img src=x> no está en la malla.');
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE)).toBeNull();
});

test('la demo no toca los datos propios', async ({ page }) => {
  await page.goto('/#/carrera');
  await page.getByRole('button', { name: 'Ingreso', exact: true }).click();
  const antes = await page.evaluate((k) => localStorage.getItem(k), CLAVE);
  await abrirDemo(page);
  await curso(page, 'IC3002').click();
  await hoja(page).getByRole('button', { name: 'Retirar' }).click();
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE)).toBe(antes);
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  await expect(curso(page, 'MA0101')).toHaveClass(/aprobado/);
  await expect(curso(page, 'IC1802')).toHaveClass(/disponible/);
});

test('los datos dañados se apartan y no rompen la app', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, '{roto'), CLAVE);
  await page.goto('/#/carrera');
  await expect(page.getByText('estaban dañados')).toBeVisible();
  await page.goto('/#/datos');
  await expect(page.getByRole('button', { name: 'Descargar copia' })).toBeVisible();
});

test('sin conexión se puede reintentar', async ({ page }) => {
  await page.route('**/malla.json', (r) => r.abort());
  await page.goto('/#/carrera');
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar la malla');
  await page.unroute('**/malla.json');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: 'Mi carrera' })).toBeVisible();
});

for (const esquema of ['light', 'dark']) {
  test(`accesible y sin desbordes (${esquema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
    const revisar = async () => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    };
    await page.goto('/#/carrera');
    await expect(page.getByRole('heading', { name: 'Mi carrera' })).toBeVisible();
    await expect(page.getByText('No es una página oficial del Tecnológico de Costa Rica.')).toBeVisible();
    await revisar();
    await abrirDemo(page);
    for (const id of ['inicio', 'carrera', 'carrera/mapa', 'carrera/plan', 'semestre', 'notas', 'datos']) {
      await page.goto(`/#/${id}`);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current]')).toHaveAttribute('href', `#/${id.split('/')[0]}`);
      await revisar();
    }
    await page.goto('/#/carrera');
    await curso(page, 'IC6831').click();
    await expect(hoja(page)).toBeVisible();
    await revisar();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 320, height: 640 });
    for (const id of ['inicio', 'carrera', 'carrera/mapa', 'carrera/plan', 'semestre', 'notas', 'datos']) {
      await page.goto(`/#/${id}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
  });
}

test('dos pestañas muestran lo mismo', async ({ page, context }) => {
  await page.goto('/#/carrera');
  const otra = await context.newPage();
  await otra.goto('/#/carrera');
  await curso(otra, 'IC1802').click();
  await hoja(otra).getByRole('button', { name: 'Matricular' }).click();
  await expect(curso(page, 'IC1802')).toHaveClass(/cursando/);
});

test('un semestre terminado se pliega en el celular', async ({ page }, info) => {
  await page.goto('/#/carrera');
  await page.getByRole('button', { name: 'Semestre 1', exact: true }).click();
  const angosta = info.project.name === 'celular';
  await expect(curso(page, 'IC1802')).toBeVisible({ visible: !angosta });
  if (!angosta) return;
  await page.getByRole('button', { name: 'cursos de Semestre 1' }).click();
  await expect(curso(page, 'IC1802')).toBeVisible();
});

test('conserva los datos guardados con el nombre anterior', async ({ page }) => {
  await page.goto('/#/carrera');
  await page.evaluate(() => localStorage.setItem('setenta:datos', '{"version":1,"plan":"412","cursos":{"IC1802":{"estado":"aprobado","nota":90}},"historial":[]}'));
  await page.reload();
  await expect(curso(page, 'IC1802')).toHaveClass(/aprobado/);
  expect(await page.evaluate(() => localStorage.getItem('setenta:datos'))).toBeNull();
});

test('la pantalla de inicio muestra lo próximo y sigue las fechas', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-10T10:00:00'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Martes 10 de marzo' })).toBeVisible();
  await page.getByRole('button', { name: 'ver una demo' }).click();
  const filas = page.locator('.agenda li');
  await expect(filas).toHaveCount(4);
  await expect(filas.first()).toContainText('Especificación');
  await expect(filas.first()).toContainText('Mañana');
  await expect(page.getByText('necesitás 76,7')).toBeVisible();
  await filas.first().click();
  await page.getByRole('button', { name: /11 mar.*Especificación/ }).click();
  await page.getByLabel('Fecha de Especificación').fill('2026-03-08');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /8 mar.*Especificación/ })).toBeVisible();
  await page.goto('/#/inicio');
  await expect(page.getByRole('heading', { name: 'Falta poner la nota' })).toBeVisible();
  await expect(page.getByText('Hace 2 días')).toBeVisible();
});

test.describe('instalada', () => {
  test.use({ serviceWorkers: 'allow' });
  test('abre sin internet', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await expect(page.getByText('Hay una versión nueva')).toHaveCount(0);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: '¿Cuál fue el último semestre que terminaste?' })).toBeVisible();
    await page.goto('/#/carrera');
    await expect(curso(page, 'IC1802')).toHaveClass(/disponible/);
  });
});

test('el mapa muestra el camino de un curso y se enciende al aprobar', async ({ page }) => {
  await page.goto('/#/carrera/mapa');
  const estrella = (c) => page.locator(`.estrella[data-codigo=${c}]`);
  await expect(page.locator('.estrella')).toHaveCount(45);
  await estrella('IC2101').click();
  await expect(estrella('IC2101')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Antes van 2 cursos, te faltan 2.')).toBeVisible();
  await expect(estrella('MA1403')).toHaveClass(/lejos/);
  await expect(estrella('IC1802')).not.toHaveClass(/lejos/);
  await page.getByRole('button', { name: 'Ver curso' }).click();
  await hoja(page).getByRole('button', { name: 'Ya lo aprobé' }).click();
  await expect(estrella('IC2101')).toHaveClass(/ganado/);
  await expect(page.locator('.mapa-ficha')).toContainText('Aprobado.');
});

test('el plan se ajusta, se guarda y vuelve a lo sugerido', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'));
  await page.goto('/#/carrera/plan');
  const final = page.locator('.plan-final');
  await expect(final).toHaveText('Terminarías en el II semestre 2030');
  await page.getByLabel('Créditos por semestre, máximo').selectOption('12');
  await expect(final).toHaveText('Terminarías en el II semestre 2032');
  await page.getByLabel('Créditos por semestre, máximo').selectOption('18');
  await page.locator('.plan [data-codigo=IC1802]').click();
  await hoja(page).getByLabel('Llevarlo en').selectOption('2027-2');
  await expect(hoja(page).getByLabel('Llevarlo en')).toHaveValue('2027-2');
  await hoja(page).getByRole('button', { name: 'Listo' }).click();
  await page.reload();
  await expect(page.locator('.plan-semestres > li').nth(1).locator('[data-codigo=IC1802]')).toContainText('Movido por vos');
  await page.getByRole('button', { name: 'Volver al plan sugerido' }).click();
  await expect(page.locator('.plan-semestres > li').first().locator('[data-codigo=IC1802]')).toBeVisible();
});

test('en vacaciones, Inicio propone el próximo semestre y lo matricula', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'));
  await page.goto('/#/inicio');
  await page.getByRole('button', { name: 'Semestre 2', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Para el I semestre 2027' })).toBeVisible();
  const final = page.locator('a', { hasText: 'semestre 20' });
  const antes = await final.textContent();
  await page.getByRole('button', { name: /^Matricular estos/ }).click();
  await expect(page.getByRole('heading', { name: 'Lo próximo' })).toBeVisible();
  await expect(final).toHaveText(antes);
});

test('la constelación de Inicio se enciende y abre el mapa', async ({ page }) => {
  await page.goto('/#/inicio');
  await expect(page.getByRole('link', { name: 'Tu constelación: 0 de 45 cursos encendidos' })).toBeVisible();
  await page.getByRole('button', { name: 'Semestre 1', exact: true }).click();
  const mini = page.getByRole('link', { name: 'Tu constelación: 9 de 45 cursos encendidos' });
  await expect(mini.locator('.estrella-mini.ganado')).toHaveCount(9);
  await mini.click();
  await expect(page.getByRole('group', { name: 'Mapa de la carrera' })).toBeVisible();
});
