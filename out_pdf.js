// Book 2 as PDF (browser, jsPDF + AutoTable). The pages are drawn from the Excel SIP workbook the app makes, sheet by sheet,
// in the order of the Division template, so the PDF has the same parts, columns, merged cells, colours and cell borders:
// School Profile, Dashboard, Stock Taking, SWOT Analysis, SWOT Matrix, Identification of Challenges, Strategic Directions
// and Interventions, Financial Plan, AIP, PPA Directory. File name: "<Elementary|Integrated School|Secondary>_<School Name>.pdf".

let PDF_READY = null;
function pdfKit() {
  if (!PDF_READY) PDF_READY = (async () => {
    if (!(window.jspdf && window.jspdf.jsPDF)) await loadScript(libPath("jspdf.umd.min.js"));
    if (!(window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable)) await loadScript(libPath("jspdf.plugin.autotable.min.js"));
    if (!window.PDF_FONTS) await loadScript(libPath("fonts_pdf.js"));
    return window.jspdf.jsPDF;
  })().catch((e) => { PDF_READY = null; throw e; });
  return PDF_READY;
}

// "Elementary_Camanci Sur Elementary School.pdf", "Integrated School_Laguinbanua Integrated School.pdf"
function book2PdfName() {
  const s = state.school, off = typeof officialSchool === "function" ? officialSchool(s.id) : null;
  let name = s.name || (off && off[1]) || s.short || "School";
  if (off && typeof schoolType === "function" && schoolType(off[1]) === schoolType(name)) name = off[1];   // the Division's spelling
  if (name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s\-(])([a-zñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The|Sa|Ng|De|Del)\b/g, (m) => m.toLowerCase()).replace(/^([a-z])/, (m) => m.toUpperCase());
  const ty = typeof schoolType === "function" ? schoolType(name) : "";
  const kind = ty === "IS" ? "Integrated School" : ty === "HS" ? "Secondary" : ty === "ES" ? "Elementary"
    : { K6: "Elementary", K10: "Integrated School", K12: "Integrated School", SEC: "Secondary" }[state.levels] || "Elementary";
  return `${kind}_${name}`.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() + ".pdf";
}

const PDF_PARTS = [
  [/^school profile$/i, "PART I. SCHOOL PROFILE"],
  [/^dashboard$/i, "PART II. REDP MIDTERM REVIEW – SCHOOL DASHBOARD"],
  [/^stock taking/i, "PART III. STOCK TAKING OF EXISTING PPAs"],
  [/^swot analysis$/i, "PART IV. SWOT ANALYSIS"],
  [/^swot matrix$/i, "PART IV. SWOT ANALYSIS – ORGANIZATIONAL SWOT MATRIX"],
  [/^identification of challenge/i, "PART V. IDENTIFICATION OF KEY AND IMMEDIATE CHALLENGES"],
  [/^strategic intervention/i, "PART VI. STRATEGIC DIRECTIONS AND INTERVENTIONS"],
  [/^financial plan$/i, "PART VII. FINANCIAL PLAN (PHYSICAL AND FINANCIAL TARGETS)"],
  [/^aip/i, "ANNEX. ANNUAL IMPLEMENTATION PLAN"],
  [/^ppa directory$/i, "PART VIII. DIRECTORY OF PPAs AND ACRONYMS"],
];

