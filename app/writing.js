// OverIELTS · Writing tracker: daily log of tasks with band scores, history, weekly report (same shape as Reading)
"use strict";

const WTYPES = {
  1: ["Line graph", "Bar chart", "Pie chart", "Table", "Process diagram", "Map", "Mixed charts"],
  2: ["Opinion (agree / disagree)", "Discussion (both views)", "Advantages / disadvantages", "Problem / solution", "Two-part question"]
};
const WTARGET = { 1: 150, 2: 250 }, WLIMIT = { 1: 20, 2: 40 };
const CRIT = [["tr", "Task Achievement / Response"], ["cc", "Coherence & Cohesion"], ["lr", "Lexical Resource"], ["gra", "Grammatical Range & Accuracy"]];
const CRIT_TIPS = {
  tr: "Answer every part of the question. Task 1: always write an overview of the main trends. Task 2: state a clear position and develop each idea with an example.",
  cc: "One main idea per paragraph, with a clear topic sentence. Use linking words naturally, not at the start of every sentence. Refer back with 'this', 'these', 'such'.",
  lr: "Paraphrase the question, use precise topic words and natural collocations (e.g. 'a sharp rise', 'pose a threat'). Check spelling of your own common errors.",
  gra: "Mix simple and complex sentences: relative clauses, conditionals, passives. Then check articles, subject–verb agreement and tenses in your last 3 minutes."
};
const WTAGS = {
  "Under the word count": "Plan for 160+ (Task 1) and 260+ (Task 2) words. Being under the limit lowers Task Achievement/Response.",
  "Ran out of time": "Spend 5 minutes planning, write, then 3 minutes checking. In the exam do Task 2 first: it is worth twice as much.",
  "No clear position": "State your opinion in the introduction, keep it in every body paragraph, and repeat it in the conclusion.",
  "Missing overview": "Task 1 needs an overview: 2 sentences on the main trends or biggest differences, with no numbers.",
  "Missed key data": "Group the data and pick the highest, lowest and biggest changes. Support every claim with a figure.",
  "Weak paragraphing": "Use 4 paragraphs for Task 2: introduction, two body paragraphs (one main idea each), conclusion.",
  "Ideas not developed": "Each body paragraph: topic sentence, explanation, specific example, link back to the question.",
  "Repeated vocabulary": "Paraphrase the question in your introduction and vary key words. Use your Vocabulary list.",
  "Grammar mistakes": "Check subject–verb agreement, articles (a/the) and tenses. Use a mix of simple and complex sentences.",
  "Spelling mistakes": "Keep a list of your own misspellings and review it before every writing session.",
  "Off-topic": "Underline the exact question words before planning, and check each paragraph answers them."
};
const BANDS = [9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3];
const MARKERS = ["Myself", "Teacher", "Online checker", "Zokir"];
const roundDown = x => Math.floor(x * 2) / 2;
const blankTask = (task = 2) => ({ task, type: WTYPES[task][0], topic: "", words: "", minutes: "", tr: "", cc: "", lr: "", gra: "", overall: "", marker: "Myself", problems: [], notes: "" });

