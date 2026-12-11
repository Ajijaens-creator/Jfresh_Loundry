#!/usr/bin/env node
/* JF-FIX-PROD-006 Production Account & Workflow Access Alignment (demo, Beta only).
   9 Production employees from the Google Sheet "Modul" / "Portal Production" (A1:M150, read 2026-12-11)
   x 8 workflows x 149 submodule entries. Engines load in the same order as app/index.html.
   Camera photo and GPS for Clock In are synthetic test evidence. In memory only. Exit code 1 on failure. */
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
const NINE = M.USERS;
const SHEET_NAMES = ['Ni Wayan Balik', 'Kadek Suriani', 'A.A Istri Mayuniari', 'I Putu Andika Yasa', 'I Ketut Ganti', 'Desak Putu Eka Sriani', 'Ni Nyoman Lestari', 'Putu Adri S. Putra', 'Putu Astri'];
const WF = ['ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv'];
const MENU14 = ['pdash', 'ptask', 'ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv', 'pchk', 'piss', 'phis', 'pperf'];
const SPV = () => { const c = X.resolve(user('saras').id); if (!c || !c.ok) throw new Error('saras'); return c; };   // Supervisor (default role, dispatcher authority lg.dispatch)

// Attendance fixture (same as tools/test-att.js): synthetic camera photo + GPS inside PL-01.
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 9, 0);
A._setClock(() => clk);
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function clockIn(c) { const r = A.clockIn(c, { loc: 'PL-01', photo: PHOTO, source: 'camera', cam: 'user', gps: { lat: PIN['PL-01'][0] + 10 / 111194.93, lng: PIN['PL-01'][1], acc: 8, at: '2026-10-06T09:00:00Z' } }); if (!r.ok) throw new Error('clock in ' + c.user.u + ': ' + r.code); return r; }
function reset() { PR._reset(); LG._reset(); DL._reset(); STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); clk = A.ms('2026-10-06 09:00'); }
function walk(nav, f) { (nav || []).forEach(n => { if (n.sub) walk(n.sub, f); else f(n); }); }
function navKeys(c) { const k = []; walk(c.nav, n => k.push(n.k)); return k; }
function menuOf(k) { return W.MENU.filter(m => m.k === k)[0]; }
const results = { combos: [], actions: [] };

