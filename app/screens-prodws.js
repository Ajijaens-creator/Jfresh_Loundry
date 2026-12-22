/* JFRESH OS — Production Workspace screens · JF-IMP-PROD-001 Phase 01 (demo, Beta only).
   PRD-HOM-001 Dashboard (NV-P01) and PRD-TSK-001 My Tasks (NV-P02) for the single `production` role.
   Both only READ: numbers come from the production engine (JFPROD) through JFPRODWS, and every
   action opens the existing stage screen, which checks permission and writes the audit itself.
   Nothing here is invented: a Section 09 card without a data source says "belum tersedia". */
(function () {
  var A = window.JFAPP, W = window.JFPRODWS, E = window.JFPROD, H = A && A.P5, P = A && A.P8;
  if (!A || !W || !E || !H || !P) return;
  var V = A.V, can = A.can, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, href = A.href;
  var card = H.card, note = H.note, tabs = H.tabs;
  A.addParents({ 'PRD-HOM-001': [], 'PRD-TSK-001': [] });
  function cx() { return A.ctx(); }
  function demoNote() { return note(t(L('Data demo di browser ini, bukan data asli. Tidak ada yang dikirim ke server.', 'Demo data in this browser, not real data. Nothing is sent to a server.')), 'monitor', 'info'); }
  function qtyLine(x) { return [x.qty != null ? P.pcs(x.qty) : null, x.kg != null ? P.kg(x.kg) : null].filter(Boolean).join(' · '); }
  function row(x, right) {
    var b = x.kind === 'batch' ? E.batch(x.rec) : null;
    return '<a class="q8" href="' + href(x.s, x.rec) + '"><span class="q8-i">' + ic(x.kind === 'rcv' ? 'inbox' : 'package') + '</span>' +
      // JF-FIX-PROD-002: customer first, batch / nota second (shared P.custHead).
      '<span class="q8-b">' + P.custHead({ cl: x.cl, prop: x.prop, batch: b ? x.rec : null, rec: b ? null : x.rec, recLabel: L('Penerimaan', 'Receiving'), nota: b || (x.kind === 'rcv' && E.rcv ? E.rcv(x.rec) : null), chips: P.priC(x.pri) + (x.rw ? A.chip('appr', L('Pengerjaan Ulang', 'Rework'), 'refresh') : '') + (b ? P.slaC(b) : '') }) +
      '<span class="q8-m"><span>' + t(x.act || x.why || L('', '')) + '</span>' + (qtyLine(x) ? '<span>' + qtyLine(x) + '</span>' : '') + '</span></span>' +
      (right || '') + ic('chevr', 'q8-go') + '</a>';
  }
  function list(items, empty, right) { return items.length ? '<div class="ql8">' + items.map(function (x) { return row(x, right ? right(x) : ''); }).join('') + '</div>' : A.empty(empty); }

  /* ================= PRD-HOM-001 Dashboard (NV-P01) ================= */
  var ATT = {
    qty: [L('Penahanan Selisih Jumlah', 'Quantity Discrepancy Hold'), 'crit', 'scale'], hold: [L('Batch ditahan', 'Batch on hold'), 'crit', 'pause'],
    mach: [L('Mesin Breakdown', 'Machine Breakdown'), 'crit', 'wrench'], damage: [L('Damaged Linen / klaim', 'Damaged Linen / claim'), 'warn', 'alert'],
    missing: [L('Hilang Linen', 'Missing Linen'), 'warn', 'alert'], sla: [L('SLA Attention', 'SLA Attention'), 'warn', 'clock'],
    storage: [L('Pengingat Penyimpanan', 'Storage Reminder'), 'warn', 'layers'], stgqc: [L('Masalah QC Paket Tersimpan', 'Stored Package QC Issue'), 'warn', 'alert']
  };
  var NOT_YET = {
    stored: L('Pesanan Tersimpan / Paket Tersimpan', 'Stored Orders / Stored Packages'), putaway: L('Waiting Simpan ke Rak, Siap Diambil', 'Waiting Put Away, Ready Collection'),
    storage: L('Pengingat Penyimpanan, jadwal penyimpanan', 'Storage Reminder, storage schedule'), stockHold: L('Penahanan Stok bahan kimia, parfum, bahan pengemasan', 'Chemical, perfume, packing material Stock Hold'),
    recurring: L('Recurring Penjemputan menunggu konfirmasi', 'Recurring Pickup waiting for confirmation')
  };
  V['PRD-HOM-001'] = {
    title: function () { return L('Dasbor', 'Dashboard'); },
    render: function (c) {
      var d = W.dashboard(cx());
      if (!d) return A.empty(L('Dasbor Produksi tidak tersedia untuk akun ini.', 'The Production dashboard is not available for this account.'));
      var k = d.kpi, q = (c && c.q) || {};
      return P.hello(t(L('Produksi · semua tahap dalam satu ruang kerja', 'Production · every stage in one workspace'))) + demoNote() +
        secTasks(k) + secLogi() + secProd() + secMach() + secAtt(d) +
        '<div class="perf-pws" id="perf-pws">' + secPerf(q) + '</div>';
    },
    after: function () {
      var f = document.querySelector('[data-pws-period]'); if (!f) return;
      var sel = f.querySelector('[name="p"]'), dates = f.querySelector('.pf-dates');
      function apply() {
        var p = sel.value, qs = { p: p === 'today' ? null : p };
        if (p === 'custom') { qs.from = f.querySelector('[name="from"]').value || null; qs.to = f.querySelector('[name="to"]').value || null; }
        A.go('PRD-HOM-001', null, qs);
      }
      sel.addEventListener('change', function () { if (sel.value === 'custom') { dates.hidden = false; var i = dates.querySelector('input'); if (i) i.focus(); } else apply(); });
      f.addEventListener('submit', function (e) { e.preventDefault(); apply(); });
    }
  };
  var NA = L('N/A', 'N/A');
  function na(why) { return '<b class="num na-pws">' + t(NA) + '</b>' + (why ? '<small class="na-why">' + t(why) + '</small>' : ''); }
  function nv(v, why) { return v == null ? na(why) : '<b class="num">' + esc(A.fmt.num(v, v % 1 ? 1 : 0)) + '</b>'; }

  /* 1 · Task Overview — the existing layout the PIC likes, unchanged (DASH-AC-01). Live, never filtered. */
  function secTasks(k) {
    return card(L('Tugas', 'Tasks'), P.bigCount([
      { k: L('Tugas tersedia', 'Available tasks'), v: k.available, icon: 'clipboard', go: 'PRD-TSK-001' },
      { k: L('Sedang berjalan', 'Active'), v: k.active, icon: 'refresh', go: 'PRD-TSK-001', qs: { tab: 'active' } },
      { k: L('Selesai oleh saya hari ini', 'Done by me today'), v: k.done, icon: 'checkc', go: 'PRD-TSK-001', qs: { tab: 'done' }, tone: k.done ? 'ok' : '' }
    ]), { icon: 'clipboard' });
  }
  /* 2 · Logistics Overview — Pickup and Dispatch & Delivery apart (v2.4 §04). Live, today. */
  function secLogi() {
    var g = W.logistics(cx()); if (!g) return '';
    function v(x) { return x == null ? t(NA) : x; }
    return card(L('Logistik hari ini', 'Logistics today'), '<div class="lg-pws"><div><h3>' + ic('package') + t(L('Penjemputan', 'Pickup')) + '</h3>' + P.bigCount([
        { k: L('Penjemputan menunggu', 'Pending Pickup'), v: g.pickPending, icon: 'clock', go: 'DRIVER-MOB-001' },
        { k: L('Penjemputan berjalan', 'Pickup in Progress'), v: g.pickProgress, icon: 'truck', go: 'DRIVER-MOB-001' }
      ]) + '</div><div><h3>' + ic('truck') + t(L('Penyerahan & Pengiriman', 'Dispatch & Delivery')) + '</h3>' + P.bigCount([
        { k: L('Siap dikirim', 'Ready for Delivery'), v: v(g.dlvReady), icon: 'package', go: 'PROD-READY-001', tone: g.dlvReady ? 'ok' : '' },
        { k: L('Pengiriman berjalan', 'Delivery in Progress'), v: v(g.dlvProgress), icon: 'truck', go: 'PROD-READY-001' }
      ]) + '</div></div>', { icon: 'truck' });
  }
  /* 3 · Production Overview — one count per workflow, unit shown (v2.4 §05). Live. */
  function secProd() {
    var rows = W.productionOverview(cx()); if (!rows) return '';
    return card(L('Produksi', 'Production'), P.bigCount(rows.map(function (r) {
      return { k: L(T(r.n) + ' · ' + T(r.unit), T(r.n) + ' · ' + T(r.unit)), v: r.v == null ? t(NA) : r.v, icon: { rcv: 'inbox', wash: 'washer', fin: 'iron', qc: 'search', pack: 'package', stg: 'layers' }[r.k], go: r.go };
    })) + '<p class="muted sm-pws">' + t(L('Angka = pekerjaan yang sedang menunggu atau berjalan di tiap alur kerja. Satuan berbeda tidak dijumlahkan.', 'Numbers = work waiting or running in each workflow. Different units are never added up.')) + '</p>', { icon: 'factory' });
  }
  /* 4 · Machine Availability by function (v2.4 §06). Live. */
  function secMach() {
    var m = W.machineAvailability(cx()); if (!m) return '';
    var head = '<tr><th>' + t(L('Fungsi', 'Function')) + '</th><th class="num">' + t(L('Mesin terdaftar', 'Registered Machines')) + '</th><th class="num">' + t(L('Tersedia', 'Available')) + '</th><th class="num">' + t(L('Dipakai', 'In Use')) + '</th><th class="num">' + t(L('Tidak tersedia', 'Unavailable')) + '</th><th>' + t(L('Detail', 'Detail')) + '</th></tr>';
    var body = m.groups.map(function (g) {
      var det = [[L('Belum diverifikasi', 'Not verified'), g.unverified], [L('Breakdown', 'Breakdown'), g.breakdown], [L('Fungsi ini rusak', 'This function broken'), g.fnBreakdown], [L('Fungsi lain di mesin yang sama rusak', 'Another function of the same machine broken'), g.otherFnDown], [L('Perawatan', 'Maintenance'), g.maintenance], [L('Offline', 'Offline'), g.offline]].filter(function (x) { return x[1]; }).map(function (x) { return t(x[0]) + ' ' + x[1]; });
      det.push(t(L('Locked', 'Locked')) + ' ' + t(NA), t(L('Menunggu Rilis', 'Pending Release')) + ' ' + t(NA));
      return '<tr><td>' + ic(g.icon) + ' <b>' + t(g.n) + '</b></td><td class="num">' + g.total + '</td><td class="num ok-pws">' + g.available + '</td><td class="num">' + g.inUse + '</td><td class="num' + (g.unavailable ? ' crit-pws' : '') + '">' + g.unavailable + '</td><td><small>' + esc(det.join(' · ')) + '</small></td></tr>';
    }).join('');
    return card(L('Ketersediaan Mesin', 'Machine Availability'), '<div class="tblw"><table class="tbl mach-pws"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="muted sm-pws">' + t(L('Aset fisik produksi: ', 'Physical production assets: ')) + '<b>' + m.physical + '</b> ' + t(L('mesin · fungsi terdaftar: ', 'machines · registered functions: ')) + '<b>' + m.functions + '</b>. ' + t(L('Satu Mesin Cuci punya fungsi Pencucian dan Spinning tetapi tetap dihitung satu aset; saat dipakai, kedua fungsinya Dipakai. Mesin yang belum diverifikasi Supervisor tidak dihitung Tersedia.', 'One Washing Machine has Washing and Spinning but still counts as one asset; while it runs, both functions are In Use. Machines not verified by a Supervisor are never counted Available.')) + ' <a href="' + href('PROD-MACH-001') + '">' + t(L('Lihat mesin', 'View machines')) + '</a></p>', { icon: 'washer' });
  }
  /* 5 · Production Attention (v2.4 §07): the existing attention center; sources without data say so. */
  function secAtt(d) {
    var att = d.att.length ? '<ul class="att-pws">' + d.att.map(function (a) { var x = ATT[a.k]; return '<li><a href="' + href(a.s, a.rec) + '">' + A.chip(x[1], x[0], x[2]) + ' <b class="mono6">' + esc(a.rec) + '</b>' + (a.note != null && a.note !== '' ? ' <small>' + esc(a.note) + '</small>' : '') + '</a></li>'; }).join('') + '</ul>'
      : A.empty(L('Tidak ada yang perlu perhatian.', 'Nothing needs attention.'));
    var ny = d.notYet.length ? '<p class="muted sm-pws">' + t(L('Belum punya sumber data (tidak ditampilkan angkanya): ', 'No data source yet (no number shown): ')) + d.notYet.map(function (x) { return t(NOT_YET[x]); }).join(' · ') + '</p>' : '';
    return card(L('Perlu perhatian', 'Production Attention'), att + ny, { icon: 'alert', count: d.att.length });
  }

  /* 6 + 7 · My Performance Overview and My Contribution by Workflow, one shared period (v2.5 §06) */
  var WHY = {
    task: L('menunggu model tugas (Take/Pause/kolaborasi)', 'waiting for the task model (take/pause/collaborative)'),
    att: L('menunggu Global Attendance', 'waiting for Global Attendance'),
    'D-1': L('formula menunggu Human Growth (D-1)', 'formula waiting for Human Growth (D-1)'),
    'D-2': L('formula menunggu Human Growth (D-2)', 'formula waiting for Human Growth (D-2)'),
    'D-3': L('formula menunggu Human Growth (D-3)', 'formula waiting for Human Growth (D-3)')
  };
  var ERR = { missing: L('Isi tanggal mulai dan tanggal akhir.', 'Fill in the start and end date.'), order: L('Tanggal mulai tidak boleh sesudah tanggal akhir.', 'The start date cannot be after the end date.'), long: L('Rentang maksimal 366 hari.', 'The range can be at most 366 days.') };
  function periodBar(per, q) {
    var opts = W.PERIODS.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === per.key ? ' selected' : '') + '>' + t(p[1]) + '</option>'; }).join('');
    var custom = per.key === 'custom';
    return '<form class="pf-pws" data-pws-period="1"><label class="pf-f"><span>' + t(L('Periode kinerja', 'Performance period')) + '</span><select name="p">' + opts + '</select></label>' +
      '<span class="pf-dates"' + (custom ? '' : ' hidden') + '><label class="pf-f"><span>' + t(L('Tanggal mulai', 'Start date')) + '</span><input type="date" name="from" value="' + esc(q.from || '') + '" max="' + esc(per.to) + '"></label>' +
      '<label class="pf-f"><span>' + t(L('Tanggal akhir', 'End date')) + '</span><input type="date" name="to" value="' + esc(q.to || '') + '"></label>' +
      '<button type="submit" class="btn btn-blue">' + ic('check') + '<span>' + t(L('Terapkan', 'Apply')) + '</span></button></span>' +
      '<span class="pf-range">' + ic('calendar') + '<span>' + esc(per.from === per.to ? per.from : per.from + ' – ' + per.to) + '</span></span></form>' +
      (per.err ? note(t(ERR[per.err]) + ' ' + t(L('Sementara ditampilkan: hari ini.', 'Showing today for now.')), 'alert', 'warn') : '') +
      '<p class="muted sm-pws">' + t(L('Filter ini hanya untuk Kinerja Saya dan Kontribusi per Alur Kerja. Tugas, Logistik, Produksi, Mesin dan Perhatian di atas tetap live. Tanggal = tanggal plant, minggu mulai Senin (usulan, menunggu konfirmasi D-6).', 'This filter only applies to My Performance and Contribution by Workflow. Tasks, Logistics, Production, Machines and Attention above stay live. Dates = plant dates, week starts Monday (proposal, waiting for D-6).')) + '</p>';
  }
  function secPerf(q) {
    var pf = W.performance(cx(), { p: q.p, from: q.from, to: q.to }); if (!pf) return '';
    var o = pf.overview, pe = pf.pending;
    function tile(label, v, key, go) { return '<' + (go ? 'a href="' + href(go) + '"' : 'div') + ' class="pt-pws">' + nv(v, v == null ? WHY[pe[key]] : null) + '<span>' + t(label) + '</span></' + (go ? 'a' : 'div') + '>'; }
    var ov = '<div class="pts-pws">' +
      tile(L('Tugas selesai', 'Completed Tasks'), o.completedTasks, 'completedTasks', 'PRD-TSK-001') +
      tile(L('Tugas kolaboratif', 'Collaborative Tasks'), o.collaborativeTasks, 'collaborativeTasks') +
      tile(L('Jam hadir', 'Attendance Hours'), o.attendanceHours, 'attendanceHours') +
      tile(L('Jam produktif', 'Productive Hours'), o.productiveHours, 'productiveHours') +
      tile(L('Sesi kerja', 'Working Sessions'), o.workingSessions, 'workingSessions') +
      tile(L('Kontribusi tugas', 'Task Contribution'), o.taskContribution, 'taskContribution') +
      tile(L('Kontribusi jumlah', 'Quantity Contribution'), o.quantityContribution, 'quantityContribution') +
      tile(L('Utilisasi kerja', 'Work Utilization'), o.workUtilization, 'workUtilization') + '</div>' +
      '<p class="muted sm-pws">' + t(L('Hanya data aktivitas yang tercatat di sistem. Angka tanpa sumber atau tanpa formula yang disetujui ditampilkan N/A, bukan skor. Cuti yang disetujui tidak dihitung sebagai tugas selesai atau jam produktif.', 'Only activity recorded in the system. Numbers without a source or an approved formula show N/A, never a score. Approved leave never counts as a completed task or productive hours.')) + '</p>';
    var head = '<tr><th>' + t(L('Alur Kerja', 'Workflow')) + '</th><th class="num">' + t(L('Tugas saya', 'My tasks')) + '</th><th class="num" title="' + esc(T(L('Tugas yang benar-benar saya ikuti (Mulai atau Gabung), bukan penugasan.', 'Tasks I actually took part in (Start or Join), not assignments.'))) + '">' + t(L('Ikut serta', 'Took part')) + '</th><th class="num">' + t(L('Semua tugas', 'All tasks')) + '</th><th class="num">' + t(L('Qty saya', 'My qty')) + '</th><th class="num">' + t(L('Qty semua', 'All qty')) + '</th><th class="num">' + t(L('Partisipasi', 'Participation')) + '</th><th class="num">' + t(L('Kontribusi qty', 'Qty contribution')) + '</th></tr>';
    var rows = pf.workflows.map(function (w) {
      var u = ' <small>' + esc(T(w.unit)) + '</small>';
      return '<tr><td><b>' + t(w.n) + '</b></td><td class="num">' + w.myTasks + '</td>' + (w.myJoined == null ? '<td class="num na-pws">' + t(NA) + '</td>' : '<td class="num">' + w.myJoined + '</td>') + '<td class="num">' + w.allTasks + '</td><td class="num">' + esc(A.fmt.num(w.myQty, w.myQty % 1 ? 1 : 0)) + u + '</td><td class="num">' + esc(A.fmt.num(w.allQty, w.allQty % 1 ? 1 : 0)) + u + '</td>' +
        '<td class="num na-pws" title="' + esc(t(WHY['D-1'])) + '">' + t(NA) + '</td><td class="num na-pws" title="' + esc(t(WHY['D-2'])) + '">' + t(NA) + '</td></tr>';
    }).join('');
    var contrib = '<div class="tblw"><table class="tbl wf-pws"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted sm-pws">' + t(L('Delapan alur kerja, termasuk Penjemputan, Penyimpanan & Persiapan dan Penyerahan & Pengiriman. "Semua" = alur kerja, periode dan plant yang sama. Satu langkah selesai = satu tugas; output fisik dihitung sekali per langkah dan tidak digandakan. Persentase per alur kerja tidak dijumlahkan menjadi satu skor. Partisipasi dan kontribusi jumlah menunggu formula Human Growth (D-1, D-2).', 'Eight workflows, including Pickup, Storage & Staging and Dispatch & Delivery. "All" = same workflow, period and plant. One completed step = one task; physical output counts once per step and is never doubled. Workflow percentages are never added into one score. Participation and quantity contribution wait for the Human Growth formula (D-1, D-2).')) + '</p>' +
      (can('perf.self') ? '<p class="sm-pws"><a href="' + href('PERF-001') + '">' + ic('star') + ' ' + t(L('Buka Kinerja Saya (My Kinerja)', 'Open My Performance')) + '</a></p>' : '');
    return periodBar(pf.period, q) + card(L('Ringkasan Kinerja Saya', 'My Performance Overview'), ov, { icon: 'star' }) + card(L('Kontribusi Saya per Alur Kerja', 'My Contribution by Workflow'), contrib, { icon: 'layers' });
  }

  /* ================= PRD-TSK-001 My Tasks (NV-P02) ================= */
  var DONE = { rcv: L('Diterima', 'Received'), wgt: L('Ditimbang', 'Weighed'), sort: L('Disortir', 'Sorted'), batch: L('Batch dibuat', 'Batch created'), 'ho.t1t2': L('Serah Terima ke Pencucian', 'Handover to Washing'),
    'wash.end': L('Cuci selesai', 'Wash done'), 'dry.end': L('Kering selesai', 'Dry done'), 'ho.t2t3.sent': L('Dikirim ke Penyelesaian', 'Sent to Finishing'), 'fin.end': L('Penyelesaian selesai', 'Finishing done'),
    qc: L('QC lulus', 'QC passed'), 'qc.fail': L('QC ada masalah', 'QC issue'), packed: L('Pengemasan selesai', 'Packed'), rtd: L('Siap kirim', 'Ready to deliver'), 'ho.t2t3': L('Diterima dari Pencucian', 'Accepted from Washing'), 'ho.t3log.sent': L('Diserahkan ke pengiriman', 'Handed to delivery') };
  /* NP-JFRESH-PROD-NAV-STORAGE-001: a row opens the selected work itself (W.destOf), with the record and the
     action in the route. Only references travel; the destination reads the record again and the router checks
     permission and scope. Workflow filter + status tab are kept when coming back (Section 14). */
  var WFN = {}; (W.WF || []).forEach(function (w) { WFN[w[0]] = w; });
  var DUE = { overdue: ['crit', L('Jadwal Terlewat', 'Schedule Overdue')], today: ['warn', L('Jadwal Hari Ini', 'Scheduled Today')] };
  function goHref(x, extra) { var g = x.go || { s: x.s, q: null }; return href(g.s, x.rec, Object.assign({}, g.q || {}, extra || {})); }
  function head2(x) {
    var chips = P.priC(x.pri) + (x.due ? A.chip(DUE[x.due][0], DUE[x.due][1], 'bell') : '');
    var nm = x.clN || (x.cl ? A.cname(x.cl) : '');
    return '<div class="wc8"><div class="wc8-h"><b class="wc8-t">' + esc(nm) + '</b>' + chips + '</div>' + (x.propN && x.propN !== nm ? '<div class="wc8-s"><span class="wc8-p">' + esc(x.propN) + '</span></div>' : '') +
      '<div class="wc8-ids"><span class="wc8-r"><span>' + t(L('Nota', 'Nota')) + '</span> <b class="mono6">' + esc(x.rec) + '</b></span></div></div>';
  }
  function row2(x, right, tab) {
    var b = x.kind === 'batch' ? E.batch(x.rec) : null, w = WFN[x.wf];
    var hd = x.kind === 'batch' || x.kind === 'rcv'
      ? P.custHead({ cl: x.cl, prop: x.prop, batch: b ? x.rec : null, rec: b ? null : x.rec, recLabel: L('Penerimaan', 'Receiving'), nota: b || (x.kind === 'rcv' && E.rcv ? E.rcv(x.rec) : null), chips: P.priC(x.pri) + (x.rw ? A.chip('appr', L('Pengerjaan Ulang', 'Rework'), 'refresh') : '') + (b ? P.slaC(b) : '') })
      : head2(x);
    var meta = [];
    if (x.kind === 'stg' && x.rack && window.JFSTG) { var rk = window.JFSTG.rack(x.rack); meta.push('<span class="tsk-rk">' + ic('layers') + t(L('Rak ', 'Rack ')) + '<b class="mono6">' + esc(rk ? rk.code : x.rack) + '</b></span>'); }
    if (x.kind === 'stg' && x.pkgs) meta.push('<span>' + x.pkgs + ' ' + t(L('paket', 'packages')) + (x.qty ? ' · ' + P.pcs(x.qty) : '') + '</span>');
    if (x.kind === 'stg' && x.sched) meta.push('<span>' + ic('calendar') + esc(x.sched) + '</span>');
    if ((x.kind === 'pickup' || x.kind === 'dlv') && x.win) meta.push('<span>' + ic('clock') + esc(x.win.join('–')) + '</span>');
    if (qtyLine(x)) meta.push('<span>' + qtyLine(x) + '</span>');
    return '<a class="q8 tsk-row" data-tsk="' + esc(x.kind + '|' + x.rec) + '" href="' + goHref(x, { from: 'tsk', tk: x.sig || null, tt: tab || null }) + '"><span class="q8-i">' + ic(w ? w[2] : (x.kind === 'rcv' ? 'inbox' : 'package')) + '</span>' +
      '<span class="q8-b">' + hd + '<span class="q8-m">' + (w ? '<span class="tsk-wf">' + t(w[1]) + '</span>' : '') + '<span><b>' + t(x.act || x.why || L('', '')) + '</b></span>' + meta.join('') + '</span></span>' +
      (right || '') + ic('chevr', 'q8-go') + '</a>';
  }
  function list2(items, empty, tab, right) { return items.length ? '<div class="ql8">' + items.map(function (x) { return row2(x, right ? right(x) : '', tab); }).join('') + '</div>' : A.empty(empty); }
  function wfBar(m, wf, tab) {
    var all = m.available.concat(m.active, m.hold), n = {}; all.forEach(function (x) { n[x.wf] = (n[x.wf] || 0) + 1; });
    var items = [['', L('Semua', 'All'), 'clipboard', all.length]].concat((W.WF || []).map(function (w) { return [w[0], w[1], w[2], n[w[0]] || 0]; }));
    return '<nav class="tsk-wfb" aria-label="' + esc(T(L('Alur kerja', 'Workflow'))) + '">' + items.map(function (x) {
      var on = (wf || '') === x[0];
      return '<a href="' + href('PRD-TSK-001', null, { tab: tab || null, wf: x[0] || null }) + '" aria-pressed="' + on + '"' + (on ? ' aria-current="true"' : '') + '>' + ic(x[2]) + '<span>' + t(x[1]) + '</span><b class="num">' + x[3] + '</b></a>';
    }).join('') + '</nav>';
  }
  V['PRD-TSK-001'] = {
    title: function () { return L('Tugas Saya', 'My Tasks'); },
    render: function (c) {
      var m = (W.myTasksAll || W.myTasks)(cx()), tab = (c.q && c.q.tab) || '', wf = (c.q && c.q.wf) || '';
      function f(a) { return wf ? a.filter(function (x) { return x.wf === wf; }) : a; }
      var av = f(m.available), ac = f(m.active), ho = f(m.hold), dn = f(m.done);
      var body;
      if (tab === 'active') body = list2(ac, L('Tidak ada pekerjaan yang sedang berjalan.', 'Nothing is running.'), tab, function (x) { return x.mine ? A.chip('ok', L('Saya', 'Me'), 'user') : (x.op ? '<small class="who-pws">' + P.first(x.op) + '</small>' : ''); });
      else if (tab === 'hold') body = list2(ho, L('Tidak ada pekerjaan yang ditahan.', 'Nothing is on hold.'), tab);
      else if (tab === 'done') body = dn.length ? '<ol class="tl8">' + dn.map(function (x) { return '<li><span class="tl8-t num">' + P.hm(x.at) + '</span><span class="tl8-ic">' + ic('checkc') + '</span><span class="tl8-b"><a class="tsk-done" data-tsk="done|' + esc(x.rec) + '" href="' + goHref(x, { from: 'tsk', ro: '1', tt: 'done' }) + '"><b>' + t(DONE[x.k] || L(x.k, x.k)) + '</b> · <span class="mono6">' + esc(x.rec) + '</span></a></span></li>'; }).join('') + '</ol>'
        : A.empty(L('Belum ada pekerjaan yang Anda selesaikan hari ini.', 'You have not finished any work today yet.'));
      else body = list2(av, L('Tidak ada pekerjaan di antrean.', 'No work in the queue.'), tab);
      return A.pageHead(null, t(L('Pilih satu pekerjaan untuk langsung membukanya. Membuka tugas tidak memulai pekerjaan.', 'Pick one task to open it directly. Opening a task never starts the work.'))) +
        tabs([['', L('Tersedia', 'Available'), 'clipboard', av.length], ['active', L('Sedang Berjalan', 'In Progress'), 'refresh', ac.length], ['hold', L('Ditahan', 'On Hold'), 'pause', ho.length], ['done', L('Selesai Hari Ini', 'Completed Today'), 'checkc', dn.length]], tab, 'tab', { def: '' }) +
        wfBar(m, wf, tab) +
        card(L('Daftar', 'List'), body, { icon: 'clipboard' });
    },
    after: function () {
      // Remember where the list was, so Back to My Tasks returns to the same tab, filter and position (Section 14).
      document.querySelectorAll('#view [data-tsk]').forEach(function (a) {
        a.addEventListener('click', function () { if (window.JFTSKNAV) window.JFTSKNAV.remember(location.hash, window.scrollY); });
      });
      if (window.JFTSKNAV) window.JFTSKNAV.restoreScroll();
    }
  };
})();
