#!/usr/bin/env node
/* Runs the Production Workspace (JFPRODWS, JF-IMP-PROD-001 Phase 01) test cases. The engine is installed after
   every existing engine in the same order as app/index.html. Synthetic demo data only. Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
const R = '../assets/js/';
const has = f => fs.existsSync(path.join(__dirname, R, f));
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
function opt(file, fn) { if (!has(file)) return null; try { const m = require(R + file); if (m && m.install) fn(m); return m; } catch (e) { console.log('note: ' + file + ' not loaded (' + e.message + ')'); return null; } }
const CLP = opt('jfos-clp.js', m => m.install(C, X, P, CM, LG, PR, DL, F));
const S = opt('jfos-sys.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP));
const HP = opt('jfos-help.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S));
const I = opt('jfos-imp.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S));
opt('jfos-go.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S, I));
opt('jfos-pos.js', m => m.install(C, X));
// Baseline of every existing role and user before the workspace installs (regression: nothing existing may change).
X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const snapRoles = {}; Object.keys(C.ROLES).forEach(k => { snapRoles[k] = JSON.stringify((C.ROLES[k].perms || []).slice().sort()) + '|' + JSON.stringify((C.ROLES[k].nav || []).map(n => n.k)); });
const snapX = {}; Object.keys(X.ROLES).forEach(k => { snapX[k] = JSON.stringify(X.rolePerms(k).slice().sort()); });
const snapUsers = JSON.stringify(X.USERS.map(u => [u.u, u.roles]));
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG);
// Storage & Staging (JF-FIX-PROD-001) installs right after, as in app/index.html. Its additive stg.* perms and
// one supervisor/opsmgr menu item are checked exactly in tools/test-storage.js; A04 here ignores only those.
const STG = require(R + 'jfos-storage.js'); STG.install(C, X, PR); W.useStorage(STG);
// JF-IMP-PROD-DASH-002 Phase A: the dashboard also reads the delivery engine (Dispatch & Delivery), as in app/index.html.
W.useDelivery(DL);
const noStg = a => a.filter(p => !/^stg\./.test(p));

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function flat(nav) { return nav.reduce((a, n) => a.concat(n.sub ? n.sub : [n]), []); }
// JF-FIX-PROD-004: the actual machines start "Belum diverifikasi"; a Supervisor releases them before work (BR-56).
function releaseMachines() { const spv = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } }; PR.state().mach.filter(m => m.mm === 2).forEach(m => { const r = PR.setMachine(spv, m.id, 'normal', 'Release awal (fixture tes)'); if (!r.ok) throw new Error('release ' + m.id + ': ' + r.code); }); }
function reset() { PR._reset(); releaseMachines(); STG._reset && STG._reset(); LG._reset && LG._reset(); DL._reset && DL._reset(); }
// A context whose employee is another person: attribution follows the employee the engine wrote on the event.
function asEmp(u, emp) { const c = as(u); return Object.assign({}, c, { employee: Object.assign({}, c.employee, { id: emp }) }); }
function wf(pf, k) { return pf.workflows.filter(w => w.k === k)[0]; }
const snap = () => JSON.stringify([PR.state(), LG.state(), DL.state(), STG.state()]);

add('A01', 'Two individual production accounts resolve to role production, landing Dashboard', () => {
  const a = as('santi'), b = as('yoga');
  eq(a.roleKey, 'production', 'santi role'); eq(b.roleKey, 'production', 'yoga role');
  eq(a.landing, 'PRD-HOM-001', 'landing'); ok(a.employee.id !== b.employee.id, 'different employees (no shared account)');
  ok(X.DEMO.some(d => d.u === 'santi') && X.DEMO.some(d => d.u === 'yoga'), 'demo login lists both');
});
add('A02', 'Sidebar: all 14 menus in Section 11 order (Storage & Staging after Packing), every target opens for the role', () => {
  const c = as('santi'), items = flat(c.nav);
  eq(items.map(n => n.k).join(','), 'pdash,ptask,ppick,prcv,pwash,pfin,pqc,ppack,pstg,pdlv,pchk,piss,phis,pperf', 'menu order');
  items.forEach(n => ok(X.canScreen(c, n.s), 'can open ' + n.s));
  items.forEach(n => (n.also || []).forEach(s => ok(C.screen(s), 'screen exists ' + s)));
  eq(W.PENDING.length, 0, 'no pending menu left');
  ok(c.mnav.length <= 5, 'mobile nav max 5');
});
add('A03', 'No blanket inheritance: Admin/Supervisor perms and screens stay out', () => {
  const c = as('santi');
  ['ops.receive', 'ops.deliver', 'prod.spv', 'prod.cmd', 'prod.issue.manage', 'prod.weight.override', 'chk.lead', 'chk.approve', 'chk.master', 'lg.manifest.edit', 'lg.chat', 'lg.order.create', 'lg.order.edit',
    'dlv.return.receive', 'dlv.bill', 'mnt.verify', 'mnt.do', 'inv.move', 'inv.adjust', 'pos.view', 'fin.invoice.fix.approve'].forEach(p => ok(c.perms.indexOf(p) < 0, 'production must not have ' + p));
  ['OPS-DLV-004', 'OPS-RCV-003', 'CHK-005', 'CHK-003', 'PROD-CMD-001', 'MNT-006', 'POS-HOM-001'].forEach(s => ok(!X.canScreen(c, s), 'must not open ' + s));
});
add('A04', 'Existing roles, permissions, menus and demo users are unchanged', () => {
  Object.keys(snapRoles).forEach(k => eq(JSON.stringify(noStg((C.ROLES[k].perms || []).slice().sort())) + '|' + JSON.stringify((C.ROLES[k].nav || []).map(n => n.k).filter(x => x !== 'stg')), snapRoles[k], 'role ' + k));
  Object.keys(snapX).forEach(k => eq(JSON.stringify(noStg(X.rolePerms(k).slice().sort())), snapX[k], 'access role ' + k));
  eq(JSON.stringify(X.USERS.filter(u => ['santi', 'yoga'].indexOf(u.u) < 0 && !/^USR-17[0-8]$/.test(u.id))   /* + JF-FIX-PROD-006 register */.map(u => [u.u, u.roles])), snapUsers, 'users');
  ['operator', 'prod1', 'prod2', 'prod3', 'driver'].forEach(k => ok(X.ROLES[k], 'demo role kept: ' + k));
});
add('A05', 'Team scope: production sees every team; prod1 still only Team 1', () => {
  eq(PR.teamOf(as('santi')), 'all', 'production'); eq(PR.teamOf(as('putu')), 't1', 'prod1'); eq(PR.teamOf(as('arta')), 't2', 'prod2');
});
add('B01', 'Dashboard numbers equal the production engine', () => {
  reset(); const c = as('santi'), d = W.dashboard(c), st = PR.state();
  const n = s => st.batches.filter(b => s.indexOf(b.stage) >= 0).length;
  eq(d.kpi.qcQ, n(['qc_q']), 'QC queue'); eq(d.kpi.packQ, n(['pack_q']), 'packing'); eq(d.kpi.finQ, n(['fin_q']), 'pending finishing');
  eq(d.kpi.production, n(['washing', 'drying', 'finishing']), 'active'); eq(d.kpi.issues, PR.issueList(c, { open: true }).length, 'issues');
  eq(d.notYet.indexOf('stored'), -1, 'storage numbers now come from the storage engine');
  const sg = STG.summary(c); eq(d.kpi.putaway, sg.waiting, 'waiting put away'); eq(d.kpi.storedOrders, sg.orders, 'stored orders'); eq(d.kpi.storedPkgs, sg.stored, 'stored packages');
  eq(W.dashboard(as('putu')), null, 'not for other roles');
});
add('B02', 'My Tasks: every available task opens a screen the role can use, on a real record', () => {
  reset(); const c = as('santi'), m = W.myTasks(c);
  ok(m.available.length > 0, 'seed has work');
  m.available.concat(m.active, m.hold).forEach(x => { ok(X.canScreen(c, x.s), 'open ' + x.s); ok(x.kind === 'rcv' ? PR.rcv(x.rec) : PR.batch(x.rec), 'record ' + x.rec); });
  const ids = m.available.map(x => x.rec); eq(new Set(ids).size, ids.length, 'no duplicate task per record');
});
add('C01', 'Production works across teams; the work is recorded on the signed-in employee', () => {
  reset(); const c = as('santi');
  let b = null, mach = null;
  PR.batches(['wash_q']).some(x => { const m = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (m) { b = x; mach = m.id; } return !!m; });
  ok(b, 'a washable batch and a free washer in the seed');
  const r1 = PR.startWash(c, b.id, { mach: mach }); ok(r1.ok, 'start wash: ' + JSON.stringify(r1.msg)); eq(b.run.op, 'EMP-150', 'operator = santi');
  ok(PR.startSpin(c, b.id, {}).ok && PR.finishWash(c, b.id, {}).ok, 'finish wash');
  ok(W.myTasks(c).done.some(x => x.rec === b.id && x.k === 'wash.end'), 'shows in My Tasks · Completed Today');
  ok(!W.myTasks(as('yoga')).done.some(x => x.rec === b.id), 'not in the other employee\'s list');
  const q = PR.batches(['qc_q'])[0]; if (q) { ok(PR.qcPass(c, q.id, {}).ok, 'employee QC without supervisor (BR-03)'); eq(q.qc.by, 'EMP-150', 'QC inspector recorded (BR-13)'); }
});
add('C02', 'Production can receive plant handovers of every team', () => {
  reset(); const c = as('santi');
  PR.state().ho.filter(h => h.kind !== 'log1').forEach(h => ok(PR.canReceive(c, h), 'receive ' + h.kind));
});
add('C03', 'Supervisor-only decisions are refused for production', () => {
  reset(); const c = as('santi'), st = PR.state();
  const b = st.batches.filter(x => ['handed', 'merged', 'hold'].indexOf(x.stage) < 0)[0];
  eq(PR.spvHold(c, b.id, 'test').code, 'noperm', 'hold'); eq(PR.spvAssign(c, b.id, 'EMP-101', 'x').code, 'noperm', 'reassign');
  const rw = st.rework[0]; if (rw) eq(PR.rwDecide(c, rw.id, 'pass', 'x').code, 'noperm', 'rework decision');
  const r = st.rcv[0]; eq(PR.rcvReview(c, r.id, 'approve', 'x').code, 'noperm', 'quantity review');
});
add('C04', 'Regression: Team 1 still cannot do Team 2 work', () => {
  reset(); const b = PR.batches(['wash_q'])[0]; ok(b, 'batch'); eq(PR.startWash(as('putu'), b.id, {}).code, 'noperm', 'putu wash');
});

