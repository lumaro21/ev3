/**
 * Cinemática directa "de planificación": dada la lista de primitivas y una
 * pose inicial, calcula por dónde pasa el robot. Es el complemento de
 * `cinematica.js` (que convierte primitivas en grados de motor) — aquí en
 * cambio queremos las posiciones (x,y) para dibujar la ruta en el canvas y
 * animarla en el simulador (F4). Módulo puro, sin dependencias de UI.
 *
 * @typedef {import('./tipos.js').Primitiva} Primitiva
 * @typedef {import('./tipos.js').Pose} Pose
 */

import { normalizarAngulo } from './cinematica.js';

/** Pose donde arranca toda ruta nueva: origen del plano, mirando hacia +X. */
export const POSE_INICIAL_DEFECTO = { x: 0, y: 0, th: 0 };

// Segmentos rectos con los que se aproxima un arco al dibujarlo. Con 24 el
// ojo no distingue la curva de un arco real incluso en radios grandes.
const MUESTRAS_POR_ARCO = 24;

function avanzarPose(pose, cm) {
  const thRad = (pose.th * Math.PI) / 180;
  return { x: pose.x + cm * Math.cos(thRad), y: pose.y + cm * Math.sin(thRad), th: pose.th };
}

function girarPose(pose, grados) {
  return { x: pose.x, y: pose.y, th: normalizarAngulo(pose.th + grados) };
}

/**
 * Pose tras recorrer una `fraccion` (0 a 1) de un arco de `radioCm` y
 * `grados`, partiendo de `pose`. Con fraccion=1 da la pose final del arco;
 * con varias fracciones intermedias se obtienen los puntos para dibujar la
 * curva (ver `simularPrimitivas`).
 *
 * Geometría: el centro del arco queda siempre a 90° a la izquierda de hacia
 * donde mira el robot (si `grados` es negativo, "izquierda" con radio
 * negativo es lo mismo que "derecha" con radio positivo — por eso basta
 * invertir el signo de `r` para que la misma fórmula sirva para los dos
 * sentidos de giro). Recorrer el arco es entonces rotar, alrededor de ese
 * centro, el vector que va del centro al robot.
 *
 * Exportada (no solo interna de `simularPrimitivas`) porque el simulador
 * (`simulador.js`) la reutiliza para animar el robot punto a punto mientras
 * dura un `arco`, en vez de saltar directo a la pose final.
 */
export function puntoEnArco(pose, radioCm, grados, fraccion) {
  const thRad = (pose.th * Math.PI) / 180;
  const anguloRecorridoRad = (grados * fraccion * Math.PI) / 180;
  const r = grados >= 0 ? radioCm : -radioCm;

  const cx = pose.x - r * Math.sin(thRad);
  const cy = pose.y + r * Math.cos(thRad);

  const vx = pose.x - cx;
  const vy = pose.y - cy;
  const cos = Math.cos(anguloRecorridoRad);
  const sin = Math.sin(anguloRecorridoRad);

  return {
    x: cx + vx * cos - vy * sin,
    y: cy + vx * sin + vy * cos,
    th: normalizarAngulo(pose.th + grados * fraccion),
  };
}

/**
 * Simula toda la ruta y devuelve, por cada primitiva, la pose de inicio y
 * fin y los puntos (en cm) para dibujarla. Para `avanzar` son 2 puntos
 * (recta); para `arco`, una polilínea que aproxima la curva; `girar` y
 * `pausa` no desplazan al robot, así que su "recta" es un único punto.
 *
 * @param {Primitiva[]} primitivas
 * @param {Pose} [poseInicial]
 * @returns {{ indice: number, primitiva: Primitiva, poseInicial: Pose, poseFinal: Pose, puntos: {x:number,y:number}[] }[]}
 */
export function simularPrimitivas(primitivas, poseInicial = POSE_INICIAL_DEFECTO) {
  const segmentos = [];
  let pose = poseInicial;

  primitivas.forEach((primitiva, indice) => {
    const inicio = pose;
    let puntos;

    switch (primitiva.tipo) {
      case 'avanzar':
        pose = avanzarPose(pose, primitiva.cm);
        puntos = [inicio, pose];
        break;
      case 'girar':
        pose = girarPose(pose, primitiva.grados);
        puntos = [inicio];
        break;
      case 'arco': {
        const muestras = [];
        for (let i = 0; i <= MUESTRAS_POR_ARCO; i++) {
          muestras.push(puntoEnArco(inicio, primitiva.radioCm, primitiva.grados, i / MUESTRAS_POR_ARCO));
        }
        pose = muestras[muestras.length - 1];
        puntos = muestras;
        break;
      }
      case 'pausa':
        puntos = [inicio];
        break;
      default:
        throw new Error(`Primitiva desconocida: ${primitiva.tipo}`);
    }

    segmentos.push({ indice, primitiva, poseInicial: inicio, poseFinal: pose, puntos });
  });

  return segmentos;
}

/**
 * Pose del robot al terminar toda la ruta (o `poseInicial` si está vacía).
 *
 * @param {Primitiva[]} primitivas
 * @param {Pose} [poseInicial]
 * @returns {Pose}
 */
export function poseFinal(primitivas, poseInicial = POSE_INICIAL_DEFECTO) {
  const segmentos = simularPrimitivas(primitivas, poseInicial);
  return segmentos.length ? segmentos[segmentos.length - 1].poseFinal : poseInicial;
}
