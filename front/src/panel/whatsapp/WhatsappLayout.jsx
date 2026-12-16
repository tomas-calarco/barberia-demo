import { NavLink, Outlet } from "react-router-dom";
import { usarSesion } from "../sesion.jsx";
import "../../componentes/chat.css";
import "./whatsapp.css";

// Panel > WhatsApp: pestañas "Charlas" (todos), "Info del bot" y "Números del bot" (solo admin)
export default function WhatsappLayout() {
  const { barbero } = usarSesion();
  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">WhatsApp</p>
          <h1 className="h1">Bot de turnos</h1>
        </div>
      </div>
      {barbero.esAdmin && (
        <nav aria-label="WhatsApp" className="pestanas-wa">
          <NavLink to="/panel/whatsapp" end className="pestana-wa">Charlas</NavLink>
          <NavLink to="/panel/whatsapp/info" className="pestana-wa">Info del bot</NavLink>
          <NavLink to="/panel/whatsapp/numeros" className="pestana-wa">Números del bot</NavLink>
        </nav>
      )}
      <Outlet />
    </>
  );
}
