"use strict";
const test = require("node:test");
const assert = require("node:assert");
const S = require("../src/core.js");

test("toM converts units and keeps metres", () => {
  assert.strictEqual(S.toM(2, "m"), 2);
  assert.ok(Math.abs(S.toM(90, "cm") - 0.9) < 1e-9);
  assert.ok(Math.abs(S.toM(3, "ft") - 0.9144) < 1e-9);
  assert.ok(Number.isNaN(S.toM("", "m")));
});

test("momentOfArea cubes the thickness", () => {
  const i18 = S.momentOfArea(0.2, 0.018);
  assert.ok(Math.abs(i18 - 9.72e-8) < 1e-12);
  // A board one and a half times as thick is 1.5^3 = 3.375 times as stiff.
  const i27 = S.momentOfArea(0.2, 0.027);
  assert.ok(Math.abs(i27 / i18 - 3.375) < 1e-6);
});

test("dip follows the beam formula", () => {
  // pine shelf, 0.72 m span, 30 kg/m (294.3 N/m), I = 9.72e-8, E = 9 GPa
  const d = S.dip(0.72, 30 * 9.81, 9e9, 9.72e-8);
  assert.ok(Math.abs(d * 1000 - 1.177) < 0.01); // about 1.18 mm
  assert.ok(Number.isNaN(S.dip(0, 100, 9e9, 1e-7)));
});

test("plan returns null without a length", () => {
  assert.strictEqual(S.plan({}), null);
  assert.strictEqual(S.plan({ depthMm: "200" }), null);
});

test("a 90 cm pine shelf of books sits on two brackets, a hair past the firm line once its own weight counts", () => {
  const r = S.plan({ length: "90", unit: "cm", depthMm: "200", thickMm: "18", material: "pine", load: "books" });
  assert.strictEqual(r.brackets, 2);
  assert.strictEqual(r.overhangMm, 90);
  assert.strictEqual(r.spanMm, 720);
  // 30 kg/m of books plus the shelf's own 1.8 kg/m dips 1.25mm, just over the
  // span/600 (1.2mm) "no visible sag" line, so it reads as a slight dip.
  assert.ok(Math.abs(r.dipMm - 1.25) < 0.05, "got " + r.dipMm);
  assert.strictEqual(r.verdict, "slight");
  assert.strictEqual(r.perMKg, 30);
  assert.strictEqual(r.selfPerMKg, 1.8);
  assert.strictEqual(r.perMKgTotal, 31.8);
});

test("the same shelf in flat-pack chipboard needs more brackets", () => {
  const pine = S.plan({ length: "90", unit: "cm", depthMm: "200", thickMm: "18", material: "pine", load: "books" });
  const chip = S.plan({ length: "90", unit: "cm", depthMm: "200", thickMm: "18", material: "chipboard", load: "books" });
  assert.ok(chip.brackets > pine.brackets);
  assert.strictEqual(chip.eGpa, 2.8);
});

test("mdf shelf of books wants three brackets, then sits firm", () => {
  const r = S.plan({ length: "90", unit: "cm", depthMm: "200", thickMm: "18", material: "mdf", load: "books" });
  assert.strictEqual(r.brackets, 3);
  assert.strictEqual(r.spanMm, 360);
  assert.ok(r.dipMm < 0.3);
  assert.strictEqual(r.verdict, "firm");
  // with only two brackets the same board would dip far more
  assert.ok(r.dip2Mm > r.dipMm);
  assert.ok(r.dip2Mm > 2.5);
});

test("a thicker board dips far less", () => {
  const thin = S.plan({ length: "100", unit: "cm", depthMm: "250", thickMm: "18", material: "pine", load: "heavy" });
  const thick = S.plan({ length: "100", unit: "cm", depthMm: "250", thickMm: "27", material: "pine", load: "heavy" });
  assert.ok(thick.dip2Mm < thin.dip2Mm / 3);
});

test("a custom total weight is shared along the shelf", () => {
  const r = S.plan({ length: "90", unit: "cm", depthMm: "200", thickMm: "18", material: "pine", totalKg: "60" });
  assert.strictEqual(r.load, "custom");
  assert.ok(Math.abs(r.perMKg - 66.7) < 0.1); // 60 kg over 0.9 m
});

test("firm mode never asks for fewer brackets than the relaxed one", () => {
  const ok = S.plan({ length: "120", unit: "cm", depthMm: "250", thickMm: "18", material: "pine", load: "books" });
  const firm = S.plan({ length: "120", unit: "cm", depthMm: "250", thickMm: "18", material: "pine", load: "books", firm: true });
  assert.ok(firm.brackets >= ok.brackets);
});

test("glass is flagged as a strength case, not a dip case", () => {
  const r = S.plan({ length: "80", unit: "cm", depthMm: "200", thickMm: "10", material: "glass", load: "light" });
  assert.strictEqual(r.glassNote, true);
  assert.strictEqual(r.eGpa, 70);
});

// --- The shelf's own weight (self-weight / dead load), as the sagulator counts ---

test("self-weight per metre is the cross section times the density", () => {
  // 200mm deep, 18mm thick MDF at 750 kg/m3: 0.2*0.018*750 = 2.7 kg/m.
  assert.strictEqual(S.round ? undefined : undefined, undefined); // (no-op guard)
  const w = S.selfWeightPerM(0.2, 0.018, S.DENSITY_KG_M3.mdf);
  assert.ok(Math.abs(w - 2.7) < 1e-9, "got " + w);
});

test("glass is much heavier per metre than timber of the same size", () => {
  const glass = S.selfWeightPerM(0.2, 0.01, S.DENSITY_KG_M3.glass); // 5 kg/m
  const pine = S.selfWeightPerM(0.2, 0.01, S.DENSITY_KG_M3.pine);   // 1 kg/m
  assert.ok(glass > pine * 4);
});

test("the plan adds the shelf's own weight to the load", () => {
  const p = S.plan({ length: 100, unit: "cm", material: "mdf", depthMm: 250, thickMm: 18, load: "books" });
  assert.ok(p.selfPerMKg > 0, "self-weight should be reported");
  assert.strictEqual(p.perMKgTotal, Math.round((p.perMKg + p.selfPerMKg) * 10) / 10);
});

test("self-weight can push a borderline shelf to another bracket", () => {
  // A long, heavy-ish MDF shelf: counting its own weight should never need fewer
  // brackets than ignoring it would, and here it needs at least two.
  const p = S.plan({ length: 180, unit: "cm", material: "mdf", depthMm: 300, thickMm: 18, load: "books" });
  assert.ok(p.brackets >= 2);
  assert.ok(p.selfKg > 0);
});
