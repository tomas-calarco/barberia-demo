// Formato de los datos que llegan del navegador. Si algo no cumple, la API responde 400 con el detalle.
import { z } from "zod";
import { minutosDeHora, partesFecha } from "./turnos/tiempo.js";

const texto = (max) => z.string().trim().min(1, "Es obligatorio.").max(max, `Máximo ${max} caracteres.`);

export const esquemaId = z.coerce.number().int().positive();

export const esquemaFecha = z.string().refine((f) => partesFecha(f) !== null, "Fecha inválida (formato AAAA-MM-DD).");
export const esquemaHora = z.string().refine((h) => minutosDeHora(h) !== null, "Hora inválida (formato HH:MM).");

// Celular argentino: se aceptan espacios, guiones y +; tienen que quedar entre 8 y 15 números
export const esquemaCelular = z
  .string()
  .trim()
  .transform((c) => c.replace(/[\s\-()]/g, ""))
  .refine((c) => /^\+?\d{8,15}$/.test(c), "Celular inválido.");

// "cualquiera" o el id de un barbero
export const esquemaBarberoElegido = z.union([z.literal("cualquiera"), esquemaId], { error: "Barbero inválido." });

export const esquemaDisponibilidad = z.object({
  barbero: esquemaBarberoElegido,
  fecha: esquemaFecha,
});

// Reserva desde la página pública: los 3 datos del cliente son obligatorios
export const esquemaReserva = z.object({
  barbero: esquemaBarberoElegido,
  fecha: esquemaFecha,
  hora: esquemaHora,
  servicioId: esquemaId,
  nombre: texto(60),
  celular: esquemaCelular,
  mail: z.email("Mail inválido.").trim().toLowerCase().max(120),
});

// Turno cargado a mano desde el panel (cliente que llegó o llamó): solo el nombre es obligatorio
export const esquemaTurnoManual = z.object({
  fecha: esquemaFecha,
  hora: esquemaHora,
  servicioId: esquemaId,
  nombre: texto(60),
  celular: esquemaCelular.optional().or(z.literal("").transform(() => undefined)),
  mail: z.email("Mail inválido.").trim().toLowerCase().max(120).optional().or(z.literal("").transform(() => undefined)),
});

export const esquemaCodigo = z.string().regex(/^[A-Za-z0-9_-]{20,40}$/, "Código inválido.");

export const esquemaCambioEstado = z.object({
  estado: z.enum(["atendido", "no_vino", "cancelado"]),
});

// Bloqueo: desde una fecha y hora hasta otra (para vacaciones, desde las 00:00 del primer día hasta las 00:00 del día siguiente al último)
export const esquemaBloqueo = z.object({
  desdeFecha: esquemaFecha,
  desdeHora: esquemaHora,
  hastaFecha: esquemaFecha,
  hastaHora: esquemaHora,
  motivo: z.string().trim().max(80).optional(),
});

export const esquemaRango = z.object({
  desde: esquemaFecha,
  hasta: esquemaFecha,
});

export const esquemaLogin = z.object({
  usuario: z.string().trim().toLowerCase().min(1).max(40),
  password: z.string().min(1).max(200),
});

export const esquemaNuevaContrasena = z.object({
  actual: z.string().min(1).max(200),
  nueva: z.string().min(12, "La contraseña nueva tiene que tener al menos 12 caracteres.").max(200),
});
