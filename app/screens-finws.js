/* JFRESH OS — Finishing Workspace, minimal interaction (NP-JFRESH-PROD-FINISHING-IMPROVEMENT-001 v1.0,
   NV-JFRESH-PROD-FINISHING-001 v1.1, Owner decisions D-01 … D-15). Beta demo only.

   Start — Work — Complete on PROD-FIN-002 (one batch):
     · Start   : the existing E.startFin (permission, stage, line availability, Operational Check In, JFTASK task).
     · Work    : nothing to do on the tablet. The task, its start time and the participants are already stored by
                 the engines (JFPROD jfos-prod-v1, JFTASK jfos-task-v1). Closing the page, the browser, a refresh or
                 a sleeping tablet never pauses, leaves or completes anything: no unload / visibility handler writes.
                 Progress is optional (D-02): one closed "Catat Progres" panel.
     · Complete: one primary action opens a compact confirmation; the staff member confirms the actual quantity
                 (D-07). The target is never taken as the actual result. Short quantities keep the existing rule
                 (note required → count issue for review, D-08). Handover to QC stays E.finishFin → stage qc_q.

   UI ONLY. Every write is an existing engine call: E.startFin, E.finProgress (cumulative "done so far" contract,
   unchanged), E.finishFin, JFTASK join / pause / resume / leave (via the shared [data-tact] handler in
   screens-prod.js). No new task engine, timer, quantity, KPI or contribution formula.
   "Additional quantity" on screen is converted to the existing cumulative value at the moment of saving, from the
   state as stored now; if the stored value changed since the page was drawn (another tablet tab, another
   participant) nothing is written and the latest numbers are shown (§26 no stale overwrite, no double count).
   Elapsed time is read from the recorded task start and the engine clock, never from how long the page was open.

   Beta limit (owner decision pending, see report): the demo stores work in this browser (localStorage). The task
   survives closing / refresh / sleep on the same tablet; continuing on another tablet needs the Beta backend. */
