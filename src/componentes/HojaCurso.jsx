import { faltantes, paraLlevarALaVez } from '../../compartido/malla.js';
import { aprobarConRequisitos, desmarcar, eximir, matricular, vecesPerdido } from '../../compartido/datos.js';
import { mostrar } from '../../compartido/notas.js';
import { Hoja, NOMBRE_ESTADO, enLista, plural } from './ui.jsx';

function Relacionados({ titulo, codigos, malla, estados, alElegir, vacio }) {
  if (!codigos.length && !vacio) return null;
  return (
    <section>
      <h3>{titulo}</h3>
      {codigos.length === 0 ? <p className="tenue">{vacio}</p> : (
        <ul className="relacionados">
          {codigos.map((c) => (
            <li key={c}>
              <button type="button" onClick={() => alElegir(c)}>
                <span className={`punto ${estados.get(c)}`} />
                <span>{malla.porCodigo.get(c).nombre}<small>{c}, {NOMBRE_ESTADO[estados.get(c)].toLowerCase()}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function HojaCurso({ malla, almacen, info, codigo, alElegir, alCerrar }) {
  const { datos, cambiar } = almacen;
  const c = malla.porCodigo.get(codigo);
  const estado = info.estados.get(codigo);
  const junto = paraLlevarALaVez(malla, datos.cursos, codigo);
  const falta = faltantes(malla, datos.cursos, codigo);
  const perdido = vecesPerdido(datos, codigo);
  const nota = datos.cursos[codigo]?.nota ?? null;
  const nombres = (codigos) => enLista(codigos.map((x) => malla.porCodigo.get(x).nombre));

  const hacer = (cambio, texto) => { cambiar(cambio, texto); alCerrar(); };
  const alMatricular = () => hacer((d) => matricular(d, malla, codigo), `Matriculaste ${nombres([codigo, ...junto])}.`);
  const alAprobar = () => hacer((d) => aprobarConRequisitos(d, malla, [codigo]), `Aprobaste ${c.nombre}.`);
  const alEximir = () => hacer((d) => eximir(d, codigo), `${c.nombre} quedó eximido.`);

  return (
    <Hoja titulo={c.nombre} alCerrar={alCerrar}>
      <p className="ficha">
        <span className="etiqueta"><span className={`punto ${estado}`} />{NOMBRE_ESTADO[estado]}</span>
        <span>{codigo}</span>
        <span>{plural(c.creditos, 'crédito', 'créditos')}</span>
        <span>{plural(c.horas, 'hora', 'horas')} por semana</span>
        {nota !== null && <span>Nota {mostrar(nota)}</span>}
        {perdido > 0 && <span>Perdido {plural(perdido, 'vez', 'veces')}</span>}
      </p>

      <div className="acciones">
        {estado === 'disponible' && (
          <>
            <button type="button" className="boton principal" onClick={alMatricular}>Matricular</button>
            <button type="button" className="boton" onClick={alAprobar}>Ya lo aprobé</button>
            <button type="button" className="boton" onClick={alEximir}>Eximido</button>
            {junto.length > 0 && <p className="tenue">Se lleva a la vez con {nombres(junto)}: también se matricula.</p>}
          </>
        )}
        {estado === 'bloqueado' && (
          <>
            <button type="button" className="boton" onClick={alAprobar}>Ya lo aprobé</button>
            <button type="button" className="boton" onClick={alEximir}>Eximido</button>
            <button type="button" className="boton" onClick={alMatricular}>Matricular con levantamiento</button>
            {falta.length > 0 && <p className="tenue">«Ya lo aprobé» también marca {falta.length === 1 ? 'el curso que falta antes' : `los ${falta.length} cursos que faltan antes`}: {nombres(falta)}.</p>}
          </>
        )}
        {estado === 'cursando' && (
          <>
            <a className="boton principal" href={`#/notas/${codigo}`} onClick={alCerrar}>Ver notas</a>
            <a className="boton" href={`#/semestre/${codigo}`} onClick={alCerrar}>Cerrar curso</a>
            <button type="button" className="boton" onClick={() => hacer((d) => desmarcar(d, codigo), `Retiraste ${c.nombre}, con sus notas.`)}>Retirar</button>
          </>
        )}
        {(estado === 'aprobado' || estado === 'eximido') && (
          <button type="button" className="boton" onClick={() => hacer((d) => desmarcar(d, codigo), `${c.nombre} volvió a quedar pendiente.`)}>
            {estado === 'aprobado' ? 'Quitar aprobado' : 'Quitar eximido'}
          </button>
        )}
      </div>

      <Relacionados titulo="Pide haber aprobado" codigos={c.requisitos} vacio="No tiene requisitos." {...{ malla, alElegir }} estados={info.estados} />
      <Relacionados titulo="Se puede llevar a la vez" codigos={c.correquisitos} {...{ malla, alElegir }} estados={info.estados} />
      <Relacionados titulo="Abre" codigos={malla.abre.get(codigo)} vacio="Ningún otro curso depende de este." {...{ malla, alElegir }} estados={info.estados} />
    </Hoja>
  );
}
