/**
 * Traducción entre "puntos que el usuario dibuja en el canvas" y "primitivas"
 * (la fuente única de verdad). El canvas nunca guarda su propio estado de
 * ruta: cada interacción (agregar, arrastrar, borrar un punto) recalcula la
 * lista de primitivas con las funciones de aquí.
 *
 * Nota de alcance (F2): un waypoint = fin de un `avanzar`. Cada `girar` que
 * hace falta para encarar el siguiente punto se agrega automáticamente justo
 * antes de su `avanzar` ("el tramo de llegada" de ese waypoint). Los `arco`
 * y `pausa` se dibujan igual (ver `planificador.js`) pero no son puntos
 * arrastrables — no hay una única forma obvia de "mover" un arco con un
 * solo punto.
 *
 * Importante: `agregarWaypoint`/`moverWaypoint`/`eliminarWaypoint` son
 * QUIRÚRGICAS — solo reescriben el/los tramo(s) de llegada afectados
 * (como mucho un `girar`+`avanzar` por waypoint tocado). Cualquier `arco` o
 * `pausa` que haya en otra parte de la lista se conserva intacto, con sus
 * mismos parámetros — igual que sucedería en el robot real, si el tramo que
 * viene ANTES de un arco cambia, el arco se sigue ejecutando con el mismo
 * radio y ángulo, simplemente arranca desde donde lo deje el tramo anterior.
 * Por eso, al mover o borrar un punto, todos los waypoints *posteriores* se
 * "re-apuntan" para seguir cayendo en su misma posición absoluta (como en
 * cualquier editor de puntos), pero su rumbo de llegada puede terminar
 * siendo distinto al de antes — es el precio de no tocar los arcos.
 *
 * @typedef {import('./tipos.js').Primitiva} Primitiva
 * @typedef {import('./tipos.js').Pose} Pose
 */

import { normalizarAngulo } from './cinematica.js';
import { simularPrimitivas, poseFinal, POSE_INICIAL_DEFECTO } from './planificador.js';

// Por debajo de este giro no vale la pena emitir un "girar": sería ruido en
// la lista de comandos (p.ej. un punto que sigue casi la misma dirección).
const EPSILON_GRADOS = 0.01;

/**
 * El `girar` (si hace falta) + `avanzar` que llevan de `pose` a `punto`.
 * Es el bloque mínimo con el que se construye o repara un tramo de llegada.
 *
 * @param {Pose} pose
 * @param {{x:number,y:number}} punto
 * @returns {Primitiva[]} 0, 1 o 2 primitivas (vacío si `punto` coincide con `pose`)
 */
function tramoHaciaPunto(pose, punto) {
  const dx = punto.x - pose.x;
  const dy = punto.y - pose.y;
  const distancia = Math.hypot(dx, dy);
  if (distancia === 0) return [];

  const tramo = [];
  const rumboObjetivo = (Math.atan2(dy, dx) * 180) / Math.PI;
  const giro = normalizarAngulo(rumboObjetivo - pose.th);
  if (Math.abs(giro) > EPSILON_GRADOS) tramo.push({ tipo: 'girar', grados: giro });
  tramo.push({ tipo: 'avanzar', cm: distancia });
  return tramo;
}

/**
 * Reemplaza únicamente el tramo de llegada del waypoint `indiceWaypoint`
 * (su `girar` previo, si existe, más su `avanzar`) por uno nuevo que
 * termina en `objetivo`. Todo lo anterior y lo posterior a ese tramo queda
 * exactamente igual, arcos y pausas incluidos.
 *
 * @param {Primitiva[]} primitivas
 * @param {{x:number,y:number,indicePrimitiva:number}[]} puntos waypoints ya calculados de `primitivas`
 * @param {number} indiceWaypoint
 * @param {{x:number,y:number}} objetivo
 * @param {Pose} poseInicial
 * @returns {Primitiva[]}
 */
