#!/usr/bin/env node
/* JF-FIX-CUST-004 · JF-NP-CUST-002 Customer Registration & Activation (CRA-01..28, CRA-AC-01..50, TEST-01..10).
   Scope authorized by Aji 2026-12-12 ("Lanjut tanpa Staff otomatis"): Direct self-registration, Member activation,
   Partner Organization with multiple personal PICs. Staff automatic activation is ON HOLD (no HG Core source).
   Engines are installed in the same order as app/index.html. Demo data in memory only (no network).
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
const CLP = require(R + 'jfos-clp.js'); CLP.install(C, X, P, CM, LG, PR, DL, F);
const POS = require(R + 'jfos-pos.js'); POS.install(C, X);
const CPR = require(R + 'jfos-cpr.js'); CPR.install(C, X, CM, LG, CLP, POS);
const CRA = require(R + 'jfos-cra.js'); CRA.install(C, X, CM, CLP, POS);
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function fresh() { PT._reset(); X._resetStore(); CM._reset(); LG._reset && LG._reset(); CLP._reset(); POS._reset(); CRA._reset(); }
function login(u, pw) { const r = X.login(u, pw || X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
let K = 0; const key = () => 'k' + (++K);
const FORM = { n: 'Komang Sari', wa: '0813 5555 0101', email: 'komang.sari@example.com', p1: 'rahasia123', p2: 'rahasia123', consent: true };
function register(over) {
  const r = CRA.register(Object.assign({}, FORM, over || {})); if (!r.ok) throw new Error('register: ' + r.code + ' ' + JSON.stringify(r.errors || r.msg));
  const code = CRA.demoInbox().filter(x => x.reg === r.reg.id)[0].code;
  const v = CRA.verify(r.reg.id, code); if (!v.ok) throw new Error('verify: ' + v.code); return v;
}
function linesOf() { return { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 2 }] }, garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-10', qty: 1 }] }, kiloan: { on: true, svc: 'SKS-01|reg', kg: 3, soil: [{ item: 'HLC-04', qty: 4 }] } }; }
function pickup(ctx, prop, menus, loc, win) {
  return CLP.requestPickup(ctx, { prop: prop, menus: menus || linesOf(), date: CLP.today(), win: win || ['19:00', '20:00'], pic: ctx.fullName || 'PIC', phone: '+62 813 5555 0101', notes: '', instr: '', loc: loc || { kind: 'custom', name: 'Rumah', addr: 'Jl. Sukma No. 7, Ubud', maps: '' } }, { key: key() });
}

/* ---------- Direct ---------- */
add('TEST-01', 'CRA-AC-01/02/03/06/07: public registration → Direct, 0 %, one account + one Customer Master + one Cashier customer, Customer Portal only', () => {
  fresh(); const v = register();
  const u = X.user(v.uid); ok(u && u.client === v.cl && !u.emp, 'client account without employee link');
  const cl = CM.client(v.cl); eq(cl.pos, v.cus, 'Customer Master → Cashier link'); eq(cl.type, 'personal');
  const pc = POS.customer(v.cus); eq(pc.type, 'umum'); eq(POS.categoryOf(pc).k, 'direct'); eq(POS.categoryOf(pc).pct, 0); eq(pc.wa, '081355550101', 'WhatsApp normalized');
  eq(POS.priceFor(pc, 'HLC-01', 'reg').price, POS.item('HLC-01').rates.reg, 'standard price');
  const c = login('0813-5555-0101', 'rahasia123'); eq(c.uid, v.uid, 'login with WhatsApp'); eq(c.portal, 'customer'); eq(PT.allowed(c.uid), ['customer'], 'Customer Portal only'); X.logout('user');
  eq(login('komang.sari@example.com', 'rahasia123').uid, v.uid, 'login with email'); eq(CPR.profile(X.validate().ctx).catLabel[0], 'Direct');
  eq(X.login(FORM.wa, X.DEMO_PASSWORD).ok, false, 'no shared demo password');
  eq(POS.categoryLog(v.cus)[0].src, 'registration', 'category log source'); eq(POS.categoryLog(v.cus)[0].to, 'direct');
});
add('CRA-AC-04', 'CRA-AC-04/14 TEST-03: the registration form cannot choose a category, discount, type or portal', () => {
  fresh(); const v = register({ cat: 'member20', type: 'member', tier: 'platinum', disc: 50, pcat: 'partner30', role: 'owner', emp: 'EMP-061', portal: 'management' });
  const pc = POS.customer(v.cus); eq(POS.categoryOf(pc).k, 'direct'); ok(!pc.tier && !pc.disc && !pc.emp, 'no extra fields stored');
  const c = login(FORM.wa, 'rahasia123'); eq(c.roleKey, 'client'); ok(!c.perms.some(p => /^(pos|prod|sys|fin|att|hr|com|lg\.dispatch)\./.test(p) && p !== 'com.portal'), 'no internal permissions: ' + c.perms.join(','));
  eq(POS.setMember(c, v.cus, { tier: 'platinum', months: 12, reason: 'self' }, key()).code, 'perm', 'customer cannot activate membership (TEST-03)');
  eq(POS.setPartnerCategory(c, 'MTR-002', 'partner30', 'x').code, 'perm', 'customer cannot set a partner category');
});
add('CRA-AC-05', 'CRA-AC-05: duplicates refused across accounts, Cashier customers and contacts; never linked by name', () => {
  fresh(); register();
  eq(CRA.register(Object.assign({}, FORM, { email: 'other@example.com' })).code, 'dup', 'same WhatsApp');
  eq(CRA.register(Object.assign({}, FORM, { wa: '081355550199' })).code, 'dup', 'same email');
  eq(CRA.register(Object.assign({}, FORM, { wa: '081238001210', email: '' })).code, 'dup', 'WhatsApp of an existing Cashier member (Dewi Lestari)');
  eq(CRA.register(Object.assign({}, FORM, { wa: '+62 812 3800 1201', email: '' })).code, 'dup', 'WhatsApp of a Customer Master contact (+62 format)');
  eq(CRA.register(Object.assign({}, FORM, { wa: '081355550177', email: 'dewi.lestari@gmail.com' })).code, 'dup', 'email of an existing account');
  const same = CRA.register(Object.assign({}, FORM, { n: 'Kadek Wulandari', wa: '081355550188', email: '' })); ok(same.ok, 'same NAME is not a duplicate');
  const code = CRA.demoInbox().filter(x => x.reg === same.reg.id)[0].code, v2 = CRA.verify(same.reg.id, code);
  ok(v2.ok && v2.cl !== 'CL-13' && v2.cus !== 'CUS-001', 'never linked by name to the existing Kadek Wulandari');
});
add('CRA-REG', 'CRA-D02/D12: field checks, consent recorded, wrong / expired code, max tries', () => {
  fresh();
  const e = CRA.register({ n: 'A', wa: '12', email: 'x@', p1: 'short', p2: 'short', consent: false }); eq(e.code, 'invalid');
  ok(e.errors.n && e.errors.wa && e.errors.email && e.errors.p1 && e.errors.consent, 'every field reported');
  eq(CRA.register(Object.assign({}, FORM, { p2: 'beda12345' })).errors.p2[0], X.MSG.pw_match[0], 'password confirmation');
  ok(CRA.register(Object.assign({}, FORM, { email: '' })).ok, 'email optional');
  fresh(); let t = Date.now(); CRA._clock(() => t);
  const r = CRA.register(FORM); const reg = CRA.state().regs[0]; eq(reg.consent.v, CRA.POLICY.consent, 'consent version kept'); ok(reg.consent.at, 'consent time kept');
  eq(CRA.verify(r.reg.id, '000000' === reg.code ? '111111' : '000000').code, 'code', 'wrong code');
  t += CRA.POLICY.codeTtl + 1; eq(CRA.verify(r.reg.id, reg.code).code, 'expired', 'expired code');
  ok(CRA.resend(r.reg.id).ok, 'new code'); for (let i = 0; i < CRA.POLICY.maxTries - 1; i++) CRA.verify(r.reg.id, 'zzzzzz');
  eq(CRA.verify(r.reg.id, 'zzzzzz').code, 'tries', 'locked after max tries'); ok(!CRA.state().regs[0].pw, 'password not kept after failure');
  CRA._clock(); eq(X.USERS.some(u => u.u === '081355550101'), false, 'no account created');
});
add('CRA-AC-08', 'CRA-AC-08: a self-registered customer is refused every internal portal by the engine', () => {
  fresh(); register(); const c = login(FORM.wa, 'rahasia123');
  ['production', 'cashier', 'management'].forEach(k => { eq(PT.switchPortal(k).ok, false, k); });
  eq(X.resolve(c.uid, { portal: 'cashier' }).ok, false, 'resolve with internal portal refused');
  eq(X.canScreen(c, 'POS-HOM-001'), false, 'cashier screen refused'); eq(X.canScreen(c, 'PRD-DSH-001'), false, 'production screen refused');
});

