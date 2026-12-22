// Excel builders (browser, ExcelJS). Port of the DEDP engine's build_xlsx.py, build_swot.py and xlhelp.py.

const XFONT = "Bookman Old Style";
const XACT = { Stop: "F8CBAD", Continue: "C6E0B4", Modify: "FFE699", New: "BDD7EE" };
const XTHIN = { style: "thin", color: { argb: "FF7F7F7F" } };
const XBORDER = { top: XTHIN, left: XTHIN, bottom: XTHIN, right: XTHIN };
const WRAP = { wrapText: true, vertical: "top" };
const CWRAP = { wrapText: true, vertical: "middle", horizontal: "center" };
const LWRAP = { wrapText: true, vertical: "middle", horizontal: "left" };
const RIGHT = { vertical: "top", horizontal: "right" };
const argb = (c) => "FF" + c;

class XSheet {
  constructor(ws, widths) {
    this.ws = ws; this.r = 1; this.widths = widths;
    widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.views = [{ showGridLines: false }];
  }
  widthOf(c1, c2) { return this.widths.slice(c1 - 1, c2).reduce((a, b) => a + b, 0); }
  est(text, width, size = 11, bold = false) {
    if (text === null || text === undefined || text === "") return 1;
    const cpl = Math.max(4, width * (size <= 10 ? 0.95 : 0.85) * (bold ? 0.92 : 1));
    return String(text).split("\n").reduce((n, part) => n + Math.max(1, Math.ceil(part.length / cpl)), 0);
  }
  // cells: [col, value, opts] or [c1, c2, value, opts]
  row(cells, height, minh = 15) {
    const ws = this.ws, r = this.r;
    let maxl = 15;
    for (const spec of cells) {
      let c1, c2, v, o;
      if (spec.length === 4) [c1, c2, v, o] = spec; else { [c1, v, o] = spec; c2 = c1; }
      o = o || {};
      if (c2 > c1) ws.mergeCells(r, c1, r, c2);
      const cell = ws.getCell(r, c1);
      if (typeof v === "string" && v.startsWith("=")) cell.value = { formula: v.slice(1) };
      else if (v !== null && v !== undefined) cell.value = v;
      const size = o.size || 11;
      cell.font = { name: XFONT, size, bold: !!o.bold, italic: !!o.italic, color: { argb: argb(o.color || "000000") } };
      if (typeof v === "string" && /which (led|resulted) to/i.test(v) && !v.startsWith("=")) {   // SWOT rule: connector in bold, underlined
        const f = { name: XFONT, size, color: { argb: argb(o.color || "000000") } };
        cell.value = { richText: v.split(/(which led to|which resulted to)/i).filter((t) => t !== "").map((t) => ({ text: t, font: /^which (led|resulted) to$/i.test(t) ? Object.assign({ bold: true, underline: true }, f) : f })) };
      }
      cell.alignment = o.align || WRAP;
      for (let c = c1; c <= c2; c++) {
        const x = ws.getCell(r, c);
        if (o.fill) x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(o.fill) } };
        if (o.border !== false) x.border = XBORDER;
      }
      if (o.fmt) cell.numFmt = o.fmt;
      if (typeof v === "string" && !v.startsWith("=")) {
        const lh = size <= 9 ? 12.5 : size <= 10 ? 14 : size <= 11 ? 15.5 : size * 1.45;
        maxl = Math.max(maxl, this.est(v, this.widthOf(c1, c2), size, !!o.bold) * lh);
      }
    }
    ws.getRow(r).height = height || Math.max(minh, maxl + 4);
    this.r += 1;
    return r;
  }
  blank(h = 8) { this.ws.getRow(this.r).height = h; this.r += 1; }
}

function xPrint(ws, footer, landscape = true, repeat = null, paper = 9) {
  ws.pageSetup = { orientation: landscape ? "landscape" : "portrait", paperSize: paper, fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } };
  if (repeat) ws.pageSetup.printTitlesRow = repeat;
  ws.headerFooter = { oddFooter: `&C&"${XFONT}"&8${footer}  |  Page &P of &N` };
}

function xGroups(items) {
  const out = [];
  for (const i of items) {
    const last = out[out.length - 1];
    if (last && last.no === i.no && last.title === i.title && last.oc === i.outcome) last.items.push(i);
    else out.push({ no: i.no, title: i.title, oc: i.outcome, items: [i] });
  }
  return out;
}
const xnum = (v) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v);
const lbl = (it) => it.nlevel || it.level;

function xImage(wb, ws, bytes, ext, col, row, w, h) {
  const id = wb.addImage({ buffer: bytes, extension: ext === "jpg" ? "jpeg" : ext });
  ws.addImage(id, { tl: { col: col - 1 + 0.1, row: row - 1 + 0.1 }, ext: { width: w, height: h } });
}

