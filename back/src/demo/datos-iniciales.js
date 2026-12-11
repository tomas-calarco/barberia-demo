// Datos con los que arranca la barbería (y a los que vuelve la demo cada noche).
// Todos los datos del negocio son PLACEHOLDER hasta que haya una barbería real.
import bcrypt from "bcrypt";

// Martes a sábado de 10 a 20 (PLACEHOLDER). Minutos desde las 00:00.
export const HORARIOS = [2, 3, 4, 5, 6].map((dia) => ({ dia, abre: 600, cierra: 1200 }));

// Precios en pesos (PLACEHOLDER)
export const SERVICIOS = [
  { nombre: "Corte", precio: 14000, orden: 1 },
  { nombre: "Corte y barba", precio: 16000, orden: 2 },
  { nombre: "Color", precio: 40000, orden: 3 },
];

// Nombres y fotos PLACEHOLDER (fotos de Unsplash en front/public/fotos, ver CREDITOS.md). admin-demo es el dueño (también corta).
// "variable" = de qué variable de entorno sale la contraseña de la cuenta de prueba.
export const BARBEROS = [
  { usuario: "admin-demo", nombre: "Martín", foto: "/fotos/barbero-1.jpg", orden: 1, esAdmin: true, variable: "ADMIN_DEMO_PASSWORD" },
  { usuario: "barbero-demo", nombre: "Lucas", foto: "/fotos/barbero-2.jpg", orden: 2, esAdmin: false, variable: "BARBERO_DEMO_PASSWORD" },
  { usuario: "nico", nombre: "Nico", foto: "/fotos/barbero-3.jpg", orden: 3, esAdmin: false, variable: null }, // sin cuenta de prueba: entra solo el admin a verlo
];

// Lo que sabe el bot de WhatsApp además de servicios, precios y horarios (todo PLACEHOLDER).
// El admin lo cambia en Panel > WhatsApp > Info del bot.
export const INFO_BOT = {
  bienvenida: "¡Hola! 👋 Soy el asistente de Barbería Oeste. Te paso precios, te saco un turno o te muestro los que tenés. ¿En qué te ayudo?",
  direccion: "Av. Rivadavia 0000, Ciudad de Buenos Aires (PLACEHOLDER). A dos cuadras del subte A, estación Primera Junta.",
  mediosPago: "Efectivo, transferencia y Mercado Pago (PLACEHOLDER). No tomamos tarjeta de crédito.",
  politicas:
    "Si llegás más de 15 minutos tarde, puede que tengamos que pasar tu turno. Podés cancelar hasta 1 hora antes desde el link del mail o por acá. Menores de 12 vienen con un adulto. (PLACEHOLDER)",
  faq:
    "¿Atienden sin turno? Sí, si hay un barbero libre, pero con turno te asegurás el horario.\n¿Cuánto dura un corte? Unos 30 minutos.\n¿Hacen diseños o rayitas? Sí, sin costo extra.\n¿Hay estacionamiento? No, pero hay un estacionamiento pago en la esquina. (PLACEHOLDER)",
};

function contrasena(nombre) {
  const valor = process.env[nombre];
  if (!valor || valor.length < 12) throw new Error(`Falta ${nombre} en las variables de entorno (mínimo 12 caracteres).`);
  return valor;
}

// Carga (o vuelve a dejar como al principio) horario, servicios, barberos e info del bot. Se puede correr muchas veces: no duplica nada.
export async function cargarDatosIniciales(db) {
  for (const h of HORARIOS) await db.horario.upsert({ where: { dia: h.dia }, update: h, create: h });

  for (const s of SERVICIOS) {
    const existe = await db.servicio.findFirst({ where: { nombre: s.nombre } });
    if (existe) await db.servicio.update({ where: { id: existe.id }, data: { ...s, activo: true } });
    else await db.servicio.create({ data: s });
  }

  await db.infoBot.upsert({ where: { id: 1 }, update: INFO_BOT, create: { id: 1, ...INFO_BOT } });

  for (const { variable, ...b } of BARBEROS) {
    // Nico no tiene contraseña conocida: se le pone una al azar y el admin puede cambiarla desde su panel
    const clave = variable ? contrasena(variable) : crypto.randomUUID();
    const datos = { ...b, activo: true, passwordHash: await bcrypt.hash(clave, 12), cuentaDemo: Boolean(variable), debeCambiarContrasena: !variable };
    await db.barbero.upsert({ where: { usuario: b.usuario }, update: datos, create: datos });
  }
}
