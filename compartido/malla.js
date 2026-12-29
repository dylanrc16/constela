// Reglas de la malla. Funciones puras: las usan el servidor, la app y las pruebas.

const CODIGO = /^[A-Z]{2}\d{4}$/;

/** Revisa la malla y devuelve la lista de problemas (vacía si está bien). */
export function revisarMalla(malla) {
  const errores = [];
  if (!malla || !Array.isArray(malla.cursos) || malla.cursos.length === 0) return ['La malla no tiene cursos.'];
  const codigos = new Set();
  for (const c of malla.cursos) {
    if (typeof c?.codigo !== 'string' || !CODIGO.test(c.codigo)) {
      errores.push(`Código inválido: ${String(c?.codigo)}`);
      continue;
    }
    if (codigos.has(c.codigo)) errores.push(`Código repetido: ${c.codigo}`);
    codigos.add(c.codigo);
    if (typeof c.nombre !== 'string' || !c.nombre.trim()) errores.push(`${c.codigo}: falta el nombre`);
    for (const campo of ['creditos', 'horas', 'bloque']) {
      if (!Number.isInteger(c[campo]) || c[campo] < 0) errores.push(`${c.codigo}: ${campo} inválido`);
    }
    for (const campo of ['requisitos', 'correquisitos']) {
      if (!Array.isArray(c[campo])) errores.push(`${c.codigo}: ${campo} debe ser una lista`);
    }
  }
  if (errores.length) return errores;
  const requisitos = new Map(malla.cursos.map((c) => [c.codigo, c.requisitos]));
  for (const c of malla.cursos) {
    for (const r of [...c.requisitos, ...c.correquisitos]) {
      if (!codigos.has(r)) errores.push(`${c.codigo} pide ${r}, que no existe`);
      if (r === c.codigo) errores.push(`${c.codigo} se pide a sí mismo`);
    }
  }
  // Un ciclo de requisitos haría imposible llevar esos cursos. (Entre correquisitos sí se permite.)
  const marca = new Map();
  const visitar = (codigo) => {
    if (marca.get(codigo) === 'listo') return;
    if (marca.get(codigo) === 'abierto') {
      errores.push(`Ciclo de requisitos en ${codigo}`);
      return;
    }
    marca.set(codigo, 'abierto');
    for (const r of requisitos.get(codigo) ?? []) visitar(r);
    marca.set(codigo, 'listo');
  };
  for (const c of codigos) visitar(c);
  return errores;
}

/** Agrega índices: por código, por bloque y qué abre cada curso. */
export function prepararMalla(malla) {
  const porCodigo = new Map(malla.cursos.map((c) => [c.codigo, c]));
  const abre = new Map(malla.cursos.map((c) => [c.codigo, []]));
  for (const c of malla.cursos) {
    for (const r of new Set([...c.requisitos, ...c.correquisitos])) abre.get(r).push(c.codigo);
  }
  const bloques = [...new Set(malla.cursos.map((c) => c.bloque))]
    .sort((a, b) => a - b)
    .map((numero) => ({ numero, cursos: malla.cursos.filter((c) => c.bloque === numero) }));
  const creditos = malla.cursos.reduce((s, c) => s + c.creditos, 0);
  return { ...malla, porCodigo, abre, bloques, creditos };
}

export const estaGanado = (estado) => estado === 'aprobado' || estado === 'eximido';

/**
 * Estado visible de cada curso: aprobado, eximido, cursando, disponible o bloqueado.
 *
 * Un correquisito se cumple si está ganado, se está llevando o se puede llevar a la vez.
 * Como eso se encadena (y podría ser mutuo), se parte de todos los candidatos que cumplen
 * sus requisitos y se descartan los que fallan hasta que nadie más caiga.
 *
 * @param malla malla preparada
 * @param cursos { [codigo]: { estado: 'aprobado' | 'eximido' | 'cursando' } }
 */