function reconstruirTramoHaciaWaypoint(primitivas, puntos, indiceWaypoint, objetivo, poseInicial) {
  const idxAvanzar = puntos[indiceWaypoint].indicePrimitiva;
  const hayGirarPrevio = idxAvanzar > 0 && primitivas[idxAvanzar - 1].tipo === 'girar';
  const idxInicioTramo = hayGirarPrevio ? idxAvanzar - 1 : idxAvanzar;

  // Todo lo previo al tramo no se toca, así que su pose de salida es estable:
  // basta con simularlo tal cual está para saber dónde arranca el tramo nuevo.
  const poseAntes = poseFinal(primitivas.slice(0, idxInicioTramo), poseInicial);
  const nuevoTramo = tramoHaciaPunto(poseAntes, objetivo);

  return [...primitivas.slice(0, idxInicioTramo), ...nuevoTramo, ...primitivas.slice(idxAvanzar + 1)];
}

/**
 * Construye los `girar`+`avanzar` que hacen que el robot visite, en orden,
 * cada punto de `puntos`, empezando en `poseInicial`. Reconstruye TODA la
 * lista desde cero (a diferencia de `agregarWaypoint`/`moverWaypoint`/
 * `eliminarWaypoint`) — útil para construir una ruta nueva de una sola vez
 * (p. ej. al importar una lista plana de puntos), pero no para editar una
 * ruta que ya tiene arcos o pausas, porque los descartaría.
 *
 * @param {{x:number,y:number}[]} puntos
 * @param {Pose} [poseInicial]
 * @returns {Primitiva[]}
 */
export function primitivasDesdeWaypoints(puntos, poseInicial = POSE_INICIAL_DEFECTO) {
  const primitivas = [];
  let pose = { x: poseInicial.x, y: poseInicial.y, th: poseInicial.th };

  for (const punto of puntos) {
    const tramo = tramoHaciaPunto(pose, punto);
    if (tramo.length === 0) continue;
    primitivas.push(...tramo);
    const giro = tramo.find(p => p.tipo === 'girar');
    pose = { x: punto.x, y: punto.y, th: giro ? normalizarAngulo(pose.th + giro.grados) : pose.th };
  }

  return primitivas;
}

/**
 * Extrae de la lista de primitivas los puntos arrastrables del canvas: la
 * posición del robot al terminar cada `avanzar`.
 *
 * @param {Primitiva[]} primitivas
 * @param {Pose} [poseInicial]
 * @returns {{x:number, y:number, indicePrimitiva:number}[]}
 */
export function waypointsDesdePrimitivas(primitivas, poseInicial = POSE_INICIAL_DEFECTO) {
  return simularPrimitivas(primitivas, poseInicial)
    .filter(segmento => segmento.primitiva.tipo === 'avanzar')
    .map(segmento => ({ x: segmento.poseFinal.x, y: segmento.poseFinal.y, indicePrimitiva: segmento.indice }));
}

/**
 * Agrega un waypoint nuevo al final de la ruta (lo que hace un clic en
 * espacio vacío del canvas). Solo añade primitivas al final — nunca toca
 * nada anterior.
 *
 * @param {Primitiva[]} primitivas
 * @param {{x:number,y:number}} nuevaPos
 * @param {Pose} [poseInicial]
 * @returns {Primitiva[]}
 */
export function agregarWaypoint(primitivas, nuevaPos, poseInicial = POSE_INICIAL_DEFECTO) {
  const pose = poseFinal(primitivas, poseInicial);
  return [...primitivas, ...tramoHaciaPunto(pose, nuevaPos)];
}

/**
 * Mueve el waypoint `indiceWaypoint` a `nuevaPos`. Reescribe su tramo de
 * llegada y, en cascada, el de cada waypoint posterior (para que sigan
 * cayendo en su misma posición absoluta) — pero nunca toca primitivas que
 * no sean el `girar`/`avanzar` propio de un waypoint, así que cualquier
 * `arco`/`pausa` de la ruta sobrevive intacto.
 *
 * @param {Primitiva[]} primitivas
 * @param {number} indiceWaypoint
 * @param {{x:number,y:number}} nuevaPos
 * @param {Pose} [poseInicial]
 * @returns {Primitiva[]}
 */
