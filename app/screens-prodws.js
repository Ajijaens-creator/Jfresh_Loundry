/* JFRESH OS — Production Workspace screens · JF-IMP-PROD-001 Phase 01 (demo, Beta only).
   PRD-HOM-001 Dashboard (NV-P01) and PRD-TSK-001 My Tasks (NV-P02) for the single `production` role.
   Both only READ: numbers come from the production engine (JFPROD) through JFPRODWS, and every
   action opens the existing stage screen, which checks permission and writes the audit itself.
   Nothing here is invented: a Section 09 card without a data source says "belum tersedia". */
(function () {
  var A = window.JFAPP, W = window.JFPRODWS, E = window.JFPROD, H = A && A.P5, P = A && A.P8;
  if (!A || !W || !E || !H || !P) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, href = A.href;
  var card = H.card, note = H.note, tabs = H.tabs;
  A.addParents({ 'PRD-HOM-001': [], 'PRD-TSK-001': [] });
  function cx() { return A.ctx(); }
  function demoNote() { return note(t(L('Data demo di browser ini, bukan data asli. Tidak ada yang dikirim ke server.', 'Demo data in this browser, not real data. Nothing is sent to a server.')), 'monitor', 'info'); }
  function who(rec) { return '<small>' + P.cname(rec.cl) + (rec.prop ? ' · ' + P.pname(rec.prop) : '') + '</small>'; }
  function qtyLine(x) { return [x.qty != null ? P.pcs(x.qty) : null, x.kg != null ? P.kg(x.kg) : null].filter(Boolean).join(' · '); }
  function row(x, right) {
    var b = x.kind === 'batch' ? E.batch(x.rec) : null;
    return '<a class="q8" href="' + href(x.s, x.rec) + '"><span class="q8-i">' + ic(x.kind === 'rcv' ? 'inbox' : 'package') + '</span>' +
      '<span class="q8-b"><span class="q8-h"><b class="mono6">' + esc(x.rec) + '</b>' + P.priC(x.pri) + (x.rw ? A.chip('appr', L('Rework', 'Rework'), 'refresh') : '') + (b ? P.slaC(b) : '') + '</span>' +
      '<span class="q8-m"><span>' + t(x.act || x.why || L('', '')) + '</span>' + (qtyLine(x) ? '<span>' + qtyLine(x) + '</span>' : '') + '</span>' + who(x) + '</span>' +
      (right || '') + ic('chevr', 'q8-go') + '</a>';
  }
  function list(items, empty, right) { return items.length ? '<div class="ql8">' + items.map(function (x) { return row(x, right ? right(x) : ''); }).join('') + '</div>' : A.empty(empty); }

  /* ================= PRD-HOM-001 Dashboard (NV-P01) ================= */
  var ATT = {
    qty: [L('Quantity Discrepancy Hold', 'Quantity Discrepancy Hold'), 'crit', 'scale'], hold: [L('Batch ditahan', 'Batch on hold'), 'crit', 'pause'],
    mach: [L('Machine Breakdown', 'Machine Breakdown'), 'crit', 'wrench'], damage: [L('Damaged Linen / klaim', 'Damaged Linen / claim'), 'warn', 'alert'],
    missing: [L('Missing Linen', 'Missing Linen'), 'warn', 'alert'], sla: [L('SLA Attention', 'SLA Attention'), 'warn', 'clock'],
    storage: [L('Storage Reminder', 'Storage Reminder'), 'warn', 'layers'], stgqc: [L('Stored Package QC Issue', 'Stored Package QC Issue'), 'warn', 'alert']
  };
  var NOT_YET = {
    stored: L('Stored Orders / Stored Packages', 'Stored Orders / Stored Packages'), putaway: L('Waiting Put Away, Ready Collection', 'Waiting Put Away, Ready Collection'),
    storage: L('Storage Reminder, jadwal storage', 'Storage Reminder, storage schedule'), stockHold: L('Stock Hold chemical, parfum, bahan packing', 'Chemical, perfume, packing material Stock Hold'),
    recurring: L('Recurring Pickup menunggu konfirmasi', 'Recurring Pickup waiting for confirmation')
  };
  V['PRD-HOM-001'] = {
    title: function () { return L('Dashboard', 'Dashboard'); },
    render: function () {
      var d = W.dashboard(cx());
      if (!d) return A.empty(L('Dashboard Production tidak tersedia untuk akun ini.', 'The Production dashboard is not available for this account.'));
      var k = d.kpi;
      var att = d.att.length ? '<ul class="att-pws">' + d.att.map(function (a) { var x = ATT[a.k]; return '<li><a href="' + href(a.s, a.rec) + '">' + A.chip(x[1], x[0], x[2]) + ' <b class="mono6">' + esc(a.rec) + '</b>' + (a.note != null && a.note !== '' ? ' <small>' + esc(a.note) + '</small>' : '') + '</a></li>'; }).join('') + '</ul>'
        : A.empty(L('Tidak ada yang perlu perhatian.', 'Nothing needs attention.'));
      return P.hello(t(L('Production · semua tahap dalam satu workspace', 'Production · every stage in one workspace'))) + demoNote() +
        card(L('Tugas', 'Tasks'), P.bigCount([
          { k: L('Tugas tersedia', 'Available tasks'), v: k.available, icon: 'clipboard', go: 'PRD-TSK-001' },
          { k: L('Sedang berjalan', 'Active'), v: k.active, icon: 'refresh', go: 'PRD-TSK-001', qs: { tab: 'active' } },
          { k: L('Selesai oleh saya hari ini', 'Done by me today'), v: k.done, icon: 'checkc', go: 'PRD-TSK-001', qs: { tab: 'done' }, tone: k.done ? 'ok' : '' }
        ]), { icon: 'clipboard' }) +
        card(L('Produksi', 'Production'), P.bigCount([
          { k: L('Pickup hari ini belum selesai', 'Pickups today not done'), v: k.pickup, icon: 'package', go: 'DRIVER-MOB-001' },
          { k: L('Sedang diproses', 'Active production'), v: k.production, icon: 'washer', go: 'HOM-T2-001' },
          { k: L('Pending Finishing', 'Pending Finishing'), v: k.finQ, icon: 'iron', go: 'PROD-FIN-001' },
          { k: L('Antrean QC', 'QC queue'), v: k.qcQ, icon: 'search', go: 'PROD-QC-001' },
          { k: L('Antrean Packing', 'Packing queue'), v: k.packQ, icon: 'package', go: 'PROD-PACK-001' },
          { k: L('Siap kirim', 'Ready delivery'), v: k.ready, icon: 'truck', go: 'PROD-READY-001', tone: k.ready ? 'ok' : '' },
          { k: L('Mesin tersedia', 'Machines available'), v: k.machAvail + '/' + k.machTotal, icon: 'washer', go: 'PROD-MACH-001', tone: k.machAvail < k.machTotal ? 'warn' : '' },
          { k: L('Masalah terbuka', 'Open issues'), v: k.issues, icon: 'alert', go: 'PROD-ISSUE-002', tone: k.issues ? 'crit' : '' }
        ]), { icon: 'factory' }) +
        (k.putaway != null ? card(L('Storage & Staging', 'Storage & Staging'), P.bigCount([
          { k: L('Menunggu Put Away', 'Waiting Put Away'), v: k.putaway, icon: 'package', go: 'STG-001', qs: { tab: 'put' }, tone: k.putaway ? 'warn' : '' },
          { k: L('Order tersimpan', 'Stored orders'), v: k.storedOrders, icon: 'layers', go: 'STG-001', qs: { tab: 'stored' } },
          { k: L('Paket di rak', 'Packages on racks'), v: k.storedPkgs, icon: 'layers', go: 'STG-001', qs: { tab: 'map' } }
        ]), { icon: 'layers' }) : '') +
        card(L('Perlu perhatian', 'Attention Center'), att, { icon: 'alert', count: d.att.length }) +
        (d.notYet.length ? card(L('Belum tersedia', 'Not available yet'), '<p class="muted">' + t(L('Kartu ini belum punya sumber data, jadi tidak ditampilkan angkanya:', 'These cards have no data source yet, so no number is shown:')) + '</p><ul class="nyet-pws">' +
          d.notYet.map(function (x) { return '<li>' + t(NOT_YET[x]) + '</li>'; }).join('') + '</ul><p class="muted">' + t(L('Konsumsi material (chemical, parfum, packing) dan recurring pickup menyusul di fase berikutnya.', 'Material consumption (chemical, perfume, packing) and recurring pickup come in later phases.')) + '</p>', { icon: 'info' }) : '');
    }
  };

  /* ================= PRD-TSK-001 My Tasks (NV-P02) ================= */
  var DONE = { rcv: L('Diterima', 'Received'), wgt: L('Ditimbang', 'Weighed'), sort: L('Disortir', 'Sorted'), batch: L('Batch dibuat', 'Batch created'), 'ho.t1t2': L('Handover ke Washing', 'Handover to Washing'),
    'wash.end': L('Cuci selesai', 'Wash done'), 'dry.end': L('Kering selesai', 'Dry done'), 'ho.t2t3.sent': L('Dikirim ke Finishing', 'Sent to Finishing'), 'fin.end': L('Finishing selesai', 'Finishing done'),
    qc: L('QC lulus', 'QC passed'), 'qc.fail': L('QC ada masalah', 'QC issue'), packed: L('Packing selesai', 'Packed'), rtd: L('Siap kirim', 'Ready to deliver'), 'ho.t2t3': L('Diterima dari Washing', 'Accepted from Washing'), 'ho.t3log.sent': L('Diserahkan ke delivery', 'Handed to delivery') };
  V['PRD-TSK-001'] = {
    title: function () { return L('Tugas Saya', 'My Tasks'); },
    render: function (c) {
      var m = W.myTasks(cx()), tab = (c.q && c.q.tab) || '';
      var body;
      if (tab === 'active') body = list(m.active, L('Tidak ada pekerjaan yang sedang berjalan.', 'Nothing is running.'), function (x) { return x.mine ? A.chip('ok', L('Saya', 'Me'), 'user') : (x.op ? '<small class="who-pws">' + P.first(x.op) + '</small>' : ''); });
      else if (tab === 'hold') body = list(m.hold, L('Tidak ada pekerjaan yang ditahan.', 'Nothing is on hold.'));
      else if (tab === 'done') body = m.done.length ? '<ol class="tl8">' + m.done.map(function (x) { return '<li><span class="tl8-t num">' + P.hm(x.at) + '</span><span class="tl8-ic">' + ic('checkc') + '</span><span class="tl8-b"><b>' + t(DONE[x.k] || L(x.k, x.k)) + '</b> · <span class="mono6">' + esc(x.rec) + '</span></span></li>'; }).join('') + '</ol>'
        : A.empty(L('Belum ada pekerjaan yang Anda selesaikan hari ini.', 'You have not finished any work today yet.'));
      else body = list(m.available, L('Tidak ada pekerjaan di antrean.', 'No work in the queue.'));
      return A.pageHead(null, t(L('Pekerjaan per tahap yang bisa Anda kerjakan. Buka satu baris untuk mengerjakannya di layar tahapnya.', 'Work per stage you can do. Open a row to do it on its stage screen.'))) +
        tabs([['', L('Tersedia', 'Available'), 'clipboard', m.available.length], ['active', L('Sedang Berjalan', 'In Progress'), 'refresh', m.active.length], ['hold', L('Ditahan', 'On Hold'), 'pause', m.hold.length], ['done', L('Selesai Hari Ini', 'Completed Today'), 'checkc', m.done.length]], tab, 'tab', { def: '' }) +
        card(L('Daftar', 'List'), body, { icon: 'clipboard' }) +
        note(t(L('Ambil tugas, tugas kolaboratif, kembalikan ke antrean dan pengalihan oleh Supervisor menyusul di Phase 02.', 'Take task, collaborative tasks, return to queue and Supervisor reassignment follow in Phase 02.')), 'info');
    }
  };
})();
