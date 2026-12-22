// Accounts and cloud drafts (Google Apps Script backend). Leave CLOUD_URL empty to run without accounts.
const CLOUD_URL = "https://script.google.com/macros/s/AKfycbyItTEIiqa2rSacHyckdfFow5eM5GoI-zy5zvFQ9Y8bpuMB_5wDs_InzkgzT_YvqjJ-/exec";   // paste the Apps Script Web app URL (ends with /exec)

const CLOUD = { user: null, token: null, timer: null, status: "" };

async function api(action, body = {}) {
  const r = await fetch(CLOUD_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, token: CLOUD.token, ...body }) });
  const j = await r.json();
  if (!j.ok && j.relogin) { logout(true); throw new Error(j.error); }
  if (!j.ok) throw new Error(j.error || "Server error");
  return j;
}
function cloudOn() { return !!(CLOUD_URL && CLOUD.token); }

function loginScreen() {
  return new Promise((resolve) => {
    const u = h("input", { placeholder: "Username (School ID)", autocomplete: "username" });
    const p = h("input", { type: "password", placeholder: "Password", autocomplete: "current-password" });
    const msg = h("p", { class: "muted" });
    const go = async () => {
      msg.textContent = "Signing in…";
      try {
        const j = await (await fetch(CLOUD_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "login", username: u.value, password: p.value }) })).json();
        if (!j.ok) { msg.textContent = j.error; return; }
        CLOUD.token = j.token; CLOUD.user = j.user;
        localStorage.setItem("dedp_session", JSON.stringify({ token: j.token, user: j.user, t: Date.now() }));
        dlg.remove(); resolve(true);
      } catch (e) { msg.textContent = "Cannot reach the server. Check your internet."; }
    };
    p.addEventListener("keydown", (e) => e.key === "Enter" && go());
    const dlg = h("div", { class: "modal" }, h("div", { class: "modal-in login" },
      h("h2", {}, "DEDP SIP Builder"), h("p", {}, "Sign in with the account given by your district or division."),
      u, p, h("button", { onclick: go }, "Sign in"), msg,
      h("p", { class: "muted" }, h("a", { href: "#", onclick: (e) => { e.preventDefault(); dlg.remove(); resolve(false); } }, "Use without an account (Division of Aklan; work stays on this computer only)")),
      h("button", { class: "ghost", onclick: () => { dlg.remove(); resolve("outside"); } }, "Outside the Division of Aklan"),
      h("p", { class: "muted" }, "For any other DepEd school: no account, nothing saved online, and the names are left blank for you to fill in.")));
    document.body.append(dlg); u.focus();
  });
}
function logout(expired) {
  localStorage.removeItem("dedp_session"); CLOUD.token = null; CLOUD.user = null;
  if (expired) toast("Your session ended. Please sign in again.", true);
  location.reload();
}

// called by boot() before the first view
async function cloudBoot() {
  if (!CLOUD_URL) return;
  try {
    const s = JSON.parse(localStorage.getItem("dedp_session") || "null");
    if (s && Date.now() - s.t < 5.5 * 3600e3) { CLOUD.token = s.token; CLOUD.user = s.user; }
  } catch (e) {}
  if (!CLOUD.token) { const r = await loginScreen(); if (r !== true) { await setOutside(r === "outside"); return; } }
  if (state.outside) await setOutside(false);   // an account is always a school or office of Aklan
  if (CLOUD.user && CLOUD.user.role === "school") await openCloudSchool(CLOUD.user.school, CLOUD.user.name, true);
}

async function openCloudSchool(school, name, quiet) {
  try {
    const j = await api("load", { school });
    CUR = "c_" + school;
    OUTSIDE = false; state = j.data ? loadState(j.data) : blankState();
    if (!state.school.id) state.school.id = school;
    if (!state.school.name && name) state.school.name = String(name).toUpperCase();
    INDEX[CUR] = state.school.short || state.school.name || school;
    SIPIMG = []; ensureTargets();
    await DB.set("school:" + CUR, JSON.stringify(state)); await DB.set("index", JSON.stringify(INDEX)); await DB.set("current", CUR);
    if (!quiet) { toast(`${INDEX[CUR]} opened from the cloud.`); go("school"); }
  } catch (e) { toast("Could not open: " + e.message, true); }
}

