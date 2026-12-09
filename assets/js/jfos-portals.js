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
  var M = {};

  M.PORTALS = [
    { k: 'customer', n: L('Customer', 'Customer'), icon: 'users',
      d: L('Order, tracking, permintaan pickup dan tagihan pelanggan.', 'Customer orders, tracking, pickup requests and bills.') },
    { k: 'production', n: L('Production', 'Production'), icon: 'washer',
      d: L('Pickup sampai Dispatch & Delivery, berbasis workflow.', 'Pickup to Dispatch & Delivery, by workflow.') },
    { k: 'cashier', n: L('Cashier', 'Cashier'), icon: 'coins',
      d: L('Transaksi outlet, pembayaran dan layanan pelanggan.', 'Outlet transactions, payments and customer service.') },
    { k: 'management', n: L('Management', 'Management'), icon: 'briefcase',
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
  M.group = function (X) {
    var out = { tests: [] };
    M.PORTALS.forEach(function (p) { out[p.k] = { main: [], legacy: [] }; });
    (X.DEMO || []).forEach(function (d) {
      var u = (X.USERS || []).filter(function (z) { return z.u === d.u; })[0];
      var rk = u && u.status === 'active' ? mainRole(u) : null;
      if (!u || !rk || !(X.ROLES || {})[rk]) { out.tests.push(d); return; }
      var g = out[M.portalOf(rk)];
      (M.LEGACY.indexOf(rk) >= 0 ? g.legacy : g.main).push(d);
    });
    return out;
  };

  root.JFPORTAL = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
