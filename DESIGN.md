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
