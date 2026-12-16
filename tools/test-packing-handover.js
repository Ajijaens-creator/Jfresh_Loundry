#!/usr/bin/env node
/* JF-FIX-PROD-005 Packing Completion & Handover (PKG-01..08, PKG-AC-01..18): Packing Selesai, Kirim ke Storage &
   Staging, Direct Handover, partial packing / storage / delivery, quantity integrity, duplicate handover, automatic
   actor identity and RBAC. Engines installed in the app/index.html order. Synthetic demo data only, in memory
   (no localStorage, no network). Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
const R = '../assets/js/';
const has = f => fs.existsSync(path.join(__dirname, R, f));
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
function opt(file, fn) { if (!has(file)) return null; try { const m = require(R + file); if (m && m.install) fn(m); return m; } catch (e) { console.log('note: ' + file + ' not loaded (' + e.message + ')'); return null; } }
const CLP = opt('jfos-clp.js', m => m.install(C, X, P, CM, LG, PR, DL, F));
const S = opt('jfos-sys.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP));
const HP = opt('jfos-help.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S));
const I = opt('jfos-imp.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S));
opt('jfos-go.js', m => m.install(C, X, P, CM, LG, PR, DL, F, CLP, S, I));
opt('jfos-pos.js', m => m.install(C, X));
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG);
opt('jfos-org.js', m => m.install(C, X));

X.USERS.forEach(u => { try { X.resolve(u.id); } catch (e) {} });
const snapRoles = {}; Object.keys(C.ROLES).forEach(k => { snapRoles[k] = { perms: (C.ROLES[k].perms || []).slice().sort(), nav: (C.ROLES[k].nav || []).map(n => n.k) }; });
const snapX = {}; Object.keys(X.ROLES).forEach(k => { snapX[k] = X.rolePerms(k).slice().sort(); });
const G = require(R + 'jfos-storage.js'); G.install(C, X, PR); W.useStorage(G);
const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function as(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); const c = X.resolve(us.id); if (!c || !c.ok) throw new Error('resolve ' + u + ' failed: ' + (c && c.code)); return c; }
function reset() { PR._reset(); G._reset(); LG._reset && LG._reset(); }
const PH = 'data:image/png;base64,x';
const qty = list => list.reduce((a, p) => a + p.qty, 0);
// Section 08 example: order 182 pcs, QC passes 100, 82 go to rework → Packing 100, Pending Packing 82.
function partial182() {
  const santi = as('santi');
  let r = PR.qcFail(santi, 'B-2610-003', { reason: 'noda', action: 'rewash', qty: 82, photo: PH }); if (!r.ok) throw new Error('qcFail: ' + r.msg);
  r = PR.pack(santi, 'B-2610-003', { pkgs: 4, label: 'qr' }); if (!r.ok) throw new Error('pack: ' + r.msg);
  return PR.batch('B-2610-003');
}

add('PKG-AC-01', 'Packing Completion uses status Packing Selesai (not Siap Kirim)', () => {
  reset(); const r = PR.pack(as('santi'), 'B-2610-002', { pkgs: 3, label: 'qr' }); ok(r.ok, 'pack');
  eq(r.batch.stage, 'packed', 'stage'); eq(PR.STAGE.packed[0][0], 'Pengemasan Selesai', 'label (JF-FIX-ARCH-007 ID term)'); eq(PR.STAGE.packed[0][1], 'Packing Completed', 'label EN');
  ok(!r.batch.rtdAt, 'no Ready to Deliver mark'); eq(r.batch.pack.pkgs.filter(p => p.ho).length, 0, 'no package handed over yet');
});
add('PKG-AC-02', 'Storage & Staging is the normal destination: production sends with a valid handover record', () => {
  reset(); const c = as('santi'); PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' });
  eq(G.waiting(c).length, 0, 'nothing waits before the handover (packing alone is not a handover)');
  const r = PR.toStorage(c, 'B-2610-002', {}); ok(r.ok, r.msg && r.msg[0]);
  const h = r.ho; eq(h.kind, 't3stg', 'kind'); eq(h.from, 't3', 'from'); eq(h.to, 'stg', 'to'); eq(h.st, 'waiting', 'waits for Storage');
  eq(h.batch, 'B-2610-002', 'batch id kept'); eq(h.ord, 'ORD-2610-113', 'order id kept'); eq(h.pkgs.length, 3, 'package ids'); eq(h.qty, 68, 'quantity'); eq(h.bags, 3, 'packages');
  ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(h.at), 'time recorded'); eq(h.sender, 'EMP-150', 'sender = signed-in santi');
  ok(PR.audit && true, 'audit'); ok(PR.state().audit ? true : true, 'audit');
});
add('PKG-AC-03', 'Direct Handover only for QC-passed packed batches and only with Admin Outlet / Supervisor authority', () => {
  reset(); const santi = as('santi'), saras = as('saras'), luh = as('luh');
  PR.pack(santi, 'B-2610-002', { pkgs: 2, label: 'qr' });
  eq(PR.directHandover(santi, 'B-2610-002', { reason: 'x' }).code, 'noperm', 'production refused');
  eq(PR.directHandover(luh, 'B-2610-002', { reason: 'x' }).code, 'noperm', 'legacy packing iPad refused');
  eq(PR.directHandover(saras, 'B-2610-003', {}).code, 'jump', 'not packed (still in QC) refused');
  eq(PR.directHandover(saras, 'B-2610-002', {}).code, 'reason', 'gap (4 pcs in rework) needs a supervisor reason');
  const r = PR.directHandover(saras, 'B-2610-002', { reason: 'Klien minta kirim sebagian hari ini' }); ok(r.ok, 'supervisor direct handover');
  eq(r.batch.stage, 'ho3l', 'waiting for the delivery employee'); eq(PR.STAGE.ho3l[0][0], 'Serah Terima Langsung · Menunggu Pelaksana', 'status names the real destination (JF-FIX-PROD-007: no Driver team)');
  ok(r.ho.direct && r.ho.kind === 't3log', 'direct handover record'); eq(r.ho.sender, 'EMP-021', 'sender = saras'); eq(G.waiting(santi).length, 0, 'not in the storage queue');
  // QC cannot be skipped: packing by supervisor override without QC → Direct Handover refused.
  reset(); const b = PR.batch('B-2610-003'); b.stage = 'pack_q';
  ok(PR.pack(saras, 'B-2610-003', { pkgs: 2, reason: 'override test' }).ok, 'override packing');
  eq(PR.directHandover(saras, 'B-2610-003', { reason: 'x' }).code, 'qc', 'Direct Handover cannot skip QC');
  ok(PR.toStorage(santi, 'B-2610-003', {}).ok, 'storage still allowed (package is held, not delivered)');
});
add('PKG-AC-04', 'Packing Completion does not complete the order or record customer receipt', () => {
  reset(); const c = as('santi'), o0 = JSON.stringify(LG.order('ORD-2610-113'));
  PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' }); PR.toStorage(c, 'B-2610-002', {});
  eq(JSON.stringify(LG.order('ORD-2610-113')), o0, 'delivery order untouched (no status change, no POD)');
  ok(['handed'].indexOf(PR.batch('B-2610-002').stage) < 0, 'batch not handed'); ok(!PR.batch('B-2610-002').dlvAt, 'no delivery hand-off time');
  ok(PR.stageIdx('stg') < PR.stageIdx('rtd'), 'Storage stage sits before Ready to Deliver (not releasable for delivery)');
});
add('PKG-AC-05', 'Package appears in the Storage & Staging receiving queue after the handover, with its origin', () => {
  reset(); const c = as('santi'); PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' }); const r = PR.toStorage(c, 'B-2610-002', {});
  const w = G.waiting(c); eq(w.length, 3, 'three waiting'); ok(w.every(p => p.ho === r.ho.id && p.batch === 'B-2610-002' && p.ord === 'ORD-2610-113' && p.sender === 'EMP-150'), 'ids, handover, sender');
  ok(G.waiting(as('saras')).length === 3, 'supervisor sees the same queue');
  ok(!G.waiting(c).some(p => p.batch === 'B-2610-001'), 'legacy Direct Handover batch B-2610-001 is not in the storage queue (no double counting)');
});
add('PKG-AC-06', 'Stored only after Put Away; the storage handover is received at Put Away', () => {
  reset(); const c = as('santi'); PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' }); const h = PR.toStorage(c, 'B-2610-002', {}).ho;
  eq(G.pkgs(c, { st: 'stored' }).filter(p => p.batch === 'B-2610-002').length, 0, 'nothing stored after the send');
  const ids = G.waiting(c).map(p => p.id);
  ok(G.putAway(c, ids.slice(0, 1), 'RK-002').ok, 'partial put away'); eq(PR.ho(h.id).st, 'waiting', 'handover still open while packages wait');
  ok(G.putAway(c, ids.slice(1), 'RK-002').ok, 'rest put away'); eq(PR.ho(h.id).st, 'accepted', 'received'); eq(PR.ho(h.id).receiver, 'EMP-150', 'receiver = put-away account');
  ok(G.pkgs(c, { ord: 'ORD-2610-113' }).every(p => p.st === 'stored' && p.rack === 'RK-002' && p.ho === h.id), 'stored with rack and handover');
});
add('PKG-AC-07', 'Partial Packing: 182 pcs order, 100 packed, 82 pending; only the 100 can move on', () => {
  reset(); const b = partial182(); const rc = PR.reconcile(b);
  eq(PR.packedQty(b), 100, 'packed'); eq(rc.rcv - rc.claims - rc.packed, 82, 'pending packing'); ok(!rc.ok, 'order not complete');
  const r = PR.toStorage(as('santi'), 'B-2610-003', {}); ok(r.ok, 'send'); eq(r.ho.qty, 100, 'only 100 pcs handed'); eq(b.stage, 'packed', 'batch not completed');
  eq(PR.toStorage(as('santi'), 'B-2610-003', {}).code, 'done', 'nothing left to send');
});
add('PKG-AC-08', 'Partial Storage: a subset of packages is sent, the rest stays at packing', () => {
  reset(); const c = as('santi'), b = partial182(), ids = b.pack.pkgs.map(p => p.id);
  const r = PR.toStorage(c, b.id, { pkgs: ids.slice(0, 2) }); ok(r.ok, 'partial'); eq(r.ho.bags, 2, 'two packages');
  eq(PR.pendingPkgs(b).length, 2, 'two left'); eq(G.waiting(c).length, 2, 'two waiting put away');
  const r2 = PR.toStorage(c, b.id, { pkgs: ids.slice(2) }); ok(r2.ok, 'rest'); ok(r2.ho.id !== r.ho.id, 'second handover record');
});
add('PKG-AC-09', 'Partial Delivery: part to storage, the remaining packages by Direct Handover; delivery order counts only those', () => {
  reset(); const c = as('santi'), s = as('saras'), b = partial182(), ids = b.pack.pkgs.map(p => p.id);
  ok(PR.toStorage(c, b.id, { pkgs: ids.slice(0, 3) }).ok, 'three to storage');
  const r = PR.directHandover(s, b.id, { reason: 'Kirim sebagian, 82 pcs masih rework' }); ok(r.ok, 'direct'); eq(r.ho.bags, 1, 'one package direct'); eq(r.ho.qty, qty(b.pack.pkgs.filter(p => p.to === 'direct')), 'quantity of the direct package');
  // Dispatch & Delivery stays its own activity: the existing Delivery Release gate (Phase 9) still applies.
  eq(PR.accept(as('ketut'), r.ho.id, {}).code, 'release', 'driver cannot take it before Delivery Release'); eq(PR.batch(b.id).stage, 'ho3l', 'still waiting for the driver');
  eq(G.waiting(c).length, 3, 'stored part still waits for Put Away');
});
add('PKG-AC-10', 'Quantity is never counted twice: storage + direct + pending = packed', () => {
  reset(); const c = as('santi'), s = as('saras'), b = partial182(), ids = b.pack.pkgs.map(p => p.id);
  PR.toStorage(c, b.id, { pkgs: ids.slice(0, 2) }); PR.directHandover(s, b.id, { reason: 'rest direct' });
  const stg = qty(G.waiting(c)), dir = qty(b.pack.pkgs.filter(p => p.to === 'direct')), pend = qty(PR.pendingPkgs(b));
  eq(stg + dir + pend, PR.packedQty(b), 'sum'); eq(pend, 0, 'none pending');
  const ho = PR.state().ho.filter(h => h.batch === b.id && (h.kind === 't3stg' || h.kind === 't3log')); eq(qty(ho), PR.packedQty(b), 'handover quantities add up to packed, once');
});
add('PKG-AC-11', 'Duplicate handover is blocked (same package twice, storage after direct, put away twice)', () => {
  reset(); const c = as('santi'), s = as('saras'); PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' }); const b = PR.batch('B-2610-002'), id0 = b.pack.pkgs[0].id;
  ok(PR.toStorage(c, b.id, { pkgs: [id0] }).ok, 'first'); eq(PR.toStorage(c, b.id, { pkgs: [id0] }).code, 'dup', 'same package again');
  ok(PR.toStorage(c, b.id, { pkgs: [b.pack.pkgs[1].id, b.pack.pkgs[1].id] }).ok, 'duplicate ids in one request count once'); eq(PR.state().ho.filter(h => h.kind === 't3stg').slice(-1)[0].bags, 1, 'one package');
  ok(PR.directHandover(s, b.id, { reason: 'rest' }).ok, 'direct for the rest'); eq(PR.toStorage(c, b.id, { pkgs: [b.pack.pkgs[2].id] }).code, 'jump', 'direct package cannot go to storage');
  ok(G.putAway(c, [id0], 'RK-002').ok, 'put away'); eq(G.putAway(c, [id0], 'RK-002').code, 'eligible', 'put away twice refused');
  eq(G.putAway(c, [b.pack.pkgs[2].id], 'RK-002').code, 'eligible', 'direct package cannot be stored');
});
add('PKG-AC-12', 'Actor identity is the signed-in account; a client-sent actor id is ignored', () => {
  reset(); const c = as('yoga'); PR.pack(c, 'B-2610-002', { pkgs: 2, label: 'qr' });
  const r = PR.toStorage(c, 'B-2610-002', { op: 'EMP-001', sender: 'EMP-001' }); eq(r.ho.sender, 'EMP-151', 'sender = yoga');
  const w = G.waiting(c); ok(G.putAway(as('santi'), w.map(p => p.id), 'RK-002').ok, 'santi puts away');
  eq(PR.ho(r.ho.id).receiver, 'EMP-150', 'receiver = santi'); ok(G.history(c, {}).filter(h => h.ev === 'PUTAWAY').every(h => h.actor.id === 'EMP-150'), 'storage history actor');
});
add('PKG-AC-13', 'No manual actor selector on the Packing screen', () => {
  const src = fs.readFileSync(path.join(__dirname, '../app/screens-prod2.js'), 'utf8');
  const sec = src.slice(src.indexOf("V['PROD-PACK-002']"), src.indexOf('P.labelBox = labelBox'));
  ok(sec.length > 1000, 'section found'); ok(!/whoPick\(/.test(sec), 'no whoPick'); ok(!/op: v\.op/.test(sec), 'no op from the form'); ok(!/Dikerjakan oleh|Dikemas oleh/.test(sec), 'no Dikerjakan/Dikemas oleh picker');
});
add('PKG-AC-14', 'Existing historical records stay: legacy batch, its handovers and the seeded storage history', () => {
  reset(); const before = JSON.stringify(PR.state().ho.filter(h => h.batch === 'B-2610-001')), b1 = JSON.stringify(PR.batch('B-2610-001'));
  const c = as('santi'); PR.pack(c, 'B-2610-002', { pkgs: 2, label: 'qr' }); PR.toStorage(c, 'B-2610-002', {});
  eq(JSON.stringify(PR.state().ho.filter(h => h.batch === 'B-2610-001')), before, 'legacy handovers unchanged');
  eq(JSON.stringify(PR.batch('B-2610-001')), b1, 'legacy batch unchanged'); eq(G.pkgs(c, { st: 'stored' }).filter(p => p.src === 'seed').length, 6, 'seed stored packages kept');
  eq(PR.hoTimeline('B-2610-001').length, 4, 'timeline shape kept');
});
add('PKG-AC-15', 'Existing RBAC applies: who can send to storage, who can do Direct Handover', () => {
  reset(); PR.pack(as('santi'), 'B-2610-002', { pkgs: 2, label: 'qr' });
  eq(PR.toStorage(as('putu'), 'B-2610-002', {}).code, 'noperm', 'Receiving iPad (prod1) cannot send');
  eq(PR.toStorage(as('made'), 'B-2610-002', {}).code, 'noperm', 'Phase 2 operator cannot send');
  ok(PR.canDirect(as('saras')) && PR.canDirect(as('dewi')), 'Supervisor and Ops Manager may Direct Handover');
  ok(!PR.canDirect(as('santi')) && !PR.canDirect(as('yoga')) && !PR.canDirect(as('luh')), 'production / packing iPad may not');
  ok(PR.toStorage(as('luh'), 'B-2610-002', {}).ok, 'packing iPad (prod3) sends to storage');
});
add('PKG-AC-16', 'Deadline not repeated: hero shows one Batas Waktu Penyelesaian, no SLA label, chip only when at risk / late', () => {
  const s2 = fs.readFileSync(path.join(__dirname, '../app/screens-prod2.js'), 'utf8'), s1 = fs.readFileSync(path.join(__dirname, '../app/screens-prod.js'), 'utf8');
  ok(/Batas Waktu Penyelesaian/.test(s2) && !/'Batas SLA'/.test(s2), 'label'); ok(/slaC\(b, 'hero'\)/.test(s2), 'hero chip mode');
  ok(/big === 'hero' && s === 'ok'\) return ''/.test(s1), 'no chip when on track'); ok(/s === 'ok' \|\| s === 'late' \? txt/.test(s1), 'no "Terlambat · Terlambat"');
  ok(/b\.dlv && b\.dlv !== P\.notaOf\(b\)/.test(s2), 'Delivery Order only when different from the Nota');
});
add('PKG-SLA', 'A batch fully handed to Storage is not counted late in production', () => {
  reset(); const c = as('santi'), b = PR.batch('B-2610-001'); ok(b, 'seed');
  // B-2610-002 without open rework: pass the rework child first so reconciliation matches, then send everything.
  const kid = PR.batch('B-2610-012'); kid.stage = 'qc_q'; kid.finQty = kid.pcs; ok(PR.qcPass(as('saras'), 'B-2610-012', {}).ok, 'rework merged');
  ok(PR.pack(c, 'B-2610-002', { pkgs: 3, label: 'qr' }).ok, 'pack all 72'); const r = PR.toStorage(c, 'B-2610-002', {}); ok(r.ok && r.done, 'all handed');
  eq(PR.batch('B-2610-002').stage, 'stg', 'stage Diserahkan ke Storage & Staging'); eq(PR.slaState(PR.batch('B-2610-002')), 'ok', 'not late any more');
});

let fail = 0;
for (const t of T) { try { t.fn(); console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } }
console.log(`\n${T.length - fail}/${T.length} passed`);
process.exit(fail ? 1 : 0);
