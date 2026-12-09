// Carga los datos iniciales: horario, servicios, barberos y las cuentas de prueba de la demo.
// Se corre con: npm run db:semilla. Se puede correr de nuevo: no duplica nada.
// Todos los datos del negocio son PLACEHOLDER hasta que haya una barbería real.
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function contrasena(nombre) {
  const valor = process.env[nombre];
  if (!valor || valor.length < 12) {
    console.error(`Falta ${nombre} en el .env (mínimo 12 caracteres).`);
    process.exit(1);
  }
  return valor;
}

// Martes a sábado de 10 a 20 (PLACEHOLDER)
const HORARIOS = [2, 3, 4, 5, 6].map((dia) => ({ dia, abre: 600, cierra: 1200 }));

// Precios en pesos (PLACEHOLDER)
const SERVICIOS = [
  { nombre: "Corte", precio: 14000, orden: 1 },
  { nombre: "Corte y barba", precio: 16000, orden: 2 },
  { nombre: "Color", precio: 40000, orden: 3 },
];

// Nombres y fotos PLACEHOLDER (fotos de Unsplash en front/public/fotos, ver CREDITOS.md). admin-demo es el dueño (también corta).
const BARBEROS = [
  { usuario: "admin-demo", nombre: "Martín", foto: "/fotos/barbero-1.jpg", orden: 1, esAdmin: true, variable: "ADMIN_DEMO_PASSWORD" },
  { usuario: "barbero-demo", nombre: "Lucas", foto: "/fotos/barbero-2.jpg", orden: 2, esAdmin: false, variable: "BARBERO_DEMO_PASSWORD" },
  { usuario: "nico", nombre: "Nico", foto: "/fotos/barbero-3.jpg", orden: 3, esAdmin: false, variable: null }, // sin cuenta de prueba: entra solo el admin a verlo
];

async function main() {
  for (const h of HORARIOS) await db.horario.upsert({ where: { dia: h.dia }, update: h, create: h });

  for (const s of SERVICIOS) {
    const existe = await db.servicio.findFirst({ where: { nombre: s.nombre } });
    if (!existe) await db.servicio.create({ data: s });
  }

  for (const { variable, ...b } of BARBEROS) {
    // Nico no tiene contraseña conocida: se le pone una al azar y el admin puede cambiarla desde su panel
    const clave = variable ? contrasena(variable) : crypto.randomUUID();
    const datos = { ...b, passwordHash: await bcrypt.hash(clave, 12), cuentaDemo: Boolean(variable), debeCambiarContrasena: !variable };
    await db.barbero.upsert({ where: { usuario: b.usuario }, update: datos, create: datos });
  }

  console.log("Listo: horario, servicios y barberos cargados.");
}

main().finally(() => db.$disconnect());
