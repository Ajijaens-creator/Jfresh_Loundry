/* ==========================================================================
   JFRESH OS — Customer Fulfillment & Approval (JF-FIX-CUST-006 · JF-NP-CUST-003 v1.1)
   Engine JFCFA. Free Pickup & Delivery with a minimum transaction of Rp100.000 per order.

   Confirmed policy (PIC Anik, §02 / §17), kept in an editable policy record (CFA-18):
   · road distance max 1 km for Free Pickup and for Free Delivery, each service checked on its own distance;
   · minimum Rp100.000 on the Net Laundry Amount = laundry after the applicable discount or Special Price,
     priced by the Cashier engine JFPOS.priceFor (CFA-41); transport fees never count (CFA-44);
   · per order (CFA-42): one order of ≥ Rp100.000 can get Free Pickup AND Free Delivery (CFA-43);
   · all customer types; Eligible never means Approved: Kasir, Admin (Ops Manager / Owner) or Supervisor decide
     per service (Pickup, Delivery, Self Collection): Approved Free, Approved Paid or Rejected (CFA-45, CFA-50);
   · below minimum, above distance, distance or price unknown, or actual below minimum = Manual Review, never a
     false eligibility (§07); Review Required never creates a charge (CFA-49);
   · Estimated Net (from the original customer estimate, never rewritten) and Actual Net (after Production's
     actual weight / quantity) are stored apart (CFA-46/47/48).

   Still TBC in the NP and NOT decided here: CFA-D05 paid fee method (the approver types the fee), CFA-D07 route
   provider (staff enter the verified road distance), CFA-D08 method change after execution (blocked), CFA-D09
   multi-trip fees, CFA-D10 workspace placement (provisional screen CFA-001), CFA-D11 confirmation detail
   (a simple confirm / decline by the customer), fees for transport that is already done (not possible here).

   Demo engine only (beta): localStorage store `jfos-cfa-v1`, no server, no invoice, no Nota. Like every engine
   of this prototype, these rules are what the backend must enforce again.
   ========================================================================== */
