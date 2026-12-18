// Reads an uploaded SIP saved as PDF, in the browser. Gives the same result as readSipDocx:
// text, tables (rebuilt from the drawn table borders), cell paragraphs, pictures, school facts, KPI targets, projects.
// Scanned PDFs (pictures of pages) have no text; the app says so.

let PDFJS_READY = null;
function libPath(file) {
  const s = document.querySelector('script[src*="jszip"]');
  return s ? s.src.replace(/jszip[^/]*$/, file) : "lib/" + file;
}
function loadScript(src) {
  return new Promise((ok, bad) => { const e = document.createElement("script"); e.src = src; e.onload = ok; e.onerror = () => bad(new Error("Could not load " + src)); document.head.appendChild(e); });
}
function pdfLib() {
  if (!PDFJS_READY) PDFJS_READY = (async () => {
    if (!window.pdfjsLib) await loadScript(libPath("pdf.min.js"));
    if (!window.pdfjsWorker) await loadScript(libPath("pdf.worker.min.js"));   // runs in the page: works offline, even from a USB copy
    pdfjsLib.GlobalWorkerOptions.workerSrc = libPath("pdf.worker.min.js");
    return pdfjsLib;
  })();
  return PDFJS_READY;
}

const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const pt = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// borders and pictures from the drawing commands of one page
async function pageGraphics(page, lib, wantImages) {
  const [PX0, PY0, PX1, PY1] = page.view, PW = PX1 - PX0, PH = PY1 - PY0;
  const O = lib.OPS, ops = await page.getOperatorList();
  const H = [], V = [], imgs = [];
  let ctm = [1, 0, 0, 1, 0, 0]; const stack = [];
  let pend = [], bb = null;
  const add = (o) => { pend.push(o); };
  const seg = (a, b) => {
    const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]);
    bb = bb ? [Math.min(bb[0], a[0], b[0]), Math.min(bb[1], a[1], b[1]), Math.max(bb[2], a[0], b[0]), Math.max(bb[3], a[1], b[1])] : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    if (dy < 1.5 && dx > 3) add({ H: { y: (a[1] + b[1]) / 2, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) } });
    else if (dx < 1.5 && dy > 3) add({ V: { x: (a[0] + b[0]) / 2, y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) } });
  };
  const rect = (x, y, w, h) => {
    const p = [pt(ctm, x, y), pt(ctm, x + w, y), pt(ctm, x + w, y + h), pt(ctm, x, y + h)];
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
    if (Y1 - Y0 < 2.5 && X1 - X0 > 3) { add({ H: { y: (Y0 + Y1) / 2, x0: X0, x1: X1 }, thin: 1 }); }        // thin bar = horizontal border
    else if (X1 - X0 < 2.5 && Y1 - Y0 > 3) { add({ V: { x: (X0 + X1) / 2, y0: Y0, y1: Y1 }, thin: 1 }); }   // thin bar = vertical border
    else if (X1 - X0 > 3 && Y1 - Y0 > 3 && !(X1 - X0 > 0.85 * PW && Y1 - Y0 > 0.85 * PH)) { const b0 = bb; seg([X0, Y0], [X1, Y0]); seg([X0, Y1], [X1, Y1]); seg([X0, Y0], [X0, Y1]); seg([X1, Y0], [X1, Y1]); bb = b0 || [X0, Y0, X1, Y1]; bb = [Math.min(bb[0], X0), Math.min(bb[1], Y0), Math.max(bb[2], X1), Math.max(bb[3], Y1)]; }
  };
  const commit = (stroke) => {
    const thinPath = bb && (bb[2] - bb[0] < 2.5 || bb[3] - bb[1] < 2.5);
    for (const o of pend) if (stroke || o.thin || thinPath) { if (o.H) H.push(o.H); else V.push(o.V); }
    pend = []; bb = null;
  };
  const STROKE = new Set([O.stroke, O.closeStroke, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke]);
  const FILL = new Set([O.fill, O.eoFill]);
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i];
    if (fn === O.save) stack.push(ctm);
    else if (fn === O.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === O.transform) ctm = mul(ctm, args);
    else if (fn === O.constructPath) {
      const [sub, a] = args; let k = 0, cur = null, start = null;
      for (const op of sub) {
        if (op === O.rectangle) { rect(a[k], a[k + 1], a[k + 2], a[k + 3]); k += 4; }
        else if (op === O.moveTo) { cur = start = pt(ctm, a[k], a[k + 1]); k += 2; }
        else if (op === O.lineTo) { const n = pt(ctm, a[k], a[k + 1]); if (cur) seg(cur, n); cur = n; k += 2; }
        else if (op === O.curveTo) k += 6;
        else if (op === O.curveTo2 || op === O.curveTo3) k += 4;
        else if (op === O.closePath) { if (cur && start) seg(cur, start); cur = start; }
      }
    } else if (STROKE.has(fn)) commit(true);
    else if (FILL.has(fn)) commit(false);
    else if (fn === O.endPath) { pend = []; bb = null; }
    else if (wantImages && (fn === O.paintImageXObject || fn === O.paintJpegXObject)) {
      const c = [pt(ctm, 0, 0), pt(ctm, 1, 1)];
      imgs.push({ id: args[0], w: args[1], h: args[2], x: Math.min(c[0][0], c[1][0]), y: Math.max(c[0][1], c[1][1]), dw: Math.abs(c[1][0] - c[0][0]), dh: Math.abs(c[1][1] - c[0][1]) });
    }
  }
  commit(true);
  return { H: H.filter((h) => h.x1 - h.x0 < 0.97 * PW), V: V.filter((v) => v.y1 - v.y0 < 0.97 * PH), imgs };
}