/* ---------- JF-IMP-PROD-DASH-002 Phase A (NP Production Dashboard v2.4 + v2.5) ---------- */
add('D01', 'DASH-AC-26..29: My Contribution by Workflow always lists all eight workflows in order', () => {
  reset(); ['santi', 'yoga'].forEach(u => { ['today', 'lm'].forEach(p => {
    const pf = W.performance(as(u), { p });
    eq(pf.workflows.map(w => w.k).join(','), 'pickup,rcv,wash,fin,qc,pack,stg,dlv', u + ' ' + p);
  }); });
  eq(W.performance(as('putu')), null, 'not for other roles');
});
add('D02', 'DASH-AC-26: Pickup completions count for the employee who did them', () => {
  reset(); const day = PR.isoT(PR.now()).slice(0, 10);
  const done = LG.state().orders.filter(o => o.kind === 'pickup' && (o.ev || []).some(e => e[0] === 'completed' && e[1].slice(0, 10) === day));
  ok(done.length > 0, 'seed has pickups completed today');
  const drv = done[0].ev.filter(e => e[0] === 'completed')[0][2], mine = done.filter(o => o.ev.some(e => e[0] === 'completed' && e[2] === drv));
  const w = wf(W.performance(asEmp('santi', drv), { p: 'today' }), 'pickup');
  eq(w.myTasks, mine.length, 'pickup tasks of ' + drv); ok(w.allTasks >= w.myTasks, 'all >= mine');
  eq(wf(W.performance(as('santi'), { p: 'today' }), 'pickup').myTasks, 0, 'santi did no pickup');
});
add('D03', 'DASH-AC-27: Dispatch & Delivery counts delivered handovers for the employee who delivered', () => {
  reset(); const ds = DL.state().dlv.filter(d => (d.ev || []).some(e => e[0] === 'delivered'));
  ok(ds.length > 0, 'seed has delivered deliveries');
  const e0 = ds[0].ev.filter(e => e[0] === 'delivered')[0], day = e0[1].slice(0, 10);
  const pf = W.performance(asEmp('santi', e0[2]), { p: 'custom', from: day, to: day }), w = wf(pf, 'dlv');
  ok(w.myTasks >= 1, 'delivery counted'); ok(w.myQty >= ds[0].qty, 'delivered quantity counted');
});
add('D04', 'DASH-AC-28: Storage & Staging put away by santi shows in the contribution of santi', () => {
  reset(); const c = as('santi'); PR.pack(c, 'B-2610-002', { pkgs: 2, label: 'qr' }); PR.toStorage(c, 'B-2610-002', {}); // JF-FIX-PROD-005 fixture
  const p = STG.waiting(c)[0]; ok(p, 'a package waits for put away');
  const before = wf(W.performance(c, { p: 'today' }), 'stg').myTasks;
  ok(STG.putAway(c, [p.id], 'RK-002').ok, 'put away');
  const w = wf(W.performance(c, { p: 'today' }), 'stg');
  eq(w.myTasks, before + 1, 'one storage task'); eq(w.myQty, 1, 'one package');
  eq(wf(W.performance(as('yoga'), { p: 'today' }), 'stg').myTasks, 0, 'not on yoga');
});
add('D05', 'DASH-AC-18 / BR-26-27: washing then drying is two tasks but the kilograms count once', () => {
  reset(); const c = as('santi');
  let b = null, mach = null;
  PR.batches(['wash_q']).some(x => { const m = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (m) { b = x; mach = m.id; } return !!m; });
  ok(b, 'washable batch');
  ok(PR.startWash(c, b.id, { mach }).ok && PR.startSpin(c, b.id, {}).ok && PR.finishWash(c, b.id, {}).ok, 'wash');
  let w = wf(W.performance(c, { p: 'today' }), 'wash'); eq(w.myTasks, 1, 'wash end = 1 task'); eq(w.myQty, b.kg, 'kg of the batch');
  ok(PR.startDry(c, b.id, { method: 'air' }).ok && PR.finishDry(c, b.id, {}).ok, 'dry');
  w = wf(W.performance(c, { p: 'today' }), 'wash'); eq(w.myTasks, 2, 'dry end = 2nd task'); eq(w.myQty, b.kg, 'kg not doubled');
});
add('D06', 'DASH-AC-30 / DASH-AC-08: periods, default Today, Custom Start/End validated', () => {
  const base = '2026-10-06'; // Tuesday
  const P = (k, f, t) => { const r = W.period(k, f, t, base); return r.from + '..' + r.to + (r.err ? '!' + r.err : ''); };
  eq(P(undefined), '2026-10-06..2026-10-06', 'default today'); eq(P('yday'), '2026-10-05..2026-10-05', 'yesterday');
  eq(P('tw'), '2026-10-05..2026-10-06', 'this week from Monday'); eq(P('lw'), '2026-09-28..2026-10-04', 'last week');
  eq(P('tm'), '2026-10-01..2026-10-06', 'this month'); eq(P('lm'), '2026-09-01..2026-09-30', 'last month');
  eq(P('custom', '2026-09-10', '2026-09-20'), '2026-09-10..2026-09-20', 'custom');
  eq(P('custom', '2026-09-20', '2026-09-10'), '2026-10-06..2026-10-06!order', 'start after end');
  eq(P('custom', '', '2026-09-10'), '2026-10-06..2026-10-06!missing', 'missing start');
  eq(P('custom', '2026-02-30', '2026-03-01'), '2026-10-06..2026-10-06!missing', 'invalid date');
  eq(P('custom', '2024-01-01', '2026-01-01'), '2026-10-06..2026-10-06!long', 'too long');
  eq(P('bogus'), '2026-10-06..2026-10-06', 'unknown key = today');
});
add('D07', 'DASH-AC-31: both performance sections use the same period', () => {
  reset(); const c = asEmp('santi', 'EMP-002');
  ['today', 'yday', 'tw', 'lw', 'tm', 'lm'].forEach(p => {
    const pf = W.performance(c, { p }), sum = pf.workflows.reduce((s, w) => s + w.myTasks, 0);
    eq(pf.overview.completedTasks, sum, p + ': overview = sum of workflow rows');
    W.activity(c, pf.period.from, pf.period.to).forEach(r => ok(r.at.slice(0, 10) >= pf.period.from && r.at.slice(0, 10) <= pf.period.to, 'in range'));
  });
});
add('D08', 'DASH-AC-32 / DASH-AC-09 / DASH-AC-10: the period filter never changes live data', () => {
  reset(); const c = as('santi'); W.dashboard(c);
  const s0 = snap(), d0 = JSON.stringify([W.dashboard(c).kpi, W.logistics(c), W.machineAvailability(c), W.productionOverview(c)]);
  const s1 = snap();
  ['today', 'yday', 'tw', 'lw', 'tm', 'lm'].forEach(p => W.performance(c, { p }));
  W.performance(c, { p: 'custom', from: '2026-01-01', to: '2026-10-06' }); W.performance(c, { p: 'custom', from: 'x', to: 'y' });
  eq(snap(), s1, 'engine stores unchanged by the filter');
  eq(JSON.stringify([W.dashboard(c).kpi, W.logistics(c), W.machineAvailability(c), W.productionOverview(c)]), d0, 'live sections unchanged');
  ok(s0.length > 0, 'snapshot');
});
add('D09', 'DASH-AC-16 / DASH-AC-38: no fabricated scores; unapproved formulas and missing sources are N/A', () => {
  reset(); const pf = W.performance(as('santi'), { p: 'tm' }), o = pf.overview;
  ['collaborativeTasks', 'attendanceHours', 'productiveHours', 'workingSessions', 'taskContribution', 'quantityContribution', 'workUtilization'].forEach(k => eq(o[k], null, k));
  pf.workflows.forEach(w => { eq(w.participationRate, null, w.k + ' rate'); eq(w.quantityContribution, null, w.k + ' qty %'); });
  eq(typeof o.completedTasks, 'number', 'completed tasks is a verified raw count');
});
add('D10', 'DASH-AC-04..06: Machine Availability by function from the Machine Master; a multifunction machine counts once', () => {
  reset(); const c = as('santi'), m = W.machineAvailability(c), st = PR.state();
  eq(m.groups.map(g => g.k).join(','), 'washing,spinning,drying,ironing', 'functions (JF-FIX-PROD-004)');
  const g = k => m.groups.filter(x => x.k === k)[0];
  eq(g('spinning').total, 10, 'spinning registered on the 10 washers');
  eq(g('washing').total, st.mach.filter(x => x.type === 'washer' && !x.retired).length, 'washers'); eq(g('drying').total, st.mach.filter(x => x.type === 'dryer' && !x.retired).length, 'dryers');
  m.groups.forEach(x => eq(x.available + x.inUse + x.unavailable, x.total, x.k + ' adds up'));
  eq(g('washing').locked, null, 'Locked = N/A'); eq(g('washing').pendingRelease, null, 'Pending Release = N/A');
  const phys = m.physical; const w = st.mach.filter(x => x.type === 'washer' && !x.retired)[0], f0 = w.functions; w.functions = ['washing', 'drying'];
  const m2 = W.machineAvailability(c); w.functions = f0;
  eq(m2.physical, phys, 'physical assets unchanged'); ok(m2.groups.filter(x => x.k === 'drying')[0].ids.indexOf(w.id) >= 0, 'listed under drying too');
});
add('D11', 'DASH-AC-02: Logistics Overview keeps Pickup and Dispatch & Delivery apart, numbers from the engines', () => {
  reset(); const c = as('santi'), g = W.logistics(c), day = g.day;
  const inS = cl => c.plants.indexOf(X.CLIENT_PLANT[cl]) >= 0;
  eq(g.pickPending, LG.state().orders.filter(o => o.kind === 'pickup' && o.date === day && inS(o.cl) && W.LOGI.pickPending.indexOf(o.st) >= 0).length, 'pending pickup');
  eq(g.pickProgress, LG.state().orders.filter(o => o.kind === 'pickup' && o.date === day && inS(o.cl) && W.LOGI.pickProgress.indexOf(o.st) >= 0).length, 'pickup in progress');
  eq(g.dlvReady, DL.state().dlv.filter(d => d.date === day && inS(d.cl) && W.LOGI.dlvReady.indexOf(d.st) >= 0).length, 'ready for delivery');
  eq(g.dlvProgress, DL.state().dlv.filter(d => d.date === day && inS(d.cl) && W.LOGI.dlvProgress.indexOf(d.st) >= 0).length, 'delivery in progress');
});
add('D12', 'DASH-AC-19: only my own activity rows; others appear only as an aggregate; other plants stay out', () => {
  reset(); const c = asEmp('santi', 'EMP-002'), pf = W.performance(c, { p: 'tm' });
  pf.recent.forEach(r => eq(r.by, 'EMP-002', 'recent row is mine'));
  const other = Object.assign({}, as('santi'), { plants: ['PL-XX'], plant: 'PL-XX' });
  eq(W.activity(other, '2026-01-01', '2026-12-31').filter(r => ['rcv', 'wash', 'fin', 'qc', 'pack'].indexOf(r.wf) >= 0).length, 0, 'production records of another plant are out');
});
add('D13', 'DASH-AC-03 / v2.4 §05: Production Overview lists six workflows incl. Storage & Staging, each with a unit', () => {
  reset(); const rows = W.productionOverview(as('santi'));
  eq(rows.map(r => r.k).join(','), 'rcv,wash,fin,qc,pack,stg', 'workflows'); rows.forEach(r => ok(r.unit, r.k + ' unit'));
  const st = PR.state(); eq(rows[3].v, st.batches.filter(b => b.stage === 'qc_q').length, 'QC count');
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
