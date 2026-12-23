// SIP Book 3 (Division format): A4, Bookman Old Style 11, soft-bound.
// Sequence: Cover (front, back, cover story) • Acknowledgement • Table of Contents • I. DepEd VMV • II. Executive Summary
// • III. School's Current Situation • IV. Improvement Plan (KPIs; Strategic Directions, Strategies, Key Interventions)
// • V. Financial Plan • VI. SMEA • VII. Risk Management Plan • Appendices (SWOT, Cross SWOT, Certificate of Validation, Planning Team)
// Built from the same data as Book 2 (D = toD(), IMG = collectImages()).
async function buildBook3(D, IMG, opts = {}) {
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, PageOrientation,
  WidthType, ShadingType, BorderStyle, VerticalAlign, HeadingLevel, PageBreak, Header, Footer, PageNumber,
  TableLayoutType, TableOfContents, TextDirection, HeightRule, LevelFormat,
} = docx;
const FONT = "Bookman Old Style", BODY = 22;               // 11 pt
const S = D.school, TH = D.theme;
const OUT_ = !!D.outside, DIVN = OUT_ ? S.division : "Schools Division of Aklan";   // outside Aklan: the school's own division, or a blank line
const SDO = "1F3864", SDO2 = "2E75B6", GOLD = "FFC000", LGOLD = "FFF2CC", LBLUE = "DEEAF6", GREY = "595959";   // SDO Aklan colors
const YEARS = opts.years || "2026–2028";
const short = S.short || S.name;
const est = [];                                             // figures the app estimated (shown in the app, not in the document)
const seed = (k) => { let h = 2166136261; for (const c of String((S.id || S.name) + "|" + k)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const PPA = Object.fromEntries(D.ppas.map((p) => [p.code, p]));
const ppaFull = (c) => (PPA[c] ? `${PPA[c].name}${PPA[c].acr ? " (" + PPA[c].acr + ")" : ""}` : "");
const num = (x) => { const v = parseFloat(String(x ?? "").replace(/[^0-9.\-]/g, "")); return isNaN(v) ? null : v; };
const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("en-PH"));

// ---------- primitives
const R = (t, o = {}) => new TextRun({ text: String(t ?? ""), font: FONT, size: o.size || BODY, bold: o.bold, italics: o.italic, color: o.color, underline: o.underline ? {} : undefined });
function P(text, o = {}) {
  const runs = Array.isArray(text) ? text : String(text ?? "").split("\n").flatMap((t, i, a) => (i < a.length - 1 ? [R(t, o), new TextRun({ break: 1 })] : [R(t, o)]));
  return new Paragraph({ children: runs, alignment: o.align ?? AlignmentType.JUSTIFIED, spacing: { before: o.before ?? 0, after: o.after ?? 120, line: o.line ?? ((o.size || BODY) > 24 ? undefined : 276) },
    keepNext: o.keepNext, pageBreakBefore: o.pageBreak, indent: o.indent, heading: o.heading, numbering: o.bullet ? { reference: "bul", level: 0 } : o.numbered ? { reference: o.numbered, level: 0 } : undefined });
}
const B = (t, o = {}) => P(t, { ...o, bullet: true, after: o.after ?? 60 });
const swotRuns = (text, o = {}) => String(text ?? "").split(/(which led to|which resulted to)/i).map((t, i) => R(t, { ...o, ...(i % 2 ? { bold: true, underline: true } : {}) }));
const thin = { style: BorderStyle.SINGLE, size: 4, color: "8C8C8C" }, BORD = { top: thin, bottom: thin, left: thin, right: thin };
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, NOB = { top: none, bottom: none, left: none, right: none };
function C(content, w, o = {}) {
  const kids = Array.isArray(content) && content.length && content[0] instanceof Paragraph ? content
    : [P(content, { size: o.size || 18, bold: o.bold, italic: o.italic, color: o.color, align: o.align ?? AlignmentType.LEFT, after: 0, line: 240, keepNext: o.keepNext })];
  return new TableCell({ children: kids, width: { size: w, type: WidthType.DXA }, columnSpan: o.span, rowSpan: o.rowSpan,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined, verticalAlign: o.v || VerticalAlign.TOP,
    borders: o.noBorder ? NOB : BORD, textDirection: o.dir, margins: o.pad || { top: 50, bottom: 50, left: 80, right: 80 } });
}
const T = (widths, rows, o = {}) => new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows, layout: TableLayoutType.FIXED, alignment: o.align });
const HR = (cells, o = {}) => new TableRow({ children: cells, tableHeader: o.header, cantSplit: o.cantSplit ?? true, height: o.h ? { value: o.h, rule: o.rule || HeightRule.ATLEAST } : undefined });
const H = (t, w, o = {}) => C(t, w, { bold: true, fill: o.fill || SDO, color: "FFFFFF", align: AlignmentType.CENTER, v: VerticalAlign.CENTER, size: o.size || 17, span: o.span, rowSpan: o.rowSpan });
const sumw = (a) => a.reduce((x, y) => x + y, 0);
const span = (t, ws, o = {}) => HR([C(t, sumw(ws), { span: ws.length, bold: o.bold ?? true, fill: o.fill || LGOLD, size: o.size || 17, italic: o.italic, keepNext: true })]);
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })], keepNext: true });
const H2 = (t, pb) => new Paragraph({ pageBreakBefore: !!pb, heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT })], keepNext: true });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, font: FONT })], keepNext: true });
const image = (k, w, h) => new ImageRun({ type: { deped: "jpg", region: "jpg", division: "jpg", seal: "png", cover: "jpg", photo: "jpg", band: "png" }[k], data: IMG[k], transformation: { width: w, height: h } });
const brk = () => new Paragraph({ children: [new PageBreak()] });

// page geometry
const A4 = { width: 11906, height: 16838 };
const portrait = { size: { ...A4, orientation: PageOrientation.PORTRAIT }, margin: { top: 1700, bottom: 1500, left: 1300, right: 1100, header: 300, footer: 250, gutter: 0 } };
const landscape = { size: { ...A4, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1500, bottom: 1300, left: 900, right: 900, header: 300, footer: 250 } };
const CWP = A4.width - 1300 - 1100, CWL = A4.height - 1800;

// ---------- data helpers
const OC = { 1: "High-Performing Teachers", 2: "Learners' Physical and Mental Well-being Protected", 3: "Efficient and Supportive Governance Structure", 4: "High Quality of Education", 5: "Empowered and Employable Filipinos" };
const live = D.ind.filter((i) => i.dash && i.dash.src !== "NA");
const byOc = (o) => live.filter((i) => i.outcome === o);
const val = (pair) => (pair ? (pair[0] ? `${pair[1]} (${pair[0]})` : pair[1]) : "");
const baseOf = (id) => { const it = D.ind.find((i) => i.id === id); return it && it.dash ? it.dash.base[1] : ""; };
const tgt28 = (it) => val(it.dash.rev[2]);
const label = (it) => `${it.title}${it.level ? " – " + it.level : ""}`;
const groupsOf = (items) => { const out = []; for (const i of items) { const k = `${i.no}|${i.title}|${i.outcome}`; if (out.length && out[out.length - 1].k === k) out[out.length - 1].items.push(i); else out.push({ k, no: i.no, title: i.title, outcome: i.outcome, items: [i] }); } return out; };
const enrolNow = (() => { const t = D.trend.filter((r) => num(r[1])); const yr = (x) => +(String(x[0]).match(/20\d\d/) || [0])[0]; const r = t.filter((x) => !/target/i.test(x[2] || "")).sort((a, b) => yr(b) - yr(a))[0] || t.find((x) => /2025/.test(x[0])); return r && num(r[1]) >= 20 ? { n: num(r[1]), sy: /\d{4}\D+\d{4}/.test(r[0]) ? String(r[0]).replace(/^SY\s*/i, "") : "2025–2026" } : null; })();
const teachers = num(S.teachers) || (D.personnel.find((p) => /teacher/i.test(p[0])) ? num(D.personnel.filter((p) => /teacher/i.test(p[0])).reduce((a, p) => a + (num(p[1]) || 0), 0)) : null);
const T_ = teachers, L_ = enrolNow ? enrolNow.n : null;   // from the Book 2 profile only; never estimated
const levels = S.levels_text || (D.facts.find((f) => /level|offer|curricul/i.test(f[0])) || [])[1] || (state.levels === "K6" ? "Kindergarten to Grade 6" : state.levels === "K10" ? "Kindergarten to Grade 10" : state.levels === "SEC" ? "Junior and Senior High School" : "Kindergarten to Grade 12");
const SOT = !OUT_ && typeof soTable === "function" ? soTable(D, new Set(D.fin.map((e) => e[2]).filter(Boolean)).size) : null;   // SDO Aklan: the Division's strategic objectives and targets
const fact = (re) => (D.facts.find((f) => re.test(f[0])) || [])[1] || "";
const pct = (x) => (x == null ? "" : Math.round(x) + "%");

// ================================================================ COVER
const coverTbl = (() => {
  const W = A4.width - 720, band = 2160, right = W - band;   // 1.5-inch band in the SDO color
  const left1 = C([P("", { after: 300 }), new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [image("division", 96, 96)] }),
    ...(opts.hasSeal ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [image("seal", 96, 96)] })] : [])], band, { fill: SDO2, noBorder: true, v: VerticalAlign.TOP });
  const left2 = C([new Paragraph({ alignment: AlignmentType.LEFT, children: [new TextRun({ text: S.name.toUpperCase(), font: FONT, size: S.name.length > 30 ? 52 : 64, bold: true, color: "FFFFFF" })] })],
    band, { fill: SDO2, noBorder: true, dir: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT, v: VerticalAlign.CENTER });
  const title = (w) => new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0 }, indent: { left: 500 }, children: [new TextRun({ text: w[0], font: FONT, size: 68, bold: true, color: SDO }), new TextRun({ text: w.slice(1), font: FONT, size: 60, color: SDO })] });
  const rightCell = C([
    P("", { after: 500 }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, border: { top: { style: BorderStyle.SINGLE, size: 24, color: GOLD, space: 1 }, bottom: { style: BorderStyle.SINGLE, size: 24, color: GOLD, space: 1 } },
      children: [image("cover", 560, 330)] }),
    P(S.motto ? `“${S.motto}”` : "", { align: AlignmentType.CENTER, italic: true, size: 26, color: SDO, after: 900 }),
    new Paragraph({ alignment: AlignmentType.LEFT, indent: { left: 500 }, spacing: { after: 120 }, children: [new TextRun({ text: YEARS, font: FONT, size: 40, bold: true, italics: true, color: "000000" })] }),
    title("School"), title("Improvement"), title("Plan"),
    P("", { after: 300 }),
    P([S.address, S.id ? "School ID " + S.id : ""].filter(Boolean).join("  •  "), { align: AlignmentType.LEFT, indent: { left: 500 }, size: 18, color: GREY, after: 0 }),
    P(`${S.district || ""}${S.district ? "  •  " : ""}${DIVN}`, { align: AlignmentType.LEFT, indent: { left: 500 }, size: 18, color: GREY }),
  ], right, { noBorder: true, rowSpan: 2 });
  return T([band, right], [HR([left1, rightCell], { h: 3800, rule: HeightRule.EXACT }), HR([left2], { h: 12000, rule: HeightRule.EXACT })]);
})();
const coverBack = [
  P("", { after: 2600 }),
  P(S.motto ? `“${S.motto}”` : `${short}: where every learner is a champion`, { align: AlignmentType.CENTER, italic: true, bold: true, size: 44, color: SDO, after: 600 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [image("photo", 420, 290)] }),
  P(S.name, { align: AlignmentType.CENTER, bold: true, size: 24, color: SDO, after: 0 }),
  P(S.address || "", { align: AlignmentType.CENTER, size: 20, color: GREY, after: 1600 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [image("region", 150, 150)] }),
  P(`Department of Education • ${OUT_ ? S.region : "Region VI – Western Visayas"}`, { align: AlignmentType.CENTER, size: 18, color: GREY, after: 0 }),
];
const coverStory = [
  P("ABOUT THE COVER", { align: AlignmentType.CENTER, bold: true, size: 28, color: SDO, after: 300 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [image("cover", 520, 306)] }),
  P(`The cover shows the learners and the learning environment of ${S.name}. It reflects what this plan is about: the situation of every learner, the needs of disadvantaged learners, a safe and child-friendly learning environment, and the learning recovery that the school continues to pursue from ${YEARS}.`),
  P(`The band in the official color of the ${DIVN} stands for the school's place in one Division working toward the same goals. The ${short} seal and the Division seal together express the shared responsibility of the school, the community and the Division for the learners.`),
  S.motto ? P(`The school's battle cry, “${S.motto},” guides the programs, projects and activities in this plan.`) : P(""),
];

