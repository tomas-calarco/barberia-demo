// Las herramientas que la IA puede pedirle al servidor. La IA nunca toca la base: pide una herramienta,
// el servidor la ejecuta con las mismas reglas que la página (y algunas más) y le devuelve el resultado.
// Todo lo importante se valida ACÁ, no en las instrucciones de la IA: aunque alguien la engañe, el servidor dice que no.
import { z } from "zod";
import { db } from "../db.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { estaBloqueado, sumarIntento } from "../seguridad/limite-intentos.js";
import { cargarDia, libresDelDia } from "../turnos/disponibilidad.js";
import { reservar } from "../turnos/reservar.js";
import { armarTarjeta } from "./tarjeta.js";
import { limpiarTexto } from "./texto.js";
import { aLocal, diaDeLaSemana, diasReservables, llegaConAnticipacion, minutosDeHora, textoHora } from "../turnos/tiempo.js";
import { esquemaCelular, esquemaFecha, esquemaHora } from "../validaciones.js";

// Límites del bot (además de los de siempre: horario de atención, 1 h antes, 2 semanas adelante)
export const LIMITES_BOT = {
  turnosActivosPorCharla: 1, // una charla no puede tener más de 1 turno por delante
  turnosActivosPorCelular: 1, // ni el mismo celular, aunque abra otra charla
  reservasPorMensaje: 1,
  cancelacionesPorMensaje: 1,
};

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const pesos = (n) => `$${n.toLocaleString("es-AR")}`;
const normalizar = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const fechaCorta = (fecha) => `${Number(fecha.slice(8))}/${Number(fecha.slice(5, 7))}`;

// ---------- Lo que la IA ve de cada herramienta (formato de Gemini) ----------

export const DECLARACIONES = [
  {
    name: "ver_horarios_libres",
    description: "Horarios libres de un día. Usala siempre antes de ofrecer horarios: nunca los supongas.",
    parameters: {
      type: "object",
      properties: {
        fecha: { type: "string", description: "Día en formato AAAA-MM-DD" },
        barbero: { type: "string", description: 'Nombre del barbero, o "cualquiera" si no tiene preferencia' },
        desde: { type: "string", description: "Opcional, HH:MM: solo horarios desde esa hora (por ejemplo 14:00 si pide a la tarde)" },
        hasta: { type: "string", description: "Opcional, HH:MM: solo horarios antes de esa hora (por ejemplo 13:00 si pide a la mañana)" },
      },
      required: ["fecha"],
    },
  },
  {
    name: "reservar_turno",
    description:
      "Reserva UN turno. La primera vez devuelve un resumen para que el cliente confirme; si en su mensaje siguiente dice que sí, llamala de nuevo con los MISMOS datos y ahí se reserva.",
    parameters: {
      type: "object",
      properties: {
        fecha: { type: "string", description: "AAAA-MM-DD" },
        hora: { type: "string", description: "HH:MM, por ejemplo 15:30" },
        barbero: { type: "string", description: 'Nombre del barbero o "cualquiera"' },
        servicio: { type: "string", description: "Nombre del servicio, por ejemplo Corte" },
        nombre: { type: "string", description: "Nombre del cliente" },
        celular: { type: "string", description: "Celular del cliente" },
      },
      required: ["fecha", "hora", "barbero", "servicio", "nombre", "celular"],
    },
  },
  {
    name: "ver_mis_turnos",
    description: "Los turnos por delante del cliente de esta charla, con su turnoId. Usala antes de cancelar.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "cancelar_turno",
    description: "Cancela UN turno del cliente, con el turnoId que dio ver_mis_turnos. La primera vez pide confirmación; si el cliente dice que sí, llamala de nuevo con el mismo turnoId.",
    parameters: { type: "object", properties: { turnoId: { type: "integer" } }, required: ["turnoId"] },
  },
  {
    name: "derivar_a_persona",
    description: "Pasa la charla a un barbero (una persona). Usala si el cliente lo pide o si no podés resolver lo que necesita.",
    parameters: { type: "object", properties: {} },
  },
];

// ---------- Qué turnos son "del cliente" ----------

// En el simulador el celular lo escribe el visitante y nadie lo verifica: por eso solo cuentan los turnos
// reservados desde ESTA charla. En WhatsApp real el número lo manda Meta (está verificado): ahí sí vale el celular.
export function filtroTurnosDelCliente(charla) {
  if (charla.canal === "whatsapp") return { OR: [{ charlaId: charla.id }, { clienteCelular: charla.contacto }] };
  return { charlaId: charla.id };
}

const proximos = (ahora) => ({ estado: "reservado", inicio: { gt: ahora } });

