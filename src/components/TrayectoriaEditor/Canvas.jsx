import { useEffect, useRef, useState } from 'react';
import { crearProyeccion, PX_POR_CM_DEFECTO } from '../../lib/trayectoria/proyeccion.js';
import { simularPrimitivas, POSE_INICIAL_DEFECTO } from '../../lib/trayectoria/planificador.js';
import {
  agregarWaypoint,
  moverWaypoint,
  eliminarWaypoint,
  waypointsDesdePrimitivas,
  snapRelativoAAnterior,
} from '../../lib/trayectoria/waypoints.js';
import './Canvas.css';

// Colores fijos (no leemos las variables CSS del tema porque el canvas 2D
// no las entiende): calcados de las mismas variables de App.css para que el
// editor se vea consistente con el resto de la app.
const COLOR_FONDO = '#1e1e1e';
const COLOR_GRID = '#3e3e42';
const COLOR_EJE = '#5a5a60';
const COLOR_TEXTO = '#888888';
const COLOR_RUTA_AVANZAR = '#007acc';
const COLOR_RUTA_ARCO = '#cca700';
const COLOR_PUNTO = '#007acc';
const COLOR_PUNTO_ARRASTRANDO = '#4ec94e';
const COLOR_ROBOT = '#4ec94e';
const COLOR_TRAYECTORIA_REAL = '#e05252';

const PASO_GRID_CM = 10; // separación de la rejilla y de sus etiquetas
const RADIO_PUNTO_PX = 6;
const RADIO_DETECCION_PX = 12; // margen de clic más generoso que el punto dibujado
const ZOOM_MIN = 2;
const ZOOM_MAX = 60;
const FACTOR_ZOOM_RUEDA = 1.1;

/**
 * Canvas del editor de trayectorias: dibuja la rejilla en cm, la ruta y los
 * waypoints, y traduce los gestos del usuario (clic, arrastre, doble clic,
 * rueda, paneo) a cambios sobre `primitivas` — nunca guarda su propia copia
 * de la ruta, todo pasa por `onCambiarPrimitivas`.
 *
 * Nota de alcance (F2): los waypoints arrastrables son los puntos finales de
 * cada `avanzar` (ver `waypoints.js`). Si la ruta ya tiene `arco`/`pausa`
 * (por ejemplo escritos a mano en la lista de comandos, o importados de un
 * JSON), se dibujan igual y se conservan intactos: agregar/mover/borrar un
 * waypoint solo reescribe el `girar`+`avanzar` de los waypoints afectados
 * (ver `agregarWaypoint`/`moverWaypoint`/`eliminarWaypoint`), nunca toca un
 * arco o una pausa.
 *
 * `trayectoriaReal` (opcional) es la ruta reconstruida por odometría a
 * partir de encoders reales — se dibuja superpuesta en rojo cuando hay
 * datos. Ver `banderas.js` sobre por qué hoy siempre llega `null`.
 */
