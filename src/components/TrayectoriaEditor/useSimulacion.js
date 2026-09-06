import { useEffect, useRef, useState } from 'react';
import { construirLineaDeTiempo, duracionTotalMs, poseEnInstante } from '../../lib/trayectoria/simulador.js';

/**
 * Motor de reproducción del simulador: avanza `tiempoMs` con
 * `requestAnimationFrame` mientras `reproduciendo` es true, y expone la
 * pose del robot y el índice del comando activo en ese instante. Vive en un
 * hook (no en `simulador.js`) porque acá sí depende de React y del reloj
 * del navegador — `simulador.js` se queda puro y testeable sin DOM.
 *
 * @param {import('../../lib/trayectoria/tipos.js').Primitiva[]} primitivas
 */
export function useSimulacion(primitivas) {
  const [reproduciendo, setReproduciendo] = useState(false);
  const [tiempoMs, setTiempoMs] = useState(0);
  const [velocidad, setVelocidad] = useState(1);
  const frameIdRef = useRef(null);
  const ultimoFrameRef = useRef(null);

  const lineaDeTiempo = construirLineaDeTiempo(primitivas);
  const totalMs = duracionTotalMs(lineaDeTiempo);

  // Si la ruta se editó mientras estaba pausada y ahora es más corta, no
  // dejamos el cabezal de reproducción apuntando más allá del final.
  useEffect(() => {
    setTiempoMs(t => Math.min(t, totalMs));
  }, [totalMs]);

  useEffect(() => {
    if (!reproduciendo) return undefined;
    ultimoFrameRef.current = performance.now();

    function tick(ahora) {
      const deltaMs = ahora - ultimoFrameRef.current;
      ultimoFrameRef.current = ahora;
      setTiempoMs(t => t + deltaMs * velocidad);
      frameIdRef.current = requestAnimationFrame(tick);
    }

    frameIdRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameIdRef.current);
  }, [reproduciendo, velocidad]);

  // Al llegar al final, pausa sola y recorta el cabezal exactamente al
  // final — si no, como cada frame puede pasarse por unos ms (más notorio
  // a velocidades altas), el cronómetro quedaría mostrando más tiempo del
  // que dura la ruta.
  useEffect(() => {
    if (reproduciendo && tiempoMs >= totalMs) {
      setReproduciendo(false);
      setTiempoMs(totalMs);
    }
  }, [tiempoMs, totalMs, reproduciendo]);

  const { pose, indiceActivo } = poseEnInstante(lineaDeTiempo, tiempoMs);

  function irA(ms) {
    setReproduciendo(false);
    setTiempoMs(Math.min(Math.max(ms, 0), totalMs));
  }

  function pasoAdelante() {
    setReproduciendo(false);
    const siguiente = lineaDeTiempo[(indiceActivo ?? -1) + 1];
    setTiempoMs(siguiente ? siguiente.inicioMs : totalMs);
  }

  function pasoAtras() {
    setReproduciendo(false);
    const actual = lineaDeTiempo[indiceActivo];
    // Si ya estamos en el arranque del paso actual, retrocedemos al anterior;
    // si no, un "paso atrás" simplemente vuelve al inicio del paso en curso.
    if (actual && tiempoMs > actual.inicioMs + 1) {
      setTiempoMs(actual.inicioMs);
    } else {
      const anterior = lineaDeTiempo[(indiceActivo ?? lineaDeTiempo.length) - 1];
      setTiempoMs(anterior ? anterior.inicioMs : 0);
    }
  }

  function detener() {
    setReproduciendo(false);
    setTiempoMs(0);
  }

  return {
    reproduciendo,
    tiempoMs,
    totalMs,
    velocidad,
    setVelocidad,
    pose,
    indiceActivo,
    alternar: () => setReproduciendo(r => !r),
    irA,
    pasoAdelante,
    pasoAtras,
    detener,
  };
}
