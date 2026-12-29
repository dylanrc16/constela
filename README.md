# Constela

![Mapa de la carrera en Constela, con el camino de Compiladores e intérpretes encendido](docs/mapa.png)

Los cursos de una carrera se piden unos a otros, y en una tabla cuesta ver el camino. Constela dibuja la malla de Ingeniería en Computación del TEC (plan 412) como una constelación, calcula cuánto hace falta en cada curso y dice en qué semestre terminarías.

**Proyecto estudiantil. No es una página oficial del Tecnológico de Costa Rica** y no se conecta a tecDigital ni a ningún sistema del TEC.

![Constela en el celular: inicio, mapa, plan y notas](docs/celular.png)

## Qué hace

- **Inicio:** lo próximo que hay que entregar y el curso que pide más atención.
- **Carrera:** la misma información de tres formas.
  - **Malla:** cada curso con su estado. Al aprobar uno se ven los que se abren.
  - **Mapa:** al tocar una estrella se enciende todo lo que pide y todo lo que abre.
  - **Plan:** reparte lo que falta por semestres, deja mover cursos y avisa cuáles atrasan la graduación si se pierden.
- **Semestre y Notas:** cuánto hace falta en lo que queda para llegar a 70 o a otra meta, con el redondeo del TEC.
- **Datos:** exportar, importar, borrar y ver una demo con datos inventados.

Funciona en el celular y en la compu, se instala como app y abre sin internet.

## Decisiones

- **Las notas nunca salen del dispositivo.** No hay cuentas ni base de datos: el servidor solo entrega archivos y rechaza todo lo que no sea lectura.
- **Las reglas están separadas de la interfaz.** La malla, las notas, el plan y el mapa son funciones puras en `compartido/`, que usan la app, el servidor y las pruebas.
- **El plan pone primero las cadenas más largas.** Cada curso pesa según cuántos semestres dependen de él. Es un método voraz: da un buen plan al instante, aunque no demuestra que sea el más corto posible.
- **Todo lo que entra se valida,** también lo que ya estaba guardado en el navegador. Si está dañado, se guarda una copia y la app sigue.
- **El mapa son botones de verdad,** no un dibujo: se puede usar con teclado y con lector de pantalla.

Hecha con React, Vite y Express, en JavaScript. Pruebas con Vitest, Playwright y axe.

## Correrla

Necesita Node.js 22 o más nuevo.

```bash
npm install
npm run dev
```

Se abre en http://localhost:5173. Para correrla como en producción: `npm run build` y `npm start` (puerto 3000, o el de `PORT`).

## Instalarla en la compu

```bash
npm run app
```

En http://localhost:3000, con Chrome o Edge: **Datos → Instalar Constela**. Queda con su ícono y abre sin internet, aunque la terminal esté cerrada. Para actualizarla, se corre `npm run app` otra vez: la app avisa cuando hay una versión nueva.

Los datos de `localhost:5173` (desarrollo) y `localhost:3000` (instalada) son aparte: se pasan con exportar e importar.

## Pruebas

`npm run revisar` corre todo: estilo, lógica, servidor y navegador (celular y escritorio, claro y oscuro, con accesibilidad). La primera vez hay que bajar el navegador con `npx playwright install chromium`.

## Cómo está armada

| Carpeta | Qué tiene |
| --- | --- |
| `datos/malla-412.json` | Cursos, créditos, requisitos y correquisitos |
| `compartido/` | Las reglas: estados de la malla, notas y validación de datos |
| `server/` | Express: entrega la app y `/api/malla`. No recibe ni guarda nada del usuario |
| `src/` | La interfaz en React |
| `tests/`, `e2e/` | Pruebas |

### Reglas

- Un curso está disponible si sus requisitos están aprobados o eximidos y sus correquisitos están ganados, se están llevando o se pueden llevar a la vez, en cadena.
- Al matricular un curso se matriculan también los correquisitos que falten.
- La nota final se redondea al múltiplo de 5 más cercano, como en el TEC: 67,5 queda en 70 y 67,4 en 65. Por eso, para una meta de 70 el cálculo busca 67,5.
- Lo que no calza (por ejemplo, un levantamiento de requisitos) se permite y se avisa.
- `CI1230` pide `CI0200` y `CI0202`. Quien pasa el examen diagnóstico marca `CI0202` como eximido.
- El plan supone que todos los cursos se abren cada semestre y que se aprueba lo que se lleva. Un curso que pasa del máximo de créditos por sí solo va en un semestre propio.

### La malla

Sale del [plan de estudios del TEC](https://www.tec.ac.cr/plan-bachillerato-ingenieria-computacion), actualizado el 20 de octubre de 2025. Los semestres se tomaron de [Claustrum](https://github.com/mau671/claustrum) (MIT). Si el plan cambia, se edita `datos/malla-412.json`: el servidor no arranca si queda un código repetido, un requisito que no existe o un ciclo.

## Publicar en Azure

Cada cambio en `main` corre las pruebas. La publicación está apagada hasta que exista la variable `AZURE_WEBAPP_NAME`.

1. Crear un App Service: Linux, Node 22. El plan F1 es gratuito; los demás se cobran.
2. En el App Service: comando de inicio `node server/index.js`, activar «Solo HTTPS» y poner `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.
3. En Microsoft Entra, registrar una aplicación con el rol «Colaborador de sitios web» solo sobre ese App Service, y una credencial federada para GitHub con el entorno `produccion`.
4. En GitHub, crear el entorno `produccion` y las variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` y `AZURE_WEBAPP_NAME`.

No hace falta guardar ninguna contraseña.

## Datos personales

Las notas quedan en el navegador de cada quien. Los archivos exportados las traen: `.gitignore` ya excluye `constela-*.json`, no los subás al repo.

## Licencia

[MIT](LICENSE)
