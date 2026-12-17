/* app.js - PlastOrthoSentinel screens (plastic and orthopaedic surgery in one app).
 * Each tool is labelled Plastic, Ortho or Both. Clinical logic lives in rules.js (tested in Node);
 * the spine models come from weights.js. The app never chooses an operation, an implant or a dose:
 * the Surgeon sign-off tool records the surgeon's own plan, and reports cannot be exported until it is confirmed. */
(function () {
  "use strict";
  const C = window.Core, R = window.PlastOrthoRules, h = C.h, esc = C.esc;
  const State = (window.State = {});
  const F = {};

  const card = (panel, title, intro, tag) => { const c = h("div", { class: "card" }, h("h2", {}, title, tag ? h("span", { class: "pill", style: "margin-left:8px;vertical-align:middle" }, tag) : null), intro ? h("p", { class: "hint" }, intro) : null); panel.append(c); return c; };
  const runBtn = (c, id, label, fn, extra) => { c.append(h("div", { class: "row" }, h("button", { class: "btn3d", type: "button", id, onclick: fn }, label), extra || null)); if (c._out) { c.append(c._out); c._out = null; } };
  const out = (c, id) => { const o = h("div", { id }); c._out = o; return o; }; // placed under the button by runBtn
  const isClin = () => C.view === "clinician";
  const emergency = (o, text) => o.append(h("div", { class: "emergency", role: "alert" }, "📞 " + text));

  /* ---------- 1. Pre-op optimisation (Both) ---------- */
  function preop(panel) {
    const c = card(panel, "Pre-op optimisation", "Builds the pre-operative optimisation plan from CPOC, NICE NG45 and NG89 guidance. No drug dosing: the clinician decides.", "Both");
    F.preop = C.fields(c, [{ id: "procedure", label: "Planned procedure", type: "text", value: "", placeholder: "for example breast reduction, total knee replacement" },
      { id: "cosmetic", label: "Cosmetic (elective aesthetic) procedure", type: "check" }, { id: "smoker", label: "Smokes or uses nicotine", type: "check" },
      { id: "bmi", label: "BMI", value: "" }, { id: "diabetes", label: "Diabetes", type: "check" }, { id: "hba1c", label: "HbA1c", unit: "mmol/mol", value: "" },
      { id: "hb", label: "Haemoglobin", unit: "g/L", value: "" }, { id: "asa", label: "ASA grade", type: "select", numeric: true, value: "", options: [["", "Not yet assessed"], [1, "ASA 1"], [2, "ASA 2"], [3, "ASA 3"], [4, "ASA 4"]] },
      { id: "anticoag", label: "Takes an anticoagulant", type: "check" }]);
    const o = out(c, "preopOut");
    runBtn(c, "preopRun", "Build the optimisation plan", () => {
      o.innerHTML = "";
      const x = F.preop.read();
      C.plausible(x, { bmi: [12, 80, "BMI"], hba1c: [20, 200, "HbA1c"], hb: [50, 200, "Haemoglobin"] });
      C.trace("Perceive", "Read smoking, BMI, diabetes, haemoglobin, ASA grade and anticoagulant use.");
      const items = R.preop(x);
      C.planList(o, "Pre-operative optimisation" + (x.procedure ? ": " + x.procedure : ""), items);
      State.procedure = x.procedure;
      C.record("Pre-op optimisation", x, `${items.length} items`);
    });
  }

  /* ---------- 2. Expectations and wellbeing (Plastic) ---------- */
  function wellbeing(panel) {
    const c = card(panel, "Expectations and wellbeing", isClin()
      ? "Prompts that suggest a validated body dysmorphic disorder (BDD) screening tool and psychological assessment before cosmetic surgery. The prompts are not a diagnostic tool."
      : "Cosmetic surgery is a big decision. This page helps you think it through before your consultation.", "Plastic");
    c.append(h("div", { class: "result", html: `<b>Good to know:</b><ul>
      <li>Any picture or computer simulation of your result is an <b>approximation, not a promise</b>. Healing, skin and tissue differ from person to person.</li>
      <li>You should have <b>at least two weeks</b> to think between your consultation and agreeing to surgery (Royal College of Surgeons).</li>
      <li>Ask your surgeon: How many of these operations have you done? What are the risks and how often do they happen? What does recovery involve? What if I am unhappy with the result?</li></ul>` }));
    const ME = { preoccupied: "I think about this part of my appearance for more than an hour a day", distress: "It causes me a lot of distress or stops me doing things (work, seeing people)",
      prior: "I have had procedures for the same concern before and was unhappy with the results", solveLife: "I expect surgery to solve problems in my relationships, work or life",
      others: "Family and friends do not see the problem I see", checking: "I spend a lot of time checking mirrors, hiding the area or asking others for reassurance" };
    F.well = C.fields(c, R.WELLBEING.map(([id, t]) => ({ id, label: isClin() ? t : ME[id], type: "check" })), "stack");
    const o = out(c, "wellOut");
    runBtn(c, "wellRun", isClin() ? "Check for warning signs" : "What do my answers mean?", () => {
      o.innerHTML = "";
      const x = F.well.read(), r = R.wellbeing(x);
      if (isClin()) C.result(o, r.colour, esc(r.text));
      else C.result(o, r.colour, r.colour === "green" ? "Thank you. Take these questions to your consultation." : "Some of your answers suggest the concern is causing you real distress. Please talk about this openly with your surgeon or GP before deciding: support for how you feel about your appearance can help, and surgery is not always the answer.");
      C.trace("Check", `Wellbeing prompts: ${r.found.length} sign(s).`, r.colour === "green" ? "check" : "alert");
      C.record("Expectations and wellbeing", { signs: r.found.length }, r.text);
      C.addReport("Expectations and wellbeing", `<p>${esc(r.text)}</p>`);
    });
  }

  /* ---------- 3. Wound check (Both) ---------- */
  function wound(panel) {
    const c = card(panel, "Wound check", "Check your wound every day. Tick anything you notice. Signs of sepsis always come first. (Photos are not used, to protect your privacy.)", "Both");
    c.append(h("h3", {}, "Do you have any of these?"));
    F.sepsis = C.fields(c, R.SEPSIS.map(([id, t]) => ({ id, label: t, type: "check" })), "stack");
    c.append(h("h3", {}, "Your wound"));
    F.wound = C.fields(c, R.WOUND.map(([id, t]) => ({ id, label: t, type: "check" })), "stack");
    const o = out(c, "woundOut");
    runBtn(c, "woundRun", "Check my wound", () => {
      o.innerHTML = "";
      const x = Object.assign(F.sepsis.read(), F.wound.read()), r = R.woundCheck(x);
      if (r.emergency) emergency(o, r.text); else C.result(o, r.colour, esc(r.text));
      C.trace("Check", r.emergency ? "Possible sepsis: 999 advice." : `Wound check: ${r.colour}.`, r.colour === "green" ? "check" : "alert");
      C.record("Wound check", x, r.text); C.addReport("Wound check", `<p>${esc(r.text)}</p>`);
    });
  }

  /* ---------- 4. Flap monitoring (Plastic, clinician) ---------- */
  function flap(panel) {
    const c = card(panel, "Free flap monitoring", "Timed observations after free tissue transfer. Any sign of poor inflow or venous congestion produces an 'inform the surgeon now' alert. Observations stay in this browser tab.", "Plastic");
    F.flap = C.fields(c, [{ id: "time", label: "Time", type: "text", value: new Date().toTimeString().slice(0, 5) },
      { id: "colour", label: "Colour", type: "select", value: "pink", options: [["pink", "Pink (normal)"], ["pale", "Pale or white"], ["blue", "Blue or purple"], ["mottled", "Mottled"]] },
      { id: "refill", label: "Capillary refill", unit: "seconds", value: 2 },
      { id: "temp", label: "Temperature to touch", type: "select", value: "warm", options: [["warm", "Warm"], ["cool", "Cool"]] },
      { id: "turgor", label: "Turgor (firmness)", type: "select", value: "normal", options: [["normal", "Normal, soft but full"], ["flat", "Soft or flat"], ["tense", "Tense or swollen"]] },
      { id: "doppler", label: "Doppler signal", type: "select", value: "present", options: [["present", "Present, as before"], ["weaker", "Weaker"], ["absent", "Absent"]] },
      { id: "bleed", label: "Pinprick bleeding (if done)", type: "select", value: "", options: [["", "Not done"], ["bright", "Bright red, after 1-3 s"], ["dark", "Dark, fast"], ["none", "None"]] }]);
    State.flapLog = State.flapLog || [];
    const o = out(c, "flapOut");
    runBtn(c, "flapRun", "Record observation", () => {
      o.innerHTML = "";
      const x = F.flap.read(), r = R.flapCheck(x);
      State.flapLog.push(Object.assign({ status: r.colour }, x));
      if (r.colour === "red") o.append(h("div", { class: "emergency", role: "alert" }, "🚨 " + r.text)); else C.result(o, "green", esc(r.text));
      const log = State.flapLog;
      o.append(h("table", { class: "data", html: "<tr><th>Time</th><th>Colour</th><th>Refill (s)</th><th>Temp</th><th>Turgor</th><th>Doppler</th><th>Status</th></tr>" + log.map((l) =>
        `<tr><td>${esc(l.time)}</td><td>${esc(l.colour)}</td><td>${l.refill ?? ""}</td><td>${esc(l.temp)}</td><td>${esc(l.turgor)}</td><td>${esc(l.doppler)}</td><td><span class="pill ${l.status}">${l.status === "red" ? "ALERT" : "ok"}</span></td></tr>`).join("") }));
      if (log.length >= 2) o.append(h("div", { class: "chartbox", html: window.Charts.lines("Capillary refill over time (seconds)", log.map((l) => l.time), { "Refill (s)": log.map((l) => l.refill) }, [{ value: 3, label: "3 s", colour: "#C0392B" }, { value: 1, label: "1 s", colour: "#6C3483" }], "seconds") }));
      C.trace("Act", `Flap observation at ${x.time}: ${r.colour === "red" ? "compromise signs" : "normal"}.`, r.colour === "red" ? "alert" : "check");
      C.record("Flap observation", x, r.text); C.addReport("Free flap observations", o.querySelector("table").outerHTML);
    });
  }

  /* ---------- 5. Injury X-ray rules (Ortho) ---------- */
  function ottawa(panel) {
    const c = card(panel, "Injury X-ray rules (Ottawa)", "The Ottawa ankle, foot and knee rules show whether an X-ray is needed after an injury. Validated in adults; use with caution in children.", "Ortho");
    c.append(h("h3", {}, "Ankle and foot"));
    F.ankle = C.fields(c, [{ id: "malleolarPain", label: "Pain in the ankle (malleolar) area", type: "check" }, { id: "postLat", label: "Bone tenderness at the back edge or tip of the outer ankle bone (lower 6 cm)", type: "check" },
      { id: "postMed", label: "Bone tenderness at the back edge or tip of the inner ankle bone (lower 6 cm)", type: "check" }, { id: "midfootPain", label: "Pain in the midfoot area", type: "check" },
      { id: "base5th", label: "Bone tenderness at the base of the fifth metatarsal", type: "check" }, { id: "navicular", label: "Bone tenderness at the navicular bone", type: "check" },
      { id: "cannotBear", label: "Unable to take 4 steps both straight after the injury and when examined", type: "check" }], "stack");
    c.append(h("h3", {}, "Knee"));
    F.knee = C.fields(c, [{ id: "age55", label: "Aged 55 or over", type: "check" }, { id: "patella", label: "Tenderness of the kneecap only (no other bone tenderness)", type: "check" },
      { id: "fibula", label: "Tenderness at the head of the fibula", type: "check" }, { id: "cannotFlex90", label: "Cannot bend the knee to 90 degrees", type: "check" },
      { id: "cannotBear", label: "Unable to take 4 steps both straight after the injury and when examined", type: "check" }], "stack");
    const o = out(c, "ottOut");
    runBtn(c, "ottRun", "Apply the rules", () => {
      o.innerHTML = "";
      const a = R.ottawaAnkle(F.ankle.read()), k = R.ottawaKnee(F.knee.read());
      C.result(o, a.colour, `<b>Ankle and foot:</b> ${esc(a.text)}`);
      C.result(o, k.colour, `<b>Knee:</b> ${esc(k.text)}`);
      C.result(o, "", "If an X-ray is not needed, give advice on rest, ice, compression and elevation, and safety-net: return if unable to walk or pain is not improving in 5-7 days.");
      C.trace("Act", `Ottawa: ${a.text} ${k.text}`); C.trace("Explain", "Ottawa rules (Stiell et al.) are highly sensitive, so a 'not needed' result safely avoids unneeded X-rays.");
      C.record("Ottawa rules", {}, a.text + " " + k.text); C.addReport("Injury X-ray rules", `<p>${esc(a.text)} ${esc(k.text)}</p>`);
    });
  }

  /* ---------- 6. Hip fracture score (Ortho) ---------- */
  function hip(panel) {
    const c = card(panel, "Hip fracture score", "The Nottingham Hip Fracture Score estimates the risk of death within 30 days of a hip fracture, to plan care and talk with families. It is never a reason to deny surgery.", "Ortho");
    F.hip = C.fields(c, [{ id: "age", label: "Age", unit: "years", value: "" }, { id: "male", label: "Male", type: "check" },
      { id: "hbLow", label: "Admission haemoglobin 100 g/L or less", type: "check" }, { id: "amtsLow", label: "Abbreviated mental test score 6 or less (of 10)", type: "check" },
      { id: "institution", label: "Lives in a care home or institution", type: "check" }, { id: "comorb", label: "Two or more other long-term illnesses", type: "check" },
      { id: "malignancy", label: "Cancer in the last 20 years", type: "check" }]);
    const o = out(c, "hipOut");
    runBtn(c, "hipRun", "Work out the score", () => {
      o.innerHTML = "";
      const x = F.hip.read();
      C.plausible(x, { age: [40, 110, "Age"] });
      const r = R.nhfs(x);
      C.result(o, r.colour, `<b>NHFS ${r.score}</b>${r.items.length ? " (" + r.items.map(([t, v]) => `${esc(t)} +${v}`).join(", ") + ")" : ""}.<br>${esc(r.text)}${r.missingAge ? '<p class="hint"><b>Uncertain:</b> age not entered (up to 4 points missing).</p>' : ""}`);
      C.trace("Act", `NHFS ${r.score} (${r.high ? "higher" : "lower"} risk).`);
      C.planList(o, "Hip fracture care plan (NICE CG124)", R.HIP_PLAN.map((p) => Object.assign({}, p)));
      C.record("Nottingham Hip Fracture Score", x, String(r.score)); C.addReport("Hip fracture score", `<p>NHFS <b>${r.score}</b>. ${esc(r.text)}</p>`);
    });
  }

  /* ---------- 7. Spine pathway (Ortho) ---------- */
  function spine(panel) {
    const c = card(panel, "Spine pathway (AI model)", "Red flags for cauda equina syndrome come first. Then two teaching models, learned from 310 people, read six measurements from a side-view spine X-ray, and the result is matched to the NICE NG59 pathway.", "Ortho");
    c.append(h("h3", {}, "Red flags (cauda equina syndrome)"));
    F.cauda = C.fields(c, R.CAUDA.map(([id, t]) => ({ id, label: t, type: "check" })), "stack");
    c.append(h("h3", {}, "X-ray measurements"));
    const m = C.model("spine_abnormal");
    const SPINE = { pelvic_incidence: ["Pelvic incidence", "degrees"], pelvic_tilt: ["Pelvic tilt", "degrees"], lumbar_lordosis_angle: ["Lumbar lordosis angle", "degrees"],
      sacral_slope: ["Sacral slope", "degrees"], pelvic_radius: ["Pelvic radius", "mm"], degree_spondylolisthesis: ["Grade of slip (spondylolisthesis)", "%"] };
    F.spine = C.fields(c, m.features.map((f) => ({ id: f.id, label: SPINE[f.id][0], unit: SPINE[f.id][1], value: "" })));
    const o = out(c, "spineOut");
    runBtn(c, "spineRun", "Check and match the pathway", () => {
      o.innerHTML = "";
      const red = F.cauda.read(), x = F.spine.read();
      C.trace("Plan", "Check cauda equina red flags first; only then use the spine models.");
      let pA = null, pS = null;
      const has = Object.values(x).some((v) => v !== null);
      const r0 = R.spinePathway(red, null, null);
      if (r0.emergency) { emergency(o, r0.items[0].text); C.trace("Check", "Cauda equina red flag: emergency advice; models not used.", "alert"); C.record("Spine pathway", red, "emergency"); return; }
      if (has) {
        C.plausible(x, { pelvic_incidence: [20, 130, "Pelvic incidence"], pelvic_tilt: [-10, 55, "Pelvic tilt"], lumbar_lordosis_angle: [10, 130, "Lumbar lordosis"], sacral_slope: [10, 125, "Sacral slope"], pelvic_radius: [70, 165, "Pelvic radius"], degree_spondylolisthesis: [-15, 420, "Slip grade"] });
        pA = C.showModel(o, "spine_abnormal", x).r.probability;
        if (pA >= 0.5) pS = C.showModel(o, "spine_type", x, { colour: () => "" }).r.probability;
      }
      const r = R.spinePathway(red, pA, pS);
      C.planList(o, "Spine care pathway", r.items);
      C.record("Spine pathway", x, pA === null ? "no model" : `abnormal ${C.pct(pA)}`);
    }, h("button", { class: "btn3d light", type: "button", id: "spineEx", onclick: () => {
      const row = m.cases.rows.find((r) => r[r.length - 1] === 1 && r[5] > 40) || m.cases.rows[0];
      const v = {}; m.cases.columns.slice(0, -1).forEach((k, i) => (v[k] = row[i])); F.spine.set(v);
    } }, "Load an example X-ray"));
  }

  /* ---------- 8. Rehabilitation tracker (Both) ---------- */
  function rehab(panel) {
    const c = card(panel, "Rehabilitation tracker", "Record pain and walking each day after your operation. The app watches the trend and the warning signs.", "Both");
    F.rehab = C.fields(c, [{ id: "pain", label: "Pain score each day (0 = none, 10 = worst), separated by commas", type: "text", value: C.store.get("pain", ""), placeholder: "7, 6, 6, 5, 4" },
      { id: "steps", label: "Steps or minutes walked each day, separated by commas", type: "text", value: C.store.get("steps", ""), placeholder: "300, 600, 900, 1200" },
      { id: "save", label: "Save my diary on this device", type: "check" }]);
    c.append(h("h3", {}, "Any of these today?"));
    F.rehabFlags = C.fields(c, R.REHAB_RED.concat(R.REHAB_AMBER).map(([id, t]) => ({ id, label: t, type: "check" })), "stack");
    const o = out(c, "rehabOut");
    runBtn(c, "rehabRun", "Check my recovery", () => {
      o.innerHTML = "";
      const x = F.rehab.read(), fl = F.rehabFlags.read();
      if (x.save) { C.store.set("pain", x.pain); C.store.set("steps", x.steps); } else { C.store.set("pain", ""); C.store.set("steps", ""); }
      const pain = x.pain.split(/[\s,;]+/).map(C.num).filter((v) => v !== null && v >= 0 && v <= 10);
      const steps = x.steps.split(/[\s,;]+/).map(C.num).filter((v) => v !== null && v >= 0);
      const r = R.rehabCheck(fl, pain);
      if (r.emergency) emergency(o, r.text); else C.result(o, r.colour, esc(r.text));
      const tp = C.trend(pain, 2), ts = C.trend(steps, 0);
      if (pain.length >= 3) {
        o.append(h("div", { class: "chartbox", html: window.Charts.lines("Pain score", pain.map((_, i) => "Day " + (i + 1)), { Pain: pain }, [], "0-10") }));
        if (tp.flagged && tp.direction === "rising") C.result(o, "amber", `<b>Pain is rising</b> (up about ${tp.change.toFixed(1)} points). After an operation pain should slowly settle: contact your surgical team or physiotherapist.`);
        else C.result(o, "green", `Pain trend: ${tp.direction}.`);
      }
      if (steps.length >= 3) {
        o.append(h("div", { class: "chartbox", html: window.Charts.bars("Walking", steps.map((_, i) => "Day " + (i + 1)), { Walking: steps }, "steps or minutes") }));
        if (ts.direction === "falling" && ts.flagged) C.result(o, "amber", "<b>Walking is going down</b> rather than up: let your physiotherapist know.");
      }
      C.trace("Act", `Rehab diary: pain ${tp.direction}, walking ${ts.direction}.`);
      C.record("Rehabilitation tracker", { days: pain.length }, r.text); C.addReport("Rehabilitation tracker", `<p>${esc(r.text)} Pain trend: ${tp.direction}.</p>`);
    });
  }

  /* ---------- 9. Surgeon plan sign-off (Both, clinician) ---------- */
  function signoff(panel) {
    const c = card(panel, "Surgeon plan sign-off", "The surgeon records their own plan next to the tool results. PlastOrthoSentinel never suggests an operation or implant. Once a plan is started here, reports cannot be exported until the surgeon confirms it.", "Both");
    F.sign = C.fields(c, [{ id: "procedure", label: "Planned procedure", type: "text", value: State.procedure || "" }, { id: "plan", label: "Surgeon's plan (approach, implant or flap choice, timing)", type: "textarea", value: "" },
      { id: "risks", label: "Main risks discussed with the patient", type: "textarea", value: "" }, { id: "surgeon", label: "Surgeon name", type: "text", value: "" },
      { id: "confirm", label: "I confirm this plan is my own clinical decision and that AI outputs were advisory only", type: "check" }]);
    C.signoff = C.signoff || { ok: true };
    const o = out(c, "signOut");
    runBtn(c, "signRun", "Sign off the plan", () => {
      o.innerHTML = "";
      const x = F.sign.read();
      if (!x.plan || !x.surgeon || !x.confirm) { C.signoff = { ok: false }; C.result(o, "amber", "Sign-off is incomplete: enter the plan, your name and tick the confirmation. Report export is paused until then."); C.trace("Check", "Sign-off incomplete: export paused.", "alert"); return; }
      C.signoff = { ok: true };
      C.result(o, "green", `<b>Plan signed off by ${esc(x.surgeon)}</b> at ${new Date().toLocaleString("en-GB")}.`);
      C.record("Surgeon sign-off", { procedure: x.procedure }, "signed off", { decision: "Signed off", reason: x.surgeon });
      C.addReport("Surgeon plan", `<p><b>Procedure:</b> ${esc(x.procedure)}</p><p><b>Plan:</b> ${esc(x.plan)}</p><p><b>Risks discussed:</b> ${esc(x.risks)}</p><p><b>Signed off by:</b> ${esc(x.surgeon)}</p>`);
      C.trace("Check", `Surgeon sign-off recorded (${x.surgeon}).`, "check");
    });
    c.querySelectorAll("input,textarea").forEach((el) => el.addEventListener("input", () => { C.signoff = { ok: false }; }, { once: true }));
  }

  const analytics = (panel) => C.analytics(panel);
  const governance = (panel) => C.governance(panel);
  const roi = (panel) => C.roi(panel, {
    intro: "Estimate the value of PlastOrthoSentinel in a surgical service. Change any figure to match your service.",
    fields: [{ id: "setup", label: "Set-up and training cost (£)", value: 15000 }, { id: "running", label: "Running cost per year (£)", value: 6000 },
      { id: "xrays", label: "Unneeded ankle and knee X-rays avoided per year", value: 400 }, { id: "xrayCost", label: "Cost of one X-ray and its time (£)", value: 45 },
      { id: "flaps", label: "Flaps saved by earlier detection per year", value: 2 }, { id: "flapCost", label: "Cost of one failed flap (£)", value: 15000 },
      { id: "readmit", label: "Wound-infection readmissions avoided per year", value: 8 }, { id: "readmitCost", label: "Cost of one readmission (£)", value: 3500 }],
    compute: (v) => C.roiModel(v.setup, v.running, v.xrays * v.xrayCost + v.flaps * v.flapCost + v.readmit * v.readmitCost),
    note: "Benefits are avoided X-rays (Ottawa rules), flaps saved by earlier detection of compromise, and avoided readmissions. Year 1 assumes 60% adoption. Illustrative figures: replace with local data.",
  });

  const CLIN = ["clinician"], BOTH = ["clinician", "patient"];
  const modules = [
    { id: "preop", icon: "🩺", label: "Pre-op optimisation", desc: "Both: CPOC and NICE checks", render: preop, views: CLIN, color: "#1F618D" },
    { id: "wellbeing", icon: "🪞", label: "Expectations and wellbeing", desc: "Plastic: BDD prompts, cooling-off", render: wellbeing, views: BOTH, color: "#884EA0" },
    { id: "wound", icon: "🩹", label: "Wound check", desc: "Both: infection and sepsis signs", render: wound, views: BOTH, color: "#B03A2E" },
    { id: "flap", icon: "🌡️", label: "Free flap monitoring", desc: "Plastic: timed observations", render: flap, views: CLIN, color: "#A04000" },
    { id: "ottawa", icon: "🦵", label: "Injury X-ray rules", desc: "Ortho: Ottawa ankle and knee", render: ottawa, views: CLIN, color: "#1B6F7A" },
    { id: "hip", icon: "🦴", label: "Hip fracture score", desc: "Ortho: NHFS and NICE CG124", render: hip, views: CLIN, color: "#2E4053" },
    { id: "spine", icon: "🧬", label: "Spine pathway", desc: "Ortho: AI model, NICE NG59", render: spine, views: CLIN, color: "#5B2C6F" },
    { id: "rehab", icon: "🚶", label: "Rehabilitation tracker", desc: "Both: pain and walking trend", render: rehab, views: BOTH, color: "#117A65" },
    { id: "signoff", icon: "✍️", label: "Surgeon sign-off", desc: "The surgeon's own plan", render: signoff, views: CLIN, color: "#0E6655" },
    { id: "analytics", icon: "📊", label: "AI analytics", desc: "Explore the open spine data", render: analytics, views: CLIN, color: "#4A235A" },
    { id: "governance", icon: "🛡️", label: "Trust and governance", desc: "Model cards, audit, privacy", render: governance, views: BOTH, color: "#34495E" },
    { id: "roi", icon: "💷", label: "ROI calculator", desc: "Costs and benefits", render: roi, views: CLIN, color: "#7D6608" },
  ];

  const click = (id) => setTimeout(() => { const b = document.getElementById(id); if (b) b.click(); }, 150);
  const tour = [
    { view: "clinician", module: "preop", title: "Welcome to PlastOrthoSentinel", text: "An AI agent for plastic and orthopaedic surgery. Each tool is labelled Plastic, Ortho or Both. The surgeon always makes the plan." },
    { module: "preop", title: "Lucy, 34: breast reduction, smoker", text: "The optimisation plan puts stopping smoking at least 4 weeks before surgery first, and adds the cooling-off period for cosmetic procedures.",
      action: () => { F.preop.set({ procedure: "Breast reduction", cosmetic: true, smoker: true, bmi: 31, hb: 124 }); click("preopRun"); } },
    { module: "wellbeing", title: "Expectations and wellbeing", text: "Simulations are approximations, not promises. Prompts suggest a validated body dysmorphic disorder screen when warning signs appear.",
      action: () => { F.well.set({ preoccupied: true, distress: true }); click("wellRun"); } },
    { module: "flap", title: "Mark, 45: free flap, 6 hours after surgery", text: "Pale, cool, with slow capillary refill: signs of poor inflow. The agent says inform the surgeon now.",
      action: () => { F.flap.set({ time: "14:00", colour: "pale", refill: 4, temp: "cool", doppler: "weaker" }); click("flapRun"); } },
    { module: "ottawa", title: "Injury X-ray rules", text: "Ankle pain with tenderness at the tip of the outer ankle bone: an ankle X-ray is needed. The rules safely avoid many unneeded X-rays.",
      action: () => { F.ankle.set({ malleolarPain: true, postLat: true }); click("ottRun"); } },
    { module: "hip", title: "Dorothy, 87: hip fracture", text: "Hb 95, two other illnesses, lives in a care home: Nottingham score 7, higher risk. The NICE care plan follows, for the team to accept.",
      action: () => { F.hip.set({ age: 87, hbLow: true, institution: true, comorb: true }); click("hipRun"); } },
    { module: "spine", title: "Spine pathway (AI model)", text: "Cauda equina red flags come first. Then two models read six X-ray measurements and the result is matched to the NICE NG59 pathway.",
      action: () => { setTimeout(() => { document.getElementById("spineEx").click(); click("spineRun"); }, 100); } },
    { module: "signoff", title: "Surgeon sign-off", text: "The surgeon records their own plan; reports cannot be exported until it is confirmed." },
    { view: "patient", module: "wound", title: "Patient view", text: "Patients see the wound check, wellbeing and rehabilitation tools, with sepsis and clot warnings first." },
    { view: "clinician", module: "governance", title: "Trust and governance", text: "Model cards, the audit log, data controls and the 15 minimum-architecture items. Then please give feedback." },
  ];

  C.init({ modules, tour, startView: "clinician" });
  window.PlastOrthoApp = { F, modules, tour };
})();
