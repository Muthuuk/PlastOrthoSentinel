/* rules.js - PlastOrthoSentinel clinical rules (plastic and orthopaedic surgery).
 *
 * Pure functions (no screen code) so they can be tested in Node: node tests/test_rules.js
 * Sources (summarised in plain English; check the originals before any clinical use):
 *  - Pre-operative optimisation: Centre for Perioperative Care (CPOC) guidance on diabetes
 *    (HbA1c 69 mmol/mol or below for planned surgery) and anaemia; NICE NG45 (pre-op tests),
 *    NICE NG89 (VTE risk assessment); smoking cessation at least 4 weeks before surgery.
 *  - Cosmetic surgery: Royal College of Surgeons Professional Standards for Cosmetic Surgery
 *    (two-stage consent with a cooling-off period of at least two weeks); GMC guidance on
 *    cosmetic interventions (psychological assessment where appropriate).
 *  - Wound infection and sepsis: NICE NG125 (surgical site infection), NHS sepsis signs.
 *  - Free flap monitoring: standard clinical signs of arterial insufficiency and venous congestion.
 *  - Ottawa ankle and foot rules (Stiell et al., 1992-94) and Ottawa knee rule (Stiell et al., 1995).
 *  - Nottingham Hip Fracture Score (Maxwell et al., 2008; Moppett et al., 2012); NICE CG124.
 *  - Low back pain and sciatica: NICE NG59 (cauda equina red flags).
 * Local protocols always take priority. The app never chooses an implant, an operation or a dose.
 */
