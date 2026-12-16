# DESIGN.md · Barbería Oeste

Sistema de turnos para una barbería (demo). Estilo **moderno oscuro**: fondo casi negro, un solo color fuerte y mucho aire. El nombre "Oeste" da el color: naranja atardecer.

Esta dirección no sale de comparar sitios reales (UXKIN no está conectado y no hubo referencias). Sale de las reglas del skill de diseño y del pedido: oscuro, limpio, un color.

## Color

Solo modo oscuro. Todos los textos cumplen contraste 4.5:1 o más.

| Token | Valor | Uso |
| --- | --- | --- |
| `--fondo` | `#0E0E0F` | Fondo de la página |
| `--superficie` | `#17171A` | Tarjetas, paneles, inputs |
| `--superficie-alta` | `#212125` | Hover de tarjetas, filas seleccionadas, menús |
| `--borde` | `#2E2E33` | Bordes y separadores |
| `--texto` | `#F2F0EB` | Texto principal (contraste 17:1) |
| `--texto-suave` | `#A3A09A` | Texto secundario, etiquetas (7.4:1) |
| `--texto-tenue` | `#77746F` | Solo texto grande o deshabilitado (4.1:1, no llega a 4.5) |
| `--primario` | `#FF7A3D` | Único color fuerte: botón principal, link, horario elegido, foco (7.4:1) |
| `--primario-hover` | `#FF915E` | Hover del primario |
| `--sobre-primario` | `#0E0E0F` | Texto encima del naranja (7.4:1) |
| `--exito` | `#4ADE80` | Turno atendido, mensajes de ok |
| `--aviso` | `#FACC15` | Bloqueos, avisos |
| `--error` | `#F87171` | No vino, cancelado, errores de formulario |

Reglas:
- El naranja se usa poco: un botón principal por pantalla, el horario elegido y el foco. Si todo es naranja, nada se destaca.
- Sin degradados, sin vidrio esmerilado, sin texto con degradado.
- Gráficos del dashboard: naranja para la serie principal. Para comparar barberos se usan `--texto`, `--texto-suave` y el naranja, no colores nuevos.

## Tipografía

Una sola familia: **Archivo** (Google Fonts, licencia OFL), que tiene ancho variable. Los títulos van anchos y pesados, el cuerpo normal.

| Nombre | Tamaño / interlineado | Peso | Uso |
| --- | --- | --- | --- |
| `display` | 56px / 1.0 (36px en celular) | 800, ancho 125 | Título de portada |
| `h1` | 40px / 1.1 (30px en celular) | 800, ancho 125 | Título de página |
| `h2` | 28px / 1.2 | 700, ancho 112 | Secciones, pasos de la reserva |
| `h3` | 20px / 1.3 | 700 | Tarjetas, nombres de barbero |
| `cuerpo` | 16px / 1.6 | 400 | Texto general |
| `chico` | 14px / 1.5 | 500 | Etiquetas, ayudas, tablas |
| `micro` | 12px / 1.4 | 600, mayúsculas, espaciado 0.08em | Rótulos ("PASO 1 DE 4", estados) |

- Horarios, precios y números del dashboard con `font-variant-numeric: tabular-nums`, así se alinean.
- Párrafos de 60 a 75 caracteres como máximo.

## Espaciado

Escala base 4px: `4, 8, 12, 16, 24, 32, 48, 64, 96`.

- Ancho de contenido: 1120px en paneles, 720px en el flujo de reserva (se lee como una sola columna).
- Separación entre secciones: 96px en escritorio, 64px en celular.
- Margen lateral en celular: 16px.

## Forma y profundidad

- Radios: `--radio-chico 6px` (inputs, chips de horario), `--radio 10px` (botones, tarjetas), `--radio-pill 999px` (estados).
- Sin sombras. La profundidad se marca con el cambio de superficie (`--fondo` → `--superficie` → `--superficie-alta`) y bordes de 1px.

## Componentes

