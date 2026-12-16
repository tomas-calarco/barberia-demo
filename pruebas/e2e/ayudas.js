import { appendFileSync } from "node:fs";
import { test as base, expect } from "@playwright/test";
import { CONTACTOS } from "../base.js";

// Cada prueba: anota las charlas que crea (para borrarlas) y falla si la página tira errores de JavaScript
export const test = base.extend({
  context: async ({ context }, usar) => {
    vigilar(context);
    await usar(context);
    expect(context.errores, "errores de JavaScript en la página").toEqual([]);
  },
});

export function vigilar(context) {
  context.errores = [];
  context.on("page", (p) => p.on("pageerror", (e) => context.errores.push(e.message)));
  context.on("response", async (r) => {
    if (r.request().method() !== "POST" || !new URL(r.url()).pathname.endsWith("/api/chat")) return;
    const datos = await r.json().catch(() => null);
    if (datos?.contacto) appendFileSync(CONTACTOS, `${datos.contacto}\n`);
  });
}

export async function abrirChat(page) {
  await page.goto("/chat");
  await expect(page.locator(".burbuja").first()).toBeVisible();
}

export async function escribir(page, texto) {
  await page.getByLabel("Escribí un mensaje").fill(texto);
  await page.getByLabel("Escribí un mensaje").press("Enter");
}

export async function entrar(page, cuenta) {
  await page.goto("/panel/ingresar");
  await page.getByRole("button", { name: `Entrar como ${cuenta}` }).click();
  await expect(page).toHaveURL(/\/panel$/);
}

export { expect };
