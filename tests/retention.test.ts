/**
 * Pruebas obligatorias de la clasificación inteligente (casos A–F del encargo + extras).
 * Ejecutar: npx tsx --test tests/retention.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateRetention, type MonthValue } from "../src/lib/retention";

const v = (diamonds: number, days = 0): MonthValue => ({ kind: "value", diamonds, days });
const NA: MonthValue = { kind: "na" };

test("A · tres meses completos en 0 → candidato a baja", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-08": v(200), "2026-09": v(0), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.zeroStreak, 3);
  assert.equal(r.status, "candidato_baja");
  assert.deepEqual(r.window, ["2026-09", "2026-10", "2026-11"]);
});

test("B · dos meses en 0 (sep 500) → riesgo de inactividad, NO candidato", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-09": v(500), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.zeroStreak, 2);
  assert.equal(r.status, "riesgo_inactividad");
});

test("C · enero 5,000 y sep–nov en 0 → segunda oportunidad (no baja)", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-01": v(5000), "2026-09": v(0), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.status, "segunda_oportunidad");
  assert.deepEqual(r.secondChance, { month: "2026-01", diamonds: 5000 });
});

test("C2 · exactamente 3,000 NO activa segunda oportunidad (debe ser MÁS de 3,000)", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-01": v(3000), "2026-09": v(0), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.status, "candidato_baja");
});

test("C3 · el umbral se puede cambiar por configuración", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-01": v(2500), "2026-09": v(0), "2026-10": v(0), "2026-11": v(0) },
    settings: { secondChanceThreshold: 2000 },
  });
  assert.equal(r.status, "segunda_oportunidad");
});

test("D · N/A antes de su ingreso: solo cuentan los meses válidos (abr–jun en 0 → candidato)", () => {
  const r = evaluateRetention({
    current: "2026-07",
    months: { "2026-01": NA, "2026-02": NA, "2026-03": NA, "2026-04": v(0), "2026-05": v(0), "2026-06": v(0) },
  });
  assert.equal(r.zeroStreak, 3);
  assert.equal(r.status, "candidato_baja");
  assert.equal(r.secondChance, null);
});

test("D2 · N/A nunca cuenta como cero (entró en junio: 1 mes en 0)", () => {
  const r = evaluateRetention({
    current: "2026-07",
    months: { "2026-04": NA, "2026-05": NA, "2026-06": v(0) },
  });
  assert.equal(r.zeroStreak, 1);
  assert.equal(r.status, "atencion_preventiva");
});

test("D3 · un mes sin datos cargados corta la racha (no se cuenta como 0)", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-09": v(0), "2026-11": v(0) }, // octubre no cargado
  });
  assert.equal(r.zeroStreak, 1);
  assert.notEqual(r.status, "candidato_baja");
});

test("E · último LIVE hace 2 días y 2 meses en 0 → transmite sin generar (no dice que dejó de transmitir)", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const r = evaluateRetention({
    current: "2026-12",
    now,
    lastLiveAt: new Date("2026-11-29T12:00:00Z"),
    months: { "2026-09": v(800), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.status, "riesgo_rendimiento");
  assert.equal(r.live.status, "activo");
  assert.equal(r.transmitsWithoutDiamonds, true);
});

test("E2 · sin fecha de último LIVE: el estado LIVE es 'sin dato', nunca 'sin LIVE'", () => {
  const r = evaluateRetention({ current: "2026-12", months: { "2026-11": v(0) } });
  assert.equal(r.live.status, "sin_dato");
});

test("E3 · 0 diamantes con días de LIVE en el mes → transmite sin generar", () => {
  const r = evaluateRetention({ current: "2026-12", months: { "2026-10": v(300), "2026-11": v(0, 6) } });
  assert.equal(r.status, "riesgo_rendimiento");
});

test("F · sep–nov en 0 y diciembre 2,000 → rendimiento recuperado", () => {
  const r = evaluateRetention({
    current: "2027-01",
    months: { "2026-09": v(0), "2026-10": v(0), "2026-11": v(0), "2026-12": v(2000) },
  });
  assert.equal(r.zeroStreak, 0);
  assert.equal(r.status, "recuperado");
  assert.equal(r.lastActiveMonth, "2026-12");
});

test("Caída: 20K, 18K, 16K → 5K = rendimiento en descenso", () => {
  const r = evaluateRetention({
    current: "2026-05",
    months: { "2026-01": v(20000), "2026-02": v(18000), "2026-03": v(16000), "2026-04": v(5000) },
  });
  assert.equal(r.status, "descenso");
  assert.ok(r.changePct! <= -0.5);
  assert.equal(r.consecutiveDeclines, 3);
});

test("Sin historial suficiente no se alerta caída (evita alertas engañosas)", () => {
  const r = evaluateRetention({ current: "2026-05", months: { "2026-03": v(20000), "2026-04": v(5000) } });
  assert.equal(r.status, "activo");
});

test("Números chicos (promedio < 1,000) no generan alerta de caída", () => {
  const r = evaluateRetention({
    current: "2026-05",
    months: { "2026-01": v(600), "2026-02": v(500), "2026-03": v(700), "2026-04": v(100) },
  });
  assert.equal(r.status, "activo");
});

test("Crecimiento destacado: +50 % sobre el promedio anterior", () => {
  const r = evaluateRetention({
    current: "2026-05",
    months: { "2026-01": v(10000), "2026-02": v(10000), "2026-03": v(10000), "2026-04": v(16000) },
  });
  assert.equal(r.status, "crecimiento");
});

test("El mes en curso nunca cuenta como completo", () => {
  const r = evaluateRetention({
    current: "2026-12",
    months: { "2026-09": v(0), "2026-10": v(0), "2026-11": v(500), "2026-12": v(0) },
  });
  assert.equal(r.zeroStreak, 0);
  assert.notEqual(r.status, "candidato_baja");
});

test("La decisión manual se conserva y no cambia el cálculo automático (nunca borra)", () => {
  const r = evaluateRetention({
    current: "2026-12",
    decision: "no_borrar",
    months: { "2026-09": v(0), "2026-10": v(0), "2026-11": v(0) },
  });
  assert.equal(r.decision, "no_borrar");
  assert.equal(r.status, "candidato_baja");
});
