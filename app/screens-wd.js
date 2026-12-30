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
   The old detail screens (PROD-WASH-001/002, PROD-DRY-001/002, PROD-MACH-001, PROD-HO-002) stay reachable.
   v1.1 (NP-JFRESH-PROD-WASHING-001 v1.1, NV v1.3, OD-IMP-WD-01..12): compact one-line machine summary, compact
   machine and batch cards without mutation buttons, one Focus Panel with one primary action and a "Detail Pekerjaan"
   area, the list and the panel as the only two columns of the split (fixes the overlap), an action footer inside the
   panel and an inline connection notice. Same engine calls, same stages, same permissions. */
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

  /* ================= Machines (NP §08 · v1.1 §11–§13) ================= */
  // Presentation of the existing machine status. No status is added; a running machine is described by its run.
  function machState(m) {
    var b = m.batch ? E.batch(m.batch) : null, r = b && b.run && b.run.mach === m.id ? b.run : null;
    if (r && r.k === 'wash') return r.spin ? { k: 'spin', l: L('Memeras', 'Spinning'), tone: 'appr', icon: 'refresh', b: b, since: r.spin } : { k: 'wash', l: L('Mencuci', 'Washing'), tone: 'info', icon: 'droplet', b: b, since: r.start };
    if (r && r.k === 'dry') return { k: 'dry', l: L('Mengeringkan', 'Drying'), tone: 'info', icon: 'wind', b: b, since: r.start };
    if (b) return { k: 'busy', l: L('Digunakan', 'In Use'), tone: 'info', icon: 'washer', b: b, since: m.since };
    if (m.retired) return { k: 'off', l: L('Tidak Aktif', 'Inactive'), tone: 'mute', icon: 'x' };
    if (E.fnDown(m)) return { k: 'down', l: L('Fungsi rusak', 'Function broken'), tone: 'crit', icon: 'wrench' };
    if (m.st === 'unverified') return { k: 'lock', l: L('Terkunci', 'Locked'), tone: 'warn', icon: 'lock' };
    if (m.st === 'normal' || m.st === 'idle') return { k: 'free', l: L('Tersedia', 'Available'), tone: 'ok', icon: 'checkc' };
    var x = E.MACH_ST[m.st] || [L(m.st, m.st), 'mute'];
    return { k: 'other', l: x[0], tone: x[1], icon: m.st === 'offline' ? 'x' : 'wrench' };
  }
  function machines(type) { return (type === 'dryer' ? [] : E.washers()).concat(type === 'washer' ? [] : E.dryers()); }
  function mIcon(m) { return ic(m.type === 'dryer' ? 'wind' : 'washer'); }
  // v1.1 §11: one inline line. The count is the same list the grid shows (washers + dryers of the Machine Master,
  // plus retired machines that still hold a batch). Retired machines are named, not hidden.
  function summary(list) {
    var c = { act: 0, free: 0, lock: 0, other: 0, old: 0 };
    list.forEach(function (m) { var s = machState(m).k; if (m.retired) c.old++; if (m.batch) c.act++; else if (s === 'free') c.free++; else if (s === 'lock') c.lock++; else c.other++; });
    var it = [[list.length, L('Mesin', 'Machines'), '']].concat([[c.act, L('Aktif', 'Active'), 'info'], [c.free, L('Tersedia', 'Available'), 'ok']]);
    if (c.lock) it.push([c.lock, L('Terkunci', 'Locked'), 'warn']);
    if (c.other) it.push([c.other, L('Perawatan / Tidak Aktif', 'Maintenance / Inactive'), 'crit']);
    return '<p class="wd-sum" aria-label="' + t(L('Ringkasan mesin', 'Machine overview')) + '">' + it.map(function (x) { return '<span class="wd-sum-' + (x[2] || 'all') + '"><b class="num">' + x[0] + '</b> ' + t(x[1]) + '</span>'; }).join('<i aria-hidden="true">·</i>') +
      (c.old ? '<small>' + t(L('termasuk ' + c.old + ' mesin lama yang masih memegang batch', 'incl. ' + c.old + ' old machines still holding a batch')) + '</small>' : '') + '</p>';
  }
  function mHref(id, rec, q0) { var o = { view: 'mach' }; if (id) o.m = id; if (q0 && q0.type) o.type = q0.type; return href(SCR, rec || null, o); }
  // v1.1 §12: icon, identifier, status, timer (or capacity). Fixed rows, so a ticking timer never moves the card.
  function machCard(m, cur, q0) {
    var s = machState(m), b = s.b;
    return '<a data-wd-nav class="wd-m wd-m-' + s.k + (cur ? ' is-cur' : '') + '" href="' + mHref(m.id, b ? b.id : null, q0) + '"' + (cur ? ' aria-current="true"' : '') + ' aria-label="' + esc(m.id + ' · ' + T(s.l)) + '">' +
      '<span class="wd-m-h"><span class="wd-m-i wd-i-' + m.type + '">' + mIcon(m) + '</span><b class="wd-m-id">' + esc(m.id) + '</b></span>' +
      '<span class="wd-m-r"><span class="wd-m-s wd-t-' + s.tone + '">' + ic(s.icon) + t(s.l) + '</span>' +
      (b ? timer(s.since, 'wd-m-t') : '<span class="wd-m-t wd-m-cap num">' + (m.cap ? m.cap + ' kg' : '—') + '</span>') + '</span>' +
      (b || m.retired ? '<span class="wd-m-c">' + (b ? P.cname(b.cl) + (b.mixed ? ' +' + ((P.mixOf(b) || []).length - 1) : '') : t(L('Mesin lama', 'Old machine'))) + '</span>' : '') + '</a>';
  }
  function seg(items, cls, label) {
    return '<nav class="wd-seg ' + cls + '" aria-label="' + t(label) + '">' + items.map(function (x) {
      return '<a data-wd-nav href="' + x.href + '" aria-selected="' + !!x.on + '"' + (x.on ? ' aria-current="true"' : '') + '>' + (x.icon ? ic(x.icon) : '') + '<span>' + t(x.l) + '</span></a>';
    }).join('') + '</nav>';
  }
  function machGrid(q0, curM) {
    var type = q0.type === 'washer' || q0.type === 'dryer' ? q0.type : 'all', sec = [];
    if (type !== 'dryer') sec.push(['washer', L('Mesin Cuci', 'Washing Machines'), E.washers()]);
    if (type !== 'washer') sec.push(['dryer', L('Pengering', 'Dryers'), E.dryers()]);
    var filt = seg([['all', L('Semua', 'All')], ['washer', L('Mesin Cuci', 'Washer')], ['dryer', L('Pengering', 'Dryer')]].map(function (x) {
      var o = { view: 'mach', type: x[0] }; if (curM) o.m = curM; return { href: href(SCR, null, o), on: type === x[0], l: x[1] };
    }), 'wd-flt', L('Jenis mesin', 'Machine type'));
    var all = machines(type);
    return filt + (all.length ? sec.map(function (s) {
      return s[2].length ? (type === 'all' ? '<h3 class="wd-gh">' + t(s[1]) + ' <span class="num">' + s[2].length + '</span></h3>' : '') + '<div class="wd-grid">' + s[2].map(function (m) { return machCard(m, m.id === curM, q0); }).join('') + '</div>' : '';
    }).join('') : A.empty(L('Belum ada mesin di Mesin Master untuk lokasi ini.', 'No machines in the Machine Master for this location yet.')));
  }

  /* ================= Batch View (NP §09 · v1.1 §14–§15) ================= */
  function qHref(tab, rec, q0) { var o = { view: 'batch', tab: tab }; if (q0 && q0.q) o.q = q0.q; if (q0 && q0.sort) o.sort = q0.sort; return href(SCR, rec, o); }
  function tabsBar(g, tab, q0) {
    return '<nav class="wd-tabs" aria-label="' + t(L('Status batch', 'Batch status')) + '">' + TABS.map(function (x) {
      var on = x[0] === tab;
      return '<a data-wd-nav href="' + qHref(x[0], null, { q: q0.q }) + '" aria-selected="' + on + '"' + (on ? ' aria-current="true"' : '') + '><span>' + t(x[1]) + '</span><b class="num">' + g[x[0]].length + '</b></a>';
    }).join('') + '</nav>';
  }
  function rwChip(b) { return b.parent ? A.chip('appr', L('Cuci Ulang', 'Rewash'), 'refresh') : ''; }
  function priChip(b) { return b.pri && b.pri !== 'normal' ? P.priC(b.pri) : ''; }
  // Current step in plain words (v1.1 §16). Presentation of the engine stage only.
  function stepLabel(b) {
    if (b.stage === 'hold') return [L('Ditahan', 'On Hold'), 'crit', 'pause'];
    if (b.stage === 'ho12') return [L('Menunggu diterima', 'Waiting to be accepted'), 'appr', 'inbox'];
    if (b.stage === 'wash_q') return [L('Siap Cuci', 'Ready for Washing'), 'ok', 'droplet'];
    if (b.stage === 'washing') return b.run && b.run.spin ? [L('Memeras', 'Spinning'), 'appr', 'refresh'] : [L('Mencuci', 'Washing'), 'info', 'droplet'];
    if (b.stage === 'dry_q') return [L('Menunggu Dryer', 'Awaiting Dryer'), 'warn', 'hourglass'];
    if (b.stage === 'drying') return [L('Mengeringkan', 'Drying'), 'info', 'wind'];
    if (b.stage === 'fin_ready') return [L('Siap Finalisasi', 'Ready for Finalization'), 'ok', 'swap'];
    if (b.stage === 'ho23') return [L('Menunggu diterima Finishing', 'Waiting for Finishing'), 'appr', 'swap'];
    return [L('Selesai', 'Completed'), 'ok', 'checkc'];
  }
  function custName(b) { var mix = b.mixed ? P.mixOf(b) : null; return P.cname(b.cl) + (mix ? ' <small>+' + (mix.length - 1) + '</small>' : ''); }
  // v1.1 §14: customer, batch, weight · group, rewash / priority. No mutation button on the card: the whole card opens
  // the job and the one action lives in the Focus Panel.
  function batchCard(b, tab, cur, q0) {
    var run = b.run, w = waitSince(b), live = run ? '<span class="wd-c-l">' + ic(run.k === 'dry' ? 'wind' : 'washer') + '<b>' + esc(run.mach || T(E.DRY_METHODS[run.method] || '')) + '</b>' + timer(run.spin || run.start) + '</span>' : w ? '<span class="wd-c-l">' + ic('hourglass') + timer(w) + '</span>' : '';
    var sl = stepLabel(b);
    return '<a data-wd-nav class="wd-c' + (cur ? ' is-cur' : '') + (b.parent ? ' wd-c-rw' : '') + '" href="' + qHref(tab, b.id, q0) + '"' + (cur ? ' aria-current="true"' : '') + '>' +
      '<span class="wd-c-b"><b class="wd-c-t">' + custName(b) + '</b><span class="wd-c-id mono6">' + esc(b.id) + '</span>' +
      '<span class="wd-c-m"><span class="num">' + kg(b.kg) + '</span> · ' + (E.CATS[b.cat] ? t(E.CATS[b.cat].n) : esc(b.cat || '')) + '</span>' +
      ((b.parent || priChip(b) || (tab === 'run' || tab === 'done' || b.stage === 'hold' || b.stage === 'ho12') ? '<span class="wd-c-x">' + rwChip(b) + priChip(b) + (tab === 'run' || tab === 'done' || b.stage === 'hold' || b.stage === 'ho12' ? A.chip(sl[1], sl[0], sl[2]) : '') + '</span>' : '')) + live + '</span>' + ic('chevr') + '</a>';
  }
  function waitSummary(list) {
    var sum = Math.round(list.reduce(function (s, b) { return s + (b.kg || 0); }, 0) * 10) / 10, free = E.dryers().filter(E.machAvail).length;
    return '<p class="wd-sum wd-ws"><span><b class="num">' + list.length + '</b> ' + t(L('batch menunggu', 'batches waiting')) + '</span><i aria-hidden="true">·</i><span><b class="num">' + kg(sum) + '</b></span><i aria-hidden="true">·</i><span class="wd-sum-ok"><b class="num">' + free + '</b> ' + t(L('dryer tersedia', 'dryers available')) + '</span></p>';
  }
  function queue(c, g, tab, q0) {
    var list = g[tab].slice();
    if (q0.q) { var s = q0.q.toLowerCase(); list = list.filter(function (b) { return textOf(b).indexOf(s) >= 0; }); }
    // Visual sort only: the default keeps the engine order (SLA risk, priority, deadline).
    if (tab === 'wait' && q0.sort === 'wait') list.sort(function (a, b) { return (msOf(waitSince(a)) || Infinity) - (msOf(waitSince(b)) || Infinity); });
    var rows = list.map(function (b) { return batchCard(b, tab, b.id === c.rec, q0); });
    var empty = q0.q ? L('Tidak ada hasil untuk pencarian ini.', 'No results for this search.') : L('Tidak Ada Pekerjaan', 'No Tasks Available');
    var sortBar = tab === 'wait' && g.wait.length > 1 ? seg([['', L('Urutan antrean', 'Queue order')], ['wait', L('Tunggu terlama', 'Longest wait')]].map(function (x) { var o = Object.assign({}, q0); o.sort = x[0]; return { href: qHref('wait', null, o), on: (q0.sort || '') === x[0], l: x[1] }; }), 'wd-srt', L('Urutan', 'Order')) : '';
    return (tab === 'wait' && g.wait.length ? waitSummary(g.wait) + sortBar : '') + (rows.length ? '<div class="wd-l">' + rows.join('') + '</div>' : A.empty(empty)) +
      (tab === 'done' ? '<p class="wd-his">' + ic('history') + H.lnk('PROD-HIS-001', null, t(L('Histori lengkap produksi', 'Full production history'))) + '</p>' : '');
  }

  /* ================= Focus Panel (NP §16 · v1.1 §17–§20) =================
     One panel: header (machine · step, customer, batch), the stage body with only what the step needs (timer,
     required input, warnings), one "Detail Pekerjaan" for everything else, and an action footer with one primary
     action. Every action handler is the v1.0 one; nothing is combined. */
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
  var STEPS = [L('Siap Cuci', 'Ready'), L('Cuci', 'Wash'), L('Pemerasan', 'Spin'), L('Menunggu Dryer', 'Awaiting Dryer'), L('Pengeringan', 'Drying'), L('Siap Finalisasi', 'Ready for Finalization'), L('Selesai', 'Done')];
  var STEP_OF = { accept: 0, select: 0, wash: 1, spin: 2, dryer: 3, dry: 4, handover: 5, done: 6 };
  function progress(st) {
    var cur = STEP_OF[st]; if (cur == null) return '';
    return '<ol class="wd-sp">' + STEPS.map(function (x, i) { var c = i < cur ? 'done' : i === cur ? 'now' : ''; return '<li class="' + c + '">' + (i < cur ? ic('check') : '<span class="num">' + (i + 1) + '</span>') + '<b>' + t(x) + '</b></li>'; }).join('') + '</ol>';
  }
  function backHref(q0, view) { return view === 'mach' ? mHref(q0.m || null, null, q0) : qHref(q0.tab || 'ready', null, q0); }
  function backLink(q0, view) { return '<a data-wd-nav class="wd-back" href="' + backHref(q0, view) + '">' + ic('arrowl') + '<span>' + t(view === 'mach' ? L('Kembali ke Mesin', 'Back to Machines') : L('Kembali ke Antrean', 'Back to Queue')) + '</span></a>'; }
  function fHead(b, q0, view) {
    var sl = stepLabel(b), mach = b.run && b.run.mach ? b.run.mach : null;
    return '<header class="wd-fh">' + backLink(q0, view) +
      '<p class="wd-fh-k wd-t-' + sl[1] + '">' + ic(sl[2]) + (mach ? '<b>' + esc(mach) + '</b><i aria-hidden="true">·</i>' : '') + '<span>' + t(sl[0]) + '</span></p>' +
      '<h2>' + custName(b) + '</h2><p class="wd-fh-r"><span class="mono6">' + esc(b.id) + '</span>' + rwChip(b) + priChip(b) + '</p></header>';
  }
  // Buttons (v1.1 §09): one primary (filled blue, 48 px, full width) and light secondary text buttons.
  function primary(label, icon, act, o) { o = o || {}; return A.btn('blue', label, icon, { act: act, id: o.id, val: o.val, cls: 'wd-p' }); }
  function secondary(label, icon, o) { o = o || {}; return A.btn('ghost', label, icon, { act: o.act, go: o.go, val: o.val, cls: 'wd-2' + (o.cls ? ' ' + o.cls : '') }); }
  function issueBtn() { return secondary(L('Laporkan Kendala', 'Report Issue'), 'alert', { act: 'wissue' }); }
  function foot(main, side) { return (main || side) ? '<div class="wd-ab">' + (main || '') + (side ? '<div class="wd-ab2">' + side + '</div>' : '') + '</div>' : ''; }
  function kvl(rows) { return kv(rows.filter(Boolean)); }
  function line(items) { return '<p class="wd-ln">' + items.filter(Boolean).join('<i aria-hidden="true">·</i>') + '</p>'; }
  function wgLine(b) { return line(['<b class="num">' + kg(b.kg) + '</b>', P.catC(b.cat), b.pcs != null ? '<span class="num">' + P.pcs(b.pcs) + '</span>' : '']); }
  // Collaborative Task (JFTASK, existing): joining is shown in the footer when the engine would refuse the action
  // without it; participants, pause and remove stay in Detail Pekerjaan.
  function taskOpt(b) {
    var TK = window.JFTASK, st = stageOf(b), step = st === 'wash' || st === 'spin' || st === 'select' ? 'wash' : st === 'dry' || st === 'dryer' ? 'dry' : null;
    if (!TK || !step) return null; try { return TK.options(cx(), step, b.id); } catch (e) { return null; }
  }
  function collabSide(b) {
    var o = taskOpt(b); if (!o || !o.task) return '';
    if (o.canJoin) return A.btn('ghost', L('Ikut Mengerjakan', 'Join Task'), 'users', { cls: 'wd-2' }).replace('<button ', '<button data-tact="join" data-task="' + esc(o.task.id) + '" ');
    if (o.canLeave && o.task.startedBy !== o.me) return A.btn('ghost', L('Selesai Membantu', 'Finish Contribution'), 'logout', { cls: 'wd-2' }).replace('<button ', '<button data-tact="leave" data-task="' + esc(o.task.id) + '" ');
    return '';
  }
  function joinWarn(b) {
    var o = taskOpt(b); if (!o || !o.task || !o.canJoin) return '';
    return note(t(L('Tugas ini dikerjakan rekan. Tekan Ikut Mengerjakan sebelum melanjutkan.', 'A colleague runs this task. Press Join Task before you continue.')), 'users', 'warn');
  }
  function batchFacts(b) {
    return kvl([[L('Nota', 'Nota'), P.notaOf(b) ? '<span class="mono6">' + esc(P.notaOf(b)) + (b.ords && b.ords.length > 1 ? ' +' + (b.ords.length - 1) : '') + '</span>' : t(L('belum ada', 'not yet'))],
      [L('Jenis batch', 'Batch type'), t(b.mixed ? L('Batch Gabungan Pelanggan', 'Mixed Customer Batch') : L('Batch Satu Pelanggan', 'Single Customer Batch'))],
      P.propLine(b.cl, b.prop) ? [L('Properti', 'Property'), P.propLine(b.cl, b.prop)] : null,
      [L('Kelompok cucian', 'Laundry group'), P.catC(b.cat)], [L('Berat referensi', 'Reference weight'), '<b class="num">' + kg(b.kg) + '</b>'], [L('Jumlah', 'Quantity'), P.pcs(b.pcs)]]) + P.mixBox(b) +
      (b.flags && b.flags.length ? '<div class="hr8-x">' + P.flagsC(b.flags) + '</div>' : '');
  }
  function processRows(b) {
    var wr = lastRun(b, 'wash'), dr = lastRun(b, 'dry');
    return [[L('Mesin cuci', 'Washer'), wr ? esc(wr.mach) : '—'], [L('Pengering', 'Dryer'), dr ? esc(dr.mach || T(E.DRY_METHODS[dr.method] || '')) : '—'],
      [L('Pencucian', 'Washing'), wr && wr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.spin || wr.end) - msOf(wr.start)) + '</span>' : '—'],
      [L('Pemerasan', 'Spinning'), wr && wr.spin && wr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.end) - msOf(wr.spin)) + '</span>' : t(L('Tidak tercatat', 'Not recorded'))],
      [L('Pengeringan', 'Drying'), dr && dr.end ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(dr.end) - msOf(dr.start)) + '</span>' : '—'],
      [L('Pelaksana', 'Executors'), [wr && wr.op, dr && dr.op].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).map(P.emp).join(', ') || '—']];
  }
  // v1.1 §20: one collapsible area. Expanding is <details>: no request, no timer change, no state change.
  function details(b, st, extra, mach) {
    var task = (st === 'wash' || st === 'spin' || st === 'dryer' || st === 'dry' || st === 'select') ? P.whoPick('t2') : P.whoPick('t2', null, true);
    return '<details class="wd-dt"' + (q0open ? ' open' : '') + '><summary><span>' + t(L('Detail Pekerjaan', 'Job Details')) + '</span>' + ic('chevd') + '</summary><div class="wd-dt-b">' +
      progress(st) + (extra || '') + batchFacts(b) + rewashFacts(b) + task + (mach ? machFacts(mach, b) : '') + '</div></details>';
  }
  var q0open = false;
  // NV-WD-14 · Rewash from QC: the instruction stays on the main area (v1.1 §08.2); the record sits in the details.
  function rewashNote(b) {
    if (!b.parent) return '';
    var rw = b.rw ? E.rw(b.rw) : null, qc = rw ? T(E.QC_FAIL[rw.reason] || [rw.reason, rw.reason]) : null;
    return '<div class="wd-rw">' + ic('refresh') + '<span><b>' + t(L('Cuci Ulang', 'Rewash')) + '</b>' + (qc ? ' · ' + esc(qc) : '') + (rw ? ' · <span class="num">' + P.pcs(rw.qty) + (rw.kg != null ? ' · ' + kg(rw.kg) : '') + '</span>' : '') +
      (rw && rw.note ? '<small>' + esc(T(rw.note)) + '</small>' : '') + '</span></div>';
  }
  function rewashFacts(b) {
    if (!b.parent) return '';
    var rw = b.rw ? E.rw(b.rw) : null;
    return '<h4 class="wd-dh">' + t(L('Cuci Ulang', 'Rewash')) + '</h4>' + kvl([[L('Batch asal', 'Original batch'), P.bLink(b.parent)], rw ? [L('Referensi rework', 'Rework reference'), '<span class="mono6">' + esc(rw.id) + '</span>'] : null,
      rw ? [L('Dilaporkan oleh', 'Reported by'), P.emp(rw.op) + ' · <span class="num">' + hm(rw.at) + '</span>'] : null]) + '<p class="sub5">' + t(L('Histori cuci sebelumnya tetap ada di batch asal.', 'The earlier washing history stays on the original batch.')) + '</p>';
  }
  // Capacity: reference weight against the actual machine capacity; the % is the existing load ratio (kg / cap).
  function loadBar(b, m) {
    if (!m || !m.cap) return '<p class="sub5">' + t(L('Kapasitas tidak tercatat di Mesin Master.', 'Capacity not recorded in the Machine Master.')) + '</p>';
    var p = Math.round(b.kg / m.cap * 100);
    return '<div class="wd-ld"><span><b class="num">' + kg(b.kg) + '</b> / <span class="num">' + m.cap + ' kg</span> · ' + esc(m.id) + '</span>' + P.utilBar(p, { low: E.cfg().under }) + '</div>';
  }
  function fits(b, m) { return !m.cap || b.kg <= m.cap || (b.ovr && b.mach === m.id); }
  function pick(list, b, pref) {
    var m = E.machine(pref); if (m && list.indexOf(m) >= 0 && E.machAvail(m) && fits(b, m)) return m.id;
    var f = list.filter(function (x) { return E.machAvail(x) && fits(b, x); }).sort(function (a, c) { return a.cap - c.cap; })[0];
    return f ? f.id : '';
  }
  // Machine choice is a required input, so it stays on the main area. Unusable machines show why, in words.
  function machPick(list, cur, b) {
    return '<div class="wd-pick" role="radiogroup" aria-label="' + t(L('Pilih mesin', 'Select machine')) + '">' + list.map(function (m) {
      var s = machState(m), free = E.machAvail(m), fit = fits(b, m), on = cur === m.id, why = !free ? (s.k === 'lock' ? L('Perlu Supervisor Release', 'Needs Supervisor Release') : m.batch ? L('Digunakan', 'In use') : s.l) : !fit ? L('Kapasitas kurang', 'Not enough capacity') : L('Tersedia', 'Available');
      return '<label class="wd-pk wd-m-' + s.k + (!free || !fit ? ' is-off' : '') + (on ? ' is-on' : '') + '"><input type="radio" class="sr" name="mach" value="' + esc(m.id) + '"' + (on ? ' checked' : '') + (!free || !fit ? ' disabled' : '') + '>' +
        '<b>' + esc(m.id) + '</b><span class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</span><small class="wd-t-' + (!free || !fit ? (s.k === 'lock' ? 'warn' : 'mute') : 'ok') + '">' + t(why) + '</small></label>';
    }).join('') + '</div>';
  }
  function progLine(k) { var p = E.WASH_PROGS[k]; return p ? line(['<b>' + t(p.n) + '</b>', '<span class="num">' + p.min + '</span> ' + t(L('menit', 'min')), '<span class="num">' + p.temp + '°C</span>', esc(T(p.chem))]) : ''; }
  function timerBlock(startIso, label, sub) { return '<div class="wd-run">' + timer(startIso, 'wd-big') + '<span class="wd-run-l">' + t(label) + '</span>' + (sub ? '<span class="wd-run-f">' + sub + '</span>' : '') + '</div>'; }
  function readOnly() { return note(t(L('Hanya lihat: akun ini tidak memegang izin Washing & Drying.', 'View only: this account does not hold the Washing & Drying permission.')), 'lock', 'info'); }

  function holdStage(b) {
    return { body: note(t(L('Batch ini ditahan supervisor: ', 'This batch is on hold by the supervisor: ')) + esc(b.hold ? b.hold.reason : ''), 'pause', 'crit') + wgLine(b),
      main: can('prod.spv') ? primary(L('Lanjutkan Batch', 'Resume Batch'), 'play', 'wresume') : '' };
  }
  function acceptStage(b) {
    var h = E.hoOpen('t1t2', b.id), ok = h && E.canReceive(cx(), h);
    return { body: wgLine(b) + (h ? line([t(L('Dari Receiving', 'From Receiving')), P.emp(h.sender), '<span class="num">' + hm(h.at) + '</span>', A.chip(E.COND[h.cond][1], E.COND[h.cond][0])]) : '') +
        (ok ? '' : note(t(L('Menunggu diterima tim Washing & Drying.', 'Waiting to be accepted by Washing & Drying.')), 'hourglass', 'info')),
      main: ok ? primary(L('Terima Batch', 'Accept Batch'), 'checkc', 'waccept') : '', side: ok ? secondary(L('Ada Selisih', 'Difference'), 'alert', { go: 'PROD-HO-001' }) : '' };
  }
  function selectStage(b, q0) {
    var ws = E.washers(), cur = pick(ws, b, q0.m || b.mach), m = E.machine(cur), sp = T((E.rcv(b.rcvs[0]) || {}).special);
    return { body: rewashNote(b) + wgLine(b) + (sp ? note(esc(sp), 'alert', 'warn') : '') +
        '<h3 class="wd-h3">' + t(L('Pilih Mesin Cuci', 'Select Washer')) + '</h3>' + machPick(ws, cur, b) +
        '<div id="wd-ld">' + (m ? loadBar(b, m) : note(t(L('Belum ada mesin cuci yang tersedia dan cukup kapasitasnya. Tunggu mesin selesai atau minta supervisor.', 'No available washer with enough capacity yet. Wait for one to finish or ask the supervisor.')), 'hourglass', 'warn')) + '</div>' +
        '<div class="wd-prog"><div id="wd-pg">' + progLine(b.prog) + '</div><details class="wd-more"><summary><span>' + t(L('Ganti program', 'Change program')) + '</span>' + ic('chevd') + '</summary>' +
        fld(L('Program cuci', 'Wash program'), sel('prog', Object.keys(E.WASH_PROGS).map(function (k) { var x = E.WASH_PROGS[k]; return [k, T(x.n) + ' · ' + x.min + ' mnt · ' + x.temp + '°C']; }), b.prog), { wide: true }) +
        '<p class="sub5">' + t(L('Bahan kimia mengikuti program (tidak ada input manual di alur ini).', 'Chemicals follow the program (no manual input in this flow).')) + '</p></details></div>' + joinWarn(b),
      main: t2() ? primary(b.parent ? L('Proses Cuci Ulang', 'Start Rewash') : L('Mulai Cuci', 'Start Washing'), 'play', 'wstart', { id: 'wd-go' }) : '', side: t2() ? issueBtn() : '', ro: !t2() };
  }
  function washStage(b) {
    var r = b.run, end = E.runEnd(b), m = E.machine(r.mach);
    return { body: rewashNote(b) + timerBlock(r.start, L('Waktu berjalan', 'Elapsed time'), t(L('Mulai ', 'Started ')) + '<b class="num">' + hm(r.start) + '</b>' + (end ? ' · ' + t(L('perkiraan selesai ', 'expected finish ')) + '<b class="num">' + E.hm(end) + '</b>' : '')) + joinWarn(b),
      extra: kvl([[L('Program', 'Program'), t((E.WASH_PROGS[r.prog] || {}).n)], [L('Bahan kimia', 'Chemicals'), esc(r.chem || '—')], [L('Pelaksana', 'Executor'), P.emp(r.op)]]) + (m ? loadBar(b, m) : '') +
        '<p class="sub5">' + t(L('Timer tidak menyelesaikan proses otomatis. Konfirmasi setelah cek fisik.', 'The timer never completes the process. Confirm after the physical check.')) + '</p>',
      mach: m, main: t2() ? primary(L('Mulai Pemerasan', 'Start Spinning'), 'refresh', 'wspin') : '', side: t2() ? issueBtn() + collabSide(b) : '', ro: !t2() };
  }
  // NV-WD-05 · Washing and Spinning share one physical washer; only one runs at a time (shown as two segments).
  function spinStage(b) {
    var r = b.run, m = E.machine(r.mach), wMs = msOf(r.spin) - msOf(r.start);
    return { body: '<div class="wd-seq"><span class="is-done">' + ic('check') + t(L('Cuci', 'Wash')) + ' <span class="num">' + mins(wMs) + '</span></span><span class="is-on">' + ic('refresh') + t(L('Pemerasan berjalan', 'Spinning running')) + '</span></div>' +
        timerBlock(r.spin, L('Waktu pemerasan', 'Spinning time'), t(L('Mulai ', 'Started ')) + '<b class="num">' + hm(r.spin) + '</b> · ' + P.emp(r.spinBy)) +
        '<p class="wd-lock">' + ic('lock') + t(L('Mesin terkunci untuk batch ini sampai pemerasan selesai.', 'The machine stays locked to this batch until spinning is complete.')) + '</p>' + joinWarn(b),
      extra: kvl([[L('Program', 'Program'), t((E.WASH_PROGS[r.prog] || {}).n)], [L('Bahan kimia', 'Chemicals'), esc(r.chem || '—')], [L('Pelaksana cuci', 'Washing executor'), P.emp(r.op)]]) + (m ? loadBar(b, m) : ''),
      mach: m, main: t2() ? primary(L('Selesai Pemerasan', 'Complete Spinning'), 'checkc', 'wfinish') : '', side: t2() ? issueBtn() + collabSide(b) : '', ro: !t2() };
  }
  function dryerStage(b) {
    var c0 = E.CATS[b.cat] || E.CATS.white, method = E.DRY_METHODS[c0.dry] ? c0.dry : 'machine', prog = E.DRY_PROGS[c0.dry] ? c0.dry : 'P-DMD', ds = E.dryers(), cur = pick(ds, b, null), dp = E.DRY_PROGS[prog];
    var wr = lastRun(b, 'wash'), w = waitSince(b);
    return { body: rewashNote(b) + (w ? timerBlock(w, L('Waktu tunggu', 'Waiting time'), wr && wr.end ? t(L('Cuci selesai ', 'Washing done ')) + '<b class="num">' + hm(wr.end) + '</b> · ' + esc(wr.mach) : '') : '<p class="wd-ln wd-na">' + t(L('Waktu tunggu belum tersedia', 'Waiting time not available')) + '</p>') + wgLine(b) +
        (method !== 'machine' ? note(t(L('Kategori ini memakai metode ', 'This category uses the method ')) + '<b>' + t(E.DRY_METHODS[method]) + '</b>. ' + t(L('Pilih pengering hanya bila perlu.', 'Pick a dryer only when needed.')), 'alert', 'info') : '') +
        '<h3 class="wd-h3">' + t(L('Pilih Pengering', 'Select Dryer')) + '</h3><input type="hidden" name="method" value="' + (cur ? 'machine' : method) + '" id="wd-meth">' + machPick(ds, cur, b) +
        '<div id="wd-ld">' + (cur ? loadBar(b, E.machine(cur)) : note(t(L('Semua pengering sedang dipakai atau belum siap. Batch tetap menunggu.', 'All dryers are in use or not ready. The batch keeps waiting.')), 'hourglass', 'warn')) + '</div>' +
        '<details class="wd-more"><summary><span>' + t(L('Program & metode lain', 'Program & other methods')) + '</span>' + ic('chevd') + '</summary>' +
        fld(L('Metode', 'Method'), choice('dmethod', Object.keys(E.DRY_METHODS).map(function (k) { return [k, E.DRY_METHODS[k], k === 'machine' ? 'wind' : k === 'air' ? 'sparkles' : k === 'hang' ? 'layers' : 'star']; }), cur ? 'machine' : method, { cls: 'ch8-grid' }), { wide: true }) +
        '<div class="f6-g">' + fld(L('Program', 'Program'), sel('prog', Object.keys(E.DRY_PROGS).map(function (k) { return [k, E.DRY_PROGS[k].n]; }), prog)) + fld(L('Suhu (°C)', 'Temperature (°C)'), inp('temp', dp.temp, { num: true })) + fld(L('Durasi (menit)', 'Duration (min)'), inp('dur', dp.min, { num: true })) + '</div>' +
        fld(L('Catatan', 'Notes'), inp('note', ''), { wide: true }) + '</details>' + joinWarn(b),
      extra: kvl([[L('Pemerasan', 'Spinning'), wr && wr.spin ? t(L('Selesai', 'Done')) + ' · <span class="num">' + mins(msOf(wr.end) - msOf(wr.spin)) + '</span>' : t(L('Tidak tercatat (data lama)', 'Not recorded (older data)'))]]) +
        '<p class="sub5">' + t(L('Berat referensi adalah berat kering dari Receiving, bukan berat cucian basah.', 'The reference weight is the dry weight from Receiving, not the wet weight.')) + '</p>',
      main: t2() ? primary(L('Mulai Pengeringan', 'Start Drying'), 'play', 'dstart') : '', side: t2() ? issueBtn() : '', ro: !t2() };
  }
  function dryStage(b) {
    var r = b.run, m = r.mach ? E.machine(r.mach) : null, end = E.runEnd(b);
    return { body: timerBlock(r.start, L('Waktu berjalan', 'Elapsed time'), t(L('Mulai ', 'Started ')) + '<b class="num">' + hm(r.start) + '</b>' + (end ? ' · ' + t(L('perkiraan selesai ', 'expected finish ')) + '<b class="num">' + E.hm(end) + '</b>' : '')) +
        '<h3 class="wd-h3">' + t(L('Hasil pengeringan', 'Drying result')) + '</h3>' + choice('cond', [['ok', L('Kering sempurna', 'Fully dry')], ['damp', L('Sedikit lembap, lanjut', 'Slightly damp, continue')]], 'ok') + joinWarn(b),
      extra: kvl([[L('Program', 'Program'), t(E.DRY_PROGS[r.prog] ? E.DRY_PROGS[r.prog].n : E.DRY_METHODS[r.method])], r.temp ? [L('Suhu', 'Temperature'), r.temp + '°C'] : null, [L('Pelaksana', 'Executor'), P.emp(r.op)]]) + (m ? loadBar(b, m) : '') +
        '<p class="sub5">' + t(L('Timer tidak menyelesaikan proses otomatis. Konfirmasi setelah cek fisik.', 'The timer never completes the process. Confirm after the physical check.')) + '</p>',
      mach: m, main: t2() ? primary(L('Selesai Pengeringan', 'Complete Drying'), 'checkc', 'dfinish') : '', side: t2() ? issueBtn() + collabSide(b) : '', ro: !t2() };
  }
  function handoverStage(b) {
    var wr = lastRun(b, 'wash'), dr = lastRun(b, 'dry'), ck = function (ok, l) { return '<li class="' + (ok ? 'ok' : 'na') + '">' + ic(ok ? 'checkc' : 'minus') + t(l) + '</li>'; };
    return { body: wgLine(b) + '<ul class="wd-ck">' + ck(wr && wr.end, L('Pencucian selesai', 'Washing done')) + ck(wr && wr.spin && wr.end, L('Pemerasan selesai', 'Spinning done')) + ck(dr && dr.end, L('Pengeringan selesai', 'Drying done')) + '</ul>' +
        (can('prod.ho23') ? '' : note(t(E.MSG.noperm), 'lock', 'warn')),
      extra: kvl(processRows(b).concat([[L('Tujuan', 'Destination'), '<b>' + t(L('Finishing', 'Finishing')) + '</b>']])),
      main: can('prod.ho23') ? primary(L('Serahkan ke Finishing', 'Hand Over to Finishing'), 'swap', 'wsend') : '' };
  }
  function doneStage(b, q0, view) {
    var h = E.hoFor(b.id).filter(function (x) { return x.kind === 't2t3'; }).pop();
    return { body: '<p class="wd-ok">' + ic('checkc') + t(L('Washing & Drying selesai.', 'Washing & Drying completed.')) + '</p>' +
        kvl([[L('Handover 2', 'Handover 2'), A.chip(stepLabel(b)[1], stepLabel(b)[0], stepLabel(b)[2])], h ? [L('Diserahkan oleh', 'Handed over by'), P.emp(h.sender) + ' · <span class="num">' + hm(h.at) + '</span>'] : null, h && h.receiver ? [L('Diterima oleh', 'Accepted by'), P.emp(h.receiver) + ' · <span class="num">' + hm(h.recAt) + '</span>'] : null]) +
        '<p class="sub5">' + t(L('Finishing tidak dimulai otomatis. Tim Finishing menerima batch ini dari antreannya.', 'Finishing does not start automatically. Finishing accepts this batch from its queue.')) + '</p>',
      extra: kvl(processRows(b)),
      side: secondary(view === 'mach' ? L('Kembali ke Mesin', 'Back to Machines') : L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { act: 'wback', val: backHref(q0, view) }) + '<a class="btn btn-ghost wd-2" href="' + href('PROD-HIS-001') + '">' + ic('history') + '<span>' + t(L('Lihat Histori', 'View History')) + '</span></a>' };
  }
  function focusPanel(b, q0, view) {
    var st = stageOf(b), s;
    if (st === 'hold') s = holdStage(b);
    else if (st === 'accept') s = acceptStage(b);
    else if (st === 'select') s = selectStage(b, q0);
    else if (st === 'wash') s = washStage(b);
    else if (st === 'spin') s = spinStage(b);
    else if (st === 'dryer') s = dryerStage(b);
    else if (st === 'dry') s = dryStage(b);
    else if (st === 'handover') s = handoverStage(b);
    else s = doneStage(b, q0, view);
    return '<section class="wd-f" data-stage="' + st + '" aria-label="' + t(L('Panel kerja', 'Work panel')) + '"><div class="wd-f-b">' + fHead(b, q0, view) + '<div class="wd-f-s">' + s.body + (s.ro ? readOnly() : '') + '</div>' +
      details(b, st, s.extra, s.mach) + '</div>' + foot(s.main, s.side) + '</section>';
  }

  /* ================= Machine detail (NP §08.6 · v1.1 §21) =================
     Existing definitions only: util = machinesLive (run minutes today since 06:00 ÷ minutes since 06:00, Phase 8),
     load = batch kg ÷ machine capacity. Washing / Spinning minutes are read from the recorded runs. */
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
  function machFacts(m, b) {
    var live = E.machinesLive([m.type]).filter(function (x) { return x.m.id === m.id; })[0] || {}, pm = phaseMinutes(m.id), mn = function (v) { return '<span class="num">' + v + '</span> ' + t(L('menit', 'min')); };
    return '<h4 class="wd-dh">' + mIcon(m) + t(L('Mesin ', 'Machine ')) + esc(m.id) + '</h4>' +
      kvl([[L('Jenis', 'Type'), t(T(E.MACH_TYPES[m.type][0])) + (m.spec ? ' · ' + esc(m.spec) : '') + (m.retired ? ' · ' + t(L('mesin lama', 'old machine')) : '')], [L('Kapasitas', 'Capacity'), '<b class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</b>'],
        [L('Fungsi', 'Functions'), (m.functions || []).map(function (f) { return t(P.fnName ? P.fnName(f) : f); }).join(' · ') || '—'], [L('Status Mesin Master', 'Machine Master status'), esc(T((E.MACH_ST[m.st] || [L(m.st, m.st)])[0]))],
        [L('Siklus tercatat', 'Recorded cycles'), m.cycles != null ? '<span class="num">' + m.cycles + '</span>' : '—'],
        m.type === 'dryer' ? [L('Pengeringan hari ini', 'Drying today'), mn(pm.d)] : [L('Pencucian hari ini', 'Washing today'), mn(pm.w)], m.type === 'dryer' ? null : [L('Pemerasan hari ini', 'Spinning today'), mn(pm.s)]]) +
      (b && m.cap ? loadBar(b, m) : '') +
      '<div class="wd-ut"><span>' + t(L('Pemanfaatan Mesin', 'Machine Utilization')) + ' · <span class="num">06:00–' + E.hm(E.now()) + '</span></span>' +
      (live.util != null ? P.utilBar(live.util, { warn: 101 }) + '<small>' + t(L('Definisi Phase 8, belum KPI resmi Owner.', 'Phase 8 definition, not yet an official Owner KPI.')) + '</small>' : '<small>' + t(L('Persentase belum tersedia.', 'Percentage not available.')) + '</small>') + '</div>';
  }
  // A machine picked without a job: its state, the restriction when locked (Supervisor Release), and the batches
  // that fit when it is free. Picking a machine never starts anything.
  function machPanel(m, q0, view) {
    var s = machState(m), lock = s.k === 'lock', spv = can('prod.spv') || can('mnt.manage'), body = '', main = '';
    if (lock) {
      body = note(t(L('Mesin belum dapat digunakan. Memerlukan Supervisor Release.', 'The machine cannot be used yet. It needs a Supervisor Release.')), 'lock', 'warn');
      if (spv) main = primary(L('Supervisor Release', 'Supervisor Release'), 'checkc', 'mrelease', { val: m.id });
      else body += '<p class="sub5">' + t(L('Tombol mulai tidak tersedia sampai mesin dilepas supervisor.', 'Start is not available until a supervisor releases the machine.')) + '</p>';
    } else if (E.machAvail(m)) {
      var cand = (m.type === 'dryer' ? E.batches(['dry_q']) : E.batches(['wash_q'])).filter(function (x) { return fits(x, m); });
      body = '<h3 class="wd-h3">' + t(m.type === 'dryer' ? L('Batch menunggu yang muat', 'Waiting batches that fit') : L('Batch siap cuci yang muat', 'Ready batches that fit')) + '</h3>' +
        (cand.length ? '<div class="wd-nx">' + cand.slice(0, 5).map(function (x) {
          return '<a data-wd-nav class="wd-nx-i" href="' + mHref(m.id, x.id, q0) + '"><span><b>' + P.cname(x.cl) + '</b><small class="mono6">' + esc(x.id) + '</small></span><span class="num">' + kg(x.kg) + '</span>' + rwChip(x) + ic('chevr') + '</a>';
        }).join('') + '</div>' : A.empty(L('Tidak Ada Pekerjaan', 'No Tasks Available')));
    } else if (!m.batch) body = note(t(s.l), s.icon, s.tone === 'crit' ? 'crit' : 'info');
    return '<section class="wd-f wd-fm" aria-label="' + t(L('Panel mesin', 'Machine panel')) + '"><div class="wd-f-b"><header class="wd-fh">' + backLink(q0, view) +
      '<p class="wd-fh-k wd-t-' + s.tone + '">' + ic(s.icon) + '<span>' + t(s.l) + '</span></p><h2>' + mIcon(m) + esc(m.id) + '</h2><p class="wd-fh-r"><span>' + t(T(E.MACH_TYPES[m.type][0])) + '</span><span class="num">' + (m.cap ? m.cap + ' kg' : '—') + '</span></p></header>' +
      '<div class="wd-f-s">' + body + '</div><details class="wd-dt"><summary><span>' + t(L('Detail Mesin', 'Machine Details')) + '</span>' + ic('chevd') + '</summary><div class="wd-dt-b">' + machFacts(m) + '</div></details></div>' + foot(main, '') + '</section>';
  }

  /* ================= Connection (v1.1 §26) =================
     The Beta demo saves every action in this browser at once; no request goes to a server. The only "no connection"
     state is the browser reporting offline; production actions pause then (existing §88 rule, no offline queue).
     Here the notice is inline (it does not cover the page) and says plainly that nothing was sent. The browser state
     is re-read every second and when the tablet wakes, so a missed "online" event cannot keep the page blocked. */
  function netLine() {
    return navigator.onLine === false ? '<div class="wd-net" role="status">' + ic('wifioff') + '<span><b>' + t(L('Tidak ada koneksi.', 'No connection.')) + '</b> ' + t(L('Perubahan belum dikirim. Tombol aktif lagi saat online.', 'Changes were not sent. Buttons work again once you are online.')) + '</span></div>' : '';
  }
  function netSync() {
    var off = navigator.onLine === false, box = document.getElementById('wd-net');
    if (document.body.classList.contains('off8') !== off) window.dispatchEvent(new Event(off ? 'offline' : 'online'));
    if (box && box.getAttribute('data-off') !== String(off)) { box.setAttribute('data-off', String(off)); box.innerHTML = netLine(); }
  }
  ['visibilitychange', 'pageshow', 'focus'].forEach(function (ev) { window.addEventListener(ev, function () { if (A.S && A.S.screen === SCR) netSync(); }); });
  window.addEventListener('hashchange', function () { if (!A.S || A.S.screen !== SCR) document.body.classList.remove('wd-on'); });

  /* ================= Page ================= */
  V[SCR] = {
    title: function () { return L('Pencucian & Pengeringan', 'Washing & Drying'); },
    render: function (c) {
      var q0 = c.q || {}, view = q0.view === 'batch' ? 'batch' : 'mach', g = data(), b = c.rec ? E.batch(c.rec) : null, m = q0.m ? E.machine(q0.m) : null;
      var tab = q0.tab && g[q0.tab] ? q0.tab : null;
      // An open batch always shows its own tab, so the list and the panel never describe two different jobs.
      if (b) tab = groupOf(b) || (g.done.indexOf(b) >= 0 ? 'done' : tab || 'done');
      if (!tab) tab = ['ready', 'run', 'wait', 'fin'].filter(function (k) { return g[k].length; })[0] || 'ready';
      var sw = seg([['mach', L('Mesin', 'Machines'), 'grid'], ['batch', L('Antrean Batch', 'Batch Queue'), 'list']].map(function (x) { return { href: href(SCR, null, { view: x[0] }), on: view === x[0], l: x[1], icon: x[2] }; }), 'wd-sw', L('Tampilan', 'View'));
      var has = !!(b || m), left, right, qx = Object.assign({ tab: tab }, q0);
      if (view === 'mach') {
        left = machGrid(q0, m && m.id);
        right = b ? focusPanel(b, qx, view) : m ? machPanel(m, qx, view) : '<div class="wd-f wd-f0">' + A.empty(L('Pilih kartu mesin untuk melihat detail dan pekerjaan aktif.', 'Pick a machine card to see its details and active work.')) + '</div>';
      } else {
        left = tabsBar(g, tab, q0) + '<label class="wd-s">' + ic('search') + '<input type="search" data-f="q" value="' + esc(q0.q || '') + '" placeholder="' + esc(T(L('Cari pelanggan, nota atau batch', 'Search customer, nota or batch'))) + '" aria-label="' + esc(T(L('Cari', 'Search'))) + '"></label>' + queue(c, g, tab, q0);
        right = b ? focusPanel(b, qx, view) : '<div class="wd-f wd-f0">' + A.empty(L('Pilih kartu batch di antrean untuk mulai.', 'Pick a batch card in the queue to start.')) + '</div>';
      }
      if (c.rec && !b) right = '<div class="wd-f">' + backLink(qx, view) + A.empty(L('Batch tidak ditemukan.', 'Batch not found.')) + '</div>';
      // Exactly two children in the split: the list and one panel (the v1.0 machine panel was a third child).
      return '<div class="wd' + (has ? ' wd-has' : '') + ' wd-v-' + view + '"><div class="wd-top">' + attLine() + summary(machines('all')) + sw + '</div>' +
        '<div id="wd-net" data-off="' + (navigator.onLine === false) + '">' + netLine() + '</div>' +
        '<div class="wd-split"><div class="wd-q">' + left + '</div>' + right + '</div></div>';
    },
    after: function (c) {
      var view = document.getElementById('view'), root = view && view.querySelector('.wd'); if (!root) return;
      document.body.classList.add('wd-on'); netSync();
      setTop(root); startTicker();
      var f = view.querySelector('.wd-f[data-stage]'), b = c.rec ? E.batch(c.rec) : null;
      if (f && b) bindPick(f, b);
      var dt = view.querySelector('.wd-f .wd-dt'); if (dt) dt.addEventListener('toggle', function () { q0open = dt.open; });
      var key = (c.rec || '') + '|' + (c.q && c.q.m || '');
      if (key !== lastKey) { q0open = false; if (dt) dt.open = false; }
      if (f && key !== lastKey && lastKey !== null && !wide(root)) setTimeout(function () { var top = root.getBoundingClientRect().top + window.scrollY - topOff(); if (window.scrollY > top) window.scrollTo(0, Math.max(0, top)); }, 50);
      lastKey = key;
      var cur = view.querySelector('.wd-c.is-cur, .wd-m.is-cur'); if (cur && cur.scrollIntoView && wide(root)) { var r = cur.getBoundingClientRect(); if (r.top < topOff() || r.bottom > window.innerHeight) cur.scrollIntoView({ block: 'nearest' }); }
    },
    act: {
      waccept: function (el) { guard(el, function () {
        var h = E.hoOpen('t1t2', A.S.rec); if (!h) { A.rerender(); return; }
        var r = E.accept(cx(), h.id, {}); if (!r.ok) { A.rerender(); return fail(r); }
        follow(); toast(L('Batch diterima. Pilih mesin cuci.', 'Batch accepted. Select a washer.'));
      }); },
      wstart: function (el) { guard(el, function () {
        var v = vals(document.querySelector('.wd-f')); if (!v.mach) { A.toast(L('Pilih mesin cuci dulu.', 'Select a washer first.'), 'warn'); return; }
        var r = E.startWash(cx(), A.S.rec, { mach: v.mach, prog: v.prog }); if (!r.ok) { A.rerender(); return fail(r); }
        follow(); toast(L('Cuci dimulai di ' + v.mach + '.', 'Washing started on ' + v.mach + '.'));
      }); },
      wspin: function (el) { guard(el, function () { var r = E.startSpin(cx(), A.S.rec, {}); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Pemerasan dimulai.', 'Spinning started.')); }); },
      wfinish: function (el) { guard(el, function () { var r = E.finishWash(cx(), A.S.rec, {}); if (!r.ok) { A.rerender(); return fail(r); } follow(); toast(L('Pemerasan selesai. Mesin cuci dilepas. Batch menunggu pengering.', 'Spinning completed. The washer is released. The batch waits for a dryer.')); }); },
      dstart: function (el) { guard(el, function () {
        var v = vals(document.querySelector('.wd-f')), method = v.dmethod || v.method || 'machine';
        if (method === 'machine' && !v.mach) { A.toast(L('Pilih pengering dulu.', 'Select a dryer first.'), 'warn'); return; }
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
  // Only a warning when the account is not clocked in (the existing clock-in gate); the header already shows "Bekerja".
  function attLine() {
    var c = cx(), X = window.JFATT, st = X && X.status ? X.status(c) : null;
    return st && st.state !== 'working' ? '<p class="wd-att">' + A.chip('warn', L('Belum Mulai Operasional', 'Not Checked In'), 'clock') + '<span>' + t(L('Mulai Operasional dulu sebelum memulai proses.', 'Do the Operational Check In before you start a process.')) + '</span></p>' : '';
  }
  // Split view needs the real width of the page area (after the sidebar), not the screen width.
  function wide(root) { return root.getBoundingClientRect().width >= 800; }
  // The sticky panel starts below the sticky app header (its real height, which differs per device and language).
  function topOff() { var hd = document.querySelector('.hd'); return hd ? Math.max(0, Math.round(hd.getBoundingClientRect().bottom)) : 0; }
  function setTop(root) { root.style.setProperty('--wd-top', (topOff() + 12) + 'px'); fit(root); }
  // The panel height is the visible room between where it sits (below the header, or lower before the page is
  // scrolled) and the bottom of the screen or of the split, so its footer is always on screen and never pushed
  // under the header at the end of the page.
  function fit(root) {
    var s = root && root.querySelector('.wd-split'), f = s && s.querySelector('.wd-f:not(.wd-f0)');
    if (!f || !wide(root)) { if (root) root.style.removeProperty('--wd-fh'); return; }
    var r = s.getBoundingClientRect(), top = Math.max(topOff() + 12, r.top), bot = Math.min(window.innerHeight - 12, r.bottom);
    root.style.setProperty('--wd-fh', Math.max(280, Math.round(bot - top)) + 'px');
  }
  window.addEventListener('resize', function () { var r = document.querySelector('#view .wd'); if (r) setTop(r); });
  window.addEventListener('scroll', function () { var r = document.querySelector('#view .wd'); if (r) fit(r); }, { passive: true });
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
      if (A.S.screen !== SCR || !document.querySelector('#view .wd')) { clearInterval(tick); tick = null; return; }
      netSync();
      var now = E.now(); document.querySelectorAll('[data-wd-t]').forEach(function (el) { el.textContent = dur(now - +el.getAttribute('data-wd-t')); });
    }, 1000);
  }
  // After a mutation the page shows the authoritative record again; in Batch View the queue follows the batch to its
  // new tab so the open card and the Focus Panel stay in step.
  function follow() {
    var q0 = Object.assign({}, A.S.q || {}), b = E.batch(A.S.rec);
    if (q0.view === 'batch' && b) { q0.tab = groupOf(b) || 'done'; var h = href(SCR, b.id, q0); if (location.hash !== h) { location.hash = h; return; } }
    A.rerender();
  }
  function toast(msg) { setTimeout(function () { A.toast(msg); }, 280); }
  // The engine answer is the saving result: its own message (machine in use, status changed, no permission, ...) is
  // shown and the page re-reads the record, so the screen never claims a step that was not recorded.
  function fail(r) { A.toast(r && r.msg ? r.msg : E.MSG.invalid, 'crit'); return false; }
  // NP §16.5 action safety: one tap = one request. The engine also refuses a second identical mutation by stage.
  function guard(el, fn) {
    if (busy) return; busy = true; if (el) { el.disabled = true; el.classList.add('is-busy'); el.setAttribute('aria-busy', 'true'); }
    try { fn(); } catch (e) { console.error(e); A.rerender(); A.toast(L('Terjadi kesalahan. Tampilan dimuat ulang dari data tersimpan. Periksa status, lalu Coba Lagi.', 'Something went wrong. The page reloaded the saved record. Check the status, then Try Again.'), 'crit'); }
    setTimeout(function () { busy = false; if (el && document.body.contains(el)) { el.disabled = false; el.classList.remove('is-busy'); el.removeAttribute('aria-busy'); } }, 700);
  }
  A.WD = { groupOf: groupOf, stageOf: stageOf, machState: machState, waitSince: waitSince };
})();
