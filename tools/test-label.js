#!/usr/bin/env node
/* NP-JFRESH-PROD-LABEL-001 Package Label & Printing: label data mapping, real QR payload, one package = one label,
   print / preview / reprint never mutate package records, partial packing total, print profiles, escaping.
   Engines installed in the app/index.html order. Synthetic demo data only, in memory. Exit code 1 on failure. */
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

X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const snapRoles = {}; Object.keys(C.ROLES).forEach(k => { snapRoles[k] = { perms: (C.ROLES[k].perms || []).slice().sort(), nav: (C.ROLES[k].nav || []).map(n => n.k) }; });
const snapX = {}; Object.keys(X.ROLES).forEach(k => { snapX[k] = X.rolePerms(k).slice().sort(); });
const G = require(R + 'jfos-storage.js'); G.install(C, X, PR); W.useStorage(G);
const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function reset() { PR._reset(); G._reset(); LG._reset && LG._reset(); }
const PH = 'data:image/png;base64,x';
const LB = require(R + 'jfos-label.js');
const fsrc = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const opt0 = { svcName: b => CM.svcName((PR.rcv(b.rcvs[0]) || {}).svc), empName: id => PR.empName(id) };
function packed(n) { reset(); const c = as('santi'); const r = PR.pack(c, 'B-2610-002', { pkgs: n || 4, label: 'qr' }); if (!r.ok) throw new Error('pack ' + JSON.stringify(r.msg)); return PR.batch('B-2610-002'); }
const snap = () => JSON.stringify([PR.state ? PR.state() : null, G.state(), LG.order('ORD-2610-113')]);

