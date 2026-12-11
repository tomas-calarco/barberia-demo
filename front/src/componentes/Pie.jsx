import { Link } from "react-router-dom";
import { NEGOCIO } from "../datos/negocio.js";
import { resumenHorarios, usarDatos } from "../datos/usar-datos.js";
import "./pie.css";

export default function Pie() {
  const { datos } = usarDatos();
  return (
    <footer className="pie">
      <div className="contenedor pie-fila chico suave">
        <p>
          <strong className="pie-marca">Barbería Oeste</strong>
          <br />
          {NEGOCIO.direccion}
        </p>
        {datos && <p>{resumenHorarios(datos.horarios)}</p>}
        <p>
          <a href={`https://wa.me/${NEGOCIO.whatsapp}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          {" · "}
          <a href={`https://instagram.com/${NEGOCIO.instagram}`} target="_blank" rel="noreferrer">
            Instagram
          </a>
          <br />
          <Link to="/chat">Probá el bot de WhatsApp</Link>
          <br />
          <Link to="/panel/ingresar">Panel de barberos</Link>
        </p>
      </div>
    </footer>
  );
}
