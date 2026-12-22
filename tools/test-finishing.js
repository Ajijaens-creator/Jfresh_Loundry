#!/usr/bin/env node
/* Runs the Finishing minimal-interaction & task persistence test cases (NP-JFRESH-PROD-FINISHING-IMPROVEMENT-001 v1.0).
   Every engine is installed in the same order as app/index.html, JFTASK last (after Global Attendance).
   Clock In photo/GPS are synthetic test evidence; work-location coordinates are set by the test only.
   In memory only (no network). Exit code 1 on failure. */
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
function cin(u) { const c = as(u); const r = A.clockIn(c, inside()); ok(r.ok, u + ' clock in: ' + (r.code || '')); return c; }
const FB = 'B-2610-005', HO = 'HO-2610-019';
// Finishing queue fixture: santi accepts Handover 2 of B-2610-005 (existing rule), batch moves to fin_q.
function toQueue() { reset(); at('2026-10-06 10:30'); const s = cin('santi'); const r = PR.accept(s, HO, {}); ok(r.ok, 'accept ' + (r.code || '')); eq(PR.batch(FB).stage, 'fin_q'); return s; }
function line() { return PR.finLines().filter(PR.machAvail)[0].id; }
function started() { const s = toQueue(); const r = PR.startFin(s, FB, { method: 'fold', line: line() }); ok(r.ok, 'startFin ' + (r.code || '')); return { s, t: TK.current('fin', FB) }; }
const finTasks = () => TK.tasks({ rec: FB }).filter(t => t.step === 'fin');
const snap = () => JSON.stringify([PR.state(), TK.tasks({ rec: FB })]);

