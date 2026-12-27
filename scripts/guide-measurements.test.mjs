import { test } from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const load = createRequire(import.meta.url);
const { parseMeasure, measurementsForMessage } = load("../src/lib/guide-measurements");
const fields = [
  { label: "Bureau", unit: "cm", initial: "50" },
  { label: "Câbles", unit: "cm", initial: "6", zeroAllowed: true },
];
const preview = (...inputs) => measurementsForMessage(fields,
  inputs.map((value, i) => parseMeasure(value, fields[i])));

test("aucun exemple proposé, même si sa présentation numérique change", () => {
  assert.equal(preview("50", "6"), "");
  assert.equal(preview("50,00", "6.0"), "");
  assert.equal(preview("51,25", "6"), "Bureau — 51,25 cm");
  assert.equal(preview("50", "0"), "Câbles — 0 cm");
});

test("pas de mesures masquées ni de résumé pour une saisie invalide", () => {
  const boxes = fields.concat({ label: "Boîte masquée", unit: "cm", initial: "11" });
  assert.equal(measurementsForMessage(boxes.slice(0, 2), [42, 0]), "Bureau — 42 cm\nCâbles — 0 cm");
  assert.equal(measurementsForMessage(boxes.slice(0, 2), [42, 0, 8]), "");
  for (const value of ["", "0", "24cm", "-2", "2,555", "1e2"]) assert.equal(preview(value, "2"), "");
});