(function (root) {
  function L(a, b) { return [a, b === undefined ? a : b]; }
  var M = { version: 'JF-FIX-CUST-006 v1.1' }, C, X, LG, CLP, POS, PR;

  M.DEFAULT_POLICY = {
    method: 'road',            // Distance Method: Road Distance
    maxPickupKm: 1,            // Free Pickup Maximum Distance
    maxDeliveryKm: 1,          // Free Delivery Maximum Distance
    minNet: 100000,            // Minimum Transaction (Rp)
    basis: 'net',              // Calculation Basis: Net Laundry Amount
    scope: 'order',            // Minimum Scope: Per Order
    types: 'all',              // Applicable Customer Types: All
    approval: true,            // Approval Required: Yes
    aboveDistance: 'review',   // Above Distance: Manual Review
    belowMin: 'review',        // Below Minimum: Manual Review
    actualBelow: 'review'      // Actual Below Minimum: Manual Review
  };
  M.SVC = { pickup: L('Pickup', 'Pickup'), delivery: L('Delivery', 'Delivery'), self: L('Self Collection', 'Self Collection') };
  M.RET = { tbd: L('Belum ditentukan', 'Not decided yet'), delivery: L('Delivery (diantar)', 'Delivery'), self: L('Self Collection (ambil sendiri)', 'Self Collection') };
  M.ST = {
    pending: [L('Menunggu Persetujuan', 'Pending Approval'), 'appr'],
    free: [L('Disetujui · Gratis', 'Approved · Free'), 'ok'],
    paid: [L('Disetujui · Berbayar', 'Approved · Paid'), 'info'],
    rejected: [L('Ditolak', 'Rejected'), 'crit']
  };
  M.CONFIRM = { pending: [L('Menunggu konfirmasi pelanggan', 'Waiting for customer confirmation'), 'appr'], confirmed: [L('Dikonfirmasi pelanggan', 'Confirmed by customer'), 'ok'], declined: [L('Ditolak pelanggan', 'Declined by customer'), 'crit'] };
  M.ELIG = { eligible: [L('Eligible Free Service', 'Eligible Free Service'), 'ok'], review: [L('Manual Review', 'Manual Review'), 'appr'], na: [L('Tidak perlu syarat', 'No requirement'), 'mute'] };
  M.REASON = {
    dist_over: L('Jarak jalan lebih dari batas gratis', 'Road distance above the free limit'),
    dist_unknown: L('Jarak jalan belum diverifikasi', 'Road distance not verified yet'),
    min_below: L('Net Laundry Amount kurang dari minimum', 'Net Laundry Amount below the minimum'),
    price_unknown: L('Harga laundry belum tersedia', 'Laundry price not available'),
    actual_below: L('Estimasi memenuhi minimum, tetapi nilai aktual di bawah minimum', 'Estimate met the minimum, but the actual amount is below it')
  };
  M.REVIEW_OUT = { keep_free: L('Tetap gratis', 'Keep free'), propose_paid: L('Usulkan layanan berbayar', 'Propose paid service'), reject_pending: L('Tolak transportasi yang belum dilaksanakan', 'Reject transport not yet done') };
  M.MSG = {
    perm: L('Anda tidak memiliki izin untuk tindakan ini.', 'You do not have permission for this action.'),
    notfound: L('Data Pickup & Delivery tidak ditemukan untuk order ini.', 'No Pickup & Delivery record for this order.'),
    km: L('Isi jarak jalan dalam km (0–100, kelipatan 0,1).', 'Enter the road distance in km (0–100, steps of 0.1).'),
    dec: L('Pilih keputusan: Gratis, Berbayar atau Ditolak.', 'Choose a decision: Free, Paid or Rejected.'),
    fee: L('Isi biaya layanan (Rp, lebih dari 0).', 'Enter the service fee (Rp, above 0).'),
    note: L('Isi catatan / alasan.', 'Enter a note / reason.'),
    locked: L('Layanan ini sudah berjalan atau selesai. Perubahan setelah eksekusi masih menunggu kebijakan (CFA-D08).', 'This service has started or is done. Changes after execution still wait for a policy (CFA-D08).'),
    doneFee: L('Biaya untuk layanan yang sudah selesai masih menunggu kebijakan. Tidak ada biaya ditambahkan.', 'Fees for a service already done still wait for a policy. No fee was added.'),
    selfPaid: L('Self Collection hanya bisa Disetujui atau Ditolak.', 'Self Collection can only be Approved or Rejected.'),
    noSvc: L('Layanan ini tidak diminta untuk order ini.', 'This service was not requested for this order.'),
    ret: L('Pilih Delivery, Self Collection atau Tentukan nanti.', 'Choose Delivery, Self Collection or Decide later.'),
    noConfirm: L('Tidak ada biaya yang menunggu konfirmasi.', 'No fee is waiting for confirmation.'),
    noReview: L('Tidak ada review yang menunggu.', 'No review is waiting.'),
    actual: L('Isi berat / jumlah aktual dengan benar.', 'Enter the actual weight / quantity correctly.'),
    policy: L('Nilai kebijakan tidak valid.', 'The policy value is not valid.'),
    gate: L('Pickup ini belum disetujui (Pickup & Delivery). Menunggu keputusan Kasir, Admin atau Supervisor.', 'This pickup is not approved yet (Pickup & Delivery). Waiting for the Cashier, Admin or Supervisor.'),
    gateConfirm: L('Pickup berbayar ini menunggu konfirmasi pelanggan.', 'This paid pickup waits for the customer\'s confirmation.'),
    gateRejected: L('Pickup ini ditolak di Persetujuan Pickup & Delivery.', 'This pickup was rejected in Pickup & Delivery approval.')
  };
  M.PERMS = {
    'cfa.view': L('Lihat Persetujuan Pickup & Delivery', 'View Pickup & Delivery approvals'),
    'cfa.decide': L('Putuskan Pickup / Delivery / Self Collection (gratis, berbayar, ditolak), verifikasi jarak, review aktual', 'Decide Pickup / Delivery / Self Collection, verify distance, review actual'),
    'cfa.policy.edit': L('Ubah kebijakan minimum transaksi & jarak', 'Edit the minimum transaction & distance policy')
  };
  // §02 Approval Authority: Kasir, Admin and Supervisor. The demo has no "Admin" role: Ops Manager and Owner act as Admin.
  M.ROLE_PERMS = {
    kasir: ['cfa.view', 'cfa.decide'], supervisor: ['cfa.view', 'cfa.decide'], opsmgr: ['cfa.view', 'cfa.decide'],
    owner: ['cfa.view', 'cfa.decide', 'cfa.policy.edit']
  };

  /* ---------- Store ---------- */
  var KEY = 'jfos-cfa-v1', mem = {}, S = null, ls = null, clock = function () { return Date.now(); };
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfcfa', '1'); ls.removeItem('__jfcfa'); } } catch (e) { ls = null; }
  function blank() { return { v: 1, policy: clone(M.DEFAULT_POLICY), plog: [], recs: {}, audit: [] }; }
  function load() {
    if (S) return S;
    try { var raw = ls ? ls.getItem(KEY) : mem[KEY]; S = raw ? JSON.parse(raw) : null; } catch (e) { S = null; }
    if (!S || S.v !== 1) S = blank();
    return S;
  }
  function save() { try { var raw = JSON.stringify(S); if (ls) ls.setItem(KEY, raw); else mem[KEY] = raw; } catch (e) {} }
  M._reset = function () { S = blank(); save(); };
  M._clock = function (fn) { clock = fn || function () { return Date.now(); }; };
  M.state = function () { return load(); };

  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function bad(code, msg, extra) { return Object.assign({ ok: false, code: code, msg: msg || L('Periksa isian yang ditandai.', 'Check the marked fields.') }, extra || {}); }
  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  function who(ctx) { return ctx ? (ctx.employee ? ctx.employee.id : ctx.uid) || 'system' : 'system'; }
  function whoName(ctx) { if (!ctx) return 'System'; if (ctx.employee && ctx.employee.n) return ctx.employee.n; var u = X && X.user && X.user(ctx.uid); return (u && (u.n || u.name || u.u)) || ctx.uid || 'System'; }
  function iso(ms) { return new Date(ms).toISOString(); }
  function r0(n) { return Math.round(n); }
  function audit(ctx, ev, rec, d) { var s = load(); s.audit.unshift({ at: clock(), by: who(ctx), name: whoName(ctx), ev: ev, ord: rec ? rec.ord : null, d: d || null }); if (s.audit.length > 500) s.audit.length = 500; }
  function hist(rec, ctx, ev, d) { rec.hist.push({ at: clock(), by: who(ctx), name: whoName(ctx), ev: ev, d: d || null }); }
  M.audit = function (ord) { return load().audit.filter(function (a) { return !ord || a.ord === ord; }); };

  /* ---------- Policy (CFA-18, §17) ---------- */
  M.policy = function () { return clone(load().policy); };
  M.policyLog = function () { return load().plog.slice(); };
  M.setPolicy = function (ctx, patch, reason) {
    if (!can(ctx, 'cfa.policy.edit')) return bad('perm', M.MSG.perm);
    reason = str(reason); if (!reason) return bad('reason', M.MSG.note, { errors: { reason: M.MSG.note } });
    var p = load().policy, next = clone(p), errors = {};
    ['minNet', 'maxPickupKm', 'maxDeliveryKm'].forEach(function (k) {
      if (patch[k] === undefined || patch[k] === '') return;
      var v = Number(patch[k]);
      if (k === 'minNet' ? !(v >= 0 && v <= 100000000 && v % 1 === 0) : !(v >= 0 && v <= 100 && Math.abs(Math.round(v * 10) - v * 10) < 1e-9)) errors[k] = M.MSG.policy; else next[k] = v;
    });
    if (Object.keys(errors).length) return bad('invalid', M.MSG.policy, { errors: errors });
    var changed = Object.keys(next).filter(function (k) { return next[k] !== p[k]; });
    if (!changed.length) return { ok: true, same: true, policy: clone(p) };
    var from = {}; changed.forEach(function (k) { from[k] = p[k]; });
    load().policy = next;
    var to = {}; changed.forEach(function (k) { to[k] = next[k]; });
    load().plog.unshift({ at: clock(), by: who(ctx), name: whoName(ctx), from: from, to: to, reason: reason });
    audit(ctx, 'CFA.POLICY', null, { from: from, to: to, reason: reason }); save();
    return { ok: true, policy: clone(next) };
  };

  /* ---------- Records ---------- */
  // A record exists for every Customer Portal pickup order (an order that carries the customer estimate `est`).
  function snapEst(o) {
    var e = o.est || {};
    return { gross: e.gross == null ? null : e.gross, discount: e.discount == null ? null : e.discount, net: e.total == null ? null : e.total, at: e.at || null };
  }
  function custOf(o) { return o && o.est && o.est.pos && POS ? POS.customer(o.est.pos) : null; }
  function catOf(o) {
    var c = custOf(o), k = c && POS.categoryOf ? POS.categoryOf(c) : null;
    if (k) return { k: k.k, n: k.n, type: k.type };
    var cat = o && o.est && o.est.category;
    if (cat === 'kontrak') return { k: 'kontrak', n: L('Klien Kontrak', 'Contract Client'), type: 'kontrak' };
    return { k: 'direct', n: L('Direct', 'Direct'), type: 'direct' };
  }
  function newSvc(k) { return { k: k, dist: null, distBy: null, distAt: null, distNote: null, st: 'pending', fee: null, confirm: null, note: null, decBy: null, decAt: null, decs: [] }; }
  M.ensure = function (ordId) {
    var s = load(), o = LG && LG.order(ordId);
    if (s.recs[ordId]) return s.recs[ordId];
    if (!o || o.kind !== 'pickup' || !o.est) return null;
    var rec = { ord: o.id, req: o.req || null, cl: o.cl, prop: o.prop, cus: o.est.pos || null, cat: catOf(o), at: clock(), est: snapEst(o), act: null, ret: 'tbd', retBy: null, retAt: null,
      svc: { pickup: newSvc('pickup'), delivery: null, self: null }, review: null, hist: [] };
    hist(rec, null, 'CFA.CREATE', { est: rec.est.net });
    s.recs[o.id] = rec; save();
    return rec;
  };
  M.record = function (ordId) { var r = load().recs[ordId]; return r || M.ensure(ordId); };

  // Execution state of a transport service. Pickup follows the Phase 7 order; Delivery execution is not linked yet
  // (Retrieval → delivery order is an open item), so it stays "not started" here.
  var STARTED = ['ontheway', 'arrived', 'inprogress', 'completed', 'atplant', 'received'], DONE = ['completed', 'atplant', 'received'];
  M.exec = function (rec, k) {
    if (k !== 'pickup') return { started: false, done: false };
    var o = LG && LG.order(rec.ord), st = o ? (o.st === 'issue' ? o.prevSt : o.st) : null;
    return { started: STARTED.indexOf(st) >= 0, done: DONE.indexOf(st) >= 0 };
  };

  /* ---------- Eligibility (§06, §07) ---------- */
  // basis: 'est' | 'act'. Never eligible when data is missing (no false eligibility).
  M.eligibility = function (rec, k, basis) {
    var p = load().policy, sv = rec.svc[k];
    if (!sv) return null;
    if (k === 'self') return { k: k, st: 'na', distOk: null, minOk: null, reasons: [], net: null };
    var amt = basis === 'act' ? (rec.act ? rec.act.net : null) : rec.est.net, max = k === 'pickup' ? p.maxPickupKm : p.maxDeliveryKm, reasons = [];
    var distOk = sv.dist == null ? null : sv.dist <= max + 1e-9, minOk = amt == null ? null : amt >= p.minNet;
    if (distOk === null) reasons.push('dist_unknown'); else if (!distOk) reasons.push('dist_over');
    if (minOk === null) reasons.push('price_unknown'); else if (!minOk) reasons.push('min_below');
    return { k: k, st: reasons.length ? 'review' : 'eligible', distOk: distOk, minOk: minOk, reasons: reasons, net: amt, max: max, min: p.minNet };
  };
  // Overall for the order: the actual amount wins once it is known, but the estimate stays visible.
  M.evaluate = function (rec) {
    var out = {};
    Object.keys(rec.svc).forEach(function (k) { if (!rec.svc[k]) return; out[k] = { est: M.eligibility(rec, k, 'est'), act: rec.act ? M.eligibility(rec, k, 'act') : null }; });
    return out;
  };

  /* ---------- Staff actions ---------- */
  function staffRec(ctx, ordId) {
    if (!can(ctx, 'cfa.decide')) return { err: bad('perm', M.MSG.perm) };
    var rec = M.record(ordId); if (!rec) return { err: bad('notfound', M.MSG.notfound) };
    return { rec: rec };
  }
  function kmOk(v) { return typeof v === 'number' && v >= 0 && v <= 100 && Math.abs(Math.round(v * 10) - v * 10) < 1e-9; }
  // Verified road distance (CFA-D07 TBC: no route provider; an authorized staff member enters it).
  M.setDistance = function (ctx, ordId, k, km, note) {
    var x = staffRec(ctx, ordId); if (x.err) return x.err; var rec = x.rec, sv = rec.svc[k];
    if (!sv || k === 'self') return bad('svc', M.MSG.noSvc);
    if (M.exec(rec, k).started) return bad('locked', M.MSG.locked);
    var v = km === '' || km == null ? NaN : Number(String(km).replace(',', '.'));
    if (!kmOk(v)) return bad('km', M.MSG.km, { errors: { km: M.MSG.km } });
    var from = sv.dist; sv.dist = Math.round(v * 10) / 10; sv.distBy = who(ctx); sv.distAt = clock(); sv.distNote = str(note) || null;
    hist(rec, ctx, 'CFA.DISTANCE', { svc: k, from: from, to: sv.dist, note: sv.distNote });
    audit(ctx, 'CFA.DISTANCE', rec, { svc: k, from: from, to: sv.dist }); save();
    return { ok: true, record: rec, elig: M.eligibility(rec, k, 'est') };
  };

  // decide(ctx, ord, k, { dec: 'free' | 'paid' | 'rejected', fee, note }) — independent per service (§14).
  M.decide = function (ctx, ordId, k, f) {
    f = f || {};
    var x = staffRec(ctx, ordId); if (x.err) return x.err; var rec = x.rec, sv = rec.svc[k];
    if (!sv) return bad('svc', M.MSG.noSvc);
    var dec = f.dec, note = str(f.note), errors = {};
    if (['free', 'paid', 'rejected'].indexOf(dec) < 0) return bad('dec', M.MSG.dec, { errors: { dec: M.MSG.dec } });
    if (k === 'self' && dec === 'paid') return bad('self', M.MSG.selfPaid);
    var ex = M.exec(rec, k);
    if (ex.started) return bad('locked', ex.done && dec === 'paid' ? M.MSG.doneFee : M.MSG.locked);
    var fee = null;
    if (dec === 'paid') { fee = Number(String(f.fee == null ? '' : f.fee).replace(/[.\s]/g, '')); if (!(fee > 0 && fee <= 10000000 && fee % 1 === 0)) errors.fee = M.MSG.fee; }
    var el = k === 'self' ? null : M.eligibility(rec, k, rec.act ? 'act' : 'est');
    // A decision that departs from the standard rule (manual review, or a refusal) needs a written note.
    if ((dec === 'rejected' || dec === 'paid' || (el && el.st === 'review')) && !note) errors.note = M.MSG.note;
    if (Object.keys(errors).length) return bad('invalid', null, { errors: errors });
    var prev = { st: sv.st, fee: sv.fee, confirm: sv.confirm };
    sv.st = dec; sv.fee = fee; sv.confirm = dec === 'paid' ? 'pending' : null; sv.note = note || null; sv.decBy = who(ctx); sv.decAt = clock();
    var d = { at: sv.decAt, by: sv.decBy, name: whoName(ctx), dec: dec, fee: fee, note: sv.note, elig: el ? { st: el.st, reasons: el.reasons, net: el.net, dist: sv.dist } : null, prev: prev };
    sv.decs.push(d);
    hist(rec, ctx, 'CFA.DECISION', { svc: k, dec: dec, fee: fee, note: sv.note, from: prev.st });
    audit(ctx, 'CFA.DECISION', rec, { svc: k, dec: dec, fee: fee, from: prev.st, reasons: el ? el.reasons : [] }); save();
    return { ok: true, record: rec, decision: d };
  };

  /* ---------- Return method: Delivery or Self Collection, before or after laundry (§02) ---------- */
  function ownRec(ctx, ordId) {
    var s = CLP && CLP.scope(ctx), rec = M.record(ordId);
    if (!rec) return { err: bad('notfound', M.MSG.notfound) };
    if (s && s.client) { if (s.blocked || s.cl !== rec.cl) return { err: bad('perm', M.MSG.perm) }; return { rec: rec, client: true }; }
    if (!can(ctx, 'cfa.decide')) return { err: bad('perm', M.MSG.perm) };
    return { rec: rec, client: false };
  }
  M.setReturn = function (ctx, ordId, method) {
    var x = ownRec(ctx, ordId); if (x.err) return x.err; var rec = x.rec;
    if (!M.RET[method]) return bad('ret', M.MSG.ret);
    if (method === rec.ret) return { ok: true, same: true, record: rec };
    var cur = rec.ret === 'delivery' ? rec.svc.delivery : rec.ret === 'self' ? rec.svc.self : null;
    if (cur && (M.exec(rec, rec.ret).started)) return bad('locked', M.MSG.locked);
    var from = rec.ret;
    // The previous request keeps its history as "cancelled by method change" in the record history; only one return method is active.
    if (from === 'delivery') rec.svc.delivery = null; if (from === 'self') rec.svc.self = null;
    if (method === 'delivery') rec.svc.delivery = newSvc('delivery');
    if (method === 'self') rec.svc.self = newSvc('self');
    rec.ret = method; rec.retBy = who(ctx); rec.retAt = clock();
    hist(rec, ctx, 'CFA.RETURN', { from: from, to: method, by: x.client ? 'customer' : 'staff' });
    audit(ctx, 'CFA.RETURN', rec, { from: from, to: method }); save();
    return { ok: true, record: rec };
  };

  /* ---------- Customer confirmation of a paid service (§13, CFA-52) ---------- */
  M.confirmFee = function (ctx, ordId, k, yes) {
    var x = ownRec(ctx, ordId); if (x.err) return x.err; var rec = x.rec, sv = rec.svc[k];
    if (!x.client) return bad('perm', L('Konfirmasi biaya hanya oleh pelanggan.', 'Only the customer confirms a fee.'));
    if (!sv || sv.st !== 'paid' || sv.confirm !== 'pending') return bad('none', M.MSG.noConfirm);
    sv.confirm = yes ? 'confirmed' : 'declined';
    sv.decs.push({ at: clock(), by: who(ctx), name: whoName(ctx), confirm: sv.confirm, fee: sv.fee });
    hist(rec, ctx, 'CFA.CONFIRM', { svc: k, confirm: sv.confirm, fee: sv.fee });
    audit(ctx, 'CFA.CONFIRM', rec, { svc: k, confirm: sv.confirm, fee: sv.fee }); save();
    return { ok: true, record: rec };
  };

  /* ---------- Actual re-evaluation (§11, CFA-47/48) ---------- */
  // Reprice the order with actual quantities through JFPOS.priceFor (same customer, same service per menu).
  // actual = { kg: <kiloan kg>, lines: { itemCode: pcs } } — anything not given keeps the estimated quantity.
  function reprice(o, actual) {
    var c = custOf(o), gross = 0, net = 0, missing = false, used = { kg: null, lines: {} };
    (o.menus || []).forEach(function (m) {
      if (m.menu === 'kiloan') {
        var kg = actual.kg != null ? actual.kg : m.kg, r = POS.priceFor(c, m.item, m.speed);
        used.kg = kg;
        if (!r || !r.ok) { missing = true; return; }
        gross += r0(r.base * kg); net += r0(r.price * kg);
      } else (m.lines || []).forEach(function (l) {
        // Key item@speed: the same item may be ordered with two service types (Owner 2026-12-21); plain item key still accepted.
        var lk = l.item + '@' + m.speed, av = actual.lines ? (actual.lines[lk] != null ? actual.lines[lk] : actual.lines[l.item]) : null;
        var q = av != null ? av : l.qty, r = POS.priceFor(c, l.item, m.speed);
        used.lines[lk] = q;
        if (!r || !r.ok) { missing = true; return; }
        gross += r0(r.base * q); net += r0(r.price * q);
      });
    });
    return missing ? { gross: null, discount: null, net: null, used: used } : { gross: gross, discount: gross - net, net: net, used: used };
  }
  M.recordActual = function (ctx, ordId, f, src) {
    f = f || {};
    var sys = src === 'weigh';
    if (!sys && !(can(ctx, 'cfa.decide') || can(ctx, 'prod.t1'))) return bad('perm', M.MSG.perm);
    var rec = M.record(ordId); if (!rec) return bad('notfound', M.MSG.notfound);
    var o = LG.order(ordId), a = { kg: null, lines: {} }, errors = {};
    if (f.kg !== undefined && f.kg !== '' && f.kg != null) { var kg = Number(String(f.kg).replace(',', '.')); if (!(kg > 0 && kg <= 2000)) errors.kg = M.MSG.actual; else a.kg = Math.round(kg * 10) / 10; }
    Object.keys(f.lines || {}).forEach(function (it) { var v = f.lines[it]; if (v === '' || v == null) return; var q = Number(v); if (!(q >= 0 && q % 1 === 0 && q <= 9999)) errors['q_' + it] = M.MSG.actual; else a.lines[it] = q; });
    if (Object.keys(errors).length) return bad('invalid', M.MSG.actual, { errors: errors });
    var p = reprice(o, a), prev = rec.act;
    rec.act = { gross: p.gross, discount: p.discount, net: p.net, kg: p.used.kg, lines: p.used.lines, at: clock(), by: who(ctx), name: whoName(ctx), src: sys ? 'weigh' : 'manual' };
    hist(rec, ctx, 'CFA.ACTUAL', { from: prev ? prev.net : null, to: rec.act.net, src: rec.act.src });
    audit(ctx, 'CFA.ACTUAL', rec, { est: rec.est.net, act: rec.act.net, src: rec.act.src });
    // §11: estimated eligible (on the minimum) but actual below → Review Required. Nothing else changes:
    // no fee, no status change, completed services stay as they are (CFA-49, CFA-AC-77/80).
    var pol = load().policy, estOk = rec.est.net != null && rec.est.net >= pol.minNet, actOk = rec.act.net != null && rec.act.net >= pol.minNet;
    var anyApproved = ['pickup', 'delivery'].some(function (k) { return rec.svc[k] && rec.svc[k].st !== 'rejected'; });
    if (estOk && !actOk && anyApproved && (!rec.review || rec.review.st !== 'required')) {
      rec.review = { st: 'required', reasons: [rec.act.net == null ? 'price_unknown' : 'actual_below'], est: rec.est.net, act: rec.act.net, at: clock(), outcome: null, by: null, decAt: null, note: null };
      hist(rec, ctx, 'CFA.REVIEW_REQUIRED', { est: rec.est.net, act: rec.act.net });
      audit(ctx, 'CFA.REVIEW_REQUIRED', rec, { est: rec.est.net, act: rec.act.net });
    } else if (actOk && rec.review && rec.review.st === 'required') {
      rec.review.st = 'cleared'; rec.review.decAt = clock();
      hist(rec, ctx, 'CFA.REVIEW_CLEARED', { act: rec.act.net });
    }
    save();
    return { ok: true, record: rec };
  };

  // resolveReview(ctx, ord, { outcome, fee, note }) — §12: keep free / propose paid / reject transport not yet done.
  M.resolveReview = function (ctx, ordId, f) {
    f = f || {};
    var x = staffRec(ctx, ordId); if (x.err) return x.err; var rec = x.rec;
    if (!rec.review || rec.review.st !== 'required') return bad('none', M.MSG.noReview);
    var out = f.outcome, note = str(f.note), errors = {}, fee = null;
    if (!M.REVIEW_OUT[out]) return bad('dec', M.MSG.dec);
    if (!note) errors.note = M.MSG.note;
    if (out === 'propose_paid') { fee = Number(String(f.fee == null ? '' : f.fee).replace(/[.\s]/g, '')); if (!(fee > 0 && fee <= 10000000 && fee % 1 === 0)) errors.fee = M.MSG.fee; }
    if (Object.keys(errors).length) return bad('invalid', null, { errors: errors });
    var touched = [], kept = [];
    if (out !== 'keep_free') ['pickup', 'delivery'].forEach(function (k) {
      var sv = rec.svc[k]; if (!sv || sv.st === 'rejected') return;
      if (M.exec(rec, k).started) { kept.push(k); return; }   // never cancel or charge a service already running / done
      var prev = { st: sv.st, fee: sv.fee, confirm: sv.confirm };
      if (out === 'propose_paid') { sv.st = 'paid'; sv.fee = fee; sv.confirm = 'pending'; } else { sv.st = 'rejected'; sv.fee = null; sv.confirm = null; }
      sv.note = note; sv.decBy = who(ctx); sv.decAt = clock();
      sv.decs.push({ at: sv.decAt, by: sv.decBy, name: whoName(ctx), dec: sv.st, fee: sv.fee, note: note, review: out, elig: M.eligibility(rec, k, 'act'), prev: prev });
      touched.push(k);
    });
    rec.review.st = 'resolved'; rec.review.outcome = out; rec.review.by = who(ctx); rec.review.name = whoName(ctx); rec.review.decAt = clock(); rec.review.note = note; rec.review.fee = fee; rec.review.kept = kept; rec.review.touched = touched;
    hist(rec, ctx, 'CFA.REVIEW_RESOLVED', { outcome: out, fee: fee, touched: touched, kept: kept, note: note });
    audit(ctx, 'CFA.REVIEW_RESOLVED', rec, { outcome: out, fee: fee, touched: touched, kept: kept }); save();
    return { ok: true, record: rec, touched: touched, kept: kept };
  };

  /* ---------- Billing breakdown (§18): display only; no invoice, Nota or payment is created here ---------- */
  M.billing = function (rec) {
    var base = rec.act && rec.act.net != null ? rec.act : rec.est;
    function fee(k) { var sv = rec.svc[k]; return sv && sv.st === 'paid' && sv.confirm === 'confirmed' ? sv.fee : 0; }
    var pf = fee('pickup'), df = fee('delivery');
    return { basis: base === rec.act ? 'act' : 'est', subtotal: base.gross, discount: base.discount, net: base.net, pickupFee: pf, deliveryFee: df, total: base.net == null ? null : base.net + pf + df };
  };

  /* ---------- Gate for Production (Ambil Tugas / dispatch): a pickup runs only once approved ---------- */
  M.gate = function (o) {
    if (!o || o.kind !== 'pickup' || !o.est) return null;
    var rec = M.record(o.id); if (!rec) return null;
    var sv = rec.svc.pickup;
    if (sv.st === 'pending') return M.MSG.gate;
    if (sv.st === 'rejected') return M.MSG.gateRejected;
    if (sv.st === 'paid' && sv.confirm !== 'confirmed') return M.MSG.gateConfirm;
    return null;
  };

  /* ---------- Views ---------- */
  function svcView(rec, k) {
    var sv = rec.svc[k]; if (!sv) return null;
    var ev = M.evaluate(rec)[k], ex = M.exec(rec, k);
    return { k: k, n: M.SVC[k], dist: sv.dist, distAt: sv.distAt, st: sv.st, stLabel: M.ST[sv.st][0], tone: M.ST[sv.st][1], fee: sv.fee, confirm: sv.confirm, note: sv.note, decAt: sv.decAt, decBy: sv.decBy,
      decs: sv.decs.slice(), est: ev.est, act: ev.act, cur: ev.act || ev.est, started: ex.started, done: ex.done };
  }
  function view(rec) {
    var o = LG.order(rec.ord), pol = load().policy;
    var v = { ord: rec.ord, req: rec.req, cl: rec.cl, prop: rec.prop, cus: rec.cus, cat: rec.cat, at: rec.at, est: clone(rec.est), act: clone(rec.act), ret: rec.ret, retLabel: M.RET[rec.ret],
      min: pol.minNet, maxPickupKm: pol.maxPickupKm, maxDeliveryKm: pol.maxDeliveryKm, review: clone(rec.review), billing: M.billing(rec),
      orderSt: o ? o.st : null, date: o ? o.date : null, win: o ? o.win : null, menus: o ? clone(o.menus) : [], loc: o && o.loc ? clone(o.loc) : null,
      svc: ['pickup', 'delivery', 'self'].map(function (k) { return svcView(rec, k); }).filter(Boolean) };
    v.pending = v.svc.filter(function (s) { return s.st === 'pending'; }).length + (rec.review && rec.review.st === 'required' ? 1 : 0);
    return v;
  }
  M.view = function (ctx, ordId) { if (!can(ctx, 'cfa.view')) return null; var rec = M.record(ordId); return rec ? Object.assign(view(rec), { hist: rec.hist.slice() }) : null; };
  // Customer view: no internal actor ids, no audit; the customer reads but never changes the calculation (§15).
  M.customerView = function (ctx, ordId) {
    var s = CLP && CLP.scope(ctx), rec = M.record(ordId);
    if (!rec || !s || !s.client || s.blocked || s.cl !== rec.cl) return null;
    var v = view(rec);
    v.svc.forEach(function (x) { delete x.decBy; x.decs = x.decs.map(function (d) { return { at: d.at, dec: d.dec, fee: d.fee, confirm: d.confirm }; }); });
    if (v.review) v.review = { st: v.review.st, outcome: v.review.outcome };
    return v;
  };
  // Workspace list (§16): every Customer Portal pickup order, newest first.
  M.list = function (ctx, f) {
    if (!can(ctx, 'cfa.view')) return [];
    f = f || {};
    (LG.state().orders || []).forEach(function (o) { if (o.kind === 'pickup' && o.est) M.ensure(o.id); });
    var recs = load().recs;
    return Object.keys(recs).map(function (k) { return view(recs[k]); }).filter(function (v) {
      if (f.only === 'pending') return v.pending > 0;
      if (f.only === 'review') return v.review && v.review.st === 'required';
      return true;
    }).sort(function (a, b) { return (b.pending > 0) - (a.pending > 0) || b.at - a.at; });
  };
  M.counts = function (ctx) { var l = M.list(ctx); return { all: l.length, pending: l.filter(function (v) { return v.pending > 0; }).length, review: l.filter(function (v) { return v.review && v.review.st === 'required'; }).length }; };

  /* ---------- Screens ---------- */
  function sc(id, n, a, p, icon, pur, emp) {
    return { id: id, n: n, a: a, p: p, np: 'JF-NP-CUST-003', nv: 'NP Customer Fulfillment & Approval v1.1', icon: icon, pur: pur, dom: 'cfa', lvl: 3, nb: [], bf: [], aud: [], dev: 'd', devs: { d: 'primary', t: 'primary', m: 'primary' },
      emp: emp || L('Belum ada data.', 'No data yet.'), err: L('Data belum bisa dimuat. Coba lagi.', 'The data could not be loaded. Try again.'), warn: L('Ada yang perlu perhatian.', 'Something needs attention.'), ok: L('Tersimpan.', 'Saved.'), v: [] };
  }
  M.SCREENS = [
    sc('CFA-001', L('Persetujuan Pickup & Delivery', 'Pickup & Delivery Approval'), 'T05', 'cfa.view', 'truck', L('Pickup, Delivery dan Self Collection per order: jarak, Net Laundry Amount, minimum, eligibility, keputusan.', 'Pickup, Delivery and Self Collection per order: distance, Net Laundry Amount, minimum, eligibility, decision.'), L('Belum ada permintaan pickup dari Customer Portal.', 'No pickup requests from the Customer Portal yet.')),
    sc('CFA-002', L('Kebijakan Pickup & Delivery', 'Pickup & Delivery Policy'), 'T03', 'cfa.view', 'settings', L('Jarak maksimal gratis, minimum transaksi, dasar perhitungan, ruang lingkup, approval.', 'Free distance limits, minimum transaction, basis, scope, approval.'))
  ];
  M.screen = function (id) { return M.SCREENS.filter(function (s) { return s.id === id; })[0] || null; };
  M.NAV = {
    appr: { k: 'cfa1', l: L('Persetujuan Pickup & Delivery', 'Pickup & Delivery Approval'), i: 'truck', s: 'CFA-001' },
    pol: { k: 'cfa2', l: L('Kebijakan Pickup & Delivery', 'Pickup & Delivery Policy'), i: 'settings', s: 'CFA-002' }
  };
  M.GROUP = function () { return { k: 'g-cfa', l: L('Pickup & Delivery', 'Pickup & Delivery'), i: 'truck', sub: [M.NAV.appr, M.NAV.pol] }; };

  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  // Additive only. A role's permissions live either on X.ROLES[k].perms or, when that is absent, on the experience role
  // C.ROLES[exp].perms (JFACCESS.rolePerms): never create an empty list, which would replace the role's permissions.
  function applyRoles() {
    Object.keys(M.ROLE_PERMS).forEach(function (k) {
      var xr = X && X.ROLES[k], exp = (xr && xr.exp) || k, cr = C.ROLES[exp] || C.ROLES[k];
      if (xr && Array.isArray(xr.perms)) addP(xr.perms, M.ROLE_PERMS[k]);
      if (cr && Array.isArray(cr.perms)) addP(cr.perms, M.ROLE_PERMS[k]);
      if (cr && Array.isArray(cr.nav) && !cr.nav.some(function (n) { return n.k === 'g-cfa'; })) cr.nav.push(M.GROUP());
    });
  }

  M.install = function (C0, X0, LG0, CLP0, POS0, PR0) {
    if (!C0 || C0.__cfa) return M; C0.__cfa = true;
    C = C0; X = X0; LG = LG0; CLP = CLP0; POS = POS0; PR = PR0 || null;
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    applyRoles();
    if (X && !X.__cfaR) {
      // Role perms may be reset to a baseline (JFSYS): re-apply before each session is built (additive only).
      X.__cfaR = true; var oRes = X.resolve;
      X.resolve = function () { applyRoles(); return oRes.apply(X, arguments); };
    }
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
    C.SCREENS_CFA = M.SCREENS;
    // Production may take a Customer Portal pickup only after its Pickup decision allows it (Aji, 2026-12-14).
    if (LG) LG.orderGate = function (o) { return M.gate(o); };
    // A new Customer Portal pickup gets its fulfillment record at once (estimate snapshot, Pickup pending).
    if (CLP && CLP.requestPickup && !CLP.__cfa) {
      CLP.__cfa = true; var rp = CLP.requestPickup;
      CLP.requestPickup = function () { var r = rp.apply(CLP, arguments); if (r && r.ok && r.order && r.order.est) M.ensure(r.order.id); return r; };
    }
    // Actual weight from Production (§11): a kiloan-only order is repriced right after weighing.
    if (PR && PR.weigh && !PR.__cfa) {
      PR.__cfa = true; var wg = PR.weigh;
      PR.weigh = function (ctx, id) {
        var r = wg.apply(PR, arguments);
        try {
          var rc = r && r.ok && PR.rcv ? PR.rcv(id) : null, o = rc && rc.ord ? LG.order(rc.ord) : null;
          if (o && o.est && o.menus && o.menus.length && o.menus.every(function (m) { return m.menu === 'kiloan'; }) && rc.weigh) M.recordActual(ctx, o.id, { kg: rc.weigh.net }, 'weigh');
        } catch (e) {}
        return r;
      };
    }
    load();
    return M;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFCFA = M;
})(typeof window !== 'undefined' ? window : this);
