// Word file builder (browser). Port of the DEDP engine's build_docx.js.
// D = the data object built by app.js; IMG = { deped, region, division, seal, cover, photo, band } as Uint8Array.
async function buildDocx(D, IMG) {
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, PageOrientation,
  WidthType, ShadingType, BorderStyle, VerticalAlign, HeadingLevel, PageBreak, Header, Footer, PageNumber,
  TableLayoutType,
} = docx;
const FONT = "Bookman Old Style";
const TH = D.theme;
const NAVY = TH.main, GOLD = TH.gold, LGOLD = TH.lgold, LBLUE = TH.lblue, BRIGHTGOLD = TH.accent;
const LBL = (it) => it.nlevel || it.level;
const ACT = { Stop: "F8CBAD", Continue: "C6E0B4", Modify: "FFE699", New: "BDD7EE" };
const CW = 15398; // content width DXA (A4 landscape, 0.5in margins)
const PATHS = { "assets/deped_logo.png": "deped", "assets/region_seal_hi.png": "region", "assets/division_seal_hi.png": "division",
  "assets/school_seal_hi.png": "seal", "assets/cover_wide.jpg": "cover", "assets/photo_faculty.jpg": "photo", "assets/band.png": "band" };
const TYPES = { deped: "jpg", region: "jpg", division: "jpg", seal: "png", cover: "jpg", photo: "jpg", band: "png" };
const img = (p) => IMG[PATHS[p]];
const PPA = Object.fromEntries(D.ppas.map((p) => [p.code, p]));
const ppaFull = (c) => PPA[c] ? `${PPA[c].name} (${PPA[c].acr})` : "";

// ---------- primitives
function R(text, o = {}) {
  return new TextRun({ text: String(text ?? ""), font: FONT, size: o.size || 20, bold: o.bold, italics: o.italic, color: o.color, underline: o.underline ? {} : undefined });
}
// SWOT rule: "which led to" / "which resulted to" in bold and underlined
function swotP(text, o = {}) {
  const parts = String(text ?? "").split(/(which led to|which resulted to)/i);
  return P(parts.map((t, i) => R(t, Object.assign({}, o, i % 2 ? { bold: true, underline: true } : {}))), { after: 0 });
}
function P(text, o = {}) {
  const runs = Array.isArray(text) ? text : String(text ?? "").split("\n").flatMap((t, i, a) =>
    i < a.length - 1 ? [R(t, o), new TextRun({ break: 1 })] : [R(t, o)]);
  return new Paragraph({
    children: runs, alignment: o.align || AlignmentType.LEFT, heading: o.heading,
    spacing: { before: o.before ?? 0, after: o.after ?? 40, line: o.line }, keepNext: o.keepNext,
    pageBreakBefore: o.pageBreak, indent: o.indent,
  });
}
const thin = { style: BorderStyle.SINGLE, size: 4, color: "808080" };
const BORD = { top: thin, bottom: thin, left: thin, right: thin };
const NOB = { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } };

function C(content, w, o = {}) {
  const kids = Array.isArray(content) && content.length && content[0] instanceof Paragraph ? content
    : [P(content, { size: o.size || 16, bold: o.bold, italic: o.italic, color: o.color, align: o.align, after: 0 })];
  return new TableCell({
    children: kids, width: { size: w, type: WidthType.DXA }, columnSpan: o.span, rowSpan: o.rowSpan,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
    verticalAlign: o.v || VerticalAlign.TOP, borders: o.noBorder ? NOB : BORD,
    margins: o.tight ? { top: 30, bottom: 30, left: 25, right: 25 } : { top: 50, bottom: 50, left: 80, right: 80 },
  });
}
function T(widths, rows, o = {}) {
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths,
    rows, layout: TableLayoutType.FIXED, alignment: o.align });
}
const HR = (cells, o = {}) => new TableRow({ children: cells, tableHeader: o.header, cantSplit: o.cantSplit ?? true });
const H = (t, w, o = {}) => C(t, w, { bold: true, fill: o.fill || NAVY, color: "FFFFFF", align: AlignmentType.CENTER, v: VerticalAlign.CENTER, size: o.size || 16, span: o.span, rowSpan: o.rowSpan });
const sumw = (a) => a.reduce((x, y) => x + y, 0);

