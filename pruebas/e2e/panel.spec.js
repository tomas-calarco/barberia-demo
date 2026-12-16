import { abrirChat, entrar, escribir, expect, test, vigilar } from "./ayudas.js";

test("un cliente pide una persona, el barbero le responde y devuelve la charla al bot", async ({ page, browser, isMobile }, info) => {
  await abrirChat(page);
  const marca = `Consulta ${info.project.name} ${Date.now()}`;
  await escribir(page, marca);
  await expect(page.locator(".burbuja-otro")).toHaveCount(2);
  await page.getByRole("button", { name: "Hablar con una persona" }).click();
  await expect(page.locator(".chat-estado")).toHaveText("Esperando a una persona");

  const otro = await browser.newContext({ viewport: page.viewportSize(), isMobile, hasTouch: isMobile });
  vigilar(otro);
  const panel = await otro.newPage();
  try {
    await entrar(panel, "barbero");
    await expect(panel.locator(".contador-nav")).toBeVisible();
    await panel.goto("/panel/whatsapp");
    await panel.locator(".lista-charlas").first().locator("a").first().click();
    await expect(panel.getByText(marca)).toBeVisible();
    const campo = panel.locator("#respuesta-wa");
    await expect(campo).toBeInViewport();
    await campo.fill("Hola, te ayudo yo");
    await campo.press("Enter");
    await expect(panel.locator(".burbuja-propia").last()).toContainText("Hola, te ayudo yo");

    await expect(page.locator(".burbuja").last()).toContainText("Hola, te ayudo yo");
    await expect(page.locator(".chat-estado")).toContainText("Te atiende");
    await escribir(page, "precios");
    await expect(page.locator(".burbuja-propia").last()).toContainText("precios");
    await expect(page.locator(".burbuja").last()).toHaveClass(/burbuja-propia/); // el bot no contesta

    await panel.getByRole("button", { name: "Devolver al bot" }).click();
    await expect(page.getByText("La charla volvió al asistente")).toBeVisible();
    await escribir(page, "precios");
    await expect(page.locator(".burbuja").last()).toContainText("$");
    expect(otro.errores).toEqual([]);
  } finally {
    await otro.close();
  }
});

test("un barbero no entra a la info ni a los números del bot", async ({ page }) => {
  await entrar(page, "barbero");
  for (const ruta of ["info", "numeros"]) {
    expect((await page.request.get(`/api/panel/whatsapp/${ruta}`)).status()).toBe(403);
    await page.goto(`/panel/whatsapp/${ruta}`);
    await expect(page).not.toHaveURL(new RegExp(`${ruta}$`));
  }
});

test("sin login no se ve nada del panel", async ({ page, request }) => {
  for (const ruta of ["charlas", "charlas/1", "resumen", "info", "numeros"]) expect((await request.get(`/api/panel/whatsapp/${ruta}`)).status(), ruta).toBe(401);
  await page.goto("/panel/whatsapp");
  await expect(page).toHaveURL(/ingresar$/);
});

test("el dueño ve los números y la demo no deja guardar la info", async ({ page }) => {
  await entrar(page, "dueño");
  await page.goto("/panel/whatsapp/numeros");
  await expect(page.getByText("Uso de la IA hoy")).toBeVisible();
  await expect(page.locator(".tile")).toHaveCount(4);
  await page.getByRole("link", { name: "Info del bot" }).click();
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/versión oficial/).first()).toBeVisible();
});

test("el campo para responder se ve sin desplazarse, también para el dueño", async ({ page }) => {
  await abrirChat(page);
  await escribir(page, "hola");
  await expect(page.locator(".burbuja-otro")).toHaveCount(2);
  await entrar(page, "dueño");
  await page.goto("/panel/whatsapp");
  await page.locator(".lista-charlas a").first().click();
  await expect(page.locator("#respuesta-wa")).toBeVisible();
  // Nada lo tapa (por ejemplo, las pestañas de abajo en celular)
  expect(await page.locator("#respuesta-wa").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.bottom - 2) === el;
  })).toBe(true);
});
