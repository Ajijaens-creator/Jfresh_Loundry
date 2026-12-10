/* JFRESH OS — UPA-001 portal without authorized modules · JF-IMP-ARCH-002 (demo, Beta only).
   Every account can open every portal (Portal Switcher in the header). When the account holds
   no permission for any module of the open portal, this page is the whole portal: it explains
   that and offers the portals that do have modules. It grants nothing. */
(function () {
  var A = window.JFAPP, P = window.JFPORTAL;
  if (!A || !P) return;
  var V = A.V, L = A.L, t = A.t, esc = A.esc, ic = A.ic;
  A.addParents({ 'UPA-001': [] });
  V['UPA-001'] = {
    title: function () { var c = A.ctx(), p = c && P.portal(c.portal); return p ? p.n : L('Portal', 'Portal'); },
    render: function () {
      var c = A.ctx(), ov = P.overview(c), cur = ov.filter(function (x) { return x.on; })[0];
      var others = ov.filter(function (x) { return !x.on && (x.mods || x.own.length); });
      var act = others.map(function (x) { return A.btn(x.def ? 'blue' : 'ghost', L('Buka Portal ' + x.n[0], 'Open ' + x.n[1] + ' Portal'), x.icon, { act: 'portal', val: x.k }); }).join('');
      var why = c && c.client
        ? L('Modul portal ini untuk akun staf. Akun pelanggan hanya memakai Portal Customer.', 'This portal\'s modules are for staff accounts. Customer accounts use the Customer Portal.')
        : cur && cur.k === 'customer'
          ? L('Modul Customer membutuhkan akun yang terhubung ke pelanggan. Akun staf tidak melihat data pelanggan dari portal ini.', 'Customer modules need an account linked to a customer. Staff accounts do not see customer data from this portal.')
          : L('Akses modul diatur lewat peran dan hak akses. Hubungi admin bila Anda memerlukannya.', 'Module access is set by roles and permissions. Ask an admin if you need it.');
      return A.pageHead(cur ? cur.n : L('Portal', 'Portal'), t(L('Portal aktif', 'Active portal'))) +
        '<section class="state st-empty upa-empty" role="status"><span class="state-ic">' + ic('lock') + '</span>' +
        '<h2>' + t(L('Belum Ada Modul Berizin', 'No Authorized Modules')) + '</h2>' +
        '<p>' + t(L('Anda dapat membuka portal ini, tetapi saat ini belum memiliki izin untuk mengakses modul di dalamnya.', 'You can access this portal, but you do not currently have permission to access its modules.')) + '</p>' +
        '<p class="upa-why">' + t(why) + '</p>' +
        (act ? '<div class="state-a">' + act + '</div>' : '') + '</section>';
    }
  };
})();
