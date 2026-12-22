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
    'prod.ws': L('Ruang Kerja Produksi: satu ruang kerja untuk semua tahap produksi sesuai izin', 'Production Workspace: one workspace for every production stage the role is allowed')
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

  // JF-FIX-ARCH-007: the 14 menu labels come from the shared dictionary (jfos-i18n.js, NP GLS §10).
  var I18N = root.JFI18N || (typeof require === 'function' ? require('./jfos-i18n.js') : null);
  function D(k) { return I18N.pair(k); }
  M.SCREENS_NEW = ['PRD-HOM-001', 'PRD-TSK-001'];
  function N(k, l, i, s, also) { var n = { k: k, l: l, i: i, s: s }; if (also) n.also = also; return n; }
  function G(k, l, i, sub) { return { k: k, l: l, i: i, sub: sub }; }
  // NV-P01 … NV-P13 in the Section 06 order. Existing route ids are kept; a menu lands on the existing hub.
  M.MENU = [
    N('pdash', D('prod.menu.pdash'), 'home', 'PRD-HOM-001'),
    N('ptask', D('prod.menu.ptask'), 'clipboard', 'PRD-TSK-001'),
    N('ppick', D('prod.menu.ppick'), 'package', 'DRIVER-MOB-001', ['DRIVER-MOB-002', 'DRIVER-MOB-003', 'EVIDENCE-001', 'POD-001', 'TIMELINE-001']),
    N('prcv', D('prod.menu.prcv'), 'inbox', 'HOM-T1-001', ['PROD-RCV-001', 'PROD-RCV-002', 'PROD-DIS-001', 'PROD-WGT-001', 'PROD-SORT-001', 'PROD-SORT-002', 'PROD-BATCH-001', 'PROD-HO-001', 'ARRIVAL-001', 'HANDOVER-001', 'MANIFEST-001']),
    N('pwash', D('prod.menu.pwash'), 'droplet', 'HOM-T2-001', ['PROD-WASH-001', 'PROD-WASH-002', 'PROD-DRY-001', 'PROD-DRY-002', 'PROD-MACH-001', 'PROD-HO-002']),
    N('pfin', D('prod.menu.pfin'), 'iron', 'PROD-FIN-001', ['PROD-FIN-002', 'HOM-T3-001']),
    N('pqc', D('prod.menu.pqc'), 'search', 'PROD-QC-001', ['PROD-QC-002', 'PROD-REWASH-001']),
    N('ppack', D('prod.menu.ppack'), 'package', 'PROD-PACK-001', ['PROD-PACK-002']),
    N('pstg', D('prod.menu.pstg'), 'layers', 'STG-001'),
    N('pdlv', D('prod.menu.pdlv'), 'truck', 'PROD-READY-001', ['PROD-HO-003', 'REL-001', 'REL-002', 'DRV-HO-001', 'DLV-POD-001']),
    N('pchk', D('prod.menu.pchk'), 'clipboard', 'CHK-001', ['CHK-002']),
    N('piss', D('prod.menu.piss'), 'alert', 'PROD-ISSUE-002', ['ISSUE-001', 'DLV-ISSUE-001']),
    N('phis', D('prod.menu.phis'), 'history', 'PROD-HIS-001'),
    N('pperf', D('prod.menu.pperf'), 'star', 'PERF-001')
  ];
  M.nav = function () {
    var m = M.MENU;
    return [m[0], m[1],
      G('g-pflow', D('prod.group.flow'), 'factory', m.slice(2, 10)),
      G('g-psup', D('prod.group.support'), 'help', m.slice(10))];
  };
  M.mnav = function () { var m = M.MENU; return [m[0], m[1], m[3], m[11], { k: 'menu', l: L('Menu', 'Menu'), i: 'menu' }]; };
  // Section 11: all 14 menus. Storage & Staging (NV-P14, between Packing and Dispatch) is the demo storage engine (jfos-storage.js).
  M.PENDING = [];
  var STG = null;
  M.useStorage = function (S) { STG = S || null; };

  M.ROLE = { exp: 'production', n: L('Produksi', 'Production'), landing: 'PRD-HOM-001', land: 'LAND-001', group: 'frontline' };
  // Two individual accounts (no shared account, Section 05). Demo password as every demo account.
  M.PEOPLE = [
    { emp: { id: 'EMP-150', n: 'Ni Kadek Santi', short: 'Santi', dept: L('Produksi', 'Production'), status: 'active' },
      user: { id: 'USR-150', u: 'santi', email: 'santi@jfreshlaundry.app', emp: 'EMP-150', status: 'active', roles: [{ k: 'production', def: true }], plants: ['PL-01'], lang: 'id' },
      demo: { u: 'santi', d: L('Produksi · satu ruang kerja, 14 menu', 'Production · one workspace, 14 menus') } },
    { emp: { id: 'EMP-151', n: 'I Made Yoga', short: 'Yoga', dept: L('Produksi', 'Production'), status: 'active' },
      user: { id: 'USR-151', u: 'yoga', email: 'yoga@jfreshlaundry.app', emp: 'EMP-151', status: 'active', roles: [{ k: 'production', def: true }], plants: ['PL-01'], lang: 'id' },
      demo: { u: 'yoga', d: L('Produksi · akun individu kedua', 'Production · second individual account') } }
  ];
  /* JF-FIX-PROD-006 Demo Production Account Register (Section 04). Source: Google Sheet "Modul", sheet
     "Portal Production", header E1:M1, read 2026-12-11. Isolated demo accounts on Beta only: no Live
     account, no real credential, nothing written to HG Core. Employee and user IDs are new (EMP-170..178,
     USR-170..178): none of these names existed in the demo before (audit in the PR report).
     Usernames are the proposed configuration from the NP. Plant PL-01 = the convention of santi / yoga.
     Brand and outlet come from the demo placement of JFORG (J Fresh Laundry — 1, flagged as example). */
  // Shift of the demo day (Aji 2026-12-11: 3 pagi, 1 middle, 2 libur, the rest siang; who is on which shift chosen
  // freely for the demo). Shift hours live in JFLOG.SHIFTS. A real roster rotates and comes from HG later.
  M.REGISTER = [
    ['EMP-170', 'USR-170', 'Ni Wayan Balik', 'Balik', 'wayan.balik', 'pagi'],
    ['EMP-171', 'USR-171', 'Kadek Suriani', 'Suriani', 'kadek.suriani', 'pagi'],
    ['EMP-172', 'USR-172', 'A.A Istri Mayuniari', 'Mayuniari', 'istri.mayuniari', 'pagi'],
    ['EMP-173', 'USR-173', 'I Putu Andika Yasa', 'Andika', 'andika.yasa', 'middle'],
    ['EMP-174', 'USR-174', 'I Ketut Ganti', 'Ganti', 'ketut.ganti', 'siang'],
    ['EMP-175', 'USR-175', 'Desak Putu Eka Sriani', 'Eka', 'eka.sriani', 'siang'],
    ['EMP-176', 'USR-176', 'Ni Nyoman Lestari', 'Lestari', 'nyoman.lestari', 'siang'],
    ['EMP-177', 'USR-177', 'Putu Adri S. Putra', 'Adri', 'adri.putra', 'libur'],
    ['EMP-178', 'USR-178', 'Putu Astri', 'Astri', 'putu.astri', 'libur']
  ];
  M.SHIFT_OF = {}; M.REGISTER.forEach(function (r) { M.SHIFT_OF[r[0]] = r[5]; });
  M.REGISTER.forEach(function (r) {
    M.PEOPLE.push({ emp: { id: r[0], n: r[2], short: r[3], dept: L('Produksi', 'Production'), status: 'active' },
      user: { id: r[1], u: r[4], email: r[4] + '@demo.jfreshlaundry.app', emp: r[0], status: 'active', roles: [{ k: 'production', def: true }], plants: ['PL-01'], lang: 'id' },
      demo: { u: r[4], d: L('Produksi · ' + r[2], 'Production · ' + r[2]), sheet: true } });
  });
  M.SHEET_USERS = M.REGISTER.map(function (r) { return r[4]; });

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
    var tasks = M.myTasksAll(ctx);   // NP-NAV-STORAGE-001: same list as My Tasks (eight workflows)
    var mach = st.mach.filter(function (m) { return !m.retired && ['washer', 'dryer', 'ironer', 'fold', 'iron'].indexOf(m.type) >= 0; });
    var machOk = mach.filter(function (m) { return PR.machAvail(m); });
    var issues = PR.issueList(ctx, { open: true });
    var kpi = {
      available: cnt(tasks.available), active: cnt(tasks.active), done: cnt(tasks.done),
      pickup: cnt(pickups),
      production: cnt(bs(['washing', 'drying', 'finishing'])),
      finQ: cnt(bs(['fin_q'])), qcQ: cnt(bs(['qc_q'])), packQ: cnt(bs(['pack_q'])),
      ready: cnt(bs(['rtd', 'ho3l'])),
      machAvail: cnt(machOk), machTotal: cnt(mach),
      issues: cnt(issues)
    };
    var stg = STG && STG.can(ctx, 'stg.view') ? STG.summary(ctx) : null;
    if (stg) { kpi.putaway = stg.waiting; kpi.storedOrders = stg.orders; kpi.storedPkgs = stg.stored; }
    // Attention Center (Section 09): each hold kind kept apart, never merged into one list.
    var att = [];
    R.filter(function (r) { return r.st === 'difference' && r.dis && r.dis.review === 'pending'; }).forEach(function (r) { att.push({ k: 'qty', rec: r.id, s: 'PROD-RCV-002', note: r.dis.gap }); });
    B.filter(function (b) { return b.stage === 'hold'; }).forEach(function (b) { att.push({ k: 'hold', rec: b.id, s: 'PROD-TRACE-001', note: b.hold ? b.hold.reason : null }); });
    st.mach.filter(function (m) { return !m.retired && (['error', 'repair'].indexOf(m.st) >= 0 || (PR.fnDown && PR.fnDown(m))); }).forEach(function (m) { att.push({ k: 'mach', rec: m.id, s: 'PROD-MACH-001', note: ['error', 'repair'].indexOf(m.st) >= 0 ? m.st : 'fungsi rusak' }); });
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
    ready: ['t1', 'PROD-HO-001', L('Kirim ke Pencucian', 'Send to Washing')], ho12: ['t2', 'PROD-HO-001', L('Terima dari Penerimaan', 'Accept from Receiving')],
    wash_q: ['t2', 'PROD-WASH-002', L('Mulai cuci', 'Start washing')], dry_q: ['t2', 'PROD-DRY-002', L('Mulai kering', 'Start drying')],
    fin_ready: ['t2', 'PROD-HO-002', L('Kirim ke Penyelesaian', 'Send to Finishing')], ho23: ['t3', 'PROD-HO-002', L('Terima dari Pencucian', 'Accept from Washing')],
    fin_q: ['t3', 'PROD-FIN-002', L('Mulai penyelesaian', 'Start finishing')], qc_q: ['t3', 'PROD-QC-002', L('Periksa QC', 'QC inspection')],
    pack_q: ['t3', 'PROD-PACK-002', L('Pengemasan', 'Packing')], packed: ['t3', 'PROD-READY-001', L('Tandai siap kirim', 'Mark ready to deliver')],
    rtd: ['t3', 'PROD-HO-003', L('Serahkan ke pengiriman', 'Hand over to delivery')]
  };
  var RUN_TASK = { washing: ['t2', 'PROD-WASH-002', L('Sedang dicuci', 'Washing')], drying: ['t2', 'PROD-DRY-002', L('Sedang dikeringkan', 'Drying')], finishing: ['t3', 'PROD-FIN-002', L('Sedang diselesaikan', 'Finishing')] };
  var RCV_TASK = { wgt: ['PROD-WGT-001', L('Timbang', 'Weigh')], sort: ['PROD-SORT-002', L('Pemilahan', 'Sorting')], batch: ['PROD-BATCH-001', L('Buat batch', 'Build batch')] };
  M.STAGE_TASK = STAGE_TASK; M.RUN_TASK = RUN_TASK; M.RCV_TASK = RCV_TASK;
  M.myTasks = function (ctx) {
    var out = { available: [], active: [], hold: [], done: [] };
    if (!PR || !can(ctx, 'prod.ws')) return out;
    PR.sync();
    var st = PR.state(), mine = me(ctx);
    function teamOk(t) { return PR.teamCan(ctx, t); }
    var RUN_STEP = { washing: 'wash', drying: 'dry', finishing: 'fin' };
    function joined(rec, stage) { if (!TK || !RUN_STEP[stage]) return false; var t = TK.current(RUN_STEP[stage], rec); return !!(t && t.st === 'active' && t.parts.some(function (p) { return p.emp === mine && (p.st === 'active' || p.st === 'paused'); })); }
    st.rcv.forEach(function (r) {
      if (['waiting', 'receiving', 'verified'].indexOf(r.st) >= 0 && teamOk('t1')) out.available.push({ kind: 'rcv', rec: r.id, s: 'PROD-RCV-002', act: L('Terima cucian', 'Receive laundry'), cl: r.cl, prop: r.prop, pri: r.pri, qty: r.estPcs, kg: r.estKg });
      else if (r.st === 'difference' && r.dis && r.dis.review === 'pending') out.hold.push({ kind: 'rcv', rec: r.id, s: 'PROD-RCV-002', why: L('Selisih jumlah menunggu Supervisor', 'Quantity difference waiting for the Supervisor'), cl: r.cl, prop: r.prop });
      else if (r.st === 'received' && RCV_TASK[r.stage] && teamOk('t1')) out.available.push({ kind: 'rcv', rec: r.id, s: RCV_TASK[r.stage][0], act: RCV_TASK[r.stage][1], cl: r.cl, prop: r.prop, pri: r.pri, qty: r.estPcs, kg: r.estKg });
    });
    st.batches.forEach(function (b) {
      var x = STAGE_TASK[b.stage], run = RUN_TASK[b.stage];
      if (x && teamOk(x[0])) out.available.push({ kind: 'batch', rec: b.id, s: x[1], act: x[2], cl: b.cl, prop: b.prop, pri: b.pri, qty: b.pcs, kg: b.kg, sla: b.sla, rw: !!b.parent });
      else if (run && teamOk(run[0])) out.active.push({ kind: 'batch', rec: b.id, s: run[1], act: run[2], cl: b.cl, prop: b.prop, pri: b.pri, qty: b.pcs, kg: b.kg, sla: b.sla, op: b.run ? b.run.op : null, mine: !!(b.run && b.run.op === mine) || b.assignee === mine || joined(b.id, b.stage) });
      else if (b.stage === 'hold') out.hold.push({ kind: 'batch', rec: b.id, s: 'PROD-TRACE-001', why: b.hold ? L(String(b.hold.reason || ''), String(b.hold.reason || '')) : L('Ditahan Supervisor', 'On hold by the Supervisor'), cl: b.cl, prop: b.prop });
    });
    ['t1', 't2', 't3'].forEach(function (t) { PR.teamHistory(t).forEach(function (h) { if (h.by === mine && !out.done.some(function (d) { return d.at === h.at && d.k === h.k && d.rec === (h.batch || h.rcv); })) out.done.push({ k: h.k, rec: h.batch || h.rcv, at: h.at }); }); });
    out.done.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    out.available.sort(function (a, b) { return (PR.priRank(b.pri) - PR.priRank(a.pri)) || String(a.sla || '9').localeCompare(String(b.sla || '9')); });
    return out;
  };

  /* ==========================================================================
     NP-JFRESH-PROD-NAV-STORAGE-001 v1.0 · Direct Task Navigation (Beta demo)
     A task row opens the selected work itself, never a generic workflow dashboard (D-01, AC-01/02).
     Root cause (Phase A): PRD-TSK-001 sent every row to the old Phase 8 stage screens (PROD-*-002) instead of
     the workspaces with a Focus Mode (Receiving HOM-T1-001, Washing HOM-T2-001, Pickup DRIVER-MOB-001), the
     queue had no Pickup / Storage / Dispatch rows at all, and STG-001, PROD-HO-00x and PROD-READY-001 ignored
     the record in the route, so a link with an order opened the default tab (Ringkasan) without context.
     Only references travel in the route (screen + record id + action); the screen reads the record again from
     its engine and the router authorizes it (permission + plant/client scope) before anything renders.
     No new task engine: rows are the existing engine states (JFPROD stages, JFLOG orders, JFSTG packages).
     ========================================================================== */
  // Workflow of a production stage (the eight Production workflows, Section 10).
  var WF_OF = { ready: 'rcv', ho12: 'wash', wash_q: 'wash', washing: 'wash', dry_q: 'wash', drying: 'wash', fin_ready: 'wash', ho23: 'fin', fin_q: 'fin', finishing: 'fin', qc_q: 'qc', pack_q: 'pack', packed: 'dlv', rtd: 'dlv' };
  M.WF = [
    ['pickup', L('Penjemputan', 'Pickup'), 'package'], ['rcv', L('Penerimaan & Pemilahan', 'Receiving & Sorting'), 'inbox'],
    ['wash', L('Pencucian & Pengeringan', 'Washing & Drying'), 'droplet'], ['fin', L('Penyelesaian', 'Finishing'), 'iron'],
    ['qc', L('Pemeriksaan Kualitas', 'Quality Control'), 'search'], ['pack', L('Pengemasan', 'Packing'), 'package'],
    ['stg', L('Penyimpanan & Persiapan', 'Storage & Staging'), 'layers'], ['dlv', L('Penyerahan & Pengiriman', 'Dispatch & Delivery'), 'truck']
  ];
  // Destination per stage: the workspace that already runs this action (Focus Mode where it exists, else the
  // existing contextual detail screen of the same record). Never the workflow landing page.
  var DEST_STAGE = {
    ready: ['HOM-T1-001'], ho12: ['HOM-T2-001', { view: 'batch' }], wash_q: ['HOM-T2-001', { view: 'batch' }], washing: ['HOM-T2-001', { view: 'batch' }],
    dry_q: ['HOM-T2-001', { view: 'batch' }], drying: ['HOM-T2-001', { view: 'batch' }], fin_ready: ['HOM-T2-001', { view: 'batch' }],
    ho23: ['PROD-HO-002'], fin_q: ['PROD-FIN-002'], finishing: ['PROD-FIN-002'], qc_q: ['PROD-QC-002'], pack_q: ['PROD-PACK-002'],
    packed: ['PROD-READY-001'], rtd: ['PROD-HO-003']
  };
  // Completed step → read-only detail of the same record (Completed Task, Section 08).
  var DONE_DEST = { 'wash.end': 'PROD-WASH-002', 'dry.end': 'PROD-DRY-002', 'ho.t2t3.sent': 'PROD-HO-002', 'ho.t2t3': 'PROD-HO-002', 'fin.end': 'PROD-FIN-002', qc: 'PROD-QC-002', 'qc.fail': 'PROD-QC-002', packed: 'PROD-PACK-002', rtd: 'PROD-PACK-002', 'ho.t3log.sent': 'PROD-HO-003', 'ho.t1t2': 'PROD-HO-001' };
  function dest(s, q) { return { s: s, q: q || null }; }
  M.destOf = function (x) {
    if (x.kind === 'rcv') return dest('HOM-T1-001');
    if (x.kind === 'batch') {
      var b = PR ? PR.batch(x.rec) : null, stg = b ? (b.stage === 'hold' && b.hold && b.hold.prev ? b.hold.prev : b.stage) : null, d = DEST_STAGE[stg];
      return d ? dest(d[0], d[1]) : dest('PROD-HIS-001');
    }
    if (x.kind === 'pickup') return dest('DRIVER-MOB-001');
    if (x.kind === 'stg') return dest('STG-001', { act: x.sact });
    if (x.kind === 'dlv') return dest('PROD-READY-001');
    return null;
  };
  M.doneDest = function (x) {
    if (/^RCV-/.test(x.rec || '')) return dest('PROD-RCV-002');
    return dest(DONE_DEST[x.k] || 'PROD-HIS-001');
  };
  function wfOfRow(x) {
    if (x.kind === 'rcv') return 'rcv';
    if (x.kind === 'batch') { var b = PR ? PR.batch(x.rec) : null, s = b ? (b.stage === 'hold' && b.hold && b.hold.prev ? b.hold.prev : b.stage) : null; return WF_OF[s] || 'wash'; }
    return x.kind === 'pickup' ? 'pickup' : x.kind === 'stg' ? 'stg' : 'dlv';
  }
  // Signature of the state a row was built from: a changed signature means the task moved on (Section 11).
  M.taskSig = function (kind, rec, sact, ctx) {
    if (kind === 'rcv') { var r = PR && PR.rcv(rec); return r ? [r.st, r.stage || '', r.dis ? r.dis.review : ''].join('/') : null; }
    if (kind === 'batch') { var b = PR && PR.batch(rec); return b ? b.stage : null; }
    if (kind === 'pickup' || kind === 'dlv') { var o = LG && LG.order(rec); return o ? [o.st, o.trip ? 'trip' : ''].join('/') : null; }
    if (kind === 'stg' && STG) {
      var w = STG.waiting(ctx).filter(function (p) { return p.ord === rec; }).length, all = STG.pkgs(ctx, { ord: rec });
      if (!w && !all.length) return null;
      return sact + ':' + w + ':' + all.map(function (p) { return p.st; }).sort().join(',');
    }
    return null;
  };
  /* My Tasks across the eight workflows. The production rows are exactly M.myTasks (unchanged); Pickup, Storage
     and Dispatch & Delivery rows come from their own engines, only for an account that may run them. */
  M.myTasksAll = function (ctx) {
    var out = M.myTasks(ctx), mine = me(ctx);
    if (!can(ctx, 'prod.ws')) return out;
    // Pickup (JFLOG): open pickups the employee may take today, and the employee's own running pickups.
    if (LG && LG.canClaim && LG.canClaim(ctx)) {
      LG.claimable(ctx, 'pickup').forEach(function (o) { out.available.push({ kind: 'pickup', rec: o.id, act: L('Ambil tugas penjemputan', 'Take pickup task'), cl: o.cl, clN: LG.clientName(o.cl), prop: o.prop, pri: o.pri, win: o.win, date: o.date }); });
      LG.claimable(ctx, 'delivery').forEach(function (o) { out.available.push({ kind: 'dlv', rec: o.id, act: L('Ambil tugas pengiriman', 'Take delivery task'), cl: o.cl, clN: LG.clientName(o.cl), prop: o.prop, pri: o.pri, win: o.win, date: o.date }); });
      var tr = LG.driverTrip ? LG.driverTrip(mine) : null;
      if (tr && tr.date === LG.TODAY) LG.tripOrders(tr).forEach(function (o) {
        var mf = o.kind === 'pickup' && LG.mfOf ? LG.mfOf(o.id) : null;
        if (['cancelled', 'atplant', 'received'].indexOf(o.st) >= 0 || (mf && ['handed', 'received'].indexOf(mf.st) >= 0) || (o.kind === 'delivery' && o.st === 'completed')) return;
        out.active.push({ kind: o.kind === 'pickup' ? 'pickup' : 'dlv', rec: o.id, act: o.kind === 'pickup' ? L('Penjemputan berjalan', 'Pickup in progress') : L('Pengiriman berjalan', 'Delivery in progress'), cl: o.cl, clN: LG.clientName(o.cl), prop: o.prop, pri: o.pri, win: o.win, date: o.date, mine: true });
      });
    }
    // Storage & Staging (JFSTG): orders waiting for put away, and stored orders whose existing reminder is due.
    if (STG && STG.can(ctx, 'stg.move')) {
      var g = {};
      STG.waiting(ctx).forEach(function (p) { var o = g[p.ord] || (g[p.ord] = { kind: 'stg', sact: 'put', rec: p.ord, act: L('Simpan ke Rak', 'Put Away'), cl: p.cl, clN: p.clN, propN: p.propN, pkgs: 0, qty: 0 }); o.pkgs += 1; o.qty += p.qty; });
      Object.keys(g).forEach(function (k) { out.available.push(g[k]); });
      STG.reminders(ctx).filter(function (o) { return o.state === 'overdue' || o.state === 'today'; }).forEach(function (o) {
        out.available.push({ kind: 'stg', sact: 'ret', rec: o.ord, act: L('Ambil dari Rak', 'Retrieve from Rack'), cl: o.cl, clN: o.clN, propN: o.propN, pkgs: o.stored, qty: o.qty, rack: o.rack, sched: o.sched, due: o.state });
      });
    }
    ['available', 'active', 'hold'].forEach(function (k) {
      out[k].forEach(function (x) { x.wf = wfOfRow(x); x.go = M.destOf(x); x.sig = M.taskSig(x.kind, x.rec, x.sact, ctx); });
    });
    out.done.forEach(function (x) { x.wf = /^RCV-/.test(x.rec || '') ? 'rcv' : (WF_OF[(PR && PR.batch(x.rec) || {}).stage] || 'wash'); x.go = M.doneDest(x); });
    return out;
  };

  /* ==========================================================================
     JF-IMP-PROD-DASH-002 Phase A (NP Production Dashboard v2.4 + v2.5, demo, Beta only)
     Seven dashboard sections. Everything below only READS the engines (no sync, no save):
     the performance period filter can never change live operational data (DASH-AC-09/10/32).
     Numbers without an approved formula or without a data source are returned as null,
     and the screen shows them as N/A (DASH-AC-16). Open decisions: D-1..D-15 in
     evidence/JF-IMP-PROD-DASH-002/Decision_Register_D1-D12_Rekonsiliasi.md.
     ========================================================================== */
  var DL = null;
  M.useDelivery = function (D2) { DL = D2 || null; };
  // JF-IMP-ATT-001: Global Attendance (JFATT) is the only source of attendance hours and working sessions.
  var ATT = null;
  M.useAttendance = function (A2) { ATT = A2 || null; };
  // JF-FIX-PROD-003: verified participation records (JFTASK) for collaborative tasks and productive hours.
  var TK = null;
  M.useTasks = function (T2) { TK = T2 || null; };

  function plantOk(ctx, plant) {
    if (!ctx) return false;
    var all = X0 && X0.ALL;
    if (ctx.plant === all || ctx.allPlants) return true;
    return !plant || (ctx.plants || []).indexOf(plant) >= 0;
  }
  function clPlant(cl) { return X0 && X0.CLIENT_PLANT ? X0.CLIENT_PLANT[cl] || null : null; }
  function prPlant() { return PR && PR.D ? PR.D.plant : null; }
  function liveDay() { return PR ? PR.isoT(PR.now()).slice(0, 10) : null; }
  function stamp(at) { return at ? String(at).replace('T', ' ').slice(0, 16) : null; }

  /* ---------- Section 2 · Logistics Overview (v2.4 §04): Pickup and Dispatch & Delivery kept apart ---------- */
  M.LOGI = {
    pickPending: ['requested', 'scheduled', 'assigned', 'ready'], pickProgress: ['ontheway', 'arrived', 'inprogress'],
    dlvReady: ['waiting', 'assigned', 'ready'], dlvProgress: ['ontheway', 'near', 'arrived', 'handover']
  };
  M.logistics = function (ctx) {
    if (!can(ctx, 'prod.ws')) return null;
    var day = liveDay(), out = { day: day, pickPending: 0, pickProgress: 0, dlvReady: null, dlvProgress: null };
    (LG && LG.state ? LG.state().orders : []).forEach(function (o) {
      if (o.kind !== 'pickup' || o.date !== day || !plantOk(ctx, clPlant(o.cl))) return;
      if (M.LOGI.pickPending.indexOf(o.st) >= 0) out.pickPending++;
      else if (M.LOGI.pickProgress.indexOf(o.st) >= 0) out.pickProgress++;
    });
    if (DL && DL.state) {
      out.dlvReady = 0; out.dlvProgress = 0;
      (DL.state().dlv || []).forEach(function (d) {
        if (d.date !== day || !plantOk(ctx, clPlant(d.cl))) return;
        if (M.LOGI.dlvReady.indexOf(d.st) >= 0) out.dlvReady++;
        else if (M.LOGI.dlvProgress.indexOf(d.st) >= 0) out.dlvProgress++;
      });
    }
    return out;
  };

  /* ---------- Section 3 · Production Overview (v2.4 §05): one count per workflow, each with its own unit ---------- */
  M.PROD_OV = [
    { k: 'rcv', n: L('Penerimaan & Pemilahan', 'Receiving & Sorting'), unit: L('penerimaan', 'receipts'), go: 'HOM-T1-001' },
    { k: 'wash', n: L('Pencucian & Pengeringan', 'Washing & Drying'), unit: L('batch', 'batches'), go: 'HOM-T2-001', stages: ['ho12', 'wash_q', 'washing', 'dry_q', 'drying', 'fin_ready'] },
    { k: 'fin', n: L('Penyelesaian', 'Finishing'), unit: L('batch', 'batches'), go: 'PROD-FIN-001', stages: ['ho23', 'fin_q', 'finishing'] },
    { k: 'qc', n: L('Pemeriksaan Kualitas', 'Quality Control'), unit: L('batch', 'batches'), go: 'PROD-QC-001', stages: ['qc_q'] },
    { k: 'pack', n: L('Pengemasan', 'Packing'), unit: L('batch', 'batches'), go: 'PROD-PACK-001', stages: ['pack_q'] },
    { k: 'stg', n: L('Penyimpanan & Persiapan', 'Storage & Staging'), unit: L('paket', 'packages'), go: 'STG-001' }
  ];
  M.productionOverview = function (ctx) {
    if (!PR || !can(ctx, 'prod.ws')) return null;
    var st = PR.state(), inPlant = plantOk(ctx, prPlant());
    return M.PROD_OV.map(function (w) {
      var v = 0;
      if (!inPlant) v = 0;
      else if (w.k === 'rcv') v = st.rcv.filter(function (r) { return ['waiting', 'receiving', 'verified'].indexOf(r.st) >= 0 || (r.st === 'received' && RCV_TASK[r.stage]); }).length;
      else if (w.stages) v = st.batches.filter(function (b) { return w.stages.indexOf(b.stage) >= 0; }).length;
      if (w.k === 'stg') { v = STG && STG.can(ctx, 'stg.view') ? STG.summary(ctx).waiting + STG.summary(ctx).stored : null; }
      return { k: w.k, n: w.n, unit: w.unit, go: w.go, v: v, sub: w.k === 'stg' && v != null ? L('menunggu put away + di rak', 'waiting put away + on racks') : null };
    });
  };

  /* ---------- Section 4 · Machine Availability by function (v2.4 §06, JF-FIX-PROD-004) ----------
     Source: the active Machine Master (retired Phase 8 demo machines are left out). Functions come from each
     machine's functions[] (actual list: Washing, Spinning, Drying, Ironing). One physical machine is counted once
     as an asset however many functions it has: 18 machines, 28 registered functions.
     Status per function comes only from recorded operational state, never from "it is registered":
       In Use       the physical machine runs a batch, so every function of it is in use (one allocation slot;
                    simultaneous Washing + Spinning is not confirmed, so it is never offered)
       Available    machine released (normal/idle), no batch, no function recorded broken
       Unavailable  not verified yet, breakdown/repair/error, maintenance, offline, this function broken, or
                    another function of the same machine broken (safety not confirmed, BR-59)
     Locked and Pending Release are not defined yet (rest of D-14): shown as N/A. */
  M.MACH_FN = [
    { k: 'washing', n: L('Pencucian', 'Washing'), types: ['washer'], icon: 'washer' },
    { k: 'spinning', n: L('Spinning', 'Spinning'), types: [], icon: 'refresh' },
    { k: 'drying', n: L('Pengeringan', 'Drying'), types: ['dryer'], icon: 'wind' },
    { k: 'ironing', n: L('Ironing', 'Ironing'), types: ['iron'], icon: 'iron' }
  ];
  M.MACH_UNAVAIL = { breakdown: ['error', 'repair'], maintenance: ['maintenance'], offline: ['offline'], unverified: ['unverified'] };
  function fnsOf(m) { return Array.isArray(m.functions) && m.functions.length ? m.functions : M.MACH_FN.filter(function (f) { return f.types.indexOf(m.type) >= 0; }).map(function (f) { return f.k; }); }
  M.fnsOf = fnsOf;
  M.machineAvailability = function (ctx) {
    if (!PR || !can(ctx, 'prod.ws')) return null;
    var mach = (plantOk(ctx, prPlant()) ? PR.state().mach : []).filter(function (m) { return !m.retired; });
    var groups = M.MACH_FN.map(function (f) {
      var ms = mach.filter(function (m) { return fnsOf(m).indexOf(f.k) >= 0; });
      var g = { k: f.k, n: f.n, icon: f.icon, total: ms.length, available: 0, inUse: 0, unavailable: 0, unverified: 0, breakdown: 0, fnBreakdown: 0, otherFnDown: 0, maintenance: 0, offline: 0, locked: null, pendingRelease: null, other: 0, ids: ms.map(function (m) { return m.id; }) };
      ms.forEach(function (m) {
        var fs = m.fnSt || {}, own = fs[f.k] === 'breakdown', other = !own && Object.keys(fs).some(function (k) { return k !== f.k && fs[k] === 'breakdown'; });
        if (m.batch || m.st === 'running') g.inUse++;
        else if (own) { g.unavailable++; g.fnBreakdown++; }
        else if (other) { g.unavailable++; g.otherFnDown++; }
        else if (PR.machAvail(m)) g.available++;
        else if (M.MACH_UNAVAIL.unverified.indexOf(m.st) >= 0) { g.unavailable++; g.unverified++; }
        else if (M.MACH_UNAVAIL.breakdown.indexOf(m.st) >= 0) { g.unavailable++; g.breakdown++; }
        else if (M.MACH_UNAVAIL.maintenance.indexOf(m.st) >= 0) { g.unavailable++; g.maintenance++; }
        else if (M.MACH_UNAVAIL.offline.indexOf(m.st) >= 0) { g.unavailable++; g.offline++; }
        else { g.unavailable++; g.other++; }
      });
      return g;
    });
    var assets = {}; mach.forEach(function (m) { if (fnsOf(m).length) assets[m.id] = 1; });
    return { groups: groups, physical: Object.keys(assets).length, functions: groups.reduce(function (a, g) { return a + g.total; }, 0) };
  };

  /* ---------- Performance period (v2.4 §09, v2.5 §06) ----------
     Dates are plant (organization) dates. Week starts Monday. Both are proposals awaiting
     confirmation (D-6). The base day is the production engine's day, so demo and data line up. */
  M.PERIODS = [
    ['today', L('Hari Ini', 'Today')], ['yday', L('Kemarin', 'Yesterday')], ['tw', L('Minggu Ini', 'This Week')], ['lw', L('Minggu Lalu', 'Last Week')],
    ['tm', L('Bulan Ini', 'This Month')], ['lm', L('Bulan Lalu', 'Last Month')], ['custom', L('Rentang Tanggal', 'Custom Date Range')]
  ];
  M.MAX_DAYS = 366;
  var DAYMS = 86400000;
  function dms(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function dstr(t) { return new Date(t).toISOString().slice(0, 10); }
  function validDay(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dstr(dms(s)) === s; }
  M.period = function (key, from, to, base) {
    base = base || liveDay();
    var k = M.PERIODS.some(function (p) { return p[0] === key; }) ? key : 'today';
    var t = dms(base), dow = (new Date(t).getUTCDay() + 6) % 7, y = +base.slice(0, 4), mo = +base.slice(5, 7) - 1;
    var r = { key: k, from: base, to: base, err: null };
    if (k === 'yday') { r.from = r.to = dstr(t - DAYMS); }
    else if (k === 'tw') { r.from = dstr(t - dow * DAYMS); r.to = base; }
    else if (k === 'lw') { r.from = dstr(t - (dow + 7) * DAYMS); r.to = dstr(t - (dow + 1) * DAYMS); }
    else if (k === 'tm') { r.from = dstr(Date.UTC(y, mo, 1)); r.to = base; }
    else if (k === 'lm') { r.from = dstr(Date.UTC(y, mo - 1, 1)); r.to = dstr(Date.UTC(y, mo, 0)); }
    else if (k === 'custom') {
      if (!validDay(from) || !validDay(to)) { r.err = 'missing'; }
      else if (from > to) { r.err = 'order'; }
      else if ((dms(to) - dms(from)) / DAYMS + 1 > M.MAX_DAYS) { r.err = 'long'; }
      else { r.from = from; r.to = to; }
      if (r.err) { r.from = r.to = base; }
    }
    r.days = (dms(r.to) - dms(r.from)) / DAYMS + 1;
    return r;
  };

  /* ---------- Section 7 · Workflow classification + activity ledger (read-only) ----------
     One completed step = one task, recorded on the employee the engine wrote on it. Every engine
     records exactly one actor per step today, so physical output is never counted twice; inside a
     workflow only one step kind carries quantity (e.g. Washing & Drying: kg on wash end only,
     not again on dry end). Different units are never added together (v2.4 §12, D-5). */
  M.WORKFLOWS = [
    { k: 'pickup', n: L('Penjemputan', 'Pickup'), unit: L('kantong', 'bags'), menu: 'ppick' },
    { k: 'rcv', n: L('Penerimaan & Pemilahan', 'Receiving & Sorting'), unit: L('kg', 'kg'), menu: 'prcv' },
    { k: 'wash', n: L('Pencucian & Pengeringan', 'Washing & Drying'), unit: L('kg', 'kg'), menu: 'pwash' },
    { k: 'fin', n: L('Penyelesaian', 'Finishing'), unit: L('pcs', 'pcs'), menu: 'pfin' },
    { k: 'qc', n: L('Pemeriksaan Kualitas', 'Quality Control'), unit: L('pcs', 'pcs'), menu: 'pqc' },
    { k: 'pack', n: L('Pengemasan', 'Packing'), unit: L('pcs', 'pcs'), menu: 'ppack' },
    { k: 'stg', n: L('Penyimpanan & Persiapan', 'Storage & Staging'), unit: L('paket', 'packages'), menu: 'pstg' },
    { k: 'dlv', n: L('Penyerahan & Pengiriman', 'Dispatch & Delivery'), unit: L('pcs', 'pcs'), menu: 'pdlv' }
  ];
  // Production engine batch events → workflow. Starts are not tasks; their end is.
  M.BATCH_EV = { created: 'rcv', 'ho.t1t2': 'rcv', 'wash.end': 'wash', 'dry.end': 'wash', 'ho.t2t3.sent': 'wash', 'ho.t2t3': 'fin', 'fin.end': 'fin',
    qc: 'qc', 'qc.fail': 'qc', packed: 'pack', rtd: 'dlv', 'ho.t3log.sent': 'dlv' };
  var BATCH_QTY = { 'wash.end': 'kg', 'fin.end': 'pcs', qc: 'pcs', 'qc.fail': 'pcs', packed: 'pcs' };
  M.STG_EV = ['PUTAWAY', 'TRANSFER', 'RETRIEVE', 'RETURN_RACK'];
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  M.activity = function (ctx, from, to) {
    if (!can(ctx, 'prod.ws')) return [];
    var rows = [];
    function put(wf, rec, k, at, by, qty) { at = stamp(at); if (!at || at.slice(0, 10) < from || at.slice(0, 10) > to) return; rows.push({ wf: wf, rec: rec, k: k, at: at, by: by || null, qty: qty == null ? null : qty }); }
    if (PR && plantOk(ctx, prPlant())) {
      var st = PR.state();
      st.rcv.forEach(function (r) {
        if (r.rcvAt) put('rcv', r.id, 'rcv', r.rcvAt, r.rcvBy, null);
        if (r.weigh && r.weigh.at) put('rcv', r.id, 'wgt', r.weigh.at, r.weigh.by, num(r.weigh.net));
        if (r.sort && r.sort.at) put('rcv', r.id, 'sort', r.sort.at, r.sort.by, null);
      });
      st.batches.forEach(function (b) {
        (b.ev || []).forEach(function (e) {
          var wf = M.BATCH_EV[e[0]]; if (!wf) return;
          var q = BATCH_QTY[e[0]];
          put(wf, b.id, e[0], e[1], e[2], q ? num(q === 'kg' ? b.kg : b.pcs) : null);
        });
      });
    }
    (LG && LG.state ? LG.state().orders : []).forEach(function (o) {
      if (o.kind !== 'pickup' || !plantOk(ctx, clPlant(o.cl))) return;
      (o.ev || []).forEach(function (e) { if (e[0] === 'completed') put('pickup', o.id, 'pickup', e[1], e[2], num(o.exec && o.exec.bags != null ? o.exec.bags : o.bags)); });
    });
    if (DL && DL.state) (DL.state().dlv || []).forEach(function (d) {
      if (!plantOk(ctx, clPlant(d.cl))) return;
      (d.ev || []).forEach(function (e) { if (e[0] === 'delivered') put('dlv', d.id, 'delivered', e[1], e[2], num(d.qty)); });
    });
    if (STG && STG.can(ctx, 'stg.view')) STG.history(ctx, {}).forEach(function (h) {
      if (M.STG_EV.indexOf(h.ev) >= 0) put('stg', h.pkg, h.ev, h.at, h.actor ? h.actor.id : null, h.ev === 'PUTAWAY' ? 1 : null);
    });
    return rows.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  };

  /* ---------- Sections 6 + 7 · My Performance Overview and My Contribution by Workflow ----------
     Same period, same organization scope, same workflow for numerator and denominator.
     Rates and contribution percentages wait for Human Growth (D-1, D-2, D-3): null = N/A.
     Attendance hours and working sessions come from Global Attendance (JFATT, closed sessions) once attached;
     productive hours and collaborative tasks have no source yet: null = N/A. */
  M.performance = function (ctx, pq) {
    if (!can(ctx, 'prod.ws')) return null;
    pq = pq || {};
    var per = M.period(pq.p, pq.from, pq.to), mine = me(ctx);
    var rows = M.activity(ctx, per.from, per.to);
    var wf = M.WORKFLOWS.map(function (w) {
      var all = rows.filter(function (r) { return r.wf === w.k; }), my = all.filter(function (r) { return r.by === mine; });
      function q(list) { var v = list.filter(function (r) { return r.qty != null; }); return v.length ? v.reduce(function (s, r) { return s + r.qty; }, 0) : 0; }
      return { k: w.k, n: w.n, unit: w.unit, menu: w.menu, myTasks: my.length, allTasks: all.length, myQty: q(my), allQty: q(all), participationRate: null, quantityContribution: null, myJoined: null };
    });
    var tk = TK && mine ? TK.summary(mine, per.from, per.to) : null;
    if (tk) wf.forEach(function (w) { w.myJoined = tk.byWorkflow[w.k] || 0; });
    var myAll = rows.filter(function (r) { return r.by === mine; });
    var att = ATT && ATT.hours && mine ? ATT.hours(mine, per.from, per.to) : null;
    var pend = { collaborativeTasks: 'task', attendanceHours: 'att', productiveHours: 'task', workingSessions: 'att', taskContribution: 'D-1', quantityContribution: 'D-2', workUtilization: 'D-3' };
    if (att) { delete pend.attendanceHours; delete pend.workingSessions; }
    if (tk) { delete pend.collaborativeTasks; delete pend.productiveHours; }
    return {
      period: per, me: mine, workflows: wf,
      overview: {
        completedTasks: myAll.length,
        collaborativeTasks: tk ? tk.collaborative : null, attendanceHours: att ? att.attendanceHours : null, productiveHours: tk ? Math.round(tk.productiveMinutes / 6) / 10 : null, workingSessions: att ? att.sessions : null,
        participations: tk ? tk.participations : null,
        taskContribution: null, quantityContribution: null, workUtilization: null
      },
      recent: myAll.slice(0, 8),
      pending: pend
    };
  };

  /* ---------- Screens & install ---------- */
  function sc(id, n, a, p, nv, icon, pur, emp) {
    return { id: id, n: n, a: a, p: p, np: 'JF-NP-PROD-001', nv: nv, icon: icon, pur: pur, dom: 'prd', lvl: 2, p8: true, nb: [], bf: [], aud: [],
      emp: emp || L('Belum ada data.', 'No data yet.'), err: L('Data produksi belum berhasil dimuat. Coba lagi.', 'Production data could not be loaded. Try again.'), warn: L('Ada pekerjaan yang perlu perhatian.', 'Some work needs attention.'), ok: L('Tersimpan.', 'Saved.') };
  }
  M.SCREENS = [
    sc('PRD-HOM-001', L('Dasbor Produksi', 'Production Dashboard'), 'T01', 'prod.ws', 'NV-P01', 'home', L('Ringkasan pekerjaan dan kondisi produksi: antrean tiap tahap, mesin, masalah, perhatian.', 'Work and production summary: queues per stage, machines, issues, attention.')),
    sc('PRD-TSK-001', L('Tugas Saya', 'My Tasks'), 'T05', 'prod.ws', 'NV-P02', 'clipboard', L('Pekerjaan yang menunggu, sedang berjalan, ditahan dan yang sudah saya selesaikan hari ini.', 'Work waiting, running, on hold and what I finished today.'), L('Tidak ada pekerjaan di antrean.', 'No work in the queue.'))
  ];
  M.screen = function (id) { return M.SCREENS.filter(function (s) { return s.id === id; })[0]; };
  function roleDef() {
    return { n: M.ROLE.n, person: M.PEOPLE[0].emp.n, title: L('Produksi · Main Plant Ubud', 'Production · Main Plant Ubud'), group: 'frontline', device: 'ipad', site: 'Main Plant — Ubud',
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
        if (!X.DEMO.some(function (d) { return d.u === pp.demo.u; })) { var dd = { u: pp.demo.u, d: pp.demo.d }, us = X.DEMO.map(function (d) { return d.u; }), at = us.indexOf('luh');
          // sheet accounts follow each other in register order, right after the Production accounts
          if (pp.demo.sheet) { var prev = M.SHEET_USERS.filter(function (u) { return us.indexOf(u) >= 0; }).pop(); at = prev ? us.indexOf(prev) : Math.max(us.indexOf('santi'), us.indexOf('yoga')); }
          X.DEMO.splice(at >= 0 ? at + 1 : X.DEMO.length, 0, dd); }
      });
    }
    // JF-FIX-PROD-006 §08: demo panel roster of the Production portal = the 9 employees of the access matrix.
    if (X) { X.DEMO_ROSTER = X.DEMO_ROSTER || {}; X.DEMO_ROSTER.production = M.SHEET_USERS.slice(); }
    // JF-FIX-PROD-006: every active Production employee may be assigned Pickup / Delivery trips (crew register of the logistics engine).
    if (LG && LG.registerCrew && X) {
      LG.registerCrew(X.USERS.filter(function (u) { return u.status === 'active' && (u.roles || []).some(function (r) { return r.k === 'production'; }); })
        .map(function (u) { var e = X.employee(u.emp); return e ? { id: e.id, n: e.n, short: e.short, shiftKey: M.SHIFT_OF[e.id] || null } : null; }).filter(Boolean));
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_PRODWS = M.SCREENS;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFPRODWS = M;
})(typeof window !== 'undefined' ? window : this);
