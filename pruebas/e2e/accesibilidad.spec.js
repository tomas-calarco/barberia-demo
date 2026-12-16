import AxeBuilder from "@axe-core/playwright";
import { abrirChat, entrar, escribir, expect, test } from "./ayudas.js";

async function revisar(page, donde) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`), donde).toEqual([]);
  for (const ancho of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width: ancho, height: 812 });
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
    expect.soft(sobra, `${donde}: se sale de la pantalla a ${ancho}px`).toBeLessThanOrEqual(0);
  }
}

test("el chat: contraste, etiquetas y tamaños de pantalla", async ({ page }) => {
  await abrirChat(page);
  await escribir(page, "precios");
  await expect(page.locator(".burbuja-otro").last()).toContainText("$");
  await revisar(page, "chat");
});

for (const ruta of ["", "/info", "/numeros"]) {
  test(`el panel de WhatsApp${ruta}: contraste, etiquetas y tamaños de pantalla`, async ({ page }) => {
    await abrirChat(page); // así siempre hay al menos una charla
    await escribir(page, "hola");
    await expect(page.locator(".burbuja-otro")).toHaveCount(2);
    await entrar(page, "dueño");
    await page.goto(`/panel/whatsapp${ruta}`);
    await expect(page.getByText("Cargando…")).toHaveCount(0);
    if (ruta === "") {
      await page.locator(".lista-charlas a").first().click();
      await expect(page.locator(".charla-wa-cabeza")).toBeVisible();
    }
    await revisar(page, `panel${ruta}`);
  });
}

test("la tarjeta de turno se lee bien en el chat", async ({ page }) => {
  const turno = { dia: "viernes 18/12", hora: "16:00", barbero: "Martín", servicio: "Corte", precio: "$14.000" };
  await page.route(/\/api\/chat\/[\w-]{32}$/, async (r) => {
    const original = await r.fetch();
    const charla = await original.json();
    charla.mensajes = ["reservado", "lista", "cancelado"].map((tipo, i) => ({ id: i + 1, autor: "bot", texto: "Listo", creado: new Date().toISOString(), barbero: null, tarjeta: { tipo, turnos: [turno] } }));
    await r.fulfill({ response: original, json: charla });
  });
  await abrirChat(page);
  await expect(page.locator(".tarjeta-turno")).toHaveCount(3);
  await expect(page.locator(".tarjeta-turno").first()).toContainText(/Turno reservado.*viernes 18\/12.*16:00.*Martín.*Corte.*\$14\.000/s);
  await revisar(page, "tarjeta");
});
