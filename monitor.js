// Division monitoring (administrators): every public school of SDO Aklan, its SIP progress, by district.

// short progress summary saved with each school's work
function progressMeta() {
  let sip = 0, set = 0, tot = 0;
  try {
    for (const i of struct()) {
      const t = state.targets[i.id]; if (!t) continue;
      if (t.src === "NA") continue;
      tot++; if (t.src === "SIP") sip++;
      if ((t.vals || []).some((v) => String(v || "").trim())) set++;
    }
  } catch (e) {}
  return {
    sip, set, tot,
    ppas: (state.ppas || []).length, fin: (state.fin || []).length, team: (state.team || []).length,
    head: !!state.school.head, made: state.made || "", madeBy: state.madeBy || "", submitted: state.submitted || "",
  };
}

let MON = { rows: null, district: "", status: "", q: "", at: null };

function monStatus(r) { return !r.updated ? "none" : (r.meta && r.meta.submitted) ? "sub" : (r.meta && r.meta.made) ? "done" : "prog"; }
const MON_LABEL = { none: "Not started", prog: "In progress", done: "Files created", sub: "Submitted" };
const fmtDT = (s) => s ? new Date(s).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

async function monLoad() {
  const j = await api("list");
  const byId = {}; for (const r of j.schools || []) byId[String(r.school)] = r;
  const rows = AKLAN_SCHOOLS.map(([id, name, district]) => Object.assign({ school: id, name, district, updated: "", by: "", meta: null }, byId[id] || {}, { name, district }));
  for (const r of j.schools || []) if (!AKLAN_SCHOOLS.some((s) => s[0] === String(r.school))) rows.push(Object.assign({ district: "Other" }, r));   // schools added later by the admin
  MON.rows = rows; MON.at = new Date();
}

