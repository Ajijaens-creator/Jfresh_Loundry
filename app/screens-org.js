/* JFRESH OS — ORG-001 Organisasi · JF-IMP-ARCH-001 Phase 01 (demo, Beta only). NV-ENT-02.
   One screen in Management with tabs: Head Office, Brand, Outlet, Departemen, Jabatan,
   Penempatan Karyawan, Riwayat. Every rule (permission, validation, "no delete", history)
   lives in the organization engine (assets/js/jfos-org.js); this file only shows and asks.
   Demo data in this browser only. Nothing here changes roles, plants or permissions. */
(function () {
  var A = window.JFAPP, O = window.JFORG, X = window.JFACCESS, H = A && A.P5;
  if (!A || !O || !H) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic;
  var card = H.card, note = H.note, tabs = H.tabs, dlg = H.dlg, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, kv = H.kv;
  A.addParents({ 'ORG-001': [] });
  function cx() { return A.ctx(); }
  function mg() { return O.canManage(cx()); }
  function nm(x) { return t(O.nameOf(x)); }
  function stc(st) { return st === 'active' ? A.chip('ok', L('Aktif', 'Active'), 'checkc') : A.chip('mute', L('Nonaktif', 'Inactive'), 'ban'); }
  function btn(kind, label, icon, act, val) { return A.btn(kind, label, icon, { act: act, val: val, cls: 'btn-sm' }); }
  function reasonF() { return fld(L('Alasan perubahan', 'Reason for the change'), area('reason', '', L('Wajib, tercatat di riwayat', 'Required, kept in the history')), { req: true, wide: true }); }
  function emsg(r) { if (r.ok) return true; var e = r.errors || {}, k = Object.keys(e); return k.length ? T(e[k[0]]) : T(r.msg); }
  function done(msg) { A.rerender(); setTimeout(function () { A.toast(msg); }, 250); return true; }
  function plantName(id) { return id ? t(X.plantName(id)) : '—'; }
  function brandName(id) { var b = O.brand(id); return b ? esc(b.n) : esc(id || '—'); }
  function empName(id) { var e = X.employee(id); return e ? esc(e.n) : esc(id); }
  function demoNote() { return note(t(L('Data contoh di browser ini (Beta), bukan data asli. Daftar outlet, kode outlet dan plant yang melayani belum dikonfirmasi. Halaman ini tidak mengubah peran, plant atau hak akses.', 'Example data in this browser (Beta), not real data. The outlet list, outlet codes and serving plants are not confirmed yet. This page does not change roles, plants or permissions.')), 'monitor', 'info'); }

  var TABS = [['ho', L('Head Office', 'Head Office'), 'building'], ['brand', L('Brand', 'Brands'), 'tag'], ['outlet', L('Outlet', 'Outlets'), 'pin'], ['dept', L('Departemen', 'Departments'), 'layers'],
    ['job', L('Jabatan', 'Positions'), 'idcard'], ['place', L('Penempatan', 'Placements'), 'users'], ['hist', L('Riwayat', 'History'), 'history']];

  /* ---------- Head Office ---------- */
  function tabHo() {
    var ho = O.headOffice(), m = O.mapping(), bs = O.brands(), os = O.outlets();
    var head = kv([[L('Kode', 'Code'), '<b class="mono6">' + esc(ho.id) + '</b>'], [L('Nama', 'Name'), esc(ho.n)],
      [L('Brand dikelola', 'Brands managed'), bs.filter(function (b) { return b.st === 'active'; }).map(function (b) { return esc(b.n); }).join(', ')],
      [L('Outlet aktif', 'Active outlets'), String(os.filter(function (o) { return o.st === 'active'; }).length)]]);
    var plantRows = A.list(m.plants, [
      { h: L('Plant (existing)', 'Plant (existing)'), v: function (p) { return '<b class="mono6">' + esc(p.id) + '</b> ' + t(p.n); } },
      { h: L('Outlet yang dilayani', 'Outlets served'), v: function (p) { return p.outlets.length ? p.outlets.map(function (id) { return esc(t(O.outletLabel(id))); }).join('<br>') : '<small>—</small>'; } }
    ], function (p) { return { t: esc(p.id) + ' · ' + t(p.n), s: p.outlets.map(function (id) { return t(O.outletLabel(id)); }).join(', ') || '—' }; }, null, { dense: true });
    return card(L('Kantor Pusat', 'Head Office'), head + (mg() ? '<div class="org-a">' + btn('ghost', L('Ubah Nama', 'Rename'), 'edit', 'org-ho') + '</div>' : '') +
        note(t(L('Satu Head Office mengelola kedua brand dan semua outlet-nya (EBR-15).', 'One head office manages both brands and all their outlets (EBR-15).')), 'help'), { icon: 'building' }) +
      card(L('Pemetaan data existing', 'Existing data mapping'), kv([
        [L('Karyawan aktif', 'Active employees'), String(m.counts.employees)],
        [L('Sudah punya penempatan', 'With a placement'), String(m.counts.placed)],
        [L('Departemen teks lama cocok dengan master', 'Old department text matched to master'), String(m.counts.deptMatched)]]) +
        '<h3 class="org-h3">' + t(L('Plant → Outlet', 'Plant → Outlet')) + '</h3>' + plantRows, { icon: 'layers' });
  }

  /* ---------- Brand ---------- */
  function tabBrand() {
    var rows = O.brands();
    return card(L('Brand', 'Brands'), (mg() ? '<div class="org-a">' + btn('primary', L('Tambah Brand', 'Add Brand'), 'plus', 'org-brand-new') + '</div>' : '') + A.list(rows, [
      { h: L('Kode', 'Code'), v: function (b) { return '<b class="mono6">' + esc(b.id) + '</b>'; } },
      { h: L('Nama', 'Name'), v: function (b) { return esc(b.n); } },
      { h: L('Outlet aktif', 'Active outlets'), cls: 'r num', v: function (b) { return O.outlets({ brand: b.id, active: true }).length; } },
      { h: L('Status', 'Status'), v: function (b) { return stc(b.st); } },
      { h: '', v: function (b) { return mg() ? btn('ghost', L('Ubah', 'Edit'), 'edit', 'org-brand-edit', b.id) + btn('ghost', b.st === 'active' ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), b.st === 'active' ? 'ban' : 'checkc', 'org-brand-st', b.id) : ''; } }
    ], function (b) { return { t: esc(b.n), r: esc(b.id), s: O.outlets({ brand: b.id, active: true }).length + ' ' + t(L('outlet aktif', 'active outlets')), chip: stc(b.st) }; }, null, { dense: true }), { icon: 'tag', count: rows.length });
  }

  /* ---------- Outlet ---------- */
  function tabOutlet() {
    var f = A.S.q.brand || '', rows = O.outlets({ brand: f || null });
    var filt = tabs([['', L('Semua brand', 'All brands')]].concat(O.brands().map(function (b) { return [b.id, L(b.n, b.n)]; })), f, 'brand', { seg: true, label: L('Brand', 'Brand') });
    return card(L('Outlet', 'Outlets'), filt + (mg() ? '<div class="org-a">' + btn('primary', L('Tambah Outlet', 'Add Outlet'), 'plus', 'org-out-new') + '</div>' : '') + A.list(rows, [
      { h: L('Kode', 'Code'), v: function (o) { return '<b class="mono6">' + esc(o.id) + '</b>'; } },
      { h: L('Brand', 'Brand'), v: function (o) { return brandName(o.brand); } },
      { h: L('Outlet', 'Outlet'), v: function (o) { return 'Outlet ' + esc(o.n); } },
      { h: L('Plant yang melayani', 'Serving plant'), v: function (o) { return plantName(o.plant); } },
      { h: L('Karyawan (utama)', 'Employees (primary)'), cls: 'r num', v: function (o) { return O.placements().filter(function (p) { return p.outlet === o.id; }).length; } },
      { h: L('Status', 'Status'), v: function (o) { return stc(o.st) + (o.demo ? ' ' + A.chip('info', L('Contoh', 'Example'), 'help') : ''); } },
      { h: '', v: function (o) { return mg() ? btn('ghost', L('Ubah', 'Edit'), 'edit', 'org-out-edit', o.id) + btn('ghost', o.st === 'active' ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), o.st === 'active' ? 'ban' : 'checkc', 'org-out-st', o.id) : ''; } }
    ], function (o) { return { t: esc(t(O.outletLabel(o.id))), r: esc(o.id), s: t(L('Plant: ', 'Plant: ')) + plantName(o.plant), chip: stc(o.st) }; }, null, { dense: true, empty: L('Belum ada outlet untuk brand ini.', 'No outlets for this brand yet.') }) +
      note(t(L('Nama outlet cukup nomor (1, 2, 3); brand membuatnya unik, jadi Outlet 1 J Fresh Laundry dan Outlet 1 R Laundry adalah lokasi berbeda. Kode outlet dan brand tidak bisa diubah setelah disimpan.', 'An outlet name is just a number (1, 2, 3); the brand makes it unique, so Outlet 1 of J Fresh Laundry and Outlet 1 of R Laundry are different places. The outlet code and brand cannot change after saving.')), 'help'), { icon: 'pin', count: rows.length });
  }

  /* ---------- Department & Position ---------- */
  function tabDept() {
    var rows = O.depts();
    return card(L('Departemen', 'Departments'), (mg() ? '<div class="org-a">' + btn('primary', L('Tambah Departemen', 'Add Department'), 'plus', 'org-dept-new') + '</div>' : '') + A.list(rows, [
      { h: L('Kode', 'Code'), v: function (d) { return '<b class="mono6">' + esc(d.id) + '</b>'; } },
      { h: L('Nama', 'Name'), v: function (d) { return nm(d); } },
      { h: L('Jabatan', 'Positions'), cls: 'r num', v: function (d) { return O.jobs({ dept: d.id }).length; } },
      { h: L('Karyawan', 'Employees'), cls: 'r num', v: function (d) { return O.placements().filter(function (p) { return p.dept === d.id; }).length; } },
      { h: L('Status', 'Status'), v: function (d) { return stc(d.st); } },
      { h: '', v: function (d) { return mg() ? btn('ghost', L('Ubah', 'Edit'), 'edit', 'org-dept-edit', d.id) + btn('ghost', d.st === 'active' ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), d.st === 'active' ? 'ban' : 'checkc', 'org-dept-st', d.id) : ''; } }
    ], function (d) { return { t: nm(d), r: esc(d.id), chip: stc(d.st) }; }, null, { dense: true }), { icon: 'layers', count: rows.length });
  }
  function tabJob() {
    var rows = O.jobs();
    return card(L('Jabatan', 'Positions'), (mg() ? '<div class="org-a">' + btn('primary', L('Tambah Jabatan', 'Add Position'), 'plus', 'org-job-new') + '</div>' : '') + A.list(rows, [
      { h: L('Kode', 'Code'), v: function (j) { return '<b class="mono6">' + esc(j.id) + '</b>'; } },
      { h: L('Nama', 'Name'), v: function (j) { return nm(j); } },
      { h: L('Departemen', 'Department'), v: function (j) { return nm(O.dept(j.dept)); } },
      { h: L('Karyawan', 'Employees'), cls: 'r num', v: function (j) { return O.placements().filter(function (p) { return p.job === j.id; }).length; } },
      { h: L('Status', 'Status'), v: function (j) { return stc(j.st); } },
      { h: '', v: function (j) { return mg() ? btn('ghost', L('Ubah', 'Edit'), 'edit', 'org-job-edit', j.id) + btn('ghost', j.st === 'active' ? L('Nonaktifkan', 'Deactivate') : L('Aktifkan', 'Activate'), j.st === 'active' ? 'ban' : 'checkc', 'org-job-st', j.id) : ''; } }
    ], function (j) { return { t: nm(j), r: esc(j.id), s: nm(O.dept(j.dept)), chip: stc(j.st) }; }, null, { dense: true }) +
      note(t(L('Jabatan bukan peran/role template. Jabatan menjelaskan posisi kerja; hak akses tetap diatur di peran.', 'A position is not a role template. It describes the job; access stays with roles.')), 'help'), { icon: 'idcard', count: rows.length });
  }

  /* ---------- Placement ---------- */
  function scopeTxt(emp) {
    var s = O.orgScope(emp); if (!s.placed) return '<small>—</small>';
    return s.outlets.map(function (id) { return esc(t(O.outletLabel(id))); }).join('<br>') + (s.dynamic ? '<br><small>' + t(L('Otomatis: semua outlet brand yang ditangani', 'Automatic: every outlet of the managed brands')) + '</small>' : '');
  }
  function tabPlace() {
    var f = A.S.q.pf || '', m = O.mapping().employees.filter(function (e) { return !f || (f === 'none' ? !e.placed : e.type === f); });
    var filt = tabs([['', L('Semua', 'All')], ['ho', L('Head Office', 'Head Office')], ['outlet', L('Outlet', 'Outlet')], ['none', L('Belum ditempatkan', 'Not placed')]], f, 'pf', { seg: true, label: L('Filter', 'Filter') });
    return card(L('Penempatan Karyawan', 'Employee Placements'), filt + A.list(m, [
      { h: L('Karyawan', 'Employee'), v: function (e) { return '<b>' + esc(e.n) + '</b><small class="sub5">' + esc(e.emp) + (e.user ? ' · @' + esc(e.user) : '') + '</small>'; } },
      { h: L('Penempatan utama', 'Primary placement'), v: function (e) { var p = O.placement(e.emp); return !p ? A.chip('warn', L('Belum ditempatkan', 'Not placed'), 'alert') : p.type === 'ho' ? A.chip('info', L('Head Office', 'Head Office'), 'building') : esc(t(O.outletLabel(p.outlet))); } },
      { h: L('Departemen · Jabatan', 'Department · Position'), v: function (e) { var p = O.placement(e.emp); return p ? nm(O.dept(p.dept)) + '<small class="sub5">' + nm(O.job(p.job)) + '</small>' : '<small>' + esc(e.deptText || '—') + ' ' + t(L('(teks lama)', '(old text)')) + '</small>'; } },
      { h: L('Brand / outlet tambahan', 'Brands / extra outlets'), v: function (e) { var p = O.placement(e.emp); if (!p) return '—'; return p.type === 'ho' ? (p.brands || []).map(brandName).join(', ') : ((p.extra || []).map(function (x) { return esc(t(O.outletLabel(x))); }).join(', ') || '—'); } },
      { h: L('Cakupan organisasi', 'Organization scope'), v: function (e) { return scopeTxt(e.emp); } },
      { h: '', v: function (e) { return mg() ? btn('ghost', O.placement(e.emp) ? L('Ubah', 'Edit') : L('Tempatkan', 'Place'), 'edit', 'org-place', e.emp) : ''; } }
    ], function (e) { var p = O.placement(e.emp); return { t: esc(e.n), r: esc(e.emp), s: p ? (p.type === 'ho' ? 'Head Office' : t(O.outletLabel(p.outlet))) + ' · ' + nm(O.job(p.job)) : t(L('Belum ditempatkan', 'Not placed')) }; }, null, { dense: true, empty: L('Tidak ada karyawan untuk filter ini.', 'No employees for this filter.') }) +
      note(t(L('Satu karyawan punya satu penempatan utama. Outlet tambahan tidak mengubah penempatan utama. Cakupan organisasi belum memberi hak akses: izin modul dan tindakan tetap mengikuti peran (tahap berikutnya).', 'One employee has one primary placement. Extra outlets do not change it. Organization scope does not grant access yet: module and action permission still follow roles (next phase).')), 'help'), { icon: 'users', count: m.length });
  }

  /* ---------- History ---------- */
  var EV = { 'HO.EDIT': L('Head Office diubah', 'Head office changed'), 'BRAND.CREATE': L('Brand dibuat', 'Brand created'), 'BRAND.EDIT': L('Brand diubah', 'Brand changed'), 'BRAND.ACTIVATE': L('Brand diaktifkan', 'Brand activated'), 'BRAND.DEACTIVATE': L('Brand dinonaktifkan', 'Brand deactivated'),
    'OUTLET.CREATE': L('Outlet dibuat', 'Outlet created'), 'OUTLET.EDIT': L('Outlet diubah', 'Outlet changed'), 'OUTLET.ACTIVATE': L('Outlet diaktifkan', 'Outlet activated'), 'OUTLET.DEACTIVATE': L('Outlet dinonaktifkan', 'Outlet deactivated'),
    'DEPT.CREATE': L('Departemen dibuat', 'Department created'), 'DEPT.EDIT': L('Departemen diubah', 'Department changed'), 'DEPT.ACTIVATE': L('Departemen diaktifkan', 'Department activated'), 'DEPT.DEACTIVATE': L('Departemen dinonaktifkan', 'Department deactivated'),
    'JOB.CREATE': L('Jabatan dibuat', 'Position created'), 'JOB.EDIT': L('Jabatan diubah', 'Position changed'), 'JOB.ACTIVATE': L('Jabatan diaktifkan', 'Position activated'), 'JOB.DEACTIVATE': L('Jabatan dinonaktifkan', 'Position deactivated'),
    'PLACEMENT.SET': L('Penempatan dibuat', 'Placement set'), 'PLACEMENT.CHANGE': L('Penempatan diubah', 'Placement changed') };
  function short(v) { if (v == null) return '—'; return esc(Object.keys(v).map(function (k) { var x = v[k]; return k + ': ' + (Array.isArray(x) ? (x.length === 2 && typeof x[0] === 'string' && k === 'n' ? x[0] : x.join(', ')) : x == null ? '—' : x); }).join(' · ')); }
  function tabHist() {
    var rows = O.history();
    return card(L('Riwayat Organisasi', 'Organization History'), A.list(rows, [
      { h: L('Waktu', 'Time'), v: function (h) { return '<span class="mono6">' + esc(h.at.slice(0, 16).replace('T', ' ')) + '</span>'; } },
      { h: L('Kejadian', 'Event'), v: function (h) { return '<b>' + t(EV[h.ev] || L(h.ev, h.ev)) + '</b><small class="sub5">' + esc(h.target) + '</small>'; } },
      { h: L('Oleh', 'By'), v: function (h) { return esc(h.actor.n); } },
      { h: L('Sebelum', 'Before'), v: function (h) { return '<small>' + short(h.before) + '</small>'; } },
      { h: L('Sesudah', 'After'), v: function (h) { return '<small>' + short(h.after) + '</small>'; } },
      { h: L('Alasan', 'Reason'), v: function (h) { return esc(h.reason); } }
    ], function (h) { return { t: t(EV[h.ev] || L(h.ev, h.ev)) + ' · ' + esc(h.target), r: esc(h.at.slice(0, 10)), s: esc(h.actor.n) + ' · ' + esc(h.reason) }; }, null, { dense: true, empty: L('Belum ada perubahan organisasi.', 'No organization changes yet.') }) +
      note(t(L('Riwayat tidak bisa dihapus. Data yang dinonaktifkan tetap tersimpan.', 'History cannot be deleted. Deactivated records are kept.')), 'help'), { icon: 'history', count: rows.length });
  }

  V['ORG-001'] = {
    title: function () { return L('Organisasi', 'Organization'); },
    render: function () {
      if (!O.canView(cx())) return A.empty(L('Anda tidak memiliki akses ke Organisasi.', 'You do not have access to Organization.'));
      var tab = A.S.q.tab || 'ho', body = { ho: tabHo, brand: tabBrand, outlet: tabOutlet, dept: tabDept, job: tabJob, place: tabPlace, hist: tabHist }[tab] || tabHo;
      return A.pageHead(L('Organisasi', 'Organization'), t(L('Head Office, brand, outlet, departemen, jabatan dan penempatan karyawan.', 'Head office, brands, outlets, departments, positions and employee placements.'))) +
        demoNote() + tabs(TABS, tab, 'tab', { def: 'ho' }) + '<div class="org">' + body() + '</div>';
    },
    act: {
      'org-ho': function () {
        var ho = O.headOffice();
        dlg({ title: L('Ubah Head Office', 'Edit Head Office'), icon: 'building', body: '<div class="fgrid">' + fld(L('Nama', 'Name'), inp('n', ho.n), { req: true, wide: true }) + reasonF() + '</div>',
          onOk: function (v) { var r = O.saveHeadOffice(cx(), { n: v.n }, v.reason); return r.ok ? done(L('Head Office disimpan.', 'Head office saved.')) : emsg(r); } });
      },
      'org-brand-new': function () { brandDlg(null); }, 'org-brand-edit': function (el) { brandDlg(O.brand(el.getAttribute('data-val'))); },
      'org-brand-st': function (el) { stDlg('brand', O.brand(el.getAttribute('data-val'))); },
      'org-out-new': function () { outletDlg(null); }, 'org-out-edit': function (el) { outletDlg(O.outlet(el.getAttribute('data-val'))); },
      'org-out-st': function (el) { stDlg('outlet', O.outlet(el.getAttribute('data-val'))); },
      'org-dept-new': function () { deptDlg(null); }, 'org-dept-edit': function (el) { deptDlg(O.dept(el.getAttribute('data-val'))); },
      'org-dept-st': function (el) { stDlg('dept', O.dept(el.getAttribute('data-val'))); },
      'org-job-new': function () { jobDlg(null); }, 'org-job-edit': function (el) { jobDlg(O.job(el.getAttribute('data-val'))); },
      'org-job-st': function (el) { stDlg('job', O.job(el.getAttribute('data-val'))); },
      'org-place': function (el) { placeDlg(el.getAttribute('data-val')); }
    }
  };

  /* ---------- Dialogs ---------- */
  function brandDlg(b) {
    dlg({ title: b ? L('Ubah Brand', 'Edit Brand') : L('Tambah Brand', 'Add Brand'), icon: 'tag',
      body: '<div class="fgrid f2">' + fld(L('Kode brand', 'Brand code'), inp('id', b ? b.id : '', { ro: !!b, ph: L('cth. JF', 'e.g. JF') }), { req: true, hint: t(L('2–3 huruf, tidak bisa diubah', '2–3 letters, cannot change')) }) +
        fld(L('Nama brand', 'Brand name'), inp('n', b ? b.n : ''), { req: true }) + reasonF() + '</div>',
      onOk: function (v) { var r = O.saveBrand(cx(), { orig: b ? b.id : null, id: v.id, n: v.n }, v.reason); return r.ok ? done(L('Brand disimpan.', 'Brand saved.')) : emsg(r); } });
  }
  function outletDlg(o) {
    var bOpts = O.brands().filter(function (b) { return b.st === 'active'; }).map(function (b) { return [b.id, L(b.n, b.n)]; });
    var pOpts = [['', L('— Belum ditentukan —', '— Not set —')]].concat(X.PLANTS.map(function (p) { return [p.id, L(p.id + ' · ' + T(p.n), p.id + ' · ' + p.n[1])]; }));
    var b0 = o ? o.brand : (bOpts[0] || [''])[0];
    dlg({ title: o ? L('Ubah Outlet', 'Edit Outlet') : L('Tambah Outlet', 'Add Outlet'), icon: 'pin',
      body: '<div class="fgrid f2">' + (o ? fld(L('Brand', 'Brand'), inp('brandn', O.brand(o.brand).n, { ro: true })) : fld(L('Brand', 'Brand'), sel('brand', bOpts, b0), { req: true })) +
        fld(L('Kode outlet', 'Outlet code'), inp('id', o ? o.id : O.nextOutletCode(b0), { ro: !!o }), { req: true, hint: t(L('Usulan konvensi: JF-001, RL-001', 'Proposed convention: JF-001, RL-001')) }) +
        fld(L('Nama outlet (nomor)', 'Outlet name (number)'), inp('n', o ? o.n : '', { ph: L('cth. 3', 'e.g. 3') }), { req: true }) +
        fld(L('Plant yang melayani', 'Serving plant'), sel('plant', pOpts, o ? o.plant || '' : ''), { hint: t(L('Referensi saja, belum dikonfirmasi', 'Reference only, not confirmed')) }) + reasonF() + '</div>',
      after: function (el) { var s = el.querySelector('[name="brand"]'), c = el.querySelector('[name="id"]'); if (s && c) s.addEventListener('change', function () { c.value = O.nextOutletCode(s.value); }); },
      onOk: function (v) { var r = O.saveOutlet(cx(), { orig: o ? o.id : null, brand: v.brand, id: v.id, n: v.n, plant: v.plant }, v.reason); return r.ok ? done(L('Outlet disimpan.', 'Outlet saved.')) : emsg(r); } });
  }
  function deptDlg(d) {
    dlg({ title: d ? L('Ubah Departemen', 'Edit Department') : L('Tambah Departemen', 'Add Department'), icon: 'layers',
      body: '<div class="fgrid">' + fld(L('Nama departemen', 'Department name'), inp('n', d ? T(d.n) : ''), { req: true, wide: true }) + reasonF() + '</div>',
      onOk: function (v) { var r = O.saveDept(cx(), { orig: d ? d.id : null, n: v.n }, v.reason); return r.ok ? done(L('Departemen disimpan.', 'Department saved.')) : emsg(r); } });
  }
  function jobDlg(j) {
    var dOpts = O.depts().filter(function (d) { return d.st === 'active'; }).map(function (d) { return [d.id, d.n]; });
    dlg({ title: j ? L('Ubah Jabatan', 'Edit Position') : L('Tambah Jabatan', 'Add Position'), icon: 'idcard',
      body: '<div class="fgrid f2">' + fld(L('Nama jabatan', 'Position name'), inp('n', j ? T(j.n) : ''), { req: true }) + fld(L('Departemen', 'Department'), sel('dept', dOpts, j ? j.dept : ''), { req: true }) + reasonF() + '</div>',
      onOk: function (v) { var r = O.saveJob(cx(), { orig: j ? j.id : null, n: v.n, dept: v.dept }, v.reason); return r.ok ? done(L('Jabatan disimpan.', 'Position saved.')) : emsg(r); } });
  }
  var ST = { brand: [O.setBrandActive, function (x) { return x.n; }], outlet: [O.setOutletActive, function (x) { return T(O.outletLabel(x.id)); }], dept: [O.setDeptActive, function (x) { return T(x.n); }], job: [O.setJobActive, function (x) { return T(x.n); }] };
  function stDlg(kind, x) {
    if (!x) return; var on = x.st !== 'active';
    dlg({ title: on ? L('Aktifkan', 'Activate') : L('Nonaktifkan', 'Deactivate'), icon: on ? 'checkc' : 'ban', ok: on ? L('Aktifkan', 'Activate') : L('Nonaktifkan', 'Deactivate'),
      sub: '<b>' + esc(ST[kind][1](x)) + '</b> (' + esc(x.id) + ')' + (on ? '' : '<br>' + t(L('Data lama dan riwayat tetap tersimpan. Tidak ada yang dihapus.', 'Old records and history are kept. Nothing is deleted.'))),
      body: '<div class="fgrid">' + reasonF() + '</div>',
      onOk: function (v) { var r = ST[kind][0](cx(), x.id, on, v.reason); return r.ok ? done(on ? L('Diaktifkan.', 'Activated.') : L('Dinonaktifkan.', 'Deactivated.')) : emsg(r); } });
  }
  function placeDlg(emp) {
    var p = O.placement(emp) || { type: 'outlet', extra: [], brands: [] };
    var dOpts = [['', L('Pilih', 'Choose')]].concat(O.depts().filter(function (d) { return d.st === 'active'; }).map(function (d) { return [d.id, d.n]; }));
    var jAll = O.jobs().filter(function (j) { return j.st === 'active'; });
    var oOpts = [['', L('Pilih', 'Choose')]].concat(O.outlets({ active: true }).map(function (o) { return [o.id, O.outletLabel(o.id)]; }));
    function boxes(title, hint, prefix, list, on) {
      return '<fieldset class="org-cb f5-w"><legend>' + t(title) + '</legend>' + list.map(function (x) { return '<label><input type="checkbox" name="' + prefix + x[0] + '"' + (on.indexOf(x[0]) >= 0 ? ' checked' : '') + '><span>' + esc(T(x[1])) + '</span></label>'; }).join('') + '<small>' + t(hint) + '</small></fieldset>';
    }
    var bList = O.brands().filter(function (b) { return b.st === 'active'; }).map(function (b) { return [b.id, L(b.n, b.n)]; });
    var xList = O.outlets({ active: true }).map(function (o) { return [o.id, O.outletLabel(o.id)]; });
    dlg({ title: L('Penempatan · ', 'Placement · ') .map(function (s) { return s + (X.employee(emp) || {}).n; }), icon: 'users',
      sub: t(L('Satu penempatan utama per karyawan. Perubahan dicatat di riwayat. Peran, plant dan hak akses tidak berubah di sini.', 'One primary placement per employee. Changes are recorded. Roles, plants and permissions do not change here.')),
      body: '<div class="fgrid f2">' + fld(L('Jenis penempatan', 'Placement type'), sel('type', [['outlet', L('Outlet', 'Outlet')], ['ho', L('Head Office', 'Head Office')]], p.type), { req: true }) +
        fld(L('Departemen', 'Department'), sel('dept', dOpts, p.dept || ''), { req: true }) +
        fld(L('Jabatan', 'Position'), sel('job', [['', L('Pilih', 'Choose')]].concat(jAll.map(function (j) { return [j.id, j.n]; })), p.job || ''), { req: true }) +
        '<div class="org-ho org-sub f5-w">' + boxes(L('Brand yang ditangani (Head Office) *', 'Managed brands (Head Office) *'), L('Semua outlet brand ini otomatis masuk cakupan, termasuk outlet baru.', 'Every outlet of these brands is in scope automatically, new ones included.'), 'b_', bList, p.brands || []) + '</div>' +
        '<div class="org-out org-sub f5-w">' + fld(L('Outlet utama', 'Primary outlet'), sel('outlet', oOpts, p.outlet || ''), { req: true }) +
        boxes(L('Outlet tambahan yang diizinkan', 'Additional authorized outlets'), L('Tidak mengubah penempatan utama.', 'Does not change the primary placement.'), 'x_', xList, p.extra || []) + '</div>' +
        reasonF() + '</div>',
      after: function (el) {
        var ty = el.querySelector('[name="type"]'), dp = el.querySelector('[name="dept"]'), jb = el.querySelector('[name="job"]');
        function sync() { el.querySelector('.org-ho').hidden = ty.value !== 'ho'; el.querySelector('.org-out').hidden = ty.value !== 'outlet'; }
        function jobs() { var cur = jb.value; jb.innerHTML = '<option value="">' + esc(t(L('Pilih', 'Choose'))) + '</option>' + jAll.filter(function (j) { return !dp.value || j.dept === dp.value; }).map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === cur ? ' selected' : '') + '>' + esc(t(j.n)) + '</option>'; }).join(''); }
        ty.addEventListener('change', sync); dp.addEventListener('change', jobs); sync(); jobs();
      },
      onOk: function (v) {
        var brands = Object.keys(v).filter(function (k) { return /^b_/.test(k) && v[k]; }).map(function (k) { return k.slice(2); });
        var extra = Object.keys(v).filter(function (k) { return /^x_/.test(k) && v[k]; }).map(function (k) { return k.slice(2); });
        var r = O.setPlacement(cx(), emp, { type: v.type, dept: v.dept, job: v.job, brands: brands, outlet: v.outlet, extra: extra }, v.reason);
        return r.ok ? done(L('Penempatan disimpan.', 'Placement saved.')) : emsg(r);
      } });
  }
})();
