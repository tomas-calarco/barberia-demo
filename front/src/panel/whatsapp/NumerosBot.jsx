import { useCallback, useState } from "react";
import { api } from "../../api.js";
import { Actualizado, usarRefresco } from "../refresco.jsx";

const numero = (n) => n.toLocaleString("es-AR");

// Panel > WhatsApp > Números del bot (solo admin)
export default function NumerosBot() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setDatos(await api("/panel/whatsapp/numeros"));
      setError("");
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);
  const actualizado = usarRefresco(cargar);

  if (!datos) return error ? <p className="mensaje mensaje-error" role="alert">{error}</p> : <p className="suave" role="status">Cargando…</p>;

  const sinCupo = datos.ia.usados >= datos.ia.tope;
  return (
    <section className="numeros-bot" aria-label="Números del bot">
      <Actualizado cuando={actualizado} />
      {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      <div className="tiles">
        <Tile etiqueta="Charlas" valor={numero(datos.charlas)} />
        <Tile etiqueta="Mensajes de clientes" valor={numero(datos.mensajes)} />
        <Tile etiqueta="Turnos del bot" valor={numero(datos.turnos)} detalle={`${numero(datos.cancelados)} ${datos.cancelados === 1 ? "cancelado" : "cancelados"}`} />
        <Tile etiqueta="Pidieron una persona" valor={numero(datos.derivadas)} />
      </div>
      <div className="tarjeta-panel uso-ia">
        <h2 className="h3">Uso de la IA hoy</h2>
        <p className="numeros">{numero(datos.ia.usados)} de {numero(datos.ia.tope)} mensajes</p>
        <progress value={Math.min(datos.ia.usados, datos.ia.tope)} max={datos.ia.tope || 1} aria-label="Uso de la IA hoy" />
        <p className="chico suave">
          {sinCupo ? "Se llegó al tope: hasta mañana el bot responde con botones, sin IA." : "Si se llega al tope, el bot sigue respondiendo con botones, sin IA."}
        </p>
      </div>
      <p className="chico suave">En la demo, estos números vuelven a cero cada noche.</p>
    </section>
  );
}

function Tile({ etiqueta, valor, detalle }) {
  return (
    <div className="tile">
      <p className="micro suave">{etiqueta}</p>
      <p className="tile-valor numeros">{valor}</p>
      {detalle && <p className="chico suave">{detalle}</p>}
    </div>
  );
}
