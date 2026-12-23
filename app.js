// DEDP SIP Builder – main app. Everything stays in this browser (IndexedDB) until the user downloads.

const APP = { version: "1.2", submitUrl: "https://forms.gle/CboUbvCVm5tHhymn7", gcash: { number: "0906 023 8448", qr: "gcash_qr.jpg", qrOnline: "https://antoninotolentino2022-boop.github.io/aklanpirpa/img/gcash_qr.jpg" } };
const SIP_ = "Continue (SIP 2023–2028)";
const STATUSES = [SIP_, "Continue – modify (SIP 2023–2028)", "Stop (SIP 2023–2028)", "Continue (school initiative)", "Continue (DepEd program)", "New (proposed)"];
const DEFAULT_NA = { o3_9: "No JDVP voucher arrangement in the SIP; confirm with the SDO.", o4_11: "PISA is a national sample assessment; no school-level target.",
  l_3: "No PPP classroom project.", l_4: "The school is connected to the grid.", l_4j: "The school is connected to the grid.", l_4s: "The school is connected to the grid.",
  o5_als: "No ALS learners in the school; out-of-school children are referred to the District ALS program.", o5_x: "Applies to Senior High School only." };
const THEMES = {
  Crimson: { main: "2F2F33", cover: "A3161D", cover_text: "F8DADA", accent: "E3B341", gold: "F2D27E", lgold: "FFF6DE", lblue: "F6E5E5" },
  Teal: { main: "0E5A64", cover: "0E5A64", cover_text: "D7EEF0", accent: "F4A62A", gold: "F7CD82", lgold: "FEF5E4", lblue: "E0F0F1" },
  Navy: { main: "1F3864", cover: "1F3864", cover_text: "D9E2F3", accent: "C9A227", gold: "F4D68C", lgold: "FFF7E0", lblue: "DEEAF6" },
  Forest: { main: "1E5631", cover: "1E5631", cover_text: "D8EFDD", accent: "E0A526", gold: "F3D98B", lgold: "FDF8E6", lblue: "E2F0E5" },
  Maroon: { main: "5C1A1E", cover: "7B1E22", cover_text: "F3D9DA", accent: "D9A52B", gold: "F3D58A", lgold: "FFF6E0", lblue: "F5E3E4" },
  Royal: { main: "3B2A6B", cover: "4B2E83", cover_text: "E6DDF5", accent: "E0B33A", gold: "F2D88F", lgold: "FFF8E3", lblue: "ECE6F7" },
  Earth: { main: "4E3B24", cover: "7A5427", cover_text: "F2E6D6", accent: "D98E04", gold: "F1D08A", lgold: "FFF6E5", lblue: "F3EBDD" },
};

let state = null;
let SIPIMG = []; // images found in the uploaded SIP (kept in memory only)
let LASTKPI = null;

// ============================================================== helpers
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
function toast(msg, bad) {
  const t = h("div", { class: "toast" + (bad ? " bad" : "") }, msg);
  document.body.append(t); setTimeout(() => t.remove(), bad ? 6000 : 3000);
}
function nextCode(st) { let n = 1; while (st.ppas.some((p) => p.code === "P" + n)) n++; return "P" + n; }
function struct() { return STRUCTURES[state.levels] || STRUCTURES.K6; }
function groupsOf(items) {
  const out = [];
  for (const i of items) {
    const g = out[out.length - 1];
    if (g && g.no === i.no && g.title === i.title && g.outcome === i.outcome) g.items.push(i);
    else out.push({ no: i.no, title: i.title, outcome: i.outcome, items: [i] });
  }
  return out;
}
const _p = (s) => { s = String(s ?? "").trim(); if (s.includes("|")) { const [a, b] = s.split("|"); return [a.trim(), b.trim()]; } return ["", s]; };

// ============================================================== state
// Outside the Division of Aklan (no account): no Aklan names, seals or school list. What the user does not type prints as a blank line.
let OUTSIDE = false;
const AKLAN_OFFICE = { division: "Schools Division of Aklan", region: "Region VI – Western Visayas", sds: "FELICIANO C. BUENAFE JR., CESO V", sds_pos: "Schools Division Superintendent, SDO Aklan" };
const OTHER_OFFICE = { division: "", region: "", sds: "", sds_pos: "Schools Division Superintendent", asds: "", asds_pos: "Assistant Schools Division Superintendent", planning: "", planning_pos: "Senior Education Program Specialist, Planning and Research" };
function blankState() {
  return {
    v: 1, levels: "K6", outside: OUTSIDE,
    school: { name: "", short: "", id: "", address: "", district: "", head: "", head_pos: "", psds: "", psds_pos: "Public Schools District Supervisor", ...(OUTSIDE ? OTHER_OFFICE : AKLAN_OFFICE), motto: "", cover_line: "Kindergarten to Grade 6", sip_period: "2023–2028", teachers: "" },
    theme: { ...THEMES.Navy }, themeName: "Navy",
    images: { seal: null, cover: null, photo: null }, photo_caption: "",
    trend: [], personnel: [], facts: [], team: [],
    targets: {}, ppas: [], narr: {}, org: { S: [], W: [], O: [], T: [] },
    fin: [], finRows: [], aip: [], aipYear: "", notes: { fin: "", data: "" },
  };
}

// a saved draft keeps its own kind (Aklan, or outside Aklan)
function loadState(json) {
  const j = typeof json === "string" ? JSON.parse(json) : json;
  OUTSIDE = !!(j && j.outside);
  return Object.assign(blankState(), j || {});
}
// choose Aklan or outside Aklan: a draft of the other kind is kept, and work goes on in a draft of the chosen kind
async function setOutside(on) {
  on = !!on;
  if (!!state.outside !== on) {
    let key = null;
    for (const k of Object.keys(INDEX)) { const d = await DB.get("school:" + k); if (d && !!JSON.parse(d).outside === on) { key = k; break; } }
    if (key) { CUR = key; state = loadState(await DB.get("school:" + key)); }
    else {
      if (state.school.name) { let n = 1; while (INDEX["s" + n]) n++; CUR = "s" + n; }
      OUTSIDE = on; state = blankState();
    }
    SIPIMG = []; UPLOADS.length = 0; REPORT = null; ensureTargets(); save();
  }
  OUTSIDE = on; showOffice();
}
// the page header, title and tabs follow the kind of school that is open
function showOffice() {
  const o = !!state.outside, t = $("header .brand span"); OUTSIDE = o;
  if (t) t.textContent = "School Improvement Plan 2026–2028 • " + (o ? "For schools outside the Division of Aklan" : "Schools Division of Aklan");
  document.title = "DEDP SIP Builder" + (o ? "" : " – Schools Division of Aklan");
  const r = $('nav button[data-tab="review"]'); if (r) r.style.display = o ? "none" : "";   // the Division check is SDO Aklan's own checklist
}
// blank lines for what was not filled in, so it can be typed in Word or Excel
function withBlanks(S) {
  if (!state.outside) return S;
  const L = "____________________", b = { ...S };
  const d = { name: L, id: "____________", address: L, district: "District of ____________", division: "Schools Division of ____________", region: "Region ____________",
    head: L, head_pos: "School Head", psds: L, psds_pos: "Public Schools District Supervisor", sds: L, sds_pos: "Schools Division Superintendent",
    asds: L, asds_pos: OTHER_OFFICE.asds_pos, planning: L, planning_pos: OTHER_OFFICE.planning_pos };
  for (const [k, v] of Object.entries(d)) if (!String(b[k] || "").trim()) b[k] = v;
  return b;
}

// IndexedDB autosave
const DB = {
  open() { return new Promise((res, rej) => { const r = indexedDB.open("dedp-sip-builder", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async get(k) { const db = await this.open(); return new Promise((res) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); },
  async set(k, v) { const db = await this.open(); return new Promise((res) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = res; }); },
};
// several schools can be kept on one computer (admin / district coordinator encoding for schools)
let CUR = "s1", INDEX = {};
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    INDEX[CUR] = state.school.short || state.school.name || "New school";
    await DB.set("school:" + CUR, JSON.stringify(state)).catch(() => {});
    await DB.set("index", JSON.stringify(INDEX)); await DB.set("current", CUR);
    $("#saved").textContent = `${INDEX[CUR]} – saved ${new Date().toLocaleTimeString()}`;
    cloudSaveSoon();
  }, 500);
}
async function openSchool(key) {
  const d = await DB.get("school:" + key);
  CUR = key; state = d ? loadState(d) : blankState(); showOffice(); SIPIMG = []; ensureTargets();
  await DB.set("current", CUR); save();
}
async function newSchool() { let n = 1; while (INDEX["s" + n]) n++; INDEX["s" + n] = "New school"; await openSchool("s" + n); go("start"); }
async function deleteSchool(key) {
  delete INDEX[key]; const db = await DB.open(); db.transaction("kv", "readwrite").objectStore("kv").delete("school:" + key);
  await DB.set("index", JSON.stringify(INDEX));
  if (key === CUR) { const k = Object.keys(INDEX)[0]; if (k) await openSchool(k); else await newSchool(); }
  go("start");
}
async function backupAll() {
  const all = {}; for (const k of Object.keys(INDEX)) all[k] = await DB.get("school:" + k);
  download(new Blob([JSON.stringify({ dedpBackup: 1, index: INDEX, schools: all })], { type: "application/json" }), `DEDP SIP Builder backup ${new Date().toISOString().slice(0, 10)}.json`);
}

// ============================================================== reading the SIP
async function onSipFile(file) {
  const kind = await sniffFile(file);
  if (!["docx", "doc", "odt", "rtf", "html", "pdf"].includes(kind)) { toast("Please upload the SIP as a Word file or PDF.", true); return; }
  $("#start-status").innerHTML = "<p>Reading the SIP… this can take a minute for a large file.</p>";
  try {
    const r = await readSipAny(file, kind, (m) => ($("#start-status").innerHTML = `<p>${m}</p>`));
    if (r.scanned) { $("#start-status").innerHTML = "<p class='err'>This PDF is a scan (pictures of pages), so its text cannot be read. Upload the Word file or a PDF saved from Word.</p>"; return; }
    SIPIMG = r.images; LASTKPI = r.kpi;
    const s = state.school, inf = r.info;
    for (const k of ["name", "short", "id", "head", "head_pos", "address", "district"]) if (inf[k] && !s[k]) s[k] = inf[k];
    if (inf.levels) state.levels = inf.levels;
    s.cover_line = { K6: "Kindergarten to Grade 6", K10: "Kindergarten to Grade 10", K12: "Kindergarten to Grade 12", SEC: "Grades 7 to 12" }[state.levels];
    const ids = new Set(struct().map((i) => i.id));
    let nk = 0;
    for (const [id, v] of Object.entries(r.kpi)) {
      if (!ids.has(id)) continue;
      const cur = state.targets[id];
      if (cur && cur.touched) continue;
      state.targets[id] = { src: "SIP", base: v.vals[0] || "NDA", t: [v.vals[1], v.vals[2], v.vals[3]], bc2: "", bc3: "", note: v.so, from: v.text };
      nk++;
    }
    let np = 0;
    for (const p of r.projects) {
      if (state.ppas.some((x) => x.name.toUpperCase() === p.name.toUpperCase())) continue;
      state.ppas.push({ code: nextCode(state), name: p.name, acr: p.acr, status: SIP_, outcome: 2, lead: "", desc: "", found: true });
      np++;
    }
    ensureTargets();
    save();
    $("#start-status").innerHTML = "";
    $("#start-status").append(h("div", { class: "card ok" },
      h("h3", {}, "Read from the SIP"),
      h("ul", {},
        h("li", {}, `School: ${s.name || "(not found – type it in the School tab)"}${s.id ? " • School ID " + s.id : ""}`),
        h("li", {}, `Levels: ${{ K6: "Kindergarten to Grade 6", K10: "K to Grade 10", K12: "K to Grade 12", SEC: "Secondary" }[state.levels]} (change it in the School tab if wrong)`),
        h("li", {}, `${nk} KPI targets copied from the SIP tables (check them in the Targets tab)`),
        h("li", {}, `${np} project names found (check names, meanings and outcomes in the Projects tab)`),
        h("li", {}, `${r.images.length} pictures found (${r.images.filter((i) => i.inHeader).length} in the header/footer) – choose the seal and photos in the School tab`)),
      h("p", { class: "muted" }, "Targets the app cannot read (photos of tables, unusual layouts) stay as NEW – type them from the SIP. Next: School tab."),
      h("button", { onclick: () => go("school") }, "Next: School →")));
  } catch (e) {
    console.error(e);
    $("#start-status").innerHTML = `<div class="card bad">Could not read this file: ${esc(e.message)}. Make sure it is a Word .docx file.</div>`;
  }
}

