#!/usr/bin/env node
/* NP-JFRESH-PROD-PICKUP-001 Pickup simplified UI (demo, Beta only). Engine-side checks behind the new
   Focus Mode: mandatory pickup photo (Aji 2026-12-16), single primary claim, no duplicate transition,
   executor = signed-in account, no skipped stage, Receiving side not confirmable by Production staff.
   Same fixture as tools/test-unified-workflow.js. In memory only. Exit code 1 on failure. */
global.window = undefined;
const fs = require('fs'), path = require('path');
const R = '../assets/js/';
const C = require(R + 'jfos-config.js'), X = require(R + 'jfos-access.js');
const P = require(R + 'jfos-perf.js'); P.install(C, X);
const CM = require(R + 'jfos-comm.js'); CM.install(C, X, P);
const LG = require(R + 'jfos-logi.js'); LG.install(C, X, P, CM);
const PR = require(R + 'jfos-prod.js'); PR.install(C, X, P, CM, LG);
const DL = require(R + 'jfos-dlv.js'); DL.install(C, X, P, CM, LG, PR);
const F = require(R + 'jfos-fin.js'); F.install(C, X, P, CM, LG, PR, DL);
const CLP = require(R + 'jfos-clp.js'); CLP.install(C, X, P, CM, LG, PR, DL, F);
const S = require(R + 'jfos-sys.js'); S.install(C, X, P, CM, LG, PR, DL, F, CLP);
const HP = require(R + 'jfos-help.js'); HP.install(C, X, P, CM, LG, PR, DL, F, CLP, S);
const I = require(R + 'jfos-imp.js'); I.install(C, X, P, CM, LG, PR, DL, F, CLP, S);
require(R + 'jfos-go.js').install(C, X, P, CM, LG, PR, DL, F, CLP, S, I);
require(R + 'jfos-pos.js').install(C, X);
// Baseline BEFORE the workspace installs: historical records and existing accounts must survive.
const histBefore = { batches: PR.state().batches.length, rcv: PR.state().rcv.length, orders: LG.state().orders.length, trips: LG.state().trips.length, drivers: LG.state().drivers.map(d => d.id).join(), dlv: DL.state().dlv.length };
const usersBefore = X.USERS.map(u => u.id + '|' + u.u + '|' + (u.emp || '') + '|' + JSON.stringify(u.roles) + '|' + u.status);
const W = require(R + 'jfos-prodws.js'); W.install(C, X, PR, LG); W.useDelivery(DL);
const ORG = require(R + 'jfos-org.js'); ORG.install(C, X);
const STG = require(R + 'jfos-storage.js'); STG.install(C, X, PR); W.useStorage(STG);
const A = require(R + 'jfos-att.js'); A.install(C, X, { PR, LG, DL, ORG }); W.useAttendance(A);
const PT = require(R + 'jfos-portals.js'); PT.install(C, X);
const M = require(R + 'jfos-prod-access.js');

