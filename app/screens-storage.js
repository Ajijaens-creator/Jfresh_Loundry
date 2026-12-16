/* JFRESH OS — STG-001 Storage & Staging · JF-IMP-PROD-001 v2.2 (NV-P14), JF-FIX-PROD-001. Demo, Beta only.
   One screen, menu 7 of the Production workflow (after Packing, before Dispatch & Delivery), with tabs:
   Overview, Stored Orders, Put Away, Rack Map, Retrieval, Rack Transfer, Return to Rack, Storage Reminder,
   Storage History and Rack Master (authorized roles). Every rule (permission, Single Rack Rule, scope, no
   delete, history) lives in the storage engine (assets/js/jfos-storage.js); this file only shows and asks. */
(function () {
  var A = window.JFAPP, G = window.JFSTG, X = window.JFACCESS, H = A && A.P5, P = A && A.P8;
  if (!A || !G || !H) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic;
  var card = H.card, note = H.note, tabs = H.tabs, dlg = H.dlg, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, kv = H.kv;
  A.addParents({ 'STG-001': ['PRD-HOM-001'] });
  function cx() { return A.ctx(); }
  function can(p) { return G.can(cx(), p); }
  function btn(kind, label, icon, act, val) { return A.btn(kind, label, icon, { act: act, val: val, cls: 'btn-sm' }); }
  function done(r, msg) { if (!r.ok) return T(r.msg); A.rerender(); setTimeout(function () { A.toast(msg); if (r.warn) setTimeout(function () { A.toast(r.warn, 'warn'); }, 1200); }, 250); return true; }
  function code(id) { var r = G.rack(id); return r ? r.code : '—'; }
  function rackChip(id) { return id ? '<b class="mono6 stg-rk">' + esc(code(id)) + '</b>' : '—'; }
  function hrs(h) { return h < 24 ? h + ' ' + T(L('jam', 'h')) : Math.floor(h / 24) + ' ' + T(L('hari', 'd')) + ' ' + (h % 24) + ' ' + T(L('jam', 'h')); }
  function plantName(id) { return id && X ? t(X.plantName(id)) : esc(id || '—'); }
  var ST = { stored: ['ok', L('Di rak', 'On rack'), 'layers'], retrieved: ['info', L('Diambil dari rak', 'Retrieved'), 'arrow'], qc_return: ['warn', L('Kembali ke QC', 'Back to QC'), 'refresh'] };
  function stChip(p) { var s = ST[p.st] || ['mute', L(p.st, p.st), 'info']; return A.chip(s[0], s[1], s[2]) + (p.qcIssue ? ' ' + A.chip('warn', L('Laporan QC', 'QC report'), 'alert') : ''); }
  function demoNote() {
    return note(t(L('Data contoh di browser ini (Beta). Daftar rak, kapasitas, kebijakan rak penuh, kewenangan Kembali ke Rak serta waktu pengingat masih TBC (PIC). Kapasitas hanya memberi peringatan.', 'Example data in this browser (Beta). Rack list, capacity, full-rack policy, Return to Rack authority and reminder timing are still TBC (PIC). Capacity only warns.')), 'monitor', 'info');
  }
  // Prototype drawings of the two encodings of one Package ID (BR-100). Illustrative, not a scannable code.
  function qrSvg(s) {
    var n = 21, h = 2166136261, cells = '', i, x, y;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    function fin(px, py) { return '<rect x="' + px + '" y="' + py + '" width="7" height="7" fill="none" stroke="#0B3D78" stroke-width="1"/><rect x="' + (px + 2) + '" y="' + (py + 2) + '" width="3" height="3" fill="#0B3D78"/>'; }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) { if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue; h ^= (x * 31 + y * 17); h = Math.imul(h, 16777619) >>> 0; if (h & 1) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>'; }
    return '<svg class="stg-qr" viewBox="-1 -1 23 23" role="img" aria-label="QR ' + esc(s) + '"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/>' + fin(0.5, 0.5) + fin(n - 7.5, 0.5) + fin(0.5, n - 7.5) + '<g fill="#0B3D78">' + cells + '</g></svg>';
  }
  function barSvg(s) {
    var x = 0, bars = '';
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); for (var j = 0; j < 4; j++) { var w = 1 + ((c >> j) & 1); if (j % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="30"/>'; x += w + 1; } }
    return '<svg class="stg-bar" viewBox="0 0 ' + x + ' 30" preserveAspectRatio="none" role="img" aria-label="Barcode ' + esc(s) + '"><g fill="#0B3D78">' + bars + '</g></svg>';
  }

  var TABS = [['ov', L('Ringkasan', 'Overview'), 'gauge'], ['stored', L('Pesanan Tersimpan', 'Stored Orders'), 'layers'], ['put', L('Simpan ke Rak', 'Put Away'), 'package'], ['map', L('Peta Rak', 'Rack Map'), 'grid'],
    ['ret', L('Ambil dari Rak', 'Retrieval'), 'arrow'], ['tr', L('Pindah Rak', 'Rack Transfer'), 'swap'], ['back', L('Kembali ke Rak', 'Return to Rack'), 'arrowl'], ['rem', L('Pengingat Penyimpanan', 'Storage Reminder'), 'bell'],
    ['hist', L('Riwayat Penyimpanan', 'Storage History'), 'history'], ['rack', L('Master Rak', 'Rack Master'), 'cog']];

  /* ---------- Overview ---------- */
  function tabOv() {
    var s = G.summary(cx()), iss = G.issues(cx(), { open: true }), due = G.reminders(cx()).filter(function (o) { return o.state === 'overdue' || o.state === 'today'; });
    var over = G.racks(cx(), { active: true }).filter(function (r) { return G.occupancy(r.id).over; });
    var att = iss.map(function (i) { return '<li>' + A.chip('warn', L('Masalah QC Paket Tersimpan', 'Stored Package QC Issue'), 'alert') + ' <b class="mono6">' + esc(i.pkg) + '</b> <small>' + esc(i.note) + '</small>' + (can('stg.qc') ? ' ' + btn('primary', L('Kembali ke QC', 'Return to QC'), 'refresh', 'stg-qc-ok', i.id) + btn('ghost', L('Tolak', 'Reject'), 'x', 'stg-qc-no', i.id) : '') + '</li>'; })
      .concat(due.map(function (o) { return '<li>' + A.chip(o.state === 'overdue' ? 'crit' : 'warn', o.state === 'overdue' ? L('Jadwal lewat', 'Schedule passed') : L('Jadwal hari ini', 'Due today'), 'bell') + ' <b>' + esc(o.clN) + '</b> <small>' + t(L('Nota ', 'Nota ')) + '<span class="mono6">' + esc(o.ord) + '</span> · ' + esc(o.sched) + ' · ' + t(L('rak', 'rack')) + ' ' + esc(code(o.rack)) + '</small></li>'; }))
      .concat(over.map(function (r) { var o = G.occupancy(r.id); return '<li>' + A.chip('warn', L('Rak melewati kapasitas contoh', 'Rack over example capacity'), 'alert') + ' <b class="mono6">' + esc(r.code) + '</b> <small>' + o.pkgs + '/' + r.cap + '</small></li>'; }));
    return card(L('Ringkasan', 'Summary'), P.bigCount([
        { k: L('Menunggu Simpan ke Rak', 'Waiting Put Away'), v: s.waiting, icon: 'package', go: 'STG-001', qs: { tab: 'put' }, tone: s.waiting ? 'warn' : '' },
        { k: L('Pesanan tersimpan', 'Stored orders'), v: s.orders, icon: 'layers', go: 'STG-001', qs: { tab: 'stored' } },
        { k: L('Paket di rak', 'Packages on racks'), v: s.stored + ' · ' + s.storedQty + ' pcs', icon: 'layers', go: 'STG-001', qs: { tab: 'map' } },
        { k: L('Diambil, belum diserahkan', 'Retrieved, not handed over'), v: s.retrieved, icon: 'arrow', go: 'STG-001', qs: { tab: 'back' } },
        { k: L('Rak terpakai', 'Racks in use'), v: s.racksUsed + '/' + s.racks, icon: 'grid', go: 'STG-001', qs: { tab: 'map' } },
        { k: L('Laporan QC terbuka', 'Open QC reports'), v: s.issues, icon: 'alert', tone: s.issues ? 'crit' : '' },
        { k: L('Pengingat jatuh tempo', 'Reminders due'), v: s.due, icon: 'bell', go: 'STG-001', qs: { tab: 'rem' }, tone: s.due ? 'warn' : '' }
      ]), { icon: 'gauge' }) +
      card(L('Perlu perhatian', 'Attention'), att.length ? '<ul class="stg-att">' + att.join('') + '</ul>' : A.empty(L('Tidak ada yang perlu perhatian.', 'Nothing needs attention.')), { icon: 'alert', count: att.length });
  }

  /* JF-FIX-PROD-002: customer first, order (Nota) second; property only when it tells locations apart. */
  function oHead(ord, cl, clN, propN, small) {
    var pn = propN && P && P.propNeededN ? (P.propNeededN(cl, propN) ? propN : '') : (propN || '');
    return '<div><b class="stg-oc">' + esc(clN) + '</b><small class="sub5"><span class="wc8-r"><span>' + t(L('Nota', 'Nota')) + '</span> <b class="mono6">' + esc(ord) + '</b></span>' + (pn ? ' · ' + esc(pn) : '') + (small ? ' · ' + String(small).replace(/^ · /, '') : '') + '</small></div>';
  }
  /* ---------- Stored Orders (search: customer, order, nota/order, package ID, QR, barcode, rack) ---------- */
  function search() {
    return '<form class="stg-s" data-stg-search><label><span class="sr">' + t(L('Cari', 'Search')) + '</span>' + ic('scan') +
      '<input name="q" value="' + esc(A.S.q.q || '') + '" placeholder="' + esc(T(L('Cari pelanggan, pesanan, ID Paket, QR/barcode, kode rak', 'Search customer, order, package ID, QR/barcode, rack code'))) + '" autocomplete="off"></label>' + A.btn('ghost', L('Cari', 'Search'), 'search', { cls: 'btn-sm', type: 'submit' }) + '</form>';
  }
  function tabStored() {
    var q = A.S.q.q || '', rows = G.pkgs(cx(), { q: q, st: ['stored', 'retrieved', 'qc_return'] });
    var orders = {}; rows.forEach(function (p) { (orders[p.ord] = orders[p.ord] || []).push(p); });
    var keys = Object.keys(orders);
    var body = keys.length ? keys.map(function (k) {
      var ps = orders[k], p0 = ps[0], stored = ps.filter(function (p) { return p.st === 'stored'; }), rk = G.orderRack(k);
      return '<section class="stg-o"><header>' + oHead(k, p0.cl, p0.clN, p0.propN, t(L('Jadwal', 'Schedule')) + ' ' + esc(p0.sched || '—')) +
        '<div>' + (rk ? t(L('Rak', 'Rack')) + ' ' + rackChip(rk) : '') + ' <small>' + stored.length + '/' + ps.length + ' ' + t(L('paket di rak', 'packages on rack')) + '</small></div></header>' +
        A.list(ps, [
          { h: L('ID Paket', 'Package ID'), v: function (p) { return '<b class="mono6">' + esc(p.id) + '</b>'; } },
          { h: L('Qty', 'Qty'), cls: 'r num', v: function (p) { return p.qty + ' pcs'; } },
          { h: L('Rak', 'Rack'), v: function (p) { return rackChip(p.rack); } },
          { h: L('Tersimpan sejak', 'Stored since'), v: function (p) { return '<span class="mono6">' + esc(p.storedAt.slice(0, 16).replace('T', ' ')) + '</span><small class="sub5">' + hrs(G.agingH(p)) + '</small>'; } },
          { h: L('Status', 'Status'), v: stChip },
          { h: '', v: function (p) { return btn('ghost', L('Label', 'Label'), 'tag', 'stg-label', p.id) + (p.st === 'stored' && can('stg.issue') && !p.qcIssue ? btn('ghost', L('Lapor QC', 'Report QC'), 'alert', 'stg-qc', p.id) : ''); } }
        ], function (p) { return { t: '<b class="mono6">' + esc(p.id) + '</b>', r: p.qty + ' pcs', s: t(L('Rak ', 'Rack ')) + esc(code(p.rack)) + ' · ' + hrs(G.agingH(p)), chip: stChip(p) }; }, null, { dense: true }) + '</section>';
    }).join('') : A.empty(q ? L('Tidak ada paket yang cocok.', 'No matching package.') : L('Belum ada paket tersimpan.', 'No stored packages yet.'));
    return card(L('Pesanan Tersimpan', 'Stored Orders'), search() + body + note(t(L('Satu rak boleh berisi beberapa pelanggan; setiap paket tetap punya ID sendiri (BR-92). Ambil dari Rak belum berarti diterima pelanggan (BR-96).', 'One rack may hold several customers; every package keeps its own ID (BR-92). Retrieval is not customer receipt (BR-96).')), 'help'), { icon: 'layers', count: keys.length });
  }

  /* ---------- Put Away ---------- */
  // JF-FIX-PROD-005: the Packing → Storage handover behind the waiting packages (record, sender, time).
  function hoLine(ps) {
    var PR = window.JFPROD, ids = ps.map(function (p) { return p.ho; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    if (!ids.length) return '';
    return ' · ' + ids.map(function (id) { var p0 = ps.filter(function (p) { return p.ho === id; })[0]; return T(L('Serah Terima ', 'Handover ')) + esc(id) + (p0.sender && PR ? ' · ' + T(L('dikirim ', 'sent by ')) + esc(PR.first(p0.sender)) : '') + (p0.hoAt ? ' ' + esc(String(p0.hoAt).slice(11, 16)) : ''); }).join('; ');
  }
  function tabPut() {
    var w = G.waiting(cx()), g = {}; w.forEach(function (p) { (g[p.ord] = g[p.ord] || []).push(p); });
    var keys = Object.keys(g);
    return card(L('Menunggu Simpan ke Rak', 'Waiting Put Away'), keys.length ? keys.map(function (k) {
      var ps = g[k], rk = G.orderRack(k);
      return '<section class="stg-o"><header>' + oHead(k, ps[0].cl, ps[0].clN, ps[0].propN, ps.length + ' ' + t(L('paket diserahkan dari Pengemasan', 'packages handed over from Packing')) + ' · ' + ps.reduce(function (a, p) { return a + p.qty; }, 0) + ' pcs' + hoLine(ps)) +
        '<div>' + (rk ? t(L('Wajib rak', 'Must use rack')) + ' ' + rackChip(rk) + ' ' : '') + (can('stg.move') ? btn('primary', L('Simpan ke Rak', 'Put Away'), 'package', 'stg-put', k) : '') + '</div></header></section>';
    }).join('') : A.empty(L('Tidak ada paket menunggu Simpan ke Rak. Paket muncul di sini setelah Pengemasan Selesai dan dikirim ke Penyimpanan & Persiapan.', 'No package waits for put away. Packages appear here after Packing Completed and Send to Storage & Staging.')), { icon: 'package', count: w.length }) +
      note(t(L('Alur: pilih/scan paket → validasi QC dan Pengemasan → pilih rak → konfirmasi. Partial Penyimpanan boleh, tetapi semua paket aktif satu pesanan harus di satu rak (Single Aturan Rak, BR-88).', 'Flow: pick/scan packages → validate QC and packing → choose a rack → confirm. Partial storage is allowed, but all active packages of one order stay on one rack (Single Rack Rule, BR-88).')), 'help');
  }

  /* ---------- Rack Map ---------- */
  function tabMap() {
    var racks = G.racks(cx(), {}), plants = racks.map(function (r) { return r.plant; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    return plants.map(function (pl) {
      return card(L('Peta Rak · ', 'Rack Map · ').map(function (s) { return s + T(X ? X.plantName(pl) : pl); }), '<div class="stg-map">' + racks.filter(function (r) { return r.plant === pl; }).map(function (r) {
        var o = G.occupancy(r.id), pct = Math.min(100, Math.round(100 * o.pkgs / Math.max(1, r.cap))), ps = G.pkgs(cx(), { rack: r.id, st: 'stored' });
        return '<div class="stg-r' + (r.st !== 'active' ? ' is-off' : '') + (o.over ? ' is-over' : '') + '"><header><b>' + esc(r.code) + '</b>' + (r.st !== 'active' ? A.chip('mute', L('Nonaktif', 'Inactive'), 'ban') : '') + '</header>' +
          '<div class="stg-bar5" role="img" aria-label="' + o.pkgs + '/' + r.cap + '"><i style="width:' + pct + '%"></i></div><small>' + o.pkgs + '/' + r.cap + ' ' + t(L('paket', 'packages')) + ' · ' + o.orders + ' order · ' + o.clients + ' ' + t(L('pelanggan', 'customers')) + '</small>' +
          (ps.length ? '<ul>' + ps.map(function (p) { return '<li><span class="mono6">' + esc(p.id) + '</span> ' + esc(p.clN) + '</li>'; }).join('') + '</ul>' : '<p class="muted">' + t(L('Kosong', 'Empty')) + '</p>') + '</div>';
      }).join('') + '</div>', { icon: 'grid' });
    }).join('') || A.empty(L('Belum ada rak di lokasi kerja Anda.', 'No racks at your work location.'));
  }

  /* ---------- Retrieval / Transfer / Return to Rack: per order ---------- */
  function orderCards(filter, action, label, icon, empty, info) {
    var os = G.orders(cx()).filter(filter);
    return card(label, os.length ? os.map(function (o) {
      return '<section class="stg-o"><header>' + oHead(o.ord, o.cl, o.clN, o.propN, (o.stored ? o.stored + ' ' + t(L('di rak', 'on rack')) + ' ' + esc(code(o.rack)) : '') + (o.retrieved ? (o.stored ? ' · ' : '') + o.retrieved + ' ' + t(L('sudah diambil', 'retrieved')) : '') + ' · ' + t(L('Jadwal', 'Schedule')) + ' ' + esc(o.sched || '—')) +
        '<div>' + (can('stg.move') ? btn('primary', label, icon, action, o.ord) : '') + '</div></header></section>';
    }).join('') : A.empty(empty), { icon: icon, count: os.length }) + note(t(info), 'help');
  }
  function tabRet() { return orderCards(function (o) { return o.stored > 0; }, 'stg-ret', L('Ambil dari Rak', 'Retrieval'), 'arrow', L('Tidak ada paket di rak.', 'No packages on racks.'), L('Cari/scan paket → lihat rak → pilih paket → konfirmasi. Partial Ambil dari Rak boleh. Ambil dari Rak bukan konfirmasi penerimaan pelanggan; serah terima ada di Penyerahan & Pengiriman.', 'Search/scan → see the rack → pick packages → confirm. Partial retrieval is allowed. Retrieval is not customer receipt; the handover happens in Dispatch & Delivery.')); }
  function tabTr() { return orderCards(function (o) { return o.stored > 0; }, 'stg-tr', L('Pindah Rak', 'Rack Transfer'), 'swap', L('Tidak ada paket di rak.', 'No packages on racks.'), L('Semua paket yang masih tersimpan dari pesanan yang sama ikut pindah (Single Aturan Rak). Lokasi lama tercatat dan umur simpan awal tidak direset.', 'Every stored package of the order moves together (Single Rack Rule). The old location is kept and the original aging is not reset.')); }
  function tabBack() { return orderCards(function (o) { return o.retrieved > 0; }, 'stg-back', L('Kembali ke Rak', 'Return to Rack'), 'arrowl', L('Tidak ada paket yang batal diserahkan.', 'No package waiting to go back.'), L('Untuk paket yang sudah diambil tetapi batal diserahkan. Jika pesanan masih punya paket di rak, paket kembali ke rak itu; jika tidak, rak baru boleh dipilih (BR-104, BR-105). Kewenangan Kembali ke Rak dan umur simpan setelah kembali masih TBC.', 'For retrieved packages whose handover did not happen. If the order still has packages on a rack they go back there; otherwise a new rack can be chosen (BR-104, BR-105). Return to Rack authority and aging afterwards are TBC.')); }

  /* ---------- Reminder ---------- */
  var REM = { overdue: ['crit', L('Jadwal lewat', 'Schedule passed')], today: ['warn', L('Jadwal hari ini', 'Due today')], scheduled: ['info', L('Terjadwal', 'Scheduled')], nosched: ['mute', L('Tanpa jadwal (TBC)', 'No schedule (TBC)')] };
  function tabRem() {
    var rows = G.reminders(cx());
    return card(L('Pengingat Penyimpanan', 'Storage Reminder'), A.list(rows, [
      { h: L('Pesanan', 'Order'), v: function (o) { return '<b class="mono6">' + esc(o.ord) + '</b><small class="sub5">' + esc(o.clN) + '</small>'; } },
      { h: L('Rak', 'Rack'), v: function (o) { return rackChip(o.rack); } },
      { h: L('Paket · Qty', 'Packages · Qty'), cls: 'r num', v: function (o) { return o.stored + ' · ' + o.qty + ' pcs'; } },
      { h: L('Tersimpan sejak', 'Stored since'), v: function (o) { return '<span class="mono6">' + esc(o.since.slice(0, 16).replace('T', ' ')) + '</span><small class="sub5">' + hrs(o.agingH) + '</small>'; } },
      { h: L('Jadwal ambil/kirim', 'Pickup/delivery schedule'), v: function (o) { return esc(o.sched || '—'); } },
      { h: L('Status pengingat', 'Reminder status'), v: function (o) { var r = REM[o.state]; return A.chip(r[0], r[1], 'bell'); } }
    ], function (o) { var r = REM[o.state]; return { t: '<b class="mono6">' + esc(o.ord) + '</b> · ' + esc(o.clN), r: esc(code(o.rack)), s: esc(o.sched || '—') + ' · ' + hrs(o.agingH), chip: A.chip(r[0], r[1], 'bell') }; }, null, { dense: true, empty: L('Tidak ada paket tersimpan.', 'No stored packages.') }) +
      note(t(L('Pengingat mengikuti jadwal pengambilan atau pengiriman, bukan ambang 24/48/72 jam. Penerima: Admin, Supervisor dan pelanggan. Lead time, kanal dan pengulangan masih TBC, jadi belum ada pesan yang dikirim.', 'Reminders follow the pickup or delivery schedule, not a 24/48/72 h threshold. Recipients: Admin, Supervisor and the customer. Lead time, channel and repeat are TBC, so nothing is sent yet.')), 'help'), { icon: 'bell', count: rows.length });
  }

  /* ---------- History ---------- */
  var EV = { PUTAWAY: L('Simpan ke Rak', 'Put Away'), RETRIEVE: L('Ambil dari Rak', 'Retrieval'), RETURN_RACK: L('Kembali ke Rak', 'Return to Rack'), TRANSFER: L('Pindah Rak', 'Rack Transfer'), QC_REPORT: L('Laporan QC paket', 'Package QC report'),
    QC_RETURN: L('Kembali ke QC disetujui', 'Return to QC approved'), QC_REJECT: L('Laporan QC ditolak', 'QC report rejected'), LABEL_REPRINT: L('Label dicetak ulang', 'Label reprinted'), RACK_CREATE: L('Rak dibuat', 'Rack created'),
    RACK_EDIT: L('Rak diubah', 'Rack changed'), RACK_ON: L('Rak diaktifkan', 'Rack activated'), RACK_OFF: L('Rak dinonaktifkan', 'Rack deactivated') };
  function tabHist() {
    var rows = G.history(cx());
    return card(L('Riwayat Penyimpanan', 'Storage History'), A.list(rows, [
      { h: L('Waktu', 'Time'), v: function (h) { return '<span class="mono6">' + esc(h.at.slice(0, 16).replace('T', ' ')) + '</span>'; } },
      { h: L('Kejadian', 'Event'), v: function (h) { return '<b>' + t(EV[h.ev] || L(h.ev, h.ev)) + '</b>'; } },
      { h: L('Paket · Pesanan', 'Package · Order'), v: function (h) { return h.pkg ? '<span class="mono6">' + esc(h.pkg) + '</span><small class="sub5">' + esc(h.ord) + ' · ' + h.qty + ' pcs</small>' : '—'; } },
      { h: L('Dari → Ke', 'From → To'), v: function (h) { return (h.from ? esc(code(h.from)) : '—') + ' → ' + (h.to ? esc(code(h.to)) : '—'); } },
      { h: L('Oleh', 'By'), v: function (h) { return esc(h.actor.n); } },
      { h: L('Alasan', 'Reason'), v: function (h) { return esc(h.reason || '—'); } }
    ], function (h) { return { t: t(EV[h.ev] || L(h.ev, h.ev)) + (h.pkg ? ' · ' + esc(h.pkg) : ''), r: esc(h.at.slice(11, 16)), s: esc(h.actor.n) + (h.reason ? ' · ' + esc(h.reason) : '') }; }, null, { dense: true, empty: L('Belum ada aktivitas penyimpanan di sesi demo ini.', 'No storage activity in this demo session yet.') }) +
      note(t(L('Riwayat tidak bisa dihapus. Lokasi rak lama tetap tercatat.', 'History cannot be deleted. Old rack locations stay recorded.')), 'help'), { icon: 'history', count: rows.length });
  }

  /* ---------- Rack Master ---------- */
  function tabRack() {
    if (!can('stg.rack')) return A.empty(L('Master Rak hanya untuk Admin dan Supervisor.', 'The rack master is for Admin and Supervisor only.'));
    var rows = G.racks(cx(), {});
    return card(L('Master Rak', 'Rack Master'), '<div class="stg-a">' + btn('primary', L('Tambah Rak', 'Add Rack'), 'plus', 'stg-rack-new') + '</div>' + A.list(rows, [
      { h: L('Kode', 'Code'), v: function (r) { return '<b class="mono6">' + esc(r.code) + '</b><small class="sub5">' + esc(r.id) + '</small>'; } },
      { h: L('Nama', 'Name'), v: function (r) { return esc(r.n) + (r.note ? '<small class="sub5">' + esc(r.note) + '</small>' : ''); } },
      { h: L('Plant · Outlet', 'Plant · Outlet'), v: function (r) { return plantName(r.plant) + '<small class="sub5">' + esc(r.outlet || '—') + '</small>'; } },
      { h: L('Dimensi', 'Dimensions'), v: function (r) { return esc(r.dim || '—'); } },
      { h: L('Kapasitas', 'Capacity'), cls: 'r num', v: function (r) { return G.occupancy(r.id).pkgs + '/' + r.cap; } },
      { h: L('Status', 'Status'), v: function (r) { return (r.st === 'active' ? A.chip('ok', L('Aktif', 'Active'), 'checkc') : A.chip('mute', L('Nonaktif', 'Inactive'), 'ban')) + (r.demo ? ' ' + A.chip('info', L('Contoh', 'Example'), 'help') : ''); } },
      { h: '', v: function (r) { return btn('ghost', L('Ubah', 'Edit'), 'edit', 'stg-rack-edit', r.id) + btn('ghost', r.st === 'active' ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), r.st === 'active' ? 'ban' : 'checkc', 'stg-rack-st', r.id); } }
    ], function (r) { return { t: '<b class="mono6">' + esc(r.code) + '</b> · ' + esc(r.n), r: G.occupancy(r.id).pkgs + '/' + r.cap, s: plantName(r.plant) + ' · ' + esc(r.dim || '') }; }, null, { dense: true }) +
      note(t(L('Kapasitas mengikuti ukuran/kapasitas fisik rak (BR-98); angka di sini contoh dalam jumlah paket. Cara mengukur okupansi sebenarnya masih TBC. Rak tidak dihapus, hanya dinonaktifkan bila kosong.', 'Capacity follows the physical size (BR-98); numbers here are examples in packages. How to measure real occupancy is TBC. Racks are never deleted, only deactivated when empty.')), 'help'), { icon: 'cog', count: rows.length });
  }

  V['STG-001'] = {
    title: function () { return L('Penyimpanan & Persiapan', 'Storage & Staging'); },
    render: function () {
      if (!can('stg.view')) return A.empty(L('Anda tidak memiliki akses ke Penyimpanan & Persiapan.', 'You do not have access to Storage & Staging.'));
      var items = TABS.filter(function (x) { return x[0] !== 'rack' || can('stg.rack'); }), tab = A.S.q.tab || 'ov';
      var body = { ov: tabOv, stored: tabStored, put: tabPut, map: tabMap, ret: tabRet, tr: tabTr, back: tabBack, rem: tabRem, hist: tabHist, rack: tabRack }[tab] || tabOv;
      return A.pageHead(L('Penyimpanan & Persiapan', 'Storage & Staging'), t(L('Setelah Pengemasan, sebelum Penyerahan & Pengiriman: simpan paket di rak, cari, ambil, pindahkan dan kembalikan.', 'After packing, before dispatch & delivery: store packages on racks, find, retrieve, move and return them.'))) +
        demoNote() + tabs(items, tab, 'tab', { def: 'ov' }) + '<div class="stg">' + body() + '</div>';
    },
    after: function () {
      var f = document.querySelector('[data-stg-search]');
      if (f) f.addEventListener('submit', function (e) { e.preventDefault(); A.go('STG-001', null, { tab: 'stored', q: f.querySelector('[name="q"]').value.trim() || null }); });
    },
    act: {
      'stg-put': function (el) { putDlg(el.getAttribute('data-val')); },
      'stg-ret': function (el) { retDlg(el.getAttribute('data-val')); },
      'stg-tr': function (el) { trDlg(el.getAttribute('data-val')); },
      'stg-back': function (el) { backDlg(el.getAttribute('data-val')); },
      'stg-qc': function (el) { qcDlg(el.getAttribute('data-val')); },
      'stg-qc-ok': function (el) { decDlg(el.getAttribute('data-val'), true); },
      'stg-qc-no': function (el) { decDlg(el.getAttribute('data-val'), false); },
      'stg-label': function (el) { labelDlg(el.getAttribute('data-val')); },
      'stg-rack-new': function () { rackDlg(null); },
      'stg-rack-edit': function (el) { rackDlg(G.rack(el.getAttribute('data-val'))); },
      'stg-rack-st': function (el) { rackStDlg(G.rack(el.getAttribute('data-val'))); }
    }
  };

  /* ---------- Dialogs ---------- */
  function reasonF(req) { return fld(L('Alasan', 'Reason'), area('reason', '', req ? L('Wajib, tercatat di riwayat', 'Required, kept in the history') : L('Opsional', 'Optional')), { req: !!req, wide: true }); }
  function boxes(list, on) {
    return '<fieldset class="stg-cb f5-w"><legend>' + t(L('Paket', 'Packages')) + '</legend>' + list.map(function (p) { return '<label><input type="checkbox" name="p_' + esc(p.id) + '"' + (on ? ' checked' : '') + '><span class="mono6">' + esc(p.id) + '</span> <small>' + p.qty + ' pcs' + (p.rack ? ' · ' + esc(code(p.rack)) : '') + '</small></label>'; }).join('') + '</fieldset>';
  }
  function picked(v) { return Object.keys(v).filter(function (k) { return /^p_/.test(k) && v[k]; }).map(function (k) { return k.slice(2); }); }
  function rackOpts(plant, lock) {
    var rs = G.racks(cx(), { active: true, plant: plant }).filter(function (r) { return !lock || r.id === lock; });
    return rs.map(function (r) { var o = G.occupancy(r.id); return [r.id, L(r.code + ' · ' + o.pkgs + '/' + r.cap + ' paket', r.code + ' · ' + o.pkgs + '/' + r.cap + ' packages')]; });
  }
  function lockNote(rk) { return rk ? '<p class="note5 n-info">' + ic('layers') + '<span>' + t(L('Pesanan ini masih punya paket di rak ', 'This order still has packages on rack ')) + '<b>' + esc(code(rk)) + '</b>' + t(L('. Paket tambahan wajib ke rak yang sama (Single Aturan Rak).', '. Extra packages must go to the same rack (Single Rack Rule).')) + '</span></p>' : ''; }
  function putDlg(ord) {
    var ps = G.waiting(cx()).filter(function (p) { return p.ord === ord; }); if (!ps.length) return;
    var rk = G.orderRack(ord);
    dlg({ title: L('Simpan ke Rak · ' + ord, 'Put Away · ' + ord), icon: 'package', ok: L('Konfirmasi Simpan ke Rak', 'Confirm Put Away'),
      sub: esc(ps[0].clN) + ' · ' + t(L('Paket sudah lulus QC dan Pengemasan.', 'Packages passed QC and packing.')),
      body: '<div class="fgrid">' + lockNote(rk) + fld(L('Pindai / ketik ID Paket (opsional)', 'Scan / type package ID (optional)'), inp('scan', '', { ph: L('QR atau barcode', 'QR or barcode') }), { wide: true }) + boxes(ps, true) +
        fld(L('Rak', 'Rack'), sel('rack', rackOpts(ps[0].plant, rk), rk || ''), { req: true, wide: true }) + '</div>',
      after: scanHook,
      onOk: function (v) { var r = G.putAway(cx(), picked(v), v.rack); return done(r, L(r.n + ' paket disimpan di rak ' + code(v.rack) + '.', r.n + ' packages stored on rack ' + code(v.rack) + '.')); } });
  }
  // Scanning a QR/barcode ticks the matching package (one record, two encodings).
  function scanHook(el) {
    var s = el.querySelector('[name="scan"]'); if (!s) return;
    s.addEventListener('change', function () { var id = G.resolveCode(s.value), cb = id && el.querySelector('[name="p_' + id + '"]'); if (cb) { cb.checked = true; s.value = ''; } else if (s.value) el.querySelector('.dlg5-e').textContent = T(L('Kode tidak cocok dengan paket di pesanan ini.', 'The code does not match a package of this order.')); });
  }
  function retDlg(ord) {
    var ps = G.pkgs(cx(), { ord: ord, st: 'stored' }); if (!ps.length) return;
    dlg({ title: L('Ambil dari Rak · ' + ord, 'Retrieval · ' + ord), icon: 'arrow', ok: L('Konfirmasi Ambil dari Rak', 'Confirm Retrieval'),
      sub: esc(ps[0].clN) + ' · ' + t(L('Rak ', 'Rack ')) + '<b>' + esc(code(ps[0].rack)) + '</b>. ' + t(L('Ambil dari Rak belum berarti diterima pelanggan.', 'Retrieval is not customer receipt.')),
      body: '<div class="fgrid">' + fld(L('Pindai / ketik ID Paket (opsional)', 'Scan / type package ID (optional)'), inp('scan', '', { ph: L('QR atau barcode', 'QR or barcode') }), { wide: true }) + boxes(ps, false) + reasonF(false) + '</div>',
      after: scanHook,
      onOk: function (v) { var r = G.retrieve(cx(), picked(v), v.reason); return done(r, L(r.n + ' paket diambil dari rak.', r.n + ' packages retrieved.')); } });
  }
  function trDlg(ord) {
    var ps = G.pkgs(cx(), { ord: ord, st: 'stored' }); if (!ps.length) return;
    var opts = rackOpts(ps[0].plant).filter(function (o) { return o[0] !== ps[0].rack; });
    dlg({ title: L('Pindah Rak · ' + ord, 'Rack Transfer · ' + ord), icon: 'swap', ok: L('Pindahkan', 'Move'),
      sub: ps.length + ' ' + t(L('paket di rak', 'packages on rack')) + ' <b>' + esc(code(ps[0].rack)) + '</b> ' + t(L('pindah bersama. Aging awal tidak direset.', 'move together. The original aging is kept.')),
      body: '<div class="fgrid">' + fld(L('Rak tujuan', 'Destination rack'), sel('rack', opts, ''), { req: true, wide: true }) + reasonF(true) + '</div>',
      onOk: function (v) { var r = G.transfer(cx(), ord, v.rack, v.reason); return done(r, L('Pesanan ' + ord + ' dipindah ke rak ' + code(v.rack) + '.', 'Order ' + ord + ' moved to rack ' + code(v.rack) + '.')); } });
  }
  function backDlg(ord) {
    var ps = G.pkgs(cx(), { ord: ord, st: 'retrieved' }); if (!ps.length) return;
    var rk = G.orderRack(ord);
    dlg({ title: L('Kembali ke Rak · ' + ord, 'Return to Rack · ' + ord), icon: 'arrowl', ok: L('Kembalikan ke Rak', 'Return to Rack'),
      sub: t(L('Untuk paket yang batal diserahkan. Identitas paket dan riwayatnya tetap.', 'For packages whose handover did not happen. Package identity and history stay.')),
      body: '<div class="fgrid">' + lockNote(rk) + boxes(ps, true) + fld(L('Rak', 'Rack'), sel('rack', rackOpts(ps[0].plant, rk), rk || ps[0].lastRack || ''), { req: true, wide: true }) + reasonF(true) + '</div>',
      onOk: function (v) { var r = G.returnToRack(cx(), picked(v), v.rack, v.reason); return done(r, L(r.n + ' paket kembali ke rak ' + code(v.rack) + '.', r.n + ' packages back on rack ' + code(v.rack) + '.')); } });
  }
  function qcDlg(id) {
    dlg({ title: L('Lapor masalah QC · ' + id, 'Report QC issue · ' + id), icon: 'alert', ok: L('Kirim Laporan', 'Send Report'),
      sub: t(L('Admin atau Supervisor yang memutuskan Kembali ke QC. Paket tetap di rak sampai diputuskan.', 'Admin or Supervisor decides on Return to QC. The package stays on the rack until then.')),
      body: '<div class="fgrid">' + fld(L('Masalah yang ditemukan', 'Issue found'), area('note', '', L('cth. noda, bau, basah, rusak', 'e.g. stain, smell, damp, damage')), { req: true, wide: true }) + '</div>',
      onOk: function (v) { var r = G.reportQc(cx(), id, v.note); return done(r, L('Laporan QC terkirim ke Supervisor.', 'QC report sent to the supervisor.')); } });
  }
  function decDlg(issue, ok) {
    dlg({ title: ok ? L('Otorisasi Kembali ke QC', 'Authorize Return to QC') : L('Tolak laporan QC', 'Reject QC report'), icon: ok ? 'refresh' : 'x', ok: ok ? L('Kembali ke QC', 'Return to QC') : L('Tolak', 'Reject'),
      sub: ok ? t(L('Paket keluar dari rak dan tidak tersedia untuk diserahkan. Riwayat QC, Pengemasan dan Penyimpanan tetap.', 'The package leaves the rack and is not available for handover. QC, packing and storage history stay.')) : '',
      body: '<div class="fgrid">' + reasonF(true) + '</div>',
      onOk: function (v) { var r = G.decideQc(cx(), issue, ok, v.reason); return done(r, ok ? L('Paket dikembalikan ke QC.', 'Package returned to QC.') : L('Laporan ditolak, paket tetap di rak.', 'Report rejected, the package stays on the rack.')); } });
  }
  function labelDlg(id) {
    var p = G.pkg(id); if (!p) return;
    dlg({ title: L('Label paket · ' + id, 'Package label · ' + id), icon: 'tag', ok: can('stg.label') ? L('Cetak Ulang', 'Reprint') : null,
      sub: t(L('Satu ID Paket, dua kode: QR Code dan barcode menunjuk paket yang sama.', 'One package ID, two codes: the QR code and the barcode point to the same package.')),
      body: '<div class="stg-lb"><div><b>' + esc(p.clN) + '</b><small>' + esc(p.propN) + '</small>' + kv([[L('Nota / Pesanan', 'Nota / Order'), '<span class="mono6">' + esc(p.ord) + '</span>'], [L('ID Paket', 'Package ID'), '<span class="mono6">' + esc(p.id) + '</span>'], [L('Qty', 'Qty'), p.qty + ' pcs'], [L('Dicetak ulang', 'Reprinted'), String(p.prints || 0) + '×']]) + '</div>' +
        '<div class="stg-codes">' + qrSvg(G.qr(p)) + barSvg(G.barcode(p)) + '<small class="mono6">' + esc(G.barcode(p)) + '</small></div></div>' +
        '<p class="muted">' + t(L('Gambar kode ini ilustrasi prototipe. Printer, scanner dan kewenangan cetak label pertama masih TBC.', 'These code drawings are a prototype illustration. Printer, scanner and first-print authority are TBC.')) + '</p>' + (can('stg.label') ? '<div class="fgrid">' + reasonF(true) + '</div>' : ''),
      onOk: can('stg.label') ? function (v) { var r = G.reprint(cx(), id, v.reason); return done(r, L('Label dicetak ulang (ID paket tetap sama).', 'Label reprinted (same package ID).')); } : null });
  }
  function rackDlg(r) {
    var plants = X ? X.PLANTS.filter(function (p) { return cx().allPlants || (cx().plants || []).indexOf(p.id) >= 0; }).map(function (p) { return [p.id, L(p.id + ' · ' + T(p.n), p.id)]; }) : [];
    dlg({ title: r ? L('Ubah Rak', 'Edit Rack') : L('Tambah Rak', 'Add Rack'), icon: 'cog',
      body: '<div class="fgrid f2">' + fld(L('Kode rak', 'Rack code'), inp('code', r ? r.code : '', { ph: L('cth. A-04', 'e.g. A-04') }), { req: true }) + fld(L('Nama', 'Name'), inp('n', r ? r.n : '')) +
        (r ? fld(L('Plant', 'Plant'), inp('plantn', r.plant, { ro: true })) : fld(L('Plant', 'Plant'), sel('plant', plants, plants[0] ? plants[0][0] : ''), { req: true })) +
        fld(L('Dimensi fisik', 'Physical dimensions'), inp('dim', r ? r.dim : '', { ph: L('cth. 120 × 60 × 180 cm', 'e.g. 120 × 60 × 180 cm') })) +
        fld(L('Kapasitas (paket, contoh)', 'Capacity (packages, example)'), inp('cap', r ? r.cap : '', { num: true }), { req: true }) + fld(L('Catatan', 'Notes'), inp('note', r ? r.note : '')) + reasonF(true) + '</div>',
      onOk: function (v) { var x = G.saveRack(cx(), { id: r ? r.id : null, code: v.code, n: v.n, plant: v.plant, dim: v.dim, cap: v.cap, note: v.note, outlet: r ? r.outlet : null }, v.reason); return done(x, L('Rak disimpan.', 'Rack saved.')); } });
  }
  function rackStDlg(r) {
    if (!r) return; var on = r.st !== 'active';
    dlg({ title: on ? L('Aktifkan rak', 'Activate rack') : L('Nonaktifkan rak', 'Deactivate rack'), icon: on ? 'checkc' : 'ban', ok: on ? L('Aktifkan', 'Activate') : L('Nonaktifkan', 'Deactivate'),
      sub: '<b>' + esc(r.code) + '</b> · ' + t(L('Rak tidak dihapus. Riwayat tetap.', 'The rack is not deleted. History stays.')), body: '<div class="fgrid">' + reasonF(true) + '</div>',
      onOk: function (v) { var x = G.setRackActive(cx(), r.id, on, v.reason); return done(x, on ? L('Rak diaktifkan.', 'Rack activated.') : L('Rak dinonaktifkan.', 'Rack deactivated.')); } });
  }
})();
