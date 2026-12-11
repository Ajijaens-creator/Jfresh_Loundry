#!/usr/bin/env node
/* JF-FIX-PROD-008 Vehicle Master & Logistics Form Alignment v1.1 (demo, Beta only). VMA-AC-01..22.
   Same fixture as tools/test-unified-workflow.js (engines in app/index.html order; synthetic Clock In evidence).
   In memory only. Exit code 1 on failure. */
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
const finBefore = (() => { const s = F.state(); return ['exp', 'apays', 'pays', 'jv', 'cashTx', 'inv'].map(k => k + ':' + s[k].length).join(); })();
const OP = (veh) => ({ kind: 'op', veh }), PV = (owner, reason) => ({ kind: 'pv', owner, reason });
const emp = (u) => user(u).emp;
function busy(c, ord, veh) { const r = LG.claim(c, ord, OP(veh)); if (!r.ok) throw new Error('claim ' + ord + ' ' + veh + ': ' + JSON.stringify(r.msg || r.code)); return r; }
const OPEN = ['ORD-2610-141', 'ORD-2610-142', 'ORD-2610-143'];

add('V01', 'VMA-AC-01/02/03/16: Vehicle Master = 3 vehicles of Sheet "Motor" ("Nama — Plat"), no capacity invented; old demo vehicles kept as history and hidden', () => {
  reset(); const c = as('wayan.balik');
  const ops = LG.opVehicles(c);
  eq(ops.map(x => LG.vehName(x.v.id)).join(' | '), 'Scoopy Hitam — DK 1234 XX | Scoopy Putih — DK 9876 YY | Carry — DK 0000 ZZ', 'master list in sheet order');
  ok(ops.every(x => x.v.cap === null && x.v.src === 'Sheet Modul · Motor'), 'capacity not invented, source recorded');
  ['JF-01', 'JF-02', 'JF-03', 'JF-04', 'JF-05'].forEach(id => { const v = LG.vehicle(id); ok(v && v.legacy, id + ' kept as legacy (not deleted)'); ok(!ops.some(x => x.v.id === id), id + ' hidden from the selection'); });
  ok(LG.state().trips.some(t => /^JF-0/.test(t.veh)), 'historical trips still point to the old vehicles');
  eq(LG.vehicles().length, 8, 'VEHICLE-001 still lists all records (3 master + 5 history)');
  // dynamic: a vehicle added to the master shows without code change
  LG.state().vehicles.push({ id: 'VH-99', n: 'Tes', plate: 'DK 1 T', type: 'motor', cls: 'C', cap: null, maint: 'ok', plant: 'PL-01', master: true });
  ok(LG.opVehicles(c).some(x => x.v.id === 'VH-99'), 'selection follows the Vehicle Master data (not a hardcoded list)');
});
add('V02', 'VMA-AC-03/20: operational vehicles follow the outlet scope; only available vehicles can be allocated; no reason needed', () => {
  reset(); const c = as('wayan.balik'); clockIn(c);
  eq(LG.opVehicles(Object.assign({}, c, { plants: ['PL-02'] })).length, 0, 'other plant scope sees no PL-01 vehicle');
  ok(LG.setVehicle(SPV(), 'VH-01', 'repair', 'Rem blong (tes)').ok, 'supervisor marks VH-01 broken');
  eq(LG.vehStatus('VH-01').st, 'unavailable', 'breakdown = Unavailable'); ok(LG.vehStatus('VH-01').detail, 'breakdown is the detail');
  eq(LG.claim(c, OPEN[0], OP('VH-01')).code, 'maint', 'unavailable vehicle cannot be allocated');
  const r = LG.claim(c, OPEN[0], OP('VH-02')); ok(r.ok, 'operational claim without reason: ' + JSON.stringify(r.msg || r.code));
  eq(r.trip.vinfo.kind, 'op'); eq(r.trip.vinfo.reason, null, 'no reason stored for an operational vehicle');
  eq(LG.vehStatus('VH-02').st, 'inuse', 'In Use while the trip runs');
});
add('V03', 'VMA-AC-04/05/06/07: personal vehicle list = staff working now (open Check In), "Motor <Nama>", no plate / capacity', () => {
  reset(); const a = as('wayan.balik'), b = as('kadek.suriani'), d = as('andika.yasa');
  eq(LG.pvOptions(a).length, 0, 'nobody checked in: no personal vehicle');
  clockIn(a); clockIn(b);
  eq(LG.pvOptions(a).map(x => x.n).sort().join(' | '), ['Motor Kadek Suriani', 'Motor Ni Wayan Balik'].sort().join(' | '), 'names follow the owners working now');
  ok(!LG.pvOptions(a).some(x => x.owner === emp('andika.yasa')), 'staff not checked in is not offered');
  const v = LG.vehicle(LG.PV + emp('kadek.suriani')); eq(v.plate, '', 'no plate'); eq(v.cap, null, 'no capacity'); ok(v.personal, 'personal');
  ok(!LG.state().vehicles.some(x => x.personal || /^PV-/.test(x.id)), 'a personal vehicle is not stored as a company vehicle');
  clockIn(d); ok(LG.pvOptions(a).some(x => x.owner === emp('andika.yasa')), 'after Check In the staff appears');
  clk += 30 * 60000; ok(A.clockOut(b, { loc: 'PL-01', photo: PHOTO, source: 'camera', cam: 'user', gps: { lat: PIN['PL-01'][0], lng: PIN['PL-01'][1], acc: 8, at: '2026-10-06T09:30:00Z' } }).ok, 'suriani clocks out');
  ok(!LG.pvOptions(a).some(x => x.owner === emp('kadek.suriani')), 'after Clock Out no new choice of her motorbike');
 
  eq(LG.claim(a, OPEN[0], PV(emp('kadek.suriani'), 'inuse')).code, 'owner', 'engine refuses an owner who is not working');
});
add('V04', 'VR-AC-01..09 (v1.3): exactly 5 confirmed reasons, required for a personal vehicle only, each usable, stored on the usage record; old records kept', () => {
  const NAMES = ['Kendaraan operasional sedang digunakan', 'Kendaraan operasional rusak / dalam perawatan', 'Kendaraan operasional tidak tersedia di outlet', 'Searah perjalanan karyawan', 'Kebutuhan operasional mendesak'];
  eq(Object.keys(LG.PV_REASONS).length, 5, 'exactly five reasons'); eq(Object.keys(LG.PV_REASONS).map(k => LG.PV_REASONS[k][0]).join(' | '), NAMES.join(' | '), 'names as confirmed, in order');
  ok(!Object.keys(LG.PV_REASONS).some(k => /lain|other/i.test(k + LG.PV_REASONS[k][0])), 'no "Lainnya"');
  eq(LG.PV_REASONS.inuse[0], NAMES[0]); eq(LG.PV_REASONS.broken[0], NAMES[1], 'v1.1 keys keep their meaning for stored history');
  Object.keys(LG.PV_REASONS).forEach((k, i) => {
    reset(); const a = as('wayan.balik'), b = as('kadek.suriani'); clockIn(a); clockIn(b); const o = emp('kadek.suriani');
    if (!i) { eq(LG.claim(a, OPEN[0], PV(o, '')).code, 'reason', 'reason required'); eq(LG.claim(a, OPEN[0], PV(o, 'lainnya')).code, 'reason', 'no other / free text'); }
    ok(LG.opVehicles(a).every(x => x.s.st === 'available'), 'fleet fully available (no restriction any more)');
    const r = LG.claim(a, OPEN[0], PV(o, k)); ok(r.ok, k + ' usable: ' + JSON.stringify(r.msg || r.code));
    eq(r.trip.vinfo.reason, k, k + ' stored on the trip'); eq(LG.vehUsage({ owner: o })[0].reason, k, k + ' stored on the usage record');
    ok(LG.state().audit.some(x => x.ev === 'VEHICLE.USE' && x.reason === NAMES[i]), k + ' audited with its name');
  });
  reset(); const a = as('wayan.balik'); clockIn(a);
  const ck = LG.claimCheck(a, OPEN[0], { kind: 'op', veh: 'VH-01', reason: 'urgent' }); eq(ck.blocks.length, 0, 'operational selection never asks for a reason');
  ok(LG.claim(a, OPEN[0], { kind: 'op', veh: 'VH-01', reason: 'urgent' }).ok); eq(LG.vehUsage({ exec: emp('wayan.balik') })[0].reason, null, 'no reason stored for an operational vehicle');
  LG.state().vhUse.push({ trip: 'TRP-OLD', ord: 'ORD-OLD', veh: 'PV-EMP-171', kind: 'pv', owner: 'EMP-171', exec: 'EMP-170', reason: 'broken', at: '2026-10-05 10:00' });
  ok(LG.vehUsage({ owner: 'EMP-171' }).some(u => u.reason === 'broken'), 'historical reason record kept and still readable');
});
add('V05', 'VMA-AC-11/12/13/14: owner and executor stored apart; contribution = executor; usage history kept; no reimbursement; no supervisor approval per trip', () => {
  reset(); const a = as('wayan.balik'), b = as('kadek.suriani'); clockIn(a); clockIn(b);
  ok(LG.setVehicle(SPV(), 'VH-01', 'repair', 'Mogok (tes)').ok && LG.setVehicle(SPV(), 'VH-02', 'repair', 'Ban bocor (tes)').ok && LG.setVehicle(SPV(), 'VH-03', 'repair', 'Servis (tes)').ok, 'fleet broken');
  const auditN = LG.state().audit.length;
  const r = LG.claim(a, OPEN[0], PV(emp('kadek.suriani'), 'broken')); ok(r.ok, 'claim with Motor Kadek Suriani: ' + JSON.stringify(r.msg || r.code));
  eq(r.trip.drv, emp('wayan.balik'), 'Actual Executor = signed-in account'); eq(r.trip.vinfo.owner, emp('kadek.suriani'), 'Vehicle Owner stored apart'); eq(r.trip.vinfo.exec, emp('wayan.balik'));
  eq(r.trip.vinfo.kind, 'pv'); eq(r.trip.vinfo.reason, 'broken'); eq(LG.vehName(r.trip.veh), 'Motor Kadek Suriani');
  eq(LG.vehUsage({ owner: emp('kadek.suriani') }).length, 1, 'usage history kept');
  ok(LG.state().audit.slice(0, LG.state().audit.length - auditN).some(x => x.ev === 'VEHICLE.USE'), 'VEHICLE.USE audited');
  const s = LG.startTrip(a, OPEN[0]); ok(s.ok, 'starts immediately, no per-trip supervisor approval: ' + JSON.stringify(s.msg || s.code));
  eq(LG.order(OPEN[0]).ev.filter(e => e[0] === 'ontheway').pop()[2], emp('wayan.balik'), 'Started By = executor');
  ok(!LG.state().trips.some(t => t.drv === emp('kadek.suriani')), 'owner gets no trip / task contribution');
  ok(!LG.ownsOrder(b, LG.order(OPEN[0])), 'owner does not own the task');
  eq(['exp', 'apays', 'pays', 'jv', 'cashTx', 'inv'].map(k => k + ':' + F.state()[k].length).join(), finBefore, 'no expense, payable, payment or journal created');
  ok(!/reimburs|allowance|tunjangan/i.test(fs.readFileSync(path.join(__dirname, '..', 'assets/js/jfos-logi.js'), 'utf8').split('JF-FIX-PROD-008')[1].replace(/no reimbursement|tanpa plat, kapasitas, penggantian biaya atau tunjangan/gi, '')), 'no reimbursement logic in the claim engine');
});
add('V06', 'VMA-AC-15: conflicting allocations prevented (same operational vehicle, same personal-vehicle owner)', () => {
  reset(); const a = as('wayan.balik'), b = as('kadek.suriani'), d = as('andika.yasa'); clockIn(a); clockIn(b); clockIn(d);
  busy(a, OPEN[0], 'VH-01');
  eq(LG.claim(b, OPEN[1], OP('VH-01')).code, 'vehDouble', 'VH-01 in use by Balik');
  ['VH-01', 'VH-02', 'VH-03'].forEach(v => LG.setVehicle(SPV(), v, v === 'VH-01' ? 'ok' : 'repair', 'tes'));
  const r1 = LG.claim(b, OPEN[1], PV(emp('andika.yasa'), 'inuse')); ok(r1.ok, 'Suriani uses Motor Putu Andika: ' + JSON.stringify(r1.msg || r1.code));
  eq(LG.claim(d, OPEN[2], PV(emp('andika.yasa'), 'inuse')).code, 'vehDouble', 'the same owner motorbike cannot be used twice at the same time');
  ok(!LG.pvOptions(d).some(x => x.owner === emp('andika.yasa') && x.s.st === 'available'), 'owner motorbike in use is not offered as available');
});
add('V07', 'VMA-AC-17/18: Pickup and Delivery use the same vehicle source and the same rules; no Driver role needed', () => {
  reset(); const a = as('wayan.balik'); clockIn(a);
  const l = DL.dispatchLink(SPV(), 'DLV-2610-011'); ok(l.ok, 'dispatch link');
  eq(LG.order(l.ord).kind, 'delivery');
  eq(LG.claim(a, l.ord, 'JF-05').code, 'veh', 'delivery: old demo vehicle refused too');
  ok(LG.claim(a, l.ord, OP('VH-03')).ok, 'delivery claim with the master vehicle (Carry), no SIM asked');
  ok(!(a.roles || []).some(x => (x.k || x) === 'driver'), 'no Driver role');
});
add('V08', 'SIM-AC-01..05 (v1.2): no SIM input, verification, warning or block anywhere in Pickup / Delivery (frontend and engine)', () => {
  reset(); const a = as('wayan.balik'), b = as('kadek.suriani'); clockIn(a); clockIn(b);
  const ck = LG.claimCheck(a, OPEN[0], OP('VH-03')); eq(ck.blocks.length + ck.warns.length, 0, 'no SIM data on record: claim not blocked or warned (any vehicle)');
  ok(LG.claim(a, OPEN[0], OP('VH-03')).ok, 'claim'); ok(LG.startTrip(a, OPEN[0]).ok, 'departure not blocked by missing SIM data');
  ok(!LG.checkAssign(OPEN[1], emp('kadek.suriani'), 'VH-02').warns.some(w => w[0] === 'license'), 'dispatcher: no SIM warning, no reason demanded for it');
  ok(LG.assign(SPV(), OPEN[1], emp('kadek.suriani'), 'VH-02', {}).ok || LG.assign(SPV(), OPEN[1], emp('kadek.suriani'), 'VH-02', { force: true, reason: 'shift' }).ok, 'dispatcher assign works');
  ok(LG.startTrip(b, OPEN[1]).ok, 'assigned Production employee departs without SIM data');
  ['verifyDriver', 'eligibleFor', 'eligibility', 'LIC', 'eligMsg'].forEach(k => eq(LG[k], undefined, 'engine has no ' + k));
  ok(LG.opVehicles(a).every(x => x.v.cls === undefined), 'no licence class on vehicles');
  const files = ['app/screens-prod2.js', 'app/screens-logi.js', 'app/screens-logi2.js', 'app/screens-logi3.js', 'assets/js/jfos-logi.js', 'assets/js/jfos-help-data.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  ok(!/Verifikasi SIM|Golongan SIM|Nomor SIM|Foto SIM|Kelayakan mengemudi|Kelayakan Mengemudi|SIM C \(motor\)|SIM A \(mobil\)/.test(files), 'no SIM wording in the UI / help');
  ok(!/'license'/.test(fs.readFileSync(path.join(__dirname, '..', 'assets/js/jfos-logi.js'), 'utf8')), 'no license block / warning code in the engine');
});
add('V09', 'VMA-AC-20 / SIM-AC-12: RBAC unchanged: only lg.dispatch changes vehicle status; no claim without lg.drv.task', () => {
  reset(); const a = as('wayan.balik'), sales = X.resolve(X.USERS.filter(x => x.u === 'ayu')[0].id);
  eq(LG.setVehicle(a, 'VH-01', 'repair', 'x').code, 'noperm', 'production cannot change vehicle status');
  eq(LG.claimCheck(sales, OPEN[0], OP('VH-01')).blocks[0][0], 'noperm', 'no lg.drv.task: blocked');
  ['lg.dispatch', 'prod.spv', 'dlv.release'].forEach(p => ok(a.perms.indexOf(p) < 0, 'not granted ' + p));
});
add('V10', 'VMA-AC-21/22: UI wiring present (form fields, reset on type change), no new menu, demo store only', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app/screens-prod2.js'), 'utf8'), cd = src.slice(src.indexOf('function claimDlg'), src.indexOf('P.claimDlg = claimDlg'));
  ['Nama Pelanggan', 'Nota / Order Ref', 'Jadwal', 'Jumlah', 'Jenis Kendaraan', 'Pilihan Kendaraan', 'Alasan Menggunakan Kendaraan Pribadi', 'Pelaksana dicatat otomatis', 'Ambil Tugas'].forEach(k => ok(cd.indexOf(k) >= 0, 'form shows ' + k));
  ok(/id="cl8-pv" hidden/.test(cd), 'reason block hidden until Kendaraan Pribadi'); ok(/irrelevant selection and the reason are reset/.test(cd), 'reset on type change');
  ok(cd.indexOf("inp('reason'") < 0, 'no free-text reason');
  const logi = fs.readFileSync(path.join(__dirname, '..', 'assets/js/jfos-logi.js'), 'utf8');
  ok(!/supabase|fetch\(|XMLHttpRequest/i.test(logi), 'engine has no backend / network call (demo localStorage only)');
});

let pass = 0, fail = 0;
T.forEach(t => { try { t.fn(); pass++; console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } });
console.log(pass + '/' + T.length + ' passed');
process.exit(fail ? 1 : 0);
