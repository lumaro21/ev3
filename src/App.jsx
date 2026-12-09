import { useState } from "react";
// 1. Importamos el contexto en lugar de Tauri
import { useRobot } from "./context/RobotContext";
import Dashboard from "./components/Dashboard";
import Terminal from "./components/Terminal";
import Ev3Twin from "./components/Ev3Twin";
import TrayectoriaEditor from "./components/TrayectoriaEditor/TrayectoriaEditor";
import Aprendizaje from "./components/Aprendizaje/Aprendizaje";
import "./App.css";

function App() {
  // Arranca en "Aprendizaje": es lo primero que ve un estudiante nuevo del
  // laboratorio remoto, antes de tocar el robot de verdad.
  const [view, setView] = useState("aprendizaje");
  // 2. Extraemos la telemetría de nuestro "cerebro falso"
  const { telemetry } = useRobot();

  // 3. Adaptamos la telemetría al formato que tu aplicación original espera (arrays).
  //    Los sensores desconectados se omiten: Dashboard y Gemelo 3D los buscan con
  //    find() y pintan "vacío" cuando no están.
  const status = {
    connected: telemetry.connected,
    ip: telemetry.ip,
    battery: telemetry.battery,
    alerts: telemetry.alerts,
    motors: ["A", "B", "C", "D"].map(p => ({
      port: `out${p}`,
      connected: telemetry.motors[p]?.connected ?? false,
      speed: telemetry.motors[p]?.speed || 0,
      position: telemetry.motors[p]?.position || 0
    })),
    sensors: ["1", "2", "3", "4"]
      .filter(p => telemetry.sensors[p]?.type && telemetry.sensors[p].type !== "none")
      .map(p => ({
        port: `in${p}`,
        sensor_type: telemetry.sensors[p].type,
        value: telemetry.sensors[p].value || 0
      }))
  };

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">
          <span className="nav-dot" style={{ background: status.connected ? "#4ec94e" : "#e05252" }} />
          EV3 Controller
        </div>
        <div className="nav-tabs">
          {[
            { id: "aprendizaje", label: "Aprendizaje" },
            { id: "dashboard",   label: "Dashboard" },
            { id: "twin",        label: "Gemelo 3D" },
            { id: "terminal",    label: "Terminal"  },
            { id: "trayectoria", label: "Trayectoria" },
          ].map(tab => (
            <button
              key={tab.id}
              className={`nav-tab ${view === tab.id ? "active" : ""}`}
              onClick={() => setView(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="nav-info">
          <span className="nav-battery">🔋 {status.battery.toFixed(2)}V</span>
          <span className="nav-ip">{status.ip}</span>
        </div>
      </nav>

      <main className="main-content">
        {view === "aprendizaje" && (
          <Aprendizaje
            status={status}
            onIrATerminal={() => setView("terminal")}
            onIrATrayectoria={() => setView("trayectoria")}
          />
        )}
        {view === "dashboard"   && <Dashboard         status={status} />}
        {view === "twin"        && <Ev3Twin           status={status} />}
        {view === "terminal"    && <Terminal          status={status} />}
        {view === "trayectoria" && <TrayectoriaEditor />}
      </main>
    </div>
  );
}

export default App;