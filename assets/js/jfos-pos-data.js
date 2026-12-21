/* ==========================================================================
   JFRESH OS — Portal Kasir (POS) demo data · NP-JF-POS-001 tahap 1
   Synthetic data only (beta = demo). Tariffs come from Price List 2026 (JF-NP-CUST-MASTER-001);
   customers, orders and cash events below are synthetic. Only the rules that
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
  // JF-FIX-CUST-005: Partner Khusus on Beta (special price per item × service, no discount, no fallback).
  D.PARTNER_KHUSUS = ['MTR-001'];
  // JF-FIX-CUST-004 (CRA, M-1 as proposed): Partner category of the Beta demo partners. Applied once, after the seed,
  // as a migration (source 'migration'), so recorded orders keep their own prices.
  D.PARTNER_CATEGORY = { 'MTR-001': 'partner_khusus', 'MTR-002': 'partner20' };

  // Pengerjaan (speed): hours to the deadline per category.
  // Kiloan hours follow Price List 2026 (sheet Kiloan: 2 Days / <=24 Hours / 4-6 Hours -> 48 / 24 / 6).
  // Linen & garment hours are NOT in Price List 2026 (CD-12); 72 / 24 / 8 confirmed by the Owner on 2026-12-21 as the
  // service duration shown to customers (NP-JFRESH-CUST-ORDER-DETAIL-001).
  D.SPEEDS = {
    reg: { n: L('Reguler', 'Regular'), h: { linen: 72, garment: 72, kiloan: 48 } },
    oneday: { n: L('One Day', 'One Day'), h: { linen: 24, garment: 24, kiloan: 24 } },
    express: { n: L('Express', 'Express'), h: { linen: 8, garment: 8, kiloan: 6 } }
  };
  D.CATS = {
    linen: { n: L('Hospitality Linen Care', 'Hospitality Linen Care'), unit: 'pcs' },
    garment: { n: L('Guest Garment Care', 'Guest Garment Care'), unit: 'pcs' },
    kiloan: { n: L('Signature Kiloan Service', 'Signature Kiloan Service'), unit: 'kg' }
  };
  /* Menu & Tarif Master = Price List 2026 (Drive "Price List 2026.xlsx", sheets Linen, Clothing, Kiloan; read 11 Dec 2026).
     One master for the Cashier and the Customer Portal (JF-NP-CUST-MASTER-001 CSM-02).
     [code, category, name exactly as in the price list, reguler, one day, express]  (Rp) */
  D.PRICE_LIST = 'Price List 2026';
  D.ITEMS = [
    ['HLC-01', 'linen', 'Hand Towel / Handuk Tangan', 8000, 12000, 18000],
    ['HLC-02', 'linen', 'Face Towel / Handuk Wajah', 10000, 15000, 22000],
    ['HLC-03', 'linen', 'Foot Towel / Handuk Kaki', 10000, 15000, 22000],
    ['HLC-04', 'linen', 'Bath Towel / Handuk Mandi', 18000, 25000, 38000],
    ['HLC-05', 'linen', 'Pool Towel / Handuk Kolam', 22000, 30000, 45000],
    ['HLC-06', 'linen', 'Bath Mat / Keset Kamar Mandi', 15000, 22000, 32000],
    ['HLC-07', 'linen', 'Pillow Case / Sarung Bantal', 10000, 15000, 22000],
    ['HLC-08', 'linen', 'Single Bed Sheet / Sprei Single', 28000, 40000, 60000],
    ['HLC-09', 'linen', 'Double Bed Sheet / Sprei Double', 38000, 55000, 80000],
    ['HLC-10', 'linen', 'King Bed Sheet / Sprei King', 45000, 65000, 95000],
    ['HLC-11', 'linen', 'Single Duvet Cover / Cover Duvet Single', 45000, 65000, 95000],
    ['HLC-12', 'linen', 'King Duvet Cover / Cover Duvet King', 65000, 90000, 135000],
    ['HLC-13', 'linen', 'Blanket / Selimut', 65000, 90000, 135000],
    ['HLC-14', 'linen', 'Single Bed Cover / Bed Cover Single', 75000, 105000, 155000],
    ['HLC-15', 'linen', 'King Bed Cover / Bed Cover King', 110000, 150000, 225000],
    ['HLC-16', 'linen', 'Bathrobe / Jubah Mandi', 45000, 65000, 95000],
    ['HLC-17', 'linen', 'Kimono Robe / Kimono Mandi', 45000, 65000, 95000],
    ['HLC-18', 'linen', 'Dining Napkin / Serbet Makan', 7000, 10000, 15000],
    ['HLC-19', 'linen', 'Small Table Cloth / Taplak Meja Kecil', 35000, 50000, 75000],
    ['HLC-20', 'linen', 'Medium Table Cloth / Taplak Meja Sedang', 50000, 70000, 105000],
    ['HLC-21', 'linen', 'Large Table Cloth / Taplak Meja Besar', 65000, 90000, 135000],
    ['GGC-01', 'garment', 'Blouse / Blus', 30000, 40000, 60000],
    ['GGC-02', 'garment', 'Bra / Kutang / Bra', 15000, 20000, 30000],
    ['GGC-03', 'garment', 'Children Wear / Baju Anak', 20000, 30000, 45000],
    ['GGC-04', 'garment', 'Casual Dress / Dress Casual', 45000, 60000, 85000],
    ['GGC-05', 'garment', 'Evening Dress / Dress Formal', 75000, 100000, 150000],
    ['GGC-06', 'garment', 'Kimono / Kimono', 55000, 75000, 110000],
    ['GGC-07', 'garment', 'Handkerchief / Sapu Tangan', 10000, 15000, 20000],
    ['GGC-08', 'garment', 'Jacket / Jaket', 55000, 75000, 110000],
    ['GGC-09', 'garment', 'Short Jeans / Celana Jeans Pendek', 30000, 40000, 60000],
    ['GGC-10', 'garment', 'Long Jeans / Celana Jeans Panjang', 40000, 55000, 80000],
    ['GGC-11', 'garment', 'Safari Shirt / Baju Safari', 40000, 55000, 80000],
    ['GGC-12', 'garment', 'Sarong / Sarung', 25000, 35000, 50000],
    ['GGC-13', 'garment', 'Scarf / Selendang / Scarf', 20000, 30000, 45000],
    ['GGC-14', 'garment', 'Casual Shirt / Kemeja Casual', 25000, 35000, 50000],
    ['GGC-15', 'garment', 'Formal Shirt / Kemeja Formal', 30000, 40000, 60000],
    ['GGC-16', 'garment', 'Short Pants / Celana Pendek', 20000, 30000, 45000],
    ['GGC-17', 'garment', 'Skirt / Rok', 30000, 40000, 60000],
    ['GGC-18', 'garment', 'Socks / Kaos Kaki', 10000, 15000, 20000],
    ['GGC-19', 'garment', 'Sweater / Sweater / Pakaian Hangat', 45000, 60000, 85000],
    ['GGC-20', 'garment', 'T-Shirt / Kaos', 20000, 30000, 45000],
    ['GGC-21', 'garment', 'Trousers / Slacks / Celana Panjang Formal', 30000, 40000, 60000],
    ['GGC-22', 'garment', 'Underpants / Celana Dalam', 10000, 15000, 20000],
    ['GGC-23', 'garment', 'Undershirt / Singlet', 15000, 20000, 30000],
    ['GGC-24', 'garment', 'Vest / Rompi', 25000, 35000, 50000],
    ['GGC-25', 'garment', 'Shoes Cleaning / Cuci Sepatu', 150000, 200000, 300000],
    ['GGC-26', 'garment', 'Hoodie / Hoodie', 45000, 60000, 85000],
    ['GGC-27', 'garment', 'Polo Shirt / Kaos Polo', 25000, 35000, 50000],
    ['GGC-28', 'garment', 'Suit Set / Setelan Jas', 120000, 160000, 240000],
    ['GGC-29', 'garment', 'Sportswear / Pakaian Olahraga', 25000, 35000, 50000],
    ['GGC-30', 'garment', 'Swimwear / Pakaian Renang', 20000, 30000, 45000],
    ['GGC-31', 'garment', 'Kebaya / Kebaya', 85000, 120000, 180000]
,
    ['SKS-01', 'kiloan', 'Signature Care', 30000, 45000, 65000],
    ['KIL-STF', 'kiloan', 'Layanan Staff', 15000, 15000, 15000]
  ];
  /* Item names per language (Owner 2026-12-21, NP-JFRESH-CUST-ORDER-DETAIL-001): separate ID / EN columns for the
     Price List 2026 items, so screens never show "English / Indonesia" together. D.ITEMS keeps the price-list name
     unchanged (Cashier, receipts, stored orders). GGC-02/13/19/21 had three-part names: one name chosen per language. */
  D.ITEM_NAMES = {
    'HLC-01': ['Handuk Tangan', 'Hand Towel'],
    'HLC-02': ['Handuk Wajah', 'Face Towel'],
    'HLC-03': ['Handuk Kaki', 'Foot Towel'],
    'HLC-04': ['Handuk Mandi', 'Bath Towel'],
    'HLC-05': ['Handuk Kolam', 'Pool Towel'],
    'HLC-06': ['Keset Kamar Mandi', 'Bath Mat'],
    'HLC-07': ['Sarung Bantal', 'Pillow Case'],
    'HLC-08': ['Sprei Single', 'Single Bed Sheet'],
    'HLC-09': ['Sprei Double', 'Double Bed Sheet'],
    'HLC-10': ['Sprei King', 'King Bed Sheet'],
    'HLC-11': ['Cover Duvet Single', 'Single Duvet Cover'],
    'HLC-12': ['Cover Duvet King', 'King Duvet Cover'],
    'HLC-13': ['Selimut', 'Blanket'],
    'HLC-14': ['Bed Cover Single', 'Single Bed Cover'],
    'HLC-15': ['Bed Cover King', 'King Bed Cover'],
    'HLC-16': ['Jubah Mandi', 'Bathrobe'],
    'HLC-17': ['Kimono Mandi', 'Kimono Robe'],
    'HLC-18': ['Serbet Makan', 'Dining Napkin'],
    'HLC-19': ['Taplak Meja Kecil', 'Small Table Cloth'],
    'HLC-20': ['Taplak Meja Sedang', 'Medium Table Cloth'],
    'HLC-21': ['Taplak Meja Besar', 'Large Table Cloth'],
    'GGC-01': ['Blus', 'Blouse'],
    'GGC-02': ['Bra', 'Bra'],
    'GGC-03': ['Baju Anak', 'Children Wear'],
    'GGC-04': ['Dress Casual', 'Casual Dress'],
    'GGC-05': ['Dress Formal', 'Evening Dress'],
    'GGC-06': ['Kimono', 'Kimono'],
    'GGC-07': ['Sapu Tangan', 'Handkerchief'],
    'GGC-08': ['Jaket', 'Jacket'],
    'GGC-09': ['Celana Jeans Pendek', 'Short Jeans'],
    'GGC-10': ['Celana Jeans Panjang', 'Long Jeans'],
    'GGC-11': ['Baju Safari', 'Safari Shirt'],
    'GGC-12': ['Sarung', 'Sarong'],
    'GGC-13': ['Selendang', 'Scarf'],
    'GGC-14': ['Kemeja Casual', 'Casual Shirt'],
    'GGC-15': ['Kemeja Formal', 'Formal Shirt'],
    'GGC-16': ['Celana Pendek', 'Short Pants'],
    'GGC-17': ['Rok', 'Skirt'],
    'GGC-18': ['Kaos Kaki', 'Socks'],
    'GGC-19': ['Sweater', 'Sweater'],
    'GGC-20': ['Kaos', 'T-Shirt'],
    'GGC-21': ['Celana Panjang Formal', 'Trousers'],
    'GGC-22': ['Celana Dalam', 'Underpants'],
    'GGC-23': ['Singlet', 'Undershirt'],
    'GGC-24': ['Rompi', 'Vest'],
    'GGC-25': ['Cuci Sepatu', 'Shoes Cleaning'],
    'GGC-26': ['Hoodie', 'Hoodie'],
    'GGC-27': ['Kaos Polo', 'Polo Shirt'],
    'GGC-28': ['Setelan Jas', 'Suit Set'],
    'GGC-29': ['Pakaian Olahraga', 'Sportswear'],
    'GGC-30': ['Pakaian Renang', 'Swimwear'],
    'GGC-31': ['Kebaya', 'Kebaya']
  };
  // Signature Kiloan: the service name and estimate per speed (sheet Kiloan).
  D.KILOAN = { item: 'SKS-01', sn: { reg: 'Signature Regular Care', oneday: 'Signature One Day Care', express: 'Signature Express Care' }, est: { reg: '2 Days', oneday: '\u226424 Hours', express: '4\u20136 Hours' } };
  /* Tahap-1 example items ("harga contoh"). Kept INACTIVE so older POS orders keep their recorded lines and prices;
     they can no longer be chosen for new transactions (CUST-AC-13, CUST-AC-20). */
  D.LEGACY_ITEMS = [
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
    ['KIL-02', 'kiloan', 'Cuci Lipat', 18000, 25000, 36000]
  ];
  /* Daftar Cucian (Listing Soil) eligibility for Signature Kiloan (CD-10): NOT configured by the PIC yet.
     null = every active linen & garment item may be listed (provisional, reported as TBC). */
  D.SOIL_ELIGIBLE = null;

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
      disc: 10, comm: 5, termin: { kind: 'days', v: 14 }, remind: true, rates: { 'HLC-01|oneday': 11000, 'GGC-08|express': 100000, 'SKS-01|reg': 27000 } },
    { id: 'MTR-002', type: 'mitra', n: 'Ubud Yoga Retreat', wa: '081238001302', outlet: 'PL-01', pic: 'Pak Ketut',
      disc: 5, comm: 3, termin: { kind: 'date', v: 25 }, remind: false, rates: {} },
    { id: 'STF-061', type: 'staf', n: 'Putu Rahayu', wa: '081238001161', outlet: 'PL-01', emp: 'EMP-061', unit: 'JFRESH Laundry · Operasional', status: 'active' },
    { id: 'STF-063', type: 'staf', n: 'Gede Wira', wa: '081238001163', outlet: 'PL-01', emp: 'EMP-063', unit: 'JFRESH Laundry · Logistik', status: 'active' },
    { id: 'STF-201', type: 'staf', n: 'Komang Sutrisna', wa: '081238001221', outlet: 'PL-02', emp: 'EMP-201', unit: 'Kantor Pusat Jaens Enterprises', status: 'active' },
    { id: 'STF-060', type: 'staf', n: 'Nyoman Sudarsa', wa: '081238001160', outlet: 'PL-01', emp: 'EMP-060', unit: 'JFRESH Laundry · Operasional', status: 'inactive' }
  ];

  // Seed orders. d = day offset, h = hour. lines: [item, qty, speed]. pay: [[kind, method, amount|'all', dOffset?]]
  // st: diterima · diproses · qc · siap · diserahkan
  D.ORDERS = [
    { d: -6, h: 9, cus: 'CUS-001', outlet: 'PL-01', lines: [['SKS-01', 4.5, 'reg']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -6, h: 11, cus: 'MTR-001', outlet: 'PL-01', lines: [['HLC-10', 12, 'reg'], ['HLC-04', 20, 'reg']], st: 'diserahkan', pay: [], terms: 'later' },
    { d: -5, h: 10, cus: 'CUS-010', outlet: 'PL-01', lines: [['GGC-14', 4, 'reg'], ['GGC-04', 1, 'oneday']], st: 'diserahkan', pay: [['lunas', 'qris', 'all']] },
    { d: -4, h: 14, cus: 'MTR-002', outlet: 'PL-01', lines: [['SKS-01', 18, 'reg']], st: 'diserahkan', pay: [['dp', 'transfer', 150000]], terms: 'later' },
    { d: -3, h: 9, cus: 'STF-061', outlet: 'PL-01', lines: [['KIL-STF', 3, 'reg']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -3, h: 16, cus: 'MTR-001', outlet: 'PL-01', lines: [['HLC-08', 10, 'reg'], ['HLC-19', 6, 'reg']], st: 'diserahkan', pay: [], terms: 'later' },
    { d: -2, h: 10, cus: 'CUS-003', outlet: 'PL-01', lines: [['GGC-14', 3, 'express'], ['GGC-21', 2, 'express']], st: 'diserahkan', pay: [['lunas', 'cash', 'all']] },
    { d: -1, h: 9, cus: 'CUS-002', outlet: 'PL-01', lines: [['SKS-01', 6, 'reg']], st: 'siap', pay: [['dp', 'cash', 50000]] },
    { d: -1, h: 13, cus: 'CUS-011', outlet: 'PL-01', lines: [['SKS-01', 5, 'reg']], st: 'qc', pay: [['lunas', 'transfer', 'all']] },
    { d: -1, h: 15, cus: 'MTR-001', outlet: 'PL-01', lines: [['HLC-10', 8, 'oneday']], st: 'siap', pay: [], terms: 'later' },
    { d: 0, h: 8, cus: 'CUS-001', outlet: 'PL-01', lines: [['GGC-28', 1, 'reg'], ['GGC-31', 1, 'reg']], st: 'diproses', pay: [['dp', 'cash', 50000]] },
    { d: 0, h: 9, cus: 'STF-063', outlet: 'PL-01', lines: [['KIL-STF', 2.5, 'reg']], st: 'diterima', pay: [] },
    { d: 0, h: 9, cus: 'CUS-010', outlet: 'PL-01', lines: [['SKS-01', 3, 'oneday']], st: 'diterima', pay: [['lunas', 'qris', 'all']] },
    { d: -2, h: 11, cus: 'CUS-004', outlet: 'PL-02', lines: [['SKS-01', 4, 'reg']], st: 'siap', pay: [['lunas', 'cash', 'all']] },
    { d: 0, h: 10, cus: 'CUS-012', outlet: 'PL-02', lines: [['GGC-04', 2, 'reg']], st: 'diterima', pay: [['lunas', 'qris', 'all']] }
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