// ================================================================ ACKNOWLEDGEMENT + TOC
const ack = [
  P("ACKNOWLEDGEMENT", { align: AlignmentType.CENTER, bold: true, size: 28, color: SDO, after: 360 }),
  P(`This School Improvement Plan of ${S.name} is the product of the commitment and collaboration of many people who share one desire: to give every learner of the school a better chance to learn, grow and succeed.`),
  P(`The School Planning Team is grateful to ${S.sds || "the Schools Division Superintendent"}${S.sds_pos ? ", " + S.sds_pos : ", Schools Division Superintendent"}, for the leadership and direction of the ${DIVN}; to ${OUT_ ? `${S.asds}, ${S.asds_pos}` : "Luz U. Banson, EdD, CESO VI, Assistant Schools Division Superintendent"}; and to ${OUT_ ? `${S.planning}, ${S.planning_pos}` : "Dr. Mikko Jan D. Lopez, Senior Education Program Specialist for Planning and Research"}, for the guidance and technical assistance in the preparation of this plan.`),
  P(`Our sincere thanks go to ${S.psds ? S.psds + (S.psds_pos ? ", " + S.psds_pos : "") : "our Public Schools District Supervisor"}${S.district ? ", " + S.district : ""}, for the support and the technical assistance given throughout the planning process.`),
  P(`We thank the teachers and non-teaching personnel of ${short} for their time, data and ideas; the officers and members of the School Governing Council and the Parent-Teacher Association; the barangay officials and the local government unit; and our partners and stakeholders who continue to support the school's programs.`),
  P("Above all, we thank the learners and their families, who remain the reason and the inspiration of this plan, and the Almighty God for the wisdom and strength to complete it."),
  P("", { after: 360 }),
  P("THE SCHOOL PLANNING TEAM", { align: AlignmentType.RIGHT, bold: true, size: BODY, after: 0 }),
  P(`${S.head || ""}${S.head ? ", " : ""}${S.head_pos || "School Head"}`, { align: AlignmentType.RIGHT, size: 20, italic: true }),
];
const toc = [
  P("TABLE OF CONTENTS", { align: AlignmentType.CENTER, bold: true, size: 28, color: SDO, after: 240 }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
  P("(If the page numbers do not appear, right-click here and choose Update Field.)", { size: 16, italic: true, color: GREY, before: 120 }),
];

// ================================================================ I. VMV
const vmv = [
  H1("I. DepEd Vision, Mission and Core Values"),
  H3("The DepEd Vision"),
  P("We dream of Filipinos who passionately love their country and whose values and competencies enable them to realize their full potential and contribute meaningfully to building the nation.", { italic: true, after: 60 }),
  P("As a learner-centered public institution, the Department of Education continuously improves itself to better serve its stakeholders.", { italic: true }),
  H3("The DepEd Mission"),
  P("To protect and promote the right of every Filipino to quality, equitable, culture-based, and complete basic education where:", { italic: true, after: 60 }),
  B("Students learn in a child-friendly, gender-sensitive, safe, and motivating environment.", { italic: true }),
  B("Teachers facilitate learning and constantly nurture every learner.", { italic: true }),
  B("Administrators and staff, as stewards of the institution, ensure an enabling and supportive environment for effective learning to happen.", { italic: true }),
  B("Family, community, and other stakeholders are actively engaged and share responsibility for developing life-long learners.", { italic: true, after: 120 }),
  H3("Our Core Values"),
  P("Maka-Diyos  •  Maka-tao  •  Makakalikasan  •  Makabansa", { align: AlignmentType.CENTER, bold: true, color: SDO, after: 200 }),
  H3(`How the DepEd Vision, Mission and Core Values guide ${short}`),
  P(`The Vision reminds ${short} that every program in this plan must help learners grow into Filipinos who love their country and who have the values and competencies to reach their full potential. For this reason, the plan puts the learner at the center: the targets, strategies and key interventions are measured by what they do for learners' access, well-being and learning.`),
  P(`The Mission shapes the school's ways of doing things. Learners are taught in classrooms that are child-friendly, gender-sensitive and safe; teachers are supported so that they can facilitate learning and nurture every learner; the School Head and staff manage resources openly and efficiently; and parents, the barangay and partners take part in planning, implementing and monitoring the school's projects.`),
  P(`The Core Values are lived in daily school life. Maka-Diyos is seen in the respect for faith and in values formation; Maka-tao in the care for every learner, especially those in difficult situations; Makakalikasan in the school's greening, waste segregation and disaster preparedness; and Makabansa in the love of country nurtured through flag ceremonies, Filipino and local culture, and service to the community.`),
];

// ================================================================ II. EXECUTIVE SUMMARY
const lowerBetter = (i) => /leaver|drop-?out|out-of-school rate|failure/i.test(i.title);
const distinct = (arr) => { const seen = new Set(); return arr.filter((i) => !seen.has(i.title) && seen.add(i.title)); };
const pctOf = (i) => (/%/.test(i.dash.base[1]) ? num(i.dash.base[1]) : null);
const strongest = distinct(live.filter((i) => pctOf(i) != null && (lowerBetter(i) ? pctOf(i) <= 2 : pctOf(i) >= 85))).slice(0, 3);
const weakest = distinct(live.filter((i) => pctOf(i) != null && (lowerBetter(i) ? pctOf(i) > 5 : pctOf(i) < 75))).slice(0, 3);
const say = (i) => `${i.title.charAt(0).toLowerCase() + i.title.slice(1)} (${i.dash.base[1]}${i.level ? ", " + i.level : ""})`;
const chalList = live.filter((i) => i.chal).map((i) => i.chal.key).filter((x, k, a) => x && a.indexOf(x) === k).slice(0, 5);
const ppaTop = D.ppas.slice(0, 6).map((p) => p.name + (p.acr ? ` (${p.acr})` : ""));
const exec = [
  H1("II. Executive Summary"),
  H3("Where are we now?"),
  P(`${S.name} is a public school in ${S.address || "the Division of Aklan"}${S.district ? ", " + S.district : ""}, offering ${levels}. ${L_ ? `In SY ${enrolNow.sy} it serves ${fmt(L_)} learners${T_ ? ` with ${fmt(T_)} teachers` : ""}. ` : T_ ? `It has ${fmt(T_)} teachers. ` : ""}${strongest.length ? "Its strengths include the " + strongest.map(say).join("; the ") + "." : "The school has kept steady results in access and in the protection of learners."} ${weakest.length ? "Gaps remain in the " + weakest.map(say).join("; the ") + "." : ""}`),
  H3("Where do we want to go?"),
  P(`By 2028 the school aims to reach the targets set in this plan under the five outcomes of the Division Education Development Plan: high-performing teachers; learners whose physical and mental well-being is protected; an efficient and supportive governance structure; high quality of education; and empowered and employable learners. ${SOT ? `The plan carries ${SOT.groups.reduce((a, g) => a + g.sos.filter((x) => !x.na).length, 0)} strategic objectives with the Division's percentage targets for 2026, 2027, 2028, 2031 and 2035, and the number of teachers and learners of the school that each target covers.` : `${live.length} key performance indicators carry yearly targets from 2026 to 2028.`}`),
  H3("What challenges are we facing?"),
  ...(chalList.length ? chalList.map((c) => B(c)) : [P("The main challenges are learning gaps in reading and numeracy, the needs of learners in difficult situations, and limited facilities and resources.")]),
  H3("How do we intend to get there?"),
  P(`The school will focus on strategic directions that address these challenges, carried out through its programs, projects and activities${ppaTop.length ? ", among them " + ppaTop.join(", ") : ""}. These are funded through the school MOOE, the Special Education Fund and support from partners, and are monitored quarterly through the School Monitoring, Evaluation and Adjustment (SMEA).`),
  H3("What results do we expect to achieve?"),
  P(`By the end of ${YEARS.split("–").pop()}, ${short} expects more learners reading and performing at grade level, fewer learners leaving school, safer and healthier learners, teachers who keep growing professionally, and a school that manages its resources openly with strong support from parents and the community.`),
];

// ================================================================ III. SCHOOL'S CURRENT SITUATION (narrative, from the Book 2 data)
// Everything here comes from the Book 2 dashboard and workbook data (D): profile, enrolment, personnel, every indicator's
// baseline / original / revised targets / remarks / Basecamp 2–3, stock-taking, SWOT, challenges, strategies and the financial plan.
// No tables and no estimated figures: where Book 2 has no data the text says NDA (No Data Available).
const simple = (head, rows, ws) => T(ws, [HR(head.map((h, k) => H(h, ws[k])), { header: true }), ...rows.map((r) => HR(r.map((c, k) => C(String(c ?? ""), ws[k], { size: 17, align: k ? AlignmentType.CENTER : AlignmentType.LEFT }))))]);
const caption = (t) => P(t, { size: 18, italic: true, color: GREY, align: AlignmentType.LEFT, before: 60, after: 200 });
const STARTERS = /^(The|A|An|In|On|At|As|By|For|From|Each|All|Every|Some|Most|Many|Only|There|This|These|Those|That|Its|It|Our|Their|If|When|Based|Not|No|Lack|Limited|Few|Low|High|More|Less|Parents|Learners|Teachers|Supportive|Availability|With|Without|Some|Set|Keep|Hold|Use|Give|Provide|Conduct|Train|Strengthen|Improve|Increase|Reduce)$/;
const lc = (s) => String(s || "").replace(/^([A-Z][a-z]+)(\s+(\S+))?/, (m, w, rest, nxt) => (STARTERS.test(w) || (nxt && /^[a-z0-9%]/.test(nxt)) ? w.toLowerCase() : w) + (rest || ""));
const stripDot = (s) => String(s || "").trim().replace(/[.;]+$/, "");
const andList = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
const isNDA = (v) => !v || /^(NDA|N\/?A|—|-)$/i.test(String(v).trim());
const pv = (pair) => { if (!pair) return ""; const [c, v] = pair; if (isNDA(v)) return "NDA"; return c && String(c) !== String(v) ? `${v} (${c})` : `${v}`; };
const yearsTxt = (arr) => { const v = arr.map(pv); if (v.every((x) => x === "NDA")) return null; return `${v[0]} in 2026, ${v[1]} in 2027 and ${v[2]} in 2028`; };
const endDot = (s) => { s = String(s || "").trim(); return !s ? "" : /[.!?]$/.test(s) ? s : s + "."; };
const ifthen = (s) => String(s || "").replace(/\bIF\b/g, "if").replace(/\bTHEN\b/g, "then").replace(/\s+/g, " ").trim();
const splitItems = (arr) => { const out = []; for (const x of arr || []) for (const p of String(x).split(/(?:^|\s)\d+\.\s*/)) { const t = p.trim().replace(/[,;]+$/, ""); if (t && !/…$/.test(t) && t.length > 8 && !out.includes(t)) out.push(t); } return out; };
const sentence = (s) => { s = String(s || "").trim(); if (!s) return ""; s = s.charAt(0).toUpperCase() + s.slice(1); return /[.!?]$/.test(s) ? s : s + "."; };
const peso2 = (n) => "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const narr = (runs, o = {}) => new Paragraph({ children: runs, alignment: AlignmentType.JUSTIFIED, spacing: { after: o.after ?? 140, line: 276 }, indent: o.indent });

// one indicator group → narrative paragraphs
function indicatorStory(g) {
  const out = [], first = g.items[0], withN = g.items.find((i) => i.swot || i.chal) || first;
  const parts = [];
  // levels with the same figures are told together
  const keyOf = (d) => JSON.stringify([pv(d.base), d.rev.map(pv), (d.orig || []).map(pv), pv(d.bc2), pv(d.bc3), d.src]);
  const bucket = [];
  for (const it of g.items) { const k = keyOf(it.dash); const x = bucket.find((y) => y.k === k); if (x) x.items.push(it); else bucket.push({ k, items: [it] }); }
  for (const { items: its } of bucket) {
    const d = its[0].dash, lv = its.map((i) => i.level).filter(Boolean);
    const who = lv.length ? `For ${andList(lv)}, ` : "";
    const b = pv(d.base), yt = yearsTxt(d.rev);
    let s = who + (b === "NDA" ? "no baseline data was available for SY 2025–2026 (NDA)" : `the school recorded ${b} in SY 2025–2026`);
    if (yt && !SOT) s += `; the targets are ${yt}`;
    const changed = d.src === "SIP" && d.orig && d.orig.some((o, k) => pv(o) !== pv(d.rev[k]) && pv(o) !== "NDA");
    if (changed && !SOT) s += `, revised from the original SIP targets of ${yearsTxt(d.orig)}`;
    const b2 = pv(d.bc2), b3 = pv(d.bc3);
    if (!SOT && (b2 !== "NDA" || b3 !== "NDA")) s += `. Toward the end of the DEDP, the school aims for ${b2} by Basecamp 2 and ${b3} by Basecamp 3`;
    parts.push(sentence(who ? s : s.charAt(0).toUpperCase() + s.slice(1)));
    for (const it of its) if (it.dash.rem && !/^From .*SIP/i.test(it.dash.rem) && !/^New DEDP indicator/i.test(it.dash.rem)) parts.push(sentence(`Remarks${it.level && its.length > 1 ? " (" + it.level + ")" : ""}: ${stripDot(it.dash.rem)}`));
  }
  if (!SOT && g.items.some((i) => i.dash.src === "NEW")) parts.push(g.items.every((i) => i.dash.src === "NEW") ? "This is a new DEDP indicator, so its targets were set by the School Planning Team." : "Lines that are new DEDP indicators carry targets set by the School Planning Team.");
  const lvls = g.items.map((i) => i.level).filter(Boolean);
  const ttl = /:\s*$/.test(g.title) && lvls.length ? `${g.title.replace(/[\s:]+$/, "")} ${andList(lvls.map((x) => x.toLowerCase()))}` : String(g.title).replace(/[\s:;,.]+$/, "");
  out.push(narr([R(`${g.no}. ${ttl}. `, { bold: true }), R(parts.join(" "))]));
  const st = (withN.stock || []).filter((x) => x && x[1]);
  if (st.length) {
    const by = (a) => st.filter((x) => new RegExp("^" + a, "i").test(x[0])).map((x) => x[1]);
    const bits = [["continue", by("continue")], ["modify", by("modify")], ["stop", by("stop")]].filter(([, v]) => v.length).map(([k, v]) => `${k} ${andList(v)}`);
    if (bits.length) out.push(narr([R(`From its stock-taking of the previous SIP, the school will ${andList(bits)}.`)]));
  }
  const sw = withN.swot;
  if (sw && (sw.S || sw.W || sw.O || sw.T)) {
    const runs = [];
    if (sw.S) runs.push(R("As to its strengths, "), ...swotRuns(endDot(lc(stripDot(sw.S)))), R(" "));
    if (sw.W) runs.push(R("On the other hand, "), ...swotRuns(endDot(lc(stripDot(sw.W).replace(/^(however|still),\s*/i, "")))), R(" "));
    if (sw.O) runs.push(R(`The school sees an opportunity: ${endDot(lc(ifthen(stripDot(sw.O))))} `));
    if (sw.T) runs.push(R(`It also faces a threat: ${endDot(lc(ifthen(stripDot(sw.T))))}`));
    out.push(narr(runs));
  }
  const ch = withN.chal;
  if (ch && ch.key) {
    let s = `The key challenge is that ${lc(stripDot(ch.key))}.`;
    const imm = (ch.imm || []).map(stripDot).filter(Boolean);
    if (imm.length) s += ` Its immediate causes are: ${andList(imm.map(lc))}.`;
    const strat = (withN.strat || []).filter((x) => x && (x[0] || x[1]));
    if (strat.length) {
      const st2 = strat.map((x) => `${lc(stripDot(x[1] || x[0]))}${x[2] && PPA[x[2]] ? ` through ${ppaFull(x[2])}` : ""}`);
      s += ` To address these, the school will ${andList(st2)}.`;
    }
    out.push(narr([R(s)]));
  }
  return out;
}
function outcomeStory(o) {
  const items = byOc(o); if (!items.length) return [P(`No Outcome ${o} indicator applies to the school.`, { italic: true })];
  const out = [];
  const groups = groupsOf(items);
  let met = 0, below = 0, nda = 0;
  for (const it of items) { const b = num(it.dash.base[1]), t = num(it.dash.rev[2][1]); if (b == null) nda++; else if (t != null && (lowerBetter(it) ? b <= t : b >= t)) met++; else below++; }
  out.push(narr([R(SOT ? `Outcome ${o} is measured by ${groups.length} indicator${groups.length > 1 ? "s" : ""} in the school's DEDP dashboard. In SY 2025–2026, ${items.length - nda} of the ${items.length} lines have baseline data${nda ? ` and ${nda} ${nda === 1 ? "has" : "have"} none (NDA)` : ""}. The targets for 2026 to 2035 are in Chapter IV.` : `Outcome ${o} is measured by ${groups.length} indicator${groups.length > 1 ? "s" : ""} in the school's DEDP dashboard (${items.length} target line${items.length > 1 ? "s" : ""} counting the levels offered). In SY 2025–2026, ${met} line${met === 1 ? " has" : "s have"} already reached the 2028 target, ${below} ${below === 1 ? "is" : "are"} still below it${nda ? `, and ${nda} ${nda === 1 ? "has" : "have"} no baseline data (NDA)` : ""}.`)]));
  for (const g of groups) out.push(...indicatorStory(g));
  const fins = D.fin.filter((x) => x[0] === o);
  if (fins.length) {
    const tot = fins.reduce((a, e) => a + e[6].reduce((b, op) => b + [1, 2, 3].reduce((c, j) => c + (op[3][j] || 0), 0), 0), 0);
    const names = [...new Set(fins.map((e) => (e[2] && PPA[e[2]] ? PPA[e[2]].name : e[3]) || "").filter(Boolean))];
    out.push(narr([R(`To carry out these strategies, the school's financial plan lists ${fins.length} program, project and activity block${fins.length > 1 ? "s" : ""} under Outcome ${o}${names.length ? ", namely " + andList(names.slice(0, 8)) + (names.length > 8 ? " and others" : "") : ""}${tot ? `, with a total of ${peso2(tot)} for 2026 to 2028` : ""}.`)]));
  }
  return out;
}

const cur = [H1("III. School's Current Situation"), H2("1. Introducing the School")];
{
  const f = (re) => (D.facts.find((x) => re.test(x[0])) || [])[1] || "";
  const intro = [];
  intro.push(`${S.name}${S.id ? " (School ID " + S.id + ")" : ""} is a public school in ${S.address || "the Province of Aklan"}${S.district ? ", " + S.district : ""}, ${DIVN}, offering ${levels}.`);
  const tr = D.trend.filter((r) => r[0] && !isNDA(r[1]));
  if (tr.length) intro.push(`Its enrolment was ${andList(tr.map((r) => `${fmt(num(r[1]) ?? r[1])} in ${/^SY/i.test(r[0]) ? r[0] : "SY " + r[0]}`))}.`);
  const pers = D.personnel.filter((r) => r[0] && !/^total/i.test(r[0]) && !isNDA(r[1]));
  if (pers.length) intro.push(`The school is staffed by ${andList(pers.map((r) => `${r[1]} ${r[0]}`))}.`);
  cur.push(P(intro.join(" ")));
  const used = /name|school id|address|district|region|division|level|offer|curricul/i;
  const facts = D.facts.filter((x) => x[0] && x[1] && !used.test(x[0]) && !/^source$/i.test(x[0]));
  if (facts.length) cur.push(P(facts.map((x) => sentence(`Its ${lc(stripDot(x[0]))} is ${stripDot(x[1])}`)).join(" ")));
  if (D.ppas.length) cur.push(P(`The school carries out ${D.ppas.length} programs, projects and activities, among them ${andList(D.ppas.slice(0, 6).map((p) => p.name + (p.acr ? ` (${p.acr})` : "")))}. These are supported by the School Governing Council, the Parent-Teacher Association, the barangay and other partners of the school.`));
  if (D.team.length) cur.push(P(`This plan was prepared by the School Planning Team of ${D.team.length} members, led by ${D.team[0][0]}${D.team[0][1] ? ", " + D.team[0][1] : ""}.`));
  const org = D.org || {};
  const oS = splitItems(org.S).slice(0, 5), oW = splitItems(org.W).slice(0, 5), oO = splitItems(org.O).slice(0, 3), oT = splitItems(org.T).slice(0, 3);
  if (oS.length) cur.push(narr([R("The school-wide SWOT shows these strengths: "), ...swotRuns(endDot(andList(oS.map((x) => lc(stripDot(x))))))]));
  if (oW.length) cur.push(narr([R("It also shows these weaknesses: "), ...swotRuns(endDot(andList(oW.map((x) => lc(stripDot(x))))))]));
  if (oO.length || oT.length) cur.push(narr([R([oO.length ? `Its opportunities are that ${andList(oO.map((x) => lc(ifthen(stripDot(x)))))}.` : "", oT.length ? ` Its threats are that ${andList(oT.map((x) => lc(ifthen(stripDot(x)))))}.` : ""].join("").trim())]));
}
cur.push(H2("2. Performance Targets"),
  P(`This section presents the school's performance under the five outcomes of the Division Education Development Plan, using the baselines and targets in the school's DEDP dashboard (Book 2). SY 2025–2026 is the baseline; NDA means no data was available.`));
cur.push(H3("Outcome 1. High-Performing Teachers"), ...outcomeStory(1));
cur.push(H3("Outcome 2. Learners' Physical and Mental Well-being Protected"), ...outcomeStory(2));
cur.push(H3("Outcome 3. Efficient and Supportive Governance Structure"), ...outcomeStory(3));
cur.push(H3("Outcome 4. High Quality of Education"), ...outcomeStory(4));
cur.push(H3("Outcome 5. Empowered and Employable Filipinos"), ...outcomeStory(5));
if (byOc(6).length) cur.push(H3("Strategic Levers"), ...outcomeStory(6));

// ================================================================ IV. IMPROVEMENT PLAN (landscape)
const kw = [Math.round(CWL * 0.40), Math.round(CWL * 0.13), Math.round(CWL * 0.11), Math.round(CWL * 0.11), Math.round(CWL * 0.11)]; kw.push(CWL - sumw(kw));
const krows = [HR([H("Strategic Objective / Key Performance Indicator", kw[0]), H("Baseline (SY 2025–2026)", kw[1]), H("2026", kw[2]), H("2027", kw[3]), H("2028", kw[4]), H("Source", kw[5])], { header: true })];
for (const o of [1, 2, 3, 4, 5]) {
  const items = byOc(o); if (!items.length) continue;
  krows.push(span(`Outcome ${o}: ${OC[o]}`, kw, { fill: GOLD }));
  for (const g of groupsOf(items)) {
    if (g.items.length > 1 || g.items[0].level) krows.push(span(`${g.no}. ${g.title}`, kw, { fill: LBLUE, size: 16 }));
    for (const it of g.items) krows.push(HR([C(g.items.length > 1 || it.level ? "   " + (it.level || "") : `${g.no}. ${g.title}`, kw[0], { size: 16 }), C(val(it.dash.base), kw[1], { size: 16, align: AlignmentType.CENTER, bold: true }),
      ...[0, 1, 2].map((k) => C(val(it.dash.rev[k]), kw[2 + k], { size: 16, align: AlignmentType.CENTER })), C(it.dash.src === "SIP" ? "SIP" : "New", kw[5], { size: 15, align: AlignmentType.CENTER })]));
  }
}
const sdw = [Math.round(CWL * 0.18), Math.round(CWL * 0.22), Math.round(CWL * 0.25)]; sdw.push(CWL - sumw(sdw));
const sdrows = [HR([H("Key Challenge", sdw[0]), H("Strategic Direction", sdw[1]), H("Strategies", sdw[2]), H("Key Interventions (output statements)", sdw[3])], { header: true })];
const outOf = (code) => { const f = D.fin.find((x) => x[2] === code); return f && f[6] && f[6][0] ? f[6][0][0] : ""; };
for (const o of [1, 2, 3, 4, 5]) {
  const items = byOc(o).filter((i) => i.chal); if (!items.length) continue;
  sdrows.push(span(`Outcome ${o}: ${OC[o]}`, sdw, { fill: GOLD }));
  for (const it of items) {
    const st = it.strat.filter((s) => s && (s[0] || s[1]));
    if (!st.length) continue;
    st.forEach((s, k) => {
      const cells = [];
      if (k === 0) cells.push(C([P(`${it.no}. ${it.title}${it.nlevel && it.nlevel !== "All rows" ? " – " + it.nlevel : ""}`, { size: 15, bold: true, align: AlignmentType.LEFT, after: 40, line: 240 }), P(it.chal.key, { size: 15, align: AlignmentType.LEFT, after: 0, line: 240 })], sdw[0], { rowSpan: st.length }));
      const o2s = outOf(s[2]);
      cells.push(C(s[0], sdw[1], { size: 15 }), C(s[1], sdw[2], { size: 15 }),
        C([P([s[2], ...(s[3] || [])].map(ppaFull).filter(Boolean).join("; ") || "School-initiated intervention", { size: 15, bold: true, color: SDO, align: AlignmentType.LEFT, after: 30, line: 240 }), P(o2s ? `${o2s}` : `${(PPA[s[2]] || {}).name || "Intervention"} implemented with its target learners/teachers reached every year until 2028`, { size: 15, align: AlignmentType.LEFT, after: 0, line: 240 })], sdw[3]));
      sdrows.push(HR(cells));
    });
  }
}
let imp = [H1("IV. Improvement Plan"), H2("a. Key Performance Indicators (Targets)"),
  P("The table shows the strategic objectives and the performance targets of the school under the five outcomes. Targets for 2026–2028 are those in the DEDP-aligned School Improvement Plan (Book 2).", { size: 20 }),
  T(kw, krows), H2("b. Strategic Directions, Strategies and Key Interventions"),
  P("Strategic directions are the priorities the school must focus on to address its key and immediate challenges and to make use of its opportunities. Key interventions are the specific actions — national programs, locally initiated interventions and short-term activities — written as output statements.", { size: 20 }),
  T(sdw, sdrows)];

// ================================================================ V. FINANCIAL PLAN (landscape) – same as Book 2
const fwd = [2150, 2100, 2100, 1600, 520, 520, 520, 520, 1000, 1000, 1000, 1000, 0]; fwd[12] = CWL - sumw(fwd.slice(0, 12));
const peso = (n) => (n ? n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-");
const frows = [
  HR([H("Strategy, Objectives and PPAs", fwd[0], { rowSpan: 2, size: 15 }), H("Indicator", fwd[1], { rowSpan: 2, size: 15 }), H("Expected Output", fwd[2], { rowSpan: 2, size: 15 }), H("Performance Indicator", fwd[3], { rowSpan: 2, size: 15 }),
    H("Physical Targets", sumw(fwd.slice(4, 8)), { span: 4, size: 15 }), H("Financial Targets (₱)", sumw(fwd.slice(8, 12)), { span: 4, size: 15 }), H("Source of Fund", fwd[12], { rowSpan: 2, size: 15 })], { header: true }),
  HR(["2025", "2026", "2027", "2028", "2025", "2026", "2027", "2028"].map((y, k) => H(y, fwd[4 + k], { size: 13 })), { header: true }),
];
const grand = [0, 0, 0, 0];
for (const oc of [1, 2, 3, 4, 5].filter((o) => D.fin.some((x) => x[0] === o))) {
  frows.push(span(`Outcome ${oc}: ${OC[oc]}`, fwd, { fill: GOLD, size: 16 }));
  const sub = [0, 0, 0, 0];
  for (const [, ind, code, lbl, obj, , outs, src] of D.fin.filter((x) => x[0] === oc)) {
    const name = lbl && code && PPA[code] ? (PPA[code].name === lbl ? ppaFull(code) : `${lbl} (under ${ppaFull(code)})`) : (lbl || ppaFull(code));
    outs.forEach(([outp, pi, ph, fi], k) => {
      const cells = [];
      if (k === 0) cells.push(C([P(name, { bold: true, size: 14, after: 30, align: AlignmentType.LEFT, line: 240 }), P(`Objective: ${obj}`, { size: 13, italic: true, after: 0, align: AlignmentType.LEFT, line: 240 })], fwd[0], { rowSpan: outs.length }), C(ind, fwd[1], { size: 14, rowSpan: outs.length }));
      cells.push(C(outp, fwd[2], { size: 14 }), C(pi, fwd[3], { size: 14 }));
      ph.forEach((v, j) => cells.push(C(v === null ? "NDA" : v, fwd[4 + j], { size: 14, align: AlignmentType.CENTER })));
      fi.forEach((v, j) => { sub[j] += v || 0; cells.push(C(v === null ? "NDA" : peso(v), fwd[8 + j], { size: 14, align: AlignmentType.RIGHT })); });
      if (k === 0) cells.push(C(src, fwd[12], { size: 13, rowSpan: outs.length }));
      frows.push(HR(cells));
    });
  }
  sub.forEach((v, j) => (grand[j] += v));
  frows.push(HR([C(`Subtotal – Outcome ${oc}`, sumw(fwd.slice(0, 8)), { span: 8, bold: true, fill: LBLUE, size: 15, align: AlignmentType.RIGHT }), ...sub.map((v, j) => C(peso(v), fwd[8 + j], { bold: true, fill: LBLUE, size: 14, align: AlignmentType.RIGHT })), C("", fwd[12], { fill: LBLUE })]));
}
frows.push(HR([C("GRAND TOTAL", sumw(fwd.slice(0, 8)), { span: 8, bold: true, fill: GOLD, size: 16, align: AlignmentType.RIGHT }), ...grand.map((v, j) => C(v >= 1e6 ? peso(v).replace(/\.00$/, "") : peso(v), fwd[8 + j], { bold: true, fill: GOLD, size: 14, align: AlignmentType.RIGHT })), C("", fwd[12], { fill: GOLD })]));
let fin = [H1("V. Financial Plan"), P("Physical and financial targets of the school's programs, projects and activities (PPAs), by outcome. NDA = no data available.", { size: 20 }), ...(D.fin.some((e) => /estimated; confirm/i.test(e[7] || "")) ? [P("Amounts marked “estimated” are placeholders. Replace them with the amounts in the school's AIP before this plan is signed.", { size: 20, italic: true })] : []), D.fin.length ? T(fwd, frows) : P("The financial plan will be added once the school's six-year work and financial plan is encoded.", { italic: true })];

// ================================================================ VI. SMEA (landscape)
const MOV = (id) => /^o1/.test(id) ? "Training certificates; IPCRF; LAC reports" : /^o2_(1|16|17|18|19|20|21|22)/.test(id) ? "SF1; SF4; LIS reports" : /^o2_(3|33|34)/.test(id) ? "Nutritional status report; feeding reports"
  : /^o2_(4|5|6|2[5-9]|30)/.test(id) ? "Incident records; CPC and guidance reports" : /^o2_(31|32)/.test(id) ? "DRRM plan; drill reports" : /^o2/.test(id) ? "School inventory; facilities report"
  : /^o3/.test(id) ? "SBM assessment; OPCRF; financial reports" : /^o4/.test(id) ? "NAT/RAM results; reading assessment reports" : /^o5/.test(id) ? "Tracer study; NC and A&E results" : "School records";
const FREQ = (id) => /^o2_(1|16|17|18|19|20)/.test(id) ? "BOSY, monthly, EOSY" : /^o4/.test(id) ? "Per assessment period" : "Quarterly";
const WHO = (it) => { const c = it.strat && it.strat[0] && it.strat[0][2]; const lead = c && PPA[c] && PPA[c].lead; return ["School Head", lead || (/^o1/.test(it.id) ? "LAC Coordinator" : /^o2/.test(it.id) ? "Program Coordinators" : /^o3/.test(it.id) ? "SGC / Finance Committee" : /^o4/.test(it.id) ? "Reading and Assessment Coordinators" : "Guidance / Career Advocates")].join("; "); };
const mw = [Math.round(CWL * 0.25), Math.round(CWL * 0.09), Math.round(CWL * 0.07), Math.round(CWL * 0.07), Math.round(CWL * 0.07), Math.round(CWL * 0.15), Math.round(CWL * 0.1), Math.round(CWL * 0.12)]; mw.push(CWL - sumw(mw));
const mrows = [HR([H("Strategies / Objectives and Indicators", mw[0], { rowSpan: 2, size: 15 }), H("Baseline (2025)", mw[1], { rowSpan: 2, size: 15 }), H("Physical Targets", sumw(mw.slice(2, 5)), { span: 3, size: 15 }),
  H("Means of Verification", mw[5], { rowSpan: 2, size: 15 }), H("Frequency of Data Collection", mw[6], { rowSpan: 2, size: 15 }), H("Responsible Body", mw[7], { rowSpan: 2, size: 15 }), H("M&E Strategies", mw[8], { rowSpan: 2, size: 15 })], { header: true }),
  HR(["2026", "2027", "2028"].map((y, k) => H(y, mw[2 + k], { size: 13 })), { header: true })];
for (const o of [1, 2, 3, 4, 5]) {
  const items = byOc(o); if (!items.length) continue;
  mrows.push(span(`Outcome ${o}: ${OC[o]}`, mw, { fill: GOLD, size: 16 }));
  for (const it of items) mrows.push(HR([C(label(it), mw[0], { size: 14 }), C(val(it.dash.base), mw[1], { size: 14, align: AlignmentType.CENTER }), ...[0, 1, 2].map((k) => C(val(it.dash.rev[k]), mw[2 + k], { size: 14, align: AlignmentType.CENTER })),
    C(MOV(it.id), mw[5], { size: 13 }), C(FREQ(it.id), mw[6], { size: 13 }), C(WHO(it), mw[7], { size: 13 }), C("Quarterly SMEA; Program Implementation Review (PIR)", mw[8], { size: 13 })]));
}
let smea = [H1("VI. School Monitoring, Evaluation and Adjustment (SMEA)"),
  P("The school monitors its targets quarterly. Results are reviewed in the SMEA and the Program Implementation Review, and adjustments to strategies and activities are made when targets are not on track.", { size: 20 }), T(mw, mrows)];

// ================================================================ VII. RISK MANAGEMENT (landscape)
const PROB = [[1, "Very Unlikely"], [2, "Possible"], [3, "Likely"], [4, "Very Likely"]], IMPACT = [[1, "Very Low"], [2, "Low"], [4, "Medium"], [8, "High"]];
const PRI = (n) => (n <= 4 ? "Low" : n <= 9 ? "Medium" : n <= 19 ? "High" : "Very High");
const rw = [700, Math.round(CWL * 0.25), Math.round(CWL * 0.09), Math.round(CWL * 0.09), Math.round(CWL * 0.08), Math.round(CWL * 0.25), Math.round(CWL * 0.1)]; rw.push(CWL - sumw(rw));
const rrows = [HR([H("ID #", rw[0], { size: 14 }), H("Risk", rw[1], { size: 14 }), H("Risk Probability", rw[2], { size: 14 }), H("Risk Impact", rw[3], { size: 14 }), H("Risk Priority", rw[4], { size: 14 }),
  H("Mitigating Actions", rw[5], { size: 14 }), H("Frequency of Control", rw[6], { size: 14 }), H("Owner", rw[7], { size: 14 })], { header: true })];
let rid = 0;
for (const o of [1, 2, 3, 4, 5]) {
  const items = byOc(o).filter((i) => i.swot && i.swot.T); if (!items.length) continue;
  rrows.push(span(`Outcome ${o}: ${OC[o]}`, rw, { fill: GOLD, size: 16 }));
  for (const it of items) {
    rid++;
    const p = PROB[1 + (seed("p" + it.id) % 3)], im = IMPACT[1 + (seed("i" + it.id) % 3)], n = p[0] * im[0];
    const act = it.strat.filter((s) => s && s[1]).map((s) => s[1]).slice(0, 2);
    rrows.push(HR([C(String(rid).padStart(2, "0"), rw[0], { size: 14, align: AlignmentType.CENTER }), C(it.swot.T.replace(/^IF\s*/i, "If "), rw[1], { size: 14 }),
      C(`${p[0]}\n${p[1]}`, rw[2], { size: 14, align: AlignmentType.CENTER }), C(`${im[0]}\n${im[1]}`, rw[3], { size: 14, align: AlignmentType.CENTER }),
      C(`${n}\n${PRI(n)}`, rw[4], { size: 14, align: AlignmentType.CENTER, bold: true, fill: n > 9 ? "FBE4D5" : n > 4 ? "FFF2CC" : "E2EFDA" }),
      C(act.length ? act.map((a) => "• " + a).join("\n") : "Monitor closely and adjust the plan in the quarterly SMEA.", rw[5], { size: 14 }),
      C("Quarterly reporting to the School Head", rw[6], { size: 13 }), C(WHO(it), rw[7], { size: 13 })]));
  }
}
if (rid) est.push("risk probability and impact ratings");
let risk = [H1("VII. Risk Management Plan"),
  P("Risks are events that may stop the school from reaching its targets. Each risk is rated by its probability (1 Very Unlikely – 4 Very Likely) and impact (1 Very Low – 8 High); the risk priority is probability × impact (1–4 Low, 5–9 Medium, 10–19 High, 20 and above Very High).", { size: 20 }),
  rid ? T(rw, rrows) : P("No risks were listed; add threats in the Narrative tab of the app.", { italic: true })];

// ================================================================ APPENDICES
const half = Math.floor(CWP / 2);
const lst = (xs) => (xs.length ? xs : ["—"]).map((x, i) => new Paragraph({ spacing: { after: 60, line: 240 }, children: swotRuns(`${i + 1}. ${x}`, { size: 17 }) }));
let appSwot = [H1("Appendices"), H2("A. SWOT Analysis"), P("Organizational SWOT of the school.", { size: 20 }),
  T([half, CWP - half], [HR([H("STRENGTHS (internal)", half, { fill: "548235", size: 19 }), H("WEAKNESSES (internal)", CWP - half, { fill: "C55A11", size: 19 })]),
    HR([C(lst(D.org.S), half), C(lst(D.org.W), CWP - half)], { cantSplit: false }),
    HR([H("OPPORTUNITIES (external)", half, { fill: "2E75B6", size: 19 }), H("THREATS (external)", CWP - half, { fill: "7030A0", size: 19 })]),
    HR([C(lst(D.org.O), half), C(lst(D.org.T), CWP - half)], { cantSplit: false })])];
const xw = [Math.round(CWL * 0.17), 900, Math.round(CWL * 0.34)]; xw.push(CWL - sumw(xw));
const xrows = [HR([H("Indicator", xw[0], { size: 15 }), H("Pair", xw[1], { size: 15 }), H("SWOT Statements", xw[2], { size: 15 }), H("Recommended Actionable Strategies", xw[3], { size: 15 })], { header: true })];
for (const o of [1, 2, 3, 4, 5]) {
  const items = byOc(o).filter((i) => i.swot); if (!items.length) continue;
  xrows.push(span(`Outcome ${o}: ${OC[o]}`, xw, { fill: GOLD, size: 16 }));
  for (const it of items) {
    const st = it.strat.filter((s) => s && s[1]);
    const pairs = [["S–O", it.swot.S, it.swot.O, st[0]], ["W–T", it.swot.W, it.swot.T, st[1] || st[0]]];
    pairs.forEach(([pr, a, b, s], k) => {
      const cells = [];
      if (k === 0) cells.push(C(`${it.no}. ${it.title}${it.nlevel && it.nlevel !== "All rows" ? " – " + it.nlevel : ""}`, xw[0], { size: 14, bold: true, rowSpan: 2 }));
      cells.push(C(pr, xw[1], { size: 14, bold: true, align: AlignmentType.CENTER, v: VerticalAlign.CENTER }),
        C([new Paragraph({ spacing: { after: 40, line: 240 }, children: [R(pr[0] + ": ", { size: 14, bold: true }), ...swotRuns(a, { size: 14 })] }), new Paragraph({ spacing: { after: 0, line: 240 }, children: [R(pr[2] + ": ", { size: 14, bold: true }), R(b, { size: 14 })] })], xw[2]),
        C(s ? `${s[1]}${s[2] && PPA[s[2]] ? " through " + ppaFull(s[2]) : ""}.` : "—", xw[3], { size: 14 }));
      xrows.push(HR(cells));
    });
  }
}
let appCross = [H2("B. Cross SWOT Analysis"), P("Strengths and weaknesses of each indicator paired with opportunities and threats, and the actionable strategies that follow.", { size: 20 }), T(xw, xrows)];
const sig = (lbl, name, pos, w) => C([P(lbl, { size: 20, after: 520, align: AlignmentType.LEFT }), P(name || "____________________", { bold: true, size: 20, align: AlignmentType.CENTER, after: 0 }), P(pos || "", { size: 18, align: AlignmentType.CENTER, after: 0 })], w, { noBorder: true });
const s3 = [Math.floor(CWP / 2), CWP - Math.floor(CWP / 2)];
let appCert = [H2("C. Certificate of Validation"), P("", { after: 200 }),
  P("CERTIFICATE OF VALIDATION", { align: AlignmentType.CENTER, bold: true, size: 30, color: SDO, after: 360 }),
  P(`This is to certify that the School Improvement Plan (SIP) ${YEARS} of ${S.name}${S.id ? " (School ID " + S.id + ")" : ""}, ${S.district || ""}, ${DIVN}, has been reviewed and validated in accordance with the guidelines on the enhanced School Improvement Planning process (DepEd Order No. 44, s. 2015) and the Division Education Development Plan.`, { size: BODY, after: 200 }),
  P("The plan is found to be aligned with the targets of the Division and is hereby recommended for implementation.", { after: 200 }),
  P(`Given this ____ day of ______________, ${YEARS.split("–")[0]} at the ${OUT_ ? S.division.replace(/^Schools Division of/i, "Schools Division Office of") : "Schools Division Office of Aklan"}.`, { after: 600 }),
  T(s3, [HR([sig("Validated by:", S.psds, S.psds_pos || "Public Schools District Supervisor", s3[0]), sig("", OUT_ ? S.planning : "DR. MIKKO JAN D. LOPEZ", OUT_ ? S.planning_pos : "Senior Education Program Specialist, Planning and Research", s3[1])]),
    HR([sig("Recommending approval:", OUT_ ? S.asds : "LUZ U. BANSON, EdD, CESO VI", OUT_ ? S.asds_pos : "Assistant Schools Division Superintendent", s3[0]), sig("Approved:", S.sds || "", S.sds_pos || "Schools Division Superintendent", s3[1])])])];
const tw = [Math.round(CWP * 0.36), Math.round(CWP * 0.30), Math.round(CWP * 0.18)]; tw.push(CWP - sumw(tw));
const appTeam = [H2("D. School Planning Team Committee Members"),
  T(tw, [HR([H("Name", tw[0]), H("Position / Sector", tw[1]), H("Role", tw[2]), H("Signature", tw[3])], { header: true }),
    ...(D.team.length ? D.team : [[S.head, S.head_pos || "School Head", "Chairperson"]]).map((m) => HR([C(m[0], tw[0], { size: 18, bold: true }), C(m[1], tw[1], { size: 18 }), C(m[2], tw[2], { size: 18 }), C("", tw[3])], { h: 520 }))]),
  P("", { after: 400 }), T(s3, [HR([sig("Prepared by:", S.head, S.head_pos || "School Head", s3[0]), sig("Noted:", S.psds, S.psds_pos || "Public Schools District Supervisor", s3[1])])])];

// ================================================================ SDO Aklan format (SIP_TEMPLATE.xlsx): Chapters 4, 4A, 4B, 5, 6, 7, SWOT and Cross SWOT
if (SOT) {
  const LAV = "BDD7EE", PEACH = "F8CBAD", yr = SO_YEARS, HEAD6 = { ...OC, 6: "Strategic Levers" };
  const ocT = (o) => (o === 6 ? "STRATEGIC LEVERS" : `Outcome ${o}. ${OC[o]}`), small = { size: 15 };
  const each = (fn) => { const rows = []; for (const o of [1, 2, 3, 4, 5, 6]) { const gs = SOT.groups.filter((g) => g.oc === o); if (gs.length) rows.push(...fn(o, gs)); } return rows; };
  const soName = (x) => (/^SL/.test(x.no) ? `Strategic Lever ${x.no.slice(3)}. ` : `Strategic Objective ${x.no}. `);
  const soCell = (x, w, o = {}) => C([new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0, line: 240 }, children: [R(soName(x), { size: 15, bold: true }), R(x.txt, { size: 15 })] })], w, o);
  const mid = { size: 15, align: AlignmentType.CENTER, v: VerticalAlign.CENTER };
  // the Book 2 narrative that belongs to an objective
  const narrOf = (g) => { const list = g.ids.flatMap((id) => { const it = D.ind.find((i) => i.id === id); if (!it) return []; return D.ind.filter((i) => i.no === it.no && i.outcome === it.outcome && i.title === it.title); }); return list.find((i) => i.dash && i.dash.src !== "NA" && (i.strat || []).some((x) => x && (x[0] || x[1]))) || null; };
  const N = new Map(SOT.groups.map((g) => [g, narrOf(g)]));
  const GEN = { "O2.12": ["Inspect the electrical wiring of every classroom each year and repair defects at once.", "Request new connections and fixtures from the LGU and partners where needed."], "O3.9": ["Orient qualified learners and parents on JDVP and assist them in the requirements."], "O4.10": ["Conduct career guidance, tracer study and linkages with colleges and employers."], "O5.1": ["Hold skills bootcamps and mock assessments with TESDA-accredited centers."], "O5.4": ["Sign partnership agreements with industries for work immersion."], "O5.5": ["Post scholarship openings and help learners complete the requirements."], SL2: ["Prepare the SEF proposal with the Local School Board every year and report its use on time."], SL3: ["Submit the classroom needs of the school to the Division for possible PPP projects."] };
  const stratOf = (g) => { const it = N.get(g), st = it ? it.strat.filter((x) => x && (x[0] || x[1])).map((x) => stripDot(x[1] || x[0]).replace(/,?\s*with quarterly targets checked at each SMEA/i, "").replace(/,?\s*through (the )?(Project|Program|Oplan|Brigada|Campaign)\b.*$/i, "")) : []; return st.length ? [...new Set(st)] : GEN[g.g] || ["Include this target in the Annual Implementation Plan and review it in the quarterly SMEA."]; };
  const codesOf = (g) => { const it = N.get(g); return it ? [...new Set(it.strat.flatMap((x) => (x ? [x[2], ...(x[3] || [])] : [])).filter((c) => c && PPA[c]))] : []; };
  const ppaTxt = (g) => codesOf(g).map((c) => ppaFull(c) + (PPA[c].desc ? " – " + stripDot(PPA[c].desc) : "")).slice(0, 3);
  const fundOf = (g) => { const x = [...new Set(codesOf(g).flatMap((c) => D.fin.filter((e) => e[2] === c)).flatMap((e) => String(e[7] || "").replace(/\s*\([^)]*\)\s*/g, "").split(/[,/;]/)).map((v) => v.trim()).filter(Boolean))].slice(0, 5); return x.length ? x : ["MOOE"]; };
  const MAT = (g) => (/^O1/.test(g.g) ? "training kits, certificates, ICT equipment" : /^O2\.(1|2|15|16|17|18|19)$/.test(g.g) ? "enrolment forms, LIS reports, home-visit forms" : /^O2\.3|O2\.22/.test(g.g) ? "food supplies, garden tools, weighing scale" : /^O2/.test(g.g) ? "supplies and materials, forms, facilities" : /^O3/.test(g.g) ? "reports, meeting supplies" : /^O4/.test(g.g) ? "learning materials, assessment tools, item analysis" : "reports and coordination letters");
  const lead = (g) => { const it = N.get(g); return it ? WHO(it) : "School Head; Program Coordinators"; };
  const when = (g) => (/^O2\.(1|15)$/.test(g.g) ? "January to August, every year until 2035" : /^O2\.8$/.test(g.g) ? "Start of every school year until 2035" : `Quarterly, 2026–${g.sos.some((x) => x.p[4]) ? 2035 : 2028}`);

  // ----- Chapter 4: strategic objectives
  const ow = [CWL];
  const orows = [HR([H("Strategic Objectives", CWL)], { header: true }), ...each((o, gs) => [span(ocT(o), ow, { fill: LAV }), ...gs.flatMap((g) => [span(`${g.g}. ${g.txt}`, ow, { fill: PEACH, size: 16 }), ...g.sos.map((x) => HR([soCell(x, CWL)]))])])];
  // ----- Chapter 4A: targets (number row, then the Division's percentage row)
  const a = [Math.round(CWL * 0.33), Math.round(CWL * 0.17), Math.round(CWL * 0.09), ...yr.slice(1).map(() => Math.round(CWL * 0.082))]; a.push(CWL - sumw(a));
  const arows = [HR([H("Strategic Objectives", a[0], { rowSpan: 3, size: 15 }), H("KPIs", a[1], { rowSpan: 3, size: 15 }), H("Baseline", a[2], { rowSpan: 2, size: 15 }), H("Performance Targets", sumw(a.slice(3)), { span: 5, size: 15 })], { header: true }),
    HR([H("Basecamp 1", sumw(a.slice(3, 6)), { span: 3, size: 14 }), H("Basecamp 2", a[6], { size: 14 }), H("Basecamp 3", a[7], { size: 14 })], { header: true }),
    HR([H("2024–2025", a[2], { size: 14 }), ...yr.map((y, k) => H(y, a[3 + k], { size: 14 }))], { header: true }),
    ...each((o, gs) => [span(ocT(o), a, { fill: LAV }), ...gs.flatMap((g) => [span(`${g.g}. ${g.txt}`, a, { fill: PEACH, size: 16 }), ...g.sos.flatMap((x) => [
      HR([soCell(x, a[0], { rowSpan: 2 }), C(x.kn, a[1], small), C(x.bn, a[2], mid), ...x.n.map((v, k) => C(v || "—", a[3 + k], mid))]),
      HR([C(x.kp, a[1], small), C(x.bp, a[2], mid), ...x.p.map((v, k) => C(v || "—", a[3 + k], { ...mid, bold: true, fill: "F2F2F2" }))])])])])];
  // ----- Chapter 4B: strategies, PPAs, timeline, output, resources, persons
  const b = [0.2, 0.22, 0.18, 0.09, 0.13, 0.09].map((x) => Math.round(CWL * x)); b.push(CWL - sumw(b));
  const bl = (xs, sz = 14) => xs.map((t) => new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 30, line: 240 }, children: [R("• " + t, { size: sz })] }));
  const outOf4 = (g) => g.sos.filter((x) => !x.na).slice(0, 6).map((x) => { const i = x.p[4] ? 4 : 2, n = x.n[i], what = x.kn.replace(/^Number of\s+/i, "").replace(/\s+who stay in school/, ""); return `${/^(____|All reported|\d)/.test(n) ? n + " " + (/^All/.test(n) ? "cases" : what.toLowerCase().replace(/ict|sgc|cpc|ppas|tvl|shs|als/gi, (m) => m.toUpperCase().replace("PPAS", "PPAs"))) + " – " : ""}${x.p[i]}${/Leaver/i.test(x.kp) ? " leaver rate" : ""} by ${yr[i]}`; });
  const brows = [HR(["Strategic Objectives", "Strategies", "PPAs", "Indicative Timeline", "Expected Output", "Resources Needed", "Persons/Office Involved"].map((t, k) => H(t, b[k], { size: 14 })), { header: true }),
    ...each((o, gs0) => { const gs = gs0.filter((g) => !g.na); return !gs.length ? [] : [span(ocT(o), b, { fill: LAV }), ...gs.flatMap((g) => { const p = ppaTxt(g); return [span(`${g.g}. ${g.txt}`, b, { fill: PEACH, size: 15 }),
      HR([C(g.sos.filter((x) => !x.na).map((x) => new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 50, line: 240 }, children: [R(soName(x), { size: 14, bold: true }), R(x.txt, { size: 14 })] })), b[0]), C(bl(stratOf(g)), b[1]), C(p.length ? bl(p) : bl(["School-initiated intervention"]), b[2]), C(when(g), b[3], { size: 14 }), C(bl(outOf4(g)), b[4]), C(`${fundOf(g).join(", ")}; ${MAT(g)}`, b[5], { size: 14 }), C(lead(g), b[6], { size: 14 })], { cantSplit: false })]; })]; })];
  imp = [H1("IV. Improvement Plan"), H2("Strategic Objectives"),
    P("The strategic objectives of the school under the five outcomes and the strategic levers of the Division Education Development Plan (DEDP).", { size: 20 }), T(ow, orows),
    H2("4A. Key Performance Indicators (Targets)", true),
    P("The percentages are the targets of the Schools Division of Aklan. The number of teachers, learners or facilities is that of the school. NDA = no data available; N/A = not applicable to the school; ____ = to be filled in by the school.", { size: 20 }), T(a, arows),
    H2("4B. Strategic Directions, Strategies and Key Interventions", true),
    P("Strategies are the priorities the school must focus on to meet each objective. The PPAs are the specific actions, and the expected outputs state what they will deliver.", { size: 20 }), T(b, brows)];

  // ----- Chapter 5: financial plan by objective
  const nrm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const gOfFin = (e) => { const t = nrm(String(e[1]).replace(/^[^:]{0,40}:\s*/, "")); let it = t.length > 12 ? D.ind.find((i) => i.outcome === e[0] && nrm(i.title).slice(0, 60) === t.slice(0, 60)) || D.ind.find((i) => nrm(i.title).slice(0, 40) === t.slice(0, 40)) : null;
    const hit = (i) => i && SOT.groups.find((g) => !g.na && g.ids.some((id) => { const x = D.ind.find((q) => q.id === id); return x && x.no === i.no && x.outcome === i.outcome; }));
    return hit(it) || hit(D.ind.find((i) => i.outcome === e[0] && (i.strat || []).some((q) => q && q[2] === e[2]))) || hit(D.ind.find((i) => (i.strat || []).some((q) => q && q[2] === e[2]))) || SOT.groups.find((g) => !g.na && g.oc === (e[0] || 3)); };
  const w5 = [0.17, 0.17, 0.2, 0.055, 0.055, 0.055, 0.08, 0.08, 0.08].map((x) => Math.round(CWL * x)); w5.push(CWL - sumw(w5));
  const f5 = [HR([H("Objectives (from strategy)", w5[0], { rowSpan: 2, size: 14 }), H("Intervention/ Attributed PPAs", w5[1], { rowSpan: 2, size: 14 }), H("Expected End Output", w5[2], { rowSpan: 2, size: 14 }), H("Annual Physical Target", sumw(w5.slice(3, 6)), { span: 3, size: 14 }), H("Annual Financial Requirements (₱)", sumw(w5.slice(6, 9)), { span: 3, size: 14 }), H("Fund Source", w5[9], { rowSpan: 2, size: 14 })], { header: true }),
    HR(["2026", "2027", "2028", "2026", "2027", "2028"].map((y, k) => H(y, w5[3 + k], { size: 13 })), { header: true })];
  const g5 = [0, 0, 0], placed = new Map(); for (const e of D.fin) { const g = gOfFin(e); if (!placed.has(g)) placed.set(g, []); placed.get(g).push(e); }
  const money = (v) => (v ? Number(v).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-");
  const totRow = (t, v, fill) => HR([C(t, sumw(w5.slice(0, 6)), { span: 6, bold: true, fill, size: 15, align: AlignmentType.RIGHT }), ...v.map((x, j) => C(x >= 1e6 ? money(x).replace(/\.00$/, "") : money(x), w5[6 + j], { bold: true, fill, size: 14, align: AlignmentType.RIGHT })), C("", w5[9], { fill })]);
  for (const o of [1, 2, 3, 4, 5, 6]) {
    const gs = SOT.groups.filter((g) => g.oc === o && placed.has(g)); if (!gs.length) continue;
    f5.push(span(ocT(o), w5, { fill: LAV, size: 16 })); const sub = [0, 0, 0];
    for (const g of gs) {
      f5.push(span(`${g.g}. ${g.txt}`, w5, { fill: PEACH, size: 15 }));
      const es = placed.get(g);
      es.forEach((e, n) => { const [, , code, lbl, obj, , outs, src] = e, name = lbl && code && PPA[code] ? (PPA[code].name === lbl ? ppaFull(code) : `${lbl} (under ${ppaFull(code)})`) : (lbl || ppaFull(code));
        outs.forEach(([outp, , ph, fi], k) => { const cells = [];
          if (k === 0) cells.push(C([P(`Strategic Objective${g.sos.length > 1 ? "s" : ""} ${g.sos.filter((x) => !x.na).map((x) => x.no).join(", ")}`, { bold: true, size: 14, after: 20, align: AlignmentType.LEFT, line: 240 }), P(/^as stated/i.test(obj || "") || !obj ? stratOf(g)[Math.min(n, stratOf(g).length - 1)] : obj, { size: 14, after: 0, align: AlignmentType.LEFT, line: 240 })], w5[0], { rowSpan: outs.length }), C(name, w5[1], { size: 14, bold: true, rowSpan: outs.length }));
          cells.push(C(outp, w5[2], { size: 14 }), ...[1, 2, 3].map((j) => C(ph[j] == null ? "-" : ph[j], w5[2 + j], { size: 14, align: AlignmentType.CENTER })), ...[1, 2, 3].map((j) => { sub[j - 1] += fi[j] || 0; return C(money(fi[j]), w5[5 + j], { size: 14, align: AlignmentType.RIGHT }); }));
          if (k === 0) cells.push(C(src, w5[9], { size: 13, rowSpan: outs.length })); f5.push(HR(cells)); }); });
    }
    sub.forEach((v, j) => (g5[j] += v)); f5.push(totRow(`Subtotal – ${o === 6 ? "Strategic Levers" : "Outcome " + o}`, sub, LBLUE));
  }
  f5.push(totRow("GRAND TOTAL", g5, GOLD));
  fin = [H1("V. Financial Plan"), P("Annual physical targets and financial requirements of the programs, projects and activities (PPAs) that support the strategic objectives in Chapter IV.", { size: 20 }), ...(D.fin.some((e) => /estimated/i.test(e[7] || "")) ? [P("Amounts marked “estimated” are placeholders. Replace them with the amounts in the school's AIP before this plan is signed.", { size: 20, italic: true })] : []), D.fin.length ? T(w5, f5) : P("The financial plan will be added once the school's work and financial plan is encoded.", { italic: true })];

  // ----- Chapter 6: MEA
  const w6 = [0.2, 0.12, 0.065, 0.06, 0.06, 0.06, 0.13, 0.09, 0.105].map((x) => Math.round(CWL * x)); w6.push(CWL - sumw(w6));
  const mid6 = { ...mid, size: 14 };
  const FR = (g) => (/^O2\.(1|15|16|17|18|19)$/.test(g.g) ? "BOSY, monthly, EOSY" : /^O4/.test(g.g) ? "Per assessment period" : /^SL/.test(g.g) ? "Annual" : "Quarterly");
  const ME = (g) => (/^O1/.test(g.g) ? "Quarterly SMEA; review of training, LAC and IPCRF records" : /^O2\.(1|2|15|16|17|18|19)$/.test(g.g) ? "Quarterly SMEA; validation of LIS enrolment and SF4 data" : /^O2\.(4|5|6|7|8)$/.test(g.g) ? "Quarterly SMEA; review of case records and minutes" : /^O2/.test(g.g) ? "Quarterly SMEA; ocular inspection and inventory check" : /^O3/.test(g.g) ? "Quarterly SMEA; Program Implementation Review (PIR)" : /^O4/.test(g.g) ? "Item analysis after every assessment; results reviewed in the SMEA" : "Annual review; Program Implementation Review (PIR)");
  const m6 = [HR([H("Strategic Objectives", w6[0], { rowSpan: 3, size: 14 }), H("KPIs", w6[1], { rowSpan: 3, size: 14 }), H("Baseline", w6[2], { rowSpan: 2, size: 14 }), H("Performance Targets", sumw(w6.slice(3, 6)), { span: 3, size: 14 }), H("MOVs", w6[6], { rowSpan: 3, size: 14 }), H("Frequency of Data Collection", w6[7], { rowSpan: 3, size: 14 }), H("Data Provider/ Handler", w6[8], { rowSpan: 3, size: 14 }), H("M & E Strategy", w6[9], { rowSpan: 3, size: 14 })], { header: true }),
    HR(["Basecamp 1", "Basecamp 2", "Basecamp 3"].map((t, k) => H(t, w6[3 + k], { size: 12 })), { header: true }), HR(["2024–2025", "2028", "2031", "2035"].map((t, k) => H(t, w6[2 + k], { size: 12 })), { header: true }),
    ...each((o, gs0) => { const gs = gs0.filter((g) => !g.na); return !gs.length ? [] : [span(ocT(o), w6, { fill: LAV, size: 16 }), ...gs.flatMap((g) => [span(`${g.g}. ${g.txt}`, w6, { fill: PEACH, size: 15 }), ...g.sos.filter((x) => !x.na).flatMap((x) => [
      HR([C([new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0, line: 240 }, children: [R(soName(x), { size: 14, bold: true }), R(x.txt, { size: 14 })] })], w6[0], { rowSpan: 2 }), C(x.kn, w6[1], { size: 14 }), C(x.bn, w6[2], mid6), ...[2, 3, 4].map((i, k) => C(x.n[i] || "—", w6[3 + k], mid6)), C(MOV(g.ids[0]), w6[6], { size: 13, rowSpan: 2 }), C(FR(g), w6[7], { size: 13, rowSpan: 2 }), C(lead(g), w6[8], { size: 13, rowSpan: 2 }), C(ME(g), w6[9], { size: 13, rowSpan: 2 })]),
      HR([C(x.kp, w6[1], { size: 14 }), C(x.bp, w6[2], mid6), ...[2, 3, 4].map((i, k) => C(x.p[i] || "—", w6[3 + k], { ...mid6, bold: true, fill: "F2F2F2" }))])])])]; })];
  smea = [H1("VI. Monitoring, Evaluation and Adjustment (MEA)"), P("The school monitors its targets every quarter. Results are reviewed in the SMEA and the Program Implementation Review, and strategies and activities are adjusted when targets are not on track.", { size: 20 }), T(w6, m6)];

  // ----- Chapter 7: risks
  const w7 = [0.3, 0.085, 0.085, 0.1, 0.09].map((x) => Math.round(CWL * x)); w7.push(CWL - sumw(w7));
  const LV = (n) => (n >= 15 ? "High" : n >= 8 ? "Medium" : "Low"), k7 = [HR(["Identified Risk", "Probability", "Impact", "Overall Risk Rating", "Level", "Mitigation Strategies"].map((t, k) => H(t, w7[k], { size: 15 })), { header: true })];
  let cntR = 0;
  k7.push(...each((o, gs) => { const seen = new Set(), rows = []; for (const g of gs) { const it = N.get(g); if (g.na || !it || !it.swot || !it.swot.T || seen.has(it.swot.T)) continue; seen.add(it.swot.T); cntR++;
    const pr = 2 + (seed("p" + it.id) % 3), im = 3 + (seed("i" + it.id) % 3), n = pr * im;
    rows.push(HR([C(it.swot.T.replace(/\bIF\b/g, "If").replace(/\bTHEN\b/g, "then"), w7[0], { size: 15 }), C(pr, w7[1], mid), C(im, w7[2], mid), C(n, w7[3], { ...mid, bold: true }), C(LV(n), w7[4], { ...mid, bold: true, fill: n >= 15 ? "FBE4D5" : n >= 8 ? "FFF2CC" : "E2EFDA" }), C(bl(stratOf(g).slice(0, 3), 15), w7[5])])); }
    return rows.length ? [span(ocT(o), w7, { fill: LAV, size: 16 }), ...rows] : []; }));
  risk = [H1("VII. Risk Management"), P("Each risk is rated by its probability and impact (1 lowest – 5 highest). The overall risk rating is probability × impact: 1–7 Low, 8–14 Medium, 15–25 High. The School Planning Team confirms the ratings.", { size: 20 }), cntR ? T(w7, k7) : P("No risks were listed.", { italic: true })];

  // ----- Certificates of Validation and Approval (the Division's forms)
  const dist = S.district ? (/^District/i.test(S.district) ? S.district : "District of " + S.district) : "____________________", CT = (t) => P(t, { align: AlignmentType.CENTER, bold: true, size: 30, color: SDO, before: 300, after: 360 }), J = (t) => P(t, { after: 220, indent: { firstLine: 720 } });
  const who1 = (n, p, w) => C([P(n || "____________________", { bold: true, size: 21, align: AlignmentType.CENTER, after: 0 }), P(p, { size: 18, align: AlignmentType.CENTER, after: 0 })], w, { noBorder: true });
  appCert = [H2("C. Certificate of Validation and Certificate of Approval"), CT("CERTIFICATE OF VALIDATION"),
    J(`This is to certify that the School Improvement Plan (SIP) for CY 2026–2035 of ${S.name}, under the ${dist}, has been reviewed, verified, and validated by the District Planning Team on ____________________.`),
    J("The validation covered the completeness and accuracy of the identified school improvement priorities, objectives, targets, Programs, Activities, and Projects (PAPs), and other relevant contents of the SIP, including their alignment with the Quality Basic Education Development Plan (QBEDP) and the Division Education Development Plan (DEDP)."),
    J("Following the evaluation and validation conducted, the District Planning Team hereby certifies that the School Improvement Plan has satisfactorily met the prescribed requirements and is hereby VALIDATED for implementation and subsequent monitoring."),
    J("This certification is issued upon the request of the concerned school as official documentation of the completed district-level validation of its School Improvement Plan."),
    J("Issued this _____ day of ______________ 2027 at __________________________, Aklan, Philippines."), P("", { after: 500 }),
    T([CWP], [HR([who1(S.psds, "Public Schools District Supervisor / Principal-in-Charge\nChairman, District Planning Team", CWP)])]), brk(),
    CT("CERTIFICATE OF APPROVAL"),
    J(`This is to certify that the School Improvement Plan (SIP) for CY 2026–2035 of ${S.name}, ${dist}, has undergone district-level review and validation and has been approved by the Public Schools District Supervisor.`),
    J("The submitted plan has also undergone final review and verification by the Division Planning and Research Section to ensure its completeness and alignment with the Quality Basic Education Development Plan (QBEDP) and the Division Education Development Plan (DEDP)."),
    P("Recommending Approval:", { before: 300, after: 560 }), T([CWP], [HR([who1("LUZ U. BANSON, EdD, CESO VI", "Assistant Schools Division Superintendent", CWP)])]),
    P("Approved:", { before: 500, after: 560 }), T([CWP], [HR([who1(!S.sds || /BUENAFE/i.test(S.sds) ? "FELICIANO C. BUENAFE Jr., PhD, CESO V" : S.sds, "Schools Division Superintendent", CWP)])])];

  // ----- Appendices: SWOT and Cross SWOT per objective
  const half2 = Math.floor(CWP / 2), hw = [half2, CWP - half2], hl = Math.floor(CWL / 2), lw = [hl, CWL - hl];
  const box = (g, W, cells, heads) => { const pn = codesOf(g).slice(0, 2).map(ppaFull).join("; "); return [span(`${g.g}. ${g.txt}`, W, { fill: PEACH, size: 16 }), span(`Name of PPA: ${pn || "School-initiated intervention"}`, W, { fill: "FFFFFF", size: 16 }),
    ...[0, 2].flatMap((k) => [HR([C(heads[k], W[0], { bold: true, fill: LBLUE, size: 16, align: AlignmentType.CENTER }), C(heads[k + 1], W[1], { bold: true, fill: LBLUE, size: 16, align: AlignmentType.CENTER })]), HR([cells[k], cells[k + 1]].map((t, j) => C([new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0, line: 240 }, children: swotRuns(t, { size: 16 }) })], W[j])))])]; };
  const sws = (W, heads, mk) => each((o, gs) => { const seen = new Set(), x = gs.filter((g) => !g.na && N.get(g) && N.get(g).swot && N.get(g).swot.S && !seen.has(N.get(g)) && seen.add(N.get(g))); return x.length ? [span(ocT(o), W, { fill: LAV }), ...x.flatMap((g) => box(g, W, mk(g, N.get(g).swot), heads))] : []; });
  const it2 = (x) => String(x || "").replace(/\bIF\b/g, "If").replace(/\bTHEN\b/g, "then");
  appSwot = [H1("Appendices"), H2("A. SWOT Analysis"), P("Strengths, weaknesses, opportunities and threats of the school for each strategic objective.", { size: 20 }), T(hw, sws(hw, ["Strengths", "Weaknesses", "Opportunities", "Threats"], (g, w) => [w.S, w.W, it2(w.O), it2(w.T)]))];
  const factOf = (x) => lc(stripDot(String(x || "").split(/,?\s*which (?:led|resulted) to/i)[0]).replace(/^(however|still),\s*/i, "")), cond = (x) => lc(stripDot(it2(x).replace(/^If\s+/i, "").split(/,?\s*then\s/i)[0]));
  appCross = [H2("B. Cross SWOT Analysis"), P("How the school uses its strengths and opportunities, improves its weaknesses, and prepares for threats.", { size: 20 }), T(lw, sws(lw, ["S–O (Growth)", "W–O (Improvement)", "S–T (Defense)", "W–T (Survival)"], (g, w) => { const st = stratOf(g).map((x) => lc(x)), at = (i) => st[i % st.length], pn = codesOf(g).map(ppaFull), via = (i) => (pn.length ? ` through ${pn[i % pn.length]}` : "");
    return [`Build on the strength that ${factOf(w.S)}, and use the opportunity when ${cond(w.O)}: ${at(0)}${via(0)}.`, `Improve the weakness that ${factOf(w.W)} with the support available when ${cond(w.O)}: ${at(1)}${via(1)}.`,
      `Rely on the strength that ${factOf(w.S)} so that the target is kept even if ${cond(w.T)}: ${at(2)}${via(0)}.`, `Lessen the weakness that ${factOf(w.W)} and prepare in case ${cond(w.T)}: ${st.length > 3 ? at(3) : "review the plan in the quarterly SMEA and adjust the activities"}${st.length > 3 ? via(1) : ""}.`]; }))];
}

