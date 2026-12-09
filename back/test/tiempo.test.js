// Pruebas de las funciones de fechas (sin base de datos). Se corren con: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aInstante, aLocal, chocaConBloqueo, diaDeLaSemana, diasReservables, horariosDelDia,
  llegaConAnticipacion, minutosDeHora, partesFecha, sumarDias,
} from "../src/turnos/tiempo.js";

test("las 15:30 de Argentina son las 18:30 UTC", () => {
  assert.equal(aInstante("2026-12-16", 930).toISOString(), "2026-12-16T18:30:00.000Z");
});

test("un instante UTC se lee en hora de Argentina, también cerca de medianoche", () => {
  assert.deepEqual(aLocal(new Date("2026-12-17T01:30:00Z")), { fecha: "2026-12-16", minutos: 1350, hora: "22:30" });
});

test("fechas inválidas no pasan", () => {
  assert.equal(partesFecha("2026-02-30"), null);
  assert.equal(partesFecha("16/12/2026"), null);
  assert.equal(minutosDeHora("25:00"), null);
  assert.equal(minutosDeHora("10:30"), 630);
});

test("día de la semana y cambio de año", () => {
  assert.equal(diaDeLaSemana("2026-12-15"), 2); // martes
  assert.equal(sumarDias("2026-12-30", 3), "2027-01-02");
});

test("de 10 a 20 hay 20 turnos de 30 minutos, el último a las 19:30", () => {
  const lista = horariosDelDia({ abre: 600, cierra: 1200 });
  assert.equal(lista.length, 20);
  assert.equal(lista.at(-1), 1170);
  assert.deepEqual(horariosDelDia(undefined), []);
});

test("se puede reservar hoy y los 13 días siguientes", () => {
  const dias = diasReservables(new Date("2026-12-09T23:30:00Z")); // 20:30 del 9 en Argentina
  assert.equal(dias.length, 14);
  assert.equal(dias[0], "2026-12-09");
  assert.equal(dias.at(-1), "2026-12-22");
});

test("anticipación mínima de 1 hora", () => {
  const ahora = new Date("2026-12-16T13:00:00Z");
  assert.equal(llegaConAnticipacion(new Date("2026-12-16T14:00:00Z"), ahora), true);
  assert.equal(llegaConAnticipacion(new Date("2026-12-16T13:59:00Z"), ahora), false);
});

test("un bloqueo de 13 a 14 tapa los turnos de 13 y 13:30, no el de 12:30 ni el de 14", () => {
  const bloqueo = { desde: aInstante("2026-12-16", 780), hasta: aInstante("2026-12-16", 840) };
  assert.equal(chocaConBloqueo(aInstante("2026-12-16", 750), bloqueo), false);
  assert.equal(chocaConBloqueo(aInstante("2026-12-16", 780), bloqueo), true);
  assert.equal(chocaConBloqueo(aInstante("2026-12-16", 810), bloqueo), true);
  assert.equal(chocaConBloqueo(aInstante("2026-12-16", 840), bloqueo), false);
});
