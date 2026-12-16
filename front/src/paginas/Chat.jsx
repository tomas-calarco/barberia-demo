import { Info, RotateCcw, SendHorizontal } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import TarjetaTurno from "../componentes/TarjetaTurno.jsx";
import "../componentes/chat.css";
import "./chat.css";

// Simulador del bot de WhatsApp: una charla de prueba con el asistente de la barbería.
// No es WhatsApp de verdad. El código de la charla lo crea el servidor y queda guardado en este navegador.
const CLAVE_LOCAL = "barberia-oeste-chat";
const CADA_MS = 5_000; // mientras la charla la tiene una persona, se buscan sus respuestas cada 5 s

const hora = (iso) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

async function nuevoContacto() {
  const { contacto } = await api("/chat", { metodo: "POST", cuerpo: {} });
  localStorage.setItem(CLAVE_LOCAL, contacto);
  return contacto;
}

export default function Chat() {
  const [contacto, setContacto] = useState(() => localStorage.getItem(CLAVE_LOCAL));
  const [charla, setCharla] = useState(null); // { estado, atiende, mensajes, botones, quedan }
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null); // { texto, reintentar }
  const campo = useRef(null);
  const [pendiente, setPendiente] = useState(null); // el mensaje del cliente mientras viaja

  useEffect(() => {
    const anterior = document.title;
    document.title = "Probá el bot de turnos · Barbería Oeste";
    return () => {
      document.title = anterior;
    };
  }, []);

  // Cargar la charla (o empezar una nueva si no hay código o el guardado ya no sirve)
  const cargar = useCallback(async (codigo) => {
    try {
      const c = codigo ?? (await nuevoContacto());
      if (c !== codigo) setContacto(c);
      setCharla(await api(`/chat/${c}`));
      setError(null);
    } catch (e) {
      if (e.estado === 400 && codigo) return cargar(null);
      setError({ texto: e.message, reintentar: () => cargar(codigo) });
    }
  }, []);

  useEffect(() => {
    cargar(contacto);
    // solo al entrar: después contacto cambia desde acá mismo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargar]);

  // Buscar mensajes nuevos cada tanto (solo con la pestaña a la vista): seguido si atiende una persona,
  // y más espaciado con el bot, por si un barbero se suma a la charla desde el panel
  const esperaPersona = charla && charla.estado !== "bot";
  const hayCharla = Boolean(charla?.mensajes?.some((m) => m.autor === "cliente"));
  useEffect(() => {
    if (!hayCharla || !contacto) return;
    let vigente = true; // si se empieza otra charla o se manda un mensaje, lo que venía en camino ya no sirve
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible" || enviando) return;
      try {
        const nueva = await api(`/chat/${contacto}`);
        if (!vigente) return;
        // Con el bot se conservan los botones de la última respuesta (horarios, "Sí, confirmo"…) si no hay nada nuevo
        setCharla((c) => (nueva.estado === "bot" && c && nueva.mensajes.length === c.mensajes.length ? { ...c, quedan: nueva.quedan } : nueva));
      } catch {
        // sin conexión: se reintenta en la próxima vuelta
      }
    }, esperaPersona ? CADA_MS : CADA_MS * 3);
    return () => {
      vigente = false;
      clearInterval(id);
    };
  }, [hayCharla, esperaPersona, contacto, enviando]);

  async function enviar(mensaje) {
    const limpio = mensaje.trim();
    if (!limpio || enviando || !contacto) return;
    setEnviando(true);
    setError(null);
    setPendiente({ texto: limpio, creado: new Date().toISOString() });
    setTexto("");
    try {
      const r = await api(`/chat/${contacto}/mensajes`, { metodo: "POST", cuerpo: { texto: limpio } });
      setCharla((c) => ({ ...c, estado: r.estado, mensajes: [...c.mensajes, ...r.nuevos], botones: r.botones, quedan: r.quedan }));
      if (r.estado !== "bot") setCharla(await api(`/chat/${contacto}`)); // trae quién atiende
    } catch (e) {
      setTexto(limpio);
      // 429 = no le quedan mensajes hoy: lo dice el contador de abajo, reintentar no sirve
      if (e.estado === 429) setCharla((c) => ({ ...c, quedan: 0 }));
      else setError({ texto: e.message, reintentar: () => enviar(limpio) });
    } finally {
      setPendiente(null);
      setEnviando(false);
      // Con mouse o teclado, el foco vuelve al campo (el botón rápido que se tocó ya no existe).
      // En pantallas táctiles no, para que no salte el teclado en cada respuesta.
      if (matchMedia("(pointer: fine)").matches) campo.current?.focus({ preventScroll: true });
    }
  }

  async function empezarDeNuevo() {
    setCharla(null);
    setError(null);
    localStorage.removeItem(CLAVE_LOCAL);
    setContacto(null);
    await cargar(null);
  }

  const sinMensajes = charla?.quedan === 0;

  return (
    <div className="contenedor pagina-chat">
      <div className="chat-intro">
        <p className="micro suave">Demo</p>
        <h1 className="h1">Probá el bot de turnos</h1>
        <p className="chat-intro-texto">
          Un asistente con IA que atiende el WhatsApp de la barbería: te pasa precios y horarios, te saca un turno de verdad en la agenda, te muestra los tuyos y
          te los cancela. Si lo necesitás, te pasa con una persona.
        </p>
        <ul className="chat-intro-lista chico suave">
          <li>Probá escribir como en WhatsApp: "¿tenés algo el sábado a la tarde con Martín?"</li>
          <li>
            Los turnos que saques aparecen en la agenda del <Link to="/panel/ingresar">panel de barberos</Link>, y la charla en la sección WhatsApp.
          </li>
          <li>Todo se borra cada noche.</li>
        </ul>
      </div>

      <section className="chat" aria-label="Chat con Barbería Oeste">
        <p className="chat-aviso chico">
          <Info size={16} strokeWidth={1.5} aria-hidden="true" /> Es una demo: no es WhatsApp de verdad. No pongas datos reales: otros visitantes pueden leer la charla.
        </p>
        <header className="chat-cabeza">
          <span className="chat-avatar" aria-hidden="true">BO</span>
          <div className="chat-cabeza-texto">
            <p className="chat-nombre">Barbería Oeste</p>
            <p className="chat-estado" aria-live="polite">
              {charla?.estado === "humano" ? `Te atiende ${charla.atiende ?? "una persona"}` : charla?.estado === "derivada" ? "Esperando a una persona" : "Asistente automático"}
            </p>
          </div>
          <button type="button" className="chat-reiniciar" onClick={empezarDeNuevo} disabled={enviando}>
            <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" /> <span>Empezar de nuevo</span>
          </button>
        </header>

        <Mensajes mensajes={charla?.mensajes} pendiente={pendiente} escribiendo={enviando && charla?.estado === "bot"} error={error} />

        {charla?.botones?.length > 0 && !enviando && !sinMensajes && (
          <div className="chat-botones" role="group" aria-label="Respuestas rápidas">
            {charla.botones.map((b) => (
              <button key={b} type="button" className="chat-boton-rapido" onClick={() => enviar(b)}>
                {b}
              </button>
            ))}
          </div>
        )}

        <form className="chat-escribir" onSubmit={(e) => (e.preventDefault(), enviar(texto))}>
          <label htmlFor="chat-texto" className="solo-lector">Escribí un mensaje</label>
          <input
            id="chat-texto"
            ref={campo}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={sinMensajes ? "Sin mensajes por hoy" : "Escribí un mensaje"}
            maxLength={500}
            autoComplete="off"
            disabled={!charla || sinMensajes}
            aria-describedby="chat-quedan"
          />
          <button type="submit" className="chat-enviar" aria-label="Enviar" disabled={enviando || !texto.trim() || !charla || sinMensajes}>
            <SendHorizontal size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </form>
        {/* El contador viene solo en la demo; el aviso de tope, siempre que se llegue */}
        {(!charla || charla.quedan != null) && <p id="chat-quedan" className={`chat-quedan chico${sinMensajes ? " chat-quedan-tope" : ""}`} role="status">
          {sinMensajes ? (
            <>
              Llegaste al tope de mensajes de hoy. Mañana podés seguir, o <Link to="/reservar">sacá tu turno en la página</Link>.
            </>
          ) : charla ? (
            `Te ${charla.quedan === 1 ? "queda 1 mensaje" : `quedan ${charla.quedan} mensajes`} hoy`
          ) : (
            "\u00a0"
          )}
        </p>}
      </section>
    </div>
  );
}

