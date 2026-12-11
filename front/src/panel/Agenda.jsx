import { ChevronLeft, ChevronRight, MessageCircle, Phone, Plus } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { api } from "../api.js";
import { DIAS_CORTOS, fechaADate, fechaLarga, pesos } from "../datos/negocio.js";
import CargarTurno from "./CargarTurno.jsx";
import { hoy, lunesDe, sumarDias, yaEmpezo } from "./fechas.js";
import { Actualizado, usarRefresco, usarResaltados } from "./refresco.jsx";

const ESTADOS = { reservado: "Reservado", atendido: "Atendido", no_vino: "No vino", cancelado: "Cancelado" };

// Agenda del barbero: tira de la semana (con cuántos turnos hay cada día) y el detalle del día elegido
export default function Agenda() {
  const [dia, setDia] = useState(hoy());
  const lunes = lunesDe(dia);
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const semanaPedida = useRef(lunes);
  semanaPedida.current = lunes;

  // Devuelve false si falló. Si mientras tanto se cambió de semana, descarta la respuesta vieja.
  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await api(`/panel/agenda?desde=${lunes}&hasta=${sumarDias(lunes, 6)}`);
      if (semanaPedida.current !== lunes) return false;
      setDatos({ ...respuesta, lunes });
      setError("");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setCargando(false);
    }
  }, [lunes]);

  const actualizado = usarRefresco(cargar);
  const resaltados = usarResaltados(datos?.turnos, datos?.lunes);

  const turnosDia = (datos?.turnos ?? []).filter((t) => t.fecha === dia);
  const bloqueosDia = (datos?.bloqueos ?? []).filter((b) => b.desdeFecha <= dia && b.hastaFecha >= dia);
  const activosPorDia = (f) => (datos?.turnos ?? []).filter((t) => t.fecha === f && t.estado !== "cancelado").length;
  const [cargandoTurno, setCargandoTurno] = useState(false);

  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Agenda</p>
          <h1 className="h1">{dia === hoy() ? "Hoy" : fechaLarga(dia)}</h1>
        </div>
        <button type="button" className="boton boton-principal" onClick={() => setCargandoTurno(true)}>
          <Plus size={20} strokeWidth={1.5} aria-hidden="true" /> Cargar turno
        </button>
      </div>

      <div className="semana">
        <button type="button" className="boton boton-secundario flecha" onClick={() => setDia(sumarDias(dia, -7))} aria-label="Semana anterior">
          <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <ul className="semana-dias">
          {semana.map((f) => {
            const d = fechaADate(f);
            const cantidad = activosPorDia(f);
            return (
              <li key={f}>
                <button
                  type="button"
                  className={`semana-dia${f === hoy() ? " es-hoy" : ""}`}
                  aria-pressed={f === dia}
                  aria-label={`${fechaLarga(f)}: ${cantidad} turno${cantidad === 1 ? "" : "s"}`}
                  onClick={() => setDia(f)}
                >
                  <span className="micro">{DIAS_CORTOS[d.getDay()]}</span>
                  <span className="semana-numero numeros">{d.getDate()}</span>
                  <span className="semana-cantidad numeros">{datos ? cantidad : "·"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="boton boton-secundario flecha" onClick={() => setDia(sumarDias(dia, 7))} aria-label="Semana siguiente">
          <ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <div className="bajo-semana">
        {dia !== hoy() ? (
          <button type="button" className="boton-discreto chico ir-hoy" onClick={() => setDia(hoy())}>Ir a hoy</button>
        ) : (
          <span />
        )}
        <Actualizado cuando={actualizado} />
      </div>

      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      {cargando && !datos && <p className="suave" role="status">Cargando…</p>}

      {datos && (
        <section aria-label={`Turnos del ${fechaLarga(dia)}`} className="lista-dia">
          {bloqueosDia.map((b) => (
            <div key={`b${b.id}`} className="fila-agenda fila-bloqueo">
              <span className="numeros fila-hora">{b.desdeFecha === dia ? b.desdeHora : "00:00"}</span>
              <div>
                <span className="estado estado-bloqueado">Bloqueado</span>{" "}
                <span className="chico suave">
                  hasta {b.hastaFecha === dia ? b.hastaHora : fechaLarga(b.hastaFecha)}
                  {b.motivo ? ` · ${b.motivo}` : ""}
                </span>
              </div>
            </div>
          ))}
          {turnosDia.map((t) => (
            <FilaTurno key={t.id} turno={t} onCambio={cargar} resaltado={resaltados.has(t.id)} />
          ))}
          {!turnosDia.length && !bloqueosDia.length && <p className="suave vacio-agenda">No tenés turnos este día.</p>}
        </section>
      )}

      {cargandoTurno && (
        <CargarTurno
          fechaInicial={dia >= hoy() ? dia : hoy()}
          onCerrar={() => setCargandoTurno(false)}
          onListo={(fecha) => {
            setCargandoTurno(false);
            setDia(fecha);
            cargar();
          }}
        />
      )}
    </>
  );
}

function FilaTurno({ turno, onCambio, resaltado }) {
  const [enviando, setEnviando] = useState(false);
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false);
  const [error, setError] = useState("");
  const empezo = yaEmpezo(turno.fecha, turno.hora);

  async function cambiarEstado(estado) {
    setEnviando(true);
    setError("");
    try {
      await api(`/panel/turnos/${turno.id}`, { metodo: "PATCH", cuerpo: { estado } });
      await onCambio();
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
      setConfirmarCancelacion(false);
    }
  }

  const { cliente } = turno;
  const celular = cliente.celular?.replace(/\D/g, "");
  return (
    <div className={`fila-agenda${turno.estado === "cancelado" ? " fila-cancelada" : ""}${resaltado ? " fila-resaltada" : ""}`}>
      <span className="numeros fila-hora">{turno.hora}</span>
      <div className="fila-cuerpo">
        <p className="fila-cliente">
          <strong>{cliente.nombre}</strong> <span className={`estado estado-${turno.estado}`}>{ESTADOS[turno.estado]}</span>
        </p>
        <p className="chico suave">
          {turno.servicio} · <span className="numeros">{pesos(turno.precio)}</span>
          {turno.asignadoAlAzar && " · Eligió “Cualquiera”"}
          {turno.origen === "panel" && " · Cargado a mano"}
          {turno.origen === "bot" && " · Por el bot de WhatsApp"}
        </p>
        {celular && (
          <p className="chico fila-contacto">
            <a href={`tel:${celular}`}><Phone size={14} strokeWidth={1.5} aria-hidden="true" /> {cliente.celular}</a>
            <a href={`https://wa.me/${celular.length <= 10 ? `549${celular}` : celular}`} target="_blank" rel="noreferrer">
              <MessageCircle size={14} strokeWidth={1.5} aria-hidden="true" /> WhatsApp
            </a>
          </p>
        )}
        {error && <p className="chico error-texto" role="alert">{error}</p>}
      </div>
      <div className="fila-acciones">
        {turno.estado !== "cancelado" && empezo && (
          <>
            <button type="button" className="boton boton-secundario chico" disabled={enviando || turno.estado === "atendido"} onClick={() => cambiarEstado("atendido")}>Atendido</button>
            <button type="button" className="boton boton-secundario chico" disabled={enviando || turno.estado === "no_vino"} onClick={() => cambiarEstado("no_vino")}>No vino</button>
          </>
        )}
        {turno.estado === "reservado" && !empezo && !confirmarCancelacion && (
          <button type="button" className="boton-discreto chico" onClick={() => setConfirmarCancelacion(true)}>Cancelar</button>
        )}
        {confirmarCancelacion && (
          <span className="confirmar-cancelacion chico">
            ¿Cancelar el turno de {cliente.nombre}?
            <button type="button" className="boton boton-secundario chico" disabled={enviando} onClick={() => cambiarEstado("cancelado")}>Sí, cancelar</button>
            <button type="button" className="boton-discreto chico" onClick={() => setConfirmarCancelacion(false)}>No</button>
          </span>
        )}
      </div>
    </div>
  );
}
