// Pruebas de horarios libres y del reparto de "Cualquiera" (sin base de datos). Se corren con: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { libresDelDia, ordenParaCualquiera } from "../src/turnos/disponibilidad.js";
import { aInstante } from "../src/turnos/tiempo.js";

const FECHA = "2026-12-16"; // miércoles
const dia = (extra = {}) => ({
  fecha: FECHA,
  horario: { dia: 3, abre: 600, cierra: 1200 },
  barberos: [{ id: 1, orden: 0 }, { id: 2, orden: 1 }, { id: 3, orden: 2 }],
  turnos: [],
  bloqueos: [],
  ...extra,
});
const antes = new Date("2026-12-15T12:00:00Z"); // el día anterior

test("día cerrado: no hay horarios", () => {
  assert.equal(libresDelDia(dia({ horario: null }), { ahora: antes }).size, 0);
});

test("un turno tomado y un bloqueo sacan solo a ese barbero de ese horario", () => {
  const libres = libresDelDia(dia({
    turnos: [{ barberoId: 1, inicio: aInstante(FECHA, 600) }],
    bloqueos: [{ barberoId: 2, desde: aInstante(FECHA, 780), hasta: aInstante(FECHA, 840) }],
  }), { ahora: antes });
  assert.deepEqual(libres.get(600), [2, 3]);
  assert.deepEqual(libres.get(780), [1, 3]);
  assert.deepEqual(libres.get(810), [1, 3]);
  assert.deepEqual(libres.get(840), [1, 2, 3]);
});

test("con todos ocupados, el horario no aparece", () => {
  const inicio = aInstante(FECHA, 600);
  const libres = libresDelDia(dia({ turnos: [1, 2, 3].map((barberoId) => ({ barberoId, inicio })) }), { ahora: antes });
  assert.equal(libres.has(600), false);
});

test("página pública: desde 1 hora después de ahora; panel: mientras el turno no terminó", () => {
  const ahora = aInstante(FECHA, 615); // 10:15
  const publico = libresDelDia(dia(), { ahora });
  const panel = libresDelDia(dia(), { ahora, conAnticipacion: false });
  assert.equal([...publico.keys()][0], 690); // 11:30
  assert.equal([...panel.keys()][0], 600); // el de 10:00 todavía no terminó
});

test("Cualquiera: le toca al que tiene menos turnos ese día; si empatan, el primero", () => {
  const datos = dia({
    turnos: [
      { barberoId: 1, inicio: aInstante(FECHA, 600) },
      { barberoId: 1, inicio: aInstante(FECHA, 630) },
      { barberoId: 2, inicio: aInstante(FECHA, 660) },
    ],
  });
  assert.deepEqual(ordenParaCualquiera([1, 2, 3], datos), [3, 2, 1]);
  assert.deepEqual(ordenParaCualquiera([1, 2], datos), [2, 1]);
  assert.deepEqual(ordenParaCualquiera([2, 3], dia()), [2, 3]);
});
