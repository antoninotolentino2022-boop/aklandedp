// Reads any file that opens in Word or Excel, whatever its version or extension.
// The real type is found from the file's first bytes (not the name):
//   Word: .docx/.docm/.dotx (zip), .doc Word 97–2003 (binary), .rtf, .odt, Word "web page" (.htm/.mht), PDF
//   Excel: .xlsx/.xlsm (zip), .xls, .xlsb, .ods, .csv, Excel "web page"/XML 2003
//   Pictures: png, jpg, gif, bmp, webp

let SHEET_READY = null;
function sheetLib() {
  if (!SHEET_READY) SHEET_READY = (async () => { if (!window.XLSX) await loadScript(libPath("xlsx.full.min.js")); return window.XLSX; })();
  return SHEET_READY;
}

async function sniffFile(f) {
  const head = new Uint8Array(await f.slice(0, 2048).arrayBuffer());
  const asc = String.fromCharCode(...head.slice(0, 2048)).replace(/\0/g, "");
  const b = (i) => head[i];
  if (asc.startsWith("%PDF")) return "pdf";
  if (b(0) === 0x89 && asc.slice(1, 4) === "PNG") return "image";
  if (b(0) === 0xff && b(1) === 0xd8) return "image";
  if (asc.startsWith("GIF8") || asc.startsWith("BM") || (asc.startsWith("RIFF") && asc.slice(8, 12) === "WEBP")) return "image";
  if (b(0) === 0x50 && b(1) === 0x4b) {   // zip: Office Open XML or OpenDocument
    try {
      const z = await JSZip.loadAsync(f);
      if (z.file("word/document.xml")) return "docx";
      if (z.file("xl/workbook.xml") || z.file("xl/workbook.bin")) return "excel";
      const mt = z.file("mimetype") ? await z.file("mimetype").async("string") : "";
      if (/opendocument\.text/.test(mt)) return "odt";
      if (/opendocument\.spreadsheet/.test(mt)) return "excel";
    } catch (e) {}
    return "unknown";
  }
  if (b(0) === 0xd0 && b(1) === 0xcf && b(2) === 0x11 && b(3) === 0xe0) {   // old Office binary (OLE)
    const X = await sheetLib();
    try {
      const cfb = X.CFB.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
      const names = cfb.FullPaths.map((p) => p.split("/").filter(Boolean).pop() || "");
      if (names.includes("WordDocument")) return "doc";
      if (names.some((n) => /^(Workbook|Book)$/i.test(n))) return "excel";
    } catch (e) {}
    return "unknown";
  }
  if (/^\s*\{\\rtf/.test(asc)) return "rtf";
  if (/MIME-Version:/i.test(asc) && /multipart\/related/i.test(asc)) return /urn:schemas-microsoft-com:office:excel|ExcelWorkbook/i.test(asc) ? "excel" : "html";
  if (/urn:schemas-microsoft-com:office:spreadsheet|<\?mso-application progid="Excel/i.test(asc)) return "excel";
  if (/<html|<!DOCTYPE html/i.test(asc)) return /urn:schemas-microsoft-com:office:excel|ProgId content=Excel/i.test(asc) ? "excel" : "html";
  if (/\.(csv|tsv|txt|prn)$/i.test(f.name) || /^[^\n]*[,;\t][^\n]*\n/.test(asc)) return "excel";
  return "unknown";
}

// ---------- build the same result readSipDocx gives, from paragraphs and tables
function wordResult(file, paras, tables, cellParas, images, extra) {
  const text = paras.join("\n");
  return Object.assign({ text, tables, cellParas, images: images || [], info: guessSchool(text, file.name), kpi: readKpi(tables),
    projects: findProjects(text + "\n" + tables.flat(2).join("\n"), tables, cellParas) }, extra || {});
}
const joinParas = (ps) => { let out = ""; for (const x of ps) out += out && !out.endsWith("-") ? " " + x : x; return out.trim(); };

// ---------- Word 97–2003 (.doc): text from the piece table; tables from cell marks and row marks
async function readDocBinary(file) {
  const X = await sheetLib();
  const cfb = X.CFB.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  const get = (n) => { const e = X.CFB.find(cfb, n); return e && e.content ? new Uint8Array(e.content) : null; };
  const wd = get("WordDocument"); if (!wd) throw new Error("no WordDocument stream");
  const dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
  if (dv.getUint16(0, true) !== 0xa5ec) throw new Error("not a Word 97–2003 document");
  if (dv.getUint16(0x0a, true) & 0x0100) throw new Error("the document is password-protected");
  const tbl = get(dv.getUint16(0x0a, true) & 0x0200 ? "1Table" : "0Table"); if (!tbl) throw new Error("no table stream");
  const tv = new DataView(tbl.buffer, tbl.byteOffset, tbl.byteLength);
  const ccpText = dv.getUint32(0x4c, true);
  const fcClx = dv.getUint32(0x1a2, true), lcbClx = dv.getUint32(0x1a6, true);
  // piece table
  let pos = fcClx; const end = fcClx + lcbClx; let cps = [], pcd = [];
  while (pos < end) {
    const t = tbl[pos];
    if (t === 1) pos += 3 + tv.getUint16(pos + 1, true);
    else if (t === 2) {
      const lcb = tv.getUint32(pos + 1, true), n = (lcb - 4) / 12, s = pos + 5;
      for (let i = 0; i <= n; i++) cps.push(tv.getUint32(s + i * 4, true));
      for (let i = 0; i < n; i++) { const fc = tv.getUint32(s + (n + 1) * 4 + i * 8 + 2, true); pcd.push({ comp: !!(fc & 0x40000000), fc: fc & 0x3fffffff }); }
      break;
    } else break;
  }
  if (!pcd.length) throw new Error("no text found");
  const W1252 = { 0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡", 0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ" };
  const chars = [], fcs = [];   // character and its byte position (fc) in the WordDocument stream
  for (let i = 0; i < pcd.length && chars.length < ccpText; i++) {
    const n = cps[i + 1] - cps[i], p = pcd[i];
    for (let k = 0; k < n && chars.length < ccpText; k++) {
      if (p.comp) { const at = p.fc / 2 + k, c = wd[at]; chars.push(W1252[c] || String.fromCharCode(c)); fcs.push(at); }
      else { const at = p.fc + 2 * k; chars.push(String.fromCharCode(wd[at] | (wd[at + 1] << 8))); fcs.push(at); }
    }
  }
  // paragraph properties: which paragraph marks end a table row (sprmPFTtp)
  const ttpRuns = [];
  try {
    const fcB = dv.getUint32(0x102, true), lcbB = dv.getUint32(0x106, true), nB = (lcbB - 4) / 8;
    for (let i = 0; i < nB; i++) {
      const pn = tv.getUint32(fcB + (nB + 1) * 4 + i * 4, true) & 0x3fffff, base = pn * 512;
      const crun = wd[base + 511];
      for (let r = 0; r < crun; r++) {
        const f0 = dv.getUint32(base + r * 4, true), f1 = dv.getUint32(base + (r + 1) * 4, true);
        const bOff = wd[base + (crun + 1) * 4 + r * 13] * 2; if (!bOff) continue;
        let q = base + bOff, cb = wd[q], len;
        if (cb) { len = 2 * cb - 1; q += 1; } else { len = 2 * wd[q + 1]; q += 2; }
        let k = q + 2, stop = q + len, ttp = false, inT = false;
        while (k + 2 <= stop) {
          const sprm = dv.getUint16(k, true), spra = sprm >> 13; k += 2;
          const op = [1, 1, 2, 4, 2, 2, 0, 3][spra];
          if ((sprm === 0x2417 || sprm === 0x244c) && wd[k]) ttp = true;   // row-end mark (outer or inner table)
          if ((sprm === 0x2416 || sprm === 0x6649) && wd[k]) inT = true;
          if (sprm === 0xd608) { ttp = true; k += dv.getUint16(k, true) + 1; continue; }   // table row definition sits on the row-end mark
          if (sprm === 0x6646) ttp = true;   // properties too large for the page (kept in the Data stream): a table row's definition
          if (spra === 6) { k += (sprm === 0xc615 ? 0 : 1) + wd[k]; continue; }
          k += op;
        }
        if (ttp || inT) ttpRuns.push([f0, f1, ttp, inT || ttp]);
      }
    }
  } catch (e) {}
  const isRowEnd = (fc) => ttpRuns.some(([a, b, t]) => t && fc >= a && fc < b);
  const inTable = (fc) => ttpRuns.some(([a, b, , it]) => it && fc >= a && fc < b);
  // walk the text: \r ends a paragraph, \x07 ends a cell (or a row, when it carries the row mark)
  const paras = [], tables = [], cellParas = [];
  let cur = "", cell = [], row = [], prow = [], rows = null, prows = null, field = [];
  const flushPara = (to) => { const t = cur.replace(/\s+/g, " ").trim(); cur = ""; if (t) { to.push(t); paras.push(t); } };
  const endTable = () => { if (rows && rows.length) { tables.push(rows); cellParas.push(prows); } rows = prows = null; };
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === "\x13") { field.push(true); continue; }          // field code starts: hide its instruction
    if (c === "\x14") { if (field.length) field[field.length - 1] = false; continue; }   // field result follows
    if (c === "\x15") { field.pop(); continue; }
    if (field.length && field[field.length - 1]) continue;
    if (c === "\r") {
      const inT = ttpRuns.length ? inTable(fcs[i]) : cell.length > 0;
      if (inT) flushPara(cell);
      else { flushPara([]); if (row.length) { if (!rows) { rows = []; prows = []; } rows.push(row); prows.push(prow); row = []; prow = []; } endTable(); }
      continue;
    }
    if (c === "\x07") {
      const rowEnd = ttpRuns.length ? isRowEnd(fcs[i]) : (!cur && !cell.length && row.length > 0 && chars[i - 1] === "\x07");
      if (rowEnd) { if (!rows) { rows = []; prows = []; } rows.push(row); prows.push(prow); row = []; prow = []; cell = []; cur = ""; }
      else { flushPara(cell); row.push(joinParas(cell)); prow.push(cell); cell = []; if (!rows) { rows = []; prows = []; } }
      continue;
    }
    if (c === "\x0b" || c === "\t") { cur += " "; continue; }
    if (c === "\x1e") { cur += "-"; continue; }
    if (c < " " && c !== "\x0b") continue;   // pictures, page breaks, footnote marks
    cur += c;
  }
  flushPara([]); endTable();
  return wordResult(file, paras, tables, cellParas, [], { noPictures: true });
}

