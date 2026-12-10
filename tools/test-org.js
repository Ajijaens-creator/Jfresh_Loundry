#!/usr/bin/env node
/* Runs the Organization Master (JFORG, JF-IMP-ARCH-001 Phase 01) test cases. The engine is installed after
   every existing engine in the same order as app/index.html. Synthetic demo data only. Exit code 1 on failure. */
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
opt('jfos-prodws.js', m => m.install(C, X, PR, LG));

// Baseline before the organization engine installs (regression: nothing existing may change except owner/sysadmin/superadmin gaining org.*).
X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const ORG_ROLES = ['owner', 'sysadmin', 'superadmin'];
const snapRoles = {}; Object.keys(C.ROLES).forEach(k => { snapRoles[k] = JSON.stringify((C.ROLES[k].perms || []).slice().sort()) + '|' + JSON.stringify((C.ROLES[k].nav || []).map(n => n.k)); });
const snapX = {}; Object.keys(X.ROLES).forEach(k => { snapX[k] = JSON.stringify(X.rolePerms(k).slice().sort()); });
const snapUsers = JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants]));
const snapPlants = JSON.stringify(X.PLANTS);
const O = require(R + 'jfos-org.js'); O.install(C, X);

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function flat(nav) { return nav.reduce((a, n) => a.concat(n.sub ? n.sub : [n]), []); }
const R0 = 'uji otomatis';