function ensureTargets() {
  for (const i of struct()) {
    if (state.targets[i.id]) continue;
    if (DEFAULT_NA[i.id]) state.targets[i.id] = { src: "NA", base: "", t: ["", "", ""], bc2: "", bc3: "", note: DEFAULT_NA[i.id] };
    else if (state.levels === "K6" && i.outcome === 5) state.targets[i.id] = { src: "NA", base: "", t: ["", "", ""], bc2: "", bc3: "", note: DEFAULT_NA[i.id] || "Not applicable to an elementary school." };
    else if (state.levels === "SEC" && i.level && /Elementary|Kindergarten/.test(i.level)) state.targets[i.id] = { src: "NA", base: "", t: ["", "", ""], bc2: "", bc3: "", note: "No elementary level in the school." };
    else state.targets[i.id] = { src: "NEW", base: "NDA", t: ["", "", ""], bc2: "", bc3: "", note: "" };
  }
}

// ---------------------------------------------------------------- the school as the Division lists it, and changes of levels offered
const COVER_LINE = { K6: "Kindergarten to Grade 6", K10: "Kindergarten to Grade 10", K12: "Kindergarten to Grade 12", SEC: "Grades 7 to 12" };
function schoolType(name) {
  const n = String(name || "");
  if (/integrated/i.test(n)) return "IS";
  if (/high school|national school/i.test(n)) return "HS";
  if (/elementary|primary/i.test(n)) return "ES";
  return "";
}
function levelsFromName(name) { return { IS: "K10", HS: "SEC", ES: "K6" }[schoolType(name)] || ""; }
function shortOf(name) {
  return String(name || "").replace(/\s*\(.*?\)/g, "").replace(/\bNational High School\b/i, "NHS").replace(/\bIntegrated School\b/i, "IS")
    .replace(/\bElementary School\b/i, "ES").replace(/\bPrimary School\b/i, "PS").replace(/\bNational School\b/i, "NS")
    .toLowerCase().replace(/(^|[\s\-])([a-zñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Es|Is|Ps|Ns|Nhs)\b/g, (m) => m.toUpperCase()).trim();
}
function officialSchool(id) {
  if (typeof AKLAN_SCHOOLS === "undefined" || !id) return null;
  return SCHOOL_LIST().find((x) => x[0] === String(id).trim()) || null;
}
function schoolCore(name) {
  return " " + String(name || "").toLowerCase().replace(/\s*\(.*?\)/g, "").replace(/national high school|integrated school|elementary school|primary school|national school|elementary|high school|school/g, " ")
    .replace(/[^a-z0-9ñ]+/g, " ").trim() + " ";
}
// a listed school with the same name but another type (e.g. the SIP says Elementary, the Division now lists an Integrated School)
function listedOtherType(name, district) {
  if (typeof AKLAN_SCHOOLS === "undefined" || !name) return null;
  const core = schoolCore(name); if (core.trim().length < 3) return null;
  const d = String(district || "").toLowerCase().replace(/district of\s*/i, "").trim();
  const all = SCHOOL_LIST().filter((x) => schoolCore(x[1]) === core);
  if (all.some((x) => schoolType(x[1]) === schoolType(name))) return null;   // the school is still listed as it is in the SIP
  let hits = all.filter((x) => schoolType(x[1]) !== schoolType(name));
  if (d && hits.length > 1) hits = hits.filter((x) => x[2].toLowerCase().startsWith(d.split(/\s+/)[0]));
  return hits.length === 1 ? hits[0] : null;
}
// change the levels offered and bring everything that depends on them up to date
function setLevels(v) {
  if (!COVER_LINE[v]) return;
  state.levels = v;
  const s = state.school;
  if (!s.cover_line || Object.values(COVER_LINE).includes(s.cover_line)) s.cover_line = COVER_LINE[v];
  (state.facts || []).forEach((r) => { if (r[0] === "Levels offered") r[1] = COVER_LINE[v]; });
  for (const [id, t] of Object.entries(state.targets || {}))   // rows marked NA only because of the old levels
    if (t.src === "NA" && /Not applicable to an elementary|No elementary level/i.test(t.note || "")) delete state.targets[id];
  ensureTargets();
  if (typeof defaultTarget === "function")
    for (const i of struct()) {
      const g = state.targets[i.id];
      if (g.src === "NEW" && g.t.every((x) => !x)) {
        const d = defaultTarget(i); g.t = d.slice(0, 3); g.bc2 = d[3]; g.bc3 = d[4]; g.auto = true;
        g.note = `New DEDP indicator; default target set by the app – review with the ${s.short || "school"} Planning Team.`;
      }
    }
  if (Object.keys(state.narr || {}).length) fillStarters(false);   // starter text for indicators that are new at these levels
}
// a School ID typed in Edit: School: take the name and levels the Division lists for it
function applyOfficialSchool() {
  const s = state.school, off = officialSchool(s.id);
  if (!off) return false;
  const nm = off[1].toUpperCase(), ch = [];
  if (!s.name || schoolType(off[1]) && schoolType(off[1]) !== schoolType(s.name)) { s.name = nm; s.short = shortOf(off[1]); s.nameByUser = false; ch.push("name"); }
  if (!s.district) { s.district = off[2]; ch.push("district"); }
  const lv = levelsFromName(off[1]);
  if (lv === "K10" && state.levels === "K6") { setLevels(lv); ch.push("levels offered"); }   // now an integrated school
  return ch;
}

// "Save school details": what the school saved in Edit: School wins over the uploaded files
function saveSchoolLock() {
  const keep = {}; for (const [k, v] of Object.entries(state.school)) if (v !== "" && v != null && !/ByUser$|^sipName$/.test(k)) keep[k] = v;
  state.schoolLock = { at: new Date().toISOString(), school: keep, levels: state.levels,
    facts: JSON.parse(JSON.stringify(state.facts || [])), trend: JSON.parse(JSON.stringify(state.trend || [])),
    personnel: JSON.parse(JSON.stringify(state.personnel || [])), team: JSON.parse(JSON.stringify(state.team || [])),
    images: !!(state.images && (state.images.seal || state.images.cover)) };   // the pictures themselves stay in the draft (not copied)
  save();
}
// after reading the files: put back what was saved (the files fill only what was not saved)
function applySchoolLock(L, stage, prev) {
  if (!L) return;
  if (stage === "school") {
    Object.assign(state.school, L.school); state.school.nameByUser = true; state.school.shortByUser = true;
    if (L.levels && COVER_LINE[L.levels]) { state.levels = L.levels; state.levelsByUser = true; }
  } else if (stage === "profile") {
    for (const k of ["facts", "trend", "personnel", "team"]) if (L[k] && L[k].length) state[k] = JSON.parse(JSON.stringify(L[k]));
    if (L.school.cover_line) state.school.cover_line = L.school.cover_line;
  } else if (stage === "images") {
    const im = L.images && prev && prev.images ? prev.images : {};
    for (const k of ["seal", "cover", "photo"]) if (im[k]) state.images[k] = im[k];
    if (im.seal && prev.theme) { state.theme = prev.theme; state.themeName = prev.themeName; }
  }
  state.schoolLock = L;
}

// ============================================================== tabs
const TABS = [["quick", "Make the files"], ["start", "Schools"], ["school", "Edit: School"], ["targets", "Targets"], ["projects", "Projects"], ["narr", "Narrative"], ["fin", "Financial Plan"], ["gen", "Checks"], ["review", "Division check"], ["help", "Help"], ["about", "About"], ["credits", "Credits"], ["support", "Support"]];
function go(tab) {
  $$("nav button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const main = $("#main"); main.innerHTML = "";
  ({ quick: viewQuick, review: viewReview, monitor: viewMonitor, accounts: viewAccounts, credits: viewCredits, start: viewStart, school: viewSchool, targets: viewTargets, projects: viewProjects, narr: viewNarr, fin: viewFin, gen: viewGen, help: viewHelp, about: viewAbout, support: viewSupport })[tab](main);
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- Start
function viewStart(m) {
  m.append(h("h2", {}, "Start"),
    h("p", {}, "Upload the school's SIP 2023–2028 as a Word file (.docx) or PDF. The app reads the KPI tables, project names and pictures. Everything stays on this computer."),
    h("div", { class: "card" },
      h("label", { class: "big" }, "SIP file (any Word file or PDF) ", h("input", { type: "file", onchange: (e) => e.target.files[0] && onSipFile(e.target.files[0]) })),
      h("div", { id: "start-status" })),
    cloudCard(),
    h("div", { class: "card" },
      h("h3", {}, "Schools on this computer"),
      h("p", { class: "muted" }, "An administrator or district coordinator can prepare the files for several schools here – each school is kept separately. Now working on: ", h("b", {}, INDEX[CUR] || "New school")),
      h("table", {}, ...Object.entries(INDEX).map(([k, n]) => h("tr", { class: k === CUR ? "cur" : "" }, h("td", {}, n),
        h("td", {}, k === CUR ? h("b", {}, "open") : h("button", { class: "tiny", onclick: async () => { await openSchool(k); go("school"); } }, "Open")),
        h("td", {}, h("button", { class: "tiny ghost", onclick: () => confirm(`Delete ${n} from this computer?`) && deleteSchool(k) }, "Delete"))))),
      h("div", { class: "row" }, h("button", { class: "small", onclick: newSchool }, "+ Add another school"),
        h("button", { class: "small ghost", onclick: backupAll }, "Back up all schools"))),
    h("div", { class: "card" },
      h("h3", {}, "Drafts"),
      h("p", { class: "muted" }, "Your work is saved in this browser automatically. To move it to another computer or keep a backup, download the draft file."),
      h("div", { class: "row" },
        h("button", { onclick: exportDraft }, "Download draft file"),
        h("label", { class: "btn" }, "Open a draft or backup file", h("input", { type: "file", accept: ".json", hidden: true, onchange: (e) => e.target.files[0] && importDraft(e.target.files[0]) })),
        h("button", { class: "danger", onclick: () => { if (confirm("Clear this school's draft and start over?")) { state = blankState(); SIPIMG = []; ensureTargets(); save(); go("start"); } } }, "Clear this school"))));
}
function exportDraft() {
  const b = new Blob([JSON.stringify(state)], { type: "application/json" });
  download(b, `${(state.school.short || "school").replace(/[^\w -]/g, "")} - DEDP draft.json`);
}
async function importDraft(f) {
  try {
    const j = JSON.parse(await f.text());
    if (j.dedpBackup) {
      for (const [k, v] of Object.entries(j.schools)) { let key = k; while (INDEX[key]) key += "b"; INDEX[key] = j.index[k] || "School"; await DB.set("school:" + key, v); }
      await DB.set("index", JSON.stringify(INDEX)); toast(`${Object.keys(j.schools).length} schools restored.`); go("start"); return;
    }
    let n = 1; while (INDEX["s" + n]) n++; CUR = "s" + n;
    state = loadState(j); showOffice(); ensureTargets(); save(); toast("Draft opened as a new school."); go("school");
  }
  catch (e) { toast("That is not a draft file of this app.", true); }
}

// ---------------------------------------------------------------- School
function field(obj, key, label, opts = {}) {
  const inp = h(opts.area ? "textarea" : "input", { value: obj[key] ?? "", placeholder: opts.ph || "", rows: opts.area ? 3 : null,
    oninput: (e) => { obj[key] = e.target.value; save(); if (opts.onchange) opts.onchange(); } });
  if (opts.area) inp.value = obj[key] ?? "";
  return h("label", { class: "f" + (opts.wide ? " wide" : "") }, h("span", {}, label), inp);
}
function tableEditor(rows, cols, opts = {}) {
  const wrap = h("div", { class: "tbl" });
  const draw = () => {
    wrap.innerHTML = "";
    const t = h("table", {}, h("tr", {}, ...cols.map((c) => h("th", { style: c.w ? `width:${c.w}` : null }, c.label)), h("th", {}, "")));
    rows.forEach((r, k) => t.append(h("tr", {}, ...cols.map((c, j) => h("td", {},
      h(c.area ? "textarea" : "input", { value: r[j] ?? "", rows: c.area ? 2 : null, oninput: (e) => { r[j] = e.target.value; save(); } }))),
      h("td", {}, h("button", { class: "x", title: "Remove row", onclick: () => { rows.splice(k, 1); save(); draw(); } }, "×")))));
    wrap.append(t, h("button", { class: "small", onclick: () => { rows.push(cols.map(() => "")); save(); draw(); } }, "+ Add row"));
    $$("textarea", wrap).forEach((a, i) => (a.value = a.getAttribute("value") || ""));
  };
  draw();
  return wrap;
}
function listEditor(arr, label) {
  const ta = h("textarea", { rows: 5, oninput: (e) => { arr.splice(0, arr.length, ...e.target.value.split("\n").map((s) => s.trim()).filter(Boolean)); save(); } });
  ta.value = arr.join("\n");
  return h("label", { class: "f wide" }, h("span", {}, label + " (one per line)"), ta);
}

function viewSchool(m) {
  const s = state.school;
  const shortF = field(s, "short", "Short name (e.g. Bubog ES)", { onchange: () => { s.shortByUser = true; } });
  const nameF = field(s, "name", "School name (capitals)", { onchange: () => {
    s.nameByUser = true;
    if (!s.shortByUser) { s.short = shortOf(s.name); const i = shortF.querySelector("input"); if (i) i.value = s.short; }
  } });
  const L = state.schoolLock;
  const lockCard = h("div", { class: "card", style: "border-left:6px solid " + (L ? "#1C5E36" : "#C58B00") },
    h("h3", {}, L ? "School details saved" : "Save the school details"),
    h("p", { class: "muted" }, L
      ? `Saved ${fmtDT(Date.parse(L.at))}. When you upload files and click Read and analyze again, these details are kept: name, School ID, levels offered, head and other basic information, profile, enrolment, personnel, planning team, seal and cover photo. The files fill only what is not saved here. Changed something below? Click Save again.`
      : "Check the details below, then click Save. Saved details come first: uploading files again will not replace them (useful when the school changed after its 2023 SIP, e.g. it is now an integrated school)."),
    h("div", { class: "row" },
      h("button", { class: "primary", onclick: () => { saveSchoolLock(); toast("School details saved. Uploaded files will not replace them."); go("school"); } }, L ? "Save again" : "Save school details"),
      L ? h("button", { class: "ghost", onclick: () => { if (!confirm("Stop keeping the saved school details? The next Read and analyze will take them from the files again.")) return; delete state.schoolLock; save(); go("school"); } }, "Stop keeping") : ""));
  m.append(h("h2", {}, "School"), state.outside ? h("p", { class: "muted" }, "Anything you leave empty here prints as a blank line, which you can fill in later in Word or Excel. The Book 2 PDF cannot be typed on, so fill in the details here before making it.") : "", lockCard,
    h("div", { class: "card" }, h("h3", {}, "Basic information"),
      h("div", { class: "grid" },
        nameF, shortF, field(s, "id", "School ID", { onchange: () => {
          if (!/^\d{6}$/.test(String(s.id).trim())) return;
          const ch = applyOfficialSchool(); if (ch && ch.length) { save(); toast(`From the Division's school list: ${ch.join(", ")} updated.`); go("school"); }
        } }),
        field(s, "address", "Address"), field(s, "district", "District"), field(s, "division", "Division (e.g. Schools Division of …)"), state.outside ? field(s, "region", "Region (e.g. Region I – Ilocos Region)") : "",
        field(s, "head", "School Head"), field(s, "head_pos", "Position (e.g. Principal I)"), field(s, "teachers", "Number of teachers"),
        field(s, "psds", "PSDS"), field(s, "psds_pos", "PSDS position"), field(s, "sds", "SDS"), field(s, "sds_pos", "SDS position"),
        ...(state.outside ? [field(s, "asds", "ASDS"), field(s, "asds_pos", "ASDS position"), field(s, "planning", "Division planning officer (validates the SIP)"), field(s, "planning_pos", "Planning officer's position")] : []),
        field(s, "motto", "Motto / tagline (from the SIP)", { wide: true }), field(s, "cover_line", "Cover line (offering, founding year)", { wide: true })),
      h("label", { class: "f" }, h("span", {}, "Levels offered"),
        h("select", { onchange: (e) => { setLevels(e.target.value); state.levelsByUser = true; save(); toast("Levels offered changed: cover line, indicators, targets and starter text updated."); go("school"); } },
          ...[["K6", "Kindergarten to Grade 6"], ["K10", "Integrated: K to Grade 10"], ["K12", "Integrated: K to Grade 12"], ["SEC", "Secondary: Grades 7 to 12"]].map(([v, t]) => h("option", { value: v, selected: state.levels === v }, t))))),
    state.outside ? "" : h("div", { class: "card" }, h("h3", {}, "Numbers for Book 3, Chapter 4"),
      h("p", { class: "muted" }, "The percentages in Chapter 4 are the Division's targets and cannot be changed. The number of teachers and learners beside them is computed from these. Anything left empty prints as a blank line (____) that you can fill in later in Word."),
      h("div", { class: "grid" }, field(s, "learners", "Total learners"), ...((c) => [...(state.levels === "SEC" ? [] : [["k", "Kindergarten"], ...[1, 2, 3, 4, 5, 6].map((n) => ["g" + n, "Grade " + n])]), ...(state.levels === "K6" ? [] : [7, 8, 9, 10].map((n) => ["g" + n, "Grade " + n])), ...(/K12|SEC/.test(state.levels) ? [["g11", "Grade 11"], ["g12", "Grade 12"]] : []),
        ...(state.levels === "K6" ? [] : [...(state.levels === "SEC" ? [] : [["te", "Elementary teachers"]]), ["tj", "Junior High School teachers"], ...(/K12|SEC/.test(state.levels) ? [["ts", "Senior High School teachers"]] : [])]),
        ["rooms", "Number of classrooms"], ["wasted", "Severely wasted and wasted learners"], ["rem_e", "Learners needing reading remediation"]].map(([k, l]) => field(c, k, l)))(s.counts || (s.counts = {})))),
    h("div", { class: "card" }, h("h3", {}, "Seal, cover photo and colors"), imagePickers()),
    h("div", { class: "card" }, h("h3", {}, "Profile facts"), h("p", { class: "muted" }, "Item and details, e.g. Founded | 1930. Cite the SIP where a fact comes from it."),
      tableEditor(state.facts, [{ label: "Item", w: "25%" }, { label: "Details", area: true }])),
    h("div", { class: "card" }, h("h3", {}, "Enrolment trend"),
      tableEditor(state.trend, [{ label: "School year", w: "20%" }, { label: "Enrolment", w: "15%" }, { label: "Source / note" }])),
    h("div", { class: "card" }, h("h3", {}, "Personnel"), tableEditor(state.personnel, [{ label: "Position" }, { label: "Number", w: "15%" }])),
    h("div", { class: "card" }, h("h3", {}, "School Planning Team"),
      h("p", { class: "muted" }, "Paste from Word or Excel: one member per line, Name | Position | Role (tabs also work)."),
      h("textarea", { id: "teampaste", rows: 3, placeholder: "JUAN DELA CRUZ | Teacher III | Member" }),
      h("button", { class: "small", onclick: () => { const t = $("#teampaste").value.split("\n").map((l) => l.split(/\t|\|/).map((x) => x.trim())).filter((r) => r[0]); state.team.push(...t.map((r) => [r[0], r[1] || "", r[2] || "Member"])); save(); go("school"); } }, "Add pasted members"),
      tableEditor(state.team, [{ label: "Name" }, { label: "Position / sector" }, { label: "Role in SPT", w: "20%" }])),
    h("div", { class: "card" }, h("h3", {}, "Organizational SWOT (whole school)"),
      h("p", { class: "muted" }, "Strengths and weaknesses are facts; opportunities and threats are IF …, THEN … statements."),
      h("div", { class: "grid2" }, listEditor(state.org.S, "Strengths"), listEditor(state.org.W, "Weaknesses"), listEditor(state.org.O, "Opportunities"), listEditor(state.org.T, "Threats"))),
    h("button", { onclick: () => go("targets") }, "Next: Targets →"));
}

// a seal on a white square, 400 px
async function squarePicture(src) {
  const im = await loadImg(src), cv = document.createElement("canvas"); cv.width = cv.height = 400; const c = cv.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, 400, 400); const k = Math.min(400 / im.width, 400 / im.height); c.drawImage(im, (400 - im.width * k) / 2, (400 - im.height * k) / 2, im.width * k, im.height * k);
  return cv.toDataURL("image/jpeg", 0.92);
}
// an empty circle in place of a seal that was not uploaded (right-click it in Word: Change Picture)
function emptySeal(words, type) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 360; const c = cv.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, 360, 360); c.strokeStyle = "#8a8a8a"; c.lineWidth = 6; c.setLineDash([18, 12]); c.beginPath(); c.arc(180, 180, 168, 0, 7); c.stroke();
  c.fillStyle = "#6a6a6a"; c.font = "bold 46px Arial, sans-serif"; c.textAlign = "center"; words.forEach((w, i) => c.fillText(w, 180, 196 + (i - (words.length - 1) / 2) * 56));
  return cv.toDataURL(type || "image/jpeg", 0.92);
}
// images: seal (round crop), cover (2.35:1), photo (1.44:1)
function imagePickers() {
  const box = h("div", {});
  const prev = (k, w) => state.images[k] ? h("img", { src: state.images[k], style: `width:${w}px;border:1px solid #ccc;background:#fff` }) : h("div", { class: "ph", style: `width:${w}px` }, "none yet");
  const row = h("div", { class: "row", style: "align-items:flex-end" },
    h("div", {}, h("b", {}, "School seal"), h("br"), prev("seal", 110)),
    h("div", {}, h("b", {}, "Cover photo"), h("br"), prev("cover", 260)),
    h("div", {}, h("b", {}, "Contents-page photo"), h("br"), prev("photo", 170)));
  const theme = h("div", { class: "row" }, h("b", {}, "Colors: "),
    ...Object.keys(THEMES).map((n) => h("button", { class: "swatch" + (state.themeName === n ? " on" : ""), style: `background:#${THEMES[n].cover};color:#fff`, onclick: () => { state.theme = { ...THEMES[n] }; state.themeName = n; save(); go("school"); } }, n)),
    h("button", { class: "small", onclick: () => themeFromSeal() }, "Match the seal"),
    h("span", { class: "muted" }, " Pick colors that differ from nearby schools."));
  const office = !state.outside ? "" : h("div", { class: "row", style: "align-items:flex-end" }, ...[["region", "Region seal"], ["division", "Division seal"]].map(([k, t]) => h("div", {}, h("b", {}, t), h("br"), prev(k, 80), h("br"),
    h("label", { class: "btn small" }, "Upload", h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { state.images[k] = await squarePicture(await fileToDataUrl(f)); save(); go("school"); } catch (x) { toast("That picture could not be read.", true); } } })))));
  const pool = h("div", { class: "pool" });
  const own = h("label", { class: "btn small" }, "Upload a picture", h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; const src = await fileToDataUrl(f); SIPIMG.unshift({ name: f.name, src, inHeader: false }); drawPool(); } }));
  const drawPool = () => {
    pool.innerHTML = "";
    if (!SIPIMG.length) pool.append(h("p", { class: "muted" }, "Pictures from the uploaded SIP appear here. You can also upload your own."));
    SIPIMG.slice(0, 120).forEach((im) => pool.append(h("div", { class: "thumb" }, h("img", { src: im.src, title: im.name }),
      h("div", {}, im.inHeader ? h("small", { class: "tag" }, "header/footer") : "",
        h("button", { class: "tiny", onclick: () => cropDialog(im.src, "seal") }, "Seal"),
        h("button", { class: "tiny", onclick: () => cropDialog(im.src, "cover") }, "Cover"),
        h("button", { class: "tiny", onclick: () => cropDialog(im.src, "photo") }, "Photo")))));
  };
  drawPool();
  box.append(row, office, theme, h("div", { class: "row" }, own, field(state, "photo_caption", "Caption of the contents-page photo", { wide: true })), pool);
  return box;
}
function fileToDataUrl(f) { return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }); }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