function heading(text, level = 1, pageBreak = false) {
  return new Paragraph({ heading: level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    children: [new TextRun({ text, font: FONT })], pageBreakBefore: pageBreak, keepNext: true });
}
function groups(items) {
  const out = [];
  for (const i of items) {
    const key = `${i.no}|${i.title}|${i.outcome}`;
    if (out.length && out[out.length - 1].key === key) out[out.length - 1].items.push(i);
    else out.push({ key, no: i.no, title: i.title, outcome: i.outcome, items: [i] });
  }
  return out;
}
const outcomeRow = (oc, w) => HR([C(D.outcomes[oc], w, { bold: true, fill: GOLD, size: 17, span: undefined })]);
function spanRow(text, widths, o = {}) {
  return HR([C(text, sumw(widths), { span: widths.length, bold: o.bold ?? true, fill: o.fill, italic: o.italic, size: o.size || 16 })]);
}

// ---------- cover
const S = D.school;
function logoRow(sz) {
  const mk = (p, w, h) => new ImageRun({ type: TYPES[PATHS[p]], data: img(p), transformation: { width: w, height: h } });
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [
    mk("assets/deped_logo.png", sz * 1.97, sz), new TextRun("     "),
    mk("assets/region_seal_hi.png", sz, sz), new TextRun("     "),
    mk("assets/division_seal_hi.png", sz, sz), new TextRun("     "),
    mk("assets/school_seal_hi.png", sz, sz)] });
}
const cover = [];
cover.push(new Paragraph({ children: [new ImageRun({ type: "png", data: img("assets/band.png"), transformation: { width: 1010, height: 30 } })], spacing: { after: 120 } }));
cover.push(logoRow(62));
cover.push(P("Republic of the Philippines", { align: AlignmentType.CENTER, size: 20, after: 0 }));
cover.push(P("DEPARTMENT OF EDUCATION", { align: AlignmentType.CENTER, size: 24, bold: true, after: 0 }));
cover.push(P(`${S.region}  •  ${S.division}  •  ${S.district}`, { align: AlignmentType.CENTER, size: 18, after: 160 }));
cover.push(T([CW], [HR([
  new TableCell({ width: { size: CW, type: WidthType.DXA }, borders: NOB, verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, color: "auto", fill: TH.cover }, margins: { top: 120, bottom: 100, left: 300, right: 300 },
    children: [
      P(S.name, { align: AlignmentType.CENTER, size: 36, bold: true, color: "FFFFFF", after: 40 }),
      P(`${[S.address, S.id ? "School ID " + S.id : "", S.cover_line].filter(Boolean).join("  •  ")}`, { align: AlignmentType.CENTER, size: 18, italic: true, color: TH.cover_text, after: 120 }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 20 }, children: [
        new TextRun({ text: "DEDP-ALIGNED SCHOOL IMPROVEMENT PLAN", font: FONT, size: 30, bold: true, color: BRIGHTGOLD })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [
        new TextRun({ text: "2026 – 2028", font: FONT, size: 52, bold: true, color: "FFFFFF" })] }),
      P("REDP Midterm Review  •  Phase 2, Basecamp 1", { align: AlignmentType.CENTER, size: 20, color: TH.cover_text, after: 0 }),
    ] }),
])]));
cover.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 },
  border: { top: { style: BorderStyle.SINGLE, size: 36, color: BRIGHTGOLD, space: 0 }, bottom: { style: BorderStyle.SINGLE, size: 36, color: BRIGHTGOLD, space: 0 } },
  children: [new ImageRun({ type: "jpg", data: img("assets/cover_wide.jpg"), transformation: { width: 540, height: 230 } })] }));
cover.push(P("", { after: 120 }));
cover.push(P(S.motto, { align: AlignmentType.CENTER, size: 30, italic: true, bold: true, color: NAVY, after: 40 }));
cover.push(P("Aligned with the Quality Basic Education Development Plan (QBEDP), the Regional Education Development Plan (REDP) and the Division Education Development Plan (DEDP)",
  { align: AlignmentType.CENTER, size: 16, italic: true, color: "595959" }));

