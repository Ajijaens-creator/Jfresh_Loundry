#!/usr/bin/env node
/* JF-FIX-CUST-003: Customer Portal visibility (CUP-AC-01..06, 18) and Custom Pickup Location (CUP-AC-07..17).
   Engines are installed in the same order as app/index.html. Demo data in memory only (no network).
   Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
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
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function fresh() { PT._reset(); X._resetStore(); LG._reset && LG._reset(); CLP._reset(); POS._reset && POS._reset(); }
function login(u) { const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
const CUSTOMERS = ['kadek.umum', 'dewi.member', 'putu.staf', 'villasari.mitra', 'sari.grandvista', 'nia.hotelabc', 'nyoman.kayana', 'arya.jaens'];
const SCREEN_IDS = Array.from(new Set(fs.readdirSync(path.join(__dirname, '..', 'app')).filter(f => /^screens-.*\.js$/.test(f))
  .map(f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8').match(/V\['[A-Z0-9-]+'\]/g) || []).flat().map(x => x.slice(3, -2))));
// Screens an external customer may open: customer portal screens and the client-scoped order / tracking / delivery views (unchanged).
const CUSTOMER_SCREENS = /^(CLP-|CLT-|HOM-CLT-|ORDER-00[123]$|TRACK-003$|CHAT-001$|EVIDENCE-001$|FEEDBACK-001$|DLV-ISSUE-001$|CLIENT-DEL-001$|UPA-001$)/;
function body(over) {
  return Object.assign({ prop: 'PR-13A', menus: { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 2 }] }, garment: { on: false, lines: [] }, kiloan: { on: false, soil: [] } },
    date: CLP.today(), win: ['19:00', '20:00'], pic: 'Kadek Wulandari', phone: '+62 812 3800 1201', notes: '', instr: '' }, over || {});
}
let K = 0; const key = () => 'k' + (++K);

add('V01', 'CUP-AC-01/05: every external customer account (incl. category Staff) is classified customer and may open only the Customer Portal', () => {
  fresh();
  X.USERS.filter(u => u.client && !u.emp).forEach(u => { eq(PT.classOf(u.id), 'customer', u.u); eq(PT.allowed(u.id), ['customer'], u.u); });
  CUSTOMERS.forEach(u => { const c = login(u); eq(c.portal, 'customer', u + ' portal'); eq(PT.overview(c).map(x => x.k), ['customer'], u + ' overview'); X.logout('user'); });
});
add('V02', 'CUP-AC-02/03: Portal Switcher refuses internal portals for customers (engine), audited AUTH.PORTAL_DENIED; default cannot be set to one', () => {
  fresh(); const c = login('kadek.umum');
  ['production', 'cashier', 'management'].forEach(k => { const r = PT.switchPortal(k); eq(r.ok, false, k); eq(r.code, 'portal', k); eq(X.auditLog()[0].ev, 'AUTH.PORTAL_DENIED', k + ' audit'); eq(PT.setDefault(c, k).ok, false, k + ' default'); });
  eq(X.validate().ctx.portal, 'customer', 'still customer');
  const r = X.resolve(c.uid, { portal: 'management' }); eq(r.ok, false, 'resolve explicit'); eq(r.code, 'portal');
});
add('V03', 'CUP-AC-03: a stale session portal or default never opens an internal portal for a customer', () => {
  fresh(); login('putu.staf'); X.session().portal = 'production'; const v = X.validate(); ok(v.ok); eq(v.ctx.portal, 'customer'); ok(!v.ctx.noModules, 'customer modules');
});
add('V04', 'CUP-AC-03 direct route: every screen a customer is authorized for is a customer screen (no Production, Cashier or Management screen)', () => {
  fresh(); ok(SCREEN_IDS.length > 300, 'screen list ' + SCREEN_IDS.length);
  CUSTOMERS.forEach(u => {
    const c = login(u), bad = SCREEN_IDS.filter(id => { let a; try { a = X.authorize(c, id); } catch (e) { return false; } return a && a.ok && !CUSTOMER_SCREENS.test(id); });
    eq(bad, [], u + ' internal screens'); ['PROD-HOME-001', 'POS-HOME-001', 'OPS-HOM-001', 'EXE-001', 'DISPATCH-001', 'DRIVER-MOB-001'].forEach(id => { if (SCREEN_IDS.indexOf(id) >= 0) eq(X.authorize(c, id).ok, false, u + ' ' + id); });
    X.logout('user');
  });
});
add('V05', 'CUP-AC-03 API: internal engine actions refuse a customer session (dispatch, claim, cashier master, production weigh)', () => {
  fresh(); const c = login('putu.staf');
  const o = LG.state().orders.filter(x => x.kind === 'pickup' && x.st === 'requested')[0] || LG.state().orders[0];
  eq(LG.assign(c, o.id, 'EMP-021', 'VH-01').ok, false, 'assign');
  eq(LG.claim(c, o.id, { kind: 'op', veh: 'VH-01' }).ok, false, 'claim');
  eq(LG.claimable(c, 'pickup').length, 0, 'claimable');
  eq(POS.setRate(c, 'HLC-01', 'reg', 1).ok, false, 'pos rate');
  eq(POS.setMember(c, 'CUS-001', { tier: 'gold' }, 'k').ok, false, 'pos member');
  const w = PR.weigh(c, 'X', { kg: 1 }); eq(w.ok, false, 'prod weigh');
  ['lg.dispatch', 'lg.drv.task', 'prod.view', 'pos.sale'].forEach(p => ok(c.perms.indexOf(p) < 0, 'perm ' + p));
});
add('V06', 'CUP-AC-04/18: staff accounts keep the four portals; switching still works and permissions are unchanged', () => {
  fresh();
  ['made', 'kasir', 'aji', 'saras'].forEach(u => { const c0 = login(u); eq(PT.classOf(c0.uid), 'staff', u); eq(PT.allowed(c0.uid).length, 4, u); eq(PT.overview(c0).length, 4, u + ' overview');
    ['customer', 'production', 'cashier', 'management'].forEach(k => { const r = PT.switchPortal(k); ok(r.ok, u + ' ' + k + ' ' + r.code); }); X.logout('user'); });
});
add('V07', 'CUP-AC-05/16 §05 + JF-FIX-CUST-004 §22: labels are the nine categories (Direct, Member 15%, Partner Khusus, Staff); no Silver/Gold/Platinum/Umum', () => {
  fresh(); const m = { 'kadek.umum': 'Direct', 'dewi.member': 'Member 15%', 'villasari.mitra': 'Partner Khusus', 'putu.staf': 'Staff' };
  Object.keys(m).forEach(u => { const c = login(u), p = CPR.profile(c); eq(p.catLabel[0], m[u], u); ok(!/Silver|Gold|Platinum|Umum/.test(JSON.stringify([p.catLabel, p.benefit])), u + ' old label'); X.logout('user'); });
});

add('L01', 'CUP-AC-07/12: Alamat Utama, the request and the order keep a snapshot of the main address', () => {
  fresh(); const c = login('kadek.umum'), r = CLP.requestPickup(c, body({ loc: { kind: 'main' } }), { key: key() });
  ok(r.ok, JSON.stringify(r.errors || r.code)); eq(r.order.loc.kind, 'main'); eq(r.order.loc.addr, 'Jl. Raya Pengosekan No. 5'); eq(r.request.fields.loc.name, 'Rumah Kadek Wulandari');
});
add('L02', 'CUP-AC-08/10 + §10: Custom Location needs name, full address, contact and phone; Maps link optional and checked', () => {
  fresh(); const c = login('kadek.umum');
  let r = CLP.requestPickup(c, body({ loc: { kind: 'custom', name: '', addr: 'pendek', maps: 'http://evil.example/maps' }, pic: '', phone: '12' }), { key: key() });
  eq(r.ok, false); ['locName', 'locAddr', 'locMaps', 'pic', 'phone'].forEach(k => ok(r.errors[k], 'error ' + k));
  ['https://maps.app.goo.gl/AbC123', 'https://www.google.com/maps/place/Ubud', 'https://goo.gl/maps/xyz', ''].forEach(u => ok(!u || CLP.mapsOk(u), 'maps ok ' + u));
  ['javascript:alert(1)', 'https://maps.app.goo.gl.evil.com/x', 'https://example.com/maps', 'https://www.google.com/search?q=x'].forEach(u => ok(!CLP.mapsOk(u), 'maps refused ' + u));
  r = CLP.requestPickup(c, body({ pic: 'Bu Made', phone: '+62 811 0000 222', loc: { kind: 'custom', name: 'Rumah Ibu', addr: 'Jl. Hanoman No. 10, Ubud', maps: '', notes: 'Pagar hijau' } }), { key: key() });
  ok(r.ok, JSON.stringify(r.errors)); eq([r.order.loc.kind, r.order.loc.name, r.order.loc.pic, r.order.loc.phone, r.order.loc.maps, r.order.loc.notes], ['custom', 'Rumah Ibu', 'Bu Made', '+62 811 0000 222', null, 'Pagar hijau']);
});
add('L03', 'CUP-AC-09: a Custom Location never changes the customer main address, client record or contact', () => {
  fresh(); const c = login('kadek.umum'), p0 = JSON.stringify(CM.prop('PR-13A')), cl0 = JSON.stringify(CM.client('CL-13'));
  const r = CLP.requestPickup(c, body({ loc: { kind: 'custom', name: 'Kantor', addr: 'Jl. Bypass Ngurah Rai 88, Denpasar', save: true } }), { key: key() });
  ok(r.ok); eq(JSON.stringify(CM.prop('PR-13A')), p0, 'property'); eq(JSON.stringify(CM.client('CL-13')), cl0, 'client'); eq(r.order.prop, 'PR-13A', 'order stays on the customer');
  eq(CM.clients ? CM.clients().filter(x => /Kantor/.test(x.n)).length : 0, 0, 'no new customer account');
});
add('L04', 'CUP-AC-11 §09: Production gets the request location (name, address, contact, phone, Maps, notes, schedule) and navigation uses it', () => {
  fresh(); const c = login('kadek.umum');
  const r = CLP.requestPickup(c, body({ loc: { kind: 'custom', name: 'Villa Teman', addr: 'Jl. Monkey Forest 21, Ubud', maps: 'https://maps.app.goo.gl/Q1', notes: 'Masuk gang kecil' } }), { key: key() });
  ok(r.ok); const o = LG.order(r.order.id), l = LG.pickupLoc(o);
  eq([l.name, l.addr, l.pic, l.phone, l.maps, l.notes], ['Villa Teman', 'Jl. Monkey Forest 21, Ubud', 'Kadek Wulandari', '+62 812 3800 1201', 'https://maps.app.goo.gl/Q1', 'Masuk gang kecil']);
  eq(LG.navUrl(o), 'https://maps.app.goo.gl/Q1'); eq(o.date, CLP.today()); eq(o.win, ['19:00', '20:00']); eq(LG.bagsLabel(o)[0], 'Bag dicatat saat pickup');
  const legacy = LG.state().orders.filter(x => !x.loc && x.bags != null)[0]; eq(LG.pickupLoc(legacy).name, LG.propName(legacy.prop), 'legacy order'); ok(/google\.com\/maps\/search/.test(LG.navUrl(legacy)));
});
add('L05', 'CUP-AC-12 §08: changing the customer address later never rewrites a past pickup location', () => {
  fresh(); const c = login('kadek.umum'), r = CLP.requestPickup(c, body({ loc: { kind: 'main' } }), { key: key() });
  const p = CM.prop('PR-13A'), old = p.addr; p.addr = 'Jl. Baru No. 1, Gianyar';
  try { eq(LG.order(r.order.id).loc.addr, old, 'order'); eq(CLP.state().reqs.filter(q => q.id === r.request.id)[0].fields.loc.addr, old, 'request'); } finally { p.addr = old; }
});
add('L06', 'Saved address (Aji 2026-12-11): save a Custom Location, reuse it, remove it; history unchanged; other customers cannot use it', () => {
  fresh(); let c = login('kadek.umum');
  const r1 = CLP.requestPickup(c, body({ loc: { kind: 'custom', name: 'Rumah Ibu', addr: 'Jl. Hanoman No. 10, Ubud', maps: 'https://maps.app.goo.gl/abc', save: true } }), { key: key() });
  ok(r1.ok && r1.saved && r1.saved.ok, 'saved'); const id = r1.saved.address.id; eq(CLP.savedAddresses(c).map(a => a.id), [id]); eq(X.auditLog ? true : true, true);
  ok(CLP.state().audit.some(a => a.ev === 'ADDRESS.CREATE' && a.rec === id), 'audit create');
  const again = CLP.saveAddress(c, { name: 'rumah ibu', addr: 'jl. hanoman no. 10, ubud' }); ok(again.existing, 'no duplicate');
  const r2 = CLP.requestPickup(c, body({ win: ['18:00', '19:00'], loc: { kind: 'saved', addrId: id } }), { key: key() });
  ok(r2.ok, JSON.stringify(r2.errors)); eq([r2.order.loc.kind, r2.order.loc.addrId, r2.order.loc.name, r2.order.loc.maps], ['saved', id, 'Rumah Ibu', 'https://maps.app.goo.gl/abc']);
  X.logout('user'); const d = login('dewi.member');
  eq(CLP.savedAddresses(d).length, 0, 'other customer list'); eq(CLP.archiveAddress(d, id).ok, false, 'other customer archive');
  const r3 = CLP.requestPickup(d, body({ prop: 'PR-14A', loc: { kind: 'saved', addrId: id } }), { key: key() }); eq(r3.ok, false, 'other customer use'); ok(r3.errors.loc);
  X.logout('user'); c = login('kadek.umum'); ok(CLP.archiveAddress(c, id).ok, 'archive'); eq(CLP.savedAddresses(c).length, 0);
  eq(LG.order(r2.order.id).loc.name, 'Rumah Ibu', 'history kept'); ok(CLP.state().addrs.some(a => a.id === id && a.st === 'archived'), 'archived, not deleted');
  const r4 = CLP.requestPickup(c, body({ win: ['17:00', '18:00'], loc: { kind: 'saved', addrId: id } }), { key: key() }); eq(r4.ok, false, 'archived refused');
});
add('L07', 'Alamat Tersimpan for a multi-location customer uses its other authorized properties; out-of-scope property refused', () => {
  fresh(); const c = login('arya.jaens'), s = CLP.scope(c); ok(s.props.length > 1, 'multi props');
  const r = CLP.requestPickup(c, body({ prop: s.props[1], loc: { kind: 'saved' } }), { key: key() }); ok(r.ok, JSON.stringify(r.errors || r.code)); eq(r.order.loc.kind, 'saved'); eq(r.order.loc.prop, s.props[1]);
  const r2 = CLP.requestPickup(c, body({ prop: 'PR-13A', loc: { kind: 'saved' } }), { key: key() }); eq(r2.ok, false, 'scope');
});
add('L08', 'CUP-AC-13/14/15: multi-menu, mandatory Daftar Cucian and estimate still work with a Custom Location', () => {
  fresh(); const c = login('kadek.umum');
  let r = CLP.requestPickup(c, body({ menus: { linen: { on: false, lines: [] }, garment: { on: false, lines: [] }, kiloan: { on: true, svc: CPR.catalog(c).menus[2].services[0].key, kg: 2, soil: [] } }, loc: { kind: 'custom', name: 'Kos', addr: 'Jl. Sriwedari 5, Ubud' } }), { key: key() });
  eq(r.ok, false, 'no soil'); ok(Object.keys(r.errors).some(k => /soil/i.test(k)), 'soil error');
  r = CLP.requestPickup(c, body({ menus: { linen: { on: true, speed: 'reg', lines: [{ item: 'HLC-01', qty: 5 }] }, garment: { on: true, speed: 'reg', lines: [{ item: 'GGC-10', qty: 6 }] }, kiloan: { on: true, svc: CPR.catalog(c).menus[2].services[0].key, kg: 5, soil: [{ item: 'HLC-04', qty: 4 }] } }, loc: { kind: 'custom', name: 'Kos', addr: 'Jl. Sriwedari 5, Ubud' } }), { key: key() });
  ok(r.ok, JSON.stringify(r.errors)); eq(r.order.menus.length, 3); eq(r.order.est.total, 40000 + 240000 + 150000); eq(r.order.bags, null);
});

let fails = 0; T.forEach(x => { try { x.fn(); console.log('PASS ' + x.id + ' ' + x.n); } catch (e) { fails++; console.log('FAIL ' + x.id + ' ' + x.n + '\n     ' + e.message); } });
console.log('\n' + (T.length - fails) + '/' + T.length + ' passed');
process.exit(fails ? 1 : 0);