async function cropDialog(src, kind) {
  const im = await loadImg(src);
  const ratio = kind === "seal" ? 1 : kind === "cover" ? 2.35 : 340 / 236;
  const maxW = Math.min(760, window.innerWidth - 80), sc = Math.min(maxW / im.width, 480 / im.height, 1);
  const cv = h("canvas", { width: Math.round(im.width * sc), height: Math.round(im.height * sc), style: "cursor:crosshair;max-width:100%" });
  let bw = Math.min(im.width, im.height * ratio) * (kind === "seal" ? 0.6 : 1), cx = im.width / 2, cy = im.height / 2;
  const draw = () => {
    const c = cv.getContext("2d"); c.drawImage(im, 0, 0, cv.width, cv.height);
    const bh = bw / ratio; c.strokeStyle = "#ff0040"; c.lineWidth = 2;
    if (kind === "seal") { c.beginPath(); c.arc(cx * sc, cy * sc, (bw / 2) * sc, 0, 7); c.stroke(); }
    else c.strokeRect((cx - bw / 2) * sc, (cy - bh / 2) * sc, bw * sc, bh * sc);
  };
  cv.addEventListener("click", (e) => { const r = cv.getBoundingClientRect(); cx = (e.clientX - r.left) / r.width * im.width; cy = (e.clientY - r.top) / r.height * im.height; draw(); });
  const sl = h("input", { type: "range", min: 5, max: 100, value: Math.round(bw / Math.min(im.width, im.height * ratio) * 100), oninput: (e) => { bw = Math.min(im.width, im.height * ratio) * e.target.value / 100; draw(); } });
  const dlg = h("div", { class: "modal" }, h("div", { class: "modal-in" },
    h("h3", {}, kind === "seal" ? "Seal: click its center, then size the circle" : "Click the center of the area to keep; adjust the size"),
    cv, h("div", { class: "row" }, "Size ", sl),
    h("div", { class: "row" },
      h("button", { onclick: () => { state.images[kind] = cropTo(im, cx, cy, bw, ratio, kind); if (kind === "seal" && !state.themeName) themeFromSeal(); save(); dlg.remove(); go("school"); } }, "Use this"),
      h("button", { class: "ghost", onclick: () => dlg.remove() }, "Cancel"))));
  document.body.append(dlg); draw();
}
function cropTo(im, cx, cy, bw, ratio, kind) {
  const bh = bw / ratio;
  const W = kind === "seal" ? 600 : kind === "cover" ? 1200 : 900, H = Math.round(W / ratio);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  if (kind === "seal") { c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 1, 0, 7); c.clip(); }
  else { c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); }
  c.drawImage(im, cx - bw / 2, cy - bh / 2, bw, bh, 0, 0, W, H);
  return kind === "seal" ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.9);
}
async function themeFromSeal() {
  if (!state.images.seal) { toast("Choose the seal first.", true); return; }
  const im = await loadImg(state.images.seal);
  const cv = document.createElement("canvas"); cv.width = 80; cv.height = 80; const c = cv.getContext("2d"); c.drawImage(im, 0, 0, 80, 80);
  const d = c.getImageData(0, 0, 80, 80).data; const bins = {};
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const [hh, ss, ll] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    if (ss < 0.35 || ll < 0.15 || ll > 0.8) continue;
    const k = Math.round(hh * 24) % 24; bins[k] = (bins[k] || 0) + 1;
  }
  const top = Object.entries(bins).sort((a, b) => b[1] - a[1])[0];
  if (!top) { toast("The seal has no strong color; pick a preset.", true); return; }
  const hue = (+top[0]) / 24;
  const hx = (l, s) => hsl2hex(hue, s, l);
  state.theme = { main: hx(0.2, 0.45), cover: hx(0.3, 0.65), cover_text: hx(0.92, 0.6), accent: "E3B341", gold: "F2D27E", lgold: "FFF6DE", lblue: hx(0.94, 0.45) };
  state.themeName = "Seal"; save(); go("school");
}
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; } return [hh, s, l]; }
function hsl2hex(hh, s, l) { const f = (n) => { const k = (n + hh * 12) % 12, a = s * Math.min(l, 1 - l); const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, "0"); }; return (f(0) + f(8) + f(4)).toUpperCase(); }