// ---------- approval page
const appr = [];
appr.push(new Paragraph({ children: [new PageBreak()] }));
appr.push(P("SCHOOL PLANNING TEAM AND APPROVAL", { align: AlignmentType.CENTER, size: 28, bold: true, color: NAVY, after: 200 }));
if (D.team.length <= 16) {
  const tw = [5200, 6000, 4198];
  const teamRows = [HR([H("Name", tw[0]), H("Position / Sector Represented", tw[1]), H("Role in the SPT", tw[2])], { header: true })];
  D.team.forEach((m) => teamRows.push(HR([C(m[0], tw[0], { bold: true, size: 18 }), C(m[1], tw[1], { size: 18 }), C(m[2], tw[2], { size: 18 })])));
  appr.push(T(tw, teamRows));
} else {
  // large team: two side-by-side lists so the signatures stay on the same page
  const half = Math.ceil(D.team.length / 2), gap = 300, colW = Math.floor((CW - gap) / 2);
  const tw = [Math.floor(colW * 0.38), Math.floor(colW * 0.40), 0]; tw[2] = colW - tw[0] - tw[1];
  const mk = (rows) => T(tw, [HR([H("Name", tw[0], { size: 14 }), H("Position / Sector", tw[1], { size: 14 }), H("Role in the SPT", tw[2], { size: 14 })], { header: true }),
    ...rows.map((m) => HR([C(m[0], tw[0], { bold: true, size: 14, tight: true }), C(m[1], tw[1], { size: 14, tight: true }), C(m[2], tw[2], { size: 14, tight: true })]))]);
  const E0 = () => P("", { after: 0, size: 4 });
  appr.push(T([colW, gap, colW], [HR([C([E0(), mk(D.team.slice(0, half)), E0()], colW, { noBorder: true, tight: true }), C("", gap, { noBorder: true }),
    C([E0(), mk(D.team.slice(half)), E0()], colW, { noBorder: true, tight: true })], { cantSplit: false })]));
}
appr.push(P("", { after: 400 }));
const sw3 = [5132, 5133, 5133];
const sigCell = (lbl, name, pos, w) => C([P(lbl, { size: 18, after: 500 }), P(name, { bold: true, size: 20, align: AlignmentType.CENTER, after: 0 }),
  P(pos, { size: 18, align: AlignmentType.CENTER, after: 0 })], w, { noBorder: true });
appr.push(T(sw3, [HR([
  sigCell("Prepared by:", S.head, `${S.head_pos}, School Planning Team Chairperson`, sw3[0]),
  sigCell("Reviewed by:", S.psds, S.psds_pos, sw3[1]),
  sigCell("Approved:", S.sds, S.sds_pos, sw3[2]),
])]));
appr.push(P("", { after: 300 }));
appr.push(P("Date of approval: ____________________", { align: AlignmentType.CENTER, size: 18 }));

// ---------- TOC
const PARTS = [
  ["Part I", "School Profile", "School facts, enrolment trend and personnel"],
  ["Part II", "REDP Midterm Review – School Dashboard", "Baseline (2025), original vs. revised targets 2026–2028, Basecamps 2 and 3"],
  ["Part III", "Stock Taking of Existing PPAs", "Stop / Continue / Modify decisions on SIP 2023–2028 projects"],
  ["Part IV", "SWOT Analysis", "KPI-level SWOT and organizational SWOT matrix"],
  ["Part V", "Identification of Key and Immediate Challenges", "Systemic and operational challenges per indicator"],
  ["Part VI", "Strategic Directions and Interventions", "Direction, intervention and proposed PPA per challenge"],
  ["Part VII", D.text.toc_fin[0], D.text.toc_fin[1]],
  ["Part VIII", "Directory of PPAs and Acronyms", "Every project, the meaning of its acronym, status and lead person"],
];
const kw = [1800, 5600, CW - 7400];
const toc = [new Paragraph({ children: [new PageBreak()] }),
  P("CONTENTS", { align: AlignmentType.CENTER, size: 28, bold: true, color: NAVY, after: 200 }),
  T(kw, [HR([H("Part", kw[0], { size: 18 }), H("Title", kw[1], { size: 18 }), H("What it contains", kw[2], { size: 18 })]),
    ...PARTS.map((p, i) => HR([C(p[0], kw[0], { bold: true, size: 20, fill: i % 2 ? undefined : LBLUE }), C(p[1], kw[1], { bold: true, color: NAVY, size: 20, fill: i % 2 ? undefined : LBLUE }),
      C(p[2], kw[2], { size: 18, fill: i % 2 ? undefined : LBLUE })]))]),
  P("", { after: 300 }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "jpg", data: img("assets/photo_faculty.jpg"), transformation: { width: 340, height: 236 } })] }),
  P(D.text.photo_caption, { align: AlignmentType.CENTER, italic: true, size: 16, color: "595959" })];

// ---------- Part I school profile
const prof = [heading("PART I. SCHOOL PROFILE", 1, true)];
const fw = [5000, CW - 5000 - 5400, 5400];
prof.push(T([fw[0], fw[1] + fw[2]], [HR([H("Item", fw[0]), H("Details", fw[1] + fw[2])], { header: true }),
  ...D.facts.map((f) => HR([C(f[0], fw[0], { bold: true, fill: LBLUE, size: 18 }), C(f[1], fw[1] + fw[2], { size: 18 })]))]));
prof.push(P("", { after: 160 }));
const trw = [2600, 1800, 4200];
const trows = [HR([H("School Year", trw[0]), H("Enrolment", trw[1]), H("Source", trw[2])], { header: true }),
  ...D.trend.map((t) => HR([C(t[0], trw[0], { size: 15 }), C(t[1], trw[1], { size: 15, align: AlignmentType.CENTER, bold: t[2].includes("baseline") }),
    C(t[2], trw[2], { size: 14, fill: t[2].includes("baseline") ? LGOLD : undefined })]))];