// ---------- stats ----------
function tStats(t){
  const crit = CRIT.map(([k]) => +t[k]).filter(Boolean);
  const overall = crit.length === 4 ? roundDown(crit.reduce((a, b) => a + b, 0) / 4) : (+t.overall || null);
  const words = +t.words || 0, minutes = +t.minutes || 0, task = +t.task || 2;
  return { task, overall, words, minutes, target: WTARGET[task], limit: WLIMIT[task], done: words > 0 || !!overall, auto: crit.length === 4 };
}
function wTasks(d){ return (S.writing[d]?.tasks || []).filter(t => tStats(t).done); }
function wDone(d){ return wTasks(d).length; }
function wXP(d){ return wTasks(d).reduce((a, t) => { const s = tStats(t); return a + (s.task === 1 ? XPV.task1 : XPV.task2) + (s.words >= s.target ? XPV.wtarget : 0) + (s.overall ? XPV.wassess : 0); }, 0); }
function wAgg(dates){
  const tags = {}, types = {}, crit = { tr: [], cc: [], lr: [], gra: [] }, bands = [], t1 = [], t2 = []; let count = 0, under = 0, over = 0, wordsRatio = 0, minutes = [];
  for (const d of dates) for (const t of wTasks(d)) {
    const s = tStats(t); count++;
    if (s.overall) { bands.push(s.overall); (s.task === 1 ? t1 : t2).push(s.overall); }
    CRIT.forEach(([k]) => { if (+t[k]) crit[k].push(+t[k]); });
    if (s.words) { wordsRatio += s.words / s.target; if (s.words < s.target) under++; }
    if (s.minutes) { minutes.push(s.minutes / s.limit); if (s.minutes > s.limit) over++; }
    types[t.type] = (types[t.type] || 0) + 1;
    for (const g of t.problems || []) tags[g] = (tags[g] || 0) + 1;
  }
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const withWords = dates.flatMap(wTasks).filter(t => +t.words).length;
  return { count, band: avg(bands), t1: avg(t1), t2: avg(t2), t1n: t1.length, t2n: t2.length, crit: Object.fromEntries(Object.entries(crit).map(([k, v]) => [k, avg(v)])),
    wordsPct: withWords ? wordsRatio / withWords : null, under, over, timePct: avg(minutes), tags, types };
}
function wWeek(start){ const a = wAgg(weekDays(start)); return { count: a.count, band: a.band }; }
function wMainIssue(d){
  const a = wAgg([d]), crit = Object.entries(a.crit).filter(([, v]) => v != null).sort((x, y) => x[1] - y[1])[0];
  const tag = Object.entries(a.tags).sort((x, y) => y[1] - x[1])[0];
  if (tag) return [tag[0], tag[0]];
  if (a.under) return ["Under the word count", "Under the word count"];
  if (crit) return ["crit:" + crit[0], `Lowest: ${CRIT.find(c => c[0] === crit[0])[1]} (${crit[1].toFixed(1)})`];
  return [null, a.count ? "No problems logged" : ""];
}
const issueTip = key => !key ? "Clean day. Keep the same routine." : key.startsWith("crit:") ? CRIT_TIPS[key.slice(5)] : WTAGS[key];
const bandTxt = b => b ? (+b).toFixed(1) : "–";

