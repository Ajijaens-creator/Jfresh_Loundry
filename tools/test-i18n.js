#!/usr/bin/env node
/* JF-FIX-ARCH-007 Global Bilingual Language System (JF-NP-GLS-001 v1.0) — Phase A (shared engine + shell) and
   Phase B (Production Portal) test cases. Synthetic demo data only. Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
const R = '../assets/js/';
const I = require(R + 'jfos-i18n.js');
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const PW = require(R + 'jfos-prodws.js'); PW.install(C, X, PR, LG);
const PT = require(R + 'jfos-portals.js');

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
// Indonesian (first) argument of every L('id', 'en') pair with literal strings, tags removed.
function idArgs(src) { const out = [], re = /(?<![A-Za-z0-9_$.])L\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'/g; let m; while ((m = re.exec(src))) out.push([m[1].replace(/<[^>]*>/g, ''), m[2].replace(/<[^>]*>/g, '')]); return out; }
// Phase B files: every screen reachable from the 14 Production menus and the engines behind them.
const PHASE_B = ['app/screens-prodws.js', 'app/screens-pickup.js', 'app/screens-prod.js', 'app/screens-prod2.js', 'app/screens-prod3.js', 'app/screens-storage.js', 'app/screens-logi2.js', 'app/screens-logi3.js', 'app/screens-dlv.js', 'app/screens-dlv2.js',
  'assets/js/jfos-prodws.js', 'assets/js/jfos-prod.js', 'assets/js/jfos-prod-data.js', 'assets/js/jfos-storage.js', 'assets/js/jfos-logi.js', 'assets/js/jfos-dlv.js', 'assets/js/jfos-task.js', 'assets/js/jfos-prod-access.js'];

add('GLS-01', 'Shared dictionary: every key has an Indonesian and an English label, never empty, never the raw key', () => {
  const ks = Object.keys(I.DICT); ok(ks.length >= 70, 'keys: ' + ks.length);
  ks.forEach(k => { const v = I.DICT[k]; ok(Array.isArray(v) && v.length === 2 && v[0] && v[1], k); ok(v[0] !== k && v[1] !== k, 'raw key ' + k); });
});
add('GLS-AC-13', 'A missing key is reported and shown as a readable label, never as the raw key', () => {
  const p = I.pair('does.not.exist'); ok(p[0] !== 'does.not.exist' && p[1] !== 'does.not.exist'); ok(I.missing.indexOf('does.not.exist') >= 0, 'recorded for QC');
  eq(I.t('portal.production', 'en'), 'Production Portal'); eq(I.t('portal.production', 'id'), 'Portal Produksi'); eq(I.t('portal.production', 'xx'), 'Portal Produksi', 'unknown lang -> ID');
});
add('GLS-AC-02', 'Portal names follow NP §03; internal portal ids unchanged', () => {
  const want = { customer: ['Portal Pelanggan', 'Customer Portal'], production: ['Portal Produksi', 'Production Portal'], cashier: ['Portal Kasir', 'Cashier Portal'], management: ['Portal Manajemen', 'Management Portal'] };
  eq(PT.PORTALS.map(p => p.k).join(','), 'customer,production,cashier,management', 'portal keys');
  PT.PORTALS.forEach(p => { eq(p.n[0], want[p.k][0], p.k + ' ID'); eq(p.n[1], want[p.k][1], p.k + ' EN'); ok(p.short && p.short[0] && p.short[1], p.k + ' short'); });
  eq(X.ROLES.client.n[0], 'Portal Pelanggan', 'client role label ID'); eq(X.ROLES.client.n[1], 'Customer Portal', 'client role label EN');
});
add('GLS-AC-05', '14 Production modules: NP §10 labels, keys and routes unchanged, no duplicate modules', () => {
  const want = [['pdash', 'Dasbor', 'Dashboard', 'PRD-HOM-001'], ['ptask', 'Tugas Saya', 'My Tasks', 'PRD-TSK-001'], ['ppick', 'Penjemputan', 'Pickup', 'DRIVER-MOB-001'], ['prcv', 'Penerimaan & Pemilahan', 'Receiving & Sorting', 'HOM-T1-001'],
    ['pwash', 'Pencucian & Pengeringan', 'Washing & Drying', 'HOM-T2-001'], ['pfin', 'Penyelesaian Cucian', 'Finishing', 'PROD-FIN-001'], ['pqc', 'Pemeriksaan Kualitas', 'Quality Control', 'PROD-QC-001'], ['ppack', 'Pengemasan', 'Packing', 'PROD-PACK-001'],
    ['pstg', 'Penyimpanan & Persiapan', 'Storage & Staging', 'STG-001'], ['pdlv', 'Penyerahan & Pengiriman', 'Dispatch & Delivery', 'PROD-READY-001'], ['pchk', 'Daftar Periksa Harian', 'Daily Checklist', 'CHK-001'],
    ['piss', 'Laporkan Masalah', 'Report Issue', 'PROD-ISSUE-002'], ['phis', 'Riwayat Pekerjaan', 'Work History', 'PROD-HIS-001'], ['pperf', 'Kinerja Saya', 'My Performance', 'PERF-001']];
  eq(PW.MENU.length, 14, 'menus'); eq(new Set(PW.MENU.map(n => n.k)).size, 14, 'unique keys');
  want.forEach((w, i) => { const n = PW.MENU[i]; eq(n.k, w[0], 'key ' + i); eq(n.l[0], w[1], w[0] + ' ID'); eq(n.l[1], w[2], w[0] + ' EN'); eq(n.s, w[3], w[0] + ' route'); });
});
add('GLS-AC-21', 'Language preference: account > device > System Config default > ID; existing preference never overwritten', () => {
  eq(I.resolve({ lang: 'en' }, 'id', 'id'), 'en', 'account wins'); eq(I.resolve({}, 'en', 'id'), 'en', 'device next'); eq(I.resolve(null, null, 'en'), 'en', 'config default'); eq(I.resolve(null, null, null), 'id', 'new account = ID');
});
add('GLS-AC-15/16/17', 'Switching language keeps the same user id, role, permissions, portal and plant (display only)', () => {
  let r = X.login('santi', 'jfresh123', {}); ok(r.ok, 'login'); const a = X.validate().ctx;
  X.setLang('en'); const b = X.validate().ctx; X.setLang('id'); const c = X.validate().ctx;
  [b, c].forEach(x => { eq(x.uid, a.uid, 'uid'); eq(x.roleKey, a.roleKey, 'role'); eq(x.perms.slice().sort().join(','), a.perms.slice().sort().join(','), 'perms'); eq(x.plant, a.plant, 'plant'); });
  X.setLang('en'); eq(X.account(a.uid).lang, 'en', 'saved on the account'); X.logout('user');
  r = X.login('santi', 'jfresh123', {}); ok(r.ok, 'login again'); eq(X.account(X.validate().ctx.uid).lang, 'en', 'kept after sign-in again'); X.setLang('id'); X.logout('user');
});
add('GLS-AC-29/30', 'Locale formats follow the language: Rp100.000 / Rp100,000, 5,25 / 5.25 kg, 14 Desember / December 2026; always IDR', () => {
  eq(I.rp(100000, 'id'), 'Rp100.000'); eq(I.rp(100000, 'en'), 'Rp100,000'); eq(I.rp(-2500, 'id'), '-Rp2.500'); eq(I.rp(99999.6, 'en'), 'Rp100,000', 'rounded, no conversion');
  eq(I.num(5.25, 'id', 2), '5,25'); eq(I.num(5.25, 'en', 2), '5.25');
  const d = new Date(2026, 11, 14, 10, 0).getTime(); eq(I.dateLong(d, 'id'), '14 Desember 2026'); eq(I.dateLong(d, 'en'), '14 December 2026');
});
add('GLS-AC-14', 'Production Portal (Phase B): Indonesian labels use the NP Indonesian terms, no English workflow terms', () => {
  const BAN = /(?<![A-Za-z0-9_\-./])(Dashboard|Pickup|Delivery|Dispatch|Sorting|Washing|Drying|Finishing|Packing|Storage|Staging|Handover|Checklist|Approval|Tracking|Billing|Antrian|Rewash|Release|Driver|Order)(?![A-Za-z0-9_\-])/;
  const bad = [];
  PHASE_B.forEach(f => idArgs(read(f)).forEach(([id]) => { if (BAN.test(id)) bad.push(f + ': ' + id.slice(0, 80)); }));
  ok(!bad.length, bad.length + ' labels: ' + bad.slice(0, 5).join(' | '));
});
add('GLS-AC-14b', 'Production Portal (Phase B): English labels carry no Indonesian button names', () => {
  const bad = [];
  PHASE_B.concat(['app/screens-logi.js']).forEach(f => idArgs(read(f)).forEach(([, en]) => { if (/MULAI PERJALANAN|ADA MASALAH|SELESAIKAN|KIRIM KE/.test(en)) bad.push(f + ': ' + en.slice(0, 80)); }));
  ok(!bad.length, bad.join(' | '));
});
add('GLS-AC-09', 'Statuses: one canonical key, two labels (Production stages keep their keys)', () => {
  ['packed', 'ho3l', 'pack_q'].forEach(k => { const s = PR.STAGE[k]; ok(s && Array.isArray(s[0]) && s[0][0] && s[0][1] && s[0][0] !== s[0][1], k); });
  eq(PR.STAGE.packed[0][0], 'Pengemasan Selesai'); eq(PR.STAGE.packed[0][1], 'Packing Completed');
  eq(I.t('status.pending_approval', 'id'), 'Menunggu Persetujuan'); eq(I.t('status.pending_approval', 'en'), 'Pending Approval');
});
add('GLS-AC-24/25', 'Master identifiers, prices and quantities are untouched by the translation (Price List items, machine and route ids)', () => {
  const pos = read('assets/js/jfos-pos-data.js'); const rows = pos.match(/^\s*\['[A-Z]+-\d+', '[a-z]+', '[^']*', \d+, \d+, \d+\]/gm) || [];
  eq(rows.length, 65, 'Price List rows'); ok(/\['HLC-04', 'linen', 'Bath Towel \/ Handuk Mandi', 18000, 25000, 38000\]/.test(pos), 'HLC-04 unchanged');
  ['PRD-HOM-001', 'PROD-READY-001', 'STG-001', 'CHK-001'].forEach(s => ok(PW.MENU.some(n => n.s === s), s));
});
add('GLS-AC-22', 'Language switch in the shell keeps unsaved input (formSnap / formRestore) and the sign-in choice becomes the account preference', () => {
  const app = read('app/app.js'), lg = read('app/login.js');
  ok(/function formSnap\(/.test(app) && /function formRestore\(/.test(app) && /S.keepForm = snap.length/.test(app) && /formRestore\(view, kf.snap\)/.test(app), 'snapshot + restore around the re-draw');
  ok(/function applyUserLang\(/.test(app) && /applyUserLang\(\);/.test(app), 'account preference applied after guard');
  ok(/sessionStorage.setItem\('jfresh-lang-pick'/.test(lg), 'sign-in page choice handed over');
  ['index.html', 'login.html'].forEach(h => ok(read('app/' + h).indexOf('../assets/js/jfos-i18n.js') > 0, h + ' loads jfos-i18n.js'));
});

let pass = 0, fail = 0;
T.forEach(c => { try { c.fn(); pass++; console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { fail++; console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log('\n' + pass + '/' + T.length + ' passed');
process.exit(fail ? 1 : 0);
