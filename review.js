// Division review of Book 2 (Dok Mikko's checklist, SDO Aklan Planning and Research).
// One engine for every source: the school's open draft (made into its Book 2 workbook first) or any Book 2 Excel file
// that was submitted, made by this app or filled in by hand from the Division template.
// Priorities, in the reviewer's order: 1 targets and stock-taking, 2 format, 3 financial plan.
// Every comment comes from the comment bank below (no AI); the reviewer can untick, reword and add before release.

const RV_PRI = { 1: "Targets and stock-taking", 2: "Format", 3: "Financial plan" };
const RV_BANK = {
  R01: [1, "Targets without their count", (p) => `Dashboard: ${p.list.length} indicator row(s) show only a percentage for 2026–2028. As in the pilot SIPs, please write the number of teachers, learners or schools beside each % target: ${p.list.slice(0, 12).join("; ")}${p.list.length > 12 ? `; and ${p.list.length - 12} more` : ""}.`],
  R02: [1, "Target changed without a reason", (p) => `${p.ind}: the ${p.year} target was changed from ${p.from} (original) to ${p.to} (revised) with no reason for revision. Keep the approved target, or state the reason in the Reason(s) for Revision column.`],
  R04: [1, "Missing target", (p) => `${p.ind}: there is no target for ${p.years.join(", ")}. Every year from 2026 to 2028 needs a target (write NA only if the indicator does not apply).`],
  R05: [1, "Stock-taking reason missing", (p) => `Stock taking, ${p.ind}: "${p.pap}" is marked ${p.act} but gives no reason. Please state the exact reason (relevance, impact, feasibility or reach, with data).`],
  R06: [1, "Stock-taking reason too general", (p) => `Stock taking, ${p.ind}: the reason given for "${p.pap}" ("${p.reason}") is too general. Please state the exact reason, based on relevance, impact, feasibility or reach, with data where possible.`],
  R15: [1, "Stopped PAP carried to the SWOT", (p) => `"${p.pap}" is marked Stop in the stock taking but still appears under Existing Strategies in the SWOT (${p.ind}). Only Continue and Modify PAPs move on to the SWOT.`],
  R07: [2, "Not the official format", (p) => p.text],
  R08: [2, "SWOT statement pattern", (p) => `SWOT, ${p.ind}: the ${p.kinds.join(" and ")} do not follow the Division pattern (e.g. "${p.text}"). A strength states a number and "that/which led to" its result; a weakness states a number and "that/which resulted to" its result.`],
  R09: [2, "Opportunity or threat pattern", (p) => `SWOT, ${p.ind}: the ${p.kinds.join(" and ")} are not written as "If …, then …" (e.g. "${p.text}").`],
  R10: [2, "Challenge not a problem statement", (p) => `${p.ind}: the ${p.kind} challenge "${p.text}" ${p.why}. Please write it as a problem: the condition, the specific area and the group affected.`],
  R11: [2, "Direction or intervention incomplete", (p) => `${p.ind}: ${p.text}`],
  R12: [3, "Proposed PPA not funded", (p) => `The proposed PPA "${p.ppa}" (Strategic Intervention) is not in the financial plan. Please add it with its outputs, physical and financial targets for 2026–2028.`],
  R13: [3, "Funded PPA without a strategy", (p) => `"${p.ppa}" is in the financial plan but no strategic intervention proposes it. Please link it to a strategy or remove it.`],
  R14: [3, "Missing targets or amounts", (p) => `"${p.ppa}": ${p.what} for ${p.years.join(", ")} ${p.n > 1 ? `(${p.n} rows)` : ""} in the financial plan. Please complete them.`],
  R16: [3, "Objective not stated", (p) => `"${p.ppa}": the objective in the financial plan only says "${p.text}". Please state the objective, taken from its strategic direction.`],
};
const RV_PICK = [
  ["P01", "The stock-taking reasons for {outcome} do not match the school's own data. Please check them against your records."],
  ["P02", "The challenges for {indicator} describe symptoms, not causes. Please state why the outcome is not achieved."],
  ["P03", "The strategic interventions in {outcome} say what, but not how. Please state who will do what, and by when."],
  ["P04", "The amount for {PPA} looks far from what its activities need. Please review it."],
  ["P05", "{part} is clear, complete and follows the Division format. Keep this standard."],
];

const rvS = (v) => (v === null || v === undefined ? "" : String(v).replace(/\r/g, "").trim());
const rvShort = (t, n = 90) => { t = rvS(t).replace(/\s+/g, " "); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const rvNoNum = (t) => rvS(t).replace(/^\s*\d+(\.\d+)*\s*([.)]|\s[–-])\s*/, "");
const rvNA = (v) => /^(nda|n\/?a|na|none|—|-|–)?$/i.test(rvS(v));
const rvKey = (name) => rvS(name).split("\n")[0].replace(/\(.*?\)/g, " ").replace(/^\s*\d+(\.\d+)*[.)]?\s*/, "").replace(/\bproject\b/gi, " ").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
const rvAcr = (name) => { const t = rvS(name).split("\n")[0], p = t.match(/\bproject\s+([A-Za-z0-9][A-Za-z0-9-]{1,})\b/i); if (p && /[A-Z0-9]/.test(p[1].slice(0, 2))) return p[1].toLowerCase(); const m = t.match(/\b([A-Z][A-Z0-9]{2,})\b/); return m ? m[1].toLowerCase() : ""; };   // "Project UP", "Project 2Es"
const rvSame = (a, b) => { const A = rvKey(a), B = rvKey(b); if (!A || !B) return false; if (A === B || (A.length > 8 && B.includes(A)) || (B.length > 8 && A.includes(B))) return true; const x = rvAcr(a), y = rvAcr(b); return !!(x && y && x === y); };
const rvPlace = (t) => /^na\b|^not applicable/i.test(rvS(t)) || /^(n\.?|\d+(\.\d+)*\.?|none\b.*|n\/?a|—|-|why (stop|modify|continue|need to modify)\??)$/i.test(rvS(t)) || /^why\b.*\?$/i.test(rvS(t));
const rvNum = (v, other) => { const t = rvS(v).replace(/,/g, ""); const n = parseFloat(t); if (isNaN(n)) return null; if (/%/.test(t)) return n; return /%/.test(rvS(other)) && n <= 1 ? n * 100 : n; };

function rvSchoolOf(sheets) {
  for (const s of sheets) for (const r of s.grid.slice(0, 6)) for (const c of r) {
    const t = rvS(c); const m = t.match(/School ID\s*(\d{6})/i);
    if (m) return { id: m[1], name: rvS(t.split(/•|School ID/)[0]).replace(/\s+$/, "") };
  }
  return { id: "", name: "" };
}

