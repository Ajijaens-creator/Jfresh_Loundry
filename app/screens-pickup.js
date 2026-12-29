/* JFRESH OS — Production Portal › Alur Produksi › Pickup (NP-JFRESH-PROD-PICKUP-001 v1.0,
   NV-JFRESH-PROD-PICKUP-001 v1.1, OD-PU-01..12). UI/UX refactoring only, Beta demo.

   Level 01 Work Queue  : #/production/DRIVER-MOB-001            (cards, 4 tabs, search)
   Level 02 Focus Mode  : #/production/DRIVER-MOB-001/<order id>  (one page, stage from stored state)
   Level 03 Completion  : the same Focus Mode once the handover is confirmed.

   Every mutation goes through the existing logistics engine (window.JFLOG): claim, startTrip,
   arrive, savePickup, confirmPickup, returnToPlant, arriveAtPlant, hoConfirm. No new status,
   no new table, no new permission: the four tabs and the seven stages are a view over the
   existing order (o.st), manifest (m.st, m.ho) and trip (t.ret, t.atPlant) states.
   Kept as they were: Clock In gate (JFATT), executor = signed-in account, Vehicle Master and the
   five personal-vehicle reasons, Customer Pickup approval (orderGate), client PIC + signature,
   manifest and bags, two-sided handover with Receiving, history and audit.
   Other portals and roles keep the previous "Hari Ini" page; Production keeps it under ?view=today. */