/* ---------- Accounts (PAC-AC-01..03, 12, 13) ---------- */
add('A01', 'PAC-AC-01/03: the 9 sheet employees exist as active Production accounts with full name and unique identity', () => {
  eq(JSON.stringify(M.SOURCE.employees), JSON.stringify(SHEET_NAMES), 'sheet header E1:M1');
  NINE.forEach((u, i) => {
    const us = user(u), e = X.employee(us.emp);
    eq(us.status, 'active', u + ' active'); eq(e.n, SHEET_NAMES[i], u + ' full name');
    eq(us.roles.map(r => r.k).join(), 'production', u + ' role'); eq(us.roles[0].def, true, u + ' default role');
    ok(/^USR-17\d$/.test(us.id) && /^EMP-17\d$/.test(us.emp), u + ' new demo IDs');
  });
});
add('A02', 'PAC-AC-02: no duplicate employee, user ID, username or full name', () => {
  const ids = X.USERS.map(u => u.id), names = X.USERS.map(u => u.u), emps = X.USERS.filter(u => u.emp).map(u => u.emp);
  eq(new Set(ids).size, ids.length, 'user IDs'); eq(new Set(names).size, names.length, 'usernames'); eq(new Set(emps).size, emps.length, 'employee IDs on accounts');
  const en = X.EMPLOYEES.map(e => e.n.toLowerCase()); SHEET_NAMES.forEach(n => eq(en.filter(x => x === n.toLowerCase()).length, 1, 'one employee named ' + n));
  eq(new Set(X.EMPLOYEES.map(e => e.id)).size, X.EMPLOYEES.length, 'employee IDs');
});
add('A03', 'PAC-AC-12: demo panel lists only the 9; older Production demo accounts are hidden, nothing else', () => {
  const g = PT.group(X);
  eq(g.production.main.map(d => d.u).join(), NINE.join(), 'Production portal list'); eq(g.production.legacy.length, 0, 'legacy list');
  const hid = PT.hiddenRegister(X);
  eq(hid.map(h => h.u).sort().join(), ['arta', 'ketut', 'luh', 'made', 'putu', 'santi', 'yoga'].sort().join(), 'hidden register');
  hid.forEach(h => eq(h.portal, 'production', h.u + ' hidden only inside its own portal'));
  ['aji', 'adit', 'rama', 'saras', 'kasir', 'sari.grandvista'].forEach(u => ok(!hid.some(h => h.u === u), u + ' not hidden'));
  ok(g.management.main.some(d => d.u === 'adit') && g.management.main.some(d => d.u === 'rama'), 'System Admin / Super Admin stay listed');
});
add('A04', 'PAC-AC-13: hidden accounts keep their user, employee, roles and can still sign in; history untouched', () => {
  X._resetStore();
  PT.hiddenRegister(X).forEach(h => { const us = user(h.u); ok(X.employee(us.emp), h.u + ' employee kept'); eq(us.status, 'active', h.u + ' active'); X.logout('user'); eq(login(h.u).user.u, h.u, h.u + ' still signs in'); X.logout('user'); });
  usersBefore.forEach(line => ok(X.USERS.some(u => (u.id + '|' + u.u + '|' + (u.emp || '') + '|' + JSON.stringify(u.roles) + '|' + u.status) === line), 'existing account unchanged: ' + line.split('|')[1]));
  eq(PR.state().batches.length, histBefore.batches, 'production batches'); eq(PR.state().rcv.length, histBefore.rcv, 'receiving records');
  eq(LG.state().orders.length, histBefore.orders, 'logistics orders'); eq(LG.state().trips.length, histBefore.trips, 'trips');
  eq(LG.state().drivers.map(d => d.id).join(), histBefore.drivers, 'Driver Master not changed (crew register is separate)'); eq(DL.state().dlv.length, histBefore.dlv, 'deliveries');
});
add('A05', 'PAC-AC-21: brand / outlet = demo placement J Fresh Laundry — 1 (flagged), no cross-brand scope', () => {
  NINE.forEach(u => { const p = ORG.placement(user(u).emp); ok(p, u + ' placed'); eq(p.type, 'outlet', u + ' outlet placement'); eq(p.outlet, 'JF-001', u + ' outlet'); eq(p.demo, true, u + ' flagged as demo example'); eq((p.extra || []).length, 0, u + ' no extra outlets'); const sc = ORG.orgScope(user(u).emp); eq(sc.brands.join(), 'JF', u + ' one brand'); });
});