(function () {
  var A = window.JFAPP, E = window.JFPROD, H = A && A.P5, G = A && A.P7, P = A && A.P8;
  if (!A || !E || !H || !G || !P || !A.V['PROD-FIN-002']) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var note = H.note, dlg = H.dlg, num = H.num, vals = G.vals, fail = G.fail, stepper = G.stepper;
  var SCR = 'PROD-FIN-002', OLD = V[SCR];
  function cx() { return A.ctx(); }
  function TK() { return window.JFTASK || null; }
  function pcsN(n) { return '<b class="num">' + (n == null ? '—' : n) + '</b> pcs'; }
  function cur() { return A.S && A.S.screen === SCR ? A.S.rec : null; }

  /* ---------- Reconciliation (§11 / §26 / §27) ----------
     Re-read the stored state when another tab of this browser saved, when the tablet wakes up or the page is shown
     again, and when the connection comes back. Reading only; then the page is drawn from the stored truth. */
  function refresh() {
    try { if (E.reload) E.reload(); if (TK() && TK().reload) TK().reload(); } catch (e) {}
  }
  var lastSig = null;
  function sigOf(id) { var b = E.batch(id), tk = TK() ? TK().current('fin', id) : null; return b ? [b.stage, b.finDone, b.finQty, tk ? tk.id + tk.st + JSON.stringify(tk.parts.map(function (p) { return p.emp + p.st; })) : ''].join('|') : 'none'; }
  function reconcile(why) {
    var id = cur(); if (!id || document.querySelector('.dlg5')) return;
    var before = lastSig; refresh(); var now = sigOf(id);
    if (before && now !== before) { A.rerender(); setTimeout(function () { A.toast(why === 'net' ? L('Koneksi kembali. Status terbaru ditampilkan.', 'Back online. The latest status is shown.') : L('Status pekerjaan diperbarui dari data tersimpan.', 'Task status updated from the stored data.')); }, 280); }
  }
  window.addEventListener('storage', function (e) { if (e.key === 'jfos-prod-v1' || e.key === 'jfos-task-v1') reconcile('store'); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reconcile('wake'); });
  window.addEventListener('pageshow', function () { reconcile('wake'); });
  window.addEventListener('online', function () { reconcile('net'); });

  /* ---------- Pieces ---------- */
  function dur(min) { min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60; return h ? T(L(h + ' j ' + m + ' m', h + ' h ' + m + ' m')) : T(L(m + ' m', m + ' m')); }
  function methodOf(b) { var k = b.run && b.run.k === 'fin' ? b.run.prog : (E.CATS[b.cat] || {}).fin; return E.FIN_METHODS[k] ? t(E.FIN_METHODS[k][0]) : ''; }
  // Compact Task Header: customer (or Mixed Customer Batch) first, batch / nota secondary.
  function head(b, chips) {
    var mix = b.mixed ? P.mixOf(b) : null;
    var title = mix ? t(L('Gabungan Pelanggan', 'Mixed Customers')) : P.cname(b.cl);
    var sub = mix ? '<span class="fw-mx">' + ic('users') + mix.length + ' ' + t(L('pelanggan', 'customers')) + ': ' + mix.map(function (m) { return P.cname(m.cl); }).join(', ') + '</span>' : (P.propLine(b.cl, b.prop) ? '<span>' + P.propLine(b.cl, b.prop) + '</span>' : '');
    return '<header class="fw-h"><div class="fw-h-t"><span class="fw-k">' + ic('iron') + t(L('Penyelesaian Cucian', 'Finishing')) + '</span><h2>' + title + '</h2>' + (sub ? '<p class="fw-sub">' + sub + '</p>' : '') +
      '<div class="fw-ids">' + P.refC(L('Batch', 'Batch'), b.id) + P.notaC(b) + P.catC(b.cat) + '<span class="wc8-r"><b class="num">' + P.kg(b.kg) + '</b></span></div></div>' +
      '<div class="fw-h-c">' + chips + P.priC(b.pri) + P.slaC(b) + '</div></header>';
  }
  // Workflow Stage Indicator: Start — Work — Complete.
  function stages(i) {
    var s = [L('Mulai', 'Start'), L('Kerjakan', 'Work'), L('Selesaikan', 'Complete')];
    return '<ol class="fw-st" aria-label="' + esc(T(L('Tahap pekerjaan', 'Work stage'))) + '">' + s.map(function (x, k) { return '<li class="' + (k < i ? 'is-done' : k === i ? 'is-on' : '') + '"' + (k === i ? ' aria-current="step"' : '') + '><i>' + (k < i ? ic('check') : k + 1) + '</i><span>' + t(x) + '</span></li>'; }).join('') + '</ol>';
  }
  function stChip(kind, label, icon) { return A.chip(kind, label, icon); }
  // Main Work Quantity Card. "Belum Tercatat Selesai" is what has not been recorded, not what is physically undone.
  function qtyCard(b, o) {
    o = o || {};
    var done = b.finDone || 0, left = Math.max(0, b.pcs - done), pc = b.pcs ? Math.round(done / b.pcs * 100) : 0;
    return '<section class="fw-q"><div class="fw-q-k">' + t(L('Jumlah Pekerjaan', 'Work Quantity')) + '</div><div class="fw-q-v"><b class="num">' + b.pcs + '</b><span>pcs</span></div>' +
      '<p class="fw-q-m">' + esc(methodOf(b)) + (b.run && b.run.mach ? ' · ' + esc(b.run.mach) : '') + '</p>' +
      (o.started ? '<div class="fw-q-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + b.pcs + '" aria-valuenow="' + done + '"><i style="width:' + pc + '%"></i></div>' +
        '<dl class="fw-q-r"><div><dt>' + t(L('Selesai Tercatat', 'Recorded as Completed')) + '</dt><dd>' + pcsN(done) + '</dd></div><div><dt>' + t(L('Belum Tercatat Selesai', 'Not Yet Recorded as Completed')) + '</dt><dd>' + pcsN(left) + '</dd></div></dl>' : '') +
      '</section>';
  }
  function statusLine(b, tk) {
    var start = tk && tk.startAt ? tk.startAt : b.run && b.run.start, run = start ? Math.round((E.now() - E.ms(start)) / 60000) : null;
    return '<p class="fw-s">' + ic('clock') + '<span>' + t(L('Dimulai ', 'Started ')) + '<b class="num">' + P.hm(start) + '</b>' + (run != null ? ' · ' + t(L('berjalan ', 'running ')) + '<b class="num">' + esc(dur(run)) + '</b>' : '') + '</span></p>' +
      '<p class="fw-keep">' + ic('lock') + '<span>' + t(L('Pekerjaan tersimpan. Anda boleh meninggalkan tablet atau menutup halaman; buka lagi dari Tugas Saya untuk menyelesaikan.', 'Your work is saved. You may leave the tablet or close the page; open it again from My Tasks to complete it.')) + '</span></p>';
  }
  // Compact Participant Panel: one line closed, names + status + Join / Pause / Resume / Leave inside.
  var PST = { active: [L('Aktif', 'Active'), 'ok'], paused: [L('Dijeda', 'Paused'), 'warn'], left: [L('Keluar', 'Left'), 'mute'], removed: [L('Dikeluarkan', 'Removed'), 'crit'], done: [L('Selesai', 'Done'), 'ok'] };
  function tbtn(kind, label, icon, attrs) { return '<button type="button" class="btn btn-' + kind + ' fw-2" ' + attrs + '>' + ic(icon) + '<span>' + t(label) + '</span></button>'; }
  function crew(o) {
    var tk = o && o.task; if (!tk) return '';
    var me = o.me, act = tk.parts.filter(function (p) { return p.st === 'active'; });
    var rows = tk.parts.map(function (p) {
      var x = PST[p.st] || PST.active;
      return '<li' + (p.emp === me ? ' class="is-me"' : '') + '><span class="fw-av">' + esc(P.first(p.emp).charAt(0)) + '</span><span class="fw-pn"><b>' + P.emp(p.emp) + (p.emp === me ? ' <small>(' + t(L('saya', 'me')) + ')</small>' : '') + '</b><small>' + t(L('Bergabung ', 'Joined ')) + '<span class="num">' + P.hm(p.joinAt) + '</span></small></span>' + A.chip(x[1], x[0]) +
        (o.canRemove && p.emp !== me && (p.st === 'active' || p.st === 'paused') ? tbtn('ghost', L('Keluarkan', 'Remove'), 'x', 'data-tact="remove" data-task="' + esc(tk.id) + '" data-emp="' + esc(p.emp) + '"') : '') + '</li>';
    }).join('');
    var acts = (o.canJoin ? tbtn('outline', L('Gabung Pekerjaan', 'Join Task'), 'users', 'data-tact="join" data-task="' + esc(tk.id) + '"') : '') +
      (o.canLeave ? tbtn('ghost', L('Keluar dari Tugas', 'Leave Task'), 'logout', 'data-tact="leave" data-task="' + esc(tk.id) + '"') : '');
    return '<details class="fw-pp"><summary>' + ic('users') + '<span>' + t(L('Peserta Pekerjaan', 'Task Participants')) + ' — <b class="num">' + act.length + '</b> ' + t(L('Aktif', 'Active')) + '</span><span class="fw-pp-n">' + act.slice(0, 3).map(function (p) { return '<i title="' + esc(T(P.emp(p.emp))) + '">' + esc(P.first(p.emp).charAt(0)) + '</i>'; }).join('') + '</span>' + ic('chevd', 'fw-chev') + '</summary>' +
      '<ul class="fw-pl">' + rows + '</ul>' + (o.canJoin && !o.checkedIn ? '<p class="fw-w">' + ic('alert') + t(TK().MSG.checkin) + '</p>' : '') + (acts ? '<div class="fw-pa">' + acts + '</div>' : '') +
      '<p class="fw-hint">' + ic('lock') + t(L('Identitas tercatat otomatis dari akun login. Output dihitung sekali per tugas.', 'Identity is recorded automatically from the signed-in account. Output is counted once per task.')) + '</p></details>';
  }
  // Expandable Task Details: Task ID, assignment, starter, line, history; the administrative facts live here.
  function details(b, tk) {
    var r = E.rcv(b.rcvs && b.rcvs[0]), rows = [];
    if (tk) rows.push([L('ID Tugas', 'Task ID'), '<span class="mono6">' + esc(tk.id) + '</span>']);
    if (tk && tk.assignedTo) rows.push([L('Ditugaskan Ke', 'Assigned To'), P.emp(tk.assignedTo)]);
    if (tk && tk.startedBy) rows.push([L('Dimulai Oleh', 'Started By'), P.emp(tk.startedBy) + ' · <span class="num">' + P.hm(tk.startAt) + '</span>']);
    if (b.run && b.run.k === 'fin') rows.push([L('Line · Metode', 'Line · Method'), esc(b.run.mach) + ' · ' + esc(methodOf(b))]);
    if (b.sla) rows.push([L('Batas Waktu Penyelesaian', 'Completion Deadline'), '<span class="num">' + P.hm(b.sla) + '</span>']);
    if (b.dlv && b.dlv !== P.notaOf(b)) rows.push([L('Surat Jalan', 'Delivery Order'), '<span class="mono6">' + esc(b.dlv) + '</span>']);
    if (tk && tk.assignHist && tk.assignHist.length) rows.push([L('Riwayat penugasan', 'Assignment history'), tk.assignHist.map(function (h) { return (h.from ? P.emp(h.from) : '—') + ' → ' + P.emp(h.to) + ' · <span class="num">' + esc(h.at.slice(11, 16)) + '</span>'; }).join('<br>')]);
    var hist = tk ? tk.ev.map(function (e) { var n = { start: L('Mulai', 'Start'), join: L('Gabung', 'Join'), pause: L('Jeda', 'Pause'), resume: L('Lanjut', 'Resume'), leave: L('Keluar', 'Leave'), remove: L('Dikeluarkan', 'Removed'), complete: L('Selesai', 'Completed') }[e[0]] || [e[0], e[0]]; return '<li><span class="num">' + esc(String(e[1]).slice(11, 16)) + '</span> ' + t(n) + ' · ' + P.emp(e[2]) + '</li>'; }).join('') : '';
    return '<details class="fw-dt"><summary>' + ic('list') + '<span>' + t(L('Rincian Pekerjaan', 'Task Details')) + '</span>' + ic('chevd', 'fw-chev') + '</summary>' +
      '<dl class="fw-kv">' + rows.map(function (x) { return '<div><dt>' + t(x[0]) + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>' +
      P.mixBox(b) + (b.flags && b.flags.length ? '<div class="fw-fl">' + P.flagsC(b.flags) + '</div>' : '') +
      (hist ? '<h4>' + t(L('Histori status', 'Status history')) + '</h4><ul class="fw-his">' + hist + '</ul>' : '') + '</details>';
  }
  function special(b) { var r = E.rcv(b.rcvs && b.rcvs[0]), sp = r && T(r.special); return (sp ? note(esc(sp), 'info', 'warn') : '') + (b.hold ? note(t(L('Ditahan supervisor: ', 'On hold by the supervisor: ')) + esc(b.hold.reason), 'pause', 'crit') : ''); }
  function lineOpts(b) {
    var ls = E.finLines(), free = ls.filter(E.machAvail);
    return { ls: ls, def: free[0] ? free[0].id : '' };
  }

  /* ---------- Render ---------- */
  function render(c) {
    var b = E.batch(c.rec);
    if (!b || b.stage === 'hold' || ['fin_q', 'finishing'].indexOf(b.stage) < 0 && !(b.finQty != null)) return OLD.render(c);
    var K = TK(), o = K ? K.options(cx(), 'fin', b.id) : null, tk = o && o.task;
    lastSig = sigOf(b.id);
    var out = '<div class="fw" data-fw="' + esc(b.id) + '" data-sig="' + esc(lastSig) + '">';

    /* Stage 1 — Start */
    if (b.stage === 'fin_q') {
      var lo = lineOpts(b), c0 = E.CATS[b.cat] || E.CATS.white, ok = E.teamCan(cx(), 't3');
      out += head(b, stChip('info', L('Belum Dimulai', 'Not Started'), 'clock')) + stages(0) + special(b) + qtyCard(b) +
        '<section class="fw-cfg"><label class="fw-f"><span>' + t(L('Metode', 'Method')) + '</span><select name="method">' + Object.keys(E.FIN_METHODS).map(function (k) { return '<option value="' + k + '"' + (k === c0.fin ? ' selected' : '') + '>' + esc(T(E.FIN_METHODS[k][0])) + '</option>'; }).join('') + '</select></label>' +
        '<label class="fw-f"><span>' + t(L('Line / meja kerja', 'Line / workstation')) + '</span><select name="line">' + (lo.ls.length ? lo.ls.map(function (m) { var free = E.machAvail(m); return '<option value="' + m.id + '"' + (m.id === lo.def ? ' selected' : '') + (free ? '' : ' disabled') + '>' + esc(m.id) + (free ? '' : ' · ' + esc(T(L('terpakai', 'in use')))) + '</option>'; }).join('') : '<option value="">—</option>') + '</select></label></section>' +
        '<div class="fw-act">' + (ok ? A.btn('primary', L('Mulai Pekerjaan', 'Start Task'), 'play', { act: 'fwStart', cls: 'fw-p' }) : note(t(L('Anda tidak punya izin untuk Penyelesaian.', 'You have no permission for Finishing.')), 'lock', 'warn')) +
        '<div class="fw-sec">' + A.btn('ghost', L('Ada Masalah', 'Report Issue'), 'alert', { act: 'issue', cls: 'fw-2' }) + '</div></div>' +
        details(b, null);
      return out + '</div>';
    }

    /* Stage 3 result — completed, handed to QC by the existing rule */
    if (b.stage !== 'finishing') {
      var qcNext = b.stage === 'qc_q' && can('prod.t3');
      out += head(b, b.stage === 'qc_q' ? stChip('ok', L('Siap Pemeriksaan Kualitas', 'Ready for Quality Control'), 'checkc') : P.stgC(b)) + stages(3) +
        '<section class="fw-done">' + ic('checkc', 'fw-done-i') + '<div><h3>' + t(L('Pekerjaan selesai', 'Task completed')) + '</h3><p>' + t(L('Hasil aktual ', 'Actual output ')) + pcsN(b.finQty) + ' / ' + b.pcs + ' pcs' +
        (b.finQty < b.pcs ? ' · ' + t(L('selisih ', 'difference ')) + pcsN(b.pcs - b.finQty) + ' ' + t(L('tercatat untuk ditinjau', 'recorded for review')) : '') + '</p>' +
        '<p class="fw-hint">' + t(L('Penyelesaian selesai belum berarti QC lulus.', 'Finishing done does not mean QC passed.')) + (tk && tk.completedBy ? ' · ' + t(L('Diselesaikan oleh ', 'Completed by ')) + P.emp(tk.completedBy) : '') + '</p></div></section>' +
        '<div class="fw-act fw-act-r"><a class="btn btn-ghost fw-2" href="' + esc(backHref()) + '">' + ic('arrowl') + '<span>' + t(L('Kembali ke Tugas Saya', 'Back to My Tasks')) + '</span></a>' +
        (qcNext ? A.btn('primary', L('Lanjut ke QC', 'Go to QC'), 'search', { go: 'PROD-QC-002', rec: b.id, cls: 'fw-p' }) : '') + '</div>' + details(b, tk);
      return out + '</div>';
    }

    /* Stage 2 — Work (active) */
    var p = o && o.task ? K.myPart(cx(), tk) : null, isSpv = can('prod.spv');
    var stK = p && p.st === 'paused' ? ['warn', L('Dijeda', 'Paused'), 'pause'] : ['info', L('Sedang Dikerjakan', 'In Progress'), 'play'];
    var primary, sec = '';
    if (o && o.canResume) primary = '<button type="button" class="btn btn-primary fw-p" data-tact="resume" data-task="' + esc(tk.id) + '">' + ic('play') + '<span>' + t(L('Lanjutkan', 'Resume')) + '</span></button>';
    else if (o && o.canJoin && !isSpv) primary = '<button type="button" class="btn btn-primary fw-p" data-tact="join" data-task="' + esc(tk.id) + '">' + ic('users') + '<span>' + t(L('Gabung Pekerjaan', 'Join Task')) + '</span></button>';
    else primary = A.btn('primary', L('Selesaikan Pekerjaan', 'Complete Task'), 'checkc', { act: 'fwDone', cls: 'fw-p' });
    if (p && p.st === 'active') sec += '<button type="button" class="btn btn-outline fw-2" data-act="fwProg" aria-expanded="false" aria-controls="fw-pg">' + ic('chart') + '<span>' + t(L('Catat Progres', 'Record Progress')) + '</span></button>';
    if (o && o.canPause) sec += '<button type="button" class="btn btn-ghost fw-2" data-tact="pause" data-task="' + esc(tk.id) + '">' + ic('pause') + '<span>' + t(L('Jeda', 'Pause')) + '</span></button>';
    if (o && o.canJoin && isSpv) sec += '<button type="button" class="btn btn-ghost fw-2" data-tact="join" data-task="' + esc(tk.id) + '">' + ic('users') + '<span>' + t(L('Gabung Pekerjaan', 'Join Task')) + '</span></button>';
    sec += A.btn('ghost', L('Ada Masalah', 'Report Issue'), 'alert', { act: 'issue', cls: 'fw-2' });
    var done = b.finDone || 0, left = Math.max(0, b.pcs - done);
    out += head(b, stChip(stK[0], stK[1], stK[2])) + stages(1) + special(b) +
      '<div class="fw-main">' + qtyCard(b, { started: true }) + '<div class="fw-side">' + statusLine(b, tk) +
      (o && o.canJoin && !o.checkedIn ? '<p class="fw-w">' + ic('alert') + t(K.MSG.checkin) + '</p>' : '') +
      (p && p.st === 'paused' ? '<p class="fw-w">' + ic('pause') + t(L('Partisipasi Anda dijeda. Tekan Lanjutkan untuk bekerja lagi.', 'Your participation is paused. Press Resume to work again.')) + '</p>' : '') +
      (primary.indexOf('data-act="fwDone"') >= 0 ? doneBox(b) : '') +
      '<div class="fw-act">' + primary + '<div class="fw-sec">' + sec + '</div></div></div></div>' +
      // Optional Progress Recording (D-02): closed by default.
      '<section class="fw-pg" id="fw-pg" hidden><h3>' + ic('chart') + t(L('Catat Progres', 'Record Progress')) + ' <small>' + t(L('(opsional)', '(optional)')) + '</small></h3>' +
        '<dl class="fw-q-r"><div><dt>' + t(L('Target', 'Target')) + '</dt><dd>' + pcsN(b.pcs) + '</dd></div><div><dt>' + t(L('Sudah tercatat', 'Already recorded')) + '</dt><dd>' + pcsN(done) + '</dd></div><div><dt>' + t(L('Belum Tercatat Selesai', 'Not Yet Recorded as Completed')) + '</dt><dd>' + pcsN(left) + '</dd></div></dl>' +
        '<label class="fw-f"><span>' + t(L('Tambahan Jumlah Selesai', 'Additional Completed Quantity')) + '</span>' + stepper('fwAdd', '', 'pcs', { max: left, label: L('Tambahan Jumlah Selesai', 'Additional Completed Quantity') }) + '</label>' +
        '<p class="fw-tot" id="fw-pg-t">' + t(L('Total setelah disimpan: ', 'Total after saving: ')) + pcsN(done) + '</p>' +
        '<div class="fw-act fw-act-r">' + A.btn('ghost', L('Tutup', 'Close'), 'x', { act: 'fwProg', cls: 'fw-2' }) + A.btn('blue', L('Simpan Progres', 'Save Progress'), 'check', { act: 'fwSave', cls: 'fw-2' }) + '</div></section>' +
      crew(o) + details(b, tk);
    return out + '</div>';
  }
  // NP-JFRESH-PROD-UX-003 v1.1 §11 (OD-10, OD-12): the actual quantity is entered here, inside Focus Mode, so
  // "Selesaikan Pekerjaan" completes the task in one tap. Empty by default: the target is never taken as the result.
  // Same rules as the former confirmation dialog: 0..remaining, and a difference note when the total is short.
  function doneBox(b) {
    var done = b.finDone || 0, left = Math.max(0, b.pcs - done);
    if (!left) return '<section class="fw-d" id="fw-d"><p class="fw-hint">' + ic('checkc') + t(L('Semua ' + b.pcs + ' pcs sudah tercatat. Tekan Selesaikan Pekerjaan.', 'All ' + b.pcs + ' pcs are recorded. Press Complete Task.')) + '</p></section>';
    return '<section class="fw-d" id="fw-d"><p class="fw-d-k">' + t(L('Jumlah aktual selesai (tambahan)', 'Actual completed (additional)')) + '</p>' +
      '<div class="fw-d-r">' + stepper('fwFin', '', 'pcs', { max: left, label: L('Jumlah aktual selesai', 'Actual completed')}) +
      '<button type="button" class="btn btn-ghost fw-2 fw-all" data-act="fwAll" data-val="' + left + '">' + ic('check') + '<span>' + t(L('Semua sisa (' + left + ' pcs)', 'All remaining (' + left + ' pcs)')) + '</span></button></div>' +
      '<p class="fw-tot" id="fw-d-t">' + t(L('Total aktual: ', 'Actual total: ')) + '—</p>' +
      '<div class="fw-short" id="fw-d-s" hidden><p class="fw-w">' + ic('alert') + '<span id="fw-d-sm"></span></p><label class="fw-f"><span>' + t(L('Catatan selisih (wajib)', 'Difference note (required)')) + '</span><input name="fwNote" type="text" maxlength="200"></label></div>' +
      '<p class="dlg5-e" role="alert" id="fw-d-e"></p></section>';
  }
  function backHref() { var N = window.JFTSKNAV, h = null; try { var x = JSON.parse(sessionStorage.getItem('jfresh-tsk-back') || 'null'); h = x && x.hash; } catch (e) {} return h || (N ? href('PRD-TSK-001') : href('PROD-FIN-001')); }

  /* ---------- Actions ---------- */
  function freshBatch(id, sig) {
    // Read the stored truth before any write; if it moved since the page was drawn, show it instead of writing.
    refresh(); var now = sigOf(id);
    if (sig && now !== sig) { A.rerender(); setTimeout(function () { A.toast(L('Data pekerjaan sudah berubah (tablet atau peserta lain). Angka terbaru ditampilkan, silakan periksa lagi.', 'The task data changed (another tablet tab or participant). The latest numbers are shown; please check again.'), 'warn'); }, 280); return null; }
    return E.batch(id);
  }
  function sigOnPage() { var el = document.querySelector('.fw[data-sig]'); return el ? el.getAttribute('data-sig') : null; }
  function busy(el, on) { if (el) { el.disabled = on; el.classList.toggle('is-busy', on); } }
  function after(msg) { A.rerender(); setTimeout(function () { A.toast(msg); }, 280); }

  function confirmDone(b0) {
    var sig = sigOnPage(), done = b0.finDone || 0, left = Math.max(0, b0.pcs - done), sent = false;
    dlg({
      title: L('Konfirmasi Hasil Pekerjaan', 'Confirm Output'), icon: 'checkc', ok: L('Konfirmasi Selesai', 'Confirm Completion'),
      sub: esc(b0.id) + ' · ' + (b0.mixed ? t(L('Gabungan Pelanggan', 'Mixed Customers')) : P.cname(b0.cl)),
      body: '<table class="fw-ct"><tbody><tr><th>' + t(L('Target', 'Target')) + '</th><td>' + pcsN(b0.pcs) + '</td></tr><tr><th>' + t(L('Sudah tercatat', 'Already recorded')) + '</th><td>' + pcsN(done) + '</td></tr>' +
        '<tr><th><label for="fw-add">' + t(L('Tambahan aktual selesai', 'Additional actual completed')) + '</label></th><td><input id="fw-add" name="add" type="number" inputmode="numeric" min="0" max="' + left + '" placeholder="0–' + left + '" aria-describedby="fw-ct-h"></td></tr>' +
        '<tr class="fw-ct-tot"><th>' + t(L('Total aktual', 'Actual total')) + '</th><td id="fw-ct-t">—</td></tr></tbody></table>' +
        '<p class="fw-hint" id="fw-ct-h">' + t(L('Isi jumlah yang benar-benar selesai di luar yang sudah tercatat. Target tidak otomatis dianggap hasil.', 'Enter what was actually completed beyond what is already recorded. The target is never taken as the result.')) + '</p>' +
        (left ? '<button type="button" class="btn btn-ghost fw-2 fw-all">' + ic('check') + '<span>' + t(L('Semua sisa selesai (' + left + ' pcs)', 'All remaining done (' + left + ' pcs)')) + '</span></button>' : '') +
        '<div class="fw-short" hidden><p class="fw-w">' + ic('alert') + '<span id="fw-ct-s"></span></p><label class="fw-f"><span>' + t(L('Catatan selisih (wajib)', 'Difference note (required)')) + '</span><input name="note" type="text" maxlength="200"></label></div>',
      after: function (el) {
        var add = el.querySelector('#fw-add'), tot = el.querySelector('#fw-ct-t'), sh = el.querySelector('.fw-short'), all = el.querySelector('.fw-all');
        function upd() {
          var a = add.value === '' ? null : Math.round(+add.value), T0 = a == null || isNaN(a) ? null : done + a;
          tot.innerHTML = T0 == null ? '—' : pcsN(T0);
          sh.hidden = !(T0 != null && T0 < b0.pcs);
          if (!sh.hidden) el.querySelector('#fw-ct-s').textContent = T(L('Selisih ' + (b0.pcs - T0) + ' pcs dari target. Sisa tidak dianggap selesai; selisih masuk tinjauan supervisor.', 'Difference ' + (b0.pcs - T0) + ' pcs from target. The rest is not counted as done; the difference goes to supervisor review.'));
        }
        add.addEventListener('input', function () { var e = el.querySelector('.dlg5-e'); if (e) e.textContent = ''; upd(); });
        if (all) all.addEventListener('click', function () { add.value = left; upd(); add.focus(); });
        upd();
      },
      onOk: function (v, el) {
        if (sent) return null;
        if (v.add === '') return L('Isi tambahan aktual selesai (boleh 0).', 'Enter the additional actual completed (0 is allowed).');
        var a = Math.round(+v.add);
        if (isNaN(a) || a < 0 || a > left) return L('Tambahan 0 sampai ' + left + ' pcs.', 'Additional 0 to ' + left + ' pcs.');
        var qty = done + a;
        if (qty < b0.pcs && !String(v.note || '').trim()) return L('Catatan selisih wajib diisi.', 'A difference note is required.');
        var ok = el.querySelector('.dlg5-ok'); sent = true; busy(ok, true);
        var b = freshBatch(b0.id, sig); if (!b) { el.remove(); return null; }
        if (b.stage !== 'finishing') { el.remove(); after(L('Pekerjaan ini sudah diselesaikan.', 'This task is already completed.')); return null; }
        var r = E.finishFin(cx(), b.id, { qty: qty, note: v.note });
        if (!r || !r.ok) { sent = false; busy(ok, false); return r && r.msg ? r.msg : L('Gagal menyimpan. Tidak ada yang diselesaikan; periksa lalu coba lagi.', 'Saving failed. Nothing was completed; check and try again.'); }
        el.remove(); after(L('Penyelesaian selesai. Siap Pemeriksaan Kualitas.', 'Finishing done. Ready for Quality Control.'));
        return null;
      }
    });
  }

  var act = Object.assign({}, OLD.act || {}, {
    fwStart: function (el) {
      var root = document.querySelector('.fw'), v = vals(root), id = A.S.rec; busy(el, true);
      var b = freshBatch(id, sigOnPage()); if (!b) return;
      var r = E.startFin(cx(), id, { method: v.method, line: v.line });
      if (!r || !r.ok) { busy(el, false); return fail(r); }
      after(L('Pekerjaan dimulai dan tersimpan atas nama Anda.', 'Task started and saved under your name.'));
    },
    fwProg: function () {
      var pg = document.getElementById('fw-pg'); if (!pg) return; pg.hidden = !pg.hidden;
      document.querySelectorAll('[data-act="fwProg"][aria-expanded]').forEach(function (b) { b.setAttribute('aria-expanded', String(!pg.hidden)); });
      if (!pg.hidden) { var i = pg.querySelector('input'); if (i) i.focus(); }
    },
    fwSave: function (el) {
      var pg = document.getElementById('fw-pg'), id = A.S.rec, raw = pg ? pg.querySelector('[name=fwAdd]').value : '';
      var b0 = E.batch(id), add = Math.round(+raw);
      if (raw === '' || isNaN(add) || add <= 0) return fail({ msg: L('Isi tambahan jumlah selesai (minimal 1).', 'Enter the additional completed quantity (at least 1).') });
      busy(el, true);
      var b = freshBatch(id, sigOnPage()); if (!b) return;
      var left = Math.max(0, b.pcs - (b.finDone || 0));
      if (add > left) { busy(el, false); return fail({ msg: L('Tambahan maksimal ' + left + ' pcs.', 'At most ' + left + ' pcs more.') }); }
      // Existing contract: finProgress stores the cumulative "done so far"; convert here from the stored value.
      var r = E.finProgress(cx(), id, (b.finDone || 0) + add);
      if (!r || !r.ok) { busy(el, false); return fail(r); }
      after(L('Progres tersimpan: ' + r.batch.finDone + ' pcs tercatat.', 'Progress saved: ' + r.batch.finDone + ' pcs recorded.'));
    },
    fwAll: function (el) { var i = document.querySelector('#fw-d [name=fwFin]'); if (!i) return; i.value = el.getAttribute('data-val'); i.dispatchEvent(new Event('input', { bubbles: true })); },
    fwDone: function (el) {
      var box = document.getElementById('fw-d'), e = box && box.querySelector('#fw-d-e'), b0 = E.batch(A.S.rec); if (!b0) return;
      if (!box) { confirmDone(b0); return; }
      var done = b0.finDone || 0, left = Math.max(0, b0.pcs - done), inp = box.querySelector('[name=fwFin]'), raw = inp ? inp.value : '0';
      function err(m) { if (e) { e.textContent = T(m); e.scrollIntoView({ block: 'center' }); } if (inp) inp.focus(); }
      if (raw === '') return err(L('Isi jumlah aktual selesai (boleh 0).', 'Enter the actual completed quantity (0 is allowed).'));
      var a = Math.round(+raw); if (isNaN(a) || a < 0 || a > left) return err(L('Tambahan 0 sampai ' + left + ' pcs.', 'Additional 0 to ' + left + ' pcs.'));
      var qty = done + a, note = (box.querySelector('[name=fwNote]') || {}).value || '';
      if (qty < b0.pcs && !note.trim()) return err(L('Catatan selisih wajib diisi.', 'A difference note is required.'));
      busy(el, true);
      var b = freshBatch(b0.id, sigOnPage()); if (!b) return;
      if (b.stage !== 'finishing') { after(L('Pekerjaan ini sudah diselesaikan.', 'This task is already completed.')); return; }
      var r = E.finishFin(cx(), b.id, { qty: qty, note: note });
      if (!r || !r.ok) { busy(el, false); return err(r && r.msg ? r.msg : L('Gagal menyimpan. Tidak ada yang diselesaikan; periksa lalu coba lagi.', 'Saving failed. Nothing was completed; check and try again.')); }
      after(L('Penyelesaian selesai. Siap Pemeriksaan Kualitas.', 'Finishing done. Ready for Quality Control.'));
    }
  });

  V[SCR] = {
    title: OLD.title,
    render: render,
    after: function (c) {
      var view0 = document.getElementById('view'), fin = view0 && view0.querySelector('#fw-d [name=fwFin]'), b1 = E.batch(c.rec);
      if (fin && b1) {
        var d1 = b1.finDone || 0, tt = view0.querySelector('#fw-d-t'), sh = view0.querySelector('#fw-d-s');
        var upd1 = function () {
          var a = fin.value === '' ? null : Math.round(+fin.value), T0 = a == null || isNaN(a) ? null : d1 + a, er = view0.querySelector('#fw-d-e'); if (er) er.textContent = '';
          tt.innerHTML = t(L('Total aktual: ', 'Actual total: ')) + (T0 == null ? '—' : pcsN(T0) + ' / ' + pcsN(b1.pcs));
          sh.hidden = !(T0 != null && T0 < b1.pcs);
          if (!sh.hidden) view0.querySelector('#fw-d-sm').textContent = T(L('Selisih ' + (b1.pcs - T0) + ' pcs dari target. Sisa tidak dianggap selesai; selisih masuk tinjauan supervisor.', 'Difference ' + (b1.pcs - T0) + ' pcs from target. The rest is not counted as done; the difference goes to supervisor review.'));
        };
        fin.addEventListener('input', upd1); view0.querySelectorAll('#fw-d [data-step]').forEach(function (x) { x.addEventListener('click', function () { setTimeout(upd1, 0); }); });
      }
      var view = document.getElementById('view'), add = view && view.querySelector('#fw-pg [name=fwAdd]'), b = E.batch(c.rec);
      if (!add || !b) { if (OLD.after) try { OLD.after(c); } catch (e) {} return; }
      var tot = view.querySelector('#fw-pg-t');
      function upd() { var a = Math.max(0, Math.round(+add.value || 0)); tot.innerHTML = t(L('Total setelah disimpan: ', 'Total after saving: ')) + pcsN(Math.min(b.pcs, (b.finDone || 0) + a)); }
      add.addEventListener('input', upd); view.querySelectorAll('#fw-pg [data-step]').forEach(function (s) { s.addEventListener('click', function () { setTimeout(upd, 0); }); });
    },
    act: act
  };
  A.FINWS = { render: render, sigOf: sigOf, refresh: refresh };
})();
