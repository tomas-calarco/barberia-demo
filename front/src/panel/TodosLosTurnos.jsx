import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { fechaLarga, pesos } from "../datos/negocio.js";
import { hoy, sumarDias } from "./fechas.js";
import { Actualizado, usarRefresco, usarResaltados } from "./refresco.jsx";

const ESTADOS = { reservado: "Reservado", atendido: "Atendido", no_vino: "No vino", cancelado: "Cancelado" };

// Los turnos de todos los barberos, día por día (solo para mirar: cada barbero los maneja desde su agenda)
export default function TodosLosTurnos() {
  const [dia, setDia] = useState(hoy());
  const [barbero, setBarbero] = useState("");
  const [barberos, setBarberos] = useState([]);
  const [turnos, setTurnos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/admin/barberos").then(setBarberos).catch(() => {});
  }, []);

  // Qué se está mirando (día + barbero): si cambia mientras llega una respuesta vieja, se descarta
  const vista = `${dia}|${barbero}`;
  const vistaActual = useRef(vista);
  vistaActual.current = vista;
  const [cargado, setCargado] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const t = await api(`/admin/turnos?desde=${dia}&hasta=${dia}${barbero ? `&barbero=${barbero}` : ""}`);
      if (vistaActual.current !== `${dia}|${barbero}`) return false;
      setTurnos(t);
      setCargado(`${dia}|${barbero}`);
      setError("");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, [dia, barbero]);

  useEffect(() => setTurnos(null), [dia, barbero]); // al cambiar de día, no mostrar los del día anterior
  const actualizado = usarRefresco(cargar);
  const resaltados = usarResaltados(turnos, cargado);

  const activos = turnos?.filter((t) => t.estado !== "cancelado") ?? [];

  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Turnos de todos</p>
          <h1 className="h1">{dia === hoy() ? "Hoy" : fechaLarga(dia)}</h1>
        </div>
      </div>

      <div className="filtros-turnos">
        <div className="navegar-dia">
          <button type="button" className="boton boton-secundario flecha" onClick={() => setDia(sumarDias(dia, -1))} aria-label="Día anterior">
            <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <div className="campo">
            <label htmlFor="tt-dia" className="solo-lector">Día</label>
            <input id="tt-dia" type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
          </div>
          <button type="button" className="boton boton-secundario flecha" onClick={() => setDia(sumarDias(dia, 1))} aria-label="Día siguiente">
            <ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          {dia !== hoy() && <button type="button" className="boton-discreto chico" onClick={() => setDia(hoy())}>Hoy</button>}
        </div>
        <div className="campo">
          <label htmlFor="tt-barbero" className="solo-lector">Barbero</label>
          <select id="tt-barbero" value={barbero} onChange={(e) => setBarbero(e.target.value)}>
            <option value="">Todos los barberos</option>
            {barberos.map((b) => <option key={b.id} value={b.id}>{b.nombre}{b.activo ? "" : " (de baja)"}</option>)}
          </select>
        </div>
      </div>

      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      {!turnos && !error && <p className="suave" role="status">Cargando…</p>}
      {turnos && (
        <>
          <Actualizado cuando={actualizado} />
          <p className="chico suave resumen-dia">
            {activos.length} turno{activos.length === 1 ? "" : "s"} ·{" "}
            {dia < hoy()
              ? `${pesos(turnos.filter((t) => t.estado === "atendido").reduce((s, t) => s + t.precio, 0))} facturado`
              : `${pesos(activos.reduce((s, t) => s + t.precio, 0))} si vienen todos`}
          </p>
          {turnos.length === 0 && <p className="suave vacio-agenda">No hay turnos este día.</p>}
          <ul className="lista-dia lista-sin-estilo">
            {turnos.map((t) => (
              <li key={t.id} className={`fila-agenda${t.estado === "cancelado" ? " fila-cancelada" : ""}${resaltados.has(t.id) ? " fila-resaltada" : ""}`}>
                <span className="numeros fila-hora">{t.hora}</span>
                <div className="fila-cuerpo">
                  <p className="fila-cliente">
                    <strong>{t.cliente.nombre}</strong> <span className={`estado estado-${t.estado}`}>{ESTADOS[t.estado]}</span>
                  </p>
                  <p className="chico suave">
                    Con <span className="texto">{t.barbero}</span> · {t.servicio} · <span className="numeros">{pesos(t.precio)}</span>
                    {t.cliente.celular && ` · ${t.cliente.celular}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
