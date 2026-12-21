#!/usr/bin/env node
/* JF-NP-CUST-MASTER-001 Phase 02 — Customer Pickup Request (JFCPR + JFCLP multi-menu + JFPOS Price List 2026 master).
   Engines are installed like app/index.html; client contexts come from the access engine (X.resolve), never by hand.
   Covers the mandatory scenarios TEST 01–08 and 10 of the NP (TEST 09, actual pickup verification, is Phase 03).
   Exit code 1 on failure. */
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
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function no(r, code, what) { ok(r && r.ok === false, (what || 'action') + ' should be refused'); if (code) eq(r.code, code, (what || 'action') + ' code'); }
function yes(r, what) { if (!r || r.ok !== true) throw new Error((what || 'action') + ' should pass: ' + (r ? r.code + ' ' + JSON.stringify(r.msg) + ' ' + JSON.stringify(r.errors || {}) : 'no result')); return r; }
function who(uid) { const c = X.resolve(uid, {}); if (!c || !c.ok) throw new Error(uid + ' context refused'); return c; }
const UMUM = 'USR-801', MEMBER = 'USR-802', STAF = 'USR-803', MITRA = 'USR-804', JAENS = 'USR-701', SARI = 'USR-090';
const PROP = { [UMUM]: 'PR-13A', [MEMBER]: 'PR-14A', [STAF]: 'PR-15A', [MITRA]: 'PR-16A', [JAENS]: 'PR-07A' };
let seq = 0;
function base(uid, menus, o) {
  const h = 8 + (seq++ % 11);
  return Object.assign({ prop: PROP[uid], menus, pic: 'PIC Test', phone: '+62 812 3800 0001', date: '2026-10-08', win: [String(h).padStart(2, '0') + ':00', String(h + 1).padStart(2, '0') + ':00'], notes: '' }, o || {});
}
const LINEN = { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 5 }, { item: 'HLC-08', qty: 2 }] };          // Hand Towel 5, Single Bed Sheet 2
const GARMENT = { on: true, speed: 'reg', lines: [{ item: 'GGC-10', qty: 6 }] };                                    // Long Jeans 6
const KILOAN = { on: true, svc: 'SKS-01|reg', kg: 5, soil: [{ item: 'HLC-04', qty: 4 }, { item: 'GGC-02', qty: 3 }, { item: 'GGC-20', qty: 1 }] }; // Bath Towel 4, Bra 3, T-Shirt 1
const rate = (code, sp) => POS.item(code).rates[sp];