function objGet(page, id) {
  return new Promise((ok) => {
    const store = id.startsWith("g_") ? page.commonObjs : page.objs;
    let done = false; const t = setTimeout(() => { if (!done) ok(null); }, 4000);
    try { store.get(id, (o) => { done = true; clearTimeout(t); ok(o); }); } catch (e) { clearTimeout(t); ok(null); }
  });
}
function imgToDataUrl(o) {
  if (!o) return null;
  const c = document.createElement("canvas"); c.width = o.width; c.height = o.height;
  const x = c.getContext("2d");
  if (o.bitmap) x.drawImage(o.bitmap, 0, 0);
  else if (o.data) {
    const id = x.createImageData(o.width, o.height), d = id.data, s = o.data, n = o.width * o.height;
    if (o.kind === 3) d.set(s.subarray(0, n * 4));
    else if (o.kind === 2) for (let i = 0, j = 0; i < n; i++, j += 3) { d[i * 4] = s[j]; d[i * 4 + 1] = s[j + 1]; d[i * 4 + 2] = s[j + 2]; d[i * 4 + 3] = 255; }
    else if (o.kind === 1) { const rb = (o.width + 7) >> 3; for (let y = 0; y < o.height; y++) for (let xx = 0; xx < o.width; xx++) { const v = (s[y * rb + (xx >> 3)] >> (7 - (xx & 7))) & 1 ? 255 : 0; const p = (y * o.width + xx) * 4; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; } }
    else return null;
    x.putImageData(id, 0, 0);
  } else return null;
  return c.toDataURL("image/jpeg", 0.88);
}

const uniq = (arr, tol) => { const out = []; for (const v of arr.sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > tol) out.push(v); return out; };

