#!/usr/bin/env node
/* JF-FIX-PROD-004 Machine Master & Availability Alignment: MAC-01..MAC-11 against the real engines
   (jfos-prod.js + jfos-prodws.js), default demo state, no Phase 8 fixture. Exit code 1 on failure. */
global.window = undefined;
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const D = require(R + 'jfos-prod-data.js');

const T = []; const add = (id, n, fn) => T.push({ id, n, fn });
const ok = (v, w) => { if (!v) throw new Error(w || 'expected true'); };
const eq = (a, b, w) => { if (a !== b) throw new Error((w || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); };
const as = u => { const us = X.USERS.filter(x => x.u === u)[0]; const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u); return c; };
const SPV = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } };
const OPR = { uid: 'T-opr', roleKey: 'production', perms: ['prod.issue'], employee: { id: 'EMP-150' } };
const reset = () => { PR._reset(); LG._reset && LG._reset(); DL._reset && DL._reset(); };
const act = () => PR.state().mach.filter(m => !m.retired);
const g = (m, k) => m.groups.filter(x => x.k === k)[0];
// JF-FIX-PROD-009: the Beta demo releases the 10 washers once. Tests of the release mechanics start from a
// master where the washers are still unverified, as a freshly registered machine would be.
const unverifyWashers = () => act().filter(m => m.type === 'washer').forEach(m => { m.st = 'unverified'; });
const release = ids => ids.forEach(id => { const r = PR.setMachine(SPV, id, 'normal', 'Diperiksa supervisor'); if (!r.ok) throw new Error('release ' + id + ' ' + r.code); });
const SRC = [['01','washer','LG 18 Kg'],['02','washer','LG 18 Kg'],['03','washer','LG 18 Kg'],['04','washer','LG 18 Kg'],['05','washer','LG 18 Kg'],['06','washer','LG 18 Kg'],['07','washer','LG 18 Kg'],['08','washer','LG 18 Kg'],['09','washer','XGG 30 Kg'],['10','washer','XGG 30 Kg'],['1','dryer','Manual 30 Kg'],['2','dryer','Manual 30 Kg'],['3','dryer','Manual 30 Kg'],['4','dryer','Manual 30 Kg'],['A','iron','Boiler 30 Kg'],['B','iron','Boiler 30 Kg'],['C','iron','Boiler 30 Kg'],['D','iron','Boiler 30 Kg']];

