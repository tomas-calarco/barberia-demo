import { Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { api } from "../api.js";
import { fechaLarga } from "../datos/negocio.js";
import { hoy, sumarDias } from "./fechas.js";
import { usarRefresco } from "./refresco.jsx";

// Bloquear una franja de un día (almuerzo, trámite) o varios días seguidos (vacaciones)
export default function Bloqueos() {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setLista(await api("/panel/bloqueos"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  usarRefresco(cargar); // por si otro dispositivo (o el admin) cambia algo

  async function borrar(id) {
    setError("");
    try {
      await api(`/panel/bloqueos/${id}`, { metodo: "DELETE" });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Bloqueos</p>
          <h1 className="h1">Horarios sin turnos</h1>
        </div>
      </div>
      <p className="suave texto-intro">Lo que bloquees no se ofrece en la página de reservas. Si en ese rango ya tenés turnos, primero cancelalos desde la agenda.</p>

      <NuevoBloqueo onListo={cargar} />

      <section aria-labelledby="titulo-proximos" className="bloque-lista">
        <h2 id="titulo-proximos" className="h3">Próximos bloqueos</h2>
        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
        {lista === null && !error && <p className="suave" role="status">Cargando…</p>}
        {lista?.length === 0 && <p className="suave">No tenés bloqueos.</p>}
        <ul className="lista-bloqueos">
          {lista?.map((b) => (
            <li key={b.id} className="fila-agenda">
              <div className="fila-cuerpo">
                <p>
                  <strong>{describir(b)}</strong>
                </p>
                {b.motivo && <p className="chico suave">{b.motivo}</p>}
              </div>
              <button type="button" className="boton boton-secundario chico" onClick={() => borrar(b.id)} aria-label={`Quitar bloqueo: ${describir(b)}`}>
                <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" /> Quitar
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// "Miércoles 16 de diciembre, de 13:00 a 14:00" o "Del lunes 5 al viernes 9 de enero"
function describir(b) {
  if (b.desdeFecha === b.hastaFecha) return `${mayuscula(fechaLarga(b.desdeFecha))}, de ${b.desdeHora} a ${b.hastaHora}`;
  const diasEnteros = b.desdeHora === "00:00" && b.hastaHora === "00:00";
  if (diasEnteros) return `Del ${fechaLarga(b.desdeFecha)} al ${fechaLarga(sumarDias(b.hastaFecha, -1))}`;
  return `Del ${fechaLarga(b.desdeFecha)} ${b.desdeHora} al ${fechaLarga(b.hastaFecha)} ${b.hastaHora}`;
}

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);

function NuevoBloqueo({ onListo }) {
  const [tipo, setTipo] = useState("franja");
  const [form, setForm] = useState({ fecha: hoy(), desdeHora: "13:00", hastaHora: "14:00", desdeFecha: hoy(), hastaFecha: sumarDias(hoy(), 6), motivo: "" });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const cambiar = (c) => (e) => setForm((f) => ({ ...f, [c]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setError("");
    // Varios días: del primer día a las 00:00 hasta el día siguiente al último a las 00:00
    const cuerpo =
      tipo === "franja"
        ? { desdeFecha: form.fecha, desdeHora: form.desdeHora, hastaFecha: form.fecha, hastaHora: form.hastaHora, motivo: form.motivo }
        : { desdeFecha: form.desdeFecha, desdeHora: "00:00", hastaFecha: sumarDias(form.hastaFecha, 1), hastaHora: "00:00", motivo: form.motivo };
    setEnviando(true);
    try {
      await api("/panel/bloqueos", { metodo: "POST", cuerpo });
      setForm((f) => ({ ...f, motivo: "" }));
      await onListo();
    } catch (err) {
      setError(err.campos?.[0]?.mensaje ?? err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta-panel" onSubmit={enviar}>
      <fieldset className="selector-tipo">
        <legend className="micro suave">Qué querés bloquear</legend>
        <label>
          <input type="radio" name="tipo" checked={tipo === "franja"} onChange={() => setTipo("franja")} /> Unas horas de un día
        </label>
        <label>
          <input type="radio" name="tipo" checked={tipo === "dias"} onChange={() => setTipo("dias")} /> Días enteros
        </label>
      </fieldset>

      {tipo === "franja" ? (
        <div className="tres-columnas">
          <div className="campo">
            <label htmlFor="bl-fecha">Día</label>
            <input id="bl-fecha" type="date" min={hoy()} value={form.fecha} onChange={cambiar("fecha")} required />
          </div>
          <div className="campo">
            <label htmlFor="bl-desde">Desde</label>
            <input id="bl-desde" type="time" step={1800} value={form.desdeHora} onChange={cambiar("desdeHora")} required />
          </div>
          <div className="campo">
            <label htmlFor="bl-hasta">Hasta</label>
            <input id="bl-hasta" type="time" step={1800} value={form.hastaHora} onChange={cambiar("hastaHora")} required />
          </div>
        </div>
      ) : (
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="bl-desde-fecha">Primer día</label>
            <input id="bl-desde-fecha" type="date" min={hoy()} value={form.desdeFecha} onChange={cambiar("desdeFecha")} required />
          </div>
          <div className="campo">
            <label htmlFor="bl-hasta-fecha">Último día</label>
            <input id="bl-hasta-fecha" type="date" min={form.desdeFecha} value={form.hastaFecha} onChange={cambiar("hastaFecha")} required />
          </div>
        </div>
      )}

      <div className="campo">
        <label htmlFor="bl-motivo">Motivo <span className="suave">(opcional, solo lo ves vos)</span></label>
        <input id="bl-motivo" value={form.motivo} onChange={cambiar("motivo")} maxLength={80} placeholder={tipo === "franja" ? "Almuerzo" : "Vacaciones"} />
      </div>

      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      <button type="submit" className="boton boton-principal" disabled={enviando}>{enviando ? "Guardando…" : "Bloquear"}</button>
    </form>
  );
}
