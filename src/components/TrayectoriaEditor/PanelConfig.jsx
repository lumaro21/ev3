import CampoNumero from './CampoNumero.jsx';
import { CONFIG_POR_DEFECTO } from '../../lib/trayectoria/config.js';
import { TELEMETRIA_ENCODERS_DISPONIBLE } from '../../lib/trayectoria/banderas.js';
import './PanelConfig.css';

const CAMPOS = [
  { clave: 'diametroRuedaCm', etiqueta: 'Diámetro rueda (D)', sufijo: 'cm', step: 0.1 },
  { clave: 'anchoViaCm', etiqueta: 'Ancho de vía (E)', sufijo: 'cm', step: 0.1 },
  { clave: 'factorCalibracion', etiqueta: 'Calibración (k)', sufijo: '×', step: 0.01 },
  { clave: 'potencia', etiqueta: 'Potencia', sufijo: '%', step: 5 },
];

const PUERTOS = ['outA', 'outB', 'outC', 'outD'];

/**
 * Panel de configuración física del robot. Los cuatro campos numéricos son
 * los únicos de los que depende `cinematica.js` para convertir la ruta en
 * grados de motor — cambiarlos aquí, en vivo, recalcula toda la conversión.
 *
 * El mapeo de puertos (izquierda/derecha) es aparte: no es parte de
 * `Config` (que es puramente física, ver tipos.js), es solo para saber qué
 * motor de `telemetry` leer al grabar la trayectoria real. Mismo criterio
 * que ya usa `KeyboardControl.jsx` para elegir rueda izq/der — se repite acá
 * en vez de compartir estado porque son dos controles independientes, no
 * necesariamente la misma persona maneja el teclado y graba la ruta.
 */
export default function PanelConfig({ config, onCambiarConfig, mapeoMotores, onCambiarMapeoMotores }) {
  return (
    <div className="panel-config">
      <h3 className="panel-config-titulo">Configuración del robot</h3>
      {CAMPOS.map(campo => (
        <label key={campo.clave} className="panel-config-campo">
          <span>{campo.etiqueta}</span>
          <CampoNumero
            valor={config[campo.clave]}
            step={campo.step}
            sufijo={campo.sufijo}
            onCambiar={valor => onCambiarConfig({ ...config, [campo.clave]: valor })}
          />
        </label>
      ))}
      <button className="btn panel-config-reset" onClick={() => onCambiarConfig(CONFIG_POR_DEFECTO)}>
        Restablecer valores por defecto
      </button>

      {TELEMETRIA_ENCODERS_DISPONIBLE && (
        <>
          <h3 className="panel-config-titulo panel-config-titulo-mapeo">Motores (trayectoria real)</h3>
          <label className="panel-config-campo">
            <span>Rueda izquierda</span>
            <select
              className="panel-config-select"
              value={mapeoMotores.izquierda}
              onChange={e => onCambiarMapeoMotores({ ...mapeoMotores, izquierda: e.target.value })}
            >
              {PUERTOS.map(p => <option key={p} value={p}>{p.replace('out', '')}</option>)}
            </select>
          </label>
          <label className="panel-config-campo">
            <span>Rueda derecha</span>
            <select
              className="panel-config-select"
              value={mapeoMotores.derecha}
              onChange={e => onCambiarMapeoMotores({ ...mapeoMotores, derecha: e.target.value })}
            >
              {PUERTOS.map(p => <option key={p} value={p}>{p.replace('out', '')}</option>)}
            </select>
          </label>
        </>
      )}
    </div>
  );
}
