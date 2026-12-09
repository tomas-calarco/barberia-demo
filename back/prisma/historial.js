// Llena los últimos 2 meses con turnos inventados para que el dashboard de la demo tenga algo que mostrar.
// Se corre con: npm run db:historial (después de npm run db:semilla).
// Borra los turnos que ya pasaron y los vuelve a generar. No toca los turnos de hoy en adelante.
// Todo es PLACEHOLDER: clientes inventados, sin celular ni mail reales.
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { aInstante, diaDeLaSemana, DURACION_TURNO_MIN, hoyLocal, sumarDias } from "../src/turnos/tiempo.js";

const db = new PrismaClient();
const DIAS = 60;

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
function servicio(servicios) {
  const r = Math.random();
  return r < 0.6 ? servicios[0] : r < 0.92 ? servicios[1] ?? servicios[0] : servicios[2] ?? servicios[0];
}

async function main() {
  // Seguro: borra turnos, así que solo corre en la base de la demo (la que tiene las cuentas de prueba)
  if (!(await db.barbero.findFirst({ where: { cuentaDemo: true } }))) {
    console.error("Esta base no es la de la demo (no tiene cuentas de prueba). No toco nada.");
    process.exitCode = 1;
    return;
  }
  const hoy = hoyLocal();
  const [barberos, servicios, horarios] = await Promise.all([
    db.barbero.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.servicio.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.horario.findMany(),
  ]);

  const borrados = await db.turno.deleteMany({ where: { inicio: { lt: aInstante(hoy, 0) } } });

  const turnos = [];
  for (let i = DIAS; i >= 1; i--) {
    const fecha = sumarDias(hoy, -i);
    const horario = horarios.find((h) => h.dia === diaDeLaSemana(fecha));
    if (!horario) continue;
    for (const barbero of barberos) {
      for (let m = horario.abre; m + DURACION_TURNO_MIN <= horario.cierra; m += DURACION_TURNO_MIN) {
        if (Math.random() > ocupacion(horario.dia, m)) continue;
        const s = servicio(servicios);
        const r = Math.random();
        const estado = r < 0.07 ? "no_vino" : r < 0.12 ? "cancelado" : "atendido";
        turnos.push({
          barberoId: barbero.id,
          servicioId: s.id,
          inicio: aInstante(fecha, m),
          precio: s.precio,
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
  await db.turno.createMany({ data: turnos });
  console.log(`Listo: borré ${borrados.count} turnos viejos y cargué ${turnos.length} de los últimos ${DIAS} días.`);
}

main().finally(() => db.$disconnect());