// ---------------------------------------------------------------- Targets
function viewTargets(m) {
  ensureTargets();
  let only = false;
  const body = h("div", {});
  const draw = () => {
    body.innerHTML = "";
    let cur = null;
    const t = h("table", { class: "targets" }, h("tr", {}, ...["Indicator", "Type", "Baseline 2025", "2026", "2027", "2028", "Basecamp 2", "Basecamp 3", "Source / remarks"].map((x) => h("th", {}, x))));
    for (const i of struct()) {
      const g = state.targets[i.id];
      const missing = g.src !== "NA" && g.t.some((x) => !String(x || "").trim());
      if (only && !missing) continue;
      if (i.outcome !== cur) { cur = i.outcome; t.append(h("tr", { class: "oc" }, h("td", { colspan: 9 }, OUTCOMES[cur]))); }
      const inp = (val, set, ph) => h("input", { value: val ?? "", placeholder: ph || "", disabled: g.src === "NA", oninput: (e) => { set(e.target.value); g.touched = true; save(); } });
      t.append(h("tr", { class: g.src.toLowerCase() + (missing ? " miss" : "") },
        h("td", { class: "ind" }, h("b", {}, `${i.outcome < 6 ? "O" + i.outcome : "L"} #${i.no} `), i.title.length > 90 ? i.title.slice(0, 88) + "…" : i.title, i.level ? h("div", { class: "lv" }, i.level) : ""),
        h("td", {}, h("select", { onchange: (e) => { g.src = e.target.value; g.touched = true; if (g.src === "NEW" && !g.base) g.base = "NDA"; save(); draw(); } },
          ...["SIP", "NEW", "NA"].map((v) => h("option", { value: v, selected: g.src === v }, v)))),
        h("td", {}, inp(g.base, (v) => (g.base = v), "NDA")),
        h("td", {}, inp(g.t[0], (v) => (g.t[0] = v))), h("td", {}, inp(g.t[1], (v) => (g.t[1] = v))), h("td", {}, inp(g.t[2], (v) => (g.t[2] = v))),
        h("td", {}, inp(g.bc2, (v) => (g.bc2 = v), g.src === "SIP" ? "= 2028" : "")), h("td", {}, inp(g.bc3, (v) => (g.bc3 = v), g.src === "SIP" ? "= 2028" : "")),
        h("td", {}, h("input", { value: g.note || "", title: g.from || "", placeholder: g.src === "SIP" ? "SO number and notes" : "", oninput: (e) => { g.note = e.target.value; save(); } }))));
    }
    body.append(t);
  };
  m.append(h("h2", {}, "Targets (dashboard)"),
    h("div", { class: "card" },
      h("p", {}, h("b", {}, "SIP"), " = copied from the SIP KPI table: baseline is the SIP's 2025 column, then 2026–2028, unchanged. ",
        h("b", {}, "NEW"), " = the SIP never measured it: baseline NDA, targets set by the School Planning Team. ", h("b", {}, "NA"), " = not applicable."),
      h("p", { class: "muted" }, "Write a number of teachers or learners with a bar: 39|100% means 39 teachers, target 100%. Hover over a remark to see the SIP row it came from. Basecamps 2 and 3 of SIP rows default to the 2028 target."),
      h("label", {}, h("input", { type: "checkbox", onchange: (e) => { only = e.target.checked; draw(); } }), " Show only rows with missing targets")),
    body, h("button", { onclick: () => go("projects") }, "Next: Projects →"));
  draw();
}

// ---------------------------------------------------------------- Projects
function viewProjects(m) {
  const body = h("div", {});
  const draw = () => {
    body.innerHTML = "";
    const t = h("table", { class: "ppas" }, h("tr", {}, ...["Project name", "Meaning of the acronym", "Status", "Outcome", "Lead person", "Description", ""].map((x) => h("th", {}, x))));
    state.ppas.forEach((p, k) => {
      const inp = (key, area) => { const el = h(area ? "textarea" : "input", { value: p[key] ?? "", rows: area ? 2 : null, oninput: (e) => { p[key] = e.target.value; save(); } }); if (area) el.value = p[key] || ""; return el; };
      t.append(h("tr", {}, h("td", {}, inp("name")), h("td", {}, inp("acr", true)),
        h("td", {}, h("select", { onchange: (e) => { p.status = e.target.value; save(); } }, ...STATUSES.map((s) => h("option", { selected: p.status === s }, s)))),
        h("td", {}, h("select", { onchange: (e) => { p.outcome = +e.target.value; save(); } }, ...[1, 2, 3, 4, 5, 6].map((o) => h("option", { value: o, selected: +p.outcome === o }, o === 6 ? "Levers" : "O" + o)))),
        h("td", {}, inp("lead")), h("td", {}, inp("desc", true)),
        h("td", {}, h("button", { class: "x", onclick: () => { if (confirm(`Remove ${p.name}?`)) { state.ppas.splice(k, 1); save(); draw(); } } }, "×"))));
    });
    body.append(t, h("button", { class: "small", onclick: () => { state.ppas.push({ code: nextCode(state), name: "Project ", acr: "", status: "New (proposed)", outcome: 2, lead: "", desc: "" }); save(); draw(); } }, "+ Add project"));
  };
  m.append(h("h2", {}, "Projects (PPAs) and acronyms"),
    h("div", { class: "card" }, h("p", {}, "Keep every SIP project's name and acronym meaning exactly as the SIP writes it. Remove names that are not this school's projects. Add standing DepEd programs (SBFP, ARAL, CPC, GAD) and a few new projects for indicators no project covers – Akeanon or Filipino names with their meaning work well."),
      h("p", { class: "muted" }, "Outcome: 1 Teachers • 2 Learners' wellbeing and access • 3 Governance • 4 Quality • 5 Graduates and ALS • Levers.")),
    body, h("button", { onclick: () => go("narr") }, "Next: Narrative →"));
  draw();
}