export function calcularEstados(malla, cursos) {
  const propio = (codigo) => (Object.hasOwn(cursos, codigo) ? cursos[codigo].estado : null);
  const posibles = new Set(
    malla.cursos
      .filter((c) => !propio(c.codigo) && c.requisitos.every((r) => estaGanado(propio(r))))
      .map((c) => c.codigo),
  );
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const codigo of posibles) {
      const { correquisitos } = malla.porCodigo.get(codigo);
      if (!correquisitos.every((r) => propio(r) || posibles.has(r))) {
        posibles.delete(codigo);
        cambio = true;
      }
    }
  }
  return new Map(
    malla.cursos.map((c) => [c.codigo, propio(c.codigo) ?? (posibles.has(c.codigo) ? 'disponible' : 'bloqueado')]),
  );
}

/** Todo lo que falta ganar antes de un curso, en cadena (requisitos y correquisitos). */
export function faltantes(malla, cursos, codigo) {
  const vistos = new Set();
  const recorrer = (actual) => {
    const c = malla.porCodigo.get(actual);
    for (const r of [...c.requisitos, ...c.correquisitos]) {
      if (vistos.has(r) || r === codigo || estaGanado(cursos[r]?.estado)) continue;
      vistos.add(r);
      recorrer(r);
    }
  };
  recorrer(codigo);
  return malla.cursos.filter((c) => vistos.has(c.codigo)).map((c) => c.codigo);
}

/** Correquisitos, en cadena, que hay que matricular junto con el curso. */
export function paraLlevarALaVez(malla, cursos, codigo) {
  const vistos = new Set();
  const recorrer = (actual) => {
    for (const r of malla.porCodigo.get(actual).correquisitos) {
      if (vistos.has(r) || r === codigo || cursos[r]?.estado) continue;
      vistos.add(r);
      recorrer(r);
    }
  };
  recorrer(codigo);
  return malla.cursos.filter((c) => vistos.has(c.codigo)).map((c) => c.codigo);
}

/** Todo lo que un curso necesita y lo que depende de él, para resaltar la cadena. */
export function cadena(malla, codigo) {
  const antes = new Set();
  const despues = new Set();
  const subir = (a) => {
    const c = malla.porCodigo.get(a);
    for (const r of [...c.requisitos, ...c.correquisitos]) if (!antes.has(r)) { antes.add(r); subir(r); }
  };
  const bajar = (a) => {
    for (const r of malla.abre.get(a)) if (!despues.has(r)) { despues.add(r); bajar(r); }
  };
  subir(codigo);
  bajar(codigo);
  return { antes, despues };
}

/** Cosas que no calzan en lo marcado. No se corrigen solas: puede haber levantamiento de requisitos. */
export function avisos(malla, cursos) {
  const lista = [];
  for (const c of malla.cursos) {
    const estado = cursos[c.codigo]?.estado;
    if (estado !== 'cursando' && estado !== 'aprobado') continue;
    const sin = c.requisitos.filter((r) => !estaGanado(cursos[r]?.estado));
    if (sin.length) lista.push({ codigo: c.codigo, estado, tipo: 'requisito', faltan: sin });
    if (estado === 'cursando') {
      const junto = c.correquisitos.filter((r) => !cursos[r]?.estado);
      if (junto.length) lista.push({ codigo: c.codigo, estado, tipo: 'correquisito', faltan: junto });
    }
  }
  return lista;
}

export function resumen(malla, cursos) {
  const estados = calcularEstados(malla, cursos);
  const cuenta = { aprobado: 0, eximido: 0, cursando: 0, disponible: 0, bloqueado: 0 };
  let ganados = 0;
  let matriculados = 0;
  for (const c of malla.cursos) {
    const e = estados.get(c.codigo);
    cuenta[e] += 1;
    if (estaGanado(e)) ganados += c.creditos;
    if (e === 'cursando') matriculados += c.creditos;
  }
  return { estados, cuenta, ganados, matriculados, total: malla.creditos };
}
