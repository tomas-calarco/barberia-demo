// Pruebas de situaciones raras: dos cosas que pasan al mismo tiempo o la IA que se corta a mitad de camino.
// La IA es simulada (no gasta cupo), pero la base es la de verdad: lo que crean lo borran al terminar.
//   npm run test:bot
process.env.GEMINI_API_KEY ||= "clave-inventada-para-pruebas";
import assert from "node:assert/strict";
import { after, test } from "node:test";

const { recibirMensaje, verCharla } = await import("../src/bot/conversar.js");
const { crearEjecutor } = await import("../src/bot/herramientas.js");
const { db } = await import("../src/db.js");
const { cargarDias, libresDelDia } = await import("../src/turnos/disponibilidad.js");
const { diasReservables, textoHora } = await import("../src/turnos/tiempo.js");

const PREFIJO = `test-carreras-${Date.now()}`;
const IP = `${PREFIJO}-ip`;
const fetchReal = globalThis.fetch;
const simularIA = (responder) => {
  globalThis.fetch = async () => {
    const r = await responder();
    if (r.corte) return new Response("{}", { status: 400 });
    return Response.json({ candidates: [{ content: { role: "model", parts: r.partes } }] });
  };
};
const crear = (nombre) => db.charla.create({ data: { canal: "simulador", contacto: `${PREFIJO}-${nombre}` } });

async function horarioLibre(minimo) {
  const fechas = diasReservables(new Date()).slice(2);
  const dias = await cargarDias(fechas);
  for (const [i, fecha] of fechas.entries()) {
    const dia = Array.isArray(dias) ? dias[i] : dias.get(fecha);
    if (!dia?.horario) continue;
    for (const [m, ids] of libresDelDia(dia, { ahora: new Date() })) if (ids.length >= minimo) return { fecha, hora: textoHora(m) };
  }
  throw new Error("No hay horarios libres para la prueba");
}

after(async () => {
  globalThis.fetch = fetchReal;
  const charlas = await db.charla.findMany({ where: { contacto: { startsWith: PREFIJO } }, select: { id: true } });
  await db.turno.deleteMany({ where: { charlaId: { in: charlas.map((c) => c.id) } } });
  await db.charla.deleteMany({ where: { contacto: { startsWith: PREFIJO } } });
  await db.intento.deleteMany({ where: { clave: { contains: PREFIJO } } });
  await db.$disconnect();
});

test("si un barbero toma la charla mientras la IA piensa, el bot no contesta ni se la saca", async () => {
  const charla = await crear("toma");
  simularIA(async () => {
    await db.charla.update({ where: { id: charla.id }, data: { estado: "humano" } });
    return { partes: [{ text: "Respuesta tardía del bot" }] };
  });
  const r = await recibirMensaje({ canal: "simulador", contacto: charla.contacto, texto: "¿tienen wifi?", ip: IP });
  assert.equal((await db.charla.findUnique({ where: { id: charla.id } })).estado, "humano");
  assert.equal(r.estado, "humano");
  assert.equal(await db.mensaje.count({ where: { charlaId: charla.id, texto: "Respuesta tardía del bot" } }), 0);
});

test('dos "sí, confirmo" a la vez reservan un solo turno', async () => {
  const charla = await crear("doble");
  const { fecha, hora } = await horarioLibre(2); // dos barberos libres: sin control entrarían los dos
  const servicio = await db.servicio.findFirst({ where: { activo: true } });
  const datos = { fecha, hora, barbero: "cualquiera", servicio: servicio.nombre, nombre: "Prueba Doble", celular: `11${String(Date.now()).slice(-8)}` };
  const propuesta = await crearEjecutor({ charla, ip: IP, mensajeId: 1 }).ejecutar("reservar_turno", datos);
  assert.equal(propuesta.requiereConfirmacion, true);
  const copia = () => db.charla.findUnique({ where: { id: charla.id } });
  const [a, b] = await Promise.all([copia(), copia()]);
  await Promise.all([a, b].map((c, i) => crearEjecutor({ charla: c, ip: IP, mensajeId: 2 + i }).ejecutar("reservar_turno", datos)));
  assert.equal(await db.turno.count({ where: { charlaId: charla.id } }), 1);
});

