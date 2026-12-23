// Reading a finished Book 2 (the DEDP SIP Excel workbook: Dashboard, SWOT Analysis, SWOT MATRIX, Identification of Challenge,
// Strategic Intervention, Financial Plan, PPA Directory, School Profile, Stock Taking) back into the app, so that Book 3 uses
// exactly what the school submitted. Works with workbooks made by this app and with the Division template filled in by hand.

const b2s = (v) => {
  if (v && typeof v === "object" && !(v instanceof Date)) v = v.error != null ? v.error : v.result !== undefined ? v.result : v.richText ? v.richText.map((t) => t.text).join("") : v.text != null ? v.text : "";
  return v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).replace(/\r/g, "").trim();
};
const b2norm = (s) => b2s(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const b2sheet = (sheets, re) => sheets.find((s) => re.test(s.name));
const b2strip = (s) => b2s(s).replace(/^\d+[.)]\s*/, "");

function isBook2Workbook(sheets) {
  const d = b2sheet(sheets, /^dashboard$/i);
  if (!d) return false;
  const txt = d.grid.slice(0, 12).flat().map(b2s).join(" ");
  // the baseline header can show "#VALUE!" when its formula broke in the school's copy of the template
  const base = /BASELINE/i.test(txt) || (/#VALUE!|#REF!/.test(txt) && /Phase\s*2/i.test(txt) && /Original/i.test(txt) && /Revised/i.test(txt));
  return /KPIs?/i.test(txt) && base && /2026/.test(txt) && (sheets.some((s) => /swot/i.test(s.name)) || /REDP|MIDTERM|DEDP/i.test(txt));
}

// ---------------------------------------------------------------- Dashboard rows
function b2DashRows(grid) {
  const hr = grid.findIndex((r) => r.some((c) => /^KPIs?$/i.test(b2s(c))));
  if (hr < 0) return [];
  const H = grid[hr].map(b2s), kc = H.findIndex((c) => /^KPIs?$/i.test(c)), nc = Math.max(0, kc - 1);
  let bc = H.findIndex((c) => /BASELINE/i.test(c));
  if (bc < 0) bc = H.findIndex((c, k) => k > kc && /^#(VALUE|REF)!$/.test(c));   // broken baseline header in the school's template
  const find = (rows, re, from = 0) => { for (const r of rows) { const row = (grid[r] || []).map(b2s); const i = row.findIndex((c, k) => k >= from && re.test(c)); if (i >= 0) return i; } return -1; };
  const sub = [hr, hr + 1, hr + 2, hr + 3];
  const years = ["2026", "2027", "2028"].map((y) => {
    const ys = find(sub, new RegExp("^" + y + "\\b"), bc + 1); if (ys < 0) return null;
    let rc = find(sub, /^revised/i, ys); if (rc < 0 || rc > ys + 4) rc = find(sub, /^original/i, ys); if (rc < 0 || rc > ys + 4) rc = ys;
    return rc;
  });
  const rem = find([hr], /^remarks/i), b2 = find(sub, /basecamp\s*2/i), b3 = find(sub, /basecamp\s*3/i);
  let start = hr + 1; while (start < grid.length && start < hr + 6 && grid[start].map(b2s).some((c) => /^(original|revised|targets|no\. of|physical target|2026|2027|2028)/i.test(c))) start++;
  const out = []; let oc = 0, gno = "", gtitle = "";
  for (let r = start; r < grid.length; r++) {
    const row = grid[r].map(b2s);
    if (!row.some(Boolean)) continue;
    const text = row[kc], no = row[nc];
    const merged = text && row[bc] === text, full = row.filter(Boolean);
    const om = row.join(" ").match(/Outcome\s*#?\s*(\d)/i);
    if (om && !/^\d/.test(no) && (merged || full.every((x) => x === full[0]))) { oc = +om[1]; continue; }   // an outcome heading (merged across, or in one cell)
    if (merged && /strategic levers?/i.test(text)) { oc = 6; continue; }
    if (/^(legend|note)/i.test(row[0] || text)) continue;
    const val = (c) => (c < 0 ? "" : row[c]);
    const num = (c) => { if (c < 0) return ""; let v = grid[r][c]; if (v && typeof v === "object" && !(v instanceof Date)) v = v.result !== undefined ? v.result : v; if (v instanceof Date && v.getUTCFullYear() < 1901) v = Math.round((v - Date.UTC(1899, 11, 30)) / 864e5); return v; };   // 0 shown as a date → 0
    const pct = /^percentage/i.test((/^\d+$/.test(no) ? text : gtitle) || "");
    const cell = (cc, vc) => { let v = num(vc); if (typeof v === "number" && (pct ? v >= 0 && v <= 1 : v > 0 && v < 1 && !Number.isInteger(v))) v = Math.round(v * 1000) / 10 + "%"; v = b2s(v); const n = b2s(num(cc)); return n && v && n !== v ? `${n}|${v}` : v; };
    const base = (() => { const bn = num(bc); const b = pct && typeof bn === "number" && bn >= 0 && bn <= 1 ? Math.round(bn * 1000) / 10 + "%" : val(bc); const m = b.match(/^([\s\S]*?)\s*\n?\(([\d.,]+)\)\s*$/); return m ? `${m[2]}|${m[1].trim()}` : b; })();
    const t = years.map((c) => (c === null ? "" : cell(c, c + 1)));
    const isVal = !merged && (base || t.some(Boolean));
    if (/^\d+$/.test(no) && !isVal) { gno = no; gtitle = text; continue; }
    if (!isVal) continue;
    if (/^\d+$/.test(no)) { gno = no; gtitle = text; out.push({ oc, no, title: text, level: null, base, t, rem: val(rem), bc2: b2 >= 0 ? cell(b2, b2 + 1) : "", bc3: b3 >= 0 ? cell(b3, b3 + 1) : "", orig: years.map((c) => (c === null || c < 2 ? "" : cell(c - 2, c - 1))), why: years.map((c) => (c === null ? "" : val(c + 2))) }); }
    else out.push({ oc, no: gno, title: gtitle, level: text, base, t, rem: val(rem), bc2: b2 >= 0 ? cell(b2, b2 + 1) : "", bc3: b3 >= 0 ? cell(b3, b3 + 1) : "", orig: years.map((c) => (c === null || c < 2 ? "" : cell(c - 2, c - 1))), why: years.map((c) => (c === null ? "" : val(c + 2))) });
  }
  return out;
}
// one Dashboard row → one indicator of a structure
function b2Match(S, e, used) {
  const words = (s) => new Set(b2norm(s).split(" ").filter((w) => w.length > 2));
  const sim = (a, b) => { const A = words(a), B = words(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
  let c = S.filter((i) => !used.has(i.id) && (!e.oc || i.outcome === e.oc) && String(i.no) === String(e.no) && sim(i.title, e.title) >= 0.5);
  if (!c.length) c = S.filter((i) => !used.has(i.id) && (!e.oc || i.outcome === e.oc) && sim(i.title, e.title) >= 0.8);
  if (!c.length) return null;
  if (!e.level) return c.find((i) => !i.level) || (c.length === 1 ? c[0] : c[0]);
  const L = b2norm(e.level);
  return c.find((i) => i.level && b2norm(i.level) === L) || c.find((i) => i.level && (L.includes(b2norm(i.level)) || b2norm(i.level).includes(L))) || c.find((i) => i.level && sim(i.level, e.level) >= 0.6) || null;
}

// ---------------------------------------------------------------- per-indicator text sheets (groups found by "n. title" rows)
function b2Groups(grid, S, from) {
  // returns [{ oc, gid, rows: [row arrays] , labels }]
  const out = []; let oc = 0, cur = null;
  for (let r = from; r < grid.length; r++) {
    const row = grid[r].map(b2s); if (!row.some(Boolean)) continue;
    const full = row.filter(Boolean), allSame = full.every((x) => x === full[0]);
    const om = full[0] && full[0].match(/Outcome\s*#?\s*(\d)/i);
    if (allSame && om) { oc = +om[1]; cur = null; continue; }
    if (allSame && /strategic levers?/i.test(full[0])) { oc = 6; cur = null; continue; }
    const gm = row[0].match(/^(?:QBEDP Indicator\s*#)?\s*(\d+)\.\s+(.+)$/s);
    if (gm && (allSame || row.length < 2)) {
      const it = b2Match(S, { oc, no: gm[1], title: gm[2], level: null }, new Set()) || S.find((i) => (!oc || i.outcome === oc) && String(i.no) === gm[1]);
      const gid = it ? (S.find((i) => i.outcome === it.outcome && i.no === it.no && i.title === it.title) || it).id : null;
      cur = { oc, gid, rows: [], label: "" }; out.push(cur); continue;
    }
    if (allSame) { if (cur) cur.label = full[0]; continue; }   // level label row
    if (gm && !allSame) {   // a single-indicator row that starts with "n. title" (SWOT Analysis)
      const it = b2Match(S, { oc, no: gm[1], title: gm[2], level: null }, new Set()) || S.find((i) => (!oc || i.outcome === oc) && String(i.no) === gm[1]);
      const gid = it ? (S.find((i) => i.outcome === it.outcome && i.no === it.no && i.title === it.title) || it).id : null;
      cur = { oc, gid, rows: [row], label: "" }; out.push(cur); continue;
    }
    if (cur) cur.rows.push(row);
  }
  return out.filter((g) => g.gid);
}
const b2HeaderRow = (grid, re) => grid.findIndex((r) => r.some((c) => re.test(b2s(c))));
const b2List = (s) => b2s(s).split(/\n+/).map((x) => x.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);

// ---------------------------------------------------------------- main
function parseBook2(sheets) {
  const res = { levels: null, targets: {}, found: 0, narr: {}, ppas: [], fin: [], org: null, team: [], trend: [], personnel: [], facts: [], school: {}, aip: [] };
  const dash = b2sheet(sheets, /^dashboard$/i);
  const rows = b2DashRows(dash.grid);
  // levels: the structure that matches the most rows
  let best = null;
  for (const lv of ["K6", "K10", "K12", "SEC"]) {
    const S = STRUCTURES[lv], used = new Set(), map = [];
    for (const e of rows) { const it = b2Match(S, e, used); if (it) { used.add(it.id); map.push([it, e]); } }
    const score = map.length - 0.2 * (S.length - map.length);
    if (!best || score > best.score) best = { lv, score, map, S };
  }
  res.levels = best.lv; const S = best.S;
  const isNA = (v) => /^(NA|N\/A|not applicable)$/i.test(b2s(v).split("|").pop());
  for (const [it, e] of best.map) {
    const allNA = e.t.every((x) => isNA(x) || !x) && (isNA(e.base) || !e.base);
    const newInd = /new (dedp )?indicator/i.test(e.rem) || e.orig.every((x) => /^NDA$/i.test(b2s(x)));
    const note = /^From .*SIP/i.test(e.rem) ? "" : e.rem;
    res.targets[it.id] = allNA ? { src: "NA", base: "", t: ["", "", ""], bc2: "", bc3: "", note: e.rem || "Not applicable to the school" }
      : { src: newInd ? "NEW" : "SIP", base: e.base || "NDA", t: e.t, orig: e.orig.some((x) => x && !/^NDA$/i.test(x)) ? e.orig : null, bc2: e.bc2, bc3: e.bc3, note, book2: true };
    if (!allNA) res.found++;
  }
  for (const it of S) if (!res.targets[it.id]) res.targets[it.id] = { src: "NA", base: "", t: ["", "", ""], bc2: "", bc3: "", note: "Not in the school's Book 2." };

  // PPA directory
  const pd = b2sheet(sheets, /ppa directory/i);
  if (pd) {
    const hr = b2HeaderRow(pd.grid, /^PPA$/i);
    if (hr >= 0) {
      const H = pd.grid[hr].map(b2s), col = (re) => H.findIndex((c) => re.test(c));
      const [cN, cA, cS, cO, cL, cD] = [/^PPA$/i, /acronym/i, /^status/i, /^outcome/i, /lead/i, /description/i].map(col);
      for (let r = hr + 1; r < pd.grid.length; r++) {
        const row = pd.grid[r].map(b2s); if (!row[cN]) continue;
        res.ppas.push({ name: row[cN], acr: cA >= 0 ? row[cA] : "", status: cS >= 0 && row[cS] ? row[cS] : SIP_, outcome: +(cO >= 0 && row[cO]) || 2, lead: cL >= 0 ? row[cL] : "", desc: cD >= 0 ? row[cD] : "" });
      }
    }
  }
  const ppaByText = (t) => {
    t = b2s(t); if (!t) return "";
    const nm = b2norm(t.replace(/\s*\([^)]*\)\s*$/, ""));
    const p = res.ppas.find((x) => b2norm(x.name) === nm) || res.ppas.find((x) => b2norm(t).startsWith(b2norm(x.name)) && x.name.length > 3);
    return p ? p.name : t.replace(/\s*\([^)]*\)\s*$/, "");
  };

  // narratives per indicator group
  const N = (gid) => (res.narr[gid] = res.narr[gid] || { stock: [], swot: null, key: "", imm: [], strat: [], lab: "", starter: false });
  const sa = b2sheet(sheets, /^swot analysis$/i);
  if (sa) {
    const hr = b2HeaderRow(sa.grid, /^strengths?$/i);
    if (hr >= 0) {
      const H = sa.grid[hr].map(b2s), [cS, cW, cO, cT] = [/^strengths?/i, /^weakness/i, /^opportunit/i, /^threats?/i].map((re) => H.findIndex((c) => re.test(c)));
      const cP = H.findIndex((c) => /strateg|intervention|ppa/i.test(c));
      for (const g of b2Groups(sa.grid, S, hr + 1)) for (const row of g.rows.slice(0, 1)) {
        const n = N(g.gid);
        n.swot = { ppa: cP >= 0 ? row[cP] : "", S: row[cS] || "", W: row[cW] || "", O: row[cO] || "", T: row[cT] || "" };
        const lab = row[0] && !/^\d+\./.test(row[0]) ? row[0] : g.label; if (lab) n.lab = lab;
      }
    }
  }
  const si = b2sheet(sheets, /strategic intervention/i), ic = b2sheet(sheets, /identification of challenge/i);
  if (si) {
    for (const g of b2Groups(si.grid, S, 0)) {
      const n = N(g.gid);
      for (const row of g.rows) {
        if (/^key major challenges?$/i.test(row[0])) continue;
        if (!n.key && row[0]) n.key = row[0];
        if (!row[1]) continue;
        n.imm.push(b2strip(row[1])); n.strat.push([row[2] || "", row[3] || "", ppaByText(row[4])]);
      }
    }
  } else if (ic) {
    for (const g of b2Groups(ic.grid, S, 0)) {
      const n = N(g.gid);
      for (const row of g.rows) { if (/^key major/i.test(row[0])) continue; if (!n.key && row[0]) n.key = row[0]; if (row[1]) { n.imm.push(b2strip(row[1])); n.strat.push(["", "", ""]); } }
    }
  }
  for (const sh of sheets.filter((s) => /^stock taking/i.test(s.name))) {
    for (const g of b2Groups(sh.grid, S, 0)) {
      const n = N(g.gid);
      for (const row of g.rows) if (/^(stop|continue|modify)$/i.test(row[0]) && row[1] && !/^none$/i.test(row[1])) n.stock.push([row[0][0].toUpperCase() + row[0].slice(1).toLowerCase(), b2strip(row[1]), row[2] === "—" ? "" : row[2] || ""]);
    }
  }

  // organizational SWOT
  const sm = b2sheet(sheets, /^swot matrix$/i);
  if (sm) {
    const at = (re) => { for (let r = 0; r < sm.grid.length; r++) { const c = sm.grid[r].findIndex((x) => re.test(b2s(x))); if (c >= 0) return b2List(sm.grid[r + 1] && sm.grid[r + 1][c]); } return []; };
    res.org = { S: at(/^STRENGTHS/i), W: at(/^WEAKNESSES/i), O: at(/^OPPORTUNITIES/i), T: at(/^THREATS/i) };
    if (!res.org.S.length && !res.org.W.length) res.org = null;
  }

  // financial plan
  const fp = b2sheet(sheets, /^financial plan$/i);
  if (fp) {
    const g = fp.grid, hr = b2HeaderRow(g, /strategy, objectives/i);
    const yr = g.findIndex((r, k) => k >= hr && r.some((c) => /FY 2028/i.test(b2s(c))));
    if (hr >= 0 && yr >= 0) {
      const H = g[hr].map(b2s), cI = H.findIndex((c) => /QBEDP Indicator/i.test(c)), cP = H.findIndex((c) => /strategy, objectives/i.test(c));
      const cX = H.findIndex((c) => /end output/i.test(c)), cPI = H.findIndex((c) => /performance indicator/i.test(c)), cPh = H.findIndex((c) => /physical targets/i.test(c)), cFi = H.findIndex((c) => /financial targets/i.test(c)), cSrc = H.findIndex((c) => /source of fund/i.test(c));
      const tagBack = { "SIP 2023–2028 – targets retained": "SIP", "AIP amounts": "AIP", "New PPA – 2025: NDA": "NEW" };
      const vp = (x) => (x === null || x === "" || /^NDA$/i.test(b2s(x)) ? null : typeof x === "number" ? x : b2s(x));
      const v = (x) => (x === null || x === "" || /^(NDA|-)$/i.test(b2s(x)) ? null : typeof x === "number" ? x : Number(String(x).replace(/[^\d.\-]/g, "")) || 0);
      let oc = 3, cur = null, strat = "", lastInd = "";
      // pilot-school layout: "1. strategy" → "1.1 project" → activity lines under the project
      const tiered = g.slice(yr + 1).some((r) => /^\d+\.\d+\.?\s+\S/.test(b2s(r[cP])));
      for (let r = yr + 1; r < g.length; r++) {
        const row = g[r].map(b2s);
        if (!row.some(Boolean)) continue;
        if (/^(subtotal|grand total)/i.test(row[0]) || /^(subtotal|grand total)/i.test(row[cP])) { cur = null; continue; }
        const om = row[0].match(/Outcome\s*(\d)/i); if (om) oc = +om[1];
        if (!row[cP] && !row[cX]) continue;
        if (/^(rows tagged|note\b)/i.test(row[cP]) || (row[cP].length > 60 && row.filter(Boolean).every((c) => c === row[cP]))) { cur = null; continue; }   // the note under the table, not a project
        if (row[cI]) lastInd = row[cI];
        if (tiered) {
          const t = row[cP].split("\n")[0].trim();
          if (/^\d+\.\s+\S/.test(t) && !/^\d+\.\d/.test(t)) { strat = t.replace(/^\d+\.\s+/, ""); cur = null; continue; }   // a strategy: the objective of the projects under it
          if (/^\d+\.\d+\.?\s+\S/.test(t)) {
            const nm = t.replace(/^\d+\.\d+\.?\s+/, ""), label = ppaByText(nm);
            cur = { key: "T" + r, e: [oc, row[cI] || lastInd, label, label, strat, "SIP", [], cSrc >= 0 ? row[cSrc] : ""] };
            res.fin.push(cur.e);
          } else if (!cur) continue;   // activities with no project above them
          cur.e[6].push([row[cX] || t, cPI >= 0 ? row[cPI] : "", [0, 1, 2, 3].map((j) => vp(g[r][cPh + j])), [0, 1, 2, 3].map((j) => v(g[r][cFi + j]))]);
          continue;
        }
        const key = row[cI] + "§" + row[cP];
        if (!cur || cur.key !== key) {
          const lines = row[cP].split("\n").map((x) => x.trim()).filter(Boolean);
          const obj = (lines.find((x) => /^objective\s*:/i.test(x)) || "").replace(/^objective\s*:\s*/i, "");
          const tag = (lines.find((x) => /^\[.*\]$/.test(x)) || "").slice(1, -1);
          const head = lines.filter((x) => !/^objective\s*:/i.test(x) && !/^\[.*\]$/.test(x));
          const under = head.join(" ").match(/^(.*?)\s*\(under (.+)\)$/i);
          const label = under ? under[1] : ppaByText(head[0] || "");
          const pname = under ? ppaByText(under[2]) : label;
          cur = { key, e: [oc, row[cI], pname, label, obj, tagBack[tag] || (tag ? "SIP" : "SIP"), [], cSrc >= 0 ? row[cSrc] : ""] };
          res.fin.push(cur.e);
        }
        cur.e[6].push([row[cX] || "", cPI >= 0 ? row[cPI] : "", [0, 1, 2, 3].map((j) => vp(g[r][cPh + j])), [0, 1, 2, 3].map((j) => v(g[r][cFi + j]))]);
      }
    }
  }

  // AIP sheet
  for (const sh of sheets) {
    const hr = b2HeaderRow(sh.grid, /^program \/ project$/i); if (hr < 0 || !sh.grid[hr].some((c) => /^MOOE/i.test(b2s(c)))) continue;
    const H = sh.grid[hr].map(b2s), col = (re) => H.findIndex((c) => re.test(c));
    const [cp, co, ca, cf, cm, cs, cx, cl] = [/^program/i, /^output/i, /^activity/i, /^physical/i, /^MOOE/i, /^SEF/i, /^others/i, /linked/i].map(col);
    const n = (x) => (typeof x === "number" ? x : Number(String(x ?? "").replace(/[^\d.\-]/g, "")) || 0);
    for (let r = hr + 1; r < sh.grid.length; r++) {
      const row = sh.grid[r]; if (!b2s(row[cp]) || /^total/i.test(b2s(row[0]))) continue;
      res.aip.push({ proj: b2s(row[cp]), output: b2s(row[co]), act: b2s(row[ca]), phys: b2s(row[cf]), mooe: n(row[cm]), sef: n(row[cs]), oth: n(row[cx]), link: b2s(row[cl]) });
    }
    const y = (sh.name + " " + sh.title).match(/20\d\d/); if (y) res.aipYear = y[0];
  }

  // school profile
  const sp = b2sheet(sheets, /^school profile$/i);
  if (sp) {
    const g = sp.grid, rows = g.map((r) => r.map(b2s));
    const ir = rows.findIndex((r, k) => k < 12 && r.some((c) => /School ID\s*\d+/i.test(c)));
    if (ir >= 0) {
      const t = rows[ir].find((c) => /School ID/i.test(c)); const m = t.match(/^(.*?)\s*•\s*School ID\s*(\d+)/i);
      if (m) { res.school.address = m[1].trim(); res.school.id = m[2]; }
      const nm = rows[ir - 1] && rows[ir - 1].find(Boolean); if (nm && !/Republic|Department/i.test(nm)) res.school.name = nm;
      const rd = rows[ir - 2] && rows[ir - 2].find(Boolean); if (rd) { const p = rd.split("•").map((x) => x.trim()); if (p.length >= 3) res.school.district = p[p.length - 1]; }
    }
    const table = (re, cols, stop) => {
      const hr = rows.findIndex((r) => r.some((c) => re.test(c))); if (hr < 0) return [];
      const c0 = rows[hr].findIndex((c) => re.test(c)); const out = [];
      for (let r = hr + 1; r < rows.length; r++) { const x = rows[r]; if (!x[c0] || (stop && stop.test(x[c0]))) break; out.push(cols.map((k) => x[c0 + k] || "")); }
      return out;
    };
    res.facts = table(/^Item$/i, [0, 1]);
    res.trend = table(/^School Year$/i, [0, 1, 4]).map((r) => [r[0], String(r[1]).replace(/\.0+$/, ""), r[2]]);
    res.personnel = table(/^Position$/i, [0, 1], /^TOTAL$/i);
    res.team = table(/^Name$/i, [0, 1, 4]).map((r) => [r[0], r[1], r[2] || "Member"]);
    for (const [k, v] of res.facts) {
      if (/school head|principal/i.test(k) && !res.school.head) res.school.head = v;
      if (/levels? offered|curricul/i.test(k)) res.school.cover_line = v;
      if (/motto|tagline/i.test(k)) res.school.motto = v;
      if (/district/i.test(k) && !res.school.district) res.school.district = v;
      if (/address/i.test(k) && !res.school.address) res.school.address = v;
      if (/school id/i.test(k) && !res.school.id) res.school.id = v;
    }
    const sh = res.team.find((m) => /school head|principal|head teacher|school administrator/i.test(m[1]) || /chair/i.test(m[2]));
    if (sh && !res.school.head) { res.school.head = sh[0]; res.school.head_pos = sh[1]; }
  }
  return res;
}

// apply to the app's state (called from analyzeUploads)
function applyBook2(b2, rep) {
  const s = state.school;
  state.levels = b2.levels;
  state.targets = b2.targets;
  for (const [k, v] of Object.entries(b2.school)) if (v && !s[k] && !/_{4,}/.test(v)) s[k] = v;   // blank lines not filled in yet are not details
  for (const p of b2.ppas) { const x = addPPA(p.name, p.acr); if (x) Object.assign(x, { status: p.status, outcome: p.outcome, lead: p.lead || x.lead, desc: p.desc || x.desc }); }
  const code = (name) => { if (!name) return ""; const p = addPPA(name); return p ? p.code : ""; };
  state.narr = {};
  for (const [gid, n] of Object.entries(b2.narr)) {
    n.strat = n.strat.map((x) => [x[0], x[1], code(x[2])]);
    if (n.swot) n.swot.ppa = n.swot.ppa || "";
    state.narr[gid] = n;
  }
  state.fin = b2.fin.map((e) => { const x = [...e]; const p = x[2] ? addPPA(x[2]) : null; x[2] = p ? p.code : ""; return x; });
  if (b2.org) state.org = b2.org;
  if (b2.aip.length) { state.aip = b2.aip; if (b2.aipYear) state.aipYear = b2.aipYear; }
  state.fromBook2 = new Date().toISOString();
  const nar = Object.values(b2.narr).filter((n) => n.swot || n.imm.length).length;
  rep.found.push(`Book 2 read: ${b2.found} targets, ${nar} indicator SWOTs and strategies, ${b2.ppas.length} projects, ${b2.fin.length} financial-plan blocks – taken exactly as written in the school's Book 2.`);
  return { fin: b2.fin.length > 0, narr: nar > 0, profile: b2 };
}