(function (global) {
  "use strict";
  const num = (v) => { if (v === "" || v === null || v === undefined) return null; const n = parseFloat(v); return isNaN(n) ? null : n; };

  /* ---------------- pre-operative optimisation ---------------- */
  /** o: {smoker, bmi, hba1c (mmol/mol), diabetes, hb (g/L), asa, anticoag, cosmetic} */
  function preop(o) {
    const items = [];
    const bmi = num(o.bmi), a1c = num(o.hba1c), hb = num(o.hb), asa = num(o.asa);
    if (o.smoker) items.push({ priority: 1, text: "Stop smoking (and nicotine products) at least 4 weeks before surgery, ideally longer: smoking raises the risk of wound breakdown, flap failure and infection.", source: "CPOC; BAPRAS" + (o.cosmetic ? ". Many surgeons will not perform elective cosmetic surgery on active smokers." : "") });
    if (bmi !== null && bmi >= 40) items.push({ priority: 1, text: `BMI ${bmi}: high anaesthetic and wound risk; anaesthetic pre-assessment and weight optimisation before planned surgery.`, source: "NICE NG45; CPOC" });
    else if (bmi !== null && bmi >= 30) items.push({ priority: 2, text: `BMI ${bmi}: higher risk of wound complications and blood clots; discuss weight optimisation.`, source: "CPOC" });
    if (a1c !== null && a1c > 69) items.push({ priority: 1, text: `HbA1c ${a1c} mmol/mol (over 69): optimise diabetes before planned surgery, with the diabetes team.`, source: "CPOC diabetes guideline (2021)" });
    else if (o.diabetes && a1c === null) items.push({ priority: 2, text: "Diabetes: check HbA1c within the last 3 months before listing for surgery.", source: "CPOC diabetes guideline (2021)" });
    if (hb !== null && hb < 130) items.push({ priority: 1, text: `Haemoglobin ${hb} g/L (under 130): investigate and treat anaemia before major surgery (for example check iron).`, source: "CPOC anaemia guidance; NICE NG24" });
    if (asa !== null && asa >= 3) items.push({ priority: 1, text: `ASA grade ${asa}: anaesthetic pre-assessment clinic review before surgery.`, source: "NICE NG45" });
    if (o.anticoag) items.push({ priority: 1, text: "On an anticoagulant: a clinician-led plan for stopping and restarting (and any bridging) is needed.", source: "Local perioperative protocol" });
    items.push({ priority: 2, text: "Complete the national VTE (blood clot) risk assessment on admission and act on it.", source: "NICE NG89" });
    if (o.cosmetic) items.push({ priority: 2, text: "Cosmetic procedure: two-stage consent with a cooling-off period of at least two weeks before surgery.", source: "RCS Professional Standards for Cosmetic Surgery" });
    return items;
  }

  /* ---------------- expectations and wellbeing (cosmetic) ---------------- */
  const WELLBEING = [["preoccupied", "Thinks about the appearance concern for more than an hour a day"], ["distress", "The concern causes a lot of distress or stops them doing things (work, socialising)"],
    ["prior", "Has had previous procedures for the same concern and was unhappy with the results"], ["solveLife", "Expects surgery to solve problems in relationships, work or life in general"],
    ["others", "Others (family, friends) do not see the problem they describe"], ["checking", "Spends a lot of time checking mirrors, hiding the area or seeking reassurance"]];
  function wellbeing(o) {
    const found = WELLBEING.filter(([id]) => o[id]);
    if (found.length >= 2 || o.distress) return { colour: "amber", found, text: `${found.length} sign(s) that the appearance concern may be part of body dysmorphic disorder or distress. Before going ahead, the clinician should use a validated screening tool and consider a psychological assessment; surgery rarely helps body dysmorphic disorder.` };
    if (found.length === 1) return { colour: "amber", found, text: "One sign noted: explore expectations carefully and agree realistic goals." };
    return { colour: "green", found, text: "No warning signs noted. Continue shared decision-making: explain risks, realistic results and recovery." };
  }

  /* ---------------- wound check (patient) ---------------- */
  const SEPSIS = [["confused", "Confused, slurred speech or very drowsy"], ["breathless", "Very fast breathing or very breathless"], ["mottled", "Skin mottled, very pale or blue (or a rash that does not fade when pressed)"], ["noUrine", "Not passed urine all day"]];
  const WOUND = [["redness", "Redness spreading around the wound"], ["hot", "Wound hot, swollen or more painful"], ["pus", "Pus or cloudy fluid coming out"], ["opening", "Wound edges opening"], ["smell", "Bad smell from the wound"], ["fever", "Temperature of 38°C or more, or shivering"]];
  function woundCheck(o) {
    const sepsis = SEPSIS.filter(([id]) => o[id]), wound = WOUND.filter(([id]) => o[id]);
    if (sepsis.length) return { colour: "red", emergency: true, text: "Call 999 or go to A&E now: these can be signs of sepsis, a serious reaction to infection." };
    if (wound.length) return { colour: "amber", emergency: false, text: `${wound.length} sign(s) of possible wound infection: contact your surgical team, GP or NHS 111 today. Do not wait for your next appointment.` };
    return { colour: "green", emergency: false, text: "No warning signs today. Keep the wound clean and dry as advised, and check it daily." };
  }

  /* ---------------- free flap observations (clinician) ---------------- */
  /** o: {colour: pink|pale|blue|mottled, refill (seconds), temp: warm|cool, turgor: normal|flat|tense, doppler: present|weaker|absent, bleed: bright|dark|none} */
  function flapCheck(o) {
    const art = [], ven = [];
    const r = num(o.refill);
    if (o.colour === "pale") art.push("pale colour"); if (o.colour === "blue") ven.push("blue or purple colour"); if (o.colour === "mottled") ven.push("mottled colour");
    if (r !== null && r > 3) art.push(`slow capillary refill (${r} s)`); if (r !== null && r < 1) ven.push(`very brisk capillary refill (${r} s)`);
    if (o.temp === "cool") art.push("cool to touch");
    if (o.turgor === "flat") art.push("soft or flat"); if (o.turgor === "tense") ven.push("tense or swollen");
    if (o.doppler === "absent") art.push("Doppler signal absent"); if (o.doppler === "weaker") art.push("Doppler signal weaker");
    if (o.bleed === "none") art.push("no bleeding on pinprick"); if (o.bleed === "dark") ven.push("dark blood on pinprick");
    if (!art.length && !ven.length) return { colour: "green", text: "Flap observations normal. Continue observations as per the local protocol (often hourly at first).", art, ven };
    const kind = art.length && ven.length ? "mixed signs" : art.length ? "signs of poor arterial inflow" : "signs of venous congestion";
    return { colour: "red", text: `Flap compromise: ${kind} (${art.concat(ven).join(", ")}). Inform the operating surgeon NOW; early return to theatre saves flaps.`, art, ven };
  }

  /* ---------------- Ottawa rules ---------------- */
  /** ankle: {malleolarPain, postLat, postMed, cannotBear}; foot: {midfootPain, base5th, navicular, cannotBear} */
  function ottawaAnkle(o) {
    const ankle = !!o.malleolarPain && (!!o.postLat || !!o.postMed || !!o.cannotBear);
    const foot = !!o.midfootPain && (!!o.base5th || !!o.navicular || !!o.cannotBear);
    return { ankle, foot, text: `Ankle X-ray ${ankle ? "needed" : "not needed by the rule"}; foot X-ray ${foot ? "needed" : "not needed by the rule"}.`,
      colour: ankle || foot ? "amber" : "green" };
  }
  /** knee: {age55, patella, fibula, cannotFlex90, cannotBear} */
  function ottawaKnee(o) {
    const xray = !!(o.age55 || o.patella || o.fibula || o.cannotFlex90 || o.cannotBear);
    return { xray, colour: xray ? "amber" : "green", text: xray ? "Knee X-ray needed by the Ottawa knee rule." : "Knee X-ray not needed by the Ottawa knee rule." };
  }

  /* ---------------- Nottingham Hip Fracture Score ---------------- */
  /** o: {age, male, hbLow (admission Hb 100 g/L or less), amtsLow (AMTS 6 or less of 10), institution, comorb (2 or more), malignancy (in last 20 years)} */
  function nhfs(o) {
    const age = num(o.age);
    const agePts = age === null ? 0 : age >= 86 ? 4 : age >= 66 ? 3 : 0;
    const items = [["Age", agePts], ["Male sex", o.male ? 1 : 0], ["Admission haemoglobin 100 g/L or less", o.hbLow ? 1 : 0], ["Mental test score 6 or less (of 10)", o.amtsLow ? 1 : 0],
      ["Living in a care home or institution", o.institution ? 1 : 0], ["Two or more other illnesses", o.comorb ? 1 : 0], ["Cancer in the last 20 years", o.malignancy ? 1 : 0]];
    const score = items.reduce((s, [, v]) => s + v, 0);
    const high = score >= 5;
    return { score, items: items.filter(([, v]) => v), high, colour: high ? "red" : "amber", missingAge: age === null,
      text: `Nottingham Hip Fracture Score ${score} of 10: ${high ? "higher" : "lower"} risk of death within 30 days (5 or more is the usual higher-risk cut-off). Use it to plan care and talk with the family, never to deny surgery.` };
  }
  const HIP_PLAN = [
    { priority: 1, text: "Surgery on the day of, or the day after, admission.", source: "NICE CG124" },
    { priority: 1, text: "Orthogeriatric assessment and shared care from admission.", source: "NICE CG124" },
    { priority: 1, text: "Effective pain relief, including a nerve block where suitable.", source: "NICE CG124" },
    { priority: 2, text: "Get out of bed and start physiotherapy on the day after surgery.", source: "NICE CG124" },
    { priority: 2, text: "Falls assessment and bone health (osteoporosis) assessment and treatment.", source: "NICE CG124; NICE CG161" },
  ];

  /* ---------------- spine pathway ---------------- */
  const CAUDA = [["saddle", "Numbness around the bottom, genitals or inner thighs (saddle area)"], ["bladder", "New problems passing urine or controlling the bladder"],
    ["bowel", "New loss of bowel control"], ["bilateral", "Sciatica (leg pain) in both legs"], ["weakness", "Leg weakness that is getting worse"]];
  function spinePathway(o, pAbnormal, pSlip) {
    const red = CAUDA.filter(([id]) => o[id]);
    if (red.length) return { colour: "red", emergency: true, items: [{ priority: 1, text: "Possible cauda equina syndrome: emergency same-day assessment and MRI (go to A&E now).", source: "NICE NG59; GIRFT cauda equina pathway" }] };
    const items = [{ priority: 2, text: "Self-management advice, staying active, and a group exercise or physiotherapy programme.", source: "NICE NG59" }];
    if (pAbnormal !== null && pAbnormal >= 0.5) {
      if (pSlip !== null && pSlip >= 0.5) items.push({ priority: 2, text: "Pattern suggests spondylolisthesis (a vertebra slipped forward): physiotherapy first; specialist spinal review if symptoms persist, nerve symptoms develop or the slip is high grade.", source: "NICE NG59; PlastOrthoSentinel spine model (teaching)" });
      else items.push({ priority: 2, text: "Pattern suggests a disc problem (hernia): physiotherapy and pain relief first; consider referral for spinal decompression if sciatica persists despite non-surgical care.", source: "NICE NG59; PlastOrthoSentinel spine model (teaching)" });
    } else if (pAbnormal !== null) items.push({ priority: 3, text: "Spine measurements look typical: continue non-surgical care and review if symptoms change.", source: "PlastOrthoSentinel spine model (teaching)" });
    return { colour: "amber", emergency: false, items };
  }

  /* ---------------- rehabilitation diary ---------------- */
  const REHAB_RED = [["calf", "Calf pain, swelling or redness in one leg"], ["chest", "Sudden breathlessness or chest pain"]];
  const REHAB_AMBER = [["hipPain", "Sudden severe hip pain, leg looks shorter or turned out, or cannot walk (after hip replacement)"], ["woundInfection", "Wound red, hot, leaking or smelly, or a fever"], ["numb", "New numbness or tingling in the leg or foot"]];
  function rehabCheck(o, pains) {
    const red = REHAB_RED.filter(([id]) => o[id]), amber = REHAB_AMBER.filter(([id]) => o[id]);
    if (red.length) return { colour: "red", emergency: true, text: o.chest ? "Call 999: sudden breathlessness or chest pain after surgery can be a blood clot in the lungs." : "Call 111 or your surgical team now, or go to A&E: calf pain or swelling after surgery can be a blood clot (DVT)." };
    if (amber.length) return { colour: "amber", emergency: false, text: "Contact your surgical team or NHS 111 today: " + amber.map(([, t]) => t.toLowerCase()).join("; ") + "." };
    return { colour: "green", emergency: false, text: "No warning signs today. Keep doing your exercises as your physiotherapist showed you." };
  }

  const Rules = { preop, WELLBEING, wellbeing, SEPSIS, WOUND, woundCheck, flapCheck, ottawaAnkle, ottawaKnee, nhfs, HIP_PLAN, CAUDA, spinePathway, REHAB_RED, REHAB_AMBER, rehabCheck };
  global.PlastOrthoRules = Rules;
  if (typeof module !== "undefined") module.exports = Rules;
})(typeof window !== "undefined" ? window : globalThis);