/* ---------- Member ---------- */
add('TEST-02', 'CRA-AC-09/11/13/16 TEST-02: Admin activates Member 15 %; same Customer ID, same account, audited prev/new/actor/time/source', () => {
  fresh(); const v = register(), kasir = login('kasir');
  // NP-JFRESH-CASHIER-FIX-001 FIX-02 (Aji, GATE A): an ordinary cashier cannot activate; the Admin (Owner) can.
  eq(POS.setMember(kasir, v.cus, { tier: 'gold', months: 12, reason: 'Pelanggan rutin' }, key()).code, 'perm', 'cashier cannot activate (FIX-02)');
  eq(POS.customer(v.cus).type, 'umum', 'denied: no mutation'); X.logout('user');
  const adm = login('aji');
  eq(POS.setMember(adm, v.cus, { tier: 'gold', months: 12 }, key()).code, 'reason', 'reason required');
  const r = POS.setMember(adm, v.cus, { tier: 'gold', months: 12, reason: 'Pelanggan rutin' }, key()); ok(r.ok, 'activated');
  const pc = POS.customer(v.cus); eq(pc.id, v.cus, 'same Customer ID'); eq(POS.categoryOf(pc).k, 'member15'); eq(POS.categoryOf(pc).n[0], 'Member 15%');
  eq(POS.priceFor(pc, 'HLC-01', 'reg').price, POS.item('HLC-01').rates.reg * 0.85, '15 % off');
  const lg = POS.categoryLog(v.cus)[0]; eq([lg.from, lg.to, lg.src, lg.by, lg.reason], ['direct', 'member15', 'manual', adm.employee.id, 'Pelanggan rutin']); ok(lg.at, 'time');
  eq(POS.audit(v.cus)[0].ev, 'CUST.CATEGORY_CHANGE'); X.logout('user');
  const c = login(FORM.wa, 'rahasia123'); eq(c.uid, v.uid, 'same User ID'); eq(CPR.profile(c).catLabel[0], 'Member 15%', 'Customer Portal shows the new category');
  eq(CRA.state().regs.length, 1, 'no new account');
});
add('CRA-AC-10/12', 'CRA-AC-10/12: Member 10 % and 20 % discounts; Member labels never Silver/Gold/Platinum', () => {
  fresh(); const k = login('aji');
  ok(POS.setMember(k, 'CUS-002', { tier: 'silver', months: 1, reason: 'uji' }, key()).ok); ok(POS.setMember(k, 'CUS-003', { tier: 'platinum', months: 1, reason: 'uji' }, key()).ok);
  eq(POS.priceFor(POS.customer('CUS-002'), 'HLC-01', 'reg').pct, 10); eq(POS.priceFor(POS.customer('CUS-003'), 'HLC-01', 'reg').pct, 20);
  POS.CATEGORY_ORDER.forEach(x => ok(!/Silver|Gold|Platinum|Umum/.test(POS.CATEGORIES[x].n.join(' ')), x));
  eq(POS.CATEGORY_ORDER.length, 9, 'nine categories'); eq(Object.keys(POS.CUST_TYPES).length, 4, 'four types');
});
add('TEST-09', 'CRA-AC-15/46 TEST-09: a category change never re-prices recorded orders', () => {
  fresh(); const k = login('aji'); const before = POS.state().orders.filter(o => o.cus === 'CUS-001').map(o => o.id + ':' + o.total).join(',');
  ok(before, 'seed orders'); ok(POS.setMember(k, 'CUS-001', { tier: 'platinum', months: 3, reason: 'uji' }, key()).ok);
  eq(POS.state().orders.filter(o => o.cus === 'CUS-001').map(o => o.id + ':' + o.total).join(','), before, 'history unchanged');
  const aji = login('aji'); const old = POS.state().orders.filter(o => o.cus === 'MTR-002').map(o => o.total).join(',');
  ok(POS.setPartnerCategory(aji, 'MTR-002', 'partner30', 'Kontrak baru').ok); eq(POS.state().orders.filter(o => o.cus === 'MTR-002').map(o => o.total).join(','), old, 'partner history unchanged');
});

