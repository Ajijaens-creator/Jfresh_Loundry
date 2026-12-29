/* JFRESH OS — Portal Kasir (POS) screens, part 2 · NP-JF-POS-001 tahap 1
   M03 Pesanan: Daftar Pesanan (POS-ORD-001), Buat Pesanan (POS-ORD-002), Detail & Pembayaran (POS-ORD-003).
   Work status and payment status are always shown apart. DP and settlement are saved on the same order
   number; Bayar Nanti creates no receipt; a second click never records twice (engine key). */
(function () {
  var A = window.JFAPP, H = A && A.P5, POS = window.JFPOS, U = A && A.POS;
  if (!A || !H || !POS || !U) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href, fmt = A.fmt;
  var fld = H.fld, inp = H.inp, sel = H.sel, dlg = H.dlg, note = H.note, kv = H.kv;
  var cx = U.cx, rp = U.rp, dt = U.dt, dtt = U.dtt, dk = U.dk, mono = U.mono, cname = U.cname, q = U.q, err = U.err;

  /* ================= POS-ORD-001 Daftar Pesanan ================= */
  V['POS-ORD-001'] = {
    render: function (ctx) {
      var c0 = cx(), pr = U.per('all');
      var rows = POS.orders(c0, { q: q().q, st: q().st, pay: q().pay, outlet: U.curOutlet(), from: pr.from, to: pr.to });
      // NP-JFRESH-CASHIER-UX-001 §9.1: visual quick views over the existing work statuses (no status is created or changed).
      var vw = q().v === 'aktif' || q().v === 'riwayat' ? q().v : '';
      if (vw === 'aktif') rows = rows.filter(function (o) { return o.st !== 'diserahkan'; });
      if (vw === 'riwayat') rows = rows.filter(function (o) { return o.st === 'diserahkan'; });
      function qv(v, st) { var x = Object.assign({}, q()); delete x.v; delete x.st; delete x.state; if (v) x.v = v; if (st) x.st = st; return href('POS-ORD-001', null, x); }
      var cur = vw || (q().st === 'siap' ? 'siap' : !q().st ? 'all' : '');
      var views = '<nav class="cws-tabs cws-seg" aria-label="' + esc(T(L('Tampilan cepat', 'Quick views'))) + '">' + [['all', L('Semua', 'All'), qv()], ['aktif', L('Aktif', 'Active'), qv('aktif')], ['siap', L('Siap Diserahkan', 'Ready for Handover'), qv(null, 'siap')], ['riwayat', L('Riwayat', 'History'), qv('riwayat')]].map(function (x) {
        return '<a href="' + x[2] + '"' + (x[0] === cur ? ' class="on" aria-current="true"' : '') + '>' + t(x[1]) + '</a>'; }).join('') + '</nav>';
      var multi = U.outlets().length > 1;
      var defs = [{ k: 'st', l: L('Pengerjaan', 'Work'), opts: POS.ST_ORDER.map(function (k) { return [k, POS.ST[k][0]]; }), fn: function () { return true; } },
        { k: 'pay', l: L('Pembayaran', 'Payment'), opts: Object.keys(POS.PAY_ST).map(function (k) { return [k, POS.PAY_ST[k][0]]; }), fn: function () { return true; } },
        { k: 'per', l: L('Periode', 'Period'), opts: U.PER_OPTS.filter(function (x) { return x[0] !== 'all'; }), fn: function () { return true; } }];
      var filtered = q().q || q().st || q().pay || vw || (q().per && q().per !== 'all') || q().outlet;
      var body = rows.length ? A.list(rows, [
        // v1.1 CR-03: customer name first; order number, type and date are secondary (no column or data removed).
        { h: L('Pelanggan', 'Customer'), v: function (o) { var c = POS.customer(o.cus); return '<b>' + cname(o.cus) + '</b><small class="sub5">' + mono(o.id) + (c ? ' · ' + t(POS.TYPES[c.type]) : '') + '</small>'; } },
        { h: L('Tanggal', 'Date'), v: function (o) { return '<span class="pos-dt">' + esc(dt(o.at)) + '<small class="sub5">' + esc(fmt.time(o.at)) + '</small></span>'; } },
        multi ? { h: L('Outlet', 'Outlet'), v: function (o) { return U.outletN(o.outlet); } } : null,
        { h: L('Total', 'Total'), cls: 'r num', v: function (o) { return rp(o.total); } },
        { h: L('Sisa', 'Balance'), cls: 'r num', v: function (o) { var r = POS.payInfo(o).rest; return r ? '<b>' + rp(r) + '</b>' : '—'; } },
        { h: L('Pengerjaan', 'Work'), v: U.stChip }, { h: L('Pembayaran', 'Payment'), v: U.payChip }
      ].filter(Boolean), function (o) { var pi = POS.payInfo(o); return { t: cname(o.cus), r: rp(o.total), s: '<span class="mono6">' + esc(o.id) + '</span> · ' + esc(dtt(o.at)) + (pi.rest ? ' · ' + t(L('sisa ', 'balance ')) + rp(pi.rest) : ''), chip: U.stChip(o) + ' ' + U.payChip(o) }; }, function (o) { return href('POS-ORD-003', o.id); })
        : A.stateCard('empty', filtered ? L('Tidak ada pesanan yang cocok dengan filter.', 'No orders match the filters.') : ctx.s.emp, (filtered ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-ORD-001' }) : '') + A.pbtn('pos.order.create', 'primary', L('Buat Pesanan', 'New Order'), 'plus', { go: 'POS-ORD-002' }));
      return A.pageHead(null, t(L(rows.length + ' pesanan', rows.length + ' orders')), A.pbtn('pos.order.create', 'primary', L('Buat Pesanan', 'New Order'), 'plus', { go: 'POS-ORD-002' })) +
        U.filters(defs, { search: L('Cari nomor pesanan, nama, atau WhatsApp', 'Search order no., name or WhatsApp') }) + views + body;
    }
  };

  /* ================= POS-ORD-002 Buat Pesanan ================= */
  var draft = null;
  function fresh(cus) { return { cus: cus || '', vcat: '', cq: '', iq: '', outlet: '', lines: [{ item: '', qty: '', speed: 'reg', soil: [] }], mode: 'lunas', method: 'cash', amt: '', note: '', key: U.key() }; }
  function readForm(root) {
    var v = U.vals(root); draft.cus = v.cus || ''; draft.outlet = v.outlet || draft.outlet; draft.mode = v.mode || draft.mode; draft.method = v.method || draft.method; draft.amt = v.amt || ''; draft.note = v.note || '';
    draft.lines = draft.lines.map(function (l, i) { return { item: v['item' + i] || '', qty: (v['qty' + i] || '').replace(',', '.'), speed: v['speed' + i] || 'reg', soil: l.soil || [] }; });
  }
  // NP-JFRESH-CASHIER-UX-001 §9.4: simple visual category labels mapped to the canonical master categories (names and codes unchanged).
  // v1.1 CR-04: the chips carry the canonical master category names (Hospitality Linen Care, Guest Garment Care, Signature Kiloan Service).
  // FIX-01: no mixed 'all items' list as the main flow: pick a master category first, then speed and item (search stays, per category).
  var VCAT = Object.keys(POS.D.CATS).map(function (k) { return [k, POS.D.CATS[k].n]; });
  function itemOpts(c, vcat, keep) {
    var out = [['', vcat ? L('— pilih item / layanan —', '— choose item / service —') : L('— pilih kategori dulu —', '— choose a category first —')]];
    Object.keys(POS.D.CATS).forEach(function (cat) {
      POS.items({ cat: cat }).forEach(function (it) {
        if (cat !== vcat && it.code !== keep) return;
        if (it.code === POS.D.STAFF_ITEM && !POS.staffActive(c)) return;
        // JF-FIX-CUST-005: Partner Khusus — only items with at least one SHOW service and a valid special price.
        if (POS.isKhusus && POS.isKhusus(c) && !Object.keys(POS.D.SPEEDS).some(function (sp) { return POS.available(c, it.code, sp); })) return;
        out.push([it.code, [it.n + ' (' + (it.unit === 'kg' ? '/kg' : '/pcs') + ')', it.n + ' (' + (it.unit === 'kg' ? '/kg' : '/pcs') + ')']]);
      });
    });
    return out;
  }
  function custSelect(cur) {
    var groups = ['umum', 'member', 'mitra', 'staf'];
    return '<select name="cus" id="pos-cus"><option value="">' + t(L('— pilih pelanggan —', '— choose customer —')) + '</option>' + groups.map(function (g) {
      var list = POS.customers({ type: g }).filter(function (c) { return g !== 'staf' || c.status === 'active'; });
      return list.length ? '<optgroup label="' + esc(T(POS.TYPES[g])) + '">' + list.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cur ? ' selected' : '') + '>' + esc(c.n + ' · ' + c.wa) + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('') + '</select>';
  }
  function custNote(c) {
    if (!c) return '';
    if (c.type === 'member') return POS.memberActive(c) ? note(t(L('Member ' + T(POS.D.TIERS[c.tier].n) + ' aktif: diskon ' + POS.D.TIERS[c.tier].pct + '% sampai ' + dk(c.until) + '.', POS.D.TIERS[c.tier].n[1] + ' member: ' + POS.D.TIERS[c.tier].pct + '% off until ' + dk(c.until) + '.')), 'star', 'ok') : note(t(L('Masa member berakhir ' + dk(c.until) + '. Pesanan baru memakai harga umum.', 'Membership ended ' + dk(c.until) + '. New orders use the standard price.')), 'clock', 'warn');
    if (POS.isKhusus && POS.isKhusus(c)) return note(t(L('Partner Khusus: harga khusus per item jadi harga akhir, tanpa diskon. Hanya item & pengerjaan yang SHOW dan berharga yang bisa dipilih. Boleh Bayar Nanti (termin).', 'Partner Khusus: the per-item special price is final, no discount. Only SHOW items & services with a price can be chosen. Pay Later (terms) allowed.')), 'building', 'info');
    if (c.type === 'mitra') return note(t(L('Mitra: tarif khusus jadi tarif akhir; item lain diskon ' + c.disc + '%. Boleh Bayar Nanti (termin).', 'Partner: special rates are final; other items get ' + c.disc + '% off. Pay Later (terms) allowed.')), 'building', 'info');
    if (c.type === 'staf') return note(t(L('Staf aktif: pilih "Layanan Staff" Rp15.000/kg untuk kiloan.', 'Active staff: choose "Layanan Staff" Rp15,000/kg for kilo laundry.')), 'idcard', 'ok');
    return '';
  }
  /* NP-JFRESH-CASHIER-FIX-001 FIX-01/05/06: order lines as one card per master category (no table, no sideways scroll).
     Display only: every amount comes from POS.quote / the saved order (engine unchanged). */
  function lineCards(lines, soilFor) {
    var by = {}, order = [];
    lines.forEach(function (l, i) { var k = l.cat || ''; if (!by[k]) { by[k] = []; order.push(k); } by[k].push([l, i]); });
    return '<div class="pos-lc">' + order.map(function (k) {
      var cat = POS.D.CATS[k];
      return '<div class="pos-lc-g">' + (cat ? '<p class="pos-lc-h">' + t(cat.n) + '</p>' : '') + by[k].map(function (x) {
        var l = x[0], adj = l.price !== l.base;
        return '<div class="pos-lc-r"><div class="pos-lc-t"><b>' + esc(l.n) + '</b><small class="sub5">' + t(POS.D.SPEEDS[l.speed].n) +
          (l.rule !== 'std' ? ' · ' + t(POS.RULES[l.rule]) + (l.pct ? ' ' + l.pct + '%' : '') : '') + '</small>' + (soilFor ? soilFor(l, x[1]) : '') + '</div>' +
          '<div class="pos-lc-n"><span class="num">' + U.qty(l) + ' × ' + rp(l.price) + '</span>' + (adj ? '<small class="sub5 num">' + t(l.rule === 'mitra-rate' ? L('Harga master ', 'Master price ') : L('Harga umum ', 'Standard ')) + rp(l.base) + '</small>' : '') + '<b class="num">' + rp(l.amount) + '</b></div></div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  // FIX-05: the Partner special-price difference is not a discount; it is shown as its own adjustment row (amounts unchanged).
  function adjRows(lines, discount) {
    var psp = lines.reduce(function (a, l) { return a + (l.rule === 'mitra-rate' ? (l.gross - l.amount) : 0); }, 0), other = discount - psp;
    return [psp ? [L('Penyesuaian Harga Khusus Mitra', 'Partner Special Price Adjustment'), '−' + rp(psp)] : null, other ? [L('Diskon', 'Discount'), '−' + rp(other)] : null];
  }
  function summary() {
    var Q = draft.cus ? POS.quote(draft.cus, draft.lines.filter(function (l) { return l.item; }).map(function (l) { return { item: l.item, qty: Number(l.qty) || 0, speed: l.speed }; })) : null;
    if (!Q || !Q.lines.length) return '<p class="sub5">' + t(L('Pilih pelanggan dan isi baris untuk melihat total.', 'Choose a customer and fill a line to see the total.')) + '</p>';
    var fl = draft.lines.filter(function (x) { return x.item; });
    return lineCards(Q.lines, function (l, i) { var dl = fl.length === Q.lines.length ? fl[i] : null; if (l.unit !== 'kg' || !dl) return ''; var sl = POS.soilOf(dl.soil); return sl.length ? soilTxt({ soil: sl }) : '<small class="sub5 pos-soil-t">' + t(L('Daftar cucian belum lengkap · bisa dilengkapi sekarang atau saat Receiving', 'Laundry list not complete yet · add it now or at Receiving')) + '</small>'; }) +
      U.sumRows([[L('Subtotal', 'Subtotal'), rp(Q.subtotal)]].concat(adjRows(Q.lines, Q.discount)).concat([ [L('Total', 'Total'), '<b>' + rp(Q.total) + '</b>', 'pos-sum-t'], [L('Tenggat', 'Deadline'), esc(dtt(Q.due))]]));
  }
  // Plus / minus on a pieces line: changes only the typed quantity; price still comes from POS.quote (engine).
  function step(el, d) {
    var f = document.getElementById('pos-form'); readForm(f);
    var i = Number(el.getAttribute('data-val')), l = draft.lines[i]; if (!l) return;
    var n = Math.max(0, Math.round((Number(l.qty) || 0) + d)); l.qty = n ? String(n) : ''; draft.touched = true;
    var x = f.querySelector('[name="qty' + i + '"]'); if (x) x.value = l.qty;
    var s0 = document.getElementById('pos-sum'); if (s0) s0.innerHTML = summary();
  }
  // v1.1 CR-05: Daftar Cucian (Listing Soil) under a Signature Kiloan line: pieces listed, never priced.
  function soilBlock(i, l) {
    var list = l.soil || [], tot = list.reduce(function (a, x) { return a + (Number(x.qty) || 0); }, 0);
    var opts = [['', L('— pilih barang —', '— choose an item —')]].concat(POS.soilItems().map(function (it) { return [it.code, [it.n, it.n]]; }));
    return '<details class="pos-soil"' + (list.length ? ' open' : '') + '><summary>' + ic('list') + '<span>' + t(L('Daftar cucian (pcs)', 'Laundry list (pcs)')) + '</span>' + (tot ? '<b class="pos-fn">' + tot + '</b>' : '') + '</summary>' +
      (list.length ? '<ul class="pos-soil-l">' + list.map(function (x, j) { var it = POS.item(x.item); return '<li><span>' + esc(it ? it.n : x.item) + '</span><b class="num">' + esc(String(x.qty)) + ' pcs</b>' + A.btn('ghost', L('Hapus', 'Remove'), 'x', { act: 'soilrm', val: i + '|' + j, cls: 'pos-stp' }) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="pos-soil-a">' + sel('soilit' + i, opts, '') + inp('soilq' + i, '', { num: true, ph: L('pcs', 'pcs') }) + A.btn('ghost', L('Tambah', 'Add'), 'plus', { act: 'soiladd', val: String(i), cls: 'pos-stp' }) + '</div>' +
      '<p class="sub5">' + t(L('Hanya dicatat, tidak ditagih per pcs dan tanpa minimum. Bisa dilengkapi saat Receiving.', 'Recorded only: no per-piece charge and no minimum. Can be completed at Receiving.')) + '</p></details>';
  }
  function soilTxt(l) { return l && l.soil && l.soil.length ? '<small class="sub5 pos-soil-t">' + t(L('Daftar cucian: ', 'Laundry list: ')) + l.soil.map(function (x) { var it = POS.item(x.item); return esc(it ? it.n : x.n || x.item) + ' ' + x.qty; }).join(', ') + ' pcs · ' + t(L('tidak ditagih', 'not charged')) + '</small>' : ''; }
  V['POS-ORD-002'] = {
    render: function (ctx) {
      // Full-access roles (owner) can open every screen, but taking orders is the cashier's job: the engine refuses without pos.order.create.
      if (!POS.outletsOf(U.cx()).length || (U.cx().perms || []).indexOf('pos.order.create') < 0) return A.stateCard('noperm', L('Pesanan dibuat oleh kasir outlet. Akun ini bisa melihat pesanan di Daftar Pesanan.', 'Orders are taken by the outlet cashier. This account can view orders in the Order List.'), A.btn('ghost', L('Daftar Pesanan', 'Order List'), 'clipboard', { go: 'POS-ORD-001' }));
      if (!draft || (q().cus && draft.cus !== q().cus && !draft.touched)) draft = fresh(q().cus);
      var c = POS.customer(draft.cus), outs = U.outlets(), SP = POS.D.SPEEDS;
      var lines = draft.lines.map(function (l, i) {
        var it = POS.item(l.item), kg = it && it.unit === 'kg';
        var qtyIn = inp('qty' + i, l.qty, { num: true, ph: kg ? L('0,0', '0.0') : L('0', '0') });
        // Plus / minus for pieces only; weight is always typed (mandatory Kiloan weight, §9.5).
        var qtyCtl = it && !kg ? '<span class="pos-stepper">' + A.btn('ghost', L('Kurangi', 'Less'), 'minus', { act: 'qdec', val: String(i), cls: 'pos-stp' }) + qtyIn + A.btn('ghost', L('Tambah', 'More'), 'plus', { act: 'qinc', val: String(i), cls: 'pos-stp' }) + '</span>' : qtyIn;
        return '<div class="pos-line">' + fld(L('Item / layanan', 'Item / service'), sel('item' + i, itemOpts(c, draft.vcat, l.item), l.item) + err('item' + i), { req: true }) +
          fld(kg ? L('Berat (kg)', 'Weight (kg)') : L('Jumlah (pcs)', 'Qty (pcs)'), qtyCtl + err('qty' + i), { req: true }) +
          fld(L('Pengerjaan', 'Speed'), sel('speed' + i, Object.keys(SP).filter(function (k) { return !(it && POS.isKhusus && POS.isKhusus(c)) || POS.available(c, it.code, k); }).map(function (k) { return [k, SP[k].n]; }), l.speed)) +
          (draft.lines.length > 1 ? A.btn('ghost', L('Hapus', 'Remove'), 'trash', { act: 'rmline', val: String(i), cls: 'pos-rm' }) : '') + (kg ? soilBlock(i, l) : '') + '</div>';
      }).join('');
      var cats = '<div class="cws-tabs cws-seg pos-vcat" role="group" aria-label="' + esc(T(L('Kategori', 'Category'))) + '">' + VCAT.map(function (x) {
        return '<button type="button" data-act="vcat" data-val="' + x[0] + '"' + (draft.vcat === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + t(x[1]) + '</button>'; }).join('') + '</div>';
      var canPay = can('pos.pay');
      var payModes = [['lunas', L('Bayar Lunas', 'Pay in Full')], ['dp', L('Bayar DP', 'Pay Deposit')], ['nanti', L('Bayar Nanti', 'Pay Later')]].filter(function (m) { return canPay || m[0] === 'nanti'; });
      var pay = '<div class="pos-modes" role="radiogroup">' + payModes.map(function (m) { return '<label class="pos-mode"><input type="radio" name="mode" value="' + m[0] + '"' + (draft.mode === m[0] ? ' checked' : '') + '><span>' + t(m[1]) + '</span></label>'; }).join('') + '</div>' + err('mode') +
        (draft.mode !== 'nanti' ? '<div class="fgrid f2">' + fld(L('Metode', 'Method'), sel('method', Object.keys(POS.METHODS).map(function (k) { return [k, POS.METHODS[k]]; }), draft.method) + err('method')) +
          (draft.mode === 'dp' ? fld(L('Nominal DP (Rp)', 'Deposit amount (Rp)'), inp('amt', draft.amt, { num: true, ph: L('mis. 50000', 'e.g. 50000') }) + err('amt'), { req: true }) : '') + '</div>' :
          note(t(c && c.type === 'mitra' ? L('Masuk tagihan mitra. Bisa diserahkan sebelum lunas dan ditagih lewat invoice.', 'Goes to the partner bill. Can be handed over before payment and billed by invoice.') : L('Tidak ada penerimaan sekarang. Pelanggan melunasi saat mengambil cucian.', 'No receipt now. The customer pays when collecting the laundry.')), 'clock'));
      // §9.3: a chosen customer is shown as one compact card (no re-entry); Ubah opens the list again.
      var cus = c && !draft.pickCus ? '<div class="pos-cuscard"><span class="av">' + esc(c.n.charAt(0)) + '</span><span class="pos-cuscard-t"><b>' + esc(c.n) + '</b><small>' + esc(c.wa || '') + '</small></span>' + U.typeChip(c) +
          A.btn('ghost', L('Ubah', 'Change'), 'edit', { act: 'chcus', cls: 'pos-chg' }) + '<input type="hidden" name="cus" value="' + esc(c.id) + '"></div>' + custNote(c)
        : '<label class="fb-s pos-cq">' + ic('search') + '<input type="search" id="pos-cq" value="' + esc(draft.cq || '') + '" placeholder="' + esc(T(L('Cari nama atau WhatsApp', 'Search name or WhatsApp'))) + '" aria-label="' + esc(T(L('Cari pelanggan', 'Search customer'))) + '"></label>' +
          fld(L('Pelanggan', 'Customer'), custSelect(draft.cus) + err('cus'), { req: true }) +
          (can('pos.cust.edit') ? '<p class="pos-inline">' + A.btn('ghost', L('+ Konsumen baru', '+ New consumer'), 'user', { act: 'newcus' }) + '</p>' : '');
      var left = (outs.length > 1 ? A.section(L('Outlet penerima', 'Receiving outlet'), fld(L('Outlet', 'Outlet'), sel('outlet', [['', L('— pilih outlet —', '— choose outlet —')]].concat(U.outletOpts()), draft.outlet || U.curOutlet() || '') + err('outlet'), { req: true }), { icon: 'building' }) : '') +
        A.section(L('Pelanggan', 'Customer'), cus, { icon: 'user' }) +
        A.section(L('Item & layanan', 'Items & services'), cats + '<label class="fb-s pos-cq">' + ic('search') + '<input type="search" id="pos-iq" value="' + esc(draft.iq || '') + '" placeholder="' + esc(T(L('Cari item atau layanan', 'Search item or service'))) + '" aria-label="' + esc(T(L('Cari item', 'Search item'))) + '"></label>' + lines + err('lines') + '<p class="pos-inline">' + A.btn('ghost', L('Tambah item', 'Add item'), 'plus', { act: 'addline' }) + '</p>' +
          '<details class="pos-note"' + (draft.note ? ' open' : '') + '><summary>' + t(L('Catatan (opsional)', 'Note (optional)')) + '</summary>' + inp('note', draft.note, { ph: L('Mis. noda di kerah, lipat terpisah', 'E.g. collar stain, fold separately') }) + '</details>', { icon: 'list' });
      var right = A.section(L('Ringkasan', 'Summary'), '<div id="pos-sum">' + summary() + '</div>', { icon: 'coins' }) +
        A.section(L('Pembayaran', 'Payment'), pay + '<p class="pos-err" id="pos-err" role="alert"></p>' +
          '<div class="pos-bar pos-save">' + A.btn('primary', L('Simpan Pesanan', 'Save Order'), 'checkc', { act: 'save', id: 'pos-save' }) + A.btn('ghost', L('Batal', 'Cancel'), 'x', { act: 'cancel' }) + '</div>', { icon: 'coins' });
      return '<div class="pos-form" id="pos-form" data-key="' + esc(draft.key) + '">' + (outs.length > 1 ? A.pageHead(null, U.outletLine()) : '') +
        '<div class="pos-split"><div class="pos-split-l">' + left + '</div><div class="pos-split-r">' + right + '</div></div></div>';
    },
    after: function () {
      var f = document.getElementById('pos-form'); if (!f) return;
      f.addEventListener('change', function (e) {
        if (!draft) return;   // the form was just saved or cancelled (a late blur/change must not touch the cleared draft)
        draft.touched = true; readForm(f);
        var n = e.target.name || '';
        if (n === 'cus') draft.pickCus = false;
        if (/^soil/.test(n)) return;
        if (n === 'cus' || n === 'mode' || /^item\d+$/.test(n)) { A.rerender(); return; }
        var s = document.getElementById('pos-sum'); if (s) s.innerHTML = summary();
      });
      var cq = document.getElementById('pos-cq'), cs = document.getElementById('pos-cus');
      function filt() { if (!draft) return; var v = (cq.value || '').toLowerCase().replace(/\s/g, ''); draft.cq = cq.value; Array.prototype.forEach.call(cs.options, function (o) { if (!o.value) return; o.hidden = !!v && o.textContent.toLowerCase().replace(/\s/g, '').indexOf(v) < 0; }); }
      if (cq && cs) { cq.addEventListener('input', filt); if (cq.value) filt(); }
      // Item search: hides non-matching options in every item select (a chosen item always stays visible).
      var iq = document.getElementById('pos-iq');
      function ifilt() { if (!draft) return; var v = (iq.value || '').toLowerCase().replace(/\s/g, ''); draft.iq = iq.value; f.querySelectorAll('select[name^="item"]').forEach(function (sl) { Array.prototype.forEach.call(sl.options, function (o) { if (!o.value || o.selected) return; o.hidden = !!v && o.textContent.toLowerCase().replace(/\s/g, '').indexOf(v) < 0; }); }); }
      if (iq) { iq.addEventListener('input', ifilt); if (iq.value) ifilt(); }
      f.addEventListener('input', function (e) { if (draft && /^qty\d+$/.test(e.target.name || '')) { readForm(f); var s = document.getElementById('pos-sum'); if (s) s.innerHTML = summary(); } });
    },
    act: {
      vcat: function (el) { var f = document.getElementById('pos-form'); readForm(f); draft.vcat = el.getAttribute('data-val') || ''; A.rerender(); },
      chcus: function () { var f = document.getElementById('pos-form'); readForm(f); draft.pickCus = true; draft.touched = true; A.rerender(); },
      soiladd: function (el) {
        var f = document.getElementById('pos-form'), i = Number(el.getAttribute('data-val')), v = U.vals(f); readForm(f);
        var it = v['soilit' + i], n = Math.round(Number(String(v['soilq' + i] || '').replace(',', '.')));
        if (!it || !(n > 0)) { A.toast(L('Pilih barang dan isi jumlah pcs (bilangan bulat).', 'Choose an item and enter a whole number of pieces.'), 'warn'); return; }
        var l = draft.lines[i]; if (!l) return; l.soil = (l.soil || []).slice(); var ex = l.soil.filter(function (x) { return x.item === it; })[0];
        if (ex) ex.qty = Number(ex.qty) + n; else l.soil.push({ item: it, qty: n });
        draft.touched = true; A.rerender();
      },
      soilrm: function (el) { var f = document.getElementById('pos-form'); readForm(f); var p = el.getAttribute('data-val').split('|'), l = draft.lines[+p[0]]; if (l && l.soil) { l.soil.splice(+p[1], 1); A.rerender(); } },
      qinc: function (el) { step(el, 1); },
      qdec: function (el) { step(el, -1); },
      addline: function () { var f = document.getElementById('pos-form'); readForm(f); draft.touched = true; draft.lines.push({ item: '', qty: '', speed: 'reg', soil: [] }); A.rerender(); },
      rmline: function (el) { var f = document.getElementById('pos-form'); readForm(f); draft.lines.splice(Number(el.getAttribute('data-val')), 1); A.rerender(); },
      cancel: function () { draft = null; A.go('POS-ORD-001'); },
      newcus: function () {
        var f = document.getElementById('pos-form'); readForm(f);
        var k = U.key();
        dlg({ title: L('Konsumen baru', 'New consumer'), icon: 'user', body: '<div class="fgrid f2">' + fld(L('Nama', 'Name'), inp('n', ''), { req: true }) + fld(L('No. WhatsApp', 'WhatsApp No.'), inp('wa', '', { type: 'tel', ph: L('0812xxxxxxx', '0812xxxxxxx') }), { req: true }) + '</div>',
          onOk: function (v) {
            var r = POS.saveCustomer(cx(), { type: 'umum', n: v.n, wa: v.wa }, k);
            if (r.code === 'wa_dup' && r.match) { draft.cus = r.match; draft.touched = true; A.rerender(); setTimeout(function () { A.toast(L('Nomor sudah terdaftar. Profil yang cocok dipilih.', 'Number already registered. The matching profile is selected.'), 'warn'); }, 300); return true; }
            if (!r.ok) return U.emsg(r);
            draft.cus = r.customer.id; draft.touched = true; A.rerender(); setTimeout(function () { A.toast(L('Konsumen ditambahkan.', 'Consumer added.')); }, 300); return true;
          } });
      },
      save: function (el) {
        var f = document.getElementById('pos-form'); readForm(f);
        U.busy(el, function () {
          var lines = draft.lines.map(function (l) { var it = POS.item(l.item); return { item: l.item, qty: l.qty === '' ? NaN : Number(l.qty), speed: l.speed, soil: it && it.unit === 'kg' ? l.soil || [] : [] }; });
          var r = POS.createOrder(cx(), { cus: draft.cus, outlet: draft.outlet || undefined, lines: lines, note: draft.note, pay: { mode: draft.mode, method: draft.method, amt: Number(String(draft.amt).replace(/\./g, '')) } }, f.getAttribute('data-key'));
          if (r.code === 'dup' && r.ref) { draft = null; A.go('POS-ORD-003', r.ref); return r; }
          if (!r.ok) { U.showErrors(f, r.errors); var e = document.getElementById('pos-err'); if (e) e.textContent = T(r.msg); return r; }
          draft = null;
          var pi = POS.payInfo(r.order);
          A.go('POS-ORD-003', r.order.id);
          setTimeout(function () { A.toast(L('Pesanan ' + r.order.id + ' tersimpan · ' + T(POS.PAY_ST[pi.st][0]), 'Order ' + r.order.id + ' saved · ' + POS.PAY_ST[pi.st][0][1])); }, 350);
          return r;
        });
      }
    }
  };

  /* ================= POS-ORD-003 Detail & Pembayaran ================= */
  function stepper(o) {
    var i0 = POS.ST_ORDER.indexOf(o.st);
    return '<ol class="stp stp-c">' + POS.ST_ORDER.map(function (k, i) { return '<li class="' + (i < i0 ? 'done' : i === i0 ? 'now' : '') + '"><span class="stp-n">' + (i < i0 ? ic('check') : i + 1) + '</span><span class="stp-l">' + t(POS.ST[k][0]) + '</span></li>'; }).join('') + '</ol>';
  }
  V['POS-ORD-003'] = {
    title: function (rec) { return rec ? L('Pesanan ' + rec, 'Order ' + rec) : null; },
    render: function (ctx) {
      var o = POS.order(ctx.rec);
      if (!o) return A.stateCard('empty', POS.MSG.notfound, A.btn('blue', L('Ke Daftar Pesanan', 'To the Order List'), 'list', { go: 'POS-ORD-001' }));
      if (!POS.outletOk(cx(), o.outlet)) return A.stateCard('noperm', POS.MSG.scope, A.btn('blue', L('Kembali', 'Back'), 'arrowl', { go: 'POS-ORD-001' }));
      var c = POS.customer(o.cus), pi = POS.payInfo(o), rc = POS.receiptsOf(o.id).sort(function (a, b) { return a.at - b.at; }), iv = POS.activeInvoiceOf(o.id);
      var unpaidHand = o.st === 'diserahkan' && pi.rest > 0;
      // v1.1 §5.2: one primary action for the current state. Ready and eligible → Serahkan; otherwise money owed → Terima Pelunasan.
      // The other eligible action stays visible as a secondary button (nothing is hidden; engine guards unchanged).
      var handOk = o.st === 'siap' && POS.canHandover(o), payOk = pi.rest > 0 && !iv;
      var acts = (payOk ? A.pbtn('pos.pay', handOk ? 'ghost' : 'primary', pi.paid ? L('Terima Pelunasan', 'Take Settlement') : L('Terima Pembayaran', 'Take Payment'), 'coins', { act: 'pay' }) : '') +
        (o.st === 'siap' ? A.pbtn('pos.handover', handOk ? 'primary' : 'ghost', L('Serahkan Pesanan', 'Hand Over Order'), 'package', { act: 'hand' }) : '');
      // v1.1 §5.2: customer name is the main heading; order number, type and date are secondary.
      var head = A.pageHead(POS.customer(o.cus) ? L(POS.customer(o.cus).n, POS.customer(o.cus).n) : L('Pesanan ' + o.id, 'Order ' + o.id), mono(o.id) + (c ? ' · ' + t(POS.TYPES[c.type]) : '') + ' · ' + esc(dtt(o.at)), acts);
      var status = '<div class="pos-st"><div><span class="sub5">' + t(L('Status pengerjaan', 'Work status')) + '</span>' + U.stChip(o) + '</div><div><span class="sub5">' + t(L('Status bayar', 'Payment status')) + '</span>' +
        (unpaidHand ? A.chip('warn', L('Diserahkan · Belum Dibayar', 'Handed Over · Not Paid'), 'coins') : U.payChip(o)) + '</div><div><span class="sub5">' + t(L('Sisa', 'Balance')) + '</span><b class="num">' + rp(pi.rest) + '</b></div></div>' + stepper(o);
      var place = kv([[L('Outlet penerima', 'Receiving outlet'), U.outletN(o.outlet)], [L('Workshop', 'Workshop'), U.outletN(o.outlet) + ' <small class="sub5">' + t(L('(sama dengan outlet sampai master outlet disetujui)', '(same as the outlet until an outlet master is approved)')) + '</small>'],
        [L('Tenggat', 'Deadline'), esc(dtt(o.due))], [L('Lokasi serah terima', 'Handover location'), o.handover ? U.outletN(o.outlet) + ' · ' + t(L('diterima ', 'received by ')) + esc(o.handover.recv) + ' · ' + esc(dtt(o.handover.at)) : t(L('Counter ', 'Counter ')) + U.outletN(o.outlet)],
        [L('Cara bayar', 'Payment terms'), t(o.terms === 'termin' ? L('Termin mitra (invoice)', 'Partner terms (invoice)') : o.terms === 'pickup' ? L('Bayar saat ambil', 'Pay at pickup') : L('Bayar di depan', 'Paid upfront'))],
        [L('Dicatat oleh', 'Recorded by'), esc(POS.whoName(o.by))], o.note ? [L('Catatan', 'Note'), esc(o.note)] : null]);
      var lines = lineCards(o.lines.map(function (l) { return l.cat ? l : Object.assign({ cat: (POS.item(l.item) || {}).cat }, l); }), function (l) { return soilTxt(l); }) +
        U.sumRows([[L('Subtotal', 'Subtotal'), rp(o.subtotal)]].concat(adjRows(o.lines.map(function (l) { return l.gross == null ? Object.assign({ gross: l.base * l.qty }, l) : l; }), o.discount)).concat([[L('Total', 'Total'), '<b>' + rp(o.total) + '</b>', 'pos-sum-t'], [L('Sudah dibayar', 'Paid'), rp(pi.paid)], [L('Sisa', 'Balance'), '<b>' + rp(pi.rest) + '</b>', 'pos-sum-t']]));
      var hist = rc.length ? A.list(rc, [
        { h: L('Ref', 'Ref'), v: function (r) { return mono(r.id); } }, { h: L('Waktu', 'Time'), v: function (r) { return esc(dtt(r.at)); } }, { h: L('Jenis', 'Type'), v: function (r) { return t(POS.RCP_KIND[r.kind]); } },
        { h: L('Metode', 'Method'), v: function (r) { return t(POS.METHODS[r.method]); } }, { h: L('Asal transaksi', 'Source'), v: function (r) { return r.inv ? U.lnk('POS-FIN-003', r.inv, mono(r.inv)) : t(L('Counter · pesanan ini', 'Counter · this order')); } },
        { h: L('Nominal', 'Amount'), cls: 'r num', v: function (r) { return rp(r.amt); } }
      ], function (r) { return { t: t(POS.RCP_KIND[r.kind]) + ' · ' + t(POS.METHODS[r.method]), r: rp(r.amt), s: mono(r.id) + ' · ' + esc(dtt(r.at)) + (r.inv ? ' · ' + esc(r.inv) : '') }; }) :
        A.empty(o.terms === 'termin' ? L('Belum ada pembayaran. Ditagih lewat invoice mitra.', 'No payment yet. Billed by partner invoice.') : L('Belum ada pembayaran (Bayar Nanti).', 'No payment yet (Pay Later).'));
      return head + A.section(L('Status', 'Status'), status, { icon: 'clipboard' }) +
        (iv ? note(t(L('Pesanan ini ada di invoice ', 'This order is on invoice ')) + U.lnk('POS-FIN-003', iv.id, mono(iv.id)) + t(L('. Pembayaran dicatat lewat invoice.', '. Payments are recorded on the invoice.')), 'invoice', 'info') : '') +
        (o.st === 'siap' && !POS.canHandover(o) ? note(t(L('Belum lunas. Terima pelunasan dulu sebelum diserahkan.', 'Not paid yet. Take the settlement before handing over.')), 'alert', 'warn') : '') +
        '<div class="pos-2">' + A.section(L('Rincian', 'Lines'), lines, { icon: 'list' }) + A.section(L('Outlet & serah terima', 'Outlet & handover'), '<details class="pos-more"><summary>' + t(L('Lihat outlet, workshop, tenggat dan pencatat', 'Show outlet, workshop, deadline and recorder')) + '</summary>' + place + '</details>', { icon: 'building' }) + '</div>' +
        A.section(L('Riwayat pembayaran', 'Payment history'), hist, { icon: 'coins', count: rc.length });
    },
    act: {
      pay: function () {
        var o = POS.order(A.S.rec), pi = POS.payInfo(o), k = U.key();
        dlg({ title: L('Terima pembayaran · ' + o.id, 'Take payment · ' + o.id), icon: 'coins', sub: t(L('Total ', 'Total ')) + rp(o.total) + ' · ' + t(L('dibayar ', 'paid ')) + rp(pi.paid) + ' · <b>' + t(L('sisa ', 'balance ')) + rp(pi.rest) + '</b>',
          body: '<div class="fgrid f2">' + fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', pi.rest, { num: true }), { req: true, hint: t(L('Maksimal sisa tagihan', 'At most the balance')) }) + fld(L('Metode', 'Method'), sel('method', Object.keys(POS.METHODS).map(function (m) { return [m, POS.METHODS[m]]; }), 'cash')) + '</div>',
          onOk: function (v) {
            var r = POS.pay(cx(), o.id, { amt: Number(String(v.amt).replace(/\./g, '')), method: v.method }, k);
            if (!r.ok) return U.emsg(r);
            U.done(L(rp(r.receipt.amt) + ' diterima · ' + r.receipt.id + ' · ' + T(POS.PAY_ST[r.info.st][0]), rp(r.receipt.amt) + ' received · ' + r.receipt.id + ' · ' + POS.PAY_ST[r.info.st][0][1])); return true;
          } });
      },
      hand: function () {
        var o = POS.order(A.S.rec), k = U.key(), c = POS.customer(o.cus);
        if (!POS.canHandover(o)) { A.toast(L('Belum lunas. Terima pelunasan dulu.', 'Not paid yet. Take the settlement first.'), 'warn'); return; }
        dlg({ title: L('Serahkan · ' + o.id, 'Hand over · ' + o.id), icon: 'package', sub: POS.payInfo(o).rest ? t(L('Mitra dengan termin: diserahkan sebelum lunas. Status bayar tetap Belum Dibayar.', 'Partner with terms: handed over before payment. Payment status stays Not Paid.')) : '',
          body: '<div class="fgrid f2">' + fld(L('Nama penerima', 'Receiver name'), inp('recv', c && c.type === 'mitra' ? c.pic : c ? c.n : ''), { req: true }) + fld(L('Jumlah kantong', 'Bag count'), inp('bags', '', { num: true, ph: L('Opsional', 'Optional') })) + '</div>',
          onOk: function (v) { var r = POS.handover(cx(), o.id, { recv: v.recv, bags: v.bags }, k); if (!r.ok) return U.emsg(r); U.done(L('Diserahkan ke ' + v.recv + '.', 'Handed over to ' + v.recv + '.')); return true; } });
      }
    }
  };
})();
