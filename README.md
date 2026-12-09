# Barbería Oeste · sistema de turnos (demo)

Sistema de turnos online para barberías: el cliente elige barbero (o "Cualquiera"), día y horario; cada barbero tiene su panel y el dueño un panel con dashboard. La barbería es inventada: todos los datos del negocio son PLACEHOLDER.

- `back/`: API con Node + Express y base de datos PostgreSQL (Neon) con Prisma.
- `front/`: la página en React (próximamente).
- `api/index.js`: entrada de la API cuando se publica en Vercel.
- `DESIGN.md`: el sistema de diseño.

## Levantar la API en tu compu

1. En Neon, creá un proyecto y copiá las dos "connection string" (con y sin *Connection pooling*).
2. En `back/`, copiá `.env.example` como `.env` y completalo. Para `SESSION_SECRET`, generá una clave al azar con:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
3. En `back/`:
   - `npm install`: instala las librerías.
   - `npm run db:migrar`: crea las tablas en la base.
   - `npm run db:semilla`: carga horario, servicios, barberos y las cuentas de prueba.
   - `npm run dev`: levanta la API en http://localhost:3000.
4. `npm test` corre las pruebas de horarios (no necesitan base).

## Reglas de los turnos

- Turnos de 30 minutos. Se reserva desde 1 hora antes hasta 2 semanas adelante (hoy y los 13 días siguientes).
- "Cualquiera" asigna el barbero libre con menos turnos ese día.
- El cliente cancela con el link del mail hasta 1 hora antes.
- Dos reservas al mismo horario y barbero son imposibles: lo impide la base, no solo la página.
