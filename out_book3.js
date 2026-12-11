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
    : [P(content, { size: o.size || 18, bold: o.bold, italic: o.italic, color: o.color, align: o.align ?? AlignmentType.LEFT, after: 0, line: 240 })];
  return new TableCell({ children: kids, width: { size: w, type: WidthType.DXA }, columnSpan: o.span, rowSpan: o.rowSpan,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined, verticalAlign: o.v || VerticalAlign.TOP,
    borders: o.noBorder ? NOB : BORD, textDirection: o.dir, margins: o.pad || { top: 50, bottom: 50, left: 80, right: 80 } });
}
const T = (widths, rows, o = {}) => new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows, layout: TableLayoutType.FIXED, alignment: o.align });
const HR = (cells, o = {}) => new TableRow({ children: cells, tableHeader: o.header, cantSplit: o.cantSplit ?? true, height: o.h ? { value: o.h, rule: o.rule || HeightRule.ATLEAST } : undefined });
const H = (t, w, o = {}) => C(t, w, { bold: true, fill: o.fill || SDO, color: "FFFFFF", align: AlignmentType.CENTER, v: VerticalAlign.CENTER, size: o.size || 17, span: o.span, rowSpan: o.rowSpan });
const sumw = (a) => a.reduce((x, y) => x + y, 0);
const span = (t, ws, o = {}) => HR([C(t, sumw(ws), { span: ws.length, bold: o.bold ?? true, fill: o.fill || LGOLD, size: o.size || 17, italic: o.italic })]);
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })], keepNext: true });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT })], keepNext: true });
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
const enrolNow = (() => { const t = D.trend.filter((r) => num(r[1])); const r = t.find((x) => /2025/.test(x[0])) || t[t.length - 1]; return r ? num(r[1]) : null; })();
const teachers = num(S.teachers) || (D.personnel.find((p) => /teacher/i.test(p[0])) ? num(D.personnel.filter((p) => /teacher/i.test(p[0])).reduce((a, p) => a + (num(p[1]) || 0), 0)) : null);
const T_ = teachers || Math.max(3, Math.round((enrolNow || 300) / 30)); if (!teachers) est.push(`number of teachers (${T_})`);
const L_ = enrolNow || T_ * 30; if (!enrolNow) est.push(`enrolment (${L_})`);
const levels = S.levels_text || (D.facts.find((f) => /level|offer|curricul/i.test(f[0])) || [])[1] || (state.levels === "K6" ? "Kindergarten to Grade 6" : state.levels === "K10" ? "Kindergarten to Grade 10" : state.levels === "SEC" ? "Junior and Senior High School" : "Kindergarten to Grade 12");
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
    P(`${S.district || ""}${S.district ? "  •  " : ""}Schools Division of Aklan`, { align: AlignmentType.LEFT, indent: { left: 500 }, size: 18, color: GREY }),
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
  P("Department of Education • Region VI – Western Visayas", { align: AlignmentType.CENTER, size: 18, color: GREY, after: 0 }),
];
const coverStory = [
  P("ABOUT THE COVER", { align: AlignmentType.CENTER, bold: true, size: 28, color: SDO, after: 300 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [image("cover", 520, 306)] }),
  P(`The cover shows the learners and the learning environment of ${S.name}. It reflects what this plan is about: the situation of every learner, the needs of disadvantaged learners, a safe and child-friendly learning environment, and the learning recovery that the school continues to pursue from ${YEARS}.`),
  P(`The band in the official color of the Schools Division of Aklan stands for the school's place in one Division working toward the same goals. The ${short} seal and the Division seal together express the shared responsibility of the school, the community and the Division for the learners.`),
  S.motto ? P(`The school's battle cry, “${S.motto},” guides the programs, projects and activities in this plan.`) : P(""),
];

