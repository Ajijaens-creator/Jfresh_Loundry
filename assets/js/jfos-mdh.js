/* ==========================================================================
   JFRESH OS — Master Data Hub · Portal Management (demo, Beta only).
   Request: Aji 2026-12-30 "dari semua portal, bisa buatkan masternya untuk
   ditaruh portal management". Audit + proposal approved ("Ya, pakai semua
   usulan", D1..D5).

   One Master Data menu in the Management portal that gathers the master data
   of all four portals (Customer, Production, Cashier, Management) in seven
   groups. READ-THROUGH ONLY:
   - Every master stays in the engine that owns it (JFSYS, JFORG, JFPOS,
     JFCPR, JFCFA, JFPROD, JFLOG, JFCOMM, JFFIN, JFPRODWS, JFLABEL, JFACCESS).
     Nothing is copied, nothing is written, no record is created or changed.
   - Editing stays in the owning module; a card links to it when the account
     may open that screen.
   - Permission: the existing 'sys11.master.view' (Owner, System Admin, Super
     Admin). No permission, role, account, price or workflow changes.
   - D3: Price List 2026 is the main "Layanan & Harga"; the 10 Phase 6 services
     stay as "Layanan Kontrak". D4: Brand/Outlet (Organisasi) is the source of
     the organization; the old JFSYS Branch list is not shown here (not deleted).
     D5: both expense category lists are shown, each labelled with its portal.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en === undefined ? id : en]; }
  function Ln(x) { return Array.isArray(x) ? [x[0], x[1] == null ? x[0] : x[1]] : [x == null ? '' : String(x), x == null ? '' : String(x)]; }
  function T(x) { return Array.isArray(x) ? x[0] : (x == null ? '' : String(x)); }
  function tryf(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function rp(n) { return n == null || n === '' ? '—' : 'Rp' + String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  var M = { version: 'JF-MDH-001 Tahap 1', PERM: 'sys11.master.view', C: null, X: null, D: {} };

  // Dependencies are read lazily: from install(C, X, deps) in tests, else from the page globals.
  var GL = { SYS: 'JFSYS', ORG: 'JFORG', POS: 'JFPOS', CPR: 'JFCPR', CFA: 'JFCFA', PR: 'JFPROD', LG: 'JFLOG', CM: 'JFCOMM', FN: 'JFFIN', WS: 'JFPRODWS', LBL: 'JFLABEL' };
  function dep(k) { return M.D[k] || (root && root[GL[k]]) || null; }
  function row(code, n, info, st) { return { code: String(code), n: Ln(n), info: info || '', st: st === 'inactive' ? 'inactive' : 'active' }; }
  function sysRows(ctx, k) {
    var S = dep('SYS'); if (!S || !S.masterList) return [];
    return tryf(function () {
      return S.masterList(ctx, k).map(function (r) {
        var d = r.data || r.d || {}, info = Object.keys(d).filter(function (x) { return x !== 'n' && d[x] != null && typeof d[x] !== 'object'; }).slice(0, 3).map(function (x) { return x + ': ' + d[x]; }).join(' · ');
        return row(r.code, r.n, info, r.st === 'active' ? 'active' : 'inactive');
      });
    }, []);
  }

  var SPEED = { reg: L('Reguler', 'Regular'), oneday: L('One Day', 'One Day'), express: L('Express', 'Express') };
  var CAT = { linen: L('Linen', 'Linen'), garment: L('Garment', 'Garment'), kiloan: L('Kiloan', 'Per kg') };
  function rates(r) { return ['reg', 'oneday', 'express'].filter(function (s) { return r && r[s] != null; }).map(function (s) { return T(SPEED[s]) + ' ' + rp(r[s]); }).join(' · '); }

  /* ---------- Item definitions: k, name, owner (portal/module), source rows, owning screen ---------- */
  function I(k, n, own, rows, s, q, note) { return { k: k, n: n, own: own, rows: rows, s: s || null, q: q || null, note: note || null }; }
  var O_ORG = L('Organisasi', 'Organization'), O_SYS = L('System Admin', 'System Admin'), O_POS = L('Portal Kasir', 'Cashier Portal'),
    O_CUS = L('Portal Pelanggan', 'Customer Portal'), O_PRD = L('Portal Produksi', 'Production Portal'), O_COM = L('Komersial', 'Commercial'),
    O_FIN = L('Keuangan', 'Finance'), O_ACC = L('Akses & Pengguna', 'Access & Users'), O_LOG = L('Antar-Jemput', 'Pickup & Delivery');

  M.GROUPS = [
    { k: 'org', n: L('Organisasi', 'Organization'), icon: 'building', d: L('Perusahaan, brand, outlet, plant, departemen dan jabatan.', 'Company, brands, outlets, plants, departments and positions.'), items: [
      I('company', L('Perusahaan', 'Company'), O_SYS, function (c) { return sysRows(c, 'company'); }, 'CFG-001', { cat: 'company' }),
      I('ho', L('Head Office', 'Head Office'), O_ORG, function () { var h = dep('ORG').headOffice(); return h ? [row(h.id, h.n, '', h.st)] : []; }, 'ORG-001', { tab: 'ho' }),
      I('brand', L('Brand', 'Brands'), O_ORG, function () { return dep('ORG').brands().map(function (b) { return row(b.id, b.n, '', b.st); }); }, 'ORG-001', { tab: 'brand' }),
      I('outlet', L('Outlet', 'Outlets'), O_ORG, function () { var O = dep('ORG'); return O.outlets().map(function (o) { var b = O.brand ? O.brand(o.brand) : null; return row(o.id, (b ? b.n + ' — ' : '') + o.n, 'Plant: ' + (o.plant || '—') + (o.demo ? ' · contoh' : ''), o.st); }); }, 'ORG-001', { tab: 'outlet' }),
      I('plant', L('Plant', 'Plants'), O_SYS, function (c) { return sysRows(c, 'plant'); }, 'CFG-001', { cat: 'plant' }),
      I('dept', L('Departemen', 'Departments'), O_ORG, function () { return dep('ORG').depts().map(function (d) { return row(d.id, d.n, '', d.st); }); }, 'ORG-001', { tab: 'dept' }),
      I('job', L('Jabatan', 'Positions'), O_ORG, function () { return dep('ORG').jobs().map(function (j) { return row(j.id, j.n, j.dept || '', j.st); }); }, 'ORG-001', { tab: 'job' })
    ] },
    { k: 'svc', n: L('Layanan & Harga', 'Services & Prices'), icon: 'tag', d: L('Price List 2026, menu dan kecepatan layanan, kategori pelanggan, harga khusus mitra.', 'Price List 2026, service menus and speeds, customer categories, partner special prices.'), items: [
      I('price', L('Price List 2026', 'Price List 2026'), O_POS, function () {
        return dep('POS').items({ all: true, legacy: true }).map(function (i) { return row(i.code, i.n, T(CAT[i.cat] || i.cat) + ' · ' + (i.unit || '') + ' · ' + rates(i.rates) + (i.legacy ? ' · lama' : ''), i.active && !i.legacy ? 'active' : 'inactive'); });
      }, 'POS-SVC-002', null, L('Harga yang dipakai Kasir, Portal Pelanggan dan Produksi.', 'Prices used by Cashier, Customer Portal and Production.')),
      I('menu', L('Menu & Kecepatan Layanan', 'Service Menus & Speeds'), O_CUS, function () {
        var C2 = dep('CPR'); return (C2.MENUS || []).map(function (m) { return row(m.k, m.n, (m.unit || '') + ' · ' + (C2.SPEED_KEYS || []).map(function (s) { return T(SPEED[s] || s); }).join(', '), 'active'); });
      }),
      I('custcat', L('Kategori Pelanggan & Diskon', 'Customer Categories & Discounts'), O_POS, function () {
        var CS = dep('POS').CATEGORIES || {}; return Object.keys(CS).map(function (k) { var c = CS[k]; return row(k, c.n, (c.type || '') + (c.pct ? ' · ' + c.pct + '%' : '') + (c.pricing ? ' · ' + c.pricing : ''), 'active'); });
      }),
      I('psp', L('Harga Khusus Mitra', 'Partner Special Prices'), O_POS, function () {
        var out = []; dep('POS').customers({ type: 'mitra' }).forEach(function (c) { var r = c.rates || {}; Object.keys(r).forEach(function (k) { var p = k.split('|'); out.push(row(c.id + ' · ' + p[0], c.n, T(SPEED[p[1]] || p[1]) + ' ' + rp(r[k]), 'active')); }); });
        return out;
      }, 'POS-CUS-003', null, L('Satu baris per harga khusus yang diisi untuk mitra.', 'One row per special price set for a partner.')),
      I('contract', L('Layanan Kontrak', 'Contract Services'), O_COM, function (c) { return sysRows(c, 'service'); }, 'SERVICE-001', null, L('10 layanan kontrak Fase 6 (bukan Price List 2026).', '10 Phase 6 contract services (not Price List 2026).')),
      I('unit', L('Satuan', 'Units'), O_SYS, function (c) { return sysRows(c, 'unit'); }, 'CFG-001', { cat: 'unit' }),
      I('tax', L('Pajak', 'Tax'), O_SYS, function (c) { return sysRows(c, 'tax'); }, 'CFG-001', { cat: 'tax' })
    ] },
    { k: 'cust', n: L('Pelanggan & Mitra', 'Customers & Partners'), icon: 'users', d: L('Pelanggan Kasir, klien kontrak, property dan kontak.', 'Cashier customers, contract clients, properties and contacts.'), items: [
      I('poscust', L('Pelanggan Kasir', 'Cashier Customers'), O_POS, function () { return dep('POS').customers().map(function (c) { return row(c.id, c.n, c.type + (c.wa ? ' · ' + c.wa : ''), c.status === 'inactive' ? 'inactive' : 'active'); }); }, 'POS-CUS-000'),
      I('client', L('Klien Kontrak', 'Contract Clients'), O_COM, function (c) { return sysRows(c, 'client'); }, 'CLIENT-001'),
      I('property', L('Property', 'Properties'), O_COM, function (c) { return sysRows(c, 'property'); }, 'PROPERTY-001'),
      I('contact', L('Kontak Klien', 'Client Contacts'), O_COM, function () { return (dep('CM').state().contacts || []).map(function (k) { return row(k.id, k.n, (k.cl || '') + (k.role ? ' · ' + T(k.role) : ''), k.status === 'inactive' ? 'inactive' : 'active'); }); }, 'CONTACT-001')
    ] },
    { k: 'prod', n: L('Produksi', 'Production'), icon: 'washer', d: L('Mesin, daftar cucian, checklist, maintenance, kategori masalah, ukuran label.', 'Machines, laundry items, checklists, maintenance, issue categories, label sizes.'), items: [
      I('machine', L('Mesin', 'Machines'), O_PRD, function () { return (dep('PR').state().mach || []).map(function (m) { return row(m.id, m.n, (m.type || '') + (m.cap ? ' · ' + m.cap + ' kg' : '') + (m.retired ? ' · pensiun' : ''), m.retired || m.st === 'retired' ? 'inactive' : 'active'); }); }, 'PROD-MACH-001', null, L('Mesin lama yang sudah pensiun tetap tersimpan sebagai riwayat.', 'Retired old machines are kept as history.')),
      I('soil', L('Daftar Cucian (item soil)', 'Laundry Items (soil list)'), O_PRD, function () { return dep('POS').soilItems().map(function (i) { return row(i.code, i.n, T(CAT[i.cat] || i.cat), 'active'); }); }),
      I('checklist', L('Kategori Checklist', 'Checklist Categories'), O_SYS, function (c) { return sysRows(c, 'checklist'); }, 'CFG-001', { cat: 'checklist' }),
      I('maint', L('Jenis Maintenance', 'Maintenance Types'), O_SYS, function (c) { return sysRows(c, 'maint'); }, 'CFG-001', { cat: 'maint' }),
      I('issue', L('Kategori Masalah', 'Issue Categories'), O_SYS, function (c) { return sysRows(c, 'issue'); }, 'CFG-001', { cat: 'issue' }),
      I('label', L('Ukuran Label Stiker', 'Sticker Label Sizes'), O_PRD, function () { var P = dep('LBL').PROFILES || {}; return Object.keys(P).map(function (k) { return row(k, P[k].n, P[k].w + ' × ' + P[k].h + ' mm' + (k === dep('LBL').DEF ? ' · default' : ''), 'active'); }); })
    ] },
    { k: 'log', n: L('Antar-Jemput & Kendaraan', 'Pickup, Delivery & Vehicles'), icon: 'truck', d: L('Kendaraan operasional dan kebijakan antar-jemput gratis.', 'Operational vehicles and the free pickup & delivery policy.'), items: [
      I('vehicle', L('Kendaraan', 'Vehicles'), O_PRD, function () { return (dep('LG').state().vehicles || []).map(function (v) { return row(v.id, v.plate + (v.type ? ' · ' + T(v.type) : ''), v.legacy ? 'lama' : '', v.legacy || v.maint === 'retired' ? 'inactive' : 'active'); }); }, 'TRACK-001'),
      I('cfa', L('Kebijakan Antar-Jemput Gratis', 'Free Pickup & Delivery Policy'), O_LOG, function () {
        var p = dep('CFA').policy() || {};
        return [row('minNet', L('Minimum belanja', 'Minimum spend'), rp(p.minNet), 'active'), row('maxPickupKm', L('Jarak jemput maksimal', 'Max pickup distance'), p.maxPickupKm + ' km', 'active'),
          row('maxDeliveryKm', L('Jarak antar maksimal', 'Max delivery distance'), p.maxDeliveryKm + ' km', 'active'), row('approval', L('Perlu persetujuan', 'Needs approval'), p.approval ? 'Ya' : 'Tidak', 'active')];
      }, 'CFA-002')
    ] },
    { k: 'hr', n: L('SDM & Akses', 'People & Access'), icon: 'idcard', d: L('Karyawan, akun pengguna, peran dan shift kerja.', 'Employees, user accounts, roles and work shifts.'), items: [
      I('emp', L('Karyawan', 'Employees'), O_ACC, function () { return (M.X.EMPLOYEES || []).map(function (e) { return row(e.id, e.n, T(e.dept), e.status === 'active' ? 'active' : 'inactive'); }); }),
      I('user', L('Akun Pengguna', 'User Accounts'), O_ACC, function () { return (M.X.USERS || []).map(function (u) { return row(u.id, u.u, (u.roles || []).map(function (r) { return r.k; }).join(', '), u.status === 'active' ? 'active' : 'inactive'); }); }, 'ADM-001'),
      I('role', L('Peran', 'Roles'), O_ACC, function () { var R = M.X.ROLES || {}; return Object.keys(R).map(function (k) { return row(k, R[k].n || k, '', 'active'); }); }, 'ADM-003'),
      I('shift', L('Shift Kerja', 'Work Shifts'), O_PRD, function () {
        var S = dep('LG').SHIFTS || {}, of = dep('WS').SHIFT_OF || {};
        return Object.keys(S).map(function (k) { var n = Object.keys(of).filter(function (e) { return of[e] === k; }).length; return row(k, k.charAt(0).toUpperCase() + k.slice(1), S[k][0] + '–' + S[k][1] + ' · ' + n + ' kru Produksi', 'active'); });
      })
    ] },
    { k: 'fin', n: L('Keuangan', 'Finance'), icon: 'coins', d: L('Chart of Accounts, cost center, kategori biaya, kategori supplier, mata uang.', 'Chart of Accounts, cost centers, expense categories, supplier categories, currency.'), items: [
      I('coa', L('Chart of Accounts', 'Chart of Accounts'), O_FIN, function (c) { return sysRows(c, 'coa'); }, 'ACC-002'),
      I('cc', L('Cost Center', 'Cost Centers'), O_FIN, function (c) { return sysRows(c, 'costcenter'); }, 'BUD-002'),
      I('expmgmt', L('Kategori Biaya (Management)', 'Expense Categories (Management)'), O_SYS, function (c) { return sysRows(c, 'expense'); }, 'CFG-001', { cat: 'expense' }),
      I('exppos', L('Kategori Biaya (Kasir)', 'Expense Categories (Cashier)'), O_POS, function () { var E = dep('POS').EXP_CATS || {}; return Object.keys(E).map(function (k) { return row(k, E[k], '', 'active'); }); }),
      I('supcat', L('Kategori Supplier', 'Supplier Categories'), O_FIN, function (c) { return sysRows(c, 'supcat'); }, 'PUR-007'),
      I('currency', L('Mata Uang', 'Currency'), O_SYS, function (c) { return sysRows(c, 'currency'); }, 'CFG-001', { cat: 'currency' })
    ] }
  ];

  function can(ctx) { return !!ctx && !!M.X && typeof M.X.can === 'function' && M.X.can(ctx, M.PERM); }
  M.canView = can;
  M.item = function (k) { for (var g = 0; g < M.GROUPS.length; g++) for (var i = 0; i < M.GROUPS[g].items.length; i++) if (M.GROUPS[g].items[i].k === k) return { g: M.GROUPS[g], it: M.GROUPS[g].items[i] }; return null; };
  // Rows of one master, read from its owning engine. null = no permission or unknown; error = source not loaded.
  M.list = function (ctx, k) {
    if (!can(ctx)) return null;
    var f = M.item(k); if (!f) return null;
    var ok = true, rows = tryf(function () { return f.it.rows(ctx); }, null);
    if (!Array.isArray(rows)) { ok = false; rows = []; }
    // Active records first (stable), so retired / legacy history sits at the end of the list.
    rows = rows.filter(function (r) { return r.st === 'active'; }).concat(rows.filter(function (r) { return r.st !== 'active'; }));
    return { k: k, group: f.g.k, n: f.it.n, own: f.it.own, s: f.it.s, q: f.it.q, note: f.it.note, ok: ok, rows: rows,
      active: rows.filter(function (r) { return r.st === 'active'; }).length, total: rows.length };
  };
  M.groups = function (ctx) {
    if (!can(ctx)) return [];
    return M.GROUPS.map(function (g) {
      var items = g.items.map(function (it) { var l = M.list(ctx, it.k); return { k: it.k, n: it.n, own: it.own, s: it.s, q: it.q, ok: l.ok, active: l.active, total: l.total }; });
      return { k: g.k, n: g.n, icon: g.icon, d: g.d, items: items };
    });
  };

  M.SCREENS = [
    { id: 'MDH-001', n: L('Master Data', 'Master Data'), a: 'T09', p: M.PERM, np: 'JF-MDH-001', icon: 'database', dom: 'sys', lvl: 2, nb: [], bf: ['BF-07'], aud: [],
      pur: L('Semua data master dari keempat portal dalam 7 kelompok, dibaca langsung dari modul pemiliknya.', 'All master data of the four portals in 7 groups, read directly from the owning modules.'),
      emp: L('Belum ada data master.', 'No master data yet.'), err: L('Data master belum berhasil dimuat. Coba lagi.', 'Master data could not be loaded. Try again.'), warn: L('Perlu perhatian.', 'Needs attention.'), ok: L('Tersimpan.', 'Saved.') },
    { id: 'MDH-002', n: L('Daftar Master', 'Master List'), a: 'T05', p: M.PERM, np: 'JF-MDH-001', icon: 'database', dom: 'sys', lvl: 3, nb: [], bf: ['BF-07'], aud: [],
      pur: L('Isi satu data master, hanya dibaca. Ubah di modul pemiliknya.', 'Records of one master, read-only. Change them in the owning module.'),
      emp: L('Belum ada data di master ini.', 'No records in this master yet.'), err: L('Data master belum berhasil dimuat. Coba lagi.', 'Master data could not be loaded. Try again.'), warn: L('Perlu perhatian.', 'Needs attention.'), ok: L('Tersimpan.', 'Saved.') }
  ];
  M.NAV = { k: 'g-mdh', l: L('Master Data', 'Master Data'), i: 'database', sub: [{ k: 'mdh', l: L('Semua Master Data', 'All Master Data'), i: 'database', s: 'MDH-001' }] };
  M.ROLES = ['owner', 'sysadmin', 'superadmin'];

  M.install = function (C, X, deps) {
    if (!C || C.__mdh) return; C.__mdh = true;
    M.C = C; M.X = X || null; M.D = deps || {};
    // Menu only: one nav group for the roles that already hold sys11.master.view. No permission is added.
    M.ROLES.forEach(function (r) {
      var cr = C.ROLES[r]; if (!cr || !cr.nav) return;
      if (!cr.nav.some(function (n) { return n.k === M.NAV.k; })) cr.nav.push(JSON.parse(JSON.stringify(M.NAV)));
    });
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_MDH = M.SCREENS;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFMDH = M;
})(typeof window !== 'undefined' ? window : this);