// ---------- OpenDocument text (.odt)
async function readOdt(file) {
  const z = await JSZip.loadAsync(file);
  const doc = new DOMParser().parseFromString(await z.file("content.xml").async("string"), "application/xml");
  const TXT = "urn:oasis:names:tc:opendocument:xmlns:text:1.0", TBL = "urn:oasis:names:tc:opendocument:xmlns:table:1.0";
  const textOf = (el) => { let s = ""; for (const n of el.childNodes) { if (n.nodeType === 3) s += n.nodeValue; else if (n.localName === "s") s += " ".repeat(+n.getAttributeNS(TXT, "c") || 1); else if (n.localName === "tab" || n.localName === "line-break") s += " "; else if (n.nodeType === 1 && n.localName !== "note") s += textOf(n); } return s; };
  const paras = [], tables = [], cellParas = [];
  const walk = (el, inTable) => {
    for (const n of el.children) {
      if (n.namespaceURI === TBL && n.localName === "table") {
        const rows = [], prows = [];
        const trs = []; for (const c of n.children) { if (c.localName === "table-row") trs.push(c); else if (/^table-(header-)?rows$/.test(c.localName)) for (const r of c.children) if (r.localName === "table-row") trs.push(r); }
        for (const tr of trs) {
          const row = [], prow = []; let skip = 0;
          for (const tc of tr.children) {
            if (tc.localName === "table-cell") {
              const ps = Array.from(tc.getElementsByTagNameNS(TXT, "p")).concat(Array.from(tc.getElementsByTagNameNS(TXT, "h"))).map((p) => textOf(p).replace(/\s+/g, " ").trim()).filter(Boolean);
              ps.forEach((p) => paras.push(p));
              row.push(joinParas(ps)); prow.push(ps); skip = (+tc.getAttributeNS(TBL, "number-columns-spanned") || 1) - 1;
            } else if (tc.localName === "covered-table-cell") { if (skip > 0) skip--; else { row.push(""); prow.push([]); } }
          }
          rows.push(row); prows.push(prow);
        }
        tables.push(rows); cellParas.push(prows);
      } else if (n.namespaceURI === TXT && (n.localName === "p" || n.localName === "h")) { const t = textOf(n).replace(/\s+/g, " ").trim(); if (t) paras.push(t); }
      else if (n.children && n.children.length) walk(n, inTable);
    }
  };
  walk(doc.documentElement, false);
  const images = [];
  for (const name of Object.keys(z.files)) {
    if (!/^Pictures\/.+\.(png|jpe?g|gif|bmp)$/i.test(name)) continue;
    const ext = name.split(".").pop().toLowerCase(), b64 = await z.file(name).async("base64");
    images.push({ name: name.slice(9), src: `data:image/${ext === "jpg" ? "jpeg" : ext};base64,${b64}`, inHeader: false, size: b64.length * 0.75, order: images.length });
  }
  return wordResult(file, paras, tables, cellParas, images);
}

