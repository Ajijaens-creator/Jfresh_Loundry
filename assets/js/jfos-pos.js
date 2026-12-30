/* ==========================================================================
   JFRESH OS — Portal Kasir (POS) engine · NP-JF-POS-001 tahap 1 (JFPOS)
   Scope approved by the owner on 1 Dec 2026: new role `kasir`, Beranda Kasir
   and modules M01 Pelanggan, M02 Layanan & Harga, M03 Pesanan, M05 Keuangan.
   Demo data only, in this browser (beta never talks to the server; screens
   are not marked `cloud`, so they stay closed in mode asli).

   Rules from the NV (Master Modul, tab Alur & Aturan / Detail Developer):
   · harga khusus mitra = tarif akhir; baris bertarif standar ikut diskon mitra
   · member aktif Silver 10% · Gold 15% · Platinum 20%; kedaluwarsa = harga umum
   · layanan Staff Rp15.000/kg hanya untuk staf aktif
   · DP dan pelunasan memakai nomor pesanan yang sama; Bayar Nanti tanpa penerimaan
   · nominal tidak melebihi sisa; klik ulang tidak mencatat dua kali (kunci idempoten)
   · mitra boleh diserahkan sebelum lunas; status bayar berjalan sendiri
   · invoice mitra menggabungkan saldo terbuka (DP tidak ditagih lagi); pesanan
     di invoice aktif tidak bisa dipilih lagi
   · saldo POS = saldo awal + tunai + dana masuk − setoran − pengeluaran laci − refund tunai;
     selisih = fisik − saldo POS; QRIS/transfer dan kas kecil terpisah dari laci
   · pembelian BHP dicatat sekali; penerimaan fisik menambah stok outlet penerima
     dengan referensi pembelian yang sama, dan tidak bisa dikonfirmasi dua kali
   · komisi mitra terbentuk saat pesanan lunas; saldo = awal + terbentuk − dibayar

   Outlet = plant (PL-01, PL-02) until an outlet master is approved. This engine
   reads other engines only through JFACCESS (users, plants); it writes nothing
   outside its own store (key jfos-pos-v1).
   ========================================================================== */
