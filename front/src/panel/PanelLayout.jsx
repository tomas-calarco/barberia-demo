import { BarChart3, CalendarDays, CalendarOff, ClipboardList, LogOut, MessageCircle, Settings } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet } from "react-router-dom";
import { api } from "../api.js";
import { usarRefresco } from "./refresco.jsx";
import { usarSesion } from "./sesion.jsx";
import { escucharCambioWhatsapp } from "./whatsapp/aviso.js";
import "./panel.css";

const SECCIONES = [
  { a: "/panel", texto: "Agenda", Icono: CalendarDays, fin: true },
  { a: "/panel/bloqueos", texto: "Bloqueos", Icono: CalendarOff },
  { a: "/panel/numeros", texto: "Mis números", Icono: BarChart3 },
  { a: "/panel/whatsapp", texto: "WhatsApp", Icono: MessageCircle },
];

// El admin ve el dashboard en lugar de "Mis números", más los turnos de todos y los ajustes de la barbería
const SECCIONES_ADMIN = [
  { a: "/panel", texto: "Agenda", Icono: CalendarDays, fin: true },
  { a: "/panel/bloqueos", texto: "Bloqueos", Icono: CalendarOff },
  { a: "/panel/turnos", texto: "Turnos", Icono: ClipboardList },
  { a: "/panel/dashboard", texto: "Números", Icono: BarChart3 },
  { a: "/panel/whatsapp", texto: "WhatsApp", Icono: MessageCircle },
  { a: "/panel/ajustes", texto: "Ajustes", Icono: Settings },
];

// Cuántas charlas pidieron una persona (el numerito al lado de "WhatsApp")
function usarPendientesWhatsapp(activo) {
  const [cantidad, setCantidad] = useState(0);
  const cargar = useCallback(async () => {
    if (!activo) return;
    try {
      setCantidad((await api("/panel/whatsapp/resumen")).necesitanAtencion);
    } catch {
      return false; // si falla, queda el último número; no hace falta mostrar un error acá
    }
  }, [activo]);
  usarRefresco(cargar);
  useEffect(() => escucharCambioWhatsapp(cargar), [cargar]);
  return cantidad;
}

// Marco del panel: barra lateral en escritorio, pestañas abajo en celular
export default function PanelLayout() {
  const { barbero, cargando, salir } = usarSesion();
  const pendientes = usarPendientesWhatsapp(Boolean(barbero) && !barbero?.debeCambiarContrasena);
  if (cargando) return <p className="suave panel-cargando" role="status">Cargando…</p>;
  if (!barbero) return <Navigate to="/panel/ingresar" replace />;
  if (barbero.debeCambiarContrasena) return <CambiarContrasena />;

  return (
    <div className="panel">
      <aside className="panel-lateral">
        <Link to="/panel" className="marca-panel">
          BARBERÍA <span>OESTE</span>
        </Link>
        <nav aria-label="Panel" className="panel-nav">
          {(barbero.esAdmin ? SECCIONES_ADMIN : SECCIONES).map(({ a, texto, Icono, fin }) => (
            <NavLink key={a} to={a} end={fin} className="panel-link">
              <span className="panel-icono">
                <Icono size={20} strokeWidth={1.5} aria-hidden="true" />
                {a === "/panel/whatsapp" && pendientes > 0 && (
                  <span className="contador-nav" aria-hidden="true">{pendientes > 9 ? "9+" : pendientes}</span>
                )}
              </span>
              <span>
                {texto}
                {a === "/panel/whatsapp" && pendientes > 0 && (
                  <span className="solo-lector"> ({pendientes} {pendientes === 1 ? "charla necesita" : "charlas necesitan"} atención)</span>
                )}
              </span>
            </NavLink>
          ))}
        </nav>
        <div className="panel-usuario">
          <p className="chico">
            {barbero.nombre}
            {barbero.esAdmin && <span className="micro suave"> · Admin</span>}
          </p>
          <button type="button" className="boton-discreto chico salir" onClick={salir}>
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" /> Salir
          </button>
        </div>
      </aside>
      <main className="panel-contenido" id="contenido">
        <Outlet />
      </main>
    </div>
  );
}

// Envuelve las páginas del admin: un barbero común que escriba la dirección vuelve a su agenda
// (igual el servidor le responde 403 a cualquier pedido)
export function SoloAdmin({ children }) {
  const { barbero } = usarSesion();
  return barbero?.esAdmin ? children : <Navigate to="/panel" replace />;
}

// Aviso para la cuenta pública de la demo: puede usar todo, pero el servidor no guarda los cambios
export function AvisoDemo() {
  const { barbero } = usarSesion();
  if (!barbero?.cuentaDemo) return null;
  return (
    <p className="aviso-demo chico" role="note">
      <strong>Estás en la demo.</strong> Podés probar todo, pero los cambios no se guardan: eso queda disponible en la versión oficial.
    </p>
  );
}

// La primera vez que entra con la contraseña que le dio el admin, el barbero tiene que poner una propia
function CambiarContrasena() {
  const { recargar, salir } = usarSesion();
  const [form, setForm] = useState({ actual: "", nueva: "", repetida: "" });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const cambiar = (c) => (e) => setForm((f) => ({ ...f, [c]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    if (form.nueva !== form.repetida) return setError("Las dos contraseñas nuevas no coinciden.");
    setError("");
    setEnviando(true);
    try {
      await api("/panel/contrasena", { metodo: "POST", cuerpo: { actual: form.actual, nueva: form.nueva } });
      await recargar();
    } catch (err) {
      setError(err.campos?.[0]?.mensaje ?? err.message);
      setEnviando(false);
    }
  }

  return (
    <main className="ingresar">
      <form className="tarjeta-ingresar" onSubmit={enviar}>
        <h1 className="h2">Elegí tu contraseña</h1>
        <p className="chico suave">Es tu primera vez en el panel: cambiá la contraseña que te dieron por una tuya, de al menos 12 caracteres.</p>
        <div className="campo">
          <label htmlFor="actual">Contraseña que te dieron</label>
          <input id="actual" type="password" value={form.actual} onChange={cambiar("actual")} autoComplete="current-password" required />
        </div>
        <div className="campo">
          <label htmlFor="nueva">Contraseña nueva</label>
          <input id="nueva" type="password" value={form.nueva} onChange={cambiar("nueva")} autoComplete="new-password" minLength={12} required />
        </div>
        <div className="campo">
          <label htmlFor="repetida">Repetí la contraseña nueva</label>
          <input id="repetida" type="password" value={form.repetida} onChange={cambiar("repetida")} autoComplete="new-password" minLength={12} required />
        </div>
        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
        <button type="submit" className="boton boton-principal" disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-discreto chico" onClick={salir}>Salir</button>
      </form>
    </main>
  );
}