- **Botón principal:** fondo `--primario`, texto `--sobre-primario`, peso 700, alto 48px. Hover `--primario-hover`. Deshabilitado: fondo `--superficie-alta`, texto `--texto-tenue`.
- **Botón secundario:** borde 1px `--borde`, texto `--texto`, fondo transparente. Hover fondo `--superficie-alta`.
- **Botón discreto:** solo texto `--texto-suave`, subrayado al hover.
- **Foco (todos):** contorno 2px `--primario` con separación de 2px. Nunca se saca.
- **Links:** `--primario`, subrayado.
- **Inputs:** fondo `--superficie`, borde `--borde`, alto 48px, etiqueta visible arriba (nunca solo placeholder). Error: borde `--error` y mensaje debajo.
- **Tarjeta de barbero:** foto cuadrada en blanco y negro, nombre `h3`. Al elegirla, borde 2px `--primario` y la foto pasa a color. "Cualquiera" es una tarjeta igual, con un ícono en lugar de foto.
- **Chips de horario:** grilla de botones 88×44px, `tabular-nums`. Libre: `--superficie`; elegido: `--primario`; ocupado: no se muestra.
- **Calendario de días:** tira horizontal de 14 días (desplazable en celular). Días cerrados en `--texto-tenue`, sin poder elegirse.
- **Pasos de la reserva:** rótulo `micro` "PASO 2 DE 4" + `h2`, con un resumen de lo ya elegido arriba.
- **Estados de turno (pill):** Reservado (`--texto-suave`), Atendido (`--exito`), No vino (`--error`), Cancelado (`--error`, tachado), Bloqueado (`--aviso`). Siempre con texto, no solo color.
- **Navegación:** barra superior con el nombre "BARBERÍA OESTE" en `micro` grande, link "Reservar" como botón principal y "Ingresar" discreto.
- **Paneles:** barra lateral en escritorio y barra inferior de pestañas en celular.
- **Pie:** dirección, horarios y WhatsApp (todo PLACEHOLDER) en `chico` `--texto-suave`.
- **Aviso de demo:** franja fina arriba de todo en `--superficie-alta` con los usuarios de prueba.

## Imágenes e íconos

- Íconos: **Lucide** (licencia ISC), trazo 1.5px, 20px. Nunca emojis.
- Fotos de barberos y del local: blanco y negro con mucho contraste, de bancos gratis (Unsplash o Pexels) y marcadas PLACEHOLDER. El color aparece solo al elegir un barbero.
- La portada lleva una foto grande a sangre, oscurecida, con el título encima alineado a la izquierda (no centrado).

## Tokens en código

```css
:root {
  --fondo: #0E0E0F;
  --superficie: #17171A;
  --superficie-alta: #212125;
  --borde: #2E2E33;
  --texto: #F2F0EB;
  --texto-suave: #A3A09A;
  --texto-tenue: #77746F;
  --primario: #FF7A3D;
  --primario-hover: #FF915E;
  --sobre-primario: #0E0E0F;
  --exito: #4ADE80;
  --aviso: #FACC15;
  --error: #F87171;
  --radio-chico: 6px;
  --radio: 10px;
  --radio-pill: 999px;
  --fuente: "Archivo", system-ui, sans-serif;
}
```

---

## Bot de WhatsApp (simulador y panel)

Agregado para el bot con IA. Sigue todo lo de arriba (oscuro, Archivo, Lucide, sin sombras) con una sola excepción: **adentro del chat el color fuerte es verde, no naranja**. Así se reconoce como "una charla de WhatsApp" sin copiar la app: los verdes son propios, no hay logo, ni el fondo con dibujitos, ni la marca de WhatsApp. Afuera del chat (títulos, botones de la página, panel) sigue mandando el naranja.

Como el resto, esta dirección no sale de comparar sitios reales (UXKIN no está conectado).

### Color del chat

Todos con contraste medido (texto normal 4.5:1 o más).

| Token | Valor | Uso |
| --- | --- | --- |
| `--chat-fondo` | `#111814` | Fondo de la charla (negro apenas verdoso) |
| `--chat-superficie` | `#1A2620` | Cabecera del chat, burbujas del que responde, barra de escribir |
| `--chat-propio` | `#1D4A36` | Burbujas de quien mira la charla (el cliente en el simulador, bot/barbero en el panel). Texto `--texto` 8.8:1 |
| `--chat-suave` | `#A9B8AF` | Hora de los mensajes, "escribiendo…", estado de la cabecera (7.5:1 sobre superficie, 4.9:1 sobre burbuja propia) |
| `--chat-verde` | `#3DBE85` | Único verde fuerte: botón enviar, borde de los botones rápidos, avatar, foco dentro del chat. Texto encima: `--fondo` (8.2:1) |
| `--chat-verde-hover` | `#62D29F` | Hover del verde |

