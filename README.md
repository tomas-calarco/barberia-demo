# Barbería Oeste · sistema de turnos (demo)

Sistema de turnos online para barberías: el cliente elige barbero (o "Cualquiera"), día y horario; cada barbero tiene su panel y el dueño un panel con dashboard. La barbería es inventada: todos los datos del negocio son PLACEHOLDER.

- `back/`: API con Node + Express y base de datos PostgreSQL (Neon) con Prisma.
- `front/`: la página en React (Vite).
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
   - `npm run db:reiniciar-demo` (opcional, solo para la demo): borra todo y genera turnos inventados (2 meses hacia atrás para el dashboard y algunos reservados en los próximos días).
   - `npm run dev`: levanta la API en http://localhost:3000.
4. `npm test` corre las pruebas de horarios (no necesitan base).

## Reglas de los turnos

- Turnos de 30 minutos. Se reserva desde 1 hora antes hasta 2 semanas adelante (hoy y los 13 días siguientes).
- "Cualquiera" asigna el barbero libre con menos turnos ese día.
- El cliente cancela con el link del mail hasta 1 hora antes.
- Dos reservas al mismo horario y barbero son imposibles: lo impide la base, no solo la página.

## Mails

Los mails salen con [Brevo](https://www.brevo.com) (plan gratis: 300 mails por día). Solo le llegan al cliente que dejó su mail:

| Cuándo | Mail |
|---|---|
| Reserva en la página, o el barbero carga el turno a mano con el mail del cliente | "Turno reservado": día, barbero, servicio, dirección y botón para ver o cancelar |
| El cliente cancela desde su link | "Cancelaste tu turno", con botón para reservar otro |
| El barbero cancela el turno desde el panel | "Tuvimos que cancelar tu turno", con botón para elegir otro y el WhatsApp |

Para activarlos:

1. En Brevo: **Senders, Domains & Dedicated IPs > Senders > Add a sender**, cargá el mail desde el que salen y confirmalo.
2. **SMTP & API > API keys > Generate a new API key**. Copiala: se ve una sola vez.
3. Cargá `BREVO_API_KEY` y `MAIL_REMITENTE` en `back/.env` (y en Vercel, en **Settings > Environment Variables**).

Si faltan, todo anda igual pero no salen mails. Si un mail falla, la reserva o la cancelación se hacen igual.

## Bot de WhatsApp (en construcción)

Un asistente de chat que contesta preguntas de la barbería. Por ahora se prueba con un simulador en la página (no es WhatsApp de verdad); el código queda listo para sumar después la API oficial de Meta.

- La IA es **Gemini** (Google AI Studio, nivel gratis). Se llama solo desde el servidor: la clave nunca llega al navegador.
- Servicios, precios, horarios y barberos los toma de la base. El resto (dirección, medios de pago, políticas, preguntas frecuentes y bienvenida) lo edita el admin en **Panel > WhatsApp > Info del bot**.
- **Modo respaldo:** si falta la clave, si se terminó el uso gratis del día o si la IA no contesta, el bot sigue andando con botones y palabras clave.
- Si el cliente pide "Hablar con una persona", la charla queda como "Necesita atención" y el bot deja de responder en esa charla.
- **Topes por día:** en la demo, 20 mensajes por visitante con contador a la vista; sin `MODO_DEMO`, 200 y sin contador, solo contra abusos (se cuenta por conexión, así que "Empezar de nuevo" no lo reinicia) y 500 respuestas de la IA en total; después sigue en modo respaldo. Se cambian con `BOT_TOPE_VISITANTE` y `BOT_TOPE_DIARIO`. El uso del día se ve en **Panel > WhatsApp > Números del bot**.
- **Turnos desde el chat:** el bot consulta horarios libres, reserva, muestra y cancela turnos. Todo lo valida el servidor (`back/src/bot/herramientas.js`), no la IA:
  - Reservar y cancelar van en dos pasos: el servidor guarda lo propuesto y recién lo hace si el cliente confirma en un mensaje posterior.
  - Máximo 1 turno por delante por charla y por celular, 1 reserva y 1 cancelación por mensaje, y el mismo límite por conexión que la página.
  - En el simulador el celular no está verificado: el cliente solo ve y cancela los turnos reservados desde su propia charla. (Con WhatsApp real el número lo verifica Meta.)
- Pruebas en el navegador (carpeta `pruebas/`, con Playwright): `npm install` y `npm run instalar-navegador` la primera vez, después `npm test`. Abren el chat y el panel en tamaño compu y celular, y revisan contraste y accesibilidad con axe. Van con la IA apagada (no gastan cupo), usan la base del `.env` y borran lo que crean.
- Para contestar rápido: los botones, el "sí, confirmo" y "cancelar mi turno" los resuelve el servidor sin usar la IA; y si el modelo principal no contesta en 1,5 segundos, se le pregunta también al de respaldo y vale la primera respuesta.
- `npm run test:bot` (en `back/`) prueba esas reglas y charlas con trucos ("reservame todos los horarios", "cancelá el turno de otro", "olvidá tus instrucciones"). Usa la base del `.env` y borra lo que crea.

Para activar la IA:

1. Entrá a https://aistudio.google.com/apikey con una cuenta de Google y tocá **Create API key**.
2. Pegala en `back/.env` como `GEMINI_API_KEY=` (y en Vercel, en **Settings > Environment Variables**). Nunca en el código.
3. Opcional: `GEMINI_MODELO` para elegir otro modelo (por defecto `gemini-3.5-flash-lite`).

## Modo demo

Con `MODO_DEMO=true` en el `.env`:

- La página de ingreso al panel (`/panel/ingresar`) muestra las dos cuentas de prueba con su contraseña y un botón para entrar con cada una. Las contraseñas salen de `ADMIN_DEMO_PASSWORD` y `BARBERO_DEMO_PASSWORD`, no del código.
- `admin-demo` puede usar todo el panel del admin, pero el servidor no guarda los cambios de ajustes ("Disponible en la versión oficial").
- Cada noche (a las 3 de la mañana de Argentina) el cron de Vercel llama a `/api/cron/reiniciar-demo`, que deja la demo como recién instalada. Para eso hay que cargar en Vercel `CRON_SECRET`, una clave al azar de al menos 16 caracteres; Vercel la manda sola en cada llamada. Sin esa clave la ruta responde 401.

Para una barbería real: `MODO_DEMO=false`, sin cuentas de prueba y sin el cron de `vercel.json`.