test("si la reserva falló y la IA se corta, el bot no dice que el turno quedó reservado", async () => {
  const charla = await crear("falla");
  const { fecha, hora } = await horarioLibre(1);
  const servicio = await db.servicio.findFirst({ where: { activo: true } });
  const datos = { fecha, hora, barbero: "cualquiera", servicio: servicio.nombre, nombre: "Prueba Falla", celular: `11${String(Date.now()).slice(-8)}` };
  await crearEjecutor({ charla, ip: IP, mensajeId: 1 }).ejecutar("reservar_turno", datos);
  // Otra persona ocupa ese horario con todos los barberos justo antes de confirmar
  const barberos = await db.barbero.findMany({ where: { activo: true } });
  const ocupar = [];
  const { aInstante, minutosDeHora } = await import("../src/turnos/tiempo.js");
  for (const b of barberos) {
    const t = await db.turno.create({ data: { barberoId: b.id, servicioId: servicio.id, inicio: aInstante(fecha, minutosDeHora(hora)), precio: servicio.precio, clienteNombre: "Prueba", codigo: `${PREFIJO}-${b.id}`.slice(0, 40), origen: "bot", charlaId: charla.id, estado: "reservado" } }).catch(() => null);
    if (t) ocupar.push(t.id);
  }
  // Para el bot esos turnos son de otros
  await db.turno.updateMany({ where: { id: { in: ocupar } }, data: { charlaId: null } });
  try {
    let vuelta = 0;
    simularIA(() => (vuelta++ === 0 ? { partes: [{ functionCall: { name: "reservar_turno", args: datos } }] } : { corte: true }));
    const r = await recibirMensaje({ canal: "simulador", contacto: charla.contacto, texto: "Sí, confirmo", ip: IP });
    assert.doesNotMatch(r.nuevos.map((m) => m.texto).join(" "), /quedó reservado/);
  } finally {
    await db.turno.deleteMany({ where: { id: { in: ocupar } } });
  }
});

test("en una charla muy larga se ven los últimos mensajes", async () => {
  const charla = await crear("larga");
  const inicio = Date.now() - 400_000;
  await db.mensaje.createMany({ data: Array.from({ length: 320 }, (_, i) => ({ charlaId: charla.id, autor: "cliente", texto: `m${i}`, creado: new Date(inicio + i * 1000) })) });
  const { mensajes } = await verCharla({ canal: "simulador", contacto: charla.contacto });
  assert.equal(mensajes.at(-1).texto, "m319");
  assert.ok(Number(mensajes[0].texto.slice(1)) < Number(mensajes.at(-1).texto.slice(1)));
});

test("si la IA se corta al pedir confirmación, el cliente no vio la pregunta: el próximo \"sí\" no vale", async () => {
  const charla = await crear("corte");
  const { fecha, hora } = await horarioLibre(1);
  const servicio = await db.servicio.findFirst({ where: { activo: true } });
  const datos = { fecha, hora, barbero: "cualquiera", servicio: servicio.nombre, nombre: "Prueba Corte", celular: `11${String(Date.now()).slice(-8)}` };
  let vuelta = 0;
  simularIA(() => (vuelta++ === 0 ? { partes: [{ functionCall: { name: "reservar_turno", args: datos } }] } : { corte: true }));
  await recibirMensaje({ canal: "simulador", contacto: charla.contacto, texto: "Quiero un turno", ip: IP });
  vuelta = 0;
  simularIA(() => (vuelta++ === 0 ? { partes: [{ functionCall: { name: "reservar_turno", args: datos } }] } : { partes: [{ text: "¿Te lo confirmo?" }] }));
  await recibirMensaje({ canal: "simulador", contacto: charla.contacto, texto: "sí", ip: IP });
  assert.equal(await db.turno.count({ where: { charlaId: charla.id } }), 0);
});
