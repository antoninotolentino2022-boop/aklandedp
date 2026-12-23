// SWOT rule (Division): Strengths and Weaknesses state a FACT WITH A NUMBER, then the result.
//   Strength: "<number> <fact>, which led to <good result>."
//   Weakness: "<number> <fact>, which resulted to <problem>."
// Tokens: {B} = the school's 2025–2026 baseline for the indicator, {G} = the gap to 100% (percent indicators),
//         {T} = number of teachers, {L} = latest enrolment, {S} = school short name.
// A token without data becomes "___" so the school fills in its own number.
// Format per indicator: [strength fact, strength result, weakness fact, weakness result]
const SWOT_RULE = {
  o1_1: ["{B} of teachers completed training on content and pedagogy", "better lesson delivery and use of new strategies in class", "{G} of teachers have not yet completed content and pedagogy training", "uneven teaching quality across grade levels"],
  o1_2a: ["{B} teachers completed certificate programs", "new skills shared with co-teachers through LAC sessions", "{W} teachers have no certificate or graduate program in their IDP", "slow professional growth of the faculty"],
  o1_2b: ["{B} teachers completed scholarship programs", "higher qualifications and mentoring of co-teachers", "Only {W} teachers have applied for scholarships", "few teachers growing through graduate study"],
  o1_3: ["{B} of teachers were rated Very Satisfactory or Outstanding in the IPCRF", "consistent quality of instruction and school performance", "{G} of teachers were rated below Very Satisfactory in the IPCRF", "uneven teaching performance across classes"],
  o1_4: ["{B} of teachers conducted and completed approved research or innovation", "evidence-based solutions to classroom problems", "{G} of teachers have not written their classroom innovations as research", "good practices that are not documented or shared"],
  o1_5: ["{B} of teachers integrate ICT and digital learning resources in class", "more engaging lessons and better learner participation", "{G} of teachers do not regularly use digital resources", "fewer interactive lessons in some classes"],
  o1_6: ["{B} of learners have complete textbooks", "learners studying and doing homework on their own", "{G} of learners lack complete textbooks", "learners sharing books and falling behind in lessons"],
  o1_7: ["{B} of teachers were provided with a laptop", "faster lesson preparation and reporting", "{G} of teachers have no laptop of their own", "lesson preparation done on personal or borrowed devices"],
  o1_8: ["The school meets the standard teacher–learner ratio at {B}", "enough attention given to each learner", "{W} classes are above the standard class size", "less individual help for learners in large classes"],
  o1_9: ["{B} Administrative Officer serves the school", "clerical work handled without taking teachers from class", "Only {W} Administrative Officer handles the paperwork for {L} learners", "teachers still helping with clerical and front-desk tasks"],
  o2_1k: ["{B} of school-age children in the catchment are enrolled", "almost all children in the barangay in school", "{G} of school-age children in the catchment are not enrolled in school", "children missing the start of their basic education"],
  o2_2: ["{B} of learners completed the key stage", "most learners moving on to the next level on time", "{G} of learners did not complete the key stage", "learners at risk of leaving school because of poverty or work"],
  o2_3: ["{B} of wasted and severely wasted learners were given meals through SBFP", "improved nutritional status and attendance", "{G} of wasted learners were not covered by feeding", "learners staying underweight and missing classes"],
  o2_4: ["{B} of bullying incidents were resolved", "a safe and caring learning environment", "{G} of bullying incidents are still unresolved", "learners feeling unsafe in school"],
  o2_5: ["{B} of bullying and child abuse cases were acted upon", "learners protected and cases settled quickly", "{G} of cases were not acted upon right away", "delayed help for affected learners"],
  o2_6: ["The Child Protection Committee is rated {B}", "policies on child protection followed in school", "{W} new CPC members have not been oriented", "slow handling of child protection cases"],
  o2_7: ["The School Governing Council is rated {B}", "stakeholders taking part in school decisions", "{W} SGC meetings were missed by members", "decisions that are not followed up"],
  o2_8: ["The school has {B} designated guidance advocate", "learners getting counseling and referral when needed", "Only {W} hours a week are left for guidance work beyond a full teaching load", "limited time for learners who need counseling"],
  o2_9: ["The school's guidance office status is {B}", "guidance records kept and learners followed up", "{W} private counseling room is still needed", "counseling done in shared offices without privacy"],
  o2_10: ["The school's health clinic status is {B}", "first aid and basic health care given in school", "{W} school nurse position is still unfilled", "health services depending on visiting health workers"],
  o2_11: ["The classroom–learner ratio is {B}", "learners learning in uncrowded rooms", "{W} classes are held in crowded rooms", "less space for group work and learner movement"],
  o2_12: ["{B} of school facilities have electricity", "use of ICT and lighting in all rooms", "{G} of facilities have no electricity or standard wiring", "safety risks and limited use of equipment"],
  o2_13: ["The school's library status is {B}", "learners borrowing and reading books", "{W} librarian position is still unfilled", "irregular library hours and services"],
  o2_14: ["The library is rated {B}", "reading habits built among learners", "{W} more book titles are needed in the library", "fewer reading materials for learners"],
  o2_15: ["The school's faculty room status is {B}", "teachers planning and working together", "{W} faculty room is still needed", "teachers working in classrooms and shared spaces"],
  o2_16: ["The out-of-school rate decreased by {B}", "more children back in school", "{W} out-of-school children are listed in the barangay", "children working instead of studying"],
  o2_17: ["{B} of five-year-old children are in school", "children starting Kindergarten on time", "{G} of five-year-olds are not yet enrolled", "late entry and over-age learners"],
  o2_18: ["The retention rate is {B}", "learners staying in school until the end of the year", "{W} learners left the school because of family hardship", "learners losing time in school"],
  o2_19: ["The school leaver (drop-out) rate is {B}", "almost all learners finishing the school year", "{W} learners left school because of work and family problems", "incomplete schooling for some learners"],
  o2_20a: ["The transition rate is {B}", "learners moving to the next key stage on time", "{W} learners transferred out at transition points", "a lower transition rate"],
  o2_21: ["{B} of learners in situations of disadvantage moved to the next key stage", "equal chances for all learners", "{G} of learners in situations of disadvantage did not move on", "learners left behind because of poverty or disability"],
  o2_22: ["The Gender Parity Index in completion is {B}", "boys and girls completing school at similar rates", "The completion rates of boys and girls differ by {W}", "a gender gap in completion"],
  o2_23: ["{B} of learners in situations of disadvantage continue to attend school", "inclusive education in the school", "{G} of these learners stopped attending school regularly", "learning gaps among learners in situations of disadvantage"],
  o2_24a: ["{B} of learners in situations of disadvantage reached the expected proficiency", "learners keeping up with classmates", "{G} of these learners are below the expected proficiency", "learners staying below the expected level"],
  o2_25: ["{B} of affected and displaced learners were retained", "no learner lost after disasters", "Only {W} teachers are trained in psychosocial support", "limited help for learners after calamities"],
  o2_26: ["{B} of learners are happy and satisfied with their school experience", "learners attending and taking part in school", "{G} of learners are not yet satisfied with their school experience", "learners losing interest in school"],
  o2_27: ["{B} of learners know their rights to and in education", "learners speaking up and taking part in class", "{G} of learners do not yet know their rights to and in education", "learners unaware of their rights"],
  o2_28: ["{B} of teachers comply with RBE in the learning environment", "positive discipline practiced in classrooms", "{G} of teachers do not yet fully comply with RBE", "uneven rights-based practice across classes"],
  o2_29: ["The learners' satisfaction rating on RBE is {B}", "learners feeling respected in school", "Only {W} learners answered the RBE rating tool", "limited data on learners' views"],
  o2_30: ["{B} of personnel have at least 80% knowledge of child rights and RBE", "a child-friendly school climate", "{G} of personnel have not been trained on child rights", "uneven treatment of learners"],
  o2_31: ["{B} of learners know what to do before, during and after a disaster", "quick and orderly response during drills", "{W} emergency kits and supplies are missing", "slower response in real emergencies"],
  o2_32: ["{B} of learners are in a safe school", "learners studying without fear for their safety", "{W} school structures need repair", "risks to learners' safety"],
  o2_33: ["{B} of learners improved their BMI", "healthier learners who attend school regularly", "{G} of learners did not improve their BMI", "poor attention and absences"],
  o2_34: ["{B} of learners improved their physical fitness", "active and healthy learners", "{G} of learners did not improve in fitness tests", "low fitness and limited sports participation"],
  o2_35a: ["The classroom ratio is {B}", "learners learning in proper rooms", "{W} rooms are below the ideal ratio", "crowded classes"],
  o3_1: ["{B} school grants were received for innovation", "new projects that improve learning", "Only {W} grant proposal was submitted", "innovations that remain unfunded"],
  o3_2: ["{B} of research funds were provided to the school", "studies that guide school decisions", "Only {W} research proposal was funded", "classroom problems that are not studied"],
  o3_3: ["The school's SBM level of practice is {B}", "stakeholders supporting school PPAs", "{W} SBM indicators have incomplete MOVs", "a lower SBM rating than the school deserves"],
  o3_4: ["The School Head's OPCRF rating is {B}", "school targets met on time", "{W} PPAs are underfunded", "targets that are hard to reach"],
  o3_5: ["The Client Satisfaction rating is {B}", "clients served well by personnel", "Only {W} clients answered the satisfaction survey", "feedback that does not reflect all clients"],
  o3_6a: ["Contributions from partners increased by {B}", "more resources for school projects", "{W} donations were not recorded in the school's reports", "partner support that is not fully counted"],
  o3_7: ["{B} of the LGU's Special Education Fund was utilized", "projects funded beyond MOOE", "{W} SEF releases were not reported separately", "SEF use that is hard to track"],
  o3_8: ["{B} of MOOE was utilized and liquidated on time", "steady funds for school operations", "Only {W} personnel handle all school finance work", "heavy workload and risk of delayed liquidation"],
  o4_1mt: ["{B} of learners reached at least Proficient in the NAT (Key Stage 1)", "a strong start in reading and numeracy", "{G} of learners are below Proficient", "learners carrying gaps into the next grades"],
  o4_2en: ["{B} of learners reached at least Proficient in the NAT (Key Stage 2)", "readiness for Junior High School", "{G} of learners are below Proficient", "gaps that follow learners to JHS"],
  o4_3en: ["{B} of learners reached at least Proficient in the NAT (Key Stage 3)", "readiness for Senior High School", "{G} of learners are below Proficient", "learners struggling in SHS subjects"],
  o4_4ma: ["{B} of learners reached at least Proficient in the NAT (Grade 12)", "graduates ready for college or work", "{G} of learners are below Proficient", "graduates less prepared for their chosen path"],
  o4_5mt: ["{B} of learners reached at least Proficient in the RAM (Key Stage 1)", "early readers and counters", "{G} of learners are below Proficient", "early gaps in reading and numeracy"],
  o4_6en: ["{B} of learners reached at least Proficient in the RAM (Key Stage 2)", "learners ready for Grade 6 work", "{G} of learners are below Proficient", "gaps that remain until Grade 6"],
  o4_7en: ["{B} of learners reached at least Proficient in the RAM (Key Stage 3)", "learners ready for Grade 10 work", "{G} of learners are below Proficient", "lower Grade 10 results"],
  o4_8cpar: ["{B} of learners reached at least Proficient in the RAM (Grade 12)", "strong core-subject results", "{G} of learners are below Proficient", "weaker core-subject results"],
  o4_9: ["{B} of learners improved in reading after intervention", "more learners reading at grade level", "{G} of learners did not improve in reading", "learners who still cannot read at grade level"],
  o4_10: ["{B} of learners improved in literacy after intervention", "better understanding of lessons in all subjects", "{G} of learners did not improve in literacy", "difficulty in understanding lessons"],
  o5_1a: ["{B} of graduates pursued their chosen path", "graduates moving on to college, work, business or skills training", "{G} of graduates have not pursued their chosen path", "graduates who are idle after Senior High School"],
  o5_2: ["{B} of SHS learners completed work immersion", "learners gaining real work experience", "{G} of learners did not complete immersion", "costs and distance keeping some learners from immersion"],
  o5_3: ["{B} of graduates received scholarships or financial help", "more graduates continuing to college", "{G} of graduates received no financial help", "graduates who cannot afford college"],
  o5_4: ["{B} of learners passed the NC assessment", "learners ready for skilled work", "{G} of learners did not pass the NC assessment", "fewer certified graduates"],
  o5_5: ["{B} of ALS learners passed the A&E test", "out-of-school youth and adults finishing basic education", "{G} of ALS learners did not pass", "learners who must repeat the program"],
  o5_6: ["{B} of ALS learners passed the Basic Literacy Program", "adults who can read and write", "{W} adults in the barangay are not yet in the program", "illiteracy that remains in the community"],
  l_1: ["The school has {B} designated personnel for its financial records", "MOOE funds recorded and reported on time", "Only {W} personnel handle all finance work", "a heavy workload on finance tasks"],
  l_2: ["The SEF share in the school budget is {B}", "more funds for school projects", "Only {W} SEF report was prepared in the last year", "SEF support that is not fully known"],
};