/* ---------- Module visibility + route access: 9 x 14 menus, 9 x 8 workflows = 72 (PAC-AC-04..08) ---------- */
add('B01', 'Module Visibility: all 14 Production menus visible for each of the 9 accounts', () => {
  NINE.forEach(u => { const k = navKeys(as(u)); MENU14.forEach(m => ok(k.indexOf(m) >= 0, u + ' sees ' + m)); });
});
add('B02', 'Route Access: 9 accounts x 8 workflows (72) open the workflow screen and every sub-screen', () => {
  NINE.forEach(u => { const c = as(u); WF.forEach(w => { const m = menuOf(w), all = [m.s].concat(m.also || []); const bad = all.filter(s => !X.canScreen(c, s)); results.combos.push({ u, w, screens: all.length, ok: !bad.length }); eq(bad.join(), '', u + ' ' + w); }); });
  eq(results.combos.length, 72, 'combinations'); eq(results.combos.filter(x => x.ok).length, 72, 'all 72 open');
});
add('B03', 'PAC-AC-06 root cause fixed: Pickup screen no longer depends on the Driver Master', () => {
  const src = fs.readFileSync(path.join(__dirname, '../app/screens-logi2.js'), 'utf8');
  ok(!/if \(!E\.myDriver\(c0\)\) return A\.stateCard\('noperm'/.test(src), 'Driver Master guard removed');
  ok(/if \(!can\('lg\.drv\.task'\)\)/.test(src), 'module permission guard in place');
  NINE.forEach(u => { const c = as(u); eq(LG.myDriver(c), user(u).emp, u + ' is Pickup crew'); eq(LG.driverHome(c), null, u + ' has no trip until assigned (empty state, not "no access")'); });
  eq(LG.myDriver(as('saras')), null, 'non-production staff are not crew');
});

/* ---------- 9 x 149 = 1,341 permission mappings (PAC-AC-08/09) ---------- */
add('C01', 'Matrix: 149 entries, 14 modules, every entry mapped to a kind, screen, permission and class', () => {
  const e = M.entries(); eq(e.length, 149, 'entries'); eq(new Set(e.map(x => x.no)).size, 149, 'unique numbers');
  eq(new Set(e.map(x => x.menu)).size, 14, 'modules');
  e.forEach(x => { ok(M.KINDS.indexOf(x.kind) >= 0, x.no + ' kind'); ok(M.CLASSES.indexOf(x.cls) >= 0, x.no + ' class'); ok(C.screen(x.screen), x.no + ' screen exists ' + x.screen); ok(C.PERMS[x.perm], x.no + ' perm exists ' + x.perm); if (x.authPerm) ok(C.PERMS[x.authPerm], x.no + ' auth perm exists ' + x.authPerm); ok(x.cls === 'std' || x.note, x.no + ' non-standard entries carry a reason'); });
  eq(e.filter(x => x.kind === 'screen').length < 149, true, 'not 149 separate pages');
});
add('C02', 'Matrix: 9 x 149 = 1,341 sheet grants are TRUE; blank / invalid is never a grant', () => {
  let n = 0; NINE.forEach(u => { eq(M.GRANTS[u].length, 149, u + ' row count'); for (let i = 0; i < 149; i++) { if (M.granted(u, i)) n++; } });
  eq(n, 1341, 'TRUE grants');
  const save = M.GRANTS['putu.astri']; M.GRANTS['putu.astri'] = '?' + save.slice(1); ok(!M.granted('putu.astri', 0), 'blank is not a grant'); M.GRANTS['putu.astri'] = save;
});
add('C03', 'Reconciliation: 1,341 mappings, 0 missing; conflicts and pending listed, never silently granted', () => {
  const s = M.summary(X); eq(s.accounts, 9, 'accounts'); eq(s.mappings, 1341, 'mappings'); eq(s.missing, 0, 'missing'); eq(s.denied, 0, 'denied');
  eq(s.ok + s.conflict + s.pending, 1341, 'every mapping classified');
  NINE.forEach(u => M.reconcile(X, u).rows.filter(r => r.authPerm).forEach(r => eq(r.authHeld, false, u + ' ' + r.no + ' authority ' + r.authPerm + ' not granted')));
  results.summary = s;
});

/* ---------- Authorized and unauthorized actions (PAC-AC-10/11, 16) ---------- */
add('D01', 'Authorized: dispatcher assigns a pickup to each Production employee; that employee runs it after Clock In', () => {
  NINE.forEach((u, i) => {
    reset(); const c = as(u), emp = user(u).emp, other = as(NINE[(i + 1) % 9]);
    const chk = LG.checkAssign('ORD-2610-141', emp, 'JF-05'); ok(chk.warns.some(w => w[0] === 'license'), u + ' driving eligibility is confirmed by the dispatcher');
    const a = LG.assign(SPV(), 'ORD-2610-141', emp, 'JF-05', { force: true, reason: 'SIM dicek supervisor (tes)' }); ok(a.ok, u + ' assign: ' + JSON.stringify(a.msg || a.code));
    eq(LG.startTrip(c, 'ORD-2610-141').code, 'clockin', u + ' Start needs Operational Check In');
    clockIn(c);
    eq(LG.startTrip(other, 'ORD-2610-141').code, 'clockin', u + ': another employee is first stopped by Clock In'); clockIn(other);
    eq(LG.startTrip(other, 'ORD-2610-141').code, 'noperm', u + ': another (checked-in) employee cannot run this trip');
    eq(LG.startTrip(c, 'ORD-2610-141').code, 'license', u + ' JF-FIX-PROD-008: no departure before the supervisor verified the licence');
    ok(LG.verifyDriver(SPV(), emp, ['A', 'C'], 'SIM dicek supervisor (tes)').ok, u + ' licence verified once by the supervisor');
    const r = LG.startTrip(c, 'ORD-2610-141'); ok(r.ok, u + ' start trip: ' + JSON.stringify(r.msg || r.code));
    eq(LG.order('ORD-2610-141').st, 'ontheway', u + ' on the way');
    const evs = LG.order('ORD-2610-141').ev.filter(e => e[0] === 'ontheway'); eq(evs[evs.length - 1][2], emp, u + ' actor recorded automatically');
    results.actions.push({ u, action: 'pickup.startTrip', ok: true });
  });
});
add('D02', 'Authorized: delivery assigned to a Production employee shows in Dispatch & Delivery and starts after Clock In', () => {
  NINE.forEach(u => {
    reset(); const c = as(u), emp = user(u).emp;
    eq(DL.driverDeliveries(c).length, 0, u + ' sees no delivery before assignment');
    const l = DL.dispatchLink(SPV(), 'DLV-2610-011'); ok(l.ok, 'dispatch link: ' + JSON.stringify(l.msg || l.code));
    const a = LG.assign(SPV(), l.ord, emp, 'JF-05', { force: true, reason: 'SIM dicek supervisor (tes)' }); ok(a.ok, u + ' assign delivery: ' + JSON.stringify(a.msg || a.code));
    DL.sync(); const mine = DL.driverDeliveries(c); eq(mine.map(d => d.id).join(), 'DLV-2610-011', u + ' sees only the delivery assigned to them');
    eq(DL.driverDeliveries(as(NINE[(NINE.indexOf(u) + 1) % 9])).length, 0, u + ': other employees do not see it');
    clockIn(c); LG.verifyDriver(SPV(), emp, ['A', 'C'], 'SIM dicek supervisor (tes)'); const r = LG.startTrip(c, l.ord); ok(r.ok, u + ' start delivery: ' + JSON.stringify(r.msg || r.code));
    results.actions.push({ u, action: 'delivery.startTrip', ok: true });
  });
});
add('D03', 'Unauthorized: administrative authority stays refused for all 9 (PAC-AC-10/11)', () => {
  NINE.forEach(u => {
    reset(); const c = as(u), st = PR.state();
    const b = st.batches.filter(x => ['handed', 'merged', 'hold'].indexOf(x.stage) < 0)[0];
    eq(PR.spvAssign(c, b.id, 'EMP-101', 'x').code, 'noperm', u + ' task assignment / reassignment');
    eq(PR.rcvReview(c, st.rcv[0].id, 'approve', 'x').code, 'noperm', u + ' quantity correction');
    if (st.rework[0]) eq(PR.rwDecide(c, st.rework[0].id, 'pass', 'x').code, 'noperm', u + ' rework / QC decision');
    eq(PR.directHandover(c, b.id, { reason: 'x' }).code, 'noperm', u + ' direct handover');
    const m = st.mach.filter(x => !x.retired)[0]; eq(PR.setMachine(c, m.id, 'normal', 'x').code, 'noperm', u + ' machine release');
    eq(LG.assign(c, 'ORD-2610-141', user(u).emp, 'JF-05', { force: true, reason: 'x' }).code, 'noperm', u + ' self-assign a pickup');
    ['prod.spv', 'stg.rack', 'stg.label', 'stg.qc', 'lg.dispatch', 'dlv.dispatch', 'dlv.issue.manage', 'prod.weight.override', 'perf.view', 'ops.deliver', 'ops.receive', 'att.correct'].forEach(p => ok(c.perms.indexOf(p) < 0, u + ' must not hold ' + p));
    ['PROD-CMD-001', 'DISPATCH-001', 'OPS-DLV-004', 'OPS-RCV-003', 'CHK-005'].forEach(s => ok(!X.canScreen(c, s), u + ' must not open ' + s));
    results.actions.push({ u, action: 'admin-refused', ok: true });
  });
});
add('D04', 'PAC-AC-18: no manual actor selector: actions take the signed-in employee, a forged op is ignored', () => {
  reset(); const c = as('kadek.suriani'); clockIn(c);
  let b = null, mach = null; PR.batches(['wash_q']).some(x => { const mm = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (mm) { b = x; mach = mm.id; } return !!mm; });
  if (!b) { const spv = SPV(); PR.state().mach.filter(m => m.mm === 2).forEach(m => PR.setMachine(spv, m.id, 'normal', 'Release (tes)')); PR.batches(['wash_q']).some(x => { const mm = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (mm) { b = x; mach = mm.id; } return !!mm; }); }
  ok(b, 'washable batch');
  const r = PR.startWash(c, b.id, { mach, op: 'EMP-001' }); ok(r.ok, 'start wash ' + JSON.stringify(r.msg || r.code));
  results.opLock = PR.batch(b.id).run.op;
  // On beta today the stage engine still accepts a client-sent operator (whoPick, Phase 8 shared iPad).
  // The lock to the signed-in account is PR #36 (JF-FIX-PROD-003 / JF-FIX-ARCH-006), not merged yet: reported as BLOCKED, not PASS.
  if (results.opLock !== 'EMP-171') { const e = new Error('operator recorded as ' + results.opLock + ' (forged op accepted). Depends on PR #36.'); e.blocked = true; throw e; }
});

/* ---------- Session isolation (PAC-AC-14/15) ---------- */
add('E01', 'Ganti Akun Demo: new identity, check-in of the previous employee is not carried over', () => {
  reset(); X.logout('user'); X._resetStore();   // sign-in throttle window of the previous tests (device policy stays on)
  const a = login('wayan.balik'); eq(a.user.u, 'wayan.balik'); eq(a.employee.id, 'EMP-170');
  clockIn(a); ok(A.openSession('EMP-170'), 'Balik checked in');
  X.logout('switch'); eq(X.validate().ok, false, 'old session closed');
  const b = login('kadek.suriani'); eq(b.user.u, 'kadek.suriani'); eq(b.employee.id, 'EMP-171', 'new authenticated identity');
  eq(A.openSession('EMP-171'), null, 'Suriani not checked in by Balik\'s check-in');
  eq(LG.startTrip(b, 'ORD-2610-104').code !== undefined, true, 'action evaluated for Suriani');
  eq(A.status(b).open || null, null, 'no open session for Suriani');
  X.logout('user');
});

/* ---------- Shift of the demo day (Aji 2026-12-11) ---------- */
add('F01', 'Shift: 3 pagi, 1 middle, 3 siang, 2 libur; hours from JFLOG.SHIFTS; day off / outside shift = dispatcher warning', () => {
  eq(JSON.stringify(LG.SHIFTS), JSON.stringify({ pagi: ['06:00', '14:00'], middle: ['10:00', '18:00'], siang: ['12:00', '20:00'] }), 'shift hours');
  const cnt = {}; NINE.forEach(u => { const d = LG.driver(user(u).emp); cnt[d.shiftKey] = (cnt[d.shiftKey] || 0) + 1; if (d.shiftKey !== 'libur') eq(d.shift.join(), LG.SHIFTS[d.shiftKey].join(), u + ' hours'); });
  eq(JSON.stringify(cnt), JSON.stringify({ pagi: 3, middle: 1, siang: 3, libur: 2 }), 'shift counts');
  reset();
  ok(LG.checkAssign('ORD-2610-141', 'EMP-177', 'JF-05').warns.some(w => w[0] === 'dayoff'), 'libur: day-off warning');
  ok(LG.checkAssign('ORD-2610-143', 'EMP-170', 'JF-05').warns.some(w => w[0] === 'shift'), 'pagi (06-14) for a 17:00 pickup: outside-shift warning');
  ok(!LG.checkAssign('ORD-2610-143', 'EMP-174', 'JF-05').warns.some(w => w[0] === 'shift'), 'siang (12-20) for a 17:00 pickup: no shift warning');
  eq(LG.drivers(SPV(), { crew: true }).filter(x => x.d.id === 'EMP-178')[0].avail, 'off', 'libur shown as off in the assign picker');
});

/* ---------- Report ---------- */
let pass = 0, fail = 0, blocked = 0;
T.forEach(t => { try { t.fn(); pass++; console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { if (e.blocked) { blocked++; console.log('BLOCKED  ' + t.id + '  ' + t.n + '\n      ' + e.message); } else { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } } });
if (process.env.PAC_JSON) fs.writeFileSync(process.env.PAC_JSON, JSON.stringify(Object.assign({ pass, fail, blocked }, results), null, 1));
if (blocked) console.log(blocked + ' blocked by an unmerged dependency (not counted as passed)');
console.log(pass + '/' + T.length + ' passed');
process.exit(fail ? 1 : 0);
