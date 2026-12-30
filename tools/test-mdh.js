#!/usr/bin/env node
/* Runs the Master Data Hub (JFMDH, Portal Management) test cases. Engines are installed in the app/index.html
   order; the hub is installed right after the organization engine, as in the page. Synthetic demo data only,
   in memory. Exit code 1 on failure. */
global.window = undefined;
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
const CLP = require(R + 'jfos-clp.js'); CLP.install(C, X, P, CM, LG, PR, DL, F);
const SY = require(R + 'jfos-sys.js'); SY.install(C, X, P, CM, LG, PR, DL, F, CLP);
const POS = require(R + 'jfos-pos.js'); POS.install(C, X);
const CPR = require(R + 'jfos-cpr.js'); CPR.install(C, X, CM, LG, CLP, POS);
const CRA = require(R + 'jfos-cra.js'); CRA.install(C, X, CM, CLP, POS);
const CFA = require(R + 'jfos-cfa.js'); CFA.install(C, X, LG, CLP, POS, PR);
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const ORG = require(R + 'jfos-org.js'); ORG.install(C, X);
const LBL = require(R + 'jfos-label.js');

// Baseline before the hub installs: permissions of every role, menus of every role, users.
X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const snapPerm = {}; Object.keys(X.ROLES).forEach(k => { snapPerm[k] = JSON.stringify(X.rolePerms(k).slice().sort()); });
const snapCPerm = {}; Object.keys(C.ROLES).forEach(k => { snapCPerm[k] = JSON.stringify((C.ROLES[k].perms || []).slice().sort()); });
const snapNav = {}; Object.keys(C.ROLES).forEach(k => { snapNav[k] = JSON.stringify((C.ROLES[k].nav || []).map(n => n.k)); });
const snapUsers = JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants, u.status]));

const M = require(R + 'jfos-mdh.js');
M.install(C, X, { SYS: SY, ORG, POS, CPR, CFA, PR, LG, CM, FN: F, WS: W, LBL });
M.install(C, X, { SYS: SY, ORG, POS, CPR, CFA, PR, LG, CM, FN: F, WS: W, LBL });   // safe twice

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed'); return c; }
function flat(nav) { return nav.reduce((a, n) => a.concat(n.sub ? n.sub : [n]), []); }
function L1(ctx, k) { return M.list(ctx, k); }

