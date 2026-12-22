// Reads an uploaded SIP Word file (.docx) in the browser: text, tables, images, KPI targets, projects.
// Nothing leaves the computer.

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

async function readSipDocx(file) {
  const zip = await JSZip.loadAsync(file);
  const xml = await zip.file("word/document.xml").async("string");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const T = (el) => Array.from(el.getElementsByTagNameNS(W_NS, "t")).map((t) => t.textContent).join("");

  // paragraphs (body text, including text inside tables)
  const paras = Array.from(doc.getElementsByTagNameNS(W_NS, "p")).map(T).filter((s) => s.trim());
  const text = paras.join("\n");

  // tables: one array of cell texts per row (merged cells appear once)
  const tables = [], cellParas = [];
  const cellText = (tc) => {
    const ps = Array.from(tc.getElementsByTagNameNS(W_NS, "p")).map((p) => T(p).replace(/\s+/g, " ").trim()).filter(Boolean);
    let out = "";
    for (const x of ps) out += out && !out.endsWith("-") ? " " + x : x;   // "Out-stan" + "ding" stays one word
    return [out.trim(), ps];
  };
  for (const tbl of Array.from(doc.getElementsByTagNameNS(W_NS, "tbl"))) {
    const rows = [], prow = [];
    for (const tr of Array.from(tbl.children).filter((c) => c.localName === "tr")) {
      const cs = Array.from(tr.children).filter((c) => c.localName === "tc").map(cellText);
      rows.push(cs.map((c) => c[0])); prow.push(cs.map((c) => c[1]));
    }
    tables.push(rows); cellParas.push(prow);
  }

  // images, and which ones sit in headers/footers (usually the seal banner)
  const images = [];
  const hf = new Set();
  for (const name of Object.keys(zip.files)) {
    const m = name.match(/^word\/_rels\/(header|footer)\d*\.xml\.rels$/);
    if (m) {
      const rel = await zip.file(name).async("string");
      for (const t of rel.matchAll(/Target="media\/([^"]+)"/g)) hf.add(t[1]);
    }
  }
  for (const name of Object.keys(zip.files)) {
    if (!name.startsWith("word/media/")) continue;
    const base = name.slice(11);
    const ext = base.split(".").pop().toLowerCase();
    if (!["png", "jpg", "jpeg", "gif", "bmp"].includes(ext)) continue;
    const b64 = await zip.file(name).async("base64");
    const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
    images.push({ name: base, src: `data:${mime};base64,${b64}`, inHeader: hf.has(base), size: b64.length * 0.75 });
  }
  // order of appearance in the document (cover pictures come first)
  try {
    const rels = await zip.file("word/_rels/document.xml.rels").async("string");
    const map = {}; for (const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="media\/([^"]+)"/g)) map[m[1]] = m[2];
    for (const m of rels.matchAll(/Target="media\/([^"]+)"[^>]*Id="([^"]+)"/g)) map[m[2]] = m[1];
    let k = 0; const ord = {};
    for (const m of xml.matchAll(/r:embed="([^"]+)"/g)) { const n = map[m[1]]; if (n && !(n in ord)) ord[n] = k++; }
    images.forEach((im) => (im.order = im.name in ord ? ord[im.name] : 9999));
  } catch (e) { images.forEach((im) => (im.order = 9999)); }
  images.sort((a, b) => (b.inHeader - a.inHeader) || (b.size - a.size));

  return { text, tables, cellParas, images, info: guessSchool(text, file.name), kpi: readKpi(tables), projects: findProjects(text + "\n" + tables.flat(2).join("\n"), tables, cellParas) };
}