// PDF tables: a cell broken across drawn lines or pages repeats its neighbours' text; rows with the same key cells are one row
function rvMergeDup(grid, keys) {
  const out = [];
  for (const r0 of grid) {
    const row = r0.map(rvS), prev = out[out.length - 1];
    const same = prev && keys.every((k) => k >= 0 && row[k] && row[k] === prev[k]) && row.filter(Boolean).length > 1;
    if (same) row.forEach((c, k) => { if (c && !prev[k].includes(c)) prev[k] = (prev[k] + " " + c).trim(); });
    else out.push(row);
  }
  return out;
}
// ------------------------------------------------------------------ the checks
function reviewSheets(sheets, opt = {}) {
  const agg = {}, addA = (code, p) => (agg[code] = agg[code] || []).push(p);
  const out = [], seenT = new Set(), add = (code, p, where) => { const text = RV_BANK[code][2](p); if (seenT.has(text)) return; seenT.add(text); out.push({ code, pri: RV_BANK[code][0], where: where || "", text, on: true }); };
  const sh = (re) => sheets.find((s) => re.test(s.name));
  // ---- 2. format: the parts of the Division template
  const parts = [[/^\s*dashboard\s*$/i, "Dashboard"], [/stock\s*-?\s*taking/i, "Stock Taking"], [/swot\s*analysis/i, "SWOT Analysis"], [/swot\s*matrix/i, "SWOT Matrix"],
    [/identification\s*of\s*challenge/i, "Identification of Key and Immediate Challenges"], [/strategic\s*intervention/i, "Strategic Directions and Interventions"], [/financial\s*plan/i, "Financial Plan"]];
  for (const [re, label] of parts) if (!sh(re)) { if (opt.pdf) out.push({ code: "R07", pri: 2, where: label, text: `(Reviewer's note – not sent unless ticked) The ${label} table could not be read from the PDF (no cell borders, or not included). Please check it by eye.`, on: false }); else add("R07", { text: `The ${label} sheet of the Division template is missing. Please use the official DEDP SIP template and include it.` }, label); }

  // ---- 1. Dashboard targets
  const r01 = [];
  for (const dash of sheets.filter((x) => /^\s*dashboard\b/i.test(x.name))) {
    if (typeof b2DashRows !== "function") break;
    for (const e of b2DashRows(dash.grid)) {
      const ind = rvShort((e.no ? e.no + ". " : "") + e.title, 80) + (e.level ? " – " + e.level : "");
      if (/^n\/?a$/i.test(rvS(e.base)) && e.t.every((x) => !x || /^n\/?a$/i.test(String(x).split("|").pop()))) continue;
      const yrs = ["2026", "2027", "2028"];
      const missing = yrs.filter((y, k) => !rvS(e.t[k]));
      if (missing.length && missing.length < 3 || (missing.length === 3 && rvS(e.base) && !/^n\/?a$/i.test(rvS(e.base)))) addA("R04", { ind, years: missing }, "Dashboard");
      const noCount = yrs.filter((y, k) => { const v = rvS(e.t[k]); if (!/%/.test(v)) return false; const n = v.includes("|") ? v.split("|")[0] : ""; return !n || rvNA(n); });
      if (noCount.length) r01.push(ind + (noCount.length < 3 ? ` (${noCount.join(", ")})` : ""));
      yrs.forEach((y, k) => {
        const o = rvS((e.orig || [])[k]).split("|").pop(), t = rvS(e.t[k]).split("|").pop();
        if (!o || rvNA(o) || !t || rvNA(t) || rvS((e.why || [])[k])) return;
        const a = rvNum(o, t), b = rvNum(t, o);
        if (a !== null && b !== null ? Math.abs(a - b) > 0.01 : o.replace(/\s/g, "").toLowerCase() !== t.replace(/\s/g, "").toLowerCase()) addA("R02", { ind, year: y, from: o, to: t }, "Dashboard");
      });
    }
  }

  if (r01.length) add("R01", { list: r01 }, "Dashboard");
  // ---- 1. Stock taking
  const stops = [];
  for (const s of sheets.filter((x) => /stock\s*-?\s*taking/i.test(x.name))) {
    const g = s.grid, hr = g.findIndex((r) => r.some((c) => /^action$/i.test(rvS(c))));
    if (hr < 0) continue;
    const H = g[hr].map(rvS), ac = H.findIndex((c) => /^action$/i.test(c)), pc = H.findIndex((c) => /intervention|attributed|pap/i.test(c)), rc = H.findIndex((c) => /reason|justification/i.test(c));
    if (pc < 0 || rc < 0) continue;
    let ind = "", lev = "", last = null;
    for (let r = hr + 1; r < g.length; r++) {
      const row = g[r].map(rvS); let act = (row[ac] || "").match(/^(stop|continue|modify)$/i);
      if (act) last = act; else if (!rvS(row[ac]) && rvS(row[pc]) && last && !row.filter(Boolean).every((x) => x === row[pc])) act = last;
      if (!act) {
        last = null;
        const full = row.filter(Boolean);
        if (full.length && full.every((x) => x === full[0])) { if (/indicator|^\d+\.|percentage|number|ranking|gender/i.test(full[0])) { ind = full[0].replace(/^QBEDP Indicator\s*#?\s*/i, ""); lev = ""; } else if (!/outcome|strategic levers|reform agenda/i.test(full[0])) lev = full[0]; }
        continue;
      }
      const pap = rvNoNum(row[pc]), reason = rvPlace(row[rc]) ? "" : rvS(row[rc]);
      if (!pap || rvPlace(pap) || rvPlace(row[pc])) continue;
      const where = `${s.name}`, label = rvShort(ind + (lev && !/all rows/i.test(lev) ? " – " + lev : ""), 100);
      if (/^stop$/i.test(act[1])) stops.push({ pap, ind: label });
      if (!reason || /^[—–-]+$/.test(reason)) { addA("R05", { ind: label, pap: rvShort(pap, 60), act: act[1] }, where); continue; }
      const words = reason.split(/\s+/).length;
      const generic = /^(for (the )?improvement|to (sustain|continue|improve|maintain)( it)?|needed|necessary|important|effective|helpful|relevant|good|ok|very good|continue|modify|stop)\.?$/i.test(reason);
      const evidence = /\d|%|relevan|align|impact|kpi|feasib|capacit|resource|cost|fund|budget|reach|equity|learner|pupil|teacher|result|gain|data|rate|score|performance|adopt|attendance|low|high|delay|outdated|duplicate/i.test(reason);
      if (generic || (words < 6 && !/\d/.test(reason) && !evidence)) addA("R06", { ind: label, pap: rvShort(pap, 60), reason: rvShort(reason, 70) }, where);
    }
  }

  // ---- 2. SWOT Analysis (and stopped PAPs carried over)
  const swotSheets = sheets.filter((x) => /swot\s*analysis/i.test(x.name));
  for (const swot of opt.pdf && swotSheets.length ? [{ name: "SWOT Analysis", grid: swotSheets.flatMap((x) => x.grid) }] : swotSheets) {
    const g = swot.grid, hr = g.findIndex((r) => r.some((c) => /^strengths?\b/i.test(rvS(c))));
    if (hr >= 0) {
      const H = g[hr].map(rvS), col = (re) => H.findIndex((c) => re.test(c));
      const ec = col(/existing\s*strateg|attributed/i), sc = col(/^strengths?\b/i), wc = col(/^weakness/i), oc = col(/^opportunit/i), tc = col(/^threats?\b/i);
      if (ec < 0) add("R07", { text: 'The SWOT Analysis sheet has no "Existing Strategies / Attributed Interventions" column. Please use the official Division SWOT format (Pillar/Outcome/KPI, Existing Strategies, Strengths, Weaknesses, Opportunities, Threats).' }, "SWOT Analysis");
      if (opt.pdf) {   // rows broken by a page or a drawn line: text with no KPI and no strategy continues the row above
        const hdr = g[hr].map(rvS).join("|"), keep = [];
        for (let r = hr + 1; r < g.length; r++) {
          const row = g[r].map(rvS);
          if (row.join("|") === hdr) continue;
          const prevRow = keep[keep.length - 1];
          if (prevRow && row.some(Boolean) && ((!row[0] && (ec < 0 || !row[ec])) || (row[0] && row[0] === prevRow[0] && (ec < 0 || row[ec] === prevRow[ec])))) row.forEach((c, k) => { if (c && k < prevRow.length && !prevRow[k].includes(c)) prevRow[k] = (prevRow[k] + " " + c).trim(); });
          else if (false) row.forEach((c, k) => { if (c && k < prevRow.length) prevRow[k] = (prevRow[k] + " " + c).trim(); });
          else keep.push(row);
        }
        g.splice(hr + 1, g.length, ...keep);
      }
      let ind = "";
      const stmts = (t) => rvS(t).split(/\n+|\s(?=\d{1,2}[.)]\s+[A-Z])/).map(rvNoNum).filter((x) => x.split(/\s+/).length > 3 && !/^(na|n\/a)\b|^not applicable/i.test(x));
      const MEAS = /\d|\b(functional|non-functional|not functional|available|not available|very satisfactory|outstanding|satisfactory|implementing unit|all|none|no)\b/i;
      let nS = 0, nT = 0;
      for (let r = hr + 1; r < g.length; r++) {
        const row = g[r].map(rvS), full = row.filter(Boolean);
        const kpi = row[0]; if (kpi && !/^all rows/i.test(kpi)) ind = rvShort(rvNoNum(kpi), 90);
        if (!full.length || full.every((x) => x === full[0])) continue;
        if (/outcome\s*#|reform agenda|strategic levers/i.test(kpi) && !row[sc]) continue;
        if (ec >= 0 && /\(choose\)/i.test(row[ec])) add("R07", { text: `SWOT, ${ind}: the Existing Strategies cell still reads "(choose)". Please name the PPA.` }, "SWOT Analysis");
        if (ec >= 0) for (const st of stops) if (rvSame(st.pap, row[ec].replace(/^name of ppa:\s*/i, ""))) addA("R15", { pap: st.pap, ind }, "SWOT Analysis");
        const bad = (c, re, num) => { if (c < 0) return ""; for (const x of stmts(row[c])) if (!(re.test(x) && (!num || MEAS.test(x)))) return x; return ""; };
        const bS = bad(sc, /(that|which)\s*led\s+to/i, true), bW = bad(wc, /(that|which)\s*result(ed|s)\s+(to|in)/i, true);
        const bO = bad(oc, /^\s*if\b[\s\S]*\bthen\b/i), bT = bad(tc, /^\s*if\b[\s\S]*\bthen\b/i);
        if (bS || bW) addA("R08", { ind, kinds: [bS && "strengths", bW && "weaknesses"].filter(Boolean), text: rvShort(bS || bW, 100) }, "SWOT Analysis");
        if (bO || bT) addA("R09", { ind, kinds: [bO && "opportunities", bT && "threats"].filter(Boolean), text: rvShort(bO || bT, 100) }, "SWOT Analysis");
      }
    }
  }

  // ---- 2. SWOT Matrix (whole-school and per-KPI matrix files): the same statement pattern
  for (const mx of sheets.filter((x) => /swot\s*matrix/i.test(x.name))) {
    const g = mx.grid, stm = (t) => rvS(t).split(/\n+|\s(?=\d{1,2}[.)]\s*[A-Z])/).map(rvNoNum).filter((x) => x.split(/\s+/).length > 3 && !/^(na|n\/a)\b|^not applicable/i.test(x));
    const MEAS = /\d|\b(functional|non-functional|not functional|available|not available|very satisfactory|outstanding|satisfactory|implementing unit|all|none|no)\b/i;
    let ind = "SWOT Matrix (whole school)";
    for (let r = 0; r < g.length - 1; r++) {
      const row = g[r].map(rvS), full = row.filter(Boolean);
      if (full.length === 1 && /^\d+\.\s/.test(full[0])) { ind = "SWOT Matrix, " + rvShort(rvNoNum(full[0]), 80); continue; }
      const kinds = row.map((c) => (/^strengths?\b/i.test(c) ? "S" : /^weakness/i.test(c) ? "W" : /^opportunit/i.test(c) ? "O" : /^threats?\b/i.test(c) ? "T" : ""));
      if (!kinds.some(Boolean)) continue;
      const nx = g[r + 1].map(rvS);
      const bad = { S: "", W: "", O: "", T: "" };
      kinds.forEach((k, c) => { if (!k) return; for (const x of stm(nx[c])) {
        const ok = k === "S" ? /(that|which)\s*led\s+to/i.test(x) && MEAS.test(x) : k === "W" ? /(that|which)\s*result(ed|s)\s+(to|in)/i.test(x) && MEAS.test(x) : /^\s*if\b[\s\S]*\bthen\b/i.test(x);
        if (!ok) { bad[k] = x; break; } } });
      if (bad.S || bad.W) addA("R08", { ind, kinds: [bad.S && "strengths", bad.W && "weaknesses"].filter(Boolean), text: rvShort(bad.S || bad.W, 100) }, "SWOT Matrix");
      if (bad.O || bad.T) addA("R09", { ind, kinds: [bad.O && "opportunities", bad.T && "threats"].filter(Boolean), text: rvShort(bad.O || bad.T, 100) }, "SWOT Matrix");
    }
  }

  // ---- 2. Key and immediate challenges
  const chals = sheets.filter((x) => /identification\s*of\s*challenge/i.test(x.name));
  const GOAL = /^(strengthen|conduct|provide|improve|ensure|increase|establish|develop|implement|promote|enhance|sustain|continue|maintain|hold|create|organize|intensify|utilize|use|adopt|encourage|train|monitor)\b/i;
  const JUDGE = /\b(incompetent|lazy|uncooperative|irresponsible|not supportive|unsupportive|careless|negligent|undisciplined|indifferent)\b/i;
  const NEED = /\b(need to|needs to|must|should|have to|has to)\b/i;
  for (const chal of chals) {
    const g = opt.pdf ? rvMergeDup(chal.grid, [1]) : chal.grid; let ind = "", kc = 0, ic = 1, on = false;
    for (let r = 0; r < g.length; r++) {
      const row = g[r].map(rvS), full = row.filter(Boolean);
      if (row.some((c) => /^key\s*(major)?\s*challenges/i.test(c))) { kc = row.findIndex((c) => /^key\s*(major)?\s*challenges/i.test(c)); ic = row.findIndex((c) => /^immediate\s*challenges/i.test(c)); on = true; continue; }
      if (!full.length) continue;
      if (full.every((x) => x === full[0])) { if (/^\d+\.\s/.test(full[0])) ind = rvShort(rvNoNum(full[0]), 90); continue; }
      if (!on) continue;
      const test = (t, kind) => {
        for (const x of rvS(t).split(/\n+/).map(rvNoNum).filter(Boolean)) {
          let why = "";
          if (JUDGE.test(x)) why = "is a judgmental statement"; else if (GOAL.test(x)) why = "reads as a goal or an activity"; else if (NEED.test(x)) why = "states a need, not the problem";
          if (why) { addA("R10", { ind, kind, text: rvShort(x, 100), why }, "Identification of Challenges"); break; }
        }
      };
      if (kc >= 0) test(row[kc], "key");
      if (ic >= 0 && ic !== kc) test(row[ic], "immediate");
    }
  }

  // ---- 2. Strategic directions and interventions; the proposed PPAs
  const proposed = [];
  const pcells = [];
  for (const si of sheets.filter((x) => /strategic\s*intervention/i.test(x.name))) {
    const g = opt.pdf ? rvMergeDup(si.grid, [1]) : si.grid; let ind = "", dc = -1, vc = -1, pc = -1, imc = -1;
    for (let r = 0; r < g.length; r++) {
      const row = g[r].map(rvS), full = row.filter(Boolean);
      if (row.some((c) => /^strategic\s*direction/i.test(c))) { dc = row.findIndex((c) => /^strategic\s*direction/i.test(c)); vc = row.findIndex((c) => /^strategic\s*intervention/i.test(c)); pc = row.findIndex((c) => /proposed\s*ppa/i.test(c)); imc = row.findIndex((c) => /^immediate/i.test(c)); continue; }
      if (!full.length) continue;
      if (full.every((x) => x === full[0])) { if (/^\d+\.\s/.test(full[0])) ind = rvShort(rvNoNum(full[0]), 90); continue; }
      if (dc < 0) continue;
      const bare = (x) => (/^\d+[.)]?$/.test(rvS(x)) ? "" : x);
      const imm = imc >= 0 ? row[imc] : "", d = bare(rvNoNum(row[dc])), v = vc >= 0 ? bare(rvNoNum(row[vc])) : "", p = pc >= 0 ? row[pc] : "";
      if (!imm && !d && !v) continue;
      if (/^(\d+\.\s*)?(percentage|number|ranking|gender parity|proportion)\b/i.test(rvS(row[dc])) && rvS(row[dc]) === rvS(vc >= 0 ? row[vc] : "")) { ind = rvShort(rvNoNum(row[dc]), 90); continue; }   // an indicator title row
      if (imm && (!rvS(row[0]) || row[0] === imm) && imm.split(/\s+/).length <= 4 && !/[.;\d]/.test(imm)) continue;   // level label row
      if (!d && !v && (imm.split(/\s+/).length <= 4 && !/[.]$/.test(imm) || /^\d+[.)]?$/.test(rvS(imm)))) continue;   // a level label (Kindergarten, Elementary …) or a bare number
      if (!d) addA("R11", { ind, text: `the immediate challenge "${rvShort(imm, 70)}" has no strategic direction. The direction states what the school wants to accomplish.` }, "Strategic Intervention");
      else if (d.split(/\s+/).length <= 2) addA("R11", { ind, text: `the strategic direction "${d}" is too short to say what the school wants to accomplish. State the broad objective (e.g. "Strengthen foundational numeracy from earlier grades").` }, "Strategic Intervention");
      if (!v) addA("R11", { ind, text: `the strategic direction "${rvShort(d, 70)}" has no strategic intervention. The intervention states how it will be done.` }, "Strategic Intervention");
      else if (v.split(/\s+/).length <= 3) addA("R11", { ind, text: `the strategic intervention "${v}" does not say how. State a concrete, measurable action.` }, "Strategic Intervention");
      else if (d && rvKey(d) === rvKey(v)) addA("R11", { ind, text: `the strategic direction and intervention are the same ("${rvShort(d, 60)}"). The direction says what; the intervention says how.` }, "Strategic Intervention");
      if (pc >= 0) { if (!rvS(p)) addA("R11", { ind, text: `the intervention "${rvShort(v || d, 60)}" has no proposed PPA.` }, "Strategic Intervention"); else { const qs = p.split(/\n|;|\s\/\s/).map((x) => (/^\(under\s*/i.test(x.trim()) ? x.trim().replace(/^\(under\s*/i, "").replace(/\)$/, "") : x).trim()).filter((x) => x.length > 2); proposed.push(...qs); pcells.push(qs); } }
    }
  }

  // ---- 3. Financial plan
  const fps = sheets.filter((x) => /financial\s*plan/i.test(x.name));
  if (fps.length) {
    const g = fps.flatMap((x) => x.grid), all = g.map((r) => r.map(rvS).join(" ")).join("\n");
    const hr = g.findIndex((r) => r.some((c) => /expected\s*end\s*output/i.test(rvS(c))));
    const seen = new Set();
    const fkAll = " " + rvS(all).replace(/\(.*?\)/g, " ").replace(/\bproject\b/gi, " ").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim() + " ";
    const funded = (p) => { const k = rvKey(p); const fk = fkAll, acr = rvAcr(p), words = k.split(" ").filter((w) => w.length > 3);
      return g.some((r) => r.some((c) => rvSame(c, p))) || (k.length > 3 && fk.includes(" " + k + " ")) || (acr && fk.includes(" " + acr + " ")) || (words.length >= 2 && words.filter((w) => fk.includes(" " + w + " ")).length / words.length >= 0.7); };
    for (const cell of pcells) { if (cell.some(funded)) continue; const p = cell[0], k = rvKey(p); if (!k || seen.has(k)) continue; seen.add(k); addA("R12", { ppa: rvShort(cell.join("; "), 70) }, "Financial Plan"); }
    if (false) for (const p of proposed) { const k = rvKey(p); if (!k || seen.has(k)) continue; seen.add(k);
      const fk = " " + rvKey(all) + " ", acr = rvAcr(p), words = k.split(" ").filter((w) => w.length > 3);
      const inFP = g.some((r) => r.some((c) => rvSame(c, p))) || (k.length > 3 && fk.includes(" " + k + " ")) || (acr && fk.includes(" " + acr + " ")) || (words.length >= 2 && words.filter((w) => fk.includes(" " + w + " ")).length / words.length >= 0.7);
      if (!inFP) addA("R12", { ppa: rvShort(p, 70) }, "Financial Plan"); }
    if (hr >= 0) {
      const H = g[hr].map(rvS), pcol = H.findIndex((c) => /strateg|ppa|intervention/i.test(c)), ocol = H.findIndex((c) => /expected\s*end\s*output/i.test(c));
      let fy = [];
      for (let r = hr; r < Math.min(g.length, hr + 4); r++) g[r].forEach((c, k) => { if (/^fy\s*20(26|27|28)/i.test(rvS(c)) || /^20(26|27|28)$/.test(rvS(c))) fy.push(k); });
      fy = [...new Set(fy)].sort((a, b) => a - b);
      const phys = fy.slice(0, 3), fin = fy.slice(3, 6);
      const blocks = new Map();
      for (let r = hr + 1; r < g.length; r++) {
        const row = g[r].map(rvS), ptxt = pcol >= 0 ? row[pcol] : "";
        if (!ptxt || /^subtotal|^grand total|^rows tagged/i.test(row[0] || "") || row.some((c) => /expected\s*end\s*output|^fy\s*20\d\d/i.test(c))) continue;
        const under = ptxt.match(/\(under\s+([^\n]+?)\)\s*(\n|$)/i);   // "label (under PPA)": the block belongs to the PPA
        const name = under ? under[1].trim() : ptxt.split(/\n|\s(?=Objective:|Strategy:|\[)/)[0].trim();
        if (/^(outcome\s*\d|strategic levers|objective:|\[|subtotal|grand total|note\b)/i.test(name) || name.split(/\s+/).length > 14) continue;   // headings, objective lines and notes
        if (!blocks.has(name)) blocks.set(name, { name, rows: 0, noP: new Set(), noF: new Set(), obj: ((ptxt.match(/objective:\s*(as stated in[^\n\[]*)/i) || [])[1] || "").trim() });
        const b = blocks.get(name);
        if (ocol >= 0 && !row[ocol]) continue;
        b.rows++;
        phys.forEach((c, k) => { if (rvNA(row[c])) b.noP.add(2026 + k); });
        fin.forEach((c, k) => { if (rvNA(row[c])) b.noF.add(2026 + k); });
      }
      for (const b of blocks.values()) {
        const ppaLike = /objective:/i.test(all) ? true : /^(\d+(\.\d+)+\s*)?project\b/i.test(b.name);
        if (proposed.length && ppaLike && !proposed.some((p) => rvSame(p, b.name)) && /objective:|project/i.test(b.name + all)) addA("R13", { ppa: rvShort(b.name, 70) }, "Financial Plan");
        if (b.noP.size) addA("R14", { ppa: rvShort(b.name, 70), what: "physical targets are missing", years: [...b.noP].sort(), n: b.rows }, "Financial Plan");
        if (b.noF.size) addA("R14", { ppa: rvShort(b.name, 70), what: "amounts are missing", years: [...b.noF].sort(), n: b.rows }, "Financial Plan");
        if (b.obj) addA("R16", { ppa: rvShort(b.name, 70), text: rvShort(b.obj, 60) }, "Financial Plan");
      }
    }
  }
  // many small findings of one kind become one comment with a list
  const lst = (xs, k = 20) => { const u = [...new Set(xs)]; return u.slice(0, k).join("; ") + (u.length > k ? `; and ${u.length - k} more` : ""); };
  const push = (code, where, text) => { if (!seenT.has(text)) { seenT.add(text); out.push({ code, pri: RV_BANK[code][0], where, text, on: true }); } };
  if (agg.R02) { const by = new Map(); for (const p of agg.R02) (by.get(p.ind) || by.set(p.ind, []).get(p.ind)).push(p);
    if (by.size <= 5) for (const [ind, ps] of by) push("R02", "Dashboard", `${ind}: target${ps.length > 1 ? "s" : ""} changed with no reason for revision – ${ps.map((p) => `${p.year}: ${p.from} → ${p.to}`).join("; ")}. Keep the approved target${ps.length > 1 ? "s" : ""}, or state the reason in the Reason(s) for Revision column.`);
    else push("R02", "Dashboard", `Dashboard: ${by.size} indicator row(s) have targets changed from the original with no reason for revision. Keep the approved targets, or state the reason in the Reason(s) for Revision column: ${lst([...by].map(([ind, ps]) => `${ind} (${ps.map((p) => `${p.year}: ${p.from} → ${p.to}`).join(", ")})`), 40)}.`); }
  if (agg.R08) push("R08", "SWOT Analysis", `SWOT: in ${agg.R08.length} indicator row(s), the ${[...new Set(agg.R08.flatMap((p) => p.kinds))].join(" and ")} do not follow the Division pattern. A strength states a number and "that/which led to" its result; a weakness states a number and "that/which resulted to" its result. Example: "${agg.R08[0].text}". Rows: ${lst(agg.R08.map((p) => p.ind || "—"), 15)}.`);
  if (agg.R09) push("R09", "SWOT Analysis", `SWOT: in ${agg.R09.length} indicator row(s), the ${[...new Set(agg.R09.flatMap((p) => p.kinds))].join(" and ")} are not written as "If …, then …". Example: "${agg.R09[0].text}". Rows: ${lst(agg.R09.map((p) => p.ind || "—"), 15)}.`);
  if (agg.R04) push("R04", "Dashboard", `Dashboard: ${agg.R04.length} indicator row(s) have no target for some years from 2026 to 2028 (write NA only if the indicator does not apply): ${lst(agg.R04.map((p) => `${p.ind} (${p.years.join(", ")})`), 15)}.`);
  if (agg.R05) push("R05", "Stock Taking", `Stock taking: ${agg.R05.length} PAP(s) are marked Stop, Continue or Modify with no reason. Please state the exact reason for each (relevance, impact, feasibility or reach, with data): ${lst(agg.R05.map((p) => `"${p.pap}" – ${p.act}`), 15)}.`);
  if (agg.R15) push("R15", "SWOT Analysis", `${agg.R15.length} PAP(s) marked Stop in the stock taking still appear under Existing Strategies in the SWOT. Only Continue and Modify PAPs move on to the SWOT: ${lst(agg.R15.map((p) => `"${p.pap}"`), 15)}.`);
  if (agg.R10) { const g = (w) => agg.R10.filter((p) => p.why === w); for (const [w, say] of [["reads as a goal or an activity", "read as goals or activities"], ["states a need, not the problem", "state needs, not problems"], ["is a judgmental statement", "are judgmental statements"]]) { const xs = g(w); if (xs.length) push("R10", "Identification of Challenges", `Challenges: ${xs.length} key or immediate challenge(s) ${say}. Write each as a problem – the condition, the specific area and the group affected (e.g. "Limited school-based coaching for Grade 4–6 teachers"). Examples: ${lst(xs.map((p) => `"${p.text}"`), 8)}.`); } }
  if (agg.R11) { const kinds = [[/^the immediate challenge .* has no strategic direction/, "have no strategic direction (what the school wants to accomplish)"], [/^the strategic direction .* too short/, "have a strategic direction too short to say what the school wants to accomplish"], [/has no strategic intervention/, "have no strategic intervention (how it will be done)"], [/does not say how/, "have an intervention that does not say how – state a concrete, measurable action"], [/are the same/, "repeat the direction as the intervention – the direction says what; the intervention says how"], [/has no proposed PPA/, "have no proposed PPA"]];
    for (const [re, say] of kinds) { const xs = agg.R11.filter((p) => re.test(p.text)); if (xs.length) push("R11", "Strategic Intervention", `Strategic directions and interventions: ${xs.length} row(s) ${say}: ${lst(xs.map((p) => p.ind + ((p.text.match(/"([^"]+)"/) || [])[1] ? ` ("${(p.text.match(/"([^"]+)"/) || [])[1]}")` : "")), 10)}.`); } }
  if (agg.R12) push("R12", "Financial Plan", `${agg.R12.length} proposed PPA(s) in the Strategic Intervention are not in the financial plan. Please add each with its outputs, physical and financial targets for 2026–2028: ${lst(agg.R12.map((p) => p.ppa))}.`);
  if (agg.R06) push("R06", "Stock Taking", `Stock taking: the reasons given for ${agg.R06.length} PAP(s) are too general. Please state the exact reason for each, based on relevance, impact, feasibility or reach, with data where possible: ${lst(agg.R06.map((p) => `"${p.pap}" (${rvShort(p.ind, 50)})`), 15)}.`);
  if (agg.R13) push("R13", "Financial Plan", `${agg.R13.length} PPA(s) are in the financial plan but no strategic intervention proposes them. Please link each to a strategy or remove it: ${lst(agg.R13.map((p) => p.ppa))}.`);
  const r14p = (agg.R14 || []).filter((p) => /physical/.test(p.what)), r14f = (agg.R14 || []).filter((p) => !/physical/.test(p.what));
  if (r14p.length) push("R14", "Financial Plan", `Financial plan: physical targets for 2026–2028 are missing for ${r14p.length} PPA(s): ${lst(r14p.map((p) => p.ppa))}. Please complete them.`);
  if (r14f.length) push("R14", "Financial Plan", `Financial plan: amounts for 2026–2028 are missing for ${r14f.length} PPA(s): ${lst(r14f.map((p) => p.ppa))}. Please complete them.`);
  if (agg.R16) push("R16", "Financial Plan", `Financial plan: the objective of ${agg.R16.length} PPA(s) only says "As stated in …": ${lst(agg.R16.map((p) => p.ppa))}. Please state each objective, taken from its strategic direction.`);
  return out.sort((a, b) => a.pri - b.pri);
}

// ------------------------------------------------------------------ sources
async function reviewOpenDraft() {
  const blob = await buildSipXlsx(toD(), await collectImages());
  const file = new File([blob], "book2.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const sheets = await gridsFromAny(file);
  return { school: { id: state.school.id || "", name: state.school.name || "" }, items: reviewSheets(sheets), fromDraft: true };
}
async function reviewFile(file) {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") return reviewPdf(file);
  const sheets = await gridsFromAny(file);
  const sc = rvSchoolOf(sheets);
  return { school: { id: sc.id, name: sc.name || file.name.replace(/\.xlsx?$/i, "") }, file: file.name, items: reviewSheets(sheets) };
}


// ------------------------------------------------------------------ PDF submissions (Book 2 saved or printed as PDF)
// Tables are rebuilt from the drawn cell borders (pdfread.js), put on one column grid per table, and merged cells are
// filled across and down as in the Excel reader. Each table is classed by its header; a table with no header that has the
// same column lines as the one before it (the next page) continues it.
const RV_TYPES = [["Dashboard", (t) => /\bKPIs?\b/.test(t) && /BASELINE/i.test(t)], ["Strategic Intervention", (t) => /strategic\s*direction/i.test(t)],
  ["Identification of Challenge", (t) => /key\s*(major)?\s*challenges/i.test(t) && /immediate/i.test(t)], ["Financial Plan", (t) => /expected\s*end\s*output/i.test(t)], ["PPA Directory", (t) => /\bacronym/i.test(t) && /\bPPA\b/.test(t)],
  ["SWOT Analysis", (t) => /strengths/i.test(t) && /opportunit/i.test(t) && /(existing|kpi|pillar|indicator)/i.test(t)], ["SWOT MATRIX", (t) => /strengths/i.test(t) && /weakness/i.test(t)],
  ["Stock Taking", (t) => /\baction\b/i.test(t) && /reason|justification/i.test(t)]];
async function pdfToSheets(file, log) {
  const lib = await pdfLib();
  const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isOffscreenCanvasSupported: false, isEvalSupported: false }).promise;
  const sheets = [], body = []; let prev = null, chars = 0, fpText = null;
  for (let p = 1; p <= pdf.numPages; p++) {
    if (log && (p === 1 || p % 10 === 0)) log(`Reading ${file.name}: page ${p} of ${pdf.numPages}…`);
    const page = await pdf.getPage(p), tc = await page.getTextContent();
    const items = tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.hypot(it.transform[2], it.transform[3]) || 8 }));
    chars += items.reduce((a, it) => a + it.s.length, 0);
    const g = await pageGraphics(page, lib, false);
    const { tables, body: b } = pageTables(items, g.H, g.V);
    if (p <= 3) body.push(items.map((it) => it.s).join(" "));
    const ptxt = items.map((it) => it.s).join(" ");
    if (fpText !== null && fpText.open && /PPA\s*DIRECTORY|ANNUAL\s*IMPLEMENTATION\s*PLAN|SCHOOL\s*MONITORING|RISK\s*MANAGEMENT/i.test(ptxt.slice(0, 400))) fpText.open = false;
    if (fpText !== null && fpText.open) fpText.push(ptxt);
    for (const t of tables) {
      const xs = uniq(t.rows.flatMap((r) => r.cells.flatMap((c) => [c.x0, c.x1])), 2);
      const grid = [];
      t.rows.forEach((r, ri) => {
        const row = new Array(Math.max(1, xs.length - 1)).fill("");
        for (const c of r.cells) {
          const txt = parasOf(c.items, c.x1 - 2).join(" ").replace(/\s+/g, " ").trim();
          for (let k = 0; k + 1 < xs.length; k++) {
            const mid = (xs[k] + xs[k + 1]) / 2;
            if (mid >= c.x0 - 1 && mid <= c.x1 + 1) row[k] = c.cont && !txt && grid.length ? grid[grid.length - 1][k] : txt;
          }
        }
        grid.push(row);
      });
      const head = grid.slice(0, 6).flat().join(" ");
      const type = (RV_TYPES.find(([, f]) => f(head)) || [])[0];
      const same = prev && prev.page >= p - 1 && prev.xs.length === xs.length;
      if (!type && same) prev.sheet.grid.push(...grid);
      else if (type) { const sh = { name: type + (sheets.some((x) => x.name.startsWith(type)) ? " (p" + p + ")" : ""), grid }; sheets.push(sh); prev = { sheet: sh, xs, page: p }; if (type === "Financial Plan" && fpText === null) { fpText = [ptxt]; fpText.open = true; } continue; }
      if (prev && same) prev.page = p;
    }
  }
  if (fpText) sheets.push({ name: "Financial Plan (text)", grid: [[fpText.join(" ")]] });   // every page from the financial plan on, for finding PPA names
  return { sheets, body, chars, pages: pdf.numPages };
}
// a Book 2 PDF as workbook sheets (one sheet per part, pages joined), for reading it back into the app
async function book2SheetsFromPdf(file, log) {
  const { sheets, body } = await pdfToSheets(file, log);
  const by = new Map();
  for (const s of sheets) { if (/\(text\)/.test(s.name)) continue; const n = s.name.replace(/ \(p\d+\)$/, ""); if (!by.has(n)) by.set(n, { name: n, grid: [] }); by.get(n).grid.push(...s.grid); }
  const out = [...by.values()];
  const fixW = (t) => rvS(t).replace(/\b(which|that)(led|resulted)\b/gi, "$1 $2");
  for (const sh of out) {
    sh.grid = sh.grid.map((r) => r.map(fixW));
    if (/swot analysis/i.test(sh.name)) sh.grid = rvMergeDup(sh.grid, [0, 1]);
    else if (/stock taking/i.test(sh.name) || /challenge|strategic intervention/i.test(sh.name)) sh.grid = rvMergeDup(sh.grid, [1]);
  }
  const has = (re) => out.some((x) => re.test(x.name));
  const parts = [/stock taking/i, /identification of challenge/i, /strategic intervention/i, /swot analysis/i].filter(has).length;
  const dash = out.find((x) => /^dashboard$/i.test(x.name)), revised = dash && dash.grid.slice(0, 8).flat().some((c) => /^revised$/i.test(rvS(c)));
  return { sheets: out, body, isBook2: !!dash && revised && parts >= 3 };
}
async function reviewPdf(file, log) {
  const { sheets, body, chars, pages } = await pdfToSheets(file, log);
  if (!chars) throw new Error("This PDF has no text (a scanned picture). Ask the school for the Excel workbook or a PDF saved from Excel.");
  let sc = rvSchoolOf(sheets);
  if (!sc.id) { const t = body.join(" "); const m = t.match(/School ID\s*:?\s*(\d{6})/i) || file.name.match(/\b(\d{6})\b/); if (m) sc = { id: m[1], name: "" }; }
  if (typeof AKLAN_SCHOOLS !== "undefined") {
    const nz = (t) => " " + rvS(t).toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim() + " ";
    if (!sc.id) { const m = file.name.match(/\b(\d{6})\b/); if (m && AKLAN_SCHOOLS.some((x) => x[0] === m[1])) sc.id = m[1]; }
    if (!sc.id) {   // the school's name on the cover, the first pages or the file name (longest match wins)
      const hay = nz(body.join(" ") + " " + file.name.replace(/[_-]+/g, " "));
      let best = null; for (const x of AKLAN_SCHOOLS) { const k = nz(x[1].replace(/\s*\(.*?\)/g, "")); if (k.length > 8 && hay.includes(k) && (!best || k.length > best[1])) best = [x, k.length]; }
      if (best) sc = { id: best[0][0], name: best[0][1] };
    }
    if (sc.id && !sc.name) { const k = AKLAN_SCHOOLS.find((x) => x[0] === sc.id); if (k) sc.name = k[1]; }
  }
  const found = [...new Set(sheets.map((x) => x.name.replace(/ \(p\d+\)$/, "")))];
  const items = reviewSheets(sheets, { pdf: true });
  return { school: { id: sc.id, name: sc.name || file.name.replace(/\.pdf$/i, "") }, file: file.name, items, pdf: { pages, found } };
}
// ------------------------------------------------------------------ Word copy of the comments
async function reviewDocx(rv) {
  const { Document, Packer, Paragraph, TextRun, AlignmentType } = docx;
  const F = "Bookman Old Style", R = (t, o = {}) => new TextRun({ text: t, font: F, size: 22, ...o });
  const P = (kids, o = {}) => new Paragraph({ spacing: { after: 120 }, ...o, children: Array.isArray(kids) ? kids : [R(kids)] });
  const kids = [
    P([R("SCHOOLS DIVISION OF AKLAN – PLANNING AND RESEARCH", { bold: true })], { alignment: AlignmentType.CENTER }),
    P([R("Review of Book 2: DEDP-aligned School Improvement Plan 2026–2028", { bold: true, size: 26 })], { alignment: AlignmentType.CENTER }),
    P([R("School: ", { bold: true }), R(`${rv.school.name || "—"}${rv.school.id ? " (School ID " + rv.school.id + ")" : ""}`)]),
    P([R("Date: ", { bold: true }), R(new Date(rv.at || Date.now()).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" }))]),
  ];
  const on = rv.items.filter((x) => x.on);
  let n = 0;
  for (const pr of [1, 2, 3]) {
    const xs = on.filter((x) => x.pri === pr);
    kids.push(P([R(`${pr}. ${RV_PRI[pr]}`, { bold: true, color: "1F3864" })], { spacing: { before: 200, after: 100 } }));
    if (!xs.length) kids.push(P([R("No item to fix.", { italics: true })]));
    xs.forEach((x) => kids.push(P([R(`${++n}. `, { bold: true }), R(x.text)], { indent: { left: 360, hanging: 360 } })));
  }
  const picks = (rv.picks || []).filter((x) => x.on && rvS(x.text));
  if (picks.length) { kids.push(P([R("Other comments", { bold: true, color: "1F3864" })], { spacing: { before: 200, after: 100 } })); picks.forEach((x) => kids.push(P([R(`${++n}. `, { bold: true }), R(x.text)], { indent: { left: 360, hanging: 360 } }))); }
  if (rvS(rv.remarks)) kids.push(P([R("Remarks: ", { bold: true }), R(rv.remarks)], { spacing: { before: 200 } }));
  kids.push(P([R(`Items to fix: ${n}.`, { bold: true })], { spacing: { before: 200 } }));
  kids.push(P([R("Reviewed by:", { bold: true })], { spacing: { before: 400, after: 400 } }), P([R((rv.by || "").toUpperCase(), { bold: true })], { spacing: { after: 0 } }), P([R(rv.byPos || "")]));
  const d = new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kids }] });
  return Packer.toBlob(d);
}

// ------------------------------------------------------------------ the reviewer's name and position, from the account
function rvSigner() {
  try { const s = JSON.parse(localStorage.getItem("rvSigner") || "null"); if (s && s.by) return s; } catch (e) {}
  const raw = (CLOUD.user && CLOUD.user.name) || "";
  const [n, ...rest] = raw.split(",");
  const pos = rest.join(",").trim().replace(/\bSEPS\b/, "Senior Education Program Specialist");
  return { by: (n || "").trim(), byPos: pos };
}
const rvFileName = (rv, tail) => `${rv.school.id ? rv.school.id + " " : ""}${rv.school.name || rv.file || "School"}`.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() + tail;

// ------------------------------------------------------------------ the school's PDF returned with the comments on top
async function pdfLibOut() { if (!window.PDFLib) await loadScript(libPath("pdf-lib.min.js")); return window.PDFLib; }
const rvAnsi = (t) => String(t ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/₱/g, "PHP ").replace(/•/g, "-").replace(/[^\x20-\x7E -ÿ]/g, "");
async function reviewedPdf(rv) {
  const { PDFDocument, StandardFonts, rgb } = await pdfLibOut();
  const out = await PDFDocument.create();
  const F = await out.embedFont(StandardFonts.TimesRoman), B = await out.embedFont(StandardFonts.TimesRomanBold), I = await out.embedFont(StandardFonts.TimesRomanItalic);
  const W = 595.28, H = 841.89, M = 56, navy = rgb(0.12, 0.22, 0.39), red = rgb(0.75, 0, 0);
  let page = out.addPage([W, H]), y = H - M;
  const newPage = () => { page = out.addPage([W, H]); y = H - M; };
  const wrap = (t, f, s, w) => { const lines = []; let cur = ""; for (const word of rvAnsi(t).split(/\s+/).filter(Boolean)) { const nx = cur ? cur + " " + word : word; if (f.widthOfTextAtSize(nx, s) > w && cur) { lines.push(cur); cur = word; } else cur = nx; } if (cur) lines.push(cur); return lines; };
  const text = (t, o = {}) => {
    const f = o.f || F, s = o.s || 11, x0 = M + (o.indent || 0), w = W - M - x0, lh = s * 1.3;
    const lines = wrap(t, f, s, w - (o.hang || 0));
    lines.forEach((ln, i) => {
      if (y - lh < M) newPage();
      const x = o.center ? (W - f.widthOfTextAtSize(ln, s)) / 2 : x0 + (i ? o.hang || 0 : 0);
      page.drawText(ln, { x, y: y - s, size: s, font: f, color: o.color || rgb(0, 0, 0) });
      y -= lh;
    });
    y -= o.after ?? 4;
  };
  const on = rv.items.filter((x) => x.on), picks = (rv.picks || []).filter((x) => x.on && rvS(x.text));
  const date = new Date(rv.at || Date.now()).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
  text("SCHOOLS DIVISION OF AKLAN - PLANNING AND RESEARCH", { f: B, s: 11, center: true, color: navy, after: 2 });
  text("REVIEW OF BOOK 2: DEDP-ALIGNED SCHOOL IMPROVEMENT PLAN 2026-2028", { f: B, s: 13, center: true, color: navy, after: 12 });
  text(`School: ${rv.school.name || rv.file}${rv.school.id ? " (School ID " + rv.school.id + ")" : ""}`, { f: B });
  text(`Date reviewed: ${date}`);
  text(`Items to fix: ${on.length + picks.length}`, { f: B, color: red, after: 10 });
  let n = 0;
  for (const pr of [1, 2, 3]) {
    const xs = on.filter((x) => x.pri === pr);
    text(`${pr}. ${RV_PRI[pr]}`, { f: B, s: 12, color: navy, after: 4 });
    if (!xs.length) text("No item to fix.", { f: I, indent: 18, after: 8 });
    xs.forEach((x) => text(`${++n}. ${x.text}`, { indent: 18, hang: 16, after: 5 }));
    y -= 6;
  }
  if (picks.length) { text("Other comments", { f: B, s: 12, color: navy, after: 4 }); picks.forEach((x) => text(`${++n}. ${x.text}`, { indent: 18, hang: 16, after: 5 })); y -= 6; }
  if (rvS(rv.remarks)) text(`Remarks: ${rv.remarks}`, { after: 10 });
  text("Please fix the items above and resubmit your Book 2. Your submitted file follows this page.", { f: I, after: 22 });
  text("Reviewed by:", { after: 22 });
  text(rvS(rv.by).toUpperCase(), { f: B, after: 0 });
  text(rv.byPos || "", {});
  // the school's own pages, with a small stamp on the first one
  const src = await PDFDocument.load(new Uint8Array(await rv.src.arrayBuffer()), { ignoreEncryption: true });
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p, i) => {
    out.addPage(p);
    if (i === 0) { const sz = p.getSize(), t = rvAnsi(`Reviewed - SDO Aklan, Planning and Research, ${date} (${on.length + picks.length} items to fix)`); p.drawText(t, { x: Math.max(10, sz.width - F.widthOfTextAtSize(t, 8) - 18), y: sz.height - 14, size: 8, font: B, color: red }); }
  });
  return new Blob([await out.save()], { type: "application/pdf" });
}
async function reviewOut(rv) { return rv.src && /\.pdf$/i.test(rv.src.name || "") ? { blob: await reviewedPdf(rv), name: rvFileName(rv, " - Book 2 reviewed.pdf") } : { blob: await reviewDocx(rv), name: rvFileName(rv, " - Book 2 review comments.docx") }; }
async function reviewZip() {
  const z = new JSZip(), ok = RVW.list.filter((r) => !r.error);
  for (const rv of ok) { const o = await reviewOut(rv); z.file(o.name, o.blob); }
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Reviews");
  ws.columns = [{ header: "School ID", width: 11 }, { header: "School", width: 46 }, { header: "File submitted", width: 44 }, { header: "Items to fix", width: 12 }, { header: "Targets & stock-taking", width: 14 }, { header: "Format", width: 10 }, { header: "Financial plan", width: 12 }, { header: "Reviewed on", width: 14 }];
  ws.getRow(1).font = { bold: true };
  for (const rv of RVW.list) { const on = rv.error ? [] : rv.items.filter((x) => x.on); const c = (p) => on.filter((x) => x.pri === p).length;
    ws.addRow([rv.school.id || "", rv.school.name || "", rv.file || "", rv.error ? "Could not read: " + rv.error : on.length + (rv.picks || []).filter((x) => x.on).length, c(1), c(2), c(3), new Date(rv.at).toLocaleDateString()]); }
  z.file("Review summary.xlsx", await wb.xlsx.writeBuffer());
  return z.generateAsync({ type: "blob" });
}

