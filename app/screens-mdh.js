/* JFRESH OS — Master Data Hub (MDH-001, MDH-002) · Portal Management (demo, Beta only).
   One Master Data menu with the master data of all four portals in seven groups. Read-only:
   every number and row comes from assets/js/jfos-mdh.js, which reads the owning engines. Editing
   stays in the owning module; a card links there when the account may open that screen.
   PC and iPad show cards and tables; the phone shows a compact list (lists become cards). */
(function () {
  var A = window.JFAPP, M = window.JFMDH, X = window.JFACCESS, H = A && A.P5;
  if (!A || !M || !H) return;
  var V = A.V, L = A.L, t = A.t, esc = A.esc, ic = A.ic, href = A.href;
  var card = H.card, note = H.note;
  A.addParents({ 'MDH-001': [], 'MDH-002': ['MDH-001'] });
  function cx() { return A.ctx(); }
  function open(id) { var c = cx(); return !!id && !!c && X && X.canScreen ? X.canScreen(c, id) : false; }
  function stc(st) { return st === 'active' ? A.chip('ok', L('Aktif', 'Active'), 'checkc') : A.chip('mute', L('Nonaktif', 'Inactive'), 'ban'); }
  function noAccess() { return A.stateCard('noperm', L('Anda tidak memiliki akses ke Master Data.', 'You do not have access to Master Data.')); }
  function readOnlyNote() {
    return note(t(L('Hanya dibaca. Setiap master tetap disimpan di modul pemiliknya, jadi Kasir, Produksi dan Pelanggan memakai data yang sama. Ubah data di modul pemilik. Data contoh di browser ini (Beta).',
      'Read-only. Every master stays in its owning module, so Cashier, Production and Customer use the same data. Change data in the owning module. Example data in this browser (Beta).')), 'link', 'info');
  }
  function ownerLink(it) { return it.s && open(it.s) ? '<a class="btn btn-sm ghost mdh-own" href="' + href(it.s, null, it.q) + '">' + ic('link') + '<span>' + t(L('Buka modul pemilik', 'Open owning module')) + '</span></a>' : ''; }

  /* ---------- MDH-001 Master Data (7 groups) ---------- */
  V['MDH-001'] = {
    title: function () { return L('Master Data', 'Master Data'); },
    render: function () {
      var ctx = cx(); if (!M.canView(ctx)) return noAccess();
      var gs = M.groups(ctx); if (!gs.length) return A.stateCard('error', L('Data master belum berhasil dimuat. Coba lagi.', 'Master data could not be loaded. Try again.'));
      var nItems = gs.reduce(function (s, g) { return s + g.items.length; }, 0);
      var head = A.pageHead(L('Master Data', 'Master Data'), t(L('Data master dari Portal Pelanggan, Produksi, Kasir dan Management dalam 7 kelompok.', 'Master data of the Customer, Production, Cashier and Management portals in 7 groups.')) + ' <span class="mdh-n">' + nItems + ' ' + t(L('master', 'masters')) + '</span>');
      var jump = '<nav class="mdh-jump" aria-label="' + t(L('Kelompok master', 'Master groups')) + '">' + gs.map(function (g) { return '<button type="button" data-act="mdh-jump" data-val="' + g.k + '">' + ic(g.icon) + '<span>' + t(g.n) + '</span></button>'; }).join('') + '</nav>';
      var body = gs.map(function (g) {
        var tiles = g.items.map(function (it) {
          var cnt = it.ok ? '<b class="num">' + it.active + '<small>/' + it.total + '</small></b>' : '<b class="num mdh-err">—</b>';
          return '<a class="mdh-tile" href="' + href('MDH-002', null, { m: it.k }) + '"><span class="mdh-tt"><b>' + t(it.n) + '</b><small>' + t(it.own) + '</small></span>' + cnt + ic('chevr', 'mdh-go') + '</a>';
        }).join('');
        return '<div id="mdh-' + g.k + '" class="mdh-g">' + card(g.n, '<p class="mdh-d">' + t(g.d) + '</p><div class="mdh-tiles">' + tiles + '</div>', { icon: g.icon, count: g.items.length }) + '</div>';
      }).join('');
      return head + readOnlyNote() + jump + '<div class="mdh">' + body + '</div>';
    },
    act: {
      // In-page jump without touching location.hash (the router owns the hash).
      'mdh-jump': function (el) { var g = document.getElementById('mdh-' + el.getAttribute('data-val')); if (g && g.scrollIntoView) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
  };

  /* ---------- MDH-002 one master, read-only list ---------- */
  V['MDH-002'] = {
    title: function () { var f = M.item(A.S.q.m); return f ? f.it.n : L('Daftar Master', 'Master List'); },
    render: function () {
      var ctx = cx(); if (!M.canView(ctx)) return noAccess();
      var l = M.list(ctx, A.S.q.m);
      if (!l) return A.stateCard('empty', L('Master tidak ditemukan.', 'Master not found.'), A.btn('blue', L('Master Data', 'Master Data'), 'arrowl', { go: 'MDH-001' }));
      if (!l.ok) return A.stateCard('error', L('Data master ini belum berhasil dimuat. Coba lagi.', 'This master could not be loaded. Try again.'), A.btn('blue', L('Master Data', 'Master Data'), 'arrowl', { go: 'MDH-001' }));
      var q = String(A.S.q.q || '').toLowerCase(), st = A.S.q.st || '';
      var rows = l.rows.filter(function (r) { return (!st || r.st === st) && (!q || (r.code + ' ' + r.n[0] + ' ' + r.n[1] + ' ' + r.info).toLowerCase().indexOf(q) >= 0); });
      var g = M.GROUPS.filter(function (x) { return x.k === l.group; })[0];
      var head = A.pageHead(l.n, t(g ? g.n : L('')) + ' · ' + t(L('Pemilik: ', 'Owner: ')) + t(l.own) + ' · ' + l.active + '/' + l.total + ' ' + t(L('aktif', 'active')), ownerLink(l));
      var fb = A.filters([{ k: 'st', l: L('Status', 'Status'), opts: [['active', L('Aktif', 'Active')], ['inactive', L('Nonaktif', 'Inactive')]] }], { search: L('Cari kode atau nama…', 'Search code or name…'), force: true });
      var tbl = A.list(rows, [
        { h: L('Kode', 'Code'), v: function (r) { return '<b class="mono6">' + esc(r.code) + '</b>'; } },
        { h: L('Nama', 'Name'), v: function (r) { return esc(t(r.n)); } },
        { h: L('Keterangan', 'Details'), v: function (r) { return r.info ? '<small class="mdh-info">' + esc(r.info) + '</small>' : '<small class="sub5">—</small>'; } },
        { h: L('Status', 'Status'), v: function (r) { return stc(r.st); } }
      ], function (r) { return { t: esc(t(r.n)), r: esc(r.code), s: esc(r.info), chip: stc(r.st) }; }, null, { dense: true, empty: L('Belum ada data di master ini.', 'No records in this master yet.') });
      return head + readOnlyNote() + (l.note ? note(t(l.note), 'help') : '') + '<div class="mdh">' + card(l.n, fb + tbl, { icon: g ? g.icon : 'database', count: rows.length }) + '</div>';
    },
    act: {}
  };
})();
