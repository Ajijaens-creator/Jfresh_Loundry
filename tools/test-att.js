#!/usr/bin/env node
/* Runs the Global Attendance (JFATT, JF-IMP-ATT-001 / JF-NP-ATT-001) test cases. The engine is installed after
   every existing engine in the same order as app/index.html. Camera photo and GPS are synthetic test evidence
   injected here (the engine never invents them); work-location coordinates are set by the test only.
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

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
// Test pins for the demo only: plant PL-01 and outlet JF-001. Real pins are TBC (D-19).
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 8, 0);
function at(s) { clk = A.ms(s); }
function adv(min) { clk += min * 60000; }
// JF-FIX-PROD-004: the actual machines start "Belum diverifikasi"; a Supervisor releases them before work (BR-56).
function releaseMachines() { const spv = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } }; PR.state().mach.filter(m => m.mm === 2).forEach(m => { const r = PR.setMachine(spv, m.id, 'normal', 'Release awal (fixture tes)'); if (!r.ok) throw new Error('release ' + m.id + ': ' + r.code); }); }
function reset() { PR._reset(); releaseMachines(); LG._reset && LG._reset(); DL._reset && DL._reset(); STG && STG._reset && STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); at('2026-10-06 08:00'); }
A._setClock(() => clk);
// Metres north of a pin: 1 deg latitude = 111194.9 m (sphere R 6371008.8).
function north(pin, m) { return { lat: PIN[pin][0] + m / 111194.93, lng: PIN[pin][1], acc: 8, at: '2026-10-06T08:00:00Z' }; }
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function ev(loc, gps, x) { return Object.assign({ loc: loc, photo: PHOTO, source: 'camera', cam: 'user', gps: gps }, x || {}); }
const inside = (loc) => ev(loc || 'PL-01', north(loc || 'PL-01', 10));
const washable = () => { let b = null, mach = null; PR.batches(['wash_q']).some(x => { const m = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (m) { b = x; mach = m.id; } return !!m; }); return { b, mach }; };

add('A01', 'ABR-01 / ATT-AC-01/02: every internal active account is eligible; clients are not', () => {
  ['santi', 'yoga', 'made', 'ketut', 'saras', 'budi', 'ayu', 'aji', 'putu', 'kasir', 'ratna', 'dewi'].forEach(u => ok(A.eligible(as(u)), u + ' eligible'));
  ok(!A.eligible(as('sari.grandvista')), 'client not eligible');
  eq(A.clockIn(as('sari.grandvista'), inside()).code, 'noemp', 'client clock in refused');
});
add('A02', 'Regression: existing roles keep perms, menus and landing; only att.* added', () => {
  Object.keys(base).forEach(u => {
    const c = as(u), now = c.perms.filter(p => !/^att\./.test(p)).sort();
    eq(JSON.stringify(now), JSON.stringify(base[u].perms), u + ' perms');
    eq(JSON.stringify(c.nav), base[u].nav, u + ' nav'); eq(c.landing, base[u].landing, u + ' landing');
  });
});
add('A03', 'D-18: Human Growth demo role ratna has att.admin and the two attendance screens', () => {
  const c = as('ratna'); eq(c.roleKey, 'hg', 'role'); eq(c.landing, 'ATT-ADM-001', 'landing');
  ['att.self', 'att.view.team', 'att.correct', 'att.admin'].forEach(p => ok(c.perms.indexOf(p) >= 0, p));
  ok(X.canScreen(c, 'ATT-ADM-001') && X.canScreen(c, 'ATT-001'), 'screens'); ok(!X.canScreen(as('santi'), 'ATT-ADM-001'), 'production cannot open admin');
  ok(X.canScreen(as('santi'), 'ATT-001'), 'production opens own attendance');
});
add('B01', 'ABR-03 / D-16: locations come from placement + user plants; no coordinates are invented', () => {
  reset(); eq(A.locations(as('santi')).map(l => l.id).join(','), 'JF-001,PL-01', 'santi');
  eq(A.locations(as('yoga')).map(l => l.id).join(','), 'JF-001,PL-01', 'yoga (demo example placement JF-001)');
  A.COORDS = {}; A.locations(as('santi')).forEach(l => { eq(l.lat, null, l.id + ' lat'); eq(l.lng, null, l.id + ' lng'); });
});
add('B02', 'ATT-AC-15/16: 50.0 m is inside, 50.1 m is outside and needs a reason', () => {
  reset(); const c = as('santi');
  let v = A.check(c, ev('PL-01', north('PL-01', 50.0))); ok(v.ok && !v.outside, 'inside at 50 m: ' + JSON.stringify(v));
  v = A.check(c, ev('PL-01', north('PL-01', 50.1))); eq(v.code, 'reason', 'outside without reason'); ok(v.outside, 'flag outside');
  v = A.check(c, ev('PL-01', north('PL-01', 50.1), { reason: 'Antar barang ke hotel' })); ok(v.ok && v.outside && v.reason, 'outside with reason');
});
add('B03', 'ATT-AC-19: a location without coordinates is never defaulted; it needs a reason and is flagged', () => {
  reset(); A.COORDS = {}; const c = as('santi');
  eq(A.clockIn(c, inside()).code, 'reason', 'reason needed'); eq(A.state().sessions.length, 0, 'no record');
  const r = A.clockIn(c, ev('PL-01', north('PL-01', 0), { reason: 'Koordinat lokasi belum ada' }));
  ok(r.ok, 'clock in'); eq(r.session.in.noCoord, true, 'noCoord'); eq(r.session.in.dist, null, 'no distance');
});
add('B04', 'ABR-11/14, ATT-AC-09/13/50: gallery, missing photo, missing GPS or location fail with no record', () => {
  reset(); const c = as('santi');
  eq(A.clockIn(c, Object.assign(inside(), { source: 'gallery' })).code, 'gallery', 'gallery');
  eq(A.clockIn(c, Object.assign(inside(), { photo: null })).code, 'photo', 'no photo');
  eq(A.clockIn(c, Object.assign(inside(), { cam: null })).code, 'photo', 'no camera');
  eq(A.clockIn(c, Object.assign(inside(), { gps: null })).code, 'gps', 'no gps');
  eq(A.clockIn(c, Object.assign(inside(), { gps: { lat: null, lng: null, acc: 5 } })).code, 'gps', 'null gps');
  eq(A.clockIn(c, Object.assign(inside(), { loc: 'PL-02' })).code, 'location', 'unauthorized location');
  eq(A.state().sessions.length, 0, 'nothing saved');
});
add('C01', 'ATT-AC-04/05/21: Clock In opens one session; a second Clock In is refused', () => {
  reset(); const c = as('santi'), r = A.clockIn(c, inside());
  ok(r.ok, 'clock in'); eq(r.session.st, 'open', 'open'); eq(r.session.inAt, '2026-10-06 08:00', 'plant clock time');
  ok(r.session.in.photo && r.session.in.lat != null, 'photo + gps kept');
  eq(A.status(c).state, 'working', 'status working'); eq(A.clockIn(c, inside()).code, 'open', 'duplicate refused');
});
add('C02', 'ATT-AC-22/23/29: multiple sessions per day; the gap between them is not counted', () => {
  reset(); const c = as('santi');
  ok(A.clockIn(c, inside()).ok); adv(120); ok(A.clockOut(c, inside()).ok, 'out 1');
  adv(60); ok(A.clockIn(c, inside('JF-001')).ok, 'in 2 at outlet'); adv(90); ok(A.clockOut(c, inside('JF-001')).ok, 'out 2');
  const h = A.hours('EMP-150', '2026-10-06', '2026-10-06'); eq(h.sessions, 2, 'sessions'); eq(h.minutes, 210, '120 + 90, gap excluded'); eq(h.attendanceHours, 3.5, 'hours');
  eq(A.status(c).state, 'out', 'status out'); eq(A.status(c).today.length, 2, 'two today');
});
add('C03', 'ATT-AC-03: switching role / portal / plant does not close or change the session', () => {
  reset(); const s1 = as('saras'); ok(A.clockIn(s1, inside()).ok, 'in');
  const s2 = Object.assign({}, as('saras'), { roleKey: 'qc', plant: 'PL-02' });
  eq(A.status(s2).state, 'working', 'still working after switch'); eq(A.mine(s2).length, 1, 'same session');
});
add('D01', 'D-17 / ABR-07 / ATT-AC-26: a production task cannot start before Clock In; nothing changes', () => {
  reset(); const c = as('santi'), { b, mach } = washable(); ok(b, 'washable batch');
  const before = JSON.stringify(PR.batch(b.id)), r = PR.startWash(c, b.id, { mach });
  eq(r.code, 'clockin', 'refused'); eq(JSON.stringify(PR.batch(b.id)), before, 'batch unchanged');
  ok(A.clockIn(c, inside()).ok, 'clock in'); ok(PR.startWash(c, b.id, { mach }).ok, 'starts after clock in');
});
add('D02', 'D-17: legacy operator / prod roles and driver are gated too', () => {
  reset(); const { b, mach } = washable();
  eq(PR.startWash(as('putu'), b.id, { mach }).code, 'clockin', 'prod1 gated');
  const o = LG.state().orders.filter(x => x.drv === 'EMP-002' && ['assigned', 'ready'].indexOf(x.st) >= 0)[0];
  if (o) eq(LG.startTrip(as('ketut'), o.id).code, 'clockin', 'driver gated');
  ok(A.requireClockIn(as('sari.grandvista')) === null, 'client action not gated');
});
add('E01', 'ABR-09 / ATT-AC-27/28: Clock Out is blocked while a task is active, and allowed after it ends', () => {
  reset(); const c = as('santi'), { b, mach } = washable();
  ok(A.clockIn(c, inside()).ok); ok(PR.startWash(c, b.id, { mach }).ok, 'wash');
  const r = A.clockOut(c, inside()); eq(r.code, 'tasks', 'blocked'); eq(r.tasks[0].rec, b.id, 'task listed'); eq(A.status(c).state, 'working', 'still open');
  ok(PR.startSpin(c, b.id, {}).ok && PR.finishWash(c, b.id, {}).ok, 'finish'); adv(30); ok(A.clockOut(c, inside()).ok, 'clock out after finish');
});
add('E02', 'No automatic Clock Out and no Clock Out without an open session', () => {
  reset(); const c = as('yoga'); eq(A.clockOut(c, inside()).code, 'notopen', 'nothing open');
  ok(A.clockIn(c, inside()).ok); adv(60 * 20); eq(A.status(c).state, 'working', 'still open after 20 h');
});
add('F01', 'ABR-06 / ATT-AC-34..38: HG corrects with reason; original kept; self-correction refused', () => {
  reset(); const s = as('santi'), hg = as('ratna');
  ok(A.clockIn(s, inside()).ok); adv(240); const o = A.clockOut(s, inside()); ok(o.ok);
  eq(A.correct(hg, o.session.id, { inAt: '2026-10-06 07:30' }).code, 'corrReason', 'reason required');
  const r = A.correct(hg, o.session.id, { inAt: '2026-10-06 07:30', reason: 'Lupa Clock In, konfirmasi supervisor' });
  ok(r.ok, 'corrected'); eq(r.session.dur, 270, 'new duration'); eq(r.session.corr[0].prev.inAt, '2026-10-06 08:00', 'original kept');
  ok(r.session.in.photo && r.session.in.at === '2026-10-06 08:00', 'original evidence untouched');
  eq(A.correct(s, o.session.id, { inAt: '2026-10-06 07:00', reason: 'x' }).code, 'noperm', 'production cannot correct');
  ok(A.clockIn(hg, inside()).ok); adv(60); const own = A.clockOut(hg, inside()); ok(own.ok);
  eq(A.correct(hg, own.session.id, { inAt: '2026-10-06 11:00', reason: 'x' }).code, 'scope', 'no self-correction');
  ok(A.auditLog(hg).some(a => a.ev === 'ATT.CORRECT'), 'audit');
});
add('F02', 'Corrections cannot create overlaps or reversed times; open sessions are not corrected', () => {
  reset(); const s = as('santi'), hg = as('ratna');
  ok(A.clockIn(s, inside()).ok); adv(60); const a = A.clockOut(s, inside()).session; adv(60);
  ok(A.clockIn(s, inside()).ok); adv(60); const b = A.clockOut(s, inside()).session;
  eq(A.correct(hg, b.id, { inAt: '2026-10-06 08:30', reason: 'x' }).code, 'order', 'overlap refused');
  eq(A.correct(hg, a.id, { outAt: '2026-10-06 07:00', reason: 'x' }).code, 'order', 'out before in refused');
  ok(A.clockIn(s, inside()).ok); const open = A.status(s).open;
  eq(A.correct(hg, open.id, { inAt: '2026-10-06 10:00', reason: 'x' }).code, 'corrOpen', 'open not corrected');
});
add('F03', 'Scope: supervisor sees own plants, owner and HG see all; production sees only own', () => {
  reset(); ok(A.clockIn(as('santi'), inside()).ok); ok(A.clockIn(as('dewi'), inside()).ok);
  eq(A.team(as('santi')).length, 0, 'production has no team view'); eq(A.mine(as('santi')).length, 1, 'own');
  eq(A.team(as('ratna')).length, 2, 'HG all'); eq(A.team(as('aji')).length, 2, 'owner all');
  const sp = Object.assign({}, as('saras'), { plants: ['PL-02'], plant: 'PL-02', allPlants: false });
  eq(A.team(sp).length, 0, 'supervisor of another plant sees none'); ok(A.team(as('saras')).length >= 1, 'supervisor own plants');
});
add('G01', 'Outside-radius filter lists sessions with outside or no-coordinate evidence', () => {
  reset(); ok(A.clockIn(as('santi'), ev('PL-01', north('PL-01', 300), { reason: 'Di hotel klien' })).ok);
  ok(A.clockIn(as('yoga'), inside()).ok);
  const out = A.team(as('ratna'), { outside: true }); eq(out.length, 1, 'one outside'); eq(out[0].emp, 'EMP-150', 'santi');
  eq(out[0].in.reason, 'Di hotel klien', 'reason kept'); ok(out[0].in.dist > 290, 'distance kept');
});
add('H01', 'Dashboard: attendance hours and working sessions come from attendance, productive hours stay N/A', () => {
  reset(); const c = as('santi'); ok(A.clockIn(c, inside()).ok); adv(150); ok(A.clockOut(c, inside()).ok);
  const ov = W.performance(c, { p: 'today' }).overview;
  eq(ov.attendanceHours, 2.5, 'attendance hours'); eq(ov.workingSessions, 1, 'sessions');
  eq(ov.productiveHours, null, 'productive hours N/A'); eq(ov.workUtilization, null, 'utilization N/A');
});
add('H02', 'D-21 demo retention: photos beyond the latest sessions leave the browser, the record stays', () => {
  reset(); const keep = A.PHOTO_KEEP; A.PHOTO_KEEP = 2; const c = as('yoga');
  for (let i = 0; i < 3; i++) { ok(A.clockIn(c, inside()).ok); adv(30); ok(A.clockOut(c, inside()).ok); adv(10); }
  const all = A.mine(c); eq(all.length, 3, 'records'); eq(all[2].in.photo, null, 'oldest photo purged'); ok(all[2].in.photoPurged && all[0].in.photo, 'flag + newest kept');
  A.PHOTO_KEEP = keep;
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
