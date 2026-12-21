#!/usr/bin/env node
/* NP-JFRESH-PROD-RECEIVING-IMPROVEMENT-001: engine checks behind the service-based item counting and the
   Digital Scale Interface (estimate vs actual, verification state, add item, capacity, no price change). In memory only. */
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
const TK = require(R + 'jfos-task.js'); TK.install(PR, A); W.useTasks(TK);
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
// Test pins for the demo only: plant PL-01 and outlet JF-001. Real pins are TBC (D-19).
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 8, 0);
function at(s) { clk = A.ms(s); }
function adv(min) { clk += min * 60000; }
// JF-FIX-PROD-004: the actual machines start "Belum diverifikasi"; a Supervisor releases them before work (BR-56).
function releaseMachines() { const spv = { uid: 'T-spv', roleKey: 'supervisor', perms: ['prod.spv'], employee: { id: 'EMP-021' } }; PR.state().mach.filter(m => m.mm === 2).forEach(m => { const r = PR.setMachine(spv, m.id, 'normal', 'Release awal (fixture tes)'); if (!r.ok) throw new Error('release ' + m.id + ': ' + r.code); }); }
function reset() { TK._reset(); PR._reset(); releaseMachines(); LG._reset && LG._reset(); DL._reset && DL._reset(); STG && STG._reset && STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); at('2026-10-06 08:00'); }
A._setClock(() => clk); PR._setClock(() => clk);
// Metres north of a pin: 1 deg latitude = 111194.9 m (sphere R 6371008.8).
function north(pin, m) { return { lat: PIN[pin][0] + m / 111194.93, lng: PIN[pin][1], acc: 8, at: '2026-10-06T08:00:00Z' }; }
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function ev(loc, gps, x) { return Object.assign({ loc: loc, photo: PHOTO, source: 'camera', cam: 'user', gps: gps }, x || {}); }
const inside = (loc) => ev(loc || 'PL-01', north(loc || 'PL-01', 10));
const washable = () => { let b = null, mach = null; PR.batches(['wash_q']).some(x => { const m = PR.washers().filter(w => PR.machAvail(w) && x.kg <= w.cap)[0]; if (m) { b = x; mach = m.id; } return !!m; }); return { b, mach }; };

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed'); return c; }

function cin(u) { const c = as(u); const r = A.clockIn(c, inside()); ok(r.ok, u + ' clock in: ' + (r.code || '')); return c; }
const POS = require(R + 'jfos-pos.js');
const CF = opt('jfos-cfa.js', m => m.install && m.install(C, X, { LG, CLP, POS, PR }));
const DEMO = () => PR.state().rcv.filter(r => r.demo);
const snap = () => JSON.stringify({ pos: POS.state ? POS.state() : null, ord: LG.state().orders, ho: PR.state().ho, lots: PR.state().lots, batches: PR.state().batches });

