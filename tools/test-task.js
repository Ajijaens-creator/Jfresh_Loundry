#!/usr/bin/env node
/* Runs the Personal Task Identity & Collaborative Task test cases (JFTASK, JF-FIX-PROD-003 / NP Production Revision v2.7).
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
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed'); return c; }
function cin(u) { const c = as(u); const r = A.clockIn(c, inside()); ok(r.ok, u + ' clock in: ' + (r.code || '')); return c; }
const RW = 'RCV-2610-013';
function startRcv() { reset(); at('2026-10-06 10:30'); const s = cin('santi'); const r = PR.rcvStart(s, RW, {}); ok(r.ok, 'rcvStart ' + (r.code || '')); return { s, t: TK.current('rcv', RW) }; }

add('TSK-AC-01', 'Dikerjakan Oleh = akun login (startBy santi EMP-150)', () => {
  const { t } = startRcv(); eq(PR.rcv(RW).startBy, 'EMP-150', 'startBy'); eq(t.startedBy, 'EMP-150', 'task startedBy'); eq(t.parts.length, 1); eq(t.parts[0].emp, 'EMP-150');
});
add('TSK-AC-02/14', 'Identitas lain (op=EMP-001) ditolak, tidak ada perubahan, diaudit', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi');
  const r = PR.rcvStart(s, RW, { op: 'EMP-001' }); eq(r.code, 'identity'); eq(PR.rcv(RW).st, 'waiting', 'record untouched'); eq(TK.tasks({ rec: RW }).length, 0, 'no task');
  ok(TK.auditLog({ ev: 'TASK.IDENTITY_REJECTED' }).some(e => e.by === 'EMP-150' && e.from === 'EMP-001'), 'audited');
  const { b, mach } = washable(); eq(PR.startWash(s, b.id, { mach, op: 'EMP-074' }).code, 'identity', 'wash'); ok(!PR.batch(b.id).run, 'no run');
  eq(PR.rcvStart(s, RW, { op: 'EMP-150' }).ok, true, 'own id accepted');
});
add('TSK-AC-03', 'Start Task tanpa Check In ditolak', () => {
  reset(); at('2026-10-06 10:30'); const y = as('yoga');
  eq(PR.rcvStart(y, RW, {}).code, 'clockin', 'engine start'); eq(TK.tasks({ rec: RW }).length, 0);
  const qb = PR.batches(['qc_q'])[0]; eq(TK.start(y, 'qc', qb.id).code, 'checkin', 'QC Start Task');
});
add('TSK-AC-04', 'Join Task tanpa Check In ditolak', () => {
  const { t } = startRcv(); eq(TK.join(as('yoga'), t.id).code, 'checkin'); eq(TK.task(t.id).parts.length, 1);
});
add('TSK-AC-05/06/07', 'Santi + Yoga + Putu join dengan akun masing-masing, satu Task ID, partisipasi terpisah', () => {
  const { t } = startRcv(); adv(5); ok(TK.join(cin('yoga'), t.id).ok, 'yoga'); adv(5); ok(TK.join(cin('putu'), t.id).ok, 'putu (akun lama prod1)');
  const x = TK.task(t.id); eq(x.parts.map(p => p.emp).join(), 'EMP-150,EMP-151,EMP-101', 'participants'); eq(TK.tasks({ rec: RW }).length, 1, 'one task for the record');
  eq(x.parts[1].joinAt, '2026-10-06 10:35', 'yoga join time'); ok(x.parts.every(p => p.st === 'active' && p.iv.length === 1), 'own intervals');
  eq(TK.join(cin('kasir'), t.id).code, 'noperm', 'kasir has no Receiving permission');
});
add('TSK-AC-10', 'Duplicate active participation dicegah', () => {
  const { s, t } = startRcv(); eq(TK.join(s, t.id).code, 'dup', 'starter'); const y = cin('yoga'); ok(TK.join(y, t.id).ok); eq(TK.join(y, t.id).code, 'dup', 'twice');
  eq(TK.task(t.id).parts.length, 2); ok(TK.leave(y, t.id).ok, 'leave'); ok(TK.join(y, t.id).ok, 'rejoin'); eq(TK.task(t.id).parts.length, 2, 'rejoin reuses the record'); eq(TK.task(t.id).parts[1].iv.length, 2, 'two intervals');
});
add('TSK-AC-16a', 'Langkah oleh non-peserta ditolak; peserta melanjutkan', () => {
  const { s } = startRcv(); const y = cin('yoga');
  eq(PR.rcvVerify(y, RW, { client: true, prop: true, bags: 3 }).code, 'join', 'not joined'); eq(PR.rcv(RW).st, 'receiving');
  ok(PR.rcvVerify(s, RW, { client: true, prop: true, bags: 3 }).ok, 'santi verifies'); eq(PR.rcv(RW).verBy, 'EMP-150');
});
add('TSK-07', 'Pause/Resume: jam produktif per orang, jeda tidak dihitung', () => {
  const { s, t } = startRcv(); const y = cin('yoga'); ok(TK.join(y, t.id).ok); adv(10); ok(TK.pause(s, t.id).ok, 'pause'); adv(20);
  eq(PR.rcvVerify(s, RW, { client: true, prop: true, bags: 3 }).code, 'paused', 'paused cannot act'); ok(TK.resume(s, t.id).ok, 'resume'); adv(10);
  eq(TK.productiveMinutes('EMP-150', '2026-10-06', '2026-10-06'), 20, 'santi 10+10'); eq(TK.productiveMinutes('EMP-151', '2026-10-06', '2026-10-06'), 40, 'yoga 40');
});
add('TSK-AC-08/09/12', 'Assignment supervisor tetap jalan, bukan kontribusi; reassignment mempertahankan progress & peserta', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok, 'start wash');
  const t = TK.current('wash', b.id); const y = cin('yoga'); ok(TK.join(y, t.id).ok); adv(15);
  const sp = as('saras'); ok(PR.spvAssign(sp, b.id, 'EMP-074', 'Bantu shift').ok, 'assign'); ok(PR.spvAssign(sp, b.id, 'EMP-075', 'Pindah tugas').ok, 'reassign');
  const x = TK.task(t.id); eq(x.assignedTo, 'EMP-075'); eq(x.assignHist.length, 2, 'history'); eq(x.assignHist[0].to, 'EMP-074'); eq(x.startedBy, 'EMP-150', 'starter kept');
  eq(x.parts.map(p => p.emp).join(), 'EMP-150,EMP-151', 'participants kept'); eq(PR.batch(b.id).stage, 'washing', 'progress kept'); eq(PR.batch(b.id).assignee, 'EMP-075', 'engine assignment');
  eq(TK.summary('EMP-075', '2026-10-06', '2026-10-06').participations, 0, 'assignment is not participation');
});
add('TSK-AC-11', 'Output fisik tidak dihitung ganda (3 peserta, qty sekali)', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok);
  const t = TK.current('wash', b.id); ok(TK.join(cin('yoga'), t.id).ok); ok(TK.join(cin('arta'), t.id).ok); adv(30);
  const kg = PR.batch(b.id).kg; ok(PR.startSpin(s, b.id, {}).ok, 'spin'); ok(PR.finishWash(s, b.id, {}).ok, 'finish'); const x = TK.task(t.id);
  eq(x.st, 'done'); eq(x.completedBy, 'EMP-150'); eq(x.qty, kg, 'qty once'); eq(TK.output('wash', '2026-10-06', '2026-10-06'), kg, 'workflow output = ' + kg + ' kg, not ' + kg * 3);
  ok(x.parts.every(p => p.st === 'done' && p.iv[0][1] != null), 'all closed'); eq(TK.productiveMinutes('EMP-071', '2026-10-06', '2026-10-06'), 30, 'arta own 30 min');
});
add('D-22', 'Non-peserta tidak bisa menyelesaikan; Supervisor bisa tanpa jadi peserta', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok); adv(20);
  const ar = cin('arta'); eq(PR.startSpin(ar, b.id, {}).code, 'join', 'arta cannot spin'); eq(PR.finishWash(ar, b.id, {}).code, 'join', 'arta not joined'); ok(PR.startSpin(as('saras'), b.id, {}).ok, 'supervisor spins'); ok(PR.finishWash(as('saras'), b.id, {}).ok, 'supervisor completes');
  const x = TK.tasks({ rec: b.id })[0]; eq(x.completedBy, 'EMP-021'); eq(TK.workedBy(x).join(), 'EMP-150', 'worked by stays santi');
});
add('D-22b', 'Keluarkan peserta hanya Supervisor + alasan, riwayat tetap', () => {
  const { s, t } = startRcv(); const y = cin('yoga'); ok(TK.join(y, t.id).ok); adv(10);
  eq(TK.remove(s, t.id, 'EMP-151', 'x').code, 'noperm', 'santi'); eq(TK.remove(as('saras'), t.id, 'EMP-151', '').code, 'reason');
  ok(TK.remove(as('saras'), t.id, 'EMP-151', 'Salah task').ok); const p = TK.task(t.id).parts[1]; eq(p.st, 'removed'); eq(p.iv.length, 1); eq(TK.productiveMinutes('EMP-151', '2026-10-06', '2026-10-06'), 10, 'history kept');
});
add('TSK-07b', 'Overlap dua tugas tidak dihitung dua kali', () => {
  const { s } = startRcv(); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok, 'second task at same time'); adv(30);
  eq(TK.productiveMinutes('EMP-150', '2026-10-06', '2026-10-06'), 30, '30, not 60');
});
add('TSK-AC-06b', 'Receiving & Sorting penuh: satu Task ID dari Start sampai Sorting selesai', () => {
  const { s, t } = startRcv(); const y = cin('yoga'); ok(TK.join(y, t.id).ok); adv(5);
  ok(PR.rcvVerify(y, RW, { client: true, prop: true, bags: 3 }).ok, 'verify by yoga'); ok(PR.rcvAccept(s, RW, {}).ok, 'accept by santi');
  const sc = PR.readScale(RW); ok(PR.weigh(y, RW, { gross: sc.gross, tare: sc.tare, auto: true, items: { bathtowel: 10 } }).ok, 'weigh');
  adv(10); const r = PR.rcv(RW); ok(PR.sortDone(s, RW, { cats: PR.suggestSort(r).cats }).ok, 'sort');
  const x = TK.task(t.id); eq(x.st, 'done'); eq(x.completedBy, 'EMP-150'); eq(x.qty, PR.rcv(RW).weigh.net); eq(TK.tasks({ rec: RW }).length, 1, 'one task');
  eq(PR.rcv(RW).verBy, 'EMP-151'); eq(PR.rcv(RW).rcvBy, 'EMP-150'); eq(PR.rcv(RW).weigh.by, 'EMP-151');
});
add('TSK-AC-13', 'QC & Packing: Start Task + Join, satu Task ID; tanpa Start tetap bisa (started = completed)', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const y = cin('yoga'); const q = PR.batches(['qc_q']);
  const st = TK.start(s, 'qc', q[0].id); ok(st.ok, 'start'); eq(TK.start(y, 'qc', q[0].id).code, 'dup'); ok(TK.join(y, st.task.id).ok);
  eq(PR.qcPass(y, q[0].id, { op: 'EMP-150' }).code, 'identity'); ok(PR.qcPass(y, q[0].id, {}).ok); const x = TK.task(st.task.id); eq(x.completedBy, 'EMP-151'); eq(x.parts.length, 2);
  if (q[1]) { ok(PR.qcPass(s, q[1].id, {}).ok, 'direct'); const z = TK.tasks({ rec: q[1].id })[0]; eq(z.startedBy, 'EMP-150'); eq(z.completedBy, 'EMP-150'); }
});
add('TSK-AC-12b', 'Pekerjaan seed yang sudah berjalan diadopsi dengan pelaksana tercatat', () => {
  reset(); at('2026-10-06 10:30'); const run = PR.batches(['washing'])[0]; ok(run, 'seed run'); const op0 = run.run.op; const t = TK.current('wash', run.id); eq(t.startedBy, op0); ok(t.seeded);
  const s = cin('santi'); eq(PR.finishWash(s, run.id, {}).code, 'join'); ok(TK.join(s, t.id).ok); ok(PR.startSpin(s, run.id, {}).ok); ok(PR.finishWash(s, run.id, {}).ok);
  const x = TK.task(t.id); eq(x.completedBy, 'EMP-150'); eq(TK.workedBy(x).join(), op0 + ',EMP-150', 'worked by: seed starter + santi');
});
add('TSK-AC-15', 'My Performance memakai participation records (kolaboratif, jam produktif, ikut serta)', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok);
  const t = TK.current('wash', b.id); ok(TK.join(cin('yoga'), t.id).ok); adv(45); ok(PR.startSpin(s, b.id, {}).ok); ok(PR.finishWash(s, b.id, {}).ok);
  const pf = W.performance(s, { p: 'today' }); eq(pf.overview.collaborativeTasks, 1); eq(pf.overview.productiveHours, 0.8, '45 min'); eq(pf.overview.participations, 1);
  eq(pf.workflows.filter(w => w.k === 'wash')[0].myJoined, 1); ok(!('productiveHours' in pf.pending) && !('collaborativeTasks' in pf.pending), 'no longer N/A');
  const py = W.performance(as('yoga'), { p: 'today' }); eq(py.overview.completedTasks, 0, 'yoga did not complete'); eq(py.overview.collaborativeTasks, 1, 'yoga collaborated'); eq(py.overview.productiveHours, 0.8);
  ok(W.myTasks(as('yoga')).active.length >= 0, 'my tasks still builds');
});
add('TSK-AC-16b', 'Handover antar workflow: identitas lain ditolak, diaudit', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); ok(PR.rcvStart(s, RW, {}).ok); const h = PR.state().ho.filter(x => x.st === 'waiting')[0];
  ok(h, 'a waiting handover'); eq(PR.accept(s, h.id, { op: 'EMP-001' }).code, 'identity', 'handover op refused');
  ok(TK.auditLog({ ev: 'TASK.IDENTITY_REJECTED' }).length === 1, 'audited once');
});

/* ----- JF-FIX-ARCH-006 · Global User Identity ----- */
add('GUI-AC-04', 'Kirim ke Washing & Drying: pengirim handover = akun login; identitas lain ditolak', () => {
  reset(); at('2026-10-06 10:30'); const y = cin('yoga'); const b = PR.batches(['ready'])[0]; ok(b, 'ready batch');
  eq(PR.send(y, b.id, { cond: 'good', op: 'EMP-001' }).code, 'identity', 'forged sender'); eq(PR.batch(b.id).stage, 'ready', 'nothing sent');
  ok(PR.send(y, b.id, { cond: 'good' }).ok, 'send'); const h = PR.state().ho.filter(x => x.batch === b.id && x.st === 'waiting').slice(-1)[0]; eq(h.sender, 'EMP-151', 'sender yoga');
});
add('GUI-AC-05', 'Audit penolakan mencatat User ID, Employee ID, aksi, record, waktu, portal', () => {
  reset(); at('2026-10-06 10:30'); const y = cin('yoga'); const b = PR.batches(['ready'])[0]; PR.send(y, b.id, { op: 'EMP-001' });
  const e = TK.auditLog({ ev: 'TASK.IDENTITY_REJECTED' })[0]; eq(e.uid, 'USR-151'); eq(e.by, 'EMP-151'); eq(e.from, 'EMP-001'); eq(e.reason, 'send'); eq(e.rec, b.id); ok(e.at, 'time'); ok('portal' in e && 'brand' in e && 'outlet' in e, 'context fields');
});
add('GUI-AC-10', 'Historical actor tetap: data lama tidak diganti akun yang sedang login', () => {
  reset(); at('2026-10-06 10:30'); const before = JSON.stringify(PR.state().batches.map(b => [b.id, (b.runs || []).map(r => r.op), b.qc && b.qc.by, b.pack && b.pack.by]));
  const hoBefore = JSON.stringify(PR.state().ho.map(h => [h.id, h.sender, h.receiver])); const s = cin('santi'); ok(PR.rcvStart(s, RW, {}).ok);
  const { b, mach } = washable(); ok(PR.startWash(s, b.id, { mach }).ok);
  const after = JSON.parse(JSON.stringify(PR.state().batches.map(x => [x.id, (x.runs || []).map(r => r.op), x.qc && x.qc.by, x.pack && x.pack.by])));
  JSON.parse(before).forEach((row, i) => { if (row[0] !== b.id) eq(JSON.stringify(after[i]), JSON.stringify(row), 'batch ' + row[0]); });
  eq(JSON.stringify(PR.state().ho.slice(0, JSON.parse(hoBefore).length).map(h => [h.id, h.sender, h.receiver])), hoBefore, 'handover history');
  ok(PR.state().batches.some(x => (x.runs || []).some(r => r.op && r.op !== 'EMP-150')), 'other actors still in history');
});
add('GUI-AC-02b', 'Checklist harian: dicatat atas akun login, identitas lain ditolak', () => {
  reset(); at('2026-10-06 10:30'); const s = cin('santi'); const fns = ['chkDo', 'chkIssue', 'chkSubmit', 'mntStart', 'accept', 'hoDiff', 'ready', 'pack', 'qcPass', 'qcFail', 'createBatch'];
  fns.forEach(n => eq(PR[n](s, 'X', { op: 'EMP-001' }).code, 'identity', n));
});

let fail = 0;
T.forEach(c => { try { c.fn(); console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { fail++; console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
