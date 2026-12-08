// OverIELTS core: helpers, Reading, Vocabulary, game layer, themes, settings
"use strict";
// ---------- reference data ----------
const TYPES = ["True / False / Not Given","Yes / No / Not Given","Matching headings","Matching information","Matching features","Matching sentence endings","Multiple choice","Sentence completion","Summary / note completion","Table / flow-chart / diagram","Short answer"];
const TYPE_TIPS = {
  "True / False / Not Given": "Underline the qualifiers in each statement (all, some, always, only). False means the text says the opposite; Not Given means the text never says it. If you need to infer, it is usually Not Given.",
  "Yes / No / Not Given": "These test the writer's opinion, not facts. Look for attitude words (argues, doubts, claims) and ask 'does the writer agree?' Answers follow passage order.",
  "Matching headings": "Read the first two and last sentences of each paragraph and write a 4-word gist before looking at headings. Cross out used headings. Do this type first; it maps the passage for later questions.",
  "Matching information": "Answers are NOT in order. Read the questions first and note the type of detail (an example, a date, a reason). Scan for that kind of detail paragraph by paragraph. Leave it to last.",
  "Matching features": "Circle every name in the passage before reading the statements. Then match statements to the sentences around each name, watching for paraphrase.",
  "Matching sentence endings": "Predict the ending's grammar first (a noun? a verb?). Eliminate endings that do not fit grammatically, then check meaning against the text.",
  "Multiple choice": "Find the part of the text first, then read options. Wrong options often use words copied from the text; the right one usually paraphrases it.",
  "Sentence completion": "Check the word limit ('NO MORE THAN TWO WORDS') and predict the part of speech. Copy spelling exactly from the passage; answers follow text order.",
  "Summary / note completion": "Find where the summary starts in the passage using the first gap's keywords; gaps follow order. Check that each answer fits the grammar of the sentence.",
  "Table / flow-chart / diagram": "Use headings and labels to locate the section, then scan for numbers, names and nouns. The answer is almost always a word copied directly from the text.",
  "Short answer": "Turn each question into keywords and synonyms, scan, and copy exact words within the limit. Plurals and spelling count."
};
const TAGS = {
  "Ran out of time": "Keep a strict 20-minute budget per passage. Skim for 2 minutes, then answer. If one question takes over 90 seconds, guess, mark it, and move on.",
  "Unknown vocabulary": "Guess meaning from context (look at the sentence before and after) and keep going. Add new words to the Vocabulary tab right after each passage.",
  "Missed paraphrase": "Questions rarely copy the text. Before scanning, write two synonyms for each keyword (e.g. 'rise' → increase, growth).",
  "Lost place in the text": "Number the paragraphs and write a 3-word note in the margin for each during your first skim. Use them as a map.",
  "Not Given vs False": "Ask: is there a sentence that directly contradicts this? Yes → False. Nothing about it, or only partly → Not Given. Do not use outside knowledge.",
  "Spelling / word limit": "After writing a completion answer, re-read the instruction and count words. Copy letters from the passage one by one.",
  "Changed a correct answer": "Only change an answer if you find a specific line that proves it wrong. A feeling is not evidence.",
  "Lost focus": "Read with a pen moving under the line. Do one passage, a 1-minute break, then the second.",
  "Skipped skimming": "Spend the first 2 minutes reading the title, first paragraph, and first sentence of the others. Skimming saves time on every question after it."
};
const BAND = [[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5],[0,2]];
const band = acc => { if (acc == null) return null; const raw = Math.round(acc * 40); for (const [min,b] of BAND) if (raw >= min) return b; return 0; };
const fmtBand = b => b == null ? "–" : b.toFixed(1);
const pct = a => a == null ? "–" : Math.round(a * 100) + "%";

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const mondayOf = s => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const DOW = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const niceDate = s => parse(s).toLocaleDateString(undefined, { weekday:"short", day:"numeric", month:"short" });
let today = iso(new Date());
let toastT;
function toast(msg, xp){ const t = $("#toast"); t.textContent = msg; t.classList.toggle("xp", !!xp); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200); }

// ---------- state ----------
const S = { days:{}, words:{}, reports:{}, practice:{}, listening:{}, writing:{}, coach:{}, db:null, sample:null, loaded:{}, dataDir:"" };
const SET = { theme: "garden", mode: "system", accent: "", goal: 3, listenGoal: 2, writeGoal: 1, goalLog: null, zoom: 1, model: "claude-opus-5-5", voice: "", rate: 1, examMode: false };
// days saved before goals existed were 2-passage days
const goalOf = d => d >= today || !S.days[d] ? SET.goal : (S.days[d].goal ?? 2);
let curDate = today, draft = null, dirty = false, weekStart = mondayOf(today), draftGoal = 3;

const blankPassage = () => ({ title:"", minutes:"", rows:[{ type:TYPES[0], q:"", wrong:"" }], problems:[], notes:"" });
function pStats(p){
  let q = 0, w = 0;
  for (const r of p.rows || []) { const rq = Math.max(0, +r.q || 0); q += rq; w += Math.min(rq, Math.max(0, +r.wrong || 0)); }
  return { q, w, c:q - w, acc: q ? (q - w) / q : null, min: +p.minutes || 0, done: q > 0 };
}
function dStats(day){
  const ps = (day?.passages || []).map(pStats);
  const q = ps.reduce((a,b) => a + b.q, 0), w = ps.reduce((a,b) => a + b.w, 0);
  return { ps, q, w, acc: q ? (q - w) / q : null, done: ps.filter(p => p.done).length };
}

// ---------- navigation: skills on top, pages underneath ----------
const GROUPS = {
  home: [["home", "Home"]],
  reading: [["today", "Daily log"], ["history", "History"], ["week", "Weekly report"]],
  listening: [["listen", "Daily log"], ["lhistory", "History"], ["lweek", "Weekly report"]],
  writing: [["write", "Daily log"], ["whistory", "History"], ["wweek", "Weekly report"]],
  vocab: [["vocab", "Word list"], ["practice", "Practice"]],
  settings: [["settings", "Settings"]]
};
const lastSub = {};
const groupOf = tab => Object.keys(GROUPS).find(g => GROUPS[g].some(([t]) => t === tab));
function showTab(name){
  if (GROUPS[name]) name = lastSub[name] || GROUPS[name][0][0];
  const g = groupOf(name); if (!g) return;
  lastSub[g] = name;
  document.querySelectorAll("#mainNav button").forEach(b => b.setAttribute("aria-selected", b.dataset.group === g));
  const sub = GROUPS[g], sn = $("#subNav");
  sn.hidden = sub.length < 2;
  sn.innerHTML = sub.map(([t, l]) => `<button data-tab="${t}" aria-selected="${t === name}">${l}</button>`).join("");
  document.querySelectorAll("section.tab").forEach(s => s.hidden = s.id !== "tab-" + name);
  scrollTo(0, 0);
}
$("#mainNav").addEventListener("click", e => { const b = e.target.closest("button[data-group]"); if (b) showTab(b.dataset.group); });
$("#subNav").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) showTab(b.dataset.tab); });
{ const h = location.hash.slice(1); if (h && (GROUPS[h] || groupOf(h))) showTab(h); }