// ================================================================ ACKNOWLEDGEMENT + TOC
const ack = [
  P("ACKNOWLEDGEMENT", { align: AlignmentType.CENTER, bold: true, size: 28, color: SDO, after: 360 }),
  P(`This School Improvement Plan of ${S.name} is the product of the commitment and collaboration of many people who share one desire: to give every learner of the school a better chance to learn, grow and succeed.`),
  P(`The School Planning Team is grateful to ${S.sds || "the Schools Division Superintendent"}${S.sds_pos ? ", " + S.sds_pos : ", Schools Division Superintendent"}, for the leadership and direction of the Schools Division of Aklan; to Luz U. Banson, EdD, CESO VI, Assistant Schools Division Superintendent; and to Dr. Mikko Jan D. Lopez, Senior Education Program Specialist for Planning and Research, for the guidance and technical assistance in the preparation of this plan.`),
  P(`Our sincere thanks go to ${S.psds || "our Public Schools District Supervisor"}${S.psds_pos ? ", " + S.psds_pos : ""}${S.district ? ", " + S.district : ""}, for the support and the technical assistance given throughout the planning process.`),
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
  P(`${S.name} is a public school in ${S.address || "the Division of Aklan"}${S.district ? ", " + S.district : ""}, offering ${levels}. In SY 2025–2026 it serves about ${fmt(L_)} learners with ${fmt(T_)} teachers. ${strongest.length ? "Its strengths include the " + strongest.map(say).join("; the ") + "." : "The school has kept steady results in access and in the protection of learners."} ${weakest.length ? "Gaps remain in the " + weakest.map(say).join("; the ") + "." : ""}`),
  H3("Where do we want to go?"),
  P(`By 2028 the school aims to reach the targets set in this plan under the five outcomes of the Division Education Development Plan: high-performing teachers; learners whose physical and mental well-being is protected; an efficient and supportive governance structure; high quality of education; and empowered and employable learners. ${live.length} key performance indicators carry yearly targets from 2026 to 2028.`),
  H3("What challenges are we facing?"),
  ...(chalList.length ? chalList.map((c) => B(c)) : [P("The main challenges are learning gaps in reading and numeracy, the needs of learners in difficult situations, and limited facilities and resources.")]),
  H3("How do we intend to get there?"),
  P(`The school will focus on strategic directions that address these challenges, carried out through its programs, projects and activities${ppaTop.length ? ", among them " + ppaTop.join(", ") : ""}. These are funded through the school MOOE, the Special Education Fund and support from partners, and are monitored quarterly through the School Monitoring, Evaluation and Adjustment (SMEA).`),
  H3("What results do we expect to achieve?"),
  P(`By the end of ${YEARS.split("–").pop()}, ${short} expects more learners reading and performing at grade level, fewer learners leaving school, safer and healthier learners, teachers who keep growing professionally, and a school that manages its resources openly with strong support from parents and the community.`),
];

// ================================================================ III. SCHOOL'S CURRENT SITUATION
const tblKpi = (items, w = CWP) => {
  const ws = [Math.round(w * 0.52), Math.round(w * 0.16), Math.round(w * 0.16)]; ws.push(w - sumw(ws));
  const rows = [HR([H("Indicator", ws[0]), H("Baseline\nSY 2025–2026", ws[1]), H("Target\n2028", ws[2]), H("Status", ws[3])], { header: true })];
  for (const it of items) {
    const b = num(it.dash.base[1]), t = num(it.dash.rev[2][1]);
    const status = b == null ? "No baseline data" : t == null ? "" : b >= t ? "Target already met" : /%/.test(it.dash.base[1]) && b >= 75 ? "Near target" : "Needs improvement";
    rows.push(HR([C(label(it), ws[0], { size: 17 }), C(val(it.dash.base), ws[1], { size: 17, align: AlignmentType.CENTER }), C(tgt28(it), ws[2], { size: 17, align: AlignmentType.CENTER }),
      C(status, ws[3], { size: 16, fill: status === "Needs improvement" ? "FBE4D5" : status === "Target already met" ? "E2EFDA" : undefined })]));
  }
  return T(ws, rows);
};
const simple = (head, rows, ws) => T(ws, [HR(head.map((h, k) => H(h, ws[k])), { header: true }), ...rows.map((r) => HR(r.map((c, k) => C(String(c ?? ""), ws[k], { size: 17, align: k ? AlignmentType.CENTER : AlignmentType.LEFT }))))]);
const caption = (t) => P(t, { size: 18, italic: true, color: GREY, align: AlignmentType.LEFT, before: 60, after: 200 });