// ------------------------------------------------------------------ the page
const RVW = { list: [], idx: 0 };
function viewReview(m) {
  const admin = cloudOn() && CLOUD.user && CLOUD.user.role === "admin";
  m.append(h("h2", {}, admin ? "Division review of Book 2" : "Check my Book 2 against the Division review"),
    h("p", { class: "muted" }, admin ? "Upload the schools' Book 2 PDFs (several at once). Untick any comment you do not want to send, then download the reviewed PDFs: each is the school's own PDF with your comments on the first page." :
      "Checks follow the Division's priorities: (1) targets and stock-taking, (2) format – SWOT, challenges, strategic directions and interventions, (3) the financial plan. Fix what it lists before you submit."));
  const box = h("div", {});
  const btns = h("p", {});
  if (admin) {
    const inp = h("input", { type: "file", accept: ".pdf,.xlsx,.xlsm,.xls", multiple: true, style: "display:none", onchange: async () => {
      const fs = [...inp.files]; if (!fs.length) return;
      const list = [];
      for (const [i, f] of fs.entries()) { box.innerHTML = `<p class='muted'>Checking ${i + 1} of ${fs.length}: ${f.name}…</p>`; try { const rv = await reviewFile(f); rv.src = f; list.push(rv); } catch (er) { list.push({ school: { name: f.name, id: "" }, file: f.name, items: [], error: er.message }); } }
      rvStart(list); drawRv(box); inp.value = ""; } });
    btns.append(h("button", { onclick: () => inp.click() }, "Upload submitted Book 2 (PDF or Excel)"), inp, " ");
  }
  btns.append(h("button", { class: admin ? "ghost" : "", onclick: async (e) => { e.target.disabled = true; box.innerHTML = "<p class='muted'>Checking the open school's Book 2…</p>"; try { const rv = await reviewOpenDraft(); rvStart([rv]); } catch (er) { box.innerHTML = ""; box.append(h("p", { class: "err" }, "Could not check: " + er.message)); } e.target.disabled = false; drawRv(box); } },
    admin ? `Check the open school (${state.school.short || state.school.name || "none"})` : "Check my Book 2"));
  m.append(btns, box);
  if (RVW.list.length) drawRv(box);
}
function rvStart(list) {
  const sg = rvSigner();
  for (const rv of list) { rv.at = Date.now(); rv.by = sg.by; rv.byPos = sg.byPos; rv.picks = RV_PICK.map(([code, text]) => ({ code, text, on: false })); rv.remarks = ""; }
  RVW.list = list; RVW.idx = 0;
}
function drawRv(box) {
  box.innerHTML = "";
  if (!RVW.list.length) return;
  const admin = cloudOn() && CLOUD.user && CLOUD.user.role === "admin";
  const ok = RVW.list.filter((r) => !r.error);
  // all schools at a glance, and one click for every reviewed file
  if (admin) {
    const t = h("table", {}, h("tr", {}, h("th", {}, "School"), h("th", {}, "Items"), h("th", {}, "")));
    RVW.list.forEach((r, i) => t.append(h("tr", { class: i === RVW.idx ? "cur" : "" }, h("td", {}, `${r.school.name || r.file}${r.school.id ? " (" + r.school.id + ")" : ""}`),
      h("td", {}, r.error ? "could not read" : String(r.items.filter((x) => x.on).length)), h("td", {}, i === RVW.idx ? h("b", {}, "open") : h("button", { class: "tiny", onclick: () => { RVW.idx = i; drawRv(box); } }, "Open")))));
    const sg = h("span", { class: "muted" }, ` Signed as ${RVW.list[0].by || "—"}${RVW.list[0].byPos ? ", " + RVW.list[0].byPos : ""} `);
    const change = h("button", { class: "tiny ghost", onclick: () => { const by = prompt("Reviewer's name:", RVW.list[0].by) ; if (by === null) return; const byPos = prompt("Position:", RVW.list[0].byPos); if (byPos === null) return; localStorage.setItem("rvSigner", JSON.stringify({ by, byPos })); RVW.list.forEach((r) => { r.by = by; r.byPos = byPos; }); drawRv(box); } }, "change");
    box.append(h("div", { class: "card" }, h("p", {},
      h("button", { onclick: async (e) => { e.target.disabled = true; e.target.textContent = "Preparing…"; try { download(await reviewZip(), `Book 2 reviews ${new Date().toISOString().slice(0, 10)} (${ok.length} schools).zip`); } catch (er) { toast("Could not prepare: " + er.message, true); } e.target.disabled = false; e.target.textContent = `Download all reviewed files (${ok.length})`; } }, `Download all reviewed files (${ok.length})`), sg, change),
      h("p", { class: "muted" }, "One zip: each school's reviewed PDF (its own PDF with your comments on the first page) and a Review summary.xlsx list. Upload the PDFs to the shared “Returned” folder in Drive."), t));
  }
  const rv = RVW.list[RVW.idx];
  if (rv.error) { box.append(h("p", { class: "err" }, `${rv.file}: ${rv.error}`)); return; }
  const cnt = (p) => rv.items.filter((x) => x.pri === p).length;
  box.append(h("div", { class: "card" }, h("p", {}, h("b", {}, rv.school.name || rv.file || "School"), rv.school.id ? ` • School ID ${rv.school.id}` : "", rv.file ? h("span", { class: "muted" }, ` • ${rv.file}`) : ""),
    h("p", {}, `${rv.items.length} item(s) found: ${cnt(1)} on targets and stock-taking, ${cnt(2)} on format, ${cnt(3)} on the financial plan. All are ticked; untick what should not be sent.`),
    rv.pdf && rv.pdf.found ? h("p", { class: "muted" }, `PDF: ${rv.pdf.pages} pages; parts read: ${rv.pdf.found.filter((x) => !/\(text\)/.test(x)).join(", ") || "none"}.`) : ""));
  for (const pr of [1, 2, 3]) {
    const xs = rv.items.filter((x) => x.pri === pr);
    const card = h("div", { class: "card" }, h("h3", {}, `${pr}. ${RV_PRI[pr]} (${xs.length})`));
    if (!xs.length) card.append(h("p", { class: "muted" }, "Nothing found."));
    xs.forEach((x) => card.append(h("div", { class: "rv-item" },
      h("label", {}, h("input", { type: "checkbox", checked: x.on, onchange: (e) => { x.on = e.target.checked; } }), ` ${x.code} • ${RV_BANK[x.code][1]} • ${x.where}`),
      h("textarea", { rows: Math.min(10, Math.ceil(x.text.length / 140) + 1), style: "width:100%", oninput: (e) => { x.text = e.target.value; } }, x.text))));
    box.append(card);
  }
  if (admin) {
    const pc = h("details", { class: "card" }, h("summary", {}, "More comments that need your judgment (optional)"), h("p", { class: "muted" }, "Tick the ones that apply and fill in the blanks in { }."));
    rv.picks.forEach((x) => pc.append(h("div", { class: "rv-item" }, h("label", {}, h("input", { type: "checkbox", checked: x.on, onchange: (e) => { x.on = e.target.checked; } }), " " + x.code),
      h("textarea", { rows: Math.min(10, Math.ceil(x.text.length / 140) + 1), style: "width:100%", oninput: (e) => { x.text = e.target.value; } }, x.text))));
    pc.append(h("p", {}, "Remarks:"), h("textarea", { rows: 3, style: "width:100%", oninput: (e) => { rv.remarks = e.target.value; } }, rv.remarks || ""));
    box.append(pc);
  }
  const act = h("p", {});
  if (rv.src && /\.pdf$/i.test(rv.src.name || "")) act.append(h("button", { onclick: async () => { const o = await reviewOut(rv); download(o.blob, o.name); } }, "Download this school's reviewed PDF"), " ");
  act.append(h("button", { class: rv.src ? "ghost" : "", onclick: async () => download(await reviewDocx(rv), rvFileName(rv, " - Book 2 review comments.docx")) }, "Comments only (Word)"));
  if (admin && rv.fromDraft && CUR.startsWith("c_")) act.append(" ", h("button", { onclick: () => {
    state.review = { at: Date.now(), by: rv.by, byPos: rv.byPos, remarks: rv.remarks, items: rv.items.filter((x) => x.on).map((x) => ({ pri: x.pri, code: x.code, text: x.text })), picks: rv.picks.filter((x) => x.on).map((x) => ({ code: x.code, text: x.text })) };
    save(); toast("Comments saved to the school's account. The school will see them when it signs in.");
  } }, "Release the comments to this school"));
  box.append(act);
}

