/* ==========================================================================
   JFRESH OS — Production Workspace engine · JF-IMP-PROD-001 Phase 01 (demo, Beta only).
   Master NP Production Portal v2.0 (JF-NP-PROD-001), Section 05, 06, 09, 10, 23.

   One role `production` with one workspace of 14 menus, for individual employee
   accounts. It is ADDITIVE: the demo roles operator, prod1, prod2, prod3 and
   driver, their users, permissions and screens are untouched.

   - Permissions are listed one by one from the Section 23 "Production" list.
     No blanket inheritance: perms that belong to Admin Outlet / Supervisor
     (self collection, quantity correction, partial delivery decision, QC
     correction, machine release, label reprint, rack master …) are NOT given.
   - The workspace reads the existing production engine (JFPROD, jfos-prod-v1)
     as its single source of production data, plus pickup orders from the
     logistics engine (JFLOG). It writes nothing of its own: every action
     happens on the existing stage screens, which check permission and write
     the audit in their own engine.
   - Storage & Staging (NV-P14, JF-FIX-PROD-001) is menu 9 of 14, between
     Packing and Dispatch & Delivery. Its data and rules live in the demo
     storage engine (jfos-storage.js, JFSTG), attached with M.useStorage();
     without it the dashboard says "not yet available" instead of numbers.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en]; }
  var M = {}, PR = null, LG = null, C0 = null, X0 = null;
  M.KEY = 'production';
  M.PERMS = {
    'prod.ws': L('Production Workspace: satu workspace untuk semua tahap produksi sesuai izin', 'Production Workspace: one workspace for every production stage the role is allowed')
  };
  // Section 23 "Production" business needs → existing permission keys (Phase 01 scope).
  M.ROLE_PERMS = {
    production: [
      'prod.ws',
      // Receiving & Sorting, Washing & Drying, Finishing / QC / Packing (stage work)
      'prod.t1', 'prod.t2', 'prod.t3',
      // Automatic stage transition today runs through the plant handovers
      'prod.ho12', 'prod.ho23', 'prod.ho3l',
      // Report Issue, machine status (to choose a machine), Work History
      'prod.issue', 'prod.mach', 'prod.history',
      // Daily Checklist: do it (no team-leader review, no approval)
      'chk.view', 'chk.do',
      // Pickup execution and receiving handover from logistics
      'lg.drv.task', 'lg.arrival', 'lg.handover', 'lg.manifest.view', 'lg.evidence.view', 'lg.timeline', 'lg.issue.report',
      // Execute Delivery; see the ready-to-deliver queue
      'dlv.drv', 'dlv.issue.report', 'dlv.release.view',
      // My Performance (personal)
      'perf.self'
    ]
  };
  // Kept out on purpose (reported in the PR): ops.* (Phase 2 store incl. OPS-DLV-004 self collection, BR-19),
  // lg.manifest.edit, lg.chat (TBC), dlv.return.receive (return-to-rack authority TBC), chk.lead, chk.approve,
  // prod.spv, prod.issue.manage, prod.weight.override, prod.cmd, mnt.*, inv.*, fin.*, pos.*.

  M.SCREENS_NEW = ['PRD-HOM-001', 'PRD-TSK-001'];
  function N(k, l, i, s, also) { var n = { k: k, l: l, i: i, s: s }; if (also) n.also = also; return n; }
  function G(k, l, i, sub) { return { k: k, l: l, i: i, sub: sub }; }
  // NV-P01 … NV-P13 in the Section 06 order. Existing route ids are kept; a menu lands on the existing hub.
  M.MENU = [
    N('pdash', L('Dashboard', 'Dashboard'), 'home', 'PRD-HOM-001'),
    N('ptask', L('Tugas Saya', 'My Tasks'), 'clipboard', 'PRD-TSK-001'),
    N('ppick', L('Pickup', 'Pickup'), 'package', 'DRIVER-MOB-001', ['DRIVER-MOB-002', 'DRIVER-MOB-003', 'EVIDENCE-001', 'POD-001', 'TIMELINE-001']),
    N('prcv', L('Receiving & Sorting', 'Receiving & Sorting'), 'inbox', 'HOM-T1-001', ['PROD-RCV-001', 'PROD-RCV-002', 'PROD-DIS-001', 'PROD-WGT-001', 'PROD-SORT-001', 'PROD-SORT-002', 'PROD-BATCH-001', 'PROD-HO-001', 'ARRIVAL-001', 'HANDOVER-001', 'MANIFEST-001']),
    N('pwash', L('Washing & Drying', 'Washing & Drying'), 'droplet', 'HOM-T2-001', ['PROD-WASH-001', 'PROD-WASH-002', 'PROD-DRY-001', 'PROD-DRY-002', 'PROD-MACH-001', 'PROD-HO-002']),
    N('pfin', L('Finishing', 'Finishing'), 'iron', 'PROD-FIN-001', ['PROD-FIN-002', 'HOM-T3-001']),
    N('pqc', L('Quality Control', 'Quality Control'), 'search', 'PROD-QC-001', ['PROD-QC-002', 'PROD-REWASH-001']),
    N('ppack', L('Packing', 'Packing'), 'package', 'PROD-PACK-001', ['PROD-PACK-002']),
    N('pstg', L('Storage & Staging', 'Storage & Staging'), 'layers', 'STG-001'),
    N('pdlv', L('Dispatch & Delivery', 'Dispatch & Delivery'), 'truck', 'PROD-READY-001', ['PROD-HO-003', 'REL-001', 'REL-002', 'DRV-HO-001', 'DLV-POD-001']),
    N('pchk', L('Daily Checklist', 'Daily Checklist'), 'clipboard', 'CHK-001', ['CHK-002']),
    N('piss', L('Report Issue', 'Report Issue'), 'alert', 'PROD-ISSUE-002', ['ISSUE-001', 'DLV-ISSUE-001']),
    N('phis', L('Work History', 'Work History'), 'history', 'PROD-HIS-001'),
    N('pperf', L('My Performance', 'My Performance'), 'star', 'PERF-001')
  ];
  M.nav = function () {
    var m = M.MENU;
    return [m[0], m[1],
      G('g-pflow', L('Alur Produksi', 'Production Workflow'), 'factory', m.slice(2, 10)),
      G('g-psup', L('Dukungan', 'Support'), 'help', m.slice(10))];
  };
  M.mnav = function () { var m = M.MENU; return [m[0], m[1], m[3], m[11], { k: 'menu', l: L('Menu', 'Menu'), i: 'menu' }]; };
  // Section 11: all 14 menus. Storage & Staging (NV-P14, between Packing and Dispatch) is the demo storage engine (jfos-storage.js).
  M.PENDING = [];
  var STG = null;
  M.useStorage = function (S) { STG = S || null; };

  M.ROLE = { exp: 'production', n: L('Production', 'Production'), landing: 'PRD-HOM-001', land: 'LAND-001', group: 'frontline' };
  // Two individual accounts (no shared account, Section 05). Demo password as every demo account.
  M.PEOPLE = [
    { emp: { id: 'EMP-150', n: 'Ni Kadek Santi', short: 'Santi', dept: L('Produksi', 'Production'), status: 'active' },
      user: { id: 'USR-150', u: 'santi', email: 'santi@jfreshlaundry.app', emp: 'EMP-150', status: 'active', roles: [{ k: 'production', def: true }], plants: ['PL-01'], lang: 'id' },
      demo: { u: 'santi', d: L('Production · satu workspace, 14 menu', 'Production · one workspace, 14 menus') } },
    { emp: { id: 'EMP-151', n: 'I Made Yoga', short: 'Yoga', dept: L('Produksi', 'Production'), status: 'active' },
      user: { id: 'USR-151', u: 'yoga', email: 'yoga@jfreshlaundry.app', emp: 'EMP-151', status: 'active', roles: [{ k: 'production', def: true }], plants: ['PL-01'], lang: 'id' },
      demo: { u: 'yoga', d: L('Production · akun individu kedua', 'Production · second individual account') } }
  ];

  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  function me(ctx) { return ctx && (ctx.employee ? ctx.employee.id : ctx.emp || ctx.uid) || null; }
  function cnt(list) { return list.length; }
  function today() { return PR ? PR.TODAY : null; }

  /* ---------- NV-P01 Dashboard: only numbers that have a source today ---------- */
  M.dashboard = function (ctx) {
    if (!PR || !can(ctx, 'prod.ws')) return null;
    PR.sync();
    var st = PR.state(), B = st.batches, R = st.rcv, mine = me(ctx);
    function bs(stages) { return B.filter(function (b) { return stages.indexOf(b.stage) >= 0; }); }
    var lg = LG && LG.state ? LG.state().orders : [];
    var pickups = lg.filter(function (o) { return o.kind === 'pickup' && o.date === today() && ['completed', 'cancelled', 'atplant', 'received'].indexOf(o.st) < 0; });
    var tasks = M.myTasks(ctx);
    var mach = st.mach.filter(function (m) { return ['washer', 'dryer', 'ironer', 'fold', 'iron'].indexOf(m.type) >= 0; });
    var machOk = mach.filter(function (m) { return PR.machAvail(m); });
    var issues = PR.issueList(ctx, { open: true });
    var kpi = {
      available: cnt(tasks.available), active: cnt(tasks.active), done: cnt(tasks.done),
      pickup: cnt(pickups),
      production: cnt(bs(['washing', 'drying', 'finishing'])),
      finQ: cnt(bs(['fin_q'])), qcQ: cnt(bs(['qc_q'])), packQ: cnt(bs(['pack_q'])),
      ready: cnt(bs(['packed', 'rtd', 'ho3l'])),
      machAvail: cnt(machOk), machTotal: cnt(mach),
      issues: cnt(issues)
    };
    var stg = STG && STG.can(ctx, 'stg.view') ? STG.summary(ctx) : null;
    if (stg) { kpi.putaway = stg.waiting; kpi.storedOrders = stg.orders; kpi.storedPkgs = stg.stored; }
    // Attention Center (Section 09): each hold kind kept apart, never merged into one list.
    var att = [];
    R.filter(function (r) { return r.st === 'difference' && r.dis && r.dis.review === 'pending'; }).forEach(function (r) { att.push({ k: 'qty', rec: r.id, s: 'PROD-RCV-002', note: r.dis.gap }); });
    B.filter(function (b) { return b.stage === 'hold'; }).forEach(function (b) { att.push({ k: 'hold', rec: b.id, s: 'PROD-TRACE-001', note: b.hold ? b.hold.reason : null }); });
    st.mach.filter(function (m) { return ['error', 'repair'].indexOf(m.st) >= 0; }).forEach(function (m) { att.push({ k: 'mach', rec: m.id, s: 'PROD-MACH-001', note: m.st }); });
    PR.reworks({ open: true }).filter(function (r) { return r.st === 'claim' || r.st === 'review'; }).forEach(function (r) { att.push({ k: 'damage', rec: r.id, s: 'PROD-REWASH-001', note: r.qty }); });
    issues.filter(function (i) { return i.type === 'missing'; }).forEach(function (i) { att.push({ k: 'missing', rec: i.id, s: 'PROD-ISSUE-002', note: i.note }); });
    B.filter(function (b) { return b.sla && ['handed', 'merged'].indexOf(b.stage) < 0 && PR.slaState(b) === 'late'; }).forEach(function (b) { att.push({ k: 'sla', rec: b.id, s: 'PROD-TRACE-001', note: b.sla }); });
    if (stg) {
      STG.reminders(ctx).filter(function (o) { return o.state === 'overdue' || o.state === 'today'; }).forEach(function (o) { att.push({ k: 'storage', rec: o.ord, s: 'STG-001', note: o.sched }); });
      STG.issues(ctx, { open: true }).forEach(function (i) { att.push({ k: 'stgqc', rec: i.pkg, s: 'STG-001', note: i.note }); });
    }
    return { kpi: kpi, att: att, me: mine,
      // Section 09 KPI cards / attention kinds that have no source yet: shown as "not yet available", never as numbers.
      notYet: (stg ? [] : ['stored', 'putaway', 'storage']).concat(['stockHold', 'recurring']) };
  };

  /* ---------- NV-P02 My Tasks: work queue from the production engine ----------
     Phase 01 has no task model of its own yet (Take / Pause / Collaborative / Return to Queue = Phase 02).
     A "task" here is a unit of work waiting at a stage, with the existing screen that does it. */
  var STAGE_TASK = {
    ready: ['t1', 'PROD-HO-001', L('Kirim ke Washing', 'Send to Washing')], ho12: ['t2', 'PROD-HO-001', L('Terima dari Receiving', 'Accept from Receiving')],
    wash_q: ['t2', 'PROD-WASH-002', L('Mulai cuci', 'Start washing')], dry_q: ['t2', 'PROD-DRY-002', L('Mulai kering', 'Start drying')],
    fin_ready: ['t2', 'PROD-HO-002', L('Kirim ke Finishing', 'Send to Finishing')], ho23: ['t3', 'PROD-HO-002', L('Terima dari Washing', 'Accept from Washing')],
    fin_q: ['t3', 'PROD-FIN-002', L('Mulai finishing', 'Start finishing')], qc_q: ['t3', 'PROD-QC-002', L('Periksa QC', 'QC inspection')],
    pack_q: ['t3', 'PROD-PACK-002', L('Packing', 'Packing')], packed: ['t3', 'PROD-READY-001', L('Tandai siap kirim', 'Mark ready to deliver')],
    rtd: ['t3', 'PROD-HO-003', L('Serahkan ke delivery', 'Hand over to delivery')]
  };
  var RUN_TASK = { washing: ['t2', 'PROD-WASH-002', L('Sedang dicuci', 'Washing')], drying: ['t2', 'PROD-DRY-002', L('Sedang dikeringkan', 'Drying')], finishing: ['t3', 'PROD-FIN-002', L('Sedang finishing', 'Finishing')] };
  var RCV_TASK = { wgt: ['PROD-WGT-001', L('Timbang', 'Weigh')], sort: ['PROD-SORT-002', L('Sorting', 'Sorting')], batch: ['PROD-BATCH-001', L('Buat batch', 'Build batch')] };
  M.STAGE_TASK = STAGE_TASK; M.RUN_TASK = RUN_TASK; M.RCV_TASK = RCV_TASK;
  M.myTasks = function (ctx) {
    var out = { available: [], active: [], hold: [], done: [] };
    if (!PR || !can(ctx, 'prod.ws')) return out;
    PR.sync();
    var st = PR.state(), mine = me(ctx);
    function teamOk(t) { return PR.teamCan(ctx, t); }
    st.rcv.forEach(function (r) {
      if (['waiting', 'receiving', 'verified'].indexOf(r.st) >= 0 && teamOk('t1')) out.available.push({ kind: 'rcv', rec: r.id, s: 'PROD-RCV-002', act: L('Terima cucian', 'Receive laundry'), cl: r.cl, prop: r.prop, pri: r.pri, qty: r.estPcs, kg: r.estKg });
      else if (r.st === 'difference' && r.dis && r.dis.review === 'pending') out.hold.push({ kind: 'rcv', rec: r.id, s: 'PROD-RCV-002', why: L('Selisih quantity menunggu Supervisor', 'Quantity difference waiting for the Supervisor'), cl: r.cl, prop: r.prop });
      else if (r.st === 'received' && RCV_TASK[r.stage] && teamOk('t1')) out.available.push({ kind: 'rcv', rec: r.id, s: RCV_TASK[r.stage][0], act: RCV_TASK[r.stage][1], cl: r.cl, prop: r.prop, pri: r.pri, qty: r.estPcs, kg: r.estKg });
    });
    st.batches.forEach(function (b) {
      var x = STAGE_TASK[b.stage], run = RUN_TASK[b.stage];
      if (x && teamOk(x[0])) out.available.push({ kind: 'batch', rec: b.id, s: x[1], act: x[2], cl: b.cl, prop: b.prop, pri: b.pri, qty: b.pcs, kg: b.kg, sla: b.sla, rw: !!b.parent });
      else if (run && teamOk(run[0])) out.active.push({ kind: 'batch', rec: b.id, s: run[1], act: run[2], cl: b.cl, prop: b.prop, pri: b.pri, qty: b.pcs, kg: b.kg, sla: b.sla, op: b.run ? b.run.op : null, mine: !!(b.run && b.run.op === mine) || b.assignee === mine });
      else if (b.stage === 'hold') out.hold.push({ kind: 'batch', rec: b.id, s: 'PROD-TRACE-001', why: b.hold ? L(String(b.hold.reason || ''), String(b.hold.reason || '')) : L('Ditahan Supervisor', 'On hold by the Supervisor'), cl: b.cl, prop: b.prop });
    });
    ['t1', 't2', 't3'].forEach(function (t) { PR.teamHistory(t).forEach(function (h) { if (h.by === mine && !out.done.some(function (d) { return d.at === h.at && d.k === h.k && d.rec === (h.batch || h.rcv); })) out.done.push({ k: h.k, rec: h.batch || h.rcv, at: h.at }); }); });
    out.done.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    out.available.sort(function (a, b) { return (PR.priRank(b.pri) - PR.priRank(a.pri)) || String(a.sla || '9').localeCompare(String(b.sla || '9')); });
    return out;
  };

  /* ---------- Screens & install ---------- */
  function sc(id, n, a, p, nv, icon, pur, emp) {
    return { id: id, n: n, a: a, p: p, np: 'JF-NP-PROD-001', nv: nv, icon: icon, pur: pur, dom: 'prd', lvl: 2, p8: true, nb: [], bf: [], aud: [],
      emp: emp || L('Belum ada data.', 'No data yet.'), err: L('Data produksi belum berhasil dimuat. Coba lagi.', 'Production data could not be loaded. Try again.'), warn: L('Ada pekerjaan yang perlu perhatian.', 'Some work needs attention.'), ok: L('Tersimpan.', 'Saved.') };
  }
  M.SCREENS = [
    sc('PRD-HOM-001', L('Dashboard Production', 'Production Dashboard'), 'T01', 'prod.ws', 'NV-P01', 'home', L('Ringkasan pekerjaan dan kondisi produksi: antrean tiap tahap, mesin, masalah, perhatian.', 'Work and production summary: queues per stage, machines, issues, attention.')),
    sc('PRD-TSK-001', L('Tugas Saya', 'My Tasks'), 'T05', 'prod.ws', 'NV-P02', 'clipboard', L('Pekerjaan yang menunggu, sedang berjalan, ditahan dan yang sudah saya selesaikan hari ini.', 'Work waiting, running, on hold and what I finished today.'), L('Tidak ada pekerjaan di antrean.', 'No work in the queue.'))
  ];
  M.screen = function (id) { return M.SCREENS.filter(function (s) { return s.id === id; })[0]; };
  function roleDef() {
    return { n: M.ROLE.n, person: M.PEOPLE[0].emp.n, title: L('Production · Main Plant Ubud', 'Production · Main Plant Ubud'), group: 'frontline', device: 'ipad', site: 'Main Plant — Ubud',
      q: L('Pekerjaan apa yang bisa saya kerjakan sekarang, di tahap mana pun?', 'What work can I do now, at any stage?'), feel: L('Satu workspace, semua tahap, akun sendiri.', 'One workspace, every stage, my own account.'),
      nav: M.nav(), mnav: M.mnav(), extra: [], hide: [L('HPP, margin, keuangan, data HR', 'COGS, margin, finance, HR data')], levels: [1, 2, 3], perms: M.ROLE_PERMS.production.slice() };
  }
  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  M.install = function (C, X, PR2, LG2) {
    if (!C || C.__prodws) return; C.__prodws = true;
    C0 = C; X0 = X || null; PR = PR2 || null; LG = LG2 || null; M.PR = PR; M.LG = LG;
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    if (!C.ROLES.production) C.ROLES.production = roleDef();
    if (C.ROLE_ORDER && C.ROLE_ORDER.indexOf('production') < 0) C.ROLE_ORDER.splice(Math.max(0, C.ROLE_ORDER.indexOf('operator') + 1), 0, 'production');
    if (X) {
      if (!X.__prodwsR && X.resolve) {
        // JFSYS._reset restores role perms to its baseline: re-apply the production perms before each session is built.
        X.__prodwsR = true; var oRes = X.resolve;
        X.resolve = function () { if (C.ROLES.production) addP(C.ROLES.production.perms, M.ROLE_PERMS.production); if (X.ROLES.production) addP(X.ROLES.production.perms, M.ROLE_PERMS.production); return oRes.apply(X, arguments); };
      }
      if (!X.ROLES.production) X.ROLES.production = Object.assign({ perms: M.ROLE_PERMS.production.slice() }, M.ROLE);
      M.PEOPLE.forEach(function (pp) {
        if (!X.employee(pp.emp.id)) X.EMPLOYEES.push(JSON.parse(JSON.stringify(pp.emp)));
        if (!X.USERS.some(function (u) { return u.u === pp.user.u; })) X.USERS.push(JSON.parse(JSON.stringify(pp.user)));
        if (!X.DEMO.some(function (d) { return d.u === pp.demo.u; })) { var at = X.DEMO.map(function (d) { return d.u; }).indexOf('luh'); X.DEMO.splice(at >= 0 ? at + 1 : X.DEMO.length, 0, JSON.parse(JSON.stringify(pp.demo))); }
      });
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_PRODWS = M.SCREENS;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFPRODWS = M;
})(typeof window !== 'undefined' ? window : this);
