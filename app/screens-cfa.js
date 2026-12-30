/* JFRESH OS — Pickup & Delivery approval screens (JF-FIX-CUST-006 · NP Customer Fulfillment & Approval v1.1).
   CFA-001  Persetujuan Pickup & Delivery: list (Kasir, Admin = Ops Manager / Owner, Supervisor) and detail per order
            (§16: customer, type & category, request, order, outlet, service, road distance, estimated / actual net,
            minimum, distance / minimum / overall eligibility, decision, fee, notes, history).
   CFA-002  Kebijakan Pickup & Delivery (§17): view for approvers, edit for the Owner only.
   A.CFA.customerCard(ord) is shown to the customer on CLP-004 (§15): read-only calculation, return method choice
   and confirmation of a proposed paid service.
   Every write goes through the engine (assets/js/jfos-cfa.js); buttons are hidden when the permission is missing.
   Provisional placement (CFA-D10 TBC). */
(function () {
  var A = window.JFAPP, H = A && A.P5, E = window.JFCFA, LG = window.JFLOG, CM = window.JFCOMM, POS = window.JFPOS;
  if (!A || !H || !E || !LG) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href, fmt = A.fmt;
  var card = H.card, kv = H.kv, note = H.note, dlg = H.dlg, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, tabs = H.tabs, tiles = H.tiles, tile = H.tile;
  A.addParents({ 'CFA-001': [], 'CFA-002': [] });

  function cx() { return A.ctx(); }
  function rp(v) { return v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + fmt.rp(Math.abs(Math.round(v))); }
  function km(v) { return v == null ? null : fmt.num(v, 1) + ' km'; }
  function dtt(ms) { return ms ? fmt.date(ms) + ' ' + fmt.time(ms) : '—'; }
  function mono(s) { return '<span class="mono6">' + esc(s) + '</span>'; }
  function chip(pair, icon) { return pair ? A.chip(pair[1], pair[0], icon) : ''; }
  function stChip(s) { return chip(E.ST[s.st], s.st === 'pending' ? 'clock' : s.st === 'rejected' ? 'xc' : 'checkc') + (s.st === 'paid' && s.confirm ? ' ' + chip(E.CONFIRM[s.confirm]) : ''); }
  function eligChip(e) { return e ? chip(E.ELIG[e.st], e.st === 'eligible' ? 'checkc' : e.st === 'review' ? 'alert' : null) : ''; }
  function yn(v) { return v === true ? A.chip('ok', L('Memenuhi', 'Met'), 'checkc') : v === false ? A.chip('crit', L('Tidak memenuhi', 'Not met'), 'xc') : A.chip('mute', L('Belum tersedia', 'Not available'), 'minus'); }
  function reasons(e) { return e && e.reasons.length ? '<ul class="cfa-rs">' + e.reasons.map(function (r) { return '<li>' + ic('alert') + '<span>' + t(E.REASON[r]) + '</span></li>'; }).join('') + '</ul>' : ''; }
  function emsg(r) { if (!r) return E.MSG.perm; if (r.errors) { var k = Object.keys(r.errors)[0]; if (k) return r.errors[k]; } return r.msg || E.MSG.perm; }
  function after(m, tone) { A.rerender(); setTimeout(function () { A.toast(m, tone || 'ok'); }, 280); }
  function clientName(cl) { var c = CM && CM.client && CM.client(cl); return c ? c.n : cl; }
  function outletName(ord) { var r = LG.recordOf && LG.recordOf(ord), p = r && r.plant; return p && POS && POS.outletName ? t(POS.outletName(p)) : esc(p || '—'); }
  function ordSt(v) { return v.orderSt && LG.ST && LG.ST[v.orderSt] ? t(LG.ST[v.orderSt][0]) : esc(v.orderSt || '—'); }
  function retSvc(v) { return v.svc.filter(function (s) { return s.k !== 'pickup'; })[0] || null; }
  function amountRows(v, cust) {
    var e = v.est, a = v.act, disc = function (x) { return x && x.discount ? (x.discount < 0 ? '+' + rp(-x.discount) : '−' + rp(x.discount)) : rp(0); };
    return kv([
      [L('Estimasi Nilai Laundry (harga standar)', 'Estimated Laundry Amount (standard price)'), rp(e.gross)],
      [L('Diskon / Harga Khusus', 'Discount / Special Price'), disc(e) + ' <small class="sub5">' + t(v.cat.n) + '</small>'],
      [L('Estimasi nilai laundry net', 'Estimated Net Laundry Amount'), '<b>' + rp(e.net) + '</b>'],
      a ? [L('Nilai laundry net aktual', 'Actual Net Laundry Amount'), '<b>' + rp(a.net) + '</b> <small class="sub5">' + (a.kg != null ? esc(fmt.num(a.kg, 1) + ' kg · ') : '') + t(a.src === 'weigh' ? L('dari timbangan Production', 'from Production scale') : L('dicatat manual', 'recorded manually')) + (cust ? '' : ' · ' + esc(a.name || '') + ' · ' + dtt(a.at)) + '</small>'] : [L('Nilai laundry net aktual', 'Actual Net Laundry Amount'), '<span class="sub5">' + t(L('Menunggu verifikasi berat & jumlah aktual', 'Waiting for actual weight & quantity')) + '</span>'],
      [L('Minimum Transaksi (per order)', 'Minimum Transaction (per order)'), '<b>' + rp(v.min) + '</b> <small class="sub5">' + t(L('setelah diskon / Harga Khusus · biaya Antar-Jemput tidak dihitung', 'after discount / Special Price · Pickup & Delivery fees not counted')) + '</small>']
    ]);
  }
  function billRows(v) {
    var b = v.billing;
    return kv([[L('Subtotal laundry', 'Laundry Subtotal'), rp(b.subtotal)], [L('Diskon Laundry', 'Laundry Discount'), b.discount ? '−' + rp(b.discount) : rp(0)], [L('Nilai laundry net', 'Net Laundry Charge'), rp(b.net)],
      [L('Biaya Penjemputan', 'Pickup Fee'), rp(b.pickupFee)], [L('Biaya Pengantaran', 'Delivery Fee'), rp(b.deliveryFee)], [L('Total Transaksi', 'Total Transaction Amount'), '<b>' + rp(b.total) + '</b>']]) +
      note(t(L('Rincian ini ' + (b.basis === 'act' ? 'memakai nilai aktual' : 'memakai estimasi') + '. Biaya transport hanya masuk setelah disetujui dan dikonfirmasi pelanggan. Tidak ada nota / invoice yang dibuat di sini.', 'This breakdown uses the ' + (b.basis === 'act' ? 'actual amount' : 'estimate') + '. Transport fees only count once approved and confirmed by the customer. No receipt / invoice is created here.')), 'info');
  }

  /* ================= CFA-001 Persetujuan Pickup & Delivery ================= */
  function listView(ctx) {
    var q = A.S.q || {}, only = q.tab || 'pending', all = E.list(cx(), {}), c = { pending: 0, review: 0 };
    all.forEach(function (v) { if (v.pending > 0) c.pending++; if (v.review && v.review.st === 'required') c.review++; });
    var rows = all.filter(function (v) { return only === 'all' ? true : only === 'review' ? v.review && v.review.st === 'required' : v.pending > 0; });
    var pol = E.policy();
    return A.pageHead(null, t(ctx.s.pur)) +
      tiles([tile({ k: L('Menunggu keputusan', 'Waiting for decision'), v: esc(c.pending), tone: c.pending ? 'warn' : 'ok' }), tile({ k: L('Perlu Ditinjau', 'Review Required'), v: esc(c.review), tone: c.review ? 'crit' : 'ok' }),
        tile({ k: L('Minimum transaksi', 'Minimum transaction'), v: esc(rp(pol.minNet)), s: t(L('per order · nilai laundry net', 'per order · Net Laundry Amount')) }), tile({ k: L('Jarak gratis maks.', 'Free distance max.'), v: esc(km(pol.maxPickupKm)), s: t(L('Pickup · Delivery ' + km(pol.maxDeliveryKm), 'Pickup · Delivery ' + km(pol.maxDeliveryKm))) })], 'tls5-4') +
      tabs([['pending', L('Menunggu', 'Waiting'), 'clock', c.pending], ['review', L('Perlu Ditinjau', 'Review Required'), 'alert', c.review], ['all', L('Semua', 'All'), 'list', all.length]], only, 'tab', { def: 'pending' }) +
      A.list(rows, [
        { h: L('Pesanan', 'Order'), v: function (v) { return '<b>' + mono(v.ord) + '</b><small class="sub5">' + esc(v.req || '') + '</small>'; } },
        { h: L('Pelanggan', 'Customer'), v: function (v) { return '<b>' + esc(clientName(v.cl)) + '</b><small class="sub5">' + t(v.cat.n) + '</small>'; } },
        { h: L('Estimasi Net', 'Estimated Net'), cls: 'r num', v: function (v) { return rp(v.est.net); } },
        { h: L('Aktual Net', 'Actual Net'), cls: 'r num', v: function (v) { return v.act ? rp(v.act.net) : '—'; } },
        { h: L('Penjemputan', 'Pickup'), v: function (v) { var s = v.svc[0]; return stChip(s) + '<small class="sub5">' + (s.dist == null ? t(L('Jarak belum diverifikasi', 'Distance not verified')) : esc(km(s.dist))) + ' · ' + t(E.ELIG[s.cur.st][0]) + '</small>'; } },
        { h: L('Pengembalian', 'Return'), v: function (v) { var s = retSvc(v); return t(v.retLabel) + (s ? '<small class="sub5">' + t(E.ST[s.st][0]) + '</small>' : ''); } },
        { h: L('Tinjauan', 'Review'), v: function (v) { return v.review && v.review.st === 'required' ? A.chip('crit', L('Perlu Ditinjau', 'Review Required'), 'alert') : '—'; } }
      ], function (v) { return { t: esc(clientName(v.cl)), r: rp(v.est.net), s: mono(v.ord) + ' · ' + t(v.cat.n) + ' · ' + t(E.ST[v.svc[0].st][0]), chip: v.review && v.review.st === 'required' ? A.chip('crit', L('Perlu Ditinjau', 'Review')) : stChip(v.svc[0]) }; },
        function (v) { return href('CFA-001', v.ord); }, { empty: only === 'all' ? ctx.s.emp : L('Tidak ada yang menunggu.', 'Nothing is waiting.') }) +
      note(t(L('Data demo di Beta. Jarak jalan diisi petugas (penyedia rute belum ditetapkan, CFA-D07). Penempatan layar ini sementara (CFA-D10).', 'Demo data on Beta. Road distance is entered by staff (route provider not set yet, CFA-D07). Placement of this screen is provisional (CFA-D10).')), 'info');
  }
  function svcCard(v, s, decide) {
    var e = s.cur, isSelf = s.k === 'self', lock = s.started;
    var rows = [[L('Jenis layanan', 'Service type'), '<b>' + t(s.n) + '</b>']];
    if (!isSelf) {
      rows.push([L('Jarak jalan', 'Road Distance'), (s.dist == null ? A.chip('mute', L('Belum diverifikasi', 'Not verified'), 'minus') : '<b>' + esc(km(s.dist)) + '</b>') + ' <small class="sub5">' + t(L('maks. gratis ', 'free max. ')) + esc(km(e.max)) + '</small>']);
      rows.push([L('Syarat jarak', 'Distance Eligibility'), yn(e.distOk)]);
      rows.push([L('Syarat minimum', 'Minimum Eligibility'), yn(e.minOk) + ' <small class="sub5">' + t(v.act ? L('berdasarkan nilai aktual', 'on the actual amount') : L('berdasarkan estimasi', 'on the estimate')) + '</small>']);
      rows.push([L('Kelayakan gratis', 'Overall Eligibility'), eligChip(e) + reasons(e)]);
      if (s.act && s.est && s.est.st !== s.act.st) rows.push([L('Eligibility estimasi', 'Estimated eligibility'), eligChip(s.est)]);
    }
    rows.push([L('Keputusan', 'Approval Decision'), stChip(s) + (s.decAt ? '<small class="sub5">' + dtt(s.decAt) + '</small>' : '')]);
    if (s.fee) rows.push([L('Biaya disetujui', 'Approved Fee'), '<b>' + rp(s.fee) + '</b>']);
    if (s.note) rows.push([L('Catatan', 'Notes'), esc(s.note)]);
    if (lock) rows.push([L('Eksekusi', 'Execution'), A.chip('info', s.done ? L('Sudah selesai', 'Done') : L('Sedang berjalan', 'In progress'), 'truck')]);
    var btns = '';
    if (decide && !lock) {
      btns = '<div class="cp11-acts">' + (!isSelf ? A.btn('ghost', L('Verifikasi Jarak', 'Verify Distance'), 'pin', { act: 'cfaDist', val: v.ord + '|' + s.k, cls: 'btn-sm' }) : '') +
        A.btn(s.st === 'free' ? 'ghost' : 'primary', isSelf ? L('Setujui', 'Approve') : L('Setujui Gratis', 'Approve Free'), 'check', { act: 'cfaDec', val: v.ord + '|' + s.k + '|free', cls: 'btn-sm' }) +
        (!isSelf ? A.btn('ghost', L('Setujui Berbayar', 'Approve Paid'), 'coins', { act: 'cfaDec', val: v.ord + '|' + s.k + '|paid', cls: 'btn-sm' }) : '') +
        A.btn('ghost', L('Tolak', 'Reject'), 'xc', { act: 'cfaDec', val: v.ord + '|' + s.k + '|rejected', cls: 'btn-sm' }) + '</div>';
    } else if (decide && lock) btns = note(t(E.MSG.locked), 'lock');
    return card(s.n, kv(rows) + btns, { icon: s.k === 'pickup' ? 'truck' : s.k === 'delivery' ? 'truck' : 'user' });
  }
  function histList(h) {
    var EV = { 'CFA.CREATE': L('Permintaan dibuat (estimasi disimpan)', 'Request created (estimate stored)'), 'CFA.DISTANCE': L('Jarak diverifikasi', 'Distance verified'), 'CFA.DECISION': L('Keputusan', 'Decision'), 'CFA.RETURN': L('Metode pengembalian', 'Return method'),
      'CFA.CONFIRM': L('Konfirmasi pelanggan', 'Customer confirmation'), 'CFA.ACTUAL': L('Nilai aktual dicatat', 'Actual amount recorded'), 'CFA.REVIEW_REQUIRED': L('Perlu Ditinjau', 'Review Required'), 'CFA.REVIEW_RESOLVED': L('Tinjauan diputuskan', 'Review decided'), 'CFA.REVIEW_CLEARED': L('Tinjauan tidak diperlukan lagi', 'Review no longer needed') };
    function det(x) {
      var d = x.d || {};
      if (x.ev === 'CFA.DISTANCE') return t(E.SVC[d.svc]) + ': ' + (d.from == null ? '—' : km(d.from)) + ' → ' + km(d.to) + (d.note ? ' · ' + esc(d.note) : '');
      if (x.ev === 'CFA.DECISION') return t(E.SVC[d.svc]) + ': ' + t(E.ST[d.dec][0]) + (d.fee ? ' · ' + rp(d.fee) : '') + (d.note ? ' · ' + esc(d.note) : '');
      if (x.ev === 'CFA.RETURN') return t(E.RET[d.from]) + ' → ' + t(E.RET[d.to]);
      if (x.ev === 'CFA.CONFIRM') return t(E.SVC[d.svc]) + ': ' + t(E.CONFIRM[d.confirm][0]) + ' · ' + rp(d.fee);
      if (x.ev === 'CFA.ACTUAL') return rp(d.from) + ' → ' + rp(d.to);
      if (x.ev === 'CFA.REVIEW_REQUIRED') return t(L('Estimasi ', 'Estimate ')) + rp(d.est) + ' · ' + t(L('aktual ', 'actual ')) + rp(d.act);
      if (x.ev === 'CFA.REVIEW_RESOLVED') return t(E.REVIEW_OUT[d.outcome]) + (d.fee ? ' · ' + rp(d.fee) : '') + (d.kept && d.kept.length ? ' · ' + t(L('tidak diubah (sudah berjalan): ', 'unchanged (already running): ')) + d.kept.join(', ') : '') + (d.note ? ' · ' + esc(d.note) : '');
      if (x.ev === 'CFA.CREATE') return t(L('Estimasi Net ', 'Estimated Net ')) + rp(d.est);
      return '';
    }
    return '<ol class="cp11-tl">' + h.slice().reverse().map(function (x) { return '<li><span class="cp11-tl-d"></span><div><b>' + t(EV[x.ev] || L(x.ev, x.ev)) + '</b><small>' + dtt(x.at) + ' · ' + esc(x.name || 'System') + '</small><p>' + det(x) + '</p></div></li>'; }).join('') + '</ol>';
  }
  function detailView(ctx, ord) {
    var v = E.view(cx(), ord); if (!v) return A.pageHead(null, '') + A.stateCard('empty', E.MSG.notfound);
    var decide = can('cfa.decide'), rv = v.review;
    var head = card(L('Ringkasan', 'Summary'), kv([
      [L('Pelanggan', 'Customer'), '<b>' + esc(clientName(v.cl)) + '</b>'], [L('Tipe & kategori pelanggan', 'Customer Type & Category'), A.chip('info', v.cat.n)],
      [L('Permintaan', 'Request'), v.req ? '<a class="lnk5" href="' + href('CLP-004', v.req) + '">' + mono(v.req) + '</a>' : '—'], [L('Pesanan', 'Order'), mono(v.ord) + ' · ' + ordSt(v)],
      [L('Outlet layanan', 'Serving Outlet'), outletName(v.ord)], [L('Jadwal pickup', 'Pickup schedule'), esc(v.date || '—') + (v.win ? ' · ' + esc(v.win.join('–')) : '')],
      v.loc ? [L('Lokasi pickup', 'Pickup location'), '<b>' + esc(v.loc.name || '') + '</b><small class="sub5">' + esc([v.loc.addr, v.loc.city].filter(Boolean).join(', ')) + '</small>' + (v.loc.maps ? ' <a class="lnk5" href="' + esc(v.loc.maps) + '" target="_blank" rel="noopener noreferrer">Maps</a>' : '')] : null,
      [L('Metode pengembalian', 'Return method'), '<b>' + t(v.retLabel) + '</b>' + (decide ? ' <span class="cp11-acts cfa-ret">' + ['delivery', 'self', 'tbd'].filter(function (k) { return k !== v.ret; }).map(function (k) { return A.btn('ghost', E.RET[k], k === 'delivery' ? 'truck' : k === 'self' ? 'user' : 'clock', { act: 'cfaRet', val: v.ord + '|' + k, cls: 'btn-sm' }); }).join('') + '</span>' : '')]
    ]), { icon: 'clipboard' });
    var amt = card(L('Nilai Laundry & Minimum', 'Laundry Amount & Minimum'), amountRows(v) + ((decide || can('prod.t1')) ? '<div class="cp11-acts">' + A.btn('ghost', L('Catat Nilai Aktual', 'Record Actual'), 'scale', { act: 'cfaAct', val: v.ord, cls: 'btn-sm' }) + '</div>' : ''), { icon: 'coins' });
    var rvc = '';
    if (rv && rv.st === 'required') rvc = '<section class="card cfa-review">' + ic('alert') + '<div><b>' + t(L('Perlu Ditinjau', 'Review Required')) + '</b><span>' + t(E.REASON[rv.reasons[0]]) + ': ' + t(L('estimasi ', 'estimate ')) + rp(rv.est) + ' · ' + t(L('aktual ', 'actual ')) + rp(rv.act) + ' · ' + t(L('minimum ', 'minimum ')) + rp(v.min) + '. ' +
      t(L('Tidak ada biaya otomatis. Layanan yang sudah berjalan atau selesai tidak diubah.', 'No automatic fee. Services already running or done are not changed.')) + '</span>' +
      (decide ? '<div class="cp11-acts">' + A.btn('primary', E.REVIEW_OUT.keep_free, 'check', { act: 'cfaRev', val: v.ord + '|keep_free', cls: 'btn-sm' }) + A.btn('ghost', E.REVIEW_OUT.propose_paid, 'coins', { act: 'cfaRev', val: v.ord + '|propose_paid', cls: 'btn-sm' }) + A.btn('ghost', E.REVIEW_OUT.reject_pending, 'xc', { act: 'cfaRev', val: v.ord + '|reject_pending', cls: 'btn-sm' }) + '</div>' : '') + '</div></section>';
    else if (rv && rv.st === 'resolved') rvc = note(t(L('Tinjauan diputuskan: ', 'Review decided: ')) + t(E.REVIEW_OUT[rv.outcome]) + ' · ' + esc(rv.name || '') + ' · ' + dtt(rv.decAt) + (rv.note ? ' · ' + esc(rv.note) : ''), 'checkc', 'ok');
    return A.pageHead(L('Pickup & Delivery · ' + v.ord, 'Pickup & Delivery · ' + v.ord), esc(clientName(v.cl)) + ' · ' + t(v.cat.n)) + rvc +
      '<div class="cp11-two"><div class="cp11-col">' + head + amt + card(L('Rincian Tagihan', 'Billing Breakdown'), billRows(v), { icon: 'invoice' }) + '</div><div class="cp11-col">' +
      v.svc.map(function (s) { return svcCard(v, s, decide); }).join('') + (v.ret === 'tbd' ? note(t(L('Pelanggan belum memilih Pengantaran atau Ambil Sendiri. Barang mengikuti Storage & Staging sampai metode ditentukan.', 'The customer has not chosen Delivery or Self Collection yet. Items follow Storage & Staging until a method is chosen.')), 'info') : '') +
      card(L('Riwayat Persetujuan', 'Approval History'), histList(v.hist), { icon: 'history' }) + '</div></div>' +
      '<p>' + A.btn('ghost', L('Kembali', 'Back'), 'arrowl', { go: 'CFA-001' }) + '</p>';
  }
  function split(el) { return el.getAttribute('data-val').split('|'); }
  V['CFA-001'] = {
    title: function (rec) { return rec ? L('Pickup & Delivery ' + rec, 'Pickup & Delivery ' + rec) : L('Persetujuan Antar-Jemput', 'Pickup & Delivery Approval'); },
    render: function (ctx) { return ctx.rec ? detailView(ctx, ctx.rec) : listView(ctx); },
    act: {
      cfaDist: function (el) {
        var a = split(el), rec = E.record(a[0]), s = rec.svc[a[1]];
        dlg({ title: L('Verifikasi jarak · ' + T(E.SVC[a[1]]), 'Verify distance · ' + T(E.SVC[a[1]])), icon: 'pin', sub: mono(a[0]) + ' · ' + t(L('Jarak jalan (Road Distance), bukan garis lurus.', 'Road distance, not a straight line.')),
          body: fld(L('Jarak jalan (km)', 'Road distance (km)'), inp('km', s.dist == null ? '' : String(s.dist).replace('.', ','), { num: true, ph: L('mis. 0,8', 'e.g. 0.8') }), { req: true }) + fld(L('Sumber / catatan (opsional)', 'Source / note (optional)'), inp('note', '', { ph: L('mis. Google Maps rute motor', 'e.g. Google Maps motorbike route') }), { wide: true }),
          onOk: function (v) { var r = E.setDistance(cx(), a[0], a[1], v.km, v.note); if (!r.ok) return emsg(r); after(L('Jarak disimpan.', 'Distance saved.')); return true; } });
      },
      cfaDec: function (el) {
        var a = split(el), v = E.view(cx(), a[0]), s = v.svc.filter(function (x) { return x.k === a[1]; })[0], dec = a[2], review = s.cur && s.cur.st === 'review';
        var title = dec === 'free' ? (a[1] === 'self' ? L('Setujui Ambil Sendiri', 'Approve Self Collection') : L('Setujui gratis', 'Approve free')) : dec === 'paid' ? L('Setujui berbayar', 'Approve paid') : L('Tolak layanan', 'Reject service');
        dlg({ title: title, icon: dec === 'rejected' ? 'xc' : dec === 'paid' ? 'coins' : 'check', ok: L('Simpan keputusan', 'Save decision'),
          sub: mono(a[0]) + ' · ' + t(s.n) + (s.cur ? ' · ' + t(E.ELIG[s.cur.st][0]) : '') + (review ? '<br>' + reasons(s.cur) : ''),
          body: (dec === 'paid' ? fld(L('Biaya layanan (Rp)', 'Service fee (Rp)'), inp('fee', s.fee || '', { num: true }), { req: true, hint: t(L('Metode biaya belum ditetapkan (CFA-D05): isi nominal yang disepakati. Pelanggan harus mengonfirmasi.', 'Fee method not set yet (CFA-D05): enter the agreed amount. The customer must confirm.')) }) : '') +
            fld(dec === 'rejected' || dec === 'paid' || review ? L('Catatan / alasan', 'Note / reason') : L('Catatan (opsional)', 'Note (optional)'), area('note', ''), { wide: true, req: dec === 'rejected' || dec === 'paid' || review }),
          onOk: function (x) { var r = E.decide(cx(), a[0], a[1], { dec: dec, fee: x.fee, note: x.note }); if (!r.ok) return emsg(r); after(L('Keputusan disimpan.', 'Decision saved.')); return true; } });
      },
      cfaRet: function (el) { var a = split(el), r = E.setReturn(cx(), a[0], a[1]); if (!r.ok) return A.toast(emsg(r), 'crit'); after(L('Metode pengembalian diubah.', 'Return method changed.')); },
      cfaAct: function (el) {
        var ord = el.getAttribute('data-val'), v = E.view(cx(), ord), body = '';
        (v.menus || []).forEach(function (m) {
          if (m.menu === 'kiloan') body += fld(L('Berat aktual Signature Kiloan (kg)', 'Actual Signature Kiloan weight (kg)'), inp('kg', v.act && v.act.kg != null ? v.act.kg : '', { num: true, ph: L('estimasi ' + m.kg + ' kg', 'estimate ' + m.kg + ' kg') }));
          else (m.lines || []).forEach(function (l) {
            // One field per item and service type (item@speed); name in one language from the item master.
            var lk = l.item + '@' + m.speed, nm = window.JFCPR && JFCPR.itemLabel ? JFCPR.itemLabel(l.item, l.n) : [String(l.n), String(l.n)], sv = window.JFCPR && JFCPR.SPEED_VIEW[m.speed] ? JFCPR.SPEED_VIEW[m.speed].n : [m.speed, m.speed];
            var cur = v.act && v.act.lines ? (v.act.lines[lk] != null ? v.act.lines[lk] : v.act.lines[l.item]) : null;
            body += fld(L(nm[0] + ' · ' + sv[0] + ' (pcs)', nm[1] + ' · ' + sv[1] + ' (pcs)'), inp('q_' + lk, cur != null ? cur : '', { num: true, ph: L('estimasi ' + l.qty, 'estimate ' + l.qty) }));
          });
        });
        dlg({ title: L('Catat nilai aktual', 'Record actual amount'), icon: 'scale', sub: mono(ord) + ' · ' + t(L('Kosongkan untuk memakai jumlah estimasi. Harga dihitung ulang oleh mesin harga Kasir.', 'Leave empty to keep the estimated quantity. Prices are recalculated by the Cashier pricing engine.')), body: body,
          onOk: function (x) { var lines = {}; Object.keys(x).forEach(function (k) { if (/^q_/.test(k)) lines[k.slice(2)] = x[k]; }); var r = E.recordActual(cx(), ord, { kg: x.kg, lines: lines }); if (!r.ok) return emsg(r); after(r.record.review && r.record.review.st === 'required' ? L('Nilai aktual di bawah minimum: Perlu Ditinjau.', 'Actual below the minimum: Review Required.') : L('Nilai aktual disimpan.', 'Actual amount saved.'), r.record.review && r.record.review.st === 'required' ? 'warn' : 'ok'); return true; } });
      },
      cfaRev: function (el) {
        var a = split(el), out = a[1];
        dlg({ title: E.REVIEW_OUT[out], icon: out === 'keep_free' ? 'check' : out === 'propose_paid' ? 'coins' : 'xc', ok: L('Simpan hasil review', 'Save review'),
          sub: mono(a[0]) + ' · ' + t(L('Layanan yang sudah berjalan / selesai tidak diubah dan tidak dibatalkan.', 'Services already running / done are not changed or cancelled.')),
          body: (out === 'propose_paid' ? fld(L('Biaya yang diusulkan (Rp)', 'Proposed fee (Rp)'), inp('fee', '', { num: true }), { req: true, hint: t(L('Pelanggan harus mengonfirmasi sebelum biaya berlaku.', 'The customer must confirm before the fee applies.')) }) : '') + fld(L('Catatan / alasan', 'Note / reason'), area('note', ''), { wide: true, req: true }),
          onOk: function (x) { var r = E.resolveReview(cx(), a[0], { outcome: out, fee: x.fee, note: x.note }); if (!r.ok) return emsg(r); after(L('Hasil review disimpan.', 'Review saved.')); return true; } });
      }
    }
  };

  /* ================= CFA-002 Kebijakan Pickup & Delivery ================= */
  V['CFA-002'] = {
    render: function (ctx) {
      var p = E.policy(), edit = can('cfa.policy.edit'), lg = E.policyLog();
      var M2 = { road: L('Jarak melalui jalan', 'Road Distance'), net: L('Nilai laundry net', 'Net Laundry Amount'), order: L('Per pesanan', 'Per Order'), all: L('Semua tipe pelanggan', 'All customer types'), review: L('Perlu Ditinjau', 'Manual Review') };
      var rows = [[L('Metode Pengukuran Jarak', 'Distance Method'), t(M2[p.method])], [L('Jarak maksimum Penjemputan gratis', 'Free Pickup Maximum Distance'), '<b>' + esc(km(p.maxPickupKm)) + '</b>'], [L('Jarak maksimum Pengantaran gratis', 'Free Delivery Maximum Distance'), '<b>' + esc(km(p.maxDeliveryKm)) + '</b>'],
        [L('Minimum Transaksi', 'Minimum Transaction'), '<b>' + rp(p.minNet) + '</b>'], [L('Dasar perhitungan', 'Calculation Basis'), t(M2[p.basis])], [L('Cakupan minimum', 'Minimum Scope'), t(M2[p.scope])], [L('Berlaku untuk tipe pelanggan', 'Applicable Customer Types'), t(M2[p.types])],
        [L('Wajib persetujuan', 'Approval Required'), t(p.approval ? L('Ya · Kasir, Admin (Ops Manager / Owner), Supervisor', 'Yes · Cashier, Admin (Ops Manager / Owner), Supervisor') : L('Tidak', 'No'))],
        [L('Di atas jarak maksimum', 'Above Distance'), t(M2[p.aboveDistance])], [L('Di bawah minimum', 'Below Minimum'), t(M2[p.belowMin])], [L('Aktual di bawah minimum', 'Actual Below Minimum'), t(M2[p.actualBelow])]];
      return A.pageHead(null, t(ctx.s.pur)) + card(L('Kebijakan Berlaku', 'Current Policy'), kv(rows) + (edit ? '<div class="cp11-acts">' + A.btn('primary', L('Ubah Nilai', 'Edit Values'), 'edit', { act: 'polEdit', cls: 'btn-sm' }) + '</div>' : note(t(L('Hanya Owner yang dapat mengubah kebijakan.', 'Only the Owner can change the policy.')), 'lock')), { icon: 'settings' }) +
        note(t(L('Masih TBC dan belum diputuskan sistem: metode biaya berbayar (CFA-D05), penyedia rute (D07), perubahan metode setelah eksekusi (D08), biaya beberapa perjalanan / partial delivery (D09), penempatan Approval Workspace (D10), detail konfirmasi pelanggan (D11), biaya layanan transport yang sudah selesai.', 'Still TBC and not decided by the system: paid fee method (CFA-D05), route provider (D07), method change after execution (D08), multi-trip / partial delivery fees (D09), Approval Workspace placement (D10), customer confirmation detail (D11), fees for transport already done.')), 'info', 'warn') +
        card(L('Riwayat Perubahan', 'Change History'), lg.length ? A.list(lg, [{ h: L('Waktu', 'Time'), v: function (x) { return dtt(x.at); } }, { h: L('Oleh', 'By'), v: function (x) { return esc(x.name); } },
          { h: L('Perubahan', 'Change'), v: function (x) { return Object.keys(x.to).map(function (k) { return esc(k + ': ' + x.from[k] + ' → ' + x.to[k]); }).join('<br>'); } }, { h: L('Alasan', 'Reason'), v: function (x) { return esc(x.reason); } }],
          function (x) { return { t: dtt(x.at), s: esc(x.reason) }; }, null, { dense: true }) : A.empty(L('Belum ada perubahan. Nilai awal sesuai NP v1.1 §17.', 'No changes yet. Initial values as in NP v1.1 §17.')), { icon: 'history' });
    },
    act: {
      polEdit: function () {
        var p = E.policy();
        dlg({ title: L('Ubah kebijakan Antar-Jemput', 'Edit Pickup & Delivery policy'), icon: 'settings',
          body: fld(L('Minimum transaksi (Rp)', 'Minimum transaction (Rp)'), inp('minNet', p.minNet, { num: true }), { req: true }) + fld(L('Jarak maks. Penjemputan gratis (km)', 'Free Pickup max. distance (km)'), inp('maxPickupKm', p.maxPickupKm, { num: true }), { req: true }) +
            fld(L('Jarak maks. Pengantaran gratis (km)', 'Free Delivery max. distance (km)'), inp('maxDeliveryKm', p.maxDeliveryKm, { num: true }), { req: true }) + fld(L('Alasan perubahan', 'Reason for the change'), area('reason', ''), { wide: true, req: true }),
          onOk: function (v) { var r = E.setPolicy(cx(), { minNet: String(v.minNet).replace(/\./g, ''), maxPickupKm: String(v.maxPickupKm).replace(',', '.'), maxDeliveryKm: String(v.maxDeliveryKm).replace(',', '.') }, v.reason); if (!r.ok) return emsg(r); after(r.same ? L('Tidak ada perubahan.', 'No change.') : L('Kebijakan disimpan.', 'Policy saved.')); return true; } });
      }
    }
  };

  /* ================= Customer Portal card (CLP-004, §15) ================= */
  function customerCard(ord) {
    var v = E.customerView(cx(), ord); if (!v) return '';
    var rows = v.svc.map(function (s) {
      var e = s.cur, isSelf = s.k === 'self';
      var line = '<li class="cfa-sv"><div class="cfa-sv-h"><b>' + t(s.n) + '</b>' + stChip(s) + '</div><small>' +
        (isSelf ? t(L('Ambil sendiri di outlet. Perlu persetujuan tim JFRESH.', 'Collect at the outlet yourself. Needs the JFRESH team\'s approval.')) :
          t(L('Jarak jalan: ', 'Road distance: ')) + (s.dist == null ? t(L('belum diverifikasi tim JFRESH', 'not verified by the JFRESH team yet')) : esc(km(s.dist))) + ' · ' + t(e.st === 'eligible' ? L('Memenuhi syarat gratis, menunggu persetujuan', 'Eligible for free service, waiting for approval') : L('Perlu ditinjau tim JFRESH', 'To be reviewed by the JFRESH team'))) + '</small>';
      if (s.st === 'paid') line += '<p class="cfa-fee">' + t(L('Biaya ' + T(s.n) + ': ', T(s.n) + ' fee: ')) + '<b>' + rp(s.fee) + '</b></p>' + (s.confirm === 'pending' ? '<div class="cp11-acts">' + A.btn('primary', L('Setuju & Lanjutkan', 'Agree & Continue'), 'check', { act: 'cfaYes', val: v.ord + '|' + s.k, cls: 'btn-sm' }) + A.btn('ghost', L('Tidak Setuju', 'Decline'), 'xc', { act: 'cfaNo', val: v.ord + '|' + s.k, cls: 'btn-sm' }) + '</div>' : '');
      return line + '</li>';
    }).join('');
    var b = v.billing, retBtns = ['delivery', 'self', 'tbd'].map(function (k) { return '<button type="button" class="cp11-dbtn' + (v.ret === k ? ' on' : '') + '" data-act="cfaRetC" data-val="' + esc(v.ord + '|' + k) + '"' + (v.ret === k ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + t(k === 'tbd' ? L('Tentukan nanti', 'Decide later') : E.RET[k]) + '</button>'; }).join('');
    return card(L('Antar-Jemput', 'Pickup & Delivery'),
      kv([[L('Estimasi Nilai Laundry', 'Estimated Laundry Amount'), rp(v.est.gross)], [L('Diskon / Harga Khusus', 'Discount / Special Price'), (v.est.discount ? (v.est.discount < 0 ? '+' + rp(-v.est.discount) : '−' + rp(v.est.discount)) : rp(0)) + ' · ' + t(v.cat.n)],
        [L('Estimasi Net Laundry', 'Estimated Net Laundry Amount'), '<b>' + rp(v.est.net) + '</b>'], v.act ? [L('Nilai aktual', 'Actual amount'), '<b>' + rp(v.act.net) + '</b>'] : null,
        [L('Minimum Antar-Jemput gratis', 'Free Pickup & Delivery minimum'), rp(v.min) + ' ' + t(L('per pesanan', 'per order')) + ' · ' + (v.est.net != null && v.est.net >= v.min ? A.chip('ok', L('Estimasi memenuhi', 'Estimate meets it'), 'checkc') : A.chip('appr', L('Estimasi di bawah minimum', 'Estimate below minimum'), 'alert'))],
        b.pickupFee || b.deliveryFee ? [L('Biaya transport disetujui', 'Approved transport fees'), rp(b.pickupFee + b.deliveryFee)] : null]) +
      '<ul class="cfa-svl">' + rows + '</ul>' +
      '<div class="cfa-retc"><b>' + t(L('Pengembalian cucian', 'Return of laundry')) + '</b><small>' + t(L('Pilih sekarang atau setelah cucian selesai. Penjemputan tidak otomatis menjadi Pengantaran.', 'Choose now or after the laundry is done. Pickup does not automatically become Delivery.')) + '</small><div class="cp11-dates">' + retBtns + '</div></div>' +
      '<p class="cp11-mut cpr-fine">' + t(L('Gratis jika jarak jalan maks. ' + km(v.maxPickupKm) + ' dan nilai laundry setelah diskon minimal ' + rp(v.min) + ' per order, setelah disetujui tim JFRESH. Biaya transport tidak dihitung dalam minimum. Di luar syarat, tim kami menentukan gratis, berbayar atau tidak tersedia.', 'Free when the road distance is at most ' + km(v.maxPickupKm) + ' and the laundry amount after discount is at least ' + rp(v.min) + ' per order, once approved by the JFRESH team. Transport fees do not count toward the minimum. Outside these terms our team decides free, paid or not available.')) + '</p>',
      { icon: 'truck' });
  }
  A.CFA = { customerCard: customerCard };
  // Customer actions on the Order Detail (CLP-004 request view and CLP-006 order view share one layout, NP v1.1).
  function busy(el) { if (el && el.classList) { el.classList.add('busy'); el.setAttribute('aria-busy', 'true'); el.disabled = true; } }
  var CUST_ACT = {
    cfaRetC: function (el) { if (el.disabled) return; var a = split(el); busy(el); var r = E.setReturn(cx(), a[0], a[1]); if (!r.ok) { A.rerender(); return A.toast(emsg(r), 'crit'); } if (!r.same) after(L('Pilihan pengembalian disimpan.', 'Return choice saved.')); else A.rerender(); },
    cfaYes: function (el) { var a = split(el); busy(el); var r = E.confirmFee(cx(), a[0], a[1], true); if (!r.ok) { A.rerender(); return A.toast(emsg(r), 'crit'); } after(L('Terima kasih. Biaya disetujui.', 'Thank you. The fee is accepted.')); },
    cfaNo: function (el) { var a = split(el); dlg({ title: L('Tidak setuju biaya', 'Decline the fee'), icon: 'xc', ok: L('Ya, tidak setuju', 'Yes, decline'), sub: t(L('Layanan berbayar ini tidak dijalankan. Tim JFRESH akan menghubungi Anda.', 'This paid service will not run. The JFRESH team will contact you.')),
      onOk: function () { var r = E.confirmFee(cx(), a[0], a[1], false); if (!r.ok) return emsg(r); after(L('Pilihan Anda disimpan.', 'Your choice is saved.'), 'warn'); return true; } }); }
  };
  ['CLP-004', 'CLP-006'].forEach(function (k) { if (V[k] && V[k].act) Object.assign(V[k].act, CUST_ACT); });
})();
