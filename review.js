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
const rvAcr = (name) => { const m = rvS(name).split("\n")[0].match(/\b(?:project\s+)?([A-Z][A-Z0-9]{2,})\b/); return m ? m[1].toLowerCase() : ""; };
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
      if (missing.length && missing.length < 3 || (missing.length === 3 && rvS(e.base) && !/^n\/?a$/i.test(rvS(e.base)))) add("R04", { ind, years: missing }, "Dashboard");
      const noCount = yrs.filter((y, k) => { const v = rvS(e.t[k]); if (!/%/.test(v)) return false; const n = v.includes("|") ? v.split("|")[0] : ""; return !n || rvNA(n); });
      if (noCount.length) r01.push(ind + (noCount.length < 3 ? ` (${noCount.join(", ")})` : ""));
      yrs.forEach((y, k) => {
        const o = rvS((e.orig || [])[k]).split("|").pop(), t = rvS(e.t[k]).split("|").pop();
        if (!o || rvNA(o) || !t || rvNA(t) || rvS((e.why || [])[k])) return;
        const a = rvNum(o, t), b = rvNum(t, o);
        if (a !== null && b !== null ? Math.abs(a - b) > 0.01 : o.replace(/\s/g, "").toLowerCase() !== t.replace(/\s/g, "").toLowerCase()) add("R02", { ind, year: y, from: o, to: t }, "Dashboard");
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
      if (!reason || /^[—–-]+$/.test(reason)) { add("R05", { ind: label, pap: rvShort(pap, 60), act: act[1] }, where); continue; }
      const words = reason.split(/\s+/).length;
      const generic = /^(for (the )?improvement|to (sustain|continue|improve|maintain)( it)?|needed|necessary|important|effective|helpful|relevant|good|ok|very good|continue|modify|stop)\.?$/i.test(reason);
      const evidence = /\d|%|relevan|align|impact|kpi|feasib|capacit|resource|cost|fund|budget|reach|equity|learner|pupil|teacher|result|gain|data|rate|score|performance|adopt|attendance|low|high|delay|outdated|duplicate/i.test(reason);
      if (generic || (words < 6 && !/\d/.test(reason) && !evidence)) add("R06", { ind: label, pap: rvShort(pap, 60), reason: rvShort(reason, 70) }, where);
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
        if (ec >= 0) for (const st of stops) if (rvSame(st.pap, row[ec].replace(/^name of ppa:\s*/i, ""))) add("R15", { pap: st.pap, ind }, "SWOT Analysis");
        const bad = (c, re, num) => { if (c < 0) return ""; for (const x of stmts(row[c])) if (!(re.test(x) && (!num || MEAS.test(x)))) return x; return ""; };
        const bS = bad(sc, /(that|which)\s+led\s+to/i, true), bW = bad(wc, /(that|which)\s+result(ed|s)\s+(to|in)/i, true);
        const bO = bad(oc, /^\s*if\b[\s\S]*\bthen\b/i), bT = bad(tc, /^\s*if\b[\s\S]*\bthen\b/i);
        if (bS || bW) add("R08", { ind, kinds: [bS && "strengths", bW && "weaknesses"].filter(Boolean), text: rvShort(bS || bW, 100) }, "SWOT Analysis");
        if (bO || bT) add("R09", { ind, kinds: [bO && "opportunities", bT && "threats"].filter(Boolean), text: rvShort(bO || bT, 100) }, "SWOT Analysis");
      }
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
          if (why) { add("R10", { ind, kind, text: rvShort(x, 100), why }, "Identification of Challenges"); break; }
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
      if (!d) add("R11", { ind, text: `the immediate challenge "${rvShort(imm, 70)}" has no strategic direction. The direction states what the school wants to accomplish.` }, "Strategic Intervention");
      else if (d.split(/\s+/).length <= 2) add("R11", { ind, text: `the strategic direction "${d}" is too short to say what the school wants to accomplish. State the broad objective (e.g. "Strengthen foundational numeracy from earlier grades").` }, "Strategic Intervention");
      if (!v) add("R11", { ind, text: `the strategic direction "${rvShort(d, 70)}" has no strategic intervention. The intervention states how it will be done.` }, "Strategic Intervention");
      else if (v.split(/\s+/).length <= 3) add("R11", { ind, text: `the strategic intervention "${v}" does not say how. State a concrete, measurable action.` }, "Strategic Intervention");
      else if (d && rvKey(d) === rvKey(v)) add("R11", { ind, text: `the strategic direction and intervention are the same ("${rvShort(d, 60)}"). The direction says what; the intervention says how.` }, "Strategic Intervention");
      if (pc >= 0) { if (!rvS(p)) add("R11", { ind, text: `the intervention "${rvShort(v || d, 60)}" has no proposed PPA.` }, "Strategic Intervention"); else { const qs = p.split(/\n|;|\s\/\s/).map((x) => x.replace(/^\(under\s*/i, "").replace(/\)$/, "").trim()).filter((x) => x.length > 2); proposed.push(...qs); pcells.push(qs); } }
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
    for (const cell of pcells) { if (cell.some(funded)) continue; const p = cell[0], k = rvKey(p); if (!k || seen.has(k)) continue; seen.add(k); add("R12", { ppa: rvShort(cell.join("; "), 70) }, "Financial Plan"); }
    if (false) for (const p of proposed) { const k = rvKey(p); if (!k || seen.has(k)) continue; seen.add(k);
      const fk = " " + rvKey(all) + " ", acr = rvAcr(p), words = k.split(" ").filter((w) => w.length > 3);
      const inFP = g.some((r) => r.some((c) => rvSame(c, p))) || (k.length > 3 && fk.includes(" " + k + " ")) || (acr && fk.includes(" " + acr + " ")) || (words.length >= 2 && words.filter((w) => fk.includes(" " + w + " ")).length / words.length >= 0.7);
      if (!inFP) add("R12", { ppa: rvShort(p, 70) }, "Financial Plan"); }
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
        const name = ptxt.split(/\n|\s(?=Objective:|Strategy:|\[)/)[0].trim();
        if (!blocks.has(name)) blocks.set(name, { name, rows: 0, noP: new Set(), noF: new Set(), obj: ((ptxt.match(/objective:\s*(as stated in[^\n\[]*)/i) || [])[1] || "").trim() });
        const b = blocks.get(name);
        if (ocol >= 0 && !row[ocol]) continue;
        b.rows++;
        phys.forEach((c, k) => { if (rvNA(row[c])) b.noP.add(2026 + k); });
        fin.forEach((c, k) => { if (rvNA(row[c])) b.noF.add(2026 + k); });
      }
      for (const b of blocks.values()) {
        const ppaLike = /objective:/i.test(all) ? true : /^(\d+(\.\d+)+\s*)?project\b/i.test(b.name);
        if (proposed.length && ppaLike && !proposed.some((p) => rvSame(p, b.name)) && /objective:|project/i.test(b.name + all)) add("R13", { ppa: rvShort(b.name, 70) }, "Financial Plan");
        if (b.noP.size) add("R14", { ppa: rvShort(b.name, 70), what: "physical targets are missing", years: [...b.noP].sort(), n: b.rows }, "Financial Plan");
        if (b.noF.size) add("R14", { ppa: rvShort(b.name, 70), what: "amounts are missing", years: [...b.noF].sort(), n: b.rows }, "Financial Plan");
        if (b.obj) add("R16", { ppa: rvShort(b.name, 70), text: rvShort(b.obj, 60) }, "Financial Plan");
      }
    }
  }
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
  ["Identification of Challenge", (t) => /key\s*(major)?\s*challenges/i.test(t) && /immediate/i.test(t)], ["Financial Plan", (t) => /expected\s*end\s*output/i.test(t)],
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
    if (p <= 3) body.push(...parasOf(b));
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
async function reviewPdf(file, log) {
  const { sheets, body, chars, pages } = await pdfToSheets(file, log);
  if (!chars) throw new Error("This PDF has no text (a scanned picture). Ask the school for the Excel workbook or a PDF saved from Excel.");
  let sc = rvSchoolOf(sheets);
  if (!sc.id) { const t = body.join(" "); const m = t.match(/School ID\s*:?\s*(\d{6})/i) || file.name.match(/\b(\d{6})\b/); if (m) sc = { id: m[1], name: "" }; }
  if (!sc.name && sc.id && typeof AKLAN_SCHOOLS !== "undefined") { const k = AKLAN_SCHOOLS.find((x) => x[0] === sc.id); if (k) sc.name = k[1]; }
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

// ------------------------------------------------------------------ the page
const RVW = { list: [], idx: 0 };
function viewReview(m) {
  const admin = cloudOn() && CLOUD.user && CLOUD.user.role === "admin";
  m.append(h("h2", {}, admin ? "Division review of Book 2" : "Check my Book 2 against the Division review"),
    h("p", { class: "muted" }, "Checks follow the Division's priorities: (1) targets and stock-taking, (2) format – SWOT, challenges, strategic directions and interventions, (3) the financial plan and its alignment with the strategic interventions. Every comment comes from a fixed comment bank; nothing is sent outside your browser."));
  const box = h("div", {});
  const btns = h("p", {},
    h("button", { onclick: async (e) => { e.target.disabled = true; box.innerHTML = "<p class='muted'>Checking the open school's Book 2…</p>"; try { const rv = await reviewOpenDraft(); rvStart([rv]); } catch (er) { box.innerHTML = ""; box.append(h("p", { class: "err" }, "Could not check: " + er.message)); } e.target.disabled = false; drawRv(box); } },
      admin ? `Review the open school (${state.school.short || state.school.name || "none"})` : "Check my Book 2"));
  if (admin) {
    const inp = h("input", { type: "file", accept: ".xlsx,.xlsm,.xls,.pdf", multiple: true, style: "display:none", onchange: async () => {
      const fs = [...inp.files]; if (!fs.length) return; box.innerHTML = `<p class='muted'>Checking ${fs.length} workbook(s)…</p>`;
      const list = []; for (const f of fs) { try { list.push(await reviewFile(f)); } catch (er) { list.push({ school: { name: f.name, id: "" }, file: f.name, items: [], error: er.message }); } }
      rvStart(list); drawRv(box); inp.value = ""; } });
    btns.append(" ", h("button", { onclick: () => inp.click() }, "Upload submitted Book 2 (Excel or PDF)"), inp);
  }
  m.append(btns, box);
  if (RVW.list.length) drawRv(box);
}
function rvStart(list) {
  for (const rv of list) { rv.at = Date.now(); rv.by = (CLOUD.user && CLOUD.user.name) || ""; rv.byPos = ""; rv.picks = RV_PICK.map(([code, text]) => ({ code, text, on: false })); rv.remarks = ""; }
  RVW.list = list; RVW.idx = 0;
}
function drawRv(box) {
  box.innerHTML = "";
  if (!RVW.list.length) return;
  const admin = cloudOn() && CLOUD.user && CLOUD.user.role === "admin";
  if (RVW.list.length > 1) box.append(h("p", {}, "Workbook: ", h("select", { onchange: (e) => { RVW.idx = +e.target.value; drawRv(box); } },
    ...RVW.list.map((r, i) => h("option", { value: i, selected: i === RVW.idx }, `${r.school.name || r.file} (${r.items.length} items)`)))));
  const rv = RVW.list[RVW.idx];
  if (rv.error) { box.append(h("p", { class: "err" }, `${rv.file}: ${rv.error}`)); return; }
  const cnt = (p) => rv.items.filter((x) => x.pri === p).length;
  box.append(h("div", { class: "card" }, h("p", {}, h("b", {}, rv.school.name || rv.file || "School"), rv.school.id ? ` • School ID ${rv.school.id}` : ""),
    h("p", {}, `${rv.items.length} item(s) to check: ${cnt(1)} on targets and stock-taking, ${cnt(2)} on format, ${cnt(3)} on the financial plan.`)));
  for (const pr of [1, 2, 3]) {
    const xs = rv.items.filter((x) => x.pri === pr);
    const card = h("div", { class: "card" }, h("h3", {}, `${pr}. ${RV_PRI[pr]} (${xs.length})`));
    if (!xs.length) card.append(h("p", { class: "muted" }, "Nothing found."));
    xs.forEach((x) => card.append(h("div", { class: "rv-item" },
      h("label", {}, h("input", { type: "checkbox", checked: x.on, onchange: (e) => { x.on = e.target.checked; } }), ` ${x.code} • ${RV_BANK[x.code][1]} • ${x.where}`),
      h("textarea", { rows: 2, style: "width:100%", oninput: (e) => { x.text = e.target.value; } }, x.text))));
    box.append(card);
  }
  if (admin) {
    const pc = h("div", { class: "card" }, h("h3", {}, "Comments that need the reviewer's judgment"), h("p", { class: "muted" }, "Tick the ones that apply and fill in the blanks in { }."));
    rv.picks.forEach((x) => pc.append(h("div", { class: "rv-item" }, h("label", {}, h("input", { type: "checkbox", checked: x.on, onchange: (e) => { x.on = e.target.checked; } }), " " + x.code),
      h("textarea", { rows: 2, style: "width:100%", oninput: (e) => { x.text = e.target.value; } }, x.text))));
    pc.append(h("p", {}, "Remarks:"), h("textarea", { rows: 3, style: "width:100%", oninput: (e) => { rv.remarks = e.target.value; } }, rv.remarks || ""),
      h("p", {}, "Reviewed by: ", h("input", { value: rv.by, oninput: (e) => { rv.by = e.target.value; } }), " Position: ", h("input", { value: rv.byPos, placeholder: "e.g. Senior Education Program Specialist", oninput: (e) => { rv.byPos = e.target.value; } })));
    box.append(pc);
  }
  const act = h("p", {}, h("button", { onclick: async () => download(await reviewDocx(rv), `${(rv.school.name || "School").replace(/[^\p{L}\p{N} ._-]/gu, "")} - Book 2 review comments.docx`) }, "Download the comments (Word)"));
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