/* ---------- Partner ---------- */
add('CRA-AC-17/18', 'CRA-AC-17/18: Admin sets Partner 20/25/30 % / Khusus from the Customer Type Master; reason required; cashier refused', () => {
  fresh(); const aji = login('aji'), kasir = login('kasir');
  eq(POS.categoryOf(POS.customer('MTR-001')).k, 'partner_khusus', 'Villa Sari = Partner Khusus'); eq(POS.categoryOf(POS.customer('MTR-002')).k, 'partner20', 'M-1 migration');
  eq(POS.categoryLog('MTR-002')[0].src, 'migration', 'migration logged as migration, not as a person');
  eq(POS.setPartnerCategory(kasir, 'MTR-002', 'partner25', 'x').code, 'perm', 'cashier refused');
  eq(POS.setPartnerCategory(aji, 'MTR-002', 'member20', 'x').code, 'pcat', 'not a partner category');
  eq(POS.setPartnerCategory(aji, 'MTR-002', 'partner25', '').code, 'reason');
  ok(POS.setPartnerCategory(aji, 'MTR-002', 'partner25', 'Volume naik').ok); eq(POS.priceFor(POS.customer('MTR-002'), 'HLC-01', 'reg').price, POS.item('HLC-01').rates.reg * 0.75);
  ok(POS.setPartnerCategory(aji, 'MTR-002', 'partner_khusus', 'Harga khusus').ok); const c = POS.customer('MTR-002'); ok(POS.isKhusus(c)); eq(POS.priceFor(c, 'HLC-02', 'reg').pct, 0, 'Khusus = special price, no discount');
  const nw = POS.saveCustomer(aji, { type: 'mitra', n: 'Villa Baru', wa: '081355550300', pic: 'Pak Made', comm: 0, terminK: 'days', terminV: 14 }, key()); eq(nw.code, 'invalid'); ok(nw.errors.pcat, 'new partner needs a category');
  const ok2 = POS.saveCustomer(aji, { type: 'mitra', n: 'Villa Baru', wa: '081355550300', pic: 'Pak Made', comm: 0, terminK: 'days', terminV: 14, pcat: 'partner30', disc: 45 }, key()); ok(ok2.ok);
  eq(ok2.customer.disc, 30, 'discount follows the category, not the typed number');
});
add('TEST-04', 'CRA-AC-19/20/21/28 TEST-04: one Partner Organization, three personal PIC accounts, no duplicate organization', () => {
  fresh(); const aji = login('aji');
  eq(CRA.linkPartnerOrg(login('kasir'), 'MTR-002', { create: true }, 'x').code, 'perm', 'cashier cannot create organizations');
  const n0 = CM.state().clients.length, o = CRA.linkPartnerOrg(aji, 'MTR-002', { create: true, type: 'resort' }, 'Partner baru'); ok(o.ok, 'org created'); eq(CM.state().clients.length, n0 + 1);
  eq(CRA.linkPartnerOrg(aji, 'MTR-002', { create: true }, 'lagi').code, 'already', 'one organization per partner');
  eq(CRA.linkPartnerOrg(aji, 'MTR-001', { cl: o.org.id }, 'x').code, 'already', 'MTR-001 is already linked to CL-16');
  const org = o.org.id, prop = CM.propsOf(org)[0].id, uids = [];
  [['Wayan A', 'wayan.a@yoga.id', 'gm'], ['Made B', 'made.b@yoga.id', 'fo'], ['Nyoman C', 'nyoman.c@yoga.id', 'finance']].forEach(p => {
    const r = CLP.addClientUser(aji, { cl: org, name: p[0], email: p[1], role: p[2], scope: 'all' }); ok(r.ok, 'PIC ' + p[0] + ' ' + r.code); uids.push(r.user.uid);
  });
  eq(new Set(uids).size, 3, 'three User IDs'); eq(CM.state().clients.length, n0 + 1, 'still one organization');
  eq(CLP.acceptInvite(uids[0]).code, 'pw', 'personal password required to accept');
  eq(CLP.acceptInvite(uids[0], { p1: X.DEMO_PASSWORD, p2: X.DEMO_PASSWORD }).code, 'pw', 'shared demo password refused (CRA §12)');
  uids.forEach((u, i) => { eq(CLP.userRec(u).cl, org, 'same organization'); ok(CLP.acceptInvite(u, { p1: 'pic-pass-' + i, p2: 'pic-pass-' + i }).ok, 'accept'); });
  eq(new Set(uids.map(u => X.account(u).pw)).size, 3, 'three personal passwords');
  eq(CLP.addClientUser(aji, { cl: org, name: 'Tanpa Role', email: 'x@yoga.id', scope: 'all' }).code, 'invalid', 'role must be chosen (no default)');
  eq(CLP.addClientUser(aji, { cl: 'CL-07', name: 'Bukan partner', email: 'y@jaens.id', role: 'fo', scope: 'all' }).code, 'noperm', 'admin path only for partner organizations');
  const a = login(X.user(uids[0]).u, 'pic-pass-0'), b = login(X.user(uids[1]).u, 'pic-pass-1');
  const r1 = pickup(a, prop), r2 = pickup(b, prop, null, null, ['18:00', '19:00']); ok(r1.ok && r2.ok, 'both PICs create requests ' + r1.code + ' ' + r2.code + JSON.stringify(r2.errors || r2.msg || ''));
  eq([r1.request.by, r2.request.by], [uids[0], uids[1]], 'separate activity: creator = signed-in PIC (TEST-04, CRA-AC-22)');
  eq([r1.request.cl, r2.request.cl], [org, org], 'same organization reference');
  eq(r1.order.est.cat9, 'partner20', 'category snapshot on the request (CRA §14)');
});
add('TEST-05', 'CRA-AC-24/25 TEST-05: a PIC is refused other organizations and properties outside its scope', () => {
  fresh(); const aji = login('aji');
  const o = CRA.linkPartnerOrg(aji, 'MTR-002', { create: true }, 'x').org; const r = CLP.addClientUser(aji, { cl: o.id, name: 'Ketut', email: 'ketut@yoga.id', role: 'fo', scope: 'all' }); CLP.acceptInvite(r.user.uid, { p1: 'ketut-pass1', p2: 'ketut-pass1' });
  const c = login(X.user(r.user.uid).u, 'ketut-pass1');
  eq(CLP.job(c, 'ORD-2610-101'), null, 'other organization order refused');
  eq(pickup(c, 'PR-16A').ok, false, 'property of another organization refused');
  eq(pickup(c, 'PR-07A').ok, false, 'Jaens property refused');
  eq(CLP.clientUsers(c).list.length, 0, 'front office cannot list users (no user management)');
  eq(CLP.invoices(c, {}).length || 0, 0, 'front office sees no invoices without billing permission');
});
add('CRA-AC-26/27', 'CRA-AC-26/27: deactivating one PIC keeps the organization, the other PICs and the history', () => {
  fresh(); const aji = login('aji'); const o = CRA.linkPartnerOrg(aji, 'MTR-002', { create: true }, 'x').org;
  const p1 = CLP.addClientUser(aji, { cl: o.id, name: 'Satu', email: 'satu@yoga.id', role: 'gm', scope: 'all' }).user.uid, p2 = CLP.addClientUser(aji, { cl: o.id, name: 'Dua', email: 'dua@yoga.id', role: 'fo', scope: 'all' }).user.uid;
  CLP.acceptInvite(p1, { p1: 'satu-pass1', p2: 'satu-pass1' }); CLP.acceptInvite(p2, { p1: 'dua-pass12', p2: 'dua-pass12' }); const prop = CM.propsOf(o.id)[0].id; const q = pickup(login(X.user(p1).u, 'satu-pass1'), prop); ok(q.ok, 'pickup ' + q.code);
  X.logout('user'); const a2 = login('aji');
  eq(CLP.deactivate(a2, p1, '').code, 'reason', 'reason required'); ok(CLP.deactivate(a2, p1, 'Resign').ok, 'deactivated');
  eq(X.login(X.user(p1).u, 'satu-pass1').code, 'inactive', 'deactivated PIC cannot sign in');
  ok(CM.client(o.id) && CM.client(o.id).status === 'active', 'organization kept'); eq(CLP.userRec(p2).st, 'active', 'other PIC unaffected');
  ok(CLP.state().reqs.some(r => r.id === q.request.id), 'request history kept'); ok(X.user(p1), 'User ID kept');
  ok(POS.state().orders.some(x => x.cus === 'MTR-002'), 'partner transaction history kept');
});

