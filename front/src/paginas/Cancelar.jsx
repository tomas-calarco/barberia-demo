import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { NEGOCIO, fechaLarga, pesos } from "../datos/negocio.js";
import "./reservar.css";

const ESTADOS = { reservado: "Reservado", atendido: "Atendido", no_vino: "No vino", cancelado: "Cancelado" };

// Página del link del mail: ver el turno y cancelarlo (hasta 1 hora antes)
export default function Cancelar() {
  const { codigo } = useParams();
  const [turno, setTurno] = useState(null);
  const [error, setError] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api(`/publico/turnos/${encodeURIComponent(codigo)}`).then(setTurno).catch(setError);
  }, [codigo]);

  async function cancelar() {
    setEnviando(true);
    try {
      const cancelado = await api(`/publico/turnos/${encodeURIComponent(codigo)}/cancelar`, { metodo: "POST", cuerpo: {} });
      setTurno({ ...cancelado, sePuedeCancelar: false });
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setEnviando(false);
      setConfirmando(false);
    }
  }

  if (!turno && error) {
    return (
      <section className="contenedor-angosto reserva">
        <h1 className="h2">No encontramos el turno</h1>
        <p className="mensaje mensaje-error" role="alert" style={{ margin: "var(--e5) 0" }}>{error.message}</p>
        <Link to="/" className="boton boton-secundario">Volver al inicio</Link>
      </section>
    );
  }
  if (!turno) return <section className="contenedor-angosto reserva"><p className="suave" role="status">Cargando…</p></section>;

  const cancelado = turno.estado === "cancelado";
  return (
    <section className="contenedor-angosto reserva confirmado">
      <p className="micro suave">Tu turno</p>
      <h1 className="h1">{cancelado ? "Turno cancelado" : `Hola, ${turno.nombre}`}</h1>
      <dl className="ficha">
        <div><dt>Día</dt><dd>{fechaLarga(turno.fecha)}</dd></div>
        <div><dt>Hora</dt><dd className="numeros">{turno.hora}</dd></div>
        <div><dt>Barbero</dt><dd>{turno.barbero}</dd></div>
        <div><dt>Servicio</dt><dd>{turno.servicio} · <span className="numeros">{pesos(turno.precio)}</span></dd></div>
        <div><dt>Estado</dt><dd><span className={`estado estado-${turno.estado}`}>{ESTADOS[turno.estado]}</span></dd></div>
      </dl>

      {error && <p className="mensaje mensaje-error" role="alert">{error.message}</p>}

      {turno.sePuedeCancelar && !confirmando && (
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={() => setConfirmando(true)}>Cancelar turno</button>
        </div>
      )}
      {confirmando && (
        <div className="mensaje" role="group" aria-label="Confirmar cancelación">
          <p style={{ marginBottom: "var(--e4)" }}>¿Seguro? El horario queda libre para otra persona.</p>
          <div className="acciones">
            <button type="button" className="boton boton-principal" onClick={cancelar} disabled={enviando}>
              {enviando ? "Cancelando…" : "Sí, cancelar"}
            </button>
            <button type="button" className="boton boton-secundario" onClick={() => setConfirmando(false)}>No, mantener</button>
          </div>
        </div>
      )}
      {!turno.sePuedeCancelar && turno.estado === "reservado" && (
        <p className="chico suave">
          Falta menos de 1 hora para el turno, así que ya no se puede cancelar online.{" "}
          <a href={`https://wa.me/${NEGOCIO.whatsapp}`} target="_blank" rel="noreferrer">Avisanos por WhatsApp</a>.
        </p>
      )}
      {cancelado && <Link to="/reservar" className="boton boton-secundario" style={{ alignSelf: "flex-start" }}>Reservar otro turno</Link>}
    </section>
  );
}
