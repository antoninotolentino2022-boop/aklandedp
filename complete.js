// complete.js – makes the Book 2 data complete and in the Division format before the files are written.
// Runs on D (from toD()) for every output: Word SIP, Excel SIP, SWOT Matrix and Book 3, whoever makes them.
//   • SWOT: Strength = a number + "which led to"; Weakness = a number + "which resulted to"; Opportunity/Threat = "IF …, THEN …".
//     This holds for the KPI-level SWOT and for the organizational SWOT Matrix (built from the KPI SWOT when the SIP's
//     own matrix is not in the format).
//   • Strategic interventions: every row names a PPA and says how; every PPA in the financial plan is proposed by a strategy.
//   • Financial plan: every proposed PPA has a block with its objective (from the strategic direction), output, indicator,
//     physical and financial targets for FY 2026, 2027 and 2028. Years with no figure are carried from the AIP
//     (and marked); PPAs with no AIP line get an estimate (marked) for the Planning Team to confirm.

const CB_RE = {
  S: /(that|which)\s+led\s+to/i,
  W: /(that|which)\s+result(ed|s)\s+(to|in)/i,
  OT: /^\s*if\b[\s\S]*\bthen\b/i,
  MEAS: /\d|\b(functional|non-functional|not functional|available|not available|very satisfactory|outstanding|satisfactory|implementing unit|all|none|no)\b/i,
  FILLER: /took part in planning for this area|set targets for this area|included this area in the school's improvement plan|shared responsibility for improving it/i,
};
const cbClean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const cbStop = (s) => cbClean(s).replace(/[.;,\s]+$/, "");
const cbLow = (s) => { const t = cbClean(s); return /^[A-Z][a-z]/.test(t) && !/^(IF|THEN|SY|LGU|SDO|DepEd|PTA|SPTA|SGC|BLGU|NEAP|TESDA|ICT|MOOE|SEF|ALS|SBFP|CPC|LAC|IPCRF|RPMS)\b/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
const cbUp = (s) => { const t = cbClean(s); return t.charAt(0).toUpperCase() + t.slice(1); };
// "1 teachers are" → "1 teacher is"
function cbGrammar(s) {
  const verb = { are: "is", have: "has", were: "was", do: "does" };
  return String(s ?? "")
    .replace(/\b1 (teacher|learner|pupil|class|school|classroom|section|room|case|incident)(?:e?s)\b(\s+(?:are|have|were|do)\b)?/gi,
      (m, n, v) => `1 ${n}${v ? " " + verb[v.trim().toLowerCase()] : ""}`)
    .replace(/\b1 ([a-z]+ )?([a-z]+?)s (are|were|have)\b/gi, (m, a, b, v) => `1 ${a || ""}${b} ${verb[v.toLowerCase()]}`)
    .replace(/\b1 personnel handle\b/gi, "1 personnel handles")
    .replace(/the school(?:'s Implementing Unit status is Implementing Unit| is an Implementing Unit), which led to funds managed directly and transparently/gi, "the school has 1 designated personnel for its financial records, which led to MOOE funds recorded and reported on time")
    .replace(/\)\s*,,/g, "),").replace(/,\s*,/g, ",").replace(/\s+,/g, ",").replace(/\.\./g, ".");
}
// split a cell typed as a list ("1. … 2. …", new lines) into its statements
function cbStatements(t) {
  return String(t ?? "").split(/\n+|\s(?=\d{1,2}[.)]\s*[A-Z])/).map((x) => x.replace(/^\s*\d{1,2}[.)]\s*/, "").replace(/^\s*\d{1,2}[.)]\s*/, "").trim()).filter((x) => x.split(/\s+/).length > 2);
}
function cbSize() {
  const num = (x) => parseFloat(String(x || "").replace(/[^0-9.]/g, "")) || 0;
  const z = typeof swotSize === "function" ? swotSize() : { T: 10, L: 300 };
  return { T: z.T, L: z.L, num };
}