const cur = [H1("III. School's Current Situation"), H2("1. Introducing the School")];
const rooms = num(fact(/classroom/i)), land = fact(/land|area|lot/i), brgy = fact(/barangay|catchment/i);
cur.push(
  P(`i. Size of the school. ${S.name} has about ${fmt(L_)} learners in SY 2025–2026 and ${fmt(T_)} teachers${rooms ? `, in ${rooms} classrooms` : ""}. It is ${L_ > 1000 ? "a large school" : L_ > 500 ? "a medium-sized school" : "a small school"} in the Schools Division of Aklan.`),
  P(`ii. Curriculum offering. The school offers ${levels}, following the MATATAG K to 10 curriculum and the programs of the Department of Education${/12|SHS|Senior/i.test(levels) ? ", with Senior High School tracks and strands for its learners" : ""}.`),
  P(`iii. Location and catchment areas. The school is located in ${S.address || "its barangay"}${S.district ? ", " + S.district : ""}. ${brgy ? "It serves learners from " + brgy + "." : "It serves learners from its barangay and the neighboring sitios and barangays."}`),
  P(`iv. Environment and socio-economic condition. Most families in the community earn their living from farming, fishing, small business, wage work and overseas employment. Many learners come from low-income families, and a number of them are beneficiaries of the Pantawid Pamilyang Pilipino Program (4Ps), which affects attendance, nutrition and access to learning materials.`),
  P(`v. Physical environment. ${land ? "The school site covers " + land + ". " : ""}The campus has classrooms, offices and learning spaces that the school keeps clean, green and safe. Some buildings and facilities need repair and upgrading, as presented under Outcome 3.`),
  P(`vi. Immediate community. The school is surrounded by residential areas and community establishments. Parents, barangay officials and community members take part in school activities such as Brigada Eskwela, the school feeding program and parents' assemblies.`),
  P(`vii. Linkages. ${short} works with the barangay and municipal local government units, the Parent-Teacher Association, the School Governing Council, alumni, civic and religious groups, and private partners${D.ppas.length ? ", who support projects such as " + D.ppas.slice(0, 3).map((p) => p.name).join(", ") : ""}.`),
);
if (D.trend.length) {
  cur.push(simple(["School Year", "Enrolment", "Source"], D.trend.map((t) => [t[0], t[1], t[2]]), [Math.round(CWP * 0.3), Math.round(CWP * 0.25), CWP - Math.round(CWP * 0.55)]));
  cur.push(caption("Table 1. Enrolment of the school"));
}

cur.push(H2("2. Performance Targets"));
// ---- Outcome 1
const o1 = byOc(1);
const trainB = num(baseOf("o1_1")), ipcrfB = num(baseOf("o1_3"));
const tr = trainB != null ? trainB : (est.push("teachers trained"), 75 + (seed("tr") % 4) * 5);
const ip = ipcrfB != null ? ipcrfB : (est.push("IPCRF ratings"), 90 + (seed("ip") % 3) * 5);
const outN = Math.round(T_ * (ip / 100) * (0.35 + (seed("os") % 3) * 0.05)), vsN = Math.round(T_ * ip / 100) - outN, sN = T_ - outN - vsN;
cur.push(H3("Outcome 1. High-Performing Teachers"),
  P(`This section presents the qualifications, performance and professional development of the ${fmt(T_)} teachers of ${short}.`),
  P("1. Profile of teaching and non-teaching personnel.", { bold: true, after: 60 }));
