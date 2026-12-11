#!/usr/bin/env node
/* Runs the Storage & Staging (JFSTG, JF-IMP-PROD-001 v2.2 NV-P14 + JF-FIX-PROD-001) test cases. The engine is
   installed after every existing engine in the same order as app/index.html. Synthetic demo data only, in
   memory (no localStorage, no network). Exit code 1 on failure. */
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
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG);
opt('jfos-org.js', m => m.install(C, X));

// Baseline before the storage engine installs: only the documented additive changes may appear.
X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const snapRoles = {}; Object.keys(C.ROLES).forEach(k => { snapRoles[k] = { perms: (C.ROLES[k].perms || []).slice().sort(), nav: (C.ROLES[k].nav || []).map(n => n.k) }; });
const snapX = {}; Object.keys(X.ROLES).forEach(k => { snapX[k] = X.rolePerms(k).slice().sort(); });
const snapUsers = JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants]));
const G = require(R + 'jfos-storage.js'); G.install(C, X, PR); W.useStorage(G);

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function flat(nav) { return nav.reduce((a, n) => a.concat(n.sub ? n.sub : [n]), []); }
// JF-FIX-PROD-005: packages wait for Put Away only after a valid Packing → Storage & Staging handover.
// The seed has no such package, so every reset packs B-2610-002 (QC passed 68 pcs) into 4 packages and sends
// them to Storage & Staging as santi. Legacy B-2610-001 (Direct Handover to the driver) never waits here.
function reset() { PR._reset(); G._reset(); const c = as('santi'); const p = PR.pack(c, 'B-2610-002', { pkgs: 4, label: 'qr' }); if (!p.ok) throw new Error('fixture pack: ' + p.msg); const s = PR.toStorage(c, 'B-2610-002', {}); if (!s.ok) throw new Error('fixture storage: ' + s.msg); }
const KAY = 'ORD-2610-113';
function kay(c) { return G.waiting(c).filter(p => p.ord === KAY).map(p => p.id); }

/* ---------- FIX-STG: menu, position, route, single module ---------- */
add('FIX-STG-01', 'Storage & Staging is visible in the Production sidebar', () => {
  ok(flat(as('santi').nav).some(n => n.k === 'pstg' && n.s === 'STG-001'), 'menu item pstg → STG-001');
});
add('FIX-STG-02', 'Position: after Packing, before Dispatch & Delivery', () => {
  const k = flat(as('santi').nav).map(n => n.k);
  eq(k.indexOf('pstg'), k.indexOf('ppack') + 1, 'after Packing'); eq(k.indexOf('pdlv'), k.indexOf('pstg') + 1, 'before Dispatch & Delivery');
});
add('FIX-STG-03', 'Production Workflow group has 8 menus; sidebar has 14 menus', () => {
  const c = as('santi'), g = c.nav.filter(n => n.sub && n.k === 'g-pflow')[0];
  ok(g, 'workflow group'); eq(g.sub.map(n => n.k).join(','), 'ppick,prcv,pwash,pfin,pqc,ppack,pstg,pdlv', 'workflow order');
  eq(flat(c.nav).length, 14, 'total menus'); eq(W.PENDING.length, 0, 'nothing pending');
});
add('FIX-STG-04', 'Route STG-001 exists, opens for production, and every tab key is handled', () => {
  const sc = C.screen('STG-001'); ok(sc, 'screen registered'); eq(sc.p, 'stg.view', 'screen perm');
  ok(X.canScreen(as('santi'), 'STG-001'), 'production opens'); ok(X.canScreen(as('saras'), 'STG-001'), 'supervisor opens');
  ok(!X.canScreen(as('putu'), 'STG-001'), 'legacy prod1 does not (no change to legacy roles)');
  const src = fs.readFileSync(path.join(__dirname, '../app/screens-storage.js'), 'utf8');
  ['ov', 'stored', 'put', 'map', 'ret', 'tr', 'back', 'rem', 'hist', 'rack'].forEach(t => ok(new RegExp("\\['" + t + "'").test(src) && new RegExp('\\b' + t + ': tab').test(src), 'tab ' + t));
});
add('FIX-STG-05', 'One module only: a single Storage screen and menu, no duplicate', () => {
  const ids = G.SCREENS.map(s => s.id); eq(ids.join(','), 'STG-001', 'one screen');
  eq(flat(as('santi').nav).filter(n => n.s === 'STG-001').length, 1, 'one menu entry for production');
  eq(flat(as('saras').nav).filter(n => n.s === 'STG-001').length, 1, 'one menu entry for supervisor');
});
add('FIX-STG-06', 'Mobile bottom nav stays at most 5 items', () => { ok(as('santi').mnav.length <= 5, 'mnav'); });