// text pieces of a list of items, joined into lines (top to bottom) and words
const SHORTW = new Set("a an as at be by do go if in is it of on or so to up we and are but can did for had has her him his how its may nor not now off one our out own per she the too two use was who why yet all any day due end few get got let new old put run say see set six ten try via way yes".split(" "));
function joinCell(lines) {
  let out = "";
  for (const x of lines) {
    const w = (x.match(/^[a-z]{1,3}\b(?!-)/) || [""])[0];
    if (!out) out = x;
    else if (out.endsWith("-")) out += x;
    else if (w && /[a-z]{2}$/.test(out) && !SHORTW.has(w)) out += x;   // "Incre" + "ase" → "Increase"
    else out += " " + x;
  }
  return out.trim();
}
const BULLET = /^[\uE000-\uF8FF\u2022\u25AA\u25CF\u27A2\u2713\u2714\u25A0\u25E6\u2023\u2043-]/;
function linesRaw(items) {
  const rows = [];
  for (const it of items.slice().sort((a, b) => b.y - a.y || a.x - b.x)) {
    const r = rows.find((q) => Math.abs(q.y - it.y) < Math.max(2, Math.max(q.h, it.h) * 0.6));   // superscripts ("21st") stay on their line
    if (r) { r.items.push(it); if (it.h > r.h) { r.h = it.h; r.y = it.y; } } else rows.push({ y: it.y, h: it.h, items: [it] });
  }
  return rows.sort((a, b) => b.y - a.y).map((r) => {
    let out = "", end = null;
    const its = r.items.sort((a, b) => a.x - b.x);
    for (const it of its) {
      const gap = end == null ? 0 : it.x - end;
      out += end != null && gap > it.h * 0.18 && !out.endsWith(" ") && !it.s.startsWith(" ") ? " " + it.s : it.s;
      end = Math.max(end || 0, it.x + it.w);
    }
    const bullet = BULLET.test(out.trim()) || /^\s*(?:\d{1,2}[.)]|[a-h][.)])\s/.test(out);
    const text = out.replace(/[\uE000-\uF8FF\u2022\u25AA\u25CF\u27A2\u2713\u2714\u25A0\u25E6\u2023]/g, " ").replace(/\s+/g, " ").trim();
    const f = its[0], cw = f.s.length ? f.w / f.s.length : f.h * 0.5;
    return { text, x0: f.x, x1: end, bullet, fw: ((text.split(" ")[0] || "").length + 1) * cw };
  }).filter((l) => l.text);
}
function linesOf(items) { return linesRaw(items).map((l) => l.text); }
// lines → paragraphs: a line that was wrapped (the next word would not fit) continues on the next line
function parasOf(items, right) {
  const L = linesRaw(items), out = [];
  if (right == null) right = Math.max(0, ...L.map((l) => l.x1));
  let cur = null;
  for (const l of L) {
    const wrapped = cur && !l.bullet && cur.x1 + l.fw > right - 4 && !/[.:;!?]$/.test(cur.lines[cur.lines.length - 1]);
    if (wrapped) { cur.lines.push(l.text); cur.x1 = l.x1; }
    else { cur = { lines: [l.text], x1: l.x1 }; out.push(cur); }
  }
  return out.map((p) => joinCell(p.lines));
}