// ---------------------------------------------------------------- Narrative
// a project name, not a sentence the SIP reader took for one ("The school has organized", "committed designated guidance advocate")
function isPPAName(n) {
  const t = String(n || "").trim(), w = t.split(/\s+/);
  if (!t || /^[a-z]/.test(t) && !/^(i|e)[A-Z]/.test(t)) return false;
  if (/^\d+[.)]?$/.test(t) || /^(SO|IO|GO|EO|TO)\s*\d+(\.\d+)*\s*[:.\-–]/i.test(t)) return false;   // a bare number, or an objective line ("SO 4.2: Achieved …")
  if (/^(the|a|an|our|we|it|this|there|school has|learners|teachers)\b/i.test(t) && !/^the\s+[A-Z]{2,}/.test(t)) return false;
  if (/\b(has|have|is|are|was|were|had|implemented|organized|conducted)\b/i.test(t) && !/^(project|program|oplan|brigada|school-based|sbfp|gulayan)\b/i.test(t)) return false;
  return w.length <= 14 && !/[,;]\s*(and|or)?\s*$/.test(t);
}
function pickPPA(role) {
  const re = ROLE_WORDS[role];
  const txt = (p) => `${p.name} ${p.acr} ${p.desc}`;
  const hit = re && (state.ppas.find((p) => isPPAName(p.name) && re.test(txt(p))) || state.ppas.find((p) => re.test(txt(p))));
  return hit ? hit.code : "";
}
function narrGroups() {
  return groupsOf(struct()).filter((g) => g.items.some((i) => state.targets[i.id] && state.targets[i.id].src !== "NA"));
}
function starterFor(g) {
  const key = STARTER[g.items[0].id] ? g.items[0].id : STARTER_ALIAS[g.items[0].id] || g.items.map((i) => i.id).find((id) => STARTER[id]);
  const st = STARTER[key];
  if (!st) return null;
  const S = state.school.short || "the school";
  const f = (s) => s.replace(/\{S\}/g, S);
  const [role, stock, swot, key2, imm, strat] = st;
  const main = pickPPA(role) || (state.ppas.find((p) => +p.outcome === +g.items[0].outcome) || {}).code || "";
  return {
    stock: stock.map((x) => x.map(f)),
    swot: (() => { const pn = main ? ((state.ppas.find((p) => p.code === main) || {}).name || "") : "";
      const r = typeof swotByRule === "function" ? swotByRule(key, g.items, pn) : null;
      return { ppa: "Name of PPA: " + (main ? (state.ppas.find((p) => p.code === main) || {}).name : "(choose)"), S: r ? r.S : f(swot[0]), W: r ? r.W : f(swot[1]), O: f(swot[2]), T: f(swot[3]), est: r && r.est.length ? r.est : undefined }; })(),
    key: f(key2), imm: imm.map(f), strat: strat.map(([d, i, r]) => [f(d), f(i), pickPPA(r) || main]),
    lab: g.items.length > 1 ? "All rows of this indicator" : "", starter: true,
  };
}
// starter Strengths/Weaknesses saved before the SWOT rule are rewritten by the rule (text typed by the school is kept)
function upgradeSwot() {
  if (typeof swotByRule !== "function" || !state.narr) return 0;
  let n = 0;
  for (const g of narrGroups()) {
    const id = g.items[0].id, nr = state.narr[id];
    if (!nr || !nr.swot) continue;
    const key = STARTER[id] ? id : STARTER_ALIAS[id] || g.items.map((i) => i.id).find((k) => STARTER[k]);
    const st = STARTER[key]; if (!st) continue;
    const S0 = state.school.short || "the school", f = (x) => x.replace(/\{S\}/g, S0);
    const mc = pickPPA(st[0]), pn = mc ? ((state.ppas.find((p) => p.code === mc) || {}).name || "") : "";
    const r = swotByRule(key, g.items, pn); if (!r) continue;
    let ch = 0;
    if ((!/which led to/i.test(nr.swot.S) && (!nr.swot.S || nr.swot.S === f(st[2][0]))) || /___/.test(nr.swot.S)) { nr.swot.S = r.S; ch++; }
    if ((!/which resulted to/i.test(nr.swot.W) && (!nr.swot.W || nr.swot.W === f(st[2][1]))) || /___/.test(nr.swot.W)) { nr.swot.W = r.W; ch++; }
    if (ch) { nr.swot.est = r.est.length ? r.est : undefined; n += ch; }
  }
  return n;
}
function fillStarters(force) {
  let n = 0;
  for (const g of narrGroups()) {
    const id = g.items[0].id;
    if (state.narr[id] && !force) continue;
    const s = starterFor(g); if (s) { state.narr[id] = s; n++; }
  }
  save(); return n;
}
function viewNarr(m) {
  if (!Object.keys(state.narr).length) fillStarters(); else if (upgradeSwot()) save();
  const opts = () => [h("option", { value: "" }, "(choose a project)"), ...state.ppas.map((p) => h("option", { value: p.code }, p.name))];
  const list = h("div", {});
  let cur = null;
  for (const g of narrGroups()) {
    const id = g.items[0].id;
    if (g.outcome !== cur) { cur = g.outcome; list.append(h("h3", { class: "ochead" }, OUTCOMES[cur])); }
    const n = state.narr[id];
    const card = h("details", { class: "card narr" + (n && n.starter ? " starter" : "") },
      h("summary", {}, `#${g.no} ${g.title}`, n ? (n.starter ? h("span", { class: "tag warn" }, "starter text – edit") : h("span", { class: "tag ok" }, "edited")) : h("span", { class: "tag" }, "empty")));
    card.addEventListener("toggle", () => { if (card.open && !card.dataset.drawn) { card.dataset.drawn = 1; card.append(narrEditor(id, g, opts)); } });
    list.append(card);
  }
  m.append(h("h2", {}, "Narrative: stock taking, SWOT, challenges and strategies"),
    h("div", { class: "card" },
      h("p", {}, "Each indicator starts with general starter text. Rewrite it with this school's facts from the SIP – numbers, names, real problems. A card turns green once you edit it."),
      h("div", { class: "row" },
        h("button", { class: "small", onclick: () => { const k = fillStarters(false); toast(`${k} empty indicators filled.`); go("narr"); } }, "Fill empty indicators with starter text"),
        h("button", { class: "small ghost", onclick: () => { if (confirm("Replace ALL narrative with starter text? Your edits will be lost.")) { fillStarters(true); go("narr"); } } }, "Reset all to starter text"))),
    list, h("button", { onclick: () => go("fin") }, "Next: Financial Plan →"));
}
function narrEditor(id, g, opts) {
  const n = state.narr[id] || (state.narr[id] = { stock: [], swot: { ppa: "", S: "", W: "", O: "", T: "" }, key: "", imm: [], strat: [], lab: g.items.length > 1 ? "All rows of this indicator" : "" });
  const touch = () => { n.starter = false; save(); };
  const box = h("div", {});
  const ta = (obj, key, label, rows = 2) => { const t = h("textarea", { rows, oninput: (e) => { obj[key] = e.target.value; touch(); } }); t.value = obj[key] || ""; return h("label", { class: "f wide" }, h("span", {}, label), t); };
  const draw = () => {
    box.innerHTML = "";
    if (g.items.length > 1) box.append(h("label", { class: "f wide" }, h("span", {}, "Label (this text covers these rows: " + g.items.map((i) => i.level).join(", ") + ")"),
      h("input", { value: n.lab || "", oninput: (e) => { n.lab = e.target.value; touch(); } })));
    box.append(h("h4", {}, "Stock taking"));
    n.stock.forEach((s, k) => box.append(h("div", { class: "row" },
      h("select", { onchange: (e) => { s[0] = e.target.value; touch(); } }, ...["Stop", "Continue", "Modify"].map((a) => h("option", { selected: s[0] === a }, a))),
      h("input", { value: s[1], placeholder: "Intervention / PAP", style: "flex:1", oninput: (e) => { s[1] = e.target.value; touch(); } }),
      h("input", { value: s[2], placeholder: "Reason", style: "flex:2", oninput: (e) => { s[2] = e.target.value; touch(); } }),
      h("button", { class: "x", onclick: () => { n.stock.splice(k, 1); touch(); draw(); } }, "×"))));
    box.append(h("button", { class: "tiny", onclick: () => { n.stock.push(["Continue", "", ""]); touch(); draw(); } }, "+ stock-taking row"));
    box.append(h("h4", {}, "SWOT"), h("div", { class: "grid2" }, ta(n.swot, "ppa", "Existing strategies / PPA", 1), h("span"),
      ...(n.swot.est ? [h("p", { class: "warn", style: "grid-column:1/-1;margin:0" }, "Estimated numbers (no data in the SIP; based on the school's size and targets) – please check: " + n.swot.est.join(", ") + ". ", h("button", { class: "tiny", onclick: () => { delete n.swot.est; save(); go("narr"); } }, "Checked"))] : []),
      ta(n.swot, "S", "Strengths: a number + what you do well, which led to (result)"), ta(n.swot, "W", "Weaknesses: a number + what you do poorly, which resulted to (result)"), ta(n.swot, "O", "Opportunities (IF …, THEN …)"), ta(n.swot, "T", "Threats (IF …, THEN …)")));
    box.append(h("h4", {}, "Challenges and strategies"), ta(n, "key", "Key challenge – why the outcome is not yet reached", 1));
    n.imm.forEach((im, k) => {
      const st = n.strat[k] || (n.strat[k] = ["", "", ""]);
      const sel = h("select", { onchange: (e) => { st[2] = e.target.value; touch(); } }, ...opts()); sel.value = st[2] || "";
      box.append(h("div", { class: "strat" },
        h("input", { value: im, placeholder: "Immediate challenge", oninput: (e) => { n.imm[k] = e.target.value; touch(); } }),
        h("input", { value: st[0], placeholder: "Strategic direction", oninput: (e) => { st[0] = e.target.value; touch(); } }),
        h("input", { value: st[1], placeholder: "Strategic intervention", oninput: (e) => { st[1] = e.target.value; touch(); } }),
        sel, h("button", { class: "x", onclick: () => { n.imm.splice(k, 1); n.strat.splice(k, 1); touch(); draw(); } }, "×")));
    });
    box.append(h("button", { class: "tiny", onclick: () => { n.imm.push(""); n.strat.push(["", "", ""]); touch(); draw(); } }, "+ challenge and strategy"),
      h("button", { class: "tiny ghost", onclick: () => { const s = starterFor(g); if (s) { state.narr[id] = s; save(); toast("Starter text restored."); go("narr"); } } }, "Restore starter text"));
  };
  draw();
  return box;
}

// ---------------------------------------------------------------- Financial plan
function viewFin(m) {
  const prev = h("div", {});
  const drawPrev = () => {
    prev.innerHTML = "";
    if (!state.fin.length) { prev.append(h("p", { class: "muted" }, "No financial plan uploaded yet.")); return; }
    const tot = [0, 0, 0, 0];
    const t = h("table", { class: "fin" }, h("tr", {}, ...["Project", "Indicator", "Output", "2025", "2026", "2027", "2028", "Fund"].map((x) => h("th", {}, x))));
    for (const [, ind, code, , , origin, outs, src] of state.fin) {
      const p = state.ppas.find((x) => x.code === code) || { name: code };
      outs.forEach(([o, , , fi], k) => { fi.forEach((v, j) => (tot[j] += v || 0)); t.append(h("tr", { class: origin === "NEW" ? "new" : "" }, h("td", {}, k ? "" : p.name), h("td", {}, k ? "" : ind), h("td", {}, o), ...fi.map((v) => h("td", { class: "num" }, v === null ? "NDA" : Number(v).toLocaleString())), h("td", {}, k ? "" : src))); });
    }
    t.append(h("tr", { class: "tot" }, h("td", { colspan: 3 }, "TOTAL"), ...tot.map((v) => h("td", { class: "num" }, v.toLocaleString())), h("td")));
    prev.append(t);
    if (state.aip.length) prev.append(h("p", {}, `AIP ${state.aipYear}: ${state.aip.length} lines.`));
  };
  m.append(h("h2", {}, "Financial Plan"),
    h("div", { class: "card" },
      h("ol", {}, h("li", {}, "Download the template. It already lists this school's projects."),
        h("li", {}, "Copy the SIP six-year Work and Financial Plan into it: 2025 = Year 3, 2026–2028 = Years 4–6. Blank = NDA. Add new projects as NEW rows."),
        h("li", {}, "Optional: fill the AIP sheet if you have the AIP for the plan year."),
        h("li", {}, "Upload the filled file here. You can upload again after corrections.")),
      h("div", { class: "row" },
        h("button", { onclick: async () => download(await makeFinTemplate(state), `${state.school.short || "School"} - Financial Plan template.xlsx`) }, "Download template"),
        h("label", { class: "btn" }, "Upload filled template", h("input", { type: "file", hidden: true, onchange: async (e) => {
          const f = e.target.files[0]; if (!f) return;
          try { const r = await readFinWorkbook(f); state.finRows = r.rows; state.fin = finFromRows(state, r.rows); state.aip = r.aip; state.aipYear = r.aipYear; save(); toast(`${r.rows.length} rows imported.`); drawPrev(); }
          catch (err) { toast(err.message, true); }
        } }))),
      field(state.notes, "fin", "Notes on the financial plan (odd figures copied as printed, etc.)", { area: true, wide: true })),
    prev, h("button", { onclick: () => go("gen") }, "Next: Generate →"));
  drawPrev();
}