/* ---------- Staff (ON HOLD) ---------- */
add('TEST-08', 'CRA-AC-31 TEST-08 (Staff on hold): no path gives Staff pricing to an unverified self-declared user', () => {
  fresh(); const v = register({ n: 'Putu Mengaku Staf', wa: '081355550400', email: '', emp: 'EMP-061', staff: true });
  const pc = POS.customer(v.cus); eq(pc.type, 'umum'); eq(POS.priceFor(pc, 'KIL-STF', 'reg').code, 'staff_only', 'Staff service refused');
  eq(CRA.activateStaff, undefined, 'no automatic Staff activation in this release');
  eq(PT.classOf(v.uid), 'customer', 'no internal portal');
});
add('CRA-AC-34/35', 'CRA-AC-34/35/37: Staff category does not grant internal access; internal staff keep the Portal Switcher; employee records untouched', () => {
  fresh(); eq(PT.classOf(X.USERS.filter(u => u.u === 'putu.staf')[0].id), 'customer', 'Staff category customer = customer portal only');
  const m = login('made'); eq(PT.allowed(m.uid).length, 4, 'internal staff keep 4 portals'); eq(X.employee('EMP-061').status, 'active', 'employee record untouched');
});

/* ---------- Integration ---------- */
add('TEST-10', 'CRA-AC-39..45 TEST-10: a registered customer makes one Pickup Request with three menus; identity, category, estimate and lines consistent', () => {
  fresh(); const v = register(); const c = login(FORM.wa, 'rahasia123'), prop = CM.propsOf(v.cl)[0].id;
  const r = pickup(c, prop); ok(r.ok, 'request ' + (r.code || '') + JSON.stringify(r.errors || ''));
  eq(r.request.by, v.uid, 'created by the signed-in account'); eq(r.request.cl, v.cl); eq(r.order.est.cat9, 'direct'); eq(r.order.est.pos, v.cus, 'shared Customer Master → Cashier');
  eq(r.order.menus.length, 3, 'three menus'); ok(r.order.est.total > 0, 'estimate'); eq(r.order.loc.kind, 'custom', 'custom pickup location kept');
  const q = POS.quote(v.cus, [{ item: 'HLC-01', qty: 2, speed: 'reg' }]); eq(q.lines[0].price, POS.item('HLC-01').rates.reg, 'Cashier and Customer Portal same price (CRA-AC-40)');
});
add('CRA-AC-47', 'CRA-AC-47: existing RBAC unchanged (no new permission, no role gained a permission)', () => {
  const all = Object.keys(C.PERMS); ok(!all.some(p => /^cra\./.test(p)), 'no new cra.* permission');
  eq(POS.ROLE_PERMS.kasir.indexOf('pos.price.edit'), -1, 'cashier still cannot edit partner terms');
});

let fail = 0;
for (const t of T) { try { t.fn(); console.log('PASS ' + t.id + ' ' + t.n); } catch (e) { fail++; console.log('FAIL ' + t.id + ' ' + t.n + '\n      ' + e.message); } }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
