/* ==========================================================================
   JFRESH OS — Production Task Identity & Collaborative Task engine
   JF-FIX-PROD-003 · NP Production Revision v2.7 · TSK-01 … TSK-09 (demo, Beta only).

   - One Account, One Personal Identity (TSK-01/02): the person who does a step is
     always the signed-in account. Any production action that still carries an
     executor id (`op`) different from the account is refused and audited.
   - One Task, Multiple Participants (TSK-04/06/07): one Task ID per piece of work
     (Receiving & Sorting of one receiving, Washing / Drying / Finishing of one
     batch, QC, Packing). Other employees Join the same task with their own
     account. Each participation keeps its own Start / Pause / Resume / Leave
     intervals; productive time is counted per person, overlaps merged once.
   - Assigned To, Started By, Worked By (participants) and Completed By are kept
     apart (NP §05). A supervisor assignment never creates a participation (TSK-06).
   - Physical output is stored once on the task, however many people joined (TSK-08).
   - Reassignment keeps the task, its progress and all participations (TSK-09).
   - Operational Check In (TSK-03): demo uses the existing Clock In of the header
     (JFATT, PR #31) as the gate for Start, Join and Resume. Naming vs HG Core = D-24.

   ADDITIVE: wraps the existing JFPROD actions after their own permission, stage
   and Clock In checks; it never changes a stage rule, quantity or formula.
   Store: browser localStorage `jfos-task-v1`. No server: Beta and Live share one
   Supabase, so backend validation (TSK-AC-14) is blocked until Beta has its own DB.
   Decisions applied as proposed (Aji, 2026-12-10): D-22 an active participant or a
   Supervisor (prod.spv) completes; only a Supervisor removes a participant, with a
   reason. D-23 legacy shared accounts are locked to their own identity too.
   D-25 a personal Pause never stops a machine.
   JF-FIX-ARCH-006 (Global User Identity, all four portals): the same rule for every
   form; audit rows also carry User ID, portal, brand and outlet of the session.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en]; }
  var M = {}, PR = null, ATT = null;

  /* ---------- Store ---------- */
  var KEY = 'jfos-task-v1', mem = {}, st = null, ls = null, clock = null;
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jft', '1'); ls.removeItem('__jft'); } } catch (e) { ls = null; }
  function seed() { return { v: 1, seq: 0, tasks: [], assign: {}, audit: [] }; }
  function S() {
    if (st) return st;
    try { var raw = ls ? ls.getItem(KEY) : mem[KEY]; if (raw) { var o = JSON.parse(raw); if (o && o.v === 1) { st = o; return st; } } } catch (e) {}
    st = seed(); return st;
  }
  function save() { try { var j = JSON.stringify(S()); if (ls) ls.setItem(KEY, j); else mem[KEY] = j; } catch (e) {} }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  M._reset = function () { st = seed(); save(); };
  // NP-JFRESH-PROD-FINISHING-IMPROVEMENT-001: re-read the stored tasks (another tab, wake-up). Writes nothing.
  M.reload = function () { st = null; };
  M._setClock = function (fn) { clock = fn || null; };
  function now() { return clock ? clock() : PR ? PR.now() : Date.now(); }
  function iso(t) { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); }
  function ms(s) { if (typeof s === 'number') return s; var p = String(s).split(/[-: T]/); return Date.UTC(+p[0], +p[1] - 1, +p[2], +(p[3] || 0), +(p[4] || 0)); }
  function empOf(ctx) { return ctx && (ctx.employee ? ctx.employee.id : ctx.emp) || null; }
  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  function str(v) { return v == null ? '' : String(v).trim(); }

  M.MSG = {
    identity: L('Identitas pelaksana mengikuti akun login. Mencatat pekerjaan atas nama orang lain tidak diizinkan.', 'The executor is the signed-in account. Recording work in someone else\'s name is not allowed.'),
    checkin: L('Lakukan Check In Operasional dulu (tombol Mulai Operasional di header) sebelum Mulai atau Gabung Tugas.', 'Do the Operational Check In first (Operational Check In in the header) before you Start or Join a task.'),
    join: L('Anda belum menjadi peserta aktif tugas ini. Tekan Gabung Tugas dulu.', 'You are not an active participant of this task. Press Join Task first.'),
    paused: L('Partisipasi Anda sedang dijeda. Tekan Lanjutkan dulu.', 'Your participation is paused. Press Resume first.'),
    dup: L('Anda sudah menjadi peserta aktif tugas ini.', 'You are already an active participant of this task.'),
    notask: L('Tugas tidak ditemukan atau sudah selesai.', 'Task not found or already completed.'),
    noperm: L('Anda tidak punya izin untuk alur kerja ini.', 'You have no permission for this workflow.'),
    scope: L('Tugas ini di luar plant Anda.', 'This task is outside your plant.'),
    reason: L('Alasan wajib diisi.', 'A reason is required.'),
    notpart: L('Karyawan ini bukan peserta aktif tugas ini.', 'This employee is not an active participant of this task.'),
    stage: L('Pekerjaan ini belum bisa dimulai di tahap sekarang.', 'This work cannot be started at the current stage.'),
    noemp: L('Akun ini tidak terhubung ke Employee Master.', 'This account is not linked to the Employee Master.')
  };
  function bad(code, x) { return Object.assign({ ok: false, code: code, msg: M.MSG[code] || M.MSG.notask }, x || {}); }

  /* ---------- Workflow steps (NP §07) ---------- */
  // wf = workflow key used by the dashboard (JFPRODWS.WORKFLOWS). Washing and Drying are one workflow, two tasks.
  M.STEPS = {
    rcv: { wf: 'rcv', team: 't1', n: L('Penerimaan & Pemilahan', 'Receiving & Sorting'), kind: 'rcv', start: 'rcvStart', steps: ['rcvVerify', 'rcvAccept', 'rcvDifference', 'weigh'], done: ['sortDone'], unit: 'kg' },
    wash: { wf: 'wash', team: 't2', n: L('Pencucian', 'Washing'), kind: 'batch', start: 'startWash', steps: ['startSpin'], done: ['finishWash'], unit: 'kg', run: 'washing' },
    dry: { wf: 'wash', team: 't2', n: L('Pengeringan', 'Drying'), kind: 'batch', start: 'startDry', steps: [], done: ['finishDry'], unit: 'kg', run: 'drying' },
    fin: { wf: 'fin', team: 't3', n: L('Penyelesaian', 'Finishing'), kind: 'batch', start: 'startFin', steps: [], done: ['finishFin'], unit: 'pcs', run: 'finishing' },
    qc: { wf: 'qc', team: 't3', n: L('Pemeriksaan Kualitas', 'Quality Control'), kind: 'batch', start: null, at: 'qc_q', steps: [], done: ['qcPass', 'qcFail'], unit: 'pcs' },
    pack: { wf: 'pack', team: 't3', n: L('Pengemasan', 'Packing'), kind: 'batch', start: null, at: 'pack_q', steps: [], done: ['pack'], unit: 'pcs' }
  };
  // Every JFPROD action that used to accept an executor id from the screen (opOf).
  M.ID_FNS = ['rcvStart', 'rcvVerify', 'rcvAccept', 'rcvDifference', 'weigh', 'sortDone', 'createBatch', 'send', 'accept', 'hoDiff',
    'startWash', 'startSpin', 'finishWash', 'startDry', 'finishDry', 'startFin', 'finishFin', 'qcPass', 'qcFail', 'pack', 'ready',
    'chkDo', 'chkIssue', 'chkSubmit', 'mntStart', 'toStorage', 'directHandover'];

  /* ---------- Audit ---------- */
  function audit(ev, ctx, o) {
    o = o || {};
    // JF-FIX-ARCH-006 §05: User ID, Employee ID, action, record, time, portal, brand, outlet, all from the session.
    var oc = null; try { oc = root.JFORG && root.JFORG.activeContext ? root.JFORG.activeContext(ctx) : null; } catch (e) { oc = null; }
    S().audit.unshift({ at: iso(now()), ev: ev, by: empOf(ctx) || (ctx && ctx.uid) || 'system', uid: ctx && ctx.uid || null, role: ctx && ctx.roleKey || null, portal: ctx && ctx.portal || null,
      brand: oc ? oc.brand : null, outlet: oc ? oc.outlet : null, task: o.task || null, rec: o.rec || null, emp: o.emp || null, from: o.from || null, to: o.to || null, reason: o.reason || null });
    if (S().audit.length > 500) S().audit.length = 500;
  }
  M.auditLog = function (f) { f = f || {}; return clone(S().audit.filter(function (e) { return (!f.task || e.task === f.task) && (!f.ev || e.ev === f.ev) && (!f.rec || e.rec === f.rec); })); };

  /* ---------- Tasks ---------- */
  function taskId(step, rec) {
    var base = 'TSK-' + rec + '-' + step.toUpperCase(), n = S().tasks.filter(function (t) { return t.id === base || t.id.indexOf(base + '-') === 0; }).length;
    return n ? base + '-' + (n + 1) : base;
  }
  function activeOf(step, rec) { return S().tasks.filter(function (t) { return t.step === step && t.rec === rec && t.st === 'active'; })[0] || null; }
  function partOf(t, emp) { return t.parts.filter(function (p) { return p.emp === emp; })[0] || null; }
  function assignedOf(rec) { var a = S().assign[rec]; if (a) return a; var b = PR && PR.batch(rec); return b && b.assignee || null; }
  function plantOk(ctx) { var pl = PR && PR.D ? PR.D.plant : null; return !pl || !ctx || ctx.allPlants || ctx.plant === '*' || (ctx.plants || []).indexOf(pl) >= 0 || (ctx.plants || []).indexOf('*') >= 0; }
  function newTask(step, rec, emp, at, o) {
    var c = M.STEPS[step];
    var t = { id: taskId(step, rec), step: step, wf: c.wf, team: c.team, rec: rec, st: 'active', assignedTo: assignedOf(rec), assignHist: [],
      startedBy: emp, startAt: iso(at), completedBy: null, endAt: null, qty: null, unit: c.unit, parts: [], ev: [['start', iso(at), emp]], seeded: !!(o && o.seeded) };
    if (emp) t.parts.push({ emp: emp, joinAt: iso(at), st: 'active', iv: [[at, null]], how: 'start' });
    S().tasks.push(t); return t;
  }
  // Work that was already running before this engine existed (demo seed): adopt it as a task with its recorded starter.
  function adopt(step, rec) {
    var c = M.STEPS[step]; if (!c || !PR) return null;
    var t = activeOf(step, rec); if (t) return t;
    if (c.kind === 'rcv') {
      var r = PR.rcv(rec); if (!r || !r.startAt || r.st === 'waiting' || (r.st === 'received' && (r.stage === 'batch' || r.stage === 'done'))) return null;
      t = newTask(step, rec, r.startBy || null, ms(r.startAt), { seeded: true }); save(); return t;
    }
    var b = PR.batch(rec); if (!b || !c.run || b.stage !== c.run || !b.run || b.run.k !== step) return null;
    t = newTask(step, rec, b.run.op || null, ms(b.run.start), { seeded: true }); save(); return t;
  }
  function closeIv(p, at) { var last = p.iv[p.iv.length - 1]; if (last && last[1] == null) last[1] = Math.max(at, last[0]); }
  function checkIn(ctx) { if (!ATT || !ATT.requireClockIn) return null; return ATT.requireClockIn(ctx) ? bad('checkin') : null; }
  function qtyOf(step, rec) {
    if (!PR) return null;
    if (step === 'rcv') { var r = PR.rcv(rec); return r && r.weigh ? r.weigh.net : null; }
    var b = PR.batch(rec); if (!b) return null;
    if (step === 'wash' || step === 'dry') return b.kg;
    if (step === 'fin') return b.finDone != null ? b.finDone : b.pcs;
    if (step === 'qc') return b.qc ? b.qc.qty : b.pcs;
    if (step === 'pack') return b.pcs;
    return null;
  }

  /* ---------- Reading ---------- */
  M.task = function (id) { var t = S().tasks.filter(function (x) { return x.id === id; })[0]; return t ? clone(t) : null; };
  // Current task of a step for a record (adopts running seed work), else the last completed one.
  M.current = function (step, rec) {
    var t = adopt(step, rec);
    if (!t) t = S().tasks.filter(function (x) { return x.step === step && x.rec === rec; }).slice(-1)[0] || null;
    return t ? clone(t) : null;
  };
  M.tasks = function (f) { f = f || {}; return clone(S().tasks.filter(function (t) { return (!f.rec || t.rec === f.rec) && (!f.emp || t.parts.some(function (p) { return p.emp === f.emp; })) && (!f.st || t.st === f.st); })); };
  M.workedBy = function (t) { return (t.parts || []).filter(function (p) { return p.iv.length; }).map(function (p) { return p.emp; }); };
  M.myPart = function (ctx, t) { var e = empOf(ctx); return t && e ? (t.parts.filter(function (p) { return p.emp === e; })[0] || null) : null; };
  // What the signed-in person may do on this step right now (for the screen; the actions check again).
  M.options = function (ctx, step, rec) {
    var c = M.STEPS[step], e = empOf(ctx), t = c ? adopt(step, rec) : null, p = t && e ? partOf(t, e) : null;
    var eligible = !!(c && e && PR && PR.teamCan(ctx, c.team) && plantOk(ctx));
    var b = PR && c && c.kind === 'batch' ? PR.batch(rec) : null;
    return {
      task: t ? clone(t) : null, me: e,
      canStart: !t && eligible && !c.start && !!b && b.stage === c.at,
      canJoin: !!t && eligible && (!p || p.st === 'left'),
      canPause: !!p && p.st === 'active' && !!t,
      canResume: !!p && p.st === 'paused' && !!t,
      canLeave: !!p && (p.st === 'active' || p.st === 'paused') && !!t,
      canRemove: !!t && can(ctx, 'prod.spv'),
      checkedIn: !checkIn(ctx)
    };
  };

  /* ---------- Participation actions ---------- */
  function eligible(ctx, c) {
    if (!empOf(ctx)) return bad('noemp');
    if (!PR.teamCan(ctx, c.team)) { audit('TASK.DENIED', ctx, {}); return bad('noperm'); }
    if (!plantOk(ctx)) return bad('scope');
    return checkIn(ctx);
  }
  // Start Task for steps that have no start action in the production flow (QC, Packing).
  M.start = function (ctx, step, rec) {
    var c = M.STEPS[step]; if (!c || c.start) return bad('stage');
    var g = eligible(ctx, c); if (g) return g;
    var b = PR.batch(rec); if (!b || b.stage !== c.at) return bad('stage');
    if (activeOf(step, rec)) return bad('dup');
    var t = newTask(step, rec, empOf(ctx), now()); audit('TASK.START', ctx, { task: t.id, rec: rec, emp: t.startedBy }); save();
    return { ok: true, task: clone(t) };
  };
  M.join = function (ctx, id) {
    var t = S().tasks.filter(function (x) { return x.id === id; })[0]; if (!t || t.st !== 'active') return bad('notask');
    var g = eligible(ctx, M.STEPS[t.step]); if (g) return g;
    var e = empOf(ctx), p = partOf(t, e), at = now();
    if (p && (p.st === 'active' || p.st === 'paused')) { audit('TASK.JOIN_DUPLICATE', ctx, { task: id, rec: t.rec, emp: e }); return bad(p.st === 'paused' ? 'paused' : 'dup'); }
    if (p) { p.st = 'active'; p.iv.push([at, null]); p.rejoinAt = iso(at); }
    else t.parts.push({ emp: e, joinAt: iso(at), st: 'active', iv: [[at, null]], how: 'join' });
    t.ev.push(['join', iso(at), e]); audit('TASK.JOIN', ctx, { task: id, rec: t.rec, emp: e }); save();
    return { ok: true, task: clone(t) };
  };
  function own(ctx, id, from, to, ev, gate) {
    var t = S().tasks.filter(function (x) { return x.id === id; })[0]; if (!t || t.st !== 'active') return bad('notask');
    var e = empOf(ctx), p = t ? partOf(t, e) : null; if (!p || from.indexOf(p.st) < 0) return bad(p && p.st === 'paused' ? 'paused' : 'join');
    if (gate) { var g = checkIn(ctx); if (g) return g; }
    var at = now();
    if (to === 'active') p.iv.push([at, null]); else closeIv(p, at);
    p.st = to; t.ev.push([ev, iso(at), e]); audit('TASK.' + ev.toUpperCase(), ctx, { task: id, rec: t.rec, emp: e }); save();
    return { ok: true, task: clone(t) };
  }
  // A personal pause: the machine keeps running (D-25); only this person's productive time stops.
  M.pause = function (ctx, id) { return own(ctx, id, ['active'], 'paused', 'pause'); };
  M.resume = function (ctx, id) { return own(ctx, id, ['paused'], 'active', 'resume', true); };
  M.leave = function (ctx, id) { return own(ctx, id, ['active', 'paused'], 'left', 'leave'); };
  // D-22: only a Supervisor removes another participant, with a reason. History stays.
  M.remove = function (ctx, id, emp, reason) {
    if (!can(ctx, 'prod.spv')) { audit('TASK.DENIED', ctx, { task: id, emp: emp }); return bad('noperm'); }
    if (!str(reason)) return bad('reason');
    var t = S().tasks.filter(function (x) { return x.id === id; })[0]; if (!t || t.st !== 'active') return bad('notask');
    var p = partOf(t, emp); if (!p || (p.st !== 'active' && p.st !== 'paused')) return bad('notpart');
    var at = now(); closeIv(p, at); p.st = 'removed'; p.removed = { by: empOf(ctx), at: iso(at), reason: str(reason) };
    t.ev.push(['remove', iso(at), empOf(ctx), emp]); audit('TASK.REMOVE', ctx, { task: id, rec: t.rec, emp: emp, reason: str(reason) }); save();
    return { ok: true, task: clone(t) };
  };

  /* ---------- Wrapping the production engine ---------- */
  function idCheck(ctx, args, name) {
    var e = empOf(ctx); if (!e) return null;
    for (var i = 1; i < args.length; i++) {
      var a = args[i];
      if (a && typeof a === 'object' && a.op != null && a.op !== '' && a.op !== e) {
        audit('TASK.IDENTITY_REJECTED', ctx, { rec: typeof args[1] === 'string' ? args[1] : null, from: String(a.op), to: e, reason: name });
        save(); return bad('identity');
      }
    }
    return null;
  }
  // A step inside a running task, or its completion, is done by an active participant (or a Supervisor, D-22).
  function partCheck(ctx, step, rec) {
    var e = empOf(ctx); if (!e) return null;
    var t = adopt(step, rec); if (!t) return null;
    var p = partOf(t, e);
    if (p && p.st === 'active') return null;
    if (can(ctx, 'prod.spv')) return null;
    return bad(p && p.st === 'paused' ? 'paused' : 'join', { task: t.id });
  }
  function complete(ctx, step, rec) {
    var e = empOf(ctx), at = now(), t = activeOf(step, rec);
    // QC / Packing done without a Start Task: one task, started and completed by the same account.
    if (!t) t = newTask(step, rec, e, at);
    t.parts.forEach(function (p) { if (p.st === 'active') { closeIv(p, at); p.st = 'done'; } else if (p.st === 'paused') p.st = 'done'; });
    t.st = 'done'; t.completedBy = e || 'system'; t.endAt = iso(at); t.qty = qtyOf(step, rec); t.ev.push(['complete', iso(at), t.completedBy]);
    audit('TASK.COMPLETE', ctx, { task: t.id, rec: rec, emp: t.completedBy }); save();
  }
  function wrapFn(name, fn) {
    var f0 = PR[name]; if (typeof f0 !== 'function') return;
    PR[name] = function (ctx) { return fn(f0, ctx, Array.prototype.slice.call(arguments)); };
  }
  function install(E) {
    if (E.__taskWrap) return; E.__taskWrap = true;
    var roles = {};
    Object.keys(M.STEPS).forEach(function (s) {
      var c = M.STEPS[s];
      if (c.start) roles[c.start] = { s: s, k: 'start' };
      c.steps.forEach(function (n) { roles[n] = { s: s, k: 'step' }; });
      c.done.forEach(function (n) { roles[n] = { s: s, k: 'done' }; });
    });
    M.ID_FNS.concat(Object.keys(roles)).filter(function (n, i, a) { return a.indexOf(n) === i; }).forEach(function (name) {
      var role = roles[name];
      wrapFn(name, function (f0, ctx, args) {
        var g = idCheck(ctx, args, name); if (g) return g;
        var rec = args[1];
        if (role && role.k !== 'start') { g = partCheck(ctx, role.s, rec); if (g) return g; }
        var r = f0.apply(E, args);
        if (r && r.ok && role) {
          if (role.k === 'start') { var e = empOf(ctx); if (!activeOf(role.s, rec)) { var t = newTask(role.s, rec, e, now()); audit('TASK.START', ctx, { task: t.id, rec: rec, emp: e }); save(); } }
          else if (role.k === 'done') complete(ctx, role.s, rec);
        }
        return r;
      });
    });
    // TSK-05 / TSK-09: assignment stays a supervisor action; it never creates participation; history kept.
    wrapFn('spvAssign', function (f0, ctx, args) {
      var r = f0.apply(E, args);
      if (r && r.ok) {
        var rec = args[1], to = args[2], from = S().assign[rec] || null, at = iso(now());
        S().assign[rec] = to;
        S().tasks.forEach(function (t) { if (t.rec === rec && t.st === 'active') { t.assignHist.push({ from: t.assignedTo, to: to, by: empOf(ctx), at: at, reason: str(args[3]) || null }); t.assignedTo = to; } });
        audit('TASK.REASSIGN', ctx, { rec: rec, from: from, to: to, reason: str(args[3]) || null }); save();
      }
      return r;
    });
  }

  /* ---------- Performance (NP §08): verified participation only ---------- */
  function dayMs(d, end) { return ms(d + ' 00:00') + (end ? 86400000 : 0); }
  // Productive minutes of one employee: own intervals in all tasks, clipped to the period, overlaps merged once.
  M.productiveMinutes = function (emp, from, to) {
    var a = dayMs(from), z = dayMs(to, true), cap = now(), iv = [];
    S().tasks.forEach(function (t) { t.parts.forEach(function (p) { if (p.emp !== emp) return; p.iv.forEach(function (x) { var s = Math.max(x[0], a), e = Math.min(x[1] == null ? cap : x[1], z); if (e > s) iv.push([s, e]); }); }); });
    iv.sort(function (x, y) { return x[0] - y[0]; });
    var tot = 0, cs = null, ce = null;
    iv.forEach(function (x) { if (cs == null) { cs = x[0]; ce = x[1]; } else if (x[0] <= ce) ce = Math.max(ce, x[1]); else { tot += ce - cs; cs = x[0]; ce = x[1]; } });
    if (cs != null) tot += ce - cs;
    return Math.round(tot / 60000);
  };
  function touched(t, emp, a, z) { var cap = now(); return t.parts.some(function (p) { return p.emp === emp && p.iv.some(function (x) { var e = x[1] == null ? cap : x[1]; return e >= a && x[0] < z; }); }); }
  // Tasks this employee actually took part in during the period (participation, not assignment).
  M.participation = function (emp, from, to) {
    var a = dayMs(from), z = dayMs(to, true);
    return clone(S().tasks.filter(function (t) { return touched(t, emp, a, z); }));
  };
  M.summary = function (emp, from, to) {
    var list = M.participation(emp, from, to), byWf = {};
    list.forEach(function (t) { byWf[t.wf] = (byWf[t.wf] || 0) + 1; });
    return {
      participations: list.length,
      collaborative: list.filter(function (t) { return M.workedBy(t).length > 1; }).length,
      productiveMinutes: M.productiveMinutes(emp, from, to),
      byWorkflow: byWf
    };
  };
  // Physical output per workflow: once per completed task, never per participant (TSK-08).
  M.output = function (wf, from, to) {
    var tot = 0; S().tasks.forEach(function (t) { if (t.wf === wf && t.st === 'done' && t.qty != null && t.endAt.slice(0, 10) >= from && t.endAt.slice(0, 10) <= to) tot += t.qty; });
    return Math.round(tot * 10) / 10;
  };

  M.install = function (E, A) {
    PR = E || null; ATT = A || null;
    if (PR) install(PR);
  };
  M.useAttendance = function (A) { ATT = A || null; };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFTASK = M;
})(typeof window !== 'undefined' ? window : this);
