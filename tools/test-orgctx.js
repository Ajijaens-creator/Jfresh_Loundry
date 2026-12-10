#!/usr/bin/env node
/* Runs the Organization Context / Organization Switcher test cases (JF-FIX-ARCH-005, ORG-AC-01..16).
   Every engine is installed in the same order as app/index.html. Demo data in memory only (no network).
   Exit code 1 on failure. */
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
function login(u) { const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
function cur() { return X.validate().ctx; }
const lbl = x => x.label[0];
const owner = () => login('aji');
function fresh() { ORG._reset(); A._reset(); X._resetStore(); }
const snapPlants = JSON.stringify(X.PLANTS);

add('C01', 'ORG-AC-02/03: labels come from the Organization Master: "Brand — number", Head Office', () => {
  fresh();
  eq(ORG.contextLabel({ type: 'outlet', id: 'JF-001' })[0], 'J Fresh Laundry — 1');
  eq(ORG.contextLabel({ type: 'outlet', id: 'JF-002' })[0], 'J Fresh Laundry — 2');
  eq(ORG.contextLabel({ type: 'outlet', id: 'RL-001' })[0], 'R Laundry — 1');
  eq(ORG.contextLabel({ type: 'ho', id: 'HO-01' })[0], 'Head Office');
  eq(ORG.contextLabel({ type: 'brand', id: 'RL' })[0], 'R Laundry');
});
add('C02', 'ORG-AC-01/04/05: Head Office employee (aji, JF+RL) starts at Head Office and sees HO, both brands and all their outlets', () => {
  fresh(); const c = login('aji'), a = ORG.activeContext(c);
  eq(a.type, 'ho'); eq(lbl(a), 'Head Office'); ok(a.primary, 'primary');
  eq(a.options.brands.map(lbl).join('|'), 'J Fresh Laundry|R Laundry');
  eq(a.options.outlets.map(lbl).join('|'), 'J Fresh Laundry — 1|J Fresh Laundry — 2|R Laundry — 1');
  ok(a.options.count > 1, 'switcher shown');
});
add('C03', 'ORG-AC-07 / §09: HO employee managing only J Fresh (ayu) never gets R Laundry; denied switch is audited', () => {
  fresh(); const c = login('ayu'), o = ORG.contextOptions(c.employee.id);
  eq(o.brands.map(b => b.id).join(','), 'JF'); eq(o.outlets.map(x => x.id).join(','), 'JF-001,JF-002');
  const r = ORG.setContext(c, { type: 'outlet', id: 'RL-001' }); eq(r.ok, false); eq(r.code, 'scope');
  const r2 = ORG.setContext(c, { type: 'brand', id: 'RL' }); eq(r2.ok, false, 'brand RL');
  eq(X.auditLog()[0].ev, 'ORG.CONTEXT_DENIED');
  ok(ORG.setContext(c, { type: 'brand', id: 'JF' }).ok, 'switch to own brand'); eq(lbl(ORG.activeContext(cur())), 'J Fresh Laundry');
});
add('C04', 'ORG-AC-06: outlet employee with an extra outlet (saras) switches JF-001 -> JF-002 without logout', () => {
  fresh(); const c = login('saras'), sid = X.session().id, a = ORG.activeContext(c);
  eq(a.type, 'outlet'); eq(lbl(a), 'J Fresh Laundry — 1'); eq(a.options.brands.length, 0, 'no brand context for outlet staff'); eq(a.options.ho, null, 'no HO');
  const r = ORG.setContext(c, { type: 'outlet', id: 'JF-002' }); ok(r.ok, 'switched'); eq(lbl(r.context), 'J Fresh Laundry — 2');
  eq(X.session().id, sid, 'same session'); eq(X.session().status, 'active', 'still signed in'); eq(X.auditLog()[0].ev, 'ORG.CONTEXT_SWITCH');
  eq(ORG.setContext(c, { type: 'ho', id: 'HO-01' }).ok, false, 'HO refused'); eq(ORG.setContext(c, { type: 'outlet', id: 'RL-001' }).ok, false, 'RL refused');
});
add('C05', 'ORG-AC-05 / §05: one authorized location (santi) = one option, no extra choices', () => {
  fresh(); const a = ORG.activeContext(login('santi')); eq(a.options.count, 1); eq(lbl(a), 'J Fresh Laundry — 1');
});
add('C06', '§04: an account without placement gets no invented location; client portal gets no context', () => {
  // Employee without user account and placement (Putu Rahayu, EMP-061): nothing is invented for her.
  fresh(); login('aji'); const c = Object.assign({}, cur(), { employee: { id: 'EMP-061' }, uid: 'X' }), a = ORG.activeContext(c); eq(a.placed, false); eq(a.type, null); eq(lbl(a), 'Penempatan belum diatur'); eq(a.options.count, 0);
  eq(ORG.setContext(c, { type: 'outlet', id: 'JF-001' }).ok, false, 'cannot pick');
  // Demo accounts without a seeded placement get the example placement J Fresh Laundry — 1 (Aji 2026-12-10).
  const y = ORG.activeContext(login('yoga')); eq(lbl(y), 'J Fresh Laundry — 1'); ok(ORG.placement('EMP-151').demo, 'marked demo');
  eq(ORG.activeContext(login('sari.grandvista')), null, 'client');
});
add('C07', 'ORG-AC-11/13 + no extra permission: switching keeps user, employee, placement, role, perms, plant and plant master', () => {
  fresh(); const c0 = login('aji'), pl0 = JSON.stringify(ORG.placement('EMP-050')), perms0 = c0.perms.slice().sort().join(), plant0 = c0.plant;
  ['brand:RL', 'outlet:RL-001', 'outlet:JF-002', 'ho:HO-01'].forEach(k => { const [type, id] = k.split(':'); ok(ORG.setContext(cur(), { type, id }).ok, k); });
  const c1 = cur(); eq(c1.uid, c0.uid); eq(c1.employee.id, 'EMP-050'); eq(c1.roleKey, c0.roleKey); eq(c1.perms.slice().sort().join(), perms0, 'perms');
  eq(c1.plant, plant0, 'plant'); eq(JSON.stringify(ORG.placement('EMP-050')), pl0, 'primary placement'); eq(JSON.stringify(X.PLANTS), snapPlants, 'plant master');
  eq(ORG.state().outlets.length, 3, 'no outlet created'); eq(ORG.state().placements.filter(p => !p.demo).length, 7, 'no placement created'); eq(ORG.history().length, 0, 'org master history untouched');
});
add('C08', 'ORG-AC-12: switching outlet does not open, close or duplicate the attendance session', () => {
  fresh(); const c = login('saras');
  A.COORDS = { 'JF-001': [-8.51, 115.26] };
  const r = A.clockIn(c, { loc: 'JF-001', photo: 'data:image/jpeg;base64,' + 'A'.repeat(400), source: 'camera', cam: 'user', gps: { lat: -8.51, lng: 115.26, acc: 8, at: '2026-12-10T08:00:00Z' } });
  ok(r.ok, 'clock in: ' + JSON.stringify(r.code)); const s0 = A.openSession('EMP-021');
  ok(ORG.setContext(cur(), { type: 'outlet', id: 'JF-002' }).ok, 'switch');
  const s1 = A.openSession('EMP-021'); eq(s1.id, s0.id, 'same session'); eq(A.state().sessions.filter(x => x.emp === 'EMP-021' && x.st === 'open').length, 1, 'one open session');
  A.COORDS = {};
});
add('C09', '§09 / EBR-38: a new J Fresh outlet joins aji and ayu scope automatically, never saras (explicit list)', () => {
  fresh(); ok(ORG.saveOutlet(owner(), { brand: 'JF', id: 'JF-003', n: '3' }, 'uji otomatis').ok, 'create');
  ok(ORG.contextAllowed('EMP-050', { type: 'outlet', id: 'JF-003' }), 'aji'); ok(ORG.contextAllowed('EMP-040', { type: 'outlet', id: 'JF-003' }), 'ayu');
  ok(!ORG.contextAllowed('EMP-021', { type: 'outlet', id: 'JF-003' }), 'saras'); eq(ORG.contextLabel({ type: 'outlet', id: 'JF-003' })[0], 'J Fresh Laundry — 3');
});
add('C10', 'Stored choice that is no longer authorized falls back to the primary placement', () => {
  fresh(); ok(ORG.setContext(login('aji'), { type: 'outlet', id: 'JF-002' }).ok, 'pick JF-002');
  // JF-002 is only saras' additional outlet (no primary placement), so the owner may deactivate it.
  const d = ORG.setOutletActive(cur(), 'JF-002', false, 'uji otomatis'); ok(d.ok, 'deactivated: ' + d.code);
  const a = ORG.activeContext(cur()); eq(a.type, 'ho', 'back to Head Office'); ok(!ORG.contextAllowed('EMP-050', { type: 'outlet', id: 'JF-002' }), 'not offered');
});
add('C11', 'A new login starts at the primary placement (choice is per session, placement unchanged)', () => {
  fresh(); ok(ORG.setContext(login('saras'), { type: 'outlet', id: 'JF-002' }).ok); X.logout('user');
  const a = ORG.activeContext(login('saras')); eq(a.id, 'JF-001'); ok(a.primary, 'primary');
});

let pass = 0; const fails = [];
T.forEach(t => { try { t.fn(); pass++; console.log('PASS ' + t.id + ' ' + t.n); } catch (e) { fails.push(t.id); console.log('FAIL ' + t.id + ' ' + t.n + ' :: ' + e.message); } });
console.log(pass + '/' + T.length + ' passed');
if (fails.length) process.exit(1);
