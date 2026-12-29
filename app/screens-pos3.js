/* JFRESH OS — Portal Kasir (POS) screens, part 3 · NP-JF-POS-001 tahap 1
   M05 Keuangan: Ringkasan (POS-FIN-001), Penerimaan Pembayaran (002), Tagihan & Invoice (003),
   Setoran & Permintaan Kas (004), Tutup Kas Harian (005), Pengeluaran Biaya (006), Komisi Mitra (007).
   Drawer cash, QRIS/transfer and petty cash are always shown apart. Approvals (verify deposits, approve
   cash requests, pay commission) need pos.cash.approve / pos.comm.pay, which the cashier does not hold. */
(function () {
  var A = window.JFAPP, H = A && A.P5, POS = window.JFPOS, U = A && A.POS;
  if (!A || !H || !POS || !U) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, dlg = H.dlg, note = H.note, kv = H.kv;
  var cx = U.cx, rp = U.rp, dtt = U.dtt, dk = U.dk, mono = U.mono, cname = U.cname, q = U.q;
  A.addParents({ 'POS-FIN-001': [], 'POS-FIN-002': ['POS-FIN-001'], 'POS-FIN-003': ['POS-FIN-001'], 'POS-FIN-004': ['POS-FIN-001'], 'POS-FIN-005': ['POS-FIN-001'], 'POS-FIN-006': ['POS-FIN-001'], 'POS-FIN-007': ['POS-FIN-001'] });
  function num(v) { return Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); }
  function oq() { return U.curOutlet() ? { outlet: U.curOutlet() } : {}; }
  function outletPick(name, cur) { var o = U.outlets(); return o.length > 1 ? fld(L('Outlet', 'Outlet'), sel(name || 'outlet', U.outletOpts(), cur || U.curOutlet() || o[0]), { req: true }) : ''; }
  function oneOutlet() { return U.curOutlet() || U.outlets()[0]; }

  /* ================= POS-FIN-001 Ringkasan Keuangan ================= */
  V['POS-FIN-001'] = {
    render: function (ctx) {
      var pr = U.per('today'), f = POS.finance(cx(), pr.from, pr.to, U.curOutlet()), x = Object.assign({ per: pr.p }, oq());
      var tiles = U.cards([
        { k: L('Penerimaan', 'Receipts'), v: rp(f.receipts), s: t(L('tunai ', 'cash ')) + rp(f.byMethod.cash) + ' · QRIS ' + rp(f.byMethod.qris) + ' · TF ' + rp(f.byMethod.transfer), icon: 'coins', tone: 'ok', go: 'POS-FIN-002', q: x },
        { k: L('Pengeluaran', 'Expenses'), v: rp(f.expenses), s: t(L('biaya outlet & BHP', 'outlet costs & consumables')), icon: 'file', tone: 'info', go: 'POS-FIN-006', q: oq() },
        { k: L('Tagihan terbuka', 'Open bills'), v: rp(f.openBills), s: t(L(f.openCount + ' pesanan · per ' + dk(pr.to), f.openCount + ' orders · at ' + dk(pr.to))), icon: 'invoice', tone: f.openBills ? 'warn' : 'ok', go: 'POS-FIN-003', q: oq() },
        { k: L('Saldo laci', 'Drawer balance'), v: rp(f.laci), s: t(L('saldo POS per ' + dk(pr.to), 'POS balance at ' + dk(pr.to))), icon: 'lock', tone: 'info', go: 'POS-FIN-005', q: oq() },
        { k: L('Kas kecil', 'Petty cash'), v: rp(f.kecil), s: t(L('terpisah dari laci', 'separate from the drawer')), icon: 'swap', tone: 'info', go: 'POS-FIN-004', q: Object.assign({ tab: 'req' }, oq()) }
      ]);
      var comm = U.cards([
        { k: L('Komisi terbentuk', 'Commission formed'), v: rp(f.commFormed), s: t(L('dari pesanan mitra yang lunas', 'from paid partner orders')), icon: 'percent', tone: 'info', go: 'POS-FIN-007', q: { per: pr.p } },
        { k: L('Komisi dibayar', 'Commission paid'), v: rp(f.commPaid), icon: 'percent', tone: 'ok', go: 'POS-FIN-007', q: { per: pr.p } },
        { k: L('Saldo komisi terutang', 'Commission owed'), v: rp(f.commBalance), s: t(L('posisi akhir periode', 'end-of-period position')), icon: 'percent', tone: f.commBalance ? 'warn' : 'ok', go: 'POS-FIN-007', q: { per: pr.p } }
      ]);
      return A.pageHead(null, U.outletLine() + ' · ' + esc(dk(pr.from)) + (pr.from !== pr.to ? ' – ' + esc(dk(pr.to)) : '')) + U.filters([U.perFilter()]) + tiles +
        A.section(L('Komisi mitra', 'Partner commission'), comm, { icon: 'percent' }) + U.demoNote();
    }
  };

  /* ================= POS-FIN-002 Penerimaan Pembayaran ================= */
  V['POS-FIN-002'] = {
    render: function (ctx) {
      var pr = U.per('d7'), rows = POS.receipts(cx(), { from: pr.from, to: pr.to, method: q().method, kind: q().kind, outlet: U.curOutlet() });
      var tot = rows.reduce(function (a, r) { return a + r.amt; }, 0);
      var by = Object.keys(POS.METHODS).map(function (m) { return [POS.METHODS[m], rp(rows.filter(function (r) { return r.method === m; }).reduce(function (a, r) { return a + r.amt; }, 0))]; });
      var defs = [U.perFilter(), { k: 'method', l: L('Metode', 'Method'), opts: Object.keys(POS.METHODS).map(function (k) { return [k, POS.METHODS[k]]; }), fn: function () { return true; } }, { k: 'kind', l: L('Jenis', 'Type'), opts: Object.keys(POS.RCP_KIND).map(function (k) { return [k, POS.RCP_KIND[k]]; }), fn: function () { return true; } }];
      return A.pageHead(null, U.outletLine() + ' · ' + esc(dk(pr.from)) + ' – ' + esc(dk(pr.to))) + U.filters(defs) +
        U.sumRows(by.concat([[L('Total diterima', 'Total received'), '<b>' + rp(tot) + '</b>', 'pos-sum-t']])) +
        (rows.length ? A.list(rows, [
          { h: L('Ref', 'Ref'), v: function (r) { return mono(r.id); } }, { h: L('Tanggal', 'Date'), v: function (r) { return esc(dtt(r.at)); } },
          { h: L('Pesanan', 'Order'), v: function (r) { return U.lnk('POS-ORD-003', r.order, mono(r.order)); } }, { h: L('Pelanggan', 'Customer'), v: function (r) { return cname(r.cus); } },
          { h: L('Jenis', 'Type'), v: function (r) { return t(POS.RCP_KIND[r.kind]) + (r.inv ? '<small class="sub5">' + U.lnk('POS-FIN-003', r.inv, esc(r.inv)) + '</small>' : ''); } },
          { h: L('Metode', 'Method'), v: function (r) { return t(POS.METHODS[r.method]); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (r) { return rp(r.amt); } }
        ], function (r) { return { t: cname(r.cus), r: rp(r.amt), s: t(POS.RCP_KIND[r.kind]) + ' · ' + mono(r.order) + ' · ' + t(POS.METHODS[r.method]) + ' · ' + esc(dtt(r.at)) }; }, function (r) { return href('POS-ORD-003', r.order); })
          : A.stateCard('empty', ctx.s.emp, A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-FIN-002' }))) +
        note(t(L('Satu penerimaan dihitung sekali, pada tanggal dana diterima. DP tidak dihitung lagi saat invoice dibayar.', 'Each receipt counts once, on the day the money arrives. A deposit is not counted again when the invoice is paid.')), 'info');
    }
  };

  /* ================= POS-FIN-003 Tagihan & Invoice ================= */
  function invChip(iv) { return U.chipM(POS.INV_ST, iv.st, 'invoice'); }
  function invDetail(iv) {
    var c = POS.customer(iv.cus), paid = POS.invPaid(iv), open = POS.invOpen(iv), rcs = POS.state().receipts.filter(function (r) { return r.inv === iv.id; });
    var acts = iv.st === 'draft' ? A.pbtn('pos.invoice', 'primary', L('Terbitkan', 'Issue'), 'checkc', { act: 'issue' }) + A.pbtn('pos.invoice', 'ghost', L('Batalkan', 'Cancel'), 'x', { act: 'cancelinv' }) :
      iv.st === 'issued' ? A.pbtn('pos.pay', 'primary', L('Catat Pembayaran', 'Record Payment'), 'coins', { act: 'payinv' }) + (paid ? '' : A.pbtn('pos.invoice', 'ghost', L('Batalkan', 'Cancel'), 'x', { act: 'cancelinv' })) : '';
    return A.pageHead(L('Invoice ' + iv.id, 'Invoice ' + iv.id), (c ? esc(c.n) : '') + ' · ' + invChip(iv), acts) +
      A.section(L('Ringkasan', 'Summary'), kv([[L('Mitra', 'Partner'), U.lnk('POS-CUS-003', iv.cus, cname(iv.cus))], [L('Outlet', 'Outlet'), U.outletN(iv.outlet)], [L('Dibuat', 'Created'), esc(dtt(iv.at))],
        [L('Jatuh tempo', 'Due date'), iv.due ? esc(dk(iv.due)) : t(L('Mengikuti termin saat terbit', 'Follows the terms when issued'))], [L('Total tagihan', 'Invoice total'), '<b>' + rp(iv.total) + '</b>'], [L('Dibayar', 'Paid'), rp(paid)], [L('Saldo', 'Balance'), '<b>' + rp(open) + '</b>'],
        iv.cancel ? [L('Dibatalkan', 'Cancelled'), esc(iv.cancel.reason)] : null]), { icon: 'invoice' }) +
      A.section(L('Pesanan dalam invoice', 'Orders on this invoice'), A.list(iv.lines, [
        { h: L('Pesanan', 'Order'), v: function (l) { return U.lnk('POS-ORD-003', l.order, mono(l.order)); } }, { h: L('Tgl pesanan', 'Order date'), v: function (l) { return esc(dk(l.date)); } },
        { h: L('Total', 'Total'), cls: 'r num', v: function (l) { return rp(l.total); } }, { h: L('DP', 'Deposit'), cls: 'r num', v: function (l) { return rp(l.dp); } }, { h: L('Ditagihkan', 'Billed'), cls: 'r num', v: function (l) { return '<b>' + rp(l.open) + '</b>'; } }
      ], function (l) { return { t: esc(l.order), r: rp(l.open), s: esc(dk(l.date)) + ' · DP ' + rp(l.dp) }; }, function (l) { return href('POS-ORD-003', l.order); }), { icon: 'clipboard', count: iv.lines.length }) +
      A.section(L('Pembayaran invoice', 'Invoice payments'), rcs.length ? A.list(rcs, [{ h: L('Ref', 'Ref'), v: function (r) { return mono(r.id); } }, { h: L('Waktu', 'Time'), v: function (r) { return esc(dtt(r.at)); } }, { h: L('Pesanan', 'Order'), v: function (r) { return mono(r.order); } }, { h: L('Metode', 'Method'), v: function (r) { return t(POS.METHODS[r.method]); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (r) { return rp(r.amt); } }],
        function (r) { return { t: mono(r.id), r: rp(r.amt), s: esc(dtt(r.at)) }; }) : A.empty(L('Belum ada pembayaran.', 'No payments yet.')), { icon: 'coins' }) +
      '<p>' + A.btn('ghost', L('Kembali', 'Back'), 'arrowl', { go: 'POS-FIN-003', qs: 'tab=inv' }) + '</p>';
  }
  function newInvoice(mid) {
    var ms = POS.customers({ type: 'mitra' }), m = POS.customer(mid), rows = m ? POS.billable(cx(), m.id) : [];
    var pick = fld(L('Mitra', 'Partner'), '<select id="pos-mtr">' + ms.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === mid ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select>');
    var list = rows.length ? '<div class="tblw"><table class="tbl dense"><thead><tr><th></th><th>' + t(L('Pesanan', 'Order')) + '</th><th>' + t(L('Tgl pesanan', 'Order date')) + '</th><th class="r">' + t(L('Total', 'Total')) + '</th><th class="r">' + t(L('DP / dibayar', 'Deposit / paid')) + '</th><th class="r">' + t(L('Sisa', 'Balance')) + '</th></tr></thead><tbody>' +
      rows.map(function (o) { var pi = POS.payInfo(o); return '<tr><td><input type="checkbox" class="pos-pick" value="' + esc(o.id) + '" checked aria-label="' + esc(o.id) + '"></td><td>' + mono(o.id) + '</td><td>' + esc(U.dt(o.at)) + '</td><td class="r num">' + rp(o.total) + '</td><td class="r num">' + rp(pi.paid) + '</td><td class="r num"><b>' + rp(pi.rest) + '</b></td></tr>'; }).join('') + '</tbody></table></div>'
      : A.empty(L('Tidak ada pesanan terbuka untuk mitra ini yang belum masuk invoice aktif.', 'No open orders for this partner that are not on an active invoice.'));
    return A.pageHead(L('Buat Invoice Mitra', 'New Partner Invoice'), t(L('Pesanan yang sudah ada di invoice aktif tidak tampil di sini.', 'Orders already on an active invoice are not shown here.'))) +
      A.section(L('Pilih pesanan', 'Choose orders'), pick + list + (rows.length ? fld(L('Jatuh tempo (opsional)', 'Due date (optional)'), '<input type="date" id="pos-due">', { hint: m ? t(L('Kosong = mengikuti termin mitra saat terbit', 'Empty = follows the partner terms when issued')) : '' }) : ''), { icon: 'invoice' }) +
      '<p class="pos-err" id="pos-err" role="alert"></p><div class="pos-bar" data-key="' + U.key() + '" id="pos-inv">' + (rows.length ? A.pbtn('pos.invoice', 'primary', L('Buat Draft Invoice', 'Create Draft Invoice'), 'checkc', { act: 'mkinv', val: mid }) : '') + A.btn('ghost', L('Batal', 'Cancel'), 'x', { go: 'POS-FIN-003', qs: 'tab=inv' }) + '</div>';
  }
  V['POS-FIN-003'] = {
    render: function (ctx) {
      if (ctx.rec) { var iv = POS.invoice(ctx.rec); if (!iv) return A.stateCard('empty', POS.MSG.notfound, A.backBtn()); if (!POS.outletOk(cx(), iv.outlet)) return A.stateCard('noperm', POS.MSG.scope, A.backBtn()); return invDetail(iv); }
      if (q().new) return newInvoice(q().new);
      var tab = q().tab || 'bill', c0 = cx();
      var open = POS.orders(c0, { open: true, outlet: U.curOutlet(), q: q().q }), invs = POS.invoices(c0, { outlet: U.curOutlet(), st: q().ist });
      var tb = U.tabs([['bill', L('Tagihan Pesanan', 'Order Bills'), 'clipboard', open.length], ['inv', L('Invoice Mitra', 'Partner Invoices'), 'invoice', invs.filter(function (i) { return i.st === 'draft' || i.st === 'issued'; }).length]], tab, 'tab');
      var body;
      if (tab === 'inv') {
        var mitra = POS.customers({ type: 'mitra' })[0];
        body = U.filters([{ k: 'ist', l: L('Status', 'Status'), opts: Object.keys(POS.INV_ST).map(function (k) { return [k, POS.INV_ST[k][0]]; }), fn: function () { return true; } }]) +
          (invs.length ? A.list(invs, [
            { h: L('Invoice', 'Invoice'), v: function (i) { return mono(i.id); } }, { h: L('Mitra', 'Partner'), v: function (i) { return '<b>' + cname(i.cus) + '</b>'; } }, { h: L('Pesanan', 'Orders'), cls: 'r num', v: function (i) { return i.lines.length; } },
            { h: L('Total', 'Total'), cls: 'r num', v: function (i) { return rp(i.total); } }, { h: L('Saldo', 'Balance'), cls: 'r num', v: function (i) { return rp(POS.invOpen(i)); } },
            { h: L('Jatuh tempo', 'Due'), v: function (i) { var od = i.st === 'issued' && i.due && i.due < POS.today(); return i.due ? (od ? A.chip('crit', [dk(i.due) + ' · lewat', dk(i.due) + ' · overdue']) : esc(dk(i.due))) : '—'; } },
            { h: L('Status', 'Status'), v: invChip }, { h: '', v: function (i) { return i.st === 'paid' ? '<span class="sub5">' + t(L('Lihat Detail', 'View Detail')) + '</span>' : ''; } }
          ], function (i) { return { t: cname(i.cus), r: rp(POS.invOpen(i)), s: mono(i.id) + ' · ' + t(L('total ', 'total ')) + rp(i.total) + (i.due ? ' · ' + esc(dk(i.due)) : ''), chip: invChip(i) }; }, function (i) { return href('POS-FIN-003', i.id); })
            : A.stateCard('empty', L('Belum ada invoice mitra.', 'No partner invoices yet.'), q().ist ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-FIN-003', qs: 'tab=inv' }) : ''));
        return A.pageHead(null, U.outletLine(), mitra ? A.pbtn('pos.invoice', 'primary', L('Buat Invoice', 'New Invoice'), 'plus', { go: 'POS-FIN-003', qs: 'new=' + mitra.id }) : '') + tb + body;
      }
      body = U.filters([], { search: L('Cari nomor pesanan atau nama', 'Search order no. or name') }) + (open.length ? A.list(open, [
        { h: L('Pesanan', 'Order'), v: function (o) { return mono(o.id); } }, { h: L('Tgl pesanan', 'Order date'), v: function (o) { return esc(U.dt(o.at)); } }, { h: L('Pelanggan', 'Customer'), v: function (o) { var c = POS.customer(o.cus); return '<b>' + cname(o.cus) + '</b>' + (c ? '<small class="sub5">' + t(POS.TYPES[c.type]) + '</small>' : ''); } },
        { h: L('Total', 'Total'), cls: 'r num', v: function (o) { return rp(o.total); } }, { h: L('DP / dibayar', 'Deposit / paid'), cls: 'r num', v: function (o) { return rp(POS.payInfo(o).paid); } }, { h: L('Sisa', 'Balance'), cls: 'r num', v: function (o) { return '<b>' + rp(POS.payInfo(o).rest) + '</b>'; } },
        { h: L('Invoice', 'Invoice'), v: function (o) { var iv = POS.activeInvoiceOf(o.id); return iv ? mono(iv.id) : '—'; } }, { h: L('Pengerjaan', 'Work'), v: U.stChip }
      ], function (o) { var pi = POS.payInfo(o); return { t: cname(o.cus), r: rp(pi.rest), s: mono(o.id) + ' · ' + t(L('total ', 'total ')) + rp(o.total) + ' · DP ' + rp(pi.paid), chip: U.stChip(o) }; }, function (o) { return href('POS-ORD-003', o.id); })
        : A.stateCard('empty', ctx.s.emp, q().q ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-FIN-003' }) : ''));
      return A.pageHead(null, U.outletLine() + ' · ' + t(L('total sisa ', 'total balance ')) + rp(open.reduce(function (a, o) { return a + POS.payInfo(o).rest; }, 0))) + tb + body;
    },
    after: function () { var s = document.getElementById('pos-mtr'); if (s) s.onchange = function () { A.go('POS-FIN-003', null, { new: s.value }); }; },
    act: {
      mkinv: function (el) {
        var ids = Array.prototype.slice.call(document.querySelectorAll('.pos-pick:checked')).map(function (x) { return x.value; }), due = (document.getElementById('pos-due') || {}).value || null, k = document.getElementById('pos-inv').getAttribute('data-key');
        U.busy(el, function () {
          var r = POS.createInvoice(cx(), el.getAttribute('data-val'), ids, { due: due }, k);
          if (!r.ok) { var e = document.getElementById('pos-err'); if (e) e.textContent = U.emsg(r); return r; }
          A.go('POS-FIN-003', r.invoice.id); setTimeout(function () { A.toast(L('Draft ' + r.invoice.id + ' dibuat. Tinjau lalu terbitkan.', 'Draft ' + r.invoice.id + ' created. Review, then issue.')); }, 350); return r;
        });
      },
      issue: function () { var r = POS.issueInvoice(cx(), A.S.rec); if (!r.ok) return A.toast(U.emsg(r), 'crit'); U.done(L('Invoice terbit · jatuh tempo ' + dk(r.invoice.due), 'Invoice issued · due ' + dk(r.invoice.due))); },
      cancelinv: function () { dlg({ title: L('Batalkan invoice', 'Cancel invoice'), icon: 'x', sub: t(L('Pesanan di invoice ini bisa ditagihkan lagi.', 'The orders on this invoice can be billed again.')), body: fld(L('Alasan', 'Reason'), area('reason', ''), { req: true, wide: true }), onOk: function (v) { var r = POS.cancelInvoice(cx(), A.S.rec, v.reason); if (!r.ok) return U.emsg(r); U.done(L('Invoice dibatalkan.', 'Invoice cancelled.')); return true; } }); },
      payinv: function () {
        var iv = POS.invoice(A.S.rec), open = POS.invOpen(iv), k = U.key();
        dlg({ title: L('Pembayaran invoice · ' + iv.id, 'Invoice payment · ' + iv.id), icon: 'coins', sub: t(L('Saldo ', 'Balance ')) + '<b>' + rp(open) + '</b>',
          body: '<div class="fgrid f2">' + fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', open, { num: true }), { req: true }) + fld(L('Metode', 'Method'), sel('method', Object.keys(POS.METHODS).map(function (m) { return [m, POS.METHODS[m]]; }), 'transfer')) + '</div>',
          onOk: function (v) { var r = POS.payInvoice(cx(), iv.id, { amt: num(v.amt), method: v.method }, k); if (!r.ok) return U.emsg(r); U.done(r.invoice.st === 'paid' ? L('Invoice lunas.', 'Invoice paid.') : L(rp(num(v.amt)) + ' dicatat.', rp(num(v.amt)) + ' recorded.')); return true; } });
      }
    }
  };

  /* ================= POS-FIN-004 Setoran & Permintaan Kas ================= */
  V['POS-FIN-004'] = {
    render: function (ctx) {
      var tab = q().tab || 'dep', c0 = cx(), outs = U.curOutlet() ? [U.curOutlet()] : U.outlets(), appr = can('pos.cash.approve'), me = c0.employee ? c0.employee.id : c0.uid;
      var drs = outs.map(function (o) { return POS.drawer(o); });
      var tb = U.tabs([['dep', L('Setoran Kas', 'Cash Deposits'), 'upload'], ['req', L('Permintaan Kas', 'Cash Requests'), 'download']], tab, 'tab');
      var bal = U.sumRows([[L('Saldo laci saat ini', 'Current drawer balance'), rp(drs.reduce(function (a, d) { return a + d.pos; }, 0))], [L('Saldo kas kecil', 'Petty cash balance'), rp(drs.reduce(function (a, d) { return a + d.kecil; }, 0))]]);
      if (tab === 'req') {
        var rq = POS.requests(c0).filter(function (r) { return outs.indexOf(r.outlet) >= 0; });
        return A.pageHead(null, U.outletLine(), A.pbtn('pos.cash', 'primary', L('Ajukan Permintaan', 'New Request'), 'plus', { act: 'req' })) + tb + bal +
          (rq.length ? A.list(rq, [{ h: L('Ref', 'Ref'), v: function (r) { return mono(r.id); } }, { h: L('Tanggal', 'Date'), v: function (r) { return esc(dtt(r.at)); } }, { h: L('Keperluan', 'Purpose'), v: function (r) { return esc(r.purpose); } },
            { h: L('Tujuan', 'Into'), v: function (r) { return t(POS.TARGETS[r.target]); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (r) { return rp(r.amt); } }, { h: L('Status', 'Status'), v: function (r) { return U.chipM(POS.REQ_ST, r.st) + (r.dNote ? '<small class="sub5">' + esc(r.dNote) + '</small>' : ''); } },
            { h: '', v: function (r) { if (!appr) return ''; if (r.st === 'pending' && r.by !== me) return A.btn('primary', L('Setujui', 'Approve'), 'check', { act: 'rok', val: r.id, cls: 'btn-sm' }) + A.btn('ghost', L('Tolak', 'Reject'), 'x', { act: 'rno', val: r.id, cls: 'btn-sm' }); if (r.st === 'approved') return A.btn('primary', L('Cairkan', 'Disburse'), 'coins', { act: 'rpay', val: r.id, cls: 'btn-sm' }); return ''; } }],
            function (r) { return { t: esc(r.purpose), r: rp(r.amt), s: mono(r.id) + ' · ' + t(POS.TARGETS[r.target]), chip: U.chipM(POS.REQ_ST, r.st) }; }) : A.stateCard('empty', ctx.s.emp)) +
          note(t(L('Alur: Ajukan → disetujui/ditolak oleh Owner/Finance → dicairkan. Pencairan adalah perpindahan dana ke laci atau kas kecil.', 'Flow: Request → approved/rejected by Owner/Finance → disbursed. A disbursement moves money into the drawer or petty cash.')), 'swap');
      }
      var dp = POS.deposits(c0).filter(function (d) { return outs.indexOf(d.outlet) >= 0; });
      return A.pageHead(null, U.outletLine(), A.pbtn('pos.cash', 'primary', L('Setor Kas', 'Deposit Cash'), 'plus', { act: 'dep' })) + tb + bal +
        (dp.length ? A.list(dp, [{ h: L('Ref', 'Ref'), v: function (d) { return mono(d.id); } }, { h: L('Tanggal', 'Date'), v: function (d) { return esc(dtt(d.at)); } }, { h: L('Outlet asal', 'From outlet'), v: function (d) { return U.outletN(d.outlet); } },
          { h: L('Tujuan', 'To'), v: function () { return t(L('Bank kas pusat', 'Head-office bank')); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (d) { return rp(d.amt); } }, { h: L('Bukti', 'Proof'), v: function (d) { return d.proof ? A.chip('ok', L('Ada', 'Yes'), 'file') : A.chip('mute', L('Belum', 'No')); } },
          { h: L('Status', 'Status'), v: function (d) { return U.chipM(POS.DEP_ST, d.st); } }, { h: '', v: function (d) { return appr && d.st === 'pending' && d.by !== me ? A.btn('primary', L('Verifikasi', 'Verify'), 'check', { act: 'dok', val: d.id, cls: 'btn-sm' }) : ''; } }],
          function (d) { return { t: rp(d.amt), s: mono(d.id) + ' · ' + esc(dtt(d.at)), chip: U.chipM(POS.DEP_ST, d.st) }; }) : A.stateCard('empty', ctx.s.emp)) +
        note(t(L('Setoran mengurangi saldo laci saat dicatat, lalu diverifikasi Owner/Finance di bank pusat.', 'A deposit reduces the drawer when recorded, then Owner/Finance verifies it at the head-office bank.')), 'upload');
    },
    act: {
      dep: function () { var k = U.key(); dlg({ title: L('Setor kas ke pusat', 'Deposit cash to head office'), icon: 'upload', body: outletPick() + fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', '', { num: true }), { req: true }) + fld(L('Catatan', 'Note'), inp('note', '', { ph: L('Mis. setoran sore', 'E.g. afternoon deposit') })) + '<label class="pos-chk"><input type="checkbox" name="proof"><span>' + t(L('Bukti setor dilampirkan (foto slip)', 'Deposit proof attached (slip photo)')) + '</span></label>',
        onOk: function (v) { var r = POS.deposit(cx(), { outlet: v.outlet || oneOutlet(), amt: num(v.amt), note: v.note, proof: v.proof }, k); if (!r.ok) return U.emsg(r); U.done(L('Setoran ' + r.deposit.id + ' dicatat · menunggu verifikasi.', 'Deposit ' + r.deposit.id + ' recorded · awaiting verification.')); return true; } }); },
      req: function () { var k = U.key(); dlg({ title: L('Ajukan permintaan kas', 'Request cash'), icon: 'download', body: outletPick() + '<div class="fgrid f2">' + fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', '', { num: true }), { req: true }) + fld(L('Masuk ke', 'Into'), sel('target', Object.keys(POS.TARGETS).map(function (x) { return [x, POS.TARGETS[x]]; }), 'kecil')) + '</div>' + fld(L('Keperluan', 'Purpose'), inp('purpose', ''), { req: true }),
        onOk: function (v) { var r = POS.requestCash(cx(), { outlet: v.outlet || oneOutlet(), amt: num(v.amt), target: v.target, purpose: v.purpose }, k); if (!r.ok) return U.emsg(r); U.done(L('Permintaan ' + r.request.id + ' diajukan.', 'Request ' + r.request.id + ' submitted.')); return true; } }); },
      dok: function (el) { var r = POS.verifyDeposit(cx(), el.getAttribute('data-val')); if (!r.ok) return A.toast(U.emsg(r), 'crit'); U.done(L('Setoran terverifikasi.', 'Deposit verified.')); },
      rok: function (el) { var r = POS.decideRequest(cx(), el.getAttribute('data-val'), true); if (!r.ok) return A.toast(U.emsg(r), 'crit'); U.done(L('Disetujui. Cairkan saat dana diserahkan.', 'Approved. Disburse when the money is handed over.')); },
      rno: function (el) { var id = el.getAttribute('data-val'); dlg({ title: L('Tolak permintaan', 'Reject request'), icon: 'x', body: fld(L('Alasan', 'Reason'), area('reason', ''), { req: true, wide: true }), onOk: function (v) { var r = POS.decideRequest(cx(), id, false, v.reason); if (!r.ok) return U.emsg(r); U.done(L('Permintaan ditolak.', 'Request rejected.')); return true; } }); },
      rpay: function (el) { var r = POS.disburse(cx(), el.getAttribute('data-val')); if (!r.ok) return A.toast(U.emsg(r), 'crit'); U.done(L('Dana dicairkan ke ' + T(POS.TARGETS[r.request.target]) + '.', 'Disbursed into the ' + POS.TARGETS[r.request.target][1].toLowerCase() + '.')); }
    }
  };

  /* ================= POS-FIN-005 Tutup Kas Harian ================= */
  V['POS-FIN-005'] = {
    render: function (ctx) {
      var outlet = oneOutlet(), day = q().day && q().day <= POS.today() ? q().day : POS.today(), dr = POS.drawer(outlet, day), cl = dr.close;
      var picks = (U.outlets().length > 1 ? [{ k: 'outlet', l: L('Outlet', 'Outlet'), opts: U.outletOpts(), fn: function () { return true; } }] : []);
      var hist = POS.state().closes.filter(function (c) { return c.outlet === outlet; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; });
      var formula = U.sumRows([[L('Saldo awal', 'Opening balance'), rp(dr.opening)], [L('+ Tunai masuk (pembayaran tunai)', '+ Cash in (cash payments)'), rp(dr.cashIn)], [L('+ Dana masuk (pencairan ke laci)', '+ Funds in (disbursed to drawer)'), rp(dr.fundIn)],
        [L('− Setoran', '− Deposits'), rp(dr.deposits)], [L('− Pengeluaran dari laci', '− Drawer expenses'), rp(dr.expLaci)], [L('− Refund tunai', '− Cash refunds'), rp(dr.refund)], [L('Saldo POS', 'POS balance'), '<b>' + rp(dr.pos) + '</b>', 'pos-sum-t']]);
      var other = U.sumRows([[L('QRIS (tidak masuk laci)', 'QRIS (not in the drawer)'), rp(dr.qris)], [L('Transfer (tidak masuk laci)', 'Transfer (not in the drawer)'), rp(dr.transfer)], [L('Saldo kas kecil (terpisah)', 'Petty cash balance (separate)'), rp(dr.kecil)]]);
      var form = cl ? A.stateCard('success', L('Kas ' + dk(day) + ' sudah ditutup oleh ' + POS.whoName(cl.by) + ' · fisik ' + rp(cl.physical) + ' · selisih ' + rp(cl.diff) + (cl.note ? ' · ' + cl.note : ''), 'Cash for ' + dk(day) + ' was closed by ' + POS.whoName(cl.by) + ' · physical ' + rp(cl.physical) + ' · difference ' + rp(cl.diff) + (cl.note ? ' · ' + cl.note : '')), '', L('Sudah ditutup', 'Closed')) :
        (can('pos.cash') ? '<div id="pos-close" data-key="' + U.key() + '" data-pos="' + dr.pos + '"><div class="fgrid f2">' + fld(L('Uang fisik di laci (Rp)', 'Physical cash in the drawer (Rp)'), inp('physical', '', { num: true, ph: L('Hitung uang di laci', 'Count the drawer') }) + U.err('physical'), { req: true }) +
          '<div class="pos-diff"><span class="sub5">' + t(L('Selisih = fisik − saldo POS', 'Difference = physical − POS balance')) + '</span><b class="num" id="pos-diffv">—</b></div></div>' +
          fld(L('Keterangan selisih', 'Difference note'), area('note', '', L('Wajib jika ada selisih', 'Required when there is a difference')) + U.err('note'), { wide: true }) +
          '<p class="pos-err" id="pos-err" role="alert"></p><div class="pos-bar">' + A.btn('primary', L('Tutup Kas', 'Close Cash'), 'lock', { act: 'close' }) + '</div></div>' : note(t(L('Tutup kas dilakukan oleh kasir outlet.', 'Cash closing is done by the outlet cashier.')), 'lock'));
      return A.pageHead(null, U.outletN(outlet) + ' · ' + esc(dk(day))) + A.filters(picks.concat([{ k: 'day', l: L('Tanggal', 'Date'), opts: [0, 1, 2, 3, 4, 5, 6].map(function (n) { var k2 = POS.addDays(POS.today(), -n); return [k2, [dk(k2), dk(k2)]]; }), fn: function () { return true; } }]), { force: true }) +
        '<div class="pos-2">' + A.section(L('Saldo POS (laci)', 'POS balance (drawer)'), formula, { icon: 'lock' }) + A.section(L('Di luar hitungan laci', 'Outside the drawer count'), other, { icon: 'coins' }) + '</div>' +
        A.section(cl ? L('Status', 'Status') : L('Hitung & tutup', 'Count & close'), form, { icon: 'checkc' }) +
        A.section(L('Riwayat tutup kas', 'Closing history'), hist.length ? A.list(hist, [{ h: L('Tanggal', 'Date'), v: function (c) { return esc(dk(c.day)); } }, { h: L('Saldo POS', 'POS balance'), cls: 'r num', v: function (c) { return rp(c.pos); } }, { h: L('Fisik', 'Physical'), cls: 'r num', v: function (c) { return rp(c.physical); } },
          { h: L('Selisih', 'Difference'), cls: 'r num', v: function (c) { return c.diff ? '<b class="pos-neg">' + rp(c.diff) + '</b>' : rp(0); } }, { h: L('Keterangan', 'Note'), v: function (c) { return esc(c.note || '—'); } }, { h: L('Oleh', 'By'), v: function (c) { return esc(POS.whoName(c.by)); } }],
          function (c) { return { t: esc(dk(c.day)), r: rp(c.diff), s: t(L('POS ', 'POS ')) + rp(c.pos) + ' · ' + t(L('fisik ', 'physical ')) + rp(c.physical) }; }) : A.empty(L('Belum ada tutup kas.', 'No closings yet.')), { icon: 'calendar' });
    },
    after: function () {
      var f = document.getElementById('pos-close'); if (!f) return;
      var pos = Number(f.getAttribute('data-pos')), inpEl = f.querySelector('[name="physical"]'), out = document.getElementById('pos-diffv');
      inpEl.addEventListener('input', function () { var v = num(inpEl.value); out.textContent = inpEl.value === '' || isNaN(v) ? '—' : rp(v - pos); out.className = 'num' + (v - pos ? ' pos-neg' : ''); });
    },
    act: {
      close: function (el) {
        var f = document.getElementById('pos-close'), v = U.vals(f), day = q().day && q().day <= POS.today() ? q().day : POS.today();
        U.busy(el, function () {
          var r = POS.closeDay(cx(), { outlet: oneOutlet(), day: day, physical: v.physical === '' ? '' : num(v.physical), note: v.note }, f.getAttribute('data-key'));
          if (!r.ok) { U.showErrors(f, r.errors); var e = document.getElementById('pos-err'); if (e) e.textContent = T(r.msg); return r; }
          U.done(L('Kas ditutup · ' + r.close.id + ' · selisih ' + rp(r.close.diff), 'Cash closed · ' + r.close.id + ' · difference ' + rp(r.close.diff))); return r;
        });
      }
    }
  };

  /* ================= POS-FIN-006 Pengeluaran Biaya ================= */
  V['POS-FIN-006'] = {
    render: function (ctx) {
      var rows = POS.expenses(cx(), { cat: q().cat }).filter(function (e) { return !U.curOutlet() || e.outlet === U.curOutlet(); });
      return A.pageHead(null, U.outletLine(), A.pbtn('pos.cash', 'primary', L('Catat Biaya', 'Record Expense'), 'plus', { act: 'add' })) +
        U.filters([{ k: 'cat', l: L('Kategori', 'Category'), opts: Object.keys(POS.EXP_CATS).map(function (k) { return [k, POS.EXP_CATS[k]]; }), fn: function () { return true; } }]) +
        (rows.length ? A.list(rows, [
          { h: L('Ref', 'Ref'), v: function (e) { return mono(e.id); } }, { h: L('Tanggal', 'Date'), v: function (e) { return esc(dtt(e.at)); } }, { h: L('Kategori', 'Category'), v: function (e) { return t(POS.EXP_CATS[e.cat]); } },
          { h: L('Keterangan', 'Description'), v: function (e) { return esc(e.note) + (e.bhp ? '<small class="sub5">' + esc(e.bhp.n) + ' · ' + e.bhp.qty + ' × ' + rp(e.bhp.price) + '</small>' : ''); } },
          { h: L('Sumber dana', 'Source'), v: function (e) { return t(POS.SOURCES[e.source]); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (e) { return rp(e.amt); } },
          { h: L('Penerimaan barang', 'Goods receipt'), v: function (e) {
            if (!e.bhp) return '—';
            if (e.bhp.received == null) return A.chip('appr', L('Menunggu diterima', 'Awaiting receipt'), 'hourglass') + (can('pos.cash') ? ' ' + A.btn('ghost', L('Konfirmasi Terima', 'Confirm Receipt'), 'check', { act: 'rcv', val: e.id, cls: 'btn-sm' }) : '');
            var m = POS.stockOf(e.id)[0];
            return A.chip('ok', L('Diterima ' + e.bhp.received + (e.bhp.diff ? ' (selisih ' + e.bhp.diff + ')' : ''), 'Received ' + e.bhp.received + (e.bhp.diff ? ' (diff ' + e.bhp.diff + ')' : '')), 'checkc') + (m ? '<small class="sub5">' + t(L('Stok +', 'Stock +')) + m.qty + ' · ' + mono(m.id) + ' · ref ' + mono(e.id) + '</small>' : '');
          } }
        ], function (e) { return { t: esc(e.note), r: rp(e.amt), s: t(POS.EXP_CATS[e.cat]) + ' · ' + t(POS.SOURCES[e.source]) + ' · ' + esc(dtt(e.at)), chip: e.bhp ? (e.bhp.received == null ? A.chip('appr', L('Menunggu diterima', 'Awaiting receipt')) : A.chip('ok', L('Diterima', 'Received'))) : '' }; })
          : A.stateCard('empty', ctx.s.emp, q().cat ? A.btn('ghost', L('Reset Filter', 'Reset Filters'), 'refresh', { go: 'POS-FIN-006' }) : '')) +
        note(t(L('Pembelian BHP dicatat sekali (kas outlet atau bank pusat). Saat barang datang, jumlah fisik menambah stok outlet penerima dengan referensi pembelian yang sama. Stok ini dicatat di Portal Kasir; penyambungan ke modul Persediaan menunggu persetujuan.', 'A consumables purchase is recorded once (outlet cash or head-office bank). When the goods arrive, the physical quantity adds to the receiving outlet\'s stock with the same purchase reference. This stock is kept in the Cashier Portal; linking it to the Inventory module awaits approval.')), 'package');
    },
    act: {
      add: function () {
        var k = U.key();
        dlg({ title: L('Catat biaya', 'Record expense'), icon: 'file', body: outletPick() + '<div class="fgrid f2">' + fld(L('Kategori', 'Category'), sel('cat', Object.keys(POS.EXP_CATS).map(function (x) { return [x, POS.EXP_CATS[x]]; }), 'ops'), { req: true }) + fld(L('Sumber dana', 'Source of funds'), sel('source', Object.keys(POS.SOURCES).map(function (x) { return [x, POS.SOURCES[x]]; }), 'kecil'), { req: true }) + '</div>' +
          '<div id="pos-amt">' + fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', '', { num: true }), { req: true }) + '</div>' +
          '<div id="pos-bhp" hidden><div class="fgrid f3">' + fld(L('Nama barang', 'Item name'), inp('bhpN', '', { ph: L('Mis. Deterjen cair (jerigen)', 'E.g. Liquid detergent (jerrycan)') }), { req: true }) + fld(L('Jumlah', 'Quantity'), inp('qty', '', { num: true }), { req: true }) + fld(L('Harga satuan (Rp)', 'Unit price (Rp)'), inp('price', '', { num: true }), { req: true }) + '</div>' +
          '<label class="pos-chk"><input type="checkbox" name="received"><span>' + t(L('Barang sudah diterima di outlet (stok langsung bertambah)', 'Goods already received at the outlet (stock added now)')) + '</span></label></div>' +
          fld(L('Keterangan', 'Description'), inp('note', ''), { req: true }) + '<label class="pos-chk"><input type="checkbox" name="proof"><span>' + t(L('Bukti / nota dilampirkan', 'Receipt / proof attached')) + '</span></label>',
          after: function (el) { var c = el.querySelector('[name="cat"]'); function sync() { var b = c.value === 'bhp'; el.querySelector('#pos-bhp').hidden = !b; el.querySelector('#pos-amt').hidden = b; } c.onchange = sync; sync(); },
          onOk: function (v) { var r = POS.addExpense(cx(), { outlet: v.outlet || oneOutlet(), cat: v.cat, source: v.source, amt: num(v.amt), note: v.note, proof: v.proof, bhpN: v.bhpN, qty: num(v.qty), price: num(v.price), received: v.received }, k); if (!r.ok) return U.emsg(r); U.done(L('Biaya ' + r.expense.id + ' dicatat · ' + rp(r.expense.amt), 'Expense ' + r.expense.id + ' recorded · ' + rp(r.expense.amt))); return true; } });
      },
      rcv: function (el) {
        var e = POS.state().expenses.filter(function (x) { return x.id === el.getAttribute('data-val'); })[0], k = U.key();
        dlg({ title: L('Konfirmasi terima barang', 'Confirm goods receipt'), icon: 'package', sub: esc(e.bhp.n) + ' · ' + t(L('dibeli ', 'purchased ')) + e.bhp.qty + ' · ref ' + mono(e.id),
          body: fld(L('Jumlah fisik diterima', 'Physical quantity received'), inp('qty', e.bhp.qty, { num: true }), { req: true, hint: t(L('Selisih dengan jumlah beli akan dicatat.', 'Any difference from the purchased quantity is recorded.')) }),
          onOk: function (v) { var r = POS.confirmBhp(cx(), e.id, num(v.qty), k); if (!r.ok) return U.emsg(r); U.done(L('Barang diterima · stok +' + r.expense.bhp.received, 'Goods received · stock +' + r.expense.bhp.received)); return true; } });
      }
    }
  };

  /* ================= POS-FIN-007 Komisi Mitra ================= */
  V['POS-FIN-007'] = {
    render: function (ctx) {
      var pr = U.per('d30'), ms = POS.customers({ type: 'mitra' }), payC = can('pos.comm.pay');
      if (ctx.rec) {
        var m = POS.customer(ctx.rec); if (!m) return A.stateCard('empty', POS.MSG.notfound, A.backBtn());
        var cm = POS.commission(m.id, pr.from, pr.to);
        return A.pageHead(L('Komisi · ' + m.n, 'Commission · ' + m.n), t(L('Komisi ' + m.comm + '% dari pesanan yang lunas', m.comm + '% commission on paid orders')), payC && cm.balance > 0 ? A.btn('primary', L('Catat Pembayaran Komisi', 'Record Commission Payment'), 'coins', { act: 'pay', val: m.id }) : '') + U.filters([U.perFilter()]) +
          U.sumRows([[L('Saldo awal', 'Opening balance'), rp(cm.opening)], [L('+ Terbentuk', '+ Formed'), rp(cm.formed)], [L('− Dibayarkan', '− Paid'), rp(cm.paid)], [L('Saldo belum dibayar', 'Unpaid balance'), '<b>' + rp(cm.balance) + '</b>', 'pos-sum-t']]) +
          A.section(L('Pesanan lunas (komisi terbentuk)', 'Paid orders (commission formed)'), cm.orders.length ? A.list(cm.orders, [{ h: L('Pesanan', 'Order'), v: function (o) { return U.lnk('POS-ORD-003', o.id, mono(o.id)); } }, { h: L('Lunas', 'Paid on'), v: function (o) { return esc(dtt(o.commAt)); } }, { h: L('Total pesanan', 'Order total'), cls: 'r num', v: function (o) { return rp(o.total); } }, { h: L('Komisi', 'Commission'), cls: 'r num', v: function (o) { return rp(o.comm); } }],
            function (o) { return { t: esc(o.id), r: rp(o.comm), s: rp(o.total) }; }) : A.empty(L('Belum ada komisi terbentuk pada periode ini.', 'No commission formed in this period.')), { icon: 'percent' }) +
          A.section(L('Pembayaran komisi', 'Commission payments'), cm.payouts.length ? A.list(cm.payouts, [{ h: L('Ref', 'Ref'), v: function (p) { return mono(p.id); } }, { h: L('Tanggal', 'Date'), v: function (p) { return esc(dtt(p.at)); } }, { h: L('Catatan', 'Note'), v: function (p) { return esc(p.note || '—'); } }, { h: L('Nominal', 'Amount'), cls: 'r num', v: function (p) { return rp(p.amt); } }],
            function (p) { return { t: mono(p.id), r: rp(p.amt), s: esc(dtt(p.at)) }; }) : A.empty(L('Belum ada pembayaran komisi.', 'No commission payments yet.')), { icon: 'coins' });
      }
      var rows = ms.map(function (m) { return Object.assign({ m: m }, POS.commission(m.id, pr.from, pr.to)); });
      return A.pageHead(null, esc(dk(pr.from)) + ' – ' + esc(dk(pr.to))) + U.filters([U.perFilter()]) +
        A.list(rows, [{ h: L('Mitra', 'Partner'), v: function (r) { return '<b>' + esc(r.m.n) + '</b><small class="sub5">' + r.m.comm + '%</small>'; } }, { h: L('Saldo awal', 'Opening'), cls: 'r num', v: function (r) { return rp(r.opening); } }, { h: L('Terbentuk', 'Formed'), cls: 'r num', v: function (r) { return rp(r.formed); } },
          { h: L('Dibayar', 'Paid'), cls: 'r num', v: function (r) { return rp(r.paid); } }, { h: L('Saldo terutang', 'Owed'), cls: 'r num', v: function (r) { return '<b>' + rp(r.balance) + '</b>'; } }],
          function (r) { return { t: esc(r.m.n), r: rp(r.balance), s: t(L('terbentuk ', 'formed ')) + rp(r.formed) + ' · ' + t(L('dibayar ', 'paid ')) + rp(r.paid) }; }, function (r) { return href('POS-FIN-007', r.m.id, { per: pr.p }); }) +
        note(t(L('Komisi terbentuk setelah pesanan lunas. Saldo belum dibayar = saldo awal + komisi terbentuk − komisi dibayarkan.', 'Commission forms once an order is paid. Unpaid balance = opening + formed − paid.')), 'percent') +
        (payC ? '' : note(t(L('Pembayaran komisi dicatat oleh Owner / Finance.', 'Commission payments are recorded by the Owner / Finance.')), 'lock'));
    },
    act: {
      pay: function (el) {
        var id = el.getAttribute('data-val'), m = POS.customer(id), bal = POS.commission(id).balance, k = U.key();
        dlg({ title: L('Bayar komisi · ' + m.n, 'Pay commission · ' + m.n), icon: 'coins', sub: t(L('Saldo ', 'Balance ')) + '<b>' + rp(bal) + '</b>', body: fld(L('Nominal (Rp)', 'Amount (Rp)'), inp('amt', bal, { num: true }), { req: true }) + fld(L('Catatan', 'Note'), inp('note', '')) + '<label class="pos-chk"><input type="checkbox" name="proof"><span>' + t(L('Bukti transfer dilampirkan', 'Transfer proof attached')) + '</span></label>',
          onOk: function (v) { var r = POS.payCommission(cx(), id, { amt: num(v.amt), note: v.note, proof: v.proof }, k); if (!r.ok) return U.emsg(r); U.done(L('Pembayaran komisi dicatat.', 'Commission payment recorded.')); return true; } });
      }
    }
  };
})();