// work made on this computer by an admin goes to that school's cloud folder once its School ID is known
async function claimForSchool() {
  if (!cloudOn() || CUR.startsWith("c_") || CLOUD.user.role !== "admin" || state.localOnly || state.outside) return;
  const id = String(state.school.id || "").trim();
  if (!/^\d{6}$/.test(id)) return;
  const old = CUR, key = "c_" + id;
  INDEX[key] = INDEX[old] || state.school.short || state.school.name || id; delete INDEX[old];
  CUR = key;
  await DB.set("school:" + key, JSON.stringify(state));
  try { const db = await DB.open(); db.transaction("kv", "readwrite").objectStore("kv").delete("school:" + old); } catch (e) {}
  await DB.set("index", JSON.stringify(INDEX)); await DB.set("current", CUR);
}
function cloudSaveSoon() {
  if (state.outside) return;   // never sent to Aklan's server
  if (cloudOn() && !CUR.startsWith("c_") && CLOUD.user.role === "admin" && !state.localOnly && /^\d{6}$/.test(String(state.school.id || "").trim())) { claimForSchool().then(cloudSaveSoon); return; }
  if (!cloudOn() || !CUR.startsWith("c_")) return;
  clearTimeout(CLOUD.timer);
  CLOUD.timer = setTimeout(async () => {
    const school = CUR.slice(2);
    if (CLOUD.user.role === "school") state.school.id = CLOUD.user.school;
    try { await api("save", { school, name: state.school.short || state.school.name, data: JSON.stringify(state), meta: typeof progressMeta === "function" ? progressMeta() : null }); if (typeof MON !== "undefined") MON.at = 0; CLOUD.status = "saved to cloud " + new Date().toLocaleTimeString(); }
    catch (e) { CLOUD.status = "NOT saved to cloud: " + e.message; }
    const el = $("#saved"); if (el) el.textContent = `${INDEX[CUR]} – ${CLOUD.status}`;
  }, 4000);
}

// card on the Start tab
function cloudCard() {
  if (!CLOUD_URL) return null;
  if (!cloudOn()) return h("div", { class: "card" }, h("p", {}, "Working without an account – drafts stay on this computer. "), h("button", { class: "small", onclick: () => location.reload() }, "Sign in"));
  const u = CLOUD.user;
  const card = h("div", { class: "card ok" },
    h("h3", {}, `Signed in: ${u.name || u.username} (${u.role === "admin" ? "Administrator" : "School"})`),
    h("p", { class: "muted" }, "Your work is saved to the cloud a few seconds after each change, and also on this computer."),
    h("div", { class: "row" }, h("button", { class: "small ghost", onclick: changePassword }, "Change password"), h("button", { class: "small ghost", onclick: () => logout() }, "Sign out")));
  if (u.role === "admin") {
    const list = h("div", {}, h("p", { class: "muted" }, "Loading schools…"));
    card.append(h("h3", {}, "Schools (cloud)"), list);
    api("list").then((j) => {
      list.innerHTML = "";
      const t = h("table", {}, h("tr", {}, h("th", {}, "School ID"), h("th", {}, "School"), h("th", {}, "Last saved"), h("th", {}, "By"), h("th", {}, "")));
      j.schools.sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach((s) => t.append(h("tr", { class: CUR === "c_" + s.school ? "cur" : "" },
        h("td", {}, s.school), h("td", {}, s.name || ""), h("td", {}, s.updated ? new Date(s.updated).toLocaleString() : "not started"), h("td", {}, s.by || ""),
        h("td", {}, h("button", { class: "tiny", onclick: () => openCloudSchool(s.school, s.name) }, "Open / encode")))));
      list.append(t);
    }).catch((e) => (list.textContent = e.message));
  }
  return card;
}
async function changePassword() {
  const o = prompt("Current password:"); if (o === null) return;
  const n = prompt("New password (at least 6 characters):"); if (!n) return;
  try { await api("password", { old: o, new: n }); toast("Password changed."); } catch (e) { toast(e.message, true); }
}

