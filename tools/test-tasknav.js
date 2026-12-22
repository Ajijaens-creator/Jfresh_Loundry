#!/usr/bin/env node
/* Runs the Direct Task Navigation test cases (NP-JFRESH-PROD-NAV-STORAGE-001 v1.0). The engine is installed after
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
const spvC = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } };
const rowsOf = m => m.available.concat(m.active, m.hold);

add('N01', 'No duplicate task engine: the production rows of My Tasks are exactly JFPRODWS.myTasks', () => {
  reset(); const c = as('santi'), a = W.myTasks(c), b = W.myTasksAll(c);
  ['available', 'active', 'hold'].forEach(k => {
    const x = a[k].map(r => r.kind + ':' + r.rec).join(','), y = b[k].filter(r => r.kind === 'rcv' || r.kind === 'batch').map(r => r.kind + ':' + r.rec).join(',');
    eq(y, x, k + ' production rows unchanged');
  });
});
add('N02', 'AC-01/02/07: every row opens its own record on a workspace the role can use, never a workflow landing page', () => {
  reset(); const c = as('santi'), m = W.myTasksAll(c), rows = rowsOf(m);
  ok(rows.length > 0, 'seed has work');
  rows.forEach(x => { ok(x.go && x.go.s, 'destination ' + x.rec); ok(X.canScreen(c, x.go.s), 'opens ' + x.go.s); ok(x.rec, 'record in route'); ok(x.go.s !== 'PRD-HOM-001' && x.go.s !== 'PRD-TSK-001', 'not a dashboard'); });
  const ids = m.available.map(x => x.kind + ':' + x.rec + ':' + (x.sact || '')); eq(new Set(ids).size, ids.length, 'no duplicate task');
});
add('N03', 'AC-07: destination mapping per workflow and stage (Section 10)', () => {
  reset(); const c = as('santi');
  const exp = { ready: 'HOM-T1-001', ho12: 'HOM-T2-001', wash_q: 'HOM-T2-001', dry_q: 'HOM-T2-001', washing: 'HOM-T2-001', drying: 'HOM-T2-001', fin_ready: 'HOM-T2-001', ho23: 'PROD-HO-002', fin_q: 'PROD-FIN-002', finishing: 'PROD-FIN-002', qc_q: 'PROD-QC-002', pack_q: 'PROD-PACK-002', packed: 'PROD-READY-001', rtd: 'PROD-HO-003' };
  let seen = 0;
  PR.state().batches.forEach(b => { if (!exp[b.stage]) return; seen++; const d = W.destOf({ kind: 'batch', rec: b.id }); eq(d.s, exp[b.stage], b.id + ' ' + b.stage); if (d.s === 'HOM-T2-001') eq(d.q.view, 'batch', 'batch view'); });
  ok(seen >= 6, 'stages covered ' + seen);
  eq(W.destOf({ kind: 'rcv', rec: 'RCV-2610-015' }).s, 'HOM-T1-001', 'receiving');
  eq(W.destOf({ kind: 'pickup', rec: 'ORD-2610-142' }).s, 'DRIVER-MOB-001', 'pickup');
  eq(W.destOf({ kind: 'dlv', rec: 'ORD-X' }).s, 'PROD-READY-001', 'dispatch');
  const p = W.destOf({ kind: 'stg', rec: 'ORD-2610-092', sact: 'put' }), r = W.destOf({ kind: 'stg', rec: 'ORD-2610-092', sact: 'ret' });
  eq(p.s + '/' + p.q.act, 'STG-001/put', 'put away'); eq(r.s + '/' + r.q.act, 'STG-001/ret', 'retrieve');
  eq(W.WF.map(w => w[0]).join(','), 'pickup,rcv,wash,fin,qc,pack,stg,dlv', 'eight workflows');
  rowsOf(W.myTasksAll(c)).forEach(x => ok(W.WF.some(w => w[0] === x.wf), 'row workflow ' + x.wf));
});
add('N04', 'D-05 / AC-09: building My Tasks, destinations and signatures never writes any engine', () => {
  reset(); const c = as('santi'), s0 = snap();
  const m = W.myTasksAll(c); rowsOf(m).forEach(x => { W.destOf(x); W.taskSig(x.kind, x.rec, x.sact, c); }); W.dashboard(c);
  eq(snap(), s0, 'state unchanged');
});
add('N05', 'Pickup, Storage and Dispatch rows only for an account that may run them (permission + scope)', () => {
  reset(); const c = as('santi'), m = rowsOf(W.myTasksAll(c));
  ok(m.some(x => x.kind === 'pickup'), 'pickup rows for a Production executor');
  ok(m.some(x => x.kind === 'stg' && x.sact === 'ret' && x.rack), 'storage retrieval rows with the rack');
  const noMove = Object.assign({}, c, { perms: c.perms.filter(p => p !== 'stg.move' && p !== 'lg.drv.task') });
  const n = rowsOf(W.myTasksAll(noMove)); ok(!n.some(x => x.kind === 'stg' || x.kind === 'pickup' || x.kind === 'dlv'), 'none without stg.move / lg.drv.task');
  const other = Object.assign({}, c, { plants: ['PL-02'], plant: 'PL-02' });
  ok(!rowsOf(W.myTasksAll(other)).some(x => x.kind === 'stg'), 'storage rows of another plant are out');
});
add('N06', 'AC-17: the task signature moves when the task moves; unknown references give null', () => {
  reset(); const c = as('santi'), r = PR.state().rcv.filter(x => x.st === 'waiting')[0];
  const s0 = W.taskSig('rcv', r.id, null, c); const res = PR.rcvStart(c, r.id, {}); ok(res.ok, 'rcvStart ' + (res.msg && res.msg[0]));
  ok(W.taskSig('rcv', r.id, null, c) !== s0, 'signature changed after Start');
  eq(W.taskSig('batch', 'B-NOPE', null, c), null, 'invalid batch'); eq(W.taskSig('stg', 'ORD-NOPE', 'ret', c), null, 'invalid order'); eq(W.taskSig('pickup', 'ORD-NOPE', null, c), null, 'invalid pickup');
});
add('N07', 'AC-36/37/38/39: partial retrieval processes only the picked package, never marks Delivered', () => {
  reset(); const c = as('santi'), ord = 'ORD-2610-092';
  const before = STG.pkgs(c, { ord }), sig0 = W.taskSig('stg', ord, 'ret', c);
  const res = STG.retrieve(c, [before[0].id], ''); ok(res.ok, 'retrieve');
  const after = STG.pkgs(c, { ord });
  eq(after.filter(p => p.st === 'retrieved').length, 1, 'one retrieved'); eq(after.filter(p => p.st === 'stored').length, before.length - 1, 'others stay stored');
  ok(!after.some(p => /deliver/i.test(p.st)), 'no delivered status from retrieval');
  ok(W.taskSig('stg', ord, 'ret', c) !== sig0, 'signature moved');
  ok(rowsOf(W.myTasksAll(c)).some(x => x.kind === 'stg' && x.rec === ord), 'order still a task while packages remain');
});
add('N08', 'On Hold opens the stage it was held from; Completed opens a read-only detail of the same record', () => {
  reset(); const b = PR.state().batches.filter(x => x.stage === 'qc_q')[0]; const r = PR.spvHold(spvC, b.id, 'Uji hold'); ok(r.ok, 'hold');
  eq(W.destOf({ kind: 'batch', rec: b.id }).s, 'PROD-QC-002', 'hold → stage it came from');
  eq(W.doneDest({ k: 'rcv', rec: 'RCV-2610-015' }).s, 'PROD-RCV-002', 'receiving done');
  eq(W.doneDest({ k: 'wash.end', rec: 'B-2610-008' }).s, 'PROD-WASH-002', 'wash done');
  ok(X.canScreen(as('santi'), 'PROD-RCV-002') && X.canScreen(as('santi'), 'PROD-WASH-002'), 'read-only details open for the role');
});
add('N09', 'Dashboard task tiles count the same list as My Tasks', () => {
  reset(); const c = as('santi'), d = W.dashboard(c), m = W.myTasksAll(c);
  eq(d.kpi.available, m.available.length, 'available'); eq(d.kpi.active, m.active.length, 'active'); eq(d.kpi.done, m.done.length, 'done');
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