// one page: tables from the borders, the rest is body text
// pdf.js joins text that sits on one line with a small gap, so text from two cells side by side can come as one piece:
// cut such a piece where a cell border runs through it (at the nearest space, by character width)
function splitAtBorders(items, V) {
  const out = [];
  for (const it of items) {
    const n = it.s.length, cut = n > 1 && it.w > 8 && V.filter((v) => v.x > it.x + 3 && v.x < it.x + it.w - 3 && v.y0 <= it.y + 1 && v.y1 >= it.y + it.h * 0.6).map((v) => v.x).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 3);   // one cut per border (each cell draws its own edge)
    if (!cut || !cut.length) { out.push(it); continue; }
    const cw = it.w / n; let from = 0, x = it.x;
    for (const bx of cut) {
      let k = Math.round((bx - it.x) / cw); if (k <= from + 1 || k >= n) continue;
      const sp = it.s.lastIndexOf(" ", k), sp2 = it.s.indexOf(" ", k);   // a cell's text ends at a word; pick the space closest to the border
      if (sp > from && (sp2 < 0 || k - sp <= sp2 - k)) k = sp; else if (sp2 > 0 && sp2 - k <= 4) k = sp2;
      const s = it.s.slice(from, k); if (s.trim()) out.push({ ...it, s, x, w: s.length * cw });
      from = k; x = Math.max(bx + 0.5, it.x + k * cw);
    }
    const s = it.s.slice(from); if (s.trim()) out.push({ ...it, s: s.trimStart(), x, w: it.x + it.w - x });
  }
  return out;
}
function pageTables(items, H, V) {
  items = splitAtBorders(items, V);
  const ys = uniq(H.map((h) => h.y), 1.6).sort((a, b) => b - a);   // top to bottom
  const tables = []; let cur = null;
  const hasH = (y, x) => H.some((h) => Math.abs(h.y - y) < 1.6 && h.x0 - 1.5 <= x && x <= h.x1 + 1.5);
  for (let i = 0; i + 1 < ys.length; i++) {
    const top = ys[i], bot = ys[i + 1];
    if (top - bot < 4) continue;
    const xs = uniq(V.filter((v) => v.y0 <= bot + 1.5 && v.y1 >= top - 1.5).map((v) => v.x), 1.6);
    if (xs.length < 2) { cur = null; continue; }
    const cells = [];
    for (let j = 0; j + 1 < xs.length; j++) if (xs[j + 1] - xs[j] > 3) cells.push({ x0: xs[j], x1: xs[j + 1], items: [], cont: !!cur && !hasH(top, (xs[j] + xs[j + 1]) / 2) });
    if (!cells.length) { cur = null; continue; }
    if (!cur) { cur = { rows: [], x0: xs[0], x1: xs[xs.length - 1], top }; tables.push(cur); }
    cur.rows.push({ top, bot, cells }); cur.bot = bot;
  }
  const body = [];
  for (const it of items) {
    const cx = it.x + Math.min(it.w, 30) / 2, cy = it.y + it.h * 0.3;
    let placed = false;
    for (const t of tables) {
      if (cy > t.top + 1 || cy < t.bot - 1 || cx < t.x0 - 1 || cx > t.x1 + 1) continue;
      const r = t.rows.find((q) => cy <= q.top + 1 && cy >= q.bot - 1);
      const c = r && r.cells.find((q) => cx >= q.x0 - 1 && cx <= q.x1 + 1);
      if (c) { c.items.push(it); placed = true; }
      break;
    }
    if (!placed) body.push(it);
  }
  // vertically merged cells: text goes to the first cell of the span, the rest stay empty (as in Word)
  for (const t of tables) for (let r = 1; r < t.rows.length; r++) for (const c of t.rows[r].cells) {
    if (!c.cont) continue;
    const mid = (c.x0 + c.x1) / 2;
    for (let k = r - 1; k >= 0; k--) {
      const a = t.rows[k].cells.find((q) => mid >= q.x0 && mid <= q.x1);
      if (!a) break;
      if (!a.cont) { a.items = a.items.concat(c.items); c.items = []; break; }
    }
  }
  return { tables, body };
}