add('AC-06', 'Start Task tanpa Check In ditolak, tidak ada task / perubahan', () => {
  toQueue(); const y = as('yoga'), s0 = snap(); eq(PR.startFin(y, FB, { method: 'fold', line: line() }).code, 'clockin'); eq(snap(), s0, 'unchanged'); eq(finTasks().length, 0);
});
add('AC-06b/19', 'Start Task: satu Task ID atas akun login; Start kedua ditolak (tidak ada task kedua)', () => {
  const { s, t } = started(); eq(t.startedBy, 'EMP-150'); eq(t.parts.length, 1); eq(PR.batch(FB).stage, 'finishing'); eq(PR.batch(FB).finDone, 0);
  eq(PR.startFin(s, FB, { method: 'fold', line: line() }).code, 'jump', 'second start'); eq(finTasks().length, 1, 'still one task');
});
add('AC-07/08/21/22', 'Progres opsional, kontrak kumulatif tetap: 20 lalu +15 = 35, tidak dihitung ganda', () => {
  const { s } = started(); const pcs = PR.batch(FB).pcs;
  ok(PR.finProgress(s, FB, 20).ok); ok(PR.finProgress(s, FB, 20 + 15).ok); eq(PR.batch(FB).finDone, 35, 'cumulative');
  eq(PR.finProgress(s, FB, pcs + 1).code, 'qty', 'over target refused'); eq(PR.batch(FB).finDone, 35); eq(finTasks().length, 1);
});
add('AC-09..13', 'Muat ulang dari penyimpanan (tutup/refresh/sleep): task, peserta, start tetap; tidak auto Leave/Pause/Complete', () => {
  const { s, t } = started(); adv(40); ok(PR.finProgress(s, FB, 12).ok);
  const before = JSON.stringify([PR.batch(FB), TK.current('fin', FB)]);
  PR.reload(); TK.reload();
  const after = JSON.stringify([PR.batch(FB), TK.current('fin', FB)]); eq(after, before, 'same state after re-read');
  const t2 = TK.current('fin', FB); eq(t2.id, t.id); eq(t2.st, 'active'); eq(t2.parts[0].st, 'active', 'not left / paused'); eq(PR.batch(FB).stage, 'finishing', 'not completed');
});
add('AC-14/15/17', 'Durasi dari timestamp tersimpan; Jeda tidak dihitung aktif (formula existing)', () => {
  const { s } = started(); const day = '2026-10-06'; const m0 = TK.productiveMinutes('EMP-150', day, day);
  adv(30); const t = TK.current('fin', FB); ok(TK.pause(s, t.id).ok); adv(20); ok(TK.resume(s, t.id).ok); adv(10);
  eq(TK.productiveMinutes('EMP-150', day, day) - m0, 40, '30 + 10 active, 20 paused excluded');
});
add('AC-20/34/35/37', 'Join tidak menggandakan peserta / output; Leave tetap; output dihitung sekali', () => {
  const { s, t } = started(); const y = cin('yoga'); ok(TK.join(y, t.id).ok); eq(TK.join(y, t.id).code, 'dup'); eq(TK.task(t.id).parts.length, 2);
  ok(TK.leave(y, t.id).ok); eq(TK.task(t.id).parts.filter(p => p.emp === y.employee.id)[0].st, 'left', 'yoga left, history kept'); eq(TK.task(t.id).parts.length, 2);
  const pcs = PR.batch(FB).pcs; ok(PR.finishFin(s, FB, { qty: pcs }).ok); eq(TK.output('fin', '2026-10-06', '2026-10-06'), pcs + 0 + TK.tasks({ st: 'done' }).filter(x => x.wf === 'fin' && x.rec !== FB).reduce((a, x) => a + (x.qty || 0), 0), 'output once');
  eq(TK.current('fin', FB).qty, pcs);
});
add('AC-23/24/26/27', 'Complete parsial: tanpa catatan ditolak; dengan catatan → qc_q, selisih jadi issue tinjauan, target tidak diasumsikan', () => {
  const { s } = started(); const pcs = PR.batch(FB).pcs, iss0 = PR.state().issues.length;
  eq(PR.finishFin(s, FB, { qty: pcs - 5 }).code, 'short'); eq(PR.batch(FB).stage, 'finishing');
  ok(PR.finishFin(s, FB, { qty: pcs - 5, note: 'Uji selisih' }).ok); const b = PR.batch(FB);
  eq(b.stage, 'qc_q'); eq(b.finQty, pcs - 5); eq(PR.state().issues.length, iss0 + 1, 'one count issue');
  ok(PR.state().issues.some(i => i.batch === FB && i.type === 'count'), 'count issue on batch');
});
add('AC-29/47/45/46', 'Complete dua kali ditolak; handover QC sekali; QC tidak otomatis lulus', () => {
  const { s } = started(); const pcs = PR.batch(FB).pcs; ok(PR.finishFin(s, FB, { qty: pcs }).ok); const ev = PR.batch(FB).ev.filter(e => e[0] === 'fin.end').length;
  eq(PR.finishFin(s, FB, { qty: pcs }).code, 'jump'); eq(PR.batch(FB).ev.filter(e => e[0] === 'fin.end').length, ev, 'no second fin.end');
  eq(TK.tasks({ rec: FB }).filter(t => t.step === 'fin' && t.st === 'done').length, 1, 'task completed once'); eq(PR.batch(FB).stage, 'qc_q'); ok(!PR.batch(FB).qc, 'no QC result');
});
add('AC-28', 'Durasi panjang tidak menyelesaikan task otomatis', () => { started(); adv(60 * 20); PR.tick(); eq(PR.batch(FB).stage, 'finishing'); eq(TK.current('fin', FB).st, 'active'); });
add('AC-31/32', 'Identitas pelaksana otomatis; op lain ditolak', () => {
  const { s } = started(); eq(PR.finishFin(s, FB, { qty: 1, op: 'EMP-001', note: 'x' }).code, 'identity'); eq(PR.batch(FB).stage, 'finishing');
});
add('AC-36', 'Reassignment menjaga task + progres', () => {
  const { s, t } = started(); ok(PR.finProgress(s, FB, 7).ok); const spv = Object.assign({}, s, { perms: s.perms.concat(['prod.spv']) });
  const r = PR.spvAssign(spv, FB, 'EMP-074', 'uji'); ok(r.ok, 'assign ' + (r.code || '')); const t2 = TK.current('fin', FB); eq(t2.id, t.id); eq(t2.assignedTo, 'EMP-074'); eq(t2.parts.length, 1, 'assignment is not participation'); eq(PR.batch(FB).finDone, 7);
});

let fail = 0;
T.forEach(c => { try { c.fn(); console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { fail++; console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
