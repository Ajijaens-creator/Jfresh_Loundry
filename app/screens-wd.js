/* JFRESH OS — Washing & Drying, machine-centric operational UI (NP-JFRESH-PROD-WASHING-001 v1.0,
   NV-JFRESH-PROD-WASHING-001 v1.1, OD-WD-01..23).
   Production Portal → Alur Produksi → Washing & Drying (menu "pwash", route HOM-T2-001) becomes one page:
   LEVEL 01 Machine View (default) and Batch View (five tabs, search, work cards), LEVEL 02 one dynamic Focus Mode
   (washer → washing → spinning → waiting for a dryer → drying → Handover 2) and LEVEL 03 completion, split-view on a
   landscape tablet.
   UI only: every mutation goes through the existing production engine (assets/js/jfos-prod.js), which checks
   permission, stage, machine availability and capacity and writes the audit. The five tabs are a presentation
   grouping of the existing batch stages; no stage is added. Timers are read from the recorded engine timestamps
   (run.start, run.spin, wash.end event) and the engine clock, never from the time the page was opened.
   Utilization shows only what the engine already computes (machinesLive util / load); no new KPI formula.
   The old detail screens (PROD-WASH-001/002, PROD-DRY-001/002, PROD-MACH-001, PROD-HO-002) stay reachable. */
