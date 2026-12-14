/* ==========================================================================
   JFRESH OS — Global Bilingual Language System (JF-FIX-ARCH-007 / JF-NP-GLS-001 v1.0)

   One shared translation architecture for all four portals (Customer,
   Production, Cashier, Management):
     - DICT: shared translation keys -> [Bahasa Indonesia, English]. A term used
       in more than one place (portal names, the 14 Production menus, canonical
       statuses, common actions) is read from here instead of being retyped.
     - Every other label in the app stays a pair L('Indonesia', 'English'),
       resolved by the active language (app/app.js T()). This file does not
       replace that pattern; it is the shared glossary the pairs must agree with
       (tools/test-i18n.js checks it).
     - Language preference: one per user account (account.lang). Resolution
       order = account preference > this device's last choice > System Config
       'lang.default' > 'id'. Switching language changes display only: never the
       user id, role, permissions, portal, brand/outlet context or any data.
     - Locale formats: display only. Currency stays IDR, no conversion; stored
       values are never changed.
   Internal ids (portal keys, routes, screen ids, status keys, item/menu ids)
   are never translated.
   ========================================================================== */
(function (root) {
  'use strict';
  var M = { version: 'GLS 1.0', LANGS: ['id', 'en'], DEFAULT: 'id' };

  /* ---------- Shared dictionary. Status: NP = given in JF-NP-GLS-001; P = Proposed (review by PIC) ---------- */
  M.DICT = {
    // §03 Portal names (NP). Internal portal keys stay customer/production/cashier/management.
    'portal.customer': ['Portal Pelanggan', 'Customer Portal'],
    'portal.production': ['Portal Produksi', 'Production Portal'],
    'portal.cashier': ['Portal Kasir', 'Cashier Portal'],
    'portal.management': ['Portal Manajemen', 'Management Portal'],
    'portal.customer.short': ['Pelanggan', 'Customer'],
    'portal.production.short': ['Produksi', 'Production'],
    'portal.cashier.short': ['Kasir', 'Cashier'],
    'portal.management.short': ['Manajemen', 'Management'],
    // §10 Production modules (NP). Module keys pdash…pperf and route ids unchanged.
    'prod.menu.pdash': ['Dasbor', 'Dashboard'],
    'prod.menu.ptask': ['Tugas Saya', 'My Tasks'],
    'prod.menu.ppick': ['Penjemputan', 'Pickup'],
    'prod.menu.prcv': ['Penerimaan & Pemilahan', 'Receiving & Sorting'],
    'prod.menu.pwash': ['Pencucian & Pengeringan', 'Washing & Drying'],
    'prod.menu.pfin': ['Penyelesaian Cucian', 'Finishing'],
    'prod.menu.pqc': ['Pemeriksaan Kualitas', 'Quality Control'],
    'prod.menu.ppack': ['Pengemasan', 'Packing'],
    'prod.menu.pstg': ['Penyimpanan & Persiapan', 'Storage & Staging'],
    'prod.menu.pdlv': ['Penyerahan & Pengiriman', 'Dispatch & Delivery'],
    'prod.menu.pchk': ['Daftar Periksa Harian', 'Daily Checklist'],
    'prod.menu.piss': ['Laporkan Masalah', 'Report Issue'],
    'prod.menu.phis': ['Riwayat Pekerjaan', 'Work History'],
    'prod.menu.pperf': ['Kinerja Saya', 'My Performance'],
    'prod.group.flow': ['Alur Produksi', 'Production Workflow'],
    'prod.group.support': ['Dukungan', 'Support'],
    // §08 / §09 shared terms
    'term.customer': ['Pelanggan', 'Customer'],
    'term.partner': ['Mitra', 'Partner'],
    'term.management': ['Manajemen', 'Management'],
    'term.pickup': ['Penjemputan', 'Pickup'],
    'term.delivery': ['Pengiriman', 'Delivery'],
    'term.pickup_delivery': ['Penjemputan & Pengiriman', 'Pickup & Delivery'],
    'term.self_dropoff': ['Antar Sendiri', 'Self Drop-off'],
    'term.self_collection': ['Ambil Sendiri', 'Self Collection'],
    'term.dashboard': ['Dasbor', 'Dashboard'],
    'term.tracking': ['Pelacakan', 'Tracking'],
    'term.billing': ['Tagihan', 'Billing'],
    'term.special_price': ['Harga Khusus', 'Special Price'],
    'term.standard_price': ['Harga Standar', 'Standard Price'],
    'term.master_price': ['Harga Master', 'Master Price'],
    'term.service': ['Layanan', 'Service'],
    'term.handover': ['Serah Terima', 'Handover'],
    'term.item_qty': ['Jumlah Barang', 'Item Quantity'],
    'term.receiving': ['Penerimaan', 'Receiving'],
    'term.sorting': ['Pemilahan', 'Sorting'],                 // P
    'term.washing': ['Pencucian', 'Washing'],                 // P
    'term.drying': ['Pengeringan', 'Drying'],                 // P
    'term.finishing': ['Penyelesaian Cucian', 'Finishing'],
    'term.qc': ['Pemeriksaan Kualitas', 'Quality Control'],
    'term.packing': ['Pengemasan', 'Packing'],
    'term.storage': ['Penyimpanan', 'Storage'],               // P
    'term.staging': ['Persiapan', 'Staging'],                 // P
    'term.rack': ['Rak', 'Rack'],                             // P
    'term.rewash': ['Cuci Ulang', 'Rewash'],                  // P
    'term.checklist': ['Daftar Periksa', 'Checklist'],        // P
    'term.queue': ['Antrean', 'Queue'],                       // P (KBBI: antrean)
    'term.free_pd': ['Penjemputan & Pengiriman Gratis', 'Free Pickup & Delivery'], // P
    'term.export': ['Ekspor', 'Export'],                      // P
    'term.overview': ['Ringkasan', 'Overview'],               // P
    'term.language': ['Bahasa', 'Language'],
    // §09 actions
    'act.request_pickup': ['Buat Permintaan Penjemputan', 'Request Pickup'],
    'act.claim_task': ['Ambil Tugas', 'Claim Task'],
    'act.show': ['TAMPILKAN', 'SHOW'],
    'act.hide': ['SEMBUNYIKAN', 'HIDE'],
    'act.save': ['Simpan', 'Save'],
    'act.cancel': ['Batal', 'Cancel'],
    'act.back': ['Kembali', 'Back'],
    'act.start': ['Mulai', 'Start'],
    // §17 canonical status keys -> labels (one business status, two labels)
    'status.pending_approval': ['Menunggu Persetujuan', 'Pending Approval'],
    'status.approved': ['Disetujui', 'Approved'],
    'status.rejected': ['Ditolak', 'Rejected'],
    'status.completed': ['Selesai', 'Completed'],
    'status.in_progress': ['Sedang Dikerjakan', 'In Progress'],
    'status.waiting': ['Menunggu', 'Waiting'],
    'status.cancelled': ['Dibatalkan', 'Cancelled'],
    'status.paid': ['Lunas', 'Paid'],
    'status.unpaid': ['Belum Lunas', 'Unpaid'],
    // §21 shown instead of a raw key when a key is missing
    'sys.missing': ['(label belum tersedia)', '(label not available)']
  };

  /* ---------- Lookup ---------- */
  M.missing = [];
  function norm(l) { return l === 'en' ? 'en' : 'id'; }
  M.norm = norm;
  M.has = function (k) { return Object.prototype.hasOwnProperty.call(M.DICT, k); };
  // pair(k): [ID, EN] for a shared key. A missing key is recorded (QC) and never shown as a raw key.
  M.pair = function (k) {
    if (M.has(k)) return M.DICT[k].slice();
    if (M.missing.indexOf(k) < 0) M.missing.push(k);
    return M.DICT['sys.missing'].slice();
  };
  M.t = function (k, lang) { return M.pair(k)[norm(lang) === 'en' ? 1 : 0]; };

  /* ---------- Language preference (§05) ---------- */
  // account: the signed-in account (its lang is the user's saved preference); device: last choice on this device;
  // cfgDefault: System Config 'lang.default'. Existing preferences are never overwritten by a default.
  M.resolve = function (account, device, cfgDefault) {
    if (account && (account.lang === 'id' || account.lang === 'en')) return account.lang;
    if (device === 'id' || device === 'en') return device;
    if (cfgDefault === 'id' || cfgDefault === 'en') return cfgDefault;
    return M.DEFAULT;
  };

  /* ---------- Locale formats (§18): display only ---------- */
  var MON = {
    id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  };
  M.MONTHS = MON;
  function loc(lang) { return norm(lang) === 'en' ? 'en-US' : 'id-ID'; }
  M.locale = loc;
  // Rp100.000 (ID) / Rp100,000 (EN). Always IDR, rounded to whole rupiah as before; no conversion.
  M.rp = function (n, lang) {
    var v = Math.round(Number(n) || 0), neg = v < 0;
    return (neg ? '-' : '') + 'Rp' + Math.abs(v).toLocaleString(loc(lang));
  };
  // 5,25 kg (ID) / 5.25 kg (EN)
  M.num = function (n, lang, d) {
    return Number(n).toLocaleString(loc(lang), { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 1 : d });
  };
  // 14 Desember 2026 / 14 December 2026
  M.dateLong = function (ts, lang) {
    var d = new Date(ts); if (isNaN(d.getTime())) return '—';
    return d.getDate() + ' ' + MON[norm(lang)][d.getMonth()] + ' ' + d.getFullYear();
  };

  root.JFI18N = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