export function moverWaypoint(primitivas, indiceWaypoint, nuevaPos, poseInicial = POSE_INICIAL_DEFECTO) {
  const puntosOriginales = waypointsDesdePrimitivas(primitivas, poseInicial);
  if (indiceWaypoint < 0 || indiceWaypoint >= puntosOriginales.length) return primitivas;

  let resultado = primitivas;
  for (let i = indiceWaypoint; i < puntosOriginales.length; i++) {
    const objetivo = i === indiceWaypoint ? nuevaPos : { x: puntosOriginales[i].x, y: puntosOriginales[i].y };
    const puntosActuales = waypointsDesdePrimitivas(resultado, poseInicial);
    resultado = reconstruirTramoHaciaWaypoint(resultado, puntosActuales, i, objetivo, poseInicial);
  }
  return resultado;
}

/**
 * Elimina el waypoint `indiceWaypoint` (doble clic en el canvas). Igual que
 * `moverWaypoint`, re-apunta en cascada los waypoints posteriores a su
 * posición absoluta original sin tocar arcos ni pausas.
 *
 * @param {Primitiva[]} primitivas
 * @param {number} indiceWaypoint
 * @param {Pose} [poseInicial]
 * @returns {Primitiva[]}
 */
export function eliminarWaypoint(primitivas, indiceWaypoint, poseInicial = POSE_INICIAL_DEFECTO) {
  const puntosOriginales = waypointsDesdePrimitivas(primitivas, poseInicial);
  if (indiceWaypoint < 0 || indiceWaypoint >= puntosOriginales.length) return primitivas;

  const idxAvanzar = puntosOriginales[indiceWaypoint].indicePrimitiva;
  const hayGirarPrevio = idxAvanzar > 0 && primitivas[idxAvanzar - 1].tipo === 'girar';
  const idxInicioTramo = hayGirarPrevio ? idxAvanzar - 1 : idxAvanzar;

  let resultado = [...primitivas.slice(0, idxInicioTramo), ...primitivas.slice(idxAvanzar + 1)];

  for (let i = indiceWaypoint; i < puntosOriginales.length - 1; i++) {
    const objetivo = { x: puntosOriginales[i + 1].x, y: puntosOriginales[i + 1].y };
    const puntosActuales = waypointsDesdePrimitivas(resultado, poseInicial);
    resultado = reconstruirTramoHaciaWaypoint(resultado, puntosActuales, i, objetivo, poseInicial);
  }

  return resultado;
}

/**
 * Ajusta `objetivo` al ángulo (múltiplo de `anguloGrados`) y distancia
 * (múltiplo de `distanciaCm`) más cercanos, medidos desde `anterior`. Es el
 * snap que se activa manteniendo Shift al agregar o arrastrar un punto.
 *
 * @param {{x:number,y:number}} anterior
 * @param {{x:number,y:number}} objetivo
 * @param {{ anguloGrados?: number, distanciaCm?: number }} [paso]
 * @returns {{x:number,y:number}}
 */
export function snapRelativoAAnterior(anterior, objetivo, paso = {}) {
  const anguloGrados = paso.anguloGrados ?? 45;
  const distanciaCm = paso.distanciaCm ?? 5;

  const dx = objetivo.x - anterior.x;
  const dy = objetivo.y - anterior.y;
  const distancia = Math.hypot(dx, dy);
  if (distancia === 0) return { x: anterior.x, y: anterior.y };

  const pasoAnguloRad = (anguloGrados * Math.PI) / 180;
  const anguloSnapRad = Math.round(Math.atan2(dy, dx) / pasoAnguloRad) * pasoAnguloRad;
  const distanciaSnap = Math.round(distancia / distanciaCm) * distanciaCm;

  return {
    x: anterior.x + distanciaSnap * Math.cos(anguloSnapRad),
    y: anterior.y + distanciaSnap * Math.sin(anguloSnapRad),
  };
}