add('TC-LBL-01/04/05/06', 'Label data comes from the existing package record (customer, invoice, Package ID)', () => {
  const b = packed(4), d = LB.data(PR, b, null, opt0);
  ok(d.ok, 'ok'); eq(d.labels.length, 4, 'one label per package record'); eq(d.total, 4, 'total');
  d.labels.forEach((l, i) => { const pk = b.pack.pkgs[i], ex = PR.label(b, pk); eq(l.pkg, pk.id, 'pkg id'); eq(l.cl, ex.cl, 'customer'); eq(l.ord, ex.ord, 'invoice'); eq(l.qr, ex.qr, 'existing QR payload'); eq(l.n, pk.n, 'sequence'); });
});
add('TC-LBL-07/09', 'Four packages give four different labels with sequence 1/4 … 4/4', () => {
  const b = packed(4); const d = LB.data(PR, b, null, opt0);
  eq(new Set(d.labels.map(l => l.pkg)).size, 4, 'distinct ids'); eq(d.labels.map(l => l.n + '/' + l.of).join(','), '1/4,2/4,3/4,4/4', 'sequence');
});
add('TC-LBL-10', 'Print Selected keeps the real sequence (2/4, 4/4 not 1/2, 2/2)', () => {
  const b = packed(4), ids = [b.pack.pkgs[1].id, b.pack.pkgs[3].id], d = LB.data(PR, b, ids, opt0);
  ok(d.ok, 'ok'); eq(d.labels.map(l => l.n + '/' + l.of).join(','), '2/4,4/4', 'sequence kept'); eq(d.total, 4, 'total unchanged');
});
add('TC-LBL-13/14', 'Print, preview and reprint create no package and change no record', () => {
  const b = packed(3), s0 = snap(), ids0 = b.pack.pkgs.map(p => p.id).join();
  for (let i = 0; i < 3; i++) { const d = LB.data(PR, PR.batch('B-2610-002'), null, opt0); d.labels.forEach(l => { ok(LB.html(l, 'std', { test: 'BETA · TEST' }), 'html'); }); }
  eq(snap(), s0, 'engine state identical after 3 renders'); eq(PR.batch('B-2610-002').pack.pkgs.map(p => p.id).join(), ids0, 'same Package IDs');
  eq(PR.batch('B-2610-002').stage, 'packed', 'packing status unchanged');
});
add('TC-LBL-15', 'Partial packing: total not final → no "/total" printed', () => {
  reset(); const c = as('santi'); const kid = PR.batch('B-2610-002');
  ok(PR.pack(c, 'B-2610-002', { pkgs: 2, label: 'qr' }).ok, 'pack 2');
  const b = PR.batch('B-2610-002'); b.stage = 'pack_q';   // "Tambah Paket": more packages being packed
  const d = LB.data(PR, b, null, opt0); ok(d.ok, 'ok'); ok(!d.final, 'not final'); ok(d.labels.every(l => l.of === null), 'no total');
  const h = LB.html(d.labels[0], 'std', {}); ok(/total belum final/.test(h), 'shows total not final'); ok(!/<i>\/2<\/i>/.test(h), 'no /2');
  b.stage = 'packed'; ok(LB.data(PR, b, null, opt0).final || (b.qc && b.qc.pass > PR.packedQty(b)), 'final once packing completed and nothing QC-passed is left');
});
add('TC-LBL-16 / TC-SEC-LBL-06', 'QR encodes the existing payload, resolvable by Storage, no credential inside', () => {
  const b = packed(2), l = LB.data(PR, b, null, opt0).labels[0];
  ok(/^JFRESH\|PKG\|PKG-2610-002-01\|B-2610-002\|/.test(l.qr), 'payload format ' + l.qr);
  eq(G.resolveCode(l.qr), null, 'before the handover Storage does not know the package yet');
  ok(PR.toStorage(as('santi'), 'B-2610-002', {}).ok, 'send to Storage');
  eq(G.resolveCode(l.qr), l.pkg, 'after the handover Storage resolves the scanned label to the same package');
  eq(LB.data(PR, PR.batch('B-2610-002'), null, opt0).labels[0].qr, l.qr, 'reprint after handover: same payload');
  ok(!/token|session|password|key=|http/i.test(l.qr), 'no credential / URL');
  const m = LB.qrMatrix(l.qr); ok(m && m.length >= 21 && (m.length - 17) % 4 === 0, 'valid QR version size ' + (m && m.length));
  ok(m[0][0] && m[0][6] && m[6][0] && !m[7][7], 'finder pattern');
  const svg = LB.qrSvg(l.qr); const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg); eq(+vb[1], m.length + 8, 'quiet zone 4 modules each side');
  ok(/fill="#000"/.test(svg) && /fill="#fff"/.test(svg), 'black on white');
});
add('TC-LBL-18/19', 'Weight and quantity per package are not printed (no split figures)', () => {
  const b = packed(4), h = LB.data(PR, b, null, opt0).labels.map(l => LB.html(l, 'lg', {})).join('');
  ok(!/\bkg\b/i.test(h), 'no kg'); ok(!/\bpcs\b/i.test(h), 'no pcs');
});
add('TC-LBL-22', 'Missing package data → no label', () => {
  reset(); eq(LB.data(PR, PR.batch('B-2610-002'), null, opt0).code, 'nopkg', 'no packages yet');
  const b = packed(2); eq(LB.data(PR, b, ['PKG-X-99'], opt0).code, 'invalid', 'unknown id refused'); ok(!LB.data(PR, b, ['PKG-X-99'], opt0).ok, 'not ok');
  eq(LB.qrSvg(''), null, 'empty payload → no QR');
});
add('TC-SEC-LBL-07', 'Customer name with special characters is escaped', () => {
  const b = packed(1), l = Object.assign({}, LB.data(PR, b, null, opt0).labels[0], { cl: '<img src=x onerror=alert(1)> & "Spa"' });
  const h = LB.html(l, 'std', {}); ok(h.indexOf('<img') < 0, 'no raw tag'); ok(h.indexOf('&lt;img') >= 0 && h.indexOf('&amp;') >= 0 && h.indexOf('&quot;Spa&quot;') >= 0, 'escaped');
});
add('TC-PRT-01..03', 'Print profiles 60×40, 80×50 (default), 100×75 set the page and label size', () => {
  eq(LB.DEF, 'std', 'default'); [['sm', 60, 40], ['std', 80, 50], ['lg', 100, 75]].forEach(([k, w, h]) => {
    ok(LB.pageCss(k).indexOf('@page{size:' + w + 'mm ' + h + 'mm;margin:0}') === 0, k + ' page');
    const b = packed(1); const x = LB.html(LB.data(PR, b, null, opt0).labels[0], k, {}); ok(x.indexOf('--w:' + w + 'mm;--h:' + h + 'mm') > 0, k + ' label');
  });
  eq(LB.profile('a4').id, 'std', 'unknown profile → standard, never A4');
});
add('TC-PRT-04..07', 'One label per page, no blank trailing page, print CSS scoped to the label job', () => {
  const css = LB.pageCss('std');
  ok(/\.lp9-pr \.pl\{break-after:page/.test(css) && /\.pl:last-child\{break-after:auto/.test(css), 'page breaks');
  ok(/body\.lp9-printing>\*:not\(\.lp9-pr\)\{display:none/.test(css), 'only the label root prints');
  const app = fsrc('app/label.css'); ok(!/@page/.test(app), 'no global @page in label.css');
  ok(/overflow:hidden/.test(LB.CSS) && /height:var\(--h\)/.test(LB.CSS), 'fixed label box, no overflow page');
});
add('TC-PRT-19', 'Test mark printed only when asked (beta), live label has none', () => {
  const b = packed(1), l = LB.data(PR, b, null, opt0).labels[0];
  ok(/BETA · TEST/.test(LB.html(l, 'std', { test: 'BETA · TEST' })), 'beta mark'); ok(!/pl-test/.test(LB.html(l, 'std', {})), 'no mark');
  ok(/s\.env === 'live' \? null : 'BETA · TEST'/.test(fsrc('app/screens-label.js')), 'mark decided by hostname env');
});
add('TC-LBL-02/22/24', 'Print readiness: gate on data, QR and DOM; one job at a time; no status writes', () => {
  const s = fsrc('app/screens-label.js');
  ok(/if \(!ST \|\| ST\.busy \|\| \(ST\.st !== 'ready' && ST\.st !== 'opened'\)\) return/.test(s), 'busy / readiness guard');
  ok(/document\.fonts\.ready/.test(s) && /requestAnimationFrame/.test(s), 'waits for fonts and layout');
  ok(/n !== ids\.length \|\| q !== ids\.length/.test(s), 'checks every label and QR is in the DOM');
  ok(!/E\.(pack|toStorage|directHandover|reprint)\(/.test(s), 'no engine writes from the dialog');
  ok(!/berhasil dicetak|printed successfully/i.test(s), 'no false print success text');
  const p2 = fsrc('app/screens-prod2.js'); ok(!/window\.print\(\)/.test(p2), 'Packing no longer prints the whole app'); ok(/JFLABELUI\.open\(A\.S\.rec\)/.test(p2), 'opens the label dialog');
});
add('TC-LBL-QR8', 'On-screen QR (Packing card, POD) now a real QR with the same class', () => {
  const p2 = fsrc('app/screens-prod2.js'); ok(/LB\.qrSvg\(s, \{ cls: 'qr8' \}\)/.test(p2), 'real QR'); ok(!/Math\.imul\(h, 16777619\)/.test(p2), 'drawn pattern removed');
  const idx = fsrc('app/index.html'); ok(idx.indexOf('qrcode-generator-1.4.4.js') < idx.indexOf('screens-prod2.js') && idx.indexOf('jfos-label.js') < idx.indexOf('screens-label.js'), 'load order');
});

let fail = 0;
for (const t of T) { try { t.fn(); console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