// ---------------------------------------------------------------- assemble D for the builders
function buildText() {
  const S = state.school.short || "the school";
  const lv = state.levels;
  const hasAip = state.aip.length > 0;
  return {
    data_note: `DATA NOTE: Sources are the ${S} SIP ${state.school.sip_period}${hasAip ? " and the AIP " + state.aipYear : ""}. Baselines (2025) and 2026–2028 targets of SIP indicators are copied from the SIP without change; NDA (No Data Available) is written where the SIP has none. The Financial Plan copies the SIP six-year plan (2025 = Year 3; 2026–2028 = Years 4–6). ${hasAip ? "" : "No AIP was supplied, so no AIP section is included. "}New DEDP indicators and new projects carry targets set by the School Planning Team.${state.notes.data ? " " + state.notes.data : ""}`,
    legend: `Legend: Baseline (2025) and Original targets are taken from the ${S} SIP ${state.school.sip_period} and are retained unchanged (Division-approved). NDA = no data available in the SIP. Shaded Revised cells = targets set by the School Planning Team for new DEDP indicators that have no SIP target. NA = not applicable.`,
    levels_note: { K6: "This file keeps Kindergarten–Grade 6 indicators; Junior/Senior High School, JDVP, PISA, ALS and Outcome #5 rows are marked NA or removed.", K10: "This file follows the Division template for a K–10 integrated school; rows that do not apply are marked NA.", K12: "This file follows the full Division template for a K–12 integrated school; rows that do not apply are marked NA.", SEC: "This file follows the Division template for a secondary school; elementary rows are marked NA." }[lv],
    als_note: lv === "K6" ? `${S} has no Senior High School. Out-of-school children and youth are referred to the District ALS program; other Outcome #5 indicators apply to Senior High School only.` : "",
    tags: { SIP: "SIP 2023–2028 – targets retained", AIP: "AIP amounts", NEW: "New PPA – 2025: NDA" },
    fin_note: `Rows tagged [SIP] copy the physical and financial targets of the SIP six-year plan without change (2025 = Year 3; 2026–2028 = Years 4–6). NDA = blank in the SIP. Every total here is a formula of the yearly amounts. Rows tagged [New PPA] show NDA for 2025 and targets set by the School Planning Team.${state.notes.fin ? " " + state.notes.fin : ""}`,
    aip_label: `AIP ${state.aipYear || ""}`.trim(), aip_title: `ANNUAL IMPLEMENTATION PLAN ${state.aipYear || ""}`.trim(),
    aip_note: "Each AIP line names the SIP project it carries out.",
    toc_fin: ["Financial Plan", "Physical and financial targets FY 2025–2028 per project" + (hasAip ? ", and the AIP" : "")],
    photo_caption: state.photo_caption || `${S}`,
    acr_note: "Projects from the SIP keep the names and acronym meanings written there; new projects show the meaning of their names.",
  };
}
function toD() {
  if (upgradeSwot()) save();
  const S = state.school, short = S.short || S.name;
  const items = struct().map((i) => ({ ...i, stock: [], swot: null, chal: null, strat: [] }));
  for (const it of items) {
    const g = state.targets[it.id] || { src: "NA", t: ["", "", ""] };
    if (g.src === "SIP") {
      const t = g.t.map((x) => _p(x));
      const t28 = g.t[2];
      it.dash = { base: _p(g.base || "NDA"), rev: t, orig: g.orig ? g.orig.map((x) => _p(x || "NDA")) : t.map((x) => [...x]), why: ["", "", ""], rem: `From ${short} SIP ${S.sip_period}${g.note ? ", " + g.note : ""}`, bc2: _p(g.bc2 || t28), bc3: _p(g.bc3 || t28), src: "SIP" };
    } else if (g.src === "NEW") {
      it.dash = { base: _p(g.base || "NDA"), rev: g.t.map((x) => { const q = _p(x); if (!q[0] && /%/.test(q[1])) q[0] = countFor(it); return q; }), orig: [["", "NDA"], ["", "NDA"], ["", "NDA"]], why: ["New indicator", "New indicator", "New indicator"],
        rem: g.note || `New DEDP indicator; targets set by the ${short} Planning Team.`, bc2: _p(g.bc2), bc3: _p(g.bc3), src: "NEW" };
    } else {
      const na = ["", "NA"];
      it.dash = { base: na, rev: [na, na, na], orig: [na, na, na], why: ["", "", ""], rem: g.note || "Not applicable to the school", bc2: na, bc3: na, src: "NA" };
    }
  }
  for (const g of groupsOf(items)) {
    const n = state.narr[g.items[0].id];
    if (!n) continue;
    const it = g.items.find((i) => i.dash.src !== "NA"); if (!it) continue;
    it.stock = n.stock.filter((s) => s[1] || s[2]).map((s) => (s[1] && !/^none$/i.test(String(s[1]).trim()) ? [s[0], s[1], exactReason(s[2], it, g)] : [...s]));
    if (g.items.length > 1) it.nlevel = n.lab || "All rows";
    const imm = n.imm.filter((x) => x && x.trim());
    if (n.swot && (n.swot.S || n.swot.W) && n.key && imm.length) {
      it.swot = { ...n.swot };
      it.chal = { key: _up(n.key), imm: imm.map(_up) };
      it.strat = n.imm.map((x, k) => [x, n.strat[k] || ["", "", ""]]).filter(([x]) => x && x.trim()).map(([, s]) => [_up(s[0]), s[1], s[2]]);
      if (/\(choose\)/.test(it.swot.ppa || "")) { const c = it.strat.map((x) => x[2]).find(Boolean), p = c && state.ppas.find((q) => q.code === c); if (p) it.swot.ppa = "Name of PPA: " + p.name; }
    }
  }
  const ppas = state.ppas.map((p) => ({ code: p.code, name: p.name, acr: p.acr || "", status: p.status || SIP_, outcome: +p.outcome || 2, lead: p.lead || "", desc: p.desc || "" }));
  const fin = state.fin.map((e) => { const x = JSON.parse(JSON.stringify(e)); if (![1, 2, 3, 4, 5].includes(x[0])) x[0] = 3; return x; });
  const aip_total = { mooe: 0, sef: 0, oth: 0, tot: 0 };
  const aip = state.aip.map((a) => { const t = a.mooe + a.sef + a.oth; aip_total.mooe += a.mooe; aip_total.sef += a.sef; aip_total.oth += a.oth; aip_total.tot += t; return { ...a, tot: t }; });
  const school = { ...withBlanks(S), plan_period: "2026–2028 (Phase 2, Basecamp 1)", baseline_sy: "SY 2025–2026" };
  const D = { school, theme: state.theme, enrol: [], trend: state.trend.filter((r) => r[0]), personnel: state.personnel.filter((r) => r[0]),
    facts: state.facts.filter((r) => r[0]), team: state.team.filter((r) => r[0]), ppas, org: state.org, ind: items, fin, aip, aip_total, text: buildText(), outcomes: OUTCOMES, outside: !!state.outside };
  return typeof completeBook2 === "function" ? completeBook2(D) : D;
}