// ---------- daily log ----------
function loadDraft(){
  const d = S.days[curDate];
  draftGoal = goalOf(curDate);
  draft = d ? JSON.parse(JSON.stringify(d.passages)) : [];
  while (draft.length < draftGoal) draft.push(blankPassage());
  dirty = false;
  renderToday();
}
function passageCard(p, i){
  const st = pStats(p);
  const rows = p.rows.map((r, j) => `
    <div class="qrow" data-p="${i}" data-r="${j}">
      <label class="f" for="t${i}_${j}">${j === 0 ? "Question type" : '<span class="sr" style="position:absolute;left:-9999px">Question type</span>'}
        <select id="t${i}_${j}" data-k="type">${TYPES.map(t => `<option${t === r.type ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="f" for="q${i}_${j}">${j === 0 ? "Qs" : ""}<input id="q${i}_${j}" data-k="q" type="number" min="0" max="14" inputmode="numeric" value="${esc(r.q)}" aria-label="Number of questions"></label>
      <label class="f" for="w${i}_${j}">${j === 0 ? "Wrong" : ""}<input id="w${i}_${j}" data-k="wrong" type="number" min="0" max="14" inputmode="numeric" value="${esc(r.wrong)}" aria-label="Wrong answers"></label>
      <button class="btn ghost small" data-act="delrow" aria-label="Remove row" ${p.rows.length < 2 ? "disabled" : ""}>×</button>
    </div>`).join("");
  return `<div class="card" data-pcard="${i}">
    <div class="row between">
      <div class="row" style="gap:8px"><span class="eyebrow">Passage ${i + 1}</span>${i >= draftGoal ? `<span class="pill info">Extra · +${XPV.extra} XP bonus</span><button class="btn ghost small danger" data-act="delp" data-p="${i}">Remove</button>` : ""}</div>
      <div class="score" id="sc${i}">${st.done ? `${st.c}<small>/${st.q}</small>` : `–<small>/13</small>`}</div>
    </div>
    <div class="grid2" style="grid-template-columns:minmax(0,1fr) 110px;gap:10px">
      <label class="f" for="ti${i}">Title / topic<input id="ti${i}" data-pk="title" data-p="${i}" value="${esc(p.title)}" placeholder="e.g. The history of glass"></label>
      <label class="f" for="mi${i}">Minutes<input id="mi${i}" data-pk="minutes" data-p="${i}" type="number" min="0" max="90" value="${esc(p.minutes)}" placeholder="20"></label>
    </div>
    <div class="qrows">${rows}</div>
    <div><button class="btn small" data-act="addrow" data-p="${i}">+ Add question type</button></div>
    <div class="plain" style="gap:6px"><span class="eyebrow">What went wrong?</span>
      <div class="chips">${Object.keys(TAGS).map(t => `<button class="chip" data-act="tag" data-p="${i}" data-tag="${esc(t)}" aria-pressed="${p.problems.includes(t)}">${esc(t)}</button>`).join("")}</div>
    </div>
    <label class="f" for="no${i}">Notes<textarea id="no${i}" data-pk="notes" data-p="${i}" placeholder="Which questions tricked you and why?">${esc(p.notes)}</textarea></label>
  </div>`;
}
function renderToday(){
  $("#dayDate").value = curDate;
  $("#dayTitle").textContent = curDate === today ? "Today, " + niceDate(curDate) : niceDate(curDate);
  $("#dayEyebrow").textContent = `${draftGoal} passages a day · 20 minutes each`;
  $("#passages").innerHTML = draft.map(passageCard).join("") + `<button class="addp" data-act="addp">${svgI("plus", 28)}<strong>Add another passage</strong><span class="muted">Practised more? Log it for +${XPV.extra} bonus XP.</span></button>`;
  $("#delDay").hidden = !S.days[curDate];
  updateTotals();
}
function updateTotals(){
  draft.forEach((p, i) => { const st = pStats(p); const el = $("#sc" + i); if (el) el.innerHTML = st.done ? `${st.c}<small>/${st.q}</small>` : `–<small>/13</small>`; });
  const ds = dStats({ passages: draft });
  $("#dayTotal").innerHTML = ds.q ? `<span class="muted">Day total</span> <span class="score">${ds.q - ds.w}<small>/${ds.q}</small></span>
    <span class="pill info">${pct(ds.acc)}</span><span class="muted">≈ band <span class="hl mono">${fmtBand(band(ds.acc))}</span></span>${dirty ? '<span class="pill warn">Unsaved</span>' : ""}`
    : `<span class="muted">Enter your question types and wrong answers to see the score.</span>`;
  renderDayCheck();
}
$("#passages").addEventListener("input", e => {
  const t = e.target, row = t.closest(".qrow");
  if (row && t.dataset.k) draft[+row.dataset.p].rows[+row.dataset.r][t.dataset.k] = t.value;
  else if (t.dataset.pk) draft[+t.dataset.p][t.dataset.pk] = t.value;
  else return;
  dirty = true; updateTotals();
});
$("#passages").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  e.preventDefault();
  if (b.dataset.act === "addrow") { const p = draft[+b.dataset.p]; const used = p.rows.map(r => r.type); p.rows.push({ type: TYPES.find(t => !used.includes(t)) || TYPES[0], q:"", wrong:"" }); }
  if (b.dataset.act === "addp") { draft.push(blankPassage()); dirty = true; renderToday(); document.querySelector(`[data-pcard="${draft.length - 1}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); $(`#ti${draft.length - 1}`)?.focus({ preventScroll: true }); return; }
  if (b.dataset.act === "delp") { draft.splice(+b.dataset.p, 1); }
  if (b.dataset.act === "delrow") { const row = b.closest(".qrow"); draft[+row.dataset.p].rows.splice(+row.dataset.r, 1); }
  if (b.dataset.act === "tag") { const p = draft[+b.dataset.p], t = b.dataset.tag; p.problems = p.problems.includes(t) ? p.problems.filter(x => x !== t) : [...p.problems, t]; }
  dirty = true; renderToday();
});
$("#dayDate").addEventListener("change", e => { if (!e.target.value) return; curDate = e.target.value; loadDraft(); });
$("#saveDay").addEventListener("click", async () => {
  if (!S.db) return toast("Saving isn't available in this view");
  const btn = $("#saveDay"); btn.disabled = true;
  const passages = draft.map(p => ({ title: p.title.trim(), minutes: p.minutes === "" ? "" : +p.minutes, notes: p.notes.trim(), problems: p.problems,
    rows: p.rows.filter(r => +r.q > 0).map(r => ({ type: r.type, q: +r.q, wrong: Math.min(+r.q, +r.wrong || 0) })) }));
  passages.forEach(p => { if (!p.rows.length) p.rows = [{ type: TYPES[0], q: "", wrong: "" }]; });
  try { await S.db.doc("days/" + curDate).set({ date: curDate, goal: draftGoal, passages: passages.filter((p, i) => i < draftGoal || p.title || p.rows.some(r => +r.q > 0)), updatedAt: new Date().toISOString() }); dirty = false; toast("Day saved"); }
  catch (err) { toast(err?.code === "invalid_argument" ? "You don't have permission to save here" : "Couldn't save. Try again."); }
  btn.disabled = false;
});
let delArmed = false;
$("#delDay").addEventListener("click", async () => {
  const b = $("#delDay");
  if (!delArmed) { delArmed = true; b.textContent = "Tap again to delete"; setTimeout(() => { delArmed = false; b.textContent = "Delete this day"; }, 3000); return; }
  delArmed = false; b.textContent = "Delete this day";
  try { await S.db.doc("days/" + curDate).delete(); toast("Day deleted"); } catch { toast("Couldn't delete"); }
});

function dayFindings(passages){
  const out = [], tips = new Map();
  passages.forEach((p, i) => {
    const st = pStats(p); if (!st.done) return;
    const name = `Passage ${i + 1}${p.title ? " (" + p.title + ")" : ""}`;
    const cls = st.acc >= .85 ? "good" : st.acc >= .65 ? "warn" : "bad";
    out.push([cls, `${name}: ${st.c}/${st.q} correct, ${pct(st.acc)}.`]);
    if (st.min > 20) { out.push(["warn", `${name} took ${st.min} min, ${st.min - 20} over the 20-minute budget.`]); tips.set("Ran out of time", TAGS["Ran out of time"]); }
    for (const r of p.rows) { const q = +r.q || 0, w = +r.wrong || 0; if (q && (w >= 2 || w / q >= .4)) { out.push(["bad", `${r.type}: ${w} of ${q} wrong in passage ${i + 1}.`]); tips.set(r.type, TYPE_TIPS[r.type]); } }
    for (const t of p.problems) tips.set(t, TAGS[t]);
  });
  return { out, tips };
}
function renderDayCheck(){
  const { out, tips } = dayFindings(draft);
  if (!out.length) { $("#dayCheck").innerHTML = `<h3>Zokir's check</h3><p class="muted" style="margin:0">After you log a passage, Zokir lists where you lost marks and which strategy to use next time.</p>`; return; }
  $("#dayCheck").innerHTML = `<h3>Zokir's check for this day</h3>
    <ul class="findings">${out.map(([c, t]) => `<li class="${c}"><span>${esc(t)}</span></li>`).join("")}</ul>
    ${tips.size ? `<h4>Try this next time</h4><div class="tipgrid">${[...tips].slice(0, 4).map(([k, v]) => `<div class="tip"><strong>${esc(k)}</strong><span>${esc(v)}</span></div>`).join("")}</div>` : `<p class="muted" style="margin:0">No weak spots flagged. Keep the same routine and push for full marks on your weakest type.</p>`}`;
}

// ---------- history ----------
function lineChart(points, w, h){
  // points: [{x:label, y:acc|null}]
  const L = 34, R = 10, T = 10, B = 24, iw = w - L - R, ih = h - T - B;
  const X = i => L + (points.length < 2 ? iw / 2 : i * iw / (points.length - 1));
  const Y = v => T + ih - v * ih;
  let g = "";
  for (const v of [0, .5, 1]) g += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
  g += `<line x1="${L}" x2="${w - R}" y1="${Y(.75)}" y2="${Y(.75)}" stroke="var(--accent)" stroke-dasharray="3 4"/>`;
  const pts = points.map((p, i) => p.y == null ? null : [X(i), Y(p.y)]).filter(Boolean);
  if (pts.length) {
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    g += `<path d="${d} L${pts.at(-1)[0]} ${Y(0)} L${pts[0][0]} ${Y(0)} Z" fill="var(--accent)" fill-opacity=".1"/>`;
    g += `<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    pts.forEach((p, i) => g += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 4.5 : 2.5}" fill="var(--accent)"/>`);
  }
  points.forEach((p, i) => { if (i % 5 === 0 || i === points.length - 1) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="${i === points.length - 1 ? "end" : "middle"}">${esc(p.x)}</text>`; });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="min-width:520px;display:block" role="img" aria-label="Daily accuracy chart">${g}</svg>`;
}
function renderHistory(){
  const dates = Object.keys(S.days).sort().reverse();
  const pts = []; for (let i = 29; i >= 0; i--) { const d = addDays(today, -i); const s = S.days[d] ? dStats(S.days[d]) : null; pts.push({ x: d.slice(5).replace("-", "/"), y: s?.acc ?? null }); }
  $("#histChart").innerHTML = dates.length ? lineChart(pts, 900, 200) : "";
  if (!dates.length) { $("#histTable").innerHTML = `<div class="empty"><strong>No days logged yet</strong><span>Log your first two passages in Daily log. Each saved day appears here with its score and main problem.</span><button class="btn primary" data-go="today">Log today</button></div>`; return; }
  $("#histTable").innerHTML = `<table><thead><tr><th>Date</th><th class="num">Passages</th><th>Scores</th><th class="num">Total</th><th class="num">Band ≈</th><th>Main issue</th></tr></thead><tbody>${dates.map(d => {
    const day = S.days[d], s = dStats(day);
    const issue = mainIssue([day]);
    return `<tr class="click" data-open="${d}"><td>${niceDate(d)}</td><td class="num">${s.done}/${goalOf(d)}</td><td class="mono" style="font-size:13px;white-space:nowrap">${s.ps.filter(p => p.done).map(p => p.c + "/" + p.q).join(" · ") || "–"}</td><td class="num">${pct(s.acc)}</td><td class="num">${fmtBand(band(s.acc))}</td><td>${esc(issue || "–")}</td></tr>`;
  }).join("")}</tbody></table>`;
}
document.addEventListener("click", e => {
  const o = e.target.closest("[data-open]"); if (o) { curDate = o.dataset.open; loadDraft(); showTab("today"); scrollTo(0, 0); }
  const g = e.target.closest("[data-go]"); if (g) showTab(g.dataset.go);
});

// ---------- week ----------
function aggregate(days){
  const types = {}, tags = {}; let q = 0, w = 0, mins = [], over = 0, passages = 0;
  for (const day of days) for (const p of day.passages || []) {
    const st = pStats(p); if (!st.done) continue;
    passages++; q += st.q; w += st.w;
    if (st.min) { mins.push(st.min); if (st.min > 20) over++; }
    for (const r of p.rows) { if (!(+r.q)) continue; const t = types[r.type] ||= { q: 0, w: 0 }; t.q += +r.q; t.w += Math.min(+r.q, +r.wrong || 0); }
    for (const t of p.problems || []) tags[t] = (tags[t] || 0) + 1;
  }
  return { types, tags, q, w, acc: q ? (q - w) / q : null, avgMin: mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : null, over, passages };
}
function mainIssue(days){
  const a = aggregate(days);
  const t = Object.entries(a.types).filter(([, v]) => v.w).sort((x, y) => y[1].w - x[1].w || y[1].w / y[1].q - x[1].w / x[1].q)[0];
  const g = Object.entries(a.tags).sort((x, y) => y[1] - x[1])[0];
  if (t && t[1].w >= 2) return `${t[0]} (${t[1].w} wrong)`;
  if (g) return g[0];
  if (t) return `${t[0]} (${t[1].w} wrong)`;
  return a.passages ? "No mistakes logged" : "";
}
function weekDays(start){ return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }
function renderWeek(){
  const dates = weekDays(weekStart), days = dates.map(d => S.days[d]).filter(Boolean);
  const prev = weekDays(addDays(weekStart, -7)).map(d => S.days[d]).filter(Boolean);
  const A = aggregate(days), P = aggregate(prev);
  $("#weekTitle").textContent = `Week of ${parse(weekStart).toLocaleDateString(undefined, { day: "numeric", month: "long" })}`;
  $("#wNext").disabled = weekStart >= mondayOf(today);
  const delta = A.acc != null && P.acc != null ? Math.round((A.acc - P.acc) * 100) : null;
  $("#wStats").innerHTML = [
    ["Passages done", `${A.passages}<small class="muted" style="font-size:14px">/${SET.goal * 7}</small>`, `${days.length} of 7 days logged`],
    ["Accuracy", pct(A.acc), delta == null ? "No previous week to compare" : `<span class="delta ${delta >= 0 ? "up" : "down"}">${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)} pts</span> vs last week`],
    ["Estimated band", `<span class="hl">${fmtBand(band(A.acc))}</span>`, "From accuracy scaled to /40"],
    ["Avg time / passage", A.avgMin == null ? "–" : A.avgMin.toFixed(1) + "<small class='muted' style='font-size:14px'> min</small>", A.over ? `${A.over} passage${A.over > 1 ? "s" : ""} over 20 min` : "Target: 20 min"]
  ].map(([k, v, s]) => `<div class="stat"><span class="eyebrow">${k}</span><span class="v">${v}</span><span class="muted" style="font-size:13px">${s}</span></div>`).join("");

  // bar chart
  const w = 460, h = 190, L = 34, R = 8, T = 10, B = 24, iw = w - L - R, ih = h - T - B, bw = iw / 7;
  const Y = v => T + ih - v * ih;
  let g = "";
  for (const v of [0, .5, 1]) g += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
  dates.forEach((d, i) => {
    const s = S.days[d] ? dStats(S.days[d]) : null, x = L + i * bw + bw * .2, bwi = bw * .6;
    if (s?.acc != null) { const c = s.acc >= .75 ? "var(--good)" : s.acc >= .6 ? "var(--warn)" : "var(--bad)"; g += `<rect x="${x}" y="${Y(s.acc)}" width="${bwi}" height="${Y(0) - Y(s.acc)}" rx="3" fill="${c}"><title>${niceDate(d)}: ${pct(s.acc)}</title></rect><text x="${x + bwi / 2}" y="${Y(s.acc) - 4}" text-anchor="middle">${Math.round(s.acc * 100)}</text>`; }
    else g += `<line x1="${x}" x2="${x + bwi}" y1="${Y(0) - 1}" y2="${Y(0) - 1}" stroke="var(--muted)" stroke-dasharray="2 3"/>`;
    g += `<text x="${x + bwi / 2}" y="${h - 6}" text-anchor="middle">${DOW[i]}</text>`;
  });
  g += `<line x1="${L}" x2="${w - R}" y1="${Y(.75)}" y2="${Y(.75)}" stroke="var(--accent)" stroke-dasharray="3 4"/>`;
  $("#wChart").innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="min-width:320px;display:block" role="img" aria-label="Accuracy per day this week">${g}</svg><span class="muted" style="font-size:12px">Dotted line: 75% ≈ band 7. Dashes: no passages logged.</span>`;

  const types = Object.entries(A.types).sort((a, b) => b[1].w - a[1].w || b[1].w / b[1].q - a[1].w / a[1].q);
  $("#wTypes").innerHTML = types.length ? `<table><thead><tr><th>Type</th><th class="num">Wrong</th><th>Error rate</th></tr></thead><tbody>${types.map(([t, v]) => `<tr><td>${esc(t)}</td><td class="num">${v.w}/${v.q}</td><td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${Math.round(v.w / v.q * 100)}%"></i></div><span class="mono" style="font-size:12px;width:34px;text-align:right">${Math.round(v.w / v.q * 100)}%</span></div></td></tr>`).join("")}</tbody></table>` : `<p class="muted" style="margin:0">No question types logged this week.</p>`;

  $("#wDays").innerHTML = `<table><thead><tr><th>Day</th><th class="num">Score</th><th class="num">Band ≈</th><th class="num">Time</th><th>Key problem</th><th>Suggestion</th></tr></thead><tbody>${dates.map(d => {
    const day = S.days[d]; if (!day) return `<tr><td>${niceDate(d)}</td><td colspan="5" class="muted">Not logged</td></tr>`;
    const s = dStats(day), a = aggregate([day]);
    const top = Object.entries(a.types).filter(([, v]) => v.w).sort((x, y) => y[1].w - x[1].w)[0];
    const tag = Object.entries(a.tags).sort((x, y) => y[1] - x[1])[0];
    const key = top && top[1].w >= 2 ? top[0] : tag ? tag[0] : top ? top[0] : null;
    const tip = key ? (TYPE_TIPS[key] || TAGS[key]) : "Clean day. Repeat the routine.";
    const mins = day.passages.map(p => +p.minutes || 0).filter(Boolean);
    return `<tr class="click" data-open="${d}"><td>${niceDate(d)}</td><td class="num">${s.q - s.w}/${s.q}</td><td class="num">${fmtBand(band(s.acc))}</td><td class="num">${mins.length ? mins.join(" + ") + "m" : "–"}</td><td>${esc(key ? mainIssue([day]) : "None")}</td><td class="muted" style="min-width:240px">${esc(tip.split(". ")[0] + ".")}</td></tr>`;
  }).join("")}</tbody></table>`;

  renderWeekAnalysis(A, P, days);
  renderReport();
}
function renderWeekAnalysis(A, P, days){
  if (!A.passages) { $("#wAnalysis").innerHTML = `<h3>Key problems this week</h3><div class="empty"><strong>Nothing logged this week</strong><span>Zokir analyses your week once you log passages. Aim for ${SET.goal} a day, ${SET.goal * 7} a week.</span><button class="btn primary" data-go="today">Log passages</button></div>`; return; }
  const items = [], strategies = new Map();
  const weak = Object.entries(A.types).filter(([, v]) => v.w >= 2 || (v.q >= 3 && v.w / v.q >= .35)).sort((a, b) => b[1].w - a[1].w).slice(0, 3);
  weak.forEach(([t, v]) => { items.push(["bad", `<strong>${esc(t)}</strong> cost you ${v.w} marks out of ${v.q} (${Math.round(v.w / v.q * 100)}% error rate).`]); strategies.set(t, TYPE_TIPS[t]); });
  const tags = Object.entries(A.tags).sort((a, b) => b[1] - a[1]).slice(0, 3);
  tags.forEach(([t, n]) => { items.push([n >= 3 ? "bad" : "warn", `<strong>${esc(t)}</strong> came up in ${n} passage${n > 1 ? "s" : ""}.`]); strategies.set(t, TAGS[t]); });
  if (A.over) { items.push(["warn", `<strong>Timing:</strong> ${A.over} of ${A.passages} passages went over 20 minutes (average ${A.avgMin.toFixed(1)} min).`]); strategies.set("Ran out of time", TAGS["Ran out of time"]); }
  if (A.passages < SET.goal * 5) items.push(["warn", `<strong>Consistency:</strong> ${A.passages} of ${SET.goal * 7} passages done. Missed days slow your progress more than low scores do.`]);
  if (P.acc != null && A.acc != null) { const d = Math.round((A.acc - P.acc) * 100); items.push([d >= 0 ? "good" : "bad", d >= 0 ? `Accuracy rose ${d} points from last week (${pct(P.acc)} → ${pct(A.acc)}).` : `Accuracy fell ${-d} points from last week (${pct(P.acc)} → ${pct(A.acc)}). Look at which types got worse.`]); }
  const best = Object.entries(A.types).filter(([, v]) => v.q >= 4).sort((a, b) => a[1].w / a[1].q - b[1].w / b[1].q)[0];
  if (best) items.push(["good", `Strongest type: <strong>${esc(best[0])}</strong> (${best[1].q - best[1].w}/${best[1].q} correct).`]);
  const goal = A.acc == null ? null : Math.min(1, A.acc + .05);
  $("#wAnalysis").innerHTML = `<h3>Key problems this week</h3>
    <ul class="findings">${items.map(([c, t]) => `<li class="${c}"><span>${t}</span></li>`).join("")}</ul>
    ${strategies.size ? `<h4>Strategies to add next week</h4><div class="tipgrid">${[...strategies].slice(0, 4).map(([k, v]) => `<div class="tip"><strong>${esc(k)}</strong><span>${esc(v)}</span></div>`).join("")}</div>` : ""}
    ${goal != null ? `<p style="margin:0"><span class="eyebrow">Target for next week</span><br>Reach <span class="hl mono">${pct(goal)}</span> accuracy (≈ band ${fmtBand(band(goal))}) with all 14 passages done${weak[0] ? `, and drill <strong>${esc(weak[0][0])}</strong> with one extra set midweek` : ""}.</p>` : ""}`;
}
function md(text){
  const lines = esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").split("\n");
  let h = "", inList = false;
  for (const raw of lines) {
    const l = raw.trim();
    if (/^[-*] /.test(l)) { if (!inList) { h += "<ul>"; inList = true; } h += `<li>${l.slice(2)}</li>`; continue; }
    if (inList) { h += "</ul>"; inList = false; }
    if (/^#{1,4} /.test(l)) h += `<h4>${l.replace(/^#+ /, "")}</h4>`;
    else if (l) h += `<p>${l}</p>`;
  }
  return h + (inList ? "</ul>" : "");
}
function renderReport(){
  if (aiRunning) return;
  const r = S.reports[weekStart];
  $("#aiOut").innerHTML = r ? `<span class="muted" style="font-size:12px">Written ${new Date(r.createdAt).toLocaleString()}</span>${md(r.text)}` : `<p class="muted">No report yet for this week. ${S.sample ? "Press the button once you've logged a few days." : ""}</p>`;
  $("#askZokir").textContent = r ? "Rewrite report" : "Write my weekly report";
}
let aiRunning = false, aiCtl;
$("#askZokir").addEventListener("click", async () => {
  if (!S.sample) return;
  const dates = weekDays(weekStart), days = dates.map(d => S.days[d]).filter(Boolean);
  if (!days.length) return toast("Log at least one day this week first");
  const A = aggregate(days), P = aggregate(weekDays(addDays(weekStart, -7)).map(d => S.days[d]).filter(Boolean));
  const data = {
    week_start: weekStart, passages_done: A.passages, target_passages: SET.goal * 7, accuracy: pct(A.acc), est_band: band(A.acc),
    last_week_accuracy: pct(P.acc), avg_minutes_per_passage: A.avgMin, passages_over_20_min: A.over,
    mistakes_by_type: A.types, problem_tags: A.tags,
    days: dates.filter(d => S.days[d]).map(d => ({ date: d, passages: S.days[d].passages.map(p => ({ title: p.title, minutes: p.minutes, rows: p.rows, problems: p.problems, notes: p.notes })) })),
    vocab: { total: Object.keys(S.words).length, mastered: Object.values(S.words).filter(w => w.status === "mastered").length }
  };
  const prompt = `You are Zokir, a strict but encouraging IELTS Academic Reading coach. Below is one week of a student's practice log as JSON. Each day the student aims for ${SET.goal} passages and sometimes adds extra ones (20 minutes per passage is the target). "rows" list question types with number of questions (q) and wrong answers.

Write a weekly coach report in Markdown, under 450 words, addressed to the student as "you". Use exactly these sections:
## Week summary (2-3 sentences with the key numbers)
## Key problems (top 3, each with the evidence from the data and why it happens)
## Day by day (one bullet per logged day: date, score, that day's main issue)
## Strategies to add next week (4-5 specific, actionable IELTS reading techniques tied to the problems, plus a simple daily plan)
## Vocabulary focus (one short suggestion)
Use only "##" headings, "-" bullets and **bold**. No tables.

DATA:
${JSON.stringify(data)}`;
  aiRunning = true; aiCtl = new AbortController();
  $("#askZokir").disabled = true; $("#stopZokir").hidden = false;
  $("#aiOut").innerHTML = `<p class="muted">Zokir is reviewing your week… this can take up to a minute.</p>`;
  try {
    const { text } = await S.sample(prompt, { signal: aiCtl.signal, cache: false, onText: ({ text }) => { $("#aiOut").innerHTML = md(text); } });
    aiRunning = false;
    try { await S.db.doc("reports/" + weekStart).set({ week: weekStart, text, createdAt: new Date().toISOString() }); toast("Report saved"); }
    catch { toast("Report written, but it couldn't be saved"); }
  } catch (e) {
    aiRunning = false;
    const msg = { cancelled: "Stopped.", not_granted: "Add your Claude API key in Settings.", bad_key: "Your API key was rejected. Check it in Settings.", offline: "Couldn't reach Claude. Check your internet connection.", rate_limited: "Too many requests right now. Try again in a few minutes.", sampling_disabled: "Written reports aren't available for this account." }[e?.code] || "Zokir couldn't finish the report. Try again.";
    $("#aiOut").innerHTML = (e?.text ? md(e.text) : "") + `<p class="muted">${esc(msg)}</p>`;
  }
  $("#askZokir").disabled = false; $("#stopZokir").hidden = true;
});
$("#stopZokir").addEventListener("click", () => aiCtl?.abort());
$("#wPrev").addEventListener("click", () => { weekStart = addDays(weekStart, -7); renderWeek(); });
$("#wNext").addEventListener("click", () => { weekStart = addDays(weekStart, 7); renderWeek(); });
$("#wNow").addEventListener("click", () => { weekStart = mondayOf(today); renderWeek(); });

// ---------- vocabulary ----------
let editId = null;
function wordList(){ return Object.entries(S.words).map(([id, w]) => ({ id, ...w })).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")); }
function renderVocab(){
  const all = wordList(), c = s => all.filter(w => (w.status || "new") === s).length;
  $("#vStats").innerHTML = [["Total words", all.length], ["New", c("new")], ["Learning", c("learning")], ["Mastered", c("mastered")]]
    .map(([k, v]) => `<div class="stat"><span class="eyebrow">${k}</span><span class="v">${v}</span></div>`).join("");
  const q = $("#vSearch").value.trim().toLowerCase(), f = $("#vFilter").value;
  const list = all.filter(w => (f === "all" || (w.status || "new") === f) && (!q || [w.word, w.definition, w.translation].join(" ").toLowerCase().includes(q)));
  if (!all.length) { $("#vTable").innerHTML = `<div class="empty"><strong>Your word list is empty</strong><span>Add unknown words from each passage using the form above. Then drill them in Practice.</span></div>`; return; }
  $("#vTable").innerHTML = list.length ? `<table class="wlist"><thead><tr><th>Word</th><th>Definition</th><th>Translation</th><th>Status</th><th class="num">Practice</th><th></th></tr></thead><tbody>${list.map(w => {
    const st = w.status || "new", tot = (w.right || 0) + (w.wrongCount || 0);
    return `<tr><td>${esc(w.word)}${w.example ? `<div class="muted" style="font-weight:400;font-size:13px;font-style:italic">${esc(w.example)}</div>` : ""}</td><td>${esc(w.definition || "–")}</td><td>${esc(w.translation || "–")}</td>
      <td><span class="pill ${st === "mastered" ? "good" : st === "learning" ? "warn" : "info"}">${st}</span></td>
      <td class="num">${tot ? `${w.right || 0}/${tot}` : "–"}</td>
      <td style="white-space:nowrap"><button class="btn ghost small" data-wedit="${w.id}">Edit</button><button class="btn ghost small danger" data-wdel="${w.id}">Delete</button></td></tr>`;
  }).join("")}</tbody></table>` : `<p class="muted" style="margin:0">No words match.</p>`;
}
$("#vSearch").addEventListener("input", renderVocab);
$("#vFilter").addEventListener("change", renderVocab);
function resetForm(){ editId = null; $("#vForm").reset(); $("#vFormTitle").textContent = "Add a word"; $("#vSubmit").textContent = "Add word"; $("#vCancel").hidden = true; }
$("#vCancel").addEventListener("click", resetForm);
$("#vForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!S.db) return toast("Saving isn't available in this view");
  const body = { word: $("#vWord").value.trim(), translation: $("#vTrans").value.trim(), definition: $("#vDef").value.trim(), example: $("#vEx").value.trim(), source: $("#vSrc").value.trim() };
  if (!body.word) return;
  if (!body.definition && !body.translation) return toast("Add a definition or a translation so you can practise it");
  const dupe = !editId && wordList().find(w => w.word.toLowerCase() === body.word.toLowerCase());
  if (dupe) return toast(`"${body.word}" is already in your list`);
  try {
    if (editId) await S.db.doc("words/" + editId).update(body);
    else await S.db.collection("words").add({ ...body, status: "new", right: 0, wrongCount: 0, streak: 0, createdAt: new Date().toISOString() });
    toast(editId ? "Word updated" : "Word added"); resetForm(); $("#vWord").focus();
  } catch { toast("Couldn't save the word"); }
});
let wdelArmed = null;
$("#vTable").addEventListener("click", async e => {
  const ed = e.target.closest("[data-wedit]"), dl = e.target.closest("[data-wdel]");
  if (ed) { const w = S.words[ed.dataset.wedit]; editId = ed.dataset.wedit; $("#vWord").value = w.word || ""; $("#vTrans").value = w.translation || ""; $("#vDef").value = w.definition || ""; $("#vEx").value = w.example || ""; $("#vSrc").value = w.source || "";
    $("#vFormTitle").textContent = "Edit word"; $("#vSubmit").textContent = "Save changes"; $("#vCancel").hidden = false; $("#vForm").scrollIntoView({ behavior: "smooth", block: "start" }); }
  if (dl) {
    if (wdelArmed !== dl.dataset.wdel) { wdelArmed = dl.dataset.wdel; dl.textContent = "Confirm"; setTimeout(() => { if (wdelArmed === dl.dataset.wdel) { wdelArmed = null; dl.textContent = "Delete"; } }, 3000); return; }
    wdelArmed = null; try { await S.db.doc("words/" + dl.dataset.wdel).delete(); toast("Word deleted"); } catch { toast("Couldn't delete"); }
  }
});

// ---------- practice ----------
const MODES = {
  def2word: { label: "Definition → word", desc: "You see the English definition. Write the word.", need: w => w.definition },
  tr2word: { label: "Translation → word", desc: "You see the translation. Write the English word.", need: w => w.translation },
  word2tr: { label: "Word → translation", desc: "You see the English word. Write the translation in your language.", need: w => w.translation },
  word2def: { label: "Word → definition (choose)", desc: "You see the word. Pick the right definition from four.", need: w => w.definition },
  sentence: { label: "Write a sentence", desc: "Use the word in your own sentence. Zokir checks the meaning and grammar.", need: () => true }
};
let mode = "def2word", run = null;
function renderPracticeSetup(){
  $("#pModes").innerHTML = Object.entries(MODES).map(([k, m]) => `<button class="chip" data-mode="${k}" aria-pressed="${k === mode}" ${k === "sentence" && !S.sample ? "disabled" : ""}>${m.label}</button>`).join("");
  $("#pModeDesc").textContent = MODES[mode].desc + (mode === "sentence" && !S.sample ? " (Add a Claude API key in Settings to use this.)" : "");
  const pool = wordList().filter(MODES[mode].need);
  const need = mode === "word2def" ? 4 : 1;
  $("#pPool").textContent = pool.length >= need ? `${pool.length} word${pool.length > 1 ? "s" : ""} available` : mode === "word2def" ? "Needs at least 4 words with definitions" : mode.includes("tr") ? "Add translations to your words to use this drill" : "Add words first";
  $("#pStart").disabled = pool.length < need || (mode === "sentence" && !S.sample);
}
$("#pModes").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (!b) return; mode = b.dataset.mode; renderPracticeSetup(); });
const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
function lev(a, b){ const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1)); return d[m][n]; }
function grade(answer, target){
  const a = norm(answer); const opts = String(target).split(/[,;/]/).map(norm).filter(Boolean);
  if (opts.includes(a)) return "right";
  if (a.length > 3 && opts.some(o => lev(a, o) <= (o.length > 7 ? 2 : 1))) return "close";
  return "wrong";
}
$("#pStart").addEventListener("click", () => {
  const pool = wordList().filter(MODES[mode].need);
  const score = w => (w.status === "mastered" ? 100 : 0) + (w.streak || 0) * 10 - (w.wrongCount || 0) * 3 + Math.random() * 8;
  const queue = pool.sort((a, b) => score(a) - score(b)).slice(0, 10).map(w => w.id);
  run = { mode, queue, i: 0, right: 0, done: false, answered: false };
  $("#pSetup").hidden = true; $("#pRun").hidden = false; renderQ();
});
async function record(id, ok){
  const w = S.words[id]; if (!w || !S.db) return;
  const streak = ok ? (w.streak || 0) + 1 : 0;
  const status = streak >= 3 ? "mastered" : "learning";
  const pr = S.practice[today] || { answers: 0, right: 0 };
  const next = { date: today, answers: pr.answers + 1, right: pr.right + (ok ? 1 : 0) };
  S.practice[today] = next;
  writeQ = writeQ.then(async () => {
    try { await S.db.doc("words/" + id).update({ right: (w.right || 0) + (ok ? 1 : 0), wrongCount: (w.wrongCount || 0) + (ok ? 0 : 1), streak, status, lastPracticed: new Date().toISOString() }); } catch {}
    try { await S.db.doc("practice/" + today).set(next); } catch {}
  });
}
let writeQ = Promise.resolve();
function renderQ(){
  const el = $("#pRun");
  if (run.i >= run.queue.length) {
    el.innerHTML = `<span class="eyebrow">Round complete</span><div class="prompt">${run.right} / ${run.queue.length} correct</div>
      <p class="muted" style="margin:0">Words reach <strong>mastered</strong> after 3 correct answers in a row. A mistake sends them back to learning.</p>
      <div class="row"><button class="btn primary" id="pAgain">New round</button><button class="btn" id="pBack">Change drill</button></div>`;
    $("#pAgain").onclick = () => { $("#pStart").click(); };
    $("#pBack").onclick = () => { run = null; $("#pRun").hidden = true; $("#pSetup").hidden = false; renderPracticeSetup(); };
    return;
  }
  const w = { id: run.queue[run.i], ...S.words[run.queue[run.i]] };
  run.answered = false;
  const head = `<div class="row between"><span class="eyebrow">${MODES[run.mode].label} · ${run.i + 1} of ${run.queue.length}</span><button class="btn ghost small" id="pQuit">End round</button></div>
    <div class="progress"><i style="width:${run.i / run.queue.length * 100}%"></i></div>`;
  let body = "";
  if (run.mode === "word2def") {
    const others = wordList().filter(o => o.id !== w.id && o.definition).sort(() => Math.random() - .5).slice(0, 3).map(o => o.definition);
    const opts = [...others, w.definition].sort(() => Math.random() - .5);
    body = `<div class="prompt">${esc(w.word)}</div><div class="choices">${opts.map(o => `<button class="choice" data-c="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
  } else {
    const prompt = run.mode === "def2word" ? w.definition : run.mode === "tr2word" ? w.translation : w.word;
    const hint = run.mode === "def2word" || run.mode === "tr2word" ? `Starts with "${esc(w.word[0])}", ${w.word.length} letters` : run.mode === "word2tr" ? "Write the translation" : "Write one sentence that shows you know the meaning";
    body = `<div class="prompt">${esc(prompt)}</div><span class="muted" style="font-size:13px">${hint}</span>
      <form id="pForm" class="row" autocomplete="off">${run.mode === "sentence" ? `<textarea id="pAns" style="flex:1 1 100%" rows="2" placeholder="Your sentence using “${esc(w.word)}”"></textarea>` : `<input id="pAns" style="flex:1 1 220px" placeholder="Your answer" autocapitalize="off" spellcheck="false">`}
      <button class="btn primary" type="submit">Check</button><button class="btn ghost" type="button" id="pSkip">I don't know</button></form>`;
  }
  el.innerHTML = head + body + `<div id="pFb" class="plain"></div>`;
  $("#pQuit").onclick = () => { run.queue = run.queue.slice(0, run.i); renderQ(); };
  const ans = $("#pAns"); if (ans) ans.focus();
  if (run.mode === "word2def") {
    el.querySelectorAll(".choice").forEach(b => b.onclick = () => {
      if (run.answered) return; run.answered = true;
      const ok = b.dataset.c === w.definition;
      el.querySelectorAll(".choice").forEach(x => { x.disabled = true; if (x.dataset.c === w.definition) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      finish(w, ok, ok ? "Correct." : "Not quite. The right definition is highlighted.");
    });
  } else {
    $("#pSkip").onclick = () => { if (!run.answered) { run.answered = true; finish(w, false, "No problem. Here is the answer."); } };
    $("#pForm").onsubmit = async e => {
      e.preventDefault(); if (run.answered) return;
      const v = $("#pAns").value.trim(); if (!v) return;
      run.answered = true;
      if (run.mode === "sentence") return checkSentence(w, v);
      const target = run.mode === "word2tr" ? w.translation : w.word;
      const g = grade(v, target);
      finish(w, g !== "wrong", g === "right" ? "Correct." : g === "close" ? `Accepted, but check the spelling: <strong>${esc(target)}</strong>.` : `Not quite. You wrote “${esc(v)}”.`);
    };
  }
}
async function checkSentence(w, sentence){
  $("#pFb").innerHTML = `<p class="muted" style="margin:0">Zokir is checking…</p>`;
  try {
    const r = await S.sample.json(`You are an IELTS tutor. The student must use the word "${w.word}"${w.definition ? ` (meaning: ${w.definition})` : ""} correctly in a sentence. Student's sentence: "${sentence}". Reply with only JSON: {"ok": boolean (true if the word is used with the right meaning and the grammar around it is acceptable), "feedback": "one or two short sentences of feedback", "better": "an improved version of the sentence"}`, { modelTier: "quick", cache: false });
    finish(w, !!r?.ok, `${esc(r?.feedback || "")}${r?.better ? `<br><span class="muted">Better: “${esc(r.better)}”</span>` : ""}`);
  } catch (e) {
    finish(w, null, e?.code === "not_granted" ? "Add or check your Claude API key in Settings to use sentence checks." : "Couldn't check that sentence. It wasn't counted.");
  }
}
function finish(w, ok, msg){
  if (ok === true) run.right++;
  if (ok !== null) record(w.id, ok);
  const reveal = `<div class="tip"><strong>${esc(w.word)}</strong>${w.definition ? `<span>${esc(w.definition)}</span>` : ""}${w.translation ? `<span class="muted">${esc(w.translation)}</span>` : ""}${w.example ? `<em class="muted">${esc(w.example)}</em>` : ""}</div>`;
  $("#pFb").innerHTML = `<span class="${ok ? "answer-ok" : ok === false ? "answer-bad" : "muted"}">${ok ? "✓ " : ok === false ? "✗ " : ""}</span><span>${msg}</span>${reveal}<div><button class="btn primary" id="pNext">${run.i + 1 < run.queue.length ? "Next word" : "See results"}</button></div>`;
  const n = $("#pNext"); n.focus(); n.onclick = () => { run.i++; renderQ(); };
}

// ---------- gamification ----------
const XPV = { passage: 20, correct: 2, extra: 10, clock: 5, set: 15, word: 3, practice: 2, practice10: 10, perfect: 25, report: 10,
  lsection: 15, lset: 15, task1: 30, task2: 45, wtarget: 10, wassess: 5, wset: 15 };
const TITLES = ["Seedling","Sprout","Note Taker","Skimmer","Active Listener","Paraphraser","Essay Builder","Band 6 Candidate","Band 7 Candidate","Band 7.5 Achiever","Band 8 Achiever","Band 9 Sage"];
const lvlNeed = L => 75 * L * (L - 1);
const levelFor = xp => { let L = 1; while (xp >= lvlNeed(L + 1)) L++; return L; };
const titleFor = L => TITLES[Math.min(L, TITLES.length) - 1];
const localDay = isoStr => { try { return iso(new Date(isoStr)); } catch { return ""; } };
const ICON = {
  leaf: '<path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19Zm0 0 7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9Z" fill="currentColor"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v4l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4Zm16 0h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  target: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  check: '<path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="5" height="7" rx="2" fill="currentColor"/><rect x="16" y="14" width="5" height="7" rx="2" fill="currentColor"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/>',
  play: '<path d="M8 5v14l11-7Z" fill="currentColor"/>'
};
const svgI = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

function wordsOn(d){ return Object.values(S.words).filter(w => w.source !== "Starter list" && localDay(w.createdAt) === d).length; }
// Goals in force on a date. Past dates use the goal history so changing a goal never rewrites the past.
function goalsOn(d){
  if (d >= today) return { r: SET.goal, l: SET.listenGoal, w: SET.writeGoal };
  const g = (SET.goalLog || []).filter(x => x.from <= d).pop();
  return g ? { r: g.r, l: g.l, w: g.w } : { r: SET.goal, l: 0, w: 0 };
}
function noteGoalChange(){
  const log = (SET.goalLog || []).filter(x => x.from !== today);
  log.push({ from: today, r: SET.goal, l: SET.listenGoal, w: SET.writeGoal });
  SET.goalLog = log.sort((a, b) => a.from.localeCompare(b.from));
}
const readFull = d => !!S.days[d] && dStats(S.days[d]).done >= goalOf(d);
const listenFull = d => { const g = goalsOn(d).l; return g > 0 && lDone(d) >= g; };
const writeFull = d => { const g = goalsOn(d).w; return g > 0 && wDone(d) >= g; };
const goalDay = d => readFull(d) || listenFull(d) || writeFull(d);

function quests(d){
  const G = goalsOn(d), rg = goalOf(d), day = S.days[d];
  const done = (day ? day.passages.map(pStats) : []).filter(p => p.done);
  const pr = S.practice[d] || { answers: 0, right: 0 }, wn = wordsOn(d);
  const base = done.slice(0, rg), extra = done.slice(rg);
  const baseXP = base.reduce((a, p) => a + XPV.passage + XPV.correct * p.c, 0);
  const q = [];
  const add = (o) => { o.xp = o.earned || o.potential || 0; q.push(o); };
  add({ id: "read", skill: "Reading", label: `Read ${rg} passage${rg > 1 ? "s" : ""}`, done: done.length >= rg,
    note: base.length ? `${Math.min(done.length, rg)}/${rg} · ${base.map(p => p.c + "/" + p.q).join(" · ")}` : `0/${rg} · +${XPV.correct} XP per correct answer`,
    earned: baseXP + (done.length >= rg ? XPV.set : 0), potential: rg * XPV.passage + XPV.set });
  add({ id: "clock", skill: "Reading", label: "Beat the clock: a passage in 20 min or less", done: done.some(p => p.min > 0 && p.min <= 20), potential: XPV.clock });
  q.at(-1).earned = q.at(-1).done ? XPV.clock : 0;
  const ld = lDone(d), lx = lXP(d);
  if (G.l > 0) add({ id: "listen", skill: "Listening", label: `Listen to ${G.l} section${G.l > 1 ? "s" : ""}`, done: ld >= G.l,
    note: `${Math.min(ld, G.l)}/${G.l} done`, earned: lx + (ld >= G.l ? XPV.lset : 0), potential: G.l * XPV.lsection + XPV.lset });
  else if (lx) add({ id: "listenx", skill: "Listening", bonus: true, done: true, label: "Listening practice", earned: lx });
  const wd = wDone(d), wx = wXP(d);
  if (G.w > 0) add({ id: "write", skill: "Writing", label: `Write ${G.w} task${G.w > 1 ? "s" : ""}`, done: wd >= G.w,
    note: `${Math.min(wd, G.w)}/${G.w} written`, earned: wx + (wd >= G.w ? XPV.wset : 0), potential: G.w * XPV.task2 + XPV.wset });
  else if (wx) add({ id: "writex", skill: "Writing", bonus: true, done: true, label: "Writing practice", earned: wx });
  add({ id: "words", skill: "Vocabulary", label: "Collect 3 new words", done: wn >= 3, note: `${Math.min(wn, 3)}/3 added`, earned: wn * XPV.word, potential: 3 * XPV.word });
  add({ id: "prac", skill: "Vocabulary", label: "Practise 10 words", done: pr.answers >= 10, note: `${Math.min(pr.answers, 10)}/10 answered`,
    earned: pr.right * XPV.practice + (pr.answers >= 10 ? XPV.practice10 : 0), potential: XPV.practice10 });
  const perfect = q.filter(x => !x.bonus).every(x => x.done);
  add({ id: "perfect", label: "Perfect day: finish every quest", done: perfect, earned: perfect ? XPV.perfect : 0, potential: XPV.perfect });
  if (extra.length) add({ id: "extra", skill: "Reading", bonus: true, done: true, label: `Extra mile: ${extra.length} bonus passage${extra.length > 1 ? "s" : ""}`, note: "Beyond your daily goal",
    earned: extra.reduce((a, p) => a + XPV.passage + XPV.extra + XPV.correct * p.c, 0) });
  return q;
}
const dayXP = d => quests(d).reduce((a, x) => a + (x.earned || 0), 0);
function activeDates(){
  const set = new Set([...Object.keys(S.days), ...Object.keys(S.practice), ...Object.keys(S.listening), ...Object.keys(S.writing)]);
  Object.values(S.words).forEach(w => { if (w.source !== "Starter list" && w.createdAt) set.add(localDay(w.createdAt)); });
  return [...set].filter(Boolean).sort();
}
function streaks(){
  let cur = 0, d = goalDay(today) ? today : addDays(today, -1);
  while (goalDay(d)) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const x of activeDates()) {
    if (!goalDay(x)) { run = 0; prev = x; continue; }
    run = run && prev && addDays(prev, 1) === x ? run + 1 : 1;
    best = Math.max(best, run); prev = x;
  }
  return { cur, best: Math.max(best, cur), alive: goalDay(today) };
}
function game(){
  const dates = activeDates();
  const xp = dates.reduce((a, d) => a + dayXP(d), 0) + Object.keys(S.reports).length * XPV.report;
  const L = levelFor(xp);
  return { xp, L, title: titleFor(L), from: lvlNeed(L), to: lvlNeed(L + 1), st: streaks(), dates };
}
function weekAgg(start){ return aggregate(weekDays(start).map(d => S.days[d]).filter(Boolean)); }
function badgeList(g){
  const allDays = Object.values(S.days), ps = allDays.flatMap(d => d.passages.map(pStats)).filter(p => p.done);
  const A = aggregate(allDays), words = Object.values(S.words);
  const weeks = [...new Set(Object.keys(S.days).map(mondayOf))];
  const wk = weeks.map(weekAgg), goal7 = SET.goal * 7;
  const typ = t => A.types[t] || { q: 0, w: 0 };
  const hd = typ("Matching headings"), tf = typ("True / False / Not Given");
  const comeback = weeks.some(w => { const a = weekAgg(w), b = weekAgg(addDays(w, -7)); return a.acc != null && b.acc != null && a.acc - b.acc >= .1; });
  const perfectDay = g.dates.some(d => quests(d).find(x => x.id === "perfect").done);
  const mastered = words.filter(w => w.status === "mastered").length;
  const maxWeek = wk.length ? Math.max(...wk.map(a => a.passages)) : 0;
  const maxDay = Math.max(0, ...allDays.map(d => dStats(d).done));
  const extraDay = Object.keys(S.days).some(d => dStats(S.days[d]).done > goalOf(d));
  const ls = Object.values(S.listening).flatMap(d => (d.sections || []).map(pStats)).filter(p => p.done);
  const wt = Object.keys(S.writing).flatMap(d => wTasks(d).map(tStats)), bestBand = Math.max(0, ...wt.map(t => t.overall || 0));
  const onTarget = wt.filter(t => t.words >= t.target).length;
  const allParts = Object.keys(S.listening).map(mondayOf).some(w => { const p = lWeek(w).parts; return [1, 2, 3, 4].every(k => p[k]); });
  const triple = g.dates.some(d => S.days[d] && dStats(S.days[d]).done && lDone(d) && wDone(d));
  return [
    ["first", "leaf", "First Leaf", "Log your first passage", ps.length >= 1, `${Math.min(ps.length, 1)}/1`],
    ["set", "book", "Full Set", "Finish your reading goal in one day", Object.keys(S.days).some(readFull), ""],
    ["extra", "plus", "Extra Mile", "Read more passages than your daily goal", extraDay, ""],
    ["marathon", "plus", "Marathon", "Read 5 passages in one day", maxDay >= 5, `${Math.min(maxDay, 5)}/5`],
    ["s3", "flame", "Kindling", "Reach a 3-day streak", g.st.best >= 3, `${Math.min(g.st.best, 3)}/3`],
    ["s7", "flame", "Week of Fire", "Reach a 7-day streak", g.st.best >= 7, `${Math.min(g.st.best, 7)}/7`],
    ["s30", "flame", "Evergreen", "Reach a 30-day streak", g.st.best >= 30, `${Math.min(g.st.best, 30)}/30`],
    ["clean", "star", "Clean Sheet", "Get every answer right in a passage", ps.some(p => p.w === 0 && p.q >= 10), ""],
    ["speed", "clock", "Beat the Clock", "Score 80%+ in 17 minutes or less", ps.some(p => p.acc >= .8 && p.min > 0 && p.min <= 17), ""],
    ["perfectday", "star", "Perfect Day", "Finish every daily quest", perfectDay, ""],
    ["fullweek", "target", "Full Week", `Do ${goal7} passages in one week`, maxWeek >= goal7, `${Math.min(goal7, maxWeek)}/${goal7}`],
    ["band7", "target", "Band 7 Week", "75%+ reading accuracy over 10+ passages in a week", wk.some(a => a.passages >= 10 && a.acc >= .75), ""],
    ["headings", "book", "Heading Hunter", "90%+ on 20+ Matching headings questions", hd.q >= 20 && (hd.q - hd.w) / hd.q >= .9, `${Math.min(hd.q, 20)}/20 Qs`],
    ["tfng", "check", "Truth Seeker", "85%+ on 30+ True / False / Not Given questions", tf.q >= 30 && (tf.q - tf.w) / tf.q >= .85, `${Math.min(tf.q, 30)}/30 Qs`],
    ["comeback", "leaf", "Comeback", "Raise weekly reading accuracy by 10 points", comeback, ""],
    ["listen1", "headphones", "First Listen", "Log your first listening section", ls.length >= 1, ""],
    ["sharp", "headphones", "Sharp Ears", "Get every answer right in a listening section", ls.some(p => p.w === 0 && p.q >= 10), ""],
    ["parts", "headphones", "Full Test Coverage", "Practise all four listening parts in one week", allParts, ""],
    ["essay1", "pen", "First Draft", "Log your first writing task", wt.length >= 1, ""],
    ["count", "pen", "Word Count Pro", "Reach the word minimum in 5 tasks", onTarget >= 5, `${Math.min(onTarget, 5)}/5`],
    ["writer7", "pen", "Band 7 Writer", "Score band 7 or higher on a writing task", bestBand >= 7, ""],
    ["triple", "star", "Triple Threat", "Read, listen and write on the same day", triple, ""],
    ["w25", "leaf", "Word Gatherer", "Collect 25 words", words.length >= 25, `${Math.min(words.length, 25)}/25`],
    ["w100", "leaf", "Word Orchard", "Collect 100 words", words.length >= 100, `${Math.min(words.length, 100)}/100`],
    ["m10", "star", "Deep Roots", "Master 10 words", mastered >= 10, `${Math.min(10, mastered)}/10`]
  ].map(([id, icon, name, desc, ok, prog]) => ({ id, icon, name, desc, ok: !!ok, prog }));
}
function skillRow(icon, name, n, goal7, extra, tab){
  const f = goal7 ? Math.min(1, n / goal7) : 0;
  return `<button class="skillrow" data-go="${tab}"><span class="sic">${svgI(icon, 20)}</span>
    <span class="plain" style="gap:4px;min-width:0"><span class="row between" style="gap:8px"><strong>${name}</strong><span class="mono muted" style="font-size:12px">${goal7 ? `${n}/${goal7}` : `${n} done`}</span></span>
    <span class="xpbar thin"><i style="width:${Math.round(f * 100)}%"></i></span><span class="muted" style="font-size:12px">${extra}</span></span></button>`;
}
function renderHome(){
  const g = game();
  $("#gLvl").textContent = g.L;
  $("#gTitle").textContent = g.title;
  const hr = new Date().getHours();
  $("#gGreet").textContent = (hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening") + " · your IELTS garden";
  const frac = (g.xp - g.from) / (g.to - g.from);
  $("#gBar").style.width = Math.round(frac * 100) + "%";
  $("#gBarWrap").setAttribute("aria-valuenow", Math.round(frac * 100));
  $("#gXp").textContent = `${g.xp} XP · ${g.to - g.xp} XP to level ${g.L + 1} (${titleFor(g.L + 1)})`;
  $("#gStreak").textContent = g.st.cur;
  $("#gStreakBox").classList.toggle("cold", !g.st.cur);
  $("#gBest").textContent = g.st.cur && !g.st.alive ? "Meet any daily goal today to keep it" : `Best ${g.st.best}`;
  $("#hStreak").innerHTML = `<span style="color:var(--flame);display:inline-flex">${svgI("flame", 14)}</span>${g.st.cur} day${g.st.cur === 1 ? "" : "s"}`;
  $("#hLevel").innerHTML = `<span style="color:var(--xp);display:inline-flex">${svgI("star", 14)}</span>Lv ${g.L} · ${g.xp} XP`;

  const q = quests(today), base = q.filter(x => !x.bonus), doneN = base.filter(x => x.done).length;
  $("#qSum").textContent = `${doneN}/${base.length} done · +${dayXP(today)} XP today`;
  $("#quests").innerHTML = q.map(x => `<li class="quest${x.done ? " done" : ""}${x.bonus ? " bonus" : ""}"><span class="ck" style="color:var(--on-accent)">${svgI(x.bonus ? "plus" : "check", 16)}</span>
    <span class="plain" style="gap:0"><span class="qt">${x.skill ? `<span class="qskill">${x.skill}</span>` : ""}${esc(x.label)}</span>${x.note ? `<span class="muted" style="font-size:12px">${esc(x.note)}</span>` : ""}</span>
    <span class="xptag">+${x.xp} XP</span></li>`).join("");

  const ws = mondayOf(today), A = weekAgg(ws), LW = lWeek(ws), WW = wWeek(ws);
  $("#wkLabel").textContent = "Monday to Sunday";
  $("#wkSkills").innerHTML =
    skillRow("book", "Reading", A.passages, SET.goal * 7, A.passages ? `Accuracy ${pct(A.acc)} · band ≈ ${fmtBand(band(A.acc))}` : "No passages yet", "today") +
    skillRow("headphones", "Listening", LW.units, SET.listenGoal * 7, LW.q ? `Accuracy ${pct(LW.acc)} · band ≈ ${fmtBand(lband(LW.acc))}` : "No listening yet", "listen") +
    skillRow("pen", "Writing", WW.count, SET.writeGoal * 7, WW.count ? `${WW.count} task${WW.count > 1 ? "s" : ""}${WW.band ? ` · average band ${fmtBand(WW.band)}` : ""}` : "No writing yet", "write");

  const start = addDays(ws, -7 * 15); let cells = "";
  for (let i = 0; i < 16 * 7; i++) {
    const d = addDays(start, i);
    if (d > today) { cells += `<i style="visibility:hidden"></i>`; continue; }
    const s = S.days[d] ? dStats(S.days[d]).done : 0, l = lDone(d), w = wDone(d);
    const any = s || l || w || S.practice[d] || wordsOn(d);
    const lvl = any && quests(d).find(x => x.id === "perfect").done ? 3 : goalDay(d) ? 2 : any ? 1 : 0;
    cells += `<i class="${lvl ? "g" + lvl : ""}${d === today ? " today" : ""}" title="${niceDate(d)}: ${s} reading · ${l} listening · ${w} writing"></i>`;
  }
  $("#garden").innerHTML = cells;

  const bl = badgeList(g);
  $("#bCount").textContent = `${bl.filter(b => b.ok).length} of ${bl.length} earned`;
  $("#badges").innerHTML = bl.map(b => `<div class="badge ${b.ok ? "earned" : "locked"}"><span class="ic">${svgI(b.icon, 24)}</span><strong>${esc(b.name)}</strong><span>${esc(b.desc)}</span>${!b.ok && b.prog ? `<span class="mono">${esc(b.prog)}</span>` : ""}</div>`).join("");

  $("#xpRules").innerHTML = [
    ["Reading", `+${XPV.passage} per passage and ${XPV.correct} per correct answer, +${XPV.set} for your daily set, +${XPV.clock} for 20 min or less, +${XPV.extra} bonus per extra passage`],
    ["Listening", `+${XPV.lsection} per section and ${XPV.correct} per correct answer, +${XPV.lset} for your daily goal`],
    ["Writing", `+${XPV.task1} per Task 1, +${XPV.task2} per Task 2, +${XPV.wtarget} for reaching the word count, +${XPV.wassess} for logging a band, +${XPV.wset} for your daily goal`],
    ["Vocabulary", `+${XPV.word} per new word, +${XPV.practice} per correct practice answer, +${XPV.practice10} for 10 answers in a day`],
    ["Perfect day and reports", `+${XPV.perfect} when every quest is done, +${XPV.report} per weekly reading report`]
  ].map(([k, v]) => `<div class="tip"><strong>${k}</strong><span>${v}</span></div>`).join("");
  return g;
}

// rewards: level-ups and new badges are announced once (remembered in app storage)
const store = {
  get(k){ try { return JSON.parse(localStorage.getItem("overielts." + k)); } catch { return null; } },
  set(k, v){ try { localStorage.setItem("overielts." + k, JSON.stringify(v)); } catch {} }
};
let lastXP = null;
function checkRewards(g){
  const earned = badgeList(g).filter(b => b.ok);
  if (lastXP != null && g.xp > lastXP) toast(`+${g.xp - lastXP} XP`, true);
  lastXP = g.xp;
  const seenL = store.get("level"), seenB = store.get("badges");
  store.set("level", g.L); store.set("badges", earned.map(b => b.id));
  if (seenL == null || !Array.isArray(seenB)) return;
  const fresh = earned.filter(b => !seenB.includes(b.id));
  if (g.L > seenL) celebrate(`<span class="eyebrow">Level up</span><div class="lvl"><small>Level</small><b>${g.L}</b></div><h2>${esc(g.title)}</h2><p class="muted" style="margin:0">${g.xp} XP. Next: ${esc(titleFor(g.L + 1))} at ${g.to} XP.</p>${fresh.length ? `<p style="margin:0">New badge: <strong>${fresh.map(b => esc(b.name)).join(", ")}</strong></p>` : ""}`);
  else if (fresh.length) celebrate(`<span class="eyebrow">Badge earned</span><div class="badge earned" style="background:none;border:0"><span class="ic">${svgI(fresh[0].icon, 26)}</span></div><h2>${esc(fresh[0].name)}</h2><p class="muted" style="margin:0">${esc(fresh[0].desc)}</p>${fresh.length > 1 ? `<p style="margin:0">Also: ${fresh.slice(1).map(b => esc(b.name)).join(", ")}</p>` : ""}`);
}
function celebrate(html){
  const ov = $("#celebrate");
  $("#celebrateCard").innerHTML = html + `<button class="btn primary" id="celebrateOk">Keep growing</button>`;
  ov.hidden = false; $("#celebrateOk").focus();
  $("#celebrateOk").onclick = () => { ov.hidden = true; };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = $("#confetti"), ctx = cv.getContext("2d"), cs = getComputedStyle(document.documentElement);
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ["--xp", "--mark", "--leaf", "--flame", "--accent"].map(v => cs.getPropertyValue(v).trim());
  const P = Array.from({ length: 140 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, r: Math.random() * 6, s: 4 + Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  (function frame(t){
    ctx.clearRect(0, 0, cv.width, cv.height);
    P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += .08; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s / 2.2, 0, 0, 7); ctx.fill(); ctx.restore(); });
    if (t - t0 < 3000 && !ov.hidden) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}

// ---------- themes ----------
// Each theme: [bg, surface, sunk, ink, muted, line, accent, honey] for light and dark.
const THEMES = {
  garden:   { name: "Garden",   light: ["#F3EDE3","#FBF8F2","#EFE8DC","#2F2A23","#7A6F60","#E0D6C6","#5E7D4F","#E2B455"], dark: ["#1D1B17","#27241F","#211F1B","#EEE7DA","#A99F8F","#3A352D","#9CBD86","#E2B455"] },
  ocean:    { name: "Sea Glass", light: ["#EAF0F0","#F8FBFB","#E1E9EA","#1F2D33","#5E7178","#CFDCDE","#2F7A86","#E9B949"], dark: ["#12191C","#1A2428","#151E21","#E3ECEE","#93A6AC","#2A383D","#6CC0CC","#E9B949"] },
  lavender: { name: "Lavender", light: ["#F1EEF5","#FBFAFD","#E9E4F0","#2C2738","#706883","#DCD5E6","#7559A8","#E8B86A"], dark: ["#1A1720","#24202C","#1E1B25","#ECE7F3","#A79FB6","#37304A","#B79CF0","#E8B86A"] },
  clay:     { name: "Desert Clay", light: ["#F6ECE6","#FDF8F5","#F0E3DA","#33251F","#7E675C","#E6D3C8","#B35C3E","#E6B04E"], dark: ["#1F1815","#2A211D","#231B18","#F1E6DF","#B39E93","#3F312B","#E8916F","#E6B04E"] },
  sakura:   { name: "Sakura",   light: ["#F7EEF0","#FDF9FA","#F1E3E7","#35262B","#806770","#E8D3D9","#B4556F","#E5B65A"], dark: ["#201719","#2B2023","#241B1E","#F3E6EA","#B59CA4","#423037","#EE93AB","#E5B65A"] },
  graphite: { name: "Graphite", light: ["#EEEFF1","#FAFAFB","#E6E7EA","#1E2126","#646A74","#D6D8DD","#3B4A63","#E3B341"], dark: ["#141518","#1D1F23","#17191C","#E6E8EC","#9AA0AA","#2E3137","#9DB2D6","#E3B341"] }
};
const SEM = {
  light: { good: "#5B8A47", warn: "#BF8530", bad: "#B4573E", flame: "#D0753A", s3: "#4F7CAC" },
  dark:  { good: "#93C27C", warn: "#E0AE5A", bad: "#E08C72", flame: "#E89160", s3: "#8FB4DE" }
};
const darkMQ = matchMedia("(prefers-color-scheme: dark)");
function luminance(hex){
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
}
function applyTheme(){
  const dark = SET.mode === "dark" || (SET.mode === "system" && darkMQ.matches);
  const t = (THEMES[SET.theme] || THEMES.garden)[dark ? "dark" : "light"];
  const accent = /^#[0-9a-f]{6}$/i.test(SET.accent) ? SET.accent : t[6];
  const v = { bg: t[0], surface: t[1], sunk: t[2], ink: t[3], muted: t[4], line: t[5], accent, mark: t[7], xp: t[7], ...SEM[dark ? "dark" : "light"],
    "on-accent": luminance(accent) > .45 ? "#1E1C18" : "#FFFFFF",
    shadow: dark ? "0 1px 2px rgba(0,0,0,.25),0 6px 18px rgba(0,0,0,.2)" : "0 1px 2px rgba(60,45,25,.06),0 6px 18px rgba(60,45,25,.07)" };
  const r = document.documentElement;
  for (const [k, val] of Object.entries(v)) r.style.setProperty("--" + k, val);
  r.style.colorScheme = dark ? "dark" : "light";
  r.dataset.mode = dark ? "dark" : "light";
  window.overielts?.setZoom(SET.zoom);
}
darkMQ.addEventListener("change", applyTheme);

// ---------- local storage engine (same calls the app already uses) ----------
function makeLocalDB(initial, persist){
  const cols = initial.collections || (initial.collections = {});
  const subs = {};
  const snap = name => { const docs = Object.entries(cols[name] || {}).map(([id, d]) => ({ id, exists: true, data: () => d })); return { docs, size: docs.length, empty: !docs.length }; };
  const changed = name => { persist(); (subs[name] || []).forEach(cb => cb(snap(name))); };
  const clone = d => JSON.parse(JSON.stringify(d));
  const doc = path => {
    const [c, id] = path.split("/");
    return {
      get: async () => { const d = cols[c]?.[id]; return { id, exists: !!d, data: () => d }; },
      set: async d => { (cols[c] ||= {})[id] = clone(d); changed(c); },
      update: async d => { if (!cols[c]?.[id]) throw { code: "invalid_argument" }; cols[c][id] = { ...cols[c][id], ...clone(d) }; changed(c); },
      delete: async () => { if (cols[c]) delete cols[c][id]; changed(c); }
    };
  };
  const collection = name => ({
    doc: id => doc(name + "/" + (id || newId())),
    add: async d => { const id = newId(); await doc(name + "/" + id).set(d); return { id }; },
    onSnapshot: cb => { (subs[name] ||= []).push(cb); setTimeout(() => cb(snap(name))); return () => { subs[name] = subs[name].filter(f => f !== cb); }; }
  });
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return { doc, collection, raw: initial };
}

// ---------- Zokir (Claude API through the app) ----------
function makeSample(){
  const f = async (input, opts = {}) => {
    const prompt = typeof input === "string" ? input : input.map(m => m.content).join("\n\n");
    const model = opts.modelTier === "quick" ? "claude-haiku-5-5" : SET.model;
    const r = await window.overielts.ask({ prompt, model, maxTokens: opts.modelTier === "quick" ? 600 : 2500 });
    if (opts.signal?.aborted) throw { code: "cancelled" };
    if (r.error) throw { code: r.code || "upstream_error", message: r.error };
    opts.onText?.({ text: r.text, delta: r.text });
    return { text: r.text, truncated: r.stop === "max_tokens" };
  };
  f.json = async (input, opts) => {
    const { text } = await f(input, opts);
    const m = text.match(/[\[{][\s\S]*[\]}]/);
    try { return JSON.parse(m ? m[0] : text); } catch { throw { code: "invalid_json", text }; }
  };
  return f;
}
function setAI(on){
  S.sample = on ? makeSample() : null;
  $("#askZokir").hidden = !on;
  if (!on && !aiRunning) $("#aiOut").innerHTML = `<p class="muted">Add your Claude API key in <a href="#settings" data-go="settings">Settings</a> to get Zokir's written weekly reports. The analysis above works without it.</p>`;
  else renderReport();
  if (!run) renderPracticeSetup();
  renderKeyStatus();
  if (typeof refreshAIViews === "function") refreshAIViews();
}

// ---------- settings ----------
function saveSettings(){ S.db?.doc("settings/app").set(SET); }
function renderKeyStatus(){
  const el = $("#keyStatus"); if (!el) return;
  el.innerHTML = S.sample ? `<span class="pill good">Key saved</span> Weekly coach reports and sentence checks are on.` : `<span class="pill warn">No key</span> Everything else in OverIELTS works without one.`;
}
// [setting, skill, icon, unit, min, max]
const GOALDEF = [["goal", "Reading", "book", "passages", 1, 8], ["listenGoal", "Listening", "headphones", "sections", 0, 8], ["writeGoal", "Writing", "pen", "tasks", 0, 3]];
function renderGoals(){
  $("#goals").innerHTML = GOALDEF.map(([k, name, icon, unit, min, max]) => `<div class="goal"><div class="row" style="gap:10px"><span class="sic">${svgI(icon, 20)}</span><strong>${name}</strong></div>
    <div class="row" style="gap:10px"><button class="btn small" data-goal="${k}" data-d="-1" aria-label="Lower ${name} goal" ${SET[k] <= min ? "disabled" : ""}>−</button><span class="score">${SET[k]}</span><button class="btn small" data-goal="${k}" data-d="1" aria-label="Raise ${name} goal" ${SET[k] >= max ? "disabled" : ""}>+</button></div>
    <span class="muted" style="font-size:13px">${SET[k] ? `${unit} a day · ${SET[k] * 7} a week` : "Not part of your daily quests"}</span></div>`).join("");
}
function renderSettings(){
  $("#themes").innerHTML = Object.entries(THEMES).map(([k, t]) => {
    const dark = SET.mode === "dark" || (SET.mode === "system" && darkMQ.matches), c = t[dark ? "dark" : "light"];
    return `<button class="theme" data-theme-pick="${k}" aria-pressed="${SET.theme === k}"><span class="sw"><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[6]}"></i><i style="background:${c[7]}"></i></span><strong>${t.name}</strong></button>`;
  }).join("");
  $("#setMode").value = SET.mode;
  const t = (THEMES[SET.theme] || THEMES.garden).light;
  $("#setAccent").value = SET.accent || t[6];
  $("#resetAccent").disabled = !SET.accent;
  $("#setZoom").value = SET.zoom;
  $("#zoomVal").textContent = Math.round(SET.zoom * 100) + "%";
  renderGoals();
  $("#setModel").value = SET.model;
  $("#dataPath").textContent = S.dataDir || "";
  renderKeyStatus();
}
function bindSettings(){
  $("#themes").addEventListener("click", e => { const b = e.target.closest("[data-theme-pick]"); if (!b) return; SET.theme = b.dataset.themePick; SET.accent = ""; applyTheme(); renderSettings(); saveSettings(); });
  $("#setMode").addEventListener("change", e => { SET.mode = e.target.value; applyTheme(); renderSettings(); saveSettings(); });
  $("#setAccent").addEventListener("input", e => { SET.accent = e.target.value; applyTheme(); });
  $("#setAccent").addEventListener("change", () => { renderSettings(); saveSettings(); });
  $("#resetAccent").addEventListener("click", () => { SET.accent = ""; applyTheme(); renderSettings(); saveSettings(); });
  $("#setZoom").addEventListener("input", e => { SET.zoom = +e.target.value; $("#zoomVal").textContent = Math.round(SET.zoom * 100) + "%"; window.overielts.setZoom(SET.zoom); });
  $("#setZoom").addEventListener("change", saveSettings);
  $("#goals").addEventListener("click", e => {
    const b = e.target.closest("[data-goal]"); if (!b) return;
    const g = GOALDEF.find(x => x[0] === b.dataset.goal);
    SET[g[0]] = Math.min(g[5], Math.max(g[4], (SET[g[0]] || 0) + +b.dataset.d));
    noteGoalChange(); saveSettings(); renderSettings(); if (!dirty) loadDraft(); renderAll();
  });
  $("#setModel").addEventListener("change", e => { SET.model = e.target.value; saveSettings(); });
  $("#saveKey").addEventListener("click", async () => {
    const k = $("#setKey").value.trim();
    if (!/^sk-ant-/.test(k)) return toast("That doesn't look like an Anthropic API key (it starts with sk-ant-)");
    if (await window.overielts.setKey(k)) { $("#setKey").value = ""; setAI(true); toast("Key saved"); }
  });
  $("#clearKey").addEventListener("click", async () => { await window.overielts.clearKey(); setAI(false); toast("Key removed"); });
  $("#openData").addEventListener("click", () => window.overielts.openDataFolder());
  $("#exportData").addEventListener("click", async () => { const r = await window.overielts.exportData(); if (r.ok) toast("Backup exported"); });
  $("#importData").addEventListener("click", async () => {
    const r = await window.overielts.importData();
    if (r.ok) { toast("Backup imported. Reloading…"); setTimeout(() => location.reload(), 700); }
    else if (r.error) toast(r.error);
  });
}