add('M01', 'Master = Price List 2026: 21 linen + 31 garment + Signature Kiloan 30/45/65 rb per kg + Staff 15 rb; old example items inactive', () => {
  eq(POS.items({ cat: 'linen' }).length, 21, 'linen items'); eq(POS.items({ cat: 'garment' }).length, 31, 'garment items');
  eq(rate('HLC-01', 'reg'), 8000, 'Hand Towel reguler'); eq(rate('GGC-08', 'express'), 110000, 'Jacket express'); eq(rate('GGC-25', 'express'), 300000, 'Shoes Cleaning express');
  eq(rate('SKS-01', 'reg'), 30000); eq(rate('SKS-01', 'oneday'), 45000); eq(rate('SKS-01', 'express'), 65000); eq(POS.D.STAFF_RATE, 15000);
  ['LIN-01', 'GAR-01', 'KIL-01', 'KIL-02'].forEach(c => { const it = POS.item(c); ok(it && !it.active && it.legacy, c + ' kept inactive'); });
  ok(!POS.items({ all: true }).some(i => i.legacy), 'legacy items hidden from the catalog lists');
  no(POS.setItemActive(who('USR-050'), 'LIN-01', true), 'legacy', 'reactivate legacy');
});
add('M02', 'Store v1 → v2 migration keeps orders, customers and receipts; only the catalog changes', () => {
  const s = POS.state(), orders = s.orders.length, rc = s.receipts.length, cus = s.customers.length;
  const v1 = JSON.parse(JSON.stringify(s)); v1.v = 1; Object.keys(v1.items).forEach(k => { if (!/^(LIN|GAR|KIL)-/.test(k)) delete v1.items[k]; v1.items[k] && (v1.items[k].active = true, delete v1.items[k].legacy); });
  POS.migrateV2(v1);
  eq(v1.v, 2); eq(v1.orders.length, orders, 'orders kept'); eq(v1.receipts.length, rc, 'receipts kept'); eq(v1.customers.length, cus, 'customers kept');
  ok(!v1.items['KIL-01'].active && v1.items['SKS-01'].active && v1.items['KIL-STF'].active, 'catalog swapped, Staff kept');
});
add('A01', 'Category follows the signed-in account (CUST-AC-02/03): General, Member, Staff, Partnership, contract client', () => {
  eq(CPR.profile(who(UMUM)).cat, 'umum'); eq(CPR.profile(who(MEMBER)).cat, 'member'); eq(CPR.profile(who(STAF)).cat, 'staf'); eq(CPR.profile(who(MITRA)).cat, 'mitra'); eq(CPR.profile(who(JAENS)).cat, 'kontrak');
  eq(CPR.profile(who(UMUM)).pos, 'CUS-001'); ok(CPR.profile(who(JAENS)).info, 'contract client is told the estimate uses standard tariffs');
});
add('T01', 'TEST 01 Hospitality Linen only: one request, 7 pcs, one service for the menu, master price', () => {
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, { linen: LINEN }), { key: 'k-t01' }));
  const q = r.quote; eq(q.menus.length, 1); eq(q.totals.phys, 7); eq(q.totals.pcsBill, 7); eq(q.totals.kgBill, 0);
  eq(q.totals.total, 5 * 8000 + 2 * 28000, 'total'); ok(q.menus[0].lines.every(l => l.unit === 'pcs'), 'pcs');
  ok(r.order.menus && r.order.menus.length === 1 && r.order.menus[0].speed === 'reg', 'order carries the menu & service'); eq(r.order.bags, null, 'no bag count from the customer');
});
add('T02', 'TEST 02 Guest Garment only: 6 pcs Long Jeans priced by quantity × service', () => {
  const q = CPR.quote(who(UMUM), { menus: { garment: Object.assign({}, GARMENT, { speed: 'express' }) } });
  ok(q.ok, 'ok'); eq(q.totals.phys, 6); eq(q.totals.total, 6 * 80000, 'express Long Jeans');
});
add('T03', 'TEST 03 Signature Kiloan only: 8 pcs listed, billed only on 5 kg', () => {
  const q = CPR.quote(who(UMUM), { menus: { kiloan: KILOAN } }); ok(q.ok, JSON.stringify(q.errors));
  const m = q.menus[0]; eq(m.pcs, 8, 'physical pcs'); eq(m.kg, 5); eq(m.rate, 30000); eq(q.totals.total, 150000, '5 kg × 30.000 only');
  ok(m.soil.every(l => l.price === undefined && l.amount === undefined), 'Daftar Cucian is never priced');
});
add('T04', 'TEST 04 All three menus: one request ID, 21 physical pcs, 13 pcs billed, 5 kg billed, no duplicate charge', () => {
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, { linen: LINEN, garment: GARMENT, kiloan: KILOAN }), { key: 'k-t04' }));
  const t = r.quote.totals; eq(t.phys, 21); eq(t.pcsBill, 13); eq(t.kgBill, 5);
  eq(t.total, 5 * 8000 + 2 * 28000 + 6 * 40000 + 5 * 30000, 'sum of menu subtotals');
  eq(r.order.menus.length, 3, 'three menus on one order'); eq(r.request.ord, r.order.id, 'one request ↔ one order');
  eq(LG.state().orders.filter(o => o.req === r.request.id).length, 1, 'no extra orders'); eq(r.order.cat, 'mixed'); eq(r.order.est.total, t.total, 'estimate stored');
});
add('T05', 'TEST 05 Different service per menu: One Day / Express / Signature Regular Care with own price & SLA', () => {
  const q = CPR.quote(who(UMUM), { menus: { linen: Object.assign({}, LINEN, { speed: 'oneday' }), garment: Object.assign({}, GARMENT, { speed: 'express' }), kiloan: KILOAN } });
  ok(q.ok); eq(q.menus[0].speed, 'oneday'); eq(q.menus[1].speed, 'express'); eq(q.menus[2].svc, 'SKS-01|reg');
  eq(q.menus[0].sub, 5 * 12000 + 2 * 40000); eq(q.menus[1].sub, 6 * 80000); eq(q.menus[2].sub, 150000); eq(POS.D.KILOAN.est.reg, '2 Days', 'Price List value'); eq(q.menus[2].sla.join('|'), '2 hari|2 days', 'kiloan SLA from Price List, per language');
  const x = CPR.quote(who(UMUM), { menus: { kiloan: Object.assign({}, KILOAN, { svc: 'SKS-01|express' }) } }); eq(x.menus[0].rate, 65000); eq(POS.D.KILOAN.est.express, '4–6 Hours'); eq(x.menus[0].sla.join('|'), '4–6 jam|4–6 hours');
});
add('T06', 'TEST 06 Weight below 1 kg: 0.5 kg accepted, no minimum; 0 kg and 0.25 kg refused', () => {
  const k = Object.assign({}, KILOAN, { kg: 0.5 });
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, { kiloan: k }), { key: 'k-t06' })); eq(r.quote.totals.total, 15000); eq(r.order.kg, 0.5);
  ok(CPR.quote(who(UMUM), { menus: { kiloan: Object.assign({}, KILOAN, { kg: 0 }) } }).errors['kiloan.kg'], '0 kg refused');
  ok(CPR.quote(who(UMUM), { menus: { kiloan: Object.assign({}, KILOAN, { kg: 0.25 }) } }).errors['kiloan.kg'], '0.25 kg refused (0.1 kg steps, existing POS rule)');
});
add('T07', 'TEST 07 Missing Daftar Cucian: kiloan 5 kg without a list is refused and nothing is saved', () => {
  const n = LG.state().orders.length;
  const r = K.requestPickup(who(UMUM), base(UMUM, { kiloan: Object.assign({}, KILOAN, { soil: [] }) }), { key: 'k-t07' }); no(r, 'invalid'); ok(r.errors['kiloan.soil'], 'soil error');
  eq(LG.state().orders.length, n, 'no order');
  no(K.requestPickup(who(UMUM), base(UMUM, {}), {}), 'invalid', 'no menu');
  const bq = K.requestPickup(who(UMUM), base(UMUM, { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 1.5 }] } }), {}); no(bq, 'invalid', 'pcs 1.5');
  no(K.requestPickup(who(UMUM), base(UMUM, { linen: { on: true, speed: 'reg', lines: [] } }), {}), 'invalid', 'menu without items');
  no(K.requestPickup(who(UMUM), base(UMUM, { linen: { on: true, speed: 'fast', lines: [{ item: 'HLC-01', qty: 1 }] } }), {}), 'invalid', 'unknown service');
});
add('T08', 'TEST 08 Customer pricing: General standard, Member Gold 15%, Partner special rate final (no 2nd discount) + partner discount, Staff 15 rb/kg only for staff', () => {
  const lin = { linen: { on: true, speed: 'oneday', lines: [{ item: 'HLC-01', qty: 10 }, { item: 'HLC-02', qty: 10 }] } };
  const g = CPR.quote(who(UMUM), { menus: lin }).totals; eq(g.total, 10 * 12000 + 10 * 15000, 'general'); eq(g.discount, 0);
  const mb = CPR.quote(who(MEMBER), { menus: lin }); eq(mb.totals.total, Math.round(10 * 12000 * 0.85) + Math.round(10 * 15000 * 0.85), 'gold 15%'); eq(mb.menus[0].lines[0].rule, 'member');
  const mt = CPR.quote(who(MITRA), { menus: lin }); eq(mt.menus[0].lines[0].price, 11000, 'special rate = final'); eq(mt.menus[0].lines[0].rule, 'mitra-rate'); eq(mt.menus[0].lines[1].price, 15000, 'Partner Khusus: other item = its special price (default master, no discount, JF-FIX-CUST-005)'); eq(mt.menus[0].lines[1].pct, 0);
  const kcat = CPR.catalog(who(STAF)).menus[2].services.map(s => s.key); ok(kcat.indexOf('KIL-STF|reg') >= 0, 'staff sees Staff service');
  ok(CPR.catalog(who(UMUM)).menus[2].services.every(s => !s.staff), 'general does not see Staff service');
  const st = CPR.quote(who(STAF), { menus: { kiloan: Object.assign({}, KILOAN, { svc: 'KIL-STF|reg' }) } }); eq(st.totals.total, 75000, '5 kg × 15.000');
  no(K.requestPickup(who(UMUM), base(UMUM, { kiloan: Object.assign({}, KILOAN, { svc: 'KIL-STF|reg' }) }), {}), 'invalid', 'general asks Staff price');
  const cat = JSON.stringify(CPR.catalog(who(MITRA))); ok(!/comm|hpp|margin|cost/i.test(cat), 'no commission / HPP / margin in the customer catalog');
});
add('T08b', 'Missing tariff shows "Harga Belum Tersedia" (never Rp0), total incomplete, submission blocked', () => {
  const it = POS.item('GGC-31'), keep = it.rates.express; it.rates.express = null;
  try {
    const q = CPR.quote(who(UMUM), { menus: { garment: { on: true, speed: 'express', lines: [{ item: 'GGC-31', qty: 1 }] } } });
    eq(q.menus[0].lines[0].price, null, 'no price'); eq(q.totals.total, null, 'no total'); eq(q.totals.complete, false);
    const r = K.requestPickup(who(UMUM), base(UMUM, { garment: { on: true, speed: 'express', lines: [{ item: 'GGC-31', qty: 1 }] } }), {}); no(r, 'noprice');
  } finally { it.rates.express = keep; }
});
add('T10', 'TEST 10 Security: cross-customer, price manipulation, foreign property, inactive item, duplicate submit', () => {
  // price manipulation: prices in the form are ignored
  const evil = { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 5, price: 1, amount: 1 }] } };
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, evil, { est: { total: 1 } }), { key: 'k-t10' })); eq(r.order.est.total, 40000, 'engine price, not form price');
  // duplicate click: same key → refused, still one order
  const n = LG.state().orders.length;
  const d = K.requestPickup(who(UMUM), base(UMUM, evil), { key: 'k-t10' }); no(d, 'dupkey', 'second click'); eq(LG.state().orders.length, n, 'one order only'); eq(d.request.id, r.request.id);
  // foreign property / other customer
  no(K.requestPickup(who(UMUM), Object.assign(base(UMUM, evil), { prop: 'PR-14A' }), {}), null, 'other customer property');
  no(K.requestPickup(who(SARI), Object.assign(base(UMUM, evil), { prop: 'PR-13A' }), {}), null, 'B2B user on a personal customer property');
  // inactive / unknown / wrong-menu items
  no(K.requestPickup(who(UMUM), base(UMUM, { linen: { on: true, speed: 'reg', lines: [{ item: 'LIN-01', qty: 1 }] } }), {}), 'invalid', 'inactive item');
  no(K.requestPickup(who(UMUM), base(UMUM, { linen: { on: true, speed: 'reg', lines: [{ item: 'GGC-01', qty: 1 }] } }), {}), 'invalid', 'garment item in the linen menu');
  // staff contexts cannot create customer pickups through the portal engine
  const own = X.resolve('USR-050', {}); ok(own.ok); no(K.requestPickup(own, base(UMUM, evil), {}), null, 'internal account is not a customer');
  // a customer cannot change prices through the Cashier engine
  no(POS.setRate(who(UMUM), 'HLC-01', 'reg', 1), 'perm', 'customer set rate');
});
add('R01', 'Regression: legacy single-service pickup (svc + bags) still works; reschedule of a multi-menu order works', () => {
  const s = who(JAENS);
  yes(K.requestPickup(s, { prop: 'PR-07A', svc: 'SV-007', bags: 4, kg: 40, pic: 'Arya', phone: '+62 811 3800 100', date: '2026-10-07', win: ['13:00', '14:00'] }), 'legacy path');
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, { linen: LINEN }), {}));
  const rs = K.requestReschedule(who(UMUM), r.order.id, { date: '2026-10-09', win: ['10:00', '11:00'], reason: 'Pindah hari' }); yes(rs, 'reschedule multi-menu order');
  eq(K.WINDOWS[0][0], '08:00'); eq(K.WINDOWS[K.WINDOWS.length - 1][1], '20:00');
});
add('R02', 'Original estimate kept on the order; Production keeps its own actual bag/kg fields (exec) separate', () => {
  const r = yes(K.requestPickup(who(UMUM), base(UMUM, { kiloan: KILOAN }), {}));
  const o = LG.order(r.order.id); eq(o.est.kgBill, 5); eq(o.menus[0].soil.length, 3); eq(o.exec, null, 'actual not yet recorded'); eq(o.bags, null);
  eq(o.src, 'client'); eq(o.st, 'requested');
});

