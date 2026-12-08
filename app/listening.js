// OverIELTS · Listening tracker: daily log, history, weekly report (same shape as Reading)
"use strict";

const LTYPES = ["Form / note / table completion","Sentence completion","Summary completion","Multiple choice","Matching","Map / plan labelling","Diagram / flow-chart labelling","Short answer"];
const LPARTS = ["Part 1 · conversation, everyday","Part 2 · monologue, everyday","Part 3 · discussion, academic","Part 4 · lecture, academic"];
const LTYPE_TIPS = {
  "Form / note / table completion": "Before the audio starts, predict each gap: a number, a name, a noun? Check the word limit. Answers follow the order of the recording.",
  "Sentence completion": "Underline the words before and after each gap. Listen for synonyms of them; the answer usually comes right after the paraphrase.",
  "Summary completion": "Read the summary first to understand the story. Check grammar: does the gap need a plural, a verb, an adjective?",
  "Multiple choice": "Speakers often mention all three options. Wait for the final answer and watch for 'but', 'actually' and 'in the end'.",
  "Matching": "Read the option list until you know it well. Answers come in the order of the questions, not the options.",
  "Map / plan labelling": "Find the starting point and orient yourself before the audio. Learn direction words: opposite, adjacent to, at the far end, clockwise.",
  "Diagram / flow-chart labelling": "Follow the arrows before listening and predict the type of word for each step. The speaker describes steps in order.",
  "Short answer": "Turn each question into keywords and listen for paraphrases. Respect the word limit and spell carefully."
};
const LTAGS = {
  "Missed it while writing": "Write short notes and finish answers later. Keep your eyes one question ahead so you notice when the speaker moves on.",
  "Fell for a distractor": "Speakers often correct themselves. When you hear 'sorry', 'actually' or 'no, wait', the next part is the real answer.",
  "Spelling mistake": "Keep a list of words you misspell and review it daily. Learn tricky common words: accommodation, necessary, Wednesday.",
  "Numbers / dates / letters": "Listen for 'double' and 'oh', and for teens vs tens: fifteen vs fifty. Practise with Part 1 recordings.",
  "Plural or word form": "Check grammar after each section: does the gap need a plural -s, a verb, an adjective? A missing -s costs a full mark.",
  "Lost my place": "Keep your pen on the current question and read the next two. If you lose a question, leave it and catch the next one.",
  "Didn't read ahead": "Use every pause to read the next questions and underline keywords. Never check answers during the pauses.",
  "Hard accent": "Mix accents in your practice: British, Australian, North American podcasts and recordings.",
  "Word limit": "Read 'NO MORE THAN TWO WORDS AND/OR A NUMBER' carefully. Hyphenated words count as one word.",
  "Lost focus": "Do one part at a time with full attention, then a short break. Sit up and keep your pen moving."
};
const LBAND = [[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[11,4],[8,3.5],[6,3],[4,2.5],[0,2]];
const lband = acc => { if (acc == null) return null; const raw = Math.round(acc * 40); for (const [min, b] of LBAND) if (raw >= min) return b; return 0; };
const blankSection = () => ({ source: "", part: 1, rows: [{ type: LTYPES[0], q: "", wrong: "" }], problems: [], notes: "" });

// ---------- shared chart: one bar per day of a week ----------
function weekBars(dates, valueOf, o){
  const w = 460, h = 190, L = 34, R = 8, T = 12, B = 24, iw = w - L - R, ih = h - T - B, bw = iw / 7;
  const Y = v => T + ih - (v - o.min) / (o.max - o.min) * ih;
  let g = "";
  for (const v of o.ticks) g += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${o.tick(v)}</text>`;
  dates.forEach((d, i) => {
    const v = valueOf(d), x = L + i * bw + bw * .2, bwi = bw * .6;
    if (v != null) g += `<rect x="${x}" y="${Y(v)}" width="${bwi}" height="${Y(o.min) - Y(v)}" rx="3" fill="${o.color(v)}"><title>${niceDate(d)}: ${o.label(v)}</title></rect><text x="${x + bwi / 2}" y="${Y(v) - 4}" text-anchor="middle">${o.label(v)}</text>`;
    else g += `<line x1="${x}" x2="${x + bwi}" y1="${Y(o.min) - 1}" y2="${Y(o.min) - 1}" stroke="var(--muted)" stroke-dasharray="2 3"/>`;
    g += `<text x="${x + bwi / 2}" y="${h - 6}" text-anchor="middle">${DOW[i]}</text>`;
  });
  g += `<line x1="${L}" x2="${w - R}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" stroke="var(--accent)" stroke-dasharray="3 4"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="min-width:320px;display:block" role="img" aria-label="${o.aria}">${g}</svg><span class="muted" style="font-size:12px">${o.note}</span>`;
}
const statTiles = items => items.map(([k, v, s]) => `<div class="stat"><span class="eyebrow">${k}</span><span class="v">${v}</span><span class="muted" style="font-size:13px">${s}</span></div>`).join("");
const deltaHTML = (a, b, unit, f = 100) => a == null || b == null ? null : (() => { const d = Math.round((a - b) * f * 10) / 10; return `<span class="delta ${d >= 0 ? "up" : "down"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}${unit}</span> vs last week`; })();
const tipCards = list => `<div class="tipgrid">${list.slice(0, 4).map(([k, v]) => `<div class="tip"><strong>${esc(k)}</strong><span>${esc(v)}</span></div>`).join("")}</div>`;
const findingsHTML = items => `<ul class="findings">${items.map(([c, t]) => `<li class="${c}"><span>${t}</span></li>`).join("")}</ul>`;

// ---------- stats used by the game layer and reports ----------
function lSecStats(d){ return (S.listening[d]?.sections || []).map(pStats).filter(p => p.done); }
function lDone(d){ return lSecStats(d).length; }
function lXP(d){ return lSecStats(d).reduce((a, p) => a + XPV.lsection + XPV.correct * p.c, 0); }
function lAgg(dates){
  const types = {}, tags = {}, parts = {}; let q = 0, w = 0, sections = 0;
  for (const d of dates) for (const s of S.listening[d]?.sections || []) {
    const st = pStats(s); if (!st.done) continue;
    sections++; q += st.q; w += st.w; parts[s.part] = (parts[s.part] || 0) + 1;
    for (const r of s.rows) { if (!(+r.q)) continue; const t = types[r.type] ||= { q: 0, w: 0 }; t.q += +r.q; t.w += Math.min(+r.q, +r.wrong || 0); }
    for (const t of s.problems || []) tags[t] = (tags[t] || 0) + 1;
  }
  return { types, tags, parts, q, w, acc: q ? (q - w) / q : null, sections, units: sections };
}
const lWeek = start => lAgg(weekDays(start));
function lMainIssue(d){
  const a = lAgg([d]);
  const t = Object.entries(a.types).filter(([, v]) => v.w).sort((x, y) => y[1].w - x[1].w)[0], g = Object.entries(a.tags).sort((x, y) => y[1] - x[1])[0];
  return t && t[1].w >= 2 ? [t[0], `${t[0]} (${t[1].w} wrong)`] : g ? [g[0], g[0]] : t ? [t[0], `${t[0]} (${t[1].w} wrong)`] : [null, a.sections ? "No mistakes logged" : ""];
}

// ---------- daily log ----------
let lDate = today, lDraft = [], lDirty = false;
function lLoad(){
  const d = S.listening[lDate];
  lDraft = d ? JSON.parse(JSON.stringify(d.sections)) : [];
  while (lDraft.length < Math.max(1, SET.listenGoal)) lDraft.push(blankSection());
  lDirty = false; renderLLog();
}
function lCard(s, i){
  const st = pStats(s);
  return `<div class="card" data-lcard="${i}">
    <div class="row between"><div class="row" style="gap:8px"><span class="eyebrow">Section ${i + 1}</span>${i >= Math.max(1, SET.listenGoal) ? `<span class="pill info">Extra</span><button class="btn ghost small danger" data-lact="dels" data-i="${i}">Remove</button>` : ""}</div>
      <div class="score">${st.done ? `${st.c}<small>/${st.q}</small>` : `–<small>/10</small>`}</div></div>
    <div class="grid2" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px">
      <label class="f" for="ls${i}">Source<input id="ls${i}" data-lk="source" data-i="${i}" value="${esc(s.source)}" placeholder="e.g. Cambridge 18 · Test 2"></label>
      <label class="f" for="lp${i}">Part<select id="lp${i}" data-lk="part" data-i="${i}">${LPARTS.map((p, k) => `<option value="${k + 1}"${+s.part === k + 1 ? " selected" : ""}>${p}</option>`).join("")}</select></label>
    </div>
    <div class="qrows">${s.rows.map((r, j) => `<div class="qrow" data-i="${i}" data-r="${j}">
      <label class="f">${j ? "" : "Question type"}<select data-rk="type" aria-label="Question type">${LTYPES.map(t => `<option${t === r.type ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="f">${j ? "" : "Qs"}<input data-rk="q" type="number" min="0" max="10" inputmode="numeric" value="${esc(r.q)}" aria-label="Questions"></label>
      <label class="f">${j ? "" : "Wrong"}<input data-rk="wrong" type="number" min="0" max="10" inputmode="numeric" value="${esc(r.wrong)}" aria-label="Wrong answers"></label>
      <button class="btn ghost small" data-lact="delr" aria-label="Remove row" ${s.rows.length < 2 ? "disabled" : ""}>×</button></div>`).join("")}</div>
    <div><button class="btn small" data-lact="addr" data-i="${i}">+ Add question type</button></div>
    <div class="plain" style="gap:6px"><span class="eyebrow">What went wrong?</span>
      <div class="chips">${Object.keys(LTAGS).map(t => `<button class="chip" data-lact="tag" data-i="${i}" data-tag="${esc(t)}" aria-pressed="${s.problems.includes(t)}">${esc(t)}</button>`).join("")}</div></div>
    <label class="f" for="ln${i}">Notes<textarea id="ln${i}" data-lk="notes" data-i="${i}" placeholder="Which answers did you miss, and what did the speaker actually say?">${esc(s.notes)}</textarea></label>
  </div>`;
}
function renderLLog(){
  $("#lDate").value = lDate;
  $("#lDayTitle").textContent = lDate === today ? "Today, " + niceDate(lDate) : niceDate(lDate);
  $("#lEyebrow").textContent = `${SET.listenGoal || 0} section${SET.listenGoal === 1 ? "" : "s"} a day · about 10 questions each`;
  $("#lSections").innerHTML = lDraft.map(lCard).join("") + `<button class="addp" data-lact="adds">${svgI("plus", 28)}<strong>Add another section</strong><span class="muted">Practised more? Log every part you listened to.</span></button>`;
  $("#lDel").hidden = !S.listening[lDate];
  lTotals();
}
function lTotals(){
  lDraft.forEach((s, i) => { const st = pStats(s), el = document.querySelector(`[data-lcard="${i}"] .score`); if (el) el.innerHTML = st.done ? `${st.c}<small>/${st.q}</small>` : `–<small>/10</small>`; });
  const t = lDraft.map(pStats).reduce((a, p) => ({ q: a.q + p.q, w: a.w + p.w }), { q: 0, w: 0 }), acc = t.q ? (t.q - t.w) / t.q : null;
  $("#lTotal").innerHTML = t.q ? `<span class="muted">Day total</span> <span class="score">${t.q - t.w}<small>/${t.q}</small></span><span class="pill info">${pct(acc)}</span><span class="muted">≈ listening band <span class="hl mono">${fmtBand(lband(acc))}</span></span>${lDirty ? '<span class="pill warn">Unsaved</span>' : ""}`
    : `<span class="muted">Enter your question types and wrong answers to see the score.</span>`;
  const out = [], tips = new Map();
  lDraft.forEach((s, i) => {
    const st = pStats(s); if (!st.done) return;
    out.push([st.acc >= .85 ? "good" : st.acc >= .65 ? "warn" : "bad", `Section ${i + 1} (${LPARTS[(+s.part || 1) - 1].split(" ·")[0]}${s.source ? ", " + esc(s.source) : ""}): ${st.c}/${st.q} correct, ${pct(st.acc)}.`]);
    for (const r of s.rows) { const rq = +r.q || 0, w = +r.wrong || 0; if (rq && (w >= 2 || w / rq >= .4)) { out.push(["bad", `${esc(r.type)}: ${w} of ${rq} wrong.`]); tips.set(r.type, LTYPE_TIPS[r.type]); } }
    for (const tg of s.problems) tips.set(tg, LTAGS[tg]);
  });
  $("#lCheck").innerHTML = out.length ? `<h3>Zokir's check for this day</h3>${findingsHTML(out)}${tips.size ? `<h4>Try this next time</h4>${tipCards([...tips])}` : ""}`
    : `<h3>Zokir's check</h3><p class="muted" style="margin:0">After you log a section, Zokir lists where you lost marks and what to try next time.</p>`;
}
function bindLLog(){
  $("#lSections").addEventListener("input", e => {
    const t = e.target, row = t.closest(".qrow");
    if (row && t.dataset.rk) lDraft[+row.dataset.i].rows[+row.dataset.r][t.dataset.rk] = t.value;
    else if (t.dataset.lk) lDraft[+t.dataset.i][t.dataset.lk] = t.dataset.lk === "part" ? +t.value : t.value;
    else return;
    lDirty = true; lTotals();
  });
  $("#lSections").addEventListener("change", e => { if (e.target.dataset.lk === "part") { lDraft[+e.target.dataset.i].part = +e.target.value; lDirty = true; lTotals(); } });
  $("#lSections").addEventListener("click", e => {
    const b = e.target.closest("[data-lact]"); if (!b) return; e.preventDefault();
    const a = b.dataset.lact;
    if (a === "adds") lDraft.push(blankSection());
    if (a === "dels") lDraft.splice(+b.dataset.i, 1);
    if (a === "addr") { const s = lDraft[+b.dataset.i], used = s.rows.map(r => r.type); s.rows.push({ type: LTYPES.find(t => !used.includes(t)) || LTYPES[0], q: "", wrong: "" }); }
    if (a === "delr") { const row = b.closest(".qrow"); lDraft[+row.dataset.i].rows.splice(+row.dataset.r, 1); }
    if (a === "tag") { const s = lDraft[+b.dataset.i], t = b.dataset.tag; s.problems = s.problems.includes(t) ? s.problems.filter(x => x !== t) : [...s.problems, t]; }
    lDirty = true; renderLLog();
  });
  $("#lDate").addEventListener("change", e => { if (e.target.value) { lDate = e.target.value; lLoad(); } });
  $("#lSave").addEventListener("click", async () => {
    const sections = lDraft.map(s => ({ source: s.source.trim(), part: +s.part || 1, notes: s.notes.trim(), problems: s.problems,
      rows: s.rows.filter(r => +r.q > 0).map(r => ({ type: r.type, q: +r.q, wrong: Math.min(+r.q, +r.wrong || 0) })) })).filter(s => s.rows.length);
    if (!sections.length) return toast("Add at least one question type with a number of questions");
    await S.db.doc("listening/" + lDate).set({ date: lDate, sections, updatedAt: new Date().toISOString() });
    lDirty = false; toast("Listening saved");
  });
  let armed = false;
  $("#lDel").addEventListener("click", async () => {
    const b = $("#lDel");
    if (!armed) { armed = true; b.textContent = "Click again to delete"; setTimeout(() => { armed = false; b.textContent = "Delete this day"; }, 3000); return; }
    armed = false; b.textContent = "Delete this day";
    await S.db.doc("listening/" + lDate).delete(); toast("Day deleted");
  });
}

// ---------- history ----------
function renderLHistory(){
  const dates = Object.keys(S.listening).sort().reverse();
  const pts = []; for (let i = 29; i >= 0; i--) { const d = addDays(today, -i); pts.push({ x: d.slice(5).replace("-", "/"), y: lAgg([d]).acc }); }
  $("#lhChart").innerHTML = dates.length ? lineChart(pts, 900, 200) : "";
  $("#lhTable").innerHTML = dates.length ? `<table><thead><tr><th>Date</th><th class="num">Sections</th><th>Scores</th><th class="num">Total</th><th class="num">Band ≈</th><th>Main issue</th></tr></thead><tbody>${dates.map(d => {
    const secs = (S.listening[d].sections || []).map(s => ({ s, st: pStats(s) })).filter(x => x.st.done), a = lAgg([d]);
    return `<tr class="click" data-lopen="${d}"><td>${niceDate(d)}</td><td class="num">${secs.length}</td><td class="mono" style="font-size:13px;white-space:nowrap">${secs.map(x => `P${x.s.part} ${x.st.c}/${x.st.q}`).join(" · ")}</td><td class="num">${pct(a.acc)}</td><td class="num">${fmtBand(lband(a.acc))}</td><td>${esc(lMainIssue(d)[1] || "–")}</td></tr>`;
  }).join("")}</tbody></table>` : `<div class="empty"><strong>No listening days logged yet</strong><span>Log the parts you practise from IELTS test books or recordings. Each saved day appears here with its score and main problem.</span><button class="btn primary" data-go="listen">Log listening</button></div>`;
}

// ---------- weekly report ----------
let lwStart = mondayOf(today), lwRunning = false, lwCtl;
function renderLWeek(){
  const dates = weekDays(lwStart), A = lAgg(dates), P = lAgg(weekDays(addDays(lwStart, -7))), goal7 = SET.listenGoal * 7;
  $("#lwTitle").textContent = `Week of ${parse(lwStart).toLocaleDateString(undefined, { day: "numeric", month: "long" })}`;
  $("#lwNext").disabled = lwStart >= mondayOf(today);
  $("#lwStats").innerHTML = statTiles([
    ["Sections done", `${A.sections}<small class="muted" style="font-size:14px">/${goal7 || "–"}</small>`, `${dates.filter(d => lDone(d)).length} of 7 days logged`],
    ["Accuracy", pct(A.acc), deltaHTML(A.acc, P.acc, " pts") || "No previous week to compare"],
    ["Estimated band", `<span class="hl">${fmtBand(lband(A.acc))}</span>`, "Listening scale, accuracy × 40"],
    ["Parts practised", [1, 2, 3, 4].map(p => `<span title="Part ${p}">${A.parts[p] || 0}</span>`).join('<small class="muted" style="font-size:14px"> · </small>'), "Sections of Part 1 · 2 · 3 · 4"]
  ]);
  $("#lwChart").innerHTML = weekBars(dates, d => lAgg([d]).acc, { min: 0, max: 1, ticks: [0, .5, 1], tick: v => v * 100 + "%", ref: .75, label: v => Math.round(v * 100), aria: "Listening accuracy per day",
    color: v => v >= .75 ? "var(--good)" : v >= .6 ? "var(--warn)" : "var(--bad)", note: "Dotted line: 75% (30/40 ≈ band 7). Dashes: no sections logged." });
  const types = Object.entries(A.types).sort((a, b) => b[1].w - a[1].w || b[1].w / b[1].q - a[1].w / a[1].q);
  $("#lwTypes").innerHTML = types.length ? `<table><thead><tr><th>Type</th><th class="num">Wrong</th><th>Error rate</th></tr></thead><tbody>${types.map(([t, v]) => `<tr><td>${esc(t)}</td><td class="num">${v.w}/${v.q}</td><td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${Math.round(v.w / v.q * 100)}%"></i></div><span class="mono" style="font-size:12px;width:34px;text-align:right">${Math.round(v.w / v.q * 100)}%</span></div></td></tr>`).join("")}</tbody></table>` : `<p class="muted" style="margin:0">No question types logged this week.</p>`;
  $("#lwDays").innerHTML = `<table><thead><tr><th>Day</th><th class="num">Score</th><th class="num">Band ≈</th><th>Parts</th><th>Key problem</th><th>Suggestion</th></tr></thead><tbody>${dates.map(d => {
    const a = lAgg([d]); if (!a.sections) return `<tr><td>${niceDate(d)}</td><td colspan="5" class="muted">Not logged</td></tr>`;
    const [key, label] = lMainIssue(d), tip = key ? (LTYPE_TIPS[key] || LTAGS[key]) : "Clean day. Repeat the routine.";
    return `<tr class="click" data-lopen="${d}"><td>${niceDate(d)}</td><td class="num">${a.q - a.w}/${a.q}</td><td class="num">${fmtBand(lband(a.acc))}</td><td class="mono" style="font-size:13px">${Object.keys(a.parts).map(p => "P" + p).join(" ")}</td><td>${esc(label)}</td><td class="muted" style="min-width:240px">${esc(tip.split(". ")[0] + ".")}</td></tr>`;
  }).join("")}</tbody></table>`;
  // key problems
  if (!A.sections) $("#lwAnalysis").innerHTML = `<h3>Key problems this week</h3><div class="empty"><strong>Nothing logged this week</strong><span>Zokir analyses your week once you log listening sections.</span><button class="btn primary" data-go="listen">Log listening</button></div>`;
  else {
    const items = [], strat = new Map();
    types.filter(([, v]) => v.w >= 2 || (v.q >= 3 && v.w / v.q >= .35)).slice(0, 3).forEach(([t, v]) => { items.push(["bad", `<strong>${esc(t)}</strong> cost you ${v.w} marks out of ${v.q} (${Math.round(v.w / v.q * 100)}% error rate).`]); strat.set(t, LTYPE_TIPS[t]); });
    Object.entries(A.tags).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([t, n]) => { items.push([n >= 3 ? "bad" : "warn", `<strong>${esc(t)}</strong> came up in ${n} section${n > 1 ? "s" : ""}.`]); strat.set(t, LTAGS[t]); });
    const missing = [1, 2, 3, 4].filter(p => !A.parts[p]);
    if (missing.length && missing.length < 4) items.push(["warn", `<strong>Coverage:</strong> no Part ${missing.join(", ")} this week. The real test has all four, and Parts 3–4 are harder.`]);
    if (goal7 && A.sections < goal7 * .7) items.push(["warn", `<strong>Consistency:</strong> ${A.sections} of ${goal7} sections done.`]);
    if (A.acc != null && P.acc != null) { const d = Math.round((A.acc - P.acc) * 100); items.push([d >= 0 ? "good" : "bad", d >= 0 ? `Accuracy rose ${d} points from last week (${pct(P.acc)} → ${pct(A.acc)}).` : `Accuracy fell ${-d} points from last week (${pct(P.acc)} → ${pct(A.acc)}).`]); }
    const goal = Math.min(1, A.acc + .05);
    $("#lwAnalysis").innerHTML = `<h3>Key problems this week</h3>${findingsHTML(items)}${strat.size ? `<h4>Strategies to add next week</h4>${tipCards([...strat])}` : ""}
      <p style="margin:0"><span class="eyebrow">Target for next week</span><br>Reach <span class="hl mono">${pct(goal)}</span> accuracy (≈ band ${fmtBand(lband(goal))})${goal7 ? ` with all ${goal7} sections done` : ""}.</p>`;
  }
  renderLCoach();
}
function renderLCoach(){
  if (lwRunning) return;
  const r = S.coach["listening-" + lwStart];
  $("#lwAsk").hidden = !S.sample;
  $("#lwAsk").textContent = r ? "Rewrite report" : "Write my weekly report";
  $("#lwOut").innerHTML = r ? `<span class="muted" style="font-size:12px">Written ${new Date(r.createdAt).toLocaleString()}</span>${md(r.text)}`
    : S.sample ? `<p class="muted">No report yet for this week.</p>` : `<p class="muted">Add your Claude API key in <a href="#settings" data-go="settings">Settings</a> to get Zokir's written weekly reports. The analysis above works without it.</p>`;
}
function bindLReports(){
  document.addEventListener("click", e => { const o = e.target.closest("[data-lopen]"); if (o) { lDate = o.dataset.lopen; lLoad(); showTab("listen"); } });
  $("#lwPrev").addEventListener("click", () => { lwStart = addDays(lwStart, -7); renderLWeek(); });
  $("#lwNext").addEventListener("click", () => { lwStart = addDays(lwStart, 7); renderLWeek(); });
  $("#lwNow").addEventListener("click", () => { lwStart = mondayOf(today); renderLWeek(); });
  $("#lwAsk").addEventListener("click", async () => {
    const dates = weekDays(lwStart), A = lAgg(dates);
    if (!A.sections) return toast("Log at least one listening section this week first");
    const data = { week_start: lwStart, sections_done: A.sections, target_sections: SET.listenGoal * 7, accuracy: pct(A.acc), est_band: lband(A.acc), last_week_accuracy: pct(lAgg(weekDays(addDays(lwStart, -7))).acc),
      parts_practised: A.parts, mistakes_by_type: A.types, problem_tags: A.tags,
      days: dates.filter(d => S.listening[d]).map(d => ({ date: d, sections: S.listening[d].sections })) };
    lwRunning = true; $("#lwAsk").disabled = true; $("#lwOut").innerHTML = `<p class="muted">Zokir is reviewing your week… this can take up to a minute.</p>`;
    try {
      const { text } = await S.sample(`You are Zokir, a strict but encouraging IELTS Listening coach. Below is one week of a student's listening practice log as JSON. Each section has a Part (1-4), question types with number of questions (q) and wrong answers, problem tags and notes. The student aims for ${SET.listenGoal} sections a day.

Write a weekly coach report in Markdown, under 450 words, addressed to "you". Use exactly these sections:
## Week summary (2-3 sentences with the key numbers)
## Key problems (top 3, each with evidence from the data and why it happens)
## Day by day (one bullet per logged day: date, score, that day's main issue)
## Strategies to add next week (4-5 specific IELTS listening techniques tied to the problems, plus a simple daily plan)
Use only "##" headings, "-" bullets and **bold**. No tables.

DATA:
${JSON.stringify(data)}`);
      lwRunning = false;
      await S.db.doc("coach/listening-" + lwStart).set({ text, createdAt: new Date().toISOString() });
      toast("Report saved");
    } catch (e) {
      lwRunning = false;
      $("#lwOut").innerHTML = `<p class="muted">${esc({ not_granted: "Add your Claude API key in Settings.", bad_key: "Your API key was rejected. Check it in Settings.", offline: "Couldn't reach Claude. Check your internet connection.", rate_limited: "Too many requests right now. Try again in a few minutes." }[e?.code] || "Zokir couldn't finish the report. Try again.")}</p>`;
    }
    $("#lwAsk").disabled = false;
  });
}

function renderListening(){ if (!lDirty && S.loaded.listening) lLoad(); else lTotals(); renderLHistory(); renderLWeek(); }
function bindListening(){ bindLLog(); bindLReports(); }
