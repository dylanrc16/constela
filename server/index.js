import { crearApp } from './app.js';

const puerto = process.env.PORT || 3000;
const servidor = crearApp().listen(puerto, (error) => {
  if (error) throw error;
  console.log(`Constela en el puerto ${puerto}`);
});

for (const senal of ['SIGTERM', 'SIGINT']) {
  process.on(senal, () => servidor.close(() => process.exit(0)));
}
