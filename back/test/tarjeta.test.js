import assert from "node:assert/strict";
import { test } from "node:test";
import { armarTarjeta } from "../src/bot/tarjeta.js";

test("la tarjeta muestra el turno en hora de Argentina, sin datos personales", () => {
  const turno = { id: 7, inicio: new Date("2026-12-18T19:00:00Z"), precio: 14000, clienteNombre: "Nico", clienteCelular: "1155550199", codigo: "secreto", barbero: { nombre: "Martín" }, servicio: { nombre: "Corte" } };
  assert.deepEqual(armarTarjeta("reservado", [turno]), {
    tipo: "reservado",
    turnos: [{ dia: "viernes 18/12", hora: "16:00", barbero: "Martín", servicio: "Corte", precio: "$14.000" }],
  });
});