function turnoParaIA(t, ahora) {
  const { fecha, hora } = aLocal(t.inicio);
  return {
    turnoId: t.id,
    dia: `${DIAS[diaDeLaSemana(fecha)]} ${fechaCorta(fecha)}`,
    hora,
    barbero: t.barbero.nombre,
    servicio: t.servicio.nombre,
    precio: pesos(t.precio),
    sePuedeCancelar: llegaConAnticipacion(t.inicio, ahora),
  };
}

// Los turnos por delante de este cliente, como los necesita la IA
export async function turnosParaIA(charla, ahora = new Date()) {
  const turnos = await db.turno.findMany({
    where: { ...filtroTurnosDelCliente(charla), ...proximos(ahora) },
    include: { barbero: true, servicio: true },
    orderBy: { inicio: "asc" },
    take: 10,
  });
  return turnos.map((t) => turnoParaIA(t, ahora));
}

// ---------- Ejecutor: uno por mensaje del cliente ----------

// ---------- Confirmación del cliente, controlada por el servidor ----------
// Reservar y cancelar van en dos pasos: el servidor guarda lo propuesto en la charla y recién lo hace
// si en un mensaje POSTERIOR del cliente la IA vuelve a pedir exactamente lo mismo. Así la IA no puede
// reservar ni cancelar "de una" aunque la apuren o la engañen en un solo mensaje.
const soloNumeros = (c) => String(c).replace(/\D/g, "");
const CON_TARJETA = "Debajo de tu mensaje el cliente ve una tarjeta con día, hora, barbero, servicio y precio. No repitas esos datos: escribí una sola oración corta.";
const PEDIR_CONFIRMACION =
  "Todavía NO se hizo. El cliente ya ve el resumen y la pregunta. Si en su próximo mensaje dice que sí, llamá de nuevo a la herramienta con exactamente los mismos datos.";