function Mensajes({ mensajes, pendiente, escribiendo, error }) {
  const caja = useRef(null);
  const pegadoAbajo = useRef(true);

  // Se baja solo al último mensaje, salvo que la persona haya subido a leer
  useLayoutEffect(() => {
    const el = caja.current;
    if (el && pegadoAbajo.current) el.scrollTop = el.scrollHeight;
  }, [mensajes, pendiente, escribiendo, error]);

  function alDesplazar() {
    const el = caja.current;
    pegadoAbajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  const lista = [...(mensajes ?? []), ...(pendiente ? [{ id: "pendiente", autor: "cliente", ...pendiente }] : [])];

  return (
    <div className="chat-mensajes" ref={caja} onScroll={alDesplazar} role="log" aria-live="polite" aria-label="Mensajes" tabIndex={0}>
      {!mensajes && !error && <p className="mensaje-sistema" role="status">Cargando…</p>}
      {lista.map((m, i) => {
        const anterior = lista[i - 1];
        const junto = anterior && anterior.autor === m.autor ? " burbuja-junta" : "";
        if (m.autor === "sistema") return <p key={m.id} className="mensaje-sistema">{m.texto}</p>;
        const propia = m.autor === "cliente";
        return (
          <div key={m.id} className={`burbuja ${propia ? "burbuja-propia" : "burbuja-otro"}${junto}`}>
            {m.autor === "barbero" && <span className="burbuja-autor">{m.barbero}</span>}
            <span className="solo-lector">{propia ? "Vos: " : m.autor === "barbero" ? "" : "Barbería Oeste: "}</span>
            {m.texto}
            {m.tarjeta && <TarjetaTurno tarjeta={m.tarjeta} />}
            <span className="burbuja-hora">{m.id === "pendiente" ? "Enviando…" : hora(m.creado)}</span>
          </div>
        );
      })}
      {escribiendo && (
        <div className="burbuja burbuja-otro escribiendo" role="status">
          <span className="puntos" aria-hidden="true"><span /><span /><span /></span>
          <span className="escribiendo-texto">escribiendo…</span>
        </div>
      )}
      {error && (
        <div className="mensaje-sistema mensaje-sistema-error" role="alert">
          {error.texto}{" "}
          <button type="button" className="boton-discreto chico" onClick={error.reintentar}>Reintentar</button>
        </div>
      )}
    </div>
  );
}
