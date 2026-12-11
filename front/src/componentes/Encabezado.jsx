import { Link, useLocation } from "react-router-dom";
import "./encabezado.css";

export default function Encabezado() {
  const { pathname } = useLocation();
  return (
    <header className="encabezado">
      <div className="contenedor encabezado-fila">
        <Link to="/" className="marca" aria-label="Barbería Oeste, ir al inicio">
          BARBERÍA <span>OESTE</span>
        </Link>
        <nav aria-label="Principal" className="encabezado-nav">
          {pathname !== "/chat" && (
            <Link to="/chat" className="boton-discreto enlace-chat">
              Chat
            </Link>
          )}
          {pathname !== "/reservar" && (
            // En el inicio el botón naranja es el de la portada: acá va gris para que haya uno solo por pantalla
            <Link to="/reservar" className={`boton ${pathname === "/" ? "boton-secundario" : "boton-principal"}`}>
              Reservar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