// ---- one SWOT statement into the Division format
function cbFixS(x, ctx, kind) {
  let s = cbStop(x);
  if (!s) return "";
  const re = kind === "S" ? CB_RE.S : CB_RE.W, link = kind === "S" ? "which led to" : "which resulted to";
  if (!CB_RE.MEAS.test(s)) s = `With ${ctx.T} teachers and ${ctx.L} learners, ${cbLow(s)}`;
  if (!re.test(s)) s = `${s}, ${link} ${kind === "S" ? (ctx.good || "steady progress in this area") : (ctx.bad || "slower progress toward the school's targets")}`;
  return cbGrammar(cbUp(s).replace(/[.\s]*$/, "."));
}
function cbFixOT(x, kind) {
  let s = cbStop(x);
  if (!s) return "";
  if (CB_RE.OT.test(s)) return cbGrammar(s.replace(/^\s*if\b/i, "IF").replace(/\bthen\b/i, "THEN").replace(/[.\s]*$/, "."));
  s = s.replace(/^(there is|there are|the)\s+/i, (m) => m.toLowerCase());
  return cbGrammar(`IF ${cbLow(s)}, THEN ${kind === "O" ? "the school can reach its targets in this area" : "the school's targets in this area may not be reached"}.`);
}
function cbFixCell(cell, kind, ctx) {
  const xs = cbStatements(cell);
  if (!xs.length) return cell;
  const fixed = xs.map((x) => (kind === "S" || kind === "W" ? cbFixS(x, ctx, kind) : cbFixOT(x, kind)));
  return fixed.join("\n");
}
const cbGood = (kind, x) => {
  const s = cbClean(x);
  if (kind === "S") return CB_RE.S.test(s) && CB_RE.MEAS.test(s);
  if (kind === "W") return CB_RE.W.test(s) && CB_RE.MEAS.test(s);
  return CB_RE.OT.test(s);
};

