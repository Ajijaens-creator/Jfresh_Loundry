#!/usr/bin/env node
/* JF-FIX-PROD-007 Unified Production Workflow Correction (demo, Beta only). UPW-AC-01..21.
   One Production team runs all 8 workflows incl. Pickup and Dispatch & Delivery with their own account;
   no Driver role, no separate Logistics team dependency. Same fixture as tools/test-prod-access.js
   (engines in app/index.html order; synthetic Clock In evidence). In memory only. Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
const CLP = require(R + 'jfos-clp.js'); CLP.install(C, X, P, CM, LG, PR, DL, F);
const S = require(R + 'jfos-sys.js'); S.install(C, X, P, CM, LG, PR, DL, F, CLP);
const HP = require(R + 'jfos-help.js'); HP.install(C, X, P, CM, LG, PR, DL, F, CLP, S);
const I = require(R + 'jfos-imp.js'); I.install(C, X, P, CM, LG, PR, DL, F, CLP, S);
require(R + 'jfos-go.js').install(C, X, P, CM, LG, PR, DL, F, CLP, S, I);
require(R + 'jfos-pos.js').install(C, X);
// Baseline BEFORE the workspace installs: historical records and existing accounts must survive.
const histBefore = { batches: PR.state().batches.length, rcv: PR.state().rcv.length, orders: LG.state().orders.length, trips: LG.state().trips.length, drivers: LG.state().drivers.map(d => d.id).join(), dlv: DL.state().dlv.length };
const usersBefore = X.USERS.map(u => u.id + '|' + u.u + '|' + (u.emp || '') + '|' + JSON.stringify(u.roles) + '|' + u.status);
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const ORG = require(R + 'jfos-org.js'); ORG.install(C, X);
const STG = require(R + 'jfos-storage.js'); STG.install(C, X, PR); W.useStorage(STG);
const A = require(R + 'jfos-att.js'); A.install(C, X, { PR, LG, DL, ORG }); W.useAttendance(A);
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);
const M = require(R + 'jfos-prod-access.js');

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function user(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); return us; }
function as(u) { const c = X.resolve(user(u).id, { portal: 'production' }); if (!c || !c.ok) throw new Error('resolve ' + u + ': ' + (c && c.code)); return c; }
function login(u) { const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
const SHEET_NAMES = ['Ni Wayan Balik', 'Kadek Suriani', 'A.A Istri Mayuniari', 'I Putu Andika Yasa', 'I Ketut Ganti', 'Desak Putu Eka Sriani', 'Ni Nyoman Lestari', 'Putu Adri S. Putra', 'Putu Astri'];
const WF = ['ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv'];
const MENU14 = ['pdash', 'ptask', 'ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv', 'pchk', 'piss', 'phis', 'pperf'];
const SPV = () => { const c = X.resolve(user('saras').id); if (!c || !c.ok) throw new Error('saras'); return c; };   // Supervisor (default role, dispatcher authority lg.dispatch)


function clockIn(c) { const r = A.clockIn(c, { loc: 'PL-01', photo: PHOTO, source: 'camera', cam: 'user', gps: { lat: PIN['PL-01'][0] + 10 / 111194.93, lng: PIN['PL-01'][1], acc: 8, at: '2026-10-06T09:00:00Z' } }); if (!r.ok) throw new Error('clock in ' + c.user.u + ': ' + r.code); return r; }
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 9, 0);
A._setClock(() => clk);
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function reset() { PR._reset(); LG._reset(); DL._reset(); STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); clk = A.ms('2026-10-06 09:00'); }
const NINE = M.USERS;
const units = (c) => PR.dispatchUnits(c, { dlvOf: DL.byOrd, stgPkgs: STG.pkgs(c, { st: ['stored', 'retrieved'] }), orders: LG.claimable(c, 'delivery') });
const BAD = /Menunggu driver|Menunggu Driver|Menunggu diambil Logistics|Handover menuju Logistics|SERAHKAN KE LOGISTICS|Diterima Logistics|Diterima Driver/;

add('U01', 'UPW-AC-01/18/19: each of the 9 takes a Pickup with their own account (no Driver role), after Check In, with eligibility confirmed', () => {
  NINE.forEach(u => {
    reset(); const c = as(u), emp = user(u).emp;
    ok(c.roles ? c.roles.every(r => (r.k || r) !== 'driver') : true, u + ' has no driver role');
    ok(!LG.state().drivers.some(d => d.id === emp), u + ' is not in the Driver Master');
    ok(LG.claimable(c, 'pickup').some(o => o.id === 'ORD-2610-141'), u + ' sees the open pickup in the queue');
    eq(LG.claim(c, 'ORD-2610-141', { kind: 'op', veh: 'VH-01' }).code, 'clockin', u + ' Ambil Tugas needs Operational Check In');
    clockIn(c);
    eq(LG.claim(c, 'ORD-2610-141', 'JF-05').code, 'veh', u + ' JF-FIX-PROD-008: an old demo vehicle cannot be chosen');
    eq(LG.claim(c, 'ORD-2610-141', { kind: 'op', veh: 'VH-01' }).code, 'license', u + ' JF-FIX-PROD-008: no driving task before the licence is verified');
    ok(LG.verifyDriver(SPV(), emp, ['C'], 'SIM C dicek (tes)').ok, u + ' supervisor verifies the licence once');
    const r = LG.claim(c, 'ORD-2610-141', { kind: 'op', veh: 'VH-01' }); ok(r.ok, u + ' claim: ' + JSON.stringify(r.msg || r.code));
    eq(LG.tripOf(LG.order('ORD-2610-141')).drv, emp, u + ' executor = signed-in account');
    ok(LG.state().audit.some(a => a.ev === 'TASK.CLAIM' && a.rec === 'ORD-2610-141'), u + ' TASK.CLAIM audited');
    const s = LG.startTrip(c, 'ORD-2610-141'); ok(s.ok, u + ' start pickup: ' + JSON.stringify(s.msg || s.code));
    const ev = LG.order('ORD-2610-141').ev.filter(e => e[0] === 'ontheway').pop(); eq(ev[2], emp, u + ' Started By recorded automatically');
  });
});
add('U02', 'UPW-AC-02/07: each of the 9 takes a Delivery task (Ambil Tugas Pengiriman) and starts it after Check In', () => {
  NINE.forEach(u => {
    reset(); const c = as(u), emp = user(u).emp;
    const l = DL.dispatchLink(SPV(), 'DLV-2610-011'); ok(l.ok, 'dispatch link');
    const un = units(c).filter(x => x.o && x.o.id === l.ord)[0]; ok(un, u + ' sees the open delivery task in Dispatch & Delivery'); eq(un.st, 'waiting', 'Menunggu Pengiriman');
    clockIn(c); LG.verifyDriver(SPV(), emp, ['C'], 'tes'); const r = LG.claim(c, l.ord, { kind: 'op', veh: 'VH-02' }); ok(r.ok, u + ' claim delivery: ' + JSON.stringify(r.msg || r.code));
    eq(units(c).concat(PR.dispatchUnits(c, { dlvOf: DL.byOrd, orders: [LG.order(l.ord)] })).filter(x => x.o && x.o.id === l.ord)[0].st, 'taken', 'Tugas Diambil');
    DL.sync(); eq(DL.driverDeliveries(c).map(d => d.id).join(), 'DLV-2610-011', u + ' Delivery Employee = own account');
    const s = LG.startTrip(c, l.ord); ok(s.ok, u + ' start delivery: ' + JSON.stringify(s.msg || s.code));
    eq(PR.dlvStageOf(LG.order(l.ord), DL.byOrd(l.ord)), 'moving', 'Dalam Pengiriman');
  });
});
add('U03', 'UPW-AC-15 + reassignment rule: an assigned task cannot be taken over; no dispatcher power; no claim without the module permission', () => {
  reset(); const a = as('wayan.balik'), b2 = as('kadek.suriani'); clockIn(a); clockIn(b2);
  LG.verifyDriver(SPV(), a.user.emp || user('wayan.balik').emp, ['C'], 'tes'); LG.verifyDriver(SPV(), user('kadek.suriani').emp, ['C'], 'tes');
  ok(LG.claim(a, 'ORD-2610-141', { kind: 'op', veh: 'VH-01' }).ok, 'balik takes it');
  const r = LG.claim(b2, 'ORD-2610-141', { kind: 'op', veh: 'VH-02' }); eq(r.code, 'taken', 'second employee is told it is assigned');
  ok(/Supervisor/.test(r.msg[0]), 'reassignment goes through the supervisor');
  ok(!LG.claimable(b2, 'pickup').some(o => o.id === 'ORD-2610-141'), 'assigned task leaves the open queue');
  eq(LG.claim(a, 'ORD-2610-105', 'JF-05', { force: true, reason: 'x' }).code, 'taken', 'task of a Driver Master driver is not taken over');
  eq(LG.assign(a, 'ORD-2610-142', user('wayan.balik').emp, 'JF-05', { force: true, reason: 'x' }).code, 'noperm', 'no lg.dispatch: cannot assign others');
  const sales = X.resolve(X.USERS.filter(x => x.u === 'ayu')[0].id); eq(LG.canClaim(sales), false, 'no lg.drv.task: cannot claim'); eq(LG.claimable(sales).length, 0, 'no lg.drv.task: no queue'); eq(LG.claimCheck(sales, 'ORD-2610-142', 'JF-05').blocks[0][0], 'noperm', 'no lg.drv.task: blocked');
  ['prod.spv', 'lg.dispatch', 'dlv.dispatch', 'dlv.release', 'stg.qc'].forEach(p => ok(a.perms.indexOf(p) < 0, 'not granted ' + p));
});
add('U04', 'UPW-AC-04/08/09/10: one employee packs, sends to Storage & Staging, puts away and retrieves; every handover recorded separately', () => {
  reset(); const c = as('wayan.balik'), emp = user('wayan.balik').emp; clockIn(c);
  const p = PR.pack(c, 'B-2610-002', { pkgs: 2, label: 'qr' }); ok(p.ok, 'pack ' + JSON.stringify(p.msg || p.code)); eq(p.batch.pack.by, emp, 'Completed By = own account');
  eq(PR.directHandover(c, 'B-2610-002', {}).code, 'noperm', 'UPW-AC-11 Direct Handover stays Supervisor only');
  const s = PR.toStorage(c, 'B-2610-002', {}); ok(s.ok, 'to storage'); eq(s.ho.sender, emp, 'Submitted By');
  const ids = STG.waiting(c).filter(x => x.batch === 'B-2610-002').map(x => x.id); eq(ids.length, 2, 'both packages wait for Put Away (no skip of Storage & Staging)');
  const pa = STG.putAway(c, ids, 'RK-002'); ok(pa.ok, 'put away ' + JSON.stringify(pa.msg || pa.code));
  eq(PR.ho(s.ho.id).receiver, emp, 'Received By (Put Away) = same employee, separate record');
  let u = units(c).filter(x => x.b && x.b.id === 'B-2610-002')[0]; ok(u && u.racks.length === 1 && u.stored === 2, 'Storage Location shown');
  const rt = STG.retrieve(c, [ids[0]], 'Retrieval untuk pengiriman (tes)'); ok(rt.ok, 'retrieve');
  u = units(c).filter(x => x.b && x.b.id === 'B-2610-002')[0]; eq(u.retrieved, 1, 'retrieval visible in Dispatch & Delivery');
  const evs = PR.batch('B-2610-002').ev.map(e => e[0]); ['packed', 'ho.t3stg.sent', 'ho.t3stg'].forEach(k => ok(evs.indexOf(k) >= 0, 'event ' + k));
  eq(STG.ELIGIBLE.join(), 'packed,stg', 'Storage eligibility unchanged');
});
add('U05', 'UPW-AC-05/06: no mandatory Driver / Logistics Team wording in Production statuses, handover, screens', () => {
  eq(PR.STAGE.ho3l[0][0], 'Direct Handover · Menunggu Pelaksana', 'ho3l');
  eq(PR.STAGE.handed[0][0], 'Diterima Pelaksana Pengiriman', 'handed');
  ok(!/Driver|Logistics/.test(PR.HO_KIND.t3log.n[0]), 't3log name: ' + PR.HO_KIND.t3log.n[0]);
  ok(!/Logistics/.test(PR.PERMS['prod.ho3l'][0]), 'prod.ho3l label');
  eq(PR.DLV_STAGES.map(s => s[1][0]).join('|'), 'Menunggu Pengiriman|Tugas Diambil|Dalam Pengiriman|Diterima Pelanggan|Selesai', 'five stages');
  ['app/screens-prod.js', 'app/screens-prod2.js', 'app/screens-prod3.js', 'app/screens-prodws.js'].forEach(f => { const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); ok(!BAD.test(src), f + ' still has ' + (src.match(BAD) || [])[0]); });
  ok(/Logistik hari ini/.test(fs.readFileSync(path.join(__dirname, '..', 'app/screens-prodws.js'), 'utf8')), 'Logistics Overview (function name) kept');
});
add('U06', 'Stage mapping reuses existing statuses (no duplicate status); failed / partial / returned kept', () => {
  const S0 = PR.dlvStageOf;
  eq(S0(null, null), 'waiting'); eq(S0({ st: 'requested' }), 'waiting'); eq(S0({ st: 'assigned', trip: 'T' }), 'taken'); eq(S0({ st: 'ready', trip: 'T' }), 'taken');
  eq(S0({ st: 'ontheway', trip: 'T' }), 'moving'); eq(S0({ st: 'issue', trip: 'T' }), 'moving'); eq(S0({ st: 'completed', trip: 'T' }), 'received');
  eq(S0({ st: 'completed', trip: 'T' }, { st: 'delivered', rec: { acc: 'partial' } }), 'received', 'partial delivery = received, partial kept on JFDLV');
  eq(S0({ st: 'completed', trip: 'T' }, { st: 'completed' }), 'done'); eq(S0({ st: 'cancelled' }, { st: 'returned' }), 'waiting', 'returned waits again');
  reset(); ok(Object.keys(PR.STAGE).indexOf('waiting') < 0 && Object.keys(LG.ST || {}).indexOf('taken') < 0, 'no new stored status');
  const c = as('wayan.balik'), b1 = units(c).filter(x => x.b && x.b.id === 'B-2610-001')[0];
  eq(b1.custody, 'direct', 'Direct Handover packages flagged'); eq(b1.st, 'taken', 'seed: task of driver Ketut'); eq(b1.exec, 'EMP-002', 'Assigned Employee shown');
  ok(units(c).some(x => !x.b && x.racks.length), 'stored packages from earlier days listed with rack');
});
add('U07', 'UPW-AC-08/13/17: Direct Handover accepted by a Production employee under own name; history and legacy IDs kept', () => {
  reset(); const before = { drivers: LG.state().drivers.map(d => d.id).join(), orders: LG.state().orders.length, users: X.USERS.filter(u => (u.roles || []).some(r => r.k === 'driver')).length };
  const c = as('nyoman.lestari'), emp = user('nyoman.lestari').emp; clockIn(c);
  const rel = DL.relOfBatch('B-2610-001'); eq(PR.accept(c, PR.state().ho.filter(h => h.kind === 't3log' && h.st === 'waiting')[0].id).code, 'release', 'Delivery Release by supervisor still required');
  ok(DL.release(SPV(), rel.id, { reason: 'tes' }).ok, 'supervisor releases');
  const h = PR.state().ho.filter(x => x.kind === 't3log' && x.st === 'waiting')[0]; const r = PR.accept(c, h.id); ok(r.ok, 'accept ' + JSON.stringify(r.msg || r.code));
  eq(PR.ho(h.id).receiver, emp, 'Received By = own account'); eq(PR.batch('B-2610-001').stage, 'handed');
  eq(LG.state().drivers.map(d => d.id).join(), before.drivers, 'Driver Master unchanged'); ok(LG.state().orders.length >= before.orders, 'no order deleted');
  eq(X.USERS.filter(u => (u.roles || []).some(r => r.k === 'driver')).length, before.users, 'legacy driver accounts kept');
});
add('U08', 'UPW-AC-16: scope — only plant-scoped open tasks of today; another plant is not claimable', () => {
  reset(); const c = as('wayan.balik'); const x = Object.assign({}, c, { plants: ['PL-02'] });
  ok(LG.claimable(c).length > 0, 'PL-01 tasks visible'); eq(LG.claimable(x).length, 0, 'PL-02 account sees no PL-01 task');
  ok(LG.claimable(c).every(o => o.date === LG.TODAY && !o.trip), 'only open tasks of today');
});
add('U09', 'UPW-AC-14: Collaborative Task (Start / Join with own account) stays available next to Ambil Tugas', () => {
  if (!fs.existsSync(path.join(__dirname, '..', 'assets/js/jfos-task.js'))) { const e = new Error('JFTASK (Join Task) is in PR #36, not merged into beta'); e.blocked = true; throw e; }
  const TK = require(R + 'jfos-task.js'); ['start', 'join', 'pause', 'resume', 'leave'].forEach(f => eq(typeof TK[f], 'function', 'JFTASK.' + f));
  ok(fs.readFileSync(path.join(__dirname, '..', 'assets/js/jfos-logi.js'), 'utf8').indexOf('TASK.CLAIM') > 0, 'claim does not replace JFTASK');
});

let pass = 0, fail = 0, blocked = 0;
T.forEach(t => { try { t.fn(); pass++; console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { if (e.blocked) { blocked++; console.log('BLOCKED  ' + t.id + '  ' + t.n + '\n      ' + e.message); } else { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } } });
if (blocked) console.log(blocked + ' blocked by an unmerged dependency (not counted as passed)');
console.log(pass + '/' + T.length + ' passed');
process.exit(fail ? 1 : 0);