// ================================================================ header / footer per major part
const partHeader = (no, title, W) => new Header({ children: [T([1300, W - 1300], [HR([
  C([new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [new TextRun({ text: no, font: FONT, size: 44, bold: true, color: "FFFFFF" })] })], 1300, { fill: SDO, noBorder: true, v: VerticalAlign.CENTER, pad: { top: 40, bottom: 40, left: 40, right: 40 } }),
  C([new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: GOLD, space: 2 } }, children: [new TextRun({ text: "  " + title, font: FONT, size: 28, bold: true, color: SDO }), new TextRun({ text: `     ${short}`, font: FONT, size: 16, italics: true, color: GREY })] })], W - 1300, { noBorder: true, v: VerticalAlign.BOTTOM }),
])]), new Paragraph({ spacing: { after: 0 }, children: [] })] });
const partFooter = (W) => new Footer({ children: [T([700, W - 1500, 800], [HR([
  C([new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [image("seal", 30, 30)] })], 700, { fill: SDO, noBorder: true, v: VerticalAlign.CENTER, pad: { top: 20, bottom: 20, left: 20, right: 20 } }),
  C([new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: `  ${YEARS}  `, font: FONT, size: 18, bold: true, color: GOLD }), new TextRun({ text: "School Improvement Plan", font: FONT, size: 18, color: "FFFFFF" }), new TextRun({ text: `  •  ${short}`, font: FONT, size: 15, italics: true, color: "D9E2F3" })] })], W - 1500, { fill: SDO, noBorder: true, v: VerticalAlign.CENTER }),
  C([new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 22, bold: true, color: "FFFFFF" })] })], 800, { fill: SDO2, noBorder: true, v: VerticalAlign.CENTER }),
])])] });
const plainFooter = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18, color: GREY })] })] });
const part = (no, title, children, land) => ({ properties: { page: land ? landscape : portrait }, headers: { default: partHeader(no, title, land ? CWL : CWP) }, footers: { default: partFooter(land ? CWL : CWP) }, children });