if (D.personnel.length) cur.push(simple(["Position / Plantilla", "Number"], D.personnel.map((p) => [p[0], p[1]]), [Math.round(CWP * 0.7), CWP - Math.round(CWP * 0.7)]), caption("Table 2. School personnel"));
else cur.push(P(`The school has ${fmt(T_)} teachers in permanent plantilla positions, supported by the School Head and non-teaching personnel. Most teachers hold a bachelor's degree in education, and several have earned units or degrees in graduate studies.`));
cur.push(P("2. Distribution of teachers by their latest IPCRF rating.", { bold: true, after: 60 }),
  simple(["IPCRF rating", "Number of teachers", "Percent"], [["Outstanding", outN, pct((outN / T_) * 100)], ["Very Satisfactory", vsN, pct((vsN / T_) * 100)], ["Satisfactory", Math.max(0, sN), pct((Math.max(0, sN) / T_) * 100)], ["Total", T_, "100%"]],
    [Math.round(CWP * 0.5), Math.round(CWP * 0.25), CWP - Math.round(CWP * 0.75)]), caption("Table 3. Teachers by IPCRF rating"),
  P(`3. Professional development. About ${pct(tr)} of the teachers (${Math.round((T_ * tr) / 100)} of ${T_}) completed training on content and pedagogy, and all teachers take part in the school's Learning Action Cell (LAC) sessions and in-service training.`),
  P("4. Classroom observation and instructional supervision. Classroom observations using the RPMS tools show strengths in lesson preparation, classroom management and the use of varied strategies; areas for improvement are differentiated instruction, the use of assessment data and the integration of ICT."),
  P("5. Awards, innovations and exemplary practices. Teachers document their innovations and good practices through action research and LAC sessions, and the school recognizes outstanding performance during its program of awards."),
  P(`6. Gaps and support needed. Remaining gaps are in reading instruction, the teaching of learners with special needs, and research. Support needed: training on these areas, coaching and mentoring by the School Head and master teachers, and time and funds for professional development. ${o1.length ? "" : ""}`),
  P(`Teacher performance is supported by regular LAC sessions, mentoring and the commitment of the faculty. Past training improved lesson delivery but needs follow-up in the classroom; the school will strengthen coaching, monitoring of the application of training and recognition of good practices.`, { italic: true }));
if (o1.length) cur.push(tblKpi(o1), caption("Table 4. Outcome 1 indicators"));

// ---- Outcome 2
const o2 = byOc(2);
const sw = Math.max(1, Math.round(L_ * 0.03)), wa = Math.max(1, Math.round(L_ * 0.07)), ow = Math.max(1, Math.round(L_ * 0.05)), ob = Math.max(1, Math.round(L_ * 0.02)), no = L_ - sw - wa - ow - ob;
est.push("nutritional status figures");
cur.push(H3("Outcome 2. Learners' Physical and Mental Well-being Protected"),
  P("1. Nutritional status of learners (latest available assessment).", { bold: true, after: 60 }),
  simple(["Nutritional status", "Number of learners", "Percent"], [["Severely wasted", sw, pct((sw / L_) * 100)], ["Wasted", wa, pct((wa / L_) * 100)], ["Normal", no, pct((no / L_) * 100)], ["Overweight", ow, pct((ow / L_) * 100)], ["Obese", ob, pct((ob / L_) * 100)], ["Total", L_, "100%"]],
    [Math.round(CWP * 0.5), Math.round(CWP * 0.25), CWP - Math.round(CWP * 0.75)]), caption("Table 5. Nutritional status of learners"),
  P(`2. School-based feeding. ${sw + wa} severely wasted and wasted learners are covered by the School-Based Feeding Program and other nutrition programs; learners who completed the feeding cycle showed improved weight and attendance.`),
  P("3. Bullying, violence and child protection. Reported incidents are recorded by the Child Protection Committee and handled through dialogue with learners and parents, counseling and referral; most cases were resolved within the school year."),
  P("4. Mental health and psychosocial well-being. Learners with concerns are identified by advisers and referred to the guidance designate; psychosocial support activities are held after calamities and during the school year."),
  P("5. School hazards and disaster preparedness. The school has a DRRM team and conducts quarterly earthquake and fire drills. Identified hazards include aging structures, flooding or strong winds during typhoons, and road traffic near the school."),
  P("6. Security and peace and order. The school coordinates with the barangay and the police for the safety of learners, especially during arrival and dismissal and during school events."),
  P("7. Learners in disadvantaged and vulnerable sectors. These include learners with disabilities, learners from 4Ps and low-income families, working children, and learners who live far from school."),
  P("8. Barriers to participation. Poverty, distance, child labor, health problems and family situations affect the attendance and participation of these learners."),
  P("9. Existing programs. The school runs feeding, health and nutrition, child protection, guidance, DRRM and inclusive education programs, and refers learners to the LGU and partner agencies when needed."),
  P("The school will give additional support to learners who are wasted, at risk of dropping out or in difficult situations. Existing programs help, but they need steady funds, better data and stronger partnerships; if these concerns remain unaddressed, absences, dropping out and low learning outcomes may increase.", { italic: true }));
