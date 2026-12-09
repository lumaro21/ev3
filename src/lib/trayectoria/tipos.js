/**
 * Tipos compartidos del editor de trayectorias.
 *
 * No hay TypeScript en este proyecto, así que documentamos las formas con
 * JSDoc: el editor sigue dando autocompletado y comprobación de tipos en
 * VSCode, pero el archivo se ejecuta como JS normal en Vite.
 */

/**
 * Una primitiva de movimiento. Una trayectoria es simplemente un array de
 * `Primitiva`; el canvas, la lista de comandos, el simulador y el generador
 * de comandos al motor son todos "vistas" de ese mismo array.
 *
 * @typedef {
 *   | { tipo: 'avanzar', cm: number }
 *   | { tipo: 'girar', grados: number }
 *   | { tipo: 'arco', radioCm: number, grados: number }
 *   | { tipo: 'pausa', ms: number }
 * } Primitiva
 */

/**
 * Parámetros físicos del robot y de calibración. Todo valor que dependa del
 * hardware concreto vive aquí — nunca como número suelto en el código.
 *
 * @typedef {Object} Config
 * @property {number} diametroRuedaCm   Diámetro de la rueda (D), cm. Default 5.6.
 * @property {number} anchoViaCm        Distancia entre ruedas (E), cm. Default 12.0.
 * @property {number} factorCalibracion Corrección empírica (k) por deslizamiento. Default 1.0.
 * @property {number} potencia          Potencia de motor usada al ejecutar (%). Default 40.
 */

/**
 * Pose 2D del robot sobre el plano. `th` (theta) es el rumbo en grados,
 * normalizado siempre al rango (-180, 180].
 *
 * @typedef {Object} Pose
 * @property {number} x
 * @property {number} y
 * @property {number} th
 */

export {};