async function viewMonitor(m) {
  m.append(h("h2", {}, "Division monitoring – DEDP SIP 2026–2028"));
  const box = h("div", {}, h("p", { class: "muted" }, "Loading the schools…"));
  m.append(box);
  try { if (!MON.rows || Date.now() - MON.at > 60e3) await monLoad(); }
  catch (e) { box.innerHTML = ""; box.append(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
  drawMonitor(box);
}

function drawMonitor(box) {
  box.innerHTML = "";
  const rows = MON.rows, st = (r) => monStatus(r);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const count = (list) => ({ all: list.length, none: list.filter((r) => st(r) === "none").length, prog: list.filter((r) => st(r) === "prog").length, done: list.filter((r) => st(r) === "done").length, sub: list.filter((r) => st(r) === "sub").length });
  const scope = rows.filter((r) => !MON.district || r.district === MON.district);
  const c = count(scope);

  // summary cards (click to filter)
  const card = (key, label, n) => h("div", { class: "k" + (MON.status === key ? " sel" : ""), onclick: () => { MON.status = MON.status === key ? "" : key; drawMonitor(box); } }, h("b", {}, String(n)), label);
  box.append(h("p", { class: "muted" }, `${MON.district || "All districts"} • updated ${fmtDT(MON.at)} `,
    h("button", { class: "tiny", onclick: async () => { MON.at = 0; box.innerHTML = "<p class='muted'>Refreshing…</p>"; await monLoad(); drawMonitor(box); } }, "Refresh"), " ",
    h("button", { class: "tiny", onclick: () => monExcel() }, "Download Excel report")),
    h("div", { class: "mon-cards" }, card("", "Schools", c.all), card("sub", "Submitted", c.sub), card("done", "Files created", c.done), card("prog", "In progress", c.prog), card("none", "Not started", c.none),
      h("div", { class: "k" }, h("b", {}, pct(c.sub, c.all) + "%"), "Submitted")),
    h("p", { class: "muted" }, "Submitted = the school clicked “I have submitted” after uploading in the Division's Google Form. Check the form's responses to confirm the files."));

  // by district
  const dists = [...new Set(rows.map((r) => r.district))].sort((a, b) => (a === "Other") - (b === "Other") || a.localeCompare(b));
  const dt = h("table", { class: "mon" }, h("tr", {}, ...["District", "Schools", "Submitted", "Files created", "In progress", "Not started", "Submitted %"].map((x) => h("th", {}, x))));
  for (const d of dists) {
    const k = count(rows.filter((r) => r.district === d));
    dt.append(h("tr", { class: "clk" + (MON.district === d ? " cur" : ""), onclick: () => { MON.district = MON.district === d ? "" : d; drawMonitor(box); } },
      h("td", {}, h("b", {}, d)), h("td", {}, String(k.all)), h("td", {}, String(k.sub)), h("td", {}, String(k.done)), h("td", {}, String(k.prog)), h("td", {}, String(k.none)),
      h("td", {}, h("div", { class: "bar", title: pct(k.sub, k.all) + "% submitted" }, h("i", { style: `width:${pct(k.sub, k.all)}%` })))));
  }
  const tot = count(rows);
  dt.append(h("tr", {}, h("td", {}, h("b", {}, "Division")), h("td", {}, h("b", {}, String(tot.all))), h("td", {}, h("b", {}, String(tot.sub))), h("td", {}, h("b", {}, String(tot.done))), h("td", {}, h("b", {}, String(tot.prog))), h("td", {}, h("b", {}, String(tot.none))), h("td", {}, pct(tot.sub, tot.all) + "% submitted")));
  box.append(h("div", { class: "card" }, h("h3", {}, "By district"), h("p", { class: "muted" }, "Click a district to see its schools; click it again to see all."), dt));

  // schools
  const q = h("input", { placeholder: "Search school or School ID", value: MON.q, style: "width:260px" });
  q.oninput = () => { MON.q = q.value; fill(); };
  const sel = h("select", {}, h("option", { value: "" }, "All districts"), ...dists.map((d) => h("option", { value: d, selected: MON.district === d }, d)));
  sel.onchange = () => { MON.district = sel.value; drawMonitor(box); };
  const tb = h("table", { class: "mon" });
  function fill() {
    tb.innerHTML = "";
    tb.append(h("tr", {}, ...["District", "School ID", "School", "Status", "SIP targets read", "Targets set", "Projects", "Last saved", "Saved by", "Files created", "Submitted", ""].map((x) => h("th", {}, x))));
    const needle = MON.q.trim().toLowerCase();
    const list = scope.filter((r) => (!MON.status || st(r) === MON.status) && (!needle || (r.name + " " + r.school).toLowerCase().includes(needle)))
      .sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
    for (const r of list) {
      const s = st(r), mt = r.meta || {};
      tb.append(h("tr", {},
        h("td", {}, r.district), h("td", {}, r.school), h("td", {}, r.name),
        h("td", {}, h("span", { class: "badge " + s }, MON_LABEL[s])),
        h("td", {}, r.updated ? String(mt.sip ?? "") : ""), h("td", {}, r.updated && mt.tot ? `${mt.set}/${mt.tot}` : ""), h("td", {}, r.updated ? String(mt.ppas ?? "") : ""),
        h("td", {}, fmtDT(r.updated)), h("td", {}, r.by || ""), h("td", {}, fmtDT(mt.made)), h("td", {}, fmtDT(mt.submitted)),
        h("td", {}, h("button", { class: "tiny", onclick: async () => { if (r.updated) return openCloudSchool(r.school, r.name); await openCloudSchool(r.school, r.name, true); go("quick"); toast(`${r.name}: upload its SIP (and AIP), then Read and analyze.`); } }, r.updated ? "Open" : "Make files"))));
    }
    if (!list.length) tb.append(h("tr", {}, h("td", { colspan: 12, class: "muted" }, "No schools match.")));
    cnt.textContent = `${list.length} school${list.length === 1 ? "" : "s"}`;
  }
  const cnt = h("span", { class: "muted" });
  box.append(h("div", { class: "card" }, h("h3", {}, "Schools"),
    h("div", { class: "row" }, sel, " ", q, " ", cnt),
    h("p", { class: "muted" }, "Open = see or continue the school's work. Make files = start the school's SIP from its uploaded files (Make the files tab)."),
    h("div", { style: "max-height:560px;overflow:auto" }, tb)));
  fill();
}

async function monExcel() {
  const wb = new ExcelJS.Workbook(); wb.creator = "DEDP SIP Builder";
  const ws = wb.addWorksheet("Monitoring", { views: [{ state: "frozen", ySplit: 4 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  const F = { name: "Arial", size: 10 };
  ws.mergeCells("A1:K1"); ws.getCell("A1").value = "Schools Division of Aklan – DEDP SIP 2026–2028 Monitoring"; ws.getCell("A1").font = { name: "Arial", size: 14, bold: true };
  ws.mergeCells("A2:K2"); ws.getCell("A2").value = `As of ${fmtDT(MON.at)}${MON.district ? " • District: " + MON.district : ""}`; ws.getCell("A2").font = F;
  const head = ["District", "School ID", "School", "Status", "SIP targets read", "Targets set", "Projects", "Last saved", "Saved by", "Files created", "Submitted"];
  ws.getRow(4).values = head; ws.getRow(4).font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(4).eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3864" } }; c.alignment = { wrapText: true, vertical: "middle" }; });
  const list = MON.rows.filter((r) => !MON.district || r.district === MON.district).sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  list.forEach((r, i) => {
    const mt = r.meta || {}, s = monStatus(r);
    const row = ws.getRow(5 + i);
    row.values = [r.district, r.school, r.name, MON_LABEL[s], r.updated ? mt.sip ?? "" : "", r.updated && mt.tot ? `${mt.set}/${mt.tot}` : "", r.updated ? mt.ppas ?? "" : "", fmtDT(r.updated), r.by || "", fmtDT(mt.made), fmtDT(mt.submitted)];
    row.font = F;
    row.getCell(4).fill = { type: "pattern", pattern: "solid", fgColor: { argb: s === "sub" ? "FFB2F2BB" : s === "done" ? "FFD3F9D8" : s === "prog" ? "FFFFF3BF" : "FFF1F3F5" } };
  });
  [16, 10, 46, 14, 10, 10, 9, 20, 16, 20, 20].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.autoFilter = { from: "A4", to: `K${4 + list.length}` };
  // summary by district
  const sm = wb.addWorksheet("By district");
  sm.getRow(1).values = ["District", "Schools", "Submitted", "Files created", "In progress", "Not started", "% submitted"];
  sm.getRow(1).font = { name: "Arial", size: 10, bold: true };
  const dists = [...new Set(MON.rows.map((r) => r.district))].sort();
  dists.forEach((d, i) => {
    const rr = i + 2;
    sm.getRow(rr).values = [d, { formula: `COUNTIF(Monitoring!A:A,A${rr})` }, { formula: `COUNTIFS(Monitoring!A:A,A${rr},Monitoring!D:D,"Submitted")` }, { formula: `COUNTIFS(Monitoring!A:A,A${rr},Monitoring!D:D,"Files created")` }, { formula: `COUNTIFS(Monitoring!A:A,A${rr},Monitoring!D:D,"In progress")` }, { formula: `COUNTIFS(Monitoring!A:A,A${rr},Monitoring!D:D,"Not started")` }, { formula: `IF(B${rr}=0,0,C${rr}/B${rr})` }];
    sm.getRow(rr).font = F; sm.getCell(`G${rr}`).numFmt = "0%";
  });
  const tr = dists.length + 2;
  sm.getRow(tr).values = ["Division", { formula: `SUM(B2:B${tr - 1})` }, { formula: `SUM(C2:C${tr - 1})` }, { formula: `SUM(D2:D${tr - 1})` }, { formula: `SUM(E2:E${tr - 1})` }, { formula: `SUM(F2:F${tr - 1})` }, { formula: `IF(B${tr}=0,0,C${tr}/B${tr})` }];
  sm.getRow(tr).font = { name: "Arial", size: 10, bold: true }; sm.getCell(`G${tr}`).numFmt = "0%";
  [18, 10, 11, 13, 12, 12, 12].forEach((w, i) => (sm.getColumn(i + 1).width = w));
  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `DEDP SIP Monitoring ${MON.district || "SDO Aklan"} ${new Date().toISOString().slice(0, 10)}.xlsx`);
}