// ---------------------------------------------------------------- school facts
function guessSchool(text, fname) {
  const info = {};
  const id = text.match(/School\s*I\.?D\.?\s*(?:No\.?)?\s*[:#]?\s*(\d{6})/i) || (fname || "").match(/(?:^|[_\s-])(\d{6})(?:[_\s.-]|$)/);
  if (id) info.id = id[1];
  const names = {};
  for (const m of text.matchAll(/\b([A-Z][A-Z.'ñÑ-]+(?: [A-Z][A-Z.'ñÑ-]+){0,3} (?:ELEMENTARY|INTEGRATED|NATIONAL HIGH|PRIMARY|CENTRAL ELEMENTARY) SCHOOL)\b/g)) {
    names[m[1]] = (names[m[1]] || 0) + 1;
  }
  const top = Object.entries(names).sort((a, b) => b[1] - a[1])[0];
  if (top) info.name = top[0];
  else {
    const t = text.match(/\b([A-Z][a-zñ]+(?: [A-Z][a-zñ]+){0,3} (?:Elementary|Integrated|National High|Primary) School)\b/);
    if (t) info.name = t[1].toUpperCase();
  }
  if (info.name) {
    info.short = info.name.replace(/ CENTRAL ELEMENTARY SCHOOL$/, " CES").replace(/ ELEMENTARY SCHOOL$/, " ES").replace(/ INTEGRATED SCHOOL$/, " IS")
      .replace(/ NATIONAL HIGH SCHOOL$/, " NHS").replace(/ PRIMARY SCHOOL$/, " PS").split(" ").map((w) => (w.length <= 3 && /^[A-Z]+$/.test(w) && ["ES", "IS", "NHS", "PS", "CES"].includes(w)) ? w : w[0] + w.slice(1).toLowerCase()).join(" ");
  }
  const shs = /senior high school|grade 1[12]\b|\bSHS\b/i.test(text);
  const jhs = /junior high school|grade [7-9]\b|grade 10\b|\bJHS\b/i.test(text);
  info.levels = shs ? "K12" : jhs ? "K10" : "K6";
  // the type of school in its name decides first: an elementary SIP often mentions JHS/SHS in its indicator tables
  const nm = info.name || "";
  if (/elementary school|primary school/i.test(nm)) info.levels = "K6";
  else if (/integrated school/i.test(nm)) info.levels = shs ? "K12" : "K10";
  else if (/national high school/i.test(nm)) info.levels = "SEC";
  // School Head: the most frequent real name written before a head's position (not a committee title)
  const JUNK = /FOCAL|PERSON\b|COORDINATOR|COMMITTEE|CHAIR|MEMBER|OFFICER|FACILIT|PROGRAM|TEACHER|ADVISER|PRESIDENT|SCHOOL|PLAN|TEAM|DIVISION|DISTRICT|REPORT|SIGNATURE|APPROVED|PREPARED|NOTED|HEAD|PTA|SGC|SPT|GPTA|LEARNER|STUDENT|PARENT|BARANGAY|CAPTAIN|KAGAWAD|LGU|OFFICIAL|REPRESENTATIVE|MANAGEMENT|DEVELOPMENT|IMPROVEMENT|OBJECTIVE|STRATEG/;
  const heads = {};
  for (const m of text.matchAll(/([A-Z][A-Z.ñÑ ]{6,40}?)\s*[,\n]\s*(School Principal(?: [IV]+)?|Principal [IV]+|Head Teacher [IV]+|Teacher-in-Charge|School Head)/g)) {
    const n = m[1].trim().replace(/^(?:DR|MRS?|MS)\.\s*/, "");
    if (JUNK.test(n) || n.split(/\s+/).length < 2) continue;
    const k = n + "|" + m[2]; heads[k] = (heads[k] || 0) + 1 + (/ [A-Z]\. /.test(n) ? 1 : 0);
  }
  const hb = Object.entries(heads).sort((a, b) => b[1] - a[1])[0];
  if (hb) { const [n, pos] = hb[0].split("|"); info.head = n; info.head_pos = pos; }
  else {   // "…the School Principal, Mrs. Sally V. Agapito…" written in a sentence
    let best = null;
    for (const m of text.matchAll(/(School\s+Principal(?:\s+[IV]+\b)?|Principal\s+[IV]+\b|Head\s+Teacher\s+[IV]+\b|Teacher-in-Charge|School\s+Head),?\s+(Mrs?\.|Ms\.|Dr\.|Sir|Ma'am)?\s*([A-Z][a-zñ]+(?:\s+[A-Z]\.)?(?:\s+[A-Z][a-zñ]+){1,2})/g)) {
      const n = m[3].replace(/\s+/g, " ").toUpperCase();
      if (JUNK.test(n)) continue;
      const sc = (m[2] ? 2 : 0) + (/ [A-Z]\. /.test(n) ? 2 : 0);
      if (!best || sc > best.sc) best = { sc, n, pos: m[1].replace(/\s+/g, " ") };
    }
    if (best) { info.head = best.n; info.head_pos = best.pos; }
  }
  const ps = text.match(/([A-Z][A-Za-zñÑ. ]{6,40}?),?\s*(?:Ed\.?D\.?|Ph\.?D\.?)?\s*\n?\s*Public Schools District Supervisor/);
  if (ps) info.psds = ps[1].trim().toUpperCase();
  const addr = text.match(/(?:Brgy\.?|Barangay)\s+([A-Z][\w-]+(?: [A-Z][\w-]+)?),?\s+([A-Z][a-z]+),?\s+Aklan/);
  if (addr) info.address = `${addr[1]}, ${addr[2]}, Aklan`;
  const dist = text.match(/District of ([A-Z][a-z]+(?: (?:East|West|I|II))?)/);
  if (dist) info.district = `District of ${dist[1]}`;
  return info;
}

// ---------------------------------------------------------------- projects with acronym meanings
function findProjects(text, tables = [], cellParas = []) {
  const out = new Map();
  const add = (name, meaning) => {
    name = name.replace(/\s+/g, " ").trim().replace(/[.,:;]+$/, "");
    if (name.length < 3 || name.length > 60) return;
    const key = name.toUpperCase();
    const prev = out.get(key);
    if (!prev || (!prev.acr && meaning)) out.set(key, { name, acr: meaning ? meaning.replace(/\s+/g, " ").trim() : "" });
  };
  const re1 = /\b(Project|PROJECT|Oplan|OPLAN|Program|PROGRAM)\s+([A-Z0-9#][\w#'’&-]*(?: [A-Z0-9][\w'’&-]*){0,3})\s*\(([^()]{6,160})\)/g;
  for (const m of text.matchAll(re1)) add(`${m[1][0]}${m[1].slice(1).toLowerCase()} ${m[2]}`, m[3]);
  const re2 = /\b(Project|PROJECT)\s+([A-Z][A-Z0-9#'’&-]{1,20})\b/g;
  for (const m of text.matchAll(re2)) add(`Project ${m[2]}`, "");
  // implementation-plan tables: the first line of the PROGRAMS/PROJECTS column names the project
  tables.forEach((rows, ti) => {
    let col = -1;
    rows.forEach((cells, ri) => {
      const k = cells.findIndex((c) => /PROGRAMS?\s*\/?\s*PROJECTS?/i.test(c) && c.length < 60);
      if (k >= 0) { col = k; return; }
      if (col < 0 || !cellParas[ti] || !cellParas[ti][ri] || !cellParas[ti][ri][col]) return;
      const first = (cellParas[ti][ri][col][0] || "").replace(/^Project:\s*/i, "").replace(/^[A-Z]\.\s+/, "").trim();
      if (/^key stage \d/i.test(first)) return;
      if (first.length >= 3 && first.length <= 60 && !/^(conduct|prepare|submit|monitor|implement|organize|build|make|identify|craft|invite|develop|strengthen|design|request|procure|analy|maintain|-)/i.test(first)) {
        const known = Array.from(out.keys()).some((x) => x.includes(first.toUpperCase()) || first.toUpperCase().includes(x.replace(/^PROJECT /, "")));
        if (!known) add(first.replace(/\b([A-Z])([A-Z']+)\b/g, (m) => (m.length > 3 && !/^(SPED|SBFP|SGC|SMEA|RPMS|ALS|WINS|DRRM|NIS|CSS|GAD|SPS|LAC)$/.test(m) ? m[0] + m.slice(1).toLowerCase() : m)), "");
      }
    });
  });
  return Array.from(out.values()).filter((p) => !/^Project (OF|THE|AND|FOR|NAME|TITLE)$/i.test(p.name));
}

// ---------------------------------------------------------------- KPI targets
const RAM_SUBJ = {
  3: [[/filipino/i, "fi"], [/\bmtb|mother/i, "mt"], [/english/i, "en"], [/math/i, "ma"]],
  6: [[/english/i, "en"], [/araling/i, "ap"], [/filipino/i, "fi"], [/science/i, "sc"], [/math/i, "ma"]],
  10: [[/english/i, "en"], [/araling/i, "ap"], [/filipino/i, "fi"], [/science/i, "sc"], [/math/i, "ma"]],
  12: [[/contemporary/i, "cpar"], [/physical education/i, "pe"], [/empowerment/i, "et"], [/philosoph/i, "ph"], [/humanities/i, "hu"], [/media and information/i, "mil"], [/social (studies|science)/i, "ss"]],
};
const NAT12 = [[/math/i, "ma"], [/language/i, "lc"], [/science/i, "sc"], [/philosoph/i, "ph"], [/humanities/i, "hu"], [/media/i, "mil"], [/social/i, "ss"]];

const WORDS = ["Outstanding", "Satisfactory", "Functional", "standard", "electricity", "connection", "internet", "proficient", "Without"];
const WORD_RE = WORDS.map((w) => [new RegExp(w.split("").join("[\\s-]?"), "gi"), w]);
function fixWords(s) {
  for (const [re, w] of WORD_RE) s = s.replace(re, (m) => (m[0] === m[0].toUpperCase() ? w[0].toUpperCase() : w[0].toLowerCase()) + w.slice(1));
  s = s.replace(/^VS$/i, "Very Satisfactory").replace(/^O$/, "Outstanding").replace(/^S$/, "Satisfactory");
  return s;
}
function normVal(code, v) {
  const n = /^\d+$/.test(v);
  if (code === "5.2.2" && n) return `${v}|100%`;
  if (code === "3.1" && n) return `${v}|100%`;
  if (code === "2.3" && n) return `${v}|100%`;
  if (["1.4", "2.1"].includes(code) && v === "0") return "0%";
  if (/^5\.7\.[12]$/.test(code) && /^[\d,]+(\.\d+)?$/.test(v)) return "₱" + v.replace(/\.00$/, "");
  if (code === "5.8.1" && n) return v + "%";
  return v;
}
function cleanVal(s) {
  return String(s || "").replace(/([A-Za-z])\s+-([a-z])/g, "$1$2").replace(/(\d)\s+%/g, "$1%").replace(/W\/\s+out/gi, "W/out").replace(/(\d\.\d+)\s(\d)\b/g, "$1$2").replace(/([a-z]{3,})\s([a-z])(?![\w])/g, "$1$2").replace(/([A-Za-z])-\s?([a-z])/g, "$1$2").replace(/%%/g, "%").replace(/\b1\.O(\d)/g, "1.0$1").replace(/(\d), (\d{3})/g, "$1,$2").replace(/(\d) (\d{3})\b/g, "$1$2").replace(/W\/out/gi, "Without").replace(/\s+/g, " ").trim();
}
function cleanAll(s) {
  return fixWords(cleanVal(s));
}
function lvl(t) {
  if (/\bSHS\b|senior high/i.test(t)) return "s";
  if (/\bJHS\b|junior high/i.test(t)) return "j";
  if (/secondary/i.test(t)) return "s";
  return "";
}

function mapSO(code, t) {
  const L = lvl(t);
  const a = (base, sec) => [base + (L === "j" ? "j" : L === "s" ? (sec || "s") : "")];
  switch (code) {
    case "1.1.1": return a("o2_1", "s").map((x) => (x === "o2_1" ? "o2_1e" : x));
    case "1.1": return a("o2_1", "s").map((x) => (x === "o2_1" ? "o2_1e" : x)).map((x) => x + "#school-age");
    case "1.2": return ["o2_1k"];
    case "1.3": return a("o2_18");
    case "1.4": return a("o2_19");
    case "1.5.1": return ["o2_20a"];
    case "1.5.2":
      if (/out of school/i.test(t)) return ["o2_16s"];
      if (/grade 3/i.test(t)) return ["o2_20b"];
      if (/grade 6/i.test(t)) return ["o2_20c"];
      if (/grade 10/i.test(t)) return ["o2_20d"];
      return [];
    case "1.7": return [/youth/i.test(t) ? "o2_16s" : "o2_16"];
    case "1.8.1": return ["o5_6"];
    case "2.1": return ["o2_21"];
    case "2.2": return a("o2_22");
    case "2.3": return L ? ["o2_23s"] : ["o2_23"];
    case "2.4.1": return a("o2_24a");
    case "2.4.2": return a(/21\s*st\b|\bst\s*21/i.test(t) ? "o2_24c" : "o2_24b");
    case "3.2.1": return [/grade 12|grade 7/i.test(t) ? "o2_2s" : /grade 10/i.test(t) ? "o2_2j" : "o2_2"];
    case "3.3.1": return ["o4_1en"];
    case "3.3.2": return ["o4_1fi"];
    case "3.3.3": return ["o4_1mt"];
    case "3.3.4": return ["o4_1ma"];
    case "3.4.1": return ["o4_2en"];
    case "3.4.2": return ["o4_2fi"];
    case "3.4.3": return ["o4_2ma"];
    case "3.5.1": return ["o4_3en"];
    case "3.5.2": return ["o4_3fi"];
    case "3.5.3": return ["o4_3ma"];
    case "4.1": return ["o2_25"];
    case "4.2": return ["o2_5"];
    case "4.3": return ["o2_26"];
    case "4.4": return ["o2_27"];
    case "4.5": return ["o2_28"];
    case "4.6": return ["o2_29"];
    case "4.7": return ["o2_31"];
    case "4.8": return ["o2_32"];
    case "4.9": return [L ? "o2_33s" : "o2_33"];
    case "4.10": return [L ? "o2_34s" : "o2_34"];
    case "5.1.1": return ["o3_3", "o3_3s"];
    case "5.2.1": return ["o3_4"];
    case "5.2.2": return ["o1_3", "o1_3j", "o1_3s"];
    case "5.4.1": return ["o2_14", "o2_14s"];
    case "5.4.2": return ["o2_12", "o2_12s"];
    case "5.6.1": return ["o3_5", "o3_5s"];
    case "5.7.1": return ["o3_6a"];
    case "5.7.2": return ["o3_6b"];
    case "5.8.1": return ["o2_7", "o2_7s"];
  }
  return [];
}

// cells of the SIP's monitoring table (data source, frequency, person in charge), which are not targets
const MONITOR_CELL = /\bSF ?\d|\bmonthly\b|\byearly\b|\bquarterly\b|\bLIS\b|\bSMEA\b|coor ?din|\badviser\b|\bPIR\b/i;
function readKpi(tables) {
  const found = {}; // id -> {vals:[2025,2026,2027,2028], so, text}
  const ctx = { so: "", grade: 0, nat12: false, path: false, als: false };
  const put = (id, vals, so, text) => {
    if (!id || (found[id] && !/school-age/.test(found[id].so))) return;
    const code = (so.match(/SO(\d[\d.]*)/) || [])[1] || "";
    found[id] = { vals: vals.map((v) => normVal(code, v)), so, text: text.slice(0, 160) };
  };
  for (const rows of tables) {
    for (const cells of rows) {
      if (!cells.length) continue;
      const first = cells[0];
      const joined = cells.join(" | ");
      const so = first.match(/^\s*(?:S\s?O|O)\s?(\d)\s*[.:]\s*(\d+)(?:\.(\d+))?/i);
      const grade = first.match(/^GRADE\s+(\d+)\b/i);
      if (grade && cells.filter(Boolean).length <= 2) { ctx.grade = +grade[1]; continue; }
      if (/^Kinder$/i.test(first)) ctx.grade = 0;
      if (/National Achievement Test 12/i.test(joined)) { ctx.nat12 = true; ctx.so = "3.6"; continue; }
      if (/SO3\.1\b|chosen path/i.test(first) && !/^College/i.test(first)) ctx.path = true;
      if (/SO3\.7/i.test(first) && /Regional Achievement Measure|RAM/i.test(joined)) { ctx.so = "3.7"; ctx.nat12 = false; }
      if (so) {
        const code = `${so[1]}.${so[2]}${so[3] ? "." + so[3] : ""}`;
        ctx.so = code; ctx.path = code === "3.1";
        if (code !== "3.6") ctx.nat12 = false;
        ctx.als = /ALS/i.test(joined) && code === "3.7";
        ctx.soText = joined;
      }
      // need at least 7 value cells at the end: baseline, 2023 ... 2028
      const tail = cells.slice(-7);
      const okTail = cells.length >= 8 && tail.slice(3).every((x) => x && x.length < 70) && tail.slice(3).some((x) => /\d|level|func|stan|satis|outst|vs|connec|with|w\/out|not/i.test(x));
      if (!okTail || tail.slice(3).some((x) => MONITOR_CELL.test(x))) continue;
      const vals = tail.slice(3).map(cleanAll);
      if (so) {
        const code = ctx.so;
        if (code === "3.7" && /ALS|passers/i.test(joined)) {
          put(/JHS|secondary/i.test(joined) ? "o5_5s" : "o5_5", vals, "SO3.7 (ALS)", joined);
          continue;
        }
        for (let id of mapSO(code, joined)) {
          let note = "";
          if (id.includes("#")) { [id, note] = id.split("#"); if (found[id]) continue; }
          else if (found[id] && /school-age/.test(found[id].so)) delete found[id];
          put(id, vals, "SO" + code + (note ? " (" + note + ")" : ""), joined);
        }
        continue;
      }
      // continuation row of a vertically merged SO cell (e.g. SO4.3 '% of learners' then 'satisfaction level')
      if (!first && ctx.so && ctx.soText && !ctx.nat12 && ctx.so !== "3.7" && !ctx.path) {
        for (let id of mapSO(ctx.so, ctx.soText)) { if (!id.includes("#")) put(id, vals, "SO" + ctx.so, ctx.soText); }
        continue;
      }
      // rows without an SO code: chosen paths, NAT 12 subjects, RAM subjects
      if (ctx.path) {
        const p = [[/^college/i, "o5_1a"], [/^employment/i, "o5_1b"], [/^entrepreneur/i, "o5_1c"], [/^middle/i, "o5_1d"]].find((x) => x[0].test(first));
        if (p) { put(p[1], vals, "SO3.1", joined); continue; }
      }
      if (ctx.nat12) {
        const s = NAT12.find((x) => x[0].test(first));
        if (s) { put("o4_4" + s[1], vals, "SO3.6 (NAT 12)", joined); continue; }
      }
      if (ctx.so === "3.7" && RAM_SUBJ[ctx.grade]) {
        const s = RAM_SUBJ[ctx.grade].find((x) => x[0].test(first));
        const pre = { 3: "o4_5", 6: "o4_6", 10: "o4_7", 12: "o4_8" }[ctx.grade];
        if (s) put(pre + s[1], vals, `SO3.7 (RAM Grade ${ctx.grade})`, joined);
      }
    }
  }
  return found;
}
