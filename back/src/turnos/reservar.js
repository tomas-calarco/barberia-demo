// Crea un turno revisando todo en el servidor: día abierto, horario libre, anticipación, barbero activo.
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { cargarDia, libresDelDia, ordenParaCualquiera } from "./disponibilidad.js";
import { aInstante, diasReservables, minutosDeHora } from "./tiempo.js";

export const nuevoCodigo = () => randomBytes(18).toString("base64url"); // 24 caracteres al azar

const esHorarioRepetido = (e) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// datos: { barbero: "cualquiera" | id, fecha, hora, servicioId, nombre, celular?, mail? }
// opciones.origen: "web" (página pública), "bot" (el bot de WhatsApp; datos.charlaId = su charla) o "panel" (lo carga el barbero)
export async function reservar(datos, { origen = "web", ahora = new Date() } = {}) {
  const publico = origen !== "panel"; // la web y el bot cumplen las reglas del cliente (anticipación, 2 semanas)
  const minutos = minutosDeHora(datos.hora);

  if (publico && !diasReservables(ahora).includes(datos.fecha)) {
    throw new ErrorConEstado(400, "Solo se puede reservar desde hoy hasta 2 semanas adelante.");
  }

  const servicio = await db.servicio.findFirst({ where: { id: datos.servicioId, activo: true } });
  if (!servicio) throw new ErrorConEstado(400, "Ese servicio no existe.");

  const dia = await cargarDia(datos.fecha);
  const libres = libresDelDia(dia, { ahora, conAnticipacion: publico }).get(minutos) ?? [];

  let candidatos;
  if (datos.barbero === "cualquiera") {
    candidatos = ordenParaCualquiera(libres, dia);
  } else {
    if (!dia.barberos.some((b) => b.id === datos.barbero)) throw new ErrorConEstado(400, "Ese barbero no existe.");
    candidatos = libres.includes(datos.barbero) ? [datos.barbero] : [];
  }
  if (!candidatos.length) throw new ErrorConEstado(409, "Ese horario ya no está disponible. Elegí otro.");

  const inicio = aInstante(datos.fecha, minutos);
  // Si otra persona reservó el mismo horario un instante antes, la base rechaza el repetido
  // (regla @@unique del esquema) y probamos con el siguiente barbero libre.
  for (const barberoId of candidatos) {
    try {
      return await db.turno.create({
        data: {
          barberoId,
          servicioId: servicio.id,
          inicio,
          precio: servicio.precio,
          clienteNombre: datos.nombre,
          clienteCelular: datos.celular ?? null,
          clienteMail: datos.mail ?? null,
          origen,
          charlaId: datos.charlaId ?? null,
          asignadoAlAzar: datos.barbero === "cualquiera",
          codigo: nuevoCodigo(),
        },
        include: { barbero: { select: { nombre: true } }, servicio: { select: { nombre: true } } },
      });
    } catch (e) {
      if (!esHorarioRepetido(e)) throw e;
    }
  }
  throw new ErrorConEstado(409, "Ese horario se acaba de ocupar. Elegí otro.");
}
