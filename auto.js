// Three-step flow: Upload → Read and analyze → Create. Editing is optional (the other tabs).

const OUTCOME_OF_ROLE = { TRAIN: 1, RPMS: 1, RESEARCH: 1, ICT: 1, LR: 1, STAFF: 1, READ: 4, MATH: 4, ARAL: 4, ALS: 5, SHS: 5, SBM: 3, MOOE: 3, PARTNER: 3, CSS: 3, SGC: 3 };
let UPLOADS = [];
let REPORT = null;

function normName(n) { return String(n || "").replace(/[’'.,]/g, "").replace(/\(.*$/, "").replace(/\s+/g, " ").replace(/^project\s+/i, "").replace(/\s*\(?stage \d\)?$/i, "").trim().toUpperCase(); }
function niceName(n) {
  n = String(n || "").replace(/\s+/g, " ").trim();
  return /[a-z]/.test(n) ? n : n.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Nis|Sbfp|Sgc|Als|Wins|Drrm|Sped|Gad|Lac|Css|Smea|Rpms|Gsp|Ppa)\b/g, (m) => m.toUpperCase()).replace(/\bSa\b/g, "sa");
}
function addPPA(name, acr) {
  let m = String(name).match(/^(.*?)\s*\(([^)]{6,})\)?\s*$/);
  if (m && !acr) { name = m[1]; acr = m[2]; }
  name = niceName(name); if (/^programs?\s*\/?\s*projects?$/i.test(name) || name.length < 3) return null;
  const key = normName(name), A = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
  // two projects may share a short name ("Project UP" for pupils and "Project UP" for personnel): the meaning tells them apart
  const same = state.ppas.filter((x) => normName(x.name) === key);
  let p = same.find((x) => x.name === name && (!acr || !x.acr || A(x.acr) === A(acr))) || same.find((x) => acr && x.acr && A(x.acr) === A(acr)) || same.find((x) => !acr || !x.acr);
  if (!p && same.length && acr) {   // a second project with the same short name: its meaning goes into its name
    name = `${name} – ${acr.replace(/\s+/g, " ").trim()}`; acr = "";
    p = state.ppas.find((x) => x.name === name);
  }
  if (p) { if (!p.acr && acr) p.acr = acr.replace(/\s+/g, " ").trim(); return p; }
  p = { code: nextCode(state), name, acr: (acr || "").replace(/\s+/g, " ").trim(), status: SIP_, outcome: 2, lead: "", desc: "" };
  state.ppas.push(p); return p;
}
// Which DEDP outcome a project serves: from its name, acronym and description, and from its AIP lines (the AIP section
// it sits under, its outputs and activities). The AIP sections are the SBM areas of the Division's AIP template.
const SEC_OUTCOME = [[/instructional leadership|curriculum and instruction|learning delivery/i, 4], [/learning environment/i, 2], [/human resource/i, 1],
  [/parents|community partnership|stakeholder/i, 3], [/school leadership|management and operation|governance|overhead/i, 3]];