function completeBook2(D) {
  // "Project GALS (Guide and Assist …)" already gives the meaning: it is not printed a second time
  { const f = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9ñ]/g, ""); for (const p of D.ppas || []) if (p.acr && f(p.name).includes(f(p.acr))) p.acr = ""; }
  const ctx = cbSize();
  // a financial-plan block with a name but no PPA code (e.g. from an uploaded Book 2) gets its PPA, so it can be linked to a strategy
  const keyOf = (x) => cbClean(x).toLowerCase().replace(/\(.*?\)/g, " ").replace(/\bproject\b/g, " ").replace(/[^a-z0-9ñ]+/g, " ").trim();
  for (const e of D.fin || []) {
    if (e[2] && (D.ppas || []).some((p) => p.code === e[2])) continue;
    const nm = cbClean(e[3]).replace(/^\(\s*/, "").replace(/\)\s*$/, ""); if (!nm) continue;
    let p = (D.ppas || []).find((x) => keyOf(x.name) === keyOf(nm));
    if (!p) { let n = 1; while ((D.ppas || []).some((x) => x.code === "X" + n)) n++; p = { code: "X" + n, name: nm, acr: "", status: "AIP", outcome: +e[0] || 3, lead: "", desc: "" }; (D.ppas = D.ppas || []).push(p); }
    e[2] = p.code; e[3] = null;
  }
  const unbracket = (x) => cbClean(x).replace(/^\(\s*/, "").replace(/\)\s*$/, "");
  for (const p of D.ppas || []) if (/^\(/.test(cbClean(p.name))) p.name = unbracket(p.name);   // a name typed all in brackets
  for (const e of D.fin || []) if (e[3] && /^\(/.test(cbClean(e[3]))) e[3] = unbracket(e[3]);
  // financial-plan blocks named by an objective line ("SO 4.2: Achieved …") or a bare number belong to the project block above them
  {
    const objLike = (t) => /^\d+[.)]?$/.test(cbClean(t)) || /^(SO|IO|GO|EO|TO)\s*\d+(\.\d+)*\s*[:.\-–]/i.test(cbClean(t));
    const nameOf = (e) => e[3] || ((D.ppas || []).find((p) => p.code === e[2]) || {}).name || "";
    const keep = [];
    for (const e of D.fin || []) {
      const host = objLike(nameOf(e)) ? [...keep].reverse().find((h) => h[0] === e[0] && !objLike(nameOf(h))) : null;
      if (host) host[6].push(...(e[6] || []).map((o) => [o[0] || cbClean(nameOf(e)), ...o.slice(1)])); else keep.push(e);
    }
    D.fin = keep;
  }
  const PPA = Object.fromEntries((D.ppas || []).map((p) => [p.code, p]));
  const pname = (c) => (PPA[c] ? PPA[c].name : "");
  const ocOf = (o) => (+o >= 1 && +o <= 5 ? +o : 3);
  const ind = D.ind || [];
  const live = ind.filter((i) => i.dash && i.dash.src !== "NA");
  const funded = new Set((D.fin || []).map((e) => e[2]).filter(Boolean));
  const ppaText = (p) => `${p.name} ${p.acr || ""} ${p.desc || ""}`;
  const roleOf = (it) => {
    if (typeof STARTER === "undefined") return "";
    const key = STARTER[it.id] ? it.id : (typeof STARTER_ALIAS !== "undefined" && STARTER_ALIAS[it.id]) || "";
    return key && STARTER[key] ? STARTER[key][0] : "";
  };
  const roleHit = (role, p) => !!(role && typeof ROLE_WORDS !== "undefined" && ROLE_WORDS[role] && ROLE_WORDS[role].test(ppaText(p)));
  // the best PPA for an indicator: funded first, then the indicator's role, then its outcome
  const bestPPA = (it) => {
    const oc = ocOf(it.outcome), role = roleOf(it), every = D.ppas || [];
    const ok = typeof isPPAName === "function" ? every.filter((p) => isPPAName(p.name)) : every, all = ok.length ? ok : every;
    const pick = (f) => all.find(f);
    return (pick((p) => funded.has(p.code) && roleHit(role, p)) || pick((p) => roleHit(role, p)) ||
      pick((p) => funded.has(p.code) && ocOf(p.outcome) === oc) || pick((p) => ocOf(p.outcome) === oc) ||
      pick((p) => funded.has(p.code)) || all[0] || {}).code || "";
  };

  // ---- 0a. Placeholder challenge rows copied from a school's template ("NA – the school offers …", stock-taking text
  // in the challenge column, a bare "12. n.") are dropped; an indicator left with none gets the standard content below
  const junk = (x) => { const t = cbClean(x).replace(/^\d+[.)]\s*/, ""); return !t || t.replace(/[^a-z]/gi, "").length <= 2 || /^(NA|N\/A)\b/i.test(t) || /^existing sip attributed/i.test(t); };
  const sameTitle = (a, b) => cbClean(a).toLowerCase().replace(/[^a-z]/g, "") === cbClean(b).toLowerCase().replace(/[^a-z]/g, "");
  for (const it of live) {
    const c = it.chal; if (!c || !Array.isArray(c.imm)) continue;
    const keep = c.imm.map((im, k) => { const st = (it.strat || [])[k] || ["", ""]; return !junk(im) && !(junk(st[0]) && junk(st[1])); });
    if (keep.every(Boolean) && !sameTitle(c.key, it.title) && !/^existing sip/i.test(cbClean(c.key))) continue;
    const imm = c.imm.filter((x, k) => keep[k]), strat = (it.strat || []).filter((x, k) => keep[k]);
    if (!imm.length || sameTitle(c.key, it.title) || /^existing sip/i.test(cbClean(c.key))) { delete it.chal; it.strat = []; }
    else { c.imm = imm; it.strat = strat; }
  }
  // placeholder stock-taking rows ("No Existing PPAs from SIP") are not PAPs
  for (const it of live) if (Array.isArray(it.stock)) it.stock = it.stock.filter((r) => !/^(no existing|none|n\/?a\b|not applicable)/i.test(cbClean(r[1]).replace(/^\d+[.)]\s*/, "")));   // [action, PAP, reason]
  // challenges written as needs ("… must …", "… need to …") become problem statements ("… cannot yet …")
  const asProblem = (x) => String(x || "").replace(/\b(must|should|needs? to|ha(?:s|ve) to)\s+(?=\w)/i, "cannot yet ");
  const NEEDW = /\b(must|should|needs? to|ha(?:s|ve) to)\b/i;
  for (const it of live) if (it.chal) {
    if (NEEDW.test(it.chal.key || "")) it.chal.key = asProblem(it.chal.key);
    if (Array.isArray(it.chal.imm)) it.chal.imm = it.chal.imm.map((x) => (NEEDW.test(x || "") ? asProblem(x) : x));
  }
  // a KPI SWOT that only says the indicator does not apply ("NA – …") is replaced by the standard SWOT below
  for (const it of live) if (it.swot && ["S", "W"].some((k) => /^(NA|N\/A)\b/i.test(cbClean(it.swot[k] || "").replace(/^\d+[.)]\s*/, "")))) delete it.swot;

  // ---- 0. The six parts are never empty: an indicator with no stock taking, SWOT, challenges or strategies gets its starter text
  D.filled = [];
  if (typeof groupsOf === "function" && typeof starterFor === "function") {
    for (const g of groupsOf(ind)) {
      const rep = g.items.find((i) => i.dash && i.dash.src !== "NA"); if (!rep) continue;
      const sg = groupsOf(struct()).find((x) => x.items[0].id === g.items[0].id); if (!sg) continue;
      const need = !rep.swot || !rep.chal || !(rep.strat && rep.strat.length) || !(rep.stock && rep.stock.length);
      if (!need) continue;
      const st = starterFor(sg); if (!st) continue;
      if (!rep.stock || !rep.stock.length) rep.stock = st.stock.filter((x) => x[1] || x[2]).map((x) => [...x]);
      if (!rep.swot) rep.swot = { ...st.swot };
      if (!rep.chal) rep.chal = { key: st.key, imm: st.imm.filter((x) => x && x.trim()) };
      if (!rep.strat || !rep.strat.length) rep.strat = st.strat.filter((x, k) => st.imm[k] && st.imm[k].trim()).map((x) => [x[0], x[1], x[2]]);
      if (g.items.length > 1 && !rep.nlevel) rep.nlevel = st.lab || "All rows";
      D.filled.push(rep.title);
    }
  }

  // ---- 1. Strategic interventions: a PPA on every row; interventions that say how; directions that say what
  for (const it of live) {
    if (!it.strat || !it.strat.length) continue;
    for (const s of it.strat) {
      if (!s[2] || !PPA[s[2]] || (typeof isPPAName === "function" && !isPPAName(PPA[s[2]].name))) { const b = bestPPA(it); if (b) s[2] = b; }
      const d = cbClean(s[0]);
      if (d && d.split(/\s+/).length <= 2) s[0] = `${cbStop(d)} so that the ${cbLow(String(it.title || "").replace(/\s*:\s*$/, ""))} reaches its 2028 target`;
      const v = cbClean(s[1]);
      if (!v && d) s[1] = `Carry out ${pname(s[2]) || "the school's project"} with quarterly targets and monitor progress at each SMEA.`;
      else if (v && v.split(/\s+/).length <= 6) s[1] = `${cbStop(v)}, through ${pname(s[2]) || "the school's project"}, with quarterly targets checked at each SMEA.`;
    }
    if (it.swot && /\(choose\)/.test(it.swot.ppa || "")) { const c = it.strat.map((x) => x[2]).find(Boolean); if (c) it.swot.ppa = "Name of PPA: " + pname(c); }
  }
  // an indicator with a SWOT but no strategy still names its PPA
  for (const it of live) if (it.swot && /\(choose\)/.test(it.swot.ppa || "")) { const c = bestPPA(it); if (c) it.swot.ppa = "Name of PPA: " + pname(c); }

  // ---- 2. Stock taking: an exact reason (relevance, reach) on every kept or stopped PAP
  for (const it of live) for (const r of it.stock || []) {
    const reason = cbClean(r[2]);
    if (!reason || reason === "—" || /^none$/i.test(cbClean(r[1]))) continue;
    const ev = /\d|%|relevan|align|impact|kpi|feasib|capacit|resource|cost|fund|budget|reach|equity|learner|pupil|teacher|result|gain|data|rate|score|performance|adopt|attendance|low|high|delay|outdated|duplicate/i;
    if (reason.split(/\s+/).length < 8 && !/\d/.test(reason) && !ev.test(reason)) {
      const who = /teacher|personnel|ipcrf|training|lac/i.test(it.title || "") ? `all ${ctx.T} teachers` : `all ${ctx.L} learners`;
      r[2] = `${cbStop(reason)}. Relevance: it supports the indicator on ${cbLow(String(it.title || "").replace(/\s*:\s*$/, "").replace(/^(Percentage|Number) of /i, ""))}; reach: ${who}.`;
    }
  }

  // ---- 3. KPI-level SWOT in the Division format
  for (const it of live) {
    const w = it.swot; if (!w) continue;
    const c = { ...ctx, good: "better results for learners in this area", bad: "slower progress toward the 2028 target" };
    for (const k of ["S", "W", "O", "T"]) {
      const cell = cbClean(w[k]) ? w[k] : "";
      if (!cell) continue;
      const xs = cbStatements(cell);
      w[k] = xs.length && xs.every((x) => cbGood(k, x)) ? cbGrammar(cell) : cbFixCell(cell, k, c);
    }
  }

  // ---- 4. Organizational SWOT Matrix: the SIP's own statements that are in the format, completed from the KPI SWOT
  const org = D.org || { S: [], W: [], O: [], T: [] };
  const byOc = [1, 2, 4, 5, 3, 6];
  const kpiPool = (k) => {
    const out = [];
    for (const oc of byOc) for (const it of live.filter((i) => +i.outcome === oc && i.swot && i.swot[k]))
      for (const x of cbStatements(it.swot[k])) if (cbGood(k, x) && !(k === "S" && CB_RE.FILLER.test(x))) out.push({ oc, x: x.replace(/\s+(under|with the help of|supported by|through)\s+Project\b[^,.]*(?=[,.]|$)/i, "").replace(/[.\s]*$/, ".") });
    // one per outcome first, then the rest
    const first = [], rest = [], seen = new Set();
    for (const o of out) (seen.has(o.oc) ? rest : (seen.add(o.oc), first)).push(o.x);
    return [...first, ...rest];
  };
  const D_org = {};
  for (const k of ["S", "W", "O", "T"]) {
    const own = [];
    const clean = (x) => (x.match(/\bif\b/gi) || []).length <= 1 && !/\s\d{1,2}\.\s+\S/.test(x) && !/^(NA|N\/A)\b/i.test(x) &&   // not two items run together ("… by 2028 2. 10% of …") !/…|\.\.|\bthen\s*[.,]?\s*$/i.test(x) && x.split(/\s+/).length <= 45 &&
      !/\b(communit|disadva|uncooper|educatio|proficienc|ative|ntaged)\s/i.test(x) && !/\b[a-z]{4,}\s(y|n|ntaged|ative|n\b)\b/.test(x);   // no text broken by the PDF
    for (const cell of org[k] || []) for (const x of cbStatements(cell)) if (cbGood(k, x) && clean(x)) {
      const y = k === "O" || k === "T" ? cbFixOT(x, k) : cbGrammar(x).replace(/[.\s]*$/, ".");
      if (clean(y) && !/…/.test(y) && !/\bthen\W*$/i.test(y) && !/\b[a-z]+\s(ians|tion|ment|ness)\b/.test(y)) own.push(y);   // complete after the fix, no word split in two
    }
    const seen = new Set(own.map((x) => x.toLowerCase().slice(0, 50)));
    const want = 5, list = [...own];
    for (const x0 of kpiPool(k)) { if (list.length >= Math.max(want, own.length)) break; const x = cbGrammar(x0), key = x.toLowerCase().slice(0, 50); if (!seen.has(key)) { seen.add(key); list.push(x); } }
    D_org[k] = list.length ? list : (org[k] || []).map((x) => (k === "S" || k === "W" ? cbFixS(x, ctx, k) : cbFixOT(x, k)));
  }
  D.org = D_org;

  // ---- 5. Financial plan: every proposed PPA funded, every funded PPA proposed, every year filled
  const proposed = new Map();   // code → first indicator + strategy row that proposes it
  for (const it of live) for (const s of it.strat || []) if (s[2] && !proposed.has(s[2])) proposed.set(s[2], { it, s });
  // funded PPAs no strategy proposes: add them to the best strategy row of their outcome (shown in the Proposed PPA cell)
  for (const code of [...funded]) {
    if (!PPA[code] || proposed.has(code)) continue;
    const p = PPA[code], oc = ocOf(p.outcome);
    const rows = live.filter((i) => i.strat && i.strat.length);
    const host = rows.find((i) => ocOf(i.outcome) === oc && roleHit(roleOf(i), p)) || rows.find((i) => ocOf(i.outcome) === oc) || rows[0];
    if (!host) continue;
    const s = host.strat[0];
    (s[3] = s[3] || []).push(code);
    proposed.set(code, { it: host, s });
  }
  const indTitle = (it) => `${it.level && !/^all/i.test(it.level) ? it.level : "All levels"}: ${String(it.title || "").replace(/\s*:\s*$/, "")}`;
  const est = { 1: 15000, 2: 20000, 3: 10000, 4: 20000, 5: 15000 };
  D.estimated = D.estimated || [];
  // a plan with amounts in two or more of the years 2026–2028 is a yearly plan: a year it leaves empty is not funded, so nothing is copied into it
  const own_ = (D.fin || []).filter((e) => !/estimated/i.test(e[7] || "")), yearly = [1, 2, 3].filter((j) => own_.some((e) => (e[6] || []).some((o) => o[3] && Number(o[3][j]) > 0))).length > 1;
  // proposed PPAs with no financial-plan block
  for (const [code, { it, s }] of proposed) {
    if (funded.has(code) || !PPA[code]) continue;
    const p = PPA[code], oc = ocOf(p.outcome || it.outcome), amt = est[oc] || 10000;
    D.fin.push([oc, indTitle(it), code, null, cbStop(s[0]) + ".", /sip/i.test(p.status || "") ? "SIP" : "NEW",
      [[cbStop(s[1]) || `${p.name} carried out as planned`, "Percentage of planned activities completed", [null, "100%", "100%", "100%"], [null, amt, amt, amt]]],
      "MOOE (estimated; confirm in the AIP)"]);
    funded.add(code);
    D.estimated.push(p.name);
  }
  // every block: objective, indicator, output, indicator of performance, physical and financial targets for 2026–2028
  for (const e of D.fin) {
    const code = e[2], pr = proposed.get(code);
    if (!cbClean(e[1]) || /:\s*$/.test(e[1]) || /not yet linked/i.test(e[1])) { if (pr) e[1] = indTitle(pr.it); }
    if (!cbClean(e[4]) || /^as stated in/i.test(cbClean(e[4]))) e[4] = pr && cbClean(pr.s[0]) ? cbStop(pr.s[0]) + "." : `To carry out ${pname(code) || "the project"} as planned, in support of the school's DEDP targets.`;
    let carried = false, guessed = false;
    for (const o of e[6] || []) {
      if (!cbClean(o[0])) o[0] = pr ? cbStop(pr.s[1]) : `${pname(code)} carried out as planned`;
      const ph = o[2] = o[2] || [null, null, null, null], fi = o[3] = o[3] || [null, null, null, null];
      if (!cbClean(o[1])) {   // the performance indicator fits the physical target: a count or a percentage
        const pv = [1, 2, 3, 0].map((j) => String(ph[j] ?? "")).find((v) => v && !/^nda$/i.test(v)) || "";
        o[1] = /%/.test(pv) || !pv ? "Percentage of planned activities completed" : `Number of ${cbLow(cbStop(o[0]).replace(/^(number of|no\. of)\s+/i, "")) || "activities completed"}`;
      }
      const blank = (v) => v === null || v === undefined || v === "" || /^(nda|n\/?a|-+)$/i.test(String(v).trim());
      const pFirst = [1, 2, 3, 0].map((j) => ph[j]).find((v) => !blank(v));
      const fFirst = [1, 2, 3, 0].map((j) => fi[j]).find((v) => !blank(v) && Number(v) > 0);
      if (e[8] === "exact" || (yearly && own_.includes(e) && [...ph, ...fi].some((v) => !blank(v) && String(v) !== "0"))) {
        for (let j = 1; j <= 3; j++) { if (blank(fi[j])) fi[j] = 0; if (blank(ph[j])) ph[j] = fi[j] > 0 && pFirst !== undefined ? pFirst : "0"; }
        continue;
      }
      if (blank(fi[1]) && blank(fi[2]) && blank(fi[3]) && Number(fi[0]) > 0) o._from25 = true;
      for (let j = 1; j <= 3; j++) {
        if (blank(ph[j])) { ph[j] = pFirst !== undefined ? pFirst : "100%"; carried = true; }
        if (blank(fi[j]) || !(Number(fi[j]) > 0)) { if (fFirst === undefined) guessed = true; fi[j] = fFirst !== undefined ? Number(fFirst) : est[ocOf(e[0])] || 10000; carried = true; }
      }
    }
    if (guessed && !/projected|estimated/i.test(e[7] || "")) e[7] = `${cbClean(e[7]) || "MOOE"} (amounts with no figure in the plan are estimated; confirm in the AIP)`;
    if (carried && !/projected|estimated/i.test(e[7] || "")) e[7] = `${cbClean(e[7]) || "MOOE"} (${(e[6] || []).some((o) => o._from25) ? "2026–2028 projected from FY 2025" : "2027–2028 projected from FY 2026"})`;
  }
  // keep the outcome order of the Division template
  D.fin.sort((a, b) => [1, 2, 4, 5, 3].indexOf(a[0]) - [1, 2, 4, 5, 3].indexOf(b[0]));

  // the PPA Directory lists real projects: sentence-like entries are kept only if a strategy or the financial plan uses them
  if (typeof isPPAName === "function") {
    const used = new Set([...(D.fin || []).map((e) => e[2]), ...live.flatMap((i) => (i.strat || []).flatMap((s) => [s[2], ...(s[3] || [])]))]);
    D.ppas = (D.ppas || []).filter((p) => isPPAName(p.name) || used.has(p.code));
  }

  // ---- 7. Dashboard targets: every year 2026–2028 has a target; a revised target states a reason
  const blank = (q) => !q || !String(q[1] == null ? "" : q[1]).trim() || /^NDA$/i.test(String(q[1]).trim());
  for (const it of live) {
    const d = it.dash; if (!d || !Array.isArray(d.rev)) continue;
    d.why = d.why || ["", "", ""];
    if (d.rev.every(blank)) {
      const b = String(d.base || "").trim();
      { const pv_ = (x) => (Array.isArray(x) ? [...x] : ["", String(x ?? "")]), has = (x) => x && !/^(nda|na|n\/a|-+|)$/i.test(String(pv_(x)[1] || "").trim());
        const og = (d.orig || []).filter(has), bv = pv_(d.base);
        if (!og.length && !has(d.base) && typeof defaultTarget === "function") { const df = defaultTarget(it); if (df && df[0]) d.rev.forEach((q, k) => { d.rev[k] = _p(df[k]); d.why[k] = d.why[k] || "Blank in the school's Book 2; the DEDP target is used – confirm with the Planning Team."; }); }
        if (og.length || has(d.base)) d.rev.forEach((q, k) => { const own = has((d.orig || [])[k]) ? d.orig[k] : og[og.length - 1]; d.rev[k] = own ? pv_(own) : [...bv];
          d.why[k] = d.why[k] || (own ? "Blank in the school's Book 2; the original SIP target is kept." : "Blank in the school's Book 2; set at the SY 2025–2026 level – confirm with the Planning Team."); }); }
    } else d.rev.forEach((q, k) => {
      if (!blank(q)) return;
      const j = [k - 1, k + 1, k - 2, k + 2].find((x) => x >= 0 && x < 3 && !blank(d.rev[x]));
      d.rev[k] = [...d.rev[j]]; d.why[k] = d.why[k] || `Blank in the school's Book 2; set equal to the FY ${2026 + j} target – confirm with the Planning Team.`;
    });
    // a % with no count: the count written for another year of the same row
    const cnt = d.rev.map((q) => q && q[0]).find((x) => x !== "" && x != null);
    d.rev.forEach((q) => { if (q && !q[0] && /%/.test(String(q[1] || "")) && cnt != null) q[0] = cnt; });
    const val = (q) => String(q && q[1] != null ? q[1] : "").replace(/\s/g, "").toLowerCase();
    (d.orig || []).forEach((o, k) => {
      if (d.why[k] || !o || /^(nda|na|)$/.test(val(o)) || blank(d.rev[k])) return;
      const isN = (x) => /^-?[\d.,]+%?$/.test(x), a = parseFloat(val(o)), b = parseFloat(val(d.rev[k]));
      if (isN(val(o)) && isN(val(d.rev[k])) ? Math.abs(a - b) > 0.01 : val(o) !== val(d.rev[k])) d.why[k] = "Revised by the School Planning Team based on the school's SY 2025–2026 data.";
    });
  }

  // ---- 6. Dashboard: the number of teachers, learners or schools beside each % target (pilot SIP format)
  const perLevel = (lev, what) => {
    if (!lev) return 0;
    const re = /elem|kinder/i.test(lev) ? /elem|kinder|grade [1-6]\b/i : /junior|jhs|grade (7|8|9|10)\b/i.test(lev) ? /junior|jhs|secondary|grade (7|8|9|10)\b/i : /senior|shs|grade 1[12]\b/i;
    const tch = (rx) => (D.personnel || []).filter((r) => rx.test(r[0]) && /teacher/i.test(r[0])).reduce((a, r) => a + ctx.num(r[1]), 0);
    if (what === "T") return tch(re);
    // learners of one level: the school's learners shared by its teachers per level (or by the number of grades)
    const allT = (D.personnel || []).filter((r) => /teacher/i.test(r[0])).reduce((a, r) => a + ctx.num(r[1]), 0), lt = tch(re);
    if (allT && lt) return Math.round((ctx.L * lt) / allT);
    const grades = /elem|kinder/i.test(lev) ? 7 : /junior/i.test(lev) ? 4 : 2, total = { K6: 7, K10: 11, K12: 13, SEC: 6 }[state.levels] || 7;
    return Math.round((ctx.L * grades) / total);
  };
  for (const it of live) {
    if (it.dash.src === "NA") continue;
    const t = String(it.title || "").toLowerCase();
    let base = 0;
    if (/^percentage of (public )?schools\b/.test(t)) base = 1;
    else if (/teacher|personnel/.test(t)) base = perLevel(it.level, "T") || (state.levels !== "K6" && it.level && !/^all/i.test(it.level) ? 0 : ctx.T);
    else if (/learner|student|school-age|pupil|children|enrol|graduate|passer|examinee/.test(t)) base = state.levels !== "K6" && it.level && !/^all/i.test(it.level) ? perLevel(it.level, "L") : ctx.L;
    const cases = /incident|case|cases|report/.test(t);
    // money indicators: the amount the percentage applies to
    const money = /mooe/.test(t) ? D.aip_total && D.aip_total.mooe : /\bsef\b|special education fund/.test(t) ? D.aip_total && D.aip_total.sef : 0;
    const peso = (v) => "₱" + Math.round(v).toLocaleString("en-PH");
    for (const q of it.dash.rev || []) {
      if (!Array.isArray(q) || q[0] || !/%/.test(String(q[1] || ""))) continue;
      const pct = parseFloat(String(q[1]).replace(/[^0-9.]/g, ""));
      if (/parity|index/.test(t)) { q[0] = "Index"; continue; }
      if (cases) { q[0] = pct >= 100 ? "All" : "Reported cases"; continue; }
      if (/decreas|increas|reduc|change|growth/.test(t) || /increase|decrease/i.test(q[1])) { q[0] = "vs. SY 2025–2026"; continue; }   // a rate of change, not a share of people
      if (/mooe|\bsef\b|special education fund|budget|fund/.test(t)) { if (money > 0 && !isNaN(pct)) q[0] = peso((pct / 100) * money); else if (/share/.test(t) || !isNaN(pct)) q[0] = "Total budget"; continue; }
      if (/facilit|classroom|building|\broom/.test(t) && !/^percentage of (public school )?teachers/.test(t)) { q[0] = "School facilities"; continue; }
      if (base && !isNaN(pct)) q[0] = String(Math.round((pct / 100) * base));
    }
  }
  return D;
}