add('MD01', 'Additive install: no role gains or loses a permission; only owner/sysadmin/superadmin gain the Master Data menu; users unchanged', () => {
  Object.keys(X.ROLES).forEach(k => eq(JSON.stringify(X.rolePerms(k).slice().sort()), snapPerm[k], 'perms ' + k));
  Object.keys(C.ROLES).forEach(k => eq(JSON.stringify((C.ROLES[k].perms || []).slice().sort()), snapCPerm[k], 'config perms ' + k));
  Object.keys(C.ROLES).forEach(k => {
    const now = (C.ROLES[k].nav || []).map(n => n.k);
    if (M.ROLES.indexOf(k) >= 0) { eq(now.filter(x => x === 'g-mdh').length, 1, 'one g-mdh for ' + k); eq(JSON.stringify(now.filter(x => x !== 'g-mdh')), snapNav[k], 'other menus ' + k); }
    else eq(JSON.stringify(now), snapNav[k], 'nav ' + k);
  });
  eq(JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants, u.status])), snapUsers, 'users');
});
add('MD02', 'Owner (aji) sees Master Data in the Management sidebar and may open MDH-001 / MDH-002', () => {
  const c = as('aji'); ok(flat(c.nav).some(n => n.s === 'MDH-001'), 'menu'); ok(X.canScreen(c, 'MDH-001'), 'MDH-001'); ok(X.canScreen(c, 'MDH-002'), 'MDH-002');
});
add('MD03', '7 groups in the approved order; every master is read from a loaded source', () => {
  const gs = M.groups(as('aji'));
  eq(gs.map(g => g.k).join(','), 'org,svc,cust,prod,log,hr,fin', 'groups');
  gs.forEach(g => g.items.forEach(it => ok(it.ok, 'source of ' + it.k)));
  ok(gs.reduce((s, g) => s + g.items.length, 0) >= 35, 'at least 35 masters');
});
add('MD04', 'Counts match the owning engines (machines 18/34, vehicles 3/8, Price List 54 active, brands 2, outlets 3, cashier customers 13)', () => {
  const c = as('aji');
  const m = L1(c, 'machine'); eq(m.active, PR.state().mach.filter(x => !x.retired).length, 'machines active'); eq(m.total, PR.state().mach.length, 'machines total'); eq(m.active, 18, 'machines active = 18');
  const v = L1(c, 'vehicle'); eq(v.active, LG.state().vehicles.filter(x => !x.legacy).length, 'vehicles active'); eq(v.active, 3, 'vehicles active = 3');
  const p = L1(c, 'price'); eq(p.active, POS.items().length, 'price list active = POS active items'); eq(p.total, POS.items({ all: true, legacy: true }).length, 'price list total');
  eq(L1(c, 'brand').total, ORG.brands().length, 'brands'); eq(L1(c, 'outlet').total, ORG.outlets().length, 'outlets');
  eq(L1(c, 'poscust').total, POS.customers().length, 'cashier customers');
  eq(L1(c, 'soil').total, POS.soilItems().length, 'soil items');
  eq(L1(c, 'emp').total, X.EMPLOYEES.length, 'employees'); eq(L1(c, 'user').total, X.USERS.length, 'users');
});
add('MD05', 'Shift master: pagi/middle/siang with hours from JFLOG.SHIFTS and the Production crew count', () => {
  const s = L1(as('aji'), 'shift'); eq(s.rows.map(r => r.code).join(','), 'pagi,middle,siang', 'shifts');
  ok(/06:00–14:00/.test(s.rows[0].info), 'pagi hours'); ok(/3 kru/.test(s.rows[0].info), 'pagi crew 3');
});
add('MD06', 'D3: Price List 2026 is the main service master; the 10 Phase 6 services are "Layanan Kontrak"', () => {
  const g = M.groups(as('aji')).filter(x => x.k === 'svc')[0];
  eq(g.items[0].k, 'price', 'price list first'); const ct = g.items.filter(i => i.k === 'contract')[0]; ok(ct, 'contract'); eq(ct.n[0], 'Layanan Kontrak', 'label'); eq(ct.total, 10, '10 contract services');
});
add('MD07', 'D4/D5: the old Branch list is not shown (not deleted); both expense category lists are labelled with their portal', () => {
  const all = M.groups(as('aji')).reduce((a, g) => a.concat(g.items.map(i => i.k)), []);
  ok(all.indexOf('branch') < 0, 'no branch'); ok(SY.masterList(as('aji'), 'branch').length > 0, 'branch still in JFSYS');
  ok(all.indexOf('expmgmt') >= 0 && all.indexOf('exppos') >= 0, 'both expense lists');
});
add('MD08', 'No access without sys11.master.view: Cashier, Production, Customer and Sales get nothing', () => {
  ['kasir', 'santi', 'sari.grandvista', 'dewi.member', 'ayu'].forEach(u => {
    const c = as(u);
    eq(M.groups(c).length, 0, 'groups ' + u); eq(M.list(c, 'price'), null, 'list ' + u); ok(!X.canScreen(c, 'MDH-001'), 'screen ' + u);
  });
});
add('MD09', 'Read-only: reading every master changes no engine state', () => {
  const snap = () => JSON.stringify([POS.items({ all: true, legacy: true }), POS.customers(), ORG.brands(), ORG.outlets(), PR.state().mach, LG.state().vehicles, CM.state().services, CFA.policy()]);
  const before = snap(); const c = as('aji'); M.groups(c); M.GROUPS.forEach(g => g.items.forEach(i => M.list(c, i.k))); eq(snap(), before, 'state');
});
add('MD10', 'Every owning-module link points at an existing screen', () => {
  M.GROUPS.forEach(g => g.items.forEach(i => { if (i.s) ok(C.screen(i.s) && C.screen(i.s).id === i.s, 'screen ' + i.s + ' for ' + i.k); }));
  ok(C.screen('MDH-001').id === 'MDH-001' && C.screen('MDH-002').id === 'MDH-002', 'hub screens registered');
});
add('MD11', 'CFG-001 read-through fix: retired machines and legacy vehicles count as inactive', () => {
  const c = as('aji');
  eq(SY.masterList(c, 'machine').filter(r => r.st === 'active').length, 18, 'machines active in CFG-001');
  eq(SY.masterList(c, 'vehicle').filter(r => r.st === 'active').length, 3, 'vehicles active in CFG-001');
});
add('MD12', 'Unknown master or missing session returns null; no server is called', () => {
  eq(M.list(as('aji'), 'nope'), null, 'unknown'); eq(M.list(null, 'price'), null, 'no ctx'); eq(M.groups(null).length, 0, 'no ctx groups');
  const src = require('fs').readFileSync(require('path').join(__dirname, R, 'jfos-mdh.js'), 'utf8');
  ok(!/fetch\(|supabase|XMLHttpRequest|localStorage/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no server or storage call');
});

let pass = 0; T.forEach(t => { try { t.fn(); pass++; console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } });
console.log(pass + '/' + T.length + ' passed'); if (pass !== T.length) process.exit(1);
