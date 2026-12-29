/* JFRESH OS — Unified Cashier Workspace · NP-JFRESH-CASHIER-UX-001 v1.0 (Beta).
   Visual and navigation consolidation only. Seven sidebar entries (Beranda + six workspaces, JFPOS.WS) replace the
   18 expanded submenus; each workspace shows its existing screens as tabs. No route, permission, transaction,
   price, formula or data structure changes: every action still runs through the existing screen and engine.
     · wsTabs: tab bar on every workspace screen (list view only; a record detail keeps its own back link).
       A tab the account cannot open (permission) or that is not installed is not drawn.
     · body.cws marks Cashier workspace screens so pos.css can drop the page heading that only repeats the header title.
     · POS-HOM-001 Beranda: one primary action, quick access, "Perlu Dikerjakan" queues from existing data, compact summary.
     · POS-CUS-000 Pelanggan · Semua: one directory over POS.customers (read only); a row opens the existing profile.
     · POS-CASH-001 Kas Harian · Ringkasan Kas: POS.drawer (existing formula) + links to the existing cash transactions. */
(function () {
  var A = window.JFAPP, POS = window.JFPOS, U = A && A.POS;
  if (!A || !POS || !U || !POS.WS) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var cx = U.cx, rp = U.rp, dk = U.dk, q = U.q;
  var JFOS = window.JFOS;

  function scr(id) { return JFOS && JFOS.screen ? JFOS.screen(id) : null; }
  function canOpen(id) { var s = scr(id); return !!s && !!V[id] && can(s.p); }
  function inCashier() { var c = A.ctx(); return !!c && (c.exp === 'kasir' || c.portal === 'cashier'); }

  /* ---------- Workspace tabs ---------- */
  function wsTabs(id) {
    var w = POS.wsOf(id); if (!w) return '';
    var tabs = w.tabs.filter(function (x) { return canOpen(x[0]); });
    if (tabs.length < 2) return '';
    var keep = q().outlet ? { outlet: q().outlet } : null;
    return '<nav class="cws-tabs" aria-label="' + esc(T(w.l)) + '">' + tabs.map(function (x) {
      var on = x[0] === id;
      return '<a href="' + href(x[0], null, keep) + '"' + (on ? ' aria-current="page" class="on"' : '') + '>' + t(x[1]) + '</a>';
    }).join('') + '</nav>';
  }
  A.POS.wsTabs = wsTabs;
  function wrap(id) {
    var v = V[id]; if (!v || v.__ws) return;
    var r0 = v.render;
    v.render = function (ctx) {
      var html = r0.apply(this, arguments);
      document.body.classList.toggle('cws', inCashier());
      return (ctx && ctx.rec ? '' : wsTabs(id)) + html;
    };
    v.__ws = true;
  }
  // Mark Cashier workspace screens (and unmark every other screen) after each draw.
  if (A.onRender) A.onRender(function (o) { document.body.classList.toggle('cws', inCashier() && (o.s.id === 'POS-HOM-001' || !!POS.wsOf(o.s.id))); });

  /* ---------- POS-HOM-001 Beranda (action workspace) ---------- */
  function cfaCounts() { var E = window.JFCFA; if (!E || !E.counts || !can('cfa.view') || !scr('CFA-001')) return null; try { return E.counts(cx()); } catch (e) { return null; } }
  function todo(o) {
    return '<a class="cws-todo' + (o.tone ? ' t-' + o.tone : '') + '" href="' + o.href + '"><span class="cws-todo-ic">' + ic(o.icon) + '</span><span class="cws-todo-t"><b>' + t(o.t) + '</b>' + (o.s ? '<small>' + o.s + '</small>' : '') + '</span>' +
      (o.n != null ? '<span class="cws-todo-n num">' + o.n + '</span>' : '') + ic('chevr', 'cws-go') + '</a>';
  }
  V['POS-HOM-001'] = {
    render: function () {
      var c0 = cx(), h = POS.home(c0), oq = U.curOutlet() ? { outlet: U.curOutlet() } : {};
      var primary = can('pos.order.create') ? '<a class="cws-new" href="' + href('POS-ORD-002') + '">' + ic('plus') + '<span>' + t(L('Buat Pesanan', 'New Order')) + '</span></a>' : '';
      var quick = [
        canOpen('POS-ORD-001') ? ['POS-ORD-001', L('Pesanan', 'Orders'), 'clipboard'] : null,
        canOpen('POS-FIN-002') ? ['POS-FIN-002', L('Pembayaran', 'Payments'), 'coins'] : null,
        canOpen('CFA-001') ? ['CFA-001', L('Pickup & Delivery', 'Pickup & Delivery'), 'truck'] : null
      ].filter(Boolean).map(function (x) { return '<a class="cws-q" href="' + href(x[0], null, oq) + '">' + ic(x[2]) + '<span>' + t(x[1]) + '</span></a>'; }).join('');
      var cf = cfaCounts(), rows = [];
      if (canOpen('POS-ORD-001')) rows.push(todo({ t: L('Siap Diserahkan', 'Ready for Handover'), s: h.ready ? (h.readyUnpaid ? t(L(h.readyUnpaid + ' belum lunas', h.readyUnpaid + ' not paid')) : t(L('semua lunas', 'all paid'))) : t(L('tidak ada yang menunggu', 'nothing waiting')), n: h.ready, icon: 'package', tone: h.ready ? 'ok' : '', href: href('POS-ORD-001', null, Object.assign({ st: 'siap', per: 'all' }, oq)) }));
      if (cf) rows.push(todo({ t: L('Persetujuan Pickup & Delivery', 'Pickup & Delivery Approval'), s: cf.review ? t(L(cf.review + ' perlu review', cf.review + ' need review')) : t(L('menunggu keputusan', 'waiting for a decision')), n: cf.pending, icon: 'truck', tone: cf.review ? 'crit' : cf.pending ? 'warn' : '', href: href('CFA-001', null, cf.review && !cf.pending ? { tab: 'review' } : null) }));
      if (canOpen('POS-FIN-003')) rows.push(todo({ t: L('Tagihan Terbuka', 'Open Bills'), s: rp(h.openAmt), n: h.open, icon: 'invoice', tone: h.open ? 'warn' : '', href: href('POS-FIN-003', null, oq) }));
      if (canOpen('POS-FIN-005')) rows.push(todo({ t: L('Tutup Kas Harian', 'Daily Cash Closing'), s: h.closed ? t(L('sudah ditutup hari ini', 'closed today')) : t(L('belum ditutup', 'not closed yet')), icon: h.closed ? 'checkc' : 'lock', tone: h.closed ? 'ok' : 'info', href: href(h.closed ? 'POS-CASH-001' : 'POS-FIN-005', null, oq) }));
      var sum = '<div class="cws-sum">' +
        (canOpen('POS-ORD-001') ? '<a href="' + href('POS-ORD-001', null, Object.assign({ per: 'today' }, oq)) + '"><span>' + t(L('Pesanan Hari Ini', 'Today\'s Orders')) + '</span><b class="num">' + h.todays + '</b><small class="num">' + rp(h.todayTotal) + '</small></a>' : '') +
        (canOpen('POS-CASH-001') ? '<a href="' + href('POS-CASH-001', null, oq) + '"><span>' + t(L('Saldo Kas (laci)', 'Cash Balance (drawer)')) + '</span><b class="num">' + rp(h.cash) + '</b><small>' + t(h.closed ? L('sudah ditutup', 'closed') : L('belum ditutup', 'not closed')) + '</small></a>' : '') + '</div>';
      var recent = POS.orders(c0, { outlet: U.curOutlet() }).slice(0, 5);
      function row(o) { var pi = POS.payInfo(o); return '<a class="rl pos-rl" href="' + href('POS-ORD-003', o.id) + '"><span class="rl-t"><b>' + U.cname(o.cus) + ' <span class="mono6">' + esc(o.id) + '</span></b><span class="num">' + rp(o.total) + (pi.rest ? ' · ' + t(L('sisa ', 'balance ')) + rp(pi.rest) : '') + '</span><span class="pos-rlc">' + U.stChip(o) + U.payChip(o) + '</span></span>' + ic('chevr', 'rl-go') + '</a>'; }
      return A.pageHead(null, esc(dk(h.today))) +
        '<div class="cws-act">' + primary + (quick ? '<div class="cws-qs">' + quick + '</div>' : '') + '</div>' +
        '<div class="cws-home">' + A.section(L('Perlu Dikerjakan', 'To Do'), rows.join('') || A.empty(L('Tidak ada yang perlu dikerjakan.', 'Nothing to do.')), { icon: 'checkc' }) +
        '<div class="cws-side">' + A.section(L('Ringkasan Hari Ini', 'Today'), sum, { icon: 'chart' }) +
        A.section(L('Pesanan Terbaru', 'Latest Orders'), recent.length ? recent.map(row).join('') : A.empty(L('Belum ada pesanan.', 'No orders yet.')), { icon: 'clipboard', link: canOpen('POS-ORD-001') ? ['POS-ORD-001', L('Semua', 'All')] : null }) + '</div></div>' +
        U.demoNote();
    }
  };

  /* ---------- POS-CUS-000 Pelanggan · Semua ---------- */
  var TYPE_SCREEN = { umum: 'POS-CUS-001', member: 'POS-CUS-002', mitra: 'POS-CUS-003', staf: 'POS-CUS-004' };
  function catChip(c) { var k = POS.categoryOf ? POS.categoryOf(c) : { n: POS.TYPES[c.type], type: c.type }; var tone = { direct: 'mute', member: 'info', partner: 'appr', staff: 'ok' }[k.type] || 'mute'; return A.chip(tone, k.n); }
  function profHref(c) { var s = TYPE_SCREEN[c.type]; if (c.type === 'member' && !canOpen(s)) s = 'POS-CUS-001'; return canOpen(s) ? href(s, c.id) : null; }
  V['POS-CUS-000'] = {
    render: function (ctx) {
      var ty = q().type, rows = POS.customers({ q: q().q }).filter(function (c) { return !ty || c.type === ty; });
      var addBtn = V['POS-CUS-001'] && V['POS-CUS-001'].act ? A.pbtn('pos.cust.edit', 'primary', L('Tambah Konsumen', 'Add Consumer'), 'plus', { act: 'add' }) : '';
      var body = rows.length ? A.list(rows, [
        { h: L('Nama', 'Name'), v: function (c) { return '<b>' + esc(c.n) + '</b>' + (c.pic ? '<small class="sub5">' + esc(c.pic) + '</small>' : ''); } },
        { h: L('WhatsApp', 'WhatsApp'), v: function (c) { return esc(c.wa || '—'); } },
        { h: L('Kategori', 'Category'), v: catChip },
        { h: L('Pesanan', 'Orders'), cls: 'r num', v: function (c) { return POS.orders(cx(), { cus: c.id }).length; } }
      ], function (c) { return { t: esc(c.n), s: esc(c.wa || ''), chip: catChip(c) }; }, profHref)
        : A.stateCard('empty', q().q ? L('Tidak ada yang cocok dengan "' + q().q + '".', 'Nothing matches "' + q().q + '".') : ctx.s.emp, q().q || ty ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-CUS-000' }) : '');
      return A.pageHead(null, t(L(rows.length + ' pelanggan', rows.length + ' customers')), addBtn) +
        A.filters([{ k: 'type', l: L('Jenis', 'Type'), opts: Object.keys(POS.TYPES).map(function (k) { return [k, POS.TYPES[k]]; }), fn: function () { return true; } }], { force: true, search: L('Cari nama atau WhatsApp', 'Search name or WhatsApp') }) + body;
    }
  };

  // Same dialog and engine call as Konsumen (POS-CUS-001): nothing new is saved here.
  V['POS-CUS-000'].act = { add: function () { return V['POS-CUS-001'].act.add.apply(this, arguments); } };

  /* ---------- POS-CASH-001 Kas Harian · Ringkasan Kas ---------- */
  V['POS-CASH-001'] = {
    render: function () {
      var outs = U.outlets(), outlet = U.curOutlet() || outs[0];
      if (!outlet) return A.stateCard('noperm', POS.MSG.scope);
      var day = POS.today(), dr = POS.drawer(outlet, day), cl = dr.close, oq = U.curOutlet() ? { outlet: U.curOutlet() } : {};
      var st = POS.state(), pendDep = st.deposits.filter(function (d) { return d.outlet === outlet && d.st === 'pending'; }).length, pendReq = st.requests.filter(function (r) { return r.outlet === outlet && (r.st === 'pending' || r.st === 'approved'); }).length;
      var status = cl ? A.chip('ok', L('Sudah ditutup', 'Closed'), 'checkc') : A.chip('info', L('Belum ditutup', 'Not closed'), 'lock');
      var acts = (!cl && can('pos.cash') && canOpen('POS-FIN-005') ? A.btn('primary', L('Tutup Kas Harian', 'Close Daily Cash'), 'lock', { go: 'POS-FIN-005', cls: 'pos-big' }) : '') +
        (canOpen('POS-FIN-006') ? A.btn('ghost', L('Pengeluaran Biaya', 'Expenses'), 'file', { go: 'POS-FIN-006' }) : '') +
        (canOpen('POS-FIN-004') ? A.btn('ghost', L('Setoran & Permintaan Kas', 'Deposits & Cash Requests'), 'swap', { go: 'POS-FIN-004' }) : '');
      var bal = '<div class="cws-bal"><span>' + t(L('Saldo POS (laci)', 'POS balance (drawer)')) + '</span><b class="num">' + rp(dr.pos) + '</b>' + status + '</div>';
      var formula = U.sumRows([[L('Saldo awal', 'Opening balance'), rp(dr.opening)], [L('+ Tunai masuk', '+ Cash in'), rp(dr.cashIn)], [L('+ Dana masuk ke laci', '+ Funds into drawer'), rp(dr.fundIn)],
        [L('− Setoran', '− Deposits'), rp(dr.deposits)], [L('− Pengeluaran dari laci', '− Drawer expenses'), rp(dr.expLaci)], [L('− Refund tunai', '− Cash refunds'), rp(dr.refund)]]);
      var other = U.sumRows([[L('QRIS (tidak masuk laci)', 'QRIS (not in the drawer)'), rp(dr.qris)], [L('Transfer (tidak masuk laci)', 'Transfer (not in the drawer)'), rp(dr.transfer)], [L('Kas kecil (terpisah)', 'Petty cash (separate)'), rp(dr.kecil)],
        [L('Setoran menunggu verifikasi', 'Deposits awaiting verification'), String(pendDep)], [L('Permintaan kas berjalan', 'Open cash requests'), String(pendReq)]]);
      return A.pageHead(null, U.outletN(outlet) + ' · ' + esc(dk(day))) + bal + '<div class="pos-bar cws-bar">' + acts + '</div>' +
        '<div class="pos-2">' + A.section(L('Rincian saldo laci', 'Drawer breakdown'), formula, { icon: 'lock' }) + A.section(L('Di luar laci', 'Outside the drawer'), other, { icon: 'coins' }) + '</div>' +
        (cl ? A.stateCard('success', L('Ditutup oleh ' + POS.whoName(cl.by) + ' · fisik ' + rp(cl.physical) + ' · selisih ' + rp(cl.diff), 'Closed by ' + POS.whoName(cl.by) + ' · physical ' + rp(cl.physical) + ' · difference ' + rp(cl.diff)), '', L('Kas hari ini', 'Today\'s cash')) : '') + U.demoNote();
    }
  };

  /* ---------- Attach tabs to every workspace screen ---------- */
  POS.WS.forEach(function (w) { w.tabs.forEach(function (x) { wrap(x[0]); }); });
})();