// ---------- Rich Text Format (.rtf)
async function readRtf(file) {
  const src = await file.text();
  const paras = [], tables = [], cellParas = [], images = [];
  let cur = "", cell = [], row = [], prow = [], rows = null, prows = null, uc = 1, skipChars = 0;
  const stack = []; let st = { skip: false, pict: false, hex: "", fmt: "" };
  const SKIP = /^(fonttbl|colortbl|stylesheet|info|header|headerl|headerr|headerf|footer|footerl|footerr|footerf|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|datastore|latentstyles|fldinst|object|bkmkstart|bkmkend|pgdsctbl|revtbl|mmathPr|footnote)$/;
  const flushPara = () => { const t = cur.replace(/\s+/g, " ").trim(); cur = ""; if (t) { cell.push(t); paras.push(t); } };
  const endTable = () => { if (rows && rows.length) { tables.push(rows); cellParas.push(prows); } rows = prows = null; };
  let intbl = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") { stack.push(st); st = Object.assign({}, st, { pict: false, hex: "" }); continue; }
    if (ch === "}") {
      if (st.pict && st.hex.length > 200) images.push({ name: "rtf-picture-" + images.length + "." + (st.fmt === "png" ? "png" : "jpg"), src: `data:image/${st.fmt === "png" ? "png" : "jpeg"};base64,` + btoa(st.hex.match(/../g).map((x) => String.fromCharCode(parseInt(x, 16))).join("")), inHeader: false, size: st.hex.length / 2, order: images.length });
      st = stack.pop() || { skip: false }; continue;
    }
    if (st.pict) { if (/[0-9a-fA-F]/.test(ch)) st.hex += ch; else if (ch === "\\") { const m = src.slice(i).match(/^\\([a-z]+)(-?\d+)? ?/); if (m) { if (m[1] === "pngblip") st.fmt = "png"; if (m[1] === "jpegblip") st.fmt = "jpg"; if (m[1] === "bin") st.skip = true; i += m[0].length - 1; } } continue; }
    if (ch === "\\") {
      const nx = src[i + 1];
      if (nx === "\\" || nx === "{" || nx === "}") { if (!st.skip) { if (skipChars) skipChars--; else cur += nx; } i++; continue; }
      if (nx === "'") { if (!st.skip) { if (skipChars) skipChars--; else { const c = parseInt(src.substr(i + 2, 2), 16); cur += new TextDecoder("windows-1252").decode(new Uint8Array([c])); } } i += 3; continue; }
      if (nx === "*") { st.skip = true; i++; continue; }
      if (nx === "~") { if (!st.skip) cur += " "; i++; continue; }
      if (nx === "-" ) { i++; continue; }
      if (nx === "_") { if (!st.skip) cur += "-"; i++; continue; }
      const m = src.slice(i, i + 40).match(/^\\([a-zA-Z]+)(-?\d+)? ?/);
      if (!m) { i++; continue; }
      i += m[0].length - 1;
      const w = m[1], n = m[2] !== undefined ? +m[2] : null;
      if (SKIP.test(w)) { st.skip = true; continue; }
      if (w === "pict" || w === "shppict") { if (w === "pict") st.pict = true; continue; }
      if (w === "nonshppict") { st.skip = true; continue; }
      if (st.skip) continue;
      if (w === "uc") uc = n || 1;
      else if (w === "u") { cur += String.fromCharCode(n < 0 ? n + 65536 : n); skipChars = uc; }
      else if (w === "intbl") intbl = true;
      else if (w === "pard") intbl = false;
      else if (w === "par" || w === "sect") { if (intbl || cell.length) flushPara(); else { flushPara(); cell = []; endTable(); } }
      else if (w === "cell" || w === "nestcell") { flushPara(); row.push(joinParas(cell)); prow.push(cell); cell = []; if (!rows) { rows = []; prows = []; } }
      else if (w === "row" || w === "nestrow") { if (!rows) { rows = []; prows = []; } rows.push(row); prows.push(prow); row = []; prow = []; cell = []; }
      else if (w === "line" || w === "tab" || w === "emspace" || w === "enspace") cur += " ";
      else if (w === "emdash") cur += "—"; else if (w === "endash") cur += "–"; else if (w === "bullet") cur += "•";
      else if (w === "lquote") cur += "‘"; else if (w === "rquote") cur += "’"; else if (w === "ldblquote") cur += "“"; else if (w === "rdblquote") cur += "”";
      continue;
    }
    if (ch === "\r" || ch === "\n") continue;
    if (st.skip) continue;
    if (skipChars) { skipChars--; continue; }
    cur += ch;
  }
  flushPara(); endTable();
  return wordResult(file, paras, tables, cellParas, images);
}

