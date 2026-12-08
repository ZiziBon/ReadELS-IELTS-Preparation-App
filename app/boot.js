// OverIELTS · startup: load data, connect every part, keep views in sync
"use strict";

function renderAll(){
  renderHistory(); renderWeek(); renderVocab(); if (!run) renderPracticeSetup();
  renderListening(); renderWriting(); renderHome();
}
const LOADS = ["days", "words", "practice", "reports", "listening", "writing", "coach"];
function refreshGame(which){
  if (which) S.loaded[which] = true;
  const g = renderHome();
  if (LOADS.every(k => S.loaded[k])) checkRewards(g);
}
function refreshAIViews(){ renderLCoach(); renderWCoach(); }

(async () => {
  const notice = $("#dbnotice");
  if (!window.overielts) { notice.hidden = false; notice.textContent = "OverIELTS needs to run as the desktop app to save your progress."; loadDraft(); return; }
  const { data, dataDir, hasKey } = await window.overielts.load();
  S.dataDir = dataDir;
  Object.assign(SET, data.collections?.settings?.app || {});
  // first run with listening and writing: start the goal history today so past days keep their old goals
  const migrated = !Array.isArray(SET.goalLog);
  if (migrated) { SET.goalLog = []; noteGoalChange(); }
  applyTheme();
  let saveT;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => window.overielts.save(JSON.stringify(data)), 250); };
  addEventListener("beforeunload", () => { clearTimeout(saveT); window.overielts.save(JSON.stringify(data)); });
  const db = makeLocalDB(data, persist);
  S.db = db;
  if (migrated) saveSettings();
  bindSettings(); bindListening(); bindWriting(); renderSettings();
  loadDraft();
  setAI(hasKey);
  db.collection("days").onSnapshot(snap => {
    S.days = {}; snap.docs.forEach(d => S.days[d.id] = d.data());
    if (!dirty) loadDraft(); else $("#delDay").hidden = !S.days[curDate];
    renderHistory(); renderWeek(); refreshGame("days");
  });
  db.collection("words").onSnapshot(snap => { S.words = {}; snap.docs.forEach(d => S.words[d.id] = d.data()); renderVocab(); if (!run) renderPracticeSetup(); refreshGame("words"); });
  db.collection("reports").onSnapshot(snap => { S.reports = {}; snap.docs.forEach(d => S.reports[d.id] = d.data()); renderReport(); refreshGame("reports"); });
  db.collection("practice").onSnapshot(snap => { snap.docs.forEach(d => { const v = d.data(), cur = S.practice[d.id]; if (!cur || v.answers >= cur.answers) S.practice[d.id] = v; }); refreshGame("practice"); });
  db.collection("listening").onSnapshot(snap => { S.listening = {}; snap.docs.forEach(d => S.listening[d.id] = d.data()); S.loaded.listening = true; if (!lDirty) lLoad(); else $("#lDel").hidden = !S.listening[lDate]; renderLHistory(); renderLWeek(); refreshGame("listening"); });
  db.collection("writing").onSnapshot(snap => { S.writing = {}; snap.docs.forEach(d => S.writing[d.id] = d.data()); S.loaded.writing = true; if (!wDirty) wLoad(); else $("#wDel").hidden = !S.writing[wDate]; renderWHistory(); renderWWeek(); refreshGame("writing"); });
  db.collection("coach").onSnapshot(snap => { S.coach = {}; snap.docs.forEach(d => S.coach[d.id] = d.data()); renderLCoach(); renderWCoach(); refreshGame("coach"); });
  // roll over to the new day if the app stays open past midnight
  setInterval(() => {
    const t = iso(new Date()); if (t === today) return;
    const was = today; today = t;
    if (curDate === was && !dirty) { curDate = t; loadDraft(); }
    if (lDate === was && !lDirty) { lDate = t; lLoad(); }
    if (wDate === was && !wDirty) { wDate = t; wLoad(); }
    renderAll();
  }, 60000);
})();
