/* JFRESH OS — Four demo portals (JF-IMP-PROD-001 v2.2, Phase 01).
   Customer, Production, Cashier and Management are workspaces, not roles.
   This file only groups the existing demo accounts by the portal of their
   main role so the demo panel can show four portal cards. It grants no
   permission and changes no role, account or route: picking a portal only
   fills the normal sign-in form, so authentication and RBAC still apply.
   Legacy role keys stay; they are listed as "transition" accounts until they
   are hidden with the PIC's approval. */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en === undefined ? id : en]; }
  // JF-FIX-ARCH-007: portal names come from the shared dictionary (jfos-i18n.js).
  var I18N = root.JFI18N || (typeof require === 'function' ? require('./jfos-i18n.js') : null);
  function D(k) { return I18N.pair(k); }
  var M = {};

  M.PORTALS = [
    { k: 'customer', n: D('portal.customer'), short: D('portal.customer.short'), icon: 'users',
      d: L('Pesanan, pelacakan, permintaan penjemputan dan tagihan pelanggan.', 'Customer orders, tracking, pickup requests and bills.') },
    { k: 'production', n: D('portal.production'), short: D('portal.production.short'), icon: 'washer',
      d: L('Penjemputan sampai Penyerahan & Pengiriman, berbasis alur kerja.', 'Pickup to Dispatch & Delivery, by workflow.') },
    { k: 'cashier', n: D('portal.cashier'), short: D('portal.cashier.short'), icon: 'coins',
      d: L('Transaksi outlet, pembayaran dan layanan pelanggan.', 'Outlet transactions, payments and customer service.') },
    { k: 'management', n: D('portal.management'), short: D('portal.management.short'), icon: 'briefcase',
      d: L('Supervisi, keuangan, master data, kinerja dan sistem.', 'Supervision, finance, master data, performance and system.') }
  ];

  // Main role → portal. Every role not listed belongs to Management.
  M.ROLE_PORTAL = {
    client: 'customer',
    production: 'production', operator: 'production', prod1: 'production', prod2: 'production', prod3: 'production', driver: 'production', qc: 'production',
    kasir: 'cashier'
  };
  // Legacy Production workspaces kept during the transition (§07): same accounts, same access.
  M.LEGACY = ['operator', 'prod1', 'prod2', 'prod3', 'driver'];

  M.portalOf = function (roleKey) { return M.ROLE_PORTAL[roleKey] || 'management'; };
  M.portal = function (k) { return M.PORTALS.filter(function (p) { return p.k === k; })[0] || null; };

  function mainRole(u) { var d = (u.roles || []).filter(function (r) { return r.def; })[0] || (u.roles || [])[0]; return d ? d.k : null; }

  /* Group X.DEMO by portal. Accounts that are not active or have no role go to
     `tests` (sign-in scenarios), so a portal never lists an account that cannot open it. */
  /* JF-FIX-PROD-006 §08: a portal may have an approved demo roster (X.DEMO_ROSTER[portal], set by the
     engine that owns it, e.g. the 9 Production employees of the access matrix). Demo accounts of that
     portal that are not on the roster are HIDDEN from the demo panel only: the account, employee, user ID,
     roles and history are untouched and it can still sign in by typing its username. Hiding is limited to
     accounts whose main role belongs to that portal, so System Admin, recovery accounts and accounts of
     other portals are never hidden. */
  M.group = function (X) {
    var out = { tests: [], hidden: [] }, R = X.DEMO_ROSTER || {};
    M.PORTALS.forEach(function (p) { out[p.k] = { main: [], legacy: [] }; });
    (X.DEMO || []).forEach(function (d) {
      var u = (X.USERS || []).filter(function (z) { return z.u === d.u; })[0];
      var rk = u && u.status === 'active' ? mainRole(u) : null;
      if (!u || !rk || !(X.ROLES || {})[rk]) { out.tests.push(d); return; }
      var pk = M.portalOf(rk), g = out[pk];
      if (R[pk] && R[pk].indexOf(d.u) < 0) { out.hidden.push(d); return; }
      (M.LEGACY.indexOf(rk) >= 0 ? g.legacy : g.main).push(d);
    });
    return out;
  };
  // Audit list of the hidden demo accounts (§08): username, name, role, portal, reason.
  M.hiddenRegister = function (X) {
    return M.group(X).hidden.map(function (d) {
      var u = X.USERS.filter(function (z) { return z.u === d.u; })[0], e = u && X.employee ? X.employee(u.emp) : null, rk = mainRole(u);
      return { u: d.u, uid: u.id, emp: u.emp || null, n: e ? e.n : d.u, role: rk, portal: M.portalOf(rk), legacy: M.LEGACY.indexOf(rk) >= 0,
        reason: L('Tidak ada di daftar 9 karyawan Production (Sheet Portal Production)', 'Not on the list of 9 Production employees (sheet Portal Production)') };
    });
  };


  /* ======================================================================
     JF-IMP-ARCH-002 Universal Portal Access (demo / Beta only).
     Every active account may OPEN all four portals. A portal is a workspace,
     not a permission: what the sidebar shows inside it still comes from the
     account's roles, permissions (grant / deny), plant and client scope.
       - Portal where the account holds a role: that role's own experience
         (the same menus as before this change).
       - Portal where it holds no role: the portal's template menu, filtered
         by the permissions the account already has. Customer modules need a
         customer link and staff portals need a staff account (data scope).
         Nothing left → "No Authorized Modules" (UPA-001).
       - Effective permissions are unchanged: the active role + grant − deny.
         Opening a portal never adds a permission (JF-FIX-ARCH-005 v1.1 §07).
     No permission, role or account record is created, changed or deleted.
     Mode asli (cloud) is left exactly as it was.
     ====================================================================== */
  M.TEMPLATE = { customer: 'client', production: 'production', cashier: 'kasir', management: 'owner' };
  M.EMPTY_SCREEN = 'UPA-001';
  M.SCREENS = [
    { id: 'UPA-001', n: L('Portal', 'Portal'), a: 'T01', p4: true, np: 'JF-IMP-ARCH-002', icon: 'grid', dom: 'sys', lvl: 1, nb: [], bf: [], aud: [],
      pur: L('Portal tanpa modul berizin untuk akun ini.', 'A portal with no authorized modules for this account.'),
      emp: L('Belum ada modul.', 'No modules yet.'), err: L('Portal belum berhasil dimuat. Coba lagi.', 'The portal could not be loaded. Try again.'), warn: L('Perlu perhatian.', 'Needs attention.'), ok: L('Tersimpan.', 'Saved.') }
  ];
  var KEY = 'jfos-upa-v1', mem = {}, st = null;
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function load() {
    if (st) return st;
    try { var l = ls(), raw = l ? l.getItem(KEY) : mem[KEY]; st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
    if (!st || st.v !== 1) st = { v: 1, def: {} };
    return st;
  }
  function save() { try { var l = ls(), s = JSON.stringify(st); if (l) l.setItem(KEY, s); else mem[KEY] = s; } catch (e) {} }
  M._reset = function () { st = { v: 1, def: {} }; save(); };
  function valid(k) { return k && M.portal(k) ? k : null; }

  M.X = null;
  /* JF-FIX-CUST-003 (CUP-AC-01..05): account classification decides which portals an account may open.
     - customer: an account linked to a customer (client) and holding no employee identity. External customers
       only ever open the Customer Portal; the Portal Switcher is hidden and every other portal is refused here,
       in the engine, not only in the header. A pricing category "Staff" on the customer record is not an
       employee identity, so it never opens an internal portal.
     - staff: an account with an employee identity. Universal Portal Access (JF-IMP-ARCH-002) stays: the four
       portals, with modules still limited by role, permissions and scope.
     No role, permission or account record changes. */
  M.classOf = function (uid) {
    var X = M.X, u = X && X.user(uid); if (!u) return 'none';
    if (u.emp) return 'staff';
    if (u.client) return 'customer';
    return 'staff';
  };
  M.allowed = function (uid) { return M.classOf(uid) === 'customer' ? ['customer'] : M.PORTALS.map(function (p) { return p.k; }); };
  M.canOpen = function (uid, k) { return M.allowed(uid).indexOf(k) >= 0; };
  function accRoles(uid) { var X = M.X, a = X.account(uid); return a ? (a.roles || []).filter(function (r) { return X.ROLES[r.k]; }) : []; }
  // Main portal = portal of the account's main (default) role.
  M.mainPortal = function (uid) { var rs = accRoles(uid), d = rs.filter(function (r) { return r.def; })[0] || rs[0]; return d ? M.portalOf(d.k) : 'management'; };
  // Personal default portal (EBR-40): the user's own choice, else the main role's portal.
  M.defaultPortal = function (uid) { return valid(load().def[uid]) || M.mainPortal(uid); };
  M.rolesIn = function (ctx, k) { return (ctx.roles || []).filter(function (r) { return M.portalOf(r) === k; }); };

  function tplNav(X, ctx, portal, device) {
    var tpl = X.ROLES[M.TEMPLATE[portal]];
    if (!tpl) return [];
    // Data scope: customer modules only for customer accounts, staff modules only for staff accounts.
    if (!!ctx.client !== (portal === 'customer')) return [];
    var c2 = Object.assign({}, ctx, { exp: tpl.exp, full: false });   // full access never widens a template menu
    return X.nav(c2, device).filter(function (n) { return n.k !== 'all'; });
  }
  function emptyItem(portal) { var p = M.portal(portal); return { k: 'upa', l: p ? p.n : L('Portal', 'Portal'), i: p ? p.icon : 'grid', s: M.EMPTY_SCREEN }; }
  function countMods(nav) { var n = 0; (nav || []).forEach(function (x) { if (x.sub) n += x.sub.length; else if (x.s && x.s !== M.EMPTY_SCREEN) n++; }); return n; }

  M.install = function (C, X) {
    if (!C || !X || X.__upa) return; X.__upa = true;
    M.C = C; M.X = X;
    if (X.EVENTS) {
      X.EVENTS['AUTH.PORTAL_SWITCH'] = L('Ganti portal', 'Portal switched');
      X.EVENTS['AUTH.PORTAL_DEFAULT'] = L('Ubah portal default', 'Default portal changed');
      X.EVENTS['AUTH.PORTAL_DENIED'] = L('Portal ditolak', 'Portal refused');
    }
    var res0 = X.resolve;
    X.resolve = function (uid, o) {
      if (X.isCloud && X.isCloud()) return res0.apply(X, arguments);
      o = o || {};
      var u = X.user(uid), a = X.account(uid);
      if (!u || !a) return res0.apply(X, arguments);
      var ses = X.session(), own = ses && ses.uid === uid && ses.status === 'active' ? ses : null;
      var P = valid(o.portal) || (own && valid(own.portal)) || M.defaultPortal(uid);
      if (!M.canOpen(uid, P)) {
        if (valid(o.portal)) return { ok: false, code: 'portal', portal: o.portal };   // explicit request for a portal this account may not open
        P = M.allowed(uid)[0];                                                       // stale session or default: back to the own portal
      }
      var rs = accRoles(uid), keys = rs.map(function (r) { return r.k; }), def = (rs.filter(function (r) { return r.def; })[0] || rs[0] || {}).k;
      var inP = keys.filter(function (k) { return M.portalOf(k) === P; }), role = o.role;
      if (inP.length) role = inP.indexOf(o.role) >= 0 ? o.role : inP.indexOf(def) >= 0 ? def : inP[0];
      var ctx = res0.call(X, uid, Object.assign({}, o, { role: role }));
      if (!ctx || !ctx.ok) return ctx;
      // JF-FIX-ARCH-005 v1.1 §07: no additional permission. Permissions stay those of the active role + grant − deny
      // (no union of roles); a multi-role account gets the role it holds in the opened portal.
      ctx.portal = P; ctx.portalOwn = inP.length > 0; ctx.roleExp = ctx.exp; ctx.defaultPortal = M.defaultPortal(uid);
      if (!ctx.portalOwn) {
        var tpl = X.ROLES[M.TEMPLATE[P]];
        ctx.exp = tpl ? tpl.exp : ctx.exp;
        ctx.nav = tplNav(X, ctx, P, 'd'); ctx.mnav = tplNav(X, ctx, P, 'm');
        var first = ctx.nav[0], land = first ? (first.sub ? first.sub[0].s : first.s) : null;
        if (!countMods(ctx.nav) || !land || !X.canScreen(ctx, land)) { ctx.nav = [emptyItem(P)]; ctx.mnav = [emptyItem(P)]; ctx.noModules = true; land = M.EMPTY_SCREEN; }
        ctx.landing = land;
      }
      return ctx;
    };
    // Switching role from "Ganti Peran" moves to that role's portal, so portal and role stay in step.
    var sw0 = X.switchRole;
    X.switchRole = function (key) {
      var ses = X.session(), before = ses ? ses.portal : null;
      if (ses && X.ROLES[key]) ses.portal = M.portalOf(key);
      var r = sw0.apply(X, arguments);
      if ((!r || !r.ok) && ses) { ses.portal = before; X.touch(); }
      return r;
    };
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
  };

  // What the account would see in each portal (for the switcher): own roles, module count.
  M.overview = function (ctx) {
    var X = M.X; if (!X || !ctx) return [];
    return M.PORTALS.filter(function (p) { return M.canOpen(ctx.uid, p.k); }).map(function (p) {
      var own = M.rolesIn(ctx, p.k), n;
      if (p.k === ctx.portal) n = ctx.noModules ? 0 : countMods(ctx.nav);
      else { var c = X.resolve(ctx.uid, { role: ctx.roleKey, plant: ctx.plant, portal: p.k }); n = c && c.ok && !c.noModules ? countMods(c.nav) : 0; }
      return { k: p.k, n: p.n, icon: p.icon, own: own, mods: n, on: p.k === ctx.portal, def: p.k === ctx.defaultPortal };
    });
  };
  // EBR-39: switch portal without signing out. Every account may open every portal.
  M.switchPortal = function (k) {
    var X = M.X, v = X.validate(); if (!v.ok) return v;
    if (!valid(k)) return { ok: false, code: 'noportal' };
    if (!M.canOpen(v.ses.uid, k)) { X.audit('AUTH.PORTAL_DENIED', { uid: v.ses.uid, target: M.portal(k).n[0], reason: 'customer' }); return { ok: false, code: 'portal' }; }
    var ses = v.ses, from = v.ctx.portal;
    if (from === k) return { ok: true, ctx: v.ctx, same: true };
    var c = X.resolve(ses.uid, { role: ses.role, plant: ses.plant, portal: k });
    if (!c.ok) return c;
    ses.portal = k; ses.role = c.roleKey; X.touch();
    X.audit('AUTH.PORTAL_SWITCH', { uid: ses.uid, from: (M.portal(from) || { n: [from] }).n[0], to: M.portal(k).n[0] });
    return X.validate();
  };
  M.setDefault = function (ctx, k) {
    var X = M.X;
    if (!ctx || !ctx.ok || !valid(k)) return { ok: false, code: 'noportal' };
    if (!M.canOpen(ctx.uid, k)) return { ok: false, code: 'portal' };
    var s = load(), before = M.defaultPortal(ctx.uid);
    s.def[ctx.uid] = k; save();
    X.audit('AUTH.PORTAL_DEFAULT', { uid: ctx.uid, from: M.portal(before).n[0], to: M.portal(k).n[0] });
    return { ok: true, portal: k };
  };

  root.JFPORTAL = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