// ---------- Word saved as web page (.htm/.html/.mht)
async function readHtmlWord(file) {
  let html = await file.text(); const images = [];
  if (/MIME-Version:/i.test(html.slice(0, 2000))) {   // .mht: take the html part, decode quoted-printable
    const bnd = (html.match(/boundary="?([^"\r\n;]+)"?/i) || [])[1];
    const parts = bnd ? html.split("--" + bnd) : [html];
    let main = "";
    for (const p of parts) {
      const [hd, ...body] = p.split(/\r?\n\r?\n/); const b = body.join("\n\n");
      if (/Content-Type:\s*text\/html/i.test(hd) && !main) main = /quoted-printable/i.test(hd) ? b.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16))) : b;
      const im = hd.match(/Content-Type:\s*image\/(png|jpe?g|gif)/i);
      if (im && /base64/i.test(hd)) images.push({ name: "mht-" + images.length + "." + im[1], src: `data:image/${im[1]};base64,` + b.replace(/\s+/g, ""), inHeader: false, size: b.length * 0.75, order: images.length });
    }
    try { html = decodeURIComponent(escape(main)); } catch (e) { html = main; }
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const paras = [], tables = [], cellParas = [];
  const clean = (s) => s.replace(/\s+/g, " ").trim();
  for (const t of doc.querySelectorAll("table")) {
    if (t.parentElement && t.parentElement.closest("table")) continue;
    const rows = [], prows = [], carry = [];
    for (const tr of t.querySelectorAll(":scope > tbody > tr, :scope > tr, :scope > thead > tr")) {
      const row = [], prow = []; let col = 0;
      const put = () => { while (carry[col] > 0) { carry[col]--; row.push(""); prow.push([]); col++; } };
      for (const td of tr.children) {
        put();
        const ps = Array.from(td.querySelectorAll("p, li, h1, h2, h3, h4")).map((p) => clean(p.textContent)).filter(Boolean);
        const list = ps.length ? ps : [clean(td.textContent)].filter(Boolean);
        row.push(joinParas(list)); prow.push(list);
        const rs = +td.getAttribute("rowspan") || 1, cs = +td.getAttribute("colspan") || 1;
        if (rs > 1) carry[col] = rs - 1;
        col += cs > 1 ? 1 : 1;
      }
      put();
      rows.push(row); prows.push(prow);
    }
    tables.push(rows); cellParas.push(prows);
  }
  for (const p of doc.body ? doc.body.querySelectorAll("p, h1, h2, h3, h4, h5, li") : []) { const t = clean(p.textContent); if (t) paras.push(t); }
  return wordResult(file, paras, tables, cellParas, images);
}

