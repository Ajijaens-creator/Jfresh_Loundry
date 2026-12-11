#!/usr/bin/env node
/* Runs the Four Demo Portal + workflow label (JF-IMP-PROD-001 v2.2 Phase 01 + 03) test cases. Loaded after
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
opt('jfos-org.js', m => m.install(C, X));
// Baseline of every active account's access before the portal grouping runs: grouping must change nothing.
const before = {}; X.USERS.forEach(u => { try { const c = X.resolve(u.id); before[u.u] = c && c.ok ? c.roleKey + '|' + c.perms.slice().sort().join(',') : 'x:' + (c && c.code); } catch (e) { before[u.u] = 'err'; } });
const PT = require(R + 'jfos-portals.js');

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u); return c; }
const LEGACY = /\b(Team|Tim) [1-4]\b/;
function txt(v) { return v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.join(' ') : (v.id || '') + ' ' + (v.en || ''); }

add('P01', 'Demo panel has exactly four portals: Customer, Production, Cashier, Management', () => {
  eq(PT.PORTALS.map(p => p.k).join(), 'customer,production,cashier,management', 'portal order');
  PT.PORTALS.forEach(p => { ok(txt(p.n).trim() && txt(p.d).trim() && p.icon, 'name, description and icon: ' + p.k); });
});
add('P02', 'Every demo account appears exactly once (portal, legacy or sign-in scenario)', () => {
  const g = PT.group(X), seen = [];
  PT.PORTALS.forEach(p => { g[p.k].main.concat(g[p.k].legacy).forEach(d => seen.push(d.u)); }); g.tests.forEach(d => seen.push(d.u)); g.hidden.forEach(d => seen.push(d.u));
  eq(seen.length, X.DEMO.length, 'count'); eq(new Set(seen).size, seen.length, 'no duplicates');
  X.DEMO.forEach(d => ok(seen.indexOf(d.u) >= 0, 'listed: ' + d.u));
});
add('P03', 'Accounts land in the portal of their main role; legacy Production workspaces are marked transition', () => {
  const g = PT.group(X), u = l => l.map(d => d.u);
  // JF-FIX-PROD-006 §08: the Production portal lists only the 9 employees of the access matrix; older Production demo accounts are hidden (not deleted).
  eq(u(g.production.main).join(), 'wayan.balik,kadek.suriani,istri.mayuniari,andika.yasa,ketut.ganti,eka.sriani,nyoman.lestari,adri.putra,putu.astri', 'Production roster');
  eq(g.production.legacy.length, 0, 'no legacy Production account listed');
  ['santi', 'yoga', 'made', 'putu', 'arta', 'luh', 'ketut'].forEach(x => ok(u(g.hidden).indexOf(x) >= 0, x + ' hidden from the demo panel'));
  ok(u(g.cashier.main).indexOf('kasir') >= 0, 'kasir in Cashier');
  ['aji', 'saras', 'budi', 'adit', 'rama'].forEach(x => ok(u(g.management.main).indexOf(x) >= 0, x + ' in Management'));
  ['sari.grandvista', 'arya.jaens'].forEach(x => ok(u(g.customer.main).indexOf(x) >= 0, x + ' in Customer'));
  ['nyoman', 'rina', 'gede', 'dewa'].forEach(x => ok(u(g.tests).indexOf(x) >= 0, x + ' as sign-in scenario, not inside a portal'));
});
add('P04', 'Portals are not roles: grouping changes no role, permission or account (no RBAC bypass)', () => {
  PT.group(X);
  X.USERS.forEach(u => { let now; try { const c = X.resolve(u.id); now = c && c.ok ? c.roleKey + '|' + c.perms.slice().sort().join(',') : 'x:' + (c && c.code); } catch (e) { now = 'err'; } eq(now, before[u.u], 'access of ' + u.u); });
  ['operator', 'prod1', 'prod2', 'prod3', 'driver', 'production', 'kasir', 'client'].forEach(k => ok(X.ROLES[k], 'role key kept: ' + k));
  const src = require('fs').readFileSync(require('path').join(__dirname, R, 'jfos-portals.js'), 'utf8');
  ok(!/password|login\(|setSession|supabase|fetch\(/.test(src), 'portal grouping never signs in or calls a server');
  PT.group(X).production.main.forEach(d => eq(Object.keys(d).sort().join(), 'd,u', 'only username + label exposed'));
});
add('W01', 'WFA-02: no "Team 1/2/3" on Production sidebar, screen titles, workflow, handover and checklist labels', () => {
  const c = as('santi'), items = c.nav.reduce((a, n) => a.concat(n.sub || [n]), []);
  items.forEach(n => { ok(!LEGACY.test(txt(n.l)), 'menu ' + n.k); [n.s].concat(n.also || []).forEach(s => { const sc = C.screen(s); ok(sc, 'screen ' + s); ok(!LEGACY.test(txt(sc.n)), 'title ' + s + ': ' + txt(sc.n)); }); });
  Object.keys(PR.TEAMS).forEach(k => { ok(!LEGACY.test(txt(PR.TEAMS[k].n)) && !LEGACY.test(txt(PR.TEAMS[k].short)), 'workflow name ' + k); });
  Object.keys(PR.HO_KIND).forEach(k => ok(!LEGACY.test(txt(PR.HO_KIND[k].n)), 'handover ' + k));
  Object.keys(PR.CHK_TABS).forEach(k => ok(!LEGACY.test(txt(PR.CHK_TABS[k])), 'checklist tab ' + k));
  Object.keys(PR.STAGE).forEach(k => ok(!LEGACY.test(txt(PR.STAGE[k][0])), 'stage ' + k));
});
add('W02', 'WFA-02: legacy role names and demo labels use workflow names; role keys and routes unchanged', () => {
  ['prod1', 'prod2', 'prod3'].forEach(k => { ok(!LEGACY.test(txt(X.ROLES[k].n)), 'role name ' + k + ': ' + txt(X.ROLES[k].n)); });
  X.DEMO.forEach(d => ok(!LEGACY.test(txt(d.d)), 'demo label ' + d.u + ': ' + txt(d.d)));
  eq(as('putu').landing, 'HOM-T1-001', 'route ID kept'); eq(as('arta').landing, 'HOM-T2-001', 'route ID kept'); eq(as('luh').landing, 'HOM-T3-001', 'route ID kept');
});
add('W03', 'WFA-12: relabel does not change authority (legacy team scope and handover permissions as before)', () => {
  eq(PR.teamOf(as('putu')), 't1', 'putu scope'); eq(PR.teamOf(as('arta')), 't2', 'arta scope'); eq(PR.teamOf(as('santi')), 'all', 'production scope');
  eq(PR.HO_KIND.t1t2.perm, 'prod.ho12', 'perm'); eq(PR.HO_KIND.t2t3.perm, 'prod.ho23', 'perm'); eq(PR.HO_KIND.t3log.perm, 'prod.ho3l', 'perm');
});

let fail = 0;
for (const t of T) { let err = null; try { t.fn(); } catch (e) { err = e.message; fail++; } console.log((err ? 'FAIL' : 'PASS') + '  ' + t.id + '  ' + t.n + (err ? '\n      ' + err : '')); }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