// mensajeId: el mensaje del cliente que se está respondiendo
// Devuelve { ejecutar(nombre, args) → resultado, resultado: { derivar, botones, reservas, cancelaciones, tarjeta, texto } }
// texto: la respuesta para el cliente cuando la escribe el servidor (resúmenes y confirmaciones), con los datos reales de la base
export function crearEjecutor({ charla, ip, mensajeId = Number.MAX_SAFE_INTEGER, ahora = new Date() }) {
  const resultado = { derivar: false, botones: null, reservas: 0, cancelaciones: 0, tarjeta: null, texto: null };

  const confirmado = (clave) => charla.pendiente?.clave === clave && charla.pendiente.mensajeId < mensajeId;
  // accion: qué se hace si el cliente dice que sí (así se puede confirmar sin volver a preguntarle a la IA)
  async function proponer(clave, accion, texto) {
    resultado.texto = texto;
    resultado.botones = ["Sí, confirmo", "No, quiero cambiar algo"];
    resultado.tarjeta = null; // todavía no pasó nada: la pregunta va sola
    charla.pendiente = { clave, mensajeId, accion };
    await db.charla.update({ where: { id: charla.id }, data: { pendiente: charla.pendiente } });
  }
  // Gasta la confirmación. Si llegan dos "sí" a la vez, la base deja pasar solo al primero.
  async function usarConfirmacion(clave) {
    charla.pendiente = null;
    const { count } = await db.charla.updateMany({ where: { id: charla.id, pendiente: { path: ["clave"], equals: clave } }, data: { pendiente: null } });
    return count === 1;
  }
  const YA_CONFIRMADO = { error: "Esa confirmación ya se usó. Consultá ver_mis_turnos para ver cómo quedó." };

  async function buscarBarbero(nombre) {
    if (!nombre || normalizar(nombre) === "cualquiera") return "cualquiera";
    const barberos = await db.barbero.findMany({ where: { activo: true }, select: { id: true, nombre: true } });
    const b = barberos.find((x) => normalizar(x.nombre) === normalizar(nombre));
    if (!b) throw new ErrorConEstado(400, `No hay ningún barbero llamado "${nombre}". Los barberos son: ${barberos.map((x) => x.nombre).join(", ")}.`);
    return b.id;
  }

  const herramientas = {
    async ver_horarios_libres(args) {
      const fecha = esquemaFecha.parse(args.fecha);
      if (!diasReservables(ahora).includes(fecha)) return { error: "Solo se puede reservar desde hoy hasta 13 días adelante." };
      const barbero = await buscarBarbero(args.barbero);
      const dia = await cargarDia(fecha);
      if (!dia.horario) return { fecha, dia: DIAS[diaDeLaSemana(fecha)], cerrado: true, horarios: [] };
      const todos = await db.barbero.findMany({ where: { id: { in: dia.barberos.map((b) => b.id) } }, select: { id: true, nombre: true } });
      const desde = args.desde ? minutosDeHora(args.desde) ?? 0 : 0;
      const hasta = args.hasta ? minutosDeHora(args.hasta) ?? 24 * 60 : 24 * 60;
      const libres = [...libresDelDia(dia, { ahora })]
        .filter(([minutos, ids]) => minutos >= desde && minutos < hasta && (barbero === "cualquiera" || ids.includes(barbero)))
        .map(([minutos, ids]) => ({ hora: textoHora(minutos), barberos: ids.map((id) => todos.find((b) => b.id === id)?.nombre) }));
      // Algunos horarios como botones, así el cliente los toca en vez de escribirlos
      const corto = `${DIAS_CORTOS[diaDeLaSemana(fecha)]} ${fechaCorta(fecha)}`;
      resultado.botones = libres.slice(0, 6).map((h) => `${corto} · ${h.hora}`);
      return { fecha, dia: DIAS[diaDeLaSemana(fecha)], horarios: libres.slice(0, 24), hayMas: libres.length > 24 };
    },

    async reservar_turno(args) {
      if (resultado.reservas >= LIMITES_BOT.reservasPorMensaje) return { error: "Solo se puede reservar un turno por vez." };
      const datos = z
        .object({
          fecha: esquemaFecha,
          hora: esquemaHora,
          barbero: z.string().max(40),
          servicio: z.string().max(40),
          nombre: z.string().trim().min(2, "Falta el nombre.").max(60),
          celular: esquemaCelular,
        })
        .parse(args);

      const yaTiene = await db.turno.findFirst({ where: { ...filtroTurnosDelCliente(charla), ...proximos(ahora) }, include: { barbero: true, servicio: true } });
      if (yaTiene) {
        return {
          error: "Esta charla ya tiene un turno reservado por delante y el máximo es 1. Para sacar otro, primero hay que cancelar ese, o hablar con una persona.",
          turnoQueYaTiene: turnoParaIA(yaTiene, ahora),
        };
      }
      const delCelular = await db.turno.count({ where: { clienteCelular: datos.celular, origen: "bot", ...proximos(ahora) } });
      if (delCelular >= LIMITES_BOT.turnosActivosPorCelular) {
        return { error: "Ese celular ya tiene un turno reservado por el bot. Para sacar otro hay que cancelar ese o hablar con una persona." };
      }
      const clave = `reserva|${ip}`; // el mismo límite que la página: 5 reservas cada 15 minutos por conexión
      if (await estaBloqueado(clave)) return { error: "Se hicieron muchas reservas seguidas desde esta conexión. Hay que esperar unos minutos." };

      const servicios = await db.servicio.findMany({ where: { activo: true } });
      const servicio = servicios.find((s) => normalizar(s.nombre) === normalizar(datos.servicio));
      if (!servicio) return { error: `No existe el servicio "${datos.servicio}". Los servicios son: ${servicios.map((s) => s.nombre).join(", ")}.` };

      const barberoId = await buscarBarbero(datos.barbero);
      const firma = `reservar|${datos.fecha}|${datos.hora}|${barberoId}|${servicio.id}|${normalizar(datos.nombre)}|${soloNumeros(datos.celular)}`;
      if (!confirmado(firma)) {
        const libres = libresDelDia(await cargarDia(datos.fecha), { ahora }).get(minutosDeHora(datos.hora)) ?? [];
        if (!libres.length || (barberoId !== "cualquiera" && !libres.includes(barberoId))) {
          return { error: "Ese horario no está libre. Consultá ver_horarios_libres y ofrecé otro." };
        }
        const nombreBarbero = barberoId === "cualquiera" ? "el primero que esté libre" : (await db.barbero.findUnique({ where: { id: barberoId } })).nombre;
        const resumen = { dia: `${DIAS[diaDeLaSemana(datos.fecha)]} ${fechaCorta(datos.fecha)}`, hora: datos.hora, barbero: nombreBarbero, servicio: servicio.nombre, precio: pesos(servicio.precio), nombre: datos.nombre, celular: datos.celular };
        await proponer(
          firma,
          { nombre: "reservar_turno", args: datos },
          `Te repaso el turno:\n- Día: ${resumen.dia} a las ${resumen.hora}\n- Barbero: ${resumen.barbero}\n- Servicio: ${resumen.servicio} (${resumen.precio})\n- Nombre: ${resumen.nombre}\n- Celular: ${resumen.celular}\n\n¿Te lo confirmo?`,
        );
        return { requiereConfirmacion: true, resumen, instruccion: PEDIR_CONFIRMACION };
      }

      if (!(await usarConfirmacion(firma))) return YA_CONFIRMADO;
      const turno = await reservar(
        { barbero: barberoId, fecha: datos.fecha, hora: datos.hora, servicioId: servicio.id, nombre: datos.nombre, celular: datos.celular, charlaId: charla.id },
        { origen: "bot", ahora },
      );
      resultado.reservas += 1; // recién acá: si reservar falló, no se hizo nada
      await sumarIntento(clave);
      await db.charla.update({ where: { id: charla.id }, data: { nombre: datos.nombre, celular: datos.celular } });
      resultado.tarjeta = armarTarjeta("reservado", [turno]);
      resultado.texto = "¡Listo! Tu turno quedó reservado ✂️ ¡Te esperamos!";
      return { reservado: true, turno: turnoParaIA(turno, ahora), instruccion: CON_TARJETA };
    },

    async ver_mis_turnos() {
      const turnos = await db.turno.findMany({
        where: { ...filtroTurnosDelCliente(charla), ...proximos(ahora) },
        include: { barbero: true, servicio: true },
        orderBy: { inicio: "asc" },
        take: 10,
      });
      if (!turnos.length) return { turnos: [] };
      // Si en este mensaje ya se reservó o canceló, vale esa tarjeta
      if (!resultado.reservas && !resultado.cancelaciones) resultado.tarjeta = armarTarjeta("lista", turnos);
      return { turnos: turnos.map((t) => turnoParaIA(t, ahora)), instruccion: CON_TARJETA };
    },

    async cancelar_turno(args) {
      if (resultado.cancelaciones >= LIMITES_BOT.cancelacionesPorMensaje) return { error: "Solo se puede cancelar un turno por vez." };
      const turnoId = z.coerce.number().int().positive().parse(args.turnoId);
      // El turno tiene que ser de este cliente: si no, para el bot "no existe" (no se cuenta de quién es)
      const turno = await db.turno.findFirst({ where: { id: turnoId, ...filtroTurnosDelCliente(charla) } });
      if (!turno) return { error: "Ese turno no está entre los turnos de este cliente. Solo se pueden cancelar los turnos reservados desde esta charla." };
      if (turno.estado !== "reservado") return { error: "Ese turno ya no está reservado." };
      if (!llegaConAnticipacion(turno.inicio, ahora)) return { error: "Falta menos de 1 hora: ya no se puede cancelar por acá. Ofrecé hablar con una persona." };
      const firma = `cancelar|${turno.id}`;
      if (!confirmado(firma)) {
        const completo = await db.turno.findUnique({ where: { id: turno.id }, include: { barbero: true, servicio: true } });
        const paraIA = turnoParaIA(completo, ahora);
        await proponer(
          firma,
          { nombre: "cancelar_turno", args: { turnoId: turno.id } },
          `¿Querés que cancele tu turno de ${completo.servicio.nombre} del ${paraIA.dia} a las ${paraIA.hora} con ${completo.barbero.nombre}?`,
        );
        return { requiereConfirmacion: true, turno: paraIA, instruccion: PEDIR_CONFIRMACION };
      }
      if (!(await usarConfirmacion(firma))) return YA_CONFIRMADO;
      const cancelado = await db.turno.update({
        where: { id: turno.id },
        data: { estado: "cancelado", ocupa: null }, // ocupa = null libera el horario
        include: { barbero: true, servicio: true },
      });
      resultado.cancelaciones += 1;
      resultado.tarjeta = armarTarjeta("cancelado", [cancelado]);
      resultado.texto = "Listo, tu turno quedó cancelado. Cuando quieras sacar otro, escribime 🙌";
      return { cancelado: true, turno: turnoParaIA(cancelado, ahora), instruccion: CON_TARJETA };
    },

    async derivar_a_persona() {
      resultado.derivar = true;
      return { derivado: true, mensaje: "Un barbero va a seguir la charla por acá." };
    },
  };

  async function ejecutar(nombre, args) {
    const herramienta = Object.hasOwn(herramientas, nombre) ? herramientas[nombre] : null;
    if (!herramienta) return { error: `No existe la herramienta ${nombre}.` };
    try {
      // Los textos que manda la IA se limpian: alguna vez devolvió caracteres que la base no acepta
      const limpios = Object.fromEntries(Object.entries(args ?? {}).map(([k, v]) => [k, typeof v === "string" ? limpiarTexto(v) : v]));
      return await herramienta(limpios);
    } catch (error) {
      // Los errores de datos o de reglas vuelven a la IA para que se los explique al cliente
      if (error instanceof ErrorConEstado) return { error: error.message };
      if (error?.name === "ZodError") return { error: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
      throw error;
    }
  }

  return { ejecutar, resultado };
}
