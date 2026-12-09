// Refresco automático del panel: para la compu que queda abierta en el local mostrando los turnos.
// Vuelve a pedir los datos cada 30 segundos mientras la pestaña está a la vista, y enseguida
// cuando el barbero vuelve a la pestaña o la compu se despierta. Con la pestaña escondida no consulta.
import { useEffect, useRef, useState } from "react";

const CADA_MS = 30_000;
const MINIMO_ENTRE_PEDIDOS_MS = 5_000; // al volver a la pestaña, si recién se actualizó no repite

export function usarRefresco(cargar) {
  const [actualizado, setActualizado] = useState(null);
  const ultimo = useRef(0);
  const funcion = useRef(cargar);
  funcion.current = cargar;

  useEffect(() => {
    let vigente = true;
    async function refrescar(forzar = false) {
      if (document.visibilityState !== "visible") return;
      if (!forzar && Date.now() - ultimo.current < MINIMO_ENTRE_PEDIDOS_MS) return;
      ultimo.current = Date.now();
      const ok = await funcion.current({ silencioso: !forzar });
      if (vigente && ok !== false) setActualizado(new Date());
    }
    refrescar(true);
    const intervalo = setInterval(() => refrescar(true), CADA_MS);
    const alVolver = () => refrescar(false);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    window.addEventListener("online", alVolver);
    return () => {
      vigente = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.removeEventListener("online", alVolver);
    };
  }, [cargar]); // si cambia qué se pide (otro día, otra semana), arranca de nuevo

  return actualizado;
}

// "Actualizado hace 20 s": se recalcula solo, sin anunciarlo a los lectores de pantalla cada vez
export function Actualizado({ cuando }) {
  const [, setTic] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTic((t) => t + 1), 10_000);
    return () => clearInterval(id);
  }, []);
  if (!cuando) return null;
  const segundos = Math.max(0, Math.round((Date.now() - cuando) / 1000));
  const texto = segundos < 10 ? "recién" : segundos < 60 ? `hace ${Math.floor(segundos / 10) * 10} s` : `hace ${Math.floor(segundos / 60)} min`;
  return (
    <p className="actualizado micro suave">
      <span className="punto-vivo" aria-hidden="true" /> Actualizado {texto}<span className="solo-escritorio"> · se actualiza solo</span>
    </p>
  );
}

// Devuelve los ids de los turnos que aparecieron o cambiaron de estado desde la carga anterior,
// para resaltarlos unos segundos. La primera carga (o al cambiar de día/semana) no resalta nada.
export function usarResaltados(lista, clave) {
  const previo = useRef(null);
  const temporizador = useRef(null);
  const [resaltados, setResaltados] = useState(() => new Set());

  useEffect(() => {
    if (!lista) return;
    const mapa = new Map(lista.map((t) => [t.id, t.estado]));
    const anterior = previo.current;
    previo.current = { clave, mapa };
    if (!anterior || anterior.clave !== clave) return;
    const cambiados = lista.filter((t) => anterior.mapa.get(t.id) !== t.estado).map((t) => t.id);
    if (!cambiados.length) return;
    setResaltados(new Set(cambiados));
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setResaltados(new Set()), 10_000);
  }, [lista, clave]);

  useEffect(() => () => clearTimeout(temporizador.current), []);
  return resaltados;
}
