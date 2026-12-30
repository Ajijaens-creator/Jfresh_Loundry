#!/usr/bin/env node
/* JF-FIX-CUST-006 · NP Customer Fulfillment & Approval v1.1 — Minimum Transaction Policy (demo, Beta only).
   TEST-16..TEST-25 and CFA-AC-62..83 on the JFCFA engine, with real Customer Portal requests priced by the
   Cashier engine (JFPOS.priceFor). Engines installed in app/index.html order. In memory only. Exit 1 on failure. */
global.window = undefined;
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
const CLP = require(R + 'jfos-clp.js'); CLP.install(C, X, P, CM, LG, PR, DL, F);
const SY = require(R + 'jfos-sys.js'); SY.install(C, X, P, CM, LG, PR, DL, F, CLP);
const POS = require(R + 'jfos-pos.js'); POS.install(C, X);
const CPR = require(R + 'jfos-cpr.js'); CPR.install(C, X, CM, LG, CLP, POS);
const CRA = require(R + 'jfos-cra.js'); CRA.install(C, X, CM, CLP, POS);
const ROLE_BEFORE = {}; ['kasir', 'supervisor', 'opsmgr', 'owner', 'operator', 'client'].forEach(k => { ROLE_BEFORE[k] = X.rolePerms(k); });
const CFA = require(R + 'jfos-cfa.js'); CFA.install(C, X, LG, CLP, POS, PR);
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const ORG = require(R + 'jfos-org.js'); ORG.install(C, X);
const STG = require(R + 'jfos-storage.js'); STG.install(C, X, PR); W.useStorage(STG);
const A = require(R + 'jfos-att.js'); A.install(C, X, { PR, LG, DL, ORG }); W.useAttendance(A);
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);
require(R + 'jfos-prod-access.js');

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function user(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); return us; }
function as(u, portal) { const c = X.resolve(user(u).id, portal ? { portal } : {}); if (!c || !c.ok) throw new Error('resolve ' + u + ': ' + (c && c.code)); return c; }
function login(u) { X.logout && X.logout('user'); const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
const PIN = { 'PL-01': [-8.5069, 115.2625] }, PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
let clk = Date.UTC(2026, 9, 6, 9, 0); A._setClock(() => clk);
function clockIn(c) { const r = A.clockIn(c, { loc: 'PL-01', photo: PHOTO, source: 'camera', cam: 'user', gps: { lat: PIN['PL-01'][0] + 10 / 111194.93, lng: PIN['PL-01'][1], acc: 8, at: '2026-10-06T09:00:00Z' } }); if (!r.ok) throw new Error('clock in: ' + r.code); }
function fresh() { PT._reset(); X._resetStore(); LG._reset(); PR._reset(); DL._reset(); STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); CLP._reset(); POS._reset && POS._reset(); CFA._reset(); clk = A.ms('2026-10-06 09:00'); }
let K = 0; const key = () => 'k' + (++K);
const WINS = [['19:00', '20:00'], ['18:00', '19:00'], ['17:00', '18:00'], ['16:00', '17:00'], ['15:00', '16:00']];
let wi = 0;
// Request a pickup as a customer: lines = { linen: [[item, qty]], garment: [...], kiloan: { kg, svc? } }.
function request(u, m) {
  const c = login(u), s = CLP.scope(c), menus = { linen: { on: false, lines: [] }, garment: { on: false, lines: [] }, kiloan: { on: false, soil: [] } };
  if (m.linen) menus.linen = { on: true, speed: m.speed || 'reg', lines: m.linen.map(x => ({ item: x[0], qty: x[1] })) };
  if (m.garment) menus.garment = { on: true, speed: m.speed || 'reg', lines: m.garment.map(x => ({ item: x[0], qty: x[1] })) };
  if (m.kiloan) { const svcs = CPR.catalog(c).menus[2].services; const sv = m.kiloan.staff ? svcs.filter(x => x.staff)[0] : svcs.filter(x => !x.staff)[0]; menus.kiloan = { on: true, svc: sv.key, kg: m.kiloan.kg, soil: [{ item: 'HLC-04', qty: 2 }] }; }
  const r = CLP.requestPickup(c, { prop: s.props[0], menus, date: CLP.today(), win: WINS[(wi++) % WINS.length], pic: 'PIC Uji', phone: '+62 812 0000 1111', notes: '', instr: '', loc: { kind: 'main' } }, { key: key(), force: true, reason: 'uji' });
  if (!r.ok) throw new Error('request ' + u + ': ' + JSON.stringify(r.errors || r.code || r.msg));
  return { c, ord: r.order.id, order: r.order };
}
const KASIR = () => as('kasir'), SPV = () => as('saras'), OWNER = () => as('aji');
// Master-data changes for the fixtures (member tier, partner category, special price) use the Cashier admin permissions.
const ADM = () => Object.assign({}, OWNER(), { perms: OWNER().perms.concat(['pos.cust.edit', 'pos.member.edit', 'pos.price.edit']) });
const est = ord => CFA.record(ord).est.net;
const elig = (ord, k, b) => CFA.eligibility(CFA.record(ord), k, b || 'est');