/* ---------- Permissions (Section 22/28) ---------- */
add('P01', 'Production: Put Away, Retrieval, Transfer and report QC issue; no rack master, Return to QC or reprint', () => {
  const c = as('santi');
  ['stg.view', 'stg.move', 'stg.issue'].forEach(p => ok(c.perms.indexOf(p) >= 0, 'has ' + p));
  ['stg.qc', 'stg.rack', 'stg.label'].forEach(p => ok(c.perms.indexOf(p) < 0, 'must not have ' + p));
});
add('P02', 'Supervisor and Operations Manager hold every storage permission; owner view only', () => {
  const s = as('saras'); Object.keys(G.PERMS).forEach(p => ok(s.perms.indexOf(p) >= 0, 'supervisor ' + p));
  Object.keys(G.PERMS).forEach(p => ok(X.rolePerms('opsmgr').indexOf(p) >= 0, 'opsmgr ' + p));
  const o = X.rolePerms('owner').filter(p => /^stg\./.test(p)); eq(o.join(','), 'stg.view', 'owner');
});
add('P03', 'Production refused for Admin/Supervisor actions', () => {
  reset(); const c = as('santi');
  eq(G.saveRack(c, { code: 'Z-01', cap: 5, plant: 'PL-01' }, 'test rack').code, 'noperm', 'rack master');
  eq(G.reprint(c, 'PKG-2610-090-01', 'torn label').code, 'noperm', 'reprint');
  const r = G.reportQc(c, 'PKG-2610-090-01', 'stain found'); ok(r.ok, 'report');
  eq(G.decideQc(c, r.issue.id, true, 'ok').code, 'noperm', 'Return to QC decision');
});
add('P04', 'Additive only: existing roles, menus and users unchanged apart from stg.* and one supervisor/opsmgr menu', () => {
  const STG_ROLES = Object.keys(G.ROLE_PERMS);
  Object.keys(snapRoles).forEach(k => {
    const now = (C.ROLES[k].perms || []).slice().sort(), was = snapRoles[k].perms;
    eq(JSON.stringify(now.filter(p => !/^stg\./.test(p))), JSON.stringify(was), 'perms ' + k);
    const nav = (C.ROLES[k].nav || []).map(n => n.k);
    eq(JSON.stringify(nav), JSON.stringify(['supervisor', 'opsmgr'].indexOf(k) >= 0 ? snapRoles[k].nav.concat(['stg']) : snapRoles[k].nav), 'nav ' + k);
  });
  Object.keys(snapX).forEach(k => {
    const added = X.rolePerms(k).filter(p => snapX[k].indexOf(p) < 0);
    eq(JSON.stringify(added.sort()), JSON.stringify((G.ROLE_PERMS[k] || []).slice().sort()), 'added perms ' + k);
    eq(snapX[k].filter(p => X.rolePerms(k).indexOf(p) < 0).length, 0, 'nothing removed ' + k);
    if (STG_ROLES.indexOf(k) < 0) eq(added.length, 0, 'no change for ' + k);
  });
  eq(JSON.stringify(X.USERS.map(u => [u.u, u.roles, u.plants])), snapUsers, 'users');
});