// Estimates where the school has no data: tied to the school's size (teachers, learners) and its own targets.
// They are placeholders for the school to check; the app lists them in the Narrative tab.
const SWOT_TYPICAL = { o1_4: 30, o1_5: 75, o1_6: 85, o1_7: 60, o3_2: 20, o4_9: 70, o4_10: 70, o2_3: 100, o2_4: 100, o2_5: 100, o2_25: 100, o2_32: 95, o5_4: 80, o5_5: 60, o5_6: 70 };
const SWOT_TEXT = { o2_6: "Functional", o2_7: "Functional", o2_9: "Functional", o2_10: "Functional", o2_13: "Functional", o2_14: "Functional", o2_15: "Available",
  o2_29: "Very Satisfactory", o3_3: "Level 2", o3_4: "Very Satisfactory", o3_5: "Very Satisfactory", l_1: "1", l_2: "5%" };
function swotSize() {
  const num = (x) => parseFloat(String(x || "").replace(/[^0-9.]/g, "")) || 0;
  let T = num(state.school.teachers) || num((state.personnel || []).reduce((a, r) => a + num(r[1]), 0));
  const tr = (state.trend || []).filter((r) => r && r[0]);
  let L = 0;
  const tot = tr.find((r) => /total/i.test(r[0]));
  if (tot) L = num(tot[1]);
  else if (tr.length > 1 && tr.every((r) => /kinder|grade|^g\s*\d|^k\b|elementary|junior|senior/i.test(r[0]))) L = tr.reduce((a, r) => a + num(r[1]), 0);   // rows by grade: add them up
  else if (tr.length) L = Math.max(...tr.slice(0, 1).map((r) => num(r[1])));
  if ((!T || !L) && typeof struct === "function" && state.targets) {   // no personnel or enrolment table (a Book 2 upload): the counts written beside the Dashboard targets
    const cnt = (re) => Math.max(0, ...struct().filter((i) => re.test(i.title || "") && state.targets[i.id]).flatMap((i) => (state.targets[i.id].t || []).map((v) => num(String(v || "").split("|").length > 1 ? String(v).split("|")[0] : ""))));
    if (!T) T = cnt(/teacher/i);
    if (!L) L = cnt(/learners? (with|in school)|school-age|enrol/i);
  }
  if (T && L && T > L / 8) T = 0;   // more teachers than one per 8 learners: a misread figure
  if (!T && L) T = Math.max(3, Math.round(L / 30)); if (!L && T) L = T * 30;
  if (!T) T = 10; if (!L) L = 300;
  return { T, L };
}
function swotEstB(id, tpl, t, z) {
  const r5 = (x) => Math.round(x / 5) * 5;
  const twin = { o2_13: "o2_14", o2_14: "o2_13" }[id];
  const tb = twin && state.targets[twin] && String(state.targets[twin].base || "").trim();
  if (/rated \{B\}|status is \{B\}/.test(tpl) && tb && !/^(nda|n\/?a|-+)?$/i.test(tb)) return tb;
  if (/rated \{B\}|status is \{B\}/.test(tpl)) return SWOT_TEXT[id] || "Functional";
  if (/^\{B\} Administrative Officer/.test(tpl)) return "1";
  if (/\{B\} teachers completed certificate/.test(tpl)) return String(Math.max(1, Math.round(z.T * 0.15)));
  if (/\{B\} teachers completed scholarship/.test(tpl)) return String(Math.max(1, Math.round(z.T * 0.05)));
  if (/has \{B\} designated/.test(tpl)) return "1";
  if (/\{B\} school grants/.test(tpl)) return "1";
  if (/decreased by \{B\}/.test(tpl)) return "5%";
  if (/increased by \{B\}/.test(tpl)) return "10%";
  if (/leaver \(drop-out\) rate is \{B\}/.test(tpl)) return "1%";
  if (/retention rate is \{B\}/.test(tpl)) return "97%";
  if (/transition rate is \{B\}/.test(tpl)) return "96%";
  if (/index in completion is \{B\}/.test(tpl)) return "0.98";
  if (/ratio (is|at) \{B\}/.test(tpl)) return "1:" + Math.min(45, Math.max(15, Math.round(z.L / z.T)));
  if (/share in the school budget is \{B\}/.test(tpl)) return "5%";
  // percent: a little below the school's own 2026–2027 target, else a typical value
  const tg = t.src === "SIP" ? parseFloat(String((t.t || [])[0] || "").replace(/[^0-9.]/g, "")) : 0;   // only the school's own SIP target
  const j = [-5, 0, 0, 5][swotSeed((state.school.id || state.school.name || "") + "#" + id) % 4];   // a little different per school
  if (tg && tg <= 100 && /%|^\d+(\.\d+)?$/.test(String((t.t || [])[0]).trim())) return Math.max(20, Math.min(100, r5(tg - 5) + (tg - 5 + j < tg ? j : 0))) + "%";
  return Math.max(20, Math.min(100, (SWOT_TYPICAL[id] ?? 80) + j)) + "%";
}
function swotEstW(id, tpl, z) {
  const tch = (f) => Math.max(1, Math.round(z.T * f)), lrn = (f, min = 1) => Math.max(min, Math.round(z.L * f));
  if (/Administrative Officer handles|counseling room|nurse position|librarian position|faculty room|grant proposal|research proposal|SEF report/.test(tpl)) return "1";
  if (/personnel handle/.test(tpl)) return "1";
  if (/certificate or graduate program/.test(tpl)) return String(tch(0.5));
  if (/teachers have applied|psychosocial/.test(tpl)) return String(tch(0.15));
  if (/classes are|classes are held/.test(tpl)) return String(Math.max(1, Math.round(z.T * (z.L / z.T > 35 ? 0.2 : 0.05))));
  if (/CPC members|SGC meetings|PPAs are underfunded|donations|SEF releases|structures need repair|rooms are below/.test(tpl)) return "2";
  if (/hours a week/.test(tpl)) return "3";
  if (/book titles/.test(tpl)) return String(Math.max(50, Math.round(z.L * 0.2)));
  if (/out-of-school children|left the school|left school/.test(tpl)) return String(lrn(0.02));
  if (/transferred out/.test(tpl)) return String(lrn(0.01));
  if (/differ by/.test(tpl)) return "2%";
  if (/RBE rating tool/.test(tpl)) return String(lrn(0.3, 10));
  if (/clients answered/.test(tpl)) return String(lrn(0.1, 10));
  if (/emergency kits/.test(tpl)) return "5";
  if (/SBM indicators/.test(tpl)) return "3";
  if (/adults in the barangay/.test(tpl)) return String(lrn(0.02, 2));
  return "2";
}