const pw2 = [4600, 1400];
const perRows = [HR([H("Position", pw2[0]), H("Number", pw2[1])], { header: true }),
  ...D.personnel.map((p) => HR([C(p[0], pw2[0], { size: 18 }), C(p[1], pw2[1], { size: 18, align: AlignmentType.CENTER })]))];
const leftW = sumw(trw), gap = 600, rightW = CW - leftW - gap;
prof.push(T([leftW, gap, rightW], [HR([
  C([P("Enrolment – actual data and SIP 2023–2028 targets", { bold: true, color: NAVY, size: 20 }), T(trw, trows)], leftW, { noBorder: true }),
  C("", gap, { noBorder: true }),
  C([P("School Personnel", { bold: true, color: NAVY, size: 20 }), T(pw2, perRows)], rightW, { noBorder: true }),
], { cantSplit: false })]));

// ---------- Part II dashboard
const dash = [heading("PART II. REDP MIDTERM REVIEW – SCHOOL DASHBOARD", 1, true)];
// 23 columns
const dw0 = [460, 2700, 760];
const yearW = [440, 660, 440, 660, 880];
const dw = [...dw0, ...yearW, ...yearW, ...yearW, 1600, 440, 660, 440, 660];
const scale = CW / sumw(dw);
const DW = dw.map((x) => Math.floor(x * scale));
DW[1] += CW - sumw(DW);
const SZ = 13;
const dc = (t, i, o = {}) => C(t, DW[i], { size: SZ, tight: true, align: o.left ? AlignmentType.LEFT : AlignmentType.CENTER, ...o });
const dh = (t, i, o = {}) => H(t, o.span ? sumw(DW.slice(i, i + o.span)) : DW[i], { size: 12, ...o });
const drows = [];
drows.push(HR([dh("NO.", 0, { rowSpan: 4 }), dh("KPIs", 1, { rowSpan: 4 }), dh("Base-\nline\n(2025)", 2, { rowSpan: 4 }),
  dh("Phase 2 – Basecamp 1 (2026–2028)", 3, { span: 15 }), dh("Remarks", 18, { rowSpan: 4 }), dh("Basecamp 2", 19, { span: 2 }), dh("Basecamp 3", 21, { span: 2 })], { header: true }));
drows.push(HR([dh("2026", 3, { span: 5 }), dh("2027", 8, { span: 5 }), dh("2028", 13, { span: 5 }), dh("2029–2031", 19, { span: 2 }), dh("2032–2035", 21, { span: 2 })], { header: true }));
const r3 = [];
[3, 8, 13].forEach((c) => { r3.push(dh("Original", c, { span: 2 }), dh("Revised", c + 2, { span: 2 }), dh("Reason for revision", c + 4, { rowSpan: 2, size: 11 })); });
r3.push(dh("Targets", 19, { span: 2 }), dh("Targets", 21, { span: 2 }));
drows.push(HR(r3, { header: true }));
const r4 = [];
[3, 8, 13].forEach((c) => { r4.push(dh("No.", c), dh("Target", c + 1), dh("No.", c + 2), dh("Target", c + 3)); });
r4.push(dh("No.", 19), dh("Target", 20), dh("No.", 21), dh("Target", 22));
drows.push(HR(r4, { header: true }));
const valCells = (d) => {
  const cs = [dc(d.base[0] ? `${d.base[1]}\n(${d.base[0]})` : d.base[1], 2, { bold: true })];
  let col = 3;
  for (let k = 0; k < 3; k++) {
    const o = d.orig[k], r = d.rev[k], rev = o[0] !== r[0] || o[1] !== r[1];
    cs.push(dc(o[0], col), dc(o[1], col + 1), dc(r[0], col + 2, { fill: rev ? LGOLD : undefined }), dc(r[1], col + 3, { fill: rev ? LGOLD : undefined, bold: rev }),
      dc(d.why[k], col + 4, { left: true, size: 12 }));
    col += 5;
  }
  cs.push(dc(d.rem, 18, { left: true, size: 12 }), dc(d.bc2[0], 19), dc(d.bc2[1], 20), dc(d.bc3[0], 21), dc(d.bc3[1], 22));
  return cs;
};
let cur = null;
for (const g of groups(D.ind)) {
  if (g.outcome !== cur) { cur = g.outcome; drows.push(HR([C(D.outcomes[cur], CW, { span: 23, bold: true, fill: GOLD, size: 15 })])); }
  const no = g.no === "—" ? "" : g.no;
  if (g.items.length === 1 && !g.items[0].level) {
    drows.push(HR([dc(no, 0, { bold: true }), dc(g.title, 1, { left: true, bold: true }), ...valCells(g.items[0].dash)]));
  } else {
    drows.push(HR([dc(no, 0, { bold: true }), C(g.title, sumw(DW.slice(1)), { span: 22, bold: true, fill: LBLUE, size: SZ })]));
    for (const it of g.items) drows.push(HR([dc("", 0), dc("    " + (it.level || ""), 1, { left: true }), ...valCells(it.dash)]));
  }
}
dash.push(T(DW, drows));
dash.push(P(D.text.legend + " Figures in parentheses = number of teachers/learners/schools.", { italic: true, size: 14, before: 80 }));

