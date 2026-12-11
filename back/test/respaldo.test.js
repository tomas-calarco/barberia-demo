// Pruebas del modo respaldo del bot (sin IA): qué tema detecta en cada mensaje. No necesitan base ni IA.
import assert from "node:assert/strict";
import { test } from "node:test";
import { detectarTema } from "../src/bot/respaldo.js";

test("los botones rápidos se reconocen", () => {
  assert.equal(detectarTema("Precios"), "precios");
  assert.equal(detectarTema("Sacar turno"), "sacarTurno");
  assert.equal(detectarTema("Mis turnos"), "misTurnos");
  assert.equal(detectarTema("Hablar con una persona"), "persona");
});

test("entiende frases comunes, con o sin tildes y mayúsculas", () => {
  assert.equal(detectarTema("¿Cuánto SALE el corte?"), "precios");
  assert.equal(detectarTema("a que hora abren el sabado"), "horarios");
  assert.equal(detectarTema("¿Dónde quedan?"), "direccion");
  assert.equal(detectarTema("aceptan tarjeta?"), "pagos");
  assert.equal(detectarTema("quiero cancelar mi turno"), "misTurnos");
  assert.equal(detectarTema("Buenas!"), "saludo");
});

test("si no entiende, no inventa un tema", () => {
  assert.equal(detectarTema("asdf qwerty"), null);
});
