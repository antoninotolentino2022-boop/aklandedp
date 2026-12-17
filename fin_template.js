// Financial plan: Excel template for schools to fill, and the importer.

const FIN_COLS = ["Level", "Project (as named in the Projects list)", "QBEDP indicator / SIP objective", "Expected output",
  "Performance indicator", "Physical 2025", "Physical 2026", "Physical 2027", "Physical 2028",
  "Amount 2025 (₱)", "Amount 2026 (₱)", "Amount 2027 (₱)", "Amount 2028 (₱)", "Source of fund", "Origin (SIP or NEW)"];
const FIN_FIRST = 7;

async function makeFinTemplate(state) {
  const wb = new ExcelJS.Workbook();
  const S = state.school;
  const head = (ws, title, widths) => {
    widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.getCell("A1").value = title; ws.getCell("A1").font = { name: XFONT, bold: true, size: 14 };
    ws.getCell("A2").value = `${S.name || "School"} • School ID ${S.id || ""}`; ws.getCell("A2").font = { name: XFONT, italic: true, size: 10 };
  };
  // instructions
  const wi = wb.addWorksheet("How to fill");
  head(wi, "SIX-YEAR WORK AND FINANCIAL PLAN – HOW TO FILL THIS TEMPLATE", [110]);
  [
    "1. Copy your SIP 2023–2028 Work and Financial Plan into the sheet 'Financial Plan', one output per row.",
    "2. Years: 2025 = Year 3 of the SIP; 2026, 2027 and 2028 = Years 4 to 6. Copy the SIP figures without changing them.",
    "3. Leave a cell blank when the SIP has no figure; it will print as NDA (No Data Available).",
    "4. Level: Elementary, JHS, SHS or All. Project: pick from the list (it comes from the Projects tab of the app). A new name becomes a new project.",
    "5. Rows of the same project and level that follow each other are grouped as one project block.",
    "6. Origin: SIP for lines copied from the SIP; NEW for new projects proposed by the School Planning Team (2025 stays blank).",
    "7. Optional sheet 'AIP': fill it only if you have the AIP for the plan year. Each line should name the SIP project it serves.",
    "8. Save, then upload this file in the app (Financial Plan tab).",
    "",
    "Example row (do not type it in the Financial Plan sheet):",
    "Elementary | Project BASA | Stage 1 reading (SO3.3) | Conducted pre- and post-reading assessment | Number of assessments conducted | 2 | 2 | 2 | 2 | 2000 | 2000 | 2500 | 2500 | MOOE | SIP",
  ].forEach((t, k) => { const c = wi.getCell(4 + k, 1); c.value = t; c.font = { name: XFONT, size: 11, bold: t.startsWith("Example") }; c.alignment = { wrapText: true }; });

  // lists
  const wl = wb.addWorksheet("Lists");
  const projects = (state.ppas || []).map((p) => p.name);
  projects.forEach((p, k) => (wl.getCell(k + 1, 1).value = p));
  ["Elementary", "JHS", "SHS", "All"].forEach((p, k) => (wl.getCell(k + 1, 2).value = p));
  ["SIP", "NEW"].forEach((p, k) => (wl.getCell(k + 1, 3).value = p));
  wl.state = "hidden";

  // financial plan
  const ws = wb.addWorksheet("Financial Plan");
  head(ws, "SIX-YEAR WORK AND FINANCIAL PLAN (2025–2028 columns)", [12, 30, 30, 34, 28, 10, 10, 10, 10, 13, 13, 13, 13, 16, 10]);
  ws.getCell("A3").value = "Fill from row 7. Blank = NDA. Amounts in pesos, numbers only."; ws.getCell("A3").font = { name: XFONT, italic: true, size: 10, color: { argb: "FFC00000" } };
  FIN_COLS.forEach((t, j) => {
    const c = ws.getCell(FIN_FIRST - 1, j + 1);
    c.value = t; c.font = { name: XFONT, bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + (state.theme.main || "1F3864") } };
    c.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
  });
  ws.getRow(FIN_FIRST - 1).height = 42;
  ws.views = [{ state: "frozen", ySplit: FIN_FIRST - 1, xSplit: 2 }];
  for (let r = FIN_FIRST; r < FIN_FIRST + 400; r++) {
    ws.getCell(r, 1).dataValidation = { type: "list", allowBlank: true, formulae: ["Lists!$B$1:$B$4"] };
    if (projects.length) ws.getCell(r, 2).dataValidation = { type: "list", allowBlank: true, showErrorMessage: false, formulae: [`Lists!$A$1:$A$${projects.length}`] };
    ws.getCell(r, 15).dataValidation = { type: "list", allowBlank: true, formulae: ["Lists!$C$1:$C$2"] };
    for (let c = 10; c <= 13; c++) ws.getCell(r, c).numFmt = "#,##0.00";
  }
  // keep what the school already imported
  (state.finRows || []).forEach((row, k) => row.forEach((v, j) => { if (v !== null && v !== undefined && v !== "") ws.getCell(FIN_FIRST + k, j + 1).value = v; }));

  // AIP
  const wa = wb.addWorksheet("AIP");
  head(wa, "ANNUAL IMPLEMENTATION PLAN (optional)", [30, 30, 36, 12, 14, 14, 14, 34]);
  wa.getCell("A3").value = "AIP year:"; wa.getCell("B3").value = state.aipYear || "";
  ["Program / Project", "Output", "Activity", "Physical target", "MOOE (₱)", "SEF (₱)", "Others (₱)", "Linked SIP project"].forEach((t, j) => {
    const c = wa.getCell(FIN_FIRST - 1, j + 1);
    c.value = t; c.font = { name: XFONT, bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + (state.theme.main || "1F3864") } };
    c.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
  });
  (state.aip || []).forEach((a, k) => [a.proj, a.output, a.act, a.phys, a.mooe, a.sef, a.oth, a.link].forEach((v, j) => (wa.getCell(FIN_FIRST + k, j + 1).value = v)));
  wb.worksheets.forEach((w) => w.eachRow((r) => r.eachCell((c) => { if (!c.font || !c.font.name) c.font = { name: XFONT, size: 10 }; })));
  wb.views = [{ activeTab: 2 }];
  return new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function cellVal(c) {
  let v = c.value;
  if (v && typeof v === "object") {
    if ("result" in v) v = v.result;
    else if (v.richText) v = v.richText.map((t) => t.text).join("");
    else if (v.text) v = v.text;
  }
  return v === undefined ? null : v;
}

