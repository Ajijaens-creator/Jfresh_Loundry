/* JFRESH OS — Portal Kasir (POS) screens, part 1 · NP-JF-POS-001 tahap 1
   Shared helpers (A.POS), Beranda Kasir (POS-HOM-001), M01 Pelanggan (POS-CUS-001…004)
   and M02 Layanan & Harga (POS-SVC-001…003).
   Every write goes through the engine (assets/js/jfos-pos.js, JFPOS): permission, outlet scope,
   validation and the duplicate-save key live there, never only here. Buttons are hidden when the
   role lacks the permission. Phone = cards, PC/iPad = filtered tables (A.list). */
(function () {
  var A = window.JFAPP, H = A && A.P5, POS = window.JFPOS;
  if (!A || !H || !POS) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href, fmt = A.fmt;
  var fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, dlg = H.dlg, note = H.note, kv = H.kv;
  A.addParents(POS.PARENTS);
  A.addParents({ 'POS-CUS-001': [], 'POS-CUS-002': [], 'POS-CUS-003': [], 'POS-CUS-004': [], 'POS-SVC-001': [], 'POS-SVC-002': [], 'POS-SVC-003': [] });

  /* ================= Shared helpers ================= */
  function cx() { return A.ctx(); }
  function rp(v) { return v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + fmt.rp(Math.abs(Math.round(v))); }
  function dt(ms) { return ms ? fmt.date(ms) : '—'; }
  function dtt(ms) { return ms ? fmt.date(ms) + ' ' + fmt.time(ms) : '—'; }
  function dk(k) { return k ? fmt.date(new Date(k + 'T12:00:00').getTime()) : '—'; }
  function qty(l) { return l.unit === 'kg' ? fmt.num(l.qty, l.qty % 1 ? 1 : 0) + ' kg' : fmt.num(l.qty, 0) + ' pcs'; }
  function key() { return 'pos-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function chipM(map, k, icon) { var x = map[k]; return x ? A.chip(x[1], x[0], icon) : ''; }
  function stChip(o) { return chipM(POS.ST, o.st, 'clipboard'); }
  function payChip(o) { return chipM(POS.PAY_ST, POS.payInfo(o).st, 'coins'); }
  // JF-FIX-CUST-004 §22: the chip shows one of the nine customer categories (Direct, Member 10/15/20 %, Partner 20/25/30 %,
  // Partner Khusus, Staff), never Umum / Silver / Gold / Platinum.
  function catOf(c) { return POS.categoryOf ? POS.categoryOf(c) : { n: POS.TYPES[c.type], type: c.type }; }
  function typeChip(c) { var k = catOf(c), tone = { direct: 'mute', member: 'info', partner: 'appr', staff: 'ok' }[k.type] || 'mute'; return A.chip(tone, k.n); }
  function cname(id) { var c = POS.customer(id); return c ? esc(c.n) : '—'; }
  // v1.1 CR-02: in the Cashier portal the counter's plant is named by its canonical outlet ("J Fresh Laundry · Outlet 1")
  // when it is the plant of the active outlet context. Display only; ids, scope and data are unchanged.
  function outletN(id) {
    var c = A.ctx(), O = window.JFORG;
    if (c && (c.exp === 'kasir' || c.portal === 'cashier') && O && O.activeContext && O.outlet) {
      var a = O.activeContext(c), o = a && a.type === 'outlet' ? O.outlet(a.outlet) : null;
      if (o && o.plant === id) return t(O.outletLabel(o.id));
    }
    return t(POS.outletName(id));
  }
  function mono(s) { return '<span class="mono6">' + esc(s) + '</span>'; }
  function lnk(id, rec, label, q) { return can(((window.JFOS || {}).screen(id) || {}).p) ? '<a class="lnk5" href="' + href(id, rec, q) + '">' + label + '</a>' : label; }
  function q() { return A.S.q || {}; }
  // Outlet picker for accounts that see more than one outlet (owner). The cashier works in one outlet.
  function outlets() { return POS.outletsOf(cx()); }
  function curOutlet() { var o = outlets(); return q().outlet && o.indexOf(q().outlet) >= 0 ? q().outlet : null; }
  function outletOpts() { return outlets().map(function (id) { return [id, POS.outletName(id)]; }); }
  function outletFilter() { return outlets().length > 1 ? [{ k: 'outlet', l: L('Outlet', 'Outlet'), opts: outletOpts(), fn: function () { return true; } }] : []; }
  function outletLine() {
    var o = outlets(), cur = curOutlet();
    return '<span class="pos-out">' + ic('building') + '<span>' + (cur ? outletN(cur) : o.length === 1 ? outletN(o[0]) : t(L('Semua outlet', 'All outlets'))) + '</span></span>';
  }
  function filters(defs, o) {
    var all = outletFilter().concat(defs || []), c = A.ctx();
    // NP-JFRESH-CASHIER-001 v1.1 §4.3: in the Cashier portal on phones the filters fold behind one "Filter" toggle with
    // an active-count and a reset; the search stays visible. Same data-f selects, so filtering behaves exactly as before.
    if (c && (c.exp === 'kasir' || c.portal === 'cashier') && window.innerWidth < 768 && all.length) {
      var Q = A.S.q || {}, n = all.filter(function (d) { return !!Q[d.k]; }).length;
      var keep = {}; if (Q.q) keep.q = Q.q;
      var srch = o && o.search ? A.filters([], { force: true, search: o.search }) : '';
      return '<div class="pos-fx">' + srch + '<details class="pos-fmore"' + (n ? ' open' : '') + '><summary>' + A.ic('filter') + '<span>' + A.t(A.L('Filter', 'Filters')) + '</span>' +
        (n ? '<b class="pos-fn">' + n + '</b>' : '') + '</summary>' + A.filters(all, { force: true }) +
        (n ? '<a class="pos-freset" href="' + A.href(A.S.screen, A.S.rec, keep) + '">' + A.t(A.L('Reset filter', 'Reset filters')) + '</a>' : '') + '</details></div>';
    }
    return A.filters(all, Object.assign({ force: true }, o || {}));
  }
  function vals(root) { var v = {}; (root || document).querySelectorAll('[name]').forEach(function (f) { v[f.name] = f.type === 'checkbox' ? f.checked : f.type === 'radio' ? (f.checked ? f.value : (v[f.name] || '')) : String(f.value).trim(); }); return v; }
  function showErrors(root, errors) {
    (root || document).querySelectorAll('[data-e]').forEach(function (e) { e.textContent = ''; });
    Object.keys(errors || {}).forEach(function (k) { var e = (root || document).querySelector('[data-e="' + k + '"]'); if (e) e.textContent = T(errors[k]); });
  }
  function err(k) { return '<small class="pos-e" data-e="' + k + '" aria-live="polite"></small>'; }
  // Engine result → dialog text (errors listed), or true.
  function emsg(r) { if (!r) return T(POS.MSG.invalid); var ex = Object.keys(r.errors || {}).map(function (k) { return T(r.errors[k]); }); return T(r.msg || POS.MSG.invalid) + (ex.length ? ' ' + ex.join(' · ') : ''); }
  function done(m, tone) { A.rerender(); setTimeout(function () { A.toast(m, tone || 'ok'); }, 300); }
  // Lock a page button while the engine saves (no second click), then run fn.
  function busy(el, fn) { if (!el || el.disabled) return; el.disabled = true; el.classList.add('busy'); var sp = el.querySelector('span'), old = sp && sp.textContent; if (sp) sp.textContent = T(L('Menyimpan…', 'Saving…')); setTimeout(function () { var r = fn(); if (!r || !r.ok) { el.disabled = false; el.classList.remove('busy'); if (sp) sp.textContent = old; } }, 350); }
  function cards(items) {
    return '<div class="pos-cards">' + items.map(function (x) {
      return '<a class="pos-card pos-t-' + (x.tone || 'info') + '" href="' + href(x.go, x.rec, x.q) + '"><span class="pos-card-ic">' + ic(x.icon) + '</span><span class="pos-card-b"><span class="pos-card-k">' + t(x.k) + '</span><b class="num">' + x.v + '</b>' + (x.s ? '<small>' + x.s + '</small>' : '') + '</span>' + ic('chevr', 'pos-card-go') + '</a>';
    }).join('') + '</div>';
  }
  function sumRows(rows) { return '<dl class="pos-sum">' + rows.filter(Boolean).map(function (r) { return '<div class="' + (r[2] || '') + '"><dt>' + t(r[0]) + '</dt><dd class="num">' + r[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function tabs(items, cur, k) { return H.tabs(items, cur, k || 'tab'); }
  function per(def) { var p = q().per || def || 'd7', today = POS.today(); var from = p === 'today' ? today : p === 'd30' ? POS.addDays(today, -29) : p === 'all' ? '2000-01-01' : POS.addDays(today, -6); return { p: p, from: from, to: today }; }
  var PER_OPTS = [['today', L('Hari ini', 'Today')], ['d7', L('7 hari', '7 days')], ['d30', L('30 hari', '30 days')], ['all', L('Semua', 'All')]];
  function perFilter() { return { k: 'per', l: L('Periode', 'Period'), opts: PER_OPTS.filter(function (x) { return x[0] !== 'd7'; }), fn: function () { return true; } }; }
  function demoNote() { return note(t(L('Data demo di beta. Harga di sini adalah harga contoh sampai tarif resmi ditetapkan.', 'Demo data on beta. Prices here are example prices until the official tariff is set.')), 'alert', 'warn'); }
  A.POS = { cx: cx, rp: rp, dt: dt, dtt: dtt, dk: dk, qty: qty, key: key, chipM: chipM, stChip: stChip, payChip: payChip, typeChip: typeChip, cname: cname, outletN: outletN, mono: mono, lnk: lnk, q: q,
    outlets: outlets, curOutlet: curOutlet, outletOpts: outletOpts, outletLine: outletLine, filters: filters, vals: vals, showErrors: showErrors, err: err, emsg: emsg, done: done, busy: busy, cards: cards,
    sumRows: sumRows, tabs: tabs, per: per, perFilter: perFilter, PER_OPTS: PER_OPTS, demoNote: demoNote };

  /* ================= POS-HOM-001 Beranda Kasir ================= */
  V['POS-HOM-001'] = {
    render: function () {
      var c0 = cx(), h = POS.home(c0), today = h.today, oq = curOutlet() ? { outlet: curOutlet() } : {};
      var head = A.pageHead(null, outletLine() + ' · ' + esc(dk(today)), A.pbtn('pos.order.create', 'primary', L('Buat Pesanan', 'New Order'), 'plus', { go: 'POS-ORD-002', cls: 'pos-big' }));
      var cs = cards([
        { k: L('Pesanan Hari Ini', 'Today\'s Orders'), v: h.todays, s: rp(h.todayTotal), icon: 'clipboard', tone: 'info', go: 'POS-ORD-001', q: Object.assign({ per: 'today' }, oq) },
        { k: L('Siap Diserahkan', 'Ready for Handover'), v: h.ready, s: h.readyUnpaid ? t(L(h.readyUnpaid + ' belum lunas', h.readyUnpaid + ' not paid')) : t(L('semua lunas', 'all paid')), icon: 'package', tone: h.ready ? 'ok' : 'mute', go: 'POS-ORD-001', q: Object.assign({ st: 'siap', per: 'all' }, oq) },
        { k: L('Tagihan Terbuka', 'Open Bills'), v: h.open, s: rp(h.openAmt), icon: 'invoice', tone: h.open ? 'warn' : 'ok', go: 'POS-FIN-003', q: oq },
        { k: L('Kas Hari Ini', 'Today\'s Cash'), v: rp(h.cash), s: h.closed ? t(L('sudah ditutup', 'closed')) : t(L('saldo laci · belum ditutup', 'drawer balance · not closed')), icon: 'lock', tone: h.closed ? 'ok' : 'info', go: 'POS-FIN-005', q: oq }
      ]);
      var ready = POS.orders(c0, { st: 'siap', outlet: curOutlet() }).slice(0, 5), recent = POS.orders(c0, { outlet: curOutlet() }).slice(0, 6);
      function row(o) { var pi = POS.payInfo(o); return '<a class="rl pos-rl" href="' + href('POS-ORD-003', o.id) + '"><span class="rl-ic">' + ic('clipboard') + '</span><span class="rl-t"><b>' + esc(o.id) + ' · ' + cname(o.cus) + '</b><span>' + rp(o.total) + (pi.rest ? ' · ' + t(L('sisa ', 'balance ')) + rp(pi.rest) : '') + '</span><span class="pos-rlc">' + stChip(o) + payChip(o) + '</span></span>' + ic('chevr', 'rl-go') + '</a>'; }
      return head + cs +
        '<div class="pos-2">' + A.section(L('Siap diserahkan', 'Ready for handover'), ready.length ? ready.map(row).join('') : A.empty(L('Tidak ada pesanan yang menunggu diambil.', 'No orders waiting for pickup.')), { icon: 'package', count: h.ready, link: ['POS-ORD-001', L('Semua', 'All')] }) +
        A.section(L('Pesanan terbaru', 'Latest orders'), recent.length ? recent.map(row).join('') : A.empty(L('Belum ada pesanan.', 'No orders yet.')), { icon: 'clipboard', link: ['POS-ORD-001', L('Daftar Pesanan', 'Order List')] }) + '</div>' + demoNote();
    }
  };

  /* ================= M01 Pelanggan ================= */
  function custDialog(type, c, after) {
    var k = key(), edit = !!c; c = c || {};
    var body = '<div class="fgrid f2">' + fld(L('Nama', 'Name'), inp('n', c.n, { ph: L('Nama lengkap', 'Full name') }), { req: true }) + fld(L('No. WhatsApp', 'WhatsApp No.'), inp('wa', c.wa, { ph: L('0812xxxxxxx', '0812xxxxxxx'), type: 'tel' }), { req: true }) + '</div>';
    // NP-JFRESH-CASHIER-FIX-001 FIX-03: Staff = pick a verified employee; name, ID, unit and status are read-only from the employee list.
    if (type === 'staf') {
      var src = edit ? POS.staffSource(c.emp) : null, wa = fld(L('No. WhatsApp', 'WhatsApp No.'), inp('wa', c.wa, { ph: L('0812xxxxxxx', '0812xxxxxxx'), type: 'tel' }), { req: true });
      if (!edit) {
        var cand = POS.staffCandidates();
        body = fld(L('Karyawan', 'Employee'), sel('emp', [['', L('— pilih karyawan —', '— choose employee —')]].concat(cand.map(function (e) { return [e.id, [e.n + ' · ' + e.id + ' · ' + T(e.dept || ['', '']), e.n + ' · ' + e.id + ' · ' + (e.dept ? e.dept[1] : '')]]; })), ''), { req: true }) + wa +
          note(t(L('Nama, ID karyawan, unit dan status dibaca dari daftar karyawan Jaens Enterprises, tidak diketik. Hanya karyawan aktif yang belum terdaftar yang muncul. Verifikasi HG Core menyusul saat sumbernya tersedia.', 'Name, employee ID, unit and status come from the Jaens Enterprises employee list and are not typed. Only active employees not yet registered are listed. HG Core verification follows once that source is available.')), 'idcard', 'info');
      } else {
        body = kv([[L('Nama', 'Name'), '<b>' + esc(c.n) + '</b>'], [L('ID Karyawan', 'Employee ID'), mono(c.emp)], [L('Unit', 'Unit'), esc(c.unit)], [L('Status', 'Status'), c.status === 'active' ? A.chip('ok', L('Aktif', 'Active')) : A.chip('mute', L('Nonaktif', 'Inactive'))]]) +
          '<input type="hidden" name="n" value="' + esc(c.n) + '"><input type="hidden" name="emp" value="' + esc(c.emp) + '"><input type="hidden" name="unit" value="' + esc(c.unit) + '">' + wa +
          (src ? note(t(L('Data karyawan mengikuti daftar karyawan Jaens Enterprises.', 'Employee data follows the Jaens Enterprises employee list.')), 'idcard', 'info')
            : fld(L('Status', 'Status'), sel('status', [['active', L('Aktif', 'Active')], ['inactive', L('Nonaktif', 'Inactive')]], c.status || 'active'), { hint: t(L('Profil lama ini belum terhubung ke daftar karyawan.', 'This older profile is not linked to the employee list yet.')) }));
      }
    }
    if (type === 'mitra') body += '<div class="fgrid f2">' + fld(L('PIC', 'PIC'), inp('pic', c.pic)) +
      (edit ? (c.pcat || c.pk ? fld(L('Kategori partner', 'Partner category'), inp('pcatRo', T(catOf(c).n), { ro: true }), { hint: t(L('Ubah lewat tombol Ubah Kategori.', 'Change it with the Change Category button.')) }) : fld(L('Diskon mitra (%)', 'Partner discount (%)'), inp('disc', c.disc == null ? 0 : c.disc, { num: true })))
        : fld(L('Kategori partner', 'Partner category'), sel('pcat', [['', L('— pilih —', '— choose —')]].concat(partnerCatOpts()), ''), { req: true })) + '</div>' +
      '<div class="fgrid f2">' + fld(L('Komisi (%)', 'Commission (%)'), inp('comm', c.comm == null ? 0 : c.comm, { num: true })) + fld(L('Termin', 'Terms'), sel('terminK', [['days', L('Jumlah hari', 'Number of days')], ['date', L('Tanggal tetap tiap bulan', 'Fixed day each month')]], (c.termin || {}).kind || 'days')) + '</div>' +
      fld(L('Nilai termin (hari, atau tanggal 1–28)', 'Terms value (days, or day 1–28)'), inp('terminV', (c.termin || {}).v == null ? 14 : c.termin.v, { num: true })) +
      '<label class="pos-chk"><input type="checkbox" name="remind"' + (c.remind ? ' checked' : '') + '><span>' + t(L('Aktifkan pengingat jatuh tempo', 'Turn on due-date reminders')) + '</span></label>';
    if (type !== 'mitra') body += fld(L('Catatan', 'Note'), inp('note', c.note, { ph: L('Opsional', 'Optional') }));
    // NP-JFRESH-CASHIER-001 v1.1 §6.1: new partner onboarding grouped into steps over the same fields and the same
    // POS.saveCustomer handler. Step 3 (PICs, personal accounts, location scope) uses the existing Organisasi & PIC
    // section on the partner profile, opened right after saving. No field, default or validator is added.
    var wiz = type === 'mitra' && !edit;
    if (wiz) {
      var parts = body.split('<div class="fgrid f2">');   // [ '', name+wa, pic+category, commission+terms ... ]
      var stp = function (n, h, html) { return '<fieldset class="pos-step"><legend><span class="pos-step-n">' + n + '</span>' + t(h) + '</legend>' + html + '</fieldset>'; };
      body = stp(1, L('Profil organisasi', 'Organization profile'), '<div class="fgrid f2">' + parts[1] + '<div class="fgrid f2">' + parts[2]) +
        stp(2, L('Ketentuan kerja sama', 'Partnership terms'), '<div class="fgrid f2">' + parts.slice(3).join('<div class="fgrid f2">')) +
        stp(3, L('Pengguna & Akses', 'Users & Access'), note(t(L('Setelah disimpan, profil mitra terbuka di bagian Organisasi & PIC: buat atau hubungkan organisasi, lalu undang PIC dengan akun personal masing-masing dan cakupan lokasinya. Undangan hanya tampil di Beta.', 'After saving, the partner profile opens at Organisation & PICs: create or link the organisation, then invite each PIC with a personal account and location scope. Invitations only show on Beta.')), 'users', 'info'));
    }
    dlg({ title: edit ? L('Ubah ' + T(POS.TYPES[type]), 'Edit ' + POS.TYPES[type][1]) : L('Tambah ' + T(POS.TYPES[type]), 'Add ' + POS.TYPES[type][1]), icon: 'check', body: body,
      onOk: function (v) {
        var r = POS.saveCustomer(cx(), Object.assign({ id: c.id, type: type }, v), k);
        if (r.code === 'wa_dup' && r.match) { setTimeout(function () { var m = POS.customer(r.match); A.go(m.type === 'staf' ? 'POS-CUS-004' : m.type === 'mitra' ? 'POS-CUS-003' : 'POS-CUS-001', m.id); setTimeout(function () { A.toast(L('Nomor sudah terdaftar. Ini profil yang cocok.', 'Number already registered. Here is the matching profile.'), 'warn'); }, 350); }, 10); return true; }
        if (!r.ok) return emsg(r);
        if (wiz && !after) { var nc = r.customer; setTimeout(function () { A.go('POS-CUS-003', nc.id); setTimeout(function () { var el = document.querySelector('.pos-pics, [data-org]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); A.toast(L('Mitra ' + nc.n + ' tersimpan. Langkah 3: Organisasi & PIC.', 'Partner ' + nc.n + ' saved. Step 3: Organisation & PICs.')); }, 450); }, 50); return true; }
        if (after) after(r.customer); else done(L((edit ? 'Perubahan disimpan: ' : 'Ditambahkan: ') + r.customer.n, (edit ? 'Saved: ' : 'Added: ') + r.customer.n));
        return true;
      } });
  }
  function tierLabel(tier) { var k = POS.tierCategory ? POS.tierCategory(tier) : null; return k ? POS.CATEGORIES[k].n : POS.D.TIERS[tier].n; }
  function memberDialog(c) {
    var k = key(), list = POS.customers({}).filter(function (x) { return x.type === 'umum' || x.type === 'member'; });
    var body = fld(L('Pelanggan', 'Customer'), sel('cus', [['', L('— pilih —', '— choose —')]].concat(list.map(function (x) { return [x.id, [x.n + ' · ' + x.wa, x.n + ' · ' + x.wa]]; })), c ? c.id : ''), { req: true }) +
      '<p class="pos-catnow" data-catnow>' + (c ? t(L('Kategori saat ini: ', 'Current category: ')) + '<b>' + t(catOf(c).n) + '</b>' : '') + '</p>' +
      '<div class="fgrid f2">' + fld(L('Kategori Member', 'Member category'), sel('tier', Object.keys(POS.D.TIERS).map(function (k2) { return [k2, tierLabel(k2)]; }), c && c.tier || 'silver')) +
      fld(L('Masa aktif (bulan)', 'Validity (months)'), inp('months', 12, { num: true }), { req: true }) + '</div>' +
      fld(L('Alasan aktivasi', 'Reason'), inp('reason', '', { ph: L('Mis. pelanggan rutin, pengajuan member', 'E.g. regular customer, membership request') }), { req: true }) +
      note(t(L('Masa berlaku mengikuti aturan yang ada (1–24 bulan). Jika masih aktif, diperpanjang dari tanggal berakhir; jika sudah berakhir, mulai hari ini. Customer ID, riwayat pesanan, nota dan pembayaran tetap.', 'Validity follows the existing rule (1–24 months). If still active, it extends from the end date; if expired, it starts today. Customer ID, order history, receipts and payments stay.')), 'calendar');
    dlg({ title: L('Aktifkan / Perpanjang Member', 'Activate / Extend Membership'), icon: 'star', body: body, after: function (el) {
      var s0 = el.querySelector('[name="cus"]'), out = el.querySelector('[data-catnow]');
      s0.addEventListener('change', function () { var x = POS.customer(s0.value); out.innerHTML = x ? t(L('Kategori saat ini: ', 'Current category: ')) + '<b>' + t(catOf(x).n) + '</b>' : ''; });
    }, onOk: function (v) {
      if (!v.cus) return T(L('Pilih pelanggan.', 'Choose a customer.'));
      var r = POS.setMember(cx(), v.cus, { tier: v.tier, months: Number(v.months), reason: v.reason }, k); if (!r.ok) return emsg(r);
      done(L(r.customer.n + ' · ' + T(tierLabel(r.customer.tier)) + ' sampai ' + dk(r.customer.until) + '.', r.customer.n + ' · ' + tierLabel(r.customer.tier)[1] + ' until ' + dk(r.customer.until) + '.')); return true;
    } });
  }
  function partnerCatOpts() { return POS.CATEGORY_ORDER.filter(function (k) { return POS.CATEGORIES[k].type === 'partner'; }).map(function (k) { return [k, POS.CATEGORIES[k].n]; }); }
  function partnerCatDialog(c) {
    var body = '<p class="pos-catnow">' + t(L('Kategori saat ini: ', 'Current category: ')) + '<b>' + t(catOf(c).n) + '</b></p>' +
      fld(L('Kategori baru', 'New category'), sel('pcat', [['', L('— pilih —', '— choose —')]].concat(partnerCatOpts()), ''), { req: true }) +
      fld(L('Alasan perubahan', 'Reason'), inp('reason', '', { ph: L('Mis. kesepakatan baru', 'E.g. new agreement') }), { req: true }) +
      note(t(L('Partner 20/25/30%: harga standar dikurangi diskon. Partner Khusus: Harga Khusus tanpa diskon tambahan. Harga khusus dan SHOW/HIDE yang tersimpan tidak dihapus. Pesanan lama tetap dengan harganya.', 'Partner 20/25/30 %: standard price minus the discount. Partner Khusus: special price, no extra discount. Stored special prices and SHOW/HIDE are not deleted. Recorded orders keep their prices.')), 'tag');
    dlg({ title: L('Ubah Kategori Partner', 'Change Partner Category'), icon: 'check', body: body, onOk: function (v) {
      var r = POS.setPartnerCategory(cx(), c.id, v.pcat, v.reason); if (!r.ok) return emsg(r);
      done(L(c.n + ' sekarang ' + T(catOf(r.customer).n) + '.', c.n + ' is now ' + catOf(r.customer).n[1] + '.')); return true;
    } });
  }
  function memberSt(c) { if (c.type !== 'member') return ''; return POS.memberActive(c) ? A.chip('ok', L('Aktif s.d. ' + dk(c.until), 'Active until ' + dk(c.until)), 'star') : A.chip('mute', L('Berakhir ' + dk(c.until) + ' · harga umum', 'Ended ' + dk(c.until) + ' · standard price'), 'clock'); }
  function custOrders(id) {
    var rows = POS.orders(cx(), { cus: id });
    return A.section(L('Riwayat pesanan', 'Order history'), A.list(rows, [
      { h: L('No. Pesanan', 'Order No.'), v: function (o) { return mono(o.id); } }, { h: L('Tanggal', 'Date'), v: function (o) { return esc(dt(o.at)); } }, { h: L('Total', 'Total'), cls: 'r num', v: function (o) { return rp(o.total); } },
      { h: L('Pengerjaan', 'Work'), v: stChip }, { h: L('Pembayaran', 'Payment'), v: payChip }
    ], function (o) { return { t: esc(o.id), r: rp(o.total), s: esc(dt(o.at)), chip: stChip(o) + ' ' + payChip(o) }; }, function (o) { return href('POS-ORD-003', o.id); }, { empty: L('Belum ada pesanan.', 'No orders yet.') }), { icon: 'clipboard', count: rows.length });
  }
  function profile(c, back) {
    var acts = (can(c.type === 'mitra' ? 'pos.price.edit' : 'pos.cust.edit') ? A.btn('ghost', L('Ubah', 'Edit'), 'edit', { act: 'edit', val: c.id }) : '') +
      ((c.type === 'umum' || c.type === 'member') && can('pos.member.edit') ? A.btn('ghost', c.type === 'member' ? L('Perpanjang Member', 'Extend Membership') : L('Jadikan Member', 'Make Member'), 'star', { act: 'member', val: c.id }) : '') +
      (c.type === 'mitra' && can('pos.price.edit') ? A.btn('ghost', L('Ubah Kategori', 'Change Category'), 'tag', { act: 'pcat', val: c.id }) : '') +
      (can('pos.order.create') && (c.type !== 'staf' || c.status === 'active') ? A.btn('primary', L('Buat Pesanan', 'New Order'), 'plus', { go: 'POS-ORD-002', qs: 'cus=' + c.id }) : '');
    var info = [[L('Jenis', 'Type'), typeChip(c) + ' ' + memberSt(c)], [L('WhatsApp', 'WhatsApp'), esc(c.wa)], [L('Outlet', 'Outlet'), outletN(c.outlet)]];
    var c9 = catOf(c); if (c9.note) info[0][1] += ' <small class="sub5">' + t(c9.note) + '</small>';
    if (c.type === 'member') info.push([L('Keanggotaan', 'Membership'), esc(T(tierLabel(c.tier)))], [L('Masa berlaku', 'Validity'), esc(dk(c.from)) + ' – ' + esc(dk(c.until))]);
    if (c.type === 'staf') info.push([L('ID Karyawan', 'Employee ID'), mono(c.emp)], [L('Unit', 'Unit'), esc(c.unit)], [L('Status', 'Status'), c.status === 'active' ? A.chip('ok', L('Aktif · layanan Staff Rp15.000/kg', 'Active · Staff service Rp15,000/kg')) : A.chip('mute', L('Nonaktif · tetap tampil di pesanan lama', 'Inactive · still shown on old orders'))]);
    if (c.type === 'mitra') info.push([L('PIC', 'PIC'), esc(c.pic || '—')], [L('Diskon mitra', 'Partner discount'), c9.pricing === 'special' ? t(L('0% · Harga Khusus', '0% · Special Price')) : c.disc + '%'], [L('Komisi', 'Commission'), c.comm + '%'], [L('Termin', 'Terms'), c.termin.kind === 'date' ? t(L('tanggal ' + c.termin.v + ' tiap bulan', 'day ' + c.termin.v + ' of each month')) : t(L(c.termin.v + ' hari', c.termin.v + ' days'))], [L('Pengingat', 'Reminder'), c.remind ? t(L('Aktif', 'On')) : t(L('Tidak', 'Off'))]);
    if (c.note) info.push([L('Catatan', 'Note'), esc(c.note)]);
    return A.pageHead(c.n, outletLine(), acts) + A.section(L('Profil', 'Profile'), kv(info), { icon: 'user' }) +
      (c.type === 'mitra' ? A.section(L('Tarif khusus', 'Special rates'), partnerRates(c), { icon: 'tag', link: ['POS-SVC-003', L('Kelola', 'Manage')] }) : '') +
      (c.type === 'mitra' && window.JFCRA ? partnerOrgSection(c) : '') + custOrders(c.id) + catHistory(c) + '<p>' + A.btn('ghost', L('Kembali', 'Back'), 'arrowl', { go: back }) + '</p>';
  }
  /* ---------- JF-FIX-CUST-004: category history and Partner Organization with multiple personal PICs ---------- */
  function catName(k) { var x = POS.CATEGORIES[k]; return x ? t(x.n) : k === 'partner_unmapped' ? t(L('Partner (belum dipetakan)', 'Partner (not mapped)')) : esc(k || '—'); }
  function catHistory(c) {
    var rows = POS.categoryLog ? POS.categoryLog(c.id) : []; if (!rows.length) return '';
    return A.section(L('Riwayat kategori', 'Category history'), '<ul class="pos-ul pos-catlog">' + rows.map(function (r) {
      return '<li><span>' + (r.from ? catName(r.from) + ' → ' : '') + '<b>' + catName(r.to) + '</b><small class="sub5">' + esc(dtt(r.at)) + ' · ' + t(POS.CAT_SOURCES[r.src] || [r.src, r.src]) + (r.src === 'manual' ? ' · ' + esc(POS.whoName(r.by)) : '') + (r.reason ? ' · ' + esc(r.reason) : '') + (r.ref ? ' · ' + esc(r.ref) : '') + '</small></span></li>';
    }).join('') + '</ul>', { icon: 'history' });
  }
  var CR = window.JFCRA, CLPX = window.JFCLP;
  function picRole(k) { return CLPX && CLPX.CROLES[k] ? t(CLPX.CROLES[k].n) : esc(k); }
  function partnerOrgSection(c) {
    if (!CR || !CLPX) return '';
    var org = CR.partnerOrg(c.id), admin = can('pos.price.edit');
    if (!org) {
      return A.section(L('Organisasi & PIC', 'Organization & PICs'), A.empty(L('Partner ini belum punya organisasi di Customer Master. PIC belum bisa masuk ke Customer Portal.', 'This partner has no organization in the Customer Master yet. PICs cannot sign in to the Customer Portal yet.')) +
        (admin ? '<p class="pos-inline">' + A.btn('primary', L('Buat Organisasi', 'Create Organization'), 'plus', { act: 'orgNew', val: c.id, cls: 'btn-sm' }) + (CR.linkable().length ? ' ' + A.btn('ghost', L('Hubungkan Organisasi', 'Link Organization'), 'link', { act: 'orgLink', val: c.id, cls: 'btn-sm' }) : '') + '</p>' : ''), { icon: 'building' });
    }
    var props = CLPX.propsOfClient(org.id), list = (CLPX.clientUsers(cx(), { cl: org.id }) || { list: [] }).list;
    // NP-JFRESH-CASHIER-FIX-001 FIX-07: PIC accounts are personal data shown only to roles with client-user rights.
    // A role without that right sees that they are hidden, never a misleading "0" (no access is added).
    var sc = CLPX.scope ? CLPX.scope(cx()) : null, seePics = !!(sc && !sc.blocked && (sc.client ? sc.perms && sc.perms.users : sc.view));
    var head = kv([[L('Organisasi', 'Organization'), '<b>' + esc(org.n) + '</b> ' + mono(org.id)], [L('Lokasi', 'Locations'), props.length ? props.map(function (p) { return esc(p.n); }).join(', ') : '—'], [L('PIC', 'PICs'), seePics ? list.length + ' ' + t(L('akun personal', 'personal accounts')) : '<span class="sub5">' + t(L('Hanya terlihat oleh Admin', 'Visible to Admins only')) + '</span>']]);
    var rows = list.length ? '<ul class="pos-ul pos-pics">' + list.map(function (u) {
      var acts = '';
      if (admin && CLPX.isAdminFor(cx(), org.id)) {
        if (u.st === 'invited') acts += A.btn('ghost', L('Demo: terima undangan', 'Demo: accept invitation'), 'checkc', { act: 'picAccept', val: u.uid, cls: 'btn-sm' });
        else if (u.st === 'active') acts += A.btn('ghost', L('Nonaktifkan', 'Deactivate'), 'ban', { act: 'picOff', val: u.uid, cls: 'btn-sm' });
        else acts += A.btn('ghost', L('Aktifkan', 'Activate'), 'checkc', { act: 'picOn', val: u.uid, cls: 'btn-sm' });
      }
      return '<li data-pic="' + esc(u.uid) + '"><span><b>' + esc(u.name) + '</b><small class="sub5">' + mono(u.uid) + ' · ' + esc(u.email || '—') + ' · ' + picRole(u.role) + ' · ' + t(u.scopeLabel) + '</small></span><span class="pos-pic-r">' + A.chip(u.tone, u.stLabel) + acts + '</span></li>';
    }).join('') + '</ul>' : seePics ? A.empty(L('Belum ada PIC.', 'No PIC yet.')) : note(t(L('Daftar PIC dan akunnya dikelola Admin. Kasir cukup memilih mitra saat membuat pesanan.', 'The PIC list and accounts are managed by an Admin. Cashiers just choose the partner when taking an order.')), 'shield', 'info');
    return A.section(L('Organisasi & PIC', 'Organization & PICs'), head + rows +
      (admin ? '<p class="pos-inline">' + A.btn('primary', L('Undang PIC', 'Invite PIC'), 'plus', { act: 'picAdd', val: c.id, cls: 'btn-sm' }) + '</p>' : '') +
      note(t(L('Setiap PIC memakai akun personal. Hak akses mengikuti role klien yang dipilih Admin; tidak ada akses penuh otomatis. Undangan hanya tampil di Beta (tidak dikirim ke luar).', 'Each PIC uses a personal account. Access follows the client role the Admin chooses; nothing is granted in full automatically. Invitations stay on Beta (nothing is sent outside).')), 'shield'), { icon: 'building', count: list.length });
  }
  function orgDialog(c, link) {
    var body = link ? fld(L('Organisasi yang ada', 'Existing organization'), sel('cl', [['', L('— pilih —', '— choose —')]].concat(CR.linkable().map(function (x) { return [x.id, [x.n + ' · ' + x.id, x.n + ' · ' + x.id]]; })), ''), { req: true })
      : fld(L('Nama organisasi', 'Organization name'), inp('n', c.n, { ro: true })) + fld(L('Jenis', 'Type'), sel('type', Object.keys(window.JFCOMM.CLIENT_TYPES).filter(function (k) { return k !== 'personal'; }).map(function (k) { return [k, window.JFCOMM.CLIENT_TYPES[k]]; }), 'villa'));
    body += fld(L('Alasan', 'Reason'), inp('reason', '', { ph: L('Mis. kerja sama baru', 'E.g. new partnership') }), { req: true });
    dlg({ title: link ? L('Hubungkan Organisasi', 'Link Organization') : L('Buat Organisasi Partner', 'Create Partner Organization'), icon: link ? 'link' : 'plus', body: body, onOk: function (v) {
      var r = CR.linkPartnerOrg(cx(), c.id, link ? { cl: v.cl } : { create: true, type: v.type }, v.reason); if (!r.ok) return emsg(r);
      done(L('Organisasi ' + r.org.n + ' terhubung ke ' + c.n + '.', 'Organization ' + r.org.n + ' linked to ' + c.n + '.')); return true;
    } });
  }
  function picDialog(c) {
    var org = CR.partnerOrg(c.id); if (!org) return;
    var props = CLPX.propsOfClient(org.id);
    var body = '<div class="fgrid f2">' + fld(L('Nama lengkap', 'Full name'), inp('name', ''), { req: true }) + fld(L('Email', 'Email'), inp('email', '', { type: 'email', ph: L('nama@email.com', 'name@email.com') }), { req: true }) + '</div>' +
      '<div class="fgrid f2">' + fld(L('No. telepon', 'Phone'), inp('phone', '', { type: 'tel', ph: '+62 8…' })) + fld(L('Jabatan', 'Position'), inp('pos', '', { ph: L('Mis. Front Office', 'E.g. Front Office') })) + '</div>' +
      '<div class="fgrid f2">' + fld(L('Role PIC', 'PIC role'), sel('role', [['', L('— pilih role —', '— choose a role —')]].concat(CLPX.CROLE_ORDER.map(function (k) { return [k, CLPX.CROLES[k].n]; })), ''), { req: true }) +
      fld(L('Cakupan lokasi', 'Location scope'), sel('scope', Object.keys(CLPX.SCOPES).map(function (k) { return [k, CLPX.SCOPES[k]]; }), 'single'), { req: true }) + '</div>' +
      '<fieldset class="pos-props"><legend>' + t(L('Lokasi (untuk cakupan terpilih / satu lokasi)', 'Locations (for selected / single scope)')) + '</legend>' + props.map(function (p) { return '<label class="pos-chk"><input type="checkbox" name="prop_' + esc(p.id) + '"><span>' + esc(p.n) + '</span></label>'; }).join('') + '</fieldset>' +
      note(t(L('Hak akses per role (pickup, pesanan, tagihan, pembayaran, kelola user) mengikuti matriks role klien yang sudah ada. Pilih role terkecil yang cukup.', 'Permissions per role (pickup, orders, invoice, payment, user management) follow the existing client role matrix. Choose the smallest role that is enough.')), 'shield');
    dlg({ title: L('Undang PIC · ' + org.n, 'Invite PIC · ' + org.n), icon: 'plus', ok: L('Simpan Undangan', 'Save Invitation'), body: body, onOk: function (v) {
      var sel0 = props.filter(function (p) { return v['prop_' + p.id]; }).map(function (p) { return p.id; });
      var r = CLPX.addClientUser(cx(), { cl: org.id, name: v.name, email: v.email, phone: v.phone, pos: v.pos, role: v.role, scope: v.scope, props: sel0 });
      if (!r.ok) return emsg(r);
      done(L('Undangan PIC tersimpan: ' + r.user.name + ' (' + r.user.uid + ').', 'PIC invitation saved: ' + r.user.name + ' (' + r.user.uid + ').')); return true;
    } });
  }
  function picAcceptDialog(uid) {
    var body = note(t(L('Demo: PIC menerima undangan dan membuat password pribadinya sendiri (bukan password demo bersama).', 'Demo: the PIC accepts the invitation and creates a personal password (not the shared demo password).')), 'key') +
      fld(L('Password baru', 'New password'), inp('p1', '', { type: 'password' }), { req: true }) + fld(L('Konfirmasi password', 'Confirm password'), inp('p2', '', { type: 'password' }), { req: true });
    dlg({ title: L('Terima Undangan PIC', 'Accept PIC Invitation'), icon: 'checkc', body: body, onOk: function (v) {
      var r = CLPX.acceptInvite(uid, { p1: v.p1, p2: v.p2 }); if (!r.ok) return emsg(r);
      done(L('PIC aktif: ' + r.user.name + '.', 'PIC active: ' + r.user.name + '.')); return true;
    } });
  }
  function picStatusDialog(uid, on) {
    dlg({ title: on ? L('Aktifkan PIC', 'Activate PIC') : L('Nonaktifkan PIC', 'Deactivate PIC'), icon: on ? 'checkc' : 'ban', body: fld(L('Alasan', 'Reason'), inp('reason', ''), { req: true }) +
      (on ? '' : note(t(L('Hanya akses PIC ini yang dicabut. Organisasi, PIC lain, pesanan, nota, pembayaran dan riwayat tetap.', 'Only this PIC loses access. The organization, other PICs, orders, receipts, payments and history stay.')), 'shield')), onOk: function (v) {
      var r = on ? CLPX.reactivate(cx(), uid, v.reason) : CLPX.deactivate(cx(), uid, v.reason); if (!r.ok) return emsg(r);
      done(on ? L('PIC diaktifkan.', 'PIC activated.') : L('PIC dinonaktifkan.', 'PIC deactivated.')); return true;
    } });
  }
  function partnerRates(c) {
    var keys = Object.keys(c.rates || {});
    if (POS.isKhusus(c)) { var nh = 0, nv = 0; POS.items({}).forEach(function (it) { Object.keys(POS.D.SPEEDS).forEach(function (sp) { if (!(it.rates[sp] > 0) || it.code === POS.D.STAFF_ITEM) return; if (POS.available(c, it.code, sp)) nv++; else nh++; }); }); return A.empty(L('Partner Khusus · ' + nv + ' layanan tersedia, ' + nh + ' tidak tersedia (HIDE atau tanpa harga).', 'Partner Khusus · ' + nv + ' services available, ' + nh + ' not available (HIDE or no price).')); }
    if (!keys.length) return A.empty(L('Belum ada tarif khusus. Item memakai tarif standar dengan diskon mitra ' + c.disc + '%.', 'No special rates. Items use the standard rate with the ' + c.disc + '% partner discount.'));
    return '<ul class="pos-ul">' + keys.map(function (k) { var a = k.split('|'), it = POS.item(a[0]); return '<li><span>' + esc(it ? it.n : a[0]) + ' · ' + t(POS.D.SPEEDS[a[1]].n) + '</span><b class="num">' + rp(c.rates[k]) + '</b></li>'; }).join('') + '</ul>';
  }
  function custActs(type, back) {
    return {
      add: function () { custDialog(type); },
      edit: function (el) { var c = POS.customer(el.getAttribute('data-val')); custDialog(c.type === 'member' ? 'umum' : c.type, c); },
      member: function (el) { if (!can('pos.member.edit')) return A.toast(L('Hanya Admin yang bisa mengaktifkan atau memperpanjang member.', 'Only an Admin can activate or extend a membership.')); memberDialog(POS.customer(el.getAttribute('data-val'))); },
      pcat: function (el) { partnerCatDialog(POS.customer(el.getAttribute('data-val'))); },
      orgNew: function (el) { orgDialog(POS.customer(el.getAttribute('data-val')), false); },
      orgLink: function (el) { orgDialog(POS.customer(el.getAttribute('data-val')), true); },
      picAdd: function (el) { picDialog(POS.customer(el.getAttribute('data-val'))); },
      picAccept: function (el) { picAcceptDialog(el.getAttribute('data-val')); },
      picOff: function (el) { picStatusDialog(el.getAttribute('data-val'), false); },
      picOn: function (el) { picStatusDialog(el.getAttribute('data-val'), true); }
    };
  }
  function custList(type, opt) {
    return function (ctx) {
      if (ctx.rec) { var c = POS.customer(ctx.rec); if (!c) return A.stateCard('empty', POS.MSG.notfound, A.backBtn()); return profile(c, ctx.s.id); }
      var all = POS.customers({ q: q().q }).filter(opt.filter), st = q().st;
      var rows = all.filter(function (c) { return !st || (opt.stOf ? opt.stOf(c) === st : true); });
      var perm = type === 'mitra' ? 'pos.price.edit' : type === 'member' ? 'pos.member.edit' : 'pos.cust.edit', addBtn = A.pbtn(perm, 'primary', opt.add, 'plus', { act: 'add' });
      var body = rows.length ? A.list(rows, opt.cols, opt.card, function (c) { return href(ctx.s.id, c.id); }) :
        A.stateCard('empty', q().q ? L('Tidak ada yang cocok dengan "' + q().q + '".', 'Nothing matches "' + q().q + '".') : ctx.s.emp, (q().q || st ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: ctx.s.id }) : '') + addBtn);
      // v1.1 §6: an ordinary cashier gets a short pointer instead of a create button (no disabled fake action).
      var adminRef = type === 'mitra' && !can('pos.price.edit') ? note(t(L('Mitra baru didaftarkan oleh Admin. Hubungi Admin untuk menambah mitra atau PIC.', 'New partners are registered by an Admin. Contact an Admin to add a partner or PIC.')), 'info', 'info') : '';
      // FIX-02: a cashier sees the member status, benefit and expiry; activation and extension are done by an Admin.
      if (type === 'member' && !can('pos.member.edit')) adminRef = note(t(L('Aktivasi dan perpanjangan member dilakukan oleh Admin. Kasir bisa melihat status, benefit dan masa berlaku; harga member tetap berlaku di pesanan.', 'Memberships are activated and extended by an Admin. Cashiers can see the status, benefit and validity; member prices still apply to orders.')), 'info', 'info');
      return A.pageHead(null, t(ctx.s.pur), (opt.head || '') + addBtn) + A.filters(opt.filters || [], { force: true, search: L('Cari nama atau WhatsApp', 'Search name or WhatsApp') }) + adminRef + body;
    };
  }
  V['POS-CUS-001'] = {
    render: custList('umum', { add: L('Tambah Konsumen', 'Add Consumer'), filter: function (c) { return c.type === 'umum' || c.type === 'member'; },
      cols: [{ h: L('Nama', 'Name'), v: function (c) { return '<b>' + esc(c.n) + '</b>'; } }, { h: L('WhatsApp', 'WhatsApp'), v: function (c) { return esc(c.wa); } }, { h: L('Jenis', 'Type'), v: function (c) { return typeChip(c) + ' ' + memberSt(c); } }, { h: L('Pesanan', 'Orders'), cls: 'r num', v: function (c) { return POS.orders(cx(), { cus: c.id }).length; } }],
      card: function (c) { return { t: esc(c.n), s: esc(c.wa), chip: typeChip(c) + ' ' + memberSt(c) }; } }),
    act: custActs('umum')
  };
  V['POS-CUS-002'] = {
    render: custList('member', { add: L('Aktifkan / Perpanjang', 'Activate / Extend'), filter: function (c) { return c.type === 'member'; }, stOf: function (c) { return POS.memberActive(c) ? 'on' : 'off'; },
      filters: [{ k: 'st', l: L('Status', 'Status'), opts: [['on', L('Aktif', 'Active')], ['off', L('Berakhir', 'Ended')]], fn: function () { return true; } }],
      head: '<span class="pos-tiers">' + Object.keys(POS.D.TIERS).map(function (k) { return A.chip('info', tierLabel(k), 'star'); }).join('') + '</span>',
      cols: [{ h: L('Nama', 'Name'), v: function (c) { return '<b>' + esc(c.n) + '</b>'; } }, { h: L('Kategori', 'Category'), v: function (c) { return esc(T(tierLabel(c.tier))); } }, { h: L('Mulai', 'From'), v: function (c) { return esc(dk(c.from)); } }, { h: L('Status', 'Status'), v: memberSt }],
      card: function (c) { return { t: esc(c.n), r: esc(T(tierLabel(c.tier))), chip: memberSt(c) }; } }),
    act: Object.assign(custActs('member'), { add: function () { if (!can('pos.member.edit')) return A.toast(L('Hanya Admin yang bisa mengaktifkan atau memperpanjang member.', 'Only an Admin can activate or extend a membership.')); memberDialog(null); } })
  };
  // custDialog for a member edits name/WA only (type stays member): saveCustomer keeps the existing type.
  V['POS-CUS-003'] = {
    render: custList('mitra', { add: L('Tambah Mitra', 'Add Partner'), filter: function (c) { return c.type === 'mitra'; },
      cols: [{ h: L('Mitra', 'Partner'), v: function (c) { return '<b>' + esc(c.n) + '</b><small class="sub5">' + esc(c.pic || '') + '</small>'; } }, { h: L('Kategori', 'Category'), v: function (c) { return typeChip(c); } }, { h: L('Komisi', 'Commission'), cls: 'r num', v: function (c) { return c.comm + '%'; } },
        { h: L('Termin', 'Terms'), v: function (c) { return c.termin.kind === 'date' ? t(L('tgl ' + c.termin.v, 'day ' + c.termin.v)) : t(L(c.termin.v + ' hari', c.termin.v + ' days')); } }, { h: L('Tarif khusus', 'Special rates'), cls: 'r num', v: function (c) { return Object.keys(c.rates || {}).length; } },
        { h: L('Saldo terbuka', 'Open balance'), cls: 'r num', v: function (c) { return rp(POS.orders(cx(), { cus: c.id }).reduce(function (a, o) { return a + POS.payInfo(o).rest; }, 0)); } }],
      card: function (c) { return { t: esc(c.n), r: '', s: t(L('Komisi ', 'Commission ')) + c.comm + '%', chip: typeChip(c) }; } }),
    act: custActs('mitra')
  };
  V['POS-CUS-004'] = {
    render: custList('staf', { add: L('Tambah Staf', 'Add Staff'), filter: function (c) { return c.type === 'staf'; }, stOf: function (c) { return c.status; },
      filters: [{ k: 'st', l: L('Status', 'Status'), opts: [['active', L('Aktif', 'Active')], ['inactive', L('Nonaktif', 'Inactive')]], fn: function () { return true; } }],
      cols: [{ h: L('Nama', 'Name'), v: function (c) { return '<b>' + esc(c.n) + '</b>'; } }, { h: L('ID Karyawan', 'Employee ID'), v: function (c) { return mono(c.emp); } }, { h: L('Unit / Outlet', 'Unit / Outlet'), v: function (c) { return esc(c.unit); } },
        { h: L('WhatsApp', 'WhatsApp'), v: function (c) { return esc(c.wa); } }, { h: L('Status', 'Status'), v: function (c) { return c.status === 'active' ? A.chip('ok', L('Aktif', 'Active')) : A.chip('mute', L('Nonaktif', 'Inactive')); } }],
      card: function (c) { return { t: esc(c.n), r: esc(c.emp), s: esc(c.unit), chip: c.status === 'active' ? A.chip('ok', L('Aktif', 'Active')) : A.chip('mute', L('Nonaktif', 'Inactive')) }; } }),
    act: custActs('staf')
  };

  /* ================= M02 Layanan & Harga ================= */
  var CAT_TABS = Object.keys(POS.D.CATS).map(function (k) { return [k, POS.D.CATS[k].n]; });
  function unitL(it) { return it.unit === 'kg' ? t(L('per kg', 'per kg')) : t(L('per item', 'per item')); }
  function activeChip(it) { return it.active ? A.chip('ok', L('Aktif', 'Active')) : A.chip('mute', L('Nonaktif · tidak tampil di pesanan baru', 'Inactive · hidden from new orders')); }
  V['POS-SVC-001'] = {
    render: function (ctx) {
      var cat = q().cat || 'linen', rows = POS.items({ cat: cat, all: true }).filter(function (i) { return !q().q || (i.code + ' ' + i.n).toLowerCase().indexOf(q().q.toLowerCase()) >= 0; });
      var edit = can('pos.price.edit');
      return A.pageHead(null, t(ctx.s.pur)) + tabs(CAT_TABS, cat, 'cat') + A.filters([], { force: true, search: L('Cari kode atau nama item', 'Search item code or name') }) +
        A.list(rows, [{ h: L('Kode', 'Code'), v: function (i) { return mono(i.code); } }, { h: L('Nama', 'Name'), v: function (i) { return '<b>' + esc(i.n) + '</b>'; } }, { h: L('Satuan', 'Unit'), v: unitL },
          { h: L('Tarif Reguler', 'Regular Rate'), cls: 'r num', v: function (i) { return rp(i.rates.reg); } }, { h: L('Status', 'Status'), v: activeChip },
          { h: '', v: function (i) { return edit && i.code !== POS.D.STAFF_ITEM ? A.btn('ghost', i.active ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), i.active ? 'eye' : 'check', { act: 'toggle', val: i.code, cls: 'btn-sm' }) : ''; } }],
        function (i) { return { t: esc(i.n), r: rp(i.rates.reg), s: mono(i.code) + ' · ' + unitL(i), chip: activeChip(i) }; }, null, { empty: L('Tidak ada item yang cocok.', 'No matching items.') }) +
        note(t(L('Layanan Staff Rp15.000/kg hanya bisa dipilih untuk staf aktif.', 'The Staff service Rp15,000/kg can only be chosen for active staff.')), 'idcard') + demoNote();
    },
    act: { toggle: function (el) { var it = POS.item(el.getAttribute('data-val')), r = POS.setItemActive(cx(), it.code, !it.active); if (!r.ok) return A.toast(emsg(r), 'crit'); done(it.active ? L(it.n + ' aktif.', it.n + ' is active.') : L(it.n + ' nonaktif untuk pesanan baru.', it.n + ' is inactive for new orders.')); } }
  };
  function hrs(h) { return h >= 24 ? t(L((h / 24) + ' hari', (h / 24) + ' day(s)')) : t(L(h + ' jam', h + ' hours')); }
  V['POS-SVC-002'] = {
    render: function (ctx) {
      var cat = q().cat || 'linen', rows = POS.items({ cat: cat, all: true }), edit = can('pos.price.edit'), SP = POS.D.SPEEDS;
      var cols = [{ h: L('Item', 'Item'), v: function (i) { return '<b>' + esc(i.n) + '</b><small class="sub5">' + mono(i.code) + ' · ' + unitL(i) + '</small>'; } }].concat(Object.keys(SP).map(function (k) {
        return { h: SP[k].n, cls: 'r num', v: function (i) { return rp(i.rates[k]) + '<small class="sub5">' + hrs(SP[k].h[i.cat]) + '</small>'; } };
      })).concat([{ h: '', v: function (i) { return edit && i.code !== POS.D.STAFF_ITEM ? A.btn('ghost', L('Ubah Tarif', 'Edit Rates'), 'edit', { act: 'rate', val: i.code, cls: 'btn-sm' }) : ''; } }]);
      return A.pageHead(null, t(ctx.s.pur)) + tabs(CAT_TABS, cat, 'cat') +
        A.list(rows, cols, function (i) { return { t: esc(i.n), r: rp(i.rates.reg), s: Object.keys(SP).map(function (k) { return t(SP[k].n) + ' ' + rp(i.rates[k]) + ' · ' + hrs(SP[k].h[i.cat]); }).join('<br>') }; }) +
        note(t(L('Tenggat pesanan baru mengikuti pengerjaan per baris. Pesanan lama tetap memakai tarif saat dibuat.', 'New order deadlines follow each line\'s speed. Old orders keep the rate they were created with.')), 'clock') + demoNote();
    },
    act: { rate: function (el) {
      var it = POS.item(el.getAttribute('data-val')), SP = POS.D.SPEEDS;
      dlg({ title: L('Ubah tarif · ' + it.n, 'Edit rates · ' + it.n), icon: 'tag', body: '<div class="fgrid f3">' + Object.keys(SP).map(function (k) { return fld(SP[k].n, inp(k, it.rates[k], { num: true }), { req: true, hint: hrs(SP[k].h[it.cat]) }); }).join('') + '</div>',
        onOk: function (v) { var c0 = cx(); for (var k in SP) { if (Number(v[k]) !== it.rates[k]) { var r = POS.setRate(c0, it.code, k, Number(String(v[k]).replace(/\./g, ''))); if (!r.ok) return emsg(r); } } done(L('Tarif ' + it.n + ' disimpan.', it.n + ' rates saved.')); return true; } });
    } }
  };
  /* JF-FIX-CUST-005 · Partner Khusus special price (JF-BR-PSP-001). Layout = original screenshot: one card per item,
     columns Layanan · Harga Master · Harga Khusus (input, hint below) + Status SHOW / HIDE to the right (v1.5).
     Every write goes through JFPOS.setPartnerRate / setPartnerVis (permission, validation, audit). */
  function pspId(s) { return 'psp-' + String(s).replace(/[^A-Za-z0-9]/g, '-'); }
  function pspSt(m, level, key, edit, label) {
    var on = POS.visOf(m, level, key) === 'show', txt = on ? 'SHOW' : 'HIDE';
    var aria = t(L((label ? label + ': ' : '') + (on ? 'ditampilkan. Klik untuk HIDE.' : 'disembunyikan. Klik untuk SHOW.'), (label ? label + ': ' : '') + (on ? 'shown. Click to HIDE.' : 'hidden. Click to SHOW.')));
    if (!edit) return '<span class="psp-st ' + (on ? 'is-show' : 'is-hide') + '">' + txt + '</span>';
    return '<button type="button" id="' + pspId(level + '-' + key) + '" class="psp-st ' + (on ? 'is-show' : 'is-hide') + '" data-act="pspVis" data-val="' + esc(m.id + '~' + level + '~' + key) + '" aria-pressed="' + on + '" aria-label="' + esc(aria) + '">' + txt + '</button>';
  }
  function pspView(ctx, m, ms, edit) {
    var SP = POS.D.SPEEDS, f = q().vis || '', cats = Object.keys(POS.D.CATS).filter(function (k) { return !q().cat || q().cat === k; });
    var pick = A.filters([{ k: 'm', l: L('Mitra', 'Partner'), opts: ms.map(function (x) { return [x.id, [x.n, x.n]]; }), fn: function () { return true; } }, { k: 'cat', l: L('Kategori', 'Category'), opts: CAT_TABS, fn: function () { return true; } },
      { k: 'vis', l: L('Status', 'Status'), opts: [['show', L('SHOW', 'SHOW')], ['hide', L('HIDE', 'HIDE')]], fn: function () { return true; } }], { force: true });
    var shown = 0;
    var body = cats.map(function (cat) {
      var unit = POS.D.CATS[cat].unit === 'kg' ? '/kg' : '/pcs', menuHide = POS.visOf(m, 'menu', cat) === 'hide';
      var cards = POS.items({ cat: cat }).filter(function (i) { return i.code !== POS.D.STAFF_ITEM; }).map(function (it) {
        var itemHide = POS.visOf(m, 'item', it.code) === 'hide';
        var rows = Object.keys(SP).filter(function (sp) { return it.rates[sp] > 0; }).filter(function (sp) {
          var eff = !menuHide && !itemHide && POS.visOf(m, 'svc', it.code + '|' + sp) === 'show';
          return !f || (f === 'show' ? eff : !eff);
        });
        if (!rows.length) return '';
        shown += rows.length;
        return '<section class="psp-card' + (itemHide || menuHide ? ' is-off' : '') + '" data-item="' + esc(it.code) + '"><header class="psp-ch"><h3>' + esc(it.n) + '</h3>' + pspSt(m, 'item', it.code, edit, it.n) + '</header>' +
          '<div class="psp-grid" role="table" aria-label="' + esc(it.n) + '"><div class="psp-r psp-hd" role="row"><span role="columnheader">' + t(L('Layanan', 'Service')) + '</span><span role="columnheader" class="r">' + t(L('Harga Master', 'Master Price')) + '</span><span role="columnheader">' + t(L('Harga Khusus', 'Special Price')) + '</span><span role="columnheader" class="psp-u">' + unit + '</span></div>' +
          rows.map(function (sp) {
            var k = it.code + '|' + sp, v = m.rates[k], master = it.rates[sp], av = POS.availability(m, it.code, sp);
            var hint = v == null ? L('Kosong · tidak tersedia', 'Empty · not available') : v === master ? L('Harga master', 'Master price') : L('Harga khusus', 'Special price');
            var lab = t(L('Harga khusus ' + it.n + ' ' + T(SP[sp].n), 'Special price ' + it.n + ' ' + SP[sp].n[1]));
            return '<div class="psp-r' + (av.ok ? '' : ' is-na') + '" role="row" data-k="' + esc(k) + '"><span role="cell">' + t(SP[sp].n) + '</span><span role="cell" class="r num" data-l="' + esc(t(L('Harga Master', 'Master Price'))) + '">' + rp(master) + '</span>' +
              '<span role="cell" class="psp-in"><input id="' + pspId('in-' + k) + '" type="text" inputmode="numeric" value="' + (v == null ? '' : v) + '" aria-label="' + esc(lab) + '"' + (edit ? ' data-chg="pspRate" data-val="' + esc(m.id + '~' + k) + '"' : ' readonly') + '><small class="' + (v == null ? 'psp-empty' : '') + '">' + t(hint) + '</small></span>' +
              '<span role="cell" class="psp-sc">' + pspSt(m, 'svc', k, edit, it.n + ' ' + T(SP[sp].n)) + '</span></div>';
          }).join('') + '</div></section>';
      }).join('');
      if (!cards) return '';
      return '<div class="psp-menu' + (menuHide ? ' is-off' : '') + '" data-menu="' + cat + '"><header class="psp-mh"><h2>' + t(POS.D.CATS[cat].n) + '</h2>' + pspSt(m, 'menu', cat, edit, T(POS.D.CATS[cat].n)) + '</header>' + cards + '</div>';
    }).join('');
    return A.pageHead(null, t(ctx.s.pur)) + pick +
      note(t(L(m.n + ' · Partner Khusus: harga khusus adalah harga akhir tanpa diskon. Harga kosong = tidak tersedia (bukan Rp0). SHOW / HIDE tidak mengubah harga. Kasir dan Portal Pelanggan hanya menampilkan yang SHOW dan berharga.', m.n + ' · Partner Khusus: the special price is final, no discount. Empty = not available (never Rp0). SHOW / HIDE never changes the price. Cashier and Customer Portal show only what is SHOW and priced.')), 'tag') +
      (shown ? '<div class="psp">' + body + '</div>' : A.stateCard('empty', L('Tidak ada baris yang cocok dengan filter.', 'No rows match the filter.'))) +
      note(t(L('Default SHOW untuk mitra baru masih TBC; di Beta dipakai sebagai nilai uji (provisional).', 'Default SHOW for new partners is TBC; Beta uses it as a provisional test value.')), 'alert', 'warn') + demoNote();
  }
  function pspLookup(ctx, m, ms) {
    var SP = POS.D.SPEEDS, f = q().vis || '', qq = String(q().q || '').toLowerCase();
    var pick = A.filters([{ k: 'm', l: L('Mitra', 'Partner'), opts: ms.map(function (x) { return [x.id, [x.n, x.n]]; }), fn: function () { return true; } }, { k: 'cat', l: L('Kategori', 'Category'), opts: CAT_TABS, fn: function () { return true; } },
      { k: 'vis', l: L('Tampilkan', 'Show'), opts: [['show', L('Tersedia', 'Available')], ['hide', L('Tidak tersedia', 'Not available')]], fn: function () { return true; } }], { force: true, search: L('Cari item', 'Search item') });
    var rows = [];
    POS.items({}).forEach(function (it) {
      if (it.code === POS.D.STAFF_ITEM || (q().cat && it.cat !== q().cat) || (qq && (it.n + ' ' + it.code).toLowerCase().indexOf(qq) < 0)) return;
      Object.keys(SP).forEach(function (sp) { if (!(it.rates[sp] > 0)) return; var p = POS.priceFor(m, it.code, sp); if (!f || (f === 'hide' ? !p.ok : p.ok)) rows.push({ i: it, k: sp, p: p }); });
    });
    var unit = function (it) { return it.unit === 'kg' ? '/kg' : '/pcs'; };
    return A.pageHead(null, esc(m.n) + ' · ' + t(L('Partner Khusus', 'Partner Khusus'))) + pick +
      A.list(rows, [{ h: L('Item', 'Item'), v: function (r) { return '<b>' + esc(r.i.n) + '</b><small class="sub5">' + t(POS.D.CATS[r.i.cat].n) + '</small>'; } }, { h: L('Pengerjaan', 'Speed'), v: function (r) { return t(SP[r.k].n); } },
        { h: L('Harga untuk mitra', 'Partner price'), cls: 'r num', v: function (r) { return r.p.ok ? '<b>' + rp(r.p.price) + '</b> <small class="sub5">' + unit(r.i) + '</small>' : A.chip('mute', L('Tidak tersedia', 'Not available')); } }],
        function (r) { return { t: esc(r.i.n), r: r.p.ok ? rp(r.p.price) + ' ' + unit(r.i) : t(L('Tidak tersedia', 'Not available')), s: t(SP[r.k].n) }; }, null,
        { empty: L('Tidak ada harga yang cocok dengan filter.', 'No prices match the filter.') }) +
      note(t(L('Harga khusus adalah harga akhir tanpa diskon. Yang tidak tersedia (HIDE atau tanpa harga) tidak bisa dipesan. Perubahan harga dan SHOW/HIDE dilakukan oleh pemegang izin ubah tarif.', 'The special price is final, no discount. Unavailable lines (HIDE or no price) cannot be ordered. Prices and SHOW/HIDE are changed by holders of the tariff permission.')), 'tag');
  }
  V['POS-SVC-003'] = {
    render: function (ctx) {
      var ms = POS.customers({ type: 'mitra' }), mid = q().m || (ms[0] && ms[0].id), m = POS.customer(mid), edit = can('pos.price.edit'), SP = POS.D.SPEEDS;
      if (!m) return A.pageHead(null, t(ctx.s.pur)) + A.stateCard('empty', L('Belum ada mitra.', 'No partners yet.'));
      // NP-JFRESH-CASHIER-UX-001 §12.3: the cashier only views effective Partner pricing. The editing grid (SHOW / HIDE,
      // special price inputs) stays exactly as it is for accounts with pos.price.edit; without it, a compact read-only lookup.
      if (POS.isKhusus(m)) return edit ? pspView(ctx, m, ms, edit) : pspLookup(ctx, m, ms);
      var items = POS.items({ all: false }).filter(function (i) { return i.code !== POS.D.STAFF_ITEM && (!q().cat || i.cat === q().cat); });
      var rows = []; items.forEach(function (i) { Object.keys(SP).forEach(function (k) { rows.push({ i: i, k: k, p: POS.priceFor(m, i.code, k) }); }); });
      if (q().only === '1') rows = rows.filter(function (r) { return r.p.rule === 'mitra-rate'; });
      var pick = A.filters([{ k: 'm', l: L('Mitra', 'Partner'), opts: ms.map(function (x) { return [x.id, [x.n, x.n]]; }), fn: function () { return true; } }, { k: 'cat', l: L('Kategori', 'Category'), opts: CAT_TABS, fn: function () { return true; } }, { k: 'only', l: L('Tampilkan', 'Show'), opts: [['1', L('Hanya tarif khusus', 'Special rates only')]], fn: function () { return true; } }], { force: true });
      return A.pageHead(null, t(ctx.s.pur)) + pick + note(t(L(m.n + ': tarif khusus menjadi tarif akhir. Tanpa tarif khusus, tarif standar dipotong diskon mitra ' + m.disc + '%.', m.n + ': a special rate is the final rate. Without one, the standard rate gets the ' + m.disc + '% partner discount.')), 'tag') +
        A.list(rows, [{ h: L('Item', 'Item'), v: function (r) { return '<b>' + esc(r.i.n) + '</b><small class="sub5">' + mono(r.i.code) + '</small>'; } }, { h: L('Pengerjaan', 'Speed'), v: function (r) { return t(SP[r.k].n); } },
          { h: L('Tarif standar', 'Standard rate'), cls: 'r num', v: function (r) { return rp(r.p.base); } }, { h: L('Tarif akhir', 'Final rate'), cls: 'r num', v: function (r) { return '<b>' + rp(r.p.price) + '</b>'; } },
          { h: L('Dasar', 'Basis'), v: function (r) { return A.chip(r.p.rule === 'mitra-rate' ? 'appr' : r.p.rule === 'mitra-disc' ? 'info' : 'mute', POS.RULES[r.p.rule]); } },
          { h: '', v: function (r) { return edit ? A.btn('ghost', L('Atur', 'Set'), 'edit', { act: 'set', val: m.id + '|' + r.i.code + '|' + r.k, cls: 'btn-sm' }) : ''; } }],
        function (r) { return { t: esc(r.i.n) + ' · ' + t(SP[r.k].n), r: rp(r.p.price), s: t(POS.RULES[r.p.rule]) + ' · ' + t(L('standar ', 'standard ')) + rp(r.p.base) }; }, null, { empty: L('Belum ada tarif khusus untuk mitra ini.', 'No special rates for this partner.') }) + demoNote();
    },
    chg: { pspRate: function (el) {
      var a = el.getAttribute('data-val').split('~'), k = a[1].split('|'), raw = String(el.value || '').replace(/[.\s]/g, '');
      var r = POS.setPartnerRate(cx(), a[0], k[0], k[1], raw === '' ? null : Number(raw));
      // Update the row in place (no re-render) so a click on SHOW / HIDE right after typing is not lost.
      var m = POS.customer(a[0]), it = POS.item(k[0]), v = m && m.rates[a[1]], row = el.closest('.psp-r'), hint = row && row.querySelector('.psp-in small');
      el.value = v == null ? '' : v;
      if (hint) { hint.textContent = t(v == null ? L('Kosong · tidak tersedia', 'Empty · not available') : it && v === it.rates[k[1]] ? L('Harga master', 'Master price') : L('Harga khusus', 'Special price')); hint.className = v == null ? 'psp-empty' : ''; }
      if (row && m) row.classList.toggle('is-na', !POS.available(m, k[0], k[1]));
      if (!r.ok) return A.toast(emsg(r), 'crit');
      if (!r.same) A.toast(raw === '' ? L('Harga dikosongkan. Item ini tidak tersedia untuk mitra.', 'Price cleared. This item is not available for the partner.') : L('Harga khusus disimpan.', 'Special price saved.'), 'ok');
    } },
    act: { pspVis: function (el) {
      var a = el.getAttribute('data-val').split('~'), m = POS.customer(a[0]), on = POS.visOf(m, a[1], a[2]) === 'show';
      var r = POS.setPartnerVis(cx(), a[0], a[1], a[2], !on);
      if (!r.ok) return A.toast(emsg(r), 'crit');
      // Update in place (no re-render): focus stays on the same SHOW / HIDE control for keyboard users.
      var now = POS.visOf(m, a[1], a[2]) === 'show';
      el.textContent = now ? 'SHOW' : 'HIDE'; el.className = 'psp-st ' + (now ? 'is-show' : 'is-hide'); el.setAttribute('aria-pressed', String(now));
      var lab = (el.getAttribute('aria-label') || '').split(': ')[0];
      el.setAttribute('aria-label', lab + ': ' + t(now ? L('ditampilkan. Klik untuk HIDE.', 'shown. Click to HIDE.') : L('disembunyikan. Klik untuk SHOW.', 'hidden. Click to SHOW.')));
      Array.prototype.forEach.call(document.querySelectorAll('.psp-menu[data-menu]'), function (x) { x.classList.toggle('is-off', POS.visOf(m, 'menu', x.getAttribute('data-menu')) === 'hide'); });
      Array.prototype.forEach.call(document.querySelectorAll('.psp-card[data-item]'), function (x) { var it = POS.item(x.getAttribute('data-item')); x.classList.toggle('is-off', !!it && (POS.visOf(m, 'item', it.code) === 'hide' || POS.visOf(m, 'menu', it.cat) === 'hide')); });
      Array.prototype.forEach.call(document.querySelectorAll('.psp-r[data-k]'), function (x) { var kk = x.getAttribute('data-k').split('|'); x.classList.toggle('is-na', !POS.available(m, kk[0], kk[1])); });
    }, set: function (el) {
      var a = el.getAttribute('data-val').split('|'), m = POS.customer(a[0]), it = POS.item(a[1]), cur = m.rates[a[1] + '|' + a[2]];
      dlg({ title: L('Tarif khusus · ' + it.n, 'Special rate · ' + it.n), icon: 'tag', sub: esc(m.n) + ' · ' + t(POS.D.SPEEDS[a[2]].n) + ' · ' + t(L('standar ', 'standard ')) + rp(it.rates[a[2]]),
        body: fld(L('Tarif akhir (kosongkan untuk kembali ke tarif standar + diskon mitra)', 'Final rate (leave empty to go back to the standard rate + partner discount)'), inp('p', cur == null ? '' : cur, { num: true })),
        onOk: function (v) { var r = POS.setPartnerRate(cx(), m.id, it.code, a[2], v.p === '' ? null : Number(String(v.p).replace(/\./g, ''))); if (!r.ok) return emsg(r); done(L('Tarif khusus disimpan.', 'Special rate saved.')); return true; } });
    } }
  };
})();