/* ---------- Put Away / Single Rack Rule / Partial ---------- */
add('S01', 'Only packed packages (QC passed + packing saved) wait for Put Away', () => {
  reset(); const c = as('santi'), w = G.waiting(c);
  ok(w.length > 0, 'seed has packed packages');
  w.forEach(p => { const b = PR.batch(p.batch); ok(G.ELIGIBLE.indexOf(b.stage) >= 0, p.id + ' stage ' + b.stage); ok(b.pack && b.pack.pkgs.some(x => x.id === p.id), 'package from packing'); });
  const nb = PR.batches(['pack_q'])[0]; if (nb) ok(!w.some(p => p.batch === nb.id), 'not yet packed is not waiting');
  eq(G.putAway(c, ['PKG-2610-090-01'], 'RK-002').code, 'eligible', 'already stored cannot be put away again');
});
add('S02', 'Partial storage, then Single Rack Rule forces the same rack', () => {
  reset(); const c = as('santi'), ids = kay(c); ok(ids.length >= 2, 'Kayana packages');
  const r1 = G.putAway(c, ids.slice(0, 2), 'RK-002'); ok(r1.ok, 'partial put away'); eq(r1.n, 2, 'two stored');
  eq(G.orderRack(KAY), 'RK-002', 'order rack');
  const r2 = G.putAway(c, ids.slice(2), 'RK-003'); eq(r2.code, 'single', 'other rack refused'); eq(r2.rack, 'RK-002', 'points to current rack');
  ok(G.putAway(c, ids.slice(2), 'RK-002').ok, 'same rack accepted'); eq(G.waiting(c).filter(p => p.ord === KAY).length, 0, 'none left waiting');
  const h = G.history(c, { ord: KAY }).filter(x => x.ev === 'PUTAWAY'); eq(h.length, ids.length, 'one history row per package');
  ok(h.every(x => x.actor.id === 'EMP-150' && x.to === 'RK-002' && x.at), 'actor, rack, time recorded');
});
add('S03', 'Mixed rack: one rack may hold several customers, each package keeps its own ID', () => {
  reset(); const c = as('santi'), o = G.occupancy('RK-001');
  ok(o.clients >= 2, 'seed rack has two customers'); ok(G.putAway(c, kay(c), 'RK-001').ok, 'another customer on the same rack');
  eq(G.occupancy('RK-001').clients, o.clients + 1, 'three customers'); const ids = G.pkgs(c, { rack: 'RK-001' }).map(p => p.id); eq(new Set(ids).size, ids.length, 'unique IDs');
});
add('S04', 'Partial Retrieval, then Dynamic Rack Reassignment once the order has no package on a rack', () => {
  reset(); const c = as('santi');
  const r = G.retrieve(c, ['PKG-2610-092-01'], ''); ok(r.ok, 'partial retrieval');
  eq(G.orderRack('ORD-2610-092'), 'RK-004', 'order still on B-01');
  eq(G.returnToRack(c, ['PKG-2610-092-01'], 'RK-005', 'customer not home').code, 'single', 'must return to B-01 while others remain');
  ok(G.retrieve(c, ['PKG-2610-092-02', 'PKG-2610-092-03'], '').ok, 'retrieve the rest'); eq(G.orderRack('ORD-2610-092'), null, 'no active rack');
  const back = G.returnToRack(c, ['PKG-2610-092-01', 'PKG-2610-092-02', 'PKG-2610-092-03'], 'RK-005', 'handover cancelled'); ok(back.ok, 'new rack allowed (BR-105)');
  const p = G.pkg('PKG-2610-092-01'); eq(p.rack, 'RK-005', 'on new rack'); eq(p.storedAt, '2026-10-04T16:40:00.000Z', 'original storedAt kept');
  ok(G.history(c, { pkg: 'PKG-2610-092-01' }).some(h => h.ev === 'RETRIEVE' && h.from === 'RK-004'), 'old location recorded');
});
add('S05', 'Retrieval is not customer receipt: package is retrieved, not delivered, and production data is untouched', () => {
  reset(); const c = as('santi');
  ok(G.putAway(c, kay(c), 'RK-002').ok, 'put away'); const before = JSON.stringify(PR.state()); ok(G.retrieve(c, kay(c).concat(G.pkgs(c, { ord: KAY }).map(p => p.id)), '').ok, 'retrieve');
  ok(G.pkgs(c, { ord: KAY }).every(p => p.st === 'retrieved'), 'state retrieved');
  eq(JSON.stringify(PR.state()), before, 'JFPROD batches unchanged (no stage change, no POD)');
});
add('S06', 'Rack Transfer moves every stored package of the order, keeps aging, requires a reason', () => {
  reset(); const c = as('santi'), a0 = G.pkg('PKG-2610-090-01').storedAt;
  eq(G.transfer(c, 'ORD-2610-090', 'RK-003', '').code, 'reason', 'reason required');
  eq(G.transfer(c, 'ORD-2610-090', 'RK-001', 'same').code, 'same', 'same rack refused');
  eq(G.transfer(c, 'ORD-2610-090', 'RK-007', 'other plant').code, 'scope', 'rack outside work location refused');
  const r = G.transfer(c, 'ORD-2610-090', 'RK-003', 'rack A-01 full'); ok(r.ok, 'transfer'); eq(r.n, 2, 'both packages');
  ok(G.pkgs(c, { ord: 'ORD-2610-090' }).every(p => p.rack === 'RK-003'), 'all on A-03'); eq(G.pkg('PKG-2610-090-01').storedAt, a0, 'aging not reset');
  eq(G.pkg('PKG-2610-091-01').rack, 'RK-001', 'other order on the rack untouched');
});
add('S07', 'Stored Package QC Issue: production reports, supervisor authorizes Return to QC or rejects', () => {
  reset(); const c = as('santi'), s = as('saras');
  const r = G.reportQc(c, 'PKG-2610-090-01', 'damp smell'); ok(r.ok, 'report'); eq(G.pkg('PKG-2610-090-01').st, 'stored', 'stays on rack until decided');
  eq(G.reportQc(c, 'PKG-2610-090-01', 'again').code, 'open', 'one open report per package');
  eq(G.summary(c).issues, 1, 'counted'); ok(W.dashboard(c).att.some(a => a.k === 'stgqc'), 'shows on Production attention');
  eq(G.decideQc(s, r.issue.id, true, '').code, 'reason', 'reason required');
  ok(G.decideQc(s, r.issue.id, true, 'confirmed damp').ok, 'Return to QC'); const p = G.pkg('PKG-2610-090-01');
  eq(p.st, 'qc_return', 'not available for handover'); eq(p.rack, null, 'left the rack'); eq(p.lastRack, 'RK-001', 'old rack recorded');
  eq(G.retrieve(c, [p.id], '').code, 'state', 'cannot be retrieved for delivery');
  const r2 = G.reportQc(c, 'PKG-2610-090-02', 'small crease'); ok(G.decideQc(s, r2.issue.id, false, 'within standard').ok, 'reject');
  eq(G.pkg('PKG-2610-090-02').st, 'stored', 'rejected report: stays on rack');
});
add('S08', 'QR Code and barcode are two encodings of one Package ID; reprint keeps the ID', () => {
  reset(); const s = as('saras'), p = G.pkg('PKG-2610-091-01');
  eq(G.resolveCode(G.qr(p)), p.id, 'QR resolves'); eq(G.resolveCode(G.barcode(p)), p.id, 'barcode resolves'); eq(G.resolveCode('pkg-2610-091-01'), p.id, 'typed ID resolves');
  eq(G.resolveCode('NOPE-1'), null, 'unknown code');
  eq(G.pkgs(s, { q: G.qr(p) }).map(x => x.id).join(), p.id, 'search by QR'); ok(G.pkgs(s, { q: 'A-01' }).some(x => x.id === p.id), 'search by rack code');
  ok(G.pkgs(s, { q: 'santai' }).some(x => x.id === p.id), 'search by customer'); ok(G.pkgs(s, { q: 'ORD-2610-091' }).length === 1, 'search by order');
  const n0 = G.state().pkgs.length, r = G.reprint(s, p.id, 'label torn'); ok(r.ok, 'reprint'); eq(r.barcode, p.id, 'same ID'); eq(G.state().pkgs.length, n0, 'no new package record');
  const waitId = G.waiting(as('santi'))[0].id; eq(G.resolveCode(waitId), waitId, 'waiting package resolves for scan at put away');
});
add('S09', 'Capacity only warns (policy TBC): over-capacity put away succeeds with a warning', () => {
  reset(); const s = as('saras'), nr = G.saveRack(s, { code: 'T-01', cap: 1, plant: 'PL-01' }, 'test small rack'); ok(nr.ok, 'rack created');
  const r = G.putAway(s, kay(s), nr.rack.id); ok(r.ok, 'stored'); ok(r.warn, 'warning returned'); ok(G.occupancy(nr.rack.id).over, 'marked over');
});
add('S10', 'Rack Master: authorized create/edit, unique code per plant, no delete, cannot deactivate a rack in use', () => {
  reset(); const s = as('saras');
  eq(G.saveRack(s, { code: 'A-01', cap: 5, plant: 'PL-01' }, 'dup').code, 'code', 'duplicate code refused');
  ok(G.saveRack(s, { code: 'A-01', cap: 5, plant: 'PL-02', id: null }, 'dup other plant').code === 'code', 'PL-02 already has A-01 in seed');
  eq(G.saveRack(s, { code: 'Q-09', cap: 0, plant: 'PL-01' }, 'bad cap').code, 'cap', 'capacity range');
  eq(G.setRackActive(s, 'RK-001', false, 'close').code, 'inuse', 'rack with packages');
  ok(G.setRackActive(s, 'RK-006', false, 'not used').ok, 'empty rack deactivated'); eq(G.putAway(s, kay(s), 'RK-006').code, 'rack', 'inactive rack refused');
  eq(typeof G.deleteRack, 'undefined', 'no delete API'); eq(typeof G.deletePkg, 'undefined', 'no package delete API');
  ok(G.history(s).some(h => h.ev === 'RACK_OFF'), 'logged');
});
add('S11', 'Storage reminder follows the schedule (no 24/48/72 h threshold)', () => {
  reset(); const c = as('santi'), rm = G.reminders(c);
  eq(rm.filter(o => o.ord === 'ORD-2610-092')[0].state, 'overdue', 'schedule passed'); eq(rm.filter(o => o.ord === 'ORD-2610-090')[0].state, 'today', 'due today');
  ok(W.dashboard(c).att.some(a => a.k === 'storage'), 'overdue order on Production attention');
  const src = fs.readFileSync(path.join(__dirname, R, 'jfos-storage.js'), 'utf8'); ok(!/\b(24|48|72)\s*\*\s*36e5/.test(src), 'no fixed hour thresholds');
});
add('S12', 'Work location scope: plant users see only their plant racks and packages', () => {
  reset(); const c = as('santi');
  ok(G.racks(c, {}).every(r => r.plant === 'PL-01'), 'only PL-01 racks'); ok(G.racks(as('saras'), {}).some(r => r.plant === 'PL-02'), 'two-plant supervisor sees PL-02');
});
add('S13', 'No delete anywhere: history keeps every movement, and the engine has no network calls', () => {
  reset(); const c = as('santi'), n0 = G.history(c).length;
  G.retrieve(c, ['PKG-2610-091-01'], ''); G.returnToRack(c, ['PKG-2610-091-01'], 'RK-001', 'not collected');
  eq(G.history(c).length, n0 + 2, 'two rows added'); eq(G.state().pkgs.length, 6, 'package records kept');
  ['jfos-storage.js'].map(f => fs.readFileSync(path.join(__dirname, R, f), 'utf8')).concat([fs.readFileSync(path.join(__dirname, '../app/screens-storage.js'), 'utf8')])
    .forEach(src => ok(!/fetch\(|XMLHttpRequest|supabase|WebSocket|sendBeacon/i.test(src), 'no network/server call'));
});
add('S14', 'Production dashboard numbers come from the storage engine', () => {
  reset(); const c = as('santi'), d = W.dashboard(c), s = G.summary(c);
  eq(d.kpi.putaway, s.waiting, 'waiting'); eq(d.kpi.storedOrders, s.orders, 'orders'); eq(d.kpi.storedPkgs, s.stored, 'packages'); eq(d.notYet.indexOf('putaway'), -1, 'not "not yet available"');
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