add('R01', 'RBAC additive only: approver roles keep every existing permission and gain only cfa.*; other roles unchanged', () => {
  const add = { kasir: ['cfa.view', 'cfa.decide'], supervisor: ['cfa.view', 'cfa.decide'], opsmgr: ['cfa.view', 'cfa.decide'], owner: ['cfa.view', 'cfa.decide', 'cfa.policy.edit'], operator: [], client: [] };
  Object.keys(ROLE_BEFORE).forEach(k => { const now = X.rolePerms(k); ROLE_BEFORE[k].forEach(p => ok(now.indexOf(p) >= 0, k + ' kept ' + p)); eq(now.filter(p => ROLE_BEFORE[k].indexOf(p) < 0 && /^cfa\./.test(p)).sort(), add[k].slice().sort(), k + ' added'); });
  ok(as('saras').perms.indexOf('home.spv') >= 0, 'supervisor still opens home'); ok(as('aji').perms.indexOf('home.exe') >= 0, 'owner still opens home');
});
add('P01', 'CFA-18 §17: initial policy = Road Distance, 1 km / 1 km, Rp100.000, Net Laundry Amount, per order, all types, approval, manual review', () => {
  fresh(); eq(CFA.policy(), { method: 'road', maxPickupKm: 1, maxDeliveryKm: 1, minNet: 100000, basis: 'net', scope: 'order', types: 'all', approval: true, aboveDistance: 'review', belowMin: 'review', actualBelow: 'review' });
});
add('T16', 'TEST-16 / CFA-AC-62/69: Net Rp100.000 exactly and 1 km = Eligible Free Service, Pending Approval', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] }); eq(est(r.ord), 100000, 'net');
  ok(CFA.setDistance(KASIR(), r.ord, 'pickup', 1).ok, 'distance');
  const e = elig(r.ord, 'pickup'); eq([e.st, e.distOk, e.minOk], ['eligible', true, true]); eq(CFA.record(r.ord).svc.pickup.st, 'pending', 'still pending approval');
});
add('T17', 'TEST-17 / CFA-AC-63: Member 10% on standard Rp100.000 = net Rp90.000 → Manual Review (below minimum)', () => {
  fresh(); ok(POS.setMember(ADM(), 'CUS-010', { tier: 'silver', months: 12, reason: 'Uji member 10%' }, 'uji-m10').ok, 'member silver');
  const r = request('dewi.member', { linen: [['HLC-02', 10]] }); const rec = CFA.record(r.ord);
  eq([rec.est.gross, rec.est.discount, rec.est.net], [100000, 10000, 90000]); ok(CFA.setDistance(KASIR(), r.ord, 'pickup', 0.5).ok);
  const e = elig(r.ord, 'pickup'); eq([e.st, e.reasons], ['review', ['min_below']]);
});
add('T18', 'TEST-18: Partner 30% on standard Rp150.000 = Rp105.000, 0,8 km → Eligible, Pending Approval', () => {
  fresh(); ok(POS.setPartnerCategory(ADM(), 'MTR-001', 'partner30', 'Uji Partner 30%').ok, 'partner 30');
  const r = request('villasari.mitra', { linen: [['HLC-02', 15]] }); eq([CFA.record(r.ord).est.gross, est(r.ord)], [150000, 105000]);
  ok(CFA.setDistance(SPV(), r.ord, 'pickup', 0.8).ok); eq(elig(r.ord, 'pickup').st, 'eligible'); eq(CFA.record(r.ord).svc.pickup.st, 'pending');
});
add('T19', 'TEST-19 / CFA-AC-64: Partner Khusus special price total Rp110.000 meets the minimum without an additional discount', () => {
  fresh(); ok(POS.setPartnerRate(ADM(), 'MTR-001', 'HLC-04', 'reg', 11000).ok, 'special 11.000');
  const r = request('villasari.mitra', { linen: [['HLC-04', 10]] }); const rec = CFA.record(r.ord);
  eq(rec.est.net, 110000, 'net = special price total, no partner % on top'); eq(r.order.menus[0].lines[0].rule, 'mitra-rate'); eq(r.order.menus[0].lines[0].pct, 0);
  ok(CFA.setDistance(KASIR(), r.ord, 'pickup', 0.3).ok); eq(elig(r.ord, 'pickup').minOk, true);
});
add('T19b', 'CFA-AC-65: Staff uses the Staff Special Price (Rp15.000/kg): 7 kg = Rp105.000 meets the minimum', () => {
  fresh(); const r = request('putu.staf', { kiloan: { kg: 7, staff: true } }); eq(est(r.ord), 105000); ok(CFA.setDistance(KASIR(), r.ord, 'pickup', 0.2).ok); eq(elig(r.ord, 'pickup').st, 'eligible');
});
add('T20', 'TEST-20 / CFA-AC-66/67: one order Rp100.000, Pickup 0,8 km + Delivery 0,9 km → both eligible, each needs its own approval', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] });
  ok(CFA.setReturn(r.c, r.ord, 'delivery').ok, 'customer chooses delivery');
  const k = KASIR(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.8).ok); ok(CFA.setDistance(k, r.ord, 'delivery', 0.9).ok);
  eq([elig(r.ord, 'pickup').st, elig(r.ord, 'delivery').st], ['eligible', 'eligible'], 'no Rp200.000 needed');
  ok(CFA.decide(k, r.ord, 'pickup', { dec: 'free' }).ok, 'pickup free');
  const rec = CFA.record(r.ord); eq([rec.svc.pickup.st, rec.svc.delivery.st], ['free', 'pending'], 'independent statuses (§14)');
});
add('T21', 'TEST-21: Rp150.000, Pickup 0,5 km eligible free; Delivery 2 km → Manual Review', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 15]] }); ok(CFA.setReturn(r.c, r.ord, 'delivery').ok);
  const k = SPV(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.5).ok); ok(CFA.setDistance(k, r.ord, 'delivery', 2).ok);
  eq(elig(r.ord, 'pickup').st, 'eligible'); eq([elig(r.ord, 'delivery').st, elig(r.ord, 'delivery').reasons], ['review', ['dist_over']]);
  eq(CFA.decide(k, r.ord, 'delivery', { dec: 'free' }).ok, false, 'manual review decision needs a note');
  ok(CFA.decide(k, r.ord, 'delivery', { dec: 'free', note: 'Pelanggan langganan, gratis' }).ok, 'above distance can still be approved free (§09)');
});
add('T22', 'TEST-22 / CFA-AC-70..73: Net Rp85.000 at 0,5 km → Manual Review; laundry may choose Free, Paid or Rejected', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-01', 5]], garment: [['GGC-04', 1]] }); eq(est(r.ord), 85000);
  const k = KASIR(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.5).ok); eq(elig(r.ord, 'pickup').reasons, ['min_below']);
  eq(CFA.record(r.ord).svc.pickup.st, 'pending', 'not auto paid, not auto rejected');
  ok(CFA.decide(k, r.ord, 'pickup', { dec: 'free', note: 'Gratis karena dekat' }).ok, 'free'); eq(CFA.record(r.ord).svc.pickup.st, 'free');
  eq(CFA.decide(k, r.ord, 'pickup', { dec: 'paid', note: 'x' }).code, 'invalid', 'paid needs a fee');
  ok(CFA.decide(k, r.ord, 'pickup', { dec: 'paid', fee: 10000, note: 'Di bawah minimum' }).ok, 'paid'); eq([CFA.record(r.ord).svc.pickup.st, CFA.record(r.ord).svc.pickup.fee, CFA.record(r.ord).svc.pickup.confirm], ['paid', 10000, 'pending']);
  ok(CFA.decide(k, r.ord, 'pickup', { dec: 'rejected', note: 'Tidak tersedia kurir' }).ok, 'rejected'); eq(CFA.record(r.ord).svc.pickup.st, 'rejected');
  eq(CFA.record(r.ord).svc.pickup.decs.length, 3, 'every decision kept');
});
add('T23', 'TEST-23 / CFA-AC-74..77: estimated Rp120.000, actual Rp85.000 → Review Required, both values kept, no automatic fee', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 3]], kiloan: { kg: 3 } }); eq(est(r.ord), 120000);
  const k = KASIR(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.6).ok); ok(CFA.decide(k, r.ord, 'pickup', { dec: 'free' }).ok);
  ok(CFA.recordActual(as('kasir'), r.ord, { kg: 1.5, lines: { 'HLC-02': 4 } }).ok, 'actual');
  const rec = CFA.record(r.ord); eq([rec.est.net, rec.act.net], [120000, 85000], 'estimate and actual stored apart');
  eq(LG.order(r.ord).est.total, 120000, 'original estimate on the order untouched');
  eq(rec.review.st, 'required'); eq(rec.review.reasons, ['actual_below']);
  eq([rec.svc.pickup.st, rec.svc.pickup.fee], ['free', null], 'no automatic fee, approval unchanged');
  eq(CFA.billing(rec).pickupFee, 0);
});
add('T24', 'TEST-24 / CFA-AC-68: Net Rp90.000 + Pickup Fee Rp15.000 = Rp105.000 total; minimum still not met', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 9]] }); const k = KASIR(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.4).ok);
  ok(CFA.decide(k, r.ord, 'pickup', { dec: 'paid', fee: 15000, note: 'Di bawah minimum, berbayar' }).ok); ok(CFA.confirmFee(r.c, r.ord, 'pickup', true).ok, 'customer confirms');
  const rec = CFA.record(r.ord), b = CFA.billing(rec); eq([b.net, b.pickupFee, b.total], [90000, 15000, 105000]);
  eq(elig(r.ord, 'pickup').minOk, false, 'transport fee excluded from the minimum');
});
add('T25', 'TEST-25 / CFA-AC-80: completed free pickup, actual below minimum → Review Required; the done pickup is never changed or cancelled', () => {
  fresh(); const r = request('kadek.umum', { kiloan: { kg: 4 } }); const k = KASIR(); ok(CFA.setDistance(k, r.ord, 'pickup', 0.7).ok); ok(CFA.decide(k, r.ord, 'pickup', { dec: 'free' }).ok);
  ok(CFA.setReturn(r.c, r.ord, 'delivery').ok); ok(CFA.setDistance(k, r.ord, 'delivery', 0.7).ok); ok(CFA.decide(k, r.ord, 'delivery', { dec: 'free' }).ok);
  LG.order(r.ord).st = 'completed';   // pickup executed (Phase 7 status)
  ok(CFA.recordActual(k, r.ord, { kg: 2.8 }).ok); const rec = CFA.record(r.ord); eq([rec.act.net, rec.review.st], [84000, 'required']);
  eq(CFA.decide(k, r.ord, 'pickup', { dec: 'rejected', note: 'x' }).code, 'locked', 'done pickup cannot be cancelled');
  eq(CFA.decide(k, r.ord, 'pickup', { dec: 'paid', fee: 10000, note: 'x' }).code, 'locked', 'no fee on a done pickup (policy TBC)');
  const res = CFA.resolveReview(SPV(), r.ord, { outcome: 'propose_paid', fee: 12000, note: 'Aktual turun' });
  ok(res.ok); eq(res.kept, ['pickup']); eq(res.touched, ['delivery']);
  eq([rec.svc.pickup.st, rec.svc.pickup.fee], ['free', null], 'historical pickup unchanged'); eq([rec.svc.delivery.st, rec.svc.delivery.fee, rec.svc.delivery.confirm], ['paid', 12000, 'pending'], 'delivery proposal waits for the customer');
  eq(CFA.billing(rec).deliveryFee, 0, 'no charge before customer confirmation (CFA-AC-81)');
});
add('A78', 'CFA-AC-78/79/51: original approval kept; every decision and review has actor and timestamp; audit history', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 12]] }); const k = KASIR(); CFA.setDistance(k, r.ord, 'pickup', 0.5); CFA.decide(k, r.ord, 'pickup', { dec: 'free' });
  CFA.recordActual(k, r.ord, { lines: { 'HLC-02': 8 } }); CFA.resolveReview(OWNER(), r.ord, { outcome: 'keep_free', note: 'Tetap gratis' });
  const rec = CFA.record(r.ord); eq(rec.svc.pickup.decs[0].dec, 'free'); ok(rec.svc.pickup.decs[0].by && rec.svc.pickup.decs[0].at, 'actor + time');
  eq([rec.review.st, rec.review.outcome], ['resolved', 'keep_free']); ok(rec.review.by && rec.review.decAt, 'review actor + time');
  const evs = CFA.audit(r.ord).map(a => a.ev); ['CFA.DISTANCE', 'CFA.DECISION', 'CFA.ACTUAL', 'CFA.REVIEW_REQUIRED', 'CFA.REVIEW_RESOLVED'].forEach(e => ok(evs.indexOf(e) >= 0, e));
});
add('A50', 'CFA-50 / §02: Kasir, Admin (Ops Manager / Owner) and Supervisor may decide; Production, Sales and customers may not', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] });
  ['kasir', 'saras', 'aji'].forEach(u => ok(CFA.decide(as(u), r.ord, 'pickup', { dec: 'free', note: 'Disetujui ' + u }).ok, u));
  eq(CFA.decide(as('wayan.balik', 'production'), r.ord, 'pickup', { dec: 'free', note: 'x' }).code, 'perm', 'production');
  eq(CFA.decide(as('ayu'), r.ord, 'pickup', { dec: 'free', note: 'x' }).code, 'perm', 'sales');
  ok(as('wayan.balik', 'production').perms.indexOf('cfa.decide') < 0, 'production has no fee authority (§19)');
});
add('A82', 'CFA-AC-82 / §15: a customer cannot change distance, decision, minimum or category; another customer cannot touch the order', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] });
  eq(CFA.setDistance(r.c, r.ord, 'pickup', 0.1).code, 'perm'); eq(CFA.decide(r.c, r.ord, 'pickup', { dec: 'free' }).code, 'perm'); eq(CFA.setPolicy(r.c, { minNet: 1 }, 'x').code, 'perm');
  eq(CFA.recordActual(r.c, r.ord, { kg: 9 }).code, 'perm'); eq(CFA.resolveReview(r.c, r.ord, { outcome: 'keep_free', note: 'x' }).code, 'perm');
  const v = CFA.customerView(r.c, r.ord); ok(v && v.min === 100000, 'customer reads the minimum'); ok(!v.hist, 'no internal history');
  const d = login('dewi.member'); eq(CFA.customerView(d, r.ord), null, 'other customer view'); eq(CFA.setReturn(d, r.ord, 'self').code, 'perm');
});
add('A83', 'CFA-AC-83: Customer Portal estimate and Cashier engine give the same net (shared JFPOS.priceFor)', () => {
  fresh(); const r = request('dewi.member', { linen: [['HLC-05', 3]], garment: [['GGC-10', 2]] });
  const c = POS.customer('CUS-010'), cashier = ['HLC-05', 'GGC-10'].map((it, i) => POS.priceFor(c, it, 'reg').price * [3, 2][i]).reduce((a, b) => a + b, 0);
  eq(est(r.ord), Math.round(cashier));
});
add('G01', 'Gate (Aji 2026-12-14): Production cannot take or be assigned a Customer Portal pickup before approval; can after', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] });
  const p = as('wayan.balik', 'production'); clockIn(p);
  let chk = LG.claimCheck(p, r.ord, { kind: 'op', veh: 'VH-02' }); ok(chk.blocks.some(b => b[0] === 'approval'), 'claim blocked: ' + JSON.stringify(chk.blocks));
  eq(LG.claim(p, r.ord, { kind: 'op', veh: 'VH-02' }).code, 'approval', 'claim refused');
  ok(LG.checkAssign(r.ord, 'EMP-002', 'JF-01').blocks.some(b => b[0] === 'approval'), 'dispatcher assign blocked');
  const k = KASIR(); CFA.decide(k, r.ord, 'pickup', { dec: 'paid', fee: 10000, note: 'Berbayar' });
  ok(LG.claimCheck(p, r.ord, { kind: 'op', veh: 'VH-02' }).blocks.some(b => b[0] === 'approval'), 'paid waits for customer confirmation');
  ok(CFA.confirmFee(r.c, r.ord, 'pickup', true).ok);
  chk = LG.claimCheck(p, r.ord, { kind: 'op', veh: 'VH-02' }); ok(!chk.blocks.some(b => b[0] === 'approval'), 'approval gate open: ' + JSON.stringify(chk.blocks));
  const cl = LG.claim(p, r.ord, { kind: 'op', veh: 'VH-02' }); ok(cl.ok, 'claim after approval: ' + JSON.stringify(cl.msg || cl.code));
  CFA.decide(k, r.ord, 'pickup', { dec: 'rejected', note: 'x' });   // assigned but not started: still allowed, audited
  const legacy = LG.state().orders.filter(o => o.kind === 'pickup' && !o.est)[0]; eq(CFA.gate(legacy), null, 'orders without a portal estimate are not gated');
});
add('G02', 'Self Collection: independent approval (approve / reject only); switching return method before execution; Pickup does not create Delivery', () => {
  fresh(); const r = request('kadek.umum', { linen: [['HLC-02', 10]] }); const rec = CFA.record(r.ord);
  eq([rec.ret, rec.svc.delivery, rec.svc.self], ['tbd', null, null], 'pickup does not auto-activate delivery');
  ok(CFA.setReturn(r.c, r.ord, 'self').ok); eq(CFA.decide(KASIR(), r.ord, 'self', { dec: 'paid', fee: 1, note: 'x' }).code, 'self'); ok(CFA.decide(KASIR(), r.ord, 'self', { dec: 'free' }).ok);
  ok(CFA.setReturn(r.c, r.ord, 'delivery').ok, 'change before execution'); eq([rec.svc.self, rec.svc.delivery.st], [null, 'pending']);
  ok(rec.hist.some(h => h.ev === 'CFA.RETURN' && h.d.from === 'self'), 'change kept in history');
});
add('P02', 'CFA-18: only the Owner edits the policy, with a reason; the new minimum is used at once and logged', () => {
  fresh(); eq(CFA.setPolicy(KASIR(), { minNet: 150000 }, 'x').code, 'perm'); eq(CFA.setPolicy(OWNER(), { minNet: 150000 }, '').code, 'reason');
  eq(CFA.setPolicy(OWNER(), { maxPickupKm: -1 }, 'x').code, 'invalid');
  ok(CFA.setPolicy(OWNER(), { minNet: 150000 }, 'Uji kebijakan').ok); eq(CFA.policyLog()[0].to, { minNet: 150000 });
  const r = request('kadek.umum', { linen: [['HLC-02', 10]] }); CFA.setDistance(KASIR(), r.ord, 'pickup', 0.5); eq(elig(r.ord, 'pickup').reasons, ['min_below']);
});
add('E01', '§07: missing road distance → Manual Review (no false eligibility); kiloan has no minimum weight (CSM unchanged)', () => {
  fresh(); const r = request('kadek.umum', { kiloan: { kg: 0.1 } }); eq(est(r.ord), 3000, '0,1 kg accepted');
  eq(elig(r.ord, 'pickup').reasons, ['dist_unknown', 'min_below']); eq(elig(r.ord, 'pickup').st, 'review');
});
add('W01', '§11 hook: Production weighing of a kiloan-only order reprices the actual amount automatically', () => {
  fresh(); const r = request('kadek.umum', { kiloan: { kg: 4 } }); const k = KASIR(); CFA.setDistance(k, r.ord, 'pickup', 0.5); CFA.decide(k, r.ord, 'pickup', { dec: 'free' });
  const st = PR.state(); st.rcv.push({ id: 'RCV-T-001', src: 'manifest', mf: null, ord: r.ord, prop: r.order.prop, cl: r.order.cl, bags: 1, cont: 0, estKg: 3, estPcs: null, cat: 'mixed', st: 'inprogress', stage: 'wgt', act: { bags: 1 } });
  const p = as('wayan.balik', 'production'); clockIn(p);
  const sc = PR.readScale('RCV-T-001'), w = PR.weigh(p, 'RCV-T-001', { gross: sc.gross, tare: sc.tare, scale: sc.scale, auto: true, disNote: 'Lebih ringan dari estimasi' });
  ok(w.ok, 'weigh: ' + JSON.stringify(w.msg || w.code)); const rec = CFA.record(r.ord);
  ok(rec.act && rec.act.src === 'weigh', 'actual from scale'); eq(rec.act.kg, PR.rcv('RCV-T-001').weigh.net, 'actual kg = scale net'); eq(rec.act.net, Math.round(rec.act.kg * 30000)); ok(rec.act.net < 100000, 'below minimum'); eq(rec.review.st, 'required');
});

let fails = 0; T.forEach(x => { try { x.fn(); console.log('PASS ' + x.id + ' ' + x.n); } catch (e) { fails++; console.log('FAIL ' + x.id + ' ' + x.n + '\n     ' + e.message); } });
console.log('\n' + (T.length - fails) + '/' + T.length + ' passed');
process.exit(fails ? 1 : 0);
