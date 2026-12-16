#!/usr/bin/env node
/* NP-JFRESH-PROD-WASHING-001: engine checks behind the Washing & Drying machine-centric UI (Spinning step, machine
   lock, capacity, concurrency, Handover 2, Supervisor Release, rewash, existing utilization). In memory only. */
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
// Baseline before attendance installs (regression: only att.* perms may be added to existing roles).
X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const base = {}; X.USERS.forEach(u => { const c = X.resolve(u.id); if (c && c.ok) base[u.u] = { perms: c.perms.slice().sort(), nav: JSON.stringify(c.nav), landing: c.landing }; });
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const ORG = opt('jfos-org.js', m => m.install(C, X));
const STG = opt('jfos-storage.js', m => { m.install(C, X, PR); W.useStorage(m); });
X.USERS.forEach(u => { const c = X.resolve(u.id); if (c && c.ok) base[u.u] = { perms: c.perms.slice().sort(), nav: JSON.stringify(c.nav), landing: c.landing }; });
const A = require(R + 'jfos-att.js'); A.install(C, X, { PR, LG, DL, ORG });
W.useAttendance && W.useAttendance(A);
const TK = require(R + 'jfos-task.js'); TK.install(PR, A); W.useTasks(TK);
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
// Test pins for the demo only: plant PL-01 and outlet JF-001. Real pins are TBC (D-19).
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 8, 0);
function at(s) { clk = A.ms(s); }
function adv(min) { clk += min * 60000; }
// JF-FIX-PROD-004: the actual machines start "Belum diverifikasi"; a Supervisor releases them before work (BR-56).
function releaseMachines() { const spv = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } }; PR.state().mach.filter(m => m.mm === 2).forEach(m => { const r = PR.setMachine(spv, m.id, 'normal', 'Release awal (fixture tes)'); if (!r.ok) throw new Error('release ' + m.id + ': ' + r.code); }); }
function reset() { TK._reset(); PR._reset(); releaseMachines(); LG._reset && LG._reset(); DL._reset && DL._reset(); STG && STG._reset && STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); at('2026-10-06 08:00'); }
A._setClock(() => clk); PR._setClock(() => clk);
// Metres north of a pin: 1 deg latitude = 111194.9 m (sphere R 6371008.8).
function north(pin, m) { return { lat: PIN[pin][0] + m / 111194.93, lng: PIN[pin][1], acc: 8, at: '2026-10-06T08:00:00Z' }; }
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function ev(loc, gps, x) { return Object.assign({ loc: loc, photo: PHOTO, source: 'camera', cam: 'user', gps: gps }, x || {}); }
const inside = (loc) => ev(loc || 'PL-01', north(loc || 'PL-01', 10));
const washable = () => { let b = null, mach = null; PR.batches(['wash_q']).some(x => { const m = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (m) { b = x; mach = m.id; } return !!m; }); return { b, mach }; };

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed'); return c; }

