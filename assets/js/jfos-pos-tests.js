/* ==========================================================================
   JFRESH OS — Portal Kasir (POS) automated test cases · NP-JF-POS-001 tahap 1.
   Each case resets the access store and the POS store, fixes the clock at
   2026-12-01 10:30 (local) and runs against the real JFPOS engine installed on
   top of the existing engines, the same way app/index.html loads it.
   Synthetic demo data only. Run in node:    node tools/test-pos.js
   ========================================================================== */
(function (root) {
  var T = [];
  function add(group, id, name, fn) { T.push({ group: group, id: id, n: name, fn: fn }); }
  function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
  function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
  function no(r, code, what) { ok(r && r.ok === false, (what || 'action') + ' should be refused, got ok=' + JSON.stringify(r && r.ok)); if (code) eq(r.code, code, (what || 'action') + ' code'); }
  function yes(r, what) { if (!r || r.ok !== true) throw new Error((what || 'action') + ' should pass: ' + (r ? (r.code + ' ' + JSON.stringify(r.msg) + (r.errors ? ' errors=' + JSON.stringify(r.errors) : '')) : 'no result')); return r; }
  var E = {}, K = 0;
  function key() { return 'tk-' + (++K); }
  function as(u) {
    var X = E.X, us = X.USERS.filter(function (x) { return x.u === u; })[0];
    if (!us) throw new Error('no user ' + u);
    var c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c;
  }
  function L1(code, qty, speed) { return { item: code, qty: qty, speed: speed || 'reg' }; }
  function order(P, ctx, cus, lines, pay) { return yes(P.createOrder(ctx, { cus: cus, lines: lines, pay: pay || { mode: 'nanti' } }, key()), 'create order for ' + cus).order; }
  function setSt(P, o, st) { o.st = st; } // production status is outside POS scope; tests move it directly.

  /* ---------- A. Role & access ---------- */
  add('A', 'POS-A01', ['Role kasir resolve, landing Beranda Kasir, outlet PL-01', 'Cashier role resolves, lands on Cashier Home, outlet PL-01'], function (P, C, X) {
    var k = as('kasir'); eq(k.roleKey, 'kasir', 'role'); ok(k.perms.indexOf('pos.order.create') >= 0, 'can create orders');
    eq(X.ROLES.kasir.landing, 'POS-HOM-001', 'landing'); eq(P.outletsOf(k).join(','), 'PL-01', 'outlets');
    ok(X.DEMO.some(function (d) { return d.u === 'kasir'; }), 'demo account listed');
  });
  add('A', 'POS-A02', ['Kasir tidak punya izin approve, ubah tarif, bayar komisi', 'Cashier has no approve, tariff-edit or commission-pay perms'], function (P) {
    var k = as('kasir');
    ['pos.cash.approve', 'pos.price.edit', 'pos.comm.pay'].forEach(function (p) { ok(k.perms.indexOf(p) < 0, 'kasir must not have ' + p); });
    no(P.setRate(k, 'SKS-01', 'reg', 31000), 'perm', 'kasir set rate');
    no(P.payCommission(k, 'MTR-001', { amt: 1000 }, key()), 'perm', 'kasir pay commission');
  });
  add('A', 'POS-A03', ['Kasir tidak bisa mengakses outlet lain (PL-02)', 'Cashier cannot reach the other outlet (PL-02)'], function (P) {
    var k = as('kasir');
    ok(P.orders(k, {}).every(function (o) { return o.outlet === 'PL-01'; }), 'list only PL-01');
    var g = P.orders(as('aji'), { outlet: 'PL-02' })[0]; ok(g, 'seed has a PL-02 order');
    no(P.pay(k, g.id, { amt: 1000, method: 'cash' }, key()), 'scope', 'pay PL-02 order');
    no(P.createOrder(k, { cus: 'CUS-004', outlet: 'PL-02', lines: [L1('SKS-01', 2)], pay: { mode: 'nanti' } }, key()), 'scope', 'create on PL-02');
  });
  add('A', 'POS-A04', ['Owner mendapat izin POS tambahan; role lama tidak berubah', 'Owner gets additive POS perms; other roles unchanged'], function (P, C, X, snap) {
    var o = as('aji'); ['pos.view', 'pos.cash.approve', 'pos.comm.pay', 'pos.price.edit'].forEach(function (p) { ok(o.perms.indexOf(p) >= 0, 'owner has ' + p); });
    Object.keys(snap).forEach(function (r) {
      var now = (C.ROLES[r].perms || []).slice(), before = snap[r];
      if (r === 'owner') { before.forEach(function (p) { ok(now.indexOf(p) >= 0, 'owner kept ' + p); }); return; }
      eq(now.length, before.length, 'perm count of role ' + r); before.forEach(function (p) { ok(now.indexOf(p) >= 0, r + ' kept ' + p); });
      ok(!now.some(function (p) { return p.indexOf('pos.') === 0; }), r + ' must not gain pos.* perms');
    });
    var d = as('ketut'); ok(d.perms.indexOf('pos.view') < 0, 'driver has no POS access');
  });

  /* ---------- B. Pricing ---------- */
  add('B', 'POS-B01', ['Diskon member Silver 10% · Gold 15% · Platinum 20%', 'Member discount Silver 10% · Gold 15% · Platinum 20%'], function (P) {
    var c = P.customer('CUS-010'), base = P.item('SKS-01').rates.reg;
    var pr = P.priceFor(c, 'SKS-01', 'reg'); eq(pr.rule, 'member', 'gold rule'); eq(pr.pct, 15, 'gold pct'); eq(pr.price, base * 0.85, 'gold price');
    var pl = P.priceFor(P.customer('CUS-012'), 'SKS-01', 'reg'); eq(pl.pct, 20, 'platinum pct');
    var s = Object.assign({}, P.customer('CUS-011'), { from: P.today(), until: P.addDays(P.today(), 30) }); eq(P.priceFor(s, 'SKS-01', 'reg').pct, 10, 'silver pct');
  });
  add('B', 'POS-B02', ['Member kedaluwarsa kembali ke harga umum', 'Expired member falls back to the standard price'], function (P) {
    var c = P.customer('CUS-011'); ok(!P.memberActive(c), 'CUS-011 expired'); var pr = P.priceFor(c, 'SKS-01', 'reg'); eq(pr.rule, 'std', 'rule'); eq(pr.price, P.item('SKS-01').rates.reg, 'price');
  });
  add('B', 'POS-B03', ['Layanan Staff Rp15.000/kg hanya untuk staf aktif', 'Staff service Rp15,000/kg for active staff only'], function (P) {
    var pr = P.priceFor(P.customer('STF-061'), 'KIL-STF', 'reg'); eq(pr.price, 15000, 'staff rate'); eq(pr.rule, 'staff', 'rule');
    no(P.priceFor(P.customer('STF-060'), 'KIL-STF', 'reg'), 'staff_only', 'inactive staff');
    no(P.priceFor(P.customer('CUS-001'), 'KIL-STF', 'reg'), 'staff_only', 'general customer');
    var q = P.quote('STF-061', [L1('KIL-STF', 2.5)]); eq(q.total, 37500, '2.5 kg × 15.000');
  });
  add('B', 'POS-B04', ['Partner 20/25/30%: harga standar dikurangi diskon kategori; mitra lama tanpa kategori tetap aturan lama', 'Partner 20/25/30%: standard price minus the category discount; an unmapped legacy partner keeps the old rule'], function (P) {
    var c = P.customer('MTR-002'); ok(!P.isKhusus(c), 'MTR-002 is a discount partner'); eq(P.categoryOf(c).k, 'partner20', 'demo partner mapped to Partner 20% (M-1)');
    yes(P.setPartnerRate(as('aji'), 'MTR-002', 'HLC-01', 'oneday', 11000), 'set rate');
    var a = P.priceFor(c, 'HLC-01', 'oneday'); eq(a.rule, 'mitra-disc', 'category discount (CRA §23)'); eq(a.price, P.item('HLC-01').rates.oneday * 0.8, 'standard − 20%');
    var b = P.priceFor(c, 'HLC-02', 'reg'); eq(b.pct, 20, 'pct'); eq(b.price, P.item('HLC-02').rates.reg * 0.8, 'discounted 20%');
    delete c.pcat; c.disc = 5;   // legacy record without a mapped category (data from before JF-FIX-CUST-004)
    eq(P.priceFor(c, 'HLC-01', 'oneday').rule, 'mitra-rate', 'legacy: special rate wins'); eq(P.priceFor(c, 'HLC-02', 'reg').price, P.item('HLC-02').rates.reg * 0.95, 'legacy: 5% discount');
    eq(P.categoryOf(c).k, 'partner_unmapped', 'legacy shown as not mapped');
    no(P.setPartnerVis(as('aji'), 'MTR-002', 'svc', 'HLC-01|reg', false), 'not_khusus', 'SHOW/HIDE only for Partner Khusus');
  });
  /* ---------- JF-FIX-CUST-005 Partner Special Price (PSP-01..50), Partner Khusus MTR-001 ---------- */
  add('B', 'PSP-T01', ['Partner Khusus: default harga master, tarif khusus tersimpan tetap, tanpa diskon tambahan', 'Partner Khusus: master price default, stored special rates kept, no extra discount'], function (P) {
    var c = P.customer('MTR-001'); ok(P.isKhusus(c), 'MTR-001 is Partner Khusus');
    var a = P.priceFor(c, 'HLC-01', 'oneday'); eq(a.price, 11000, 'stored special rate kept (PSP-23 init never overwrites)'); eq(a.pct, 0, 'no discount (PSP-07)');
    var b = P.priceFor(c, 'HLC-02', 'reg'); eq(b.price, P.item('HLC-02').rates.reg, 'default = master price (PSP-23)'); eq(b.rule, 'mitra-rate');
    ok(['linen', 'garment', 'kiloan'].every(function (cat) { return P.items({ cat: cat }).every(function (it) { return it.code === 'KIL-STF' || Object.keys(P.D.SPEEDS).every(function (sp) { return !(it.rates[sp] > 0) || c.rates[it.code + '|' + sp] > 0; }); }); }), 'all three menus initialised (PSP-26)');
    eq(P.item('HLC-02').rates.reg, 10000, 'master unchanged (PSP-05)');
  });
  add('B', 'PSP-T02', ['Harga kosong = tidak tersedia, bukan Rp0, tanpa fallback; tidak diisi ulang', 'Empty price = unavailable, never Rp0, no fallback; never refilled'], function (P) {
    var aji = as('aji'), c = P.customer('MTR-001');
    yes(P.setPartnerRate(aji, 'MTR-001', 'HLC-02', 'reg', null), 'clear');
    var r = P.priceFor(c, 'HLC-02', 'reg'); no(r, 'unavailable', 'empty price'); eq(r.reason, 'empty');
    ok(P.quote('MTR-001', [L1('HLC-02', 2)]).errors.item0, 'cashier quote refuses (PSP-21)');
    no(P.createOrder(as('kasir'), { cus: 'MTR-001', lines: [L1('HLC-02', 2)], pay: { mode: 'nanti' } }, key()), null, 'cashier order refused');
    ok(c.cleared['HLC-02|reg'], 'marked as cleared'); P._reset(); P.state();
    var c2 = P.customer('MTR-001'); ok(c2.rates['HLC-02|reg'] > 0, 'fresh seed re-initialises'); 
    yes(P.setPartnerRate(aji, 'MTR-001', 'HLC-02', 'reg', null)); var keep = JSON.stringify(c2.rates);
    ok(!(P.customer('MTR-001').rates['HLC-02|reg'] > 0) && JSON.stringify(P.customer('MTR-001').rates) === keep, 'cleared stays cleared (PSP-27)');
    ok(P.item('HLC-02').active, 'master item untouched (PSP-22)');
    var last = P.audit('MTR-001')[0]; eq(last.ev, 'POS.PARTNER_RATE'); eq(last.d.from, 10000, 'audit has old value (PSP-14)'); eq(last.d.to, null);
  });
  add('B', 'PSP-T03', ['SHOW/HIDE pengerjaan: harga tetap, tidak tersedia saat HIDE, kembali saat SHOW', 'Service SHOW/HIDE keeps the price, unavailable on HIDE, back on SHOW'], function (P) {
    var aji = as('aji'), c = P.customer('MTR-001');
    yes(P.setPartnerVis(aji, 'MTR-001', 'svc', 'HLC-01|oneday', false), 'hide');
    eq(c.rates['HLC-01|oneday'], 11000, 'price kept (PSP-33/49)'); eq(P.priceFor(c, 'HLC-01', 'oneday').reason, 'svc', 'hidden service unavailable');
    ok(P.available(c, 'HLC-01', 'reg'), 'other services still available (PSP-17)');
    yes(P.setPartnerVis(aji, 'MTR-001', 'svc', 'HLC-01|oneday', true), 'show'); eq(P.priceFor(c, 'HLC-01', 'oneday').price, 11000, 'stored price back (PSP-34)');
    var a = P.audit('MTR-001').filter(function (x) { return x.ev === 'POS.PARTNER_VIS'; }); eq(a.length, 2, 'visibility audited (PSP-43)'); eq(a[1].d.to, 'hide');
    no(P.setPartnerVis(as('kasir'), 'MTR-001', 'svc', 'HLC-01|reg', false), 'perm', 'cashier cannot change visibility');
  });
  add('B', 'PSP-T04', ['HIDE menu/item menyembunyikan turunan tanpa menghapus konfigurasi; mitra lain tidak terpengaruh', 'Menu/item HIDE hides children without deleting them; other partners unaffected'], function (P) {
    var aji = as('aji'), c = P.customer('MTR-001');
    yes(P.setPartnerVis(aji, 'MTR-001', 'svc', 'HLC-04|express', false));
    yes(P.setPartnerVis(aji, 'MTR-001', 'item', 'HLC-04', false)); eq(P.priceFor(c, 'HLC-04', 'reg').reason, 'item', 'item hides every service (PSP-37)');
    yes(P.setPartnerVis(aji, 'MTR-001', 'item', 'HLC-04', true)); ok(P.available(c, 'HLC-04', 'reg'), 'item back'); eq(P.priceFor(c, 'HLC-04', 'express').reason, 'svc', 'child HIDE kept');
    yes(P.setPartnerVis(aji, 'MTR-001', 'menu', 'garment', false));
    ok(P.items({ cat: 'garment' }).every(function (it) { return Object.keys(P.D.SPEEDS).every(function (sp) { return !P.available(c, it.code, sp); }); }), 'menu hides all items (PSP-36)');
    ok(P.available(c, 'HLC-01', 'reg'), 'other menus unaffected');
    ok(P.priceFor(P.customer('MTR-002'), 'GGC-01', 'reg').ok, 'other partner unaffected (PSP-39)');
    ok(P.priceFor(P.customer('CUS-001'), 'GGC-01', 'reg').ok, 'Direct customer unaffected');
    yes(P.setItemActive(aji, 'HLC-05', false)); eq(P.priceFor(c, 'HLC-05', 'reg').reason, 'inactive', 'inactive master item stays unavailable (PSP-40)');
    yes(P.setPartnerVis(aji, 'MTR-001', 'item', 'HLC-05', true)); ok(!P.available(c, 'HLC-05', 'reg'), 'SHOW cannot reactivate master item');
  });
  add('B', 'PSP-T05', ['Riwayat pesanan mitra tidak berubah saat harga/visibility berubah', 'Partner order history unchanged by price/visibility changes'], function (P) {
    var aji = as('aji'), old = P.state().orders.filter(function (o) { return o.cus === 'MTR-001'; }).map(function (o) { return o.id + ':' + o.total; }).join(',');
    ok(old.length > 0, 'seed has partner orders');
    yes(P.setPartnerRate(aji, 'MTR-001', 'HLC-10', 'reg', 1000)); yes(P.setPartnerVis(aji, 'MTR-001', 'menu', 'linen', false));
    eq(P.state().orders.filter(function (o) { return o.cus === 'MTR-001'; }).map(function (o) { return o.id + ':' + o.total; }).join(','), old, 'historical totals (PSP-11/44)');
  });
  add('B', 'POS-B05', ['Validasi jumlah: pcs bulat, kg maks 1 desimal', 'Quantity checks: whole pcs, kg max 1 decimal'], function (P) {
    ok(P.quote('CUS-001', [L1('GGC-14', 1.5)]).errors.qty0, 'pcs 1.5 refused');
    ok(P.quote('CUS-001', [L1('SKS-01', 2.25)]).errors.qty0, 'kg 2.25 refused');
    ok(P.quote('CUS-001', [L1('SKS-01', 0.3)]).ok, 'kg 0.3 accepted');
    ok(P.quote('CUS-001', [L1('SKS-01', 0)]).errors.qty0, 'zero refused');
  });

  /* ---------- C. Orders & payments ---------- */
  add('C', 'POS-C01', ['Pesanan multi-baris: total = jumlah baris, tenggat terlama', 'Multi-line order: total = sum of lines, latest deadline'], function (P) {
    var k = as('kasir'), r = yes(P.createOrder(k, { cus: 'CUS-001', lines: [L1('SKS-01', 3), L1('GGC-14', 2, 'express'), L1('HLC-04', 4, 'oneday')], pay: { mode: 'lunas', method: 'cash' } }, key()));
    var o = r.order; eq(o.lines.length, 3, 'lines'); eq(o.total, 3 * 30000 + 2 * 50000 + 4 * 25000, 'total');
    eq(o.due, Math.max.apply(null, o.lines.map(function (l) { return l.due; })), 'deadline'); eq(o.outlet, 'PL-01', 'outlet'); ok(/^JFU\d{6}-\d{3}$/.test(o.id), 'order number format ' + o.id);
    eq(P.payInfo(o).st, 'lunas', 'paid'); eq(r.receipt.method, 'cash', 'method');
  });
  add('C', 'POS-C02', ['DP lalu pelunasan pada nomor pesanan yang sama', 'Deposit then settlement on the same order number'], function (P) {
    var k = as('kasir'), o = order(P, k, 'CUS-002', [L1('SKS-01', 4)], { mode: 'dp', method: 'cash', amt: 40000 });
    eq(P.payInfo(o).st, 'dp', 'after DP'); eq(P.payInfo(o).rest, 80000, 'rest');
    var r = yes(P.pay(k, o.id, { amt: 80000, method: 'qris' }, key())); eq(r.receipt.order, o.id, 'same order'); eq(r.receipt.kind, 'lunas', 'kind');
    eq(P.payInfo(o).st, 'lunas', 'settled'); eq(P.receiptsOf(o.id).length, 2, 'two receipts');
  });
  add('C', 'POS-C03', ['Bayar Nanti tidak membuat kuitansi', 'Pay Later makes no receipt'], function (P) {
    var k = as('kasir'), n = P.state().receipts.length, o = order(P, k, 'CUS-001', [L1('SKS-01', 2)]);
    eq(P.state().receipts.length, n, 'no new receipt'); eq(P.payInfo(o).st, 'belum', 'unpaid'); eq(o.terms, 'pickup', 'terms');
  });
  add('C', 'POS-C04', ['Kunci ganda tidak tercatat dua kali', 'A duplicate key is not recorded twice'], function (P) {
    var k = as('kasir'), kk = key(), n = P.state().orders.length;
    yes(P.createOrder(k, { cus: 'CUS-001', lines: [L1('SKS-01', 2)], pay: { mode: 'lunas', method: 'cash' } }, kk));
    var r2 = P.createOrder(k, { cus: 'CUS-001', lines: [L1('SKS-01', 2)], pay: { mode: 'lunas', method: 'cash' } }, kk); no(r2, 'dup', 'second save');
    eq(P.state().orders.length, n + 1, 'one order'); ok(r2.order, 'points to the saved order');
    var o = order(P, k, 'CUS-002', [L1('SKS-01', 2)]), pk = key(); yes(P.pay(k, o.id, { amt: 10000, method: 'cash' }, pk)); no(P.pay(k, o.id, { amt: 10000, method: 'cash' }, pk), 'dup', 'second pay');
    eq(P.paidOf(o), 10000, 'paid once');
  });
  add('C', 'POS-C05', ['Nominal melebihi sisa tagihan ditolak', 'An amount above the balance is refused'], function (P) {
    var k = as('kasir'), o = order(P, k, 'CUS-001', [L1('SKS-01', 2)]);
    no(P.pay(k, o.id, { amt: 60001, method: 'cash' }, key()), 'over', 'overpay'); eq(P.paidOf(o), 0, 'nothing recorded');
    no(P.createOrder(k, { cus: 'CUS-001', lines: [L1('SKS-01', 2)], pay: { mode: 'dp', method: 'cash', amt: 60000 } }, key()), 'invalid', 'DP equal to total');
  });
  add('C', 'POS-C06', ['Serah terima: mitra boleh sebelum lunas, umum ditolak', 'Handover: partner allowed before payment, general refused'], function (P) {
    var k = as('kasir'), u = order(P, k, 'CUS-001', [L1('SKS-01', 2)]), m = order(P, k, 'MTR-002', [L1('SKS-01', 5)]);
    no(P.handover(k, u.id, { recv: 'Kadek' }, key()), 'state', 'not ready yet');
    setSt(P, u, 'siap'); setSt(P, m, 'siap');
    no(P.handover(k, u.id, { recv: 'Kadek' }, key()), 'unpaid', 'general unpaid');
    yes(P.handover(k, m.id, { recv: 'Pak Ketut' }, key()), 'partner unpaid'); eq(m.st, 'diserahkan', 'handed over'); eq(m.handover.paySt, 'belum', 'pay status kept');
    yes(P.pay(k, u.id, { amt: 60000, method: 'cash' }, key())); yes(P.handover(k, u.id, { recv: 'Kadek' }, key()), 'general after payment');
  });

  /* ---------- D. Partner invoices ---------- */
  add('D', 'POS-D01', ['Invoice tidak memuat pesanan yang sudah di invoice aktif', 'Invoice excludes orders already on an active invoice'], function (P) {
    var k = as('kasir'), act = P.state().invoices.filter(function (i) { return i.st === 'issued'; })[0]; ok(act, 'seed issued invoice');
    var onInv = act.lines[0].order, bl = P.billable(k, 'MTR-001').map(function (o) { return o.id; });
    ok(bl.indexOf(onInv) < 0, 'billable excludes ' + onInv);
    no(P.createInvoice(k, 'MTR-001', [onInv], {}, key()), 'in_invoice', 'double billing');
    no(P.pay(k, onInv, { amt: 1000, method: 'cash' }, key()), 'in_invoice', 'direct pay of invoiced order');
  });
  add('D', 'POS-D02', ['Invoice tidak menagih ulang DP; bayar invoice melunasi pesanan', 'Invoice does not re-bill the deposit; invoice payment settles orders'], function (P) {
    var k = as('kasir'), o = order(P, k, 'MTR-002', [L1('SKS-01', 10)], { mode: 'dp', method: 'transfer', amt: 50000 });
    var iv = yes(P.createInvoice(k, 'MTR-002', [o.id], {}, key())).invoice; eq(iv.total, o.total - 50000, 'open only'); eq(iv.lines[0].dp, 50000, 'DP shown');
    no(P.payInvoice(k, iv.id, { amt: 1000, method: 'cash' }, key()), 'state', 'pay draft');
    yes(P.issueInvoice(k, iv.id)); ok(/^\d{4}-\d{2}-25$/.test(iv.due), 'termin date 25 → ' + iv.due);
    no(P.payInvoice(k, iv.id, { amt: iv.total + 1, method: 'cash' }, key()), 'over', 'overpay invoice');
    yes(P.payInvoice(k, iv.id, { amt: iv.total, method: 'transfer' }, key())); eq(iv.st, 'paid', 'invoice paid'); eq(P.payInfo(o).st, 'lunas', 'order paid');
  });
  add('D', 'POS-D03', ['Komisi mitra terbentuk saat pesanan lunas', 'Partner commission forms when the order is paid'], function (P) {
    var k = as('kasir'), before = P.commission('MTR-002').balance, o = order(P, k, 'MTR-002', [L1('SKS-01', 10)]);
    ok(!o.commAt, 'not formed while unpaid'); eq(P.commission('MTR-002').balance, before, 'balance unchanged');
    yes(P.pay(k, o.id, { amt: o.total, method: 'cash' }, key()));
    eq(o.comm, Math.round(o.total * 0.03), 'comm 3%'); eq(P.commission('MTR-002').balance, before + o.comm, 'balance grows');
    var a = as('aji'); no(P.payCommission(a, 'MTR-002', { amt: before + o.comm + 1 }, key()), 'over', 'over balance');
    yes(P.payCommission(a, 'MTR-002', { amt: o.comm }, key())); eq(P.commission('MTR-002').balance, before, 'paid out');
  });

  /* ---------- E. Cash ---------- */
  add('E', 'POS-E01', ['Rumus saldo laci & tutup kas dengan selisih wajib keterangan', 'Drawer formula & cash close with a required note on a difference'], function (P) {
    var k = as('kasir'), d0 = P.drawer('PL-01', P.today());
    eq(d0.pos, d0.opening + d0.cashIn + d0.fundIn - d0.deposits - d0.expLaci - d0.refund, 'formula');
    order(P, k, 'CUS-001', [L1('SKS-01', 2)], { mode: 'lunas', method: 'cash' }); order(P, k, 'CUS-002', [L1('SKS-01', 2)], { mode: 'lunas', method: 'qris' });
    var d1 = P.drawer('PL-01', P.today()); eq(d1.pos, d0.pos + 60000, 'cash adds to drawer'); eq(d1.qris, d0.qris + 60000, 'QRIS kept outside drawer');
    var r = P.closeDay(k, { physical: d1.pos - 5000 }, key()); no(r, 'invalid', 'difference without note'); ok(r.errors.note, 'note error'); eq(r.diff, -5000, 'diff');
    var c = yes(P.closeDay(k, { physical: d1.pos - 5000, note: 'Kembalian salah' }, key())).close; eq(c.diff, -5000, 'saved diff');
    no(P.closeDay(k, { physical: d1.pos }, key()), 'closed', 'close twice');
    no(P.deposit(k, { amt: 1000 }, key()), 'closed', 'deposit after close');
    eq(P.drawer('PL-01', P.addDays(P.today(), 1)).opening, d1.pos - 5000, 'next day opens with physical');
  });
  add('E', 'POS-E02', ['Setoran & permintaan kas: pembuat ≠ pemeriksa', 'Deposits & cash requests: maker ≠ checker'], function (P) {
    var k = as('kasir'), a = as('aji');
    var d = yes(P.deposit(k, { amt: 100000 }, key())).deposit; no(P.verifyDeposit(k, d.id), 'perm', 'kasir verify'); yes(P.verifyDeposit(a, d.id)); eq(d.st, 'verified', 'verified');
    no(P.deposit(k, { amt: 99999999 }, key()), 'over', 'deposit above drawer');
    var r = yes(P.requestCash(k, { amt: 200000, target: 'laci', purpose: 'Uang kembalian' }, key())).request;
    no(P.decideRequest(k, r.id, true), 'perm', 'kasir approve'); no(P.disburse(a, r.id), 'state', 'disburse before approval');
    var before = P.drawer('PL-01', P.today()).pos; yes(P.decideRequest(a, r.id, true)); yes(P.disburse(a, r.id));
    eq(P.drawer('PL-01', P.today()).pos, before + 200000, 'fund adds to drawer');
  });
  add('E', 'POS-E03', ['Konfirmasi BHP hanya sekali dan menambah stok', 'BHP confirmation only once and adds stock'], function (P) {
    var k = as('kasir'), e = yes(P.addExpense(k, { cat: 'bhp', source: 'bank', bhpN: 'Pewangi (botol)', qty: 4, price: 25000, note: 'Pewangi 4 botol' }, key())).expense;
    eq(e.amt, 100000, 'amount = qty × price'); eq(P.stockOf(e.id).length, 0, 'no stock yet');
    yes(P.confirmBhp(k, e.id, 3, key())); eq(P.stockOf(e.id).length, 1, 'one stock movement'); eq(P.stockOf(e.id)[0].qty, 3, 'qty'); eq(e.bhp.diff, -1, 'shortfall kept');
    no(P.confirmBhp(k, e.id, 4, key()), 'dup', 'second confirmation'); eq(P.stockOf(e.id).length, 1, 'still one movement');
    no(P.addExpense(k, { cat: 'ops', source: 'kecil', amt: 99999999, note: 'Terlalu besar' }, key()), 'over', 'over petty cash');
  });

  /* ---------- F. Isolation ---------- */
  add('F', 'POS-F01', ['Data POS hanya di penyimpanan lokal (tanpa cloud)', 'POS data stays in local storage (no cloud)'], function (P) {
    eq(typeof P.state(), 'object', 'store'); ok(!P.cloud && !P.sync, 'engine has no cloud sync hook');
    ok(P.state().customers.every(function (c) { return c.wa.indexOf('08123800') === 0; }), 'synthetic demo numbers only');
  });

  // NP-JFRESH-CASHIER-001 v1.1 CR-05: Signature Kiloan listing soil at the counter — listed, never priced.
  add('F', 'POS-F02', ['Daftar cucian kiloan dicatat tanpa biaya per pcs', 'Kiloan laundry list is recorded with no per-piece charge'], function (P) {
    var k = as('kasir'), it = P.soilItems(), q0 = P.quote('CUS-001', [L1('SKS-01', 5)]).total;
    ok(it.length > 0 && it.every(function (x) { return x.active && (x.cat === 'linen' || x.cat === 'garment'); }), 'soil items = active linen & garment');
    var o = yes(P.createOrder(k, { cus: 'CUS-001', lines: [{ item: 'SKS-01', qty: 5, speed: 'reg', soil: [{ item: it[0].code, qty: 4 }, { item: it[0].code, qty: 2 }, { item: it[1].code, qty: 3 }] }], pay: { mode: 'nanti' } }, key()), 'kiloan with soil').order;
    eq(o.total, q0, 'total unchanged by soil'); eq(o.lines[0].soil.length, 2, 'merged per item'); eq(o.lines[0].soil[0].qty, 6, 'qty merged');
  });
  add('F', 'POS-F03', ['Daftar cucian tidak valid diabaikan, baris pcs tanpa daftar', 'Invalid laundry list entries are dropped; pcs lines get none'], function (P) {
    var k = as('kasir'), it = P.soilItems();
    var o = yes(P.createOrder(k, { cus: 'CUS-002', lines: [{ item: 'SKS-01', qty: 2, speed: 'reg', soil: [{ item: 'SKS-01', qty: 3 }, { item: 'NOPE', qty: 1 }, { item: it[0].code, qty: -1 }, { item: it[0].code, qty: 0 }] }, { item: it[0].code, qty: 2, speed: 'reg', soil: [{ item: it[1].code, qty: 1 }] }], pay: { mode: 'nanti' } }, key()), 'invalid soil').order;
    ok(!o.lines[0].soil, 'no soil kept'); ok(!o.lines[1].soil, 'pcs line has no soil');
    var q = P.quote('CUS-002', [L1('SKS-01', 2), L1(it[0].code, 2)]); eq(o.total, q.total, 'total = quote');
  });

  // NP-JFRESH-CASHIER-FIX-001 (GATE A 29 Dec 2026)
  add('F', 'POS-F04', ['Member: Kasir hanya melihat, Owner mengaktifkan (FIX-02)', 'Member: cashier views only, Owner activates (FIX-02)'], function (P) {
    var k = as('kasir'), o = as('aji');
    ok(k.perms.indexOf('pos.member.edit') < 0, 'kasir has no pos.member.edit'); ok(o.perms.indexOf('pos.member.edit') >= 0, 'owner has pos.member.edit');
    var before = JSON.stringify(P.customer('CUS-002'));
    no(P.setMember(k, 'CUS-002', { tier: 'silver', months: 12, reason: 'uji' }, 'f04-k'), 'perm', 'kasir activation');
    eq(JSON.stringify(P.customer('CUS-002')), before, 'denied: no mutation');
    var r = yes(P.setMember(o, 'CUS-002', { tier: 'silver', months: 12, reason: 'uji' }, 'f04-o'), 'owner activation'); eq(r.customer.type, 'member', 'now member');
    ok(P.priceFor(P.customer('CUS-002'), 'HLC-01', 'reg').rule === 'member', 'member price applies for the cashier order');
  });
  add('F', 'POS-F05', ['Staf dipilih dari daftar karyawan, data tidak diketik (FIX-03)', 'Staff linked from the employee list, data not typed (FIX-03)'], function (P) {
    var k = as('kasir'), cand = P.staffCandidates(); ok(cand.length > 0, 'has candidates');
    ok(cand.every(function (e) { return e.status === 'active'; }), 'only active employees');
    ok(!cand.some(function (e) { return e.id === 'EMP-061'; }), 'already registered employee not offered');
    no(P.saveCustomer(k, { type: 'staf', n: 'Orang Baru', wa: '081299900001', emp: 'EMP-999', unit: 'x' }, 'f05-a'), 'emp', 'unknown employee');
    no(P.saveCustomer(k, { type: 'staf', n: 'Nyoman', wa: '081299900002', emp: 'EMP-060' }, 'f05-b'), 'emp', 'resigned employee');
    var e = cand[0], r = yes(P.saveCustomer(k, { type: 'staf', n: 'Nama Salah', wa: '081299900003', emp: e.id, unit: 'ketik', status: 'inactive' }, 'f05-c'), 'link employee');
    eq(r.customer.n, e.n, 'name from the list'); eq(r.customer.emp, e.id, 'emp id'); eq(r.customer.status, 'active', 'status from the list'); ok(r.customer.unit !== 'ketik', 'unit not typed');
    no(P.saveCustomer(k, { id: r.customer.id, wa: '081299900003', emp: e.id === 'EMP-002' ? 'EMP-001' : 'EMP-002' }, 'f05-d'), 'emp', 'employee id cannot change');
    eq(P.priceFor(r.customer, P.D.STAFF_ITEM, 'reg').price, P.D.STAFF_RATE, 'existing staff rate');
  });
  add('F', 'POS-F06', ['Selisih Harga Khusus Mitra tetap sama, total tidak berubah (FIX-05)', 'Partner special price difference unchanged, total unchanged (FIX-05)'], function (P) {
    var c = P.customers({ type: 'mitra' }).filter(function (x) { return P.isKhusus(x) && Object.keys(x.rates || {}).length; })[0]; ok(c, 'a Partner Khusus with rates');
    var kk = Object.keys(c.rates)[0].split('|'), q = P.quote(c.id, [{ item: kk[0], qty: 2, speed: kk[1] }]), l = q.lines[0];
    eq(l.rule, 'mitra-rate', 'special rate'); eq(q.total, l.price * 2, 'total = special x qty'); eq(q.discount, (l.base - l.price) * 2, 'difference = master - special');
  });

  function run(P, C, X, snap) {
    E.P = P; E.C = C; E.X = X;
    var NOW = new Date(2026, 11, 1, 10, 30).getTime();
    return T.map(function (t) {
      try {
        if (X._resetStore) X._resetStore();
        P._clock(function () { return NOW; }); P._reset();
        t.fn(P, C, X, snap);
        return { id: t.id, n: t.n, ok: true };
      } catch (e) { return { id: t.id, n: t.n, ok: false, err: e.message }; }
    });
  }
  var API = { run: run, cases: T };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JFPOSTESTS = API;
})(typeof window !== 'undefined' ? window : this);
