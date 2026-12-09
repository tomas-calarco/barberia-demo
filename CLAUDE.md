# Reglas para Claude en este repo

Respondé siempre en español (rioplatense).

## Dónde trabajar

- Programá siempre sobre la carpeta de este repo en mi computadora (la carpeta donde está este `CLAUDE.md`), nunca en una copia en la nube, así veo los cambios en vivo en mi compu.
- Si no tenés acceso a esa carpeta (por ejemplo, me olvidé de darte permisos), avisame antes de empezar en vez de trabajar en otro lado.

## Git

- Nunca hagas `git push` sin que te lo pida explícitamente.
- No hagas commit automáticamente. Cuando termines un cambio:
  1. Decime qué archivos modificaste y qué cambió.
  2. Esperá a que lo revise en el navegador.
  3. Cuando lo apruebe, proponé el mensaje del commit y esperá mi OK.
- Explicame en una línea cada comando de git que uses (estoy aprendiendo).
- Para deshacer cambios usá `git revert`, nunca `git reset --hard`.
- Un cambio por vez: cada commit trata un solo tema, así es fácil revisarlo o deshacerlo.
- Mensajes de commit en español, cortos y en infinitivo (por ejemplo "Agregar panel del barbero").

## Código

- Stack: React en el front, Node + Express en el backend y una base de datos. Antes de sumar cualquier otra librería o servicio, explicame para qué sirve y lo decidimos juntos.
- Explicame con palabras simples cada comando nuevo que haya que correr (por ejemplo `npm install`) y para qué sirve (estoy aprendiendo).
- Todo el contenido del sitio va en español.
- Nombres de archivos y carpetas en minúsculas, sin tildes ni espacios, separados con guiones (por ejemplo `panel-admin`). Los componentes de React pueden ir en PascalCase (`CarritoItem.jsx`), que es la convención de React.

## Seguridad

- Nunca pongas contraseñas, claves de admin, claves de API ni tokens en el código: ni en el front, ni en comentarios, ni en archivos del repo (todo lo del front se ve con F12).
- Las claves y contraseñas van en variables de entorno (archivo `.env`, que está en `.gitignore` y nunca se sube). En el repo solo va un `.env.example` con los nombres de las variables, sin valores.
- Los logins y permisos (por ejemplo el panel de admin) se validan siempre en el servidor, nunca solo en el front. Las contraseñas se guardan hasheadas, nunca en texto plano.
- Los horarios libres, los precios y los límites (1 hora antes, 2 semanas adelante, cancelación hasta 1 hora antes) se validan en el servidor: nunca confiar en lo que manda el navegador.
- Los usuarios de prueba de la demo (`admin-demo`, `barbero-demo`) son públicos a propósito y solo dan acceso a la base de demo; sus contraseñas se cargan desde variables de entorno, no desde el código.

## Estructura

- El front (React) va en la carpeta `front/` y el backend (Node + Express) en `back/`, cada uno con su propio `package.json`.
- Desde el portafolio se enlaza a este proyecto con una tarjeta.

## Calidad

- Antes de dar un cambio por terminado, revisalo también en vista de celular (unos 375px de ancho).
- Accesibilidad básica: texto alternativo en las imágenes, buen contraste de colores y que todo se pueda usar con el teclado.
- Los datos inventados o provisorios (nombres, teléfonos, precios, fotos, dirección) se marcan con `PLACEHOLDER` para encontrarlos fácil después.

## Plugins y skills

Usá siempre los plugins y skills disponibles en vez de improvisar. Si alguno no está disponible o falla, avisame.

- Antes de diseñar: usá el skill de diseño (`website-design`) para elegir la dirección visual y escribir el `DESIGN.md` del proyecto.
- Antes de programar: leé el `DESIGN.md` y respetalo.
- Al terminar una página o un cambio grande: hacé una revisión con el skill de review (`website-design:web-review`) y, en el backend, una revisión de código y de seguridad. Contame lo que encontraste antes de darlo por terminado.
