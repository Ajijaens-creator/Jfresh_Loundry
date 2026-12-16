/* ==========================================================================
   JFRESH OS — Storage & Staging engine · JF-IMP-PROD-001 v2.2 (NV-P14), demo, Beta only.
   Master NP Production v2.2 Section 22 and BR-84..BR-106.

   Packages handed from Packing (JFPROD handover t3stg, JF-FIX-PROD-005) can be put
   away on a rack, moved, retrieved, returned to a rack and, after an issue
   report, sent back to QC with Admin/Supervisor authorization.

   ADDITIVE and DEMO ONLY:
   - Data lives in this browser (localStorage jfos-stg-v1). Nothing is sent to a
     server; the shared cloud database is not touched.
   - The Production engine is only read (packages, labels, clock). Batch stages,
     quantities and handovers are not changed here.
   - Racks, capacities and the seeded stored packages are EXAMPLES. The real rack
     list, capacity measurement, warning/blocking policy, Return to Rack authority,
     reminder lead time/frequency and aging after Return to Rack are TBC
     (Section 40). Capacity therefore only warns, never blocks.
   - Records and history are never deleted.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en === undefined ? id : en]; }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function by(arr, k, v) { for (var i = 0; i < (arr || []).length; i++) if (arr[i][k] === v) return arr[i]; return null; }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function uniq(a) { return (a || []).filter(function (x, i, arr) { return x && arr.indexOf(x) === i; }); }

  var M = { version: 'JF-IMP-PROD-001 v2.2 NV-P14', KEY: 'jfos-stg-v1', C: null, X: null, PR: null };

  M.PERMS = {
    'stg.view': L('Penyimpanan & Persiapan: lihat rak, paket tersimpan, umur simpan dan riwayat', 'Storage & Staging: view racks, stored packages, aging and history'),
    'stg.move': L('Penyimpanan & Persiapan: Simpan ke Rak, Ambil dari Rak, Pindah Rak, Kembali ke Rak', 'Storage & Staging: put away, retrieval, rack transfer, return to rack'),
    'stg.issue': L('Penyimpanan & Persiapan: laporkan masalah QC paket tersimpan', 'Storage & Staging: report a QC issue on a stored package'),
    'stg.qc': L('Penyimpanan & Persiapan: otorisasi Kembali ke QC paket tersimpan', 'Storage & Staging: authorize return to QC of a stored package'),
    'stg.rack': L('Penyimpanan & Persiapan: kelola Master Rak', 'Storage & Staging: manage the rack master'),
    'stg.label': L('Penyimpanan & Persiapan: cetak ulang label paket (Label Reprint)', 'Storage & Staging: reprint package labels')
  };
  // Section 22 / Section 28: Production puts away, retrieves, transfers and reports. Admin & Supervisor also
  // manage the rack master and authorize Return to QC. There is no Admin Outlet role yet, so Supervisor and
  // Operations Manager hold those actions in the demo. Owner can look.
  M.ROLE_PERMS = {
    production: ['stg.view', 'stg.move', 'stg.issue'],
    supervisor: ['stg.view', 'stg.move', 'stg.issue', 'stg.qc', 'stg.rack', 'stg.label'],
    opsmgr: ['stg.view', 'stg.move', 'stg.issue', 'stg.qc', 'stg.rack', 'stg.label'],
    owner: ['stg.view']
  };
  // JF-FIX-PROD-005: only packages with a valid Packing → Storage & Staging handover (JFPROD t3stg) wait for
  // Put Away. A package of a Direct Handover (to the driver) or of a legacy Siap Kirim batch never shows here,
  // so one package is never both on a rack and with the driver. Batch stages that can hold such packages:
  M.ELIGIBLE = ['packed', 'stg'];

  M.MSG = {
    noperm: L('Anda tidak memiliki izin untuk tindakan ini.', 'You do not have permission for this action.'),
    reason: L('Alasan wajib diisi.', 'A reason is required.'),
    notfound: L('Data tidak ditemukan.', 'Record not found.'),
    pick: L('Pilih minimal satu paket.', 'Pick at least one package.'),
    rack: L('Pilih rak tujuan yang aktif.', 'Choose an active destination rack.'),
    notEligible: L('Paket belum lulus QC dan Pengemasan, atau sudah tersimpan.', 'The package has not passed QC and packing, or is already stored.'),
    notStored: L('Paket tidak sedang tersimpan di rak.', 'The package is not stored on a rack.'),
    notRetrieved: L('Paket tidak sedang dalam status diambil dari rak.', 'The package is not in the retrieved state.'),
    sameRack: L('Rak tujuan sama dengan rak sekarang.', 'The destination is the current rack.'),
    rackInUse: L('Rak masih berisi paket aktif. Pindahkan paketnya dulu.', 'The rack still holds active packages. Move them first.'),
    codeTaken: L('Kode rak sudah dipakai di plant ini.', 'The rack code is already used in this plant.'),
    scope: L('Paket atau rak di luar lokasi kerja Anda.', 'Package or rack outside your work location.'),
    plant: L('Paket dan rak harus berada di plant yang sama.', 'Package and rack must be in the same plant.')
  };
  function singleRackMsg(code, ord) { return L('Pesanan ' + ord + ' masih punya paket di rak ' + code + '. Paket tambahan wajib disimpan di rak yang sama (Single Aturan Rak, BR-88).', 'Order ' + ord + ' still has packages on rack ' + code + '. Extra packages must go to the same rack (Single Rack Rule, BR-88).'); }

  /* ---------- Seed (examples) ---------- */
  function rack(id, code, plant, outlet, brand, cap, dim, note) { return { id: id, code: code, n: 'Rak ' + code, plant: plant, outlet: outlet, brand: brand, dim: dim, cap: cap, st: 'active', note: note || '', demo: true }; }
  function seed() {
    return {
      v: 1,
      racks: [
        rack('RK-001', 'A-01', 'PL-01', 'JF-001', 'JF', 12, '120 × 60 × 180 cm', 'Dekat area packing'),
        rack('RK-002', 'A-02', 'PL-01', 'JF-001', 'JF', 12, '120 × 60 × 180 cm'),
        rack('RK-003', 'A-03', 'PL-01', 'JF-001', 'JF', 12, '120 × 60 × 180 cm'),
        rack('RK-004', 'B-01', 'PL-01', 'JF-001', 'JF', 8, '90 × 60 × 180 cm', 'Paket besar'),
        rack('RK-005', 'B-02', 'PL-01', 'JF-001', 'JF', 8, '90 × 60 × 180 cm'),
        rack('RK-006', 'C-01', 'PL-01', 'JF-001', 'JF', 6, '90 × 45 × 150 cm', 'Dekat pintu keluar (staging)'),
        rack('RK-007', 'A-01', 'PL-02', 'JF-002', 'JF', 10, '120 × 60 × 180 cm'),
        rack('RK-008', 'A-02', 'PL-02', 'JF-002', 'JF', 10, '120 × 60 × 180 cm')
      ],
      // Example packages from earlier days, already stored (not from the Production seed).
      pkgs: [
        sp('PKG-2610-090-01', 'B-2610-090', 'ORD-2610-090', 'CL-01', 'Grand Vista Hotel', 'Grand Vista · Tower A', 30, 12.4, '2026-10-06 15:00–16:00', 'RK-001', '2026-10-05T15:20:00.000Z'),
        sp('PKG-2610-090-02', 'B-2610-090', 'ORD-2610-090', 'CL-01', 'Grand Vista Hotel', 'Grand Vista · Tower A', 28, 11.9, '2026-10-06 15:00–16:00', 'RK-001', '2026-10-05T15:22:00.000Z'),
        sp('PKG-2610-091-01', 'B-2610-091', 'ORD-2610-091', 'CL-02', 'The Santai Hotel', 'The Santai · Main', 40, 15.2, '2026-10-06 17:00–18:00', 'RK-001', '2026-10-05T17:05:00.000Z'),
        sp('PKG-2610-092-01', 'B-2610-092', 'ORD-2610-092', 'CL-04', 'Oceanview Villa', 'Oceanview · Villas', 22, 9.1, '2026-10-05 10:00–11:00', 'RK-004', '2026-10-04T16:40:00.000Z'),
        sp('PKG-2610-092-02', 'B-2610-092', 'ORD-2610-092', 'CL-04', 'Oceanview Villa', 'Oceanview · Villas', 20, 8.6, '2026-10-05 10:00–11:00', 'RK-004', '2026-10-04T16:42:00.000Z'),
        sp('PKG-2610-092-03', 'B-2610-092', 'ORD-2610-092', 'CL-04', 'Oceanview Villa', 'Oceanview · Villas', 18, 7.8, '2026-10-05 10:00–11:00', 'RK-004', '2026-10-04T16:45:00.000Z')
      ],
      issues: [],
      hist: [],
      seq: 0
    };
  }
  function sp(id, batch, ord, cl, clN, propN, qty, kg, sched, rackId, at) {
    return { id: id, batch: batch, ord: ord, cl: cl, clN: clN, propN: propN, qty: qty, kg: kg, sched: sched, plant: 'PL-01', st: 'stored', rack: rackId, storedAt: at, lastAt: at, src: 'seed', qcIssue: null };
  }

  /* ---------- Store ---------- */
  var mem = {}, st = null, ls = null, clock = null;
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfs', '1'); ls.removeItem('__jfs'); } } catch (e) { ls = null; }
  function S() {
    if (st) return st;
    var raw = null;
    try { raw = ls ? ls.getItem(M.KEY) : mem[M.KEY]; } catch (e) { raw = null; }
    try { st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
    if (!st || st.v !== 1) st = seed();
    return st;
  }
  function save() { try { var s = JSON.stringify(S()); if (ls) ls.setItem(M.KEY, s); else mem[M.KEY] = s; } catch (e) {} }
  M.state = function () { return clone(S()); };
  M._reset = function () { st = seed(); save(); };
  M._setClock = function (fn) { clock = fn || null; };
  // Same (simulated) clock as Production so aging and schedules line up with the demo day.
  function nowMs() { return clock ? clock() : (M.PR && M.PR.now ? M.PR.now() : Date.now()); }
  M.now = nowMs;
  function nowIso() { return new Date(nowMs()).toISOString(); }

  /* ---------- Helpers ---------- */
  function can(ctx, p) { return !!(ctx && ctx.ok !== false && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  M.can = can;
  function deny() { return { ok: false, code: 'noperm', msg: M.MSG.noperm }; }
  function bad(code, msg, extra) { return Object.assign({ ok: false, code: code, msg: msg || M.MSG.notfound }, extra || {}); }
  function actor(ctx) { return { id: ctx && (ctx.employee ? ctx.employee.id : ctx.uid) || 'system', n: ctx && (ctx.fullName || ctx.name) || 'Sistem' }; }
  function inScope(ctx, plant) { if (!ctx) return false; var all = M.X && M.X.ALL; if (ctx.plant === all || ctx.allPlants) return true; return (ctx.plants || []).indexOf(plant) >= 0; }
  // Section 22 audit fields: package, order, quantity, from, to, actor, time, reason.
  function hist(ctx, ev, p, from, to, reason, extra) {
    var s = S(); s.seq += 1;
    s.hist.unshift(Object.assign({ id: 'STGH-' + String(s.seq).padStart(5, '0'), at: nowIso(), ev: ev, pkg: p ? p.id : null, ord: p ? p.ord : null, qty: p ? p.qty : null,
      from: from || null, to: to || null, actor: actor(ctx), reason: txt(reason) }, extra || {}));
  }
  function rackById(id) { return by(S().racks, 'id', id); }
  function active(p) { return p.st === 'stored'; }
  function rackCode(id) { var r = rackById(id); return r ? r.code : id; }

  /* ---------- Production packages (read only) ---------- */
  function prodPackages() {
    var PR = M.PR; if (!PR || !PR.stgPackages) return [];
    var out = [];
    PR.stgPackages().forEach(function (x) {
      var b = x.b, pk = x.pk, h = x.ho;
      // The package sits at the plant where it was produced (JFPROD recordOf), not the client's home plant.
      var rec = PR.recordOf ? PR.recordOf(b.id) : null, plant = rec && rec.plant || 'PL-01';
      var lb = PR.label(b, pk), ord = lb.ord && lb.ord !== '—' ? lb.ord : b.id;
      out.push({ id: pk.id, batch: b.id, ord: ord, cl: b.cl, clN: lb.cl, propN: lb.prop, qty: pk.qty, kg: pk.kg, sched: lb.date, plant: plant, src: 'prod', stage: b.stage,
        ho: pk.ho, hoAt: h ? h.at : pk.hoAt || null, sender: h ? h.sender : null });
    });
    return out;
  }
  // Waiting Put Away: packed in Production (QC passed, packing saved) and never put away.
  M.waiting = function (ctx) {
    var s = S();
    return prodPackages().filter(function (p) { return !by(s.pkgs, 'id', p.id) && inScope(ctx, p.plant); });
  };
  M.pkg = function (id) { return clone(by(S().pkgs, 'id', id)); };
  /* ---------- Package identification (BR-94, BR-100) ----------
     One package record, one stable Package ID. The QR Code and the barcode are two encodings of the same ID,
     never two records: QR = JFRESH|PKG|<id>|<batch>|<order>, barcode (Code 128) = <id>. */
  M.qr = function (p) { return 'JFRESH|PKG|' + p.id + '|' + (p.batch || '-') + '|' + (p.ord || '-'); };
  M.barcode = function (p) { return p.id; };
  M.resolveCode = function (code) {
    code = txt(code); var m = /^JFRESH\|PKG\|([^|]+)/.exec(code), id = m ? m[1] : code.toUpperCase();
    return by(S().pkgs, 'id', id) ? id : (prodPackages().some(function (p) { return p.id === id; }) ? id : null);
  };
  M.pkgs = function (ctx, f) {
    f = f || {}; var q = txt(f.q).toLowerCase(), rid;
    // A scanned QR string matches exactly one package; anything else is a free-text search.
    if (/^jfresh\|pkg\|/.test(q)) { rid = M.resolveCode(f.q) || '__none'; q = ''; }
    return clone(S().pkgs.filter(function (p) {
      if (!inScope(ctx, p.plant)) return false;
      if (f.st && [].concat(f.st).indexOf(p.st) < 0) return false;
      if (f.rack && p.rack !== f.rack) return false;
      if (f.ord && p.ord !== f.ord) return false;
      if (rid && p.id !== rid) return false;
      if (q) { var r = rackById(p.rack); var hay = [p.id, p.ord, p.batch, p.clN, p.propN, r ? r.code : '', 'JFRESH|PKG|' + p.id].join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    }));
  };
  // Single Rack Rule (BR-88): the rack that still holds active packages of this order, or null.
  M.orderRack = function (ord) { var p = S().pkgs.filter(function (x) { return x.ord === ord && active(x); })[0]; return p ? p.rack : null; };
  M.racks = function (ctx, f) {
    f = f || {};
    return clone(S().racks.filter(function (r) { return inScope(ctx, r.plant) && (!f.active || r.st === 'active') && (!f.plant || r.plant === f.plant); }));
  };
  M.rack = function (id) { return clone(rackById(id)); };
  M.occupancy = function (id) {
    var list = S().pkgs.filter(function (p) { return p.rack === id && active(p); }), r = rackById(id);
    return { pkgs: list.length, qty: list.reduce(function (s0, p) { return s0 + p.qty; }, 0), orders: uniq(list.map(function (p) { return p.ord; })).length, clients: uniq(list.map(function (p) { return p.cl; })).length, cap: r ? r.cap : 0, over: r ? list.length > r.cap : false };
  };
  M.agingH = function (p) { return Math.max(0, Math.round((nowMs() - Date.parse(p.storedAt)) / 36e5)); };
  // Orders currently stored, grouped (Storage Aging, Section 22 J).
  M.orders = function (ctx) {
    var g = {};
    M.pkgs(ctx, { st: ['stored', 'retrieved'] }).forEach(function (p) {
      var o = g[p.ord] || (g[p.ord] = { ord: p.ord, cl: p.cl, clN: p.clN, propN: p.propN, sched: p.sched, rack: null, stored: 0, retrieved: 0, qty: 0, since: p.storedAt, plant: p.plant, pkgs: [] });
      o.pkgs.push(p.id);
      if (p.st === 'stored') { o.stored += 1; o.qty += p.qty; o.rack = p.rack; }
      else o.retrieved += 1;
      if (Date.parse(p.storedAt) < Date.parse(o.since)) o.since = p.storedAt;
    });
    return Object.keys(g).map(function (k) { var o = g[k]; o.agingH = Math.max(0, Math.round((nowMs() - Date.parse(o.since)) / 36e5)); return o; }).sort(function (a, b) { return Date.parse(a.since) - Date.parse(b.since); });
  };
  // Storage reminder follows the pickup/delivery schedule (BR-102). No fixed 24/48/72 h threshold.
  // Lead time, channel and repeat interval are TBC: nothing is sent, only the schedule state is shown.
  // Demo times are plant wall-clock strings; like JFPROD (ms()), they are read as UTC so they match PR.now().
  function schedMs(sched) { var m = /^(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?/.exec(sched || ''); return m ? Date.parse(m[1] + 'T' + (m[2] || '23:59') + ':00Z') : NaN; }
  M.reminders = function (ctx) {
    var now = nowMs(), day = new Date(now).toISOString().slice(0, 10);
    return M.orders(ctx).filter(function (o) { return o.stored > 0; }).map(function (o) {
      var t = schedMs(o.sched), state = isNaN(t) ? 'nosched' : t < now ? 'overdue' : (o.sched || '').slice(0, 10) === day ? 'today' : 'scheduled';
      return Object.assign(o, { state: state });
    }).sort(function (a, b) { var r = { overdue: 0, today: 1, nosched: 2, scheduled: 3 }; return r[a.state] - r[b.state]; });
  };
  M.summary = function (ctx) {
    var s = M.pkgs(ctx, {}), racks = M.racks(ctx, { active: true });
    return {
      waiting: M.waiting(ctx).length,
      stored: s.filter(active).length,
      storedQty: s.filter(active).reduce(function (a, p) { return a + p.qty; }, 0),
      orders: uniq(s.filter(active).map(function (p) { return p.ord; })).length,
      retrieved: s.filter(function (p) { return p.st === 'retrieved'; }).length,
      qcReturn: s.filter(function (p) { return p.st === 'qc_return'; }).length,
      issues: M.issues(ctx, { open: true }).length,
      racksUsed: racks.filter(function (r) { return M.occupancy(r.id).pkgs > 0; }).length,
      racks: racks.length,
      over: racks.filter(function (r) { return M.occupancy(r.id).over; }).length,
      due: M.reminders(ctx).filter(function (o) { return o.state === 'overdue' || o.state === 'today'; }).length
    };
  };
  M.history = function (ctx, f) {
    f = f || {};
    return clone(S().hist.filter(function (h) { var p = h.pkg ? by(S().pkgs, 'id', h.pkg) : null; return (!p || inScope(ctx, p.plant)) && (!f.ord || h.ord === f.ord) && (!f.pkg || h.pkg === f.pkg); }));
  };
  M.issues = function (ctx, f) {
    f = f || {};
    return clone(S().issues.filter(function (i) { var p = by(S().pkgs, 'id', i.pkg); return (!p || inScope(ctx, p.plant)) && (!f.open || i.st === 'reported'); }));
  };

  /* ---------- Capacity (warning only, policy TBC) ---------- */
  function capWarn(rackId, adding) {
    var r = rackById(rackId), o = M.occupancy(rackId);
    return r && o.pkgs + adding > r.cap ? L('Rak ' + r.code + ' melewati kapasitas contoh (' + (o.pkgs + adding) + '/' + r.cap + ' paket). Hanya peringatan: kebijakan blokir masih TBC.', 'Rack ' + r.code + ' goes over its example capacity (' + (o.pkgs + adding) + '/' + r.cap + ' packages). Warning only: the blocking policy is TBC.') : null;
  }
  function checkRack(ctx, rackId, plant) {
    var r = rackById(rackId);
    if (!r || r.st !== 'active') return bad('rack', M.MSG.rack);
    if (!inScope(ctx, r.plant)) return bad('scope', M.MSG.scope);
    if (plant && r.plant !== plant) return bad('plant', M.MSG.plant);
    return null;
  }
  // Every package of one order goes to one rack: the rack the order already uses, if any.
  function singleRack(ords, rackId) {
    for (var i = 0; i < ords.length; i++) { var cur = M.orderRack(ords[i]); if (cur && cur !== rackId) return bad('single', singleRackMsg(rackCode(cur), ords[i]), { rack: cur, ord: ords[i] }); }
    return null;
  }

  /* ---------- B. Put Away ---------- */
  M.putAway = function (ctx, ids, rackId) {
    if (!can(ctx, 'stg.move')) return deny();
    ids = uniq([].concat(ids || [])); if (!ids.length) return bad('pick', M.MSG.pick);
    var wait = M.waiting(ctx), list = [];
    for (var i = 0; i < ids.length; i++) { var w = by(wait, 'id', ids[i]); if (!w) return bad('eligible', M.MSG.notEligible, { pkg: ids[i] }); list.push(w); }
    var plants = uniq(list.map(function (p) { return p.plant; }));
    var e = checkRack(ctx, rackId, plants.length === 1 ? plants[0] : '__mixed'); if (e) return e;
    e = singleRack(uniq(list.map(function (p) { return p.ord; })), rackId); if (e) return e;
    var warn = capWarn(rackId, list.length), at = nowIso(), s = S();
    list.forEach(function (w) {
      var p = { id: w.id, batch: w.batch, ord: w.ord, cl: w.cl, clN: w.clN, propN: w.propN, qty: w.qty, kg: w.kg, sched: w.sched, plant: w.plant, st: 'stored', rack: rackId, storedAt: at, lastAt: at, src: 'prod', qcIssue: null, ho: w.ho || null };
      s.pkgs.push(p); hist(ctx, 'PUTAWAY', p, null, rackId, '', w.ho ? { ho: w.ho } : null);
    });
    // Stored is recorded only now (rack assignment done); the Packing → Storage handover is received here.
    if (M.PR && M.PR.stgReceived) M.PR.stgReceived(ctx, list.map(function (w) { return w.id; }));
    save(); return { ok: true, n: list.length, rack: rackId, warn: warn };
  };

  /* ---------- G. Retrieval (not Customer Receipt, BR-96) ---------- */
  M.retrieve = function (ctx, ids, reason) {
    if (!can(ctx, 'stg.move')) return deny();
    ids = uniq([].concat(ids || [])); if (!ids.length) return bad('pick', M.MSG.pick);
    var s = S(), list = [];
    for (var i = 0; i < ids.length; i++) { var p = by(s.pkgs, 'id', ids[i]); if (!p || p.st !== 'stored') return bad('state', M.MSG.notStored, { pkg: ids[i] }); if (!inScope(ctx, p.plant)) return bad('scope', M.MSG.scope); list.push(p); }
    var at = nowIso();
    list.forEach(function (p) { var from = p.rack; p.st = 'retrieved'; p.lastRack = from; p.rack = null; p.lastAt = at; hist(ctx, 'RETRIEVE', p, from, null, reason); });
    save(); return { ok: true, n: list.length };
  };

  /* ---------- H. Return to Rack (handover not completed, BR-104/105) ---------- */
  M.returnToRack = function (ctx, ids, rackId, reason) {
    if (!can(ctx, 'stg.move')) return deny();
    if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    ids = uniq([].concat(ids || [])); if (!ids.length) return bad('pick', M.MSG.pick);
    var s = S(), list = [];
    for (var i = 0; i < ids.length; i++) { var p = by(s.pkgs, 'id', ids[i]); if (!p || p.st !== 'retrieved') return bad('state', M.MSG.notRetrieved, { pkg: ids[i] }); if (!inScope(ctx, p.plant)) return bad('scope', M.MSG.scope); list.push(p); }
    var e = checkRack(ctx, rackId, list[0].plant); if (e) return e;
    e = singleRack(uniq(list.map(function (p) { return p.ord; })), rackId); if (e) return e;
    var warn = capWarn(rackId, list.length), at = nowIso();
    // Aging after Return to Rack is TBC: the original storedAt is kept (not reset).
    list.forEach(function (p) { p.st = 'stored'; p.rack = rackId; p.lastAt = at; hist(ctx, 'RETURN_RACK', p, null, rackId, reason); });
    save(); return { ok: true, n: list.length, rack: rackId, warn: warn };
  };

  /* ---------- F. Rack Transfer (whole order, keeps original aging) ---------- */
  M.transfer = function (ctx, ord, rackId, reason) {
    if (!can(ctx, 'stg.move')) return deny();
    if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    var s = S(), list = s.pkgs.filter(function (p) { return p.ord === ord && active(p); });
    if (!list.length) return bad('state', M.MSG.notStored);
    if (!inScope(ctx, list[0].plant)) return bad('scope', M.MSG.scope);
    if (list[0].rack === rackId) return bad('same', M.MSG.sameRack);
    var e = checkRack(ctx, rackId, list[0].plant); if (e) return e;
    var warn = capWarn(rackId, list.length), at = nowIso();
    list.forEach(function (p) { var from = p.rack; p.rack = rackId; p.lastAt = at; hist(ctx, 'TRANSFER', p, from, rackId, reason); });
    save(); return { ok: true, n: list.length, rack: rackId, warn: warn };
  };

  /* ---------- I. Stored Package QC Issue (BR-106) ---------- */
  M.reportQc = function (ctx, id, note) {
    if (!can(ctx, 'stg.issue')) return deny();
    if (txt(note).length < 3) return bad('reason', L('Jelaskan masalahnya.', 'Describe the issue.'));
    var s = S(), p = by(s.pkgs, 'id', id); if (!p || p.st !== 'stored') return bad('state', M.MSG.notStored);
    if (!inScope(ctx, p.plant)) return bad('scope', M.MSG.scope);
    if (p.qcIssue) return bad('open', L('Paket ini sudah punya laporan QC yang menunggu.', 'This package already has a pending QC report.'));
    s.seq += 1; var i = { id: 'STGI-' + String(s.seq).padStart(4, '0'), pkg: p.id, ord: p.ord, note: txt(note), st: 'reported', by: actor(ctx), at: nowIso(), dec: null };
    s.issues.unshift(i); p.qcIssue = i.id; hist(ctx, 'QC_REPORT', p, p.rack, null, note, { issue: i.id });
    save(); return { ok: true, issue: clone(i) };
  };
  M.decideQc = function (ctx, issueId, approve, reason) {
    if (!can(ctx, 'stg.qc')) return deny();
    if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    var s = S(), i = by(s.issues, 'id', issueId); if (!i || i.st !== 'reported') return bad('state', M.MSG.notfound);
    var p = by(s.pkgs, 'id', i.pkg); if (p && !inScope(ctx, p.plant)) return bad('scope', M.MSG.scope);
    i.st = approve ? 'qc' : 'rejected'; i.dec = { by: actor(ctx), at: nowIso(), reason: txt(reason) };
    if (p) {
      p.qcIssue = null;
      // Return to QC: the package leaves the rack and is no longer available for handover. QC, packing and storage history stay.
      if (approve) { var from = p.rack; p.st = 'qc_return'; p.lastRack = from; p.rack = null; p.lastAt = i.dec.at; hist(ctx, 'QC_RETURN', p, from, null, reason, { issue: i.id }); }
      else hist(ctx, 'QC_REJECT', p, p.rack, null, reason, { issue: i.id });
    }
    save(); return { ok: true, issue: clone(i) };
  };

  /* ---------- Label Reprint (BR-101, Admin & Supervisor) ----------
     Reprint keeps the same Package ID and adds no output (Section 36). Initial label printing authority is TBC. */
  M.reprint = function (ctx, id, reason) {
    if (!can(ctx, 'stg.label')) return deny();
    if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    var p = by(S().pkgs, 'id', id); if (!p) return bad('notfound');
    if (!inScope(ctx, p.plant)) return bad('scope', M.MSG.scope);
    p.prints = (p.prints || 0) + 1; hist(ctx, 'LABEL_REPRINT', p, p.rack, p.rack, reason, { n: p.prints });
    save(); return { ok: true, prints: p.prints, qr: M.qr(p), barcode: M.barcode(p) };
  };

  /* ---------- A. Rack Master (Admin & Supervisor) ---------- */
  M.saveRack = function (ctx, f, reason) {
    if (!can(ctx, 'stg.rack')) return deny();
    f = f || {}; if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    var s = S(), code = txt(f.code).toUpperCase(), cap = Math.round(+f.cap), plant = f.plant;
    if (!/^[A-Z0-9][A-Z0-9-]{1,9}$/.test(code)) return bad('code', L('Isi kode rak, cth. A-04.', 'Enter a rack code, e.g. A-04.'));
    if (!(cap >= 1 && cap <= 500)) return bad('cap', L('Isi kapasitas 1–500 paket.', 'Enter a capacity of 1–500 packages.'));
    var cur = f.id ? rackById(f.id) : null; if (f.id && !cur) return bad('notfound');
    plant = cur ? cur.plant : plant; if (!plant || !inScope(ctx, plant)) return bad('scope', M.MSG.scope);
    if (s.racks.some(function (r) { return r.plant === plant && r.code === code && r.id !== f.id; })) return bad('code', M.MSG.codeTaken);
    if (cur && cur.code !== code && M.occupancy(cur.id).pkgs) return bad('inuse', M.MSG.rackInUse);
    var before = clone(cur), id = cur ? cur.id : 'RK-' + String(s.racks.length + 1).padStart(3, '0');
    var r = cur || { id: id, plant: plant, outlet: f.outlet || null, brand: f.brand || null, st: 'active', demo: false };
    r.code = code; r.n = txt(f.n) || 'Rak ' + code; r.dim = txt(f.dim); r.cap = cap; r.note = txt(f.note);
    if (!cur) s.racks.push(r);
    hist(ctx, cur ? 'RACK_EDIT' : 'RACK_CREATE', null, null, r.id, reason, { before: before, after: clone(r) });
    save(); return { ok: true, rack: clone(r) };
  };
  M.setRackActive = function (ctx, id, on, reason) {
    if (!can(ctx, 'stg.rack')) return deny();
    if (txt(reason).length < 3) return bad('reason', M.MSG.reason);
    var r = rackById(id); if (!r) return bad('notfound');
    if (!inScope(ctx, r.plant)) return bad('scope', M.MSG.scope);
    if (!on && M.occupancy(id).pkgs) return bad('inuse', M.MSG.rackInUse);
    r.st = on ? 'active' : 'inactive'; hist(ctx, on ? 'RACK_ON' : 'RACK_OFF', null, null, id, reason);
    save(); return { ok: true };
  };

  /* ---------- Screen + install ---------- */
  M.SCREENS = [
    { id: 'STG-001', n: L('Penyimpanan & Persiapan', 'Storage & Staging'), a: 'T02', p: 'stg.view', np: 'JF-NP-PROD-001', nv: 'NV-P14', icon: 'layers', dom: 'prd', lvl: 2, nb: [], bf: [], aud: [],
      pur: L('Rak, Simpan ke Rak, Ambil dari Rak, Pindah Rak, Kembali ke Rak, Kembali ke QC, umur simpan, pengingat dan riwayat penyimpanan paket.', 'Racks, put away, retrieval, rack transfer, return to rack, return to QC, aging, reminders and storage history.'),
      emp: L('Belum ada paket tersimpan.', 'No stored packages yet.'), err: L('Data penyimpanan belum berhasil dimuat. Coba lagi.', 'Storage data could not be loaded. Try again.'), warn: L('Perlu perhatian.', 'Needs attention.'), ok: L('Tersimpan.', 'Saved.') }
  ];
  M.NAV = { k: 'stg', l: L('Penyimpanan & Persiapan', 'Storage & Staging'), i: 'layers', s: 'STG-001' };
  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  function applyPerms(C, X) {
    Object.keys(M.ROLE_PERMS).forEach(function (r) {
      var cr = C.ROLES[r], xr = X && X.ROLES[r];
      if (cr) addP(cr.perms = cr.perms || [], M.ROLE_PERMS[r]);
      if (xr && xr.perms) addP(xr.perms, M.ROLE_PERMS[r]);
    });
  }
  M.install = function (C, X, PR) {
    if (!C || C.__stg) return; C.__stg = true;
    M.C = C; M.X = X || null; M.PR = PR || null;
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    applyPerms(C, X);
    // Supervisor and Operations Manager get one menu item. The Production role gets it through its 14-menu sidebar.
    ['supervisor', 'opsmgr'].forEach(function (r) { var cr = C.ROLES[r]; if (cr && cr.nav && !cr.nav.some(function (n) { return n.k === M.NAV.k; })) cr.nav.push(clone(M.NAV)); });
    if (X && !X.__stgR && X.resolve) {
      // JFSYS._reset restores role perms to its baseline: re-apply before each session is built.
      X.__stgR = true; var oRes = X.resolve;
      X.resolve = function () { applyPerms(C, X); return oRes.apply(X, arguments); };
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    S();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFSTG = M;
})(typeof window !== 'undefined' ? window : this);