// ---- one worksheet as rows of cells (merges, styles, values; simple SUM formulas worked out)
function pdfSheetGrid(ws) {
  const nCol = ws.columnCount, nRow = ws.rowCount;
  const span = {};   // "r,c" of a merge's first cell → [rows, cols]; covered cells are skipped
  const covered = new Set();
  const addr = (a) => { const m = a.match(/^([A-Z]+)(\d+)$/); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return [+m[2], c]; };
  for (const rg of (ws.model && ws.model.merges) || []) {
    const [a, b] = rg.split(":"); const [r1, c1] = addr(a), [r2, c2] = addr(b);
    span[r1 + "," + c1] = [r2 - r1 + 1, c2 - c1 + 1];
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(r + "," + c);
  }
  const memo = {};
  const num = (r, c, depth = 0) => {
    const k = r + "," + c; if (k in memo) return memo[k];
    const v = ws.getCell(r, c).value; let out = 0;
    if (typeof v === "number") out = v;
    else if (v && typeof v === "object" && v.formula !== undefined) out = depth > 50 ? 0 : evalF(v.formula, depth + 1);
    else if (v && typeof v === "object" && typeof v.result === "number") out = v.result;
    else if (typeof v === "string" && /^[\d,.]+$/.test(v.trim())) out = parseFloat(v.replace(/,/g, "")) || 0;
    return (memo[k] = out);
  };
  const evalF = (f, depth) => {
    let s = String(f).replace(/^=/, "");
    s = s.replace(/SUM\(([A-Z]+\d+):([A-Z]+\d+)\)/gi, (m, a, b) => { const [r1, c1] = addr(a.toUpperCase()), [r2, c2] = addr(b.toUpperCase()); let t = 0; for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) t += num(r, c, depth); return "(" + t + ")"; });
    s = s.replace(/\b([A-Z]+)(\d+)\b/g, (m, a, b) => "(" + num(+b, addr(a + b)[1], depth) + ")");
    if (!/^[\d+\-*/().\s]*$/.test(s)) return 0;
    try { return Function('"use strict";return (' + (s || 0) + ")")() || 0; } catch (e) { return 0; }
  };
  const fmtNum = (x, fmt) => {
    if (/0\.00/.test(fmt || "")) return x === 0 && /"-"/.test(fmt) ? "-" : Number(x).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100);
  };
  const text = (cell) => {
    const v = cell.value;
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return fmtNum(v, cell.numFmt);
    if (v instanceof Date) return v.toLocaleDateString("en-PH");
    if (typeof v === "object") {
      if (v.richText) return v.richText.map((t) => t.text).join("");
      if (v.formula !== undefined) return fmtNum(num(+cell.row, +cell.col), cell.numFmt);
      if (v.text) return String(v.text);
      return "";
    }
    return String(v);
  };
  const rows = [];
  for (let r = 1; r <= nRow; r++) {
    const row = [];
    for (let c = 1; c <= nCol; c++) {
      if (covered.has(r + "," + c)) continue;
      const cell = ws.getCell(r, c), sp = span[r + "," + c] || [1, 1];
      const fill = cell.fill && cell.fill.fgColor && cell.fill.fgColor.argb ? cell.fill.fgColor.argb.slice(-6) : "";
      const f = cell.font || {}, al = cell.alignment || {}, b = cell.border || {};
      row.push({ c, r, rs: sp[0], cs: sp[1], t: text(cell), fill, bold: !!f.bold, italic: !!f.italic, size: f.size || 11,
        color: f.color && f.color.argb ? f.color.argb.slice(-6) : "000000", h: al.horizontal || "left", v: al.vertical || "top",
        border: !!(b.top || b.left || b.bottom || b.right) });
    }
    rows.push(row);
  }
  const widths = []; for (let c = 1; c <= nCol; c++) widths.push(ws.getColumn(c).width || 9);
  return { rows, widths };
}

const hexRgb = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
function u8ToDataUrl(u8) {
  if (!u8) return null;
  const png = u8[0] === 0x89 && u8[1] === 0x50;
  let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { url: `data:image/${png ? "png" : "jpeg"};base64,` + btoa(s), fmt: png ? "PNG" : "JPEG" };
}