// =====================================================================================================
async function buildSipXlsx(D, IMG) {
  const S = D.school, TH = D.theme, OUT = D.outcomes;
  const NAVY = TH.main, GOLD = TH.gold, LGOLD = TH.lgold, LBLUE = TH.lblue;
  const HDR = { bold: true, fill: NAVY, color: "FFFFFF", align: CWRAP };
  const PPA = Object.fromEntries(D.ppas.map((p) => [p.code, p]));
  const ppaFull = (c) => (PPA[c] ? `${PPA[c].name}${PPA[c].acr && PPA[c].acr.trim() ? " (" + PPA[c].acr.trim() + ")" : ""}` : "");
  // QBEDP indicator a project serves (through the Strategic Intervention sheet), for financial-plan rows that carry none
  const indOf = (code) => { const it = D.ind.find((i) => (i.strat || []).some((x) => x[2] === code || (x[3] || []).includes(code))); return it ? it.title.replace(/\s*:\s*$/, "") + (/:\s*$/.test(it.title) && it.level ? " " + it.level : "") : ""; };
  const FOOT = `${S.short} – DEDP-aligned SIP 2026–2028`;
  const wb = new ExcelJS.Workbook();
  wb.creator = D.outside ? S.name : S.head; wb.calcProperties.fullCalcOnLoad = true;

  const titleBlock = (sh, title, n, sub) => {
    sh.row([[1, n, "QBEDP, REDP AND DEDP ALIGNMENT WORKSHOP", { bold: true, size: 13, align: CWRAP, border: false }]], 22);
    sh.row([[1, n, title, { bold: true, size: 14, color: NAVY, align: CWRAP, border: false }]], 22);
    sh.row([[1, n, sub || `${S.name}  •  School ID ${S.id}  •  ${S.address}  •  ${S.district}`, { italic: true, size: 10, align: CWRAP, border: false }]], 18);
    sh.blank();
  };

  // ------------------------------------------------------------ Reminders
  let ws = wb.addWorksheet("Reminders");
  let sh = new XSheet(ws, [3, 110]);
  titleBlock(sh, "IMPORTANT REMINDERS AND HOW TO USE THIS FILE", 2, `${S.name} • School ID ${S.id} • ${S.address}`);
  for (const [t, b] of [
    ["Important Reminders:", true],
    ["1. You may remove indicators that are not applicable to your school's offerings and/or grade levels. " + D.text.levels_note, false],
    ["2. SWOT analyses follow the prescribed format: Strengths and Weaknesses are internal and stated as facts; Opportunities and Threats are external and written as 'IF …, THEN …' statements.", false],
    ["3. Font: Bookman Old Style, 11.", false], ["", false],
    ["How to adapt this file for your school:", true],
    ["• Dashboard – 'Original' = targets in your SIP 2023–2028; 'Revised' = midterm targets. Write the reason only when a target was revised.", false],
    ["• Stock Taking – existing SIP PPAs under Stop, Continue or Modify, each with a one-line reason.", false],
    ["• SWOT Analysis / SWOT Matrix – per KPI, then at organizational level.", false],
    ["• Identification of Challenge → Strategic Intervention – each immediate challenge has one strategic direction, one intervention and one proposed PPA.", false],
    ["• Financial Plan – physical and financial targets per output; subtotals and grand totals are formulas.", false],
    ["• PPA Directory – every project acronym and its meaning, status compared with the SIP, lead person and linked indicators.", false],
    [D.text.data_note, true],
  ]) sh.row([[2, t, { bold: b, border: false, color: b ? NAVY : "000000" }]]);
  xPrint(ws, FOOT, false);

  // ------------------------------------------------------------ School Profile
  ws = wb.addWorksheet("School Profile");
  sh = new XSheet(ws, [4, 40, 16, 16, 16, 30]);
  sh.row([[1, 6, "", { border: false }]], 62);
  xImage(wb, ws, IMG.seal, "png", 2, 1, 72, 72);
  xImage(wb, ws, IMG.division, "jpg", 6, 1, 70, 70);
  for (const [t, o] of [["Republic of the Philippines • Department of Education", { size: 10 }],
    [`${S.region} • ${S.division} • ${S.district}`, { size: 10 }], [S.name, { bold: true, size: 15, color: NAVY }],
    [`${S.address} • School ID ${S.id}`, { size: 10, italic: true }], ["SCHOOL PROFILE", { bold: true, size: 13 }]])
    sh.row([[1, 6, t, Object.assign(o, { align: CWRAP, border: false })]], 20);
  sh.blank();
  sh.row([[2, "Item", HDR], [3, 6, "Details", HDR]]);
  for (const [k, v] of D.facts) sh.row([[2, k, { bold: true, fill: LBLUE }], [3, 6, v, null]]);
  sh.blank();
  sh.row([[2, 6, "Enrolment (actual data and SIP 2023–2028 targets)", { bold: true, color: NAVY, border: false }]]);
  sh.row([[2, "School Year", HDR], [3, "Enrolment", HDR], [4, 5, "Change from previous year", HDR], [6, "Source", HDR]]);
  const first = sh.r;
  for (const [sy, n, src] of D.trend) {
    const r = sh.r;
    sh.row([[2, sy, null], [3, Number(String(n).replace(/,/g, "")) || n, { align: CWRAP }],
      [4, 5, r > first ? `=C${r}-C${r - 1}` : "—", { align: CWRAP, fmt: "+0;-0;0" }], [6, src, { size: 9 }]]);
  }
  sh.blank();
  sh.row([[2, 6, "School Personnel", { bold: true, color: NAVY, border: false }]]);
  sh.row([[2, "Position", HDR], [3, "Number", HDR]]);
  const pf = sh.r;
  for (const [p, n] of D.personnel) sh.row([[2, p, null], [3, Number(n) || 0, { align: CWRAP }]]);
  if (sh.r > pf) sh.row([[2, "TOTAL", { bold: true, fill: LGOLD }], [3, `=SUM(C${pf}:C${sh.r - 1})`, { bold: true, fill: LGOLD, align: CWRAP }]]);
  sh.blank();
  sh.row([[2, 6, "School Planning Team (SPT)", { bold: true, color: NAVY, border: false }]]);
  sh.row([[2, "Name", HDR], [3, 5, "Position / Sector", HDR], [6, "Role in SPT", HDR]]);
  for (const [n, p, role] of D.team) sh.row([[2, n, { bold: true }], [3, 5, p, null], [6, role, null]]);
  xPrint(ws, FOOT, false);

  // ------------------------------------------------------------ Dashboard
  ws = wb.addWorksheet("Dashboard");
  sh = new XSheet(ws, [6, 46, 13, 10, 11, 10, 11, 20, 10, 11, 10, 11, 20, 10, 11, 10, 11, 20, 32, 10, 11, 10, 11]);
  titleBlock(sh, "REDP MIDTERM REVIEW TEMPLATE – SCHOOL DASHBOARD", 23);
  const h = sh.r;
  for (let rr = 0; rr < 4; rr++) ws.getRow(h + rr).height = rr < 3 ? 24 : 62;
  const hc = (r, c, v, c2, r2) => {
    if (c2 || r2) ws.mergeCells(r, c, r2 || r, c2 || c);
    ws.getCell(r, c).value = v;
    for (let a = r; a <= (r2 || r); a++) for (let b = c; b <= (c2 || c); b++) {
      const x = ws.getCell(a, b);
      x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(NAVY) } };
      x.font = { name: XFONT, size: 10, bold: true, color: { argb: "FFFFFFFF" } }; x.alignment = CWRAP; x.border = XBORDER;
    }
  };
  hc(h, 1, "NO.", null, h + 3); hc(h, 2, "KPIs", null, h + 3); hc(h, 3, "BASELINE\n(2025)", null, h + 3);
  hc(h, 4, "Phase 2 – Basecamp 1 (2026–2028)", 18); hc(h, 19, "Remarks", null, h + 3);
  hc(h, 20, "Basecamp 2", 21); hc(h, 22, "Basecamp 3", 23);
  [[4, "2026"], [9, "2027"], [14, "2028"]].forEach(([c, y]) => {
    hc(h + 1, c, y, c + 4);
    hc(h + 2, c, "Original", c + 1); hc(h + 2, c + 2, "Revised", c + 3); hc(h + 2, c + 4, "Reason(s) for Revision", null, h + 3);
    ["No. of Teachers/ Learners", "Physical Target (raw data or %)", "No. of Teachers/ Learners", "Physical Target (raw data or %)"].forEach((lab, j) => hc(h + 3, c + j, lab));
  });
  hc(h + 1, 20, "2029–2031", 21); hc(h + 1, 22, "2032–2035", 23);
  hc(h + 2, 20, "Targets", 21); hc(h + 2, 22, "Targets", 23);
  ["No. of Teachers/ Learners", "Physical Target", "No. of Teachers/ Learners", "Physical Target"].forEach((lab, j) => hc(h + 3, 20 + j, lab));
  sh.r = h + 4;
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: h + 3, showGridLines: false }];
  const vals = (d) => {
    const cells = [[3, d.base[0] ? `${d.base[1]}\n(${d.base[0]})` : d.base[1], { align: CWRAP, bold: true }]];
    let col = 4;
    for (let k = 0; k < 3; k++) {
      const o = d.orig[k], rv = d.rev[k], diff = o[0] !== rv[0] || o[1] !== rv[1];
      cells.push([col, xnum(o[0]), { align: CWRAP }], [col + 1, o[1], { align: CWRAP }],
        [col + 2, xnum(rv[0]), { align: CWRAP, fill: diff ? LGOLD : null }], [col + 3, rv[1], { align: CWRAP, fill: diff ? LGOLD : null, bold: diff }],
        [col + 4, d.why[k], { size: 9 }]);
      col += 5;
    }
    cells.push([19, d.rem, { size: 9 }], [20, xnum(d.bc2[0]), { align: CWRAP }], [21, d.bc2[1], { align: CWRAP }],
      [22, xnum(d.bc3[0]), { align: CWRAP }], [23, d.bc3[1], { align: CWRAP }]);
    return cells;
  };
  let cur = null;
  for (const g of xGroups(D.ind)) {
    if (g.oc !== cur) { cur = g.oc; sh.row([[1, 23, OUT[cur], { bold: true, fill: GOLD }]], null, 20); }
    const no = g.no !== "—" ? xnum(g.no) : "";
    if (g.items.length === 1 && !g.items[0].level) sh.row([[1, no, { align: CWRAP, bold: true }], [2, g.title, { bold: true }], ...vals(g.items[0].dash)]);
    else {
      sh.row([[1, no, { align: CWRAP, bold: true }], [2, 23, g.title, { bold: true, fill: LBLUE }]]);
      for (const it of g.items) sh.row([[1, "", null], [2, "      " + (it.level || ""), null], ...vals(it.dash)]);
    }
  }
  sh.blank();
  sh.row([[2, 23, D.text.legend, { italic: true, size: 9, border: false }]]);
  xPrint(ws, FOOT, true, `${h}:${h + 3}`, 5);

  // ------------------------------------------------------------ Stock taking
  const stockSheet = (name, items, note) => {
    const ws = wb.addWorksheet(name);
    const sh = new XSheet(ws, [26, 62, 78]);
    titleBlock(sh, "STOCK TAKING", 3);
    const hr = sh.r;
    sh.row([[1, "Action", HDR], [2, "Interventions / Attributed PAPs", HDR], [3, "Reason / Justification / Modification", HDR]]);
    if (note) { sh.row([[1, 3, OUT[5], { bold: true, fill: GOLD }]]); sh.row([[1, 3, note, { italic: true }]]); }
    let cur = null;
    for (const g of xGroups(items)) {
      if (!g.items.some((i) => i.stock.length)) continue;
      if (g.oc !== cur) { cur = g.oc; sh.row([[1, 3, OUT[g.oc], { bold: true, fill: GOLD }]], null, 20); }
      sh.row([[1, 3, `${g.oc !== 6 ? "QBEDP Indicator #" : ""}${g.no}. ${g.title}`, { bold: true, fill: LGOLD }]]);
      for (const it of g.items) {
        if (!it.stock.length) continue;
        if (lbl(it)) sh.row([[1, 3, lbl(it), { bold: true, italic: true, fill: LBLUE }]]);
        for (const act of ["Stop", "Continue", "Modify"]) {
          const ents = it.stock.filter((e) => e[0] === act);
          const start = sh.r;
          if (!ents.length) sh.row([[1, act, { bold: true, fill: XACT[act], align: LWRAP }], [2, "None", { italic: true, color: "7F7F7F" }], [3, "—", { color: "7F7F7F" }]]);
          else {
            ents.forEach((e, k) => sh.row([[1, act, { bold: true, fill: XACT[act], align: LWRAP }], [2, `${k + 1}. ${e[1]}`, null], [3, e[2], null]]));
            if (ents.length > 1) ws.mergeCells(start, 1, sh.r - 1, 1);
          }
        }
      }
    }
    ws.views = [{ state: "frozen", ySplit: hr, showGridLines: false }];
    xPrint(ws, FOOT, true, `${hr}:${hr}`);
  };
  const by = (oc) => D.ind.filter((i) => i.outcome === oc);
  [1, 2, 3, 4].forEach((o) => stockSheet(`Stock Taking-Outcome ${o}`, by(o)));
  if (by(5).some((i) => i.stock.length)) stockSheet("Stock Taking-Outcome 5", by(5));
  else stockSheet("Stock Taking-Outcome 5", [], D.text.als_note || "No Outcome #5 programs.");
  stockSheet("Stock Taking-Strategic Levers", by(6));

  // ------------------------------------------------------------ SWOT Analysis
  ws = wb.addWorksheet("SWOT Analysis");
  sh = new XSheet(ws, [34, 30, 38, 38, 42, 42]);
  titleBlock(sh, "SWOT ANALYSIS", 6);
  let hr = sh.r;
  sh.row([[1, "Pillar / Outcome / KPI", HDR], [2, "Existing Strategies / Attributed Interventions", HDR],
    [3, "Strengths", { ...HDR, fill: "548235" }], [4, "Weaknesses", { ...HDR, fill: "C55A11" }],
    [5, "Opportunities", { ...HDR, fill: "2E75B6" }], [6, "Threats", { ...HDR, fill: "7030A0" }]]);
  cur = null;
  for (const g of xGroups(D.ind)) {
    if (!g.items.some((i) => i.swot)) continue;
    if (g.oc !== cur) { cur = g.oc; sh.row([[1, 6, OUT[g.oc], { bold: true, fill: GOLD }]], null, 20); }
    const multi = g.items.length > 1 || g.items[0].level;
    if (multi) sh.row([[1, 6, `${g.no}. ${g.title}`, { bold: true, fill: LGOLD }]]);
    for (const it of g.items) {
      const sw = it.swot; if (!sw) continue;
      sh.row([[1, multi ? lbl(it) : `${g.no}. ${g.title}`, { bold: true }], [2, sw.ppa, { italic: true }], [3, sw.S, null], [4, sw.W, null], [5, sw.O, null], [6, sw.T, null]]);
    }
  }
  xPrint(ws, FOOT, true, `${hr}:${hr}`);

  // ------------------------------------------------------------ SWOT MATRIX
  ws = wb.addWorksheet("SWOT MATRIX");
  sh = new XSheet(ws, [3, 75, 75]);
  titleBlock(sh, "SWOT MATRIX (Organizational Level)", 3);
  const lst = (xs) => xs.map((x, k) => `${k + 1}. ${x}`).join("\n");
  sh.row([[2, "STRENGTHS (internal)", { ...HDR, fill: "548235" }], [3, "WEAKNESSES (internal)", { ...HDR, fill: "C55A11" }]], null, 22);
  sh.row([[2, lst(D.org.S), null], [3, lst(D.org.W), null]]);
  sh.row([[2, "OPPORTUNITIES (external)", { ...HDR, fill: "2E75B6" }], [3, "THREATS (external)", { ...HDR, fill: "7030A0" }]], null, 22);
  sh.row([[2, lst(D.org.O), null], [3, lst(D.org.T), null]]);
  sh.blank();
  sh.row([[2, 3, "Note: This matrix summarizes the SWOT analysis at the organizational (whole-school) level. KPI-level SWOT is in the 'SWOT Analysis' sheet and in the separate SWOT Matrix workbook.", { italic: true, size: 9, border: false }]]);
  xPrint(ws, FOOT);

  // ------------------------------------------------------------ Identification of Challenge
  ws = wb.addWorksheet("Identification of Challenge");
  sh = new XSheet(ws, [48, 100]);
  titleBlock(sh, "IDENTIFICATION OF KEY AND IMMEDIATE CHALLENGES", 2);
  cur = null;
  for (const g of xGroups(D.ind)) {
    if (!g.items.some((i) => i.chal)) continue;
    if (g.oc !== cur) { cur = g.oc; sh.row([[1, 2, OUT[g.oc], { bold: true, fill: GOLD }]], null, 20); }
    sh.row([[1, 2, `${g.no}. ${g.title}`, { bold: true, fill: LGOLD }]]);
    sh.row([[1, "Key Major Challenges (STRATEGIC / SYSTEMIC LEVEL)\n(WHY is the outcome not achieved?)", { ...HDR, size: 10 }],
      [2, "Immediate Challenges (OPERATIONAL LEVEL)\n(Specific, short-term issues)", { ...HDR, size: 10 }]]);
    for (const it of g.items) {
      const c = it.chal; if (!c) continue;
      if (lbl(it) && g.items.length > 1) sh.row([[1, 2, lbl(it), { bold: true, italic: true, fill: LBLUE }]]);
      const start = sh.r;
      c.imm.forEach((im, k) => sh.row([[1, c.key, { bold: true }], [2, `${k + 1}. ${im}`, null]]));
      if (c.imm.length > 1) ws.mergeCells(start, 1, sh.r - 1, 1);
    }
  }
  xPrint(ws, FOOT);

  // ------------------------------------------------------------ Strategic Intervention
  ws = wb.addWorksheet("Strategic Intervention");
  sh = new XSheet(ws, [30, 38, 32, 46, 40]);
  titleBlock(sh, "IDENTIFICATION OF STRATEGIC DIRECTIONS AND INTERVENTIONS", 5);
  cur = null;
  for (const g of xGroups(D.ind)) {
    if (!g.items.some((i) => i.chal)) continue;
    if (g.oc !== cur) { cur = g.oc; sh.row([[1, 5, OUT[g.oc], { bold: true, fill: GOLD }]], null, 20); }
    sh.row([[1, 5, `${g.no}. ${g.title}`, { bold: true, fill: LGOLD }]]);
    sh.row([[1, "Key Major Challenges", HDR], [2, "Immediate Challenges", HDR], [3, "Strategic Direction", HDR], [4, "Strategic Intervention", HDR], [5, "Proposed PPA", HDR]]);
    for (const it of g.items) {
      const c = it.chal; if (!c) continue;
      if (lbl(it) && g.items.length > 1) sh.row([[1, 5, lbl(it), { bold: true, italic: true, fill: LBLUE }]]);
      const start = sh.r;
      c.imm.forEach((im, k) => {
        const st = it.strat[k] || ["", "", ""];
        sh.row([[1, c.key, { bold: true }], [2, `${k + 1}. ${im}`, null], [3, st[0], null], [4, st[1], null], [5, [st[2], ...(st[3] || [])].map(ppaFull).filter(Boolean).join(";\n"), { bold: true, color: NAVY }]]);
      });
      if (c.imm.length > 1) ws.mergeCells(start, 1, sh.r - 1, 1);
    }
  }
  xPrint(ws, FOOT);

  // ------------------------------------------------------------ Financial Plan
  ws = wb.addWorksheet("Financial Plan");
  sh = new XSheet(ws, [20, 30, 34, 30, 26, 11, 11, 11, 11, 13, 13, 13, 13, 18]);
  titleBlock(sh, "FINANCIAL PLAN – PHYSICAL AND FINANCIAL TARGETS (FY 2025–2028)", 14);
  const fh0 = sh.r;
  for (let rr = 0; rr < 3; rr++) ws.getRow(fh0 + rr).height = rr < 2 ? 24 : 40;
  const fh = (r, c, v, c2, r2) => hc(r, c, v, c2, r2);
  fh(fh0, 1, "5-Pt Reform Agenda", null, fh0 + 2); fh(fh0, 2, "QBEDP Indicator (Outcome Indicator)", null, fh0 + 2);
  fh(fh0, 3, "Strategy, Objectives and PPAs / Interventions", null, fh0 + 2); fh(fh0, 4, "Expected End Output/s", null, fh0 + 2);
  fh(fh0, 5, "Performance Indicators", null, fh0 + 2);
  fh(fh0, 6, "Annual Physical Targets", 9); fh(fh0, 10, "Annual Financial Targets (₱)", 13); fh(fh0, 14, "Source of Fund", null, fh0 + 2);
  fh(fh0 + 1, 6, "Programmed (2025)", null, fh0 + 2); fh(fh0 + 1, 7, "Basecamp 1", 9);
  fh(fh0 + 1, 10, "Programmed (2025)", null, fh0 + 2); fh(fh0 + 1, 11, "Basecamp 1", 13);
  ["FY 2026 (NEP Level)", "FY 2027", "FY 2028"].forEach((y, j) => { fh(fh0 + 2, 7 + j, y); fh(fh0 + 2, 11 + j, y); });
  sh.r = fh0 + 3;
  ws.views = [{ state: "frozen", xSplit: 3, ySplit: fh0 + 2, showGridLines: false }];
  const PESO = '#,##0.00;(#,##0.00);"-"';
  const names = { 1: "Outcome 1: High-Performing Teachers", 2: "Outcome 2: Learners' Physical and Mental Wellbeing Protected",
    3: "Outcome 3: Efficient and Supportive Governance", 4: "Outcome 4: Improved Education Quality", 5: "Outcome 5: Empowered Graduates" };
  const subs = [];
  for (const oc of [1, 2, 4, 5, 3].filter((o) => D.fin.some((x) => x[0] === o))) {
    const ostart = sh.r;
    for (let [, indtxt, code, label, obj, origin, outs, src] of D.fin.filter((x) => x[0] === oc)) {
      const pstart = sh.r;
      if (/:\s*$/.test(String(indtxt || "")) || !String(indtxt || "").trim()) indtxt = String(indtxt || "").replace(/:\s*$/, "") + (indOf(code) ? (String(indtxt || "").trim() ? ": " : "") + indOf(code) : (String(indtxt || "").trim() ? ": " : "") + "Not yet linked to a QBEDP indicator");
      if (/^As stated in/i.test(String(obj || ""))) { const st = D.ind.map((i) => (i.strat || []).find((x) => x[2] === code)).find(Boolean); if (st && st[0]) obj = String(st[0]).replace(/[.\s]*$/, "."); }
      let ptxt = label && code ? (PPA[code] && PPA[code].name === label ? ppaFull(code) : `${label}\n(under ${ppaFull(code)})`) : (label || ppaFull(code));
      ptxt = `${ptxt}\nObjective: ${obj}\n[${D.text.tags[origin] || origin}]`;
      outs.forEach(([outp, pi, ph, fi], k) => {
        const firstRow = k === 0;
        const cells = [[1, sh.r === ostart ? names[oc] : null, { bold: true, fill: LGOLD, align: LWRAP }],
          [2, firstRow ? indtxt : null, null], [3, firstRow ? ptxt : null, { bold: true }], [4, outp, null], [5, pi, null]];
        for (let j = 0; j < 4; j++) cells.push([6 + j, ph[j] === null || ph[j] === undefined ? "NDA" : xnum(ph[j]), { align: CWRAP }]);
        for (let j = 0; j < 4; j++) cells.push([10 + j, fi[j] === null || fi[j] === undefined ? "NDA" : fi[j], { fmt: PESO, align: RIGHT }]);
        cells.push([14, firstRow ? src : null, { size: 9 }]);
        sh.row(cells, null, 30);
      });
      if (outs.length > 1) for (const c of [2, 3, 14]) ws.mergeCells(pstart, c, sh.r - 1, c);
      const need = Math.max(sh.est(ptxt, 34, 11, true) * 1.3, sh.est(indtxt, 30)) * 15.5 + 8;
      let have = 0; for (let x = pstart; x < sh.r; x++) have += ws.getRow(x).height;
      if (need > have) ws.getRow(sh.r - 1).height += need - have;
    }
    if (sh.r - 1 > ostart) ws.mergeCells(ostart, 1, sh.r - 1, 1);
    const r = sh.r;
    const cells = [[1, 9, `Subtotal – ${names[oc]}`, { bold: true, fill: LBLUE, align: { horizontal: "right", vertical: "middle" } }]];
    for (let j = 0; j < 4; j++) { const L = String.fromCharCode(74 + j); cells.push([10 + j, `=SUM(${L}${ostart}:${L}${r - 1})`, { bold: true, fill: LBLUE, fmt: PESO }]); }
    cells.push([14, "", { fill: LBLUE }]);
    sh.row(cells, null, 20);
    subs.push(r);
  }
  const gcells = [[1, 9, "GRAND TOTAL", { bold: true, fill: GOLD, align: { horizontal: "right", vertical: "middle" } }]];
  for (let j = 0; j < 4; j++) { const L = String.fromCharCode(74 + j); gcells.push([10 + j, "=" + (subs.map((x) => L + x).join("+") || "0"), { bold: true, fill: GOLD, fmt: PESO }]); }
  gcells.push([14, "", { fill: GOLD }]);
  sh.row(gcells, null, 22);
  sh.blank();
  sh.row([[1, 14, D.text.fin_note, { italic: true, size: 9, border: false }]]);
  xPrint(ws, FOOT, true, `${fh0}:${fh0 + 2}`, 5);

  // ------------------------------------------------------------ AIP
  if (D.aip && D.aip.length) {
    ws = wb.addWorksheet((D.text.aip_label || "AIP").slice(0, 30));
    sh = new XSheet(ws, [5, 26, 30, 40, 9, 14, 12, 12, 14, 34]);
    titleBlock(sh, D.text.aip_title || "ANNUAL IMPLEMENTATION PLAN", 10);
    sh.row([[1, 10, `Budget allocation (MOOE): ₱${Number(D.aip_total.mooe).toLocaleString("en-PH", { minimumFractionDigits: 2 })}. ${D.text.aip_note || ""}`, { italic: true, size: 10, border: false }]]);
    const ar = sh.r;
    sh.row([[1, "No.", HDR], [2, "Program / Project", HDR], [3, "Output", HDR], [4, "Activity", HDR], [5, "Physical target", HDR],
      [6, "MOOE (₱)", HDR], [7, "SEF (₱)", HDR], [8, "Others (₱)", HDR], [9, "Total (₱)", HDR], [10, "Linked SIP project / DEDP outcome", HDR]]);
    const a0 = sh.r;
    D.aip.forEach((a, k) => {
      const r = sh.r;
      sh.row([[1, k + 1, { align: CWRAP }], [2, a.proj, { bold: true }], [3, a.output, { size: 10 }], [4, a.act, null], [5, a.phys, { align: CWRAP }],
        [6, a.mooe, { fmt: PESO }], [7, a.sef, { fmt: PESO }], [8, a.oth, { fmt: PESO }], [9, `=SUM(F${r}:H${r})`, { fmt: PESO, bold: true }], [10, a.link, { size: 10 }]]);
    });
    const a1 = sh.r - 1;
    sh.row([[1, 5, "TOTAL", { bold: true, fill: GOLD, align: { horizontal: "right", vertical: "middle" } }],
      ...["F", "G", "H", "I"].map((L, j) => [6 + j, `=SUM(${L}${a0}:${L}${a1})`, { bold: true, fill: GOLD, fmt: PESO }]), [10, "", { fill: GOLD }]], null, 22);
    xPrint(ws, FOOT, true, `${ar}:${ar}`);
  }

  // ------------------------------------------------------------ PPA directory
  ws = wb.addWorksheet("PPA Directory");
  sh = new XSheet(ws, [6, 26, 44, 26, 12, 24, 60, 30]);
  titleBlock(sh, "DIRECTORY OF PROGRAMS, PROJECTS AND ACTIVITIES (PPAs) AND ACRONYMS", 8);
  hr = sh.r;
  sh.row([[1, "No.", HDR], [2, "PPA", HDR], [3, "Meaning of Acronym", HDR], [4, "Status vs. SIP 2023–2028", HDR],
    [5, "Outcome", HDR], [6, "Lead Person", HDR], [7, "Description", HDR], [8, "Linked QBEDP Indicators", HDR]]);
  const linked = (code) => {
    const nos = [];
    for (const i of D.ind) if (i.strat.some((s) => s[2] === code || (s[3] || []).includes(code))) {
      const tag = `O${i.outcome < 6 ? i.outcome : "L"}-#${i.no}`;
      if (!nos.includes(tag)) nos.push(tag);
    }
    return nos.join(", ") || "—";
  };
  D.ppas.forEach((p, k) => sh.row([[1, k + 1, { align: CWRAP }], [2, p.name, { bold: true, color: NAVY }], [3, p.acr, null],
    [4, p.status, { fill: XACT[p.status.split(" ")[0]] || null }], [5, p.outcome || "—", { align: CWRAP }], [6, p.lead, null], [7, p.desc, null], [8, linked(p.code), { size: 9 }]]));
  xPrint(ws, FOOT, true, `${hr}:${hr}`);

  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  blob.wb = wb;   // for the Book 2 PDF
  return blob;
}

