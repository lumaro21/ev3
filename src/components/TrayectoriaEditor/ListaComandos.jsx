import CampoNumero from './CampoNumero.jsx';
import './ListaComandos.css';

const ETIQUETAS = { avanzar: 'Avanzar', girar: 'Girar', arco: 'Arco', pausa: 'Pausa' };

const PRIMITIVA_POR_DEFECTO = {
  avanzar: { tipo: 'avanzar', cm: 10 },
  girar: { tipo: 'girar', grados: 90 },
  arco: { tipo: 'arco', radioCm: 20, grados: 90 },
  pausa: { tipo: 'pausa', ms: 500 },
};

/**
 * Lista de comandos: una fila por primitiva, sincronizada con `primitivas`
 * en los dos sentidos. Editar un número acá actualiza la lista directamente
 * — como el canvas es una vista de esa misma lista, el punto correspondiente
 * se mueve solo, sin código extra.
 *
 * Nota de diseño: borrar una fila acá es literal (quita exactamente esa
 * primitiva, nada más). Es distinto del doble clic sobre un punto en el
 * canvas, que sí reacomoda los puntos siguientes para que no "salten" — acá
 * se está editando texto, no arrastrando un dibujo, así que el usuario
 * espera un borrado directo.
 *
 * Los botones "+" son, por ahora, la única forma de crear un `arco` o una
 * `pausa` (el canvas solo genera `girar`+`avanzar` al hacer clic).
 */
export default function ListaComandos({ primitivas, onCambiarPrimitivas, indiceActivo = null }) {
  function actualizar(indice, cambios) {
    onCambiarPrimitivas(primitivas.map((p, i) => (i === indice ? { ...p, ...cambios } : p)));
  }

  function eliminar(indice) {
    onCambiarPrimitivas(primitivas.filter((_, i) => i !== indice));
  }

  function agregar(tipo) {
    onCambiarPrimitivas([...primitivas, PRIMITIVA_POR_DEFECTO[tipo]]);
  }

  return (
    <div className="lista-comandos">
      <h3 className="lista-comandos-titulo">Lista de comandos</h3>

      <div className="lista-comandos-filas">
        {primitivas.length === 0 && (
          <div className="lista-comandos-vacia">Sin comandos todavía — hacé clic en el canvas o agregá uno abajo.</div>
        )}
        {primitivas.map((primitiva, i) => (
          <div key={i} className={`lista-comandos-fila ${i === indiceActivo ? 'activa' : ''}`}>
            <span className="lista-comandos-indice">{i + 1}</span>
            <span className={`lista-comandos-tipo tipo-${primitiva.tipo}`}>{ETIQUETAS[primitiva.tipo]}</span>

            <span className="lista-comandos-campos">
              {primitiva.tipo === 'avanzar' && (
                <CampoNumero valor={primitiva.cm} onCambiar={cm => actualizar(i, { cm })} sufijo="cm" />
              )}
              {primitiva.tipo === 'girar' && (
                <CampoNumero
                  valor={primitiva.grados}
                  onCambiar={grados => actualizar(i, { grados })}
                  sufijo="°"
                  titulo="Positivo = antihorario"
                />
              )}
              {primitiva.tipo === 'arco' && (
                <>
                  <CampoNumero valor={primitiva.radioCm} onCambiar={radioCm => actualizar(i, { radioCm })} sufijo="cm radio" />
                  <CampoNumero
                    valor={primitiva.grados}
                    onCambiar={grados => actualizar(i, { grados })}
                    sufijo="°"
                    titulo="Positivo = antihorario"
                  />
                </>
              )}
              {primitiva.tipo === 'pausa' && (
                <CampoNumero valor={primitiva.ms} onCambiar={ms => actualizar(i, { ms })} step={100} sufijo="ms" />
              )}
            </span>

            <button className="lista-comandos-borrar" onClick={() => eliminar(i)} title="Borrar este comando">
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="lista-comandos-agregar">
        <button className="btn" onClick={() => agregar('avanzar')}>+ Avanzar</button>
        <button className="btn" onClick={() => agregar('girar')}>+ Girar</button>
        <button className="btn" onClick={() => agregar('arco')}>+ Arco</button>
        <button className="btn" onClick={() => agregar('pausa')}>+ Pausa</button>
      </div>
    </div>
  );
}
