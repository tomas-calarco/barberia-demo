// Cómo se muestra un turno hacia afuera (sin datos internos)
import { aLocal } from "./tiempo.js";

// Para el cliente: confirmación de la reserva y página de cancelar
export function turnoParaCliente(t) {
  const { fecha, hora } = aLocal(t.inicio);
  return {
    codigo: t.codigo,
    fecha,
    hora,
    barbero: t.barbero.nombre,
    servicio: t.servicio.nombre,
    precio: t.precio,
    nombre: t.clienteNombre,
    estado: t.estado,
  };
}

// Para el panel del barbero: incluye los datos de contacto del cliente
export function turnoParaPanel(t) {
  const { fecha, hora } = aLocal(t.inicio);
  return {
    id: t.id,
    fecha,
    hora,
    barberoId: t.barberoId,
    barbero: t.barbero?.nombre,
    servicio: t.servicio.nombre,
    precio: t.precio,
    cliente: { nombre: t.clienteNombre, celular: t.clienteCelular, mail: t.clienteMail },
    estado: t.estado,
    origen: t.origen,
    asignadoAlAzar: t.asignadoAlAzar,
  };
}

export function bloqueoParaPanel(b) {
  const desde = aLocal(b.desde);
  const hasta = aLocal(b.hasta);
  return { id: b.id, desdeFecha: desde.fecha, desdeHora: desde.hora, hastaFecha: hasta.fecha, hastaHora: hasta.hora, motivo: b.motivo };
}