async function readFinWorkbook(file) {
  const wb = new ExcelJS.Workbook();
  const buf = await file.arrayBuffer();
  try { await wb.xlsx.load(buf); }
  catch (e) {   // saved as .xls, .ods or another Excel version: convert first
    const X = await sheetLib();
    await wb.xlsx.load(X.write(X.read(new Uint8Array(buf), { type: "array" }), { type: "array", bookType: "xlsx" }));
  }
  const ws = wb.getWorksheet("Financial Plan");
  if (!ws) throw new Error("The file has no sheet named 'Financial Plan'. Download the template from the app and fill it in.");
  const rows = [];
  for (let r = FIN_FIRST; r <= ws.rowCount; r++) {
    const row = FIN_COLS.map((_, j) => cellVal(ws.getCell(r, j + 1)));
    if (row.slice(1, 13).every((v) => v === null || v === "")) continue;
    rows.push(row);
  }
  const aip = [];
  let aipYear = "";
  const wa = wb.getWorksheet("AIP");
  if (wa) {
    aipYear = cellVal(wa.getCell("B3")) || "";
    for (let r = FIN_FIRST; r <= wa.rowCount; r++) {
      const v = Array.from({ length: 8 }, (_, j) => cellVal(wa.getCell(r, j + 1)));
      if (!v[0] && !v[2]) continue;
      const n = (x) => Number(String(x ?? 0).replace(/[₱,\s]/g, "")) || 0;
      aip.push({ proj: String(v[0] || ""), output: String(v[1] || ""), act: String(v[2] || ""), phys: String(v[3] ?? ""), mooe: n(v[4]), sef: n(v[5]), oth: n(v[6]), link: String(v[7] || "") });
    }
  }
  return { rows, aip, aipYear: String(aipYear) };
}

// group template rows into financial-plan blocks; creates projects that are not yet in the list
function finFromRows(state, rows) {
  const fin = [];
  const fund = (a, b) => {
    const seen = [];
    for (const x of [a, b]) for (let t of String(x || "").split(/[,/;]/)) { t = t.trim(); if (t === "Donation") t = "Donations"; if (t && !seen.includes(t)) seen.push(t); }
    return seen.join(", ");
  };
  const num = (v) => (v === null || v === "" ? null : Number(String(v).replace(/[₱,\s]/g, "")) || 0);
  const txt = (v) => (v === null || v === "" ? null : String(v));
  let cur = null;
  for (const r of rows) {
    const level = txt(r[0]) || "All", pname = (txt(r[1]) || "Unnamed project").trim(), origin = /new/i.test(r[14] || "") ? "NEW" : /aip/i.test(r[14] || "") ? "AIP" : "SIP";
    let p = state.ppas.find((x) => x.name === pname) || state.ppas.find((x) => (typeof normName === "function" ? normName(x.name) === normName(pname) : x.name.toLowerCase() === pname.toLowerCase()));
    if (!p) {
      p = { code: nextCode(state), name: pname, acr: "", status: origin === "NEW" ? "New (proposed)" : "Continue (SIP 2023–2028)", outcome: 2, lead: "", desc: "" };
      state.ppas.push(p);
    }
    const out = [txt(r[3]) || "", txt(r[4]) || "", [5, 6, 7, 8].map((j) => txt(r[j])), [9, 10, 11, 12].map((j) => num(r[j]))];
    if (cur && cur.level === level && cur.code === p.code && cur.origin === origin) {
      cur.entry[6].push(out); cur.entry[7] = fund(cur.entry[7], r[13]);
      continue;
    }
    const ind = `${level === "All" ? "All levels" : level}: ${txt(r[2]) || ""}`;
    const obj = origin === "SIP" ? "As stated in the SIP 2023–2028." : origin === "AIP" ? "As stated in the Annual Implementation Plan." : "New project proposed by the School Planning Team.";
    const entry = [Number(p.outcome) || 2, ind, p.code, null, obj, origin, [out], fund("", r[13])];
    fin.push(entry);
    cur = { level, code: p.code, origin, entry };
  }
  return fin;
}