(function () {
  var A = window.JFAPP, E = window.JFLOG, H = A && A.P5, G = A && A.P7;
  if (!A || !E || !H || !G || !A.V['DRIVER-MOB-001']) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var open = H.open, card = H.card, kv = H.kv, note = H.note, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, num = H.num;
  var cx = G.cx, stC = G.stC, mfC = G.mfC, fail = G.fail, vals = G.vals, opts = G.opts, reach = G.reach, contactOf = G.contactOf, instr = G.instr;
  var photoIn = G.photoIn, photos = G.photos, resetPh = G.resetPh, stepper = G.stepper, choice = G.choice, sigPad = G.sigPad, sigBind = G.sigBind, sigVal = G.sigVal, img = G.img;
  var OLD = V['DRIVER-MOB-001'];

  // Production role (menu Alur Produksi › Pickup). The legacy Driver role keeps its own "Hari Ini" home with deliveries.
  function isProd(c0) { return !!c0 && c0.exp === 'production'; }
  function me(c0) { return (c0 && c0.employee && c0.employee.id) || (E.myDriver ? E.myDriver(c0) : null); }
  function hm(s) { return s ? String(s).slice(11, 16) : '—'; }
  function go(s, rec, q) { A.go(s, rec, q); }
  function toast(msg, tn) { setTimeout(function () { A.toast(msg, tn); }, 260); }
  function attOpen(c0) { var J = window.JFATT, e = me(c0); return J && J.openSession && e ? J.openSession(e) : null; }
  function plantOk(c0, o) { var r = E.recordOf(o.id), pl = c0 && c0.plants; return !r || !r.plant || c0.allPlants || !pl || !pl.length || pl.indexOf(r.plant) >= 0; }
  function loc(o) { return (E.pickupLoc && E.pickupLoc(o)) || { name: E.propName(o.prop), addr: ((E.prop(o.prop) || {}).addr) || '' }; }
  function bagsEst(o) { return o.bags != null ? o.bags : null; }
  function bagsAct(o, m) { return m ? m.bags + ' bag' + (m.cont ? ' + ' + m.cont + ' container' : '') : o.exec ? o.exec.bags + ' bag' : null; }
  function srcTxt(o) { var x = E.SRC && E.SRC[o.src]; return x ? t(Array.isArray(x[0]) ? x[0] : x) : ''; }

  /* ---------- Presentation grouping (no backend status is added) ----------
     wait = Menunggu      : requested / scheduled, no executor yet, today, in the account's plant scope (JFLOG.claimable)
     run  = Dalam Proses  : assigned, ready, ontheway, arrived, inprogress, issue, or completed with the manifest still in transit
     ho   = Serah Terima  : completed, manifest arrived at the plant / handover difference / handed by the pickup employee
     done = Selesai       : manifest handed or received (order atplant / received) */
  var TABS = [['wait', L('Menunggu', 'Waiting'), 'clock'], ['run', L('Dalam Proses', 'In Progress'), 'truck'], ['ho', L('Serah Terima', 'Handover'), 'filecheck'], ['done', L('Selesai', 'Completed'), 'checkc']];
  function groupOf(o) {
    if (o.kind !== 'pickup' || o.st === 'cancelled' || o.st === 'draft') return null;
    if (!o.trip) return E.CLAIM_ST.indexOf(o.st) >= 0 ? 'wait' : null;
    if (o.st === 'atplant' || o.st === 'received') return 'done';
    var m = E.mfOf(o.id);
    if (o.st === 'completed' && m) {
      if (m.st === 'handed' || m.st === 'received') return 'done';
      if (m.st === 'arrived' || m.st === 'discrepancy' || (m.ho && m.ho.drv)) return 'ho';
    }
    return 'run';
  }
  function pickups(c0) {
    return E.state().orders.filter(function (o) {
      if (o.kind !== 'pickup' || !plantOk(c0, o)) return false;
      var g = groupOf(o); if (!g) return false;
      if (g === 'wait') return o.date === E.TODAY;
      return o.date === E.TODAY || g !== 'done';
    });
  }

  /* ---------- Focus Mode stage (rebuilt from stored state on every render: refresh / re-login safe) ---------- */
  var STAGES = [['prep', L('Persiapan', 'Preparation')], ['go', L('Menuju Pelanggan', 'To Customer')], ['pick', L('Pengambilan Cucian', 'Collecting Laundry')], ['back', L('Kembali ke Plant', 'Back to Plant')],
    ['plant', L('Tiba di Plant', 'At the Plant')], ['wait', L('Menunggu Penerimaan', 'Awaiting Receiving')], ['done', L('Selesai', 'Completed')]];
  function stageOf(o) {
    if (!o.trip) return 'claim';
    if (o.st === 'issue') return 'issue';
    if (o.st === 'assigned' || o.st === 'ready') return 'prep';
    if (o.st === 'ontheway') return 'go';
    if (o.st === 'arrived' || o.st === 'inprogress') return 'pick';
    if (o.st === 'atplant' || o.st === 'received') return 'done';
    var m = E.mfOf(o.id); if (!m) return 'pick';
    if (m.st === 'handed' || m.st === 'received') return 'done';
    if (m.st === 'discrepancy') return 'diff';
    if (m.ho && m.ho.drv) return 'wait';
    if (m.st === 'arrived') return 'plant';
    return 'back';
  }
  function progress(stg) {
    var map = { claim: 0, prep: 0, go: 1, pick: 2, issue: 2, back: 3, plant: 4, diff: 5, wait: 5, done: 6 }, k = map[stg] != null ? map[stg] : 0;
    return '<ol class="pu-prog" aria-label="' + esc(T(L('Tahap penjemputan', 'Pickup stage'))) + '">' + STAGES.map(function (s, i) {
      return '<li class="' + (i < k || (stg === 'done' && i === k) ? 'is-done' : i === k ? 'is-cur' : '') + '"' + (i === k ? ' aria-current="step"' : '') + '><i>' + (i < k || (stg === 'done' && i === k) ? ic('check') : i + 1) + '</i><span>' + t(s[1]) + '</span></li>';
    }).join('') + '</ol>';
  }

  /* ---------- Clock In ---------- */
  function clockBar(c0) {
    var s = attOpen(c0), cr = E.driver(me(c0)), sk = cr && cr.shiftKey;
    var shift = sk && sk !== 'libur' ? ' · ' + t(L('Shift ', 'Shift ')) + esc(sk.charAt(0).toUpperCase() + sk.slice(1)) : '';
    if (s) return '<p class="pu-clk is-on">' + ic('checkc') + '<span><b>' + t(L('Sudah Mulai Operasional', 'Checked In')) + '</b> · ' + esc(c0.name || '') + shift + ' · ' + t(L('sejak ', 'since ')) + esc(hm(s.inAt)) + '</span></p>';
    return '';
  }
  function pws() { return !!(document.body && document.body.hasAttribute('data-pws')); }
  function clockGuard(c0) {
    if (attOpen(c0)) return '';
    // NP-JFRESH-PROD-UX-003 v1.2 §5.1: in the Production workspace the same blocker as one compact line with its action.
    if (pws()) return '<section class="card pu-guard pu-guard-s" role="alert">' + ic('clock') + '<p><b>' + t(L('Belum Mulai Operasional', 'Not checked in')) + '</b> · ' + t(L('Ambil Tugas belum bisa dipakai.', 'Claim Task is not available yet.')) + '</p>' +
      (open('ATT-001') ? A.btn('primary', L('Mulai Operasional', 'Operational Check In'), 'clock', { go: 'ATT-001', cls: 'pu-btn pu-guard-b' }) : '') + '</section>';
    return '<section class="card pu-guard" role="alert">' + ic('clock') + '<div><h2>' + t(L('Anda belum Mulai Operasional', 'You have not checked in')) + '</h2><p>' + t(L('Lakukan Mulai Operasional sebelum mengambil pekerjaan Penjemputan. Ambil Tugas belum bisa dipakai.', 'Clock in before taking a Pickup task. Claim Task is not available yet.')) + '</p>' +
      (open('ATT-001') ? A.btn('primary', L('Mulai Operasional Sekarang', 'Check In Now'), 'clock', { go: 'ATT-001', cls: 'pu-btn' }) : '') + '</div></section>';
  }

  // NP v1.2 §3.1: one status per context. "Terjadwal" as order source next to a "Terjadwal" status chip says it twice.
  function sameAsSt(o) { var x = String(stC(o) || '').replace(/<[^>]*>/g, '').trim().toLowerCase(); return !!x && x === String(srcTxt(o)).trim().toLowerCase(); }
  /* ---------- Level 01 · Work Queue ---------- */
  function wcard(c0, o, g) {
    var l = loc(o), m = E.mfOf(o.id), tr = E.tripOf(o), mine = !!tr && tr.drv === me(c0), est = bagsEst(o), act = bagsAct(o, m);
    var gate = g === 'wait' && E.orderGate ? E.orderGate(o) : null, clk = !!attOpen(c0);
    var s = [o.id, m && m.id, E.clientName(o.cl), E.propName(o.prop), l.name, l.addr].filter(Boolean).join(' ').toLowerCase();
    var bag = g === 'wait' || act == null ? (est != null ? t(L('Estimasi: ', 'Estimate: ')) + '<b class="num">' + est + '</b> bag' : t(E.bagsLabel(o))) : t(L('Aktual: ', 'Actual: ')) + '<b class="num">' + esc(act) + '</b>';
    var btn;
    if (g === 'wait') btn = gate ? '<p class="pu-hint">' + ic('lock') + t(gate) + '</p>' + A.btn('primary', L('Ambil Tugas', 'Claim Task'), 'user', { cls: 'pu-btn', act: 'noop' }).replace('<button', '<button disabled')
      : !clk ? A.btn('primary', L('Ambil Tugas', 'Claim Task'), 'user', { cls: 'pu-btn', act: 'noop' }).replace('<button', '<button disabled title="' + esc(T(L('Mulai Operasional dulu', 'Check in first'))) + '"')
      : A.btn('primary', L('Ambil Tugas', 'Claim Task'), 'user', { go: 'DRIVER-MOB-001', rec: o.id, cls: 'pu-btn' });
    else if (!mine) btn = '<p class="pu-hint">' + ic('user') + t(L('Dikerjakan oleh ', 'Handled by ')) + '<b>' + esc(tr ? E.empName(tr.drv) : '—') + '</b></p>' + (g === 'done' && open('EVIDENCE-001') ? A.btn('ghost', L('Lihat Detail', 'View Details'), 'eye', { go: 'EVIDENCE-001', rec: o.id, cls: 'pu-btn2' }) : '');
    else btn = A.btn(g === 'run' ? 'primary' : 'ghost', g === 'run' ? L('Lanjutkan Penjemputan', 'Resume Pickup') : g === 'ho' ? L('Lihat Status Serah Terima', 'View Handover Status') : L('Lihat Detail', 'View Details'), g === 'run' ? 'arrow' : 'eye', { go: 'DRIVER-MOB-001', rec: o.id, cls: g === 'run' ? 'pu-btn' : 'pu-btn2' });
    return '<article class="card pu-card' + (mine && g === 'run' ? ' is-mine' : '') + '" data-s="' + esc(s) + '">' +
      '<div class="pu-card-h"><h3>' + esc(E.clientName(o.cl)) + '</h3>' + stC(o) + '</div>' +
      '<p class="pu-ref"><span class="mono6">' + esc(o.id) + '</span>' + (srcTxt(o) && !sameAsSt(o) ? ' · ' + srcTxt(o) : '') + (o.pri && o.pri !== 'normal' ? ' · <b class="pu-pri">' + t(E.PRI[o.pri][0]) + '</b>' : '') + '</p>' +
      '<ul class="pu-facts"><li>' + ic('pin') + '<span>' + esc(l.name || '') + (l.addr ? ' · ' + esc(l.addr) : '') + '</span></li><li>' + ic('clock') + '<span>' + t(L('Jadwal: ', 'Schedule: ')) + '<b class="num">' + esc(o.win.join('–')) + '</b></span></li><li>' + ic('package') + '<span>' + bag + '</span></li>' +
      (T(o.instr) ? '<li>' + ic('info') + '<span>' + esc(T(o.instr)) + '</span></li>' : '') + '</ul>' +
      '<div class="pu-card-a">' + btn + '</div></article>';
  }
  function queue(c, c0) {
    if (!can('lg.drv.task')) return A.stateCard('noperm', L('Anda tidak punya izin modul Penjemputan.', 'You do not have the Pickup module permission.'), A.backBtn('blue'));
    var list = pickups(c0), by = { wait: [], run: [], ho: [], done: [] }, myE = me(c0);
    list.forEach(function (o) { by[groupOf(o)].push(o); });
    // Existing queue order: time window, then priority (JFLOG.claimable). The employee's own running work first.
    function srt(a, b) { var ma = (E.tripOf(a) || {}).drv === myE ? 0 : 1, mb = (E.tripOf(b) || {}).drv === myE ? 0 : 1; return ma - mb || String(a.win[0]).localeCompare(b.win[0]) || E.priRank(b.pri) - E.priRank(a.pri); }
    Object.keys(by).forEach(function (k) { by[k].sort(srt); });
    var defTab = by.run.some(function (o) { return (E.tripOf(o) || {}).drv === myE; }) ? 'run' : 'wait', tab = by[c.q.tab] ? c.q.tab : defTab;
    var tabs = '<nav class="pu-tabs" role="tablist">' + TABS.map(function (x) {
      return '<a role="tab" href="' + href('DRIVER-MOB-001', null, { tab: x[0] }) + '" aria-selected="' + (x[0] === tab) + '">' + ic(x[2]) + '<span>' + t(x[1]) + '</span><b class="num">' + by[x[0]].length + '</b></a>';
    }).join('') + '</nav>';
    var search = '<label class="pu-search">' + ic('search') + '<input type="search" id="pu-q" value="' + esc(c.q.q || '') + '" placeholder="' + esc(T(L('Cari pelanggan atau nomor penjemputan', 'Search customer or pickup number'))) + '" aria-label="' + esc(T(L('Cari pelanggan atau nomor penjemputan', 'Search customer or pickup number'))) + '"></label>';
    var empty = { wait: L('Tidak ada penjemputan yang menunggu hari ini.', 'No pickup waiting today.'), run: L('Tidak ada penjemputan yang sedang berjalan.', 'No pickup in progress.'), ho: L('Tidak ada penjemputan di tahap serah terima.', 'No pickup at handover.'), done: L('Belum ada penjemputan selesai hari ini.', 'No pickup completed today yet.') };
    var cards = by[tab].length ? '<div class="pu-grid" id="pu-list">' + by[tab].map(function (o) { return wcard(c0, o, tab); }).join('') + '</div><p class="pu-none" id="pu-none" hidden>' + ic('search') + t(L('Tidak ada hasil untuk pencarian ini.', 'No results for this search.')) + '</p>'
      : '<section class="card pu-empty">' + ic(TABS.filter(function (x) { return x[0] === tab; })[0][2]) + '<h2>' + t(L('Tidak Ada Pekerjaan', 'No Tasks Available')) + '</h2><p>' + t(empty[tab]) + '</p></section>';
    var more = E.driverHome && E.driverHome(c0) ? '<p class="pu-more"><a href="' + href('DRIVER-MOB-001', null, { view: 'today' }) + '">' + ic('route') + t(L('Semua stop & trip hari ini (termasuk pengiriman, selesai shift)', 'All stops & today\'s trip (incl. deliveries, end shift)')) + '</a>' +
      (open('PROD-HIS-001') ? ' · <a href="' + href('PROD-HIS-001') + '">' + ic('history') + t(L('Riwayat pekerjaan', 'Work history')) + '</a>' : '') + '</p>' : (open('PROD-HIS-001') ? '<p class="pu-more"><a href="' + href('PROD-HIS-001') + '">' + ic('history') + t(L('Riwayat pekerjaan', 'Work history')) + '</a></p>' : '');
    return '<div class="pu">' + A.pageHead(L('Penjemputan', 'Pickup'), t(L('Pengambilan cucian pelanggan', 'Collecting customer laundry'))) + clockBar(c0) + clockGuard(c0) + tabs + search + cards + more + '</div>';
  }

  /* ---------- Level 02 · Focus Mode ---------- */
  function head(o, stg) {
    var l = loc(o);
    return '<section class="card pu-fh"><p class="pu-ref"><span class="mono6">' + esc(o.id) + '</span>' + (srcTxt(o) ? ' · ' + srcTxt(o) : '') + ' ' + stC(o) + '</p><h1>' + esc(E.clientName(o.cl)) + '</h1>' +
      (l.name && l.name !== E.clientName(o.cl) ? '<p class="pu-sub">' + esc(l.name) + '</p>' : '') + progress(stg) + '</section>';
  }
  function issueLink(o) { return open('ISSUE-001') ? '<div class="pu-sec">' + A.btn('ghost', L('Laporkan Kendala', 'Report Issue'), 'alert', { go: 'ISSUE-001', rec: o.id, cls: 'pu-btn2 pu-issue' }) + '</div>' : ''; }
  function cta(btn) { return '<div class="pu-cta">' + btn + '</div>'; }
  function backQ() { return A.btn('ghost', L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { go: 'DRIVER-MOB-001', cls: 'pu-btn2' }); }

  function vehCards(c0, o, cur) {
    if (cur) return '<section class="card pu-box"><h2>' + ic('truck') + t(L('Kendaraan', 'Vehicle')) + '</h2><div class="pu-veh"><label class="pu-v is-sel is-lock"><input type="radio" name="vk" value="cur" checked><span class="pu-v-i">' + ic('truck') + '</span><b>' + esc(E.vehName(cur.veh)) + '</b><small>' + t(L('Kendaraan trip Anda hari ini', 'Your trip vehicle today')) + '</small></label></div></section>';
    var ops = E.opVehicles(c0), pvs = E.pvOptions(c0).filter(function (x) { return x.s.st === 'available'; });
    var cards = ops.map(function (x) {
      var st = E.VEH_ST[x.s.st], off = x.s.st !== 'available';
      return '<label class="pu-v' + (off ? ' is-off' : '') + '"><input type="radio" name="vk" value="op:' + esc(x.v.id) + '"' + (off ? ' disabled' : '') + '><span class="pu-v-i">' + ic('truck') + '</span><b>' + esc(x.v.n || x.v.id) + '</b><small>' + esc(x.v.plate || '') + '</small>' + A.chip(st[1], st[0]) + '</label>';
    }).join('');
    cards += '<label class="pu-v pu-v-pv"><input type="radio" name="vk" value="pv"><span class="pu-v-i">' + ic('user') + '</span><b>' + t(L('Motor Pribadi', 'Personal Motorcycle')) + '</b><small>' + t(L('Pilih pemilik dan alasan', 'Choose owner and reason')) + '</small></label>';
    var pv = '<div id="pu-pv" class="pu-pv" hidden>' +
      fld(L('Motor milik', 'Motorcycle owner'), pvs.length ? sel('owner', [['', L('— Pilih pemilik motor —', '— Choose the owner —')]].concat(pvs.map(function (x) { return [x.owner, [x.n, x.n]]; })), '') : '<span class="pu-hint">' + t(L('Tidak ada staf yang sedang bekerja (sudah Mulai Operasional) dengan motor yang bisa dipilih.', 'No working staff (Clock In) with a motorcycle to choose.')) + '</span>', { req: true, wide: true }) +
      fld(L('Alasan menggunakan motor pribadi', 'Reason for using a personal motorcycle'), choice('pvr', Object.keys(E.PV_REASONS).map(function (k) { return [k, E.PV_REASONS[k]]; }), '', { cls: 'ch7-w' }), { req: true, wide: true }) + '</div>';
    return '<section class="card pu-box"><h2>' + ic('truck') + t(L('Pilih Kendaraan', 'Select Vehicle')) + '</h2><div class="pu-veh" role="radiogroup">' + cards + '</div>' + pv + '</section>';
  }
  function selOf(f) {
    var v = vals(f), k = v.vk || '';
    if (k === 'cur') return { cur: true };
    if (k === 'pv') return { kind: 'pv', owner: v.owner || '', reason: v.pvr || '' };
    return { kind: 'op', veh: k.indexOf('op:') === 0 ? k.slice(3) : '' };
  }

  function sClaim(c0, o) {
    var gate = E.orderGate ? E.orderGate(o) : null, cur = E.driverTrip ? E.driverTrip(me(c0)) : null; if (cur && cur.st === 'done') cur = null;
    if (!plantOk(c0, o)) return A.stateCard('noperm', E.MSG.scope || L('Data ini di luar scope Anda.', 'This record is outside your scope.'), backQ());
    if (E.CLAIM_ST.indexOf(o.st) < 0 || o.date !== E.TODAY) return A.stateCard('warning', L('Tugas ini tidak tersedia lagi.', 'This task is no longer available.'), backQ());
    var l = loc(o), est = bagsEst(o);
    return head(o, 'claim') + clockGuard(c0) +
      '<section class="card pu-box"><ul class="pu-facts pu-facts-l"><li>' + ic('pin') + '<span>' + esc(l.name || '') + (l.addr ? ' · ' + esc(l.addr) : '') + '</span></li><li>' + ic('clock') + '<span>' + t(L('Jadwal: ', 'Schedule: ')) + '<b class="num">' + esc(o.win.join('–')) + '</b></span></li><li>' + ic('package') + '<span>' + (est != null ? t(L('Estimasi: ', 'Estimate: ')) + '<b class="num">' + est + '</b> bag' : t(E.bagsLabel(o))) + '</span></li></ul>' + instr(o) + '</section>' +
      (gate ? note(t(gate), 'lock', 'warn') : '') +
      '<form id="pu-f" onsubmit="return false">' + vehCards(c0, o, cur) + '</form>' +
      '<ul class="cv7" id="pu-chk" aria-live="polite"></ul>' +
      '<p class="pu-hint">' + ic('user') + t(L('Pelaksana dicatat otomatis atas nama akun login: ', 'The executor is recorded automatically under the signed-in account: ')) + '<b>' + esc(E.empName(me(c0))) + '</b></p>' +
      cta(A.btn('primary', L('Ambil Tugas', 'Claim Task'), 'user', { act: 'claim', val: o.id, cls: 'pu-btn', id: 'pu-go' })) + '<div class="pu-sec">' + backQ() + '</div>';
  }
  function sPrep(c0, o) {
    var tr = E.tripOf(o), v = tr && tr.vinfo, busy = E.curOrder(tr);
    return head(o, 'prep') + '<section class="card pu-box"><h2>' + ic('truck') + t(L('Kendaraan', 'Vehicle')) + '</h2><div class="pu-veh"><div class="pu-v is-sel is-lock"><span class="pu-v-i">' + ic(v && v.kind === 'pv' ? 'user' : 'truck') + '</span><b>' + esc(E.vehName(tr.veh)) + '</b>' +
      (v && v.kind === 'pv' ? '<small>' + t(L('Alasan: ', 'Reason: ')) + t(E.PV_REASONS[v.reason] || L('—', '—')) + '</small>' : '<small>' + t(L('Dipilih saat Ambil Tugas', 'Chosen when claiming')) + '</small>') + '</div></div>' +
      '<p class="pu-hint">' + ic('info') + t(L('Ganti kendaraan atau pelaksana lewat Supervisor.', 'Change of vehicle or executor goes through the supervisor.')) + '</p></section>' + facts(o) +
      (busy && busy.id !== o.id ? note(t(L('Selesaikan stop yang sedang berjalan dulu: ', 'Finish the running stop first: ')) + '<a href="' + href('DRIVER-MOB-001', busy.kind === 'pickup' ? busy.id : null) + '">' + esc(E.clientName(busy.cl)) + '</a>', 'info', 'info') + cta(backQ())
        : cta(A.btn('primary', L('Berangkat', 'Depart'), 'play', { act: 'depart', val: o.id, cls: 'pu-btn' }))) + issueLink(o);
  }
  function facts(o) {
    var l = loc(o), est = bagsEst(o);
    return '<section class="card pu-box"><ul class="pu-facts pu-facts-l"><li>' + ic('pin') + '<span><b>' + esc(l.name || '') + '</b>' + (l.addr ? '<br>' + esc(l.addr) : '') + (l.notes ? '<br><small>' + esc(T(l.notes) || l.notes) + '</small>' : '') + '</span></li>' +
      '<li>' + ic('clock') + '<span>' + t(L('Jadwal: ', 'Schedule: ')) + '<b class="num">' + esc(o.win.join('–')) + '</b></span></li><li>' + ic('package') + '<span>' + (est != null ? t(L('Estimasi: ', 'Estimate: ')) + '<b class="num">' + est + '</b> bag' : t(E.bagsLabel(o))) + '</span></li></ul>' + instr(o) + '</section>';
  }
  function contactBox(o) {
    var l = loc(o), ct = contactOf(o), nav = l && (l.addr || l.name || l.maps) ? '<a class="btn btn-ghost pu-btn2" href="' + esc(E.navUrl(o)) + '" target="_blank" rel="noopener">' + ic('route') + '<span>' + t(L('Petunjuk Arah', 'Get Directions')) + '</span></a>' : note(t(L('Alamat penjemputan belum lengkap. Periksa alamat ke Supervisor atau CS.', 'The pickup address is incomplete. Check it with the supervisor or CS.')), 'alert', 'warn');
    var phone = l && l.phone ? { n: l.pic || '', phone: l.phone } : ct;
    var call = phone && phone.phone ? '<a class="btn btn-ghost pu-btn2" href="tel:' + esc(String(phone.phone).replace(/[^\d+]/g, '')) + '">' + ic('phone') + '<span>' + t(L('Hubungi Pelanggan', 'Contact Customer')) + '</span></a>' + (phone.n ? '<small class="pu-hint">' + esc(phone.n) + (phone.pos ? ' · ' + esc(T(phone.pos)) : '') + '</small>' : '') : '<p class="pu-hint">' + ic('info') + t(L('Kontak pelanggan belum tercatat. Hubungi CS lewat chat.', 'No customer contact recorded. Contact CS through chat.')) + '</p>';
    return '<section class="card pu-box pu-reach"><div class="pu-2">' + nav + call + '</div>' + (ct && ct.wa ? reach({ wa: ct.wa }) : '') + '</section>';
  }
  function sGo(c0, o) {
    return head(o, 'go') + facts(o) + contactBox(o) + '<p class="pu-hint">' + ic('alert') + t(L('Gunakan perangkat hanya saat kendaraan berhenti dengan aman.', 'Use the device only when the vehicle has stopped safely.')) + '</p>' +
      cta(A.btn('primary', L('Tiba di Lokasi', 'Arrived at Location'), 'pin', { act: 'arrive', val: o.id, cls: 'pu-btn' })) + issueLink(o);
  }
  function sPick(c0, o) {
    var x = o.exec || {}, est = bagsEst(o), ct = contactOf(o), l = loc(o), saved = E.hasPickPhoto && E.hasPickPhoto(o), v0 = x.bags || est || 1;
    return head(o, 'pick') + '<form id="pu-f" class="pu-form" onsubmit="return false">' +
      '<section class="card pu-box pu-bag"><h2>' + t(L('Jumlah Kantong Aktual', 'Actual Bag Count')) + '</h2>' + (est != null ? '<p class="pu-hint">' + t(L('Estimasi: ', 'Estimate: ')) + '<b class="num">' + est + '</b> bag</p>' : '') +
      stepper('bags', v0, L('kantong', 'bags'), { min: 1, max: 99, big: true, label: L('Jumlah Kantong Aktual', 'Actual Bag Count') }) + '<p class="pu-diff" id="pu-diff" aria-live="polite"></p></section>' +
      '<section class="card pu-box pu-photo"><h2>' + ic('camera') + t(L('Foto Penjemputan', 'Pickup Photo')) + ' <i class="req">*</i></h2>' +
      (saved ? note(t(L('Foto penjemputan sudah tersimpan. Anda boleh menambah foto lain.', 'A pickup photo is already saved. You may add another one.')), 'checkc', 'ok') : '') +
      photoIn('pu', L('Ambil Foto', 'Take Photo'), { big: true, multi: false }) + '<p class="pu-hint" id="pu-ph">' + t(L('Belum ada foto. Kamera perangkat terbuka saat menekan Ambil Foto.', 'No photo yet. The device camera opens when you tap Take Photo.')) + '</p></section>' +
      '<section class="card pu-box"><h2>' + ic('sign') + t(L('Serah terima dari pelanggan', 'Handover from the customer')) + '</h2>' +
      fld(L('Nama PIC klien', 'Client PIC name'), inp('pic', (l && l.pic) || (ct ? ct.n : '')), { req: true, wide: true }) + '<input type="hidden" name="picPos" value="' + esc(ct ? T(ct.pos) || '' : '') + '">' +
      '<p class="pu-lbl">' + t(L('Tanda tangan klien', 'Client signature')) + ' <i class="req">*</i></p>' + sigPad('pu-sg') +
      '<details class="nos7"><summary>' + t(L('Klien tidak bisa tanda tangan?', 'Client cannot sign?')) + '</summary>' + fld(L('Alasan', 'Reason'), inp('nosignReason', ''), { wide: true }) + '<div class="f5 f5-w"><span>' + t(L('Foto bukti', 'Photo evidence')) + ' <i>*</i></span>' + photoIn('pu-ns', L('Ambil Foto', 'Take Photo'), { big: false, multi: false }) + '</div></details></section>' +
      '<details class="card pu-box pu-more-d"><summary>' + t(L('Detail tambahan (opsional)', 'Additional details (optional)')) + '</summary>' +
      '<div class="f7d-r"><span class="f7d-l">' + t(L('Container / troli', 'Containers / trolleys')) + '</span>' + stepper('cont', x.cont || 0, '', { min: 0, max: 20, label: L('Container', 'Containers') }) + '</div>' +
      fld(L('Perkiraan berat (kg)', 'Estimated weight (kg)'), inp('kg', x.kg != null ? x.kg : (o.kg || ''), { num: true }), { wide: true }) +
      fld(L('Kategori', 'Category'), choice('cat', opts(E.CAT).map(function (z) { return [z[0], z[1]]; }), x.cat || o.cat, { cls: 'ch7-w' }), { wide: true }) +
      fld(L('Kondisi', 'Condition'), choice('cond', Object.keys(E.COND).map(function (k) { return [k, E.COND[k][0], k === 'good' ? 'checkc' : 'alert', E.COND[k][1]]; }), x.cond || 'good', { cls: 'ch7-w' }), { wide: true }) +
      fld(L('Barang khusus', 'Special item'), inp('special', x.special || ''), { wide: true }) + fld(L('Catatan', 'Notes'), area('notes', x.notes || ''), { wide: true }) + '</details>' +
      '<p class="dlg5-e" role="alert" id="pu-e"></p></form>' +
      cta(A.btn('primary', L('Konfirmasi Pengambilan', 'Confirm Pickup'), 'checkc', { act: 'confirm', val: o.id, cls: 'pu-btn', id: 'pu-go' })) + issueLink(o);
  }
  function manifestBox(o, m) {
    var tr = E.tripOf(o), dep = E.evAt(o, 'ontheway'), arr = E.evAt(o, 'arrived'), pics = E.hasPickPhoto && E.hasPickPhoto(o);
    return '<section class="card pu-box pu-mf"><p class="pu-k">' + t(L('Manifest Penjemputan', 'Pickup Manifest')) + '</p><h2 class="mono6">' + esc(m.id) + '</h2>' +
      kv([[L('Pelanggan', 'Customer'), '<b>' + esc(E.clientName(o.cl)) + '</b>'], [L('Penjemputan', 'Pickup'), '<span class="mono6">' + esc(o.id) + '</span>'], [L('Jumlah aktual', 'Actual count'), '<b class="num">' + m.bags + '</b> bag' + (m.cont ? ' + ' + m.cont + ' container' : '')],
        [L('Pelaksana', 'Executor'), esc(E.empName(tr.drv))], [L('Kendaraan', 'Vehicle'), esc(E.vehName(tr.veh))], [L('Berangkat', 'Departed'), '<span class="num">' + hm(dep) + '</span>'], [L('Tiba di lokasi', 'Arrived on site'), '<span class="num">' + hm(arr) + '</span>'], [L('Penjemputan', 'Pickup'), '<span class="num">' + hm(m.pickAt) + '</span>']]) +
      '<p class="pu-ok">' + ic(pics ? 'checkc' : 'alert') + t(pics ? L('Bukti foto tersedia', 'Photo evidence available') : L('Bukti foto belum ada (penjemputan lama)', 'No photo evidence (earlier pickup)')) + '</p>' +
      (open('MANIFEST-001') ? A.btn('ghost', L('Detail Manifest', 'Manifest Detail'), 'clipboard', { go: 'MANIFEST-001', rec: m.id, cls: 'btn-sm' }) : '') + '</section>';
  }
  function sBack(c0, o, m) {
    var tr = E.tripOf(o), busy = E.curOrder(tr), nx = E.nextOrder(tr);
    var other = nx ? note(t(L('Masih ada stop lain di trip Anda: ', 'There is another stop on your trip: ')) + '<a href="' + href(nx.kind === 'pickup' ? 'DRIVER-MOB-001' : 'DRIVER-MOB-002', nx.id) + '">' + esc(E.clientName(nx.cl)) + ' · ' + t(E.KIND[nx.kind]) + '</a>', 'route', 'info') : '';
    return head(o, 'back') + manifestBox(o, m) + other +
      (busy ? note(t(L('Selesaikan stop yang sedang berjalan dulu: ', 'Finish the running stop first: ')) + esc(E.clientName(busy.cl)), 'info', 'info') + cta(backQ())
        : cta(A.btn('primary', L('Tiba di Tempat Produksi', 'Arrived at Plant'), 'factory', { act: 'puPlant', val: o.id, cls: 'pu-btn' }))) + issueLink(o);
  }
  function sPlant(c0, o, m) {
    var tr = E.tripOf(o);
    return head(o, 'plant') + '<section class="card pu-box pu-big"><p class="pu-k">' + t(L('Tiba di plant ', 'Arrived at the plant ')) + '<span class="num">' + hm((m.ho && m.ho.arrAt) || tr.atPlant) + '</span></p><b class="pu-n num">' + (m.bags + (m.cont || 0)) + '</b><span>' + t(L('kantong menurut manifest ', 'bags on manifest ')) + '<span class="mono6">' + esc(m.id) + '</span></span>' +
      '<p class="pu-hint">' + ic('user') + t(L('Pelaksana penjemputan: ', 'Pickup executor: ')) + '<b>' + esc(E.empName(tr.drv)) + '</b> · ' + ic('checkc') + t(L('bukti penjemputan tersimpan', 'pickup evidence saved')) + '</p></section>' +
      note(t(L('Serahkan kantong ke petugas Penerimaan, lalu tekan tombol di bawah. Jumlah kantong tidak perlu diisi ulang.', 'Hand the bags to the Receiving officer, then tap the button below. No need to re-enter the bag count.')), 'package', 'info') +
      cta(A.btn('primary', L('Serahkan ke Penerimaan', 'Hand Over to Receiving'), 'filecheck', { act: 'handover', val: m.id, cls: 'pu-btn' })) + issueLink(o);
  }
  function sWait(c0, o, m) {
    var ho = m.ho || {}, tr = E.tripOf(o);
    return head(o, 'wait') + '<section class="card pu-box pu-big pu-wait">' + ic('hourglass') + '<h2>' + t(L('Menunggu Penerimaan', 'Awaiting Receiving')) + '</h2>' +
      kv([[L('Manifest', 'Manifest'), '<span class="mono6">' + esc(m.id) + '</span>'], [L('Jumlah', 'Count'), '<b class="num">' + (m.bags + (m.cont || 0)) + '</b> bag'], [L('Diserahkan oleh', 'Handed over by'), esc(E.empName(tr.drv))], [L('Waktu penyerahan', 'Handover time'), '<span class="num">' + hm(ho.drv) + '</span>'],
        [L('Penerimaan', 'Receiving'), ho.count != null ? t(L('Sudah dihitung ', 'Counted ')) + '<b class="num">' + ho.count + '</b> bag · ' + esc(E.empName(ho.rcvBy)) : t(L('Belum dihitung', 'Not counted yet'))]]) +
      '<p class="pu-hint">' + t(L('Menunggu konfirmasi Penerimaan. Status diperbarui dari data tersimpan, bukan dari layar ini.', 'Waiting for Receiving to confirm. The status comes from the stored record, not from this screen.')) + '</p></section>' +
      cta(A.btn('primary', L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { go: 'DRIVER-MOB-001', cls: 'pu-btn' }));
  }
  function sDiff(c0, o, m) {
    var ho = m.ho || {};
    return head(o, 'diff') + note(t(L('Selisih serah terima: penjemputan ', 'Handover difference: picked up ')) + (m.bags + (m.cont || 0)) + ' → ' + t(L('diterima ', 'received ')) + ho.count + '. ' + t(L('Menunggu keputusan Supervisor.', 'Waiting for the supervisor\'s decision.')), 'alert', 'crit') + manifestBox(o, m) + cta(backQ());
  }
  function sIssue(c0, o) {
    return head(o, 'issue') + note(t(L('Kendala sedang ditinjau Supervisor. Tunggu instruksi lewat chat.', 'The issue is being reviewed by the supervisor. Wait for instructions in chat.')), 'hourglass', 'warn') + facts(o) +
      cta(open('CHAT-001') ? A.btn('primary', 'Chat', 'message', { go: 'CHAT-001', rec: o.id, cls: 'pu-btn' }) : backQ()) + '<div class="pu-sec">' + backQ() + '</div>';
  }
  function sDone(c0, o, m) {
    var tr = E.tripOf(o), ho = (m && m.ho) || {}, start = E.evAt(o, 'assigned') || E.evAt(o, 'ontheway'), end = ho.rcv || ho.drv || E.evAt(o, 'atplant');
    var dur = start && end ? Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000)) : null;
    var hist = (o.ev || []).map(function (e) { return '<li><span class="num">' + hm(e[1]) + '</span><span>' + t(E.stLabel(o, e[0])) + '</span></li>'; }).join('');
    return head(o, 'done') + '<section class="card pu-box pu-big pu-ok-box">' + ic('checkc') + '<h2>' + t(L('Pengambilan Selesai', 'Pickup Completed')) + '</h2>' +
      kv([[L('Penjemputan', 'Pickup'), '<span class="mono6">' + esc(o.id) + '</span>'], m ? [L('Manifest', 'Manifest'), '<span class="mono6">' + esc(m.id) + '</span>'] : null, m ? [L('Jumlah kantong aktual', 'Actual bag count'), '<b class="num">' + (m.bags + (m.cont || 0)) + '</b>'] : null,
        [L('Pelaksana penjemputan', 'Pickup executor'), esc(tr ? E.empName(tr.drv) : '—')], ho.rcvBy ? [L('Penerima', 'Received by'), esc(E.empName(ho.rcvBy))] : null, [L('Waktu selesai', 'Completed at'), '<span class="num">' + hm(end) + '</span>'],
        dur != null ? [L('Durasi alur kerja', 'Workflow duration'), '<span class="num">' + dur + '</span> ' + t(L('menit', 'min')) + ' <small class="pu-hint">' + t(L('(bukan jam produktif individu)', '(not individual productive time)')) + '</small>'] : null]) + '</section>' +
      (hist ? card(L('Histori aktivitas', 'Activity history'), '<ol class="pu-hist">' + hist + '</ol>', { icon: 'history' }) : '') +
      (open('EVIDENCE-001') ? '<div class="pu-sec">' + A.btn('ghost', L('Lihat Bukti', 'View Evidence'), 'camera', { go: 'EVIDENCE-001', rec: o.id, cls: 'pu-btn2' }) + '</div>' : '') +
      cta(A.btn('primary', L('Pekerjaan Berikutnya', 'Next Task'), 'arrow', { go: 'DRIVER-MOB-001', cls: 'pu-btn' }));
  }
  function focus(c, c0) {
    var o = E.order(c.rec);
    if (!o || o.kind !== 'pickup') return A.stateCard('empty', L('Penjemputan tidak ditemukan.', 'Pickup not found.'), backQ());
    if (!can('lg.drv.task')) return A.stateCard('noperm', L('Anda tidak punya izin modul Penjemputan.', 'You do not have the Pickup module permission.'), A.backBtn('blue'));
    var stg = stageOf(o), m = E.mfOf(o.id);
    if (stg === 'claim') return '<div class="pu pu-f">' + sClaim(c0, o) + '</div>';
    var tr = E.tripOf(o);
    if (!tr || tr.drv !== me(c0)) {
      // Someone else's pickup: read-only. Collaborative Join for Pickup does not exist in the engine yet (reported gap).
      return '<div class="pu pu-f">' + head(o, stg) + note(t(L('Penjemputan ini dikerjakan oleh ', 'This pickup is handled by ')) + '<b>' + esc(tr ? E.empName(tr.drv) : '—') + '</b>. ' + t(L('Pemindahan tugas lewat Supervisor.', 'Reassignment goes through the supervisor.')), 'user', 'info') + facts(o) + cta(backQ()) + '</div>';
    }
    var body = stg === 'prep' ? sPrep(c0, o) : stg === 'go' ? sGo(c0, o) : stg === 'pick' ? sPick(c0, o) : stg === 'issue' ? sIssue(c0, o) : stg === 'back' ? sBack(c0, o, m) : stg === 'plant' ? sPlant(c0, o, m) : stg === 'wait' ? sWait(c0, o, m) : stg === 'diff' ? sDiff(c0, o, m) : sDone(c0, o, m);
    return '<div class="pu pu-f">' + body + '</div>';
  }

  /* ---------- Action safety: one tap = one request; refused results show the engine message ---------- */
  var BUSY = false;
  function guard(el, fn) {
    if (BUSY) return; BUSY = true;
    var b = el && el.closest ? el.closest('button') : null; if (b) { b.disabled = true; b.classList.add('is-busy'); }
    try { fn(); } catch (e) { console.error(e); A.toast(L('Terjadi kesalahan. Coba Lagi.', 'Something went wrong. Try Again.'), 'crit'); }
    finally { BUSY = false; setTimeout(function () { if (b && document.body.contains(b)) { b.disabled = false; b.classList.remove('is-busy'); } }, 300); }
  }
  function rer(msg, tn) { A.rerender(); if (msg) toast(msg, tn); }
  function err(id, r) { var e = document.getElementById(id || 'pu-e'); if (e) e.textContent = T(r && r.msg ? r.msg : E.MSG.invalid); else fail(r); if (r && r.code === 'clockin') rer(); }

  V['DRIVER-MOB-001'] = Object.assign({}, OLD, {
    title: function (rec) { var c0 = cx(); if (!isProd(c0)) return OLD.title ? OLD.title(rec) : null; return L('Penjemputan', 'Pickup'); },
    render: function (c) {
      var c0 = cx();
      if (!isProd(c0) || c.q.view === 'today') return OLD.render.call(this, c);
      return c.rec ? focus(c, c0) : queue(c, c0);
    },
    after: function (c) {
      var c0 = cx();
      if (!isProd(c0) || c.q.view === 'today') return OLD.after ? OLD.after.call(this, c) : undefined;
      var q = document.getElementById('pu-q');
      if (q) {
        var run = function () {
          var s = q.value.trim().toLowerCase(), n = 0;
          document.querySelectorAll('#pu-list .pu-card').forEach(function (x) { var on = !s || x.getAttribute('data-s').indexOf(s) >= 0; x.hidden = !on; if (on) n++; });
          var none = document.getElementById('pu-none'); if (none) none.hidden = n > 0;
        };
        q.addEventListener('input', run); run();
      }
      var f = document.getElementById('pu-f'); if (!f) return;
      if (document.getElementById('pu-sg')) sigBind('pu-sg');
      var o = E.order(c.rec), stg = o ? stageOf(o) : null;
      if (stg === 'claim') {
        var upd = function () {
          var s = selOf(f), pv = document.getElementById('pu-pv'); if (pv) pv.hidden = s.kind !== 'pv';
          f.querySelectorAll('.pu-v').forEach(function (l) { var r = l.querySelector('input'); l.classList.toggle('is-sel', !!(r && r.checked)); });
          var box = document.getElementById('pu-chk'); if (!box) return;
          if (!s.cur && !s.veh && !(s.kind === 'pv')) { box.innerHTML = '<li class="cv7-b">' + ic('info') + t(L('Pilih kendaraan.', 'Choose a vehicle.')) + '</li>'; return; }
          var r = E.claimCheck(cx(), o.id, s.cur ? null : s);
          box.innerHTML = r.blocks.map(function (b) { return '<li class="cv7-b">' + ic('xc') + t(b[1]) + '</li>'; }).join('') + (!r.blocks.length ? '<li class="cv7-ok">' + ic('checkc') + t(L('Kendaraan siap dipakai.', 'The vehicle is ready to use.')) + '</li>' : '');
        };
        var first = f.querySelector('input[name=vk]:not([disabled])'); if (first && !f.querySelector('input[name=vk]:checked') && first.value !== 'pv') first.checked = true;
        f.addEventListener('change', upd); upd();
      }
      if (stg === 'pick') {
        var est = o.bags, upd2 = function () {
          var n = +(f.querySelector('[name=bags]') || {}).value, d = document.getElementById('pu-diff'), ph = document.getElementById('pu-ph'), k = photos('pu').length;
          if (d) { if (est == null) d.innerHTML = ''; else if (n === est) d.innerHTML = ic('checkc') + t(L('Sama dengan estimasi.', 'Same as the estimate.')); else d.innerHTML = ic('alert') + t(L('Selisih dari estimasi: ', 'Difference from the estimate: ')) + '<b class="num">' + (n > est ? '+' : '') + (n - est) + '</b> bag'; d.className = 'pu-diff' + (est != null && n !== est ? ' is-diff' : ''); }
          if (ph) ph.innerHTML = k ? ic('checkc') + t(L('Foto siap. Disimpan saat Konfirmasi Pengambilan. Hapus foto (×) untuk ambil ulang.', 'Photo ready. Saved on Confirm Pickup. Remove it (×) to retake.')) : t(L('Belum ada foto. Kamera perangkat terbuka saat menekan Ambil Foto.', 'No photo yet. The device camera opens when you tap Take Photo.'));
        };
        f.addEventListener('input', upd2); f.addEventListener('click', function () { setTimeout(upd2, 50); });
        f.addEventListener('change', function () { setTimeout(upd2, 600); }); upd2();
      }
    },
    act: Object.assign({}, OLD.act || {}, {
      noop: function () {},
      claim: function (el) {
        var c0 = cx(); if (!isProd(c0) || !document.getElementById('pu-f')) return OLD.act.claim(el);
        guard(el, function () {
          var id = el.getAttribute('data-val'), f = document.getElementById('pu-f'), s = f ? selOf(f) : {}, cur = E.driverTrip ? E.driverTrip(me(c0)) : null;
          var r = E.claim(cx(), id, s.cur && cur ? { kind: 'op', veh: cur.veh } : s);
          if (!r.ok) { var box = document.getElementById('pu-chk'); if (box) box.innerHTML = '<li class="cv7-b">' + ic('xc') + t(r.msg || E.MSG.invalid) + '</li>'; fail(r); if (r.code === 'clockin' || r.code === 'taken' || r.code === 'jump') rer(); return; }
          rer(L(id + ' diambil atas nama Anda · ' + E.vehName(r.trip.veh) + '.', id + ' claimed under your name · ' + E.vehName(r.trip.veh) + '.'));
        });
      },
      depart: function (el) { guard(el, function () { var r = E.startTrip(cx(), el.getAttribute('data-val')); if (!r.ok) { fail(r); return rer(); } rer(L('Berangkat ' + E.hm(E.now()) + '. Pelanggan diberi tahu.', 'Departed ' + E.hm(E.now()) + '. The customer was notified.')); }); },
      arrive: function (el) { guard(el, function () { var r = E.arrive(cx(), el.getAttribute('data-val')); if (!r.ok) { fail(r); return rer(); } rer(L('Tiba di lokasi ' + E.hm(E.now()) + '.', 'Arrived on site ' + E.hm(E.now()) + '.')); }); },
      confirm: function (el) {
        guard(el, function () {
          var id = el.getAttribute('data-val'), o = E.order(id), f = document.getElementById('pu-f'), v = vals(f), sg = sigVal('pu-sg'), ph = photos('pu'), ns = photos('pu-ns')[0] || null, e = document.getElementById('pu-e');
          var bags = num(v.bags);
          // Same checks as the engine, shown before anything is stored (no half-saved pickup).
          if (!(bags >= 1)) { e.textContent = T(L('Isi jumlah kantong aktual (minimal 1). Penjemputan tanpa kantong dilaporkan lewat Laporkan Kendala.', 'Enter the actual bag count (at least 1). A pickup without bags is reported through Report Issue.')); return; }
          if (!ph.length && !(E.hasPickPhoto && E.hasPickPhoto(o))) { e.textContent = T(L('Ambil foto penjemputan dulu.', 'Take the pickup photo first.')); return; }
          if (!String(v.pic || '').trim()) { e.textContent = T(L('Isi nama PIC klien.', 'Enter the client PIC name.')); return; }
          if (!sg && !(String(v.nosignReason || '').trim() && ns)) { e.textContent = T(L('Minta tanda tangan klien, atau isi alasan dan foto bukti.', 'Ask for the client signature, or give a reason and a photo.')); var d = f.querySelector('details.nos7'); if (d) d.open = true; return; }
          var r1 = E.savePickup(cx(), id, { bags: bags, cont: num(v.cont) || 0, kg: v.kg === '' ? '' : num(v.kg), cat: v.cat, cond: v.cond, special: v.special, notes: v.notes, photos: ph });
          if (!r1.ok) return err('pu-e', r1);
          resetPh('pu');   // stored now: a retry never stores the same photo twice
          var r = E.confirmPickup(cx(), id, { pic: v.pic, picPos: v.picPos, sign: sg, nosignReason: v.nosignReason, photo: ns });
          if (!r.ok) return err('pu-e', r);
          resetPh('pu-ns');
          // No other open stop on the trip: the return leg starts (existing KEMBALI KE PLANT), so Receiving sees the ETA.
          var tr = E.tripOf(E.order(id)); if (tr && tr.track && tr.track.on && !tr.ret && !E.curOrder(tr) && !E.nextOrder(tr)) E.returnToPlant(cx());
          rer(L('Pengambilan dikonfirmasi. Manifest ' + r.manifest.id + ' · ' + r.manifest.bags + ' kantong.', 'Pickup confirmed. Manifest ' + r.manifest.id + ' · ' + r.manifest.bags + ' bags.') , r1.diff ? 'warn' : null);
        });
      },
      puPlant: function (el) {
        guard(el, function () {
          var c0 = cx(), h = E.driverHome(c0), tr = h && h.trip; if (!tr) return fail({ msg: E.MSG.noperm });
          if (!tr.ret) { var r0 = E.returnToPlant(c0); if (!r0.ok) { fail(r0); return rer(); } }
          var r = E.arriveAtPlant(cx()); if (!r.ok) { fail(r); return rer(); }
          rer(L('Tiba di tempat produksi ' + E.hm(E.now()) + '.', 'Arrived at the plant ' + E.hm(E.now()) + '.'));
        });
      },
      handover: function (el) { guard(el, function () { var r = E.hoConfirm(cx(), el.getAttribute('data-val')); if (!r.ok) { fail(r); return rer(); } rer(r.complete ? L('Serah terima selesai, dikonfirmasi Penerimaan.', 'Handover complete, confirmed by Receiving.') : L('Diserahkan. Menunggu konfirmasi Penerimaan.', 'Handed over. Waiting for Receiving to confirm.')); }); }
    })
  });
  A.PU = { groupOf: groupOf, stageOf: stageOf, pickups: pickups };
})();
