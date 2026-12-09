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
const noStg = a => a.filter(p => !/^stg\./.test(p));

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function flat(nav) { return nav.reduce((a, n) => a.concat(n.sub ? n.sub : [n]), []); }
function reset() { PR._reset(); STG._reset && STG._reset(); }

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
  eq(JSON.stringify(X.USERS.filter(u => ['santi', 'yoga'].indexOf(u.u) < 0).map(u => [u.u, u.roles])), snapUsers, 'users');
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
  ok(PR.finishWash(c, b.id, {}).ok, 'finish wash');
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

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
