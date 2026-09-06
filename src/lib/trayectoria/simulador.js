/**
 * Temporización de la simulación: cuánto tarda cada primitiva y dónde está
 * el robot en cualquier instante de la reproducción. Módulo puro — no sabe
 * nada de `requestAnimationFrame` ni de React, eso vive en el hook
 * `useSimulacion` que usa la UI.
 *
 * Nota sobre las velocidades: son de referencia, para que la animación se
 * vea a un ritmo razonable — no representan la velocidad real del robot
 * (eso depende de la `potencia` configurada y de la fricción, que no
 * podemos derivar solo de un porcentaje). El slider de velocidad del
 * simulador multiplica sobre esta base.
 *
 * @typedef {import('./tipos.js').Primitiva} Primitiva
 * @typedef {import('./tipos.js').Pose} Pose
 */

import { normalizarAngulo } from './cinematica.js';
import { simularPrimitivas, puntoEnArco, POSE_INICIAL_DEFECTO } from './planificador.js';

export const VELOCIDAD_LINEAL_CM_S = 20; // cm/s de referencia para animar "avanzar"
export const VELOCIDAD_ANGULAR_GRADOS_S = 90; // °/s de referencia para animar "girar"/"arco"

/**
 * Cuánto tarda una primitiva en la animación, en milisegundos. Un `arco` se
 * temporiza por el ángulo recorrido (igual que `girar`), no por el radio:
 * así un radio más grande no lo vuelve instantáneo cuando el ángulo es
 * chico, y con radio 0 coincide exactamente con `girar` — consistente con
 * cómo `cinematica.js` ya trata a `calcularArco(0, …)` como un giro puro.
 *
 * @param {Primitiva} primitiva
 * @returns {number} ms
 */
export function duracionPrimitivaMs(primitiva) {
  switch (primitiva.tipo) {
    case 'avanzar':
      return (Math.abs(primitiva.cm) / VELOCIDAD_LINEAL_CM_S) * 1000;
    case 'girar':
      return (Math.abs(primitiva.grados) / VELOCIDAD_ANGULAR_GRADOS_S) * 1000;
    case 'arco':
      return (Math.abs(primitiva.grados) / VELOCIDAD_ANGULAR_GRADOS_S) * 1000;
    case 'pausa':
      return primitiva.ms;
    default:
      throw new Error(`Primitiva desconocida: ${primitiva.tipo}`);
  }
}

/**
 * @typedef {{ indice: number, primitiva: Primitiva, poseInicial: Pose, poseFinal: Pose, puntos: {x:number,y:number}[], inicioMs: number, duracionMs: number, finMs: number }} TramoTemporizado
 */

/**
 * Línea de tiempo de toda la ruta: cada primitiva con su ventana de tiempo
 * (`inicioMs`..`finMs`) además de lo que ya calcula `simularPrimitivas`
 * (poses y puntos). Se recalcula entera cada vez que cambia la ruta o la
 * `config` de velocidades — es barato y evita mantener un caché a mano.
 *
 * @param {Primitiva[]} primitivas
 * @param {Pose} [poseInicial]
 * @returns {TramoTemporizado[]}
 */
export function construirLineaDeTiempo(primitivas, poseInicial = POSE_INICIAL_DEFECTO) {
  let acumuladoMs = 0;
  return simularPrimitivas(primitivas, poseInicial).map(segmento => {
    const duracionMs = duracionPrimitivaMs(segmento.primitiva);
    const item = { ...segmento, inicioMs: acumuladoMs, duracionMs, finMs: acumuladoMs + duracionMs };
    acumuladoMs += duracionMs;
    return item;
  });
}

/**
 * @param {TramoTemporizado[]} lineaDeTiempo
 * @returns {number} ms
 */
export function duracionTotalMs(lineaDeTiempo) {
  return lineaDeTiempo.length ? lineaDeTiempo[lineaDeTiempo.length - 1].finMs : 0;
}

/**
 * Pose del robot dentro de un tramo, a una `fraccion` (0 a 1) de su
 * duración. Cada primitiva interpola distinto: `avanzar` es una recta,
 * `girar` interpola el ángulo (usando el valor SIN normalizar de la
 * primitiva, para que un giro de 270° gire para el lado correcto en vez de
 * "saltar" por el atajo de -90°), `arco` reutiliza el muestreo del
 * planificador, y `pausa` deja al robot quieto.
 *
 * @param {TramoTemporizado} tramo
 * @param {number} fraccion 0 a 1
 * @returns {Pose}
 */
function poseEnFraccionDeTramo(tramo, fraccion) {
  const { primitiva, poseInicial: p0, poseFinal: p1 } = tramo;
  switch (primitiva.tipo) {
    case 'avanzar':
      return { x: p0.x + (p1.x - p0.x) * fraccion, y: p0.y + (p1.y - p0.y) * fraccion, th: p0.th };
    case 'girar':
      return { x: p0.x, y: p0.y, th: normalizarAngulo(p0.th + primitiva.grados * fraccion) };
    case 'arco':
      return puntoEnArco(p0, primitiva.radioCm, primitiva.grados, fraccion);
    case 'pausa':
      return { x: p0.x, y: p0.y, th: p0.th };
    default:
      throw new Error(`Primitiva desconocida: ${primitiva.tipo}`);
  }
}

/**
 * Pose del robot y comando activo en el instante `tMs` de la reproducción.
 * `tMs` se recorta al rango válido, así que sirve pasar cualquier valor
 * (incluso negativo o más allá del final) sin romper nada.
 *
 * @param {TramoTemporizado[]} lineaDeTiempo
 * @param {number} tMs
 * @param {Pose} [poseInicial]
 * @returns {{ pose: Pose, indiceActivo: number|null }} `indiceActivo` es `null` si la ruta está vacía
 */
export function poseEnInstante(lineaDeTiempo, tMs, poseInicial = POSE_INICIAL_DEFECTO) {
  if (lineaDeTiempo.length === 0) return { pose: poseInicial, indiceActivo: null };

  const total = duracionTotalMs(lineaDeTiempo);
  const t = Math.min(Math.max(tMs, 0), total);

  const tramo = lineaDeTiempo.find(item => t < item.finMs) ?? lineaDeTiempo[lineaDeTiempo.length - 1];
  const fraccion = tramo.duracionMs === 0 ? 1 : (t - tramo.inicioMs) / tramo.duracionMs;

  return { pose: poseEnFraccionDeTramo(tramo, fraccion), indiceActivo: tramo.indice };
}