const coverPage = { size: { ...A4, orientation: PageOrientation.PORTRAIT }, margin: { top: 360, bottom: 300, left: 360, right: 360, header: 0, footer: 0 } };
const doc = new Document({
  creator: S.head || short, title: `${S.name} – School Improvement Plan ${YEARS} (Book 3)`,
  features: { updateFields: true },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] }] },
  styles: {
    default: { document: { run: { font: FONT, size: BODY } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 30, bold: true, color: SDO }, paragraph: { spacing: { before: 120, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 25, bold: true, color: SDO }, paragraph: { spacing: { before: 200, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 23, bold: true, color: "2F5496" }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  sections: [
    { properties: { page: coverPage }, children: [coverTbl] },
    { properties: { page: portrait }, children: coverBack },
    { properties: { page: portrait }, children: coverStory },
    { properties: { page: portrait }, footers: { default: plainFooter }, children: [...ack, brk(), ...toc] },
    part("01", "DepEd Vision, Mission and Core Values", vmv),
    part("02", "Executive Summary", exec),
    part("03", "School's Current Situation", cur),
    part("04", "Improvement Plan", imp, true),
    part("05", "Financial Plan", fin, true),
    part("06", "Monitoring, Evaluation and Adjustment", smea, true),
    part("07", "Risk Management Plan", risk, true),
    part("A", "Appendices: SWOT Analysis", appSwot),
    part("B", "Appendices: Cross SWOT Analysis", appCross, true),
    part("C", "Appendices: Validation and Planning Team", [...appCert, brk(), ...appTeam]),
  ],
});
const blob = await Packer.toBlob(doc);
return { blob, est };
}
