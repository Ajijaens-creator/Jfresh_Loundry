#!/usr/bin/env node
/* Runs the Global Header switchers test cases (JF-FIX-ARCH-005 v1.1, GHS-AC-01..18: Portal, Brand, Outlet).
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
// Baseline before the portal layer installs (regression: single-role accounts keep perms, menus and landing).
const base2 = {}; X.USERS.forEach(u => { const c = X.resolve(u.id); if (c && c.ok) base2[u.u] = { perms: c.perms.slice().sort().join(), nav: JSON.stringify(c.nav), landing: c.landing, role: c.roleKey }; });
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function fresh() { ORG._reset(); A._reset(); PT._reset(); X._resetStore(); }
function login(u) { const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
function cur() { return X.validate().ctx; }
function portal(k) { const r = PT.switchPortal(k); if (!r.ok) throw new Error('portal ' + k + ': ' + r.code); return r.ctx; }
const mods = c => c.nav.reduce((n, x) => n + (x.sub ? x.sub.length : (x.s && x.s !== 'UPA-001' ? 1 : 0)), 0);

add('P01', 'GHS-AC-01/04/10/11: one account opens all four portals without logging in again; user, employee and session stay', () => {
  fresh(); const c0 = login('santi'), sid = X.session().id;
  ['customer', 'cashier', 'management', 'production'].forEach(k => { const c = portal(k); eq(c.portal, k); eq(c.uid, c0.uid, k + ' uid'); eq(c.employee.id, 'EMP-150', k + ' emp'); eq(X.session().id, sid, k + ' session'); eq(X.session().status, 'active'); });
  eq(X.auditLog()[0].ev, 'AUTH.PORTAL_SWITCH');
});
add('P02', 'GHS-AC-13 / §07: opening a portal never adds a permission (no union of roles, full access never widens a template)', () => {
  fresh(); ['santi', 'kasir', 'aji', 'saras', 'budi'].forEach(u => {
    const c0 = login(u), p0 = c0.perms.slice().sort().join();
    PT.PORTALS.forEach(p => { const c = portal(p.k); c.perms.forEach(x => ok(X.rolePerms(c.roleKey).concat(c.acc.grant).indexOf(x) >= 0, u + '@' + p.k + ' extra perm ' + x)); if (c.roleKey === c0.roleKey) eq(c.perms.slice().sort().join(), p0, u + '@' + p.k + ' perms'); });
    X.logout('user');
  });
});
add('P03', 'GHS-AC-04 §02: a portal without authorized modules shows "No Authorized Modules" (UPA-001), never a module', () => {
  fresh(); login('santi'); const c = portal('customer'); ok(c.noModules, 'customer empty'); eq(c.landing, 'UPA-001'); eq(c.nav.length, 1);
  // JF-FIX-CUST-003 supersedes Universal Portal Access for external customers: internal portals are refused, not shown empty.
  fresh(); login('sari.grandvista'); ['production', 'cashier', 'management'].forEach(k => { const x = PT.switchPortal(k); eq(x.ok, false, 'client ' + k); eq(x.code, 'portal', 'client ' + k); });
});
add('P04', 'Own-role portal keeps the same menus and landing as before (santi Production, kasir Cashier, aji Management)', () => {
  fresh(); [['santi', 'production'], ['kasir', 'cashier'], ['aji', 'management'], ['made', 'production']].forEach(([u, k]) => {
    const c = login(u); eq(c.portal, k, u + ' default portal'); eq(JSON.stringify(c.nav), base2[u].nav, u + ' nav'); eq(c.landing, base2[u].landing, u + ' landing'); X.logout('user');
  });
});
add('P05', 'GHS-AC-17: Production portal keeps the 14 Production menus for santi', () => {
  fresh(); const c = login('santi'); eq(mods(c), 14, 'santi production menus');
  portal('management'); const back = portal('production'); eq(mods(back), 14, 'after switching back');
});
add('P06', 'Multi-role (saras): Production portal uses her QC role, Management her Supervisor role; permissions = that role only', () => {
  fresh(); login('saras'); const q = portal('production'); eq(q.roleKey, 'qc'); eq(q.perms.slice().sort().join(), X.rolePerms('qc').sort().join(), 'qc perms only');
  const m = portal('management'); eq(m.roleKey, 'supervisor');
});
add('P07', 'GHS-AC-12: switching portal does not open, close or duplicate the attendance session', () => {
  fresh(); const c = login('santi'); A.COORDS = { 'JF-001': [-8.51, 115.26] };
  ok(A.clockIn(c, { loc: 'JF-001', photo: 'data:image/jpeg;base64,' + 'A'.repeat(400), source: 'camera', cam: 'user', gps: { lat: -8.51, lng: 115.26, acc: 8, at: '2026-12-10T08:00:00Z' } }).ok, 'clock in');
  const s0 = A.openSession('EMP-150'); ['management', 'customer', 'cashier', 'production'].forEach(portal);
  eq(A.openSession('EMP-150').id, s0.id, 'same session'); eq(A.state().sessions.filter(x => x.emp === 'EMP-150' && x.st === 'open').length, 1); A.COORDS = {};
});
add('B01', 'GHS-AC-02/05/08: Brand Switcher = Head Office (own context) + J Fresh Laundry + R Laundry; Head Office is not a brand', () => {
  fresh(); const ch = ORG.brandChoices('EMP-050'); eq(ch.map(x => x.label[0]).join('|'), 'Head Office|J Fresh Laundry|R Laundry');
  eq(ch[0].type, 'ho'); eq(ORG.brands().map(b => b.n).join('|'), 'J Fresh Laundry|R Laundry', 'brand master has two brands');
});
add('B02', 'GHS-AC-07: Brand list follows authorized scope (ayu: HO + J Fresh only; saras: J Fresh only; santi: one brand = static)', () => {
  fresh(); eq(ORG.brandChoices('EMP-040').map(x => x.key).join(','), 'HO,JF'); eq(ORG.brandChoices('EMP-021').map(x => x.key).join(','), 'JF'); eq(ORG.brandChoices('EMP-150').length, 1);
});
add('O01', 'GHS-AC-03/06/09: Outlet list follows the selected brand; Head Office hides the Outlet Switcher', () => {
  fresh(); const c = login('aji'); eq(ORG.outletChoices(c).length, 0, 'HO: no outlet switcher');
  ok(ORG.selectBrand(cur(), 'JF').ok); eq(ORG.outletChoices(cur()).map(x => x.label[0]).join('|'), 'Semua Outlet|Outlet 1|Outlet 2');
  ok(ORG.selectBrand(cur(), 'RL').ok); eq(ORG.outletChoices(cur()).map(x => x.label[0]).join('|'), 'Semua Outlet|Outlet 1');
});
add('O02', '§04: on brand change an outlet of the previous brand is never kept', () => {
  fresh(); login('aji'); ok(ORG.selectBrand(cur(), 'JF').ok); ok(ORG.selectOutlet(cur(), 'JF-002').ok); eq(ORG.activeContext(cur()).outlet, 'JF-002');
  ok(ORG.selectBrand(cur(), 'RL').ok); const a = ORG.activeContext(cur()); eq(a.brand, 'RL'); eq(a.outlet, null, 'JF-002 dropped'); eq(a.type, 'brand');
  const r = ORG.selectOutlet(cur(), 'JF-001'); eq(r.ok, false, 'outlet of another brand refused'); eq(r.code, 'brand');
});
add('O03', 'GHS-AC-14: cross-brand and cross-outlet access outside scope is refused and audited', () => {
  fresh(); login('ayu'); const r = ORG.selectBrand(cur(), 'RL'); eq(r.ok, false); eq(X.auditLog()[0].ev, 'ORG.CONTEXT_DENIED');
  fresh(); login('saras'); eq(ORG.selectOutlet(cur(), 'RL-001').ok, false, 'saras RL-001'); eq(ORG.selectBrand(cur(), 'HO').ok, false, 'saras HO');
  ok(ORG.selectOutlet(cur(), 'JF-002').ok, 'own extra outlet');
});
add('O04', 'GHS-AC-11/§07: brand and outlet switching keep primary placement, plant, role and permissions', () => {
  fresh(); const c0 = login('aji'), pl = JSON.stringify(ORG.placement('EMP-050'));
  ['JF', 'RL', 'HO'].forEach(k => ok(ORG.selectBrand(cur(), k).ok, k)); const c1 = cur();
  eq(JSON.stringify(ORG.placement('EMP-050')), pl); eq(c1.plant, c0.plant); eq(c1.roleKey, c0.roleKey); eq(c1.perms.slice().sort().join(), c0.perms.slice().sort().join());
});
add('O05', 'Outlet employee changing brand lands on an authorized outlet of that brand (never a brand-wide context)', () => {
  fresh(); const own = login('aji');
  ok(ORG.setPlacement(own, 'EMP-021', { type: 'outlet', outlet: 'JF-001', dept: 'DEP-OPS', job: 'JOB-003', extra: ['JF-002', 'RL-001'] }, 'uji otomatis').ok, 'add RL-001 for saras (test only)');
  X.logout('user'); login('saras'); eq(ORG.brandChoices('EMP-021').map(x => x.key).join(','), 'JF,RL');
  ok(ORG.selectBrand(cur(), 'RL').ok); const a = ORG.activeContext(cur()); eq(a.type, 'outlet'); eq(a.outlet, 'RL-001');
  eq(ORG.outletChoices(cur()).map(x => x.key).join(','), 'RL-001', 'no "Semua Outlet" for outlet staff');
  ok(ORG.selectBrand(cur(), 'JF').ok); eq(ORG.activeContext(cur()).outlet, 'JF-001', 'back to primary outlet');
});

let pass = 0; const fails = [];
T.forEach(t => { try { t.fn(); pass++; console.log('PASS ' + t.id + ' ' + t.n); } catch (e) { fails.push(t.id); console.log('FAIL ' + t.id + ' ' + t.n + ' :: ' + e.message); } });
console.log(pass + '/' + T.length + ' passed');
if (fails.length) process.exit(1);