function _up(x) { const k = String(x ?? "").replace(/^\d+\.\s*/, "").trim(); return typeof STARTER_UPGRADE !== "undefined" && STARTER_UPGRADE[k] ? String(x).replace(k, STARTER_UPGRADE[k]) : x; }
// Pilot-school format: a percentage target also shows how many teachers / learners / schools it covers (real school data only)
function countFor(it) {
  const num = (x) => parseFloat(String(x || "").replace(/[^0-9.]/g, "")) || 0;
  const T = num(state.school.teachers) || (state.personnel || []).reduce((a, r) => a + num(r[1]), 0);
  const L = state.trend && state.trend.length ? num(state.trend[0][1]) : 0;
  const t = String(it.title || "").toLowerCase();
  if (state.levels !== "K6" && it.level && /elementary|junior|senior|secondary|kinder/i.test(it.level) && !/^percentage of (public )?schools\b/.test(t)) return "";   // per-level counts are not known in a multi-level school
  if (/^percentage of (public )?schools\b/.test(t)) return "1";
  if (/teacher|personnel/.test(t)) return T ? String(T) : "";
  if (/learner|school-age|five-year-old|pupil/.test(t)) return L ? String(L) : "";
  return "";
}
// ---- Division review priorities (Dok Mikko): exact stock-taking reasons; strategic directions that say WHAT will be achieved
function _val(p) { const v = p && p[1] !== undefined ? String(p[1]).trim() : ""; return v && !/^(nda|na|n\/a|—|-)$/i.test(v) ? v : ""; }
function exactReason(reason, it, g) {
  const r = String(reason || "").trim();
  if (!r || r === "—" || /\d/.test(r)) return reason;
  const multi = g && g.items.length > 1, b = multi ? "" : _val(it.dash.base), t = multi ? "" : _val(it.dash.rev[2]);
  const add = b && t ? `SY 2025–2026 result: ${b}; target for 2028: ${t}.` : b ? `SY 2025–2026 result: ${b}.` : t ? `Target for 2028: ${t}.` : "";
  return add ? r.replace(/[.\s]*$/, ".") + " " + add : reason;
}
function whatDir(d, it, g) {
  const x = String(d || "").trim();
  if (!x || x.split(/\s+/).length > 6 || /so that|to reach|to raise|to increase|by 20\d\d/i.test(x)) return d;
  let ttl = String(it.title || "").replace(/\s*:\s*$/, "");
  if (/:\s*$/.test(it.title || "")) { const lv = g && g.items.length > 1 ? g.items.map((i) => i.level).filter(Boolean) : [it.level].filter(Boolean); if (lv.length) ttl += " " + (lv.length > 1 ? lv.slice(0, -1).join(", ") + " and " + lv.at(-1) : lv[0]); }
  ttl = ttl.replace(/^[A-Z][a-z]/, (m) => m.toLowerCase());
  const t = g && g.items.length > 1 ? "" : _val(it.dash.rev[2]);
  return x.replace(/[.\s]*$/, "") + (t ? `, so that the ${ttl} reaches ${t} by 2028.` : `, so that the ${ttl} reaches its 2028 target.`);
}
// ---------------------------------------------------------------- checks + generate
function checks() {
  const S = state.school, msgs = [];
  if (state.outside) {
    const e = [["name", "School name"], ["id", "School ID"], ["address", "Address"], ["district", "District"], ["division", "Division"], ["region", "Region"], ["head", "School Head"], ["psds", "PSDS"], ["sds", "SDS"], ["asds", "ASDS"], ["planning", "Division planning officer"]].filter(([k]) => !String(S[k] || "").trim()).map((x) => x[1]);
    if (e.length) msgs.push(["warn", `These will print as blank lines to fill in: ${e.join(", ")}. You can type them in the School tab, or later in Word and Excel.`]);
    if (!state.images.region || !state.images.division) msgs.push(["warn", "Region or Division seal not uploaded – an empty circle prints in its place (School tab)."]);
  } else for (const [k, l] of [["name", "School name"], ["short", "Short name"], ["id", "School ID"], ["address", "Address"], ["head", "School Head"], ["psds", "PSDS"], ["sds", "SDS"]])
    if (!String(S[k] || "").trim()) msgs.push(["bad", `${l} is empty (School tab).`]);
  if (!state.images.seal) msgs.push(["warn", state.outside ? "No school seal chosen – an empty circle prints in its place (School tab)." : "No school seal chosen – the Division seal will be used in its place (School tab)."]);
  if (!state.images.cover) msgs.push(["warn", "No cover photo chosen (School tab)."]);
  if (!state.team.length) msgs.push(["warn", "The School Planning Team list is empty (School tab)."]);
  const miss = struct().filter((i) => { const g = state.targets[i.id]; return g && g.src !== "NA" && g.t.some((x) => !String(x || "").trim()); });
  if (miss.length) msgs.push(["bad", `${miss.length} indicator(s) have missing 2026–2028 targets (Targets tab, tick "Show only rows with missing targets").`]);
  const starters = narrGroups().filter((g) => state.narr[g.items[0].id] && state.narr[g.items[0].id].starter).length;
  if (starters) msgs.push(["warn", `${starters} indicator(s) still carry unedited starter text (Narrative tab). They will print as they are.`]);
  const noPPA = Object.values(state.narr).reduce((n, x) => n + x.strat.filter((s, k) => x.imm[k] && !s[2]).length, 0);
  if (noPPA) msgs.push(["warn", `${noPPA} strategy row(s) have no project chosen (Narrative tab).`]);
  if (!state.fin.length) msgs.push(["warn", "No financial plan uploaded (Financial Plan tab)."]);
  if (!state.org.S.length) msgs.push(["warn", "The organizational SWOT is empty (School tab)."]);
  // Division review priorities (Dok Mikko): stock-taking reasons, and a financial plan that matches the strategic interventions
  const used = new Set(), funded = new Set(state.fin.map((e) => e[2]).filter(Boolean));
  let noReason = 0;
  for (const g of narrGroups()) { const n = state.narr[g.items[0].id]; if (!n) continue;
    n.strat.forEach((x, k) => { if (n.imm[k] && x[2]) used.add(x[2]); });
    noReason += n.stock.filter((x) => x[1] && !/^none$/i.test(String(x[1]).trim()) && !String(x[2] || "").replace(/[—-]/g, "").trim()).length; }
  const choose = narrGroups().filter((g) => { const n = state.narr[g.items[0].id]; return n && n.swot && /\(choose\)/.test(n.swot.ppa || "") && !n.strat.some((x, k) => n.imm[k] && x[2]); }).length;
  if (choose) msgs.push(["warn", `${choose} SWOT row(s) still read "Name of PPA: (choose)" (Narrative tab).`]);
  if (noReason) msgs.push(["bad", `${noReason} stock-taking row(s) name a project but give no reason (Narrative tab). The Division asks for the exact reason for every Stop, Continue or Modify.`]);
  const nm = (c) => (state.ppas.find((p) => p.code === c) || {}).name || c;
  const unfunded = [...used].filter((c) => !funded.has(c));
  if (unfunded.length) msgs.push(["bad", `${unfunded.length} proposed PPA(s) in the Strategic Intervention are not in the financial plan: ${unfunded.slice(0, 5).map(nm).join(", ")}${unfunded.length > 5 ? "…" : ""}.`]);
  const orphan = [...funded].filter((c) => !used.has(c));
  if (orphan.length) msgs.push(["warn", `${orphan.length} project(s) in the financial plan are not linked to any strategic intervention: ${orphan.slice(0, 5).map(nm).join(", ")}${orphan.length > 5 ? "…" : ""}. Link them in the Narrative tab or remove them.`]);
  const noMoney = state.fin.filter((e) => (e[6] || []).every((o) => (o[3] || []).slice(1).every((v) => v === null || v === undefined))).length;
  if (noMoney) msgs.push(["warn", `${noMoney} financial-plan block(s) have no amounts for 2026–2028 (Financial Plan tab).`]);
  return msgs;
}
async function collectImages() {
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const fromUrl = (u) => b64(u.split(",")[1]);
  const asJpeg = async (u) => { if (u.startsWith("data:image/jpeg")) return fromUrl(u); const im = await loadImg(u); const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height; const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0); return fromUrl(cv.toDataURL("image/jpeg", 0.9)); };
  const IMG = { deped: b64(SHARED_ASSETS.deped), region: b64(SHARED_ASSETS.region), division: b64(SHARED_ASSETS.division) };
  if (state.outside) {
    IMG.region = fromUrl(state.images.region || emptySeal(["REGION", "SEAL"])); IMG.division = fromUrl(state.images.division || emptySeal(["DIVISION", "SEAL"]));
  }
  IMG.seal = state.images.seal ? fromUrl(state.images.seal) : state.outside ? fromUrl(emptySeal(["SCHOOL", "SEAL"], "image/png")) : await (async () => { const im = await loadImg("data:image/jpeg;base64," + SHARED_ASSETS.division); const cv = document.createElement("canvas"); cv.width = cv.height = 360; cv.getContext("2d").drawImage(im, 0, 0); return fromUrl(cv.toDataURL("image/png")); })();
  const blank = (w, hh, col) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; const c = cv.getContext("2d"); c.fillStyle = "#" + col; c.fillRect(0, 0, w, hh); c.fillStyle = "#fff"; c.font = `${Math.round(hh / 8)}px serif`; c.textAlign = "center"; c.fillText(state.school.name || "", w / 2, hh / 2); return cv.toDataURL("image/jpeg", 0.9); };
  IMG.cover = await asJpeg(state.images.cover || blank(1200, 510, state.theme.cover));
  IMG.photo = await asJpeg(state.images.photo || state.images.cover || blank(900, 625, state.theme.main));
  // band in the theme colors
  const cv = document.createElement("canvas"); cv.width = 2020; cv.height = 60; const c = cv.getContext("2d");
  const gr = c.createLinearGradient(0, 0, 2020, 0); gr.addColorStop(0, "#" + state.theme.cover); gr.addColorStop(1, "#" + state.theme.main); c.fillStyle = gr; c.fillRect(0, 0, 2020, 60);
  c.fillStyle = "#" + state.theme.accent; c.beginPath(); c.moveTo(1170, 60); c.lineTo(1250, 0); c.lineTo(1410, 0); c.lineTo(1330, 60); c.fill();
  c.fillStyle = "#" + state.theme.gold; c.beginPath(); c.moveTo(1370, 60); c.lineTo(1450, 0); c.lineTo(1515, 0); c.lineTo(1435, 60); c.fill();
  IMG.band = fromUrl(cv.toDataURL("image/png"));
  return IMG;
}
function download(blob, name) {
  const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const fileNames = () => { const pdfName = typeof book2PdfName === "function" ? book2PdfName() : "Book 2.pdf"; const s = (state.school.short || "School").replace(/[^\p{L}\p{N} ._-]/gu, ""); return [`${s} - DEDP SIP 2026-2028.docx`, `${s} - DEDP SIP 2026-2028.xlsx`, `${s} - SWOT Matrix 2026-2028.xlsx`, pdfName]; };
async function generate(which) {
  const st = $("#gen-status"); st.textContent = "Building… please wait.";
  try {
    const D = toD(); const IMG = await collectImages(); const [n1, n2, n3, n4] = fileNames();
    const out = {};
    if (which === "all" || which === "docx") out[n1] = await buildDocx(D, IMG);
    if (which === "all" || which === "xlsx") out[n2] = await buildSipXlsx(D, IMG);
    if (which === "all" || which === "swot") out[n3] = await buildSwotXlsx(D, IMG);
    if ((which === "all" || which === "pdf") && typeof buildBook2Pdf === "function") {   // Book 2 PDF, drawn from the Excel SIP workbook
      st.textContent = "Making the Book 2 PDF… please wait.";
      const xb = out[n2] || await buildSipXlsx(D, IMG);
      try { out[n4] = await buildBook2Pdf(D, IMG, xb.wb); } catch (e) { console.error(e); if (which === "pdf") throw e; st.textContent = "The PDF could not be made (" + e.message + "); the other files are ready."; }
    }
    if (which === "all") {
      const z = new JSZip(); for (const [n, b] of Object.entries(out)) z.file(n, b);
      download(await z.generateAsync({ type: "blob" }), `${(state.school.short || "School").replace(/[^\p{L}\p{N} ._-]/gu, "")} - DEDP SIP files.zip`);
    } else for (const [n, b] of Object.entries(out)) download(b, n);
    window.__lastOutputs = out;
    if (which === "all") { state.made = new Date().toISOString(); state.madeBy = (typeof CLOUD !== "undefined" && CLOUD.user) ? (CLOUD.user.name || CLOUD.user.username) : ""; if (typeof QMODE !== "undefined" && QMODE === "refine") state.refined = state.made; save(); }
    st.textContent = (which === "all" && typeof QMODE !== "undefined" && QMODE === "refine") ? "Done. Your corrected Book 2 is in your Downloads folder. Book 3 below is now made from it." : "Done. Check your Downloads folder.";
    { const old = document.querySelector("#b3-status"); const oc = old && old.closest(".card"); if (oc && typeof book3Card === "function") oc.replaceWith(book3Card()); }
  } catch (e) { console.error(e); st.textContent = "Something went wrong: " + e.message; }
}
// SIP Book 3 (Division format), made from the same data after Book 2 is submitted
async function generateBook3() {
  const st = $("#b3-status"); if (st) st.textContent = "Building Book 3… please wait.";
  try {
    const { blob, est } = await buildBook3(toD(), await collectImages(), { years: state.school.book3_years || "2026–2028", hasSeal: !!state.images.seal });
    download(blob, `${(state.school.short || "School").replace(/[^\p{L}\p{N} ._-]/gu, "")} - SIP Book 3 ${(state.school.book3_years || "2026–2028").replace("–", "-")}.docx`);
    state.book3 = new Date().toISOString(); save();
    if (st) st.innerHTML = `Done. Check your Downloads folder.${est.length ? `<br><span class="warn">Estimated (no data in the files; based on the school's size and targets) – please check in Word: ${est.join(", ")}.</span>` : ""}`;
  } catch (e) { console.error(e); if (st) st.textContent = "Something went wrong: " + e.message; }
}
function viewGen(m) {
  const msgs = checks();
  { const rc = typeof reviewCard === "function" && reviewCard(); if (rc) m.append(rc); const fc = typeof fixesCard === "function" && fixesCard(); if (fc) m.append(fc); }
  ensureTargets();
  const cnt = { SIP: 0, NEW: 0, NA: 0 }; struct().forEach((i) => cnt[state.targets[i.id].src]++);
  m.append(h("h2", {}, "Generate the Book 2 files"),
    h("div", { class: "card" }, h("p", {}, `${struct().length} indicators: ${cnt.SIP} from the SIP, ${cnt.NEW} new, ${cnt.NA} not applicable. ${state.ppas.length} projects. ${state.fin.length} financial-plan blocks.`),
      msgs.length ? h("ul", { class: "checks" }, ...msgs.map(([k, t]) => h("li", { class: k }, t))) : h("p", { class: "ok" }, "All checks passed.")),
    h("div", { class: "card" },
      h("div", { class: "row" },
        h("button", { onclick: () => generate("all") }, "Download all (zip: Word, Excel, SWOT Matrix, PDF)"),
        h("button", { class: "ghost", onclick: () => generate("pdf") }, "Book 2 PDF"),
        h("button", { class: "ghost", onclick: () => generate("docx") }, "Word SIP"),
        h("button", { class: "ghost", onclick: () => generate("xlsx") }, "Excel SIP workbook"),
        h("button", { class: "ghost", onclick: () => generate("swot") }, "SWOT Matrix")),
      h("p", { id: "gen-status", class: "muted" }),
      h("p", { class: "muted" }, "Open the Excel files in Microsoft Excel: totals are formulas and compute on opening. Review the Word file page by page before printing.")));
}

// ---------------------------------------------------------------- static pages
function viewHelp(m) {
  m.innerHTML = `<h2>Help</h2><div class="card">
  <h3>What this app does</h3><p>It makes a school's DEDP-aligned School Improvement Plan 2026–2028 for the Schools Division of Aklan:</p><ul>
  <li><b>Book 2</b> – the files for the REDP midterm review: the Word SIP, the Excel SIP workbook, the SWOT Matrix and the <b>Book 2 PDF</b> (all six parts – Dashboard, Stock Taking, SWOT Analysis, Challenges, Strategic Interventions, Financial Plan), named for submission: <i>Elementary_Name of School.pdf</i>, <i>Integrated School_Name of School.pdf</i> or <i>Secondary_Name of School.pdf</i>.</li>
  <li><b>Book 3</b> – the full School Improvement Plan in the Division's Book 3 format (A4, Bookman Old Style 11), made after Book 2 is submitted.</li></ul>
  <h3>Signing in</h3><p>Sign in with your School ID and the password given by the Division Office or the District. Your work is then saved to your school's account, so you can continue on any computer and the Division can see your progress. <i>Use without an account</i> keeps the work on this computer only.</p>
  <h3>Schools outside the Division of Aklan</h3><p>Click <i>Outside the Division of Aklan</i> on the sign-in window. No account is needed and nothing is saved online. Aklan's names, seals and school list are not used: the region, division, superintendent and other names print as blank lines that you fill in, in <i>Edit: School</i> or later in Word and Excel. The format and the indicators are those used in Aklan, so check them against your own Division's template, and submit the files to your own Division Office.</p>
  <h3>Make the files (main page)</h3><ol>
  <li><b>Upload</b> – the school's SIP 2023–2028 (any Word file or a PDF saved from Word; a scanned PDF cannot be read) and the AIP or financial plan (any Excel file). Optional: the school logo as a picture.</li>
  <li><b>Read and analyze</b> – the app reads the KPI targets, projects, planning team, SWOT, pictures and financial plan, and writes the plan. It lists what it found and what is missing.</li>
  <li><b>Create</b> – downloads the three Book 2 files in one zip. Open them and check them before submitting.</li>
  <li><b>The school changed since its 2023 SIP</b> (for example, it is now an integrated school) – the app uses the name in the Division's school list for your School ID and sets the levels offered from it. Check <i>Edit: School</i>, then click <b>Save school details</b>: saved details come first, and uploading files again will not replace them.</li>
  <li><b>Complete Book 2 in the Division format</b> – when the files are made, every SWOT statement is put in the Division pattern (a number and <i>which led to</i> / <i>which resulted to</i>; <i>IF … THEN …</i>), the whole-school SWOT Matrix is completed from the KPI SWOT, every PPA in the strategic interventions gets a financial-plan block with targets for 2026–2028, and every funded PPA is linked to a strategy. Amounts not in the AIP are marked <i>estimated</i>; years carried from the AIP are marked <i>projected</i> – the Planning Team confirms them.</li>
  <li><b>Corrections after the Division review</b> – upload your reviewed Book 2 PDF (the one returned by the Division, or the PDF you submitted) in step 1 and click <i>Read and analyze</i>. The app reads it, makes the corrections it can (SWOT pattern, If-then, challenges as problems, strategic directions and interventions, PPAs, financial plan links) and lists what you must still complete. Check them, then create the corrected Book 2 files and resubmit.</li>
  <li><b>Division check</b> – before submitting, open the <i>Division check</i> tab and click <i>Check my Book 2</i>. It checks your Book 2 the way the Division reviews it: (1) targets and stock-taking reasons, (2) SWOT, challenges, strategic directions and interventions, (3) the financial plan and its link to the strategic interventions. Fix what it lists. Comments released by the Division appear on the <i>Make the files</i> and <i>Checks</i> pages.</li>
  <li><b>Submit to the Division</b> – click <i>Open the Division upload form</i>, upload the three files in the Google Form (follow the form's instructions on file type, e.g. save the Word SIP as PDF with File → Save As → PDF if the form asks for PDF), then come back and click <i>I have submitted</i>.</li>
  <li><b>SIP Book 3</b> – unlocked after <i>I have submitted</i>. Check the plan years for the cover (default 2026–2028) and click <i>Create Book 3 (Word)</i>. When Word asks to update fields, click Yes so the table of contents fills in.</li></ol>
  <h3>Already have your Book 2?</h3><p>If your Book 2 was made outside this app or on another computer: upload your <b>Book 2 Excel SIP workbook</b> in step 1 (add the Book 2 Word SIP too if you want the school seal and photos), click <i>Read and analyze</i>, then go straight to step 5 and create Book 3. The targets, SWOT, strategies, projects and financial plan are taken exactly as written in your Book 2. Check the Targets tab if you changed the Excel layout a lot.</p>
  <h3>Editing (optional)</h3><ul>
  <li><b>School</b> – details, seal, cover photo, colors, profile facts, enrolment, personnel, planning team and whole-school SWOT.</li>
  <li><b>Targets</b> – SIP = copied from the SIP (2026–2028 unchanged); NEW = not in the SIP, set by the planning team; NA = not applicable.</li>
  <li><b>Projects</b> – project names and acronym meanings as in the SIP; add DepEd programs and new projects for gaps.</li>
  <li><b>Narrative</b> – SWOT, challenges and strategies per indicator. Numbers the app estimated (where the files had no data) are marked; check them and click <i>Checked</i>.</li>
  <li><b>Financial Plan</b> – physical and financial targets per project.</li></ul>
  <h3>Rules followed</h3><ul><li>2025 comes from the previous SIP; NDA (No Data Available) where there is none.</li><li>2026 onward must have targets; targets from the SIP are never changed – they are Division-approved.</li><li>Projects keep their acronyms and meanings.</li>
  <li>Strengths and Weaknesses follow the Division SWOT rule: a fact with a number, then <b><u>which led to</u></b> (strengths) or <b><u>which resulted to</u></b> (weaknesses) and the result.</li></ul>
  <h3>Your work</h3><p>Signed in, the work saves to your school's account. Without an account it saves in this browser only; clearing the browser's data deletes it. If the page looks old after an update, press Ctrl+F5.</p>
  <h3>Need help?</h3><p>See the Support tab.</p></div>`;
}
function viewAbout(m) {
  const photo = "https://antoninotolentino2022-boop.github.io/aklanpirpa/img/designer.jpg";
  m.innerHTML = `<h2>About</h2><div class="card"><h3>DEDP SIP Builder</h3><p>Version ${APP.version}. A tool for schools of the Schools Division of Aklan to prepare their DEDP-aligned School Improvement Plan 2026–2028: the Book 2 files for the REDP midterm review and the Book 3 School Improvement Plan.</p>
  <p>Built with docx, ExcelJS, JSZip, SheetJS and pdf.js (open-source libraries). Format follows the Division's QBEDP, REDP and DEDP alignment workshop templates and the Book 3 format and guide.</p></div>
  <div class="card author"><h3>About the Author</h3>
    <div class="author-row">
      <img class="author-photo" src="${photo}" alt="Antoniño F. Tolentino" onerror="this.remove()">
      <div><p class="author-name">ANTONIÑO F. TOLENTINO</p>
      <p class="author-title">Head Teacher I, Camanci Sur Elementary School · District ICT Coordinator, District of Numancia</p></div>
    </div>
    <p>Presently Head Teacher I of Camanci Sur Elementary School in the District of Numancia, and the District's ICT Coordinator.</p>
    <p>A former journalist with almost two decades of writing for print and online, before moving into teaching and school leadership. He served 12 years as President of the Division Elementary School Paper Advisers Association (DESPAA) – Aklan.</p>
    <p>Began his DepEd service at Altavas Elementary School, and served as Teacher-in-Charge of Eahog Elementary School and Sapa Primary School before becoming Head Teacher of Camanci Sur Elementary School in 2016.</p>
    <p>Builds tools that save teachers and school heads time and effort: CIAN (Complete Intelligent Attendance Network), a DTR system; MARTH (Mentoring And Readying Tomorrow's Headliners), a Schools Press Conference trainer app; the Division of Aklan MOOE Portal, for a fast and accurate system of liquidation; PIRPA One-Encode; and this DEDP SIP Builder.</p>
    <p>Also designs and vibe-codes games that make learning fun – among them Laging Handa, a Roblox-like game that teaches survival during active-shooter incidents, earthquakes and other disasters, plus other games that promote learning and Aklanon culture.</p></div>`;
}
function viewCredits(m) {
  const P = (n, r) => `<div class="person"><b>${n}</b><span>${r}</span></div>`;
  m.innerHTML = `<h2>Credits</h2>
  <div class="card"><h3>With gratitude to</h3>
    ${P("Feliciano C. Buenafe Jr., CESO V", "Schools Division Superintendent")}
    ${P("Luz U. Banson, EdD, CESO VI", "Assistant Schools Division Superintendent")}
    ${P("Dr. Mikko Jan D. Lopez", "Senior Education Program Specialist, Planning and Research")}
    ${P("Floradel P. Jamero", "Division Information Technology Officer")}
    ${P("The District ICT Coordinators", "Schools Division of Aklan")}
    ${P("Joyce M. Toriaga, PhD", "Public Schools District Supervisor, District of Numancia")}
    ${P("The School Heads and Teachers of the District of Numancia", "for testing the app and sharing their School Improvement Plans")}</div>
  <div class="card"><h3>Designed and developed by</h3>
    ${P("Mr. Antoniño F. Tolentino", "Head Teacher I, Camanci Sur Elementary School · District ICT Coordinator, District of Numancia")}</div>`;
}
function viewSupport(m) {
  const g = APP.gcash;
  m.innerHTML = `<h2>Support</h2>
  <div class="card"><h3>Questions and problems</h3>
    <p><b>The app (system questions and problems):</b> Antoniño F. Tolentino, Head Teacher I, Camanci Sur Elementary School · 114919@deped.gov.ph · 0906 023 8448</p>
    <p><b>SIP and DEDP concerns (Division Office):</b> Dr. Mikko Jan D. Lopez, Senior Education Program Specialist, Planning and Research</p>
    <p><b>Forgotten password:</b> the Division Office (Planning and Research) or the app administrator can give a new one from Accounts.</p></div>
  <div class="card gcash"><div class="heart">♥</div>
    <p>If you find this app helpful, please support the creation of more apps like this.</p>
    <p class="big"><b>GCash: ${esc(g.number)}</b></p>
    <img src="${g.qr}" alt="GCash QR code" style="width:240px;max-width:80%" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${g.qrOnline}'}else{this.remove()}">
    <p class="big">Thank you!</p></div>`;
}

// ============================================================== boot
async function boot() {
  const nav = $("nav");
  TABS.forEach(([k, l]) => nav.append(h("button", { "data-tab": k, onclick: () => go(k) }, l)));
  try {
    INDEX = JSON.parse((await DB.get("index")) || "{}");
    const old = await DB.get("draft");                       // drafts from version 1.0
    if (old && !Object.keys(INDEX).length) { INDEX.s1 = "School"; await DB.set("school:s1", old); }
    CUR = (await DB.get("current")) || Object.keys(INDEX)[0] || "s1";
    if (!INDEX[CUR]) INDEX[CUR] = "New school";
    const d = await DB.get("school:" + CUR);
    state = d ? loadState(d) : blankState();
  } catch (e) { state = blankState(); }
  ensureTargets();
  await cloudBoot(); showOffice();
  if (cloudOn() && CLOUD.user.role === "admin") { nav.append(h("button", { "data-tab": "monitor", onclick: () => go("monitor") }, "Monitoring")); nav.append(h("button", { "data-tab": "accounts", onclick: () => go("accounts") }, "Accounts")); }
  go("quick");
}
window.addEventListener("DOMContentLoaded", boot);
