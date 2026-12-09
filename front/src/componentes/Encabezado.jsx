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
          {pathname !== "/reservar" && (
            <Link to="/reservar" className="boton boton-principal">
              Reservar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
