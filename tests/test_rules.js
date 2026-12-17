/* Unit tests for the PlastOrthoSentinel rules, using worked examples. Run: node tests/test_rules.js */
const assert = require("assert");
const R = require("../js/rules.js");

// Pre-op optimisation
const items = R.preop({ smoker: true, bmi: 42, hba1c: 75, hb: 118, asa: 3, cosmetic: true });
assert.ok(items.some((i) => /Stop smoking/.test(i.text)));
assert.ok(items.some((i) => /HbA1c 75/.test(i.text)));
assert.ok(items.some((i) => /anaemia/.test(i.text)));
assert.ok(items.some((i) => /cooling-off/.test(i.text)));
assert.ok(items.some((i) => /VTE/.test(i.text)));
assert.ok(!R.preop({ hba1c: 60 }).some((i) => /HbA1c 60/.test(i.text)));

// Wellbeing prompts
assert.strictEqual(R.wellbeing({}).colour, "green");
assert.strictEqual(R.wellbeing({ distress: true }).colour, "amber");

// Wound: sepsis signs first
assert.strictEqual(R.woundCheck({ confused: true, redness: true }).emergency, true);
assert.strictEqual(R.woundCheck({ pus: true }).colour, "amber");
assert.strictEqual(R.woundCheck({}).colour, "green");

// Flap: arterial and venous patterns
assert.strictEqual(R.flapCheck({ colour: "pink", refill: 2, temp: "warm", turgor: "normal", doppler: "present" }).colour, "green");
assert.ok(R.flapCheck({ colour: "pale", refill: 4, temp: "cool" }).text.includes("arterial"));
assert.ok(R.flapCheck({ colour: "blue", refill: 0.5, turgor: "tense", bleed: "dark" }).text.includes("venous"));

// Ottawa rules (Stiell et al.)
assert.strictEqual(R.ottawaAnkle({ malleolarPain: true, postLat: true }).ankle, true);
assert.strictEqual(R.ottawaAnkle({ malleolarPain: true }).ankle, false);
assert.strictEqual(R.ottawaAnkle({ midfootPain: true, base5th: true }).foot, true);
assert.strictEqual(R.ottawaAnkle({ postLat: true }).ankle, false);         // tenderness without malleolar pain
assert.strictEqual(R.ottawaKnee({ age55: true }).xray, true);
assert.strictEqual(R.ottawaKnee({}).xray, false);

// Nottingham Hip Fracture Score (Maxwell et al. 2008)
assert.strictEqual(R.nhfs({ age: 87, hbLow: true, institution: true, comorb: true }).score, 7);
assert.strictEqual(R.nhfs({ age: 70, male: true }).score, 4);
assert.strictEqual(R.nhfs({ age: 60 }).score, 0);
assert.strictEqual(R.nhfs({ age: 87, hbLow: true }).high, true);

// Spine: cauda equina red flags override the model
assert.strictEqual(R.spinePathway({ saddle: true }, 0.1, null).emergency, true);
assert.ok(R.spinePathway({}, 0.9, 0.9).items.some((i) => /spondylolisthesis/.test(i.text)));
assert.ok(R.spinePathway({}, 0.9, 0.1).items.some((i) => /disc problem/.test(i.text)));

// Rehab: clot signs
assert.strictEqual(R.rehabCheck({ chest: true }).emergency, true);
assert.strictEqual(R.rehabCheck({ calf: true }).colour, "red");
assert.strictEqual(R.rehabCheck({ woundInfection: true }).colour, "amber");
console.log("PlastOrthoSentinel rule tests passed.");
