import './Simulador.css';

const VELOCIDADES = [0.5, 1, 2, 5];

function formatoSegundos(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Controles de reproducción del simulador. No calcula nada — es una vista
 * de lo que devuelve `useSimulacion` (ver `TrayectoriaEditor.jsx`).
 */
export default function Simulador({ sim, deshabilitado }) {
  return (
    <div className="simulador">
      <button className="btn" onClick={sim.pasoAtras} disabled={deshabilitado} title="Paso atrás">
        ⏮
      </button>
      <button
        className="btn btn-primary"
        onClick={sim.alternar}
        disabled={deshabilitado || sim.totalMs === 0}
        title={sim.reproduciendo ? 'Pausar' : 'Reproducir'}
      >
        {sim.reproduciendo ? '⏸ Pausar' : '▶ Reproducir'}
      </button>
      <button className="btn" onClick={sim.pasoAdelante} disabled={deshabilitado} title="Paso adelante">
        ⏭
      </button>
      <button className="btn" onClick={sim.detener} disabled={deshabilitado} title="Detener y volver al inicio">
        ■
      </button>

      <input
        className="simulador-progreso"
        type="range"
        min={0}
        max={sim.totalMs || 1}
        step={1}
        value={Math.min(sim.tiempoMs, sim.totalMs || 1)}
        onChange={e => sim.irA(Number(e.target.value))}
        disabled={deshabilitado || sim.totalMs === 0}
      />
      <span className="simulador-tiempo">
        {formatoSegundos(sim.tiempoMs)} / {formatoSegundos(sim.totalMs)}
      </span>

      <label className="simulador-velocidad">
        Velocidad
        <select value={sim.velocidad} onChange={e => sim.setVelocidad(Number(e.target.value))}>
          {VELOCIDADES.map(v => (
            <option key={v} value={v}>{v}×</option>
          ))}
        </select>
      </label>
    </div>
  );
}