// =====================================================================================================
async function buildSwotXlsx(D, IMG) {
  const S = D.school, TH = D.theme, OUT = D.outcomes;
  const NAVY = TH.main, GOLD = TH.gold;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("SWOT Matrix");
  const sh = new XSheet(ws, [4, 78, 78]);
  sh.row([[1, 3, "", { border: false }]], 58);
  xImage(wb, ws, IMG.seal, "png", 2, 1, 70, 70);
  xImage(wb, ws, IMG.division, "jpg", 3, 1, 66, 66);
  for (const [t, o] of [["QBEDP, REDP AND DEDP ALIGNMENT WORKSHOP", { bold: true, size: 13 }], ["SWOT MATRIX", { bold: true, size: 14, color: NAVY }],
    [`${S.name}  •  School ID ${S.id}  •  ${S.address}`, { italic: true, size: 10 }]])
    sh.row([[1, 3, t, Object.assign(o, { align: CWRAP, border: false })]], 21);
  sh.blank();
  const HS = (t, fill) => [t, { bold: true, fill, color: "FFFFFF", align: CWRAP }];
  let cur = null;
  for (const g of xGroups(D.ind)) {
    if (!g.items.some((i) => i.swot)) continue;
    if (g.oc !== cur) { cur = g.oc; sh.row([[2, 3, OUT[g.oc], { bold: true, fill: GOLD, size: 12 }]], null, 22); sh.blank(6); }
    for (const it of g.items) {
      const sw = it.swot; if (!sw) continue;
      sh.row([[2, 3, `${g.no}. ${g.title}`, { bold: true, color: NAVY, border: false }]]);
      const lv = lbl(it);
      sh.row([[2, 3, (lv ? `(${lv})   •   ` : "") + sw.ppa, { italic: true, size: 10, border: false }]]);
      sh.row([[2, ...HS("Strengths", "548235")], [3, ...HS("Weaknesses", "C55A11")]]);
      sh.row([[2, sw.S, null], [3, sw.W, null]], null, 34);
      sh.row([[2, ...HS("Opportunities", "2E75B6")], [3, ...HS("Threats", "7030A0")]]);
      sh.row([[2, sw.O, null], [3, sw.T, null]], null, 34);
      sh.blank(10);
    }
  }
  sh.row([[2, 3, "ORGANIZATIONAL-LEVEL SWOT (Whole School)", { bold: true, fill: GOLD, size: 12 }]], null, 22);
  const lst = (xs) => xs.map((x, k) => `${k + 1}. ${x}`).join("\n");
  sh.row([[2, ...HS("Strengths", "548235")], [3, ...HS("Weaknesses", "C55A11")]]);
  sh.row([[2, lst(D.org.S), null], [3, lst(D.org.W), null]]);
  sh.row([[2, ...HS("Opportunities", "2E75B6")], [3, ...HS("Threats", "7030A0")]]);
  sh.row([[2, lst(D.org.O), null], [3, lst(D.org.T), null]]);
  sh.blank();
  sh.row([[2, 3, "Note: Strengths and Weaknesses are internal factors stated as facts; Opportunities and Threats are external factors written as IF–THEN statements.", { italic: true, size: 9, border: false }]]);
  sh.blank(20);
  sh.row([[2, "Prepared by:", { border: false, size: 10 }], [3, "Noted:", { border: false, size: 10 }]]);
  sh.blank(24);
  sh.row([[2, S.head, { bold: true, border: false }], [3, S.psds, { bold: true, border: false }]]);
  sh.row([[2, S.head_pos, { border: false, size: 10 }], [3, S.psds_pos, { border: false, size: 10 }]]);
  xPrint(ws, `${S.short} – SWOT Matrix`, false);
  return new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
