import { useEffect, useRef, useState } from 'react';

/**
 * Graba, mientras `grabando` es true, la posición de encoder de dos motores
 * (izquierda/derecha) cada vez que llega telemetría nueva — es lo que
 * alimenta a `reconstruirTrayectoria` (odometria.js) para dibujar la
 * trayectoria real. No ejecuta la ruta planeada por sí solo: se usa junto a
 * cualquier forma de mover el robot ya existente en la app (el control por
 * teclado del Dashboard, por ejemplo), grabando lo que el robot recorre.
 *
 * Las lecturas se guardan relativas al momento en que se apretó "grabar"
 * (no al 0 absoluto del encoder, que puede traer arrastre de sesiones
 * previas), para que la trayectoria reconstruida arranque siempre en el
 * origen del canvas.
 *
 * @param {{motors: Record<string, {position:number}>}} telemetry de useRobot()
 * @param {string} puertoIzquierda "outA".."outD"
 * @param {string} puertoDerecha "outA".."outD"
 */
export function useRegistroEncoders(telemetry, puertoIzquierda, puertoDerecha) {
  const [grabando, setGrabando] = useState(false);
  const [historial, setHistorial] = useState([]);
  const origenRef = useRef(null);

  const claveIzq = puertoIzquierda.replace('out', '');
  const claveDer = puertoDerecha.replace('out', '');
  const posIzq = telemetry.motors[claveIzq]?.position ?? 0;
  const posDer = telemetry.motors[claveDer]?.position ?? 0;

  useEffect(() => {
    if (!grabando) return;
    if (!origenRef.current) origenRef.current = { izquierda: posIzq, derecha: posDer };
    setHistorial(h => [
      ...h,
      { izquierda: posIzq - origenRef.current.izquierda, derecha: posDer - origenRef.current.derecha },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grabando, posIzq, posDer]);

  function iniciar() {
    origenRef.current = null;
    setHistorial([]);
    setGrabando(true);
  }

  function detener() {
    setGrabando(false);
  }

  function reiniciar() {
    origenRef.current = null;
    setHistorial([]);
  }

  return { grabando, historial, iniciar, detener, reiniciar };
}