// ---------- daily log ----------
let wDate = today, wDraft = [], wDirty = false;
function wLoad(){
  const d = S.writing[wDate];
  wDraft = d ? JSON.parse(JSON.stringify(d.tasks)) : [];
  while (wDraft.length < Math.max(1, SET.writeGoal)) wDraft.push(blankTask(wDraft.length === 0 && SET.writeGoal > 1 ? 1 : 2));
  wDirty = false; renderWLog();
}
function bandSelect(id, i, key, val, label){
  return `<label class="f" for="${id}">${label}<select id="${id}" data-wk="${key}" data-i="${i}"><option value="">–</option>${BANDS.map(b => `<option value="${b}"${+val === b ? " selected" : ""}>${b.toFixed(1)}</option>`).join("")}</select></label>`;
}
function wCard(t, i){
  const s = tStats(t);
  return `<div class="card" data-wcard="${i}">
    <div class="row between"><div class="row" style="gap:8px"><span class="eyebrow">Task ${i + 1}</span>${i >= Math.max(1, SET.writeGoal) ? `<span class="pill info">Extra</span><button class="btn ghost small danger" data-wact="delt" data-i="${i}">Remove</button>` : ""}</div>
      <div class="score" data-wscore>${bandTxt(s.overall)}<small> band</small></div></div>
    <div class="row" style="gap:6px"><button class="chip" data-wact="task" data-i="${i}" data-task="1" aria-pressed="${s.task === 1}">Task 1 · report</button><button class="chip" data-wact="task" data-i="${i}" data-task="2" aria-pressed="${s.task === 2}">Task 2 · essay</button></div>
    <div class="grid2" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px">
      <label class="f" for="wty${i}">Question type<select id="wty${i}" data-wk="type" data-i="${i}">${WTYPES[s.task].map(x => `<option${x === t.type ? " selected" : ""}>${x}</option>`).join("")}</select></label>
      <label class="f" for="wto${i}">Topic<input id="wto${i}" data-wk="topic" data-i="${i}" value="${esc(t.topic)}" placeholder="${s.task === 1 ? "e.g. Internet access 2000–2020" : "e.g. Working from home"}"></label>
    </div>
    <div class="grid2" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <label class="f" for="ww${i}">Words <span class="muted" style="font-weight:400">· target ${s.target}+</span><input id="ww${i}" data-wk="words" data-i="${i}" type="number" min="0" max="900" inputmode="numeric" value="${esc(t.words)}"></label>
      <label class="f" for="wm${i}">Minutes <span class="muted" style="font-weight:400">· exam ${s.limit}</span><input id="wm${i}" data-wk="minutes" data-i="${i}" type="number" min="0" max="180" inputmode="numeric" value="${esc(t.minutes)}"></label>
    </div>
    <div class="plain" style="gap:6px"><span class="eyebrow">Band scores</span>
      <div class="crit4">${CRIT.map(([k, name]) => bandSelect(`w${k}${i}`, i, k, t[k], name)).join("")}</div>
      <div class="grid2" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
        <label class="f" for="wov${i}">Overall band <span class="muted" style="font-weight:400" data-wauto>${s.auto ? "· average of the 4, rounded down" : "· or set it alone"}</span><select id="wov${i}" data-wk="overall" data-i="${i}" ${s.auto ? "disabled" : ""}><option value="">–</option>${BANDS.map(b => `<option value="${b}"${+(s.auto ? s.overall : t.overall) === b ? " selected" : ""}>${b.toFixed(1)}</option>`).join("")}</select></label>
        <label class="f" for="wmk${i}">Marked by<select id="wmk${i}" data-wk="marker" data-i="${i}">${MARKERS.map(m => `<option${m === t.marker ? " selected" : ""}>${m}</option>`).join("")}</select></label>
      </div></div>
    <div class="plain" style="gap:6px"><span class="eyebrow">What went wrong?</span>
      <div class="chips">${Object.keys(WTAGS).map(g => `<button class="chip" data-wact="tag" data-i="${i}" data-tag="${esc(g)}" aria-pressed="${t.problems.includes(g)}">${esc(g)}</button>`).join("")}</div></div>
    <label class="f" for="wn${i}">Notes<textarea id="wn${i}" data-wk="notes" data-i="${i}" placeholder="Feedback you got, mistakes to remember, good phrases you used">${esc(t.notes)}</textarea></label>
  </div>`;
}
function renderWLog(){
  $("#wDate").value = wDate;
  $("#wDayTitle").textContent = wDate === today ? "Today, " + niceDate(wDate) : niceDate(wDate);
  $("#wEyebrow").textContent = `${SET.writeGoal || 0} task${SET.writeGoal === 1 ? "" : "s"} a day · Task 1: 20 min, 150 words · Task 2: 40 min, 250 words`;
  $("#wTasks").innerHTML = wDraft.map(wCard).join("") + `<button class="addp" data-wact="addt">${svgI("plus", 28)}<strong>Add another task</strong><span class="muted">Wrote more today? Log every task.</span></button>`;
  $("#wDel").hidden = !S.writing[wDate];
  wTotals();
}
function wTotals(){
  wDraft.forEach((t, i) => {
    const s = tStats(t), card = document.querySelector(`[data-wcard="${i}"]`); if (!card) return;
    card.querySelector("[data-wscore]").innerHTML = `${bandTxt(s.overall)}<small> band</small>`;
    const ov = card.querySelector(`#wov${i}`); ov.disabled = s.auto; if (s.auto) ov.value = String(s.overall);
    card.querySelector("[data-wauto]").textContent = s.auto ? "· average of the 4, rounded down" : "· or set it alone";
  });
  const st = wDraft.map(tStats).filter(s => s.done), bands = st.map(s => s.overall).filter(Boolean);
  $("#wTotal").innerHTML = st.length ? `<span class="muted">Day total</span> <span class="score">${st.length}<small> task${st.length > 1 ? "s" : ""}</small></span>${bands.length ? `<span class="muted">average band <span class="hl mono">${(bands.reduce((a, b) => a + b, 0) / bands.length).toFixed(1)}</span></span>` : ""}${wDirty ? '<span class="pill warn">Unsaved</span>' : ""}`
    : `<span class="muted">Enter the words, time and band scores for each task you wrote.</span>`;
  const out = [], tips = new Map();
  wDraft.forEach((t, i) => {
    const s = tStats(t); if (!s.done) return;
    out.push([!s.overall ? "warn" : s.overall >= 7 ? "good" : s.overall >= 6 ? "warn" : "bad", `Task ${i + 1} (Task ${s.task}, ${esc(t.type)}${t.topic ? ", " + esc(t.topic) : ""}): ${s.overall ? "band " + s.overall.toFixed(1) : "no band yet"}${s.words ? `, ${s.words} words` : ""}${s.minutes ? ` in ${s.minutes} min` : ""}.`]);
    if (s.words && s.words < s.target) { out.push(["bad", `${s.target - s.words} words under the ${s.target}-word minimum.`]); tips.set("Under the word count", WTAGS["Under the word count"]); }
    if (s.minutes > s.limit) { out.push(["warn", `${s.minutes - s.limit} minutes over the ${s.limit}-minute exam time.`]); tips.set("Ran out of time", WTAGS["Ran out of time"]); }
    const low = CRIT.filter(([k]) => +t[k]).sort((a, b) => +t[a[0]] - +t[b[0]])[0];
    if (low && CRIT.filter(([k]) => +t[k]).length > 1 && +t[low[0]] < Math.max(...CRIT.map(([k]) => +t[k] || 0))) { out.push(["warn", `Lowest criterion: ${low[1]} (${(+t[low[0]]).toFixed(1)}).`]); tips.set(low[1], CRIT_TIPS[low[0]]); }
    for (const g of t.problems) tips.set(g, WTAGS[g]);
  });
  $("#wCheck").innerHTML = out.length ? `<h3>Zokir's check for this day</h3>${findingsHTML(out)}${tips.size ? `<h4>Try this next time</h4>${tipCards([...tips])}` : ""}`
    : `<h3>Zokir's check</h3><p class="muted" style="margin:0">After you log a task, Zokir shows what held your band back and what to try next time.</p>`;
}
function bindWLog(){
  const onField = e => {
    const t = e.target, k = t.dataset.wk; if (!k) return;
    wDraft[+t.dataset.i][k] = t.value; wDirty = true; wTotals();
  };
  $("#wTasks").addEventListener("input", onField);
  $("#wTasks").addEventListener("change", onField);
  $("#wTasks").addEventListener("click", e => {
    const b = e.target.closest("[data-wact]"); if (!b) return; e.preventDefault();
    const a = b.dataset.wact, t = wDraft[+b.dataset.i];
    if (a === "addt") wDraft.push(blankTask(2));
    if (a === "delt") wDraft.splice(+b.dataset.i, 1);
    if (a === "task") { const n = +b.dataset.task; if (+t.task !== n) { t.task = n; t.type = WTYPES[n][0]; } }
    if (a === "tag") { const g = b.dataset.tag; t.problems = t.problems.includes(g) ? t.problems.filter(x => x !== g) : [...t.problems, g]; }
    wDirty = true; renderWLog();
  });
  $("#wDate").addEventListener("change", e => { if (e.target.value) { wDate = e.target.value; wLoad(); } });
  $("#wSave").addEventListener("click", async () => {
    const tasks = wDraft.filter(t => tStats(t).done).map(t => {
      const s = tStats(t);
      return { task: s.task, type: t.type, topic: t.topic.trim(), words: s.words || "", minutes: s.minutes || "", tr: +t.tr || "", cc: +t.cc || "", lr: +t.lr || "", gra: +t.gra || "",
        overall: s.overall || "", marker: t.marker, problems: t.problems, notes: t.notes.trim() };
    });
    if (!tasks.length) return toast("Add the word count or a band score for at least one task");
    await S.db.doc("writing/" + wDate).set({ date: wDate, tasks, updatedAt: new Date().toISOString() });
    wDirty = false; toast("Writing saved");
  });
  let armed = false;
  $("#wDel").addEventListener("click", async () => {
    const b = $("#wDel");
    if (!armed) { armed = true; b.textContent = "Click again to delete"; setTimeout(() => { armed = false; b.textContent = "Delete this day"; }, 3000); return; }
    armed = false; b.textContent = "Delete this day";
    await S.db.doc("writing/" + wDate).delete(); toast("Day deleted");
  });
}