// what a school sees after the Division releases comments
function reviewCard() {
  const r = state.review; if (!r || !r.items) return null;
  const all = [...r.items, ...(r.picks || []).map((x) => ({ pri: 9, text: x.text }))];
  const card = h("div", { class: "card", style: "border-left:4px solid #C00000" }, h("h3", {}, `Division review comments (${new Date(r.at).toLocaleDateString()})`),
    h("p", { class: "muted" }, `${all.length} item(s) to fix${r.by ? ", reviewed by " + r.by : ""}. Fix them in the tabs, make the files again, and resubmit.`));
  const ol = h("ol", {}); all.forEach((x) => ol.append(h("li", {}, x.text))); card.append(ol);
  if (r.remarks) card.append(h("p", {}, h("b", {}, "Remarks: "), r.remarks));
  card.append(h("button", { class: "tiny", onclick: async () => download(await reviewDocx({ school: { name: state.school.name, id: state.school.id }, at: r.at, by: r.by, byPos: r.byPos, remarks: r.remarks, items: r.items.map((x) => ({ ...x, on: true })), picks: (r.picks || []).map((x) => ({ ...x, on: true })) }), `${state.school.short || "School"} - Book 2 review comments.docx`) }, "Download as Word"));
  return card;
}

// ------------------------------------------------------------------ corrections: a checked Book 2 PDF read back and fixed
// Fixes what rules can fix (SWOT pattern, If-then, challenges as problems, directions and interventions, PPAs, financial plan
// links) and lists what only the school can supply (missing targets, amounts, exact stock-taking reasons).
function applyDivisionFixes() {
  const fixed = [], todo = [], nm = (c) => (state.ppas.find((p) => p.code === c) || {}).name || "";
  const lead = (g) => rvShort(g.items[0].title.replace(/\s*:\s*$/, ""), 70);
  const okS = (t) => /(that|which)\s+led\s+to/i.test(t) && /\d|functional|available|satisfactory|outstanding/i.test(t);
  const okW = (t) => /(that|which)\s+result(ed|s)\s+(to|in)/i.test(t) && /\d|functional|available|satisfactory|outstanding|not|no\b/i.test(t);
  const okIf = (t) => /^\s*if\b[\s\S]*\bthen\b/i.test(t);
  const GOAL = /^(strengthen|improve|enhance|intensify|increase|raise|conduct|hold|organize|implement|provide|establish|develop|create|adopt|use|utilize|train|monitor|ensure|sustain|maintain|continue|promote|encourage)\s+(.+)$/i;
  const asProblem = (t) => {
    let x = rvS(t).replace(/\.$/, ""), m;
    if ((m = x.match(GOAL))) { const v = m[1].toLowerCase(), rest = m[2]; x = (/^(increase|raise)$/.test(v) ? "Low " : /^(strengthen|improve|enhance|intensify)$/.test(v) ? "Limited " : "Lack of ") + rest; }
    else if (/\bneeds? to\b/i.test(x)) x = x.replace(/\bneeds? to\b/i, "does not yet");
    else if (/\bneeds?\b/i.test(x)) x = x.replace(/\bneed\b/i, "lack").replace(/\bneeds\b/i, "lacks");
    else if (/\bmust be\b/i.test(x)) x = x.replace(/\bmust be\b/i, "are not always");
    else if (/\b(must|should|have to|has to)\b/i.test(x)) x = x.replace(/\b(must|should|have to|has to)\b/i, "do not yet");
    else return null;
    return x.charAt(0).toUpperCase() + x.slice(1) + ".";
  };
  const JUDGE = /\b(incompetent|lazy|uncooperative|irresponsible|not supportive|unsupportive|careless|negligent|undisciplined|indifferent)\b/i;
  for (const g of narrGroups()) {
    const id = g.items[0].id, n = state.narr[id]; if (!n) continue;
    const st = typeof starterFor === "function" ? starterFor(g) : null, ind = lead(g);
    // SWOT
    if (n.swot) {
      if (n.swot.S && !okS(n.swot.S) && st && st.swot.S) { n.swot.S = st.swot.S; fixed.push(`${ind}: strength rewritten to the Division pattern (a number + "which led to").`); }
      if (n.swot.W && !okW(n.swot.W) && st && st.swot.W) { n.swot.W = st.swot.W; fixed.push(`${ind}: weakness rewritten to the Division pattern (a number + "which resulted to").`); }
      if (n.swot.O && !okIf(n.swot.O) && st && st.swot.O) { n.swot.O = st.swot.O; fixed.push(`${ind}: opportunity rewritten as "If …, then …".`); }
      if (n.swot.T && !okIf(n.swot.T) && st && st.swot.T) { n.swot.T = st.swot.T; fixed.push(`${ind}: threat rewritten as "If …, then …".`); }
      if (st && st.swot.est) n.swot.est = st.swot.est;
      if (/\(choose\)/.test(n.swot.ppa || "") || !rvS(n.swot.ppa)) { const c = n.strat.map((x) => x[2]).find(Boolean) || (st && st.strat.map((x) => x[2]).find(Boolean)); if (c) { n.swot.ppa = "Name of PPA: " + nm(c); fixed.push(`${ind}: SWOT "Name of PPA" filled in (${nm(c)}).`); } }
    }
    // challenges
    const fixCh = (t, kind) => { if (!rvS(t)) return t; if (JUDGE.test(t)) { todo.push(`${ind}: the ${kind} challenge "${rvShort(t, 70)}" is judgmental – rewrite it with facts.`); return t; } const p = /^(strengthen|improve|enhance|intensify|increase|raise|conduct|hold|organize|implement|provide|establish|develop|create|adopt|use|utilize|train|monitor|ensure|sustain|maintain|continue|promote|encourage)\b/i.test(rvS(t)) || /\b(need|needs|must|should|have to|has to)\b/i.test(t) ? asProblem(t) : null; if (p) { fixed.push(`${ind}: ${kind} challenge rewritten as a problem ("${rvShort(p, 70)}").`); return p; } return t; };
    n.key = fixCh(n.key, "key");
    n.imm = n.imm.map((x) => fixCh(x, "immediate"));
    // directions, interventions, PPAs
    n.strat = n.imm.map((x, k) => {
      const sx = n.strat[k] || ["", "", ""]; let [d, v, c] = sx;
      const sd = st && st.strat[k] ? st.strat[k] : st && st.strat[0];
      if (rvS(x) && (!rvS(d) || rvS(d).split(/\s+/).length <= 2) && sd && sd[0]) { d = sd[0]; fixed.push(`${ind}: strategic direction ${rvS(sx[0]) ? "rewritten" : "added"} – what the school wants to accomplish ("${rvShort(d, 60)}").`); }
      if (!c) { c = (sd && sd[2]) || (st && st.strat.map((q) => q[2]).find(Boolean)) || ""; if (c) fixed.push(`${ind}: proposed PPA added (${nm(c)}).`); }
      if (rvS(x) && !rvS(v) && sd && sd[1]) { v = sd[1]; fixed.push(`${ind}: strategic intervention added ("${rvShort(v, 60)}").`); }
      else if (rvS(v) && rvS(v).split(/\s+/).length <= 3 && c) { v = rvS(v).replace(/\.$/, "") + `, through the ${nm(c)}, monitored at each quarterly SMEA.`; fixed.push(`${ind}: strategic intervention expanded to say how ("${rvShort(v, 70)}").`); }
      return [d, v, c];
    });
    // stock taking: what only the school knows
    for (const x of n.stock) if (x[1] && !/^none$/i.test(rvS(x[1])) && !rvS(x[2]).replace(/[—-]/g, "")) todo.push(`${ind}: give the exact reason for "${rvShort(x[1], 50)}" (${x[0]}) in the stock taking.`);
  }
  // financial plan: every proposed PPA funded
  const used = new Set(); for (const g of narrGroups()) { const n = state.narr[g.items[0].id]; if (n) n.strat.forEach((x, k) => { if (n.imm[k] && x[2]) used.add(x[2]); }); }
  const funded = new Set(state.fin.map((e) => e[2]).filter(Boolean));
  for (const c of used) if (!funded.has(c)) {
    const g = narrGroups().find((gg) => { const n = state.narr[gg.items[0].id]; return n && n.strat.some((x) => x[2] === c); });
    const n = g && state.narr[g.items[0].id], st = n && n.strat.find((x) => x[2] === c);
    const p = state.ppas.find((q) => q.code === c);
    state.fin.push([(g && g.items[0].outcome <= 5 ? g.items[0].outcome : 3), `All levels: ${g ? g.items[0].title.replace(/\s*:\s*$/, "") : ""}`, c, null, st ? st[0] : "New project proposed by the School Planning Team.", "NEW", [[st ? st[1] : "Activities conducted", "Number of activities conducted", [null, null, null, null], [null, null, null, null]]], "MOOE"]);
    if (p) p.status = p.status || "New (proposed)";
    fixed.push(`Financial plan: "${nm(c)}" added because the Strategic Intervention proposes it.`);
    todo.push(`Financial plan: enter the physical targets and amounts for 2026–2028 of "${nm(c)}".`);
  }
  for (const e of state.fin) {
    const outs = e[6] || [];
    if (outs.length && outs.every((o) => (o[3] || []).slice(1).every((v) => v === null || v === undefined || v === ""))) todo.push(`Financial plan: enter the amounts for 2026–2028 of "${nm(e[2]) || rvShort(e[3] || e[1], 60)}".`);
    if (e[2] && !used.has(e[2])) todo.push(`Financial plan: "${nm(e[2])}" is not proposed by any strategic intervention – link it in the Narrative tab or remove it.`);
  }
  for (const g of narrGroups()) { const n = state.narr[g.items[0].id]; if (n && n.swot && /\(choose\)/.test(n.swot.ppa || "")) todo.push(`${lead(g)}: choose the school project for this indicator (SWOT "Name of PPA", Narrative tab).`); }
  if (state.levels !== "K6") todo.push("Dashboard: write the number of teachers or learners per level beside each % target, as in the pilot SIPs (Targets tab, \"count|%\").");
  // targets the school must supply
  for (const i of struct()) { const t = state.targets[i.id]; if (t && t.src !== "NA" && t.t.some((x) => !rvS(x))) todo.push(`Targets: ${rvShort(i.title, 60)}${i.level ? " – " + i.level : ""} has no target for some years (Targets tab).`); }
  state.fixes = { at: Date.now(), fixed: [...new Set(fixed)], todo: [...new Set(todo)] };
  save();
  return state.fixes;
}
function fixesCard() {
  const f = state.fixes; if (!f) return null;
  const card = h("div", { class: "card", style: "border-left:4px solid #2E75B6" }, h("h3", {}, "Corrections from the Division review"),
    h("p", {}, `${f.fixed.length} correction(s) made by the app, ${f.todo.length} item(s) for you to complete. Check them, then click Create to make the corrected Book 2 files.`));
  if (f.todo.length) { const ol = h("ol", {}); f.todo.slice(0, 60).forEach((x) => ol.append(h("li", {}, x))); card.append(h("p", {}, h("b", {}, "For you to complete:")), ol); }
  const d = h("details", {}, h("summary", {}, `Corrections made by the app (${f.fixed.length})`)); const ul = h("ul", {}); f.fixed.forEach((x) => ul.append(h("li", {}, x))); d.append(ul); card.append(d);
  return card;
}
