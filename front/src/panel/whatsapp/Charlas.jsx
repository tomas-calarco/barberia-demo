import { ArrowLeft, Bot, Hand, SendHorizontal, UserRound } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../api.js";
import TarjetaTurno from "../../componentes/TarjetaTurno.jsx";
import { Actualizado, usarRefresco } from "../refresco.jsx";
import { avisarCambioWhatsapp } from "./aviso.js";

const hora = (iso) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const CADA_MS = 5_000; // la charla abierta se actualiza cada 5 s (para ver lo nuevo del cliente)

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

const nombreDe = (c) => c.nombre || "Sin nombre";

function FilaCharla({ charla, elegida }) {
  const quien = { bot: "Bot: ", barbero: "Barbero: " }[charla.ultimo?.autor] ?? "";
  const ultimo = charla.ultimo ? `${quien}${charla.ultimo.texto}` : "Sin mensajes";
  return (
    <li>
      <Link
        to={`?c=${charla.id}`}
        className={`fila-charla${charla.noLeidos ? " fila-charla-nueva" : ""}${elegida ? " fila-charla-elegida" : ""}`}
        aria-current={elegida ? "true" : undefined}
      >
        <span className="fila-charla-cabeza">
          <span className="fila-charla-nombre">
            {charla.noLeidos > 0 && <span className="punto-nuevo" />}
            {nombreDe(charla)}
            {charla.noLeidos > 0 && <span className="solo-lector"> ({charla.noLeidos} sin leer)</span>}
          </span>
          <span className="micro suave numeros">{hora(charla.ultimoMensaje)}</span>
        </span>
        <span className="fila-charla-ultimo chico suave">{ultimo}</span>
        <Estado charla={charla} />
      </Link>
    </li>
  );
}

// Panel > WhatsApp > Charlas: la lista a la izquierda y la charla abierta a la derecha (en celular, una u otra)
export default function Charlas() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const elegida = Number(params.get("c")) || null;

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
    <div className={`charlas-wa${elegida ? " con-charla" : ""}`}>
      <section className="lista-wa" aria-label="Charlas">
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
                <ul className="lista-charlas">{atencion.map((c) => <FilaCharla key={c.id} charla={c} elegida={c.id === elegida} />)}</ul>
              </>
            )}
            {resto.length > 0 && (
              <>
                <h2 className="micro suave titulo-grupo-wa">Todas</h2>
                <ul className="lista-charlas">{resto.map((c) => <FilaCharla key={c.id} charla={c} elegida={c.id === elegida} />)}</ul>
              </>
            )}
          </>
        )}
      </section>

      {elegida ? (
        <CharlaAbierta key={elegida} id={elegida} onCambio={cargar} />
      ) : (
        datos.charlas.length > 0 && <p className="charla-vacia-wa suave chico">Elegí una charla para verla y responder.</p>
      )}
    </div>
  );
}

function CharlaAbierta({ id, onCambio }) {
  const [charla, setCharla] = useState(null);
  const [error, setError] = useState("");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const titulo = useRef(null);

  const traer = useCallback(async () => {
    try {
      setCharla(await api(`/panel/whatsapp/charlas/${id}`));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  // Al abrirla: traerla, avisar a la lista y al contador (quedó leída) y llevar el foco al título
  useEffect(() => {
    traer().then(() => {
      onCambio();
      avisarCambioWhatsapp();
      titulo.current?.focus();
    });
  }, [traer, onCambio]);

  useEffect(() => {
    const intervalo = setInterval(() => document.visibilityState === "visible" && !enviando && traer(), CADA_MS);
    return () => clearInterval(intervalo);
  }, [traer, enviando]);

  async function accion(ruta, cuerpo) {
    setEnviando(true);
    setError("");
    try {
      setCharla(await api(`/panel/whatsapp/charlas/${id}/${ruta}`, { metodo: "POST", cuerpo: cuerpo ?? {} }));
      onCambio();
      avisarCambioWhatsapp();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function responder(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    if (await accion("mensajes", { texto })) setTexto("");
  }

  return (
    <section className="charla-wa" aria-labelledby="titulo-charla">
      <Link to="/panel/whatsapp" className="volver-wa boton-discreto chico">
        <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Volver a las charlas
      </Link>
      {!charla ? (
        error ? <p className="mensaje mensaje-error" role="alert">{error}</p> : <p className="suave" role="status">Cargando…</p>
      ) : (
        <>
          <header className="charla-wa-cabeza">
            <div>
              <h2 id="titulo-charla" className="h3" tabIndex={-1} ref={titulo}>{nombreDe(charla)}</h2>
              <p className="chico suave">
                {charla.celular ?? "Sin celular"} · {charla.canal === "simulador" ? "Simulador de la página" : "WhatsApp"}
              </p>
              <Estado charla={charla} />
            </div>
            <div className="fila-botones">
              {charla.estado === "humano" ? (
                <button type="button" className="boton boton-secundario chico" onClick={() => accion("devolver")} disabled={enviando}>
                  <Bot size={16} strokeWidth={1.5} aria-hidden="true" /> Devolver al bot
                </button>
              ) : (
                <button type="button" className="boton boton-secundario chico" onClick={() => accion("tomar")} disabled={enviando}>
                  <UserRound size={16} strokeWidth={1.5} aria-hidden="true" /> Responder yo
                </button>
              )}
            </div>
          </header>

          <MensajesPanel mensajes={charla.mensajes} />

          {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
          <form className="chat-escribir charla-wa-escribir" onSubmit={responder}>
            <label htmlFor="respuesta-wa" className="solo-lector">Responder a {nombreDe(charla)}</label>
            <input
              id="respuesta-wa"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={charla.estado === "humano" ? "Escribí tu respuesta" : "Escribí para tomar la charla"}
              maxLength={1000}
              autoComplete="off"
            />
            <button type="submit" className="chat-enviar" aria-label="Enviar" disabled={enviando || !texto.trim()}>
              <SendHorizontal size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>
        </>
      )}
    </section>
  );
}

// Del lado del barbero: el cliente a la izquierda; el bot y los barberos a la derecha
function MensajesPanel({ mensajes }) {
  const caja = useRef(null);
  const pegadoAbajo = useRef(true);
  useLayoutEffect(() => {
    const el = caja.current;
    if (el && pegadoAbajo.current) el.scrollTop = el.scrollHeight;
  }, [mensajes]);

  return (
    <div
      className="chat-mensajes charla-wa-mensajes"
      ref={caja}
      onScroll={() => {
        const el = caja.current;
        pegadoAbajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
      role="log"
      aria-label="Mensajes de la charla"
      tabIndex={0}
    >
      {mensajes.map((m, i) => {
        if (m.autor === "sistema") return <p key={m.id} className="mensaje-sistema">{m.texto}</p>;
        const cliente = m.autor === "cliente";
        const junto = mensajes[i - 1]?.autor === m.autor ? " burbuja-junta" : "";
        return (
          <div key={m.id} className={`burbuja ${cliente ? "burbuja-otro" : "burbuja-propia"}${junto}`}>
            {!cliente && <span className="burbuja-autor">{m.autor === "bot" ? "Bot" : m.barbero}</span>}
            {cliente && <span className="solo-lector">Cliente: </span>}
            {m.texto}
            {m.tarjeta && <TarjetaTurno tarjeta={m.tarjeta} />}
            <span className="burbuja-hora">{hora(m.creado)}</span>
          </div>
        );
      })}
    </div>
  );
}
