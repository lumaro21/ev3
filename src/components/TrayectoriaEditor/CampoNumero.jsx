import { useEffect, useRef, useState } from 'react';
import './CampoNumero.css';

/**
 * Input numérico controlado que no "pelea" con lo que el usuario está
 * escribiendo. Si usáramos `value={numero}` a secas, en cuanto alguien
 * tipeara "-" o "0." el valor se convertiría en NaN y el campo se
 * resetearía antes de que pudiera terminar de escribir "-5" o "0.5".
 *
 * Por eso el texto que se ve es un estado local propio: se sincroniza con
 * `valor` cuando el campo NO tiene el foco (por ejemplo, si el número
 * cambió porque arrastraron el punto en el canvas), pero mientras se está
 * escribiendo, el texto manda — y solo se propaga hacia arriba (`onCambiar`)
 * cada vez que ese texto ya forma un número válido.
 */
export default function CampoNumero({ valor, onCambiar, step = 1, sufijo, titulo }) {
  const [texto, setTexto] = useState(String(valor));
  const enFoco = useRef(false);

  useEffect(() => {
    if (!enFoco.current) setTexto(String(valor));
  }, [valor]);

  function manejarCambio(e) {
    const nuevoTexto = e.target.value;
    setTexto(nuevoTexto);
    const numero = parseFloat(nuevoTexto);
    if (Number.isFinite(numero)) onCambiar(numero);
  }

  return (
    <span className="campo-numero" title={titulo}>
      <input
        type="number"
        value={texto}
        step={step}
        onFocus={() => { enFoco.current = true; }}
        onBlur={() => { enFoco.current = false; setTexto(String(valor)); }}
        onChange={manejarCambio}
      />
      {sufijo && <span className="campo-numero-sufijo">{sufijo}</span>}
    </span>
  );
}