add('A01', 'Additive install: other roles, perms, menus, users and plants unchanged; org roles gain only org.*', () => {
  Object.keys(snapRoles).forEach(k => {
    const now = JSON.stringify((C.ROLES[k].perms || []).filter(p => !/^org\./.test(p)).slice().sort()) + '|' + JSON.stringify((C.ROLES[k].nav || []).filter(n => n.k !== 'g-org').map(n => n.k));
    eq(now, snapRoles[k], 'role ' + k);
    if (ORG_ROLES.indexOf(k) < 0) ok(!(C.ROLES[k].perms || []).some(p => /^org\./.test(p)), 'no org perm for ' + k);
  });
  Object.keys(snapX).forEach(k => eq(JSON.stringify(X.rolePerms(k).filter(p => !/^org\./.test(p)).slice().sort()), snapX[k], 'access role ' + k));
  eq(JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants])), snapUsers, 'users'); eq(JSON.stringify(X.PLANTS), snapPlants, 'plants');
});
add('A02', 'Owner, System Admin and Super Admin see Organisasi; finance, production, kasir and client do not (EBR-29)', () => {
  ['aji', 'adit', 'rama'].forEach(u => { const c = as(u); ok(O.canView(c) && O.canManage(c), u + ' manage'); ok(X.canScreen(c, 'ORG-001'), u + ' opens ORG-001'); ok(flat(c.nav).some(n => n.s === 'ORG-001'), u + ' nav'); });
  ['budi', 'santi', 'kasir', 'made', 'sari.grandvista'].forEach(u => { const c = as(u); ok(!O.canView(c), u + ' no view'); ok(!X.canScreen(c, 'ORG-001'), u + ' cannot open'); eq(X.authorize(c, 'ORG-001').code, 'noperm', u + ' direct route refused'); });
});
add('A03', 'Permissions survive the System Admin demo reset', () => {
  const S = require(R + 'jfos-sys.js'); if (S && S._reset) S._reset(); ok(O.canManage(as('adit')), 'sysadmin still manages after reset');
});
add('B01', 'Seed: one Head Office, brands J Fresh Laundry and R Laundry, no Memiresh (Section 05, EAC-T18, EAC-T20)', () => {
  O._reset(); eq(O.headOffice().id, 'HO-01', 'one HO'); eq(O.addHeadOffice().code, 'one_ho', 'second HO refused');
  eq(O.brands().map(b => b.n).join('|'), 'J Fresh Laundry|R Laundry', 'brands'); ok(!JSON.stringify(O.state()).includes('Memiresh'), 'no Memiresh');
  O.outlets().forEach(o => ok(O.brand(o.brand), 'outlet ' + o.id + ' has a brand reference'));
});
add('B02', 'Outlet 1 of J Fresh Laundry and Outlet 1 of R Laundry stay different (EAC-T19)', () => {
  O._reset(); const a = O.outlet('JF-001'), b = O.outlet('RL-001');
  eq(a.n, '1', 'JF name'); eq(b.n, '1', 'RL name'); ok(a.id !== b.id, 'different ids');
  ok(O.outletLabel('JF-001')[0] !== O.outletLabel('RL-001')[0], 'labels differ'); eq(O.outletLabel('RL-001')[0], 'R Laundry · Outlet 1', 'label');
  eq(O.saveOutlet(as('aji'), { brand: 'JF', id: 'JF-009', n: '1' }, R0).code, 'invalid', 'same name twice in one brand refused');
  ok(O.saveOutlet(as('aji'), { brand: 'RL', id: 'RL-002', n: '2' }, R0).ok, 'name 2 in R Laundry ok');
});
add('B03', 'Outlet code convention and immutability', () => {
  O._reset(); const c = as('aji');
  eq(O.nextOutletCode('JF'), 'JF-003', 'next code'); eq(O.saveOutlet(c, { brand: 'JF', id: 'X-1', n: '3' }, R0).code, 'invalid', 'bad code');
  eq(O.saveOutlet(c, { brand: 'JF', id: 'RL-005', n: '3' }, R0).code, 'invalid', 'prefix must match brand');
  eq(O.saveOutlet(c, { brand: 'JF', id: 'JF-001', n: '3' }, R0).code, 'invalid', 'duplicate code');
  ok(O.saveOutlet(c, { orig: 'JF-002', id: 'ZZ-999', brand: 'RL', n: '2B' }, R0).ok, 'edit'); const o = O.outlet('JF-002'); eq(o.brand, 'JF', 'brand unchanged'); eq(o.n, '2B', 'name changed');
});
add('C01', 'Head Office scope = every active outlet of managed brands; new outlet joins automatically (EBR-19, EBR-38, EAC-T23, EAC-T24)', () => {
  O._reset(); const c = as('aji');
  eq(O.orgScope('EMP-040').outlets.join(','), 'JF-001,JF-002', 'Ayu (JF only)');
  ok(O.saveOutlet(c, { brand: 'JF', id: 'JF-003', n: '3' }, R0).ok, 'new JF outlet');
  eq(O.orgScope('EMP-040').outlets.join(','), 'JF-001,JF-002,JF-003', 'Ayu gets Outlet 3');
  ok(O.saveOutlet(c, { brand: 'RL', id: 'RL-002', n: '2' }, R0).ok, 'new RL outlet');
  ok(O.orgScope('EMP-040').outlets.indexOf('RL-002') < 0, 'no other brand (EAC-T26 at org level)');
  ok(O.orgScope('EMP-050').outlets.indexOf('RL-002') >= 0, 'Aji manages both brands');
  ok(O.setOutletActive(c, 'JF-003', false, R0).ok, 'deactivate'); ok(O.orgScope('EMP-040').outlets.indexOf('JF-003') < 0, 'inactive outlet leaves the scope');
});
add('C02', 'Explicit outlet list is not widened by a new outlet; extra access keeps the primary (EAC-T22, EAC-T25)', () => {
  O._reset(); const sc0 = O.orgScope('EMP-021');
  eq(sc0.primary, 'JF-001', 'primary'); eq(sc0.outlets.join(','), 'JF-001,JF-002', 'primary + extra');
  ok(O.saveOutlet(as('aji'), { brand: 'JF', id: 'JF-003', n: '3' }, R0).ok, 'new outlet');
  eq(O.orgScope('EMP-021').outlets.join(','), 'JF-001,JF-002', 'not widened'); eq(O.placement('EMP-021').outlet, 'JF-001', 'primary unchanged');
});
add('C03', 'Organization scope grants no permission (module/action stay in the access engine)', () => {
  O._reset(); const before = as('made').perms.slice().sort().join();
  ok(O.setPlacement(as('aji'), 'EMP-001', { type: 'outlet', outlet: 'JF-001', dept: 'DEP-OPS', job: 'JOB-004', extra: ['JF-002', 'RL-001'] }, R0).ok, 'extra outlets');
  eq(as('made').perms.slice().sort().join(), before, 'perms unchanged'); eq(JSON.stringify(as('made').plants), JSON.stringify(['PL-01']), 'plants unchanged');
});
add('D01', 'One primary placement per employee; change keeps history with before/after (EBR-16, EBR-17)', () => {
  O._reset(); const c = as('adit'), n0 = O.placements().length;
  const r = O.setPlacement(c, 'EMP-001', { type: 'ho', dept: 'DEP-OPS', job: 'JOB-002', brands: ['JF'] }, 'Pindah ke kantor pusat');
  ok(r.ok, JSON.stringify(r.msg)); eq(O.placements().length, n0, 'still one record'); eq(O.placements().filter(p => p.emp === 'EMP-001').length, 1, 'one primary');
  const h = O.history({ target: 'EMP-001' })[0];
  eq(h.ev, 'PLACEMENT.CHANGE', 'event'); eq(h.before.type, 'outlet', 'before'); eq(h.after.type, 'ho', 'after'); eq(h.reason, 'Pindah ke kantor pusat', 'reason'); ok(h.actor.id && h.at, 'actor + timestamp');
  eq(O.setPlacement(c, 'EMP-001', { type: 'ho', dept: 'DEP-OPS', job: 'JOB-002', brands: ['JF'] }, R0).code, 'nochange', 'no-op refused');
});
add('D02', 'Placement validation', () => {
  O._reset(); const c = as('aji');
  eq(O.setPlacement(c, 'EMP-061', { type: 'ho', dept: 'DEP-OPS', job: 'JOB-004', brands: [] }, R0).errors.brands ? 1 : 0, 1, 'HO needs a managed brand');
  eq(O.setPlacement(c, 'EMP-061', { type: 'outlet', dept: 'DEP-OPS', job: 'JOB-008', outlet: 'JF-001' }, R0).errors.job ? 1 : 0, 1, 'position of another department');
  eq(O.setPlacement(c, 'EMP-061', { type: 'outlet', dept: 'DEP-OPS', job: 'JOB-004', outlet: 'XX-001' }, R0).errors.outlet ? 1 : 0, 1, 'unknown outlet');
  eq(O.setPlacement(c, 'EMP-060', { type: 'outlet', dept: 'DEP-OPS', job: 'JOB-004', outlet: 'JF-001' }, R0).code, 'invalid', 'resigned employee');
  eq(O.setPlacement(c, 'EMP-999', { type: 'outlet' }, R0).code, 'notfound', 'unknown employee');
  const r = O.setPlacement(c, 'EMP-061', { type: 'outlet', dept: 'DEP-OPS', job: 'JOB-004', outlet: 'JF-001', extra: ['JF-001', 'JF-002'] }, R0);
  ok(r.ok, 'valid'); eq(r.placement.extra.join(), 'JF-002', 'primary is not repeated as extra');
});
add('E01', 'No permission, no change; reason required on every change', () => {
  O._reset(); const s0 = JSON.stringify(O.state());
  const b = as('budi'), p = as('santi');
  [b, p].forEach(c => {
    eq(O.saveBrand(c, { id: 'XL', n: 'X' }, R0).code, 'noperm', 'brand'); eq(O.saveOutlet(c, { brand: 'JF', id: 'JF-010', n: '10' }, R0).code, 'noperm', 'outlet');
    eq(O.setPlacement(c, 'EMP-001', { type: 'ho' }, R0).code, 'noperm', 'placement'); eq(O.setOutletActive(c, 'JF-002', false, R0).code, 'noperm', 'deactivate');
    eq(O.saveHeadOffice(c, { n: 'X' }, R0).code, 'noperm', 'HO');
  });
  eq(O.saveBrand(as('aji'), { id: 'XL', n: 'X' }, '').code, 'reason', 'no reason');
  eq(JSON.stringify(O.state()), s0, 'state unchanged');
});
add('E02', 'Records in use cannot be deactivated; nothing can be deleted', () => {
  O._reset(); const c = as('aji');
  eq(O.setOutletActive(c, 'JF-001', false, R0).code, 'in_use', 'outlet is a primary placement'); eq(O.setBrandActive(c, 'JF', false, R0).code, 'in_use', 'brand has active outlets');
  eq(O.setDeptActive(c, 'DEP-OPS', false, R0).code, 'in_use', 'dept in use'); eq(O.setJobActive(c, 'JOB-004', false, R0).code, 'in_use', 'job in use');
  // Every seeded position is used since the demo placements (2026-12-10): add an unused one to deactivate.
  const nj = O.saveJob(c, { n: 'Posisi Uji', dept: 'DEP-OPS' }, R0); ok(nj.ok, 'new job'); const jid = (nj.job || {}).id;
  ok(O.setJobActive(c, jid, false, R0).ok, 'unused job can be deactivated'); eq(O.job(jid).st, 'inactive', 'kept as inactive');
  ok(Object.keys(O).every(k => !/delete|remove|purge/i.test(k)), 'no delete function');
});
add('E03', 'Masters: brand, department and position create/edit with duplicate checks', () => {
  O._reset(); const c = as('rama');
  eq(O.saveBrand(c, { id: 'JF', n: 'Dup' }, R0).code, 'invalid', 'dup brand code'); eq(O.saveBrand(c, { id: 'ZZ', n: 'r laundry' }, R0).code, 'invalid', 'dup brand name');
  ok(O.saveDept(c, { n: 'Quality' }, R0).ok, 'dept'); eq(O.saveDept(c, { n: 'operasional' }, R0).code, 'invalid', 'dup dept');
  const d = O.depts().filter(x => x.n[0] === 'Quality')[0]; ok(O.saveJob(c, { n: 'QC Lead', dept: d.id }, R0).ok, 'job');
  eq(O.saveJob(c, { n: 'QC Lead 2', dept: 'DEP-NOPE' }, R0).code, 'invalid', 'job needs active dept');
  ok(O.saveHeadOffice(c, { n: 'Head Office JFRESH' }, R0).ok, 'HO rename'); eq(O.headOffice().n, 'Head Office JFRESH', 'HO name');
  eq(O.history().length, 3, 'three history entries (dept, job, head office)');
});
add('F01', 'Identity mapping: plants to outlets, employees to placements and departments', () => {
  O._reset(); const m = O.mapping();
  eq(m.plants.filter(p => p.id === 'PL-01')[0].outlets.join(), 'JF-001,RL-001', 'PL-01 serves two outlets');
  ok(m.counts.employees > m.counts.placed, 'unplaced employees are listed (no user account)');
  eq(O.placements().filter(p => !p.demo).length, 7, 'seeded placements'); ok(O.placements().filter(p => p.demo).every(p => p.outlet === 'JF-001' && p.type === 'outlet'), 'demo placements = JF-001 example');
  ok(m.employees.filter(e => e.emp === 'EMP-001')[0].deptMatch === 'DEP-OPS', 'Operasional matched');
});
add('F02', 'Demo store only: nothing calls a server', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, R, 'jfos-org.js'), 'utf8');
  ok(!/supabase|fetch\(|XMLHttpRequest|JFCLOUD/.test(src), 'no network or cloud calls'); eq(O.KEY, 'jfos-org-v1', 'own localStorage key');
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
