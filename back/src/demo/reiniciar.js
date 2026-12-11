// Reinicio de la demo: borra todo lo que cargaron los visitantes y deja la barbería como al principio,
// con 2 meses de turnos pasados (para el dashboard) y algunos turnos reservados en los próximos días
// (para que la agenda no se vea vacía). Lo corre el cron de Vercel cada noche y `npm run db:reiniciar-demo`.
// Todos los clientes son inventados (PLACEHOLDER): sin celular ni mail, así nunca sale un mail.
import { randomBytes } from "node:crypto";
import { aInstante, aLocal, diaDeLaSemana, DURACION_TURNO_MIN, hoyLocal, sumarDias } from "../turnos/tiempo.js";
import { BARBEROS, cargarDatosIniciales, HORARIOS, SERVICIOS } from "./datos-iniciales.js";

const DIAS_PASADOS = 60;
const DIAS_FUTUROS = 13;

const NOMBRES = ["Juan", "Mateo", "Santi", "Tomi", "Facu", "Nacho", "Joaco", "Fede", "Agus", "Lauti", "Bruno", "Gonza", "Pablo", "Leo", "Dani", "Marcos", "Ramiro", "Franco", "Emi", "Thiago"];
const APELLIDOS = ["G.", "P.", "R.", "L.", "M.", "F.", "S.", "D."];
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Qué tan probable es que un horario esté ocupado: los sábados y a la tarde viene más gente
function ocupacion(dia, minutos) {
  const porDia = { 2: 0.45, 3: 0.5, 4: 0.55, 5: 0.7, 6: 0.85 }[dia] ?? 0.5;
  const porHora = minutos >= 1020 ? 1.15 : minutos < 720 ? 0.75 : 1;
  return Math.min(0.95, porDia * porHora);
}

// Corte es lo más pedido, color lo menos
function elegirServicio(servicios) {
  const r = Math.random();
  return r < 0.6 ? servicios[0] : r < 0.92 ? (servicios[1] ?? servicios[0]) : (servicios[2] ?? servicios[0]);
}

// Los turnos inventados: pasados (atendido / no vino / cancelado) y futuros (reservados, menos llenos)
function inventarTurnos(barberos, servicios, ahora) {
  const hoy = hoyLocal(ahora);
  const turnos = [];
  for (let i = -DIAS_PASADOS; i <= DIAS_FUTUROS; i++) {
    const fecha = sumarDias(hoy, i);
    const horario = HORARIOS.find((h) => h.dia === diaDeLaSemana(fecha));
    if (!horario) continue;
    for (const barbero of barberos) {
      for (let m = horario.abre; m + DURACION_TURNO_MIN <= horario.cierra; m += DURACION_TURNO_MIN) {
        const inicio = aInstante(fecha, m);
        const futuro = inicio > ahora;
        // A futuro hay menos reservas (y menos cuanto más lejos), así quedan horarios libres para probar
        const factor = futuro ? Math.max(0.15, 0.55 - i * 0.03) : 1;
        if (Math.random() > ocupacion(horario.dia, m) * factor) continue;
        const servicio = elegirServicio(servicios);
        const r = Math.random();
        const estado = futuro ? (r < 0.06 ? "cancelado" : "reservado") : r < 0.07 ? "no_vino" : r < 0.12 ? "cancelado" : "atendido";
        turnos.push({
          barberoId: barbero.id,
          servicioId: servicio.id,
          inicio,
          precio: servicio.precio,
          clienteNombre: `${azar(NOMBRES)} ${azar(APELLIDOS)}`,
          estado,
          origen: Math.random() < 0.8 ? "web" : "panel",
          asignadoAlAzar: Math.random() < 0.25,
          codigo: randomBytes(18).toString("base64url"),
          ocupa: estado === "cancelado" ? null : true,
        });
      }
    }
  }
  return turnos;
}

export async function reiniciarDemo(db, { ahora = new Date() } = {}) {
  // Seguro: borra todo, así que solo corre en la base de la demo (la que tiene las cuentas de prueba)
  if (!(await db.barbero.findFirst({ where: { cuentaDemo: true } }))) {
    throw new Error("Esta base no es la de la demo (no tiene cuentas de prueba). No toco nada.");
  }

  // 1. Borrar lo que cargaron los visitantes: charlas del bot, turnos, bloqueos, barberos y servicios agregados
  await db.charla.deleteMany(); // sus mensajes se borran solos (onDelete: Cascade)
  await db.turno.deleteMany();
  await db.bloqueo.deleteMany();
  await db.intento.deleteMany();
  await db.barbero.deleteMany({ where: { usuario: { notIn: BARBEROS.map((b) => b.usuario) } } });
  await db.servicio.deleteMany({ where: { nombre: { notIn: SERVICIOS.map((s) => s.nombre) } } });
  await db.horario.deleteMany({ where: { dia: { notIn: HORARIOS.map((h) => h.dia) } } });

  // 2. Volver a los datos iniciales (horario, precios, barberos activos, contraseñas de prueba e info del bot)
  await cargarDatosIniciales(db);

  // 3. Turnos inventados
  const [barberos, servicios] = await Promise.all([
    db.barbero.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.servicio.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
  ]);
  const turnos = inventarTurnos(barberos, servicios, ahora);
  await db.turno.createMany({ data: turnos });

  return { turnos: turnos.length, dia: aLocal(ahora).fecha };
}