add('PSP', 'JF-FIX-CUST-005 Customer Portal follows Partner Khusus effective visibility (PSP-18/19/20/21/38); other customers unaffected', () => {
  const aji = who('USR-050'), cat0 = CPR.catalog(who(MITRA));
  ok(cat0.menus.every(m => m.avail), 'all menus available by default (provisional SHOW)');
  yes(POS.setPartnerVis(aji, 'MTR-001', 'menu', 'garment', false), 'hide garment menu');
  yes(POS.setPartnerVis(aji, 'MTR-001', 'svc', 'HLC-01|express', false), 'hide one service');
  yes(POS.setPartnerRate(aji, 'MTR-001', 'HLC-08', 'reg', null), 'clear one price');
  yes(POS.setPartnerVis(aji, 'MTR-001', 'svc', 'SKS-01|express', false), 'hide one kiloan service');
  const cat = CPR.catalog(who(MITRA)), lin = cat.menus[0], gar = cat.menus[1], kil = cat.menus[2];
  eq(gar.avail, false, 'hidden menu not available (PSP-19)'); eq(gar.items.length, 0);
  const hl1 = lin.items.filter(i => i.code === 'HLC-01')[0]; eq(hl1.avail.express, false, 'hidden service'); eq(hl1.avail.reg, true);
  ok(kil.services.every(x => x.key !== 'SKS-01|express'), 'hidden kiloan service not offered');
  no(K.requestPickup(who(MITRA), base(MITRA, { garment: GARMENT }), {}), 'invalid', 'hidden menu refused by the engine (PSP-21)');
  no(K.requestPickup(who(MITRA), base(MITRA, { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-08', qty: 2 }] } }), {}), 'invalid', 'empty price refused, never Rp0');
  no(K.requestPickup(who(MITRA), base(MITRA, { linen: { on: true, speed: 'express', lines: [{ item: 'HLC-01', qty: 2 }] } }), {}), 'invalid', 'hidden service refused');
  no(K.requestPickup(who(MITRA), base(MITRA, { kiloan: Object.assign({}, KILOAN, { svc: 'SKS-01|express' }) }), {}), 'invalid', 'hidden kiloan service refused');
  yes(K.requestPickup(who(MITRA), base(MITRA, { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 3 }] } }), {}), 'available line accepted');
  const g = CPR.catalog(who(UMUM)); ok(g.menus.every(m => m.avail) && g.menus[1].items.length === 31, 'Direct customer unaffected');
  eq(POS.customer('MTR-001').rates['HLC-01|express'] > 0, true, 'HIDE kept the price');
});

let fail = 0;
for (const t of T) {
  X._resetStore(); [P, CM, LG, PR, DL, F, K].forEach(m => m._reset && m._reset()); POS._reset(); seq = 0;
  try { t.fn(); console.log('PASS  ' + t.id + '  ' + t.n); }
  catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); }
}
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
