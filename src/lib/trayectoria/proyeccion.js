/**
 * Proyección mundo (cm, Y hacia arriba) ↔ pantalla (px, Y hacia abajo).
 *
 * El canvas HTML crece hacia abajo (Y+ = más abajo en la pantalla), pero el
 * plano del robot es el cartesiano de siempre (Y+ = adelante/arriba). Toda
 * la app pasa por aquí para convertir entre los dos: así ningún otro
 * archivo tiene que acordarse de invertir un signo de Y "a mano".
 *
 * @typedef {{ panXPx: number, panYPx: number, pxPorCm: number }} Camara
 *   panXPx/panYPx: en qué píxel de pantalla cae el origen del mundo (0,0).
 *   pxPorCm: nivel de zoom, píxeles de pantalla por cada cm del mundo.
 */

/**
 * @param {Camara} camara
 * @returns {{
 *   mundoAPantalla: (xCm: number, yCm: number) => { x: number, y: number },
 *   pantallaAMundo: (xPx: number, yPx: number) => { x: number, y: number },
 * }}
 */
export function crearProyeccion(camara) {
  const { panXPx, panYPx, pxPorCm } = camara;
  return {
    mundoAPantalla(xCm, yCm) {
      return { x: panXPx + xCm * pxPorCm, y: panYPx - yCm * pxPorCm };
    },
    pantallaAMundo(xPx, yPx) {
      return { x: (xPx - panXPx) / pxPorCm, y: -(yPx - panYPx) / pxPorCm };
    },
  };
}

/** Zoom por defecto: 10 px de pantalla por cada cm del mundo. */
export const PX_POR_CM_DEFECTO = 10;
