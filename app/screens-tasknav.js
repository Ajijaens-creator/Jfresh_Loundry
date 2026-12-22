/* JFRESH OS — Direct Task Navigation context bar (NP-JFRESH-PROD-NAV-STORAGE-001 v1.0, Beta demo).
   Tugas Saya → pilih task → Focus Mode pekerjaan terpilih → tindakan → Kembali ke Tugas Saya (Section 07).

   A row in PRD-TSK-001 links to the destination screen with the record in the route plus three display-only
   flags (from=tsk, tk = state signature when the list was drawn, tt = list tab). On the first draw this module:
     · keeps the task reference in sessionStorage (screen, record, action) so a refresh, a language switch,
       a dialog or Operational Check In does not lose it (Section 09);
     · compares the signature with the engine now and says so when the task moved on or is gone (Section 11);
     · removes the flags from the address without a reload (history.replaceState), so they are never re-read.
   Every later draw of the same record shows a small bar with "Kembali ke Tugas Saya", the selected task and,
   when needed, "Check In diperlukan". Nothing here writes an engine: opening a task never starts it (D-05),
   Check In never starts it (AC-13). Permission and plant/client scope stay with the router (X.authorize runs
   before any screen draws, and this hook only runs after an authorized draw). */
(function () {
  var A = window.JFAPP, W = window.JFPRODWS;
  if (!A || !A.onRender || !W) return;
  var L = A.L, T = A.T, t = A.t, esc = A.esc, ic = A.ic, href = A.href;
  var K_CTX = 'jfresh-tsk-ctx', K_BACK = 'jfresh-tsk-back';
  function rd(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var FLAGS = ['from', 'tk', 'tt', 'ro'];
  function clean(q) { var o = {}; Object.keys(q || {}).forEach(function (k) { if (FLAGS.indexOf(k) < 0 && q[k] != null && q[k] !== '') o[k] = q[k]; }); return o; }
  function kindOf(s, rec, q) {
    if (q.ro) return 'done';
    if (/^RCV-/.test(rec)) return 'rcv';
    if (/^B-/.test(rec)) return 'batch';
    if (s === 'STG-001') return 'stg';
    if (s === 'DRIVER-MOB-001') return 'pickup';
    if (s === 'PROD-READY-001') return 'dlv';
    return 'other';
  }
  function cx() { return A.ctx(); }
  function emp() { var c = cx(); return c && (c.employee ? c.employee.id : c.emp) || null; }
  function clockedIn() { var J = window.JFATT, e = emp(); return !J || !J.openSession || !e ? true : !!J.openSession(e); }
  // The row as the engine sees it now (for the label and the action); null when it is no longer in My Tasks.
  function rowNow(c) {
    if (!W.myTasksAll) return null;
    var m = W.myTasksAll(cx()), all = m.available.concat(m.active, m.hold);
    return all.filter(function (x) { return x.rec === c.rec && (c.kind === 'stg' ? x.sact === (c.q.act || x.sact) : x.kind === c.kind); })[0] || null;
  }
  function backHref(c) { var b = rd(K_BACK); return b && b.hash ? b.hash : href('PRD-TSK-001', null, { tab: c && c.tt ? c.tt : null }); }

  var M = window.JFTSKNAV = {
    ctx: function () { return rd(K_CTX); },
    hash: function (c) { c = c || rd(K_CTX); return c ? href(c.s, c.rec, c.q) : null; },
    remember: function (hash, y) { wr(K_BACK, { hash: hash, y: y || 0, pend: true }); },
    restoreScroll: function () {
      var b = rd(K_BACK); if (!b || !b.pend || b.hash !== location.hash) return;
      b.pend = false; wr(K_BACK, b);
      setTimeout(function () { window.scrollTo(0, b.y || 0); }, 30);
    },
    clear: function () { wr(K_CTX, null); }
  };

  function bar(c, s) {
    var row = c.kind === 'done' ? null : rowNow(c), name = row ? (row.clN || (row.cl ? A.cname(row.cl) : '')) : '';
    var wf = row && W.WF ? W.WF.filter(function (w) { return w[0] === row.wf; })[0] : null;
    var label = row ? t(row.act || row.why || L('', '')) : (c.kind === 'done' ? t(L('Pekerjaan selesai', 'Completed work')) : t(L('Tugas terpilih', 'Selected task')));
    var chips = '';
    if (c.kind === 'done') chips += A.chip('ok', L('Selesai · hanya lihat', 'Completed · view only'), 'checkc');
    var att = s === 'ATT-001';
    var needIn = !att && c.kind !== 'done' && !clockedIn();
    var msg = '';
    if (c.state === 'gone') msg = '<p class="tsk-msg" role="alert">' + ic('alert') + '<span>' + t(L('Pekerjaan ini tidak lagi tersedia. Mungkin sudah diselesaikan staf lain atau dipindahkan.', 'This task is no longer available. Another employee may have finished or moved it.')) + '</span></p>';
    else if (c.state === 'changed') msg = '<p class="tsk-msg" role="alert">' + ic('info') + '<span>' + t(L('Pekerjaan ini telah berubah. Silakan lihat status terbaru.', 'This task has changed. Please check its latest status.')) + '</span></p>';
    var acts = '';
    if (att) acts += '<a class="btn btn-primary btn-sm" href="' + esc(M.hash(c)) + '">' + ic('arrow') + '<span>' + t(L('Kembali ke pekerjaan', 'Back to the task')) + '</span></a>';
    if (needIn) acts += '<a class="btn btn-primary btn-sm tsk-in" href="' + href('ATT-001', null, { ret: 'task' }) + '">' + ic('clock') + '<span>' + t(L('Check In', 'Check In')) + '</span></a>';
    if (msg) acts += '<button type="button" class="btn btn-ghost btn-sm" data-tsk-refresh>' + ic('refresh') + '<span>' + t(L('Muat Ulang', 'Refresh')) + '</span></button>';
    return '<div class="tsk-bar' + (msg ? ' has-msg' : '') + '" data-tsk-bar>' +
      '<a class="tsk-back" href="' + esc(backHref(c)) + '">' + ic('arrowl') + '<span>' + t(L('Kembali ke Tugas Saya', 'Back to My Tasks')) + '</span></a>' +
      '<div class="tsk-what"><small>' + (att ? t(L('Pekerjaan terpilih', 'Selected task')) : (wf ? t(wf[1]) : t(L('Tugas terpilih', 'Selected task')))) + (needIn ? ' · <span class="tsk-need">' + ic('clock') + ' ' + t(L('Check In diperlukan sebelum memulai', 'Check In required before starting')) + '</span>' : '') + '</small><b>' + label + (name ? ' · ' + esc(name) : '') + '</b></div>' +
      (chips ? '<div class="tsk-chips">' + chips + '</div>' : '') + (acts ? '<div class="tsk-acts">' + acts + '</div>' : '') + msg + '</div>';
  }

  // Every Check In entry on a screen with a selected task (header Clock In, the workspace's own Clock In button)
  // keeps the task: after Check In the user comes back to it (§13). Display routing only, the engine is untouched.
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a[href*="/ATT-001"], [data-go="ATT-001"]') : null;
    if (!el || !document.querySelector('[data-tsk-bar]') || A.S.screen === 'ATT-001') return;
    e.preventDefault(); e.stopPropagation();
    location.hash = href('ATT-001', null, { ret: 'task' });
  }, true);

  A.onRender(function (o) {
    var s = A.S.screen, q = o.q || {}, rec = o.rec;
    if (s === 'PRD-TSK-001') { M.clear(); return; }
    var c = rd(K_CTX);
    if (q.from === 'tsk' && rec) {
      var kind = kindOf(s, rec, q), cq = clean(q);
      c = { s: s, rec: rec, q: cq, kind: kind, tt: q.tt || '', at: Date.now(), state: 'ok' };
      if (kind !== 'done' && q.tk) {
        var now = W.taskSig ? W.taskSig(kind === 'other' ? 'batch' : kind, rec, cq.act, cx()) : q.tk;
        c.state = now == null ? 'gone' : now !== q.tk ? 'changed' : 'ok';
      }
      wr(K_CTX, c);
      // Drop the display flags from the address; the reference (screen/record/action) stays (refresh-safe).
      try { history.replaceState(null, '', href(s, rec, cq)); } catch (e) {}
    }
    if (!c) return;
    var show = (rec && rec === c.rec) || (s === 'ATT-001' && q.ret === 'task');
    if (!show) return;
    var pg = o.view && o.view.querySelector('.pg'); if (!pg) return;
    var old = pg.querySelector('[data-tsk-bar]'); if (old) old.remove();
    pg.insertAdjacentHTML('afterbegin', bar(c, s));
    var r = pg.querySelector('[data-tsk-refresh]');
    if (r) r.addEventListener('click', function () { var c2 = rd(K_CTX); if (c2) { c2.state = 'ok'; wr(K_CTX, c2); } A.rerender(); });
  });
})();
