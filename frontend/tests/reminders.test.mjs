import assert from "node:assert/strict";
import { test } from "node:test";
import { isoDate } from "../src/utils/dates.js";
import { buildDailyReminders } from "../src/utils/reminders.js";

const item = (date, text) => ({ date, text });

test("agrupa lo atrasado y lo de hoy en un solo aviso a la hora elegida", () => {
  const result = buildDailyReminders([item("2026-12-20", "Poto"), item("2026-12-22", "Monstera")],
    { hour: 20, minute: 30, now: new Date(2026, 11, 22, 13, 0) });
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].at, new Date(2026, 11, 22, 20, 30));
  assert.equal(result[0].body, "Poto · Monstera");
});

test("si la hora ya pasó avisa mañana, nunca al abrir la app", () => {
  const [first] = buildDailyReminders([item("2026-12-20", "Poto")], { hour: 9, now: new Date(2026, 11, 22, 13, 0) });
  assert.deepEqual(first.at, new Date(2026, 11, 23, 9, 0));
});

test("la fecha es la local también de madrugada", () => {
  assert.equal(isoDate(new Date(2026, 11, 23, 0, 30)), "2026-12-23");
});