(function (root) {
  var D = (typeof module !== 'undefined' && module.exports) ? require('./jfos-pos-data.js') : root.JFPOSDATA;
  function L(id, en) { return [id, en === undefined ? id : en]; }
  var M = { D: D };
  var DAY = 864e5;

  /* ---------- Permissions & role ---------- */
  M.PERMS = {
    'pos.view': L('Buka Portal Kasir', 'Open the Cashier Portal'),
    'pos.cust.view': L('Lihat pelanggan POS', 'View POS customers'),
    'pos.cust.edit': L('Tambah & ubah konsumen dan staf', 'Add & edit consumers and staff'),
    // NP-JFRESH-CASHIER-FIX-001 FIX-02 (Aji, GATE A 29 Dec 2026): activating / extending a membership is an Admin action, not the cashier's.
    'pos.member.edit': L('Aktifkan & perpanjang member', 'Activate & extend memberships'),
    'pos.price.view': L('Lihat katalog & tarif POS', 'View the POS catalog & tariffs'),
    'pos.price.edit': L('Ubah tarif, status item & kesepakatan mitra', 'Change tariffs, item status & partner terms'),
    'pos.order.view': L('Lihat pesanan POS', 'View POS orders'),
    'pos.order.create': L('Buat pesanan POS', 'Create POS orders'),
    'pos.pay': L('Terima pembayaran pesanan & faktur', 'Receive order & invoice payments'),
    'pos.handover': L('Serahkan pesanan ke pelanggan', 'Hand orders over to customers'),
    'pos.fin.view': L('Lihat keuangan outlet', 'View outlet finance'),
    'pos.invoice': L('Buat & terbitkan faktur mitra', 'Create & issue partner invoices'),
    'pos.cash': L('Setoran, permintaan kas, biaya & tutup kas', 'Deposits, cash requests, expenses & cash closing'),
    'pos.cash.approve': L('Verifikasi setoran & setujui permintaan kas', 'Verify deposits & approve cash requests'),
    'pos.comm.pay': L('Catat pembayaran komisi mitra', 'Record partner commission payments')
  };
  M.ROLE_PERMS = {
    kasir: ['pos.view', 'pos.cust.view', 'pos.cust.edit', 'pos.price.view', 'pos.order.view', 'pos.order.create', 'pos.pay', 'pos.handover', 'pos.fin.view', 'pos.invoice', 'pos.cash', 'help.view'],
    // Owner keeps every POS screen and the approvals the cashier must not do alone (additive only).
    owner: ['pos.view', 'pos.cust.view', 'pos.cust.edit', 'pos.member.edit', 'pos.price.view', 'pos.price.edit', 'pos.order.view', 'pos.fin.view', 'pos.cash.approve', 'pos.comm.pay']
  };
  M.ROLE = { exp: 'kasir', n: L('Kasir / POS', 'Cashier / POS'), landing: 'POS-HOM-001', land: 'LAND-001', group: 'frontline' };
  M.PERSON = {
    emp: { id: 'EMP-140', n: 'Komang Ayu Lestari', short: 'Komang', dept: L('Outlet', 'Outlet'), status: 'active' },
    user: { id: 'USR-140', u: 'kasir', email: 'kasir@jfreshlaundry.app', emp: 'EMP-140', status: 'active', roles: [{ k: 'kasir', def: true }], plants: ['PL-01'], lang: 'id' },
    demo: { u: 'kasir', d: L('Kasir / POS · Main Plant Ubud', 'Cashier / POS · Main Plant Ubud') }
  };

  /* ---------- Labels ---------- */
  M.TYPES = { umum: L('Umum', 'General'), member: L('Member', 'Member'), mitra: L('Mitra', 'Partner'), staf: L('Staf Internal', 'Internal Staff') };
  M.ST = { diterima: [L('Diterima', 'Received'), 'info'], diproses: [L('Diproses', 'In Process'), 'info'], qc: [L('Cek Kualitas', 'Quality Check'), 'appr'], siap: [L('Siap Diserahkan', 'Ready for Handover'), 'ok'], diserahkan: [L('Diserahkan', 'Handed Over'), 'mute'] };
  M.ST_ORDER = ['diterima', 'diproses', 'qc', 'siap', 'diserahkan'];
  M.PAY_ST = { lunas: [L('Lunas', 'Paid'), 'ok'], dp: [L('DP · Belum Lunas', 'Deposit · Not Paid'), 'warn'], belum: [L('Belum Dibayar', 'Not Paid'), 'crit'] };
  M.METHODS = { cash: L('Tunai', 'Cash'), qris: L('QRIS', 'QRIS'), transfer: L('Transfer', 'Transfer') };
  M.RCP_KIND = { dp: L('DP', 'Deposit'), lunas: L('Pelunasan', 'Settlement'), invoice: L('Pembayaran faktur', 'Invoice payment') };
  M.INV_ST = { draft: [L('Draft', 'Draft'), 'mute'], issued: [L('Terbit', 'Issued'), 'info'], paid: [L('Lunas', 'Paid'), 'ok'], cancelled: [L('Dibatalkan', 'Cancelled'), 'mute'] };
  M.REQ_ST = { pending: [L('Menunggu Persetujuan', 'Pending Approval'), 'appr'], approved: [L('Disetujui · Belum Cair', 'Approved · Not Disbursed'), 'info'], disbursed: [L('Sudah Cair', 'Disbursed'), 'ok'], rejected: [L('Ditolak', 'Rejected'), 'crit'] };
  M.DEP_ST = { pending: [L('Menunggu Verifikasi', 'Pending Verification'), 'appr'], verified: [L('Terverifikasi', 'Verified'), 'ok'] };
  M.EXP_CATS = { bhp: L('Pembelian BHP', 'Consumables Purchase'), ops: L('Biaya operasional outlet', 'Outlet operating expense'), transport: L('Transport', 'Transport'), repair: L('Perbaikan kecil', 'Minor repair'), other: L('Lainnya', 'Other') };
  M.SOURCES = { laci: L('Laci kasir', 'Cash drawer'), kecil: L('Kas kecil outlet', 'Outlet petty cash'), bank: L('Bank kas pusat', 'Head-office bank') };
  M.TARGETS = { laci: L('Laci kasir', 'Cash drawer'), kecil: L('Kas kecil', 'Petty cash') };

  function msg(id, en) { return L(id, en); }
  M.MSG = {
    perm: msg('Anda tidak memiliki izin untuk tindakan ini.', 'You do not have permission for this action.'),
    scope: msg('Data ini berada di luar outlet Anda.', 'This record is outside your outlet.'),
    dup: msg('Sudah tersimpan sebelumnya. Tidak dicatat dua kali.', 'Already saved. Not recorded twice.'),
    notfound: msg('Data tidak ditemukan.', 'Record not found.'),
    invalid: msg('Periksa isian yang ditandai.', 'Check the marked fields.')
  };

  /* ---------- Clock (tests can fix it) ---------- */
  var clock = function () { return Date.now(); };
  M._clock = function (fn) { clock = fn || function () { return Date.now(); }; };
  M.now = function () { return clock(); };
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function dayStart(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]).getTime(); }
  function addDays(k, n) { var d = new Date(dayStart(k)); d.setDate(d.getDate() + n); return dayKey(d.getTime()); }
  M.dayKey = dayKey; M.addDays = addDays; M.today = function () { return dayKey(clock()); };

  /* ---------- Store ---------- */
  var KEY = 'jfos-pos-v1', mem = {}, S = null, ls = null;
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfpos', '1'); ls.removeItem('__jfpos'); } } catch (e) { ls = null; }
  function save() { try { var raw = JSON.stringify(S); if (ls) ls.setItem(KEY, raw); else mem[KEY] = raw; } catch (e) {} }
  function load() {
    if (S) return S;
    try { var raw = ls ? ls.getItem(KEY) : mem[KEY]; S = raw ? JSON.parse(raw) : null; } catch (e) { S = null; }
    if (S && S.v === 1) { migrateV2(S); save(); }
    if (!S || S.v !== 2) { seed(); save(); }
    if (!S.psp) { applyPSP(S); save(); }
    if (!S.cra) { applyCRA(S); save(); }
    return S;
  }
  M.state = function () { return load(); };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nextId(prefix, k) { var s = load(); s.seq[k] = (s.seq[k] || 0) + 1; return prefix + String(s.seq[k]).padStart(4, '0'); }
  function by(list, k, v) { for (var i = 0; i < list.length; i++) if (list[i][k] === v) return list[i]; return null; }
  function r0(n) { return Math.round(n); }

  /* ---------- Context helpers ---------- */
  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  M.can = can;
  function bad(code, m, extra) { return Object.assign({ ok: false, code: code, msg: m || M.MSG.invalid }, extra || {}); }
  function deny() { return bad('perm', M.MSG.perm); }
  function who(ctx) { return ctx ? (ctx.employee ? ctx.employee.id : ctx.uid) : 'system'; }
  M.whoName = function (id) { var X = M.X, e = X && X.employee && X.employee(id); return e ? e.n : (id === 'EMP-140' ? M.PERSON.emp.n : id || '—'); };
  // Outlets this context may work in. Outlet = plant.
  M.outletsOf = function (ctx) {
    var X = M.X, all = X ? X.PLANTS.map(function (p) { return p.id; }) : ['PL-01', 'PL-02'];
    if (!ctx) return [];
    if (ctx.allPlants) return ctx.plant && ctx.plant !== '*' ? [ctx.plant] : all;
    return ctx.plant ? [ctx.plant] : [];
  };
  M.outletOk = function (ctx, outlet) { return !!ctx && (!!ctx.allPlants || M.outletsOf(ctx).indexOf(outlet) >= 0); };
  M.outletName = function (id) { var X = M.X, p = X && X.plant && X.plant(id); return p ? p.n : L(id || '—', id || '—'); };
  function audit(ctx, ev, ref, d) { var s = load(); s.audit.unshift({ at: clock(), by: who(ctx), ev: ev, ref: ref, d: d || null }); if (s.audit.length > 400) s.audit.length = 400; }
  // Idempotency: a key already used returns the first result's reference instead of writing again.
  function used(key) { return key && load().done[key]; }
  function mark(key, ref) { if (key) load().done[key] = ref || true; }

  /* ---------- Catalog & tariffs ---------- */
  M.items = function (o) { o = o || {}; var s = load(); return Object.keys(s.items).map(function (k) { return s.items[k]; }).filter(function (i) { return (!o.cat || i.cat === o.cat) && (o.all || i.active) && (o.legacy || !i.legacy); }); };
  M.item = function (code) { return load().items[code] || null; };
  M.dueHours = function (item, speed) { var sp = D.SPEEDS[speed]; return sp ? sp.h[item.cat] : 0; };
  M.setRate = function (ctx, code, speed, price) {
    if (!can(ctx, 'pos.price.edit')) return deny();
    var it = M.item(code); if (!it) return bad('notfound', M.MSG.notfound);
    if (!D.SPEEDS[speed]) return bad('speed', L('Pilih jenis pengerjaan.', 'Choose a speed.'));
    var p = Number(price); if (!(p > 0) || p % 1) return bad('price', L('Tarif harus angka bulat lebih dari 0.', 'The tariff must be a whole number above 0.'));
    if (code === D.STAFF_ITEM) return bad('staff_fixed', L('Tarif Staff ditetapkan Rp15.000/kg.', 'The Staff rate is fixed at Rp15,000/kg.'));
    var old = it.rates[speed]; it.rates[speed] = p; audit(ctx, 'POS.RATE', code, { speed: speed, from: old, to: p }); save();
    return { ok: true, item: it };
  };
  M.setItemActive = function (ctx, code, on) {
    if (!can(ctx, 'pos.price.edit')) return deny();
    var it = M.item(code); if (!it) return bad('notfound', M.MSG.notfound);
    if (on && it.legacy) return bad('legacy', L('Item contoh tahap 1 tidak bisa diaktifkan lagi. Pakai item Price List 2026.', 'Stage-1 example items cannot be reactivated. Use the Price List 2026 items.'));
    it.active = !!on; audit(ctx, on ? 'POS.ITEM_ON' : 'POS.ITEM_OFF', code); save(); return { ok: true, item: it };
  };

  /* ---------- Customers ---------- */
  M.customers = function (o) {
    o = o || {}; var q = (o.q || '').toLowerCase().replace(/\s/g, '');
    return load().customers.filter(function (c) {
      if (o.type && c.type !== o.type) return false;
      if (q && (c.n.toLowerCase().replace(/\s/g, '') + ' ' + (c.wa || '') + ' ' + (c.emp || '')).indexOf(q) < 0) return false;
      return true;
    });
  };
  M.customer = function (id) { return by(load().customers, 'id', id); };
  M.memberActive = function (c, atMs) { if (!c || c.type !== 'member' || !c.until) return false; var k = dayKey(atMs == null ? clock() : atMs); return c.from <= k && k <= c.until; };
  M.staffActive = function (c) { return !!c && c.type === 'staf' && c.status === 'active'; };
  function normWa(w) { var x = String(w || '').replace(/[^\d]/g, ''); if (x.indexOf('62') === 0) x = '0' + x.slice(2); return x; }
  M.normWa = normWa;
  M.findByWa = function (wa, exceptId) { var n = normWa(wa); return n ? load().customers.filter(function (c) { return c.wa === n && c.id !== exceptId; })[0] || null : null; };
  // saveCustomer: add or edit consumen / member / staf (pos.cust.edit) and mitra (pos.price.edit).
  // FIX-03: the Enterprise employee list (JFACCESS employees) is the identity source for Staff profiles.
  M.staffSource = function (emp) { var X = M.X; return emp && X && X.employee ? X.employee(String(emp).toUpperCase()) || null : null; };
  M.staffUnit = function (e) { return e.unit || ('Jaens Enterprises · ' + (Array.isArray(e.dept) ? e.dept[0] : e.dept || '—')); };
  M.staffCandidates = function () {
    var X = M.X, taken = {}; load().customers.forEach(function (c) { if (c.type === 'staf' && c.emp) taken[c.emp] = true; });
    return (X && X.EMPLOYEES || []).filter(function (e) { return e.status === 'active' && !taken[e.id]; });
  };
  M.saveCustomer = function (ctx, o, key) {
    o = o || {};
    var cur = o.id ? M.customer(o.id) : null, type = cur ? cur.type : o.type;
    if (!M.TYPES[type]) return bad('type', L('Pilih jenis pelanggan.', 'Choose the customer type.'));
    if (!can(ctx, type === 'mitra' ? 'pos.price.edit' : 'pos.cust.edit')) return deny();
    if (o.id && !cur) return bad('notfound', M.MSG.notfound);
    if (used(key)) return bad('dup', M.MSG.dup, { ref: used(key) });
    var errors = {}, n = String(o.n || '').trim(), wa = normWa(o.wa);
    // NP-JFRESH-CASHIER-FIX-001 FIX-03 (Aji, GATE A): a Staff profile links an employee of the Enterprise employee list.
    // Name, unit and active status are read from that list, never typed; HG Core verification is still HOLD (no source on Beta).
    var src = null;
    if (type === 'staf') {
      var empIn = String(o.emp || (cur && cur.emp) || '').trim().toUpperCase();
      if (cur && cur.emp && empIn !== cur.emp) return bad('emp', L('ID karyawan tidak bisa diganti.', 'The employee ID cannot be changed.'), { errors: { emp: L('Tidak bisa diganti.', 'Cannot be changed.') } });
      src = M.staffSource(empIn);
      if (!cur && !src) return bad('emp', L('Pilih karyawan dari daftar karyawan Jaens Enterprises.', 'Choose an employee from the Jaens Enterprises employee list.'), { errors: { emp: L('Pilih karyawan.', 'Choose an employee.') } });
      if (!cur && src.status !== 'active') return bad('emp', L(src.n + ' tidak aktif di daftar karyawan.', src.n + ' is not active in the employee list.'), { errors: { emp: L('Karyawan tidak aktif.', 'Employee not active.') } });
      if (src) { n = src.n; o.emp = src.id; o.unit = cur && cur.unit ? cur.unit : M.staffUnit(src); o.status = src.status === 'active' ? 'active' : 'inactive'; }
    }
    if (n.length < 2) errors.n = L('Isi nama.', 'Enter the name.');
    if (!/^0\d{8,13}$/.test(wa)) errors.wa = L('Isi nomor WhatsApp yang benar, mis. 0812xxxxxxx.', 'Enter a valid WhatsApp number, e.g. 0812xxxxxxx.');
    var match = !errors.wa && M.findByWa(wa, cur && cur.id);
    if (match) return bad('wa_dup', L('Nomor WhatsApp ini sudah dipakai ' + match.n + '.', 'This WhatsApp number is already used by ' + match.n + '.'), { match: match.id, errors: { wa: L('Sudah dipakai ' + match.n + '.', 'Already used by ' + match.n + '.') } });
    if (type === 'staf') {
      var emp = String(o.emp || '').trim().toUpperCase();
      if (!/^EMP-[A-Z0-9]{2,}$/.test(emp)) errors.emp = L('Isi ID karyawan, mis. EMP-061.', 'Enter the employee ID, e.g. EMP-061.');
      else if (load().customers.some(function (c) { return c.type === 'staf' && c.emp === emp && c !== cur; })) errors.emp = L('ID karyawan sudah terdaftar.', 'This employee ID is already registered.');
      if (!String(o.unit || '').trim()) errors.unit = L('Isi unit / outlet.', 'Enter the unit / outlet.');
      if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors });
      o.emp = emp;
    }
    if (type === 'mitra') {
      var disc = Number(o.disc || 0), comm = Number(o.comm || 0), tv = Number(o.terminV || 0);
      if (!(disc >= 0 && disc <= 50)) errors.disc = L('Diskon 0–50%.', 'Discount 0–50%.');
      if (!(comm >= 0 && comm <= 30)) errors.comm = L('Komisi 0–30%.', 'Commission 0–30%.');
      if (o.terminK === 'date' ? !(tv >= 1 && tv <= 28) : !(tv >= 0 && tv <= 90)) errors.terminV = o.terminK === 'date' ? L('Tanggal 1–28.', 'Day 1–28.') : L('0–90 hari.', '0–90 days.');
      // JF-FIX-CUST-004 CRA-AC-18: a new partner gets one of the Partner categories of the Customer Type Master
      // (Partner 20/25/30 % or Partner Khusus). The discount follows the category, never a free number.
      if (!cur && !(M.CATEGORIES[o.pcat] && M.CATEGORIES[o.pcat].type === 'partner')) errors.pcat = L('Pilih kategori partner.', 'Choose the partner category.');
      if (cur && cur.pcat) o.disc = cur.disc;
    }
    if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors });
    var outlet = o.outlet || (cur && cur.outlet) || M.outletsOf(ctx)[0] || 'PL-01';
    var c = cur || { id: nextId(type === 'mitra' ? 'MTR-' : type === 'staf' ? 'STF-' : 'CUS-', type), type: type, created: clock() };
    c.n = n; c.wa = wa; c.outlet = outlet; if (o.note != null) c.note = String(o.note).trim();
    if (type === 'staf') { c.emp = o.emp; c.unit = String(o.unit).trim(); c.status = o.status === 'inactive' ? 'inactive' : 'active'; }
    if (type === 'mitra') { c.pic = String(o.pic || '').trim(); c.disc = Number(o.disc || 0); c.comm = Number(o.comm || 0); c.termin = { kind: o.terminK === 'date' ? 'date' : 'days', v: Number(o.terminV || 0) }; c.remind = !!o.remind; c.rates = c.rates || {}; }
    if (type === 'mitra' && !cur) { c.pcat = o.pcat; c.disc = M.CATEGORIES[o.pcat].pct; if (o.pcat === 'partner_khusus') { c.pk = true; initKhusus(c); } }
    if (!cur) load().customers.push(c);
    mark(key, c.id); audit(ctx, cur ? 'POS.CUS_EDIT' : 'POS.CUS_ADD', c.id, { type: type });
    if (!cur) logCat(ctx, c, null, M.categoryOf(c).k, 'manual', null, null);
    save();
    return { ok: true, customer: c };
  };
  // setMember: activate or extend a membership (umum → member, or member extend).
  M.setMember = function (ctx, id, o, key) {
    if (!can(ctx, 'pos.member.edit')) return deny();
    var c = M.customer(id); if (!c) return bad('notfound', M.MSG.notfound);
    if (c.type !== 'umum' && c.type !== 'member') return bad('type', L('Hanya konsumen umum atau member yang bisa jadi member.', 'Only general customers or members can become members.'));
    if (!D.TIERS[o.tier]) return bad('tier', L('Pilih tier.', 'Choose a tier.'), { errors: { tier: L('Pilih tier.', 'Choose a tier.') } });
    var months = Number(o.months); if (!(months >= 1 && months <= 24 && months % 1 === 0)) return bad('months', L('Masa aktif 1–24 bulan.', 'Validity 1–24 months.'), { errors: { months: L('1–24 bulan.', '1–24 months.') } });
    var reason = String(o.reason || '').trim();
    if (!reason) return bad('reason', L('Isi alasan aktivasi member.', 'Enter the reason for the membership.'), { errors: { reason: L('Alasan wajib diisi.', 'A reason is required.') } });
    if (used(key)) return bad('dup', M.MSG.dup, { ref: used(key) });
    var prev = M.categoryOf(c).k;
    var today = M.today(), active = M.memberActive(c);
    var start = active ? c.until : today, d = new Date(dayStart(start)); d.setMonth(d.getMonth() + months);
    c.type = 'member'; c.tier = o.tier; if (!active) c.from = today; c.until = dayKey(d.getTime() - (active ? 0 : DAY));
    c.history = c.history || []; c.history.push({ at: clock(), by: who(ctx), tier: o.tier, months: months, until: c.until });
    mark(key, c.id); audit(ctx, 'POS.MEMBER', c.id, { tier: o.tier, until: c.until, reason: reason });
    logCat(ctx, c, prev, M.categoryOf(c).k, 'manual', null, reason); save();
    return { ok: true, customer: c };
  };
  // Partner special rate: null/'' clears it (back to the standard rate with the partner discount).
  M.setPartnerRate = function (ctx, id, code, speed, price) {
    if (!can(ctx, 'pos.price.edit')) return deny();
    var c = M.customer(id); if (!c || c.type !== 'mitra') return bad('notfound', M.MSG.notfound);
    var it = M.item(code); if (!it || !D.SPEEDS[speed] || code === D.STAFF_ITEM) return bad('item', L('Pilih item dan pengerjaan.', 'Choose an item and speed.'));
    var k = code + '|' + speed, from = c.rates[k] == null ? null : c.rates[k];
    if (price === null || price === '' || price === undefined) {
      delete c.rates[k];
      if (M.isKhusus(c)) pspCfg(c).cleared[k] = true;   // PSP-25/27: cleared on purpose, never refilled from the master
    } else {
      var p = Number(price); if (!(p > 0) || p % 1) return bad('price', L('Tarif harus angka bulat lebih dari 0.', 'The tariff must be a whole number above 0.'));
      c.rates[k] = p; if (c.cleared) delete c.cleared[k];
    }
    var to = c.rates[k] == null ? null : c.rates[k];
    if (from === to) return { ok: true, customer: c, same: true };
    audit(ctx, 'POS.PARTNER_RATE', id, { k: k, from: from, to: to }); save();
    return { ok: true, customer: c };
  };

  /* ---------- Partner Special Price (JF-FIX-CUST-005, JF-BR-PSP-001 PSP-01..50) ----------
     Applies ONLY to a Partner Khusus (mitra with pk: true). Partner discount categories keep the rules above.
     · price = the partner's own special price per item × service; no fallback to the standard price (PSP-15/16);
     · empty = not available, never Rp0 (PSP-12/25); an empty price the Admin cleared is never refilled (PSP-27);
     · SHOW / HIDE per menu, item and service, per partner (PSP-29..32); HIDE never touches the price (PSP-33/49);
     · effective availability = master item active + master price + menu/item/service SHOW + valid special price;
     · the Cashier (quote/createOrder) and the Customer Portal (JFCPR) both go through priceFor (PSP-09/20/38),
       so an unavailable line is refused by the engine, not only hidden (PSP-21).
     Default visibility for a new Partner Khusus is TBC: SHOW is used on Beta as a PROVISIONAL test value. */
  M.VIS_LEVELS = ['menu', 'item', 'svc'];
  M.VIS_DEFAULT = 'show';   // PROVISIONAL (JF-BR-PSP-001: default visibility TBC)
  M.isKhusus = function (c) { return !!c && c.type === 'mitra' && !!c.pk; };
  function pspCfg(c) { c.vis = c.vis || {}; M.VIS_LEVELS.forEach(function (l) { c.vis[l] = c.vis[l] || {}; }); c.cleared = c.cleared || {}; c.rates = c.rates || {}; return c; }
  function visKey(level, code, speed) { var it = M.item(code); return level === 'menu' ? (it ? it.cat : code) : level === 'item' ? code : code + '|' + speed; }
  M.visOf = function (c, level, key) { if (!M.isKhusus(c)) return 'show'; var v = c.vis && c.vis[level] && c.vis[level][key]; return v === 'hide' || v === 'show' ? v : M.VIS_DEFAULT; };
  // availability(c, code, speed) → { ok, reason }: reason inactive | nomaster | menu | item | svc | empty
  M.availability = function (c, code, speed) {
    var it = M.item(code);
    if (!it || !it.active || it.legacy || code === D.STAFF_ITEM) return { ok: false, reason: 'inactive' };
    if (!(it.rates[speed] > 0)) return { ok: false, reason: 'nomaster' };
    if (!M.isKhusus(c)) return { ok: true, reason: null };
    if (M.visOf(c, 'menu', it.cat) === 'hide') return { ok: false, reason: 'menu' };
    if (M.visOf(c, 'item', code) === 'hide') return { ok: false, reason: 'item' };
    if (M.visOf(c, 'svc', code + '|' + speed) === 'hide') return { ok: false, reason: 'svc' };
    var sp = c.rates && c.rates[code + '|' + speed];
    if (!(sp > 0)) return { ok: false, reason: 'empty' };
    return { ok: true, reason: null };
  };
  M.available = function (c, code, speed) { return M.availability(c, code, speed).ok; };
  M.UNAVAIL = L('Item atau layanan ini tidak tersedia untuk mitra ini.', 'This item or service is not available for this partner.');
  // First configuration only (PSP-23/26/27): copy the master price into every empty, never-cleared item × service.
  function initKhusus(c) {
    pspCfg(c);
    Object.keys(load().items).forEach(function (k) {
      var it = load().items[k]; if (!it.active || it.legacy || k === D.STAFF_ITEM) return;
      Object.keys(D.SPEEDS).forEach(function (sp) { var key = k + '|' + sp; if (c.rates[key] == null && !c.cleared[key] && it.rates[sp] > 0) c.rates[key] = it.rates[sp]; });
    });
    c.pkInit = clock();
  }
  // Demo data: Villa Sari Ubud (MTR-001, already on per-item special rates) is the Beta Partner Khusus.
  // Applied after the seed, so the orders recorded before keep their own prices (PSP-11, PSP-44).
  function applyPSP(st) {
    var keep = S; S = st;
    (D.PARTNER_KHUSUS || []).forEach(function (id) {
      var c = by(st.customers, 'id', id); if (!c || c.type !== 'mitra' || c.pk) return;
      c.pk = true; initKhusus(c);
      (st.audit = st.audit || []).unshift({ at: clock(), by: 'system', ev: 'POS.PARTNER_KHUSUS', ref: id, d: { init: 'harga master', vis: M.VIS_DEFAULT } });
    });
    st.psp = 1; S = keep || st;
  }
  // setPartnerVis(ctx, partnerId, level, key, show): SHOW / HIDE for one menu (cat), item (code) or service (code|speed).
  M.setPartnerVis = function (ctx, id, level, key, show) {
    if (!can(ctx, 'pos.price.edit')) return deny();
    var c = M.customer(id); if (!c || c.type !== 'mitra') return bad('notfound', M.MSG.notfound);
    if (!M.isKhusus(c)) return bad('not_khusus', L('SHOW / HIDE hanya untuk Partner Khusus.', 'SHOW / HIDE is only for Partner Khusus.'));
    if (M.VIS_LEVELS.indexOf(level) < 0) return bad('level', M.MSG.invalid);
    var ok = level === 'menu' ? !!D.CATS[key] : level === 'item' ? !!M.item(key) && key !== D.STAFF_ITEM : (function () { var a = String(key).split('|'); return !!M.item(a[0]) && a[0] !== D.STAFF_ITEM && !!D.SPEEDS[a[1]]; })();
    if (!ok) return bad('key', M.MSG.invalid);
    pspCfg(c);
    var from = M.visOf(c, level, key), to = show ? 'show' : 'hide';
    if (from === to) return { ok: true, customer: c, same: true };
    c.vis[level][key] = to;
    audit(ctx, 'POS.PARTNER_VIS', id, { level: level, key: key, from: from, to: to }); save();
    return { ok: true, customer: c, vis: to };
  };

  /* ---------- Customer categories (JF-FIX-CUST-004 / JF-NP-CUST-002, CRA-01..28) ----------
     Four types, nine categories (Google Sheet "Modul" › Customer). No second master: the category is read from the
     POS customer record (type, member tier, partner category). Member 10/15/20 % = the existing tiers (labels kept in
     history); Partner 20/25/30 % = standard price minus the partner discount; Partner Khusus = special price only
     (JF-FIX-CUST-005); Staff = special price (only Signature Kiloan Staff has a tariff today).
     Every category change goes to the category log (prev, new, effective time, actor, source, reference). */
  M.CATEGORIES = {
    direct: { k: 'direct', type: 'direct', pct: 0, pricing: 'standard', n: L('Direct', 'Direct') },
    member10: { k: 'member10', type: 'member', pct: 10, pricing: 'discount', tier: 'silver', n: L('Member 10%', 'Member 10%') },
    member15: { k: 'member15', type: 'member', pct: 15, pricing: 'discount', tier: 'gold', n: L('Member 15%', 'Member 15%') },
    member20: { k: 'member20', type: 'member', pct: 20, pricing: 'discount', tier: 'platinum', n: L('Member 20%', 'Member 20%') },
    partner20: { k: 'partner20', type: 'partner', pct: 20, pricing: 'discount', n: L('Partner 20%', 'Partner 20%') },
    partner25: { k: 'partner25', type: 'partner', pct: 25, pricing: 'discount', n: L('Partner 25%', 'Partner 25%') },
    partner30: { k: 'partner30', type: 'partner', pct: 30, pricing: 'discount', n: L('Partner 30%', 'Partner 30%') },
    partner_khusus: { k: 'partner_khusus', type: 'partner', pct: 0, pricing: 'special', n: L('Partner Khusus', 'Partner Khusus') },
    staff: { k: 'staff', type: 'staff', pct: 0, pricing: 'special', n: L('Staff', 'Staff') }
  };
  M.CATEGORY_ORDER = ['direct', 'member10', 'member15', 'member20', 'partner20', 'partner25', 'partner30', 'partner_khusus', 'staff'];
  M.CUST_TYPES = { direct: L('Direct', 'Direct'), member: L('Member', 'Member'), partner: L('Partner', 'Partner'), staff: L('Staff', 'Staff') };
  M.CAT_SOURCES = { registration: L('Registrasi mandiri', 'Self registration'), manual: L('Admin', 'Admin'), migration: L('Migrasi data demo', 'Demo data migration'), system: L('Sistem', 'System') };
  M.tierCategory = function (tier) { var k = M.CATEGORY_ORDER.filter(function (x) { return M.CATEGORIES[x].tier === tier; })[0]; return k || null; };
  // categoryOf(customer) → { k, n, type, pct, pricing, note? }. An expired member pays standard prices (existing rule,
  // CRA-D05 kept) and shows as Direct with a note; a partner without a mapped category is shown as such, never guessed.
  M.categoryOf = function (c, at) {
    var C9 = M.CATEGORIES;
    function out(k, note) { return Object.assign({}, C9[k], note ? { note: note } : {}); }
    if (!c) return out('direct');
    if (c.type === 'member') {
      var mk = M.tierCategory(c.tier);
      if (mk && M.memberActive(c, at)) return out(mk);
      return out('direct', L('Member berakhir · harga standar', 'Membership ended · standard price'));
    }
    if (c.type === 'mitra') {
      if (c.pk) return out('partner_khusus');
      if (c.pcat && C9[c.pcat]) return out(c.pcat);
      return { k: 'partner_unmapped', type: 'partner', pct: c.disc || 0, pricing: 'legacy', n: L('Partner (belum dipetakan · diskon ' + (c.disc || 0) + '%)', 'Partner (not mapped · ' + (c.disc || 0) + '% discount)') };
    }
    if (c.type === 'staf') return c.status === 'active' ? out('staff') : out('direct', L('Status staf nonaktif · harga standar', 'Staff status inactive · standard price'));
    return out('direct');
  };
  function logCat(ctx, c, from, to, src, ref, reason) {
    if (from === to) return null;
    var st = load(), row = { at: clock(), cus: c.id, from: from, to: to, by: ctx ? who(ctx) : 'system', src: src, ref: ref || null, reason: reason || null };
    (st.catlog = st.catlog || []).unshift(row);
    audit(ctx, 'CUST.CATEGORY_CHANGE', c.id, { from: from, to: to, src: src, ref: ref || null });
    return row;
  }
  M.categoryLog = function (cusId) { return (load().catlog || []).filter(function (r) { return !cusId || r.cus === cusId; }); };
  // Public self-registration (CRA-06/07): creates the Direct customer only. Nothing in the input can choose a
  // category, a discount or a type. Called by the registration engine (JFCRA) after the account is verified.
  M.createDirect = function (o, ref) {
    o = o || {};
    var n = String(o.n || '').trim(), wa = normWa(o.wa);
    if (n.length < 2 || !/^0\d{8,13}$/.test(wa)) return bad('invalid', M.MSG.invalid);
    var match = M.findByWa(wa); if (match) return bad('wa_dup', L('Nomor WhatsApp ini sudah terdaftar.', 'This WhatsApp number is already registered.'), { match: match.id });
    var c = { id: nextId('CUS-', 'umum'), type: 'umum', n: n, wa: wa, outlet: o.outlet || 'PL-01', created: clock(), src: 'registration' };
    load().customers.push(c);
    audit(null, 'POS.CUS_ADD', c.id, { type: 'umum', src: 'registration', ref: ref || null });
    logCat(null, c, null, 'direct', 'registration', ref, null);
    save();
    return { ok: true, customer: c };
  };
  // setPartnerCategory(ctx, partnerId, cat, reason): Admin (pos.price.edit) sets Partner 20/25/30 % or Partner Khusus.
  // Switching never deletes the stored special prices or SHOW / HIDE settings; they simply stop applying.
  M.setPartnerCategory = function (ctx, id, cat, reason) {
    if (!can(ctx, 'pos.price.edit')) return deny();
    var c = M.customer(id); if (!c || c.type !== 'mitra') return bad('notfound', M.MSG.notfound);
    var C9 = M.CATEGORIES[cat]; if (!C9 || C9.type !== 'partner') return bad('pcat', L('Pilih kategori partner.', 'Choose the partner category.'), { errors: { pcat: L('Pilih kategori.', 'Choose a category.') } });
    reason = String(reason || '').trim(); if (!reason) return bad('reason', L('Isi alasan perubahan kategori.', 'Enter the reason for the category change.'), { errors: { reason: L('Alasan wajib diisi.', 'A reason is required.') } });
    var prev = M.categoryOf(c).k; if (prev === cat) return bad('same', L('Kategori sama dengan sebelumnya.', 'The category is unchanged.'));
    c.pcat = cat; c.disc = C9.pct;
    if (cat === 'partner_khusus') { c.pk = true; if (!c.pkInit) initKhusus(c); } else c.pk = false;
    audit(ctx, 'POS.PARTNER_CATEGORY', id, { from: prev, to: cat, reason: reason });
    logCat(ctx, c, prev, cat, 'manual', null, reason); save();
    return { ok: true, customer: c };
  };
  // Demo data migration (M-1): the Beta partners get their Partner category once.
  function applyCRA(st) {
    var keep = S; S = st;
    Object.keys(D.PARTNER_CATEGORY || {}).forEach(function (id) {
      var c = by(st.customers, 'id', id), cat = D.PARTNER_CATEGORY[id], C9 = M.CATEGORIES[cat]; if (!c || c.type !== 'mitra' || c.pcat || !C9) return;
      var prev = M.categoryOf(c).k;
      c.pcat = cat; c.disc = C9.pct; if (cat === 'partner_khusus') { c.pk = true; if (!c.pkInit) initKhusus(c); }
      if (prev !== cat) { var row = { at: clock(), cus: id, from: prev, to: cat, by: 'system', src: 'migration', ref: 'JF-FIX-CUST-004 M-1', reason: null }; (st.catlog = st.catlog || []).unshift(row); (st.audit = st.audit || []).unshift({ at: clock(), by: 'system', ev: 'CUST.CATEGORY_CHANGE', ref: id, d: { from: prev, to: cat, src: 'migration' } }); }
    });
    st.cra = 1; S = keep || st;
  }

  /* ---------- Pricing ---------- */
  // priceFor(customer, itemCode, speed, atMs) → { ok, base, price, rule, pct }
  M.priceFor = function (c, code, speed, at) {
    var it = M.item(code); if (!it) return bad('item', L('Item tidak dikenal.', 'Unknown item.'));
    if (!D.SPEEDS[speed]) return bad('speed', L('Pilih jenis pengerjaan.', 'Choose a speed.'));
    var base = it.rates[speed];
    if (code === D.STAFF_ITEM) {
      if (!M.staffActive(c)) return bad('staff_only', L('Layanan Staff hanya untuk staf aktif Jaens Enterprises.', 'The Staff service is only for active Jaens Enterprises staff.'));
      return { ok: true, base: D.STAFF_RATE, price: D.STAFF_RATE, rule: 'staff', pct: 0 };
    }
    if (M.isKhusus(c)) {
      var av = M.availability(c, code, speed);
      if (!av.ok) return bad('unavailable', M.UNAVAIL, { reason: av.reason });
      return { ok: true, base: base, price: c.rates[code + '|' + speed], rule: 'mitra-rate', pct: 0 };
    }
    var pc = c && c.type === 'mitra' && c.pcat && M.CATEGORIES[c.pcat];
    if (pc && pc.pricing === 'discount') return { ok: true, base: base, price: base * (100 - pc.pct) / 100, rule: 'mitra-disc', pct: pc.pct };
    if (c && c.type === 'mitra') {
      var sp = c.rates && c.rates[code + '|' + speed];
      if (sp != null) return { ok: true, base: base, price: sp, rule: 'mitra-rate', pct: 0 };
      if (c.disc) return { ok: true, base: base, price: base * (100 - c.disc) / 100, rule: 'mitra-disc', pct: c.disc };
    }
    if (M.memberActive(c, at)) { var pct = D.TIERS[c.tier].pct; return { ok: true, base: base, price: base * (100 - pct) / 100, rule: 'member', pct: pct }; }
    return { ok: true, base: base, price: base, rule: 'std', pct: 0 };
  };
  M.RULES = { std: L('Harga umum', 'Standard price'), member: L('Diskon member', 'Member discount'), 'mitra-rate': L('Tarif khusus mitra', 'Partner special rate'), 'mitra-disc': L('Diskon mitra', 'Partner discount'), staff: L('Layanan Staff', 'Staff service') };
  // quote(customerId, lines[{item, qty, speed}]) → priced lines + totals, or errors per line.
  M.quote = function (cusId, lines, at) {
    var c = M.customer(cusId); at = at == null ? clock() : at;
    var out = [], errors = {};
    (lines || []).forEach(function (l, i) {
      var it = M.item(l.item), qty = Number(l.qty);
      if (!it) { errors['item' + i] = L('Pilih item atau layanan.', 'Choose an item or service.'); return; }
      if (!it.active) { errors['item' + i] = L(it.n + ' sudah nonaktif.', it.n + ' is inactive.'); return; }
      if (!(qty > 0) || (it.unit === 'pcs' && qty % 1) || (it.unit === 'kg' && Math.abs(Math.round(qty * 10) - qty * 10) > 1e-9)) { errors['qty' + i] = it.unit === 'pcs' ? L('Jumlah harus bilangan bulat lebih dari 0.', 'The quantity must be a whole number above 0.') : L('Berat harus lebih dari 0 (maks. 1 desimal).', 'The weight must be above 0 (max. 1 decimal).'); return; }
      var pr = M.priceFor(c, l.item, l.speed || 'reg', at);
      if (!pr.ok) { errors['item' + i] = pr.msg; return; }
      var sp = l.speed || 'reg';
      out.push({ item: it.code, n: it.n, cat: it.cat, unit: it.unit, qty: qty, speed: sp, base: pr.base, price: pr.price, rule: pr.rule, pct: pr.pct,
        gross: r0(pr.base * qty), amount: r0(pr.price * qty), due: at + M.dueHours(it, sp) * 36e5 });
    });
    var sub = out.reduce(function (a, l) { return a + l.gross; }, 0), total = out.reduce(function (a, l) { return a + l.amount; }, 0);
    return { ok: !Object.keys(errors).length && out.length > 0, lines: out, subtotal: sub, discount: sub - total, total: total, errors: errors, due: out.reduce(function (a, l) { return Math.max(a, l.due); }, 0) };
  };

  /* NP-JFRESH-CASHIER-001 v1.1 CR-05: Signature Kiloan "Daftar Cucian" (Listing Soil) at the counter. Pieces are only
     listed (item + qty), never priced, never a minimum, and never change the order total. Eligible items follow the
     existing soil rule (active linen & garment, or D.SOIL_ELIGIBLE once the PIC sets it — CD-10). Optional at the
     counter: Receiving & Sorting stays the step where the listing is completed. */
  M.soilItems = function () {
    var el = D.SOIL_ELIGIBLE, items = load().items;
    return Object.keys(items).map(function (k) { return items[k]; }).filter(function (it) { return it.active && !it.legacy && (it.cat === 'linen' || it.cat === 'garment') && (!el || el.indexOf(it.code) >= 0); });
  };
  function soilOf(list) {
    var ok = {}; M.soilItems().forEach(function (it) { ok[it.code] = it; });
    var by = {};
    (Array.isArray(list) ? list : []).forEach(function (x) { var it = x && ok[x.item], n = Math.round(Number(x && x.qty)); if (it && n > 0) by[it.code] = (by[it.code] || 0) + n; });
    return Object.keys(by).map(function (k) { return { item: k, n: ok[k].n, qty: by[k] }; });
  }
  M.soilOf = soilOf;

  /* ---------- Orders & payments ---------- */
  M.receiptsOf = function (orderId) { return load().receipts.filter(function (r) { return r.order === orderId; }); };
  M.paidOf = function (o) { return M.receiptsOf(o.id).reduce(function (a, r) { return a + r.amt; }, 0); };
  M.payInfo = function (o) {
    var paid = M.paidOf(o), rest = Math.max(0, o.total - paid);
    return { paid: paid, rest: rest, st: rest <= 0 ? 'lunas' : paid > 0 ? 'dp' : 'belum' };
  };
  M.activeInvoiceOf = function (orderId) { return load().invoices.filter(function (iv) { return (iv.st === 'draft' || iv.st === 'issued') && iv.lines.some(function (l) { return l.order === orderId; }); })[0] || null; };
  M.order = function (id) { return by(load().orders, 'id', id); };
  M.orders = function (ctx, f) {
    f = f || {}; var outs = M.outletsOf(ctx), q = (f.q || '').toLowerCase();
    return load().orders.filter(function (o) {
      if (outs.indexOf(o.outlet) < 0) return false;
      if (f.outlet && o.outlet !== f.outlet) return false;
      if (f.st && o.st !== f.st) return false;
      if (f.pay && M.payInfo(o).st !== f.pay) return false;
      if (f.open && M.payInfo(o).st === 'lunas') return false;
      if (f.cus && o.cus !== f.cus) return false;
      if (f.from && dayKey(o.at) < f.from) return false;
      if (f.to && dayKey(o.at) > f.to) return false;
      if (q) { var c = M.customer(o.cus); if ((o.id + ' ' + (c ? c.n + ' ' + c.wa : '')).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    }).sort(function (a, b) { return b.at - a.at; });
  };
  function receipt(ctx, o, amt, method, kind, inv) {
    var r = { id: nextId('RCP-', 'rcp'), order: o.id, outlet: o.outlet, cus: o.cus, amt: amt, method: method, kind: kind, inv: inv || null, at: clock(), by: who(ctx) };
    load().receipts.push(r); return r;
  }
  // Commission forms once, when a partner order becomes fully paid.
  function formCommission(o) {
    var c = M.customer(o.cus); if (!c || c.type !== 'mitra' || o.commAt || M.payInfo(o).st !== 'lunas') return;
    o.comm = r0(o.total * (c.comm || 0) / 100); o.commAt = clock();
  }
  function newOrderNo(outlet) { var k = dayKey(clock()).replace(/-/g, '').slice(2), s = load(); s.seq['ord' + k] = (s.seq['ord' + k] || 0) + 1; return 'JF' + (outlet === 'PL-02' ? 'G' : 'U') + k + '-' + String(s.seq['ord' + k]).padStart(3, '0'); }
  /* createOrder(ctx, { cus, outlet?, lines, note, pay: { mode: lunas|dp|nanti, method, amt } }, key) */
  M.createOrder = function (ctx, o, key) {
    o = o || {}; var pay = o.pay || { mode: 'nanti' };
    if (!can(ctx, 'pos.order.create')) return deny();
    if (pay.mode !== 'nanti' && !can(ctx, 'pos.pay')) return deny();
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef, order: M.order(dupRef) });
    var errors = {}, c = M.customer(o.cus);
    if (!c) errors.cus = L('Pilih pelanggan.', 'Choose a customer.');
    var outlet = o.outlet || (ctx.allPlants && ctx.plant === '*' ? null : ctx.plant);
    if (!outlet) errors.outlet = L('Pilih outlet.', 'Choose the outlet.');
    else if (!M.outletOk(ctx, outlet)) return bad('scope', M.MSG.scope);
    if (!o.lines || !o.lines.length) errors.lines = L('Tambahkan minimal satu baris item atau layanan.', 'Add at least one item or service line.');
    var q = c ? M.quote(c.id, o.lines) : null;
    if (q) Object.keys(q.errors).forEach(function (k) { errors[k] = q.errors[k]; });
    if (!M.METHODS[pay.method] && pay.mode !== 'nanti') errors.method = L('Pilih metode bayar.', 'Choose the payment method.');
    var amt = pay.mode === 'lunas' ? (q ? q.total : 0) : Number(pay.amt);
    if (pay.mode === 'dp' && q && !(amt > 0 && amt < q.total && amt % 1 === 0)) errors.amt = L('DP harus lebih dari 0 dan kurang dari total.', 'The deposit must be above 0 and below the total.');
    if (['lunas', 'dp', 'nanti'].indexOf(pay.mode) < 0) errors.mode = L('Pilih cara bayar.', 'Choose how to pay.');
    if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors });
    q.lines.forEach(function (l, i) { if (l.unit !== 'kg') return; var sl = soilOf((o.lines[i] || {}).soil); if (sl.length) l.soil = sl; });
    var ord = { id: newOrderNo(outlet), outlet: outlet, cus: c.id, ctype: c.type, at: clock(), by: who(ctx), lines: q.lines, subtotal: q.subtotal, discount: q.discount, total: q.total,
      due: q.due, note: String(o.note || '').trim(), st: 'diterima', terms: pay.mode === 'nanti' ? (c.type === 'mitra' ? 'termin' : 'pickup') : 'now', hist: [{ st: 'diterima', at: clock(), by: who(ctx) }] };
    load().orders.push(ord);
    var rc = null;
    if (pay.mode !== 'nanti') { rc = receipt(ctx, ord, amt, pay.method, pay.mode === 'lunas' ? 'lunas' : 'dp'); formCommission(ord); }
    mark(key, ord.id); audit(ctx, 'POS.ORDER', ord.id, { total: ord.total, pay: pay.mode }); save();
    return { ok: true, order: ord, receipt: rc };
  };
  /* pay(ctx, orderId, { amt, method }, key): DP or settlement on the same order number. */
  M.pay = function (ctx, id, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.pay')) return deny();
    var ord = M.order(id); if (!ord) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, ord.outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var iv = M.activeInvoiceOf(id); if (iv) return bad('in_invoice', L('Pesanan ini ada di faktur ' + iv.id + '. Catat pembayaran lewat invoice.', 'This order is on invoice ' + iv.id + '. Record the payment on the invoice.'), { inv: iv.id });
    var pi = M.payInfo(ord), amt = Number(o.amt);
    if (pi.rest <= 0) return bad('paid', L('Pesanan ini sudah lunas.', 'This order is already paid.'));
    var errors = {};
    if (!M.METHODS[o.method]) errors.method = L('Pilih metode bayar.', 'Choose the payment method.');
    if (!(amt > 0) || amt % 1) errors.amt = L('Isi nominal lebih dari 0.', 'Enter an amount above 0.');
    else if (amt > pi.rest) errors.amt = L('Nominal melebihi sisa tagihan.', 'The amount is more than what is left to pay.');
    if (Object.keys(errors).length) return bad(errors.amt && amt > pi.rest ? 'over' : 'invalid', M.MSG.invalid, { errors: errors });
    var rc = receipt(ctx, ord, amt, o.method, amt === pi.rest ? 'lunas' : 'dp');
    formCommission(ord); mark(key, rc.id); audit(ctx, 'POS.PAY', ord.id, { amt: amt, method: o.method }); save();
    return { ok: true, receipt: rc, order: ord, info: M.payInfo(ord) };
  };
  M.canHandover = function (ord) { var c = M.customer(ord.cus); return ord.st === 'siap' && (M.payInfo(ord).st === 'lunas' || (c && c.type === 'mitra')); };
  M.handover = function (ctx, id, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.handover')) return deny();
    var ord = M.order(id); if (!ord) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, ord.outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    if (ord.st !== 'siap') return bad('state', L('Pesanan belum siap diserahkan.', 'The order is not ready for handover.'));
    if (!M.canHandover(ord)) return bad('unpaid', L('Pesanan belum lunas. Terima pelunasan dulu.', 'The order is not paid yet. Take the settlement first.'));
    var recv = String(o.recv || '').trim(); if (recv.length < 2) return bad('invalid', M.MSG.invalid, { errors: { recv: L('Isi nama penerima.', 'Enter the receiver name.') } });
    ord.st = 'diserahkan'; ord.handover = { recv: recv, bags: Number(o.bags) || null, at: clock(), by: who(ctx), paySt: M.payInfo(ord).st };
    ord.hist.push({ st: 'diserahkan', at: clock(), by: who(ctx) });
    mark(key, ord.id); audit(ctx, 'POS.HANDOVER', ord.id, { recv: recv }); save();
    return { ok: true, order: ord };
  };

  /* ---------- Partner invoices ---------- */
  M.invoice = function (id) { return by(load().invoices, 'id', id); };
  M.invoices = function (ctx, f) {
    f = f || {}; var outs = M.outletsOf(ctx);
    return load().invoices.filter(function (iv) { return outs.indexOf(iv.outlet) >= 0 && (!f.outlet || iv.outlet === f.outlet) && (!f.st || iv.st === f.st) && (!f.cus || iv.cus === f.cus); }).sort(function (a, b) { return b.at - a.at; });
  };
  M.invPaid = function (iv) { return load().receipts.filter(function (r) { return r.inv === iv.id; }).reduce(function (a, r) { return a + r.amt; }, 0); };
  M.invOpen = function (iv) { return iv.st === 'cancelled' ? 0 : Math.max(0, iv.total - M.invPaid(iv)); };
  // Orders of one partner that can go on a new invoice: open balance, not on an active invoice.
  M.billable = function (ctx, cusId) {
    return M.orders(ctx, { cus: cusId }).filter(function (o) { return M.payInfo(o).rest > 0 && !M.activeInvoiceOf(o.id); }).sort(function (a, b) { return a.at - b.at; });
  };
  function dueFrom(c, fromMs) {
    var t = c.termin || { kind: 'days', v: 0 };
    if (t.kind === 'date') { var d = new Date(fromMs); var x = new Date(d.getFullYear(), d.getMonth(), t.v); if (x.getTime() <= dayStart(dayKey(fromMs))) x = new Date(d.getFullYear(), d.getMonth() + 1, t.v); return dayKey(x.getTime()); }
    return addDays(dayKey(fromMs), t.v || 0);
  }
  M.dueFrom = dueFrom;
  M.createInvoice = function (ctx, cusId, ids, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.invoice')) return deny();
    var c = M.customer(cusId); if (!c || c.type !== 'mitra') return bad('cus', L('Pilih mitra.', 'Choose a partner.'));
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    if (!ids || !ids.length) return bad('none', L('Centang minimal satu pesanan.', 'Tick at least one order.'));
    var lines = [], outlet = null;
    for (var i = 0; i < ids.length; i++) {
      var ord = M.order(ids[i]);
      if (!ord) return bad('notfound', M.MSG.notfound);
      if (ord.cus !== cusId) return bad('mixed', L('Semua pesanan harus dari mitra yang sama.', 'Every order must belong to the same partner.'));
      if (!M.outletOk(ctx, ord.outlet)) return bad('scope', M.MSG.scope);
      var act = M.activeInvoiceOf(ord.id); if (act) return bad('in_invoice', L('Pesanan ' + ord.id + ' sudah ada di invoice ' + act.id + '.', 'Order ' + ord.id + ' is already on invoice ' + act.id + '.'), { inv: act.id });
      var pi = M.payInfo(ord); if (pi.rest <= 0) return bad('paid', L('Pesanan ' + ord.id + ' sudah lunas.', 'Order ' + ord.id + ' is already paid.'));
      if (outlet && ord.outlet !== outlet) return bad('outlet', L('Pesanan harus dari outlet yang sama.', 'Orders must come from the same outlet.'));
      outlet = ord.outlet;
      lines.push({ order: ord.id, date: dayKey(ord.at), total: ord.total, dp: pi.paid, open: pi.rest });
    }
    if (o.due && !/^\d{4}-\d{2}-\d{2}$/.test(o.due)) return bad('due', L('Tanggal jatuh tempo tidak valid.', 'Invalid due date.'));
    var iv = { id: nextId('INV-POS-', 'inv'), cus: cusId, outlet: outlet, at: clock(), by: who(ctx), lines: lines, total: lines.reduce(function (a, l) { return a + l.open; }, 0), due: o.due || null, st: 'draft' };
    load().invoices.push(iv); mark(key, iv.id); audit(ctx, 'POS.INV_DRAFT', iv.id, { orders: ids.length, total: iv.total }); save();
    return { ok: true, invoice: iv };
  };
  M.issueInvoice = function (ctx, id) {
    if (!can(ctx, 'pos.invoice')) return deny();
    var iv = M.invoice(id); if (!iv) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, iv.outlet)) return bad('scope', M.MSG.scope);
    if (iv.st !== 'draft') return bad('state', L('Hanya draft yang bisa diterbitkan.', 'Only a draft can be issued.'));
    iv.st = 'issued'; iv.issuedAt = clock(); if (!iv.due) iv.due = dueFrom(M.customer(iv.cus), clock());
    audit(ctx, 'POS.INV_ISSUE', iv.id); save(); return { ok: true, invoice: iv };
  };
  M.cancelInvoice = function (ctx, id, reason) {
    if (!can(ctx, 'pos.invoice')) return deny();
    var iv = M.invoice(id); if (!iv) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, iv.outlet)) return bad('scope', M.MSG.scope);
    if (iv.st === 'paid' || iv.st === 'cancelled' || M.invPaid(iv) > 0) return bad('state', L('Faktur yang sudah dibayar tidak bisa dibatalkan.', 'An invoice with payments cannot be cancelled.'));
    if (String(reason || '').trim().length < 3) return bad('invalid', M.MSG.invalid, { errors: { reason: L('Tulis alasan.', 'Write a reason.') } });
    iv.st = 'cancelled'; iv.cancel = { at: clock(), by: who(ctx), reason: String(reason).trim() };
    audit(ctx, 'POS.INV_CANCEL', iv.id); save(); return { ok: true, invoice: iv };
  };
  M.payInvoice = function (ctx, id, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.pay')) return deny();
    var iv = M.invoice(id); if (!iv) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, iv.outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    if (iv.st !== 'issued') return bad('state', L('Terbitkan faktur dulu sebelum mencatat pembayaran.', 'Issue the invoice before recording a payment.'));
    var open = M.invOpen(iv), amt = Number(o.amt), errors = {};
    if (!M.METHODS[o.method]) errors.method = L('Pilih metode bayar.', 'Choose the payment method.');
    if (!(amt > 0) || amt % 1) errors.amt = L('Isi nominal lebih dari 0.', 'Enter an amount above 0.');
    else if (amt > open) errors.amt = L('Nominal melebihi saldo faktur.', 'The amount is more than the invoice balance.');
    if (Object.keys(errors).length) return bad(amt > open ? 'over' : 'invalid', M.MSG.invalid, { errors: errors });
    var left = amt, made = [];
    iv.lines.forEach(function (l) {
      if (left <= 0) return; var ord = M.order(l.order), rest = M.payInfo(ord).rest; if (rest <= 0) return;
      var a = Math.min(rest, left); made.push(receipt(ctx, ord, a, o.method, 'invoice', iv.id)); left -= a; formCommission(ord);
    });
    if (M.invOpen(iv) <= 0) { iv.st = 'paid'; iv.paidAt = clock(); }
    mark(key, made.length ? made[0].id : iv.id); audit(ctx, 'POS.INV_PAY', iv.id, { amt: amt, method: o.method }); save();
    return { ok: true, invoice: iv, receipts: made };
  };

  /* ---------- Cash: drawer, petty cash, deposits, requests, expenses, closing ---------- */
  function onDay(list, outlet, day) { return list.filter(function (x) { return x.outlet === outlet && dayKey(x.at) === day; }); }
  function sum(list, f) { return list.reduce(function (a, x) { return a + (f ? f(x) : x.amt); }, 0); }
  M.closeOf = function (outlet, day) { return load().closes.filter(function (c) { return c.outlet === outlet && c.day === day; })[0] || null; };
  // drawer(outlet, day) → the POS drawer balance for that day (NV formula) plus non-cash and petty cash.
  M.drawer = function (outlet, day) {
    var s = load(); day = day || M.today();
    var start = s.start, opening = (s.opening[outlet] || {}).laci || 0, kecil = (s.opening[outlet] || {}).kecil || 0;
    var res = null;
    for (var k = start; k <= day; k = addDays(k, 1)) {
      var rc = onDay(s.receipts, outlet, k);
      var cashIn = sum(rc.filter(function (r) { return r.method === 'cash'; }));
      var reqs = s.requests.filter(function (r) { return r.outlet === outlet && r.st === 'disbursed' && dayKey(r.paidAt) === k; });
      var fundIn = sum(reqs.filter(function (r) { return r.target === 'laci'; })), kecilIn = sum(reqs.filter(function (r) { return r.target === 'kecil'; }));
      var dep = sum(onDay(s.deposits, outlet, k));
      var exps = onDay(s.expenses, outlet, k), expLaci = sum(exps.filter(function (e) { return e.source === 'laci'; })), expKecil = sum(exps.filter(function (e) { return e.source === 'kecil'; }));
      var refund = 0;
      var pos = opening + cashIn + fundIn - dep - expLaci - refund;
      kecil = kecil + kecilIn - expKecil;
      var cl = M.closeOf(outlet, k);
      res = { outlet: outlet, day: k, opening: opening, cashIn: cashIn, fundIn: fundIn, deposits: dep, expLaci: expLaci, refund: refund, pos: pos,
        qris: sum(rc.filter(function (r) { return r.method === 'qris'; })), transfer: sum(rc.filter(function (r) { return r.method === 'transfer'; })), kecil: kecil, kecilIn: kecilIn, expKecil: expKecil, close: cl };
      opening = cl ? cl.physical : pos;
    }
    return res || { outlet: outlet, day: day, opening: opening, cashIn: 0, fundIn: 0, deposits: 0, expLaci: 0, refund: 0, pos: opening, qris: 0, transfer: 0, kecil: kecil, kecilIn: 0, expKecil: 0, close: null };
  };
  M.closeDay = function (ctx, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.cash')) return deny();
    var outlet = o.outlet || M.outletsOf(ctx)[0]; if (!M.outletOk(ctx, outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var day = o.day || M.today();
    if (day > M.today()) return bad('future', L('Tidak bisa menutup kas untuk tanggal yang belum terjadi.', 'You cannot close a day that has not happened yet.'));
    if (M.closeOf(outlet, day)) return bad('closed', L('Kas tanggal ini sudah ditutup.', 'This day is already closed.'));
    var phys = Number(o.physical), errors = {};
    if (!(phys >= 0) || phys % 1 || o.physical === '' || o.physical == null) errors.physical = L('Isi jumlah uang fisik di laci.', 'Enter the physical cash in the drawer.');
    var dr = M.drawer(outlet, day), diff = phys - dr.pos;
    if (!errors.physical && diff !== 0 && String(o.note || '').trim().length < 3) errors.note = L('Ada selisih. Tulis keterangannya.', 'There is a difference. Write the reason.');
    if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors, diff: diff });
    var cl = { id: nextId('TK-', 'close'), outlet: outlet, day: day, opening: dr.opening, cashIn: dr.cashIn, fundIn: dr.fundIn, deposits: dr.deposits, expLaci: dr.expLaci, refund: dr.refund, pos: dr.pos, physical: phys, diff: diff,
      qris: dr.qris, transfer: dr.transfer, kecil: dr.kecil, note: String(o.note || '').trim(), at: clock(), by: who(ctx) };
    load().closes.push(cl); mark(key, cl.id); audit(ctx, 'POS.CLOSE', cl.id, { diff: diff }); save();
    return { ok: true, close: cl };
  };
  function closedGuard(outlet, atMs) { return M.closeOf(outlet, dayKey(atMs)) ? bad('closed', L('Kas hari ini sudah ditutup. Catat di hari berikutnya.', 'Today\'s cash is already closed. Record it on the next day.')) : null; }
  M.deposits = function (ctx) { var outs = M.outletsOf(ctx); return load().deposits.filter(function (x) { return outs.indexOf(x.outlet) >= 0; }).sort(function (a, b) { return b.at - a.at; }); };
  M.deposit = function (ctx, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.cash')) return deny();
    var outlet = o.outlet || M.outletsOf(ctx)[0]; if (!M.outletOk(ctx, outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var g = closedGuard(outlet, clock()); if (g) return g;
    var amt = Number(o.amt), bal = M.drawer(outlet, M.today()).pos;
    if (!(amt > 0) || amt % 1) return bad('invalid', M.MSG.invalid, { errors: { amt: L('Isi nominal lebih dari 0.', 'Enter an amount above 0.') } });
    if (amt > bal) return bad('over', M.MSG.invalid, { errors: { amt: L('Melebihi saldo laci.', 'More than the drawer balance.') } });
    var d = { id: nextId('STR-', 'dep'), outlet: outlet, amt: amt, to: 'bank', note: String(o.note || '').trim(), proof: !!o.proof, at: clock(), by: who(ctx), st: 'pending' };
    load().deposits.push(d); mark(key, d.id); audit(ctx, 'POS.DEPOSIT', d.id, { amt: amt }); save();
    return { ok: true, deposit: d };
  };
  M.verifyDeposit = function (ctx, id) {
    if (!can(ctx, 'pos.cash.approve')) return deny();
    var d = by(load().deposits, 'id', id); if (!d) return bad('notfound', M.MSG.notfound);
    if (d.st !== 'pending') return bad('state', L('Setoran ini sudah diverifikasi.', 'This deposit is already verified.'));
    if (d.by === who(ctx)) return bad('self', L('Pembuat setoran tidak boleh memverifikasi sendiri.', 'The maker cannot verify their own deposit.'));
    d.st = 'verified'; d.vAt = clock(); d.vBy = who(ctx); audit(ctx, 'POS.DEPOSIT_OK', d.id); save(); return { ok: true, deposit: d };
  };
  M.requests = function (ctx) { var outs = M.outletsOf(ctx); return load().requests.filter(function (x) { return outs.indexOf(x.outlet) >= 0; }).sort(function (a, b) { return b.at - a.at; }); };
  M.requestCash = function (ctx, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.cash')) return deny();
    var outlet = o.outlet || M.outletsOf(ctx)[0]; if (!M.outletOk(ctx, outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var amt = Number(o.amt), errors = {};
    if (!(amt > 0) || amt % 1) errors.amt = L('Isi nominal lebih dari 0.', 'Enter an amount above 0.');
    if (!M.TARGETS[o.target]) errors.target = L('Pilih tujuan dana.', 'Choose where the money goes.');
    if (String(o.purpose || '').trim().length < 3) errors.purpose = L('Tulis keperluan.', 'Write the purpose.');
    if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors });
    var r = { id: nextId('PMK-', 'req'), outlet: outlet, amt: amt, target: o.target, purpose: String(o.purpose).trim(), at: clock(), by: who(ctx), st: 'pending' };
    load().requests.push(r); mark(key, r.id); audit(ctx, 'POS.CASH_REQ', r.id, { amt: amt }); save();
    return { ok: true, request: r };
  };
  M.decideRequest = function (ctx, id, ok, note) {
    if (!can(ctx, 'pos.cash.approve')) return deny();
    var r = by(load().requests, 'id', id); if (!r) return bad('notfound', M.MSG.notfound);
    if (r.st !== 'pending') return bad('state', L('Permintaan ini sudah diputuskan.', 'This request has already been decided.'));
    if (r.by === who(ctx)) return bad('self', L('Pengaju tidak boleh menyetujui sendiri.', 'The requester cannot approve their own request.'));
    if (!ok && String(note || '').trim().length < 3) return bad('invalid', M.MSG.invalid, { errors: { reason: L('Tulis alasan penolakan.', 'Write the rejection reason.') } });
    r.st = ok ? 'approved' : 'rejected'; r.dAt = clock(); r.dBy = who(ctx); r.dNote = String(note || '').trim();
    audit(ctx, ok ? 'POS.CASH_REQ_OK' : 'POS.CASH_REQ_NO', r.id); save(); return { ok: true, request: r };
  };
  M.disburse = function (ctx, id) {
    if (!can(ctx, 'pos.cash.approve')) return deny();
    var r = by(load().requests, 'id', id); if (!r) return bad('notfound', M.MSG.notfound);
    if (r.st !== 'approved') return bad('state', L('Hanya permintaan yang disetujui yang bisa dicairkan.', 'Only an approved request can be disbursed.'));
    var g = closedGuard(r.outlet, clock()); if (g) return g;
    r.st = 'disbursed'; r.paidAt = clock(); r.paidBy = who(ctx); audit(ctx, 'POS.CASH_REQ_PAID', r.id); save(); return { ok: true, request: r };
  };
  M.expenses = function (ctx, f) { f = f || {}; var outs = M.outletsOf(ctx); return load().expenses.filter(function (x) { return outs.indexOf(x.outlet) >= 0 && (!f.cat || x.cat === f.cat); }).sort(function (a, b) { return b.at - a.at; }); };
  M.addExpense = function (ctx, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.cash')) return deny();
    var outlet = o.outlet || M.outletsOf(ctx)[0]; if (!M.outletOk(ctx, outlet)) return bad('scope', M.MSG.scope);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var errors = {}, cat = o.cat, src = o.source, amt = Number(o.amt), bhp = null;
    if (!M.EXP_CATS[cat]) errors.cat = L('Pilih kategori.', 'Choose a category.');
    if (!M.SOURCES[src]) errors.source = L('Pilih sumber dana.', 'Choose the source of funds.');
    if (cat === 'bhp') {
      var qty = Number(o.qty), price = Number(o.price);
      if (String(o.bhpN || '').trim().length < 2) errors.bhpN = L('Isi nama barang.', 'Enter the item name.');
      if (!(qty > 0)) errors.qty = L('Jumlah lebih dari 0.', 'Quantity above 0.');
      if (!(price > 0) || price % 1) errors.price = L('Harga satuan lebih dari 0.', 'Unit price above 0.');
      amt = r0(qty * price);
      bhp = { n: String(o.bhpN || '').trim(), qty: qty, price: price, received: o.received ? qty : null };
    } else if (!(amt > 0) || amt % 1) errors.amt = L('Isi nominal lebih dari 0.', 'Enter an amount above 0.');
    if (String(o.note || '').trim().length < 3) errors.note = L('Tulis keterangan biaya.', 'Describe the expense.');
    if (Object.keys(errors).length) return bad('invalid', M.MSG.invalid, { errors: errors });
    if (src !== 'bank') { var g = closedGuard(outlet, clock()); if (g) return g; }
    var dr = M.drawer(outlet, M.today());
    if (src === 'laci' && amt > dr.pos) return bad('over', M.MSG.invalid, { errors: { amt: L('Melebihi saldo laci.', 'More than the drawer balance.') } });
    if (src === 'kecil' && amt > dr.kecil) return bad('over', M.MSG.invalid, { errors: { amt: L('Melebihi saldo kas kecil.', 'More than the petty cash balance.') } });
    var e = { id: nextId('BYA-', 'exp'), outlet: outlet, cat: cat, source: src, amt: amt, note: String(o.note).trim(), proof: !!o.proof, at: clock(), by: who(ctx), bhp: bhp };
    load().expenses.push(e);
    if (bhp && bhp.received != null) stockIn(ctx, e, bhp.received);
    mark(key, e.id); audit(ctx, 'POS.EXPENSE', e.id, { amt: amt, source: src }); save();
    return { ok: true, expense: e };
  };
  function stockIn(ctx, e, qty) { load().stock.push({ id: nextId('MUT-', 'mut'), kind: 'pembelian', ref: e.id, item: e.bhp.n, qty: qty, outlet: e.outlet, at: clock(), by: who(ctx) }); }
  M.stockOf = function (ref) { return load().stock.filter(function (m) { return m.ref === ref; }); };
  // Confirm the physical receipt of a BHP purchase once; the difference to the purchased quantity is kept.
  M.confirmBhp = function (ctx, id, qty, key) {
    if (!can(ctx, 'pos.cash')) return deny();
    var e = by(load().expenses, 'id', id); if (!e || !e.bhp) return bad('notfound', M.MSG.notfound);
    if (!M.outletOk(ctx, e.outlet)) return bad('scope', M.MSG.scope);
    if (e.bhp.received != null || used(key)) return bad('dup', L('Penerimaan barang ini sudah dicatat.', 'This goods receipt is already recorded.'));
    var q = Number(qty); if (!(q >= 0)) return bad('invalid', M.MSG.invalid, { errors: { qty: L('Isi jumlah fisik yang diterima.', 'Enter the physical quantity received.') } });
    e.bhp.received = q; e.bhp.diff = q - e.bhp.qty; e.bhp.rAt = clock(); e.bhp.rBy = who(ctx);
    if (q > 0) stockIn(ctx, e, q);
    mark(key, e.id); audit(ctx, 'POS.BHP_RECEIVE', e.id, { qty: q }); save();
    return { ok: true, expense: e };
  };

  /* ---------- Partner commission ---------- */
  M.commission = function (cusId, from, to) {
    var s = load(), open0 = (s.commOpening[cusId] || 0);
    var formed = s.orders.filter(function (o) { return o.cus === cusId && o.commAt; }), paid = s.commPaid.filter(function (p) { return p.cus === cusId; });
    function inP(ms) { var k = dayKey(ms); return (!from || k >= from) && (!to || k <= to); }
    function before(ms) { return from && dayKey(ms) < from; }
    var opening = open0 + sum(formed.filter(function (o) { return before(o.commAt); }), function (o) { return o.comm; }) - sum(paid.filter(function (p) { return before(p.at); }));
    var f = sum(formed.filter(function (o) { return inP(o.commAt); }), function (o) { return o.comm; }), p = sum(paid.filter(function (x) { return inP(x.at); }));
    return { cus: cusId, opening: opening, formed: f, paid: p, balance: opening + f - p, orders: formed.filter(function (o) { return inP(o.commAt); }), payouts: paid.filter(function (x) { return inP(x.at); }) };
  };
  M.payCommission = function (ctx, cusId, o, key) {
    o = o || {};
    if (!can(ctx, 'pos.comm.pay')) return deny();
    var c = M.customer(cusId); if (!c || c.type !== 'mitra') return bad('notfound', M.MSG.notfound);
    var dupRef = used(key); if (dupRef) return bad('dup', M.MSG.dup, { ref: dupRef });
    var amt = Number(o.amt), bal = M.commission(cusId).balance;
    if (!(amt > 0) || amt % 1) return bad('invalid', M.MSG.invalid, { errors: { amt: L('Isi nominal lebih dari 0.', 'Enter an amount above 0.') } });
    if (amt > bal) return bad('over', M.MSG.invalid, { errors: { amt: L('Melebihi saldo komisi.', 'More than the commission balance.') } });
    var p = { id: nextId('KOM-', 'comm'), cus: cusId, amt: amt, note: String(o.note || '').trim(), proof: !!o.proof, at: clock(), by: who(ctx) };
    load().commPaid.push(p); mark(key, p.id); audit(ctx, 'POS.COMM_PAY', p.id, { amt: amt }); save();
    return { ok: true, payout: p };
  };

  /* ---------- Summaries ---------- */
  M.receipts = function (ctx, f) {
    f = f || {}; var outs = M.outletsOf(ctx);
    return load().receipts.filter(function (r) {
      if (outs.indexOf(r.outlet) < 0) return false;
      if (f.outlet && r.outlet !== f.outlet) return false;
      if (f.method && r.method !== f.method) return false;
      if (f.kind && r.kind !== f.kind) return false;
      var k = dayKey(r.at); if (f.from && k < f.from) return false; if (f.to && k > f.to) return false;
      return true;
    }).sort(function (a, b) { return b.at - a.at; });
  };
  M.home = function (ctx) {
    var today = M.today(), outs = M.outletsOf(ctx);
    var mine = M.orders(ctx, {}), todays = mine.filter(function (o) { return dayKey(o.at) === today; });
    var ready = mine.filter(function (o) { return o.st === 'siap'; }), open = mine.filter(function (o) { return M.payInfo(o).rest > 0; });
    var drawers = outs.map(function (o) { return M.drawer(o, today); });
    return { today: today, outlets: outs, todays: todays.length, todayTotal: sum(todays, function (o) { return o.total; }), ready: ready.length,
      readyUnpaid: ready.filter(function (o) { return M.payInfo(o).rest > 0; }).length, open: open.length, openAmt: sum(open, function (o) { return M.payInfo(o).rest; }),
      cash: sum(drawers, function (d) { return d.pos; }), closed: drawers.length && drawers.every(function (d) { return !!d.close; }) };
  };
  M.finance = function (ctx, from, to, outlet) {
    var rc = M.receipts(ctx, { from: from, to: to, outlet: outlet }), outs = outlet ? [outlet] : M.outletsOf(ctx);
    var exps = M.expenses(ctx).filter(function (e) { var k = dayKey(e.at); return (!outlet || e.outlet === outlet) && k >= from && k <= to; });
    var open = M.orders(ctx, { outlet: outlet }).filter(function (o) { return M.payInfo(o).rest > 0 && dayKey(o.at) <= to; });
    var dr = outs.map(function (o) { return M.drawer(o, to); });
    var partners = load().customers.filter(function (c) { return c.type === 'mitra'; }).map(function (c) { return M.commission(c.id, from, to); });
    return { from: from, to: to, receipts: sum(rc), byMethod: { cash: sum(rc.filter(function (r) { return r.method === 'cash'; })), qris: sum(rc.filter(function (r) { return r.method === 'qris'; })), transfer: sum(rc.filter(function (r) { return r.method === 'transfer'; })) },
      expenses: sum(exps), openBills: sum(open, function (o) { return M.payInfo(o).rest; }), openCount: open.length, laci: sum(dr, function (d) { return d.pos; }), kecil: sum(dr, function (d) { return d.kecil; }),
      commFormed: sum(partners, function (p) { return p.formed; }), commPaid: sum(partners, function (p) { return p.paid; }), commBalance: sum(partners, function (p) { return p.balance; }) };
  };
  M.audit = function (ref) { return load().audit.filter(function (a) { return !ref || a.ref === ref; }); };

  /* ---------- Menu & Tarif Master (Price List 2026) ----------
     v2 (JF-NP-CUST-MASTER-001): the catalog is the Price List 2026 master. Tahap-1 example items stay in the store as
     inactive history so recorded orders keep their lines; nothing else in the store changes. */
  function mkItem(x, active, legacy) { var it = { code: x[0], cat: x[1], n: x[2], unit: D.CATS[x[1]].unit, rates: { reg: x[3], oneday: x[4], express: x[5] }, active: active, src: legacy ? 'tahap-1' : D.PRICE_LIST }; if (legacy) it.legacy = true; return it; }
  function addItems(st) {
    (D.LEGACY_ITEMS || []).forEach(function (x) { if (!st.items[x[0]]) st.items[x[0]] = mkItem(x, false, true); });
    D.ITEMS.forEach(function (x) { if (!st.items[x[0]] || st.items[x[0]].legacy) st.items[x[0]] = mkItem(x, true, false); });
  }
  function migrateV2(st) {
    Object.keys(st.items).forEach(function (k) { var it = st.items[k]; if (k !== D.STAFF_ITEM && !D.ITEMS.some(function (x) { return x[0] === k; })) { it.active = false; it.legacy = true; it.src = 'tahap-1'; } });
    addItems(st); st.v = 2;
    (st.audit = st.audit || []).unshift({ at: clock(), by: 'system', ev: 'CATALOG.MIGRATE', ref: D.PRICE_LIST, d: { to: 'v2' } });
  }
  M.migrateV2 = migrateV2;

  /* ---------- Seed (relative to today, synthetic) ---------- */
  function seed() {
    var now = clock(), today = dayKey(now);
    function at(d, h) { return dayStart(addDays(today, d)) + (h || 9) * 36e5; }
    S = { v: 2, seq: {}, items: {}, customers: [], orders: [], receipts: [], invoices: [], deposits: [], requests: [], expenses: [], closes: [], stock: [], commPaid: [], commOpening: clone(D.COMM_OPENING),
      opening: clone(D.OPENING), start: addDays(today, -7), done: {}, audit: [] };
    addItems(S);
    D.CUSTOMERS.forEach(function (c) {
      var x = clone(c); if (x.fromD != null) { x.from = addDays(today, x.fromD); x.until = addDays(today, x.untilD); delete x.fromD; delete x.untilD; }
      if (x.type === 'mitra') x.rates = x.rates || {};
      S.customers.push(x);
    });
    S.seq.umum = 4; S.seq.member = 0; S.seq.mitra = 2; S.seq.staf = 300;
    var sys = { perms: Object.keys(M.PERMS), allPlants: true, plant: '*', employee: { id: 'EMP-140' } };
    var keep = clock;
    D.ORDERS.slice().sort(function (a, b) { return at(a.d, a.h) - at(b.d, b.h); }).forEach(function (so, i) {
      clock = function () { return at(so.d, so.h) + i * 6e4; };
      var c = by(S.customers, 'id', so.cus), q = M.quote(c.id, so.lines.map(function (l) { return { item: l[0], qty: l[1], speed: l[2] }; }));
      var ord = { id: newOrderNo(so.outlet), outlet: so.outlet, cus: c.id, ctype: c.type, at: clock(), by: 'EMP-140', lines: q.lines, subtotal: q.subtotal, discount: q.discount, total: q.total, due: q.due, note: '',
        st: so.st, terms: so.terms === 'later' ? 'termin' : so.pay.length ? 'now' : 'pickup', hist: [{ st: 'diterima', at: clock(), by: 'EMP-140' }] };
      if (so.st !== 'diterima') ord.hist.push({ st: so.st, at: clock() + 36e5, by: 'EMP-021' });
      if (so.st === 'diserahkan') ord.handover = { recv: c.pic || c.n, at: clock() + 2 * 36e5, by: 'EMP-140', paySt: 'seed' };
      S.orders.push(ord);
      so.pay.forEach(function (p) { receipt(sys, ord, p[2] === 'all' ? ord.total : p[2], p[1], p[0]); });
      formCommission(ord);
    });
    // One issued invoice for Villa Sari Ubud (first two orders), DP-free.
    var vs = S.orders.filter(function (o) { return o.cus === 'MTR-001'; }).sort(function (a, b) { return a.at - b.at; }).slice(0, 2);
    clock = function () { return at(-1, 17); };
    if (vs.length === 2) {
      var iv = { id: nextId('INV-POS-', 'inv'), cus: 'MTR-001', outlet: 'PL-01', at: clock(), by: 'EMP-140', lines: vs.map(function (o) { return { order: o.id, date: dayKey(o.at), total: o.total, dp: 0, open: o.total }; }), due: null, st: 'issued', issuedAt: clock() };
      iv.total = iv.lines.reduce(function (a, l) { return a + l.open; }, 0); iv.due = dueFrom(by(S.customers, 'id', 'MTR-001'), clock()); S.invoices.push(iv);
    }
    D.DEPOSITS.forEach(function (x) { clock = function () { return at(x.d, 17); }; S.deposits.push({ id: nextId('STR-', 'dep'), outlet: x.outlet, amt: x.amt, to: 'bank', note: 'Setoran harian', proof: true, at: clock(), by: 'EMP-140', st: x.st, vBy: x.st === 'verified' ? 'EMP-030' : null }); });
    D.REQUESTS.forEach(function (x) { clock = function () { return at(x.d, 10); }; S.requests.push({ id: nextId('PMK-', 'req'), outlet: x.outlet, amt: x.amt, target: x.target, purpose: x.purpose, at: clock(), by: 'EMP-140', st: x.st, paidAt: x.st === 'disbursed' ? clock() + 36e5 : null, dBy: x.st === 'pending' ? null : 'EMP-050' }); });
    D.EXPENSES.forEach(function (x) {
      clock = function () { return at(x.d, 12); };
      var e = { id: nextId('BYA-', 'exp'), outlet: x.outlet, cat: x.cat, source: x.source, amt: x.amt, note: x.note, proof: true, at: clock(), by: 'EMP-140', bhp: x.bhp ? clone(x.bhp) : null };
      S.expenses.push(e); if (e.bhp && e.bhp.received != null) stockIn(sys, e, e.bhp.received);
    });
    D.CLOSES.forEach(function (x) { clock = function () { return at(x.d, 21); }; var dr = M.drawer(x.outlet, addDays(today, x.d)); S.closes.push({ id: nextId('TK-', 'close'), outlet: x.outlet, day: dr.day, opening: dr.opening, cashIn: dr.cashIn, fundIn: dr.fundIn, deposits: dr.deposits, expLaci: dr.expLaci, refund: 0, pos: dr.pos, physical: dr.pos, diff: 0, qris: dr.qris, transfer: dr.transfer, kecil: dr.kecil, note: '', at: clock(), by: 'EMP-140' }); });
    clock = keep;
    S.audit = [];
  }
  M._reset = function () { S = null; try { if (ls) ls.removeItem(KEY); else delete mem[KEY]; } catch (e) {} seed(); applyPSP(S); applyCRA(S); save(); };

  /* ---------- Screens & navigation ---------- */
  function sc(id, n, a, p, icon, pur, emp) {
    return { id: id, n: n, a: a, p: p, np: 'NP-JF-POS-001', nv: 'NV Portal Kasir v0.1', icon: icon, pur: pur, dom: 'pos', lvl: 3, nb: [], bf: [], aud: [], dev: 'm', devs: { d: 'primary', t: 'primary', m: 'primary' },
      emp: emp || L('Belum ada data.', 'No data yet.'), err: L('Data belum bisa dimuat. Coba lagi.', 'The data could not be loaded. Try again.'), warn: L('Ada yang perlu perhatian.', 'Something needs attention.'), ok: L('Tersimpan.', 'Saved.'), v: [] };
  }
  M.SCREENS = [
    sc('POS-HOM-001', L('Beranda Kasir', 'Cashier Home'), 'T01', 'pos.view', 'home', L('Outlet aktif, + Buat Pesanan, pesanan hari ini, siap diserahkan, tagihan terbuka, kas hari ini.', 'Active outlet, + New Order, today\'s orders, ready for handover, open bills, today\'s cash.')),
    sc('POS-CUS-001', L('Konsumen', 'Consumers'), 'T05', 'pos.cust.view', 'user', L('Cari atau tambah konsumen umum lewat nama atau WhatsApp.', 'Find or add general consumers by name or WhatsApp.'), L('Belum ada konsumen yang cocok.', 'No matching consumer.')),
    sc('POS-CUS-002', L('Member', 'Members'), 'T05', 'pos.cust.view', 'star', L('Keanggotaan Member 10%, Member 15%, Member 20%.', 'Member 10%, Member 15%, Member 20% memberships.'), L('Belum ada member.', 'No members yet.')),
    sc('POS-CUS-003', L('Mitra', 'Partners'), 'T05', 'pos.cust.view', 'building', L('Tarif khusus, diskon, komisi dan termin mitra.', 'Partner special rates, discount, commission and terms.'), L('Belum ada mitra.', 'No partners yet.')),
    sc('POS-CUS-004', L('Staf Internal', 'Internal Staff'), 'T05', 'pos.cust.view', 'idcard', L('Staf Jaens Enterprises: layanan Staff Rp15.000/kg untuk staf aktif.', 'Jaens Enterprises staff: Staff service Rp15,000/kg for active staff.'), L('Belum ada staf.', 'No staff yet.')),
    sc('POS-SVC-001', L('Katalog Layanan', 'Service Catalog'), 'T05', 'pos.price.view', 'list', L('Linen dan Garment per item, Signature Kiloan per kg.', 'Linen and Garment per item, Signature Kiloan per kg.')),
    sc('POS-SVC-002', L('Tarif & Estimasi', 'Tariffs & Estimates'), 'T05', 'pos.price.view', 'tag', L('Tarif dan durasi Reguler, One Day, Express.', 'Regular, One Day, Express tariffs and durations.')),
    sc('POS-SVC-003', L('Harga Khusus Mitra', 'Partner Special Rates'), 'T05', 'pos.price.view', 'tag', L('Tarif akhir per item menurut kesepakatan mitra.', 'Final per-item rates by partner agreement.')),
    sc('POS-ORD-001', L('Daftar Pesanan', 'Order List'), 'T05', 'pos.order.view', 'clipboard', L('Cari pesanan; status pengerjaan dan pembayaran terpisah.', 'Find orders; work and payment status shown separately.'), L('Belum ada pesanan.', 'No orders yet.')),
    sc('POS-ORD-002', L('Buat Pesanan', 'New Order'), 'T03', 'pos.order.create', 'plus', L('Pilih pelanggan, isi beberapa baris, pilih cara bayar.', 'Choose the customer, add lines, choose how to pay.')),
    sc('POS-ORD-003', L('Detail & Pembayaran', 'Detail & Payment'), 'T03', 'pos.order.view', 'coins', L('Rincian, total, DP, sisa, riwayat pembayaran, serah terima.', 'Lines, total, deposit, balance, payment history, handover.')),
    sc('POS-FIN-001', L('Ringkasan Keuangan', 'Finance Summary'), 'T08', 'pos.fin.view', 'chart', L('Penerimaan, biaya, tagihan terbuka, laci, kas kecil, komisi.', 'Receipts, expenses, open bills, drawer, petty cash, commission.')),
    sc('POS-FIN-002', L('Penerimaan Pembayaran', 'Payments Received'), 'T05', 'pos.fin.view', 'coins', L('Riwayat DP, pelunasan dan pembayaran faktur per metode.', 'Deposit, settlement and invoice payment history by method.'), L('Belum ada penerimaan pada periode ini.', 'No receipts in this period.')),
    sc('POS-FIN-003', L('Tagihan & Faktur Mitra', 'Bills & Invoices'), 'T05', 'pos.fin.view', 'invoice', L('Tagihan pesanan dan faktur mitra.', 'Order bills and partner invoices.'), L('Tidak ada tagihan terbuka.', 'No open bills.')),
    sc('POS-FIN-004', L('Setoran & Permintaan Kas', 'Deposits & Cash Requests'), 'T05', 'pos.fin.view', 'swap', L('Setoran kas ke pusat dan permintaan kas outlet.', 'Cash deposits to head office and outlet cash requests.'), L('Belum ada data.', 'No data yet.')),
    sc('POS-FIN-005', L('Tutup Kas Harian', 'Daily Cash Closing'), 'T03', 'pos.fin.view', 'lock', L('Bandingkan tunai fisik dengan saldo POS; catat selisih.', 'Compare physical cash with the POS balance; record the difference.')),
    sc('POS-FIN-006', L('Pengeluaran Biaya', 'Expenses'), 'T05', 'pos.fin.view', 'file', L('Biaya outlet dan Pembelian BHP.', 'Outlet expenses and consumables purchases.'), L('Belum ada pengeluaran.', 'No expenses yet.')),
    sc('POS-FIN-007', L('Komisi Mitra', 'Partner Commission'), 'T05', 'pos.fin.view', 'percent', L('Komisi terbentuk saat pesanan lunas; saldo dan pembayaran.', 'Commission formed when orders are paid; balance and payouts.')),
    // NP-JFRESH-CASHIER-UX-001 §11 / §16: two read-only workspace landings. They read existing data only (POS.customers,
    // POS.drawer); every transaction stays on its own screen (POS-CUS-001…004, POS-FIN-004/005/006).
    sc('POS-CUS-000', L('Pelanggan', 'Customers'), 'T05', 'pos.cust.view', 'users', L('Semua pelanggan: konsumen, member, mitra dan staf internal.', 'All customers: consumers, members, partners and internal staff.'), L('Belum ada pelanggan yang cocok.', 'No matching customer.')),
    sc('POS-CASH-001', L('Kas Harian', 'Daily Cash'), 'T05', 'pos.fin.view', 'lock', L('Saldo laci hari ini, pengeluaran, setoran & permintaan kas, tutup kas.', 'Today\'s drawer balance, expenses, deposits & cash requests, cash closing.'))
  ];
  M.screen = function (id) { return by(M.SCREENS, 'id', id); };
  M.PARENTS = { 'POS-ORD-002': ['POS-ORD-001'], 'POS-ORD-003': ['POS-ORD-001'] };
  function N(k, l, i, s) { return { k: k, l: l, i: i, s: s }; }
  function G(k, l, i, sub) { return { k: k, l: l, i: i, sub: sub }; }
  M.NAV = {
    home: N('home', L('Beranda Kasir', 'Cashier Home'), 'home', 'POS-HOM-001'),
    newo: N('newo', L('Buat Pesanan', 'New Order'), 'plus', 'POS-ORD-002'),
    m01: G('g-pos-m01', L('Pelanggan', 'Customers'), 'users', [N('cus1', L('Konsumen', 'Consumers'), 'user', 'POS-CUS-001'), N('cus2', L('Member', 'Members'), 'star', 'POS-CUS-002'), N('cus3', L('Mitra', 'Partners'), 'building', 'POS-CUS-003'), N('cus4', L('Staf Internal', 'Internal Staff'), 'idcard', 'POS-CUS-004')]),
    m02: G('g-pos-m02', L('Layanan & Harga', 'Services & Prices'), 'tag', [N('svc1', L('Katalog Layanan', 'Service Catalog'), 'list', 'POS-SVC-001'), N('svc2', L('Tarif & Estimasi', 'Tariffs & Estimates'), 'tag', 'POS-SVC-002'), N('svc3', L('Harga Khusus Mitra', 'Partner Special Rates'), 'tag', 'POS-SVC-003')]),
    m03: G('g-pos-m03', L('Pesanan', 'Orders'), 'clipboard', [N('ord1', L('Daftar Pesanan', 'Order List'), 'clipboard', 'POS-ORD-001'), N('ord2', L('Buat Pesanan Laundry', 'New Laundry Order'), 'plus', 'POS-ORD-002')]),
    m05: G('g-pos-m05', L('Keuangan', 'Finance'), 'coins', [N('fin1', L('Ringkasan Keuangan', 'Finance Summary'), 'chart', 'POS-FIN-001'), N('fin2', L('Penerimaan Pembayaran', 'Payments Received'), 'coins', 'POS-FIN-002'), N('fin3', L('Tagihan & Faktur Mitra', 'Bills & Invoices'), 'invoice', 'POS-FIN-003'),
      N('fin4', L('Setoran & Permintaan Kas', 'Deposits & Cash Requests'), 'swap', 'POS-FIN-004'), N('fin5', L('Tutup Kas Harian', 'Daily Cash Closing'), 'lock', 'POS-FIN-005'), N('fin6', L('Pengeluaran Biaya', 'Expenses'), 'file', 'POS-FIN-006'), N('fin7', L('Komisi Mitra', 'Partner Commission'), 'percent', 'POS-FIN-007')])
  };
  /* NP-JFRESH-CASHIER-UX-001 §6: Beranda + six shared workspaces. Visual and navigation grouping only: every existing
     screen, route, deep link and permission stays; a workspace entry is active on all of its tabs (`also`).
     Tabs a user cannot open are dropped where they are drawn (screens-posws.js). Pickup & Delivery keeps k 'g-cfa' so the
     CFA engine does not add its own group a second time (jfos-cfa.js applyRoles). */
  M.WS = [
    { k: 'ws-ord', l: L('Pesanan', 'Orders'), i: 'clipboard', tabs: [['POS-ORD-001', L('Daftar Pesanan', 'Order List')]], also: ['POS-ORD-002'] },
    { k: 'ws-cus', l: L('Pelanggan', 'Customers'), i: 'users', tabs: [['POS-CUS-000', L('Semua', 'All')], ['POS-CUS-001', L('Konsumen', 'Consumers')], ['POS-CUS-002', L('Member', 'Members')], ['POS-CUS-003', L('Mitra', 'Partners')], ['POS-CUS-004', L('Staf Internal', 'Internal Staff')]] },
    { k: 'ws-svc', l: L('Layanan & Harga', 'Services & Prices'), i: 'tag', tabs: [['POS-SVC-001', L('Katalog', 'Catalog')], ['POS-SVC-002', L('Tarif & Estimasi', 'Tariffs & Estimates')], ['POS-SVC-003', L('Harga Khusus Mitra', 'Partner Special Rates')]] },
    { k: 'g-cfa', l: L('Antar-Jemput', 'Pickup & Delivery'), i: 'truck', tabs: [['CFA-001', L('Persetujuan', 'Approval')], ['CFA-002', L('Kebijakan', 'Policy')]] },
    { k: 'ws-fin', l: L('Keuangan', 'Finance'), i: 'coins', tabs: [['POS-FIN-001', L('Ringkasan', 'Summary')], ['POS-FIN-002', L('Pembayaran', 'Payments')], ['POS-FIN-003', L('Tagihan & Faktur Mitra', 'Bills & Invoices')], ['POS-FIN-007', L('Komisi', 'Commission')]] },
    { k: 'ws-cash', l: L('Kas Harian', 'Daily Cash'), i: 'lock', tabs: [['POS-CASH-001', L('Ringkasan Kas', 'Cash Summary')], ['POS-FIN-006', L('Pengeluaran Biaya', 'Expenses')], ['POS-FIN-004', L('Setoran & Permintaan Kas', 'Deposits & Cash Requests')], ['POS-FIN-005', L('Tutup Kas Harian', 'Daily Cash Closing')]] }
  ];
  M.wsOf = function (id) { for (var i = 0; i < M.WS.length; i++) if (M.WS[i].tabs.some(function (x) { return x[0] === id; }) || (M.WS[i].also || []).indexOf(id) >= 0) return M.WS[i]; return null; };
  function wsNav(w) { var tabs = w.tabs.map(function (x) { return x[0]; }); return { k: w.k, l: w.l, i: w.i, s: tabs[0], also: tabs.slice(1).concat(w.also || []) }; }
  M.wsNav = function () { return [N('home', L('Beranda', 'Home'), 'home', 'POS-HOM-001')].concat(M.WS.map(wsNav)); };
  function roleDef() {
    var nv = M.NAV, ws = M.wsNav();
    return { n: M.ROLE.n, person: M.PERSON.emp.n, title: L('Kasir · Main Plant Ubud', 'Cashier · Main Plant Ubud'), group: 'frontline', device: 'mobile', site: L('Outlet · counter kasir', 'Outlet · cashier counter'),
      q: L('Pesanan apa yang harus diterima, dibayar, dan diserahkan hari ini?', 'Which orders must be received, paid and handed over today?'), feel: L('Cepat di counter, rapi di kas.', 'Fast at the counter, tidy in the cash drawer.'),
      // NP-JFRESH-CASHIER-001 v1.1 §4.1: phone bottom nav Beranda / Pesanan / Buat Baru / Pelanggan / Lainnya.
      // Kas Harian, Keuangan, Pickup & Delivery and Layanan & Harga stay reachable from Lainnya and the Beranda shortcuts.
      nav: ws, mnav: [ws[0], ws[1], Object.assign({}, nv.newo, { l: L('Buat Baru', 'New') }), ws[2], { k: 'menu', l: L('Menu', 'Menu'), i: 'menu' }],
      extra: [], hide: [L('Rekening bank, jurnal, HPP, harga pokok & margin', 'Bank accounts, journals, COGS, cost & margin')], levels: [1, 2, 3], perms: M.ROLE_PERMS.kasir.slice() };
  }
  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  M.install = function (C, X) {
    if (!C || C.__pos) return; C.__pos = true;
    M.C = C; M.X = X || null;
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    if (!C.ROLES.kasir) C.ROLES.kasir = roleDef();
    if (C.ROLE_ORDER && C.ROLE_ORDER.indexOf('kasir') < 0) C.ROLE_ORDER.splice(Math.max(0, C.ROLE_ORDER.indexOf('operator') + 1), 0, 'kasir');
    // Owner: additive POS perms + one nav group (existing perms and menus are untouched).
    if (C.ROLES.owner) {
      addP(C.ROLES.owner.perms = C.ROLES.owner.perms || [], M.ROLE_PERMS.owner);
      var on = C.ROLES.owner.nav || [];
      if (!on.some(function (n) { return n.k === 'g-pos'; })) on.push(G('g-pos', L('Portal Kasir', 'Cashier Portal'), 'coins', [M.NAV.home, M.NAV.m03.sub[0], M.NAV.m05.sub[0], M.NAV.m05.sub[2], M.NAV.m05.sub[3], M.NAV.m05.sub[6], M.NAV.m02.sub[1], M.NAV.m01.sub[2]]));
    }
    if (X && !X.__posR) {
      // JFSYS._reset restores role perms to its baseline: re-apply the owner's POS perms before each session is built.
      X.__posR = true; var oRes = X.resolve;
      X.resolve = function () { if (C.ROLES.owner) addP(C.ROLES.owner.perms = C.ROLES.owner.perms || [], M.ROLE_PERMS.owner); if (C.ROLES.kasir) addP(C.ROLES.kasir.perms, M.ROLE_PERMS.kasir); if (X.ROLES.kasir) addP(X.ROLES.kasir.perms, M.ROLE_PERMS.kasir); return oRes.apply(X, arguments); };
    }
    if (X) {
      if (!X.ROLES.kasir) X.ROLES.kasir = Object.assign({ perms: M.ROLE_PERMS.kasir.slice() }, M.ROLE);
      if (X.ROLES.owner && X.ROLES.owner.perms) addP(X.ROLES.owner.perms, M.ROLE_PERMS.owner);
      var pp = M.PERSON;
      if (!X.employee(pp.emp.id)) X.EMPLOYEES.push(clone(pp.emp));
      if (!X.USERS.some(function (u) { return u.u === pp.user.u; })) X.USERS.push(clone(pp.user));
      if (!X.DEMO.some(function (d) { return d.u === pp.demo.u; })) { var at = X.DEMO.map(function (d) { return d.u; }).indexOf('ketut'); X.DEMO.splice(at >= 0 ? at + 1 : X.DEMO.length, 0, clone(pp.demo)); }
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_POS = M.SCREENS;
    load();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFPOS = M;
})(typeof window !== 'undefined' ? window : this);