add('MAC-01', '18 actual machines mapped from the source, names kept exactly (leading zero), stable IDs unique and not the name', () => {
  reset(); const a = act(); eq(a.length, 18, 'active machines');
  SRC.forEach((r, i) => { const m = a[i]; eq(m.name, r[0], 'name ' + i); eq(m.type, r[1], 'type ' + r[0]); eq(m.spec, r[2], 'spec ' + r[0]); ok(m.id !== m.name, 'id is not the name'); });
  eq(new Set(a.map(m => m.id)).size, 18, 'unique ids'); eq(new Set(PR.state().mach.map(m => m.id)).size, PR.state().mach.length, 'no duplicate id in the whole master');
  ok(a.filter(m => m.name === '01').length === 1 && a.filter(m => m.name === '1').length === 1, '"01" washer and "1" dryer are different assets');
});
add('MAC-02/03/04', 'Washers = Washing+Spinning, Dryers = Drying, Steam Irons = Ironing', () => {
  reset(); const a = act();
  a.filter(m => m.type === 'washer').forEach(m => eq(m.functions.join(','), 'washing,spinning', m.id));
  a.filter(m => m.type === 'dryer').forEach(m => eq(m.functions.join(','), 'drying', m.id));
  a.filter(m => m.type === 'iron').forEach(m => eq(m.functions.join(','), 'ironing', m.id));
  eq(a.filter(m => m.type === 'washer').length, 10); eq(a.filter(m => m.type === 'dryer').length, 4); eq(a.filter(m => m.type === 'iron').length, 4);
});
add('MAC-05/06/07', 'Dashboard groups by actual function; 18 physical assets, 28 registered functions; Spinning registered', () => {
  reset(); const m = W.machineAvailability(as('santi'));
  eq(m.groups.map(x => x.k).join(','), 'washing,spinning,drying,ironing', 'groups');
  eq(g(m, 'washing').total, 10); eq(g(m, 'spinning').total, 10); eq(g(m, 'drying').total, 4); eq(g(m, 'ironing').total, 4);
  eq(m.physical, 18, 'physical'); eq(m.functions, 28, 'functions'); ok(!g(m, 'spinning').na, 'spinning is not N/A');
  m.groups.forEach(x => eq(x.available + x.inUse + x.unavailable, x.total, x.k + ' adds up'));
});
add('MAC-08', 'Registered is not Available: unverified until a Supervisor releases it; production cannot release; reason required', () => {
  reset(); unverifyWashers(); let m = W.machineAvailability(as('santi'));
  m.groups.forEach(x => { eq(x.available, 0, x.k + ' available before release'); eq(x.unverified, x.total, x.k + ' unverified'); });
  ok(!PR.machAvail(PR.machine('MC-WM-01')), 'not allocatable');
  eq(PR.setMachine(OPR, 'MC-WM-01', 'normal', 'x').ok, false, 'production cannot release');
  eq(PR.setMachine(SPV, 'MC-WM-01', 'normal', '').code, 'reason', 'reason required');
  release(['MC-WM-01']); m = W.machineAvailability(as('santi'));
  eq(g(m, 'washing').available, 1); eq(g(m, 'spinning').available, 1); eq(g(m, 'drying').available, 0);
  ok(PR.auditLog({ rec: 'MC-WM-01' }).some(e => e.ev === 'MACHINE.STATUS'), 'release audited');
});
add('MAC-09a', 'One washer = one allocation: while it washes, Washing and Spinning are both In Use and it cannot take a second batch', () => {
  reset(); unverifyWashers(); release(['MC-WM-09', 'MC-WM-10']);
  const b = PR.batches(['wash_q']).filter(x => x.kg <= 30)[0]; ok(b, 'a washable batch');
  const c = { uid: 'T-arta', roleKey: 'prod2', perms: PR.ROLE_PERMS.prod2.slice(), employee: { id: 'EMP-071' } };
  const r = PR.startWash(c, b.id, { mach: 'MC-WM-09' }); ok(r.ok, 'start wash: ' + (r.msg && r.msg[1]));
  const m = W.machineAvailability(as('santi')); eq(g(m, 'washing').inUse, 1); eq(g(m, 'spinning').inUse, 1); eq(g(m, 'spinning').available, 1, 'only the other washer');
  ok(!PR.machAvail(PR.machine('MC-WM-09')), 'busy machine not available for any function');
});
add('MAC-09b', 'BR-59: a broken function is recorded per function; the other function is not offered until released (safety not confirmed)', () => {
  reset(); unverifyWashers(); release(['MC-WM-02']);
  eq(PR.setMachineFn(OPR, 'MC-WM-02', 'spinning', 'breakdown', 'Tidak memeras').ok, true, 'production reports');
  const mc = PR.machine('MC-WM-02'); eq(mc.fnSt.spinning, 'breakdown'); eq(mc.fnSt.washing, undefined, 'washing not marked broken');
  let m = W.machineAvailability(as('santi')); eq(g(m, 'spinning').fnBreakdown, 1); eq(g(m, 'washing').otherFnDown, 1); eq(g(m, 'washing').available, 0);
  ok(!PR.machAvail(mc), 'not allocatable');
  eq(PR.setMachineFn(OPR, 'MC-WM-02', 'spinning', 'ok', 'fixed').ok, false, 'production cannot release (BR-56)');
  eq(PR.setMachine(SPV, 'MC-WM-02', 'normal', 'x').code, 'fn', 'machine release blocked while a function is broken');
  eq(PR.setMachineFn(SPV, 'MC-WM-02', 'drying', 'breakdown', 'x').code, 'fn', 'unregistered function refused');
  eq(PR.setMachineFn(SPV, 'MC-WM-02', 'spinning', 'ok', 'Sudah diperbaiki').ok, true, 'supervisor releases');
  m = W.machineAvailability(as('santi')); eq(g(m, 'washing').available, 1); eq(g(m, 'spinning').available, 1);
  ok(PR.auditLog({ rec: 'MC-WM-02' }).filter(e => e.ev === 'MACHINE.FUNCTION').length === 2, 'both audited');
});
add('MAC-10', 'Retired Phase 8 machines keep history: batches, runs, work orders, downtime, plans still point at them; no new work', () => {
  reset(); const s = PR.state();
  D.MACH_RETIRED.forEach(id => { const m = PR.machine(id); ok(m, id + ' kept'); ok(m.retired, id + ' retired'); });
  ok(s.batches.some(b => b.runs.some(r => r.mach === 'W-02')), 'runs on W-02 kept');
  ok(s.wo.some(w => w.mach === 'D-03'), 'work order on D-03 kept'); ok(s.dt.some(d => /^D-|^W-/.test(d.mach)), 'downtime kept'); ok(s.plans.some(p => p.mach === 'W-01'), 'plans kept');
  ok(!PR.machAvail(PR.machine('W-02')), 'retired not allocatable'); eq(PR.setMachine(SPV, 'W-02', 'normal', 'x').code, 'retired');
  ok(!s.plans.some(p => /^MC-/.test(p.mach)) && !s.mhist.some(h => /^MC-/.test(h.mach)), 'no invented maintenance history for the actual machines');
  ok(PR.washers().every(m => !m.retired || m.batch), 'retired machines only listed while finishing an in-flight batch');
});
add('MAC-10b', 'Migration of a stored v1 state (16 old machines) is additive, runs once, never duplicates', () => {
  reset(); const o = JSON.parse(JSON.stringify(PR.state())); delete o.mmV; o.mach = o.mach.filter(m => m.mm !== 2); o.mach.forEach(m => { delete m.retired; delete m.retiredAt; delete m.retiredWhy; });
  eq(o.mach.length, 16, 'old stored state'); const runs0 = JSON.stringify(o.batches), wo0 = JSON.stringify(o.wo);
  let s = PR._loadRaw(JSON.stringify(o)); eq(s.mach.length, 34, '16 kept + 18 added'); eq(s.mach.filter(m => m.retired).length, 16, 'old retired'); eq(s.mmV, 2);
  eq(JSON.stringify(s.batches), runs0, 'batches/runs untouched'); eq(JSON.stringify(s.wo), wo0, 'work orders untouched');
  const again = JSON.parse(JSON.stringify(s)); delete again.mmV; s = PR._loadRaw(JSON.stringify(again)); eq(s.mach.length, 34, 'second run adds nothing');
  eq(new Set(s.mach.map(m => m.id)).size, 34, 'no duplicate ids');
});
add('MAC-11', 'Plant scope still applies: the machines belong to plant PL-01 and only users scoped to it see them', () => {
  reset(); const m = W.machineAvailability(as('santi')); eq(m.physical, 18);
  act().forEach(x => eq(x.plant, 'PL-01', x.id + ' plant')); eq(D.plant, 'PL-01');
  const c = as('santi'); const out = Object.assign({}, c, { plants: [] }); const m2 = W.machineAvailability(out);
  eq(m2 ? m2.physical : 0, 0, 'a production user without PL-01 in scope sees no machines');
});
add('MAC-12', 'JF-FIX-PROD-009 Beta demo: the 10 washers are released (Available, audited); dryers and steam irons stay unverified; BR-56 still applies', () => {
  reset(); const m = W.machineAvailability(as('santi'));
  eq(g(m, 'washing').available, 10, 'washing available'); eq(g(m, 'spinning').available, 10, 'spinning available');
  eq(g(m, 'drying').available, 0, 'drying not released'); eq(g(m, 'drying').unverified, 4); eq(g(m, 'ironing').unverified, 4);
  act().filter(x => x.type === 'washer').forEach(x => { eq(x.st, 'normal', x.id); ok(PR.machAvail(x), x.id + ' allocatable'); ok(PR.auditLog({ rec: x.id }).some(e => e.ev === 'MACHINE.STATUS' && e.from === 'unverified' && e.to === 'normal'), x.id + ' audited'); });
  D.MACH_RETIRED.forEach(id => ok(PR.machine(id).retired, id + ' stays retired'));
  eq(PR.setMachine(OPR, 'MC-WM-01', 'maintenance', 'x').ok, false, 'production still cannot change machine status');
  const b = PR.batches(['wash_q']).filter(x => x.kg <= 18)[0]; ok(b, 'a washable batch');
  const c = { uid: 'T-arta', roleKey: 'prod2', perms: PR.ROLE_PERMS.prod2.slice(), employee: { id: 'EMP-071' } };
  ok(PR.startWash(c, b.id, { mach: 'MC-WM-01' }).ok, 'production can pick a washer and start washing');
});
add('MAC-12b', 'JF-FIX-PROD-009 migration of a stored state: only still-unverified washers are released, a supervisor status is kept, runs once', () => {
  reset(); unverifyWashers(); const o = JSON.parse(JSON.stringify(PR.state())); delete o.mwrV;
  o.mach.filter(m => m.id === 'MC-WM-03')[0].st = 'maintenance'; o.mach.filter(m => m.id === 'MC-WM-04')[0].st = 'offline';
  let s = PR._loadRaw(JSON.stringify(o));
  eq(PR.machine('MC-WM-03').st, 'maintenance', 'maintenance kept'); eq(PR.machine('MC-WM-04').st, 'offline', 'offline kept');
  eq(s.mach.filter(m => m.type === 'washer' && !m.retired && m.st === 'normal').length, 8, '8 released');
  eq(PR.machine('MC-DR-01').st, 'unverified', 'dryer untouched');
  PR.machine('MC-WM-05').st = 'unverified'; s = PR._loadRaw(JSON.stringify(s)); eq(PR.machine('MC-WM-05').st, 'unverified', 'runs only once');
});

let pass = 0; T.forEach(c => { try { c.fn(); pass++; console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log(pass + '/' + T.length + ' passed'); process.exit(pass === T.length ? 0 : 1);
