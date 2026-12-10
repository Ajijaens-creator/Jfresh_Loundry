/* ==========================================================================
   JFRESH OS — Organization Master engine · JF-IMP-ARCH-001 Phase 01 (demo, Beta only).
   Master NP Enterprise v1.0 (JF-NP-ARCH-001): Section 05, 08, 09, 18;
   EBR-15, 16, 17, 18, 19, 29, 38.

   One Head Office, Brands (J Fresh Laundry, R Laundry), Outlets with a stable
   code and a brand reference, Department and Job Position masters, one
   Primary Work Placement per employee, Managed Brands for Head Office
   employees and Additional Authorized Outlets for outlet employees, plus the
   organization history.

   ADDITIVE and DEMO ONLY:
   - Data lives in this browser (localStorage jfos-org-v1). Nothing is sent to
     a server; the shared Supabase project is not touched.
   - Plants (PL-01, PL-02), roles, permissions, users and every existing
     engine are untouched. An outlet may point to the plant that serves it,
     as a reference only.
   - Organization scope is computed here but does NOT grant any access yet:
     module permission, action permission and explicit restrictions stay in
     the access engine (Phase 03 of the NP).
   - Outlet list, outlet codes and plant links are demo examples, not
     confirmed master data (Section 05, Section 31).
   - Records are never deleted. A record in use cannot be deactivated.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en === undefined ? id : en]; }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function by(arr, k, v) { for (var i = 0; i < (arr || []).length; i++) if (arr[i][k] === v) return arr[i]; return null; }
  function T(x) { return Array.isArray(x) ? x[0] : (x == null ? '' : String(x)); }
  function uniq(a) { return (a || []).filter(function (x, i, arr) { return x && arr.indexOf(x) === i; }); }

  var M = { version: 'JF-NP-ARCH-001 Phase 01', KEY: 'jfos-org-v1', C: null, X: null };

  M.PERMS = {
    'org.view': L('Organisasi: lihat Head Office, brand, outlet, departemen, jabatan, penempatan', 'Organization: view head office, brands, outlets, departments, positions, placements'),
    'org.manage': L('Organisasi: kelola master organisasi dan penempatan karyawan', 'Organization: manage the organization master and employee placements')
  };
  // EBR-29: Owner and System Admin manage the Organization Master. Super Admin keeps the same system authority.
  M.ROLE_PERMS = { owner: ['org.view', 'org.manage'], sysadmin: ['org.view', 'org.manage'], superadmin: ['org.view', 'org.manage'] };

  M.MSG = {
    noperm: L('Anda tidak memiliki izin untuk tindakan ini.', 'You do not have permission for this action.'),
    reason: L('Alasan perubahan wajib diisi.', 'A reason for the change is required.'),
    notfound: L('Data tidak ditemukan.', 'Record not found.'),
    invalid: L('Periksa kembali isian yang ditandai.', 'Check the marked fields.'),
    nochange: L('Tidak ada perubahan.', 'Nothing changed.'),
    brandInUse: L('Brand masih punya outlet aktif. Nonaktifkan atau pindahkan outletnya dulu.', 'The brand still has active outlets. Deactivate them first.'),
    outletInUse: L('Outlet ini masih menjadi penempatan utama karyawan. Pindahkan penempatannya dulu.', 'This outlet is still the primary placement of employees. Move them first.'),
    deptInUse: L('Departemen ini masih dipakai oleh penempatan atau jabatan aktif.', 'This department is still used by placements or active positions.'),
    jobInUse: L('Jabatan ini masih dipakai oleh penempatan karyawan.', 'This position is still used by employee placements.'),
    oneHo: L('Hanya ada satu Head Office (EBR-15).', 'There is only one Head Office (EBR-15).')
  };

  /* ---------- Seed (demo examples) ---------- */
  var SEED_AT = '2026-12-09T08:00:00+08:00';
  function seed() {
    return {
      v: 1,
      ho: { id: 'HO-01', n: 'Kantor Pusat', st: 'active', demo: true },
      brands: [
        { id: 'JF', n: 'J Fresh Laundry', st: 'active', at: SEED_AT },
        { id: 'RL', n: 'R Laundry', st: 'active', at: SEED_AT }
      ],
      // Outlet name = number only ("1", "2"); the brand makes it unique (Section 05). Plant = serving plant, reference only.
      outlets: [
        { id: 'JF-001', brand: 'JF', n: '1', plant: 'PL-01', st: 'active', demo: true, at: SEED_AT },
        { id: 'JF-002', brand: 'JF', n: '2', plant: 'PL-02', st: 'active', demo: true, at: SEED_AT },
        { id: 'RL-001', brand: 'RL', n: '1', plant: 'PL-01', st: 'active', demo: true, at: SEED_AT }
      ],
      depts: [
        { id: 'DEP-BOD', n: L('Direksi', 'Board'), st: 'active' },
        { id: 'DEP-OPS', n: L('Operasional', 'Operations'), st: 'active' },
        { id: 'DEP-PRD', n: L('Produksi', 'Production'), st: 'active' },
        { id: 'DEP-LOG', n: L('Logistik', 'Logistics'), st: 'active' },
        { id: 'DEP-OUT', n: L('Layanan Outlet', 'Outlet Service'), st: 'active' },
        { id: 'DEP-FIN', n: L('Finance', 'Finance'), st: 'active' },
        { id: 'DEP-SAL', n: L('Sales', 'Sales'), st: 'active' },
        { id: 'DEP-HR', n: L('HR', 'HR'), st: 'active' },
        { id: 'DEP-IT', n: L('IT & Sistem', 'IT & Systems'), st: 'active' }
      ],
      jobs: [
        { id: 'JOB-001', n: L('Owner / CEO', 'Owner / CEO'), dept: 'DEP-BOD', st: 'active' },
        { id: 'JOB-002', n: L('Operations Manager', 'Operations Manager'), dept: 'DEP-OPS', st: 'active' },
        { id: 'JOB-003', n: L('Supervisor Operasional', 'Operations Supervisor'), dept: 'DEP-OPS', st: 'active' },
        { id: 'JOB-004', n: L('Receiving Operator', 'Receiving Operator'), dept: 'DEP-OPS', st: 'active' },
        { id: 'JOB-005', n: L('Staf Produksi', 'Production Staff'), dept: 'DEP-PRD', st: 'active' },
        { id: 'JOB-006', n: L('Driver', 'Driver'), dept: 'DEP-LOG', st: 'active' },
        { id: 'JOB-007', n: L('Kasir', 'Cashier'), dept: 'DEP-OUT', st: 'active' },
        { id: 'JOB-008', n: L('Staf Finance', 'Finance Staff'), dept: 'DEP-FIN', st: 'active' },
        { id: 'JOB-009', n: L('Sales / Account', 'Sales / Account'), dept: 'DEP-SAL', st: 'active' },
        { id: 'JOB-010', n: L('Staf HR', 'HR Staff'), dept: 'DEP-HR', st: 'active' },
        { id: 'JOB-011', n: L('System Admin', 'System Admin'), dept: 'DEP-IT', st: 'active' }
      ],
      // One primary placement per employee (EBR-16/17). ho: brands = managed brands. outlet: extra = additional authorized outlets.
      placements: [
        { emp: 'EMP-050', type: 'ho', dept: 'DEP-BOD', job: 'JOB-001', brands: ['JF', 'RL'], from: '2026-12-09' },
        { emp: 'EMP-030', type: 'ho', dept: 'DEP-FIN', job: 'JOB-008', brands: ['JF', 'RL'], from: '2026-12-09' },
        { emp: 'EMP-040', type: 'ho', dept: 'DEP-SAL', job: 'JOB-009', brands: ['JF'], from: '2026-12-09' },
        { emp: 'EMP-021', type: 'outlet', outlet: 'JF-001', dept: 'DEP-OPS', job: 'JOB-003', extra: ['JF-002'], from: '2026-12-09' },
        { emp: 'EMP-001', type: 'outlet', outlet: 'JF-001', dept: 'DEP-OPS', job: 'JOB-004', extra: [], from: '2026-12-09' },
        { emp: 'EMP-002', type: 'outlet', outlet: 'JF-001', dept: 'DEP-LOG', job: 'JOB-006', extra: [], from: '2026-12-09' },
        { emp: 'EMP-150', type: 'outlet', outlet: 'JF-001', dept: 'DEP-PRD', job: 'JOB-005', extra: [], from: '2026-12-09' }
      ],
      hist: [],
      seq: 0
    };
  }

  /* ---------- Storage ---------- */
  var mem = {}, st = null, ls = null, clock = function () { return Date.now(); };
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfo', '1'); ls.removeItem('__jfo'); } } catch (e) { ls = null; }
  function S() {
    if (st) { fillDemo(st); return st; }
    var raw = null;
    try { raw = ls ? ls.getItem(M.KEY) : mem[M.KEY]; } catch (e) { raw = null; }
    try { st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
    if (!st || st.v !== 1) st = seed();
    fillDemo(st);
    return st;
  }
  /* Demo placements (Aji, 2026-12-10, decision card "Ya, outlet contoh J Fresh 1"): every active demo
     staff account that has no placement is placed at J Fresh Laundry — 1 (JF-001) as EXAMPLE data,
     marked demo: true, so its Brand and Outlet switchers work. Never overwrites an existing placement;
     admins change it in ORG-001. Roles, permissions, plants and the user accounts are not touched. */
  M.DEMO_OUTLET = 'JF-001';
  var DEMO_JOB = { kasir: ['DEP-OUT', 'JOB-007'], production: ['DEP-PRD', 'JOB-005'], prod1: ['DEP-PRD', 'JOB-005'], prod2: ['DEP-PRD', 'JOB-005'], prod3: ['DEP-PRD', 'JOB-005'],
    operator: ['DEP-OPS', 'JOB-004'], qc: ['DEP-PRD', 'JOB-005'], driver: ['DEP-LOG', 'JOB-006'], finance: ['DEP-FIN', 'JOB-008'], hr: ['DEP-HR', 'JOB-010'], hg: ['DEP-HR', 'JOB-010'],
    sysadmin: ['DEP-IT', 'JOB-011'], superadmin: ['DEP-IT', 'JOB-011'], opsmgr: ['DEP-OPS', 'JOB-002'], supervisor: ['DEP-OPS', 'JOB-003'], sales: ['DEP-SAL', 'JOB-009'] };
  var filledN = -1, filledSt = null;
  function fillDemo(s) {
    var X = M.X; if (!X || !X.USERS || (X.isCloud && X.isCloud())) return;
    if (filledSt === s && filledN === X.USERS.length) return;
    filledSt = s; filledN = X.USERS.length;
    if (!by(s.outlets, 'id', M.DEMO_OUTLET)) return;
    X.USERS.forEach(function (u) {
      if (u.client || !u.emp || u.status !== 'active' || !(u.roles || []).length) return;
      var e = X.employee ? X.employee(u.emp) : null; if (!e || (e.status && e.status !== 'active')) return;
      if (by(s.placements, 'emp', u.emp)) return;
      var r = ((u.roles || []).filter(function (x) { return x.def; })[0] || u.roles[0]).k, dj = DEMO_JOB[r] || ['DEP-OPS', null];
      s.placements.push({ emp: u.emp, type: 'outlet', outlet: M.DEMO_OUTLET, dept: dj[0], job: dj[1], extra: [], from: '2026-12-10', demo: true });
    });
  }
  function save() { try { var s = JSON.stringify(S()); if (ls) ls.setItem(M.KEY, s); else mem[M.KEY] = s; } catch (e) {} }
  M.state = function () { return clone(S()); };
  M._reset = function () { st = seed(); save(); };
  M._setClock = function (fn) { clock = fn || function () { return Date.now(); }; };
  function nowIso() { return new Date(clock()).toISOString(); }

  /* ---------- Helpers ---------- */
  function can(ctx, p) { return !!(ctx && ctx.ok !== false && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  M.canView = function (ctx) { return can(ctx, 'org.view'); };
  M.canManage = function (ctx) { return can(ctx, 'org.manage'); };
  function deny() { return { ok: false, code: 'noperm', msg: M.MSG.noperm }; }
  function bad(code, msg, errors) { return { ok: false, code: code, msg: msg || M.MSG.invalid, errors: errors || {} }; }
  function actor(ctx) { return { id: ctx && (ctx.employee ? ctx.employee.id : ctx.uid) || 'system', n: ctx && (ctx.fullName || ctx.name) || 'Sistem' }; }
  function needReason(reason) { return String(reason || '').trim().length < 3 ? bad('reason', M.MSG.reason, { reason: M.MSG.reason }) : null; }
  // Section 30: actor, timestamp, target record, previous value, new value, reason.
  function hist(ctx, ev, kind, target, before, after, reason) {
    var s = S(); s.seq += 1;
    s.hist.unshift({ id: 'ORGH-' + String(s.seq).padStart(4, '0'), at: nowIso(), ev: ev, kind: kind, target: target, actor: actor(ctx), before: clone(before), after: clone(after), reason: String(reason || '').trim() });
  }
  function nm(x) { return x ? (Array.isArray(x.n) ? x.n : L(String(x.n), String(x.n))) : L('—', '—'); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function plants() { return (M.X && M.X.PLANTS) || []; }
  function employee(id) { return M.X && M.X.employee ? M.X.employee(id) : null; }

  /* ---------- Reads (org.view) ---------- */
  M.headOffice = function () { return clone(S().ho); };
  M.brand = function (id) { return clone(by(S().brands, 'id', id)); };
  M.brands = function () { return clone(S().brands); };
  M.outlet = function (id) { return clone(by(S().outlets, 'id', id)); };
  M.outlets = function (f) {
    f = f || {};
    return clone(S().outlets.filter(function (o) { return (!f.brand || o.brand === f.brand) && (!f.active || o.st === 'active'); }));
  };
  M.dept = function (id) { return clone(by(S().depts, 'id', id)); };
  M.depts = function () { return clone(S().depts); };
  M.job = function (id) { return clone(by(S().jobs, 'id', id)); };
  M.jobs = function (f) { f = f || {}; return clone(S().jobs.filter(function (j) { return !f.dept || j.dept === f.dept; })); };
  M.placement = function (emp) { return clone(by(S().placements, 'emp', emp)); };
  M.placements = function () { return clone(S().placements); };
  M.history = function (f) {
    f = f || {};
    return clone(S().hist.filter(function (h) { return (!f.kind || h.kind === f.kind) && (!f.target || h.target === f.target); }));
  };
  // "J Fresh Laundry · Outlet 1" — the brand always travels with the outlet name (Section 05, EAC-T19).
  M.outletLabel = function (id) {
    var o = by(S().outlets, 'id', id); if (!o) return L(id || '—', id || '—');
    var b = by(S().brands, 'id', o.brand), bn = b ? T(nm(b)) : o.brand;
    return L(bn + ' · Outlet ' + o.n, bn + ' · Outlet ' + o.n);
  };
  M.nameOf = nm;

  /* ---------- Organization scope (EBR-17, 18, 19, 38) ----------
     Head Office employee: every ACTIVE outlet of every ACTIVE managed brand, computed
     on each call, so a new outlet of that brand is included automatically and no
     outlet of another brand is. Outlet employee: primary outlet + additional authorized
     outlets (an explicit list: never widened when a new outlet is added).
     This is organization scope only. It grants no module or action permission. */
  M.orgScope = function (emp) {
    var s = S(), p = by(s.placements, 'emp', emp);
    if (!p) return { placed: false, type: null, brands: [], outlets: [], primary: null, extra: [] };
    function activeOutlet(id) { var o = by(s.outlets, 'id', id); return o && o.st === 'active' && (by(s.brands, 'id', o.brand) || {}).st === 'active'; }
    if (p.type === 'ho') {
      var brands = (p.brands || []).filter(function (b) { return (by(s.brands, 'id', b) || {}).st === 'active'; });
      var outs = s.outlets.filter(function (o) { return o.st === 'active' && brands.indexOf(o.brand) >= 0; }).map(function (o) { return o.id; });
      return { placed: true, type: 'ho', brands: brands, outlets: outs, primary: s.ho.id, extra: [], dynamic: true };
    }
    var list = [p.outlet].concat(p.extra || []).filter(activeOutlet);
    var bs = uniq(list.map(function (id) { return by(s.outlets, 'id', id).brand; }));
    return { placed: true, type: 'outlet', brands: bs, outlets: uniq(list), primary: p.outlet, extra: (p.extra || []).filter(activeOutlet), dynamic: false };
  };

  /* ---------- Organization context in the Global Header (JF-FIX-ARCH-005) ----------
     The context a signed-in employee works in: Head Office, one managed brand, or one
     outlet. Options come only from orgScope() of the PRIMARY placement, so a context
     never widens scope and never grants a module or action permission. The choice is
     kept per login session (a new login starts again at the primary placement) and is
     stored apart from the master records: placements, plants, attendance sessions and
     records are not touched. Client-side check only: the shared Supabase project is
     not used from Beta, so server-side enforcement is not part of this demo. */
  M.HO_LABEL = L('Head Office', 'Head Office');
  // Outlet display: "Brand Name — Outlet Number" (NP §04), e.g. "J Fresh Laundry — 1".
  M.contextLabel = function (sel) {
    var s = S();
    if (!sel || !sel.type) return L('Penempatan belum diatur', 'Placement not set');
    if (sel.type === 'ho') return M.HO_LABEL;
    if (sel.type === 'brand') { var b = by(s.brands, 'id', sel.id); return b ? nm(b) : L(sel.id, sel.id); }
    var o = by(s.outlets, 'id', sel.id); if (!o) return L(sel.id || '—', sel.id || '—');
    var br = by(s.brands, 'id', o.brand), t = (br ? T(nm(br)) : o.brand) + ' — ' + o.n;
    return L(t, t);
  };
  function sameSel(a, b) { return !!(a && b && a.type === b.type && (a.type === 'ho' || a.id === b.id)); }
  // Authorized options for one employee: { placed, primary, ho, brands[], outlets[], count }.
  M.contextOptions = function (emp) {
    var sc = M.orgScope(emp), s = S(), out = { placed: sc.placed, type: sc.type, primary: null, ho: null, brands: [], outlets: [], count: 0 };
    if (!sc.placed) return out;
    if (sc.type === 'ho') {
      out.ho = { type: 'ho', id: s.ho.id, label: M.HO_LABEL };
      out.primary = { type: 'ho', id: s.ho.id };
      // Brand Selection: Head Office employees work across the brands they manage (EBR-18).
      out.brands = sc.brands.map(function (id) { return { type: 'brand', id: id, label: M.contextLabel({ type: 'brand', id: id }) }; });
    } else out.primary = { type: 'outlet', id: sc.primary };
    out.outlets = sc.outlets.map(function (id) { var o = by(s.outlets, 'id', id); return { type: 'outlet', id: id, brand: o.brand, label: M.contextLabel({ type: 'outlet', id: id }) }; });
    out.count = (out.ho ? 1 : 0) + out.brands.length + out.outlets.length;
    if (sc.type === 'outlet' && out.primary && !out.outlets.some(function (x) { return x.id === out.primary.id; })) out.primary = out.outlets[0] ? { type: 'outlet', id: out.outlets[0].id } : null;
    return out;
  };
  M.contextAllowed = function (emp, sel) {
    var o = M.contextOptions(emp);
    return [o.ho].concat(o.brands, o.outlets).some(function (x) { return x && sameSel(x, sel); });
  };
  function sid() { var ses = M.X && M.X.session ? M.X.session() : null; return ses ? ses.id : null; }
  function empOf(ctx) { return ctx && ctx.employee ? ctx.employee.id : null; }
  // Active context for this session; falls back to the primary placement when the stored
  // choice is missing or no longer authorized (e.g. the outlet was deactivated).
  M.activeContext = function (ctx) {
    var emp = empOf(ctx);
    if (!ctx || ctx.client || !emp) return null;
    var opts = M.contextOptions(emp), s = S(), key = sid(), held = key && s.ctxSel ? s.ctxSel[key] : null;
    var sel = held && held.emp === emp && M.contextAllowed(emp, held) ? { type: held.type, id: held.id } : opts.primary;
    var o = sel && sel.type === 'outlet' ? by(s.outlets, 'id', sel.id) : null;
    return { placed: opts.placed, type: sel ? sel.type : null, id: sel ? sel.id : null, brand: sel ? (sel.type === 'brand' ? sel.id : o ? o.brand : null) : null,
      outlet: o ? o.id : null, label: M.contextLabel(sel), primary: !!(sel && sameSel(sel, opts.primary)), options: opts };
  };
  // Switch context without logout (ORG-AC-06/07). Never changes the placement, plant, permissions or sessions.
  M.setContext = function (ctx, sel) {
    var emp = empOf(ctx), X = M.X, key = sid();
    if (!ctx || ctx.client || !emp || !key) return deny();
    if (!sel || !M.contextAllowed(emp, sel)) {
      if (X && X.audit) X.audit('ORG.CONTEXT_DENIED', { uid: ctx.uid, to: sel ? sel.type + ':' + (sel.id || '') : '—', reason: 'outside organization scope' });
      return { ok: false, code: 'scope', msg: L('Lokasi ini di luar cakupan organisasi Anda.', 'This location is outside your organization scope.') };
    }
    var from = M.activeContext(ctx);
    if (from && sameSel(from, sel)) return { ok: true, same: true, context: from };
    var s = S(); s.ctxSel = s.ctxSel || {};
    s.ctxSel[key] = { emp: emp, type: sel.type, id: sel.type === 'ho' ? s.ho.id : sel.id, at: nowIso() };
    var keys = Object.keys(s.ctxSel); if (keys.length > 50) delete s.ctxSel[keys[0]];
    save();
    var to = M.activeContext(ctx);
    if (X && X.audit) X.audit('ORG.CONTEXT_SWITCH', { uid: ctx.uid, from: from ? T(from.label) : '—', to: T(to.label) });
    return { ok: true, context: to };
  };

  /* Customer accounts (Aji 2026-12-10: every portal shows Brand and Outlet). A customer has no
     placement; the outlet shown is the first active outlet whose serving plant is the customer's plant
     (outlet -> plant is an example reference in this master). Display only, never switchable. */
  M.clientContext = function (plant) {
    var s = S(), o = s.outlets.filter(function (x) { return x.st === 'active' && x.plant === plant && (by(s.brands, 'id', x.brand) || {}).st === 'active'; })[0];
    if (!o) return null;
    return { brand: o.brand, outlet: o.id, brandLabel: M.contextLabel({ type: 'brand', id: o.brand }), outletLabel: L('Outlet ' + o.n, 'Outlet ' + o.n) };
  };
  /* ---------- Separate Brand and Outlet switchers (JF-FIX-ARCH-005 v1.1 §03–§04) ----------
     Brand Switcher: Head Office (own context, never a brand) + the authorized brands.
     Outlet Switcher: only the authorized outlets of the ACTIVE brand; not used in the
     Head Office context. Both go through setContext(), so scope checks and audit apply. */
  M.brandChoices = function (emp) {
    var o = M.contextOptions(emp), out = [];
    if (o.ho) out.push({ key: 'HO', type: 'ho', id: o.ho.id, label: M.HO_LABEL });
    var ids = o.type === 'ho' ? o.brands.map(function (b) { return b.id; }) : uniq(o.outlets.map(function (x) { return x.brand; }));
    ids.forEach(function (id) { out.push({ key: id, type: 'brand', id: id, label: M.contextLabel({ type: 'brand', id: id }) }); });
    return out;
  };
  // Outlets of the active brand within scope. HO employees also get "Semua Outlet" (brand-level context).
  M.outletChoices = function (ctx) {
    var a = M.activeContext(ctx); if (!a || !a.type || a.type === 'ho') return [];
    var o = a.options, s = S(), out = [];
    if (o.type === 'ho') out.push({ key: '*', type: 'brand', id: a.brand, label: L('Semua Outlet', 'All Outlets') });
    o.outlets.filter(function (x) { return x.brand === a.brand; }).forEach(function (x) {
      var r = by(s.outlets, 'id', x.id); out.push({ key: x.id, type: 'outlet', id: x.id, label: L('Outlet ' + r.n, 'Outlet ' + r.n) });
    });
    return out;
  };
  M.brandLabel = function (a) { return !a || !a.type ? M.contextLabel(null) : a.type === 'ho' ? M.HO_LABEL : M.contextLabel({ type: 'brand', id: a.brand }); };
  M.outletLabel2 = function (a) {
    if (!a || a.type !== 'outlet') return L('Semua Outlet', 'All Outlets');
    var o = by(S().outlets, 'id', a.outlet); return o ? L('Outlet ' + o.n, 'Outlet ' + o.n) : L('—', '—');
  };
  // Brand change: the outlet list is rebuilt and an outlet of the previous brand is never kept.
  M.selectBrand = function (ctx, key) {
    var emp = empOf(ctx); if (!ctx || !emp) return deny();
    var ch = by(M.brandChoices(emp), 'key', key);
    if (!ch) return M.setContext(ctx, key === 'HO' ? { type: 'ho' } : { type: 'brand', id: key });   // refused + audited there
    if (ch.type === 'ho') return M.setContext(ctx, { type: 'ho', id: ch.id });
    var o = M.contextOptions(emp);
    if (o.type === 'ho') return M.setContext(ctx, { type: 'brand', id: ch.id });
    // Outlet employee: a brand is reached through one of its authorized outlets (primary first).
    var mine = o.outlets.filter(function (x) { return x.brand === ch.id; });
    var pick = mine.filter(function (x) { return o.primary && x.id === o.primary.id; })[0] || mine[0];
    return M.setContext(ctx, { type: 'outlet', id: pick.id });
  };
  M.selectOutlet = function (ctx, key) {
    var a = M.activeContext(ctx); if (!a) return deny();
    var ch = by(M.outletChoices(ctx), 'key', key);
    if (!ch) {
      if (!M.contextAllowed(empOf(ctx), { type: 'outlet', id: key })) return M.setContext(ctx, { type: 'outlet', id: key });   // outside scope: refused + audited
      return { ok: false, code: 'brand', msg: L('Outlet ini bukan bagian dari brand aktif. Ganti brand dulu.', 'This outlet is not part of the active brand. Switch brand first.') };
    }
    return M.setContext(ctx, { type: ch.type, id: ch.id });
  };

  /* ---------- Head Office (one only) ---------- */
  M.saveHeadOffice = function (ctx, f, reason) {
    if (!M.canManage(ctx)) return deny();
    var r0 = needReason(reason); if (r0) return r0;
    var n = txt(f && f.n); if (!n) return bad('invalid', null, { n: L('Nama Head Office wajib diisi.', 'Head office name is required.') });
    var ho = S().ho; if (ho.n === n) return bad('nochange', M.MSG.nochange);
    var before = clone(ho); ho.n = n;
    hist(ctx, 'HO.EDIT', 'ho', ho.id, { n: before.n }, { n: n }, reason); save();
    return { ok: true, ho: clone(ho) };
  };
  M.addHeadOffice = function () { return bad('one_ho', M.MSG.oneHo); };

  /* ---------- Brand ---------- */
  M.saveBrand = function (ctx, f, reason) {
    if (!M.canManage(ctx)) return deny();
    f = f || {}; var r0 = needReason(reason); if (r0) return r0;
    var s = S(), isNew = !f.orig, id = txt(isNew ? f.id : f.orig).toUpperCase(), n = txt(f.n), e = {};
    if (isNew && !/^[A-Z]{2,3}$/.test(id)) e.id = L('Kode brand 2–3 huruf, contoh JF atau RL.', 'Brand code is 2–3 letters, e.g. JF or RL.');
    if (isNew && by(s.brands, 'id', id)) e.id = L('Kode brand sudah dipakai.', 'Brand code already used.');
    if (!n) e.n = L('Nama brand wajib diisi.', 'Brand name is required.');
    if (n && s.brands.some(function (b) { return b.id !== id && T(nm(b)).toLowerCase() === n.toLowerCase(); })) e.n = L('Nama brand sudah dipakai.', 'Brand name already used.');
    if (Object.keys(e).length) return bad('invalid', null, e);
    if (isNew) {
      var b = { id: id, n: n, st: 'active', at: nowIso() }; s.brands.push(b);
      hist(ctx, 'BRAND.CREATE', 'brand', id, null, { n: n }, reason); save(); return { ok: true, brand: clone(b) };
    }
    var cur = by(s.brands, 'id', id); if (!cur) return bad('notfound', M.MSG.notfound);
    if (cur.n === n) return bad('nochange', M.MSG.nochange);
    var before = cur.n; cur.n = n;
    hist(ctx, 'BRAND.EDIT', 'brand', id, { n: before }, { n: n }, reason); save();
    return { ok: true, brand: clone(cur) };
  };
  M.setBrandActive = function (ctx, id, on, reason) {
    if (!M.canManage(ctx)) return deny();
    var r0 = needReason(reason); if (r0) return r0;
    var s = S(), b = by(s.brands, 'id', id); if (!b) return bad('notfound', M.MSG.notfound);
    var to = on ? 'active' : 'inactive'; if (b.st === to) return bad('nochange', M.MSG.nochange);
    if (!on && s.outlets.some(function (o) { return o.brand === id && o.st === 'active'; })) return bad('in_use', M.MSG.brandInUse);
    var from = b.st; b.st = to;
    hist(ctx, on ? 'BRAND.ACTIVATE' : 'BRAND.DEACTIVATE', 'brand', id, { st: from }, { st: to }, reason); save();
    return { ok: true, brand: clone(b) };
  };

  /* ---------- Outlet ---------- */
  // Proposed convention (Section 05): <brand code>-<3 digits>, e.g. JF-001, RL-001. Code and brand never change after saving.
  M.nextOutletCode = function (brand) {
    var n = 0; S().outlets.forEach(function (o) { var m = new RegExp('^' + brand + '-(\\d+)$').exec(o.id); if (m) n = Math.max(n, +m[1]); });
    return brand + '-' + String(n + 1).padStart(3, '0');
  };
  M.saveOutlet = function (ctx, f, reason) {
    if (!M.canManage(ctx)) return deny();
    f = f || {}; var r0 = needReason(reason); if (r0) return r0;
    var s = S(), isNew = !f.orig, cur = isNew ? null : by(s.outlets, 'id', f.orig);
    if (!isNew && !cur) return bad('notfound', M.MSG.notfound);
    var brand = isNew ? txt(f.brand) : cur.brand, id = isNew ? txt(f.id).toUpperCase() : cur.id, n = txt(f.n), plant = txt(f.plant), e = {};
    var b = by(s.brands, 'id', brand);
    if (!b) e.brand = L('Pilih brand.', 'Choose a brand.');
    else if (isNew && b.st !== 'active') e.brand = L('Brand tidak aktif.', 'The brand is not active.');
    if (isNew && b && !new RegExp('^' + brand + '-\\d{3}$').test(id)) e.id = L('Kode outlet harus seperti ' + brand + '-001.', 'Outlet code must look like ' + brand + '-001.');
    if (isNew && by(s.outlets, 'id', id)) e.id = L('Kode outlet sudah dipakai.', 'Outlet code already used.');
    if (!n) e.n = L('Nama outlet wajib diisi, contoh 1, 2, 3.', 'Outlet name is required, e.g. 1, 2, 3.');
    if (n && b && s.outlets.some(function (o) { return o.brand === brand && o.id !== id && o.n.toLowerCase() === n.toLowerCase(); })) e.n = L('Nama outlet sudah dipakai di brand ini.', 'Outlet name already used in this brand.');
    if (plant && !plants().some(function (p) { return p.id === plant; })) e.plant = L('Plant tidak dikenal.', 'Unknown plant.');
    if (Object.keys(e).length) return bad('invalid', null, e);
    if (isNew) {
      var o = { id: id, brand: brand, n: n, plant: plant || null, st: 'active', at: nowIso() }; s.outlets.push(o);
      hist(ctx, 'OUTLET.CREATE', 'outlet', id, null, { brand: brand, n: n, plant: o.plant }, reason); save();
      return { ok: true, outlet: clone(o) };
    }
    if (cur.n === n && (cur.plant || '') === plant) return bad('nochange', M.MSG.nochange);
    var before = { n: cur.n, plant: cur.plant }; cur.n = n; cur.plant = plant || null;
    hist(ctx, 'OUTLET.EDIT', 'outlet', id, before, { n: n, plant: cur.plant }, reason); save();
    return { ok: true, outlet: clone(cur) };
  };
  M.setOutletActive = function (ctx, id, on, reason) {
    if (!M.canManage(ctx)) return deny();
    var r0 = needReason(reason); if (r0) return r0;
    var s = S(), o = by(s.outlets, 'id', id); if (!o) return bad('notfound', M.MSG.notfound);
    var to = on ? 'active' : 'inactive'; if (o.st === to) return bad('nochange', M.MSG.nochange);
    if (on && (by(s.brands, 'id', o.brand) || {}).st !== 'active') return bad('invalid', L('Aktifkan brand-nya dulu.', 'Activate its brand first.'));
    if (!on && s.placements.some(function (p) { return p.type === 'outlet' && p.outlet === id; })) return bad('in_use', M.MSG.outletInUse);
    var from = o.st; o.st = to;
    hist(ctx, on ? 'OUTLET.ACTIVATE' : 'OUTLET.DEACTIVATE', 'outlet', id, { st: from }, { st: to }, reason); save();
    return { ok: true, outlet: clone(o) };
  };

  /* ---------- Department & Job Position ---------- */
  function nextId(list, pre) { var n = 0; list.forEach(function (x) { var m = new RegExp('^' + pre + '(\\d+)$').exec(x.id); if (m) n = Math.max(n, +m[1]); }); return pre + String(n + 1).padStart(3, '0'); }
  M.saveDept = function (ctx, f, reason) {
    if (!M.canManage(ctx)) return deny();
    f = f || {}; var r0 = needReason(reason); if (r0) return r0;
    var s = S(), n = txt(f.n), cur = f.orig ? by(s.depts, 'id', f.orig) : null;
    if (f.orig && !cur) return bad('notfound', M.MSG.notfound);
    if (!n) return bad('invalid', null, { n: L('Nama departemen wajib diisi.', 'Department name is required.') });
    if (s.depts.some(function (d) { return d !== cur && T(nm(d)).toLowerCase() === n.toLowerCase(); })) return bad('invalid', null, { n: L('Nama departemen sudah ada.', 'Department already exists.') });
    if (cur) {
      if (T(nm(cur)) === n) return bad('nochange', M.MSG.nochange);
      var before = T(nm(cur)); cur.n = L(n, n);
      hist(ctx, 'DEPT.EDIT', 'dept', cur.id, { n: before }, { n: n }, reason); save(); return { ok: true, dept: clone(cur) };
    }
    var d = { id: nextId(s.depts.filter(function (x) { return /^DEP-\d+$/.test(x.id); }), 'DEP-'), n: L(n, n), st: 'active' }; s.depts.push(d);
    hist(ctx, 'DEPT.CREATE', 'dept', d.id, null, { n: n }, reason); save(); return { ok: true, dept: clone(d) };
  };
  M.setDeptActive = function (ctx, id, on, reason) {
    if (!M.canManage(ctx)) return deny();
    var r0 = needReason(reason); if (r0) return r0;
    var s = S(), d = by(s.depts, 'id', id); if (!d) return bad('notfound', M.MSG.notfound);
    var to = on ? 'active' : 'inactive'; if (d.st === to) return bad('nochange', M.MSG.nochange);
    if (!on && (s.placements.some(function (p) { return p.dept === id; }) || s.jobs.some(function (j) { return j.dept === id && j.st === 'active'; }))) return bad('in_use', M.MSG.deptInUse);
    var from = d.st; d.st = to;
    hist(ctx, on ? 'DEPT.ACTIVATE' : 'DEPT.DEACTIVATE', 'dept', id, { st: from }, { st: to }, reason); save(); return { ok: true, dept: clone(d) };
  };
  M.saveJob = function (ctx, f, reason) {
    if (!M.canManage(ctx)) return deny();
    f = f || {}; var r0 = needReason(reason); if (r0) return r0;
    var s = S(), n = txt(f.n), dept = txt(f.dept), cur = f.orig ? by(s.jobs, 'id', f.orig) : null, e = {};
    if (f.orig && !cur) return bad('notfound', M.MSG.notfound);
    if (!n) e.n = L('Nama jabatan wajib diisi.', 'Position name is required.');
    var d = by(s.depts, 'id', dept); if (!d || d.st !== 'active') e.dept = L('Pilih departemen aktif.', 'Choose an active department.');
    if (n && s.jobs.some(function (j) { return j !== cur && T(nm(j)).toLowerCase() === n.toLowerCase(); })) e.n = L('Nama jabatan sudah ada.', 'Position already exists.');
    if (Object.keys(e).length) return bad('invalid', null, e);
    if (cur) {
      if (T(nm(cur)) === n && cur.dept === dept) return bad('nochange', M.MSG.nochange);
      if (cur.dept !== dept && s.placements.some(function (p) { return p.job === cur.id; })) return bad('in_use', L('Departemen jabatan yang sedang dipakai tidak bisa diubah.', 'The department of a position in use cannot change.'));
      var before = { n: T(nm(cur)), dept: cur.dept }; if (T(nm(cur)) !== n) cur.n = L(n, n); cur.dept = dept;
      hist(ctx, 'JOB.EDIT', 'job', cur.id, before, { n: n, dept: dept }, reason); save(); return { ok: true, job: clone(cur) };
    }
    var j = { id: nextId(s.jobs, 'JOB-'), n: L(n, n), dept: dept, st: 'active' }; s.jobs.push(j);
    hist(ctx, 'JOB.CREATE', 'job', j.id, null, { n: n, dept: dept }, reason); save(); return { ok: true, job: clone(j) };
  };
  M.setJobActive = function (ctx, id, on, reason) {
    if (!M.canManage(ctx)) return deny();
    var r0 = needReason(reason); if (r0) return r0;
    var s = S(), j = by(s.jobs, 'id', id); if (!j) return bad('notfound', M.MSG.notfound);
    var to = on ? 'active' : 'inactive'; if (j.st === to) return bad('nochange', M.MSG.nochange);
    if (on && (by(s.depts, 'id', j.dept) || {}).st !== 'active') return bad('invalid', L('Aktifkan departemennya dulu.', 'Activate its department first.'));
    if (!on && s.placements.some(function (p) { return p.job === id; })) return bad('in_use', M.MSG.jobInUse);
    var from = j.st; j.st = to;
    hist(ctx, on ? 'JOB.ACTIVATE' : 'JOB.DEACTIVATE', 'job', id, { st: from }, { st: to }, reason); save(); return { ok: true, job: clone(j) };
  };

  /* ---------- Employee placement (EBR-16, 17, 18; Section 09) ----------
     f = { type: 'ho'|'outlet', dept, job, brands[] (ho), outlet, extra[] (outlet) }.
     One record per employee = one primary placement. A change keeps the old value
     in the history (Organization History). This is not the transfer workflow
     (EBR-27, Phase 07): it does not touch roles, plants or permissions. */
  M.setPlacement = function (ctx, emp, f, reason) {
    if (!M.canManage(ctx)) return deny();
    f = f || {}; var r0 = needReason(reason); if (r0) return r0;
    var s = S(), e = {}, em = employee(emp);
    if (!em) return bad('notfound', L('Karyawan tidak ditemukan.', 'Employee not found.'));
    if (em.status && em.status !== 'active') return bad('invalid', L('Karyawan tidak aktif tidak bisa ditempatkan.', 'An inactive employee cannot be placed.'));
    var type = f.type === 'ho' ? 'ho' : f.type === 'outlet' ? 'outlet' : null;
    if (!type) e.type = L('Pilih Head Office atau Outlet.', 'Choose Head Office or Outlet.');
    var d = by(s.depts, 'id', f.dept), j = by(s.jobs, 'id', f.job);
    if (!d || d.st !== 'active') e.dept = L('Pilih departemen aktif.', 'Choose an active department.');
    if (!j || j.st !== 'active') e.job = L('Pilih jabatan aktif.', 'Choose an active position.');
    else if (d && j.dept !== d.id) e.job = L('Jabatan ini milik departemen lain.', 'This position belongs to another department.');
    var rec = { emp: emp, type: type, dept: f.dept, job: f.job };
    if (type === 'ho') {
      var brands = uniq(f.brands);
      if (!brands.length) e.brands = L('Pilih minimal satu brand yang ditangani.', 'Choose at least one managed brand.');
      if (brands.some(function (b) { return (by(s.brands, 'id', b) || {}).st !== 'active'; })) e.brands = L('Brand tidak dikenal atau tidak aktif.', 'Unknown or inactive brand.');
      rec.brands = brands;
    } else if (type === 'outlet') {
      var o = by(s.outlets, 'id', f.outlet);
      if (!o || o.st !== 'active') e.outlet = L('Pilih outlet aktif.', 'Choose an active outlet.');
      var extra = uniq(f.extra).filter(function (x) { return x !== f.outlet; });
      if (extra.some(function (x) { return (by(s.outlets, 'id', x) || {}).st !== 'active'; })) e.extra = L('Outlet tambahan tidak dikenal atau tidak aktif.', 'Unknown or inactive additional outlet.');
      rec.outlet = f.outlet; rec.extra = extra;
    }
    if (Object.keys(e).length) return bad('invalid', null, e);
    var cur = by(s.placements, 'emp', emp), before = cur ? clone(cur) : null;
    if (before) { delete before.from; var cmp = clone(rec); if (JSON.stringify(sortKeys(before)) === JSON.stringify(sortKeys(cmp))) return bad('nochange', M.MSG.nochange); }
    rec.from = nowIso().slice(0, 10);
    if (cur) s.placements.splice(s.placements.indexOf(cur), 1);
    s.placements.push(rec);
    hist(ctx, cur ? 'PLACEMENT.CHANGE' : 'PLACEMENT.SET', 'placement', emp, before, rec, reason); save();
    return { ok: true, placement: clone(rec), scope: M.orgScope(emp) };
  };
  function sortKeys(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = Array.isArray(o[k]) ? o[k].slice().sort() : o[k]; }); return r; }

  /* ---------- Identity mapping (Phase 01: existing data → organization master) ---------- */
  M.mapping = function () {
    var s = S(), X = M.X;
    var emps = X ? X.EMPLOYEES.filter(function (e) { return e.status === 'active'; }) : [];
    function deptMatch(e) {
      var a = T(e.dept).toLowerCase(), b = Array.isArray(e.dept) ? String(e.dept[1]).toLowerCase() : a;
      var d = s.depts.filter(function (x) { return T(nm(x)).toLowerCase() === a || String(nm(x)[1]).toLowerCase() === b; })[0];
      return d ? d.id : null;
    }
    var rows = emps.map(function (e) {
      var p = by(s.placements, 'emp', e.id), u = X ? X.USERS.filter(function (x) { return x.emp === e.id; })[0] : null;
      return { emp: e.id, n: e.n, deptText: e.dept ? T(e.dept) : null, deptMatch: deptMatch(e), placed: !!p, type: p ? p.type : null,
        user: u ? u.u : null, plants: u ? u.plants.slice() : [] };
    });
    return {
      plants: plants().map(function (p) { return { id: p.id, n: p.n, outlets: s.outlets.filter(function (o) { return o.plant === p.id; }).map(function (o) { return o.id; }) }; }),
      employees: rows,
      counts: { employees: rows.length, placed: rows.filter(function (r) { return r.placed; }).length, deptMatched: rows.filter(function (r) { return r.deptMatch; }).length }
    };
  };

  /* ---------- Screen + install ---------- */
  M.SCREENS = [
    { id: 'ORG-001', n: L('Organisasi', 'Organization'), a: 'T02', p: 'org.view', np: 'JF-NP-ARCH-001', nv: 'NV-ENT-02', icon: 'building', dom: 'sys', lvl: 2, nb: [], bf: ['BF-07'], aud: [],
      pur: L('Head Office, brand, outlet, departemen, jabatan, penempatan karyawan dan riwayat organisasi.', 'Head office, brands, outlets, departments, positions, employee placements and organization history.'),
      emp: L('Belum ada data.', 'No data yet.'), err: L('Data organisasi belum berhasil dimuat. Coba lagi.', 'Organization data could not be loaded. Try again.'), warn: L('Perlu perhatian.', 'Needs attention.'), ok: L('Tersimpan.', 'Saved.') }
  ];
  M.NAV = { k: 'g-org', l: L('Organisasi', 'Organization'), i: 'building', sub: [{ k: 'org', l: L('Organisasi', 'Organization'), i: 'building', s: 'ORG-001' }] };
  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  function applyPerms(C, X) {
    Object.keys(M.ROLE_PERMS).forEach(function (r) {
      var cr = C.ROLES[r], xr = X && X.ROLES[r];
      if (cr) addP(cr.perms = cr.perms || [], M.ROLE_PERMS[r]);
      if (xr && xr.perms) addP(xr.perms, M.ROLE_PERMS[r]);
    });
  }
  M.install = function (C, X) {
    if (!C || C.__org) return; C.__org = true;
    M.C = C; M.X = X || null;
    if (X && X.EVENTS) { X.EVENTS['ORG.CONTEXT_SWITCH'] = L('Ganti konteks organisasi', 'Organization context switched'); X.EVENTS['ORG.CONTEXT_DENIED'] = L('Konteks organisasi ditolak', 'Organization context denied'); }
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    applyPerms(C, X);
    // One nav group per authorized role (EBR-29). Existing menus are untouched.
    Object.keys(M.ROLE_PERMS).forEach(function (r) {
      var cr = C.ROLES[r]; if (!cr || !cr.nav) return;
      if (!cr.nav.some(function (n) { return n.k === M.NAV.k; })) cr.nav.push(clone(M.NAV));
    });
    if (X && !X.__orgR && X.resolve) {
      // JFSYS._reset restores role perms to its baseline: re-apply the organization perms before each session is built.
      X.__orgR = true; var oRes = X.resolve;
      X.resolve = function () { applyPerms(C, X); return oRes.apply(X, arguments); };
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_ORG = M.SCREENS;
    S();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFORG = M;
})(typeof window !== 'undefined' ? window : this);
