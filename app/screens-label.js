/* JFRESH OS — Cetak Label Paket (NP-JFRESH-PROD-LABEL-001 v1.0), opened from Packing (PROD-PACK-002).
   Root cause of the old bug: the Packing "Cetak Label" button called window.print() on the whole app. Opening
   the print dialog changes the page width, the app's responsive listener (app.js onMode) re-renders the
   screen, and the print snapshot catches the skeleton "Memuat data… Mohon tunggu sebentar." before the
   160 ms render timer fills the view. The whole shell (A4 page, browser header/footer) was printed and the
   QR was a drawn illustration.
   This dialog prints a dedicated label root outside the app view: only the selected labels, one label per
   page, page size from the chosen sticker profile, real QR Codes, and only after the data is validated and
   rendered (readiness gate). Printing is read-only: no package, Package ID, sequence, QC, packing, storage
   or delivery status changes; nothing claims the label came out of the printer. */
(function () {
  var A = window.JFAPP, E = window.JFPROD, LB = window.JFLABEL, P = A && A.P8;
  if (!A || !E || !LB || !P) return;
  var T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic;
  var KEY = 'jfresh-label-profile', ST = null;

  function cssOnce() {
    if (document.getElementById('lp9-css')) return;
    var s = document.createElement('style'); s.id = 'lp9-css'; s.textContent = LB.CSS; document.head.appendChild(s);
  }
  function lang() { return A.S.lang === 'en' ? 'en' : 'id'; }
  function profGet() { try { var p = localStorage.getItem(KEY); return LB.PROFILES[p] ? p : LB.DEF; } catch (e) { return LB.DEF; } }
  function profSet(p) { try { localStorage.setItem(KEY, p); } catch (e) {} }
  // Beta / preview / local copies print a small TEST mark so a test label is never taken for a real one (§10).
  function testMark() { var s = window.JFSITE; return s && s.env === 'live' ? null : 'BETA · TEST'; }
  function svcName(b) { var r = E.rcv(b.rcvs && b.rcvs[0]), CM = window.JFCOMM; return r && r.svc && CM && CM.svcName ? CM.svcName(r.svc) : null; }
  function load(id) {
    var b = E.batch(id);
    if (!b) return { ok: false, code: 'notfound' };
    return LB.data(E, b, null, { svcName: svcName, empName: P.empFull });
  }

  /* ---------- Rendering ---------- */
  function chipSt() {
    var s = ST.st;
    if (s === 'loading') return '<span class="lp9-st lp9-st-load" role="status"><i class="lp9-spin" aria-hidden="true"></i>' + t(L('Memuat data label', 'Loading label data')) + '</span>';
    if (s === 'error') return '<span class="lp9-st lp9-st-err" role="status">' + ic('alert') + t(L('Gagal memuat label', 'Failed to load labels')) + '</span>';
    if (s === 'printing') return '<span class="lp9-st lp9-st-load" role="status"><i class="lp9-spin" aria-hidden="true"></i>' + t(L('Menyiapkan cetak', 'Preparing print')) + '</span>';
    if (s === 'opened') return '<span class="lp9-st lp9-st-ok" role="status">' + ic('print') + t(L('Dialog cetak telah dibuka', 'Print dialog opened')) + '</span>';
    return '<span class="lp9-st lp9-st-ok" role="status">' + ic('checkc') + t(L('Label siap dicetak', 'Labels ready to print')) + '</span>';
  }
  function selected() { return ST.d && ST.d.labels ? ST.d.labels.filter(function (l) { return ST.sel[l.pkg]; }) : []; }
  function seqTxt(l) { return l.of ? l.n + '/' + l.of : String(l.n); }
  function body() {
    if (ST.st === 'loading' && !ST.d) return '<div class="lp9-ld" aria-busy="true"><div class="lp9-sk"></div><div class="lp9-sk"></div><div class="lp9-sk lp9-sk-s"></div><p>' + t(L('Memuat data label… Tombol cetak aktif setelah label siap.', 'Loading label data… The print button turns on once the labels are ready.')) + '</p></div>';
    if (ST.st === 'error') {
      var msg = ST.err === 'notfound' ? L('Batch tidak ditemukan.', 'Batch not found.') : ST.err === 'nopkg' ? L('Belum ada paket pada batch ini. Label tersedia setelah Pengemasan Selesai.', 'This batch has no packages yet. Labels are available after Packing Completed.') : ST.err === 'qr' ? L('QR Code tidak dapat dibuat untuk paket ini. Label tidak dicetak.', 'The QR code could not be made for this package. No label is printed.') : L('Data paket tidak lengkap (ID Paket, pelanggan atau nota). Label tidak dicetak.', 'Package data is incomplete (Package ID, customer or invoice). No label is printed.');
      return '<div class="lp9-err" role="alert">' + ic('alert') + '<p>' + t(msg) + '</p>' + A.btn('outline', L('Coba Lagi', 'Try Again'), 'refresh', { cls: 'lp9-b2', act: 'lp9-retry' }) + '</div>';
    }
    var d = ST.d, n = selected().length, first = d.labels[0], pf = LB.profile(ST.prof);
    var head = '<div class="lp9-cu"><div><b class="lp9-cn">' + esc(first.cl) + '</b>' + (first.prop ? '<span>' + esc(first.prop) + '</span>' : '') + '<span class="mono6">' + t(L('Nota', 'Invoice')) + ' ' + esc(first.ord) + '</span></div>' +
      '<div class="lp9-ct"><b class="num">' + d.total + '</b><span>' + t(L('Paket', 'Packages')) + '</span></div></div>' +
      (d.final ? '' : '<p class="lp9-nt">' + ic('help') + t(L('Pengemasan masih berlangsung: total paket belum final, jadi label hanya mencetak nomor paket tanpa "/total".', 'Packing is still in progress: the package total is not final, so labels print the package number without "/total".')) + '</p>');
    var size = '<label class="lp9-f"><span>' + t(L('Ukuran Stiker', 'Label Size')) + '</span><select name="lp9-prof" data-lp9="prof">' + Object.keys(LB.PROFILES).map(function (k) { return '<option value="' + k + '"' + (k === ST.prof ? ' selected' : '') + '>' + esc(T(LB.PROFILES[k].n)) + '</option>'; }).join('') + '</select></label>';
    var pick = '<div class="lp9-ph"><span>' + t(L('Pilih Label', 'Select Labels')) + ' <b class="num">' + n + '/' + d.labels.length + '</b></span><div class="lp9-ga">' +
      A.btn('ghost', L('Pilih Semua', 'Select All'), 'checkc', { cls: 'lp9-b3', act: 'lp9-all' }) + A.btn('ghost', L('Batalkan Pilihan', 'Clear Selection'), 'x', { cls: 'lp9-b3', act: 'lp9-none' }) + '</div></div>' +
      '<div class="lp9-pk" role="group" aria-label="' + t(L('Pilih Label', 'Select Labels')) + '">' + d.labels.map(function (l) {
        var on = !!ST.sel[l.pkg];
        return '<label class="lp9-pc' + (on ? ' on' : '') + '"><input type="checkbox" data-lp9="pkg" value="' + esc(l.pkg) + '"' + (on ? ' checked' : '') + '><span class="lp9-pb" aria-hidden="true">' + ic('check') + '</span><span class="lp9-pt"><b>' + t(L('Paket', 'Package')) + ' ' + esc(seqTxt(l)) + '</b><small class="mono6">' + esc(l.pkg) + '</small></span></label>';
      }).join('') + '</div>';
    var prev = '<div class="lp9-pv"><div class="lp9-pvh"><span>' + t(L('Pratinjau Label', 'Label Preview')) + '</span><small>' + esc(pf.w + ' × ' + pf.h + ' mm') + ' · ' + n + ' ' + t(L('label', 'labels')) + '</small></div>' +
      (n ? '<div class="lp9-pvl">' + selected().map(function (l) { return '<div class="lp9-pvw" data-w="' + pf.w + '" data-h="' + pf.h + '">' + LB.html(l, ST.prof, { lang: lang(), test: testMark() }) + '</div>'; }).join('') + '</div>' :
        '<p class="lp9-empty">' + ic('tag') + t(L('Belum ada label dipilih.', 'No label selected.')) + '</p>') +
      '<p class="lp9-hint">' + ic('help') + t(L('Saat dialog cetak terbuka: pilih printer label, ukuran kertas ' + pf.w + ' × ' + pf.h + ' mm, skala 100% (Actual Size), margin None, header & footer Off.', 'In the print dialog: choose the label printer, paper ' + pf.w + ' × ' + pf.h + ' mm, scale 100% (Actual Size), margins None, headers & footers Off.')) + '</p></div>';
    return '<div class="lp9-sp"><div class="lp9-l">' + head + size + pick + '</div><div class="lp9-r">' + prev + '</div></div>';
  }
  function foot() {
    var n = selected().length, ready = ST.st === 'ready' || ST.st === 'opened';
    var msg = ST.st === 'opened' ? '<p class="lp9-msg" role="status">' + t(L('Dialog cetak telah dibuka. Periksa hasil cetak sebelum melanjutkan.', 'The print dialog has been opened. Check the printed labels before you continue.')) + '</p>' : '';
    return msg + '<div class="lp9-fa">' + A.btn('outline', L('Tutup', 'Close'), 'x', { cls: 'lp9-b2', act: 'lp9-close' }) +
      '<button type="button" class="btn btn-blue lp9-b1" data-act="lp9-print"' + (ready && n ? '' : ' disabled') + ' aria-disabled="' + (ready && n ? 'false' : 'true') + '">' + ic('print') + '<span>' + (n ? t(L('Cetak ' + n + ' Label', 'Print ' + n + ' Label' + (n > 1 ? 's' : ''))) : t(L('Cetak Label', 'Print Labels'))) + '</span></button></div>';
  }
  function paint() {
    if (!ST) return;
    var el = ST.el, b = el.querySelector('.lp9-b'), y = b ? b.scrollTop : 0;
    el.querySelector('#lp9-t').textContent = T(L('Cetak Label Paket', 'Print Package Labels'));
    el.querySelector('.lp9-x').setAttribute('aria-label', T(L('Tutup', 'Close')));
    el.querySelector('.lp9-hs').innerHTML = chipSt();
    b.innerHTML = body();
    el.querySelector('.lp9-f0').innerHTML = foot();
    b.scrollTop = y;
    fit();
  }
  // The preview keeps the real mm proportions; on narrow screens it is scaled down visually only.
  function fit() {
    if (!ST) return;
    ST.el.querySelectorAll('.lp9-pvw').forEach(function (w) {
      var pl = w.firstElementChild; if (!pl) return;
      var mm = 96 / 25.4, lw = +w.getAttribute('data-w') * mm, lh = +w.getAttribute('data-h') * mm, cs = getComputedStyle(w.parentNode), avail = w.parentNode.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
      var s = Math.min(1.35, avail / lw); if (!(s > 0)) s = 1;
      w.style.width = Math.round(lw * s) + 'px'; w.style.height = Math.round(lh * s) + 'px';
      pl.style.transform = 'scale(' + s + ')';
    });
  }

  /* ---------- Data readiness (§11) ---------- */
  function validate(d) {
    if (!d.ok) return d.code === 'invalid' ? 'invalid' : d.code || 'invalid';
    for (var i = 0; i < d.labels.length; i++) if (!LB.qrSvg(d.labels[i].qr)) return 'qr';
    return null;
  }
  function run() {
    var id = ST.id, tok = ST.tok = (ST.tok || 0) + 1;
    ST.st = 'loading'; ST.d = null; paint();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fonts.then(function () {
      if (!ST || ST.tok !== tok || ST.id !== id) return;
      var d = load(id), err = d.ok === false && d.code === 'notfound' ? 'notfound' : validate(d);
      if (err) { ST.st = 'error'; ST.err = err; ST.d = null; paint(); return; }
      ST.d = d; ST.err = null; ST.sel = {}; d.labels.forEach(function (l) { ST.sel[l.pkg] = true; });
      ST.st = 'ready'; paint();
    });
  }

  /* ---------- Print (§10, §11, §16, §24) ---------- */
  function cleanup() {
    document.body.classList.remove('lp9-printing');
    var r = document.querySelector('.lp9-pr'); if (r) r.remove();
    var s = document.getElementById('lp9-page'); if (s) s.remove();
  }
  function doPrint() {
    if (!ST || ST.busy || (ST.st !== 'ready' && ST.st !== 'opened')) return;   // one print job at a time (double tap)
    var ids = selected().map(function (l) { return l.pkg; }); if (!ids.length) return;
    // Re-read the record right before printing: never print stale or removed packages (§24 context integrity).
    var b = E.batch(ST.id), d = b ? LB.data(E, b, ids, { svcName: svcName, empName: P.empFull }) : { ok: false, code: 'notfound' };
    var err = validate(d);
    if (err || d.labels.length !== ids.length) { ST.st = 'error'; ST.err = err || 'invalid'; paint(); return; }
    ST.busy = true; ST.st = 'printing'; paint();
    cleanup();
    var lg = lang(), mark = testMark(), html = d.labels.map(function (l) { return LB.html(l, ST.prof, { lang: lg, test: mark }); });
    if (html.some(function (h) { return !h; })) { ST.busy = false; ST.st = 'error'; ST.err = 'qr'; paint(); return; }
    var root = document.createElement('div'); root.className = 'lp9-pr'; root.setAttribute('aria-hidden', 'true'); root.innerHTML = html.join('');
    var page = document.createElement('style'); page.id = 'lp9-page'; page.textContent = LB.pageCss(ST.prof);
    document.head.appendChild(page); document.body.appendChild(root); document.body.classList.add('lp9-printing');
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fonts.then(function () {
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        var n = root.querySelectorAll('.pl').length, q = root.querySelectorAll('.pl-q svg').length;
        if (!ST || n !== ids.length || q !== ids.length) { cleanup(); if (ST) { ST.busy = false; ST.st = 'error'; ST.err = 'qr'; paint(); } return; }
        var done = false;
        function fin() { if (done) return; done = true; window.removeEventListener('afterprint', fin); cleanup(); if (ST) { ST.busy = false; ST.st = 'opened'; paint(); } }
        window.addEventListener('afterprint', fin);
        try { window.print(); } catch (e) { fin(); return; }
        // Browsers that return from print() without an afterprint event: release the button, keep no status change.
        setTimeout(function () { if (ST && ST.busy && !done) { ST.busy = false; ST.st = 'opened'; paint(); } }, 2500);
      }); });
    });
  }

  /* ---------- Dialog ---------- */
  function close() {
    if (!ST) return;
    var s = ST; ST = null;
    cleanup(); s.el.remove();
    document.removeEventListener('keydown', s.key, true); window.removeEventListener('resize', fit);
    document.documentElement.classList.remove('lp9-lock');
    if (s.prev && s.prev.focus) s.prev.focus();
  }
  function open(id) {
    if (ST) close();
    cssOnce();
    var el = document.createElement('div'); el.className = 'lp9';
    el.innerHTML = '<div class="lp9-bg"></div><div class="lp9-p" role="dialog" aria-modal="true" aria-labelledby="lp9-t"><div class="lp9-h"><div><h2 id="lp9-t">' + t(L('Cetak Label Paket', 'Print Package Labels')) + '</h2><div class="lp9-hs"></div></div>' +
      '<button type="button" class="lp9-x" data-act="lp9-close" aria-label="' + t(L('Tutup', 'Close')) + '">' + ic('x') + '</button></div><div class="lp9-b"></div><div class="lp9-f0"></div></div>';
    document.body.appendChild(el); document.documentElement.classList.add('lp9-lock');
    ST = { id: id, el: el, prof: profGet(), sel: {}, st: 'loading', prev: document.activeElement, busy: false };
    ST.key = function (e) {
      if (!ST) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { var f = el.querySelectorAll('button:not([disabled]),input,select'); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener('keydown', ST.key, true); window.addEventListener('resize', fit);
    el.addEventListener('click', function (e) {
      if (e.target.classList.contains('lp9-bg')) { close(); return; }
      var b = e.target.closest('[data-act]'); if (!b || !el.contains(b)) return;
      e.stopPropagation();
      var a = b.getAttribute('data-act');
      if (a === 'lp9-close') close();
      else if (a === 'lp9-retry') run();
      else if (a === 'lp9-print') doPrint();
      else if (a === 'lp9-all' && ST.d) { if (ST.st === 'opened') ST.st = 'ready'; ST.d.labels.forEach(function (l) { ST.sel[l.pkg] = true; }); paint(); }
      else if (a === 'lp9-none' && ST.d) { if (ST.st === 'opened') ST.st = 'ready'; ST.sel = {}; paint(); }
    });
    el.addEventListener('change', function (e) {
      e.stopPropagation();
      var k = e.target.getAttribute('data-lp9'); if (!k || !ST) return;
      if (ST.st === 'opened' && !ST.busy) ST.st = 'ready';
      if (k === 'prof') { ST.prof = LB.PROFILES[e.target.value] ? e.target.value : LB.DEF; profSet(ST.prof); paint(); }
      if (k === 'pkg') { ST.sel[e.target.value] = e.target.checked; paint(); var f = el.querySelector('input[data-lp9="pkg"][value="' + e.target.value.replace(/"/g, '') + '"]'); if (f) f.focus(); }
    });
    paint();
    var x = el.querySelector('.lp9-x'); if (x) x.focus();
    run();
  }
  // Leaving the batch (another order / batch / screen) closes the dialog: no stale labels (§24).
  window.addEventListener('hashchange', function () { if (ST) close(); });
  // Language switch re-draws the dialog labels; customer name, Package ID, invoice and QR payload stay as they are.
  new MutationObserver(function () { if (ST) paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  window.JFLABELUI = { open: open, close: close, state: function () { return ST ? { id: ST.id, st: ST.st, prof: ST.prof, sel: Object.keys(ST.sel).filter(function (k) { return ST.sel[k]; }), busy: ST.busy } : null; } };
})();
