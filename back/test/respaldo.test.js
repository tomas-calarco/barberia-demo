// Pruebas del modo respaldo del bot (sin IA): qué tema detecta en cada mensaje. No necesitan base ni IA.
import assert from "node:assert/strict";
import { test } from "node:test";
import { detectarDia, detectarTema } from "../src/bot/respaldo.js";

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

test("solo pasa con una persona si lo piden de verdad", () => {
  for (const t of ["quiero hablar con alguien", "pasame con un humano", "necesito una persona", "Persona"]) assert.equal(detectarTema(t), "persona", t);
  assert.equal(detectarTema("quiero un turno para otra persona"), "sacarTurno");
  assert.equal(detectarTema("cual es el horario de atención?"), "horarios");
});

test("si no entiende, no inventa un tema", () => {
  assert.equal(detectarTema("asdf qwerty"), null);
});

test("entiende de qué día habla", () => {
  const ahora = new Date("2026-12-11T15:00:00Z"); // viernes 11/12 al mediodía en Argentina
  assert.equal(detectarDia("que turnos tenes para el martes", ahora), "2026-12-15");
  assert.equal(detectarDia("hoy", ahora), "2026-12-11");
  assert.equal(detectarDia("mañana a la tarde", ahora), "2026-12-12");
  assert.equal(detectarDia("el sábado a la mañana", ahora), "2026-12-12");
  assert.equal(detectarDia("Mar 15/12", ahora), "2026-12-15");
  assert.equal(detectarDia("el 30/12", ahora), null); // más de 2 semanas adelante
  assert.equal(detectarDia("cuanto sale el corte", ahora), null);
});