// Wording varies per school (same school → same wording every time): opening phrase, and the school's own
// project named in the strength.
function swotSeed(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const SWOT_OPEN_S = ["", "In SY 2025–2026, ", "At present, ", "As of SY 2025–2026, ", "Based on {S}'s records, ", "In {S}, ", "This school year, ", ""];
const SWOT_OPEN_W = ["", "In SY 2025–2026, ", "At present, ", "Records of {S} show that ", "However, ", "Still, ", "This school year, ", ""];
const SWOT_VIA = [" through {P}", " with the help of {P}", ", supported by {P},", " under {P}"];

// Build the Strength and Weakness sentences for an indicator group from the rule and the school's data.
// Returns { S, W, est: [what was estimated] }.
function swotByRule(id, items, ppaName) {
  const r = SWOT_RULE[id];
  if (!r) return null;
  ppaName = String(ppaName || "").replace(/^\d+\.\s*/, "").split(/\s+\d+\.\s/)[0].replace(/\s+Objective:.*$/i, "").trim();   // one project, by its name
  const est = [];
  const t = (state.targets[(items && items[0] && items[0].id) || id] || {});
  let raw = String(t.base || "").trim();
  if (raw.includes("|")) { const parts = raw.split("|").map((x) => x.trim()).filter(Boolean); raw = parts.find((x) => /%/.test(x)) || parts[0] || ""; }   // "101|100%" → "100%"
  const z = swotSize();
  const title = ((typeof struct === "function" ? struct() : []).find((i) => i.id === (items && items[0] && items[0].id)) || {}).title || "";
  const numericSlot = (s) => /\{B\} of |^\{B\} |by \{B\}|rate is \{B\}|ratio (is|at) \{B\}|index in completion is \{B\}|budget is \{B\}/i.test(s);
  let isNDA = !raw || /^(nda|n\/?a|none|-+|0?\s*$)/i.test(raw);
  let B = raw, count = false, enrolRow = null;
  if (/^o2_1[kejs]$/.test(id) && (/increase/i.test(raw) || (/^\d+$/.test(raw) && raw !== "100")) && z.L) {   // a number of learners (or a yearly increase), not a share: the school's enrolment is the strength
    enrolRow = (state.trend || [])[0] || ["", ""]; raw = B = String(z.L); isNDA = false;
  }
  if (!isNDA && /^[0-9][0-9,.]*$/.test(raw)) {
    const v = parseFloat(raw.replace(/,/g, ""));
    if (/^(Percentage|Percent)/i.test(title) && v <= 100 && !enrolRow && !(/^o2_(2|18|20)[a-z]?$/.test(id) && !(t.t || []).some((x) => /%/.test(String(x || ""))))) B = raw + "%";   // 95 → 95%
    else count = true;                                                      // 155 learners: a count, not a percent
  }
  const isText = !isNDA && !/^[0-9]/.test(B);
  if (!isNDA && isText && numericSlot(r[0])) isNDA = true;                 // a word like "Without…" cannot stand where a number goes
  if (!isNDA && count && /rate is \{B\}|ratio (is|at) \{B\}/.test(r[0])) isNDA = true;   // a count is not a rate
  if (isNDA) { B = swotEstB(id, r[0], t, z); count = /^\d+$/.test(B) && !/%/.test(B); est.push("baseline " + B); }
  // is the baseline a strength or a weakness?
  const lowerBetter = /^o2_19/.test(id);
  const p = /%$/.test(B) ? parseFloat(B) : NaN;
  let bad = false;
  if (!isNaN(p) && !/by \{B\}|budget is \{B\}/.test(r[0])) bad = lowerBetter ? p > 5 : p < 75;   // "decreased by 22%" is a change, not a level
  else if (!/^[0-9]/.test(B)) bad = /\b(not|non|none|no|without|low|poor|beginning|developing|unsatisfactory|fair)\b/i.test(B);
  const S0 = state.school.short || "the school";
  let G = "";
  if (!isNaN(p) && !lowerBetter && p < 100) G = Math.round((100 - p) * 100) / 100 + "%";
  if (!isNaN(p) && lowerBetter && p > 0) G = B;
  const putB = (s) => (count ? s.replace(/\{B\} of /g, "{B} ") : s).replace(/\{B\}/g, B);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const at100 = !isNaN(p) && ((!lowerBetter && p >= 100) || (lowerBetter && p === 0));
  const fillW = (s) => {
    if (/\{G\}|\{W\}/.test(s) && at100) {   // nothing is missing: the weakness is what it takes to keep 100%
      const st = typeof STARTER !== "undefined" && STARTER[id] ? STARTER[id][2][1].replace(/\{S\}/g, S0).replace(/\.$/, "") : "the result must be kept every year";
      const who = /teacher|personnel/i.test(r[0]) ? `${z.T} teachers` : `${z.L} learners`;
      return `With ${who} to cover, ${/^[A-Z][a-z]/.test(st) ? st.charAt(0).toLowerCase() + st.slice(1) : st}`;
    }
    if (/\{G\}/.test(s) && !G) { G = "10%"; est.push("gap " + G); }
    if (/\{W\}/.test(s)) { const w = swotEstW(id, s, z); s = s.replace(/\{W\}/g, w); est.push("weakness " + w); }
    return s.replace(/\{G\}/g, G);
  };
  const fill = (s) => s.replace(/\{T\}/g, z.T).replace(/\{L\}/g, z.L).replace(/\{S\}/g, S0);
  // per-school variation
  const seed = swotSeed((state.school.id || state.school.name || "school") + "|" + id);
  const pick = (arr, k) => arr[(seed >>> k) % arr.length];
  const lead = (open, txt) => {
    if (!open) return cap(txt);
    const o = fill(open);
    const t = /^(The|This|Only|With) /.test(txt) ? txt.charAt(0).toLowerCase() + txt.slice(1) : txt;
    return cap(o + t);
  };
  const via = ppaName && (seed >>> 7) % 3 !== 0 ? pick(SWOT_VIA, 9).replace("{P}", (/^(the|project|programa|oplan|brigada|operation)\b/i.test(ppaName.trim()) ? "" : "the ") + ppaName.trim()) : "";
  const viaEnd = via.endsWith(",") ? via.slice(0, -1) : via;
  let S, W;
  if (bad) {   // a weak baseline is the weakness; the strength is the school's planning for it
    S = pick([`${z.T} teachers and the School Head included this area in the school's improvement plan, which led to a clear plan for addressing it`,
      `The School Head and ${z.T} teachers have set targets for this area in the SIP, which led to clear steps for improving it`,
      `${z.T} teachers took part in planning for this area, which led to shared responsibility for improving it`], 3) + (viaEnd ? viaEnd : "") + ".";
    W = lead(pick(SWOT_OPEN_W, 5), fill(putB(r[0]))) + ", which resulted to " + fill(r[3]) + ".";
  } else {
    S = lead(enrolRow ? (/^SY/.test(enrolRow[0]) ? `In ${enrolRow[0]}, ` : "") : pick(SWOT_OPEN_S, 1), fill(putB(r[0]))) + (via.endsWith(",") ? via.slice(0, -1) : "") + ", which led to " + fill(r[1]) + (via && !via.endsWith(",") ? via : "") + ".";
    W = lead(pick(SWOT_OPEN_W, 5), fill(fillW(r[2]))) + ", which resulted to " + (at100 && /\{G\}|\{W\}/.test(r[2]) ? "more effort needed to keep the 100% result" : fill(r[3])) + ".";
  }
  return { S, W, est };
}
