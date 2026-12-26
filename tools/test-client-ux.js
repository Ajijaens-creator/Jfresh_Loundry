#!/usr/bin/env node
/* NP-JFRESH-CLIENT-UX-001: five customer milestones (JFCLP.milestone) — mapping, hidden production stages, read-only, tracking-link flag. */
global.window = undefined;
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
const K = require(R + 'jfos-clp.js'); K.install(C, X, P, CM, LG, PR, DL, F);
const T = x => Array.isArray(x) ? x[0] : x;
const out = []; let fail = 0;
function t(id, n, fn) { try { fn(); out.push('PASS  ' + id + '  ' + n); } catch (e) { fail++; out.push('FAIL  ' + id + '  ' + n + '\n      ' + e.message); } }
function ok(c, m) { if (!c) throw new Error(m || 'assert'); }
const CLS = ['CL-01', 'CL-03', 'CL-05', 'CL-07', 'CL-13', 'CL-14', 'CL-15', 'CL-16'];
const snap = () => JSON.stringify([LG.state(), PR.state(), DL.state()]);
const before = snap();
const rows = [].concat(...CLS.map(cl => K._jobs(cl, null)));
const ms = (st, kind, step) => K.milestone({ st, kind: kind || 'delivery', step: step || 0, id: 'X' });
t('CUX-01', 'Lima milestone pelanggan dengan urutan NP §11', () => {
  ok(K.MILESTONES.map(m => T(m[1])).join('|') === 'Penjemputan|Diterima Laundry|Dalam Pengerjaan|Pengiriman|Selesai', K.MILESTONES.map(m => T(m[1])).join('|'));
});
t('CUX-02', 'Setiap baris pesanan demo punya proyeksi 5 milestone (n=5, m 0..4)', () => {
  ok(rows.length > 10, 'rows ' + rows.length);
  rows.forEach(r => { ok(r.ms && r.ms.n === 5 && r.ms.m >= 0 && r.ms.m <= 4 && r.ms.steps.length === 5, r.id + ' ' + r.st); });
});
t('CUX-03', 'Pemetaan status klien → milestone (Penjemputan/Pengerjaan/Pengiriman/Selesai)', () => {
  const exp = { requested: 0, sched: 0, assigned: 0, otw: 0, arrived: 0, washing: 2, finishing: 2, packing: 2, ready: 2, dassigned: 3, dotw: 3, darrived: 3, delivered: 4 };
  Object.keys(exp).forEach(st => { const m = ms(st, st === 'washing' || st === 'finishing' || st === 'packing' ? 'process' : 'delivery'); ok(m.m === exp[st] && !m.done, st + ' → ' + m.m); });
  ok(ms('done').done === true && ms('done').m === 4, 'done = semua tahap selesai');
});
t('CUX-04', 'Tahap produksi internal tidak tampil (tanpa Dicuci / Finishing / QC / Packing / mesin)', () => {
  const bad = /dicuci|washing|finishing|qc|packing|mesin|machine|drying|spinning|setrika|iron/i;
  ['process', 'washing', 'finishing', 'packing', 'ready'].forEach(st => { const m = ms(st, 'process'); ok(!bad.test(T(m.label)) && !bad.test(T(m.sub || '')) && !bad.test(T(m.msg || '')), st + ': ' + T(m.label)); });
  rows.forEach(r => ok(!bad.test(T(r.ms.label)), r.id + ' ' + T(r.ms.label)));
});
t('CUX-05', 'Siap Dikirim = sub-status Dalam Pengerjaan, bukan milestone ke-6', () => {
  const m = ms('ready'); ok(m.m === 2 && T(m.sub) === 'Siap Dikirim' && T(m.name) === 'Dalam Pengerjaan' && m.steps.length === 5);
});
t('CUX-06', 'Terkirim belum Selesai (tidak selesai prematur); Selesai hanya dari status done', () => {
  const d = ms('delivered'); ok(!d.done && d.m === 4 && T(d.label) === 'Terkirim' && d.steps[4].st === 'cur');
});
t('CUX-07', 'Kendala / Dikembalikan / Dibatalkan tetap terlihat di tahap terakhir yang tercapai', () => {
  const a = ms('issue', 'delivery', 3), b = ms('returned', 'delivery', 4), c = ms('cancelled', 'pickup', 0), d = ms('issue', 'pickup', 0);
  ok(a.exc === 'issue' && a.m === 3 && a.steps[3].st === 'bad' && T(a.label) === 'Ada Kendala', 'issue dlv');
  ok(b.exc === 'returned' && b.m === 4, 'returned'); ok(c.exc === 'cancelled' && c.m === 0, 'cancelled'); ok(d.m === 0 && d.steps[0].st === 'bad', 'issue pickup');
});
t('CUX-08', 'Pickup selesai tanpa batch: dijemput → Penjemputan; ada receiving → Diterima Laundry; sorting → Dalam Pengerjaan', () => {
  const o = LG.state().orders.filter(x => x.kind === 'pickup')[0]; ok(o, 'pickup order');
  const row = { st: 'process', kind: 'pickup', ord: o.id, step: 0 }, st0 = o.st, rc = PR.state().rcv;
  o.st = 'completed'; const keep = rc.filter(r => r.ord === o.id); keep.forEach(r => rc.splice(rc.indexOf(r), 1));
  let m = K.milestone(row); ok(m.m === 0 && /dijemput/i.test(T(m.label)), 'picked ' + T(m.label));
  rc.push({ id: 'RCV-TEST', ord: o.id, stage: 'rcv', st: 'waiting' }); m = K.milestone(row); ok(m.m === 1 && T(m.label) === 'Diterima Laundry', 'rcv ' + m.m);
  rc[rc.length - 1].stage = 'sort'; m = K.milestone(row); ok(m.m === 2, 'sort ' + m.m);
  rc.pop(); keep.forEach(r => rc.push(r)); o.st = st0;
});
t('CUX-09', 'Penerimaan sebagian pada delivery tetap ditandai (part)', () => {
  const m = K.milestone({ st: 'delivered', kind: 'delivery', step: 4, part: true }); ok(m.part === true);
});
t('CUX-10', 'Proyeksi read-only: state JFLOG / JFPROD / JFDLV tidak berubah', () => { ok(snap() === before, 'state changed'); });
t('CUX-11', 'Status mentah tidak diubah (row.st / row.step / row.steps tetap untuk staf & laporan)', () => {
  rows.forEach(r => ok(typeof r.st === 'string' && r.steps.length === 5 && r.label && r.label.length === 2, r.id));
});
t('CUX-12', 'Tracking link publik OFF (menunggu persetujuan keamanan)', () => {
  ok(K.TRACK_SHARE && K.TRACK_SHARE.on === false && /PENDING SECURITY APPROVAL/.test(K.TRACK_SHARE.status));
});
console.log(out.join('\n')); console.log(`\n${out.length - fail}/${out.length} passed`); process.exit(fail ? 1 : 0);
