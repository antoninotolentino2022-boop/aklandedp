/**
 * DEDP SIP Builder – accounts and cloud drafts (Google Apps Script + Google Sheets + Drive)
 * Designed and developed by: Mr. Antoniño F. Tolentino, Head Teacher I, Camanci Sur Elementary School
 *
 * SETUP (once):
 * 1. Open script.google.com → New project (or a Google Sheet → Extensions → Apps Script). Paste this file. Save.
 *    If the script is not inside a Sheet, setup creates the Sheet "DEDP SIP Builder – Accounts" in your Drive.
 * 2. Run the function `setup` (select it, click Run, allow access). Open View → Executions / the log:
 *    it shows the admin username and password. Change the password after first login.
 * 3. Deploy → New deployment → type "Web app": Execute as "Me", Who has access "Anyone". Deploy.
 *    Copy the Web app URL (ends with /exec) and put it in app.js: const CLOUD_URL = "...";
 *
 * Sheets: Accounts (username, password hash, role, school ID, school name, active, created, last login)
 *         Drafts   (school ID, school name, file ID, updated, updated by, size)
 * Drafts are JSON files in the Drive folder "DEDP SIP Builder Drafts" (they can be larger than a cell).
 */

const SALT_KEY = "DEDP_SALT";
const FOLDER_NAME = "DEDP SIP Builder Drafts";

function book_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  let ss = null;
  try { ss = SpreadsheetApp.getActive(); } catch (e) {}
  if (!ss) ss = SpreadsheetApp.create("DEDP SIP Builder – Accounts");
  props.setProperty("SHEET_ID", ss.getId());
  return ss;
}
function setup() {
  const ss = book_();
  let a = ss.getSheetByName("Accounts");
  if (!a) { a = ss.insertSheet("Accounts"); a.appendRow(["Username", "Password hash", "Role", "School ID", "School name", "Active", "Created", "Last login"]); a.setFrozenRows(1); }
  let d = ss.getSheetByName("Drafts");
  if (!d) { d = ss.insertSheet("Drafts"); d.appendRow(["School ID", "School name", "Drive file ID", "Updated", "Updated by", "Size (KB)", "Progress"]); d.setFrozenRows(1); }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(SALT_KEY)) props.setProperty(SALT_KEY, Utilities.getUuid());
  folder_();
  if (!findUser_("admin")) {
    const pw = randomPw_();
    a.appendRow(["admin", hash_(pw), "admin", "", "Division / District Admin", true, new Date(), ""]);
    Logger.log("ADMIN ACCOUNT  username: admin   password: " + pw + "   (change it after logging in)");
  } else Logger.log("Setup already done. Admin account exists.");
  Logger.log("Accounts sheet: " + ss.getUrl());
}

// ------------------------------------------------------------------ web API (POST, JSON body as text/plain)
function doGet() { return out_({ ok: true, app: "DEDP SIP Builder API" }); }
function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.action === "login") return out_(login_(q.username, q.password));
    const u = session_(q.token);
    if (!u) return out_({ ok: false, error: "Session expired. Please log in again.", relogin: true });
    const isAdmin = u.role === "admin";
    const allowed = (sid) => isAdmin || String(sid) === String(u.school);
    switch (q.action) {
      case "list": return out_({ ok: true, schools: listDrafts_(isAdmin ? null : u.school) });
      case "load": if (!allowed(q.school)) return deny_(); return out_({ ok: true, data: loadDraft_(q.school) });
      case "save": if (!allowed(q.school)) return deny_(); return out_(saveDraft_(q.school, q.name, q.data, u.username, q.meta));
      case "password": return out_(changePw_(u.username, q.old, q.new));
      case "accounts": if (!isAdmin) return deny_(); return out_({ ok: true, accounts: accounts_() });
      case "addAccounts": if (!isAdmin) return deny_(); return out_(addAccounts_(q.rows));
      case "resetPassword": if (!isAdmin) return deny_(); return out_(resetPw_(q.username));
      case "setActive": if (!isAdmin) return deny_(); return out_(setActive_(q.username, q.active));
    }
    return out_({ ok: false, error: "Unknown action" });
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