// ---------- Part III stock taking
const st = [heading("PART III. STOCK TAKING OF EXISTING PPAs", 1, true),
  P("Each existing program, project and activity (PPA) in the SIP 2023–2028 was reviewed against the QBEDP indicators and classified as STOP, CONTINUE or MODIFY.", { size: 18, after: 120 })];
const sw = [2600, 5500, CW - 8100];
const srows = [HR([H("Action", sw[0]), H("Interventions / Attributed PAPs", sw[1]), H("Reason / Justification / Modification", sw[2])], { header: true })];
cur = null;
for (const g of groups(D.ind)) {
  if (!g.items.some((i) => i.stock.length)) continue;
  if (g.outcome !== cur) { cur = g.outcome; srows.push(spanRow(D.outcomes[cur], sw, { fill: GOLD, size: 17 })); }
  srows.push(spanRow(`${g.outcome < 6 ? "QBEDP Indicator #" : ""}${g.no}. ${g.title}`, sw, { fill: LGOLD }));
  for (const it of g.items) {
    if (!it.stock.length) continue;
    if (LBL(it)) srows.push(spanRow(LBL(it), sw, { fill: LBLUE, italic: true }));
    for (const act of ["Stop", "Continue", "Modify"]) {
      const ents = it.stock.filter((e) => e[0] === act);
      if (!ents.length) { srows.push(HR([C(act, sw[0], { bold: true, fill: ACT[act], size: 16 }), C("None", sw[1], { italic: true, color: "7F7F7F", size: 16 }), C("—", sw[2], { color: "7F7F7F", size: 16 })])); continue; }
      ents.forEach((e, k) => {
        const cells = [];
        if (k === 0) cells.push(C(act, sw[0], { bold: true, fill: ACT[act], size: 16, rowSpan: ents.length }));
        cells.push(C(`${k + 1}. ${e[1]}`, sw[1], { size: 16 }), C(e[2], sw[2], { size: 16 }));
        srows.push(HR(cells));
      });
    }
  }
}
if (!D.ind.some((i) => i.outcome === 5 && i.stock.length) && D.text.als_note) {
  srows.push(spanRow(D.outcomes[5], sw, { fill: GOLD, size: 17 }));
  srows.push(spanRow(D.text.als_note, sw, { bold: false, italic: true }));
}
st.push(T(sw, srows));

// ---------- Part IV SWOT
const swp = [heading("PART IV. SWOT ANALYSIS", 1, true)];
const ww = [2700, 2500, 2550, 2550, 2549, 2549];
const wrows = [HR([H("Pillar / Outcome / KPI", ww[0]), H("Existing Strategies / Attributed Interventions", ww[1]), H("Strengths", ww[2], { fill: "548235" }),
  H("Weaknesses", ww[3], { fill: "C55A11" }), H("Opportunities", ww[4], { fill: "2E75B6" }), H("Threats", ww[5], { fill: "7030A0" })], { header: true })];
cur = null;
for (const g of groups(D.ind)) {
  if (!g.items.some((i) => i.swot)) continue;
  if (g.outcome !== cur) { cur = g.outcome; wrows.push(spanRow(D.outcomes[cur], ww, { fill: GOLD, size: 17 })); }
  const multi = g.items.length > 1 || g.items[0].level;
  if (multi) wrows.push(spanRow(`${g.no}. ${g.title}`, ww, { fill: LGOLD }));
  for (const it of g.items) {
    if (!it.swot) continue;
    const s = it.swot;
    wrows.push(HR([C(multi ? LBL(it) : `${g.no}. ${g.title}`, ww[0], { bold: true, size: 15 }), C(s.ppa, ww[1], { italic: true, size: 15 }),
      C([swotP(s.S, { size: 15 })], ww[2]), C([swotP(s.W, { size: 15 })], ww[3]), C(s.O, ww[4], { size: 15 }), C(s.T, ww[5], { size: 15 })]));
  }
}
swp.push(T(ww, wrows));
swp.push(heading("Organizational-Level SWOT Matrix", 2, true));
const half = CW / 2;
const lst = (xs, w, fill) => C(xs.map((x, i) => { const q = swotP(`${i + 1}. ${x}`, { size: 18 }); return q; }), w, {});
swp.push(T([half, half], [
  HR([H("STRENGTHS (internal)", half, { fill: "548235", size: 20 }), H("WEAKNESSES (internal)", half, { fill: "C55A11", size: 20 })]),
  HR([lst(D.org.S, half), lst(D.org.W, half)], { cantSplit: false }),
  HR([H("OPPORTUNITIES (external)", half, { fill: "2E75B6", size: 20 }), H("THREATS (external)", half, { fill: "7030A0", size: 20 })]),
  HR([lst(D.org.O, half), lst(D.org.T, half)], { cantSplit: false }),
]));

