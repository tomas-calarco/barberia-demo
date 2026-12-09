import { useEffect, useState } from "react";
import { api } from "../api.js";
import { hoy, primeroDelMes } from "./fechas.js";

// Cuántos cortes hizo el barbero en un rango de fechas (el resto de los números los ve el admin)
export default function Numeros() {
  const [rango, setRango] = useState({ desde: primeroDelMes(hoy()), hasta: hoy() });
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    setError("");
    if (!rango.desde || !rango.hasta || rango.desde > rango.hasta) {
      setResultado(null);
      setError("Elegí un rango válido: el primer día tiene que ser antes que el último.");
      return;
    }
    api(`/panel/numeros?desde=${rango.desde}&hasta=${rango.hasta}`)
      .then((r) => vigente && setResultado(r))
      .catch((e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [rango]);

  const cambiar = (c) => (e) => setRango((r) => ({ ...r, [c]: e.target.value }));

  return (
    <>
      <div className="panel-cabeza">
        <div>
          <p className="micro suave">Mis números</p>
          <h1 className="h1">Cortes hechos</h1>
        </div>
      </div>
      <div className="tarjeta-panel">
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="nu-desde">Desde</label>
            <input id="nu-desde" type="date" value={rango.desde} onChange={cambiar("desde")} />
          </div>
          <div className="campo">
            <label htmlFor="nu-hasta">Hasta</label>
            <input id="nu-hasta" type="date" value={rango.hasta} onChange={cambiar("hasta")} />
          </div>
        </div>
        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
        {resultado && (
          <p className="numero-grande" aria-live="polite">
            <span className="numeros">{resultado.atendidos}</span>
            <span className="suave chico">turno{resultado.atendidos === 1 ? "" : "s"} marcado{resultado.atendidos === 1 ? "" : "s"} como atendido{resultado.atendidos === 1 ? "" : "s"}</span>
          </p>
        )}
      </div>
    </>
  );
}