const OUT_WORDS = [
  [1, /\blac\b|inset|slac|teachers?'? (training|development|capacity)|capacit\w* (teachers|personnel)|personnel|rpms|ipcrf|professional development|action research|research|coaching|mentoring/gi],
  [2, /feeding|sbfp|nutrition|health|clinic|\bwins\b|wash|hygiene|sanitation|handwash|drrm|disaster|\bsafe\b|safety|fire|\bcpc\b|child protection|bullying|guidance|counsel|psychosocial|mental|sport|athlet|fitness|gulayan|garden|clean|fence|perimeter|repair|rehabilit|furniture|fixture|classroom|facilit|comfort room|water/gi],
  [3, /\bsbm\b|\bsgc\b|governing|stakeholder|partnership|community|parents|\bs?pta\b|brigada|transparency|office|basic supplies|utilities|overhead|electric|internet|janitor|security guard|operations|liquidation|records/gi],
  [4, /\bread|literacy|numeracy|\bmath|science|learning (outcome|material|resource)|instructional material|remedia|assessment|\bict\b|computer|printer|laptop|television|\btv\b|digital|textbook|library|contest|competition|award|recogni|graduation|honing|learners?'? (learning|achievement)|instruction|curriculum|tutor/gi],
  [5, /\bals\b|alternative learning|senior high|\bshs\b|\btvl\b|career|work immersion|employment|entrepreneur/gi],
];
function guessOutcome(p, aipLines) {
  const lines = aipLines || [];
  const t = `${p.name} ${p.acr || ""} ${p.desc || ""} ` + lines.map((a) => `${a.output || ""} ${a.act || ""} ${a.pi || ""}`).join(" ");
  const sc = {};
  for (const [o, re] of OUT_WORDS) { const m = t.match(re); if (m) sc[o] = (sc[o] || 0) + m.length; }
  for (const a of lines) for (const [re, o] of SEC_OUTCOME) if (a.sec && re.test(a.sec)) { sc[o] = (sc[o] || 0) + 3; break; }
  const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  if (best) return Number(best[0]);
  for (const [role, re] of Object.entries(ROLE_WORDS)) if (re.test(t)) return OUTCOME_OF_ROLE[role] || 2;
  return 2;
}
const YEAR = /\b(20(?:2[3-9]))\b/;

// ---------------------------------------------------------------- tables → financial-plan rows
// A grid is an array of rows (arrays of cell text). Finds the header, the project/output columns,
// and the year columns (the first set of years = physical targets, the second = amounts).
function finRowsFromGrid(grid, level) {
  const out = [];
  let hdrEnd = -1, cols = {};
  for (let r = 0; r < Math.min(grid.length, 8); r++) {
    const row = grid[r].map((c) => String(c ?? ""));
    if (row.some((c) => /project|ppa|program|activit/i.test(c))) {
      const span = grid.slice(r, r + 3).map((x) => x.map((c) => String(c ?? "")));
      const years = {}; // year -> [col, col]
      span.forEach((rr) => rr.forEach((c, j) => {
        let m = c.match(YEAR); if (!m) { const y = c.match(/year\s*([1-6])/i); if (y) m = [0, String(2022 + +y[1])]; }
        if (m) { years[m[1]] = years[m[1]] || []; if (!years[m[1]].includes(j)) years[m[1]].push(j); }
      }));
      if (!years["2026"] && !years["2025"]) continue;
      cols.proj = row.findIndex((c) => /project|ppa|program/i.test(c));
      cols.act = row.findIndex((c, j) => j !== cols.proj && /activit/i.test(c));
      cols.out = row.findIndex((c) => /output/i.test(c));
      cols.pi = row.findIndex((c) => /indicator/i.test(c) && !/qbedp|outcome/i.test(c));
      cols.fund = row.findIndex((c) => /source|fund/i.test(c));
      cols.y = ["2025", "2026", "2027", "2028"].map((y) => years[y] || []);
      hdrEnd = r + 1;   // skip the remaining header rows (years, "physical", "financial")
      while (hdrEnd < Math.min(grid.length, r + 4) && grid[hdrEnd].some((c) => /^(20\d\d|year|physical|financial|fy)/i.test(String(c ?? "").trim())) && !grid[hdrEnd].some((c) => /\d{4,}[.,]?\d*/.test(String(c ?? "").replace(/20\d\d/g, "")))) hdrEnd++;
      break;
    }
  }
  if (hdrEnd < 0) return out;
  let lastProj = "";
  for (let r = hdrEnd; r < grid.length; r++) {
    const row = grid[r].map((c) => (c === null || c === undefined ? "" : String(c).trim()));
    if (!row.some(Boolean) || /^(sub)?total|grand total/i.test(row.join(" ").trim())) continue;
    const cell = (cols.proj >= 0 && row[cols.proj]) || "";
    if (/^(pillar\b|intermediate outcome|io\s*#?\d|so\s*\d+\.\d|enabling mechanism|programs?\s*\/)/i.test(cell) && cols.y.every((c) => !c.length || isNaN(parseFloat(String(row[c[c.length - 1]] || "").replace(/[₱,\s]/g, ""))) || /^20\d\d$/.test(row[c[c.length - 1]]))) continue;   // pillar, outcome and objective headings are not projects
    const proj = cell || lastProj; if (proj) lastProj = proj;
    const output = (cols.out >= 0 && row[cols.out]) || (cols.act >= 0 && row[cols.act]) || "";
    const isPct = /per[ce]+ntage|\brate\b/i.test((cols.pi >= 0 && row[cols.pi]) || "");
    const ph = cols.y.map((c) => { const v = (c.length > 1 ? row[c[0]] : "") || null; return isPct && v && /^(0?\.\d+|1)$/.test(v) ? Math.round(+v * 100) + "%" : v; });   // Excel keeps 85% as 0.85
    const fi = cols.y.map((c) => { const v = row[c[c.length - 1]]; const n = Number(String(v || "").replace(/[₱,\s]/g, "")); return v && !isNaN(n) && /\d/.test(v) ? n : null; });
    if (!output && fi.every((x) => x === null)) continue;
    out.push([level || "All", proj.split(/\n| - /)[0].slice(0, 80), "", output, (cols.pi >= 0 && row[cols.pi]) || "", ...ph, ...fi, (cols.fund >= 0 && row[cols.fund]) || "MOOE", "SIP"]);
  }
  return out;
}

// The Division's AIP template (F.Y. 2026): Output Code | Programs / Projects | Output | Activity Code | Activities |
// Performance Indicator | monthly physical targets … Total Physical | Fund Source: MOOE, SEF, Others | obligations …
// Section rows (e.g. INSTRUCTIONAL LEADERSHIP) and project rows come before the activity rows of each project.
function aipFromTemplate(grid) {
  const T = (v) => String(v && typeof v === "object" ? (v.result ?? v.text ?? (v.richText ? v.richText.map((t) => t.text).join("") : "")) : v ?? "").replace(/\s+/g, " ").trim();
  const PROJ = /^programs?\s*\/\s*projects?/i;
  let hr = -1;
  for (let r = 0; r < Math.min(grid.length, 25); r++) {
    const row = grid[r].map(T);
    if (row.some((c) => PROJ.test(c)) && row.some((c) => /^(output )?code\b|^fund source/i.test(c))) { hr = r; break; }
  }
  if (hr < 0) return null;
  const head = grid[hr].map(T), sub = [hr, hr + 1, hr + 2];
  const find = (re, rows) => { for (const r of rows) { const j = (grid[r] || []).map(T).findIndex((c) => re.test(c)); if (j >= 0) return j; } return -1; };
  const C = {
    oc: head.findIndex((c) => /^(output )?code\b/i.test(c)), proj: head.findIndex((c) => PROJ.test(c)),
    outp: head.findIndex((c) => /^(outputs?|output\/s|expected outputs?|objectives?)$/i.test(c)), ac: head.findIndex((c) => /activity code/i.test(c)),
    act: head.findIndex((c) => /^activit(y|ies)$/i.test(c)), pi: head.findIndex((c) => /performance indicator/i.test(c)),
    phys: find(/^total physical/i, sub), mooe: find(/^mooe$/i, sub), sef: find(/^sef$/i, sub), oth: find(/^(others|siif)\b/i, sub),
  };
  if (C.mooe < 0 && C.oth < 0) return null;
  const n = (v) => { const x = Number(String(v ?? "").replace(/[₱,\s]/g, "")); return isFinite(x) && x > 0 && x < 1e9 ? x : 0; };
  const out = [];
  let proj = "", pOut = "", pPI = "", last = null, section = "", total = false;
  for (let r = hr + 1; r < grid.length; r++) {
    const x = grid[r].map(T);
    if (!x.some(Boolean)) continue;
    const lead = x.slice(0, 6).join(" ").trim();   // the TOTAL row often starts with empty cells
    if (/prepared by|reviewed by|approved by|noted by|recommending/i.test(lead)) break;
    if (/^(grand )?total\b/i.test(lead) || x.some((c, j) => (C.mooe < 0 || j < C.mooe) && /^(grand |sub[- ]?)?total:?$/i.test(c)) || /^(sub)?total\b/i.test(x[C.proj] || "")) { total = true; continue; }
    if (total && !x[C.proj] && (C.act < 0 || !x[C.act]) && (C.pi < 0 || !x[C.pi])) continue;   // check figures typed under the TOTAL row
    if (r <= hr + 3 && x.some((c) => /^(q[1-4]|jan\.?|october|target|amount|total physical|mooe|sef|siif)$/i.test(c)) && !x[C.proj]) continue;   // the header rows under the main header
    const m = C.mooe >= 0 ? n(x[C.mooe]) : 0, s = C.sef >= 0 ? n(x[C.sef]) : 0, o = C.oth >= 0 ? n(x[C.oth]) : 0, money = m + s + o > 0;
    const ac = C.ac >= 0 && /^AC[-\s]/i.test(x[C.ac]);
    const t = x[C.proj] || "";
    const own = (j) => (j >= 0 && x[j] && x[j] !== t ? x[j] : "");   // a merged title repeats itself in the cells it covers
    if (t) {
      if (PROJ.test(t)) continue;
      if (t === t.toUpperCase() && !own(C.outp) && !own(C.pi) && !money && !ac) { section = t; proj = ""; last = null; continue; }   // a section row (SBM area)
      proj = t; pOut = own(C.outp); pPI = own(C.pi); last = null;
      if (!money && !ac) continue;   // a project row; its activities follow
    }
    if (!proj && section && (money || ac)) proj = niceName(section);   // activities straight under a section (e.g. OVERHEAD)
    if (!proj || (!money && !ac)) continue;
    if (!ac && !t && last && !x[C.act] && !x[C.pi]) { last.mooe += m; last.sef += s; last.oth += o; continue; }   // another fund line of the same activity
    last = { proj, output: own(C.outp) || pOut, act: x[C.act] || x[C.pi] || "", pi: x[C.pi] || pPI, phys: C.phys >= 0 ? x[C.phys] : "", mooe: m, sef: s, oth: o, link: proj, oc: C.oc >= 0 ? x[C.oc] : "", ac: ac ? x[C.ac] : "", sec: section };
    out.push(last);
  }
  return out;
}

// AIP workbook: header with project/activity and money columns
function aipFromGrid(grid) {
  const tpl = aipFromTemplate(grid);
  if (tpl) return tpl;
  const out = [];
  for (let r0 = 0; r0 < Math.min(grid.length, 15); r0++) {
    // the header may be one row, or two rows (e.g. "Project" above, "MOOE | SEF" below) when merged cells were not kept
    let row = grid[r0].map((c) => String(c ?? "")), r = r0;
    const has = (rw) => rw.findIndex((c) => /program|project|ppa/i.test(c)) >= 0 && rw.findIndex((c) => /mooe|amount|cost|budget|total/i.test(c)) >= 0;
    if (!has(row) && grid[r0 + 1]) {
      let carry = "";
      const top = row.map((c) => (c ? (carry = c) : carry));   // a merged top cell covers the cells to its right
      const two = grid[r0 + 1].map((c, j) => ((row[j] || "") + " " + String(c ?? "")).trim() || (String(c ?? "") ? top[j] + " " + c : ""));
      if (has(two)) { row = two; r = r0 + 1; }
    }
    const proj = row.findIndex((c) => /program|project|ppa/i.test(c));
    const money = row.findIndex((c) => /mooe|amount|cost|budget|total/i.test(c));
    if (proj < 0 || money < 0) continue;
    const act = row.findIndex((c, j) => j !== proj && /activit/i.test(c));
    const outp = row.findIndex((c) => /output|objective/i.test(c));
    const phys = row.findIndex((c) => /physical|target/i.test(c));
    const mooe = row.findIndex((c) => /mooe/i.test(c));
    const sef = row.findIndex((c) => /sef/i.test(c));
    const oth = row.findIndex((c) => /other|donat|lgu/i.test(c));
    const tot = row.findIndex((c) => /total|amount|cost|budget/i.test(c));
    const n = (v) => { const x = Number(String(v ?? "").replace(/[₱,\s]/g, "")) || 0; return x >= 1e9 ? 0 : x; };   // a 10-digit account code is not an amount
    let lastProj = "";
    for (let k = r + 1; k < grid.length; k++) {
      const x = grid[k].map((c) => (c === null || c === undefined ? "" : String(c).trim()));
      if (!x.some(Boolean) || /total/i.test(x.slice(0, 3).join(" "))) continue;
      const p = x[proj] || lastProj; if (x[proj]) lastProj = x[proj];
      const m = mooe >= 0 ? n(x[mooe]) : 0, s = sef >= 0 ? n(x[sef]) : 0, o = oth >= 0 ? n(x[oth]) : 0;
      const t = m + s + o || (tot >= 0 ? n(x[tot]) : 0);
      if (!t && !(act >= 0 && x[act])) continue;
      out.push({ proj: p, output: outp >= 0 ? x[outp] : "", act: act >= 0 ? x[act] : "", phys: phys >= 0 ? x[phys] : "", mooe: m || (s || o ? 0 : t), sef: s, oth: o, link: p });
    }
    break;
  }
  return out;
}

async function gridsFromXlsx(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  return wb.worksheets.map((ws) => {
    const g = [];
    for (let r = 1; r <= Math.min(ws.rowCount, 1500); r++) { const row = []; for (let c = 1; c <= Math.min(ws.columnCount, 40); c++) row.push(cellVal(ws.getCell(r, c))); g.push(row); }
    return { name: ws.name, grid: g, title: g.slice(0, 6).flat().filter(Boolean).join(" ") };
  });
}

// ---------------------------------------------------------------- planning team and SWOT from SIP tables
function teamFromTables(tables) {
  const best = [];
  for (const rows of tables) {
    const team = [];
    for (const cells of rows) {
      const name = cells.find((c) => /^(HON\.\s*|DR\.\s*)?[A-ZÑ][A-ZÑ.'\- ]{5,}[A-ZÑ.]$/.test(c) && c.split(" ").length >= 2 && !/SCHOOL|DEPARTMENT|REPUBLIC|DIVISION|PLANNING|TEAM|NAME|POSITION|OBJECTIVE|PROGRAM|PROJECT|STRATEG|ACTIVIT|TOTAL|OUTCOME|PILLAR|TARGET/.test(c));
      if (!name) continue;
      const role = cells.find((c) => /chair|member|secretar|treasur|coordinator|facilitator/i.test(c) && c !== name) || "Member";
      const pos = cells.find((c) => c !== name && c !== role && c.length < 70 && /[a-z]/.test(c)) || "";
      team.push([name, pos, role.length < 40 ? role : "Member"]);
    }
    if (team.length > best.length && rows.flat().join(" ").match(/chair/i)) best.splice(0, best.length, ...team);
  }
  return best.slice(0, 45);
}
function swotFromTables(tables) {
  const res = { S: [], W: [], O: [], T: [] };
  const KEYS = [["S", /^strengths?$/i], ["W", /^weakness(es)?$/i], ["O", /^opportunit(y|ies)$/i], ["T", /^threats?$/i]];
  for (const rows of tables) {
    rows.forEach((cells, i) => {
      const cols = KEYS.map(([k, re]) => [k, cells.findIndex((c) => re.test(c.trim()))]).filter((x) => x[1] >= 0);
      if (cols.length < 2) return;
      for (const below of rows.slice(i + 1, i + 3))
        for (const [k, j] of cols) {
          const t = (below[j] || "").trim();
          if (t && t.length > 15 && res[k].length < 6 && !res[k].includes(t)) res[k].push(t.length > 300 ? t.slice(0, 297) + "…" : t);
        }
    });
  }
  return res;
}

// ---------------------------------------------------------------- pictures
async function imgInfo(im) { try { const i = await loadImg(im.src); return { ...im, w: i.width, h: i.height, el: i }; } catch (e) { return null; } }
function imgStats(el, box) {
  // box = [sx, sy, sw, sh] in source pixels; returns white fraction, colorfulness, corner whiteness for a seal test
  const [sx, sy, sw, sh] = box || [0, 0, el.width, el.height];
  const N = 48, cv = document.createElement("canvas"); cv.width = N; cv.height = N;
  const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, N, N); c.drawImage(el, sx, sy, sw, sh, 0, 0, N, N);
  const d = c.getImageData(0, 0, N, N).data;
  let white = 0, sat = 0, corner = 0, cornerN = 0, center = 0, centerN = 0; const rim = new Set(), hues = new Array(12).fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    const wv = r > 225 && g > 225 && b > 225; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (wv) white++; sat += mx ? (mx - mn) / mx : 0;
    if (mx - mn > 40) { const [hh] = rgb2hsl(r, g, b); hues[Math.floor(hh * 12) % 12]++; }
    const dx = x - N / 2 + 0.5, dy = y - N / 2 + 0.5, rr = Math.sqrt(dx * dx + dy * dy) / (N / 2);
    if (rr > 0.72 && rr < 1.02 && !wv) rim.add(Math.floor((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI) * 23.999));
    if (rr > 1.08) { cornerN++; if (wv) corner++; } else if (rr < 0.85) { centerN++; if (!wv) center++; }
  }
  const hs = hues.reduce((a, b) => a + b, 0);
  return { ring: rim.size / 24, dom: hs ? Math.max(...hues) / hs : 1, colored: hs / (N * N), white: white / (N * N), sat: sat / (N * N), corner: cornerN ? corner / cornerN : 0, center: centerN ? center / centerN : 0 };
}
// the DepEd region and division seals are in every SIP; they are not the school's own logo
async function officeSealTest() {
  if (typeof SHARED_ASSETS === "undefined") return () => false;
  const N = 20, px = (el, b) => { const cv = document.createElement("canvas"); cv.width = cv.height = N; const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, N, N); c.drawImage(el, ...b, 0, 0, N, N); return c.getImageData(0, 0, N, N).data; };
  const ref = [];
  for (const k of ["region", "division"]) for (const t of ["png", "jpeg"]) { try { const im = await loadImg(`data:image/${t};base64,` + SHARED_ASSETS[k]); ref.push(px(im, [0, 0, im.width, im.height])); break; } catch (e) {} }
  return (el, box) => { const a = px(el, box); return ref.some((r) => { let d = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) d += Math.abs(a[i] - r[i]); return d / (N * N * 3) < 38; }); };
}
async function pickPictures(images) {
  const info = (await Promise.all(images.slice(0, 200).map(imgInfo))).filter(Boolean);
  // seal candidates: square pictures, and the square ends of wide header/footer banners
  const cands = [];
  for (const i of info) {
    const ar = i.w / i.h;
    if (i.w >= 100 && Math.abs(ar - 1) < 0.15) cands.push({ el: i.el, box: [0, 0, i.w, i.h], bonus: (i.inHeader ? 0.3 : 0) + (i.order < 15 ? 0.2 : 0) });
    else if (i.inHeader && ar > 2.2) {
      const s = i.h;
      for (const x of [0, i.w - s, s * 0.9, i.w - s * 1.9]) if (x >= 0 && x + s <= i.w) cands.push({ el: i.el, box: [x, 0, s, s], bonus: 0.25 });
    }
  }
  let best = null;
  const isOffice = await officeSealTest();
  for (const c of cands) {
    if (isOffice(c.el, c.box)) continue;
    const st = imgStats(c.el, c.box);
    // a seal: white/transparent corners, filled colorful middle
    const score = st.corner * 1.5 + st.center + st.sat * 0.8 + c.bonus;
    if (st.corner > 0.8 && st.center > 0.7 && st.ring > 0.95 && (!best || score > best.score)) best = { ...c, score };
  }
  const seal = best ? cropTo(best.el, best.box[0] + best.box[2] / 2, best.box[1] + best.box[3] / 2, best.box[2] * 0.98, 1, "seal") : null;
  // photos: large landscape pictures that are not scanned pages or tables (not mostly white)
  const firstBody = Math.min(...info.filter((i) => !i.inHeader).map((i) => i.order));   // the old SIP cover art is usually the first picture
  const photos = info.filter((i) => !i.inHeader && i.order !== firstBody && i.w >= 450 && i.w / i.h > 1.15 && i.w / i.h < 2.6)
    .map((i) => ({ ...i, st: imgStats(i.el) })).filter((i) => i.st.white < 0.35 && i.st.sat > 0.12 && !(i.st.dom > 0.6 && i.st.colored > 0.5))
    .map((i) => ({ ...i, score: i.w * i.h * (1 - i.st.white) * (i.order < 2 ? 0.3 : 1) })).sort((a, b) => b.score - a.score);
  const cov = photos[0], ph = photos[1] || photos[0];
  return {
    seal, sealGuess: !!best && best.box[2] !== best.el.width,
    cover: cov ? cropTo(cov.el, cov.w / 2, cov.h / 2, Math.min(cov.w, cov.h * 2.35), 2.35, "cover") : null,
    photo: ph ? cropTo(ph.el, ph.w / 2, ph.h / 2, Math.min(ph.w, ph.h * 1.44), 1.44, "photo") : null,
  };
}

// ---------------------------------------------------------------- default targets for indicators the SIP never measured
function defaultTarget(i) {
  const t = i.title;
  if (/ratio|having an ideal/i.test(t)) return ["1|100%", "1|100%", "1|100%", "1|100%", "1|100%"];
  if (/^Number of/i.test(t)) return ["1", "1", "2", "2", "3"];
  if (/disparity|gap|drop|dropout|decrease/i.test(t)) return ["0%", "0%", "0%", "0%", "0%"];
  return ["80%", "90%", "100%", "100%", "100%"];
}

// ---------------------------------------------------------------- the analysis
async function analyzeUploads(files, log) {
  const rep = { found: [], missing: [], notes: [] };
  if (state.school.name && !(typeof CLOUD !== "undefined" && CLOUD.user && CLOUD.user.role === "school")) {   // keep the previous school; start a new slot
    let n = 1; while (INDEX["s" + n] || INDEX["c_" + n]) n++; CUR = "s" + n;
  }
  const slotBefore = CUR;
  const prev = state, schoolRole = typeof CLOUD !== "undefined" && CLOUD.user && CLOUD.user.role === "school";
  state = blankState(); SIPIMG = [];
  if (state.outside && prev && prev.outside) {   // the region and division details typed earlier stay
    for (const k of Object.keys(OTHER_OFFICE)) if (prev.school[k]) state.school[k] = prev.school[k];
    if (prev.divTemplate) state.divTemplate = prev.divTemplate;
    for (const k of ["region", "division"]) if (prev.images && prev.images[k]) state.images[k] = prev.images[k];
  }
  if (typeof CLOUD !== "undefined" && CLOUD.user && CLOUD.user.role === "school") state.school.id = CLOUD.user.school;
  let docs = 0, finRows = [], aip = [], images = [], book2 = null, wordProj = [];
  const textPool = [];   // words from every file, to tell apart schools whose names end alike
  for (const f of files) {
    const kind = await sniffFile(f);   // the real type, from the file's contents (any Word, Excel or PDF version)
    if (kind === "pdf" && !book2 && typeof book2SheetsFromPdf === "function") {   // a Book 2 saved as PDF (checked by the Division or not)
      try {
        log(`Reading ${f.name}…`);
        const r = await book2SheetsFromPdf(f, log);
        if (r.isBook2) { book2 = parseBook2(r.sheets); book2.fromPdf = true; book2.pdfText = r.body.join(" ") + " " + f.name; rep.found.push(`${f.name}: read as a Book 2 PDF.`); continue; }
      } catch (e) { console.error(e); }
    }
    if (["docx", "doc", "odt", "rtf", "html", "pdf"].includes(kind)) {
      log(`Reading ${f.name}…`);
      let r;
      try { r = await readSipAny(f, kind, log); }
      catch (e) { rep.notes.push(`${f.name}: could not be opened (${e.message || e}). If it is password-protected or damaged, open it in Word and save it again.`); continue; }
      if (r.noPictures) rep.notes.push(`${f.name}: old Word (.doc) file – text and tables read; its pictures (seal, cover photo) are not. Add the school logo in step 1, or save the SIP as .docx to use its pictures.`);
      if (r.scanned) { rep.notes.push(`${f.name}: this PDF is a scan (pictures of pages), so its text cannot be read. Upload the Word file or a PDF saved from Word.`); images = images.concat(r.images); continue; }
      if (r.pages) rep.found.push(`${f.name}: ${r.pages} PDF pages read.`);
      docs++;
      images = images.concat(r.images);
      const s = state.school;
      for (const k of ["name", "short", "id", "head", "head_pos", "address", "district"]) if (r.info[k] && !s[k]) s[k] = r.info[k];
      if (docs === 1) state.levels = r.info.levels || "K6";
      for (const [id, v] of Object.entries(r.kpi)) if (!state.targets[id]) state.targets[id] = { src: "SIP", base: v.vals[0] || "NDA", t: [v.vals[1], v.vals[2], v.vals[3]], bc2: "", bc3: "", note: v.so, from: v.text };
      wordProj.push(...r.projects);
      if (!s.psds && r.info.psds) s.psds = r.info.psds;
      if (!state.team.length) { const t = teamFromTables(r.tables); if (t.length >= 3) state.team = t; }
      const sw = swotFromTables(r.tables); for (const k of "SWOT") if (!state.org[k].length) state.org[k] = sw[k];
      for (const t of r.tables) finRows = finRows.concat(finRowsFromGrid(t, ""));
      textPool.push(String(r.text || "").slice(0, 200000));
      if (!state.school.motto) { const m = r.text.match(/(?:motto|tagline)\s*[:\-–]\s*([^\n]{6,90})/i); if (m) state.school.motto = m[1].trim(); }
    } else if (kind === "excel") {
      log(`Reading ${f.name}…`);
      let sheets = [];
      try { sheets = await gridsFromAny(f); } catch (e) { rep.notes.push(`${f.name}: could not be opened (${e.message || e}). Open it in Excel and save it again.`); continue; }
      if (!book2 && typeof isBook2Workbook === "function" && isBook2Workbook(sheets)) {   // the school's finished Book 2
        log(`Reading the Book 2 workbook ${f.name}…`);
        try { book2 = parseBook2(sheets); } catch (e) { console.error(e); rep.notes.push(`${f.name}: looks like a Book 2 workbook but could not be read (${e.message || e}).`); }
        if (book2) continue;
      }
      textPool.push(f.name + " " + sheets.map((sh) => sh.title + " " + sh.grid.slice(0, 8).flat().join(" ")).join(" "));
      const fileAip = [];
      for (const sh of sheets) {
        if (/ppmp|procurement/i.test(sh.name) || /PROJECT PROCUREMENT MANAGEMENT/i.test(sh.title)) continue;   // the PPMP lists items, not the plan
        const fr = finRowsFromGrid(sh.grid, "");
        if (fr.length) { finRows = finRows.concat(fr); continue; }
        const a = aipFromGrid(sh.grid);
        if (a.length) { const y = sh.name.match(YEAR) || (sh.title + " " + f.name).match(YEAR) || sh.grid.slice(0, 14).flat().join(" ").match(YEAR); fileAip.push({ name: sh.name, a, y: y ? y[1] : "" }); }
      }
      // a workbook with the full AIP and a "MOOE only" copy of it: use the full AIP only
      const keep = fileAip.length > 1 && fileAip.some((x) => !/mooe\s*only/i.test(x.name)) ? fileAip.filter((x) => !/mooe\s*only/i.test(x.name)) : fileAip;
      // old copies kept in the same workbook (often hidden sheets): only the latest year is used
      const latest = keep.map((x) => x.y).sort().pop() || "", now = keep.filter((x) => x.y === latest);
      if (latest) state.aipYear = latest;
      if (now.length < keep.length) rep.notes.push(`${f.name} has AIP sheets of different years. Only the ${latest} sheet is used.`);
      for (const x of now) aip = aip.concat(x.a);
    } else if (kind === "image") {
      images.push({ name: f.name, src: await fileToDataUrl(f), inHeader: /logo|seal/i.test(f.name), size: f.size, order: /logo|seal/i.test(f.name) ? -1 : 0 });
    } else rep.notes.push(`${f.name}: not a Word, Excel, PDF or picture file, so it was skipped.`);
  }
  const b2r = book2 ? applyBook2(book2, rep) : null;
  if (!b2r) for (const p of wordProj) addPPA(p.name, p.acr);   // with a Book 2, its PPA Directory is the project list
  if (!docs && !b2r) rep.missing.push("No readable SIP file (Word or PDF) was uploaded – the targets and projects come from it.");
  SIPIMG = images;

  // profile
  const s = state.school;
  // a name read only in part ("NORTE ELEMENTARY SCHOOL" for Camanci Norte ES): the listed school whose name ends the same way,
  // in the same district or named in full in the uploaded files
  if (s.name && !s.id && typeof AKLAN_SCHOOLS !== "undefined") {
    const nz = (t) => String(t || "").toLowerCase().replace(/\s*\(.*?\)/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim();
    const nm = nz(s.name);
    if (!SCHOOL_LIST().some((x) => nz(x[1]) === nm)) {
      const hay = " " + nz(textPool.join(" ")) + " ";
      let c = SCHOOL_LIST().filter((x) => nz(x[1]).endsWith(" " + nm));
      const inText = c.filter((x) => hay.includes(" " + nz(x[1]).split(" ").slice(0, -2).join(" ") + " "));
      if (s.district && c.some((x) => nz(x[2]) === nz(s.district))) c = c.filter((x) => nz(x[2]) === nz(s.district));
      const pick = c.length === 1 ? c[0] : inText.length === 1 ? inText[0] : c.filter((x) => inText.includes(x)).length === 1 ? c.find((x) => inText.includes(x)) : null;
      if (pick) { rep.notes.push(`The SIP shows the name as ${s.name}; the Division's school list has ${pick[1].toUpperCase()} (School ID ${pick[0]}), so that name is used.`); s.name = pick[1].toUpperCase(); s.short = shortOf(pick[1]); s.id = pick[0]; s.district = s.district || pick[2]; }
    }
  }
  // the school as it is now: the Division's list wins over the 2023 SIP when the type of school changed (e.g. now an Integrated School)
  s.sipName = s.name;
  const off = typeof officialSchool === "function" ? officialSchool(s.id) : null;
  if (off) {
    const nm = off[1].toUpperCase();
    if (!s.name) { s.name = nm; s.short = shortOf(off[1]); }
    else if (schoolType(off[1]) && schoolType(off[1]) !== schoolType(s.name)) {
      rep.notes.push(`The 2023 SIP names the school ${s.name}. The Division's school list has School ID ${s.id} as ${nm}, so that name is used.`);
      s.name = nm; s.short = shortOf(off[1]);
    }
    s.district = s.district || off[2];
  } else if (!s.id && typeof listedOtherType === "function") {
    const g = listedOtherType(s.name, s.district);
    if (g) rep.notes.push(`The Division's school list has ${g[1].toUpperCase()} (School ID ${g[0]}, ${g[2]}). If this is the same school, type ${g[0]} as the School ID in Edit: School – its name and levels offered then update.`);
  }
  // reading the files again: keep what was set by hand for the same school
  const same = prev && prev.school && prev !== state && (schoolRole || (prev.school.id && prev.school.id === s.id) || (prev.school.sipName && prev.school.sipName === s.sipName)
    || (prev.schoolLock && prev.schoolLock.school && prev.schoolLock.school.id && prev.schoolLock.school.id === s.id));
  const lock = same && prev.schoolLock ? prev.schoolLock : null;
  if (lock) { applySchoolLock(lock, "school"); rep.found.push(`Saved school details used (saved in Edit: School, ${fmtDT(Date.parse(lock.at))}); the uploaded files filled only what was not saved.`); }
  else if (same) {
    if (prev.school.nameByUser && prev.school.name) { s.name = prev.school.name; s.short = prev.school.short; s.nameByUser = true; s.shortByUser = prev.school.shortByUser; }
    if (prev.levelsByUser && !b2r) { state.levels = prev.levels; state.levelsByUser = true; }
    if (!s.id && prev.school.id) s.id = prev.school.id;
  }
  if (!b2r && !state.levelsByUser && typeof levelsFromName === "function") {
    const lv = levelsFromName(s.name);
    if (lv === "K6" && state.levels !== "K6") state.levels = "K6";   // an elementary school: K to Grade 6, whatever else the SIP mentions
    if (lv === "K10" && state.levels === "K6") {   // now an integrated school
      state.levels = lv;
      rep.notes.push(`${s.name} is an integrated school, but its 2023 SIP covers Kindergarten to Grade 6. Levels offered is set to ${COVER_LINE[lv]}: change it in Edit: School if this is not right (for example, K to Grade 12 if Senior High is offered).`);
    }
  }
  s.cover_line = { K6: "Kindergarten to Grade 6", K10: "Kindergarten to Grade 10", K12: "Kindergarten to Grade 12", SEC: "Grades 7 to 12" }[state.levels];
  if (!s.short && s.name) s.short = typeof shortOf === "function" ? shortOf(s.name) : s.name;
  ensureTargets();
  for (const p of state.ppas) p.outcome = guessOutcome(p);

  { const lost = tidyTargets(), tt = Object.fromEntries(struct().map((i) => [i.id, i.title])); const nm = [...new Set(lost.map((id) => tt[id]).filter(Boolean))];
    if (nm.length) rep.notes.push(`These targets could not be read from the file, so suggested targets are used. Type the SIP's own targets in the Targets tab: ${nm.join("; ")}.`); }
  // profile facts, enrolment and personnel from what was read
  const T = state.targets, num = (v) => Number(String(v || "").split("|")[0].replace(/[^\d.]/g, "")) || 0;
  state.trend = buildTrend();
  // a teacher count, not the IPCRF percentage written in the same KPI row (e.g. "100" = 100%)
  const learners = state.trend && state.trend[0] ? num(state.trend[0][1]) : 0;
  const teachers = ["o1_3", "o1_3j", "o1_3s"].map((id) => {
    if (!(T[id] && T[id].src === "SIP")) return 0;
    const raw = String(T[id].t[0] ?? ""), v = num(raw);
    if (/%/.test(raw) || (learners && v > learners / 8) || (!learners && v >= 100)) return 0;
    return v;
  });
  if (teachers[0]) { state.personnel = [["Teachers (from the SIP)", String(teachers[0])]]; state.school.teachers = String(teachers[0]); }
  state.facts = [["School ID", s.id || ""], ["Address", s.address || ""], ["District", s.district || ""], ["Levels offered", s.cover_line],
    ["Source", "Read from the uploaded SIP 2023–2028" + (aip.length ? " and AIP " + (state.aipYear || "") : "")]].filter((r) => r[1]);
  if (b2r) { const P = b2r.profile; for (const k of ["trend", "personnel", "facts", "team"]) if (P[k].length) state[k] = P[k]; if (P.school.cover_line) s.cover_line = P.school.cover_line; }
  if (lock) applySchoolLock(lock, "profile");

  // pictures and colors
  log("Choosing the seal and photos…");
  const pics = await pickPictures(images);
  state.images = { seal: pics.seal, cover: pics.cover, photo: pics.photo };

  if (pics.seal) { try { await themeFromSealQuiet(); } catch (e) {} }
  if (lock) applySchoolLock(lock, "images", prev);

  // targets the SIP does not have: default planning-team targets, marked for review
  let auto = 0;
  for (const i of struct()) {
    const g = state.targets[i.id];
    if (g.src === "NEW" && g.t.every((x) => !x)) {
      const d = defaultTarget(i); g.t = d.slice(0, 3); g.bc2 = d[3]; g.bc3 = d[4]; g.auto = true;
      g.note = `New DEDP indicator; default target set by the app – review with the ${s.short || "school"} Planning Team.`; auto++;
    }
  }
  if (state.divTemplate) { const n = applyDivisionTemplate(); auto -= n; if (n) rep.found.push(`${n} targets taken from your Division's template (${state.divTemplate.name}).`); }

  // financial plan
  if (!b2r || isDivisionPlan(state.fin)) for (const row of finRows) { const p = addPPA(row[1]); if (p) row[1] = p.name; }
  for (const a of aip) { const p = addPPA(a.proj); if (p) a.proj = p.name; }
  // a Division budget pasted in the Book 2 gives way to the school's own AIP or WFP, if one was uploaded with it
  const ownFin = !!(b2r && b2r.fin) && isDivisionPlan(state.fin) && (finRows.length || aip.length);
  if (ownFin) { state.fin = []; state.finRows = []; rep.notes.push("The financial plan in the Book 2 is the Division's (it counts many schools), so the school's own AIP or WFP is used instead."); }
  if (b2r && b2r.fin && !ownFin) { /* financial plan kept exactly as in Book 2 */ }
  else if (finRows.length) { state.finRows = finRows; state.fin = finFromRows(state, finRows); }
  else if (aip.length) {
    if (!state.aipYear) { state.aipYear = "2026"; rep.notes.push("The AIP shows no year, so its amounts are placed under 2026. Check them in Edit → Financial Plan."); }
    const y = state.aipYear; const col = ["2025", "2026", "2027", "2028"].indexOf(y);
    state.finRows = aip.map((a) => { const ph = [null, null, null, null], fi = [null, null, null, null]; if (col >= 0) { ph[col] = a.phys || null; fi[col] = a.mooe + a.sef + a.oth; } return ["All", a.proj, "", a.output || a.act, "", ...ph, ...fi, a.sef ? "MOOE, SEF" : "MOOE", "AIP"]; });
    state.fin = finFromRows(state, state.finRows);
    rep.notes.push(`The SIP's six-year financial plan could not be read (it is usually a picture), so the Financial Plan is built from the AIP ${y || ""}. Add the SIP figures in Edit → Financial Plan if needed.`);
  }
  if (!(b2r && state.aip.length) || ownFin) state.aip = aip.length ? aip : state.aip;
  for (const p of state.ppas) if (!p.outcome || p.outcome === 2) p.outcome = guessOutcome(p, aip.filter((a) => a.proj === p.name));
  if ((!(b2r && b2r.fin) || ownFin) && state.fin && state.fin.length) {   // financial-plan blocks follow their project's outcome, in outcome order
    for (const e of state.fin) { const p = state.ppas.find((x) => x.code === e[2]); if (p && p.outcome) e[0] = Number(p.outcome) || e[0]; }
    state.fin = state.fin.map((e, i) => [e, i]).sort((a, b) => (Number(a[0][0]) || 9) - (Number(b[0][0]) || 9) || a[1] - b[1]).map((x) => x[0]);
  }

  // narrative
  log("Writing starter narratives…");
  fillStarters(!b2r);   // with a Book 2: only indicators it has no text for get starter text
  if (book2 && book2.fromPdf) {
    if (!s.name && typeof AKLAN_SCHOOLS !== "undefined") {   // the school, from its ID or the name on the PDF
      const k = s.id ? SCHOOL_LIST().find((x) => x[0] === s.id) : null;
      const nz = (t) => " " + String(t || "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim() + " ";
      const hay = nz(book2.pdfText); let best = k ? [k, 99] : null;
      if (!best) for (const x of SCHOOL_LIST()) { const kk = nz(x[1].replace(/\s*\(.*?\)/g, "")); if (kk.length > 8 && hay.includes(kk) && (!best || kk.length > best[1])) best = [x, kk.length]; }
      if (best) { s.name = best[0][1].toUpperCase(); s.id = s.id || best[0][0]; s.district = s.district || best[0][2]; s.short = s.short || best[0][1]; }
    }
    log("Applying the Division review corrections…");
    const fx = applyDivisionFixes();
    rep.found.push(`Division corrections: ${fx.fixed.length} made by the app; ${fx.todo.length} for you to complete (listed on the Make the files and Checks pages).`);
  }

  // a School ID or district the files do not give: from the official list, when the school's name matches exactly
  if (s.name && (!s.id || !s.district) && typeof AKLAN_SCHOOLS !== "undefined") {
    const nz = (t) => String(t || "").toLowerCase().replace(/\s*\(.*?\)/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim();
    const hits = SCHOOL_LIST().filter((x) => nz(x[1]) === nz(s.name));
    if (hits.length === 1) { s.id = s.id || hits[0][0]; s.district = s.district || hits[0][2]; }
  }

  // report
  const cnt = { SIP: 0, NEW: 0, NA: 0 }; struct().forEach((i) => cnt[state.targets[i.id].src]++);
  rep.found.push(`School: ${s.name || "?"}${s.id ? " • School ID " + s.id : ""} • ${s.cover_line}`);
  if (!b2r) rep.found.push(`${cnt.SIP} targets copied from the SIP KPI tables; ${cnt.NA} not applicable.`);
  if (auto) rep.notes.push(`${auto} indicators are not in the SIP. They got default targets (80% → 90% → 100%, or 1 per year) marked "review with the Planning Team".`);
  const SRC = b2r ? "Book 2" : "SIP";
  rep.found.push(`${state.ppas.length} projects found (names and acronym meanings as written in the ${SRC}).`);
  rep[state.team.length ? "found" : "missing"].push(state.team.length ? `${state.team.length} Planning Team members.` : "Planning Team list not found – the approval page will be short.");
  rep[state.org.S.length ? "found" : "missing"].push(state.org.S.length ? `Organizational SWOT taken from the ${SRC}.` : "No SWOT table found – the whole-school SWOT is empty.");
  const divPlan = dropDivisionPlan(rep);
  if (!divPlan) rep[state.fin.length ? "found" : "missing"].push(state.fin.length ? `Financial plan: ${state.fin.length} project blocks${b2r && b2r.fin ? " from the Book 2" : finRows.length ? " from the SIP" : " from the AIP"}.` : "No financial plan or AIP could be read.");
  if (aip.length) rep.found.push(`AIP ${state.aipYear || ""}: ${aip.length} lines.`);
  rep[pics.seal ? "found" : "missing"].push(pics.seal ? (pics.sealGuess ? "Seal cut from the header picture (check it)." : "School seal found.") : `No school seal found in the SIP – ${state.outside ? "an empty circle is used" : "the Division seal is used"}. Add the school logo (.png/.jpg) in step 1 to use it.`);
  rep[pics.cover ? "found" : "missing"].push(pics.cover ? `Cover photo chosen from the ${docs ? (b2r ? "Word file" : "SIP") : "pictures"}.` : "No photo found for the cover.");
  for (const k of ["head", "psds"]) if (!s[k]) rep.missing.push(k === "head" ? "School Head's name not found." : "PSDS name not found.");
  if (state.outside) rep.notes.push("Names and details not in your files print as blank lines. Fill them in at Edit: School, or later in Word and Excel.");
  if (!b2r) rep.notes.push("SWOT, challenges and strategies per indicator are general starter text built from the SIP's projects. Edit them for a stronger plan (optional).");
  else rep.notes.push("Book 2 uploaded: you can go straight to step 5 and create Book 3. Its targets, SWOT, strategies and financial plan are the ones in your Book 2.");
  if (!b2r) rep.notes.push("Strengths and Weaknesses follow the Division SWOT rule: a number, then \"which led to\" (strengths) or \"which resulted to\" (weaknesses) and the result. The number is the school's 2025–2026 baseline; where the SIP has no data the app puts an estimate based on the school's size and targets.");
  const nEst = Object.values(state.narr || {}).filter((n) => n.swot && n.swot.est).length;
  if (nEst) rep.notes.push(`${nEst} indicators use estimated numbers in their SWOT. They are marked in the Narrative tab – check them before submitting.`);

  // signed in as admin: the work is saved under the school's own account (found by School ID or by name)
  if (typeof CLOUD !== "undefined" && cloudOn() && CLOUD.user.role === "admin") {
    try {
      log("Finding the school's account…");
      const L = (await api("list")).schools || [];
      const nm = (x) => String(x || "").toUpperCase().replace(/\bI\.?S\.?$/, "INTEGRATED SCHOOL").replace(/\bE\.?S\.?$/, "ELEMENTARY SCHOOL").replace(/\bN\.?H\.?S\.?\b/, "NATIONAL HIGH SCHOOL").replace(/[^A-Z0-9]/g, "");
      if (!s.id && s.name) {
        const hit = L.filter((x) => nm(x.name) === nm(s.name));
        if (hit.length === 1) { s.id = hit[0].school; rep.found.push(`School ID ${s.id} taken from the school's account (${hit[0].name}).`); }
        else if (hit.length > 1) rep.missing.push(`More than one account is named "${s.name}". Type the School ID in Edit → School so the work is saved to the right school.`);
      }
      if (s.id) {
        const ex = L.find((x) => String(x.school) === String(s.id));
        if (!ex) rep.missing.push(`No account has School ID ${s.id}. The work stays on this computer only; add the school under Accounts to keep it in the cloud.`);
        else if (ex.updated && !confirm(`${ex.name} (${s.id}) already has saved work in the cloud, last saved ${new Date(ex.updated).toLocaleString()} by ${ex.by || "?"}.\n\nReplace it with this new reading of the uploaded files?\n\nOK = replace   •   Cancel = keep theirs; this new work stays on this computer only`)) {
          state.localOnly = true; rep.notes.push(`Kept ${ex.name}'s cloud work. This new reading is saved on this computer only (Schools tab).`);
        } else rep.found.push(`Saved to ${ex.name}'s folder in the cloud – the school sees it when it signs in.`);
      } else rep.missing.push("School ID not found. Type it in Edit → School; the work is then saved to that school's folder in the cloud.");
    } catch (e) { rep.notes.push("Could not reach the accounts list (" + (e.message || e) + "). The work is saved on this computer."); }
  }
  save();
  return rep;
}
async function themeFromSealQuiet() {
  const im = await loadImg(state.images.seal);
  const cv = document.createElement("canvas"); cv.width = 80; cv.height = 80; const c = cv.getContext("2d"); c.drawImage(im, 0, 0, 80, 80);
  const d = c.getImageData(0, 0, 80, 80).data; const bins = {};
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [hh, ss, ll] = rgb2hsl(d[i], d[i + 1], d[i + 2]); if (ss < 0.35 || ll < 0.15 || ll > 0.8) continue; const k = Math.round(hh * 24) % 24; bins[k] = (bins[k] || 0) + 1; }
  const top = Object.entries(bins).sort((a, b) => b[1] - a[1])[0]; if (!top) return;
  const hue = +top[0] / 24, hx = (l, s) => hsl2hex(hue, s, l);
  state.theme = { main: hx(0.2, 0.45), cover: hx(0.3, 0.65), cover_text: hx(0.92, 0.6), accent: "E3B341", gold: "F2D27E", lgold: "FFF6DE", lblue: hx(0.94, 0.45) }; state.themeName = "Seal";
}

// a financial plan of the whole Division pasted in a school's file ("319 schools", "17 school libraries"): its amounts are not the school's
function isDivisionPlan(fin) {
  let n = 0;
  for (const e of fin || []) for (const o of e[6] || []) {
    const ph = (o[2] || []).map((v) => String(v ?? "")), many = ph.some((v) => /^\d+$/.test(v.trim()) && +v >= 10);
    if (ph.some((v) => /\d+\s+(elementary|secondary|schools)\b/i.test(v)) || (many && /number of (schools|school (health )?(clinics|libraries|heads)|(identified |public )schools|learning spaces)/i.test(o[1] || ""))) n++;
  }
  return n >= 2;
}
function dropDivisionPlan(rep) {
  if (!isDivisionPlan(state.fin)) return false;
  state.fin = []; state.finRows = [];
  if (rep) rep.missing.push("The financial plan in your file is the Division's, not the school's (it counts many schools), so its amounts were not used. Estimated amounts are printed: replace them with your own AIP in Edit → Financial Plan.");
  return true;
}
// learners in an enrolment target: "138|100%" → 138, "1% 313" → 313, "100%" alone → 0 (a rate, not a number of learners)
function enrolNum(v) {
  const s = String(v ?? "").split("|"), t = (s.length > 1 && s[0].trim() ? s[0] : s[s.length - 1]).replace(/\d+(\.\d+)?\s*%/g, " ").replace(/,(?=\d{3}\b)/g, "");
  const m = t.match(/\d+(\.\d+)?/); return m && Number.isInteger(+m[0]) ? +m[0] : 0;
}
// targets copied from the wrong table are dropped (the app's suggested target takes their place), and numbers split by the PDF are joined
function tidyTargets() {
  const lost = [];
  const join = (v) => (/^[₱P]?\s*[\d][\d,. ]*$/.test(String(v ?? "")) && /\d\s+\d|,\s*\./.test(v) ? String(v).replace(/\s+/g, "").replace(/,\./g, ".").replace(/^P/, "₱") : v);
  // page numbers printed inside a cell ("373755% 37 37" is 55% on page 37), a comma left in front of a value
  const clean = (v) => { if (typeof v !== "string") return v; let x = v.replace(/(^|\|)\s*,\s*(?=\d)/g, "$1"); const m = x.match(/^(\d{2})\1(\d{1,3}(?:,\d{3})*(?:\.\d+)?%?)(?:\s*\1){2}$/); return m ? m[2] : x; };
  const isYear = (v) => /^20(2[3-9])$/.test(String(v ?? "").trim());
  for (const [id, g] of Object.entries(state.targets || {})) {
    if (g.src === "NA") continue;
    g.t = (g.t || []).map(clean); if (g.t.some((v) => /^₱/.test(String(v)))) g.t = g.t.map((v) => (/^\d{1,3}(,\d{3})+$/.test(String(v)) ? "₱" + v : v));
    for (const k of ["base", "bc2", "bc3"]) if (g[k]) g[k] = clean(g[k]);
    if (Array.isArray(g.orig)) g.orig = g.orig.map(clean);
    if (g.t.filter(isYear).length >= 2) {   // the year headings were read as the targets: use the target written in the objective
      const p = String(g.from || "").split("|").slice(1).join("|").match(/\d{1,3}(?:\.\d+)?\s*%/);
      if (p) { g.t = g.t.map(() => p[0]); g.base = "NDA"; } else { delete state.targets[id]; lost.push(id); continue; }
    }
    if (/^o2_1[kejs]$/.test(id)) {   // enrolment: "0% 312" is 312 learners; "1%" alone is the yearly increase, not the share enrolled
      const f = (v) => { const s = String(v ?? "").trim(), m = s.match(/^\d(?:\.\d+)?%\s+(\d{2,5})$/); return m ? m[1] : /^[0-5](?:\.\d+)?%$/.test(s) ? s + " increase" : v; };
      g.t = g.t.map(f); g.base = f(g.base); if (g.bc2) g.bc2 = f(g.bc2); if (g.bc3) g.bc3 = f(g.bc3);
    }
    if (g.t.some((v) => /(^|\|)100%$/.test(String(v)))) g.t = g.t.map((v) => String(v ?? "").replace(/(^|\|)1%?$/, (m, b) => (/\|1$|\|1%$|^1%$/.test(m) ? b + "100%" : m)));   // Excel keeps 100% as 1
    if (/^100$/.test(String(g.base ?? "")) && g.t.filter(Boolean).every((v) => /%$/.test(String(v)))) g.base = "100%";
    if ([...(g.t || []), g.base].some((x) => MONITOR_CELL.test(String(x ?? "")))) { delete state.targets[id]; lost.push(id); continue; }
    g.t = (g.t || []).map(join); g.base = join(g.base); if (g.bc2) g.bc2 = join(g.bc2); if (g.bc3) g.bc3 = join(g.bc3);
  }
  for (const p of state.ppas || []) p.name = String(p.name || "").replace(/^[*\s]+/, "").replace(/\s+Objective:.*$/i, "");
  for (const n of Object.values(state.narr || {})) for (const r of n.stock || []) if (r && MONITOR_CELL.test(r[2] || "")) r[2] = String(r[2]).replace(/\s*SY 2025–2026 result:[^.]*\.?/, (m) => (MONITOR_CELL.test(m) ? "" : m)).trim();
  ensureTargets();
  return lost;
}
function buildTrend() {
  const T = state.targets, ids = ["o2_1k", "o2_1e", "o2_1j", "o2_1s"].filter((id) => T[id] && T[id].src === "SIP");
  if (!ids.some((id) => id !== "o2_1k")) return [];   // Kindergarten alone is not the school's enrolment
  return ["2025", "2026", "2027", "2028"].map((y, k) => {
    const parts = ids.map((id) => [id, enrolNum(k === 0 ? T[id].base : T[id].t[k - 1])]).filter((x) => x[1]);
    const total = parts.filter(([id]) => id !== "o2_1k" || !T.o2_1e).reduce((a, [, v]) => a + v, 0);
    return [y, String(total), (k === 0 ? "SIP target for 2025 (baseline)" : "SIP target") + ": " + parts.map(([id, v]) => ({ o2_1k: "Kinder", o2_1e: "Elem", o2_1j: "JHS", o2_1s: "SHS" })[id] + " " + v).join(" • ")];
  }).filter((r) => +r[1] >= 20);
}

// ---------------------------------------------------------------- outside Aklan: the school's own Division template
// Reads the KPI list and any targets on the Dashboard sheet of another Division's Book 2 workbook, filled in or still blank.
async function readDivisionTemplate(file) {
  const kind = await sniffFile(file);
  if (kind !== "excel") throw new Error("Please upload the Excel (.xlsx) template. Word and PDF templates cannot be read.");
  const sheets = await gridsFromAny(file);
  let dash = null, hr = -1, kc = -1;
  for (const s of [...sheets].sort((a, b) => /dashboard/i.test(b.name) - /dashboard/i.test(a.name))) {
    hr = s.grid.findIndex((r) => r.some((c) => /^KPIs?$/i.test(b2s(c))));
    if (hr >= 0) { dash = s; kc = s.grid[hr].findIndex((c) => /^KPIs?$/i.test(b2s(c))); break; }
  }
  if (!dash) throw new Error("No Dashboard sheet with a KPI column was found, so this template cannot be read. The files will follow the Aklan format.");
  const nc = Math.max(0, kc - 1), kpis = []; let oc = 0;
  for (let r = hr + 1; r < dash.grid.length; r++) {
    const row = dash.grid[r].map(b2s), full = row.filter(Boolean); if (!full.length) continue;
    const om = full[0].match(/Outcome\s*#?\s*(\d)/i);
    if (om && full.every((x) => x === full[0])) { oc = +om[1]; continue; }
    if (full.every((x) => x === full[0]) && /strategic levers?/i.test(full[0])) { oc = 6; continue; }
    if (/^\d+$/.test(row[nc]) && row[kc] && !/^\d+$/.test(row[kc])) kpis.push({ oc, no: row[nc], title: row[kc], level: null });
  }
  if (kpis.length < 5) throw new Error("The KPI list of this template could not be read. The files will follow the Aklan format.");
  const ok = (v) => v && !/^(NDA|NA|N\/A|TBD|0?%|-|—)$/i.test(b2s(v).split("|").pop()) && /\d/.test(v);
  const pc = (v) => { const p = String(v || "").split("|"); return /%/.test(p[p.length - 1]) ? p[p.length - 1].trim() : v; };   // the head counts beside a % belong to whoever filled the template in
  const rows = b2DashRows(dash.grid).filter((e) => e.t.every(ok)).map((e) => ({ oc: e.oc, no: e.no, title: e.title, level: e.level, t: e.t.map(pc), bc2: ok(e.bc2) ? pc(e.bc2) : "", bc3: ok(e.bc3) ? pc(e.bc3) : "" }));
  return { name: file.name, at: new Date().toISOString(), kpis, rows };
}
// the template's targets go only to indicators the school's SIP has no target for
function applyDivisionTemplate() {
  const D = state.divTemplate; if (!D) return 0;
  const S = struct(), used = new Set(); let n = 0;
  for (const e of D.rows) {
    const it = b2Match(S, e, used); if (!it) continue; used.add(it.id);
    const g = state.targets[it.id]; if (!g || g.src !== "NEW" || !g.auto) continue;
    g.t = [...e.t]; g.bc2 = e.bc2 || e.t[2]; g.bc3 = e.bc3 || e.t[2]; g.auto = false; g.note = `Target from the Division's template (${D.name}).`; n++;
  }
  return n;
}
function compareDivisionTemplate() {
  const D = state.divTemplate, S = struct(), heads = S.filter((i, k) => S.findIndex((x) => x.outcome === i.outcome && x.no === i.no && x.title === i.title) === k);
  const hit = new Set(), extra = []; let other = 0;   // other: indicators of grade levels this school does not offer
  for (const e of D.kpis) { const it = b2Match(heads, e, hit); if (it) hit.add(it.id); else if (Object.values(STRUCTURES).some((X) => b2Match(X, e, new Set()))) other++; else extra.push(e.title); }
  return { same: hit.size + other, extra, missing: heads.filter((i) => !hit.has(i.id)).map((i) => i.title) };
}
function outsideCard(redraw) {
  const D = state.divTemplate, c = D ? compareDivisionTemplate() : null, msg = h("p", { class: "muted" });
  const names = (xs) => h("ul", {}, ...xs.map((x) => h("li", {}, x)));
  return h("div", { class: "card outside" }, h("h3", {}, "⚠ Please read: for schools outside the Division of Aklan"),
    h("ul", {},
      h("li", {}, h("b", {}, "This follows the Aklan format. "), "The layout, indicators and starter text are those used in the Schools Division of Aklan. Your Division may require a different format. Check with your own Division Office before you submit."),
      h("li", {}, h("b", {}, "Review the targets. "), "Targets not found in your SIP are only suggestions made by the app. Your Division and your School Planning Team decide the final targets."),
      h("li", {}, h("b", {}, "Fill in the blank lines. "), "The region, division, superintendent and other names not in your files print as blank lines."),
      h("li", {}, h("b", {}, "The PDF cannot be typed on. "), "Fill in the details before you create it, or finish the Word file and save that as PDF."),
      h("li", {}, h("b", {}, "Nothing is saved online. "), "Your work stays in this browser. Keep a copy of your files.")),
    h("p", {}, h("button", { class: "small", onclick: () => go("school") }, "Fill in the details and upload your Division's seals")),
    h("h3", {}, "Your Division's Book 2 template (optional)"),
    h("p", { class: "muted" }, "Upload the blank or filled-in Excel template. The app compares its indicators with the Aklan list and uses its targets where your SIP has none. The files keep the Aklan layout."),
    h("div", { class: "row" },
      h("label", { class: "btn small" }, D ? "Upload another template" : "Upload the template (Excel)", h("input", { type: "file", accept: ".xlsx,.xls,.xlsm", hidden: true, onchange: async (e) => {
        const f = e.target.files[0]; if (!f) return; msg.textContent = "Reading the template…";
        try { state.divTemplate = await readDivisionTemplate(f); applyDivisionTemplate(); save(); redraw(); } catch (x) { console.error(x); msg.textContent = x.message; msg.className = "warn"; }
      } })),
      D ? h("button", { class: "small ghost", onclick: () => { delete state.divTemplate; save(); redraw(); } }, "Remove") : ""),
    msg,
    D ? h("div", {}, h("p", { class: "ok" }, `${D.name}: ${c.same} of its ${D.kpis.length} indicators are in the app. ${D.rows.length ? `${D.rows.length} rows have targets; these are used where your SIP has none.` : "It has no targets filled in, so the app's suggested targets stay."}`),
      c.extra.length ? h("details", { open: true }, h("summary", {}, `${c.extra.length} in your Division's template but not in the app: add these to the files yourself`), names(c.extra)) : "",
      c.missing.length ? h("details", {}, h("summary", {}, `${c.missing.length} in the app but not in your Division's template: ask your Division if these are needed`), names(c.missing)) : "") : "");
}

// ---------------------------------------------------------------- the page
let QMODE = "make"; // what the school has: make (old SIP) | refine (own Book 2) | book3 (own Book 2, Book 3 only)
function modeCard(redraw) {
  const opt = (k, t, d) => h("button", { class: "mode" + (QMODE === k ? " on" : ""), onclick: () => { QMODE = k; redraw(); } }, h("b", {}, t), h("span", {}, d));
  return h("div", { class: "card modes" }, h("h3", {}, "What do you have?"),
    h("div", { class: "row" },
      opt("make", "My old SIP 2023–2028", "Make my Book 2 from the old SIP and AIP"),
      opt("refine", "I already made a Book 2", "Upload it to refine, correct and complete it"),
      opt("book3", "I already made a Book 2", "Upload it to create my Book 3 only")));
}
function viewQuick(m) {
  { const rc = typeof reviewCard === "function" && reviewCard(); if (rc) m.append(rc); const fc = typeof fixesCard === "function" && fixesCard(); if (fc) m.append(fc); }
  const fileIn = h("input", { type: "file", multiple: true, hidden: true, onchange: (e) => addFiles(e.target.files) });
  const list = h("ul", { class: "files" });
  const drawList = () => { list.innerHTML = ""; UPLOADS.forEach((f, k) => list.append(h("li", {}, f.name, h("button", { class: "x", onclick: () => { UPLOADS.splice(k, 1); drawList(); } }, "×")))); };
  const addFiles = (fs) => { for (const f of fs) if (!UPLOADS.some((u) => u.name === f.name)) UPLOADS.push(f); drawList(); };
  const drop = h("div", { class: "drop", onclick: () => fileIn.click(),
    ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"),
    ondrop: (e) => { e.preventDefault(); drop.classList.remove("over"); addFiles(e.dataTransfer.files); } },
    h("b", {}, QMODE === "make" ? "Drop the school's files here, or click to choose" : "Drop your Book 2 here, or click to choose"),
    QMODE === "make"
      ? h("div", { class: "muted" }, "SIP 2023–2028 (any Word file or PDF) • AIP or financial plan (any Excel file) • optional: school logo (picture)")
      : h("div", { class: "muted" }, "Your Book 2 Excel SIP workbook (best) • the Book 2 Word SIP for the seal and photos • or the Book 2 PDF • optional: school logo (picture)"),
    QMODE === "refine" ? h("div", { class: "muted" }, "The app reads it, fixes what it can to the Division format (SWOT, challenges, targets, financial plan) and lists what you must still complete. Targets from the Division are not changed.") : "",
    QMODE === "book3" ? h("div", { class: "muted" }, "The app takes everything from your Book 2 for Book 3. Use the Excel workbook; a PDF alone is not enough for Book 3.") : "");
  const logEl = h("p", { class: "muted" });
  const repEl = h("div", {});
  const showReport = (rep) => {
    repEl.innerHTML = "";
    repEl.append(h("ul", { class: "checks" },
      ...rep.found.map((t) => h("li", { class: "okl" }, "✔ " + t)), ...rep.missing.map((t) => h("li", { class: "bad" }, "✖ " + t)), ...rep.notes.map((t) => h("li", { class: "warn" }, "• " + t))));
    if (state.images.seal || state.images.cover) repEl.append(h("div", { class: "row" },
      state.images.seal ? h("img", { src: state.images.seal, style: "width:80px" }) : "", state.images.cover ? h("img", { src: state.images.cover, style: "height:80px" }) : "",
      h("span", { class: "swatch", style: `background:#${state.theme.cover};color:#fff;padding:6px 12px;border-radius:6px` }, "colors")));
  };
  const analyze = async () => {
    if (!UPLOADS.length) { toast("Upload the SIP first.", true); return; }
    repEl.innerHTML = ""; btnA.disabled = true;
    try { REPORT = await analyzeUploads(UPLOADS, (t) => (logEl.textContent = t)); logEl.textContent = "Done."; showReport(REPORT); btnC.disabled = false; const nb = book3Card(); b3el.replaceWith(nb); b3el = nb;
      if (QMODE === "book3") { if (state.fromBook2) setTimeout(() => nb.scrollIntoView({ behavior: "smooth", block: "center" }), 150); else toast("No Book 2 Excel workbook was found in the files. Upload your Book 2 Excel SIP workbook to create Book 3.", true); } }
    catch (e) { console.error(e); logEl.textContent = "Could not read the files: " + e.message; }
    btnA.disabled = false;
  };
  const btnA = h("button", { class: "big", onclick: analyze }, "Read and analyze");
  let b3el = book3Card();
  const btnC = h("button", { class: "big", disabled: !state.school.name && !REPORT, onclick: () => generate("all") }, "Create the files");
  m.append(
    h("h2", {}, "Make the DEDP SIP files: upload, read, create, submit, Book 3"),
    state.outside ? outsideCard(() => go("quick")) : "",
    modeCard(() => go("quick")),
    h("div", { class: "card step" }, h("div", { class: "num" }, "1"), h("div", {}, h("h3", {}, "Upload"), drop, fileIn, list)),
    h("div", { class: "card step" }, h("div", { class: "num" }, "2"), h("div", {}, h("h3", {}, "Read and analyze"),
      h("p", { class: "muted" }, "The app reads the SIP's KPI tables, projects, planning team, SWOT, pictures and the financial plan or AIP, and writes the plan. Nothing is sent anywhere."),
      btnA, logEl, repEl)),
    h("div", { class: "card step" }, h("div", { class: "num" }, "3"), h("div", {}, h("h3", {}, QMODE === "refine" ? "Create the refined Book 2" : "Create"),
      h("p", { class: "muted" }, "Downloads the Word SIP, the Excel SIP workbook and the SWOT Matrix (in one zip)."),
      state.outside ? h("p", { class: "warn" }, "Aklan format: check it against your own Division's template. The PDF cannot be typed on, so fill in the details in Edit: School before you create it.") : "",
      h("div", { class: "row" }, btnC,
        h("button", { class: "ghost", onclick: () => generate("docx") }, "Word only"), h("button", { class: "ghost", onclick: () => generate("xlsx") }, "Excel only"), h("button", { class: "ghost", onclick: () => generate("swot") }, "SWOT only")),
      h("p", { id: "gen-status", class: "muted" }),
      h("p", { class: "muted" }, "Optional: check or change anything in the Edit tabs above (School, Targets, Projects, Narrative, Financial Plan) before creating."))),
    submitCard(), b3el);
  if (REPORT) showReport(REPORT);
  drawList();
}

// Step 4: submit the files in the Division's Google Form, and mark it so the Division sees it in Monitoring
function submitCard() {
  if (state.outside) return h("div", { class: "card step" }, h("div", { class: "num" }, "4"), h("div", {}, h("h3", {}, "Fill in and submit to your Division"),
    h("p", { class: "muted" }, "Open the Word and Excel files, fill in the blank lines (region, division, names, signatures) and check everything. Then submit them the way your own Schools Division Office asks.")));
  const done = state.submitted;
  const stat = h("p", { class: done ? "ok" : "muted" }, done ? `Marked as submitted on ${new Date(done).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}${state.submittedBy ? " by " + state.submittedBy : ""}.` : "After uploading in the form, click “I have submitted” so the Division Office sees it in Monitoring.");
  return h("div", { class: "card step" }, h("div", { class: "num" }, "4"), h("div", {}, h("h3", {}, "Submit to the Division"),
    h("p", { class: "muted" }, "Upload the files in the Division's Google Form, as the form asks (the Book 2 PDF is already named for it, e.g. Elementary_Name of School.pdf). Sign in with your Google account when the form asks."),
    h("div", { class: "row" },
      h("a", { class: "btn big", href: APP.submitUrl, target: "_blank", rel: "noopener" }, "Open the Division upload form"),
      h("button", { class: done ? "ghost" : "", onclick: () => {
        if (state.submitted && !confirm("Already marked as submitted. Mark again with today's date?")) return;
        state.submitted = new Date().toISOString(); state.submittedBy = (typeof CLOUD !== "undefined" && CLOUD.user) ? (CLOUD.user.name || CLOUD.user.username) : "";
        save(); go("quick"); toast("Marked as submitted.");
      } }, done ? "Mark submitted again" : "I have submitted")),
    stat));
}

// Step 5: SIP Book 3, after Book 2 is submitted to the Division Office
function book3Card() {
  const admin = typeof CLOUD !== "undefined" && cloudOn() && CLOUD.user.role === "admin";
  const ready = !!state.submitted || !!state.fromBook2 || !!state.refined || admin || (!!state.outside && !!(state.school.name || REPORT));
  const yrs = h("input", { value: state.school.book3_years || "2026–2028", style: "width:120px", onchange: (e) => { state.school.book3_years = e.target.value.trim() || "2026–2028"; save(); } });
  return h("div", { class: "card step" + (ready ? "" : " off") }, h("div", { class: "num" }, "5"), h("div", {}, h("h3", {}, "SIP Book 3"),
    h("p", { class: "muted" }, "The full School Improvement Plan in the Division's Book 3 format (A4, Bookman Old Style 11): cover, acknowledgement, table of contents, DepEd VMV, executive summary, school's current situation, improvement plan, financial plan, SMEA, risk management plan and appendices – written from the same data as Book 2."),
    ready ? "" : state.outside ? h("p", { class: "warn" }, "Upload your files and click Read and analyze first.") : h("p", { class: "warn" }, "Available after Book 2 is submitted to the Division Office (step 4). Already have your Book 2? Choose “I already made a Book 2” at the top, upload it, click Read and analyze, create the corrected Book 2 (step 3), and Book 3 opens here."),
    state.refined ? h("p", { class: "ok" }, "Made from the corrected Book 2 you just created.") : state.fromBook2 ? h("p", { class: "ok" }, "Using the school's uploaded Book 2.") : "",
    h("div", { class: "row" }, h("label", {}, "Plan years on the cover ", yrs),
      h("button", { class: "big", disabled: !ready, onclick: () => generateBook3() }, "Create Book 3 (Word)")),
    h("p", { id: "b3-status", class: "muted" }),
    h("p", { class: "muted" }, "Open it in Word and check the text; the table of contents fills in when Word asks to update fields.")));
}
