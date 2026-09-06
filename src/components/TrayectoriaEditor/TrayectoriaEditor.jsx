import { useState } from 'react';
import Canvas from './Canvas.jsx';
import ListaComandos from './ListaComandos.jsx';
import PanelConfig from './PanelConfig.jsx';
import Simulador from './Simulador.jsx';
import { useSimulacion } from './useSimulacion.js';
import { useRegistroEncoders } from './useRegistroEncoders.js';
import { useRobot } from '../../context/RobotContext.jsx';
import { CONFIG_POR_DEFECTO } from '../../lib/trayectoria/config.js';
import { TELEMETRIA_ENCODERS_DISPONIBLE } from '../../lib/trayectoria/banderas.js';
import { poseFinal, POSE_INICIAL_DEFECTO } from '../../lib/trayectoria/planificador.js';
import { reconstruirTrayectoria, errorFinalCm } from '../../lib/trayectoria/odometria.js';
import './TrayectoriaEditor.css';

const MAPEO_MOTORES_DEFECTO = { izquierda: 'outA', derecha: 'outD' };

/**
 * Editor gráfico de trayectorias. `primitivas` es la única fuente de verdad
 * de la ruta: el canvas, la lista de comandos y el simulador son vistas de
 * la misma lista, así que sincronizarlos es gratis — cualquiera que cambie
 * `primitivas`, los demás se re-renderizan solos.
 *
 * Trayectoria real vs. planeada: mientras `useRegistroEncoders` está
 * grabando, guarda la posición de encoder de los motores mapeados como
 * izquierda/derecha (panel de configuración) cada vez que llega telemetría
 * nueva. No ejecuta la ruta planeada sola — se graba mientras el robot se
 * mueve por cualquier otro medio (típicamente el control por teclado del
 * Dashboard), y acá se reconstruye por odometría y se compara.
 */
export default function TrayectoriaEditor() {
  const [primitivas, setPrimitivas] = useState([]);
  const [config, setConfig] = useState(CONFIG_POR_DEFECTO);
  const [mapeoMotores, setMapeoMotores] = useState(MAPEO_MOTORES_DEFECTO);
  const sim = useSimulacion(primitivas);
  const { telemetry } = useRobot();
  const registro = useRegistroEncoders(telemetry, mapeoMotores.izquierda, mapeoMotores.derecha);

  const trayectoriaReal =
    TELEMETRIA_ENCODERS_DISPONIBLE && registro.historial.length > 0
      ? reconstruirTrayectoria(registro.historial, POSE_INICIAL_DEFECTO, config)
      : null;

  const errorFinal = trayectoriaReal
    ? errorFinalCm(trayectoriaReal[trayectoriaReal.length - 1], poseFinal(primitivas))
    : null;

  return (
    <div className="trayectoria-editor">
      <div className="trayectoria-toolbar">
        <h2 className="section-title">Editor de trayectorias</h2>
        <div className="trayectoria-stats">
          <span>{primitivas.length} comando{primitivas.length === 1 ? '' : 's'}</span>
          <span className="trayectoria-pose">
            Robot en ({sim.pose.x.toFixed(1)}, {sim.pose.y.toFixed(1)}) cm · {sim.pose.th.toFixed(0)}°
          </span>
          {TELEMETRIA_ENCODERS_DISPONIBLE ? (
            errorFinal !== null && <span className="trayectoria-error">Error final: {errorFinal.toFixed(1)} cm</span>
          ) : (
            <span className="trayectoria-telemetria-aviso" title="El robot todavía no expone position de encoder, solo speed">
              Trayectoria real: no disponible (falta telemetría de encoders)
            </span>
          )}
        </div>

        {TELEMETRIA_ENCODERS_DISPONIBLE && (
          <div className="trayectoria-registro">
            {registro.grabando ? (
              <button className="btn btn-danger" onClick={registro.detener}>■ Detener grabación</button>
            ) : (
              <button className="btn" onClick={registro.iniciar}>● Grabar trayectoria real</button>
            )}
            {registro.historial.length > 0 && !registro.grabando && (
              <button className="btn" onClick={registro.reiniciar}>Borrar registro</button>
            )}
          </div>
        )}

        <button className="btn btn-danger" onClick={() => setPrimitivas([])} disabled={primitivas.length === 0}>
          Borrar ruta
        </button>
      </div>

      <Simulador sim={sim} deshabilitado={primitivas.length === 0} />

      <div className="trayectoria-cuerpo">
        <Canvas
          primitivas={primitivas}
          onCambiarPrimitivas={setPrimitivas}
          poseRobot={sim.pose}
          trayectoriaReal={trayectoriaReal}
        />
        <aside className="trayectoria-sidebar">
          <PanelConfig
            config={config}
            onCambiarConfig={setConfig}
            mapeoMotores={mapeoMotores}
            onCambiarMapeoMotores={setMapeoMotores}
          />
          <ListaComandos primitivas={primitivas} onCambiarPrimitivas={setPrimitivas} indiceActivo={sim.indiceActivo} />
        </aside>
      </div>
    </div>
  );
}