// ---------- Part V challenges
const ch = [heading("PART V. IDENTIFICATION OF KEY AND IMMEDIATE CHALLENGES", 1, true)];
const cw2 = [5200, CW - 5200];
const crows = [HR([H("Key Major Challenges (Strategic / Systemic Level)\nWHY is the outcome not achieved?", cw2[0]), H("Immediate Challenges (Operational Level)\nSpecific, short-term issues", cw2[1])], { header: true })];
cur = null;
for (const g of groups(D.ind)) {
  if (!g.items.some((i) => i.chal)) continue;
  if (g.outcome !== cur) { cur = g.outcome; crows.push(spanRow(D.outcomes[cur], cw2, { fill: GOLD, size: 17 })); }
  crows.push(spanRow(`${g.no}. ${g.title}`, cw2, { fill: LGOLD }));
  for (const it of g.items) {
    if (!it.chal) continue;
    if (LBL(it) && g.items.length > 1) crows.push(spanRow(LBL(it), cw2, { fill: LBLUE, italic: true }));
    crows.push(HR([C(it.chal.key, cw2[0], { bold: true, size: 16 }), C(it.chal.imm.map((x, k) => P(`${k + 1}. ${x}`, { size: 16, after: 30 })), cw2[1])]));
  }
}
ch.push(T(cw2, crows));

// ---------- Part VI strategic interventions
const si = [heading("PART VI. STRATEGIC DIRECTIONS AND INTERVENTIONS", 1, true)];
const iw = [2700, 3300, 2900, 3800, CW - 12700];
const irows = [HR([H("Key Major Challenges", iw[0]), H("Immediate Challenges", iw[1]), H("Strategic Direction", iw[2]), H("Strategic Intervention", iw[3]), H("Proposed PPA", iw[4])], { header: true })];
cur = null;
for (const g of groups(D.ind)) {
  if (!g.items.some((i) => i.chal)) continue;
  if (g.outcome !== cur) { cur = g.outcome; irows.push(spanRow(D.outcomes[cur], iw, { fill: GOLD, size: 17 })); }
  irows.push(spanRow(`${g.no}. ${g.title}`, iw, { fill: LGOLD }));
  for (const it of g.items) {
    if (!it.chal) continue;
    if (LBL(it) && g.items.length > 1) irows.push(spanRow(LBL(it), iw, { fill: LBLUE, italic: true }));
    it.chal.imm.forEach((im, k) => {
      const s = it.strat[k];
      const cells = [];
      if (k === 0) cells.push(C(it.chal.key, iw[0], { bold: true, size: 15, rowSpan: it.chal.imm.length }));
      cells.push(C(`${k + 1}. ${im}`, iw[1], { size: 15 }), C(s[0], iw[2], { size: 15 }), C(s[1], iw[3], { size: 15 }),
        C([s[2], ...(s[3] || [])].map(ppaFull).filter(Boolean).join("; "), iw[4], { size: 15, bold: true, color: NAVY }));
      irows.push(HR(cells));
    });
  }
}
si.push(T(iw, irows));

