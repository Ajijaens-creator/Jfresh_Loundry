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
  // v1.1 CR-01: KPI card. A count is shown only when its source screen is permitted; every value comes from the engines.
  function kpi(o) {
    return '<a class="cws-kpi' + (o.tone ? ' t-' + o.tone : '') + '" href="' + o.href + '"><span class="cws-kpi-k">' + ic(o.icon) + t(o.k) + '</span><b class="num">' + o.v + '</b>' + (o.s ? '<small>' + o.s + '</small>' : '') + '</a>';
  }
  function clientName(cl) { var CM = window.JFCOMM, c = CM && CM.client && CM.client(cl); return c ? c.n : (cl || '—'); }
  V['POS-HOM-001'] = {
    render: function () {
      var c0 = cx(), h = POS.home(c0), oq = U.curOutlet() ? { outlet: U.curOutlet() } : {};
      var primary = can('pos.order.create') ? '<a class="cws-new" href="' + href('POS-ORD-002') + '">' + ic('plus') + '<span>' + t(L('Buat Pesanan', 'New Order')) + '</span></a>' : '';
      var cf = cfaCounts(), E = window.JFCFA;
      // 4 KPI (Pesanan Hari Ini, Siap Diserahkan, Tagihan Terbuka, Menunggu Persetujuan): 2×2 on phones, one row on desktop.
      var k = [];
      if (canOpen('POS-ORD-001')) {
        k.push(kpi({ k: L('Pesanan Hari Ini', 'Today\'s Orders'), v: h.todays, s: '<span class="num">' + rp(h.todayTotal) + '</span>', icon: 'clipboard', href: href('POS-ORD-001', null, Object.assign({ per: 'today' }, oq)) }));
        k.push(kpi({ k: L('Siap Diserahkan', 'Ready for Handover'), v: h.ready, s: h.ready ? (h.readyUnpaid ? t(L(h.readyUnpaid + ' belum lunas', h.readyUnpaid + ' not paid')) : t(L('semua lunas', 'all paid'))) : t(L('tidak ada', 'none')), icon: 'package', tone: h.ready ? 'ok' : '', href: href('POS-ORD-001', null, Object.assign({ st: 'siap' }, oq)) }));
      }
      if (canOpen('POS-FIN-003')) k.push(kpi({ k: L('Tagihan Terbuka', 'Open Bills'), v: h.open, s: '<span class="num">' + rp(h.openAmt) + '</span>', icon: 'invoice', tone: h.open ? 'warn' : '', href: href('POS-FIN-003', null, oq) }));
      if (cf) k.push(kpi({ k: L('Menunggu Persetujuan', 'Awaiting Approval'), v: cf.pending, s: cf.review ? t(L(cf.review + ' perlu review', cf.review + ' need review')) : t(L('Pickup & Delivery', 'Pickup & Delivery')), icon: 'truck', tone: cf.review ? 'crit' : cf.pending ? 'warn' : '', href: href('CFA-001') }));
      // Drawer balance and closing status, separate from the KPIs (formula: POS.drawer, unchanged).
      var bal = '';
      if (canOpen('POS-CASH-001')) {
        var closeBtn = !h.closed && can('pos.cash') && canOpen('POS-FIN-005') ? A.btn('primary', L('Tutup Kas Harian', 'Close Daily Cash'), 'lock', { go: 'POS-FIN-005', cls: 'btn-sm' }) : '';
        bal = '<section class="card cws-drw"><a class="cws-drw-t" href="' + href('POS-CASH-001', null, oq) + '"><span>' + ic('lock') + t(L('Saldo Laci', 'Drawer Balance')) + '</span><b class="num">' + rp(h.cash) + '</b></a>' +
          '<div class="cws-drw-s">' + A.chip(h.closed ? 'ok' : 'info', h.closed ? L('Kas sudah ditutup', 'Cash closed') : L('Kas belum ditutup', 'Cash not closed'), h.closed ? 'checkc' : 'clock') + closeBtn + '</div></section>';
      }
      // Perlu Tindakan: one row per order/action pair from existing state (ready orders, pending P&D approvals). No duplicates.
      var acts = [], seen = {};
      if (canOpen('POS-ORD-003')) POS.orders(c0, { outlet: U.curOutlet() }).filter(function (o) { return o.st === 'siap'; }).forEach(function (o) {
        var pi = POS.payInfo(o), ok = POS.canHandover(o); seen[o.id] = 1;
        acts.push({ n: (POS.customer(o.cus) || {}).n || '—', id: o.id, a: ok ? L('Serahkan pesanan', 'Hand over') : L('Terima pelunasan, lalu serahkan', 'Take settlement, then hand over'), s: pi.rest ? t(L('sisa ', 'balance ')) + rp(pi.rest) : t(L('lunas', 'paid')), icon: ok ? 'package' : 'coins', tone: ok ? 'ok' : 'warn', href: href('POS-ORD-003', o.id) });
      });
      if (cf && cf.pending && E && E.list) E.list(c0, { only: 'pending' }).forEach(function (v) {
        var rv = v.review && v.review.st === 'required';
        acts.push({ n: clientName(v.cl), id: v.ord, a: rv ? L('Review nilai aktual', 'Review actual amount') : L('Putuskan Pickup & Delivery', 'Decide Pickup & Delivery'), s: t(L('estimasi net ', 'est. net ')) + rp(v.est && v.est.net), icon: 'truck', tone: rv ? 'crit' : 'warn', href: href('CFA-001', v.ord) });
      });
      var MAX = 6, more = acts.length > MAX;
      function arow(x) { return '<a class="cws-todo t-' + x.tone + '" href="' + x.href + '"><span class="cws-todo-ic">' + ic(x.icon) + '</span><span class="cws-todo-t"><b>' + esc(x.n) + '</b><small>' + t(x.a) + ' · <span class="num">' + x.s + '</span> · <span class="mono6">' + esc(x.id) + '</span></small></span>' + ic('chevr', 'cws-go') + '</a>'; }
      var todoBody = acts.length ? acts.slice(0, MAX).map(arow).join('') + (more ? '<p class="cws-more">' + t(L('dan ' + (acts.length - MAX) + ' lainnya: buka kartu di atas.', 'and ' + (acts.length - MAX) + ' more: open the cards above.')) + '</p>' : '') : A.empty(L('Tidak ada yang perlu ditindaklanjuti.', 'Nothing needs action.'));
      // Latest orders, excluding any already listed in Perlu Tindakan.
      var recent = POS.orders(c0, { outlet: U.curOutlet() }).filter(function (o) { return !seen[o.id]; }).slice(0, 5);
      function row(o) { var pi = POS.payInfo(o); return '<a class="rl pos-rl" href="' + href('POS-ORD-003', o.id) + '"><span class="rl-t"><b>' + U.cname(o.cus) + '</b><small class="mono6">' + esc(o.id) + '</small><span class="num">' + rp(o.total) + (pi.rest ? ' · ' + t(L('sisa ', 'balance ')) + rp(pi.rest) : '') + '</span><span class="pos-rlc">' + U.stChip(o) + U.payChip(o) + '</span></span>' + ic('chevr', 'rl-go') + '</a>'; }
      return A.pageHead(null, esc(dk(h.today))) +
        (primary ? '<div class="cws-act">' + primary + '</div>' : '') +
        (k.length ? '<div class="cws-kpis">' + k.join('') + '</div>' : '') +
        '<div class="cws-home">' + A.section(L('Perlu Tindakan', 'Needs Action'), todoBody, { icon: 'checkc' }) +
        '<div class="cws-side">' + bal +
        A.section(L('Pesanan Terbaru', 'Latest Orders'), recent.length ? recent.map(row).join('') : A.empty(L('Belum ada pesanan lain.', 'No other orders.')), { icon: 'clipboard', link: canOpen('POS-ORD-001') ? ['POS-ORD-001', L('Semua', 'All')] : null }) + '</div></div>' +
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