add('RC-01', 'Kelompok aktif saja: layanan × tipe pengerjaan dari pesanan; Item ID sama di tipe berbeda tidak digabung', () => {
  reset(); const r = DEMO()[0], p = PR.countPlan(r);
  eq(p.groups.map(g => g.key).join(','), 'linen|reg,linen|express,garment|reg', 'groups');
  const keys = p.groups.reduce((a, g) => a.concat(g.lines.map(l => l.key)), []);
  ok(keys.indexOf('linen|reg|HLC-04') >= 0 && keys.indexOf('linen|express|HLC-04') >= 0, 'HLC-04 kept apart per service type');
  eq(p.tot.est, 42, 'estimate total'); eq(p.groups[0].lines[0].est, 12, 'per item estimate');
});
add('RC-02', 'Belum dihitung ≠ nol: estimasi tidak disalin sebagai aktual', () => {
  reset(); const p = PR.countPlan(DEMO()[0]);
  ok(p.groups.every(g => g.st === 'none' && g.lines.every(l => l.act === null && l.st === 'none')), 'all not verified'); eq(p.tot.st, 'none');
});
add('RC-03', 'Simpan penghitungan: akun login, waktu, audit; harga, nota, order, batch tidak berubah', () => {
  reset(); at('2026-10-06 10:40'); const s = cin('santi'), r = DEMO()[0], before = snap();
  const res = PR.saveCount(s, r.id, { lines: { 'linen|reg|HLC-04': 12, 'linen|reg|HLC-08': 7 }, base: 0 });
  ok(res.ok, 'saved ' + res.code); eq(res.plan.ver, 1); eq(r.count.lines['linen|reg|HLC-08'].by, s.employee.id, 'actor = login');
  eq(PR.auditLog({ rec: r.id, ev: 'COUNT.SAVED' }).length, 2, 'audit per changed line'); eq(snap(), before, 'no price / order / batch change');
  const g = res.plan.groups[0]; eq(g.st, 'part', 'partly counted'); eq(g.lines[1].gap, -1, 'variance per item');
});
add('RC-04', 'Total sama tetapi komposisi beda: tetap Selisih (tidak netting)', () => {
  reset(); const s = cin('santi'), r = DEMO()[0];
  ok(PR.saveCount(s, r.id, { lines: { 'linen|express|HLC-04': 6, 'linen|express|HLC-08': 1 } }).ok);
  const g = PR.countPlan(r).groups[1]; eq(g.sum.act, g.sum.est, 'same total'); eq(g.st, 'var', 'still a variance');
});
add('RC-05', 'Nol terverifikasi berbeda dari belum dihitung; negatif / pecahan ditolak', () => {
  reset(); const s = cin('santi'), r = DEMO()[0];
  ok(PR.saveCount(s, r.id, { lines: { 'garment|reg|GGC-14': 0 } }).ok); const l = PR.countPlan(r).groups[2].lines[0]; eq(l.act, 0); eq(l.st, 'var');
  eq(PR.saveCount(s, r.id, { lines: { 'garment|reg|GGC-20': -1 } }).code, 'qty'); eq(PR.saveCount(s, r.id, { lines: { 'garment|reg|GGC-20': 2.5 } }).code, 'qty');
  eq(PR.saveCount(s, r.id, { lines: { 'garment|reg|XXX': 1 } }).code, 'qty', 'unknown line');
});
add('RC-06', 'Concurrency: versi lama ditolak, tidak menimpa hasil akun lain', () => {
  reset(); const s = cin('santi'), r = DEMO()[0];
  ok(PR.saveCount(s, r.id, { lines: { 'linen|reg|HLC-07': 4 }, base: 0 }).ok); const res = PR.saveCount(s, r.id, { lines: { 'linen|reg|HLC-07': 9 }, base: 0 });
  eq(res.code, 'conflict'); eq(r.count.lines['linen|reg|HLC-07'].qty, 4, 'kept');
});
add('RC-07', 'Tambah Barang dari Master Item: kategori sesuai, tidak duplikat, ditandai koreksi nota', () => {
  reset(); const s = cin('santi'), r = DEMO()[0];
  ok(PR.countAddable(r, 'linen', 'reg').every(x => /^HLC-/.test(x.code)), 'linen items only');
  eq(PR.saveCount(s, r.id, { add: [{ menu: 'linen', speed: 'reg', item: 'GGC-01' }] }).code, 'add', 'garment item refused in linen');
  eq(PR.saveCount(s, r.id, { add: [{ menu: 'linen', speed: 'reg', item: 'HLC-04' }] }).code, 'add', 'duplicate refused');
  eq(PR.saveCount(s, r.id, { add: [{ menu: 'linen', speed: 'oneday', item: 'HLC-13' }] }).code, 'add', 'service type not on the order refused');
  const res = PR.saveCount(s, r.id, { add: [{ menu: 'linen', speed: 'reg', item: 'HLC-13' }], lines: { 'linen|reg|HLC-13': 1 } });
  ok(res.ok, 'added'); const l = res.plan.groups[0].lines.filter(x => x.item === 'HLC-13')[0]; ok(l.extra && l.est === null && l.act === 1, 'extra line, no estimate');
  eq(r.count.extra[0].billing, 'correction'); ok(PR.auditLog({ rec: r.id, ev: 'COUNT.ITEM_ADDED' }).length === 1, 'audit');
  ok(PR.countAddable(DEMO()[1], 'kiloan', 'express').every(x => /^(HLC|GGC)-/.test(x.code)), 'soil listing: linen & garment');
});
add('RC-08', 'Partner Khusus: item HIDE tidak bisa ditambahkan', () => {
  reset(); const c = POS.customer('MTR-001'); ok(POS.isKhusus(c), 'Villa Sari = Partner Khusus');
  const prev = c.vis; c.vis = { item: { 'HLC-13': 'hide' } };
  try { ok(!PR.countAddable(DEMO()[0], 'linen', 'reg').some(x => x.code === 'HLC-13'), 'hidden item not offered'); } finally { c.vis = prev; }
});
add('RC-09', 'Izin dan tahap: belum diterima ditolak; akun tanpa prod.t1 ditolak; setelah batch tidak bisa diubah', () => {
  reset(); const s = cin('santi'); eq(PR.saveCount(s, DEMO()[1].id, { lines: { 'garment|oneday|GGC-04': 2 } }).code, 'jump');
  const k = as('kasir'); eq(PR.saveCount(k, DEMO()[0].id, { lines: { 'linen|reg|HLC-04': 1 } }).code, 'noperm');
  const r = DEMO()[0]; r.stage = 'done'; eq(PR.saveCount(s, r.id, { lines: { 'linen|reg|HLC-04': 1 } }).code, 'jump'); eq(PR.countPlan(r).editable, false);
});
add('RC-10', 'Signature Kiloan: berat aktual hanya bila kiloan satu-satunya layanan; tidak ada alokasi asumtif', () => {
  reset(); const [, mix, kil] = DEMO(); kil.stage = 'wgt'; kil.st = 'received'; kil.weigh = { net: 4.4 }; mix.stage = 'wgt'; mix.st = 'received'; mix.weigh = { net: 6.2 };
  eq(PR.countPlan(kil).groups[0].actKg, 4.4, 'kiloan only'); const g = PR.countPlan(mix).groups.filter(x => x.menu === 'kiloan')[0]; eq(g.actKg, null, 'mixed order: none'); eq(g.estKg, 5);
});
add('RC-11', 'Timbang: bersih = kotor − tara; tara ≥ kotor ditolak; kapasitas timbangan dicek', () => {
  reset(); const spv = cin('saras'), r = DEMO()[0];
  eq(PR.weigh(spv, r.id, { gross: 70, tare: 1, scale: 'SC-01', disNote: 'x' }).code, 'cap', 'above 60 kg on SC-01');
  eq(PR.weigh(spv, r.id, { gross: 5, tare: 5, scale: 'SC-01' }).code, 'kg', 'tare = gross');
  const res = PR.weigh(spv, r.id, { gross: 15.2, tare: 1.1, scale: 'SC-01', disNote: 'x' }); ok(res.ok, res.code); eq(res.rcv.weigh.net, 14.1);
  const rd = PR.readScale(r.id); ok(rd.sim === true, 'scale read marked as simulation');
});
add('RC-12', 'Pesanan tanpa rincian layanan: tidak ada rencana, Belum Tersedia (bukan nol)', () => {
  reset(); const s = cin('santi'); eq(PR.countPlan(PR.rcv('RCV-2610-011')), null); eq(PR.saveCount(s, 'RCV-2610-011', { lines: {} }).code, 'noplan');
});
add('RC-13', 'Pesanan Customer Portal: estimasi dibaca dari order (LG.menus), bukan disalin ulang', () => {
  reset(); const r = PR.rcv('RCV-2610-011'), o = LG.state().orders[0]; r.ord = o.id; o.menus = [{ menu: 'garment', speed: 'express', unit: 'pcs', lines: [{ item: 'GGC-08', n: 'Jacket / Jaket', qty: 2 }] }];
  const p = PR.countPlan(r); eq(p.src, 'order'); eq(p.ord, o.id); eq(p.groups[0].key, 'garment|express'); eq(p.tot.est, 2);
});
add('RC-14', 'Demo seed sekali saja dan aditif: catatan lama tidak berubah', () => {
  reset(); eq(DEMO().length, 3); const raw = JSON.stringify(PR.state()); const st = PR._loadRaw(raw); eq(st.rcv.filter(r => r.demo).length, 3, 'not added twice');
  eq(PR.rcv('RCV-2610-013').st, 'waiting', 'existing record untouched');
});

let fail = 0;
T.forEach(c => { try { c.fn(); console.log('PASS  ' + c.id + '  ' + c.n); } catch (e) { fail++; console.log('FAIL  ' + c.id + '  ' + c.n + '\n      ' + e.message); } });
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