Reglas:
- El verde vive solo dentro del marco del chat (simulador y vista de una charla en el panel). Nunca en la navegación ni en botones de la página.
- El `--exito` (#4ADE80) sigue siendo solo para estados "ok"; no se mezcla con `--chat-verde`.
- Sin degradados ni fondo con patrón.

### Página del simulador (`/chat`)

- **Escritorio:** dos columnas, texto a la izquierda (no centrado) y el teléfono a la derecha. Izquierda: rótulo `micro` "DEMO", `h1` "Probá el bot de turnos", un párrafo de qué puede hacer (precios, sacar turno, ver y cancelar tus turnos, hablar con una persona) y un link discreto "Mirá la charla desde el panel del barbero". Derecha: el chat.
- **Celular:** el chat ocupa la pantalla (alto `100dvh` menos el encabezado) y el texto queda en una línea arriba con un botón discreto "¿Qué es esto?".
- **Marco del chat:** ancho máximo 400px, alto 680px en escritorio, `--chat-fondo`, borde 1px `--borde`, `--radio`. Es un panel, no un dibujo de teléfono (sin muesca ni botones falsos).
- **Aviso fijo** arriba del chat, en `chico` `--texto-suave`: "Es una demo: no es WhatsApp de verdad. No pongas datos reales: otros visitantes pueden leer la charla." (con ícono `Info`).

### Componentes del chat

- **Cabecera:** fondo `--chat-superficie`, alto 64px. Avatar redondo de 40px en `--chat-verde` con las iniciales "BO" en `--fondo` (peso 800). Nombre "Barbería Oeste" en peso 700 y debajo el estado en `chico` `--chat-suave`: "Asistente automático" o "Te atiende Martín" cuando lo tomó un barbero. A la derecha, botón discreto "Empezar de nuevo" (ícono `RotateCcw`).
- **Burbujas:** máximo 80% del ancho, padding 8px 12px, `--radio` con la esquina del lado del autor en 4px (sin "colita"). Texto `cuerpo` 15px/1.45. Hora abajo a la derecha en `micro` sin mayúsculas, `--chat-suave`, `tabular-nums`. Entre burbujas del mismo autor 4px; al cambiar de autor 12px.
  - Del otro lado: `--chat-superficie`, a la izquierda.
  - Propia: `--chat-propio`, a la derecha.
  - Respuesta de un barbero (no del bot): arriba del texto, su nombre en `micro` `--chat-verde` (sobre la burbuja propia, `--chat-verde-hover`, que llega a 4.5:1).
- **Mensaje del sistema:** centrado, pill `--superficie-alta`, `chico` `--texto-suave`: "Te pasamos con una persona", "La charla volvió al asistente".
- **Tarjeta de turno** (dentro de una burbuja, cuando el bot reserva o lista turnos): borde 1px `--borde`, `--radio-chico`, filas Día / Hora / Barbero / Servicio / Precio con `tabular-nums`. Fondo `--chat-fondo`, ancho 240px. Rótulo `micro` con ícono: "TURNO RESERVADO" o "TU TURNO" en `--chat-verde`; "TURNO CANCELADO" en `--chat-suave` y con los datos tachados. Los datos los pone el servidor, no la IA; se ve igual en el panel.
- **Escribiendo…:** burbuja del otro lado con tres puntos `--chat-suave` que laten. Con `prefers-reduced-motion` no se mueven y dice "escribiendo…". Se anuncia con `aria-live="polite"`.
- **Botones rápidos:** arriba del campo de texto (en celular, fila que se desliza; en escritorio, en varios renglones para que se vean todos): Precios, Sacar turno, Mis turnos, Hablar con una persona. Pill (`--radio-pill`), alto 36px, borde 1px `--chat-verde`, texto `--texto` `chico` peso 600, fondo transparente; hover fondo `--chat-propio`. Son botones de verdad (teclado y foco).
- **Barra de escribir:** fondo `--chat-superficie`. Input pill de alto 44px (fondo `--chat-fondo`, borde `--borde`, con `<label>` solo para lectores: "Escribí tu mensaje") y botón redondo de 44px `--chat-verde` con ícono `SendHorizontal` en `--fondo` y `aria-label="Enviar"`. Deshabilitado mientras responde: fondo `--superficie-alta`.
- **Contador de mensajes:** debajo de la barra, `micro` `--chat-suave`: "Te quedan 12 mensajes hoy". Al llegar al tope el input se deshabilita y el aviso pasa a `--aviso`.
- **Errores:** burbuja de sistema con borde `--error` y botón discreto "Reintentar".
- **Lista de mensajes:** `role="log"` con `aria-live="polite"`, se desplaza sola al último mensaje salvo que la persona haya subido a leer.

### Sección "WhatsApp" del panel (`/panel/whatsapp`)

Ícono `MessageCircle`. La ven todos los barberos. En la barra lateral, a la derecha del nombre, un contador pill `--primario` con `--sobre-primario` (`micro`) con las charlas que necesitan atención; se lee "3 necesitan atención" para lectores de pantalla.

Arriba, pestañas (links subrayados en `--primario` cuando están activos): **Charlas** (todos), **Info del bot** y **Números del bot** (solo admin).

- **Charlas, escritorio:** dos columnas, lista de 320px a la izquierda y la charla abierta a la derecha (`--chat-fondo`, mismos componentes del simulador pero del lado del barbero: el cliente a la izquierda, bot y barberos a la derecha en `--chat-propio`).
- **Charlas, celular:** primero la lista; al abrir una charla ocupa la pantalla con un botón "Volver a las charlas" arriba.
- **Grupos de la lista:** "Necesita atención" (derivadas al humano) arriba, después "Todas", ordenadas por último mensaje. Si no hay ninguna: "Todavía no hay charlas. Probá el bot en /chat y aparece acá."
- **Fila de charla:** nombre (o "Sin nombre" + celular si lo dio), último mensaje en una línea cortada con "…" (`chico` `--texto-suave`), hora a la derecha (`micro`, `tabular-nums`) y estado en pill: **Bot** (`--texto-suave`), **Necesita atención** (`--aviso`, con ícono `Hand`), **Atiende Martín** (`--texto`). Con mensajes sin leer, un punto `--primario` de 8px y el nombre en peso 700. Fila elegida: `--superficie-alta`.
- **Charla abierta, barra de arriba:** nombre y celular, estado, y a la derecha la acción: "Responder yo" (secundario) cuando la tiene el bot, "Devolver al bot" (secundario, ícono `Bot`) cuando la tiene un barbero. Mandar un mensaje también la toma: el bot queda en pausa en esa charla y se avisa con un mensaje del sistema.
- **Responder:** la misma barra de escribir del chat, con el botón enviar en `--chat-verde`.

### Info del bot (solo admin, `/panel/whatsapp/info`)

Una tarjeta del panel (`tarjeta-panel`) con lo que el bot sabe además de servicios, precios y horarios (que salen de la base):

| Campo | Tipo | Máximo |
| --- | --- | --- |
| Mensaje de bienvenida | texto, 3 líneas | 300 caracteres |
| Dirección y cómo llegar | texto, 3 líneas | 300 |
| Medios de pago | texto, 3 líneas | 300 |
| Políticas (atrasos, cancelaciones, menores, etc.) | texto, 6 líneas | 1000 |
| Preguntas frecuentes (texto libre) | texto, 10 líneas | 3000 |

- Cada campo con etiqueta visible, ayuda en `chico` `--texto-suave` y contador "120 / 300" (`micro`, `tabular-nums`; pasa a `--error` si se pasa).
- A la derecha en escritorio (abajo en celular), **vista previa** del mensaje de bienvenida en una burbuja del chat sobre `--chat-fondo`.
- Un solo botón principal "Guardar" al final. En la demo, el aviso amarillo de siempre ("Disponible en la versión oficial").
- Los datos inventados se guardan con el texto PLACEHOLDER para encontrarlos fácil.

### Números del bot (solo admin)

Tarjetas de número como las del dashboard (`tabular-nums`, sin gráficos nuevos): charlas, mensajes, turnos reservados por el bot, derivadas a una persona, y el uso del día contra el tope ("143 de 500 mensajes hoy").

### Tokens nuevos en código

```css
:root {
  --chat-fondo: #111814;
  --chat-superficie: #1A2620;
  --chat-propio: #1D4A36;
  --chat-suave: #A9B8AF;
  --chat-verde: #3DBE85;
  --chat-verde-hover: #62D29F;
}
```