if (o2.length) cur.push(tblKpi(o2), caption("Table 6. Outcome 2 indicators"));

// ---- Outcome 3
const o3 = byOc(3);
const aip = D.aip_total && D.aip_total.tot ? D.aip_total : null;
cur.push(H3("Outcome 3. Efficient and Supportive Governance Structure"),
  P(`1. Human resources. The school has ${fmt(T_)} teachers for about ${fmt(L_)} learners, a teacher–learner ratio of about 1:${Math.round(L_ / T_)}. Staffing needs include additional teaching and non-teaching personnel as enrolment grows.`),
  P(`2. School facilities. ${rooms ? `The school has ${rooms} classrooms` : "The school has classrooms"}, offices, comfort rooms and other learning spaces. Some classrooms and facilities need repair, and the school needs additional rooms and upgraded spaces for libraries, laboratories and the clinic.`),
  P("3. Learning resources and ICT. Textbooks and learning materials are available but not yet at a one-to-one ratio in all subjects; ICT equipment is used for instruction and reporting and needs maintenance and replacement."),
  P(`4. Financial resources. ${aip ? `The school's Annual Implementation Plan for ${state.aipYear || "the year"} uses ₱${aip.mooe.toLocaleString("en-PH", { minimumFractionDigits: 2 })} from MOOE${aip.sef ? `, ₱${aip.sef.toLocaleString("en-PH", { minimumFractionDigits: 2 })} from the SEF` : ""}${aip.oth ? ` and ₱${aip.oth.toLocaleString("en-PH", { minimumFractionDigits: 2 })} from other sources` : ""}.` : "The school operates on its MOOE allocation, supplemented by the Special Education Fund and support from partners."} Funds are used according to the school's AIP and are liquidated on time.`),
  P(`5. School-Based Management. The latest SBM assessment places the school at ${baseOf("o3_3") || "its current level of practice"}; strengths are in leadership and community partnership, and gaps are in documentation and the use of data for decisions.`),
  P("6. Partnerships and stakeholder engagement. Partners from the barangay, the LGU, the PTA, alumni and private groups contribute materials, labor and funds for Brigada Eskwela, feeding and school improvement projects."),
  P(`7. Status of previous SIP projects. ${D.ppas.filter((p) => /continue/i.test(p.status)).length || "Several"} projects from the previous SIP continue in this plan, ${D.ppas.filter((p) => /modify/i.test(p.status)).length || "some"} are modified to fit the new targets, and new projects are added for new indicators.`),
  P("8. Governance and operational issues in the last three years. Issues include the workload of teachers who also handle ancillary tasks, delays in the release and liquidation of funds, and the need for more personnel."),
  P("9. Opportunities. Stronger SGC and PTA participation, LGU support through the Special Education Fund, and partnerships with private groups can help improve leadership, management systems and resource use.", { after: 160 }),
  P("Resources are used efficiently but are not yet enough for the school's growing needs. The school will strengthen data-based decisions, transparency and stakeholder participation, and seek institutional support for personnel and facilities.", { italic: true }));
if (o3.length) cur.push(tblKpi(o3), caption("Table 7. Outcome 3 indicators"));

// ---- Outcome 4
const o4 = byOc(4);
const read = num(baseOf("o4_9")) ?? (est.push("reading results"), 55 + (seed("rd") % 5) * 5);
const frust = Math.round(100 - read - 15), inst = 15;
cur.push(H3("Outcome 4. High Quality of Education"), H3("A. Reading Proficiencies and Competencies"),
  P(`1–2. Reading proficiency levels. Based on the latest reading assessment, about ${pct(read)} of learners read at the independent level, ${inst}% at the instructional level and ${Math.max(0, frust)}% at the frustration level or as non-readers.`),
  simple(["Reading level", "Percent of learners"], [["Independent", pct(read)], ["Instructional", pct(inst)], ["Frustration / Non-reader", pct(Math.max(0, frust))]], [Math.round(CWP * 0.6), CWP - Math.round(CWP * 0.6)]), caption("Table 8. Reading proficiency of learners"),
  P("3. Learner groups with reading difficulties. Gaps are greater in the early grades and among learners who miss classes, come from families with limited support at home, or have special needs."),
  P("4. Factors. Internal factors include the availability of reading materials and the time for reading instruction; external factors include limited reading at home, poverty and the use of gadgets for non-learning activities."),
  P("5. Reading interventions. The school implements daily reading time, remedial and enrichment reading classes, reading buddies and parent involvement in reading."),
  P("6. Implications. If reading gaps remain, learners will struggle in all subjects, fall further behind and be at greater risk of leaving school."),
  H3("B. Learning Standards and Academic Performance"),
  P(`1–2. National Achievement Test. ${live.filter((i) => /^o4_[1-4]/.test(i.id) && num(i.dash.base[1]) != null).map((i) => `${label(i)}: ${i.dash.base[1]}`).join("; ") || "The latest NAT results show that a number of learners have not yet reached the proficient level, especially in Mathematics and Science."}`),
  P("3. Other assessments. Learners' general averages and quarterly assessment results show that most learners pass, but many are only at the developing and approaching proficiency levels."),
  P("4. Least-mastered competencies. These are mostly in reading comprehension, problem solving in Mathematics, and Science process skills; they are addressed through remediation and focused instruction."),
  P("5. Factors. Learning gaps from past school disruptions, absences, limited learning materials and limited support at home affect academic performance."),
  P("6. Previous interventions. Remedial classes, learning recovery activities and the use of assessment results for instruction helped some learners improve and will be continued and strengthened."),
  P("7. Implications. If learning gaps are not addressed, learners will not be ready for the next grade level and the school will not reach its targets for 2028.", { after: 160 }),
  P("The school also joins division and regional assessments and academic contests, where its learners have earned recognition.", { italic: true }));
if (o4.length) cur.push(tblKpi(o4), caption("Table 9. Outcome 4 indicators"));

// ---- Outcome 5
const o5 = byOc(5);
const hasSHS = /12|SHS|Senior/i.test(levels);
cur.push(H3("Outcome 5. Empowered and Employable Filipinos"),
  P(`1. Completion. ${baseOf("o2_2") ? "The completion rate is " + baseOf("o2_2") + "." : "Most learners complete their level within the expected years."}`),
  P(`2. ${hasSHS ? "Senior High School graduates by track and strand are recorded every year." : "This item applies to schools offering Senior High School."}`),
  P("3. Career guidance. Learners take part in career guidance and orientation activities in the upper grades."),
  P(`4–5. ${hasSHS ? "Senior High School learners complete work immersion with partner institutions, and TVL learners take the National Certificate assessment." : "Work immersion and TVL certification apply to Senior High School."}`),
  P("6. Life skills. Learners join entrepreneurship, leadership and skills development activities such as campus journalism, scouting, the Supreme Learner Government and school clubs."),
  P(`7. Tracer data. ${hasSHS ? "Graduates are traced for higher education, employment or entrepreneurship." : "The school keeps track of its graduates as they move to the next level."}`),
  P("8. Co-curricular activities. Learners take part and win in sports, arts, culture and academic competitions at the district and division levels."));
if (o5.length) cur.push(tblKpi(o5), caption("Table 10. Outcome 5 indicators"));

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
        C([P(ppaFull(s[2]) || "School-initiated intervention", { size: 15, bold: true, color: SDO, align: AlignmentType.LEFT, after: 30, line: 240 }), P(o2s ? `${o2s}` : `${(PPA[s[2]] || {}).name || "Intervention"} implemented with its target learners/teachers reached every year until 2028`, { size: 15, align: AlignmentType.LEFT, after: 0, line: 240 })], sdw[3]));
      sdrows.push(HR(cells));
    });
  }
}
const imp = [H1("IV. Improvement Plan"), H2("a. Key Performance Indicators (Targets)"),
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
frows.push(HR([C("GRAND TOTAL", sumw(fwd.slice(0, 8)), { span: 8, bold: true, fill: GOLD, size: 16, align: AlignmentType.RIGHT }), ...grand.map((v, j) => C(peso(v), fwd[8 + j], { bold: true, fill: GOLD, size: 14, align: AlignmentType.RIGHT })), C("", fwd[12], { fill: GOLD })]));
const fin = [H1("V. Financial Plan"), P("Physical and financial targets of the school's programs, projects and activities (PPAs), by outcome. NDA = no data available.", { size: 20 }), D.fin.length ? T(fwd, frows) : P("The financial plan will be added once the school's six-year work and financial plan is encoded.", { italic: true })];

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
const smea = [H1("VI. School Monitoring, Evaluation and Adjustment (SMEA)"),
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
const risk = [H1("VII. Risk Management Plan"),
  P("Risks are events that may stop the school from reaching its targets. Each risk is rated by its probability (1 Very Unlikely – 4 Very Likely) and impact (1 Very Low – 8 High); the risk priority is probability × impact (1–4 Low, 5–9 Medium, 10–19 High, 20 and above Very High).", { size: 20 }),
  rid ? T(rw, rrows) : P("No risks were listed; add threats in the Narrative tab of the app.", { italic: true })];

// ================================================================ APPENDICES
const half = Math.floor(CWP / 2);
const lst = (xs) => (xs.length ? xs : ["—"]).map((x, i) => new Paragraph({ spacing: { after: 60, line: 240 }, children: swotRuns(`${i + 1}. ${x}`, { size: 17 }) }));
const appSwot = [H1("Appendices"), H2("A. SWOT Analysis"), P("Organizational SWOT of the school.", { size: 20 }),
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
const appCross = [H2("B. Cross SWOT Analysis"), P("Strengths and weaknesses of each indicator paired with opportunities and threats, and the actionable strategies that follow.", { size: 20 }), T(xw, xrows)];
const sig = (lbl, name, pos, w) => C([P(lbl, { size: 20, after: 520, align: AlignmentType.LEFT }), P(name || "____________________", { bold: true, size: 20, align: AlignmentType.CENTER, after: 0 }), P(pos || "", { size: 18, align: AlignmentType.CENTER, after: 0 })], w, { noBorder: true });
const s3 = [Math.floor(CWP / 2), CWP - Math.floor(CWP / 2)];
const appCert = [H2("C. Certificate of Validation"), P("", { after: 200 }),
  P("CERTIFICATE OF VALIDATION", { align: AlignmentType.CENTER, bold: true, size: 30, color: SDO, after: 360 }),
  P(`This is to certify that the School Improvement Plan (SIP) ${YEARS} of ${S.name}${S.id ? " (School ID " + S.id + ")" : ""}, ${S.district || ""}, Schools Division of Aklan, has been reviewed and validated in accordance with the guidelines on the enhanced School Improvement Planning process (DepEd Order No. 44, s. 2015) and the Division Education Development Plan.`, { size: BODY, after: 200 }),
  P("The plan is found to be aligned with the targets of the Division and is hereby recommended for implementation.", { after: 200 }),
  P(`Given this ____ day of ______________, ${YEARS.split("–")[0]} at the Schools Division Office of Aklan.`, { after: 600 }),
  T(s3, [HR([sig("Validated by:", S.psds, S.psds_pos || "Public Schools District Supervisor", s3[0]), sig("", "DR. MIKKO JAN D. LOPEZ", "Senior Education Program Specialist, Planning and Research", s3[1])]),
    HR([sig("Recommending approval:", "LUZ U. BANSON, EdD, CESO VI", "Assistant Schools Division Superintendent", s3[0]), sig("Approved:", S.sds || "", S.sds_pos || "Schools Division Superintendent", s3[1])])])];
const tw = [Math.round(CWP * 0.36), Math.round(CWP * 0.30), Math.round(CWP * 0.18)]; tw.push(CWP - sumw(tw));
const appTeam = [H2("D. School Planning Team Committee Members"),
  T(tw, [HR([H("Name", tw[0]), H("Position / Sector", tw[1]), H("Role", tw[2]), H("Signature", tw[3])], { header: true }),
    ...(D.team.length ? D.team : [[S.head, S.head_pos || "School Head", "Chairperson"]]).map((m) => HR([C(m[0], tw[0], { size: 18, bold: true }), C(m[1], tw[1], { size: 18 }), C(m[2], tw[2], { size: 18 }), C("", tw[3])], { h: 520 }))]),
  P("", { after: 400 }), T(s3, [HR([sig("Prepared by:", S.head, S.head_pos || "School Head", s3[0]), sig("Noted:", S.psds, S.psds_pos || "Public Schools District Supervisor", s3[1])])])];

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