async function readSipPdf(file, log) {
  const lib = await pdfLib();
  const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isOffscreenCanvasSupported: false, isEvalSupported: false }).promise;
  const paras = [], tables = [], cellParas = [], rawImgs = [];
  let chars = 0, last = null, order = 0;
  const N = pdf.numPages;
  for (let p = 1; p <= N; p++) {
    if (log && (p === 1 || p % 25 === 0)) log(`Reading ${file.name}: page ${p} of ${N}…`);
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.hypot(it.transform[2], it.transform[3]) || 8 }));
    chars += items.reduce((a, it) => a + it.s.length, 0);
    const g = await pageGraphics(page, lib, true);
    const { tables: tbs, body } = pageTables(items, g.H, g.V);
    paras.push(...parasOf(body));
    for (const t of tbs) {
      const rows = [], prow = [];
      for (const r of t.rows) {
        const ps = r.cells.map((c) => parasOf(c.items, c.x1 - 2));
        prow.push(ps);
        rows.push(ps.map((l) => l.join(" ").replace(/\s+/g, " ").trim()));
      }
      for (const r of rows) for (const c of r) if (c) paras.push(c);
      // a table that runs on from the previous page (same column lines) stays one table
      if (t === tbs[0] && last && last.page === p - 1 && Math.abs(last.x0 - t.x0) < 3 && Math.abs(last.x1 - t.x1) < 3) {
        const T = tables[tables.length - 1], CP = cellParas[cellParas.length - 1];
        // header rows repeated at the top of the new page are dropped
        let hk = 0; while (hk < 4 && hk < rows.length && hk < T.length && rows[hk].join("|") === T[hk].join("|") && rows[hk].some(Boolean)) hk++;
        if (hk) { rows.splice(0, hk); prow.splice(0, hk); }
        while (rows.length > 1 && !rows[0].some(Boolean)) { rows.shift(); prow.shift(); }
        const pr = T[T.length - 1], filled = (r) => r.filter(Boolean).length;
        // a row (or tall merged cells) broken by the page break: the rest, mostly empty cells, goes back to the cells above
        if (rows.length && pr && filled(rows[0]) && filled(rows[0]) * 2 <= rows[0].length && (!pr[0] || !rows[0][0] || !/^\s*(?:S\s?O|I\s?O|O)\s?\d/i.test(rows[0][0]))) {
          let ok = true;
          const dest = rows[0].map((c, k) => {
            if (!c) return -1;
            if (pr.length === rows[0].length && !pr[k] && /^\s*(?:S\s?O|I\s?O)\s?\d/i.test(c)) return T.length - 1;   // the start of a cell of the broken row
            for (let j = T.length - 1; j >= Math.max(0, T.length - 8); j--) if (T[j].length === rows[0].length && T[j][k]) return j;
            ok = false; return -1;
          });
          if (ok) {
            rows[0].forEach((c, k) => { const j = dest[k]; if (j < 0) return; T[j][k] = T[j][k] + " " + c; CP[j][k] = (CP[j][k] || []).concat(prow[0][k] || []); });
            rows.shift(); prow.shift();
          }
        }
        // the rest of a tall first-column cell (e.g. "...literacy by 2028 / JHS") goes back to the cell it belongs to
        if (rows.length && rows[0][0] && !/^\s*(?:(?:S\s?O|I\s?O|O)\s?\d|PILLAR|Strategic)/i.test(rows[0][0]) && (/^[a-z(]/.test(rows[0][0]) || /^(?:JHS|SHS|Elementary|Kinder\w*|Secondary)\b/i.test(rows[0][0]))) {
          for (let k = T.length - 1; k >= 0; k--) if (T[k][0]) {
            if (/^\s*(?:S\s?O|O)\s?\d/i.test(T[k][0])) { T[k][0] += " " + rows[0][0]; CP[k][0] = (CP[k][0] || []).concat(prow[0][0] || []); rows[0][0] = ""; prow[0][0] = []; }
            break;
          }
        }
        T.push(...rows); CP.push(...prow);
      }
      else { tables.push(rows); cellParas.push(prow); }
    }
    if (tbs.length) { const lt = tbs[tbs.length - 1]; last = { page: p, x0: lt.x0, x1: lt.x1 }; } else last = null;
    // pictures: skip tiny ones; keep where they sit (top strip of the page = header)
    for (const im of g.imgs) {
      if (im.w < 80 || im.h < 80 || im.dw < 40 || im.dh < 30) continue;
      const ph = vp.viewBox[3] - vp.viewBox[1];
      rawImgs.push({ page, p, id: im.id, w: im.w, h: im.h, top: im.y > vp.viewBox[3] - 0.13 * ph && im.dh < 0.2 * ph, order: order++ });
    }
    if (rawImgs.length > 400) rawImgs.length = 400;
  }
  // a picture on top of many pages is the header banner (seal); keep one copy of each picture
  const seen = new Map();
  for (const r of rawImgs) {
    const k = r.w + "x" + r.h;
    const s = seen.get(k);
    if (s) { s.pages++; s.top = s.top && r.top; } else seen.set(k, Object.assign({ pages: 1 }, r));
  }
  const images = [];
  for (const r of Array.from(seen.values()).sort((a, b) => a.order - b.order).slice(0, 60)) {
    const src = imgToDataUrl(await objGet(r.page, r.id));
    if (!src) continue;
    images.push({ name: `pdf-p${r.p}-${r.w}x${r.h}.jpg`, src, inHeader: r.top && r.pages >= 2, size: src.length * 0.75, order: r.order });
  }
  images.sort((a, b) => (b.inHeader - a.inHeader) || (b.size - a.size));
  const text = paras.join("\n");
  return {
    text, tables, cellParas, images, scanned: chars < 300 * Math.min(N, 3), pages: N,
    info: guessSchool(text, file.name), kpi: readKpi(tables),
    projects: findProjects(text + "\n" + tables.flat(2).join("\n"), tables, cellParas),
  };
}
