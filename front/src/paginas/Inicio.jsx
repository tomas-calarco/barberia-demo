import { ArrowRight, Clock, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import FotoBarbero from "../componentes/FotoBarbero.jsx";
import { NEGOCIO, pesos } from "../datos/negocio.js";
import { resumenHorarios, usarDatos } from "../datos/usar-datos.js";
import "./inicio.css";

export default function Inicio() {
  const { datos, error } = usarDatos();

  return (
    <>
      <section className="portada">
        <div className="contenedor">
          <p className="micro portada-rotulo">Barbería · Turnos online</p>
          <h1 className="display portada-titulo">
            Cortá cuando
            <br />
            te queda <span>bien.</span>
          </h1>
          <p className="portada-bajada suave">
            Elegí barbero, día y horario en menos de un minuto. Sin llamar, sin esperar respuesta.
          </p>
          <Link to="/reservar" className="boton boton-principal portada-boton">
            Reservar turno <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {error && (
        <div className="contenedor">
          <p className="mensaje mensaje-error" role="alert">{error.message}</p>
        </div>
      )}

      {datos && (
        <>
          <section className="contenedor seccion" aria-labelledby="titulo-servicios">
            <h2 id="titulo-servicios" className="h2">Servicios</h2>
            <ul className="lista-servicios">
              {datos.servicios.map((s) => (
                <li key={s.id}>
                  <span className="h3">{s.nombre}</span>
                  <span className="lista-puntos" aria-hidden="true" />
                  <span className="numeros lista-precio">{pesos(s.precio)}</span>
                </li>
              ))}
            </ul>
            <p className="chico suave">Todos los turnos duran {datos.reglas.duracionMinutos} minutos.</p>
          </section>

          <section className="contenedor seccion" aria-labelledby="titulo-equipo">
            <h2 id="titulo-equipo" className="h2">El equipo</h2>
            <ul className="lista-equipo">
              {datos.barberos.map((b) => (
                <li key={b.id}>
                  <Link to={`/reservar?barbero=${b.id}`} className="tarjeta-equipo">
                    <FotoBarbero barbero={b} />
                    <span className="h3">{b.nombre}</span>
                    <span className="chico suave">Reservar con {b.nombre}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="contenedor seccion datos-local" aria-label="Horarios y dirección">
            <p>
              <Clock size={20} strokeWidth={1.5} aria-hidden="true" />
              {resumenHorarios(datos.horarios)}
            </p>
            <p>
              <MapPin size={20} strokeWidth={1.5} aria-hidden="true" />
              {NEGOCIO.direccion}
            </p>
          </section>
        </>
      )}
    </>
  );
}
