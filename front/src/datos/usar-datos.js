// Trae una sola vez los datos públicos (barberos, servicios, horarios, días reservables) y los comparte.
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { DIAS_SEMANA } from "./negocio.js";

let pedido = null;

export function recargarDatos() {
  pedido = null;
}

export function usarDatos() {
  const [estado, setEstado] = useState({ datos: null, error: null });
  useEffect(() => {
    let vigente = true;
    pedido ??= api("/publico/datos");
    pedido
      .then((datos) => vigente && setEstado({ datos, error: null }))
      .catch((error) => {
        pedido = null; // para poder reintentar
        if (vigente) setEstado({ datos: null, error });
      });
    return () => {
      vigente = false;
    };
  }, []);
  return estado;
}

// [{dia:2,abre:"10:00",cierra:"20:00"}, …] → "Martes a sábado, de 10 a 20" (o una línea por grupo si cambian)
export function resumenHorarios(horarios) {
  if (!horarios?.length) return "";
  const grupos = [];
  for (const h of horarios) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.abre === h.abre && ultimo.cierra === h.cierra && ultimo.hasta === h.dia - 1) ultimo.hasta = h.dia;
    else grupos.push({ desde: h.dia, hasta: h.dia, abre: h.abre, cierra: h.cierra });
  }
  const hora = (t) => (t.endsWith(":00") ? String(Number(t.slice(0, 2))) : t);
  return grupos
    .map((g) => {
      const dias = g.desde === g.hasta ? DIAS_SEMANA[g.desde] : `${DIAS_SEMANA[g.desde]} a ${DIAS_SEMANA[g.hasta]}`;
      return `${dias[0].toUpperCase()}${dias.slice(1)}, de ${hora(g.abre)} a ${hora(g.cierra)}`;
    })
    .join(" · ");
}