// ---------- history ----------
function bandLine(points){
  const w = 900, h = 200, L = 34, R = 10, T = 10, B = 24, iw = w - L - R, ih = h - T - B;
  const X = i => L + (points.length < 2 ? iw / 2 : i * iw / (points.length - 1)), Y = v => T + ih - (v - 4) / 5 * ih;
  let g = "";
  for (const v of [4, 5, 6, 7, 8, 9]) g += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 7 ? "var(--accent)" : "var(--line)"}"${v === 7 ? ' stroke-dasharray="3 4"' : ""}/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const pts = points.map((p, i) => p.y == null ? null : [X(i), Y(Math.max(4, p.y))]).filter(Boolean);
  if (pts.length) {
    g += `<path d="${pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    pts.forEach((p, i) => g += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 4.5 : 3}" fill="var(--accent)"/>`);
  }
  points.forEach((p, i) => { if (i % 5 === 0 || i === points.length - 1) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="${i === points.length - 1 ? "end" : "middle"}">${esc(p.x)}</text>`; });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="min-width:520px;display:block" role="img" aria-label="Average writing band per day">${g}</svg>`;
}
const taskList = d => wTasks(d).map(t => { const s = tStats(t); return `T${s.task} ${bandTxt(s.overall)}`; }).join(" · ");
function renderWHistory(){
  const dates = Object.keys(S.writing).sort().reverse();
  const pts = []; for (let i = 29; i >= 0; i--) { const d = addDays(today, -i); pts.push({ x: d.slice(5).replace("-", "/"), y: wAgg([d]).band }); }
  $("#whChart").innerHTML = dates.length ? bandLine(pts) : "";
  $("#whTable").innerHTML = dates.length ? `<table><thead><tr><th>Date</th><th class="num">Tasks</th><th>Bands</th><th class="num">Average</th><th class="num">Words</th><th>Main issue</th></tr></thead><tbody>${dates.map(d => {
    const a = wAgg([d]), words = wTasks(d).map(t => +t.words).filter(Boolean);
    return `<tr class="click" data-wopen="${d}"><td>${niceDate(d)}</td><td class="num">${a.count}</td><td class="mono" style="font-size:13px;white-space:nowrap">${taskList(d)}</td><td class="num">${bandTxt(a.band)}</td><td class="num">${words.join(" + ") || "–"}</td><td>${esc(wMainIssue(d)[1] || "–")}</td></tr>`;
  }).join("")}</tbody></table>` : `<div class="empty"><strong>No writing logged yet</strong><span>Log each Task 1 or Task 2 you write with its word count, time and band scores. Each day appears here.</span><button class="btn primary" data-go="write">Log writing</button></div>`;
}

// ---------- weekly report ----------
let wwStart = mondayOf(today), wwRunning = false;
function renderWWeek(){
  const dates = weekDays(wwStart), A = wAgg(dates), P = wAgg(weekDays(addDays(wwStart, -7))), goal7 = SET.writeGoal * 7;
  $("#wwTitle").textContent = `Week of ${parse(wwStart).toLocaleDateString(undefined, { day: "numeric", month: "long" })}`;
  $("#wwNext").disabled = wwStart >= mondayOf(today);
  $("#wwStats").innerHTML = statTiles([
    ["Tasks written", `${A.count}<small class="muted" style="font-size:14px">/${goal7 || "–"}</small>`, `${A.t1n} Task 1 · ${A.t2n} Task 2 with bands`],
    ["Average band", `<span class="hl">${bandTxt(A.band)}</span>`, deltaHTML(A.band, P.band, " band", 1) || (A.band ? `Task 1 ${bandTxt(A.t1)} · Task 2 ${bandTxt(A.t2)}` : "Add band scores to see this")],
    ["Word count", A.wordsPct == null ? "–" : Math.round(A.wordsPct * 100) + "%", A.under ? `${A.under} task${A.under > 1 ? "s" : ""} under the minimum` : "Of the minimum, on average"],
    ["Time used", A.timePct == null ? "–" : Math.round(A.timePct * 100) + "%", A.over ? `${A.over} task${A.over > 1 ? "s" : ""} over exam time` : "Of exam time, on average"]
  ]);
  $("#wwChart").innerHTML = weekBars(dates, d => wAgg([d]).band, { min: 4, max: 9, ticks: [4, 5, 6, 7, 8, 9], tick: v => v, ref: 7, label: v => v.toFixed(1), aria: "Average writing band per day",
    color: v => v >= 7 ? "var(--good)" : v >= 6 ? "var(--warn)" : "var(--bad)", note: "Dotted line: band 7. Dashes: no band logged." });
  const crit = CRIT.map(([k, n]) => [k, n, A.crit[k]]);
  $("#wwCrit").innerHTML = crit.some(c => c[2] != null) ? `<table><tbody>${crit.map(([, n, v]) => `<tr><td>${n}</td><td style="width:40%"><div class="bar"><i style="width:${v ? Math.max(0, (v - 3) / 6 * 100) : 0}%;background:var(--accent)"></i></div></td><td class="num">${bandTxt(v)}</td></tr>`).join("")}</tbody></table>`
    : `<p class="muted" style="margin:0">Log scores for the four criteria to see which one holds you back.</p>`;
  $("#wwDays").innerHTML = `<table><thead><tr><th>Day</th><th>Tasks</th><th class="num">Band</th><th class="num">Words</th><th>Key problem</th><th>Suggestion</th></tr></thead><tbody>${dates.map(d => {
    const a = wAgg([d]); if (!a.count) return `<tr><td>${niceDate(d)}</td><td colspan="5" class="muted">Not logged</td></tr>`;
    const [key, label] = wMainIssue(d), tip = issueTip(key);
    return `<tr class="click" data-wopen="${d}"><td>${niceDate(d)}</td><td class="mono" style="font-size:13px;white-space:nowrap">${taskList(d)}</td><td class="num">${bandTxt(a.band)}</td><td class="num">${wTasks(d).map(t => +t.words).filter(Boolean).join(" + ") || "–"}</td><td>${esc(label)}</td><td class="muted" style="min-width:240px">${esc(tip.split(". ")[0] + ".")}</td></tr>`;
  }).join("")}</tbody></table>`;
  if (!A.count) $("#wwAnalysis").innerHTML = `<h3>Key problems this week</h3><div class="empty"><strong>Nothing logged this week</strong><span>Zokir analyses your week once you log writing tasks.</span><button class="btn primary" data-go="write">Log writing</button></div>`;
  else {
    const items = [], strat = new Map();
    const low = crit.filter(c => c[2] != null).sort((a, b) => a[2] - b[2]);
    if (low.length > 1 && low[0][2] < low.at(-1)[2]) { items.push(["bad", `<strong>${low[0][1]}</strong> is your lowest criterion (average ${low[0][2].toFixed(1)}).`]); strat.set(low[0][1], CRIT_TIPS[low[0][0]]); }
    Object.entries(A.tags).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([g, n]) => { items.push([n >= 3 ? "bad" : "warn", `<strong>${esc(g)}</strong> came up in ${n} task${n > 1 ? "s" : ""}.`]); strat.set(g, WTAGS[g]); });
    if (A.under) { items.push(["bad", `<strong>Word count:</strong> ${A.under} task${A.under > 1 ? "s were" : " was"} under the minimum.`]); strat.set("Under the word count", WTAGS["Under the word count"]); }
    if (A.over) { items.push(["warn", `<strong>Timing:</strong> ${A.over} task${A.over > 1 ? "s" : ""} went over exam time.`]); strat.set("Ran out of time", WTAGS["Ran out of time"]); }
    if (A.t1n && A.t2n && Math.abs(A.t1 - A.t2) >= .5) items.push(["warn", `Task ${A.t1 < A.t2 ? 1 : 2} is weaker (${bandTxt(Math.min(A.t1, A.t2))} vs ${bandTxt(Math.max(A.t1, A.t2))}). Task 2 counts twice as much in your final score.`]);
    if (!A.t2n && A.count) items.push(["warn", "<strong>Balance:</strong> no Task 2 with a band this week. Task 2 is worth twice as much as Task 1."]);
    if (goal7 && A.count < goal7 * .7) items.push(["warn", `<strong>Consistency:</strong> ${A.count} of ${goal7} tasks done.`]);
    if (A.band != null && P.band != null) { const d = A.band - P.band; items.push([d >= 0 ? "good" : "bad", d >= 0 ? `Average band ${d ? `rose ${d.toFixed(1)}` : "held steady"} from last week (${bandTxt(P.band)} → ${bandTxt(A.band)}).` : `Average band fell ${(-d).toFixed(1)} from last week (${bandTxt(P.band)} → ${bandTxt(A.band)}).`]); }
    const goal = A.band ? Math.min(9, roundDown(A.band) + .5) : null;
    $("#wwAnalysis").innerHTML = `<h3>Key problems this week</h3>${findingsHTML(items.length ? items : [["good", "No problems logged. Ask a teacher or Zokir to mark a task to find what to work on."]])}${strat.size ? `<h4>Strategies to add next week</h4>${tipCards([...strat])}` : ""}
      ${goal ? `<p style="margin:0"><span class="eyebrow">Target for next week</span><br>Reach band <span class="hl mono">${goal.toFixed(1)}</span>${low[0] ? ` by lifting <strong>${low[0][1]}</strong>` : ""}${goal7 ? `, with all ${goal7} tasks written` : ""}.</p>` : ""}`;
  }
  renderWCoach();
}
function renderWCoach(){
  if (wwRunning) return;
  const r = S.coach["writing-" + wwStart];
  $("#wwAsk").hidden = !S.sample;
  $("#wwAsk").textContent = r ? "Rewrite report" : "Write my weekly report";
  $("#wwOut").innerHTML = r ? `<span class="muted" style="font-size:12px">Written ${new Date(r.createdAt).toLocaleString()}</span>${md(r.text)}`
    : S.sample ? `<p class="muted">No report yet for this week.</p>` : `<p class="muted">Add your Claude API key in <a href="#settings" data-go="settings">Settings</a> to get Zokir's written weekly reports. The analysis above works without it.</p>`;
}
function bindWReports(){
  document.addEventListener("click", e => { const o = e.target.closest("[data-wopen]"); if (o) { wDate = o.dataset.wopen; wLoad(); showTab("write"); } });
  $("#wwPrev").addEventListener("click", () => { wwStart = addDays(wwStart, -7); renderWWeek(); });
  $("#wwNext").addEventListener("click", () => { wwStart = addDays(wwStart, 7); renderWWeek(); });
  $("#wwNow").addEventListener("click", () => { wwStart = mondayOf(today); renderWWeek(); });
  $("#wwAsk").addEventListener("click", async () => {
    const dates = weekDays(wwStart), A = wAgg(dates);
    if (!A.count) return toast("Log at least one writing task this week first");
    const data = { week_start: wwStart, tasks_done: A.count, target_tasks: SET.writeGoal * 7, average_band: A.band, task1_band: A.t1, task2_band: A.t2, last_week_band: wAgg(weekDays(addDays(wwStart, -7))).band,
      criteria_averages: A.crit, under_word_count: A.under, over_time: A.over, problem_tags: A.tags, question_types: A.types,
      days: dates.filter(d => S.writing[d]).map(d => ({ date: d, tasks: S.writing[d].tasks })) };
    wwRunning = true; $("#wwAsk").disabled = true; $("#wwOut").innerHTML = `<p class="muted">Zokir is reviewing your week… this can take up to a minute.</p>`;
    try {
      const { text } = await S.sample(`You are Zokir, a strict but encouraging IELTS Writing coach. Below is one week of a student's writing practice log as JSON. Each task has Task 1 or 2, question type, topic, words, minutes, band scores for the four criteria (tr = Task Achievement/Response, cc = Coherence & Cohesion, lr = Lexical Resource, gra = Grammatical Range & Accuracy), overall band, who marked it, problem tags and notes. The student aims for ${SET.writeGoal} task(s) a day.

Write a weekly coach report in Markdown, under 450 words, addressed to "you". Use exactly these sections:
## Week summary (2-3 sentences with the key numbers)
## Key problems (top 3, each with evidence from the data and why it happens)
## Day by day (one bullet per logged day: date, tasks and bands, that day's main issue)
## Strategies to add next week (4-5 specific IELTS writing techniques tied to the weakest criterion and problems, plus a simple plan)
Use only "##" headings, "-" bullets and **bold**. No tables.

DATA:
${JSON.stringify(data)}`);
      wwRunning = false;
      await S.db.doc("coach/writing-" + wwStart).set({ text, createdAt: new Date().toISOString() });
      toast("Report saved");
    } catch (e) {
      wwRunning = false;
      $("#wwOut").innerHTML = `<p class="muted">${esc({ not_granted: "Add your Claude API key in Settings.", bad_key: "Your API key was rejected. Check it in Settings.", offline: "Couldn't reach Claude. Check your internet connection.", rate_limited: "Too many requests right now. Try again in a few minutes." }[e?.code] || "Zokir couldn't finish the report. Try again.")}</p>`;
    }
    $("#wwAsk").disabled = false;
  });
}

function renderWriting(){ if (!wDirty && S.loaded.writing) wLoad(); else wTotals(); renderWHistory(); renderWWeek(); }
function bindWriting(){ bindWLog(); bindWReports(); }
