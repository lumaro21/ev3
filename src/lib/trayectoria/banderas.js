/**
 * Flags de funcionalidad del editor de trayectorias.
 *
 * `TELEMETRIA_ENCODERS_DISPONIBLE` ya está en `true`: el robot expone
 * `position` (grados de encoder acumulados) en `/status`, de punta a punta:
 *  1. api_simulador/main.py lee `/sys/class/tacho-motor/*\/position`.
 *  2. ev3_backend/ev3_bridge.py lo pasa en `/api/status`.
 *  3. RobotContext.jsx lo guarda tal cual en `telemetry.motors[x].position`
 *     (ya no hay integración falsa del lado del navegador).
 *  4. tools/fake_ev3.py (el simulador local de desarrollo) también lo
 *     simula, integrando `speed` sobre `position` con un hilo de fondo —
 *     así esto se puede probar sin robot físico.
 *
 * Importante si esto corre contra hardware real: el EV3 tiene que estar
 * ejecutando la versión actualizada de `api_simulador/main.py` (la que lee
 * `position`), si no, el campo llega en 0 y la trayectoria real se ve
 * como una línea plana.
 */
export const TELEMETRIA_ENCODERS_DISPONIBLE = true;