// ------------------------------------------------------------------ accounts
function hash_(pw) {
  const salt = PropertiesService.getScriptProperties().getProperty(SALT_KEY) || "";
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + "|" + pw));
}
function randomPw_() { const c = "abcdefghjkmnpqrstuvwxyz23456789"; let s = ""; for (let i = 0; i < 8; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function sheet_(n) { return book_().getSheetByName(n); }
function findUser_(username) {
  const v = sheet_("Accounts").getDataRange().getValues();
  for (let r = 1; r < v.length; r++) if (String(v[r][0]).toLowerCase() === String(username).toLowerCase()) return { row: r + 1, username: v[r][0], hash: v[r][1], role: v[r][2], school: String(v[r][3]), name: v[r][4], active: v[r][5] !== false && v[r][5] !== "FALSE" };
  return null;
}
function login_(username, password) {
  const u = findUser_(String(username || "").trim());
  if (!u || u.hash !== hash_(password || "")) return { ok: false, error: "Wrong username or password." };
  if (!u.active) return { ok: false, error: "This account is deactivated. Contact the administrator." };
  sheet_("Accounts").getRange(u.row, 8).setValue(new Date());
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put("t_" + token, JSON.stringify({ username: u.username, role: u.role, school: u.school, name: u.name }), 21600);
  return { ok: true, token, user: { username: u.username, role: u.role, school: u.school, name: u.name } };
}
function session_(token) { const s = token && CacheService.getScriptCache().get("t_" + token); return s ? JSON.parse(s) : null; }
function changePw_(username, oldPw, newPw) {
  const u = findUser_(username);
  if (!u || u.hash !== hash_(oldPw || "")) return { ok: false, error: "The current password is wrong." };
  if (!newPw || String(newPw).length < 6) return { ok: false, error: "Use at least 6 characters." };
  sheet_("Accounts").getRange(u.row, 2).setValue(hash_(newPw));
  return { ok: true };
}
function accounts_() {
  const v = sheet_("Accounts").getDataRange().getValues();
  return v.slice(1).map((r) => ({ username: r[0], role: r[2], school: String(r[3]), name: r[4], active: r[5] !== false && r[5] !== "FALSE", last: r[7] ? new Date(r[7]).toISOString() : "" }));
}
// rows: [{school, name, username?}] -> creates school accounts (username = School ID unless given)
function addAccounts_(rows) {
  const sh = sheet_("Accounts"), made = [];
  for (const r of rows || []) {
    const school = String(r.school || "").trim(); if (!school) continue;
    const username = String(r.username || school).trim();
    if (findUser_(username)) { made.push({ username, school, name: r.name, password: "", note: "already exists" }); continue; }
    const pw = randomPw_();
    sh.appendRow([username, hash_(pw), r.role === "admin" ? "admin" : "school", school, r.name || "", true, new Date(), ""]);
    made.push({ username, school, name: r.name, password: pw });
  }
  return { ok: true, made };
}
function resetPw_(username) {
  const u = findUser_(username); if (!u) return { ok: false, error: "No such account." };
  const pw = randomPw_(); sheet_("Accounts").getRange(u.row, 2).setValue(hash_(pw));
  return { ok: true, username: u.username, password: pw };
}
function setActive_(username, active) {
  const u = findUser_(username); if (!u) return { ok: false, error: "No such account." };
  if (u.username === "admin" && !active) return { ok: false, error: "The main admin account cannot be deactivated." };
  sheet_("Accounts").getRange(u.row, 6).setValue(!!active); return { ok: true };
}

// ------------------------------------------------------------------ drafts (Drive JSON files)
function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}
function draftRow_(school) {
  const v = sheet_("Drafts").getDataRange().getValues();
  for (let r = 1; r < v.length; r++) if (String(v[r][0]) === String(school)) return { row: r + 1, file: v[r][2] };
  return null;
}
function listDrafts_(onlySchool) {
  const accts = accounts_().filter((a) => a.role === "school" && (!onlySchool || a.school === String(onlySchool)));
  const v = sheet_("Drafts").getDataRange().getValues().slice(1);
  const byId = {}; v.forEach((r) => (byId[String(r[0])] = r));
  const meta = (r) => { try { return r && r[6] ? JSON.parse(r[6]) : null; } catch (e) { return null; } };
  const out = accts.map((a) => { const r = byId[a.school]; return { school: a.school, name: (r && r[1]) || a.name, updated: r && r[3] ? new Date(r[3]).toISOString() : "", by: r ? r[4] : "", meta: meta(r), last: a.last }; });
  v.forEach((r) => { if (!out.some((o) => o.school === String(r[0])) && (!onlySchool || String(r[0]) === String(onlySchool))) out.push({ school: String(r[0]), name: r[1], updated: r[3] ? new Date(r[3]).toISOString() : "", by: r[4], meta: meta(r) }); });
  return out;
}
function loadDraft_(school) {
  const d = draftRow_(school); if (!d || !d.file) return null;
  return DriveApp.getFileById(d.file).getBlob().getDataAsString();
}
function saveDraft_(school, name, data, by, meta) {
  if (!school) return { ok: false, error: "No School ID in the draft. Fill in the School ID first." };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_("Drafts"), d = draftRow_(school);
    if (sh.getRange(1, 7).getValue() !== "Progress") sh.getRange(1, 7).setValue("Progress");
    let fileId = d && d.file;
    if (fileId) DriveApp.getFileById(fileId).setContent(data);
    else fileId = folder_().createFile(`${school} - ${name || "school"}.json`, data, "application/json").getId();
    const row = [school, name || "", fileId, new Date(), by, Math.round(data.length / 1024), meta ? JSON.stringify(meta) : ""];
    if (d) sh.getRange(d.row, 1, 1, 7).setValues([row]); else sh.appendRow(row);
    return { ok: true, updated: new Date().toISOString() };
  } finally { lock.releaseLock(); }
}
function deny_() { return out_({ ok: false, error: "Not allowed for this account." }); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// One-time: Division Office account for the SEPS in charge of the SIP (administrator: monitoring, upload and generate for any school).
function addMikkoLopez() {
  const r = addAccounts_([{ school: "DIVISION", username: "mikko.lopez", name: "Dr. Mikko Jan D. Lopez, SEPS – Planning and Research", role: "admin" }]);
  Logger.log("DIVISION ACCOUNT  " + r.made.map((m) => "username: " + m.username + "   password: " + (m.password || "(" + m.note + ")")).join(" | "));
}
