/* JFRESH OS — Package sticker labels (NP-JFRESH-PROD-LABEL-001 v1.0).
   Pure, read-only helpers shared by the Packing print dialog (app/screens-label.js) and the tests
   (tools/test-label.js):
     - PROFILES: the three sticker sizes (frontend print profiles, no database).
     - qrSvg(payload): a real, scannable QR Code (qrcode-generator, MIT) as SVG with a 4-module quiet zone.
     - data(PR, batch, ids): label records built ONLY from the existing package records. Nothing is created,
       renumbered or written: one package record = one label, same Package ID and same QR payload on every
       (re)print.
     - html(label, profile, o): one label. The same markup is used for the on-screen preview and the print.
   The QR payload is the existing package payload (JFPROD.label().qr = JFRESH|PKG|<id>|<batch>|<order>), which
   Storage & Staging already resolves (JFSTG.resolveCode). */
(function (root, factory) {
  var qr = root && root.qrcode;
  if (typeof module === 'object' && module.exports) { if (!qr) { try { qr = require('../vendor/qrcode-generator-1.4.4.js'); } catch (e) { qr = null; } } module.exports = factory(qr); }
  else root.JFLABEL = factory(qr);
})(typeof window !== 'undefined' ? window : this, function (qrcodeLib) {
  'use strict';
  var M = {};
  function lib() { return qrcodeLib || (typeof window !== 'undefined' && window.qrcode) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  M.esc = esc;

  /* ---------- Print profiles (§06.2). Sizes in mm; the label is landscape, black on white. ---------- */
  M.PROFILES = {
    sm: { id: 'sm', w: 60, h: 40, qr: 18, n: ['Kecil · 60 × 40 mm', 'Small · 60 × 40 mm'] },
    std: { id: 'std', w: 80, h: 50, qr: 23, n: ['Standar · 80 × 50 mm', 'Standard · 80 × 50 mm'] },
    lg: { id: 'lg', w: 100, h: 75, qr: 32, n: ['Besar · 100 × 75 mm', 'Large · 100 × 75 mm'] }
  };
  M.DEF = 'std';
  M.profile = function (id) { return M.PROFILES[id] || M.PROFILES[M.DEF]; };

  /* ---------- QR Code (§09) ---------- */
  // Byte mode, error correction M, smallest version that fits. Returns null when the payload cannot be encoded.
  M.qrMatrix = function (payload) {
    var Q = lib(); if (!Q || !payload) return null;
    try {
      var q = Q(0, 'M'); q.addData(String(payload), 'Byte'); q.make();
      var n = q.getModuleCount(), m = [], y, x;
      for (y = 0; y < n; y++) { m.push([]); for (x = 0; x < n; x++) m[y].push(q.isDark(y, x)); }
      return m;
    } catch (e) { return null; }
  };
  M.QUIET = 4;
  M.qrSvg = function (payload, o) {
    o = o || {};
    var m = M.qrMatrix(payload); if (!m) return null;
    var n = m.length, z = M.QUIET, s = n + z * 2, d = '', y, x;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + z) + ' ' + (y + z) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" class="' + (o.cls || 'pl-qrsvg') + '" viewBox="0 0 ' + s + ' ' + s + '" shape-rendering="crispEdges" role="img" aria-label="QR ' + esc(payload) + '" data-modules="' + n + '">' +
      '<rect width="' + s + '" height="' + s + '" fill="#fff"/><path fill="' + (o.fill || '#000') + '" d="' + d + '"/></svg>';
  };

  /* ---------- Label data (§07) ----------
     PR = JFPROD engine. Only existing fields are read. Weight and quantity per package are NOT printed:
     the Packing form records a package count only and the engine spreads pcs / kg over the packages, so a
     per-package figure is not an actual count or weighing (§07 Weight & Quantity Protection). */
  M.totalFinal = function (PR, b) {
    if (!b || !b.pack || !b.pack.pkgs.length) return false;
    if (b.stage === 'pack_q') return false;                                   // more packages are being packed now
    var pass = b.qc ? b.qc.pass : null;
    return !(pass != null && pass > PR.packedQty(b));                          // QC-passed items still unpacked
  };
  M.data = function (PR, b, ids, o) {
    o = o || {};
    if (!b || !b.pack || !b.pack.pkgs || !b.pack.pkgs.length) return { ok: false, code: 'nopkg', labels: [] };
    var final = M.totalFinal(PR, b), want = ids ? [].concat(ids) : null, out = [], bad = [];
    var cat = PR.CATS && PR.CATS[b.cat] ? PR.CATS[b.cat].n : null;
    b.pack.pkgs.forEach(function (pk) {
      if (want && want.indexOf(pk.id) < 0) return;
      var l = PR.label(b, pk);
      if (!l || !l.pkg || !l.qr || !l.cl || !l.ord || l.ord === '—') { bad.push(pk.id); return; }
      out.push({
        pkg: l.pkg, n: l.n, of: final ? l.of : null, batch: l.batch, cl: l.cl, prop: l.prop && l.prop !== l.cl ? l.prop : null,
        ord: l.ord, qr: l.qr, cat: cat, svc: o.svcName ? o.svcName(b) : null, pri: b.pri && b.pri !== 'normal' && PR.PRI && PR.PRI[b.pri] ? PR.PRI[b.pri][0] : null,
        packAt: b.pack.at || null, packBy: b.pack.by && o.empName ? o.empName(b.pack.by) : null,
        qc: b.qc ? b.qc.res : null
      });
    });
    if (want) want.forEach(function (id) { if (!out.some(function (x) { return x.pkg === id; }) && bad.indexOf(id) < 0) bad.push(id); });
    return { ok: !bad.length && out.length > 0, code: bad.length ? 'invalid' : out.length ? null : 'empty', bad: bad, labels: out, final: final, total: b.pack.pkgs.length };
  };

  /* ---------- Label markup (§06.3, §06.4, §20). Same markup for preview and print. ---------- */
  function T(p, lang) { return Array.isArray(p) ? (lang === 'en' ? p[1] : p[0]) : (p == null ? '' : String(p)); }
  function day(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  M.QC = { pass: ['QC LULUS', 'QC PASS'], partial: ['QC SEBAGIAN', 'QC PARTIAL'], fail: ['QC GAGAL', 'QC FAIL'] };
  M.html = function (l, prof, o) {
    o = o || {}; var p = M.profile(prof), lang = o.lang === 'en' ? 'en' : 'id', q = M.qrSvg(l.qr);
    if (!q) return null;
    var sub = [l.svc || T(l.cat, lang), l.pri ? T(l.pri, lang).toUpperCase() : null].filter(Boolean).join(' · ');
    var meta = [day(l.packAt), l.qc && M.QC[l.qc] ? T(M.QC[l.qc], lang) : null].filter(Boolean).join(' · ');
    var seq = l.of ? '<b>' + l.n + '</b><i>/' + l.of + '</i>' : '<b>' + l.n + '</b>';
    return '<div class="pl pl-' + p.id + '" data-pkg="' + esc(l.pkg) + '" style="--w:' + p.w + 'mm;--h:' + p.h + 'mm;--qr:' + p.qr + 'mm">' +
      '<div class="pl-h"><div class="pl-br"><b>J\'FRESH LAUNDRY</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>' +
      '<div class="pl-seq"><small>' + (lang === 'en' ? 'PACKAGE' : 'PAKET') + '</small><span>' + seq + '</span>' + (l.of ? '' : '<small>' + (lang === 'en' ? 'total not final' : 'total belum final') + '</small>') + '</div></div>' +
      '<div class="pl-m"><div class="pl-t"><div class="pl-c">' + esc(l.cl) + '</div>' + (l.prop ? '<div class="pl-p">' + esc(l.prop) + '</div>' : '') +
      '<div class="pl-o"><span>' + (lang === 'en' ? 'Invoice' : 'Nota') + '</span> <b>' + esc(l.ord) + '</b></div>' +
      '<div class="pl-id">' + esc(l.pkg) + '</div>' +
      (meta ? '<div class="pl-x">' + esc(meta) + '</div>' : '') +
      (l.packBy && p.id !== 'sm' ? '<div class="pl-x pl-op">' + (lang === 'en' ? 'Packed by ' : 'Dikemas ') + esc(l.packBy) + '</div>' : '') +
      (p.id === 'lg' ? '<div class="pl-x">Batch ' + esc(l.batch) + '</div>' : '') +
      '</div><div class="pl-q">' + q + '</div></div>' +
      (o.test ? '<div class="pl-test">' + esc(o.test) + '</div>' : '') + '</div>';
  };

  /* ---------- Label CSS. Scoped to .pl so it never touches other screens or other print jobs. ---------- */
  M.CSS = [
    '.pl{box-sizing:border-box;position:relative;width:var(--w);height:var(--h);padding:2.2mm 2.6mm;background:#fff;color:#000;font-family:Arial,"Helvetica Neue",Helvetica,sans-serif;display:flex;flex-direction:column;overflow:hidden;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.pl *{box-sizing:border-box}',
    '.pl-h{display:flex;align-items:flex-start;justify-content:space-between;gap:2mm;padding-bottom:1.2mm;border-bottom:.35mm solid #000}',
    '.pl-br{min-width:0;display:flex;flex-direction:column;gap:.4mm}',
    '.pl-br b{font-size:9pt;letter-spacing:.02em;white-space:nowrap}',
    '.pl-br span{font-size:7pt;font-weight:700;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pl-seq{flex:none;display:flex;flex-direction:column;align-items:center;min-width:14mm;padding:.6mm 1.6mm;border:.45mm solid #000;border-radius:1.2mm}',
    '.pl-seq small{font-size:5.5pt;font-weight:700;letter-spacing:.06em}',
    '.pl-seq span{font-size:15pt;font-weight:700;line-height:1;white-space:nowrap}',
    '.pl-seq i{font-style:normal;font-size:11pt}',
    '.pl-m{flex:1;min-height:0;display:flex;align-items:center;gap:2mm;padding-top:1.4mm}',
    '.pl-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:.7mm}',
    '.pl-c{font-size:13pt;font-weight:700;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}',
    '.pl-p{font-size:7.5pt;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pl-o{font-size:8.5pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pl-o span{font-size:7pt}',
    '.pl-id{font-family:"Courier New",Courier,monospace;font-size:9pt;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pl-x{font-size:7pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pl-q{flex:none;width:var(--qr);height:var(--qr)}.pl-q svg{display:block;width:100%;height:100%}',
    '.pl-test{position:absolute;left:2.6mm;bottom:1mm;font-size:5.5pt;font-weight:700;letter-spacing:.08em;padding:0 1mm;border:.25mm solid #000}',
    '.pl-sm{padding:1.6mm 2mm}.pl-sm .pl-br b{font-size:7.5pt}.pl-sm .pl-br span{font-size:6pt}.pl-sm .pl-seq{min-width:11mm;padding:.4mm 1.2mm}.pl-sm .pl-seq span{font-size:12pt}.pl-sm .pl-seq i{font-size:9pt}',
    '.pl-sm .pl-c{font-size:10.5pt}.pl-sm .pl-o{font-size:7.5pt}.pl-sm .pl-id{font-size:7.5pt}.pl-sm .pl-x{font-size:6pt}.pl-sm .pl-p{font-size:6.5pt}.pl-sm .pl-test{left:2mm;bottom:.6mm;font-size:5pt}',
    '.pl-lg{padding:3mm 3.4mm}.pl-lg .pl-br b{font-size:11pt}.pl-lg .pl-br span{font-size:8.5pt}.pl-lg .pl-seq{min-width:19mm}.pl-lg .pl-seq span{font-size:20pt}.pl-lg .pl-seq i{font-size:14pt}.pl-lg .pl-seq small{font-size:6.5pt}',
    '.pl-lg .pl-c{font-size:16pt}.pl-lg .pl-p{font-size:9pt}.pl-lg .pl-o{font-size:10pt}.pl-lg .pl-o span{font-size:8pt}.pl-lg .pl-id{font-size:10.5pt}.pl-lg .pl-x{font-size:8.5pt}.pl-lg .pl-t{gap:1.1mm}.pl-lg .pl-test{left:3.4mm;bottom:1.4mm;font-size:6.5pt}'
  ].join('\n');
  // Print-only rules, injected only while a label print runs and removed afterwards (§10: no global print CSS).
  M.pageCss = function (prof) {
    var p = M.profile(prof);
    return '@page{size:' + p.w + 'mm ' + p.h + 'mm;margin:0}' +
      '@media print{html,body{margin:0!important;padding:0!important;background:#fff!important;width:auto!important;height:auto!important;min-height:0!important;overflow:visible!important}' +
      'body.lp9-printing>*:not(.lp9-pr){display:none!important}' +
      'body.lp9-printing>.lp9-pr{display:block!important;position:static!important}' +
      '.lp9-pr .pl{break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid;margin:0}' +
      '.lp9-pr .pl:last-child{break-after:auto;page-break-after:auto}}';
  };
  return M;
});