export default function Canvas({ primitivas, onCambiarPrimitivas, poseRobot, trayectoriaReal }) {
  const canvasRef = useRef(null);
  const contenedorRef = useRef(null);
  const camaraInicializada = useRef(false);

  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  const [camara, setCamara] = useState({ panXPx: 0, panYPx: 0, pxPorCm: PX_POR_CM_DEFECTO });
  const [arrastre, setArrastre] = useState(null);

  const puntos = waypointsDesdePrimitivas(primitivas);
  const segmentos = simularPrimitivas(primitivas);
  const proyeccion = crearProyeccion(camara);

  // Mantiene el canvas del tamaño real de su contenedor (incluye HiDPI).
  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!contenedor) return undefined;
    const observador = new ResizeObserver(entradas => {
      const { width, height } = entradas[0].contentRect;
      setTamano({ ancho: width, alto: height });
    });
    observador.observe(contenedor);
    return () => observador.disconnect();
  }, []);

  // Centra la cámara una sola vez, apenas conocemos el tamaño real del canvas.
  useEffect(() => {
    if (camaraInicializada.current || tamano.ancho === 0) return;
    camaraInicializada.current = true;
    setCamara(c => ({ ...c, panXPx: tamano.ancho / 2, panYPx: tamano.alto * 0.75 }));
  }, [tamano]);

  // El zoom con la rueda necesita `preventDefault` para no scrollear la
  // página, y React marca los listeners de "wheel" como pasivos por
  // defecto — hay que engancharlo a mano para que funcione.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const manejar = e => manejarRueda(e);
    canvas.addEventListener('wheel', manejar, { passive: false });
    return () => canvas.removeEventListener('wheel', manejar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    dibujar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tamano, camara, primitivas, arrastre, poseRobot, trayectoriaReal]);

  function dibujar() {
    const canvas = canvasRef.current;
    if (!canvas || tamano.ancho === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = tamano.ancho * dpr;
    canvas.height = tamano.alto * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = COLOR_FONDO;
    ctx.fillRect(0, 0, tamano.ancho, tamano.alto);

    dibujarGrilla(ctx);
    dibujarRuta(ctx);
    dibujarTrayectoriaReal(ctx);
    dibujarRobot(ctx);
    dibujarWaypoints(ctx);
  }

  function dibujarGrilla(ctx) {
    const esquinaA = proyeccion.pantallaAMundo(0, 0);
    const esquinaB = proyeccion.pantallaAMundo(tamano.ancho, tamano.alto);
    const xMinCm = Math.min(esquinaA.x, esquinaB.x);
    const xMaxCm = Math.max(esquinaA.x, esquinaB.x);
    const yMinCm = Math.min(esquinaA.y, esquinaB.y);
    const yMaxCm = Math.max(esquinaA.y, esquinaB.y);

    ctx.font = '10px Consolas, monospace';
    ctx.textBaseline = 'top';

    const primerX = Math.floor(xMinCm / PASO_GRID_CM) * PASO_GRID_CM;
    for (let x = primerX; x <= xMaxCm; x += PASO_GRID_CM) {
      const { x: xPx } = proyeccion.mundoAPantalla(x, 0);
      ctx.strokeStyle = x === 0 ? COLOR_EJE : COLOR_GRID;
      ctx.lineWidth = x === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(xPx, 0);
      ctx.lineTo(xPx, tamano.alto);
      ctx.stroke();

      if (x !== 0) {
        const { y: yEjePx } = proyeccion.mundoAPantalla(0, 0);
        if (yEjePx >= 0 && yEjePx <= tamano.alto) {
          ctx.fillStyle = COLOR_TEXTO;
          ctx.fillText(`${x}`, xPx + 2, yEjePx + 2);
        }
      }
    }

    const primerY = Math.floor(yMinCm / PASO_GRID_CM) * PASO_GRID_CM;
    for (let y = primerY; y <= yMaxCm; y += PASO_GRID_CM) {
      const { y: yPx } = proyeccion.mundoAPantalla(0, y);
      ctx.strokeStyle = y === 0 ? COLOR_EJE : COLOR_GRID;
      ctx.lineWidth = y === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(0, yPx);
      ctx.lineTo(tamano.ancho, yPx);
      ctx.stroke();

      if (y !== 0) {
        const { x: xEjePx } = proyeccion.mundoAPantalla(0, 0);
        if (xEjePx >= 0 && xEjePx <= tamano.ancho) {
          ctx.fillStyle = COLOR_TEXTO;
          ctx.fillText(`${y}`, xEjePx + 2, yPx + 2);
        }
      }
    }
  }

  function dibujarRuta(ctx) {
    for (const segmento of segmentos) {
      if (segmento.puntos.length < 2) continue; // girar/pausa no dibujan línea propia
      ctx.strokeStyle = segmento.primitiva.tipo === 'arco' ? COLOR_RUTA_ARCO : COLOR_RUTA_AVANZAR;
      ctx.lineWidth = 2;
      ctx.beginPath();
      segmento.puntos.forEach((p, i) => {
        const { x, y } = proyeccion.mundoAPantalla(p.x, p.y);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }

  function dibujarTrayectoriaReal(ctx) {
    if (!trayectoriaReal || trayectoriaReal.length < 2) return;
    ctx.strokeStyle = COLOR_TRAYECTORIA_REAL;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]); // punteada: para distinguirla de un vistazo de la ruta planeada
    ctx.beginPath();
    trayectoriaReal.forEach((p, i) => {
      const { x, y } = proyeccion.mundoAPantalla(p.x, p.y);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function dibujarRobot(ctx) {
    const pose = poseRobot ?? POSE_INICIAL_DEFECTO;
    const { x, y } = proyeccion.mundoAPantalla(pose.x, pose.y);
    const thRad = (pose.th * Math.PI) / 180;
    const tam = 9;
    ctx.fillStyle = COLOR_ROBOT;
    ctx.beginPath();
    // Triángulo apuntando hacia donde mira el robot en este instante.
    ctx.moveTo(x + tam * Math.cos(thRad), y - tam * Math.sin(thRad));
    ctx.lineTo(x + tam * Math.cos(thRad + 2.5), y - tam * Math.sin(thRad + 2.5));
    ctx.lineTo(x + tam * Math.cos(thRad - 2.5), y - tam * Math.sin(thRad - 2.5));
    ctx.closePath();
    ctx.fill();
  }

  function dibujarWaypoints(ctx) {
    puntos.forEach((p, i) => {
      const { x, y } = proyeccion.mundoAPantalla(p.x, p.y);
      const arrastrandoEste = arrastre?.tipo === 'punto' && arrastre.indice === i;
      ctx.fillStyle = arrastrandoEste ? COLOR_PUNTO_ARRASTRANDO : COLOR_PUNTO;
      ctx.beginPath();
      ctx.arc(x, y, arrastrandoEste ? RADIO_PUNTO_PX + 2 : RADIO_PUNTO_PX, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function encontrarWaypointCercano(xPx, yPx) {
    let mejorIndice = null;
    let mejorDistancia = RADIO_DETECCION_PX;
    puntos.forEach((p, i) => {
      const proyectado = proyeccion.mundoAPantalla(p.x, p.y);
      const distancia = Math.hypot(proyectado.x - xPx, proyectado.y - yPx);
      if (distancia <= mejorDistancia) {
        mejorDistancia = distancia;
        mejorIndice = i;
      }
    });
    return mejorIndice;
  }

  function coordenadasClic(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { xPx: e.clientX - rect.left, yPx: e.clientY - rect.top };
  }

  function manejarRueda(e) {
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const xPx = e.clientX - rect.left;
    const yPx = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? FACTOR_ZOOM_RUEDA : 1 / FACTOR_ZOOM_RUEDA;

    setCamara(c => {
      const mundoAntes = crearProyeccion(c).pantallaAMundo(xPx, yPx);
      const pxPorCm = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.pxPorCm * factor));
      // Recalculamos el pan para que el punto del mundo bajo el cursor caiga
      // en el mismo píxel después de aplicar el nuevo zoom (zoom "al cursor").
      return { pxPorCm, panXPx: xPx - mundoAntes.x * pxPorCm, panYPx: yPx + mundoAntes.y * pxPorCm };
    });
  }

  function manejarMouseDown(e) {
    const { xPx, yPx } = coordenadasClic(e);

    if (e.button === 2) {
      e.preventDefault();
      setArrastre({ tipo: 'pan', xPx, yPx, panXPxInicial: camara.panXPx, panYPxInicial: camara.panYPx });
      return;
    }
    if (e.button !== 0) return;

    const indice = encontrarWaypointCercano(xPx, yPx);
    setArrastre(indice !== null ? { tipo: 'punto', indice } : { tipo: 'posible-clic' });
  }

  function manejarMouseMove(e) {
    const { xPx, yPx } = coordenadasClic(e);

    if (!arrastre) {
      const sobrePunto = encontrarWaypointCercano(xPx, yPx) !== null;
      canvasRef.current.style.cursor = sobrePunto ? 'grab' : 'crosshair';
      return;
    }

    if (arrastre.tipo === 'pan') {
      setCamara(c => ({
        ...c,
        panXPx: arrastre.panXPxInicial + (xPx - arrastre.xPx),
        panYPx: arrastre.panYPxInicial + (yPx - arrastre.yPx),
      }));
      return;
    }

    if (arrastre.tipo === 'punto') {
      canvasRef.current.style.cursor = 'grabbing';
      let mundo = proyeccion.pantallaAMundo(xPx, yPx);
      const anterior =
        arrastre.indice === 0
          ? { x: POSE_INICIAL_DEFECTO.x, y: POSE_INICIAL_DEFECTO.y }
          : puntos[arrastre.indice - 1];
      if (e.shiftKey) mundo = snapRelativoAAnterior(anterior, mundo);

      onCambiarPrimitivas(moverWaypoint(primitivas, arrastre.indice, mundo));
    }
  }

  function manejarMouseUp(e) {
    if (arrastre?.tipo === 'posible-clic') {
      const { xPx, yPx } = coordenadasClic(e);
      let mundo = proyeccion.pantallaAMundo(xPx, yPx);
      const anterior = puntos.length ? puntos[puntos.length - 1] : { x: POSE_INICIAL_DEFECTO.x, y: POSE_INICIAL_DEFECTO.y };
      if (e.shiftKey) mundo = snapRelativoAAnterior(anterior, mundo);
      onCambiarPrimitivas(agregarWaypoint(primitivas, mundo));
    }
    setArrastre(null);
  }

  function manejarDobleClic(e) {
    const { xPx, yPx } = coordenadasClic(e);
    const indice = encontrarWaypointCercano(xPx, yPx);
    if (indice === null) return;
    onCambiarPrimitivas(eliminarWaypoint(primitivas, indice));
  }

  function reiniciarVista() {
    setCamara({ panXPx: tamano.ancho / 2, panYPx: tamano.alto * 0.75, pxPorCm: PX_POR_CM_DEFECTO });
  }

  return (
    <div className="trayectoria-canvas-contenedor" ref={contenedorRef}>
      <canvas
        ref={canvasRef}
        className="trayectoria-canvas"
        onMouseDown={manejarMouseDown}
        onMouseMove={manejarMouseMove}
        onMouseUp={manejarMouseUp}
        onMouseLeave={manejarMouseUp}
        onDoubleClick={manejarDobleClic}
        onContextMenu={e => e.preventDefault()}
      />
      <div className="trayectoria-canvas-ayuda">
        Clic: agregar punto · Arrastrar: mover · Doble clic: borrar · Shift: ajustar a 45°/5cm · Rueda: zoom · Clic derecho: paneo
      </div>
      <button className="btn trayectoria-canvas-reset" onClick={reiniciarVista}>
        Reiniciar vista
      </button>
    </div>
  );
}