function cin(u) { const c = as(u); const r = A.clockIn(c, inside()); ok(r.ok, u + ' clock in: ' + (r.code || '')); return c; }
add('WD-01', 'Spinning: hanya saat cuci berjalan, sekali, tercatat dengan akun dan jam; Selesai Spinning butuh Spinning', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable();
  eq(PR.startSpin(s, b.id, {}).code, 'jump', 'spin before wash refused');
  ok(PR.startWash(s, b.id, { mach }).ok, 'start'); adv(25);
  eq(PR.finishWash(s, b.id, {}).code, 'spin', 'finish without spin refused'); eq(PR.batch(b.id).stage, 'washing');
  ok(PR.startSpin(s, b.id, {}).ok, 'spin'); const r = PR.batch(b.id).run; eq(r.spin, '2026-10-06 10:55', 'spin time'); eq(r.spinBy, 'EMP-150', 'spin by');
  eq(PR.startSpin(s, b.id, {}).code, 'jump', 'spin twice refused');
  ok(PR.auditLog({ rec: b.id }).some(e => e.ev === 'SPINNING.STARTED'), 'audited');
  adv(6); ok(PR.finishWash(s, b.id, {}).ok, 'complete spinning'); eq(PR.batch(b.id).stage, 'dry_q');
  const run = PR.batch(b.id).runs.filter(x => x.k === 'wash').pop(); eq(run.end, '2026-10-06 11:01'); ok(PR.auditLog({ rec: b.id }).some(e => e.ev === 'SPINNING.COMPLETED'), 'completed audited');
});
add('WD-02', 'Satu mesin fisik: Washing baru ditolak saat mesin mencuci atau spinning; mesin dilepas setelah Selesai Spinning', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok);
  const other = PR.batches(['wash_q']).filter(x => x.id !== b.id && x.kg <= PR.machine(mach).cap)[0];
  if (other) eq(PR.startWash(s, other.id, { mach }).code, 'mach', 'busy while washing');
  ok(PR.startSpin(s, b.id, {}).ok); eq(PR.machine(mach).batch, b.id, 'still locked while spinning');
  if (other) eq(PR.startWash(s, other.id, { mach }).code, 'mach', 'busy while spinning');
  ok(PR.finishWash(s, b.id, {}).ok); eq(PR.machine(mach).batch, null, 'released'); eq(PR.machine(mach).st, 'normal');
});
add('WD-03', 'Dua akun memilih washer yang sama: hanya satu assignment', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'), y = cin('yoga');
  const ws = PR.washers().filter(w => PR.machAvail(w)).sort((a, c) => a.cap - c.cap); const list = PR.batches(['wash_q']).filter(x => x.kg <= ws[ws.length - 1].cap);
  const m = ws.filter(w => list.length >= 1 && list[0].kg <= w.cap)[0];
  const b1 = list[0]; let b2 = list[1];
  if (!b2) { const r0 = PR.batches(['dry_q'])[0]; b2 = null; }
  ok(PR.startWash(s, b1.id, { mach: m.id }).ok, 'first');
  if (b2) eq(PR.startWash(y, b2.id, { mach: m.id }).code, 'mach', 'second refused');
  eq(PR.state().mach.filter(x => x.batch === b1.id).length, 1, 'one machine for the batch');
  eq(PR.startWash(y, b1.id, { mach: m.id }).code, 'jump', 'same batch twice refused'); eq(PR.batch(b1.id).runs.length, 1, 'one run');
});
add('WD-04', 'Kapasitas Mesin Master berlaku: batch lebih berat dari mesin ditolak', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi');
  const heavy = PR.batches(['wash_q', 'ho12']).filter(x => x.kg > 30)[0] || PR.batch('B-2610-010');
  if (heavy.stage === 'ho12') { const h = PR.hoOpen('t1t2', heavy.id); ok(PR.accept(s, h.id, {}).ok, 'accept'); }
  eq(PR.startWash(s, heavy.id, { mach: 'MC-WM-01' }).code, 'overload', '48 kg on 18 kg refused'); eq(PR.batch(heavy.id).stage, 'wash_q');
});
add('WD-05', 'Mesin belum diverifikasi tidak bisa dipakai; staff tidak bisa Supervisor Release; supervisor bisa dengan alasan', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'), spv = as('saras'); const { b } = washable();
  PR.state().mach.find(m => m.id === 'MC-WM-02').st = 'unverified';
  eq(PR.startWash(s, b.id, { mach: 'MC-WM-02' }).code, 'mach', 'unverified refused');
  eq(PR.setMachine(s, 'MC-WM-02', 'normal', 'x').ok, false, 'staff release refused');
  eq(PR.setMachine(spv, 'MC-WM-02', 'normal', '').code, 'reason', 'reason required');
  ok(PR.setMachine(spv, 'MC-WM-02', 'normal', 'Cek fisik OK').ok, 'supervisor release'); ok(PR.startWash(s, b.id, { mach: 'MC-WM-02' }).ok, 'now usable');
});
add('WD-06', 'Dryer: hanya dari Menunggu Dryer, satu assignment, dilepas setelah selesai, batch Siap Finalisasi', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'), y = cin('yoga'); const { b, mach } = washable();
  eq(PR.startDry(s, b.id, { method: 'machine', mach: 'MC-DR-01' }).code, 'jump', 'dry before wash refused');
  ok(PR.startWash(s, b.id, { mach }).ok && PR.startSpin(s, b.id, {}).ok && PR.finishWash(s, b.id, {}).ok);
  const waited = PR.batch(b.id).ev.filter(e => e[0] === 'wash.end').pop(); ok(!!waited, 'waiting-for-dryer timestamp recorded');
  ok(PR.startDry(s, b.id, { method: 'machine', mach: 'MC-DR-01' }).ok, 'dry'); eq(PR.startDry(y, b.id, { method: 'machine', mach: 'MC-DR-02' }).code, 'jump', 'double start refused');
  const q = PR.batches(['dry_q'])[0]; if (q && q.kg <= 30) eq(PR.startDry(y, q.id, { method: 'machine', mach: 'MC-DR-01' }).code, 'mach', 'busy dryer refused');
  ok(PR.finishDry(s, b.id, { cond: 'ok' }).ok); eq(PR.finishDry(s, b.id, { cond: 'ok' }).code, 'jump', 'double finish refused');
  eq(PR.machine('MC-DR-01').batch, null, 'dryer released'); eq(PR.batch(b.id).stage, 'fin_ready');
});
add('WD-07', 'Handover 2: satu tindakan, tidak ganda, Finishing tidak dimulai otomatis', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'), y = cin('yoga'); const { b, mach } = washable();
  eq(PR.send(s, b.id, {}).code, 'jump', 'not ready refused');
  ok(PR.startWash(s, b.id, { mach }).ok && PR.startSpin(s, b.id, {}).ok && PR.finishWash(s, b.id, {}).ok && PR.startDry(s, b.id, { method: 'machine', mach: 'MC-DR-02' }).ok && PR.finishDry(s, b.id, {}).ok);
  ok(PR.send(s, b.id, {}).ok, 'sent'); eq(PR.send(y, b.id, {}).code, 'jump', 'second account refused');
  eq(PR.hoFor(b.id).filter(h => h.kind === 't2t3').length, 1, 'one handover'); eq(PR.batch(b.id).stage, 'ho23', 'waits for Finishing');
});
add('WD-08', 'Pelaksana = akun login; executor lain diabaikan/ditolak', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable();
  eq(PR.startWash(s, b.id, { mach, op: 'EMP-074' }).code, 'identity', 'other executor refused'); ok(PR.startWash(s, b.id, { mach }).ok);
  eq(PR.startSpin(s, b.id, { op: 'EMP-074' }).code, 'identity', 'spin other executor refused'); eq(PR.batch(b.id).run.op, 'EMP-150');
});
add('WD-09', 'Kolaborasi: non-peserta tidak bisa Mulai/Selesai Spinning; peserta bisa', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'), y = cin('yoga'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok);
  eq(PR.startSpin(y, b.id, {}).code, 'join', 'not joined'); const t = TK.current('wash', b.id); ok(TK.join(y, t.id).ok, 'join');
  ok(PR.startSpin(y, b.id, {}).ok, 'participant spins'); ok(PR.finishWash(y, b.id, {}).ok, 'participant completes');
  const x = TK.tasks({ rec: b.id })[0]; eq(x.qty, PR.batch(b.id).kg, 'kg counted once');
});
add('WD-10', 'Pemanfaatan mesin: definisi existing tidak berubah (menit berjalan ÷ menit sejak 06:00)', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok); adv(30); ok(PR.startSpin(s, b.id, {}).ok); adv(10);
  const live = PR.machinesLive(['washer']).filter(x => x.m.id === mach)[0]; const avail = Math.round((PR.now() - PR.ms('2026-10-06 06:00')) / 60000);
  eq(live.util, Math.min(100, Math.round(PR.runMinutes(mach) / avail * 100)), 'util formula'); eq(PR.runMinutes(mach), 40, 'wash + spin minutes counted once as machine time');
  eq(live.load, Math.round(b.kg / PR.machine(mach).cap * 100), 'load = kg / capacity');
});
add('WD-11', 'Cuci ulang dari QC: batch anak terhubung ke batch asal dan rework, histori asal tetap', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const b = PR.batch('B-2610-012'); eq(b.parent, 'B-2610-002'); const rw = PR.rw(b.rw); ok(rw && rw.child === b.id && rw.reason === 'noda', 'rework link');
  const p0 = JSON.stringify(PR.batch('B-2610-002').runs);
  ok(PR.startWash(s, b.id, { mach: 'MC-WM-01' }).ok && PR.startSpin(s, b.id, {}).ok && PR.finishWash(s, b.id, {}).ok, 'rewash'); eq(JSON.stringify(PR.batch('B-2610-002').runs), p0, 'parent history untouched');
});
add('WD-12', 'Tanpa input / pengurangan stok kimia: tidak ada transaksi inventory dari alur cuci', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); const keys = Object.keys(PR.state()).sort().join();
  ok(PR.startWash(s, b.id, { mach }).ok); eq(Object.keys(PR.state()).sort().join(), keys, 'no new store'); eq(typeof PR.batch(b.id).run.chem, 'string', 'chemical = program label');
});

let fail = 0;
T.forEach(c => { try { c.fn(); console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { fail++; console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