(function () {
  var A = window.JFAPP, E = window.JFPROD, H = A && A.P5, G = A && A.P7, P = A && A.P8;
  if (!A || !E || !H || !G || !P) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var card = H.card, kv = H.kv, note = H.note, fld = H.fld, inp = H.inp, sel = H.sel, num = H.num;
  var vals = G.vals, choice = G.choice;
  var SCR = 'HOM-T2-001';
  function cx() { return A.ctx(); }
  function kg(v) { return P.kg(v); }
  function hm(s) { return P.hm(s); }
  function today(s) { return !!s && String(s).slice(0, 10) === E.TODAY; }
  function t2() { return E.teamCan(cx(), 't2') || can('prod.cmd'); }

  /* ================= Status mapping (NP §05.10) =================
     Siap Cuci       : stage ho12 (Handover 1 waiting to be accepted) and wash_q.
     Dalam Proses    : stage washing (incl. the Spinning step of the same run) and drying.
     Menunggu Dryer  : stage dry_q.
     Siap Finalisasi : stage fin_ready (Handover 2 not sent yet).
     Selesai         : stage ho23 (sent, waiting for Finishing) and batches handed to Finishing today.
     A batch on hold is shown in the group of the stage it was held from. */
  var TABS = [['ready', L('Siap Cuci', 'Ready for Washing'), 'droplet'], ['run', L('Dalam Proses', 'In Progress'), 'washer'], ['wait', L('Menunggu Dryer', 'Awaiting Dryer'), 'hourglass'], ['fin', L('Siap Finalisasi', 'Ready for Finalization'), 'swap'], ['done', L('Selesai', 'Completed'), 'checkc']];
  var GROUP = { ho12: 'ready', wash_q: 'ready', washing: 'run', drying: 'run', dry_q: 'wait', fin_ready: 'fin', ho23: 'done' };
  function groupOf(b) { var st = b.stage === 'hold' && b.hold ? b.hold.prev : b.stage; return GROUP[st] || null; }
  function sentToday() {
    var seen = {};
    return E.state().ho.filter(function (h) { return h.kind === 't2t3' && today(h.at) && !seen[h.batch] && (seen[h.batch] = 1); }).map(function (h) { return E.batch(h.batch); }).filter(function (b) { return b && b.stage !== 'ho23'; });
  }
  function data() {
    var g = { ready: [], run: [], wait: [], fin: [], done: [] };
    E.batches().forEach(function (b) { var k = groupOf(b); if (k) g[k].push(b); });
    sentToday().forEach(function (b) { if (g.done.indexOf(b) < 0) g.done.push(b); });
    return g;
  }
  function textOf(b) {
    var parts = [b.id, E.clientName(b.cl), E.propName(b.prop), b.dlv, b.parent, b.rw].concat(b.ords || [], b.rcvs || []);
    (b.lots || []).forEach(function (id) { var l = E.lot(id); if (l) parts.push(E.clientName(l.cl), l.ord); });
    return parts.filter(Boolean).join(' ').toLowerCase();
  }

  /* ================= Time (NP §18) =================
     Elapsed time = engine clock − the recorded start. Nothing is stored by the page; after a refresh, a new login or
     another device the same record gives the same value. A missing timestamp shows "not available", never a guess. */
  function msOf(iso) { return iso ? E.ms(iso) : null; }
  function dur(ms0) {
    if (ms0 == null || !(ms0 >= 0)) return '—';
    var s = Math.floor(ms0 / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
  }
  function mins(ms0) { return ms0 == null ? '—' : Math.max(0, Math.round(ms0 / 60000)) + ' ' + T(L('menit', 'min')); }
  // A live timer element; the page ticker refreshes every [data-wd-t] from the engine clock.
  function timer(startIso, cls) {
    var t0 = msOf(startIso);
    if (t0 == null) return '<span class="wd-tm wd-na ' + (cls || '') + '">' + t(L('Timer belum tersedia', 'Timer not available')) + '</span>';
    return '<span class="wd-tm num ' + (cls || '') + '" data-wd-t="' + t0 + '">' + dur(E.now() - t0) + '</span>';
  }
  function evAt(b, k) { var e = (b.ev || []).filter(function (x) { return x[0] === k; }); return e.length ? e[e.length - 1][1] : null; }
  function lastRun(b, k) { var r = (b.runs || []).filter(function (x) { return x.k === k; }); return r.length ? r[r.length - 1] : null; }
  // Waiting for a dryer starts at the recorded wash end (event wash.end).
  function waitSince(b) { return b.stage === 'dry_q' || (b.stage === 'hold' && b.hold && b.hold.prev === 'dry_q') ? evAt(b, 'wash.end') : null; }

  /* ================= Machines (NP §08) ================= */
  // Presentation of the existing machine status. No status is added; a running machine is described by its run.
  function machState(m) {
    var b = m.batch ? E.batch(m.batch) : null, r = b && b.run && b.run.mach === m.id ? b.run : null;
    if (r && r.k === 'wash') return r.spin ? { k: 'spin', l: L('Sedang Diperas', 'Spinning'), tone: 'appr', icon: 'refresh', b: b, since: r.spin } : { k: 'wash', l: L('Sedang Dicuci', 'Washing'), tone: 'info', icon: 'droplet', b: b, since: r.start };
    if (r && r.k === 'dry') return { k: 'dry', l: L('Sedang Dikeringkan', 'Drying'), tone: 'info', icon: 'wind', b: b, since: r.start };
    if (b) return { k: 'busy', l: L('Mesin Digunakan', 'Machine in Use'), tone: 'info', icon: 'washer', b: b, since: m.since };
    if (m.retired) return { k: 'off', l: L('Tidak Aktif', 'Inactive'), tone: 'mute', icon: 'x' };
    if (E.fnDown(m)) return { k: 'down', l: L('Fungsi mesin rusak', 'Machine function broken'), tone: 'crit', icon: 'wrench' };
    if (m.st === 'unverified') return { k: 'lock', l: L('Belum Diverifikasi', 'Unverified'), tone: 'warn', icon: 'lock' };
    if (m.st === 'normal' || m.st === 'idle') return { k: 'free', l: L('Tersedia', 'Available'), tone: 'ok', icon: 'checkc' };
    var x = E.MACH_ST[m.st] || [L(m.st, m.st), 'mute'];
    return { k: 'other', l: x[0], tone: x[1], icon: m.st === 'offline' ? 'x' : 'wrench' };
  }
  function machines(type) { return (type === 'dryer' ? [] : E.washers()).concat(type === 'washer' ? [] : E.dryers()); }
  function overview(list) {
    var c = { all: list.length, act: 0, free: 0, lock: 0, other: 0 };
    list.forEach(function (m) { var s = machState(m).k; if (m.batch) c.act++; else if (s === 'free') c.free++; else if (s === 'lock') c.lock++; else c.other++; });
    var box = function (k, l, v, tone) { return '<div class="wd-ov-i' + (tone ? ' wd-ov-' + tone : '') + '"><span>' + t(l) + '</span><b class="num">' + v + '</b></div>'; };
    return '<section class="wd-ov" aria-label="' + t(L('Ringkasan mesin', 'Machine overview')) + '">' + box('all', L('Total Mesin', 'Total Machines'), c.all) + box('act', L('Aktif', 'Active'), c.act, 'info') + box('free', L('Tersedia', 'Available'), c.free, 'ok') +
      box('lock', L('Terkunci / Belum Diverifikasi', 'Locked / Unverified'), c.lock, 'warn') + (c.other ? box('other', L('Perawatan / Tidak Aktif', 'Maintenance / Inactive'), c.other, 'crit') : '') + '</section>';
  }
  function mHref(id, rec, q0) { var o = { view: 'mach' }; if (id) o.m = id; if (q0 && q0.type) o.type = q0.type; return href(SCR, rec || null, o); }
  function machCard(m, cur, q0) {
    var s = machState(m), b = s.b;
    return '<a data-wd-nav class="wd-m wd-m-' + s.k + (cur ? ' is-cur' : '') + '" href="' + mHref(m.id, b ? b.id : null, q0) + '"' + (cur ? ' aria-current="true"' : '') + '>' +
      '<span class="wd-m-h"><span class="wd-m-i wd-i-' + m.type + '">' + ic(m.type === 'dryer' ? 'wind' : 'washer') + '</span><span class="wd-m-id"><b>' + esc(m.id) + '</b><small>' + esc(m.spec || T(E.MACH_TYPES[m.type][0])) + (m.retired ? ' · ' + t(L('mesin lama', 'old machine')) : '') + '</small></span></span>' +
      '<span class="wd-m-s">' + A.chip(s.tone, s.l, s.icon) + '</span>' +
      (b ? '<span class="wd-m-b"><b>' + P.cname(b.cl) + (b.mixed ? ' +' + ((P.mixOf(b) || []).length - 1) : '') + '</b><small class="mono6">' + esc(b.id) + '</small></span>' + timer(s.since, 'wd-m-t') : '<span class="wd-m-b wd-m-cap"><small>' + t(L('Kapasitas', 'Capacity')) + '</small><b class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</b></span>') + '</a>';
  }
  function machGrid(q0, curM) {
    var type = q0.type === 'washer' || q0.type === 'dryer' ? q0.type : 'all', sec = [];
    if (type !== 'dryer') sec.push(['washer', L('Mesin Cuci', 'Washing Machines'), E.washers()]);
    if (type !== 'washer') sec.push(['dryer', L('Mesin Pengering', 'Dryers'), E.dryers()]);
    var filt = '<nav class="wd-flt" aria-label="' + t(L('Jenis mesin', 'Machine type')) + '">' + [['all', L('Semua', 'All')], ['washer', L('Mesin Cuci', 'Washer')], ['dryer', L('Pengering', 'Dryer')]].map(function (x) {
      var o = { view: 'mach', type: x[0] }; if (curM) o.m = curM;
      return '<a data-wd-nav href="' + href(SCR, null, o) + '" aria-selected="' + (type === x[0]) + '"' + (type === x[0] ? ' aria-current="true"' : '') + '>' + t(x[1]) + '</a>';
    }).join('') + '</nav>';
    var all = machines(type);
    return filt + (all.length ? sec.map(function (s) {
      return s[2].length ? '<h3 class="wd-gh">' + ic(s[0] === 'dryer' ? 'wind' : 'washer') + t(s[1]) + ' <span class="cnt num">' + s[2].length + '</span></h3><div class="wd-grid">' + s[2].map(function (m) { return machCard(m, m.id === curM, q0); }).join('') + '</div>' : '';
    }).join('') : A.empty(L('Belum ada mesin di Mesin Master untuk lokasi ini.', 'No machines in the Machine Master for this location yet.')));
  }
  // NV-WD-10 · every running machine at a glance; opening one never stops another.
  function activeStrip(q0, curM) {
    var list = machines('all').filter(function (m) { return m.batch; });
    if (!list.length) return '';
    return '<section class="wd-act"><h3>' + ic('zap') + t(L('Mesin Aktif', 'Active Machines')) + ' <span class="cnt num">' + list.length + '</span></h3><div class="wd-act-l">' + list.map(function (m) {
      var s = machState(m), b = s.b;
      return '<a data-wd-nav class="wd-act-i' + (m.id === curM ? ' is-cur' : '') + '" href="' + mHref(m.id, b.id, q0) + '"><b>' + esc(m.id) + '</b><span>' + P.cname(b.cl) + '</span><span class="wd-act-s">' + ic(s.icon) + t(s.l) + ' · ' + timer(s.since) + '</span></a>';
    }).join('') + '</div></section>';
  }

  /* ================= Batch View (NP §09) ================= */
  function qHref(tab, rec, q0) { var o = { view: 'batch', tab: tab }; if (q0 && q0.q) o.q = q0.q; if (q0 && q0.sort) o.sort = q0.sort; return href(SCR, rec, o); }
  function tabsBar(g, tab, q0) {
    return '<nav class="tabs scroll tabs5 wd-tabs" aria-label="' + t(L('Status batch', 'Batch status')) + '">' + TABS.map(function (x) {
      var on = x[0] === tab;
      return '<a data-wd-nav href="' + qHref(x[0], null, { q: q0.q }) + '" aria-selected="' + on + '"' + (on ? ' aria-current="true"' : '') + '>' + ic(x[2]) + '<span>' + t(x[1]) + '</span><b class="num">' + g[x[0]].length + '</b></a>';
    }).join('') + '</nav>';
  }
  var ACTION = { ready: L('Pilih Mesin Cuci', 'Select Washer'), run: L('Lanjutkan Proses', 'Continue Process'), wait: L('Pilih Dryer', 'Select Dryer'), fin: L('Serahkan ke Finishing', 'Hand Over to Finishing'), done: L('Lihat Detail', 'View Detail') };
  function rwChip(b) { return b.parent ? A.chip('appr', L('Cuci Ulang', 'Rewash'), 'refresh') : ''; }
  function stageChip(b) {
    if (b.stage === 'hold') return A.chip('crit', L('Ditahan', 'On Hold'), 'pause');
    if (b.stage === 'ho12') return A.chip('appr', L('Menunggu diterima dari Receiving', 'Waiting to be accepted from Receiving'), 'inbox');
    if (b.stage === 'washing') return b.run && b.run.spin ? A.chip('appr', L('Sedang Diperas', 'Spinning'), 'refresh') : A.chip('info', L('Sedang Dicuci', 'Washing'), 'droplet');
    if (b.stage === 'drying') return A.chip('info', L('Sedang Dikeringkan', 'Drying'), 'wind');
    if (b.stage === 'ho23') return A.chip('appr', L('Menunggu diterima Finishing', 'Waiting for Finishing to accept'), 'swap');
    return P.stgC(b);
  }
  function batchCard(b, tab, cur, q0) {
    var run = b.run, w = waitSince(b), lbl = b.stage === 'ho12' ? L('Terima Batch', 'Accept Batch') : b.parent && tab === 'ready' ? L('Proses Cuci Ulang', 'Start Rewash') : ACTION[tab];
    var meta = '<span>' + ic('scale') + '<b class="num">' + kg(b.kg) + '</b></span><span>' + P.catC(b.cat) + '</span><span>' + ic(b.mixed ? 'users' : 'user') + t(b.mixed ? L('Gabungan', 'Mixed') : L('Satu pelanggan', 'Single')) + '</span>' +
      (run ? '<span>' + ic(run.k === 'dry' ? 'wind' : 'washer') + '<b>' + esc(run.mach || T(E.DRY_METHODS[run.method] || '')) + '</b></span><span>' + ic('user') + '<b>' + P.first(run.op) + '</b></span><span>' + ic('clock') + '<b class="num">' + hm(run.start) + '</b> · ' + timer(run.spin || run.start) + '</span>' : '') +
      (w ? '<span>' + ic('hourglass') + t(L('Waktu tunggu ', 'Waiting time ')) + timer(w) + '</span>' : b.stage === 'dry_q' ? '<span>' + ic('hourglass') + t(L('Waktu tunggu belum tersedia', 'Waiting time not available')) + '</span>' : '');
    return '<a data-wd-nav class="q8 wd-c' + (cur ? ' is-cur' : '') + (b.parent ? ' wd-c-rw' : '') + '" href="' + qHref(tab, b.id, q0) + '"' + (cur ? ' aria-current="true"' : '') + '>' +
      '<span class="q8-b">' + P.custHead({ cl: b.cl, prop: b.prop, batch: b.id, nota: b, chips: rwChip(b) + P.priC(b.pri) }) + '<span class="q8-m">' + meta + '</span>' +
      '<span class="wd-c-f">' + stageChip(b) + '<span class="wd-c-a">' + t(lbl) + ic('chevr') + '</span></span></span></a>';
  }
  function waitSummary(list) {
    var sum = Math.round(list.reduce(function (s, b) { return s + (b.kg || 0); }, 0) * 10) / 10, free = E.dryers().filter(E.machAvail).length;
    return '<section class="wd-ws"><div><span>' + t(L('Batch menunggu', 'Batches waiting')) + '</span><b class="num">' + list.length + '</b></div><div><span>' + t(L('Berat referensi', 'Reference weight')) + '</span><b class="num">' + kg(sum) + '</b></div><div><span>' + t(L('Dryer tersedia', 'Dryers available')) + '</span><b class="num">' + free + '</b></div></section>';
  }
  function queue(c, g, tab, q0) {
    var list = g[tab].slice();
    if (q0.q) { var s = q0.q.toLowerCase(); list = list.filter(function (b) { return textOf(b).indexOf(s) >= 0; }); }
    // Visual sort only: the default keeps the engine order (SLA risk, priority, deadline).
    if (tab === 'wait' && q0.sort === 'wait') list.sort(function (a, b) { return (msOf(waitSince(a)) || Infinity) - (msOf(waitSince(b)) || Infinity); });
    var rows = list.map(function (b) { return batchCard(b, tab, b.id === c.rec, q0); });
    var empty = q0.q ? L('Tidak ada hasil untuk pencarian ini.', 'No results for this search.') : L('Tidak Ada Pekerjaan', 'No Tasks Available');
    var sortBar = tab === 'wait' && g.wait.length > 1 ? '<nav class="wd-srt">' + [['', L('Urutan antrean', 'Queue order')], ['wait', L('Tunggu terlama', 'Longest wait')]].map(function (x) { var o = Object.assign({}, q0); o.sort = x[0]; return '<a data-wd-nav href="' + qHref('wait', null, o) + '" aria-selected="' + ((q0.sort || '') === x[0]) + '">' + t(x[1]) + '</a>'; }).join('') + '</nav>' : '';
    return (tab === 'wait' ? waitSummary(g.wait) + sortBar : '') + (rows.length ? '<div class="q8l wd-l">' + rows.join('') + '</div>' : A.empty(empty)) +
      (tab === 'done' ? '<p class="wd-his">' + ic('history') + H.lnk('PROD-HIS-001', null, t(L('Histori lengkap produksi', 'Full production history'))) + '</p>' : '');
  }

  /* ================= LEVEL 02 · Focus Mode (NP §16) ================= */
  function stageOf(b) {
    if (!b) return null;
    if (b.stage === 'hold') return 'hold';
    if (b.stage === 'ho12') return 'accept';
    if (b.stage === 'wash_q') return 'select';
    if (b.stage === 'washing') return b.run && b.run.spin ? 'spin' : 'wash';
    if (b.stage === 'dry_q') return 'dryer';
    if (b.stage === 'drying') return 'dry';
    if (b.stage === 'fin_ready') return 'handover';
    return 'done';
  }
  var STEPS = [L('Siap Cuci', 'Ready'), L('Cuci', 'Wash'), L('Spinning', 'Spin'), L('Menunggu Dryer', 'Awaiting Dryer'), L('Pengeringan', 'Drying'), L('Siap Finalisasi', 'Ready for Finalization'), L('Selesai', 'Done')];
  var STEP_OF = { accept: 0, select: 0, wash: 1, spin: 2, dryer: 3, dry: 4, handover: 5, done: 6 };
  function progress(st) {
    var cur = STEP_OF[st]; if (cur == null) return '';
    return '<ol class="sp8 wd-sp">' + STEPS.map(function (x, i) { var c = i < cur ? 'done' : i === cur ? 'now' : ''; return '<li class="' + c + '"><span>' + (i < cur ? ic('check') : i + 1) + '</span><b>' + t(x) + '</b></li>'; }).join('') + '</ol>';
  }
  function backHref(q0, view) { return view === 'mach' ? mHref(q0.m || null, null, q0) : qHref(q0.tab || 'ready', null, q0); }
  function fHead(b, st, q0, view) {
    var mix = b.mixed ? P.mixOf(b) : null;
    return '<div class="wd-fh"><a data-wd-nav class="wd-back" href="' + backHref(q0, view) + '">' + ic('arrowl') + '<span>' + t(L('Kembali ke Antrean', 'Back to Queue')) + '</span></a>' +
      '<div class="wd-fh-t"><h2>' + P.cname(b.cl) + (mix ? ' <small>+ ' + (mix.length - 1) + ' ' + t(L('pelanggan', 'customers')) + '</small>' : '') + '</h2>' +
      '<div class="wc8-ids">' + P.refC(L('Batch', 'Batch'), b.id) + P.notaC(b) + '<span class="wc8-r"><span>' + t(L('Jenis', 'Type')) + '</span> <b>' + t(b.mixed ? L('Batch Gabungan Pelanggan', 'Mixed Customer Batch') : L('Batch Satu Pelanggan', 'Single Customer Batch')) + '</b></span></div>' +
      '<div class="wd-fh-c">' + stageChip(b) + rwChip(b) + P.priC(b.pri) + '</div></div>' + progress(st) + '</div>';
  }
  function bar(main, side) { return '<div class="wd-ab">' + (side || '') + main + '</div>'; }
  function xl(kind, label, icon, o) { o = o || {}; o.cls = 'btn-xl' + (o.cls ? ' ' + o.cls : ''); return A.btn(kind, label, icon, o); }
  function issueBtn() { return A.btn('ghost', L('Laporkan Kendala', 'Report Issue'), 'alert', { act: 'wissue', cls: 'btn-xl wd-iss' }); }
  function batchFacts(b, extra) {
    return kv([[L('Kelompok cucian', 'Laundry group'), P.catC(b.cat)], [L('Berat referensi', 'Reference weight'), '<b class="num">' + kg(b.kg) + '</b>'], [L('Jumlah', 'Quantity'), P.pcs(b.pcs)]].concat(extra || [])) + P.mixBox(b) +
      (b.flags && b.flags.length ? '<div class="hr8-x">' + P.flagsC(b.flags) + '</div>' : '');
  }
  // NV-WD-14 · Rewash from QC: everything from the existing QC / rework record, nothing typed again.
  function rewashBox(b) {
    if (!b.parent) return '';
    var rw = b.rw ? E.rw(b.rw) : null, qc = rw ? T(E.QC_FAIL[rw.reason] || [rw.reason, rw.reason]) : null;
    return '<section class="card wd-rw"><h3>' + ic('refresh') + t(L('CUCI ULANG', 'REWASH')) + '</h3>' + kv([[L('Batch asal', 'Original batch'), P.bLink(b.parent)], rw ? [L('Referensi rework', 'Rework reference'), '<span class="mono6">' + esc(rw.id) + '</span>'] : null,
      rw ? [L('Alasan QC', 'QC reason'), '<b>' + esc(qc) + '</b>'] : null, rw ? [L('Quantity cuci ulang', 'Rewash quantity'), '<b class="num">' + P.pcs(rw.qty) + (rw.kg != null ? ' · ' + kg(rw.kg) : '') + '</b>'] : null,
      rw && rw.note ? [L('Catatan QC', 'QC note'), esc(T(rw.note))] : null, rw ? [L('Dilaporkan oleh', 'Reported by'), P.emp(rw.op) + ' · <span class="num">' + hm(rw.at) + '</span>'] : null].filter(Boolean)) +
      '<p class="sub5">' + t(L('Histori cuci sebelumnya tetap ada di batch asal.', 'The earlier washing history stays on the original batch.')) + '</p></section>';
  }
  function holdBox(b) {
    return card(L('Batch ditahan', 'Batch on hold'), note(t(L('Batch ini ditahan supervisor: ', 'This batch is on hold by the supervisor: ')) + esc(b.hold ? b.hold.reason : ''), 'pause', 'crit') + batchFacts(b), { icon: 'pause' }) +
      (can('prod.spv') ? bar(xl('blue', L('Lanjutkan Batch', 'Resume Batch'), 'play', { act: 'wresume' })) : '');
  }
  // Capacity: reference weight against the actual machine capacity; the % is the existing load ratio (kg / cap).
  function loadBar(b, m) {
    if (!m || !m.cap) return '<span class="sub5">' + t(L('Kapasitas tidak tercatat di Mesin Master.', 'Capacity not recorded in the Machine Master.')) + '</span>';
    var p = Math.round(b.kg / m.cap * 100);
    return '<div class="wd-ld"><div><span>' + t(L('Berat referensi', 'Reference weight')) + '</span><b class="num">' + kg(b.kg) + '</b></div><div><span>' + t(L('Kapasitas mesin', 'Machine capacity')) + '</span><b class="num">' + m.cap + ' kg</b></div>' + P.utilBar(p, { low: E.cfg().under }) + '</div>';
  }
  function fits(b, m) { return !m.cap || b.kg <= m.cap || (b.ovr && b.mach === m.id); }
  function pick(list, b, pref) {
    var m = E.machine(pref); if (m && list.indexOf(m) >= 0 && E.machAvail(m) && fits(b, m)) return m.id;
    var f = list.filter(function (x) { return E.machAvail(x) && fits(b, x); }).sort(function (a, c) { return a.cap - c.cap; })[0];
    return f ? f.id : '';
  }
  function machPick(list, cur, b) {
    return '<div class="wd-pick" role="radiogroup">' + list.map(function (m) {
      var s = machState(m), free = E.machAvail(m), fit = fits(b, m), on = cur === m.id, why = !free ? (s.k === 'lock' ? L('Memerlukan Supervisor Release', 'Needs Supervisor Release') : m.batch ? L('Digunakan ', 'In use ') : '') : !fit ? L('Kapasitas kurang', 'Not enough capacity') : '';
      return '<label class="wd-pk wd-m-' + s.k + (!free || !fit ? ' is-off' : '') + (on ? ' is-on' : '') + '"><input type="radio" class="sr" name="mach" value="' + esc(m.id) + '"' + (on ? ' checked' : '') + (!free || !fit ? ' disabled' : '') + '>' +
        '<span class="wd-m-i wd-i-' + m.type + '">' + ic(m.type === 'dryer' ? 'wind' : 'washer') + '</span><b>' + esc(m.id) + '</b><span class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</span>' + A.chip(s.tone, s.l, s.icon) +
        (why ? '<small>' + t(why) + (m.batch ? '<span class="mono6">' + esc(m.batch) + '</span>' : '') + '</small>' : '') + '</label>';
    }).join('') + '</div>';
  }
  function progLine(k) { var p = E.WASH_PROGS[k]; return p ? '<span>' + ic('cog') + '<b>' + t(p.n) + '</b></span><span>' + ic('clock') + '<b class="num">' + p.min + '</b> ' + t(L('menit', 'min')) + '</span><span>' + ic('zap') + '<b class="num">' + p.temp + '°C</b></span><span>' + ic('flask') + t(p.chem) + '</span>' : ''; }

  function acceptStage(b) {
    var h = E.hoOpen('t1t2', b.id);
    var body = card(L('Serah Terima dari Receiving & Sorting', 'Handover from Receiving & Sorting'), batchFacts(b, h ? [[L('Diserahkan oleh', 'Handed over by'), P.emp(h.sender) + ' · <span class="num">' + hm(h.at) + '</span>'], [L('Kondisi', 'Condition'), A.chip(E.COND[h.cond][1], E.COND[h.cond][0])]] : []), { icon: 'inbox' });
    var ok = h && E.canReceive(cx(), h);
    return body + (ok ? P.whoPick('t2', L('Diterima oleh', 'Accepted by'), true) + bar(xl('primary', L('TERIMA BATCH', 'ACCEPT BATCH'), 'checkc', { act: 'waccept' }), A.btn('ghost', L('Ada Selisih', 'Difference'), 'alert', { go: 'PROD-HO-001', cls: 'btn-xl' }))
      : note(t(L('Menunggu diterima tim Washing & Drying.', 'Waiting to be accepted by Washing & Drying.')), 'hourglass', 'info'));
  }
  function selectStage(b, q0) {
    var ws = E.washers(), cur = pick(ws, b, q0.m || b.mach), m = E.machine(cur);
    return rewashBox(b) + card(L('Batch', 'Batch'), batchFacts(b, [[L('Mesin rekomendasi', 'Recommended machine'), esc(b.mach || '—')]]) + (T((E.rcv(b.rcvs[0]) || {}).special) ? note(t(E.rcv(b.rcvs[0]).special), 'alert', 'warn') : ''), { icon: 'layers' }) +
      card(L('Pilih Mesin Cuci', 'Select Washer'), machPick(ws, cur, b) + '<div id="wd-ld">' + (m ? loadBar(b, m) : note(t(L('Belum ada mesin cuci yang tersedia dan cukup kapasitasnya. Tunggu mesin selesai atau minta supervisor.', 'No available washer with enough capacity yet. Wait for one to finish or ask the supervisor.')), 'hourglass', 'warn')) + '</div>', { icon: 'washer' }) +
      card(L('Program cuci', 'Wash program'), '<div class="pg8 wd-pg" id="wd-pg">' + progLine(b.prog) + '</div><details class="wd-more"><summary>' + ic('cog') + t(L('Ganti program', 'Change program')) + '</summary>' +
        fld(L('Program cuci', 'Wash program'), sel('prog', Object.keys(E.WASH_PROGS).map(function (k) { var x = E.WASH_PROGS[k]; return [k, T(x.n) + ' · ' + x.min + ' mnt · ' + x.temp + '°C']; }), b.prog), { wide: true }) + '</details>' +
        '<p class="sub5">' + t(L('Bahan kimia mengikuti program (tidak ada input manual di alur ini).', 'Chemicals follow the program (no manual input in this flow).')) + '</p>', { icon: 'flask' }) +
      P.whoPick('t2', null, true) + (t2() ? bar(xl('primary', b.parent ? L('PROSES CUCI ULANG', 'START REWASH') : L('MULAI CUCI', 'START WASHING'), 'play', { act: 'wstart', id: 'wd-go' }), issueBtn()) : readOnly());
  }
  function runCard(b, k) {
    var r = b.run, end = E.runEnd(b);
    return '<div class="wd-run"><div class="wd-run-m">' + ic(k === 'dry' ? 'wind' : 'washer') + '<b>' + esc(r.mach || T(E.DRY_METHODS[r.method] || '')) + '</b></div>' +
      '<div class="wd-run-s">' + t(k === 'dry' ? L('SEDANG DIKERINGKAN', 'DRYING') : L('SEDANG DICUCI', 'WASHING')) + '</div>' + timer(r.start, 'wd-big') +
      '<div class="wd-run-f"><span>' + t(L('Mulai pukul ', 'Started at ')) + '<b class="num">' + hm(r.start) + '</b></span>' + (end ? '<span>' + t(L('Perkiraan selesai (program) ', 'Expected finish (program) ')) + '<b class="num">' + E.hm(end) + '</b></span>' : '') + '<span>' + t(L('Pelaksana: ', 'Executor: ')) + '<b>' + P.emp(r.op) + '</b></span></div>' +
      '<p class="sub5">' + t(L('Timer tidak menyelesaikan proses otomatis. Konfirmasi setelah cek fisik.', 'The timer never completes the process. Confirm after the physical check.')) + '</p></div>';
  }
  function washStage(b) {
    var m = E.machine(b.run.mach);
    return rewashBox(b) + card(L('Washing', 'Washing'), runCard(b, 'wash') + batchFacts(b, [[L('Program', 'Program'), t((E.WASH_PROGS[b.run.prog] || {}).n)], [L('Bahan kimia', 'Chemicals'), esc(b.run.chem || '—')]]), { icon: 'droplet' }) +
      (m ? card(L('Muatan mesin', 'Machine load'), loadBar(b, m), { icon: 'scale' }) : '') + P.whoPick('t2') +
      (t2() ? bar(xl('primary', L('MULAI SPINNING', 'START SPINNING'), 'refresh', { act: 'wspin' }), issueBtn()) : readOnly());
  }
  // NV-WD-05 · one physical washer, two compartments shown side by side; only one runs at a time.
  function spinStage(b) {
    var r = b.run, wMs = msOf(r.spin) - msOf(r.start);
    return card(L('Spinning', 'Spinning'), '<div class="wd-tub"><div class="wd-tub-i is-done"><span>' + t(L('WASHING', 'WASHING')) + '</span><b>' + t(L('Selesai', 'Done')) + '</b><em class="num">' + mins(wMs) + '</em></div>' +
        '<div class="wd-tub-i is-on"><span>' + t(L('SPINNING', 'SPINNING')) + '</span><b>' + t(L('Aktif', 'Active')) + '</b>' + timer(r.spin, 'wd-big') + '</div></div>' +
        '<div class="wd-run-f"><span>' + ic('washer') + '<b>' + esc(r.mach) + '</b></span><span>' + t(L('Spinning mulai ', 'Spinning started ')) + '<b class="num">' + hm(r.spin) + '</b></span><span>' + t(L('Oleh ', 'By ')) + '<b>' + P.emp(r.spinBy) + '</b></span></div>' +
        '<p class="sub5">' + ic('lock') + t(L('Mesin ini tetap terkunci untuk batch ini sampai Selesai Spinning. Washing baru tidak bisa dimulai di mesin yang sama.', 'This machine stays locked to this batch until Spinning is completed. A new wash cannot start on the same machine.')) + '</p>' + batchFacts(b), { icon: 'refresh' }) +
      P.whoPick('t2', L('Diselesaikan oleh', 'Completed by')) + (t2() ? bar(xl('primary', L('SELESAI SPINNING', 'COMPLETE SPINNING'), 'checkc', { act: 'wfinish' }), issueBtn()) : readOnly());
  }
  function dryerStage(b) {
    var c0 = E.CATS[b.cat] || E.CATS.white, method = E.DRY_METHODS[c0.dry] ? c0.dry : 'machine', prog = E.DRY_PROGS[c0.dry] ? c0.dry : 'P-DMD', ds = E.dryers(), cur = pick(ds, b, null), dp = E.DRY_PROGS[prog];
    var wr = lastRun(b, 'wash'), w = waitSince(b);
    return rewashBox(b) + card(L('Menunggu Dryer', 'Awaiting Dryer'), kv([[L('Washing selesai', 'Washing completed'), wr && wr.end ? '<span class="num">' + hm(wr.end) + '</span> · ' + esc(wr.mach) : '—'], [L('Spinning', 'Spinning'), wr && wr.spin ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.end) - msOf(wr.spin)) + '</span>' : t(L('Tidak tercatat (data lama)', 'Not recorded (older data)'))],
        [L('Waktu tunggu', 'Waiting time'), w ? timer(w) : t(L('Belum tersedia', 'Not available'))], [L('Berat referensi', 'Reference weight'), '<b class="num">' + kg(b.kg) + '</b>'], [L('Kelompok', 'Group'), P.catC(b.cat)]]), { icon: 'hourglass' }) +
      (method !== 'machine' ? note(t(L('Kategori ini memakai metode ', 'This category uses the method ')) + '<b>' + t(E.DRY_METHODS[method]) + '</b>. ' + t(L('Pilih dryer hanya bila perlu.', 'Pick a dryer only when needed.')), 'alert', 'info') : '') +
      card(L('Pilih Pengering', 'Select Dryer'), '<input type="hidden" name="method" value="' + (cur ? 'machine' : method) + '" id="wd-meth">' + machPick(ds, cur, b) + '<div id="wd-ld">' + (cur ? loadBar(b, E.machine(cur)) : note(t(L('Semua dryer sedang dipakai atau belum siap. Batch tetap menunggu.', 'All dryers are in use or not ready. The batch keeps waiting.')), 'hourglass', 'warn')) + '</div>' +
        '<p class="sub5">' + t(L('Berat referensi adalah berat kering dari Receiving, bukan berat cucian basah.', 'The reference weight is the dry weight from Receiving, not the wet weight.')) + '</p>', { icon: 'wind' }) +
      '<details class="wd-more card"><summary>' + ic('cog') + t(L('Program & metode lain (otomatis)', 'Program & other methods (automatic)')) + '</summary>' +
        fld(L('Metode', 'Method'), choice('dmethod', Object.keys(E.DRY_METHODS).map(function (k) { return [k, E.DRY_METHODS[k], k === 'machine' ? 'wind' : k === 'air' ? 'sparkles' : k === 'hang' ? 'layers' : 'star']; }), cur ? 'machine' : method, { cls: 'ch8-grid' }), { wide: true }) +
        '<div class="f6-g">' + fld(L('Program', 'Program'), sel('prog', Object.keys(E.DRY_PROGS).map(function (k) { return [k, E.DRY_PROGS[k].n]; }), prog)) + fld(L('Suhu (°C)', 'Temperature (°C)'), inp('temp', dp.temp, { num: true })) + fld(L('Durasi (menit)', 'Duration (min)'), inp('dur', dp.min, { num: true })) + '</div>' +
        fld(L('Catatan', 'Notes'), inp('note', ''), { wide: true }) + '</details>' +
      P.whoPick('t2', null, true) + (t2() ? bar(xl('primary', L('MULAI PENGERINGAN', 'START DRYING'), 'play', { act: 'dstart' }), issueBtn()) : readOnly());
  }
  function dryStage(b) {
    var m = b.run.mach ? E.machine(b.run.mach) : null;
    return card(L('Drying', 'Drying'), runCard(b, 'dry') + batchFacts(b, [[L('Program', 'Program'), t(E.DRY_PROGS[b.run.prog] ? E.DRY_PROGS[b.run.prog].n : E.DRY_METHODS[b.run.method])], b.run.temp ? [L('Suhu', 'Temperature'), b.run.temp + '°C'] : null].filter(Boolean)), { icon: 'wind' }) +
      (m ? card(L('Muatan mesin', 'Machine load'), loadBar(b, m), { icon: 'scale' }) : '') +
      card(L('Hasil pengeringan', 'Drying result'), choice('cond', [['ok', L('Kering sempurna', 'Fully dry')], ['damp', L('Sedikit lembap, lanjut', 'Slightly damp, continue')]], 'ok'), { icon: 'checkc' }) +
      P.whoPick('t2', L('Diselesaikan oleh', 'Completed by')) + (t2() ? bar(xl('primary', L('SELESAI PENGERINGAN', 'COMPLETE DRYING'), 'checkc', { act: 'dfinish' }), issueBtn()) : readOnly());
  }
  function processRows(b) {
    var wr = lastRun(b, 'wash'), dr = lastRun(b, 'dry');
    return [[L('Mesin cuci', 'Washer'), wr ? esc(wr.mach) : '—'], [L('Dryer', 'Dryer'), dr ? esc(dr.mach || T(E.DRY_METHODS[dr.method] || '')) : '—'],
      [L('Washing', 'Washing'), wr && wr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.spin || wr.end) - msOf(wr.start)) + '</span>' : '—'],
      [L('Spinning', 'Spinning'), wr && wr.spin && wr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.end) - msOf(wr.spin)) + '</span>' : t(L('Tidak tercatat', 'Not recorded'))],
      [L('Drying', 'Drying'), dr && dr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(dr.end) - msOf(dr.start)) + '</span>' : '—'],
      [L('Pelaksana', 'Executors'), [wr && wr.op, dr && dr.op].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).map(P.emp).join(', ') || '—']];
  }
  function handoverStage(b) {
    return card(L('Siap Finalisasi', 'Ready for Finalization'), kv([[L('Batch', 'Batch'), '<span class="mono6">' + esc(b.id) + '</span>'], [L('Jenis batch', 'Batch type'), t(b.mixed ? L('Batch Gabungan Pelanggan', 'Mixed Customer Batch') : L('Batch Satu Pelanggan', 'Single Customer Batch'))],
        [L('Berat referensi', 'Reference weight'), '<b class="num">' + kg(b.kg) + '</b>'], [L('Kelompok', 'Group'), P.catC(b.cat)]].concat(processRows(b)).concat([[L('Tujuan', 'Destination'), '<b>' + t(L('Finishing', 'Finishing')) + '</b>']])) + P.mixBox(b), { icon: 'swap' }) +
      P.whoPick('t2', L('Diserahkan oleh', 'Handed over by'), true) +
      (can('prod.ho23') ? bar(xl('primary', L('SERAHKAN KE FINISHING', 'HAND OVER TO FINISHING'), 'swap', { act: 'wsend' })) : note(t(E.MSG.noperm), 'lock', 'warn'));
  }
  function doneStage(b, q0, view) {
    var h = E.hoFor(b.id).filter(function (x) { return x.kind === 't2t3'; }).pop();
    return A.stateCard('success', L('Washing & Drying selesai.', 'Washing & Drying completed.'), null, L('Selesai', 'Completed')) +
      card(L('Handover 2', 'Handover 2'), kv([[L('Status', 'Status'), stageChip(b)], h ? [L('Diserahkan oleh', 'Handed over by'), P.emp(h.sender) + ' · <span class="num">' + hm(h.at) + '</span>'] : null, h && h.receiver ? [L('Diterima oleh', 'Accepted by'), P.emp(h.receiver) + ' · <span class="num">' + hm(h.recAt) + '</span>'] : null].filter(Boolean).concat(processRows(b))) +
        note(t(L('Finishing tidak dimulai otomatis. Tim Finishing menerima batch ini dari antreannya.', 'Finishing does not start automatically. Finishing accepts this batch from its queue.')), 'swap', 'info'), { icon: 'checkc' }) +
      bar(A.btn('primary', L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { act: 'wback', val: backHref(q0, view), cls: 'btn-xl' }));
  }
  function readOnly() { return note(t(L('Hanya lihat: akun ini tidak memegang izin Washing & Drying.', 'View only: this account does not hold the Washing & Drying permission.')), 'lock', 'info'); }
  function focusBody(b, q0, view) {
    var st = stageOf(b), body;
    if (st === 'hold') body = holdBox(b);
    else if (st === 'accept') body = acceptStage(b);
    else if (st === 'select') body = selectStage(b, q0);
    else if (st === 'wash') body = washStage(b);
    else if (st === 'spin') body = spinStage(b);
    else if (st === 'dryer') body = dryerStage(b);
    else if (st === 'dry') body = dryStage(b);
    else if (st === 'handover') body = handoverStage(b);
    else body = doneStage(b, q0, view);
    return '<div class="wd-f" data-stage="' + st + '">' + fHead(b, st, q0, view) + body + '</div>';
  }

  /* ================= Machine Focus Panel (NP §08.6, §18.4–18.6, §19.1–19.2) ================= */
  // Existing definitions only: util = machinesLive (run minutes today since 06:00 ÷ minutes since 06:00, Phase 8),
  // load = batch kg ÷ machine capacity. Washing / Spinning minutes are read from the recorded runs.
  function phaseMinutes(id) {
    var t0 = E.ms(E.TODAY + ' 06:00'), now = E.now(), w = 0, s = 0, d = 0;
    E.state().batches.forEach(function (b) { (b.runs || []).forEach(function (r) {
      if (r.mach !== id) return;
      var a = Math.max(t0, msOf(r.start)), z = Math.min(now, r.end ? msOf(r.end) : now), sp = r.spin ? Math.min(z, Math.max(a, msOf(r.spin))) : z;
      if (z <= a) return;
      if (r.k === 'dry') d += z - a; else { w += sp - a; s += z - sp; }
    }); });
    return { w: Math.round(w / 60000), s: Math.round(s / 60000), d: Math.round(d / 60000) };
  }
  function machPanel(m, q0) {
    var s = machState(m), live = E.machinesLive([m.type]).filter(function (x) { return x.m.id === m.id; })[0] || {}, pm = phaseMinutes(m.id), b = s.b;
    var head = '<div class="wd-mp-h"><span class="wd-m-i wd-i-' + m.type + '">' + ic(m.type === 'dryer' ? 'wind' : 'washer') + '</span><div><h2>' + esc(m.id) + '</h2><p>' + t(T(E.MACH_TYPES[m.type][0])) + (m.spec ? ' · ' + esc(m.spec) : '') + (m.retired ? ' · ' + t(L('mesin lama', 'old machine')) : '') + '</p></div>' + A.chip(s.tone, s.l, s.icon) + '</div>';
    var facts = kv([[L('Kapasitas', 'Capacity'), '<b class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</b>'], [L('Fungsi', 'Functions'), (m.functions || []).map(function (f) { return t(P.fnName ? P.fnName(f) : f); }).join(' · ') || '—'], [L('Status Mesin Master', 'Machine Master status'), esc(T((E.MACH_ST[m.st] || [L(m.st, m.st)])[0]))], [L('Siklus tercatat', 'Recorded cycles'), m.cycles != null ? '<span class="num">' + m.cycles + '</span>' : '—']]);
    var util = '<div class="wd-ut"><h4>' + t(L('Pemanfaatan Mesin hari ini', 'Machine Utilization today')) + '</h4><div class="wd-ut-g">' +
      (m.type === 'dryer' ? '<div><span>' + t(L('Durasi Drying', 'Drying time')) + '</span><b class="num">' + pm.d + ' ' + t(L('menit', 'min')) + '</b></div>' : '<div><span>' + t(L('Durasi Washing', 'Washing time')) + '</span><b class="num">' + pm.w + ' ' + t(L('menit', 'min')) + '</b></div><div><span>' + t(L('Durasi Spinning', 'Spinning time')) + '</span><b class="num">' + pm.s + ' ' + t(L('menit', 'min')) + '</b></div>') +
      '<div><span>' + t(L('Periode', 'Period')) + '</span><b class="num">06:00–' + E.hm(E.now()) + '</b></div></div>' +
      (live.util != null ? P.utilBar(live.util, { warn: 101 }) + '<p class="sub5">' + t(L('Definisi sistem yang ada (Phase 8): menit mesin berjalan hari ini ÷ menit sejak 06:00. Belum dikonfirmasi Owner sebagai KPI resmi.', 'Existing system definition (Phase 8): machine running minutes today ÷ minutes since 06:00. Not yet confirmed by the Owner as the official KPI.')) + '</p>' : '<p class="sub5">' + t(L('Persentase belum tersedia.', 'Percentage not available.')) + '</p>') + '</div>';
    var rel = s.k === 'lock' ? card(L('Belum Diverifikasi', 'Unverified'), '<p>' + t(L('Mesin belum dapat digunakan. Memerlukan Supervisor Release.', 'The machine cannot be used yet. It needs a Supervisor Release.')) + '</p>' +
      (can('prod.spv') || can('mnt.manage') ? A.btn('blue', L('Supervisor Release', 'Supervisor Release'), 'checkc', { act: 'mrelease', val: m.id, cls: 'btn-xl' }) : '<button type="button" class="btn btn-primary btn-xl" disabled>' + ic('play') + '<span>' + t(m.type === 'dryer' ? L('MULAI PENGERINGAN', 'START DRYING') : L('MULAI CUCI', 'START WASHING')) + '</span></button>'), { icon: 'lock', cls: 'card-crit7' }) : '';
    var next = '';
    if (!b && E.machAvail(m)) {
      var cand = (m.type === 'dryer' ? E.batches(['dry_q']) : E.batches(['wash_q'])).filter(function (x) { return fits(x, m); });
      next = card(m.type === 'dryer' ? L('Batch menunggu dryer yang muat', 'Batches waiting for a dryer that fit') : L('Batch siap cuci yang muat', 'Ready batches that fit'), cand.length ? '<div class="wd-nx">' + cand.slice(0, 4).map(function (x) {
        return '<a data-wd-nav class="wd-nx-i" href="' + mHref(m.id, x.id, q0) + '"><b>' + P.cname(x.cl) + '</b><span class="mono6">' + esc(x.id) + '</span><span class="num">' + kg(x.kg) + '</span>' + rwChip(x) + ic('chevr') + '</a>';
      }).join('') + '</div>' : A.empty(L('Tidak Ada Pekerjaan', 'No Tasks Available')), { icon: 'list' });
    }
    return '<section class="card wd-mp">' + head + facts + (b && m.cap ? loadBar(b, m) : '') + util + '</section>' + rel + next;
  }

  /* ================= Page ================= */
  V[SCR] = {
    title: function () { return L('Pencucian & Pengeringan', 'Washing & Drying'); },
    render: function (c) {
      var q0 = c.q || {}, view = q0.view === 'batch' ? 'batch' : 'mach', g = data(), b = c.rec ? E.batch(c.rec) : null, m = q0.m ? E.machine(q0.m) : null;
      var tab = q0.tab && g[q0.tab] ? q0.tab : null;
      if (!tab) tab = b ? (groupOf(b) || 'done') : ['ready', 'run', 'wait', 'fin'].filter(function (k) { return g[k].length; })[0] || 'ready';
      var sw = '<nav class="wd-sw" aria-label="' + t(L('Tampilan', 'View')) + '">' + [['mach', L('Tampilan Mesin', 'Machine View'), 'grid'], ['batch', L('Antrean Batch', 'Batch Queue'), 'list']].map(function (x) {
        return '<a data-wd-nav href="' + href(SCR, null, { view: x[0] }) + '" aria-selected="' + (view === x[0]) + '"' + (view === x[0] ? ' aria-current="true"' : '') + '>' + ic(x[2]) + '<span>' + t(x[1]) + '</span></a>';
      }).join('') + '</nav>';
      var all = machines('all'), has = !!(b || m), left, right;
      if (view === 'mach') {
        left = activeStrip(q0, m && m.id) + machGrid(q0, m && m.id);
        right = b ? (m && m.batch === b.id ? machPanel(m, q0) : '') + focusBody(b, Object.assign({ tab: tab }, q0), view) : m ? '<div class="wd-f">' + '<a data-wd-nav class="wd-back" href="' + mHref(null, null, q0) + '">' + ic('arrowl') + '<span>' + t(L('Kembali ke Mesin', 'Back to Machines')) + '</span></a>' + machPanel(m, q0) + '</div>' : '<div class="wd-f wd-f0">' + A.empty(L('Pilih kartu mesin untuk melihat detail dan pekerjaan aktif.', 'Pick a machine card to see its details and active work.')) + '</div>';
      } else {
        left = tabsBar(g, tab, q0) + '<div class="wd-tools"><label class="wd-s">' + ic('search') + '<input type="search" data-f="q" value="' + esc(q0.q || '') + '" placeholder="' + esc(T(L('Cari pelanggan, nota atau batch', 'Search customer, nota or batch'))) + '" aria-label="' + esc(T(L('Cari', 'Search'))) + '"></label></div>' + queue(c, g, tab, q0);
        right = b ? focusBody(b, Object.assign({ tab: tab }, q0), view) : '<div class="wd-f wd-f0">' + A.empty(L('Pilih kartu batch di antrean untuk mulai.', 'Pick a batch card in the queue to start.')) + '</div>';
      }
      if (c.rec && !b) right = '<div class="wd-f">' + A.empty(L('Batch tidak ditemukan.', 'Batch not found.')) + '</div>';
      return '<div class="wd' + (has ? ' wd-has' : '') + ' wd-v-' + view + '"><div class="wd-top">' + attLine() + overview(all) + sw + '</div>' +
        '<div class="wd-split"><div class="wd-q">' + left + '</div>' + right + '</div></div>';
    },
    after: function (c) {
      var view = document.getElementById('view'); if (!view || !view.querySelector('.wd')) return;
      startTicker();
      var f = view.querySelector('.wd-f[data-stage]'), b = c.rec ? E.batch(c.rec) : null;
      if (f && b) bindPick(f, b);
      var key = (c.rec || '') + '|' + (b ? stageOf(b) : '') + '|' + (c.q && c.q.m || '');
      if (f && key !== lastKey && lastKey !== null) setTimeout(function () { var top = f.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > top) window.scrollTo(0, Math.max(0, top)); }, 320);
      lastKey = key;
      var cur = view.querySelector('.wd-c.is-cur, .wd-m.is-cur'); if (cur && cur.scrollIntoView && window.innerWidth >= 1000) cur.scrollIntoView({ block: 'nearest' });
    },
    act: {
      waccept: function (el) { guard(el, function () {
        var h = E.hoOpen('t1t2', A.S.rec); if (!h) { A.rerender(); return; }
        var r = E.accept(cx(), h.id, {}); if (!r.ok) return fail(r);
        follow(); toast(L('Batch diterima. Pilih mesin cuci.', 'Batch accepted. Select a washer.'));
      }); },
      wstart: function (el) { guard(el, function () {
        var v = vals(document.querySelector('.wd-f')); if (!v.mach) { A.toast(L('Pilih mesin cuci dulu.', 'Select a washer first.'), 'warn'); return; }
        var r = E.startWash(cx(), A.S.rec, { mach: v.mach, prog: v.prog }); if (!r.ok) { A.rerender(); return fail(r); }
        follow(); toast(L('Cuci dimulai di ' + v.mach + '.', 'Washing started on ' + v.mach + '.'));
      }); },
      wspin: function (el) { guard(el, function () { var r = E.startSpin(cx(), A.S.rec, {}); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Spinning dimulai.', 'Spinning started.')); }); },
      wfinish: function (el) { guard(el, function () { var r = E.finishWash(cx(), A.S.rec, {}); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Spinning selesai. Mesin cuci dilepas. Batch menunggu dryer.', 'Spinning completed. The washer is released. The batch waits for a dryer.')); }); },
      dstart: function (el) { guard(el, function () {
        var v = vals(document.querySelector('.wd-f')), method = v.dmethod || v.method || 'machine';
        if (method === 'machine' && !v.mach) { A.toast(L('Pilih dryer dulu.', 'Select a dryer first.'), 'warn'); return; }
        var r = E.startDry(cx(), A.S.rec, { method: method, mach: v.mach, prog: v.prog, temp: num(v.temp), dur: num(v.dur), note: v.note }); if (!r.ok) { A.rerender(); return fail(r); }
        follow(); toast(L('Pengeringan dimulai.', 'Drying started.'));
      }); },
      dfinish: function (el) { guard(el, function () { var v = vals(document.querySelector('.wd-f')), r = E.finishDry(cx(), A.S.rec, { cond: v.cond }); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Pengeringan selesai. Batch siap finalisasi.', 'Drying completed. The batch is ready for finalization.')); }); },
      wsend: function (el) { guard(el, function () { var r = E.send(cx(), A.S.rec, {}); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Diserahkan ke Finishing. Menunggu diterima tim Finishing.', 'Handed over to Finishing. Waiting for Finishing to accept.')); }); },
      wissue: function () { var b = E.batch(A.S.rec); if (!b) return; P.issueDlg({ stage: ['dry_q', 'drying'].indexOf(b.stage) >= 0 ? 'dry' : 'wash', batch: b.id, run: !!b.run, mach: b.run ? b.run.mach : null }); },
      wresume: function () { var id = A.S.rec; P.reasonDlg({ title: L('Lanjutkan batch', 'Resume the batch'), sub: esc(id), label: L('Catatan', 'Note'), fn: function (n0) { return E.spvResume(cx(), id, n0); } }); },
      mrelease: function (el) { var id = el.getAttribute('data-val'); P.reasonDlg({ title: L('Supervisor Release', 'Supervisor Release'), sub: '<b class="mono6">' + esc(id) + '</b>', label: L('Catatan verifikasi', 'Verification note'), fn: function (n0) { return E.setMachine(cx(), id, 'normal', n0); }, done: L('Mesin dilepas untuk dipakai.', 'The machine is released for use.') }); },
      wback: function (el) { location.hash = el.getAttribute('data-val'); }
    }
  };
  var lastKey = null, busy = false, tick = null;
  function attLine() {
    var c = cx(), X = window.JFATT, st = X && X.status ? X.status(c) : null, name = esc(String(c && c.name || '').split(' ')[0]);
    var chip = !st ? '' : st.state === 'working' ? A.chip('ok', L('Sudah Clock In · ' + hm(st.open.inAt), 'Clocked In · ' + hm(st.open.inAt)), 'checkc') : A.chip('warn', L('Belum Clock In', 'Not Clocked In'), 'clock');
    return '<div class="wd-att">' + ic('user') + '<b>' + name + '</b>' + chip + '</div>';
  }
  // Live capacity line when another machine is picked; the selection is not a reservation.
  function bindPick(f, b) {
    f.addEventListener('change', function (e) {
      var r = e.target;
      if (r.name === 'mach') {
        f.querySelectorAll('.wd-pk').forEach(function (l) { l.classList.toggle('is-on', l.querySelector('input').checked); });
        var m = E.machine(r.value), ld = f.querySelector('#wd-ld'); if (m && ld) ld.innerHTML = loadBar(b, m);
        var me = f.querySelector('#wd-meth'); if (me) me.value = 'machine';
        var dm = f.querySelector('[name=dmethod][value=machine]'); if (dm) dm.checked = true;
      }
      if (r.name === 'prog' && f.querySelector('#wd-pg')) f.querySelector('#wd-pg').innerHTML = progLine(r.value);
      if (r.name === 'prog' && E.DRY_PROGS[r.value]) { var d = E.DRY_PROGS[r.value], tp = f.querySelector('[name=temp]'), du = f.querySelector('[name=dur]'); if (tp) tp.value = d.temp; if (du) du.value = d.min; }
    });
  }
  // One ticker for the page: every timer is recomputed from its recorded start and the engine clock.
  function startTicker() {
    if (tick) clearInterval(tick);
    tick = setInterval(function () {
      var els = document.querySelectorAll('[data-wd-t]'); if (!els.length || A.S.screen !== SCR) { clearInterval(tick); tick = null; return; }
      var now = E.now(); els.forEach(function (el) { el.textContent = dur(now - +el.getAttribute('data-wd-t')); });
    }, 1000);
  }
  // After a mutation the page shows the authoritative record again; in Batch View the queue follows the batch to its
  // new tab so the open card and the Focus Mode stay in step.
  function follow() {
    var q0 = Object.assign({}, A.S.q || {}), b = E.batch(A.S.rec);
    if (q0.view === 'batch' && b) { q0.tab = groupOf(b) || 'done'; var h = href(SCR, b.id, q0); if (location.hash !== h) { location.hash = h; return; } }
    A.rerender();
  }
  function toast(msg) { setTimeout(function () { A.toast(msg); }, 280); }
  function fail(r) { A.toast(r && r.msg ? r.msg : E.MSG.invalid, 'crit'); return false; }
  // NP §16.5 action safety: one tap = one request. The engine also refuses a second identical mutation by stage.
  function guard(el, fn) {
    if (busy) return; busy = true; if (el) { el.disabled = true; el.classList.add('is-busy'); }
    try { fn(); } catch (e) { console.error(e); A.toast(L('Terjadi kesalahan. Coba Lagi.', 'Something went wrong. Try Again.'), 'crit'); }
    setTimeout(function () { busy = false; if (el && document.body.contains(el)) { el.disabled = false; el.classList.remove('is-busy'); } }, 700);
  }
  A.WD = { groupOf: groupOf, stageOf: stageOf, machState: machState, waitSince: waitSince };
})();