// ---------- Part VII financial plan
const fp = [heading("PART VII. FINANCIAL PLAN (PHYSICAL AND FINANCIAL TARGETS)", 1, true)];
const fwd = [2150, 2100, 2100, 1600, 520, 520, 520, 520, 1000, 1000, 1000, 1000, 0];
fwd[12] = CW - sumw(fwd.slice(0, 12));
const peso = (n) => (n ? n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-");
const frows = [
  HR([H("Strategy, Objectives and PPAs", fwd[0], { rowSpan: 3 }), H("QBEDP Indicator", fwd[1], { rowSpan: 3 }), H("Expected End Output/s", fwd[2], { rowSpan: 3 }),
    H("Performance Indicator", fwd[3], { rowSpan: 3 }), H("Annual Physical Targets", sumw(fwd.slice(4, 8)), { span: 4 }),
    H("Annual Financial Targets (₱)", sumw(fwd.slice(8, 12)), { span: 4 }), H("Source of Fund", fwd[12], { rowSpan: 3 })], { header: true }),
  HR([H("2025 Prog.", fwd[4], { rowSpan: 2, size: 13 }), H("Basecamp 1", sumw(fwd.slice(5, 8)), { span: 3, size: 13 }),
    H("2025 Prog.", fwd[8], { rowSpan: 2, size: 13 }), H("Basecamp 1", sumw(fwd.slice(9, 12)), { span: 3, size: 13 })], { header: true }),
  HR([H("2026", fwd[5], { size: 13 }), H("2027", fwd[6], { size: 13 }), H("2028", fwd[7], { size: 13 }),
    H("2026", fwd[9], { size: 13 }), H("2027", fwd[10], { size: 13 }), H("2028", fwd[11], { size: 13 })], { header: true }),
];
const oNames = { 1: "Outcome 1: High-Performing Teachers", 2: "Outcome 2: Learners' Physical and Mental Wellbeing Protected", 3: "Outcome 3: Efficient and Supportive Governance", 4: "Outcome 4: Improved Education Quality", 5: "Outcome 5: Empowered Graduates" };
const grand = [0, 0, 0, 0];
for (const oc of [1, 2, 4, 5, 3].filter((o) => D.fin.some((x) => x[0] === o))) {
  frows.push(spanRow(oNames[oc], fwd, { fill: GOLD, size: 17 }));
  const sub = [0, 0, 0, 0];
  for (const [_, ind, code, label, obj, origin, outs, src] of D.fin.filter((x) => x[0] === oc)) {
    const name = label && code ? (PPA[code].name === label ? ppaFull(code) : `${label} (under ${ppaFull(code)})`) : (label || ppaFull(code));
    const tag = D.text.tags[origin];
    outs.forEach(([outp, pi, ph, fi], k) => {
      const cells = [];
      const fill = origin !== "NEW" ? LGOLD : undefined;
      if (k === 0) cells.push(C([P(name, { bold: true, size: 14, after: 30 }), P(`Objective: ${obj}`, { size: 14, italic: true, after: 30 }),
          P(tag, { size: 13, bold: true, color: origin !== "NEW" ? "7F6000" : "2E75B6" })], fwd[0], { rowSpan: outs.length, fill }),
        C(ind, fwd[1], { size: 14, rowSpan: outs.length }));
      cells.push(C(outp, fwd[2], { size: 14 }), C(pi, fwd[3], { size: 14 }));
      ph.forEach((v, j) => cells.push(C(v === null ? "NDA" : v, fwd[4 + j], { size: 14, align: AlignmentType.CENTER })));
      fi.forEach((v, j) => { sub[j] += v || 0; cells.push(C(v === null ? "NDA" : peso(v), fwd[8 + j], { size: 14, align: AlignmentType.RIGHT })); });
      if (k === 0) cells.push(C(src, fwd[12], { size: 13, rowSpan: outs.length }));
      frows.push(HR(cells));
    });
  }
  sub.forEach((v, j) => (grand[j] += v));
  frows.push(HR([C(`Subtotal – ${oNames[oc]}`, sumw(fwd.slice(0, 8)), { span: 8, bold: true, fill: LBLUE, size: 15, align: AlignmentType.RIGHT }),
    ...sub.map((v, j) => C(peso(v), fwd[8 + j], { bold: true, fill: LBLUE, size: 14, align: AlignmentType.RIGHT })), C("", fwd[12], { fill: LBLUE })]));
}
frows.push(HR([C("GRAND TOTAL", sumw(fwd.slice(0, 8)), { span: 8, bold: true, fill: GOLD, size: 17, align: AlignmentType.RIGHT }),
  ...grand.map((v, j) => C(peso(v), fwd[8 + j], { bold: true, fill: GOLD, size: 14, align: AlignmentType.RIGHT })), C("", fwd[12], { fill: GOLD })]));
fp.push(T(fwd, frows));
fp.push(P(D.text.fin_note, { italic: true, size: 14, before: 80 }));

if (D.aip && D.aip.length) {
// ---------- Part VII-B AIP 2027
const AIPD = D.aip;
fp.push(heading(`Part VII-B. ${D.text.aip_label} and its Link to the SIP/DEDP`, 2, true));
fp.push(P(`Budget allocation (MOOE): ₱${D.aip_total.mooe.toLocaleString("en-PH", { minimumFractionDigits: 2 })}. ${D.text.aip_note}`, { size: 16, italic: true, after: 80 }));
const aw = [450, 2000, 2400, 2900, 650, 1050, 850, 850, 1050, 0];
aw[9] = CW - sumw(aw.slice(0, 9));
const arows = [HR([H("No.", aw[0]), H("Program / Project", aw[1]), H("Output", aw[2]), H("Activity", aw[3]), H("Phys.", aw[4]),
  H("MOOE (₱)", aw[5]), H("SEF (₱)", aw[6]), H("Others (₱)", aw[7]), H("Total (₱)", aw[8]), H("Linked SIP project / DEDP outcome", aw[9])], { header: true })];
AIPD.forEach((a, k) => arows.push(HR([C(k + 1, aw[0], { size: 14, align: AlignmentType.CENTER }), C(a.proj, aw[1], { size: 14, bold: true }),
  C(a.output, aw[2], { size: 13 }), C(a.act, aw[3], { size: 14 }), C(a.phys, aw[4], { size: 14, align: AlignmentType.CENTER }),
  ...["mooe", "sef", "oth", "tot"].map((f, j) => C(peso(a[f]), aw[5 + j], { size: 14, align: AlignmentType.RIGHT, bold: f === "tot" })),
  C(a.link, aw[9], { size: 13 })])));
arows.push(HR([C("TOTAL", sumw(aw.slice(0, 5)), { span: 5, bold: true, fill: GOLD, size: 16, align: AlignmentType.RIGHT }),
  ...["mooe", "sef", "oth", "tot"].map((f, j) => C(peso(D.aip_total[f]), aw[5 + j], { bold: true, fill: GOLD, size: 14, align: AlignmentType.RIGHT })),
  C("", aw[9], { fill: GOLD })]));
fp.push(T(aw, arows));
}

// ---------- Part VIII PPA directory
const pd = [heading("PART VIII. DIRECTORY OF PPAs AND ACRONYMS", 1, true),
  P(D.text.acr_note, { size: 18, after: 120 })];
const pw = [2300, 3600, 2500, 1700, 0];
pw[4] = CW - sumw(pw.slice(0, 4));
const prows = [HR([H("PPA", pw[0]), H("Meaning of Acronym", pw[1]), H("Status vs. SIP 2023–2028", pw[2]), H("Lead Person", pw[3]), H("Description", pw[4])], { header: true })];
for (const p of D.ppas) {
  const k = p.status.split(" ")[0];
  prows.push(HR([C(p.name, pw[0], { bold: true, color: NAVY, size: 16 }), C(p.acr, pw[1], { size: 16 }), C(p.status, pw[2], { size: 15, fill: ACT[k] }),
    C(p.lead, pw[3], { size: 15 }), C(p.desc, pw[4], { size: 15 })]));
}
pd.push(T(pw, prows));
pd.push(P("", { after: 400 }));
pd.push(T(sw3, [HR([
  sigCell("Prepared by:", S.head, `${S.head_pos}`, sw3[0]),
  sigCell("Reviewed by:", S.psds, S.psds_pos, sw3[1]),
  sigCell("Approved:", S.sds, S.sds_pos, sw3[2]),
])]));

// ---------- header / footer
const smallLogo = (p, w, h, t) => new ImageRun({ type: t || TYPES[PATHS[p]], data: img(p), transformation: { width: w, height: h } });
const header = new Header({ children: [
  new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0 }, children: [
    smallLogo("assets/school_seal_hi.png", 28, 28), new TextRun({ text: "   " + S.name, font: FONT, size: 16, bold: true, color: NAVY }),
    new TextRun({ text: `   |   DEDP-Aligned School Improvement Plan 2026–2028`, font: FONT, size: 14, color: "595959" })] }),
  new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BRIGHTGOLD, space: 1 } }, spacing: { after: 60 }, children: [] }),
] });
const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
  new TextRun({ text: `${S.address}  •  School ID ${S.id}  •  Page `, font: FONT, size: 14, color: "595959" }),
  new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 14, color: "595959" }),
  new TextRun({ text: " of ", font: FONT, size: 14, color: "595959" }),
  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 14, color: "595959" })] })] });

const page = { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 720, bottom: 720, left: 720, right: 720, header: 300, footer: 300 } };
const doc = new Document({
  creator: S.head, title: `${S.name} – DEDP-Aligned SIP 2026–2028`,
  styles: {
    default: { document: { run: { font: FONT, size: 20 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: NAVY }, paragraph: { spacing: { before: 120, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: NAVY }, paragraph: { spacing: { before: 120, after: 120 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  sections: [
    { properties: { page, titlePage: true }, children: [...cover, ...appr, ...toc] },
    { properties: { page }, headers: { default: header }, footers: { default: footer },
      children: [...prof, ...dash, ...st, ...swp, ...ch, ...si, ...fp, ...pd] },
  ],
});
return Packer.toBlob(doc);
}
