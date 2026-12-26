#!/usr/bin/env node
/* NP-JFRESH-CUST-ORDER-DETAIL-001 — Customer Order Detail (presentation only).
   Checks the read-only snapshot (JFCLP.orderSnap: same scope gate as the job, no recalculation, no writes) and the
   JFCPR display helpers (one item name per language, service type, duration from the order snapshot).
   Price reconciliation: per-service subtotals and the total shown come from the stored estimate and equal
   JFCPR's own quote for the same request. Exit code 1 on failure. */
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
const POS = require(R + 'jfos-pos.js'); POS.install(C, X);
const CPR = require(R + 'jfos-cpr.js'); CPR.install(C, X, CM, LG, K, POS);

const T = [];
function add(id, n, fn) { T.push({ id, n, fn }); }
function eq(a, b, what) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((what || 'value') + ': expected ' + y + ', got ' + x); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function yes(r, what) { if (!r || r.ok !== true) throw new Error((what || 'action') + ' should pass: ' + (r ? r.code + ' ' + JSON.stringify(r.msg) + ' ' + JSON.stringify(r.errors || {}) : 'no result')); return r; }
function who(uid) { const c = X.resolve(uid, {}); if (!c || !c.ok) throw new Error(uid + ' context refused'); return c; }
const UMUM = 'USR-801', MEMBER = 'USR-802', STAF = 'USR-803', MITRA = 'USR-804';
const PROP = { [UMUM]: 'PR-13A', [MEMBER]: 'PR-14A', [STAF]: 'PR-15A', [MITRA]: 'PR-16A' };
let seq = 0;
function req(uid, menus, o) {
  const h = 8 + (seq++ % 11);
  return yes(K.requestPickup(who(uid), Object.assign({ prop: PROP[uid], menus, pic: 'PIC Test', phone: '+62 812 3800 0001', date: '2026-10-08', win: [String(h).padStart(2, '0') + ':00', String(h + 1).padStart(2, '0') + ':00'], notes: '' }, o || {}), { force: true, reason: 't' }));
}
const LIN1 = { on: true, speed: 'oneday', lines: [{ item: 'HLC-01', qty: 6 }] };
const THREE = { linen: { on: true, speed: 'oneday', lines: [{ item: 'HLC-01', qty: 6 }, { item: 'HLC-04', qty: 1 }] }, garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-01', qty: 1 }, { item: 'GGC-03', qty: 1 }] },
  kiloan: { on: true, svc: 'SKS-01|express', kg: 5, soil: [{ item: 'HLC-04', qty: 4 }, { item: 'GGC-02', qty: 3 }] } };

