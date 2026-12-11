import { Bot, Hand, UserRound } from "lucide-react";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { Actualizado, usarRefresco } from "../refresco.jsx";

const hora = (iso) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function Estado({ charla }) {
  if (charla.estado === "derivada")
    return (
      <span className="estado estado-bloqueado">
        <Hand size={14} strokeWidth={1.5} aria-hidden="true" /> Necesita atención
      </span>
    );
  if (charla.estado === "humano")
    return (
      <span className="estado estado-reservado">
        <UserRound size={14} strokeWidth={1.5} aria-hidden="true" /> Atiende {charla.atiende?.nombre ?? "un barbero"}
      </span>
    );
  return (
    <span className="estado estado-reservado">
      <Bot size={14} strokeWidth={1.5} aria-hidden="true" /> Bot
    </span>
  );
}

function FilaCharla({ charla }) {
  const nombre = charla.nombre || "Sin nombre";
  const quien = { bot: "Bot: ", barbero: "Barbero: " }[charla.ultimo?.autor] ?? "";
  const ultimo = charla.ultimo ? `${quien}${charla.ultimo.texto}` : "Sin mensajes";
  return (
    <li className={`fila-charla${charla.noLeidos ? " fila-charla-nueva" : ""}`}>
      <div className="fila-charla-cabeza">
        <p className="fila-charla-nombre">
          {charla.noLeidos > 0 && <span className="punto-nuevo" aria-label={`${charla.noLeidos} sin leer`} />}
          {nombre}
          {charla.celular && <span className="chico suave"> · {charla.celular}</span>}
        </p>
        <span className="micro suave numeros">{hora(charla.ultimoMensaje)}</span>
      </div>
      <p className="fila-charla-ultimo chico suave">{ultimo}</p>
      <Estado charla={charla} />
    </li>
  );
}

// Lista de charlas del bot. Por ahora solo se listan; abrirlas y responder llega con la etapa de derivar.
export default function Charlas() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setDatos(await api("/panel/whatsapp/charlas"));
      setError("");
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);
  const actualizado = usarRefresco(cargar);

  if (!datos) return error ? <p className="mensaje mensaje-error" role="alert">{error}</p> : <p className="suave" role="status">Cargando…</p>;

  const atencion = datos.charlas.filter((c) => c.estado === "derivada");
  const resto = datos.charlas.filter((c) => c.estado !== "derivada");

  return (
    <section aria-label="Charlas">
      <Actualizado cuando={actualizado} />
      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      {datos.charlas.length === 0 ? (
        <div className="vacio-wa tarjeta-panel">
          <p>Todavía no hay charlas.</p>
          <p className="chico suave">
            Cuando alguien le escriba al bot desde <Link to="/chat">la página del chat</Link>, la charla aparece acá.
          </p>
        </div>
      ) : (
        <>
          {atencion.length > 0 && (
            <>
              <h2 className="micro suave titulo-grupo-wa">Necesita atención</h2>
              <ul className="lista-charlas">{atencion.map((c) => <FilaCharla key={c.id} charla={c} />)}</ul>
            </>
          )}
          <h2 className="micro suave titulo-grupo-wa">Todas</h2>
          <ul className="lista-charlas">{resto.map((c) => <FilaCharla key={c.id} charla={c} />)}</ul>
        </>
      )}
    </section>
  );
}
