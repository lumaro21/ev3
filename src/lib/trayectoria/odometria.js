/**
 * Odometría inversa: reconstruye la pose del robot (x, y, rumbo) a partir de
 * lo que giraron realmente los motores, según lectura de encoders.
 *
 * Es la operación inversa a la cinemática (`cinematica.js`): en vez de
 * "quiero moverme así, ¿cuánto giran los motores?", aquí es "los motores
 * giraron esto, ¿dónde quedó el robot?". Módulo puro, sin dependencias de
 * UI ni de la conexión al robot — se le pasan los grados leídos y ya.
 *
 * @typedef {import('./tipos.js').Config} Config
 * @typedef {import('./tipos.js').Pose} Pose
 */

import { gradosMotorPorCm, normalizarAngulo } from './cinematica.js';

/**
 * Calcula la nueva pose a partir de una pose anterior y de lo que giraron
 * los motores (en grados de encoder) desde esa pose.
 *
 * Deducción: cada rueda avanzó Δs = Δgrados / gradosPorCm centímetros. El
 * desplazamiento del centro del robot es el promedio de ambas ruedas, y el
 * giro Δθ sale de la diferencia entre ruedas repartida entre el ancho de vía
 * (si la derecha avanzó más que la izquierda, el robot rotó hacia la
 * izquierda). Para no acumular error en curvas se usa el rumbo *a mitad de
 * camino* (θ + Δθ/2) al proyectar el desplazamiento sobre x/y, en vez del
 * rumbo inicial o final — es la misma idea que integrar con el punto medio.
 *
 * @param {number} deltaGradosIzq grados que giró el motor izquierdo desde la pose anterior
 * @param {number} deltaGradosDer grados que giró el motor derecho desde la pose anterior
 * @param {Pose} poseAnterior
 * @param {Config} config
 * @returns {Pose} nueva pose
 */
export function odometriaInversa(deltaGradosIzq, deltaGradosDer, poseAnterior, config) {
  const gradCm = gradosMotorPorCm(config.diametroRuedaCm);

  const deltaSIzqCm = deltaGradosIzq / gradCm;
  const deltaSDerCm = deltaGradosDer / gradCm;

  const deltaSCm = (deltaSIzqCm + deltaSDerCm) / 2;
  const deltaThetaRad = (deltaSDerCm - deltaSIzqCm) / config.anchoViaCm;

  const thRad = (poseAnterior.th * Math.PI) / 180;
  const thMedioRad = thRad + deltaThetaRad / 2;

  const x = poseAnterior.x + deltaSCm * Math.cos(thMedioRad);
  const y = poseAnterior.y + deltaSCm * Math.sin(thMedioRad);
  const th = normalizarAngulo(poseAnterior.th + (deltaThetaRad * 180) / Math.PI);

  return { x, y, th };
}

/**
 * Aplica `odometriaInversa` sobre una serie de lecturas de encoder
 * (grados acumulados, no deltas) y devuelve la pose en cada paso, empezando
 * en `poseInicial`. Útil para dibujar la trayectoria real completa a partir
 * del historial de telemetría.
 *
 * @param {{ izquierda: number, derecha: number }[]} lecturasAcumuladas grados acumulados de cada motor, una entrada por muestra
 * @param {Pose} poseInicial
 * @param {Config} config
 * @returns {Pose[]} una pose por cada lectura, incluyendo la inicial en el índice 0
 */
export function reconstruirTrayectoria(lecturasAcumuladas, poseInicial, config) {
  const poses = [poseInicial];
  let anteriorIzq = 0;
  let anteriorDer = 0;

  for (const lectura of lecturasAcumuladas) {
    const deltaIzq = lectura.izquierda - anteriorIzq;
    const deltaDer = lectura.derecha - anteriorDer;
    poses.push(odometriaInversa(deltaIzq, deltaDer, poses[poses.length - 1], config));
    anteriorIzq = lectura.izquierda;
    anteriorDer = lectura.derecha;
  }

  return poses;
}

/**
 * Distancia en línea recta entre dónde terminó el robot según la odometría
 * real y dónde debería haber terminado según lo planeado. Es la métrica que
 * se muestra junto a la trayectoria real superpuesta en el canvas.
 *
 * @param {Pose} poseReal
 * @param {Pose} posePlaneada
 * @returns {number} cm
 */
export function errorFinalCm(poseReal, posePlaneada) {
  return Math.hypot(poseReal.x - posePlaneada.x, poseReal.y - posePlaneada.y);
}