// Accounts tab (admin only)
function viewAccounts(m) {
  if (!cloudOn() || CLOUD.user.role !== "admin") { m.append(h("p", {}, "For the administrator only.")); return; }
  const list = h("div", {}, "Loading…");
  const draw = async () => {
    const j = await api("accounts");
    list.innerHTML = "";
    const t = h("table", {}, h("tr", {}, ...["Username", "Role", "School ID", "School", "Active", "Last login", ""].map((x) => h("th", {}, x))));
    j.accounts.forEach((a) => t.append(h("tr", {}, h("td", {}, a.username), h("td", {}, a.role), h("td", {}, a.school), h("td", {}, a.name),
      h("td", {}, a.active ? "yes" : "no"), h("td", {}, a.last ? new Date(a.last).toLocaleString() : ""),
      h("td", {}, h("button", { class: "tiny", onclick: async () => { if (!confirm(`Give ${a.username} a new password?`)) return; const r = await api("resetPassword", { username: a.username }); showCreds([{ username: r.username, name: a.name, school: a.school, password: r.password }]); } }, "New password"),
        h("button", { class: "tiny ghost", onclick: async () => { await api("setActive", { username: a.username, active: !a.active }); draw(); } }, a.active ? "Deactivate" : "Activate")))));
    list.append(t);
  };
  const ta = h("textarea", { rows: 6, placeholder: "One school per line:  School ID | School name\n114919 | Camanci Sur Elementary School" });
  m.append(h("h2", {}, "Accounts"),
    h("div", { class: "card" }, h("h3", {}, "Add school accounts"),
      h("p", { class: "muted" }, "Paste from Excel or type one school per line. The username is the School ID; a password is made for each. Copy or print the list for the schools – passwords are shown only once."),
      ta, h("div", { class: "row" },
        h("button", { onclick: async () => {
          const rows = ta.value.split("\n").map((l) => l.split(/\t|\|/).map((x) => x.trim())).filter((r) => r[0]).map((r) => ({ school: r[0], name: r[1] || "" }));
          if (!rows.length) return;
          const j = await api("addAccounts", { rows }); showCreds(j.made); ta.value = ""; draw();
        } }, "Create accounts"),
        h("button", { class: "ghost", onclick: async () => {
          const un = prompt("Username for the new administrator (e.g. psds.numancia):"); if (!un) return;
          const j = await api("addAccounts", { rows: [{ school: "ADMIN", username: un, name: "Administrator", role: "admin" }] }); showCreds(j.made); draw();
        } }, "Add another administrator"))),
    h("div", { class: "card" }, h("h3", {}, "All accounts"), list));
  draw().catch((e) => (list.textContent = e.message));
}
function showCreds(rows) {
  const text = rows.map((r) => `${r.name || ""}\t${r.school}\tUsername: ${r.username}\t${r.password ? "Password: " + r.password : r.note || ""}`).join("\n");
  const ta = h("textarea", { rows: Math.min(14, rows.length + 2), style: "width:100%" }); ta.value = text;
  const dlg = h("div", { class: "modal" }, h("div", { class: "modal-in" }, h("h3", {}, "Account details – copy them now"),
    h("p", { class: "muted" }, "App link: " + location.href.split("#")[0]), ta,
    h("div", { class: "row" }, h("button", { onclick: () => { ta.select(); document.execCommand("copy"); toast("Copied."); } }, "Copy"), h("button", { class: "ghost", onclick: () => dlg.remove() }, "Close"))));
  document.body.append(dlg);
}