// ---------- one entry point for every Word-type file
async function readSipAny(file, kind, log) {
  kind = kind || (await sniffFile(file));
  if (kind === "pdf") return readSipPdf(file, log);
  if (kind === "docx") return readSipDocx(file);
  if (kind === "doc") return readDocBinary(file);
  if (kind === "odt") return readOdt(file);
  if (kind === "rtf") return readRtf(file);
  if (kind === "html") return readHtmlWord(file);
  throw new Error("not a Word or PDF file");
}

// ---------- every Excel-type file → sheets of plain values
async function gridsFromAny(file) {
  try { const g = await gridsFromXlsx(file); if (g.length && g.some((x) => x.grid.some((r) => r.some((v) => v !== "" && v !== null)))) return g; } catch (e) {}   // .xlsx / .xlsm
  const X = await sheetLib();
  const wb = X.read(new Uint8Array(await file.arrayBuffer()), { type: "array", cellDates: true });
  return wb.SheetNames.map((n) => {
    const ws = wb.Sheets[n];
    if (!ws || !ws["!ref"]) return { name: n, grid: [], title: "" };
    const R = X.utils.decode_range(ws["!ref"]), nr = Math.min(R.e.r, 1499), nc = Math.min(R.e.c, 39);
    const val = (cell) => !cell ? "" : cell.t === "n" ? cell.v : cell.t === "d" ? (cell.v instanceof Date ? cell.v.toISOString().slice(0, 10) : String(cell.v)) : cell.t === "b" ? (cell.v ? "TRUE" : "FALSE") : String(cell.w ?? cell.v ?? "").trim();
    const rows = [];
    for (let r = 0; r <= nr; r++) { const row = []; for (let c = 0; c <= nc; c++) row.push(val(ws[X.utils.encode_cell({ r, c })])); rows.push(row); }   // from A1, like Excel
    for (const m of ws["!merges"] || []) {   // a merged cell shows its value in every cell it covers (as in the main Excel reader)
      const v = rows[m.s.r] && rows[m.s.r][m.s.c];
      for (let r = m.s.r; r <= Math.min(m.e.r, nr); r++) for (let c = m.s.c; c <= Math.min(m.e.c, nc); c++) rows[r][c] = v;
    }
    return { name: n, grid: rows, title: rows.slice(0, 6).flat().filter(Boolean).join(" ") };
  });
}
