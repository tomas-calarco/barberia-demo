import { abrirChat, escribir, expect, test } from "./ayudas.js";

const quedan = async (page) => Number(/(\d+)/.exec(await page.locator("#chat-quedan").textContent())[1]);

test("responde a un botón, descuenta un mensaje y conserva la bienvenida", async ({ page }) => {
  await abrirChat(page);
  const antes = await quedan(page);
  await page.getByRole("button", { name: "Precios", exact: true }).click();
  await expect(page.locator(".burbuja-otro").last()).toContainText("Corte");
  await expect(page.locator(".burbuja").first()).toContainText("Hola");
  expect(await quedan(page)).toBe(antes - 1);
});

test("muestra horarios del día que se pide", async ({ page }) => {
  await abrirChat(page);
  await page.getByRole("button", { name: "Sacar turno" }).click();
  await expect(page.getByText("¿Para qué día querés el turno?")).toBeVisible();
  await page.locator(".chat-boton-rapido").nth(2).click();
  await expect(page.locator(".burbuja-otro").last()).toContainText(/hay lugar a las|no quedan horarios/);
});

test("la charla sigue al recargar, y empezar de nuevo no devuelve mensajes", async ({ page }) => {
  await abrirChat(page);
  await escribir(page, "¿Dónde quedan?");
  await expect(page.locator(".burbuja-otro").last()).toContainText("Estamos en");
  await page.reload();
  await expect(page.locator(".burbuja-propia")).toContainText("¿Dónde quedan?");
  const antes = await quedan(page);
  await page.getByRole("button", { name: "Empezar de nuevo" }).click();
  await expect(page.locator(".burbuja-propia")).toHaveCount(0);
  await expect(page.locator(".burbuja")).toHaveCount(1);
  expect(await quedan(page)).toBe(antes);
});

test("el código escrito en un mensaje se muestra como texto y no se ejecuta", async ({ page }) => {
  await abrirChat(page);
  const truco = '<img src=x onerror="window.hackeado=1"><b>hola</b>';
  await escribir(page, truco);
  await expect(page.locator(".burbuja-propia")).toContainText(truco);
  expect(await page.evaluate(() => window.hackeado)).toBeUndefined();
});

test("no deja mandar mensajes vacíos", async ({ page }) => {
  await abrirChat(page);
  await page.getByLabel("Escribí un mensaje").fill("   ");
  await expect(page.getByRole("button", { name: "Enviar" })).toBeDisabled();
});

test("se puede usar solo con el teclado", async ({ page, isMobile }) => {
  test.skip(isMobile, "en celular no hay teclado físico");
  await abrirChat(page);
  await page.getByRole("button", { name: "Precios", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".burbuja-otro").last()).toContainText("$");
  // Después de tocar un botón rápido, el foco no se pierde: se puede seguir escribiendo
  await expect(page.getByLabel("Escribí un mensaje")).toBeFocused();
});

test("si falla el envío, avisa y deja reintentar sin perder el texto", async ({ page }) => {
  await abrirChat(page);
  let fallar = true;
  await page.route("**/mensajes", (r) => (fallar ? r.fulfill({ status: 500, json: { error: "Ocurrió un error en el servidor." } }) : r.continue()));
  await escribir(page, "precios");
  await expect(page.getByRole("alert")).toContainText("Ocurrió un error");
  await expect(page.getByLabel("Escribí un mensaje")).toHaveValue("precios");
  fallar = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.locator(".burbuja-otro").last()).toContainText("$");
  await expect(page.getByLabel("Escribí un mensaje")).toHaveValue("");
});

test("al llegar al tope se bloquea y ofrece la página de reservas", async ({ page }) => {
  await page.route(/\/api\/chat\/[\w-]{32}$/, async (r) => {
    const original = await r.fetch();
    await r.fulfill({ response: original, json: { ...(await original.json()), quedan: 0 } });
  });
  await abrirChat(page);
  await expect(page.getByLabel("Escribí un mensaje")).toBeDisabled();
  await expect(page.locator(".chat-boton-rapido")).toHaveCount(0);
  await page.getByRole("link", { name: "sacá tu turno en la página" }).click();
  await expect(page).toHaveURL(/\/reservar$/);
});

test("sin modo demo no aparece el contador", async ({ page }) => {
  await page.route(/\/api\/chat\/[\w-]{32}$/, async (r) => {
    const original = await r.fetch();
    await r.fulfill({ response: original, json: { ...(await original.json()), quedan: null } });
  });
  await abrirChat(page);
  await expect(page.locator("#chat-quedan")).toHaveCount(0);
  await expect(page.getByLabel("Escribí un mensaje")).toBeEnabled();
});

test("se ven todos los botones rápidos en la compu", async ({ page, isMobile }) => {
  test.skip(isMobile, "en celular la fila se desliza con el dedo");
  await abrirChat(page);
  await expect(page.getByRole("button", { name: "Hablar con una persona" })).toBeInViewport({ ratio: 1 });
});
