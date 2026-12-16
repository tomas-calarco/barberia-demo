import assert from "node:assert/strict";
import { test } from "node:test";
import { esUnSi, limpiarTexto, pideCancelar } from "../src/bot/texto.js";

test("saca los caracteres que la base no acepta y deja el resto", () => {
  assert.equal(limpiarTexto("Hola\u0000 ñandú ✂️\n\tchau\u0007"), "Hola ñandú ✂️\n\tchau");
  assert.equal(limpiarTexto("cortado \ud83d"), "cortado ");
});

test("un sí es un sí, y con algo más lo lee la IA", () => {
  for (const t of ["Sí, confirmo", "si", "SÍ!!", "dale", "dale, gracias", "ok 👍", "Sí, por favor", "de una"]) assert.equal(esUnSi(t), true, t);
  for (const t of ["sí, pero a las 18", "no", "no, gracias", "gracias", "sí quiero otro día", "", "👍", "¿listo para cuándo?", "no confirmo"]) assert.equal(esUnSi(t), false, t);
});

test("pedir cancelar a secas se reconoce; con un día u otra cosa lo lee la IA", () => {
  for (const t of ["cancelar", "Quiero cancelar mi turno", "cancelalo", "¿Podés cancelar el turno, por favor?"]) assert.equal(pideCancelar(t), true, t);
  for (const t of ["cancelá el turno del martes a las 18", "cancelá todos los turnos", "no quiero cancelar", "¿se puede cancelar?"]) assert.equal(pideCancelar(t), false, t);
});