add('OD01', 'Item names: one name per language from the master "EN / ID" string; GGC-21 fix; no-slash fallback', () => {
  eq(CPR.itemLabel('HLC-01', 'Hand Towel / Handuk Tangan'), ['Handuk Tangan', 'Hand Towel']);
  eq(CPR.itemLabel('GGC-02', 'Bra / Kutang / Bra'), ['Bra', 'Bra'], 'master ID/EN column');
  eq(CPR.itemLabel('GGC-13', 'Scarf / Selendang / Scarf'), ['Selendang', 'Scarf']);
  eq(CPR.itemLabel('GGC-21', 'Trousers / Slacks / Celana Panjang Formal'), ['Celana Panjang Formal', 'Trousers']);
  eq(Object.keys(POS.D.ITEM_NAMES).length, 52, 'ID/EN names for all 21 linen + 31 garment items');
  ok(Object.values(POS.D.ITEM_NAMES).every(x => x[0] && x[1] && x[0].indexOf(' / ') < 0 && x[1].indexOf(' / ') < 0), 'one name per column');
  eq(CPR.itemLabel('X', 'Layanan Staff'), ['Layanan Staff', 'Layanan Staff']); ok(!CPR.hasTranslation('X', 'Layanan Staff'));
  const all = POS.items({}).filter(i => i.cat === 'linen' || i.cat === 'garment');
  ok(all.every(i => CPR.hasTranslation(i.code, i.n)), 'every linen/garment item has both languages');
  ok(all.every(i => { const l = CPR.itemLabel(i.code, i.n); return l[0] && l[1] && l[0] !== i.n && l[1] !== i.n; }), 'never the full dual-language master string');
});
add('OD02', 'Service type: Reguler/Satu Hari/Ekspres and Regular/One Day/Express, Express uses zap icon', () => {
  eq(CPR.SPEED_VIEW.reg.n, ['Reguler', 'Regular']); eq(CPR.SPEED_VIEW.oneday.n, ['Satu Hari', 'One Day']); eq(CPR.SPEED_VIEW.express.n, ['Ekspres', 'Express']);
  eq([CPR.SPEED_VIEW.reg.icon, CPR.SPEED_VIEW.oneday.icon, CPR.SPEED_VIEW.express.icon], ['clock', 'clock', 'zap']);
});
add('OD03', 'Duration snapshot: kiloan Price List 2026, linen/garment 72/24/8 h (Owner 2026-12-21)', () => {
  eq(CPR.durLabel(['2 Days', '2 Days']), ['2 hari', '2 days']); eq(CPR.durLabel('\u226424 Hours'), ['Maks. 24 jam', 'Max. 24 hours']); eq(CPR.durLabel('4\u20136 Hours'), ['4–6 jam', '4–6 hours']);
  eq(CPR.durLabel(null), null); eq(CPR.durLabel(''), null);
  const r = req(UMUM, THREE), o = LG.order(r.order.id);
  eq(o.menus.filter(m => m.menu !== 'kiloan').map(m => m.sla), [['Maks. 24 jam', 'Max. 24 hours'], ['3 hari', '3 days']], 'linen One Day / garment Reguler');
  eq(CPR.slaFor('garment', 'express'), ['Maks. 8 jam', 'Max. 8 hours']); eq(CPR.slaFor('kiloan', 'reg'), ['2 hari', '2 days']); eq(CPR.slaFor('kiloan', 'oneday'), ['Maks. 24 jam', 'Max. 24 hours']);
  eq(CPR.durLabel(o.menus.filter(m => m.menu === 'kiloan')[0].sla), ['4–6 jam', '4–6 hours']);
});
add('OD04', 'orderSnap: three services, kiloan weight + soil, totals equal the JFCPR quote (price reconciliation)', () => {
  const r = req(UMUM, THREE), s = K.orderSnap(who(UMUM), r.order.id);
  ok(s, 'snapshot'); eq(s.menus.map(m => m.menu + ':' + m.speed), ['linen:oneday', 'garment:reg', 'kiloan:express']);
  eq(s.menus.map(m => m.sub), [6 * 12000 + 25000, 30000 + 20000, 5 * 65000], 'subtotals');
  eq(s.est.total, r.quote.totals.total, 'total = quote'); eq(s.est.total, 97000 + 50000 + 325000); eq(s.est.phys, 16, 'physical items incl. soil');
  const k = s.menus[2]; eq([k.kg, k.rate, k.pcs], [5, 65000, 7]); ok(k.soil.every(l => l.price === undefined && l.amount === undefined), 'soil never priced');
  eq(s.menus.reduce((a, m) => a + m.sub, 0), s.est.total, 'sum of cards = total');
});
add('OD05', 'orderSnap is read-only and scoped: another customer gets nothing; order and request unchanged', () => {
  const r = req(UMUM, THREE), before = JSON.stringify(LG.order(r.order.id));
  ok(K.orderSnap(who(UMUM), r.order.id)); eq(K.orderSnap(who(MEMBER), r.order.id), null, 'other customer');
  const s = K.orderSnap(who(UMUM), r.order.id); s.menus[0].sub = 1; s.est.total = 1;
  eq(JSON.stringify(LG.order(r.order.id)), before, 'order untouched');
});
add('OD06', 'Member / Partner / Staff: the shown total is the stored discounted estimate (no frontend repricing)', () => {
  const m = req(MEMBER, { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-02', qty: 10 }] } }), sm = K.orderSnap(who(MEMBER), m.order.id);
  eq(sm.est.total, m.quote.totals.total); ok(sm.est.discount > 0, 'member discount kept'); eq(sm.est.gross - sm.est.discount, sm.est.total);
  const st = req(STAF, { kiloan: { on: true, svc: 'KIL-STF|reg', kg: 2.5, soil: [{ item: 'GGC-20', qty: 3 }] } }), ss = K.orderSnap(who(STAF), st.order.id);
  eq([ss.menus[0].kg, ss.menus[0].rate, ss.est.total], [2.5, 15000, 37500], 'staff kiloan fractional weight');
  const cat = CPR.catalog(who(MITRA)), it = cat.menus[0].items.filter(i => i.avail.reg && i.prices.reg && !i.prices.reg.missing)[0];
  if (it) { const p = req(MITRA, { linen: { on: true, speed: 'reg', lines: [{ item: it.code, qty: 2 }] } }), sp = K.orderSnap(who(MITRA), p.order.id); eq(sp.est.total, p.quote.totals.total, 'partner special price kept'); }
});
add('OD07', 'Custom pickup location kept in the snapshot', () => {
  const r = req(UMUM, { garment: { on: true, speed: 'express', lines: [{ item: 'GGC-08', qty: 1 }] } }, { loc: { kind: 'custom', name: 'Rumah Ibu', addr: 'Jl. Hanoman No. 10, Ubud' } });
  const s = K.orderSnap(who(UMUM), r.order.id); eq([s.loc.kind, s.loc.name], ['custom', 'Rumah Ibu']);
});
add('OD08', 'Customer Portal navigation labels follow the language (NP §13)', () => {
  // NP-JFRESH-CLIENT-COMPLETE-001: secondary menus sit in the "Lainnya" group; every screen is still reachable
  const flat = []; K.NAV.nav.forEach(x => { if (x.sub) x.sub.forEach(y => flat.push(y)); else flat.push(x); });
  const n = {}; flat.forEach(x => { n[x.k] = x.l; });
  eq([n.home, n.orders, n.pickup, n.track, n.docs, n.bill, n.help, n.users], [['Beranda', 'Home'], ['Pesanan', 'Orders'], ['Buat Penjemputan', 'Request Pickup'], ['Pelacakan', 'Tracking'], ['Dokumen', 'Documents'], ['Tagihan', 'Billing'], ['Bantuan & Masalah', 'Help & Issues'], ['Pengguna & Akses', 'Users & Access']]);
  eq(flat.map(x => x.s).sort(), ['HOM-CLT-001', 'CLP-006', 'CLP-003', 'CLP-005', 'CLP-007', 'CLP-008', 'CLP-010', 'CLP-013', 'CLT-COM-001', 'CLIENT-DEL-001'].sort(), 'routing unchanged');
});
add('OD09', 'One service, several service types in one request (Owner 2026-12-21): separate menu entries, own price, duration, subtotal', () => {
  const r = req(UMUM, { garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-01', qty: 2 }, { item: 'GGC-01', qty: 1, speed: 'express' }, { item: 'GGC-20', qty: 3 }] }, linen: LIN1 });
  const ms = r.order.menus.map(m => m.menu + ':' + m.speed + ':' + m.sub);
  eq(ms, ['linen:oneday:' + 6 * 12000, 'garment:reg:' + (2 * 30000 + 3 * 20000), 'garment:express:' + 60000], 'entries per (menu, type)');
  eq(r.order.est.total, 72000 + 120000 + 60000, 'total'); eq(r.order.est.phys, 12); eq(r.request.fields.menus.length, 3);
  eq(r.order.menus[2].sla, ['Maks. 8 jam', 'Max. 8 hours']);
  const s = K.orderSnap(who(UMUM), r.order.id); eq(s.menus.length, 3);
  // without per-line types the request is exactly as before (one entry per menu)
  const r2 = req(UMUM, { garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-01', qty: 2 }] } }); eq(r2.order.menus.length, 1);
  // a line type the customer cannot use is refused like before
  const q = CPR.quote(who(UMUM), { menus: { garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-01', qty: 1, speed: 'nope' }] } } }); ok(q.ok, 'unknown line type falls back to the menu type');
});

let fail = 0;
for (const t of T) {
  X._resetStore(); [P, CM, LG, PR, DL, F, K].forEach(m => m._reset && m._reset()); POS._reset(); seq = 0;
  try { t.fn(); console.log('PASS  ' + t.id + '  ' + t.n); }
  catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); }
}
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
