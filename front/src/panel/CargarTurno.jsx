import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { pesos } from "../datos/negocio.js";
import { usarDatos } from "../datos/usar-datos.js";

// Ventana para cargar a mano un turno de un cliente que llegó o llamó.
// Usa <dialog>, que ya maneja el foco, la tecla Escape y el fondo oscuro.
export default function CargarTurno({ fechaInicial, onCerrar, onListo }) {
  const { datos } = usarDatos();
  const ventana = useRef(null);
  const [form, setForm] = useState({ fecha: fechaInicial, hora: "", servicioId: "", nombre: "", celular: "", mail: "" });
  const [libres, setLibres] = useState(null);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    ventana.current?.showModal();
  }, []);

  useEffect(() => {
    if (datos && !form.servicioId) setForm((f) => ({ ...f, servicioId: String(datos.servicios[0]?.id ?? "") }));
  }, [datos, form.servicioId]);

  useEffect(() => {
    let vigente = true;
    setLibres(null);
    api(`/panel/libres?fecha=${form.fecha}`)
      .then((r) => {
        if (!vigente) return;
        setLibres(r.horarios);
        setForm((f) => ({ ...f, hora: r.horarios.includes(f.hora) ? f.hora : (r.horarios[0] ?? "") }));
      })
      .catch(() => vigente && setLibres([]));
    return () => {
      vigente = false;
    };
  }, [form.fecha]);

  const cambiar = (c) => (e) => setForm((f) => ({ ...f, [c]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErrores({});
    setError("");
    setEnviando(true);
    try {
      await api("/panel/turnos", { metodo: "POST", cuerpo: { ...form, servicioId: Number(form.servicioId) } });
      onListo(form.fecha);
    } catch (err) {
      setEnviando(false);
      if (err.campos.length) setErrores(Object.fromEntries(err.campos.map((c) => [c.campo, c.mensaje])));
      else setError(err.message);
    }
  }

  const campoError = (c) =>
    errores[c] ? <p id={`error-${c}`} className="error-campo">{errores[c]}</p> : null;

  return (
    <dialog ref={ventana} className="ventana" onClose={onCerrar} aria-labelledby="titulo-cargar">
      <form onSubmit={enviar} className="ventana-form" noValidate>
        <div className="ventana-cabeza">
          <h2 id="titulo-cargar" className="h2">Cargar turno</h2>
          <button type="button" className="boton-discreto" onClick={() => ventana.current.close()} aria-label="Cerrar">
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="ct-fecha">Día</label>
            <input id="ct-fecha" type="date" value={form.fecha} onChange={cambiar("fecha")} required />
          </div>
          <div className="campo">
            <label htmlFor="ct-hora">Horario</label>
            <select id="ct-hora" value={form.hora} onChange={cambiar("hora")} disabled={!libres?.length} required>
              {libres === null && <option>Buscando…</option>}
              {libres?.length === 0 && <option value="">Sin horarios libres</option>}
              {libres?.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        </div>

        <div className="campo">
          <label htmlFor="ct-servicio">Servicio</label>
          <select id="ct-servicio" value={form.servicioId} onChange={cambiar("servicioId")} required>
            {datos?.servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {pesos(s.precio)}</option>)}
          </select>
        </div>

        <div className="campo">
          <label htmlFor="ct-nombre">Nombre del cliente</label>
          <input id="ct-nombre" value={form.nombre} onChange={cambiar("nombre")} maxLength={60} aria-invalid={Boolean(errores.nombre)} aria-describedby={errores.nombre ? "error-nombre" : undefined} required />
          {campoError("nombre")}
        </div>
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="ct-celular">Celular <span className="suave">(opcional)</span></label>
            <input id="ct-celular" type="tel" inputMode="tel" value={form.celular} onChange={cambiar("celular")} aria-invalid={Boolean(errores.celular)} aria-describedby={errores.celular ? "error-celular" : undefined} />
            {campoError("celular")}
          </div>
          <div className="campo">
            <label htmlFor="ct-mail">Mail <span className="suave">(opcional)</span></label>
            <input id="ct-mail" type="email" value={form.mail} onChange={cambiar("mail")} aria-invalid={Boolean(errores.mail)} aria-describedby={errores.mail ? "error-mail" : undefined} />
            {campoError("mail")}
          </div>
        </div>

        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}

        <div className="ventana-acciones">
          <button type="button" className="boton boton-secundario" onClick={() => ventana.current.close()}>Cancelar</button>
          <button type="submit" className="boton boton-principal" disabled={enviando || !form.hora}>{enviando ? "Guardando…" : "Guardar turno"}</button>
        </div>
      </form>
    </dialog>
  );
}
