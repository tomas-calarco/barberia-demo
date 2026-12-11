import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { AvisoDemo } from "../PanelLayout.jsx";

// Mismos máximos que el servidor (back/src/bot/info.js)
const CAMPOS = [
  { id: "bienvenida", etiqueta: "Mensaje de bienvenida", ayuda: "Lo primero que manda el bot cuando alguien abre la charla.", max: 300, filas: 3 },
  { id: "direccion", etiqueta: "Dirección y cómo llegar", ayuda: "Calle, altura, barrio y alguna referencia (subte, colectivo, estacionamiento).", max: 300, filas: 3 },
  { id: "mediosPago", etiqueta: "Medios de pago", ayuda: "Efectivo, transferencia, tarjetas…", max: 300, filas: 3 },
  { id: "politicas", etiqueta: "Políticas", ayuda: "Atrasos, cancelaciones, menores, etc. Opcional.", max: 1000, filas: 6, opcional: true },
  { id: "faq", etiqueta: "Preguntas frecuentes", ayuda: "En texto libre: una pregunta y su respuesta por línea. Opcional.", max: 3000, filas: 10, opcional: true },
];

// Info del bot (solo admin): lo que el bot sabe además de servicios, precios y horarios (esos salen de Ajustes)
export default function InfoBot() {
  const [form, setForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api("/panel/whatsapp/info").then(setForm).catch((e) => setAviso({ tipo: "error", texto: e.message }));
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setErrores({});
    setAviso(null);
    setGuardando(true);
    try {
      const cuerpo = Object.fromEntries(CAMPOS.map((c) => [c.id, form[c.id]]));
      setForm(await api("/panel/whatsapp/info", { metodo: "PUT", cuerpo }));
      setAviso({ tipo: "ok", texto: "Guardamos la info: el bot la usa desde el próximo mensaje." });
    } catch (err) {
      if (err.campos?.length) setErrores(Object.fromEntries(err.campos.map((c) => [c.campo, c.mensaje])));
      const demo = err.estado === 403 && err.message.startsWith("Disponible");
      setAviso({ tipo: demo ? "demo" : "error", texto: err.message });
    } finally {
      setGuardando(false);
    }
  }

  if (!form) return aviso ? <p className={`mensaje mensaje-${aviso.tipo}`} role="alert">{aviso.texto}</p> : <p className="suave" role="status">Cargando…</p>;

  return (
    <>
      <AvisoDemo />
      <div className="info-bot">
        <form className="tarjeta-panel" onSubmit={guardar} noValidate aria-labelledby="titulo-info-bot">
          <div>
            <h2 id="titulo-info-bot" className="h3">Lo que sabe el bot</h2>
            <p className="chico suave">Servicios, precios y horarios los toma solo de Ajustes. Acá va el resto: escribilo como se lo dirías a un cliente.</p>
          </div>
          {CAMPOS.map((c) => {
            const largo = form[c.id]?.length ?? 0;
            const error = errores[c.id];
            return (
              <div className="campo" key={c.id}>
                <label htmlFor={`ib-${c.id}`}>
                  {c.etiqueta}
                  {c.opcional && <span className="suave"> (opcional)</span>}
                </label>
                <textarea
                  id={`ib-${c.id}`}
                  rows={c.filas}
                  value={form[c.id]}
                  onChange={(e) => setForm((f) => ({ ...f, [c.id]: e.target.value }))}
                  aria-invalid={Boolean(error) || largo > c.max}
                  aria-describedby={`ib-${c.id}-ayuda ib-${c.id}-cuenta${error ? ` ib-${c.id}-error` : ""}`}
                  required={!c.opcional}
                />
                <div className="campo-pie">
                  <p id={`ib-${c.id}-ayuda`} className="ayuda">{c.ayuda}</p>
                  <p id={`ib-${c.id}-cuenta`} className={`micro numeros contador${largo > c.max ? " contador-pasado" : ""}`}>
                    {largo} / {c.max}
                  </p>
                </div>
                {error && <p id={`ib-${c.id}-error`} className="error-campo">{error}</p>}
              </div>
            );
          })}
          {aviso && (
            <p className={`mensaje mensaje-${aviso.tipo}`} role={aviso.tipo === "ok" ? "status" : "alert"}>
              {aviso.texto}
            </p>
          )}
          <button type="submit" className="boton boton-principal" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </form>

        <aside className="vista-previa-wa" aria-labelledby="titulo-vista-previa">
          <h2 id="titulo-vista-previa" className="micro suave">Vista previa de la bienvenida</h2>
          <div className="chat-fondo-previa">
            <p className="burbuja burbuja-otro">{form.bienvenida || "…"}</p>
          </div>
        </aside>
      </div>
    </>
  );
}