const T = []; function add(id, n, fn) { T.push({ id, n, fn }); }
function ok(v, what) { if (!v) throw new Error(what || 'expected true'); }
function eq(a, b, what) { if (a !== b) throw new Error((what || 'value') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function user(u) { const us = X.USERS.filter(x => x.u === u)[0]; if (!us) throw new Error('no user ' + u); return us; }
function as(u) { const c = X.resolve(user(u).id, { portal: 'production' }); if (!c || !c.ok) throw new Error('resolve ' + u + ': ' + (c && c.code)); return c; }
function login(u) { const r = X.login(u, X.DEMO_PASSWORD); if (!r.ok) throw new Error('login ' + u + ': ' + r.code); const v = X.validate(); if (!v.ok) throw new Error('validate ' + u); return v.ctx; }
const SHEET_NAMES = ['Ni Wayan Balik', 'Kadek Suriani', 'A.A Istri Mayuniari', 'I Putu Andika Yasa', 'I Ketut Ganti', 'Desak Putu Eka Sriani', 'Ni Nyoman Lestari', 'Putu Adri S. Putra', 'Putu Astri'];
const WF = ['ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv'];
const MENU14 = ['pdash', 'ptask', 'ppick', 'prcv', 'pwash', 'pfin', 'pqc', 'ppack', 'pstg', 'pdlv', 'pchk', 'piss', 'phis', 'pperf'];
const SPV = () => { const c = X.resolve(user('saras').id); if (!c || !c.ok) throw new Error('saras'); return c; };   // Supervisor (default role, dispatcher authority lg.dispatch)


function clockIn(c) { const r = A.clockIn(c, { loc: 'PL-01', photo: PHOTO, source: 'camera', cam: 'user', gps: { lat: PIN['PL-01'][0] + 10 / 111194.93, lng: PIN['PL-01'][1], acc: 8, at: '2026-10-06T09:00:00Z' } }); if (!r.ok) throw new Error('clock in ' + c.user.u + ': ' + r.code); return r; }
const PIN = { 'PL-01': [-8.5069, 115.2625], 'JF-001': [-8.5100, 115.2600] };
let clk = Date.UTC(2026, 9, 6, 9, 0);
A._setClock(() => clk);
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
function reset() { PR._reset(); LG._reset(); DL._reset(); STG._reset(); A._reset(); A.COORDS = JSON.parse(JSON.stringify(PIN)); clk = A.ms('2026-10-06 09:00'); }
const O = 'ORD-2610-141', PH = 'data:image/jpeg;base64,x';
function upTo(c, step) {   // claim → depart → arrive → save (no photo unless asked)
  ok(LG.claim(c, O, { kind: 'op', veh: 'VH-01' }).ok, 'claim'); if (step === 'claim') return;
  ok(LG.startTrip(c, O).ok, 'depart'); if (step === 'go') return;
  ok(LG.arrive(c, O).ok, 'arrive'); if (step === 'arrive') return;
}

add('PU-01', 'TC-PU-024/026: Konfirmasi Pengambilan needs a pickup photo; PIC + signature stay required', () => {
  reset(); const c = as('santi'); clockIn(c); upTo(c, 'arrive');
  ok(LG.savePickup(c, O, { bags: 6 }).ok, 'save without photo');
  eq(LG.confirmPickup(c, O, { pic: 'Wayan', sign: PH }).code, 'photo', 'no photo -> refused');
  eq(LG.order(O).st, 'inprogress', 'status unchanged after refusal');
  ok(LG.savePickup(c, O, { bags: 6, photos: [PH] }).ok, 'save with photo');
  eq(LG.confirmPickup(c, O, { pic: '', sign: PH }).code, 'pic', 'PIC still required');
  eq(LG.confirmPickup(c, O, { pic: 'Wayan' }).code, 'sign', 'signature still required');
  const r = LG.confirmPickup(c, O, { pic: 'Wayan', sign: PH }); ok(r.ok, 'confirmed');
  eq(r.manifest.bags, 6, 'manifest = actual bags'); ok(LG.hasPickPhoto(LG.order(O)), 'photo linked to the pickup');
  ok(!LG.hasPickPhoto(LG.order('ORD-2610-142')), 'photo is not shared with another pickup');
});
add('PU-02', 'TC-PU-009 / TC-SEC-001: claim needs Clock In; two accounts claim the same pickup -> one executor', () => {
  reset(); const a = as('santi'), b = as('yoga');
  eq(LG.claim(a, O, { kind: 'op', veh: 'VH-01' }).code, 'clockin', 'no Clock In -> refused');
  clockIn(a); clockIn(b);
  ok(LG.claim(a, O, { kind: 'op', veh: 'VH-01' }).ok, 'first claim');
  const r = LG.claim(b, O, { kind: 'op', veh: 'VH-02' }); ok(!r.ok && r.code === 'taken', 'second claim refused: ' + r.code);
  eq(LG.state().trips.filter(t => t.stops.indexOf(O) >= 0).length, 1, 'one trip holds the pickup');
  eq(LG.tripOf(LG.order(O)).drv, user('santi').emp, 'executor = first account');
});
add('PU-03', 'TC-SEC-002/011: repeated taps never duplicate a transition or a manifest', () => {
  reset(); const c = as('santi'); clockIn(c); upTo(c, 'claim');
  ok(LG.startTrip(c, O).ok, 'depart'); ok(!LG.startTrip(c, O).ok, 'second depart refused');
  ok(LG.arrive(c, O).ok, 'arrive'); ok(!LG.arrive(c, O).ok, 'second arrive refused');
  LG.savePickup(c, O, { bags: 6, photos: [PH] });
  ok(LG.confirmPickup(c, O, { pic: 'W', sign: PH }).ok, 'confirm'); ok(!LG.confirmPickup(c, O, { pic: 'W', sign: PH }).ok, 'second confirm refused');
  eq(LG.state().manifests.filter(m => m.ord === O).length, 1, 'one manifest');
  eq(LG.order(O).ev.filter(e => e[0] === 'ontheway').length, 1, 'one departure event');
});
add('PU-04', 'TC-SEC-003/004: executor comes from the session; another account cannot move my pickup', () => {
  reset(); const a = as('santi'), b = as('yoga'); clockIn(a); clockIn(b);
  ok(LG.claim(a, O, { kind: 'op', veh: 'VH-01', exec: user('yoga').emp, drv: user('yoga').emp }).ok, 'claim with injected executor');
  eq(LG.tripOf(LG.order(O)).drv, user('santi').emp, 'injected executor ignored');
  ok(!LG.startTrip(b, O).ok, 'yoga cannot depart santi\'s pickup');
  ok(LG.startTrip(a, O).ok && !LG.arrive(b, O).ok, 'yoga cannot mark arrival');
});
add('PU-05', 'TC-SEC-005: no stage can be skipped', () => {
  reset(); const c = as('santi'); clockIn(c); upTo(c, 'claim');
  ok(!LG.arrive(c, O).ok, 'arrive before depart refused'); ok(!LG.savePickup(c, O, { bags: 3, photos: [PH] }).ok, 'pickup data before arrival refused');
  ok(!LG.confirmPickup(c, O, { pic: 'W', sign: PH }).ok, 'confirm before arrival refused');
  ok(!LG.arriveAtPlant(c).ok, 'at plant before the return leg refused');
});
add('PU-06', 'TC-SEC-009: Production staff cannot confirm the Receiving side (existing two-sided handover)', () => {
  reset(); const a = as('santi'), b = as('yoga'); clockIn(a); clockIn(b); upTo(a, 'arrive');
  LG.savePickup(a, O, { bags: 6, photos: [PH] }); const m = LG.confirmPickup(a, O, { pic: 'W', sign: PH }).manifest;
  ok(LG.returnToPlant(a).ok && LG.arriveAtPlant(a).ok, 'back at plant');
  ok(!LG.hoVerify(b, m.id, { count: 6 }).ok, 'yoga cannot verify as Receiving');
  ok(!LG.hoConfirm(b, m.id).ok, 'yoga cannot confirm santi\'s manifest');
  const h = LG.hoConfirm(a, m.id); ok(h.ok && !h.complete, 'santi hands over, waiting for Receiving');
  eq(LG.manifest(m.id).st, 'arrived', 'not handed until Receiving confirms');
});
add('PU-07', 'TC-PU-012/013: five personal-motorcycle reasons; no reason -> refused; no SIM check', () => {
  reset(); const a = as('santi'), b = as('yoga'); clockIn(a); clockIn(b);
  eq(Object.keys(LG.PV_REASONS).length, 5, 'five reasons');
  eq(LG.claim(a, O, { kind: 'pv', owner: user('yoga').emp, reason: '' }).code, 'reason', 'reason required');
  const r = LG.claim(a, O, { kind: 'pv', owner: user('yoga').emp, reason: 'sameway' }); ok(r.ok, 'claim with reason');
  eq(LG.tripOf(LG.order(O)).drv, user('santi').emp, 'executor stays the account, owner kept apart');
});

let pass = 0, fail = 0;
T.forEach(t => { try { t.fn(); pass++; console.log('PASS  ' + t.id + '  ' + t.n); } catch (e) { fail++; console.log('FAIL  ' + t.id + '  ' + t.n + '\n      ' + e.message); } });
console.log(pass + '/' + T.length + ' passed');
process.exit(fail ? 1 : 0);