async function buildBook2Pdf(D, IMG, wb) {
  const JsPDF = await pdfKit();
  const doc = new JsPDF({ orientation: "landscape", unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("LibSans-R.ttf", PDF_FONTS.regular); doc.addFont("LibSans-R.ttf", "LibSans", "normal");
  doc.addFileToVFS("LibSans-B.ttf", PDF_FONTS.bold); doc.addFont("LibSans-B.ttf", "LibSans", "bold");
  doc.setFont("LibSans", "normal");
  const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight(), M = 24;
  const S = D.school, seal = u8ToDataUrl(IMG && IMG.seal), cover = u8ToDataUrl(IMG && IMG.cover);
  const main = hexRgb((D.theme && D.theme.main) || "1F3864");
  const schoolLine = `${S.name || ""}  •  School ID ${S.id || "—"}`;

  // ---- cover page
  doc.setFillColor(...main); doc.rect(0, 0, PW, 8, "F"); doc.rect(0, PH - 8, PW, 8, "F");
  if (seal) try { doc.addImage(seal.url, seal.fmt, PW / 2 - 40, 34, 80, 80); } catch (e) {}
  const ctr = (t, y, size, bold, col) => { doc.setFont("LibSans", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...(col || [0, 0, 0])); doc.text(String(t), PW / 2, y, { align: "center", maxWidth: PW - 2 * M - 40 }); };
  ctr("Republic of the Philippines", 132, 10); ctr("Department of Education", 145, 11, true); ctr(`${S.region || "Region VI – Western Visayas"}  •  ${S.division || "Schools Division of Aklan"}`, 158, 10);
  ctr(S.name || "", 196, 22, true, main);
  ctr(`${S.address || ""}${S.district ? "  •  " + S.district : ""}  •  School ID ${S.id || "—"}`, 216, 10);
  ctr("DEDP-ALIGNED SCHOOL IMPROVEMENT PLAN 2026–2028", 252, 16, true);
  ctr("BOOK 2 – REDP MIDTERM REVIEW", 272, 13, true, main);
  ctr("Dashboard  •  Stock Taking  •  SWOT Analysis  •  Identification of Challenges  •  Strategic Directions and Interventions  •  Financial Plan", 290, 9);
  if (cover) try { const w = 380, h = 160; doc.addImage(cover.url, cover.fmt, PW / 2 - w / 2, 306, w, h); } catch (e) {}
  ctr(`${S.head || ""}${S.head_pos ? ", " + S.head_pos : ""}`, 492, 11, true);
  ctr(S.cover_line || "", 506, 9);
  ctr(`${S.plan_period || "2026–2028"}  •  Baseline ${S.baseline_sy || "SY 2025–2026"}`, 520, 8, false, [90, 90, 90]);

  // ---- the parts, sheet by sheet
  const names = wb.worksheets.map((w) => w.name);
  const order = [];
  for (const [re] of PDF_PARTS) for (const n of names) if (re.test(n) && !order.includes(n)) order.push(n);
  let lastPart = "";
  for (const name of order) {
    const ws = wb.getWorksheet(name), part = (PDF_PARTS.find(([re]) => re.test(name)) || [])[1] || name;
    const { rows, widths } = pdfSheetGrid(ws);
    const isHead = (row) => row.some((x) => x.fill && !/^ffffff$/i.test(x.fill) && x.color.toLowerCase() === "ffffff" && x.t);   // white text on a dark fill
    let h0 = rows.findIndex(isHead);
    let h1 = h0; if (h0 >= 0) { while (h1 + 1 < rows.length && rows[h1 + 1].length && isHead(rows[h1 + 1])) h1++; }
    // a header's merged rows must stay inside the header
    if (h0 >= 0) for (let r = h0; r <= h1; r++) for (const x of rows[r]) h1 = Math.max(h1, r + x.rs - 1);
    const first = rows.findIndex((row) => row.some((x) => x.border));
    const titleEnd = h0 >= 0 ? h0 : first >= 0 ? first : 0;
    const titles = rows.slice(0, titleEnd).map((row) => row.map((x) => x.t).filter(Boolean).join("   ")).filter((t) => t && !/^QBEDP, REDP AND DEDP/i.test(t));
    const head = h0 >= 0 ? rows.slice(h0, h1 + 1) : [];
    const body = rows.slice(h0 >= 0 ? h1 + 1 : titleEnd).filter((row) => row.some((x) => x.t || x.fill));
    if (!head.length && !body.length) continue;
    // column widths: Excel character widths scaled to the page; the font follows the scale
    const avail = PW - 2 * M, totalW = widths.reduce((a, b) => a + b, 0) || 1;
    const k = avail / totalW, colW = widths.map((w) => w * k);
    const fsz = (size) => Math.max(5.2, Math.min(10, size * Math.min(1, k / 7.2) * 1.02));
    const cellOf = (x) => ({
      content: x.t, colSpan: x.cs, rowSpan: x.rs,
      styles: { font: "LibSans", fontStyle: x.bold ? "bold" : "normal", fontSize: fsz(x.size), textColor: hexRgb(x.color),
        fillColor: x.fill && !/^ffffff$/i.test(x.fill) ? hexRgb(x.fill) : false, halign: x.h === "centerContinuous" ? "center" : ["left", "center", "right"].includes(x.h) ? x.h : "left",
        valign: x.v === "middle" ? "middle" : x.v === "bottom" ? "bottom" : "top", lineWidth: x.border ? 0.4 : 0, lineColor: [127, 127, 127] },
    });
    doc.addPage();
    let y = M + 18;
    if (part !== lastPart) {
      doc.setFont("LibSans", "bold"); doc.setFontSize(12); doc.setTextColor(...main); doc.text(part, M, y); y += 14;
      lastPart = part;
    }
    doc.setFont("LibSans", "normal"); doc.setFontSize(8); doc.setTextColor(60, 60, 60);
    for (const t of titles.slice(0, 3)) { doc.text(t, M, y, { maxWidth: avail }); y += 10; }
    doc.autoTable({
      startY: y + 2, margin: { left: M, right: M, top: M + 18, bottom: M + 6 }, tableWidth: avail,
      head: head.map((row) => row.map(cellOf)), body: body.map((row) => row.map(cellOf)),
      showHead: "everyPage", rowPageBreak: "avoid", theme: "plain",
      styles: { font: "LibSans", cellPadding: 2, overflow: "linebreak", lineColor: [127, 127, 127], minCellHeight: 8 },
      columnStyles: Object.fromEntries(colW.map((w, i) => [i, { cellWidth: w }])),
    });
  }

  // ---- header and footer on every page after the cover
  const n = doc.internal.getNumberOfPages();
  for (let p = 2; p <= n; p++) {
    doc.setPage(p);
    doc.setDrawColor(...main); doc.setLineWidth(1.2); doc.line(M, M + 6, PW - M, M + 6);
    if (seal) try { doc.addImage(seal.url, seal.fmt, M, M - 14, 16, 16); } catch (e) {}
    doc.setFont("LibSans", "bold"); doc.setFontSize(8); doc.setTextColor(...main);
    doc.text(S.name || "", M + 20, M - 2);
    doc.setFont("LibSans", "normal"); doc.setTextColor(90, 90, 90);
    doc.text("DEDP-Aligned School Improvement Plan 2026–2028 – Book 2", PW - M, M - 2, { align: "right" });
    doc.setFontSize(7);
    doc.text(schoolLine, M, PH - 12);
    doc.text(`Page ${p} of ${n}`, PW - M, PH - 12, { align: "right" });
  }
  return doc.output("blob");
}
