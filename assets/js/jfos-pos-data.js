/* ==========================================================================
   JFRESH OS — Portal Kasir (POS) demo data · NP-JF-POS-001 tahap 1
   Synthetic data only (beta = demo). Every price here is an EXAMPLE price
   ("harga contoh") until the owner sets the real tariff. Only the rules that
   come from the approved NV are fixed: member Silver 10% · Gold 15% ·
   Platinum 20%, and layanan Staff Rp15.000/kg for active staff.
   Outlet = plant (PL-01 Ubud, PL-02 Gianyar) until an outlet master exists.
   ========================================================================== */
(function (root) {
  function L(id, en) { return [id, en === undefined ? id : en]; }
  var D = {};

  D.TIERS = { silver: { n: L('Silver', 'Silver'), pct: 10 }, gold: { n: L('Gold', 'Gold'), pct: 15 }, platinum: { n: L('Platinum', 'Platinum'), pct: 20 } };
  D.STAFF_RATE = 15000;           // Rp per kg, layanan Staff (NV M01 / Alur & Aturan)
  D.STAFF_ITEM = 'KIL-STF';

  // Pengerjaan (speed): hours to the deadline per category.
  D.SPEEDS = {
    reg: { n: L('Reguler', 'Regular'), h: { linen: 72, garment: 72, kiloan: 48 } },
    oneday: { n: L('One Day', 'One Day'), h: { linen: 24, garment: 24, kiloan: 24 } },
    express: { n: L('Express', 'Express'), h: { linen: 8, garment: 8, kiloan: 8 } }
  };
  D.CATS = {
    linen: { n: L('Hospitality Linen Care', 'Hospitality Linen Care'), unit: 'pcs' },
    garment: { n: L('Guest Garment Care', 'Guest Garment Care'), unit: 'pcs' },
    kiloan: { n: L('Signature Kiloan Service', 'Signature Kiloan Service'), unit: 'kg' }
  };
  // [code, category, name, reg, oneday, express]  (Rp, harga contoh)
  D.ITEMS = [
    ['LIN-01', 'linen', 'Sprei King', 25000, 35000, 50000],
    ['LIN-02', 'linen', 'Sprei Single', 18000, 25000, 36000],
    ['LIN-03', 'linen', 'Bed Cover', 45000, 63000, 90000],
    ['LIN-04', 'linen', 'Handuk Mandi', 12000, 17000, 24000],
    ['LIN-05', 'linen', 'Taplak Meja', 15000, 21000, 30000],
    ['GAR-01', 'garment', 'Kemeja', 20000, 28000, 40000],
    ['GAR-02', 'garment', 'Celana Panjang', 20000, 28000, 40000],
    ['GAR-03', 'garment', 'Dress', 35000, 49000, 70000],
    ['GAR-04', 'garment', 'Jas', 50000, 70000, 100000],
    ['GAR-05', 'garment', 'Kebaya', 45000, 63000, 90000],
    ['KIL-01', 'kiloan', 'Cuci Setrika', 25000, 35000, 50000],
    ['KIL-02', 'kiloan', 'Cuci Lipat', 18000, 25000, 36000],
    ['KIL-STF', 'kiloan', 'Layanan Staff', 15000, 15000, 15000]
  ];

  // Customers. type: umum · member · mitra · staf.  d = day offset from today for dates.
  D.CUSTOMERS = [
    { id: 'CUS-001', type: 'umum', n: 'Kadek Wulandari', wa: '081238001201', outlet: 'PL-01' },
    { id: 'CUS-002', type: 'umum', n: 'Gede Arta', wa: '081238001202', outlet: 'PL-01' },
    { id: 'CUS-003', type: 'umum', n: 'Thomas Becker', wa: '081238001203', outlet: 'PL-01', note: 'Tamu villa' },
    { id: 'CUS-004', type: 'umum', n: 'Ni Luh Ayu', wa: '081238001204', outlet: 'PL-02' },
    { id: 'CUS-010', type: 'member', n: 'Dewi Lestari', wa: '081238001210', outlet: 'PL-01', tier: 'gold', fromD: -60, untilD: 120 },
    { id: 'CUS-011', type: 'member', n: 'Made Sudana', wa: '081238001211', outlet: 'PL-01', tier: 'silver', fromD: -370, untilD: -5 },
    { id: 'CUS-012', type: 'member', n: 'Ratna Sari', wa: '081238001212', outlet: 'PL-02', tier: 'platinum', fromD: -30, untilD: 335 },
    { id: 'MTR-001', type: 'mitra', n: 'Villa Sari Ubud', wa: '081238001301', outlet: 'PL-01', pic: 'Ibu Sari',
      disc: 10, comm: 5, termin: { kind: 'days', v: 14 }, remind: true, rates: { 'LIN-01|reg': 20000, 'LIN-04|reg': 9000 } },
    { id: 'MTR-002', type: 'mitra', n: 'Ubud Yoga Retreat', wa: '081238001302', outlet: 'PL-01', pic: 'Pak Ketut',
      disc: 5, comm: 3, termin: { kind: 'date', v: 25 }, remind: false, rates: { 'KIL-01|reg': 21000 } },
    { id: 'STF-061', type: 'staf', n: 'Putu Rahayu', wa: '081238001161', outlet: 'PL-01', emp: 'EMP-061', unit: 'JFRESH Laundry · Operasional', status: 'active' },
    { id: 'STF-063', type: 'staf', n: 'Gede Wira', wa: '081238001163', outlet: 'PL-01', emp: 'EMP-063', unit: 'JFRESH Laundry · Logistik', status: 'active' },
    { id: 'STF-201', type: 'staf', n: 'Komang Sutrisna', wa: '081238001221', outlet: 'PL-02', emp: 'EMP-201', unit: 'Kantor Pusat Jaens Enterprises', status: 'active' },
    { id: 'STF-060', type: 'staf', n: 'Nyoman Sudarsa', wa: '081238001160', outlet: 'PL-01', emp: 'EMP-060', unit: 'JFRESH Laundry · Operasional', status: 'inactive' }
  ];

  // Seed orders. d = day offset, h = hour. lines: [item, qty, speed]. pay: [[kind, method, amount|'all', dOffset?]]
  // st: diterima · diproses · qc · siap · diserahkan
  D.ORDERS = [
    { d: -6, h: 9, cus: 'CUS-001', outlet: 'PL-01', lines: [['KIL-01', 4.5, 'reg']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -6, h: 11, cus: 'MTR-001', outlet: 'PL-01', lines: [['LIN-01', 12, 'reg'], ['LIN-04', 20, 'reg']], st: 'diserahkan', pay: [], terms: 'later' },
    { d: -5, h: 10, cus: 'CUS-010', outlet: 'PL-01', lines: [['GAR-01', 4, 'reg'], ['GAR-03', 1, 'oneday']], st: 'diserahkan', pay: [['lunas', 'qris', 'all']] },
    { d: -4, h: 14, cus: 'MTR-002', outlet: 'PL-01', lines: [['KIL-01', 18, 'reg']], st: 'diserahkan', pay: [['dp', 'transfer', 150000]], terms: 'later' },
    { d: -3, h: 9, cus: 'STF-061', outlet: 'PL-01', lines: [['KIL-STF', 3, 'reg']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -3, h: 16, cus: 'MTR-001', outlet: 'PL-01', lines: [['LIN-02', 10, 'reg'], ['LIN-05', 6, 'reg']], st: 'diserahkan', pay: [], terms: 'later' },
    { d: -2, h: 10, cus: 'CUS-003', outlet: 'PL-01', lines: [['GAR-01', 3, 'express'], ['GAR-02', 2, 'express']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -1, h: 9, cus: 'CUS-002', outlet: 'PL-01', lines: [['KIL-02', 6, 'reg']], st: 'siap', pay: [['dp', 'cash', 50000]] },
    { d: -1, h: 13, cus: 'CUS-011', outlet: 'PL-01', lines: [['KIL-01', 5, 'reg']], st: 'qc', pay: [['lunas', 'transfer', 'all']] },
    { d: -1, h: 15, cus: 'MTR-001', outlet: 'PL-01', lines: [['LIN-01', 8, 'oneday']], st: 'siap', pay: [], terms: 'later' },
    { d: 0, h: 8, cus: 'CUS-001', outlet: 'PL-01', lines: [['GAR-04', 1, 'reg'], ['GAR-05', 1, 'reg']], st: 'diproses', pay: [['dp', 'cash', 50000]] },
    { d: 0, h: 9, cus: 'STF-063', outlet: 'PL-01', lines: [['KIL-STF', 2.5, 'reg']], st: 'diterima', pay: [] },
    { d: 0, h: 9, cus: 'CUS-010', outlet: 'PL-01', lines: [['KIL-01', 3, 'oneday']], st: 'diterima', pay: [['lunas', 'qris', 'all']] },
    { d: -2, h: 11, cus: 'CUS-004', outlet: 'PL-02', lines: [['KIL-01', 4, 'reg']], st: 'siap', pay: [['lunas', 'cash', 'all']] },
    { d: 0, h: 10, cus: 'CUS-012', outlet: 'PL-02', lines: [['GAR-03', 2, 'reg']], st: 'diterima', pay: [['lunas', 'qris', 'all']] }
  ];
  // Opening drawer and kas kecil per outlet (Rp), at the start of the seed window.
  D.OPENING = { 'PL-01': { laci: 500000, kecil: 1000000 }, 'PL-02': { laci: 300000, kecil: 750000 } };
  // Seed cash events. d = day offset.
  D.DEPOSITS = [{ d: -4, outlet: 'PL-01', amt: 300000, st: 'verified' }, { d: -1, outlet: 'PL-01', amt: 200000, st: 'pending' }];
  D.REQUESTS = [{ d: -2, outlet: 'PL-01', amt: 500000, target: 'kecil', purpose: 'Isi ulang kas kecil', st: 'disbursed' }, { d: 0, outlet: 'PL-01', amt: 300000, target: 'kecil', purpose: 'Beli plastik kemasan', st: 'pending' }];
  D.EXPENSES = [
    { d: -3, outlet: 'PL-01', cat: 'bhp', source: 'kecil', amt: 180000, note: 'Plastik kemasan 2 pak', bhp: { item: 'BHP-PLASTIK', n: 'Plastik kemasan (pak)', qty: 2, price: 90000, received: 2 } },
    { d: -2, outlet: 'PL-01', cat: 'ops', source: 'laci', amt: 35000, note: 'Air minum galon' },
    { d: 0, outlet: 'PL-01', cat: 'bhp', source: 'bank', amt: 450000, note: 'Deterjen cair 3 jerigen', bhp: { item: 'BHP-DETERJEN', n: 'Deterjen cair (jerigen)', qty: 3, price: 150000, received: null } }
  ];
  D.CLOSES = [{ d: -2, outlet: 'PL-01' }];   // day closed in the seed (physical = POS balance)
  D.COMM_OPENING = { 'MTR-001': 120000, 'MTR-002': 0 };

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.JFPOSDATA = D;
})(typeof window !== 'undefined' ? window : this);
