/* ==========================================================================
   JFRESH OS — Global Attendance engine · JF-IMP-ATT-001 (demo, Beta only).
   Master NP Global Attendance v1.0 (JF-NP-ATT-001), ABR-01 … ABR-16.

   One central attendance record for every portal: a shared application action,
   not a portal and not a primary menu. Sessions belong to the employee, so a
   role / portal / plant switch never changes or closes them (ABR-01, ATT-AC-03).

   Demo limits (stated, not hidden):
   - Data stays in this browser (store jfos-att-v1). Nothing is sent to a server:
     Beta and Live still share one Supabase, so server-side storage is blocked.
   - Photo and GPS come from the device (camera + geolocation) in the screen.
     This engine never invents coordinates and never accepts a gallery image
     (ABR-11, ABR-14, ATT-AC-09/19/50). Tests inject synthetic evidence.
   - Work-location coordinates are TBC (NP §23, D-19). A location without
     coordinates cannot be checked against the 50 m radius, so it is handled like
     outside radius: warning + mandatory reason, and it is flagged "noCoord".
   - Session times use the same plant clock as the production engine, so
     attendance and production work line up in the demo day. GPS keeps the
     device's own capture time.

   Owner, Human Growth and Supervisor may correct times (ABR-06), within scope,
   with a reason; original photo, GPS and times are always kept.
   Decisions: D-16..D-21 in evidence/JF-IMP-ATT-001.
   ========================================================================== */
(function (root) {
  'use strict';
  function L(id, en) { return [id, en]; }
  var M = {}, C0 = null, X0 = null, PR = null, LG = null, DL = null, ORG = null;
  M.RADIUS_M = 50;
  M.PHOTO_KEEP = 60; // D-21 (TBC): demo keeps photos of the latest 60 sessions in this browser

  M.PERMS = {
    'att.self': L('Absensi: Clock In / Clock Out sendiri dengan foto langsung dan GPS', 'Attendance: own Clock In / Clock Out with live photo and GPS'),
    'att.view.team': L('Absensi: lihat absensi karyawan dalam cakupan', 'Attendance: view attendance of employees in scope'),
    'att.correct': L('Absensi: koreksi waktu absensi dengan alasan (riwayat asli tetap)', 'Attendance: correct attendance times with a reason (original kept)'),
    'att.admin': L('Absensi: administrasi Human Growth, semua cakupan', 'Attendance: Human Growth administration, all scopes')
  };
  // ABR-06: Owner, Human Growth, Supervisor correct. Every internal role clocks in/out itself.
  M.TEAM_ROLES = { supervisor: ['att.view.team', 'att.correct'], owner: ['att.view.team', 'att.correct'] };
  M.MSG = {
    noemp: L('Absensi hanya untuk akun karyawan.', 'Attendance is only for employee accounts.'),
    noperm: L('Anda tidak memiliki izin absensi.', 'You do not have attendance permission.'),
    open: L('Anda sudah Mulai Operasional. Akhiri Operasional dulu sebelum mulai lagi.', 'You are already clocked in. Clock out before clocking in again.'),
    notopen: L('Tidak ada sesi kerja yang aktif.', 'There is no active working session.'),
    location: L('Pilih lokasi kerja yang diotorisasi untuk Anda.', 'Choose a work location you are authorized for.'),
    noloc: L('Belum ada lokasi kerja yang diotorisasi untuk akun ini. Hubungi Human Growth.', 'No authorized work location for this account yet. Contact Human Growth.'),
    photo: L('Foto langsung dari kamera wajib. Ambil foto lalu coba lagi.', 'A live camera photo is required. Take a photo and try again.'),
    gallery: L('Foto dari galeri tidak bisa dipakai untuk absensi.', 'A gallery photo cannot be used for attendance.'),
    gps: L('Lokasi GPS wajib. Aktifkan GPS dan izin lokasi, lalu coba lagi.', 'GPS location is required. Turn on GPS and location permission, then try again.'),
    reason: L('Isi alasan absensi di luar radius.', 'Fill in the reason for attendance outside the radius.'),
    tasks: L('Masih ada tugas aktif. Selesaikan atau serahkan dulu sebelum Akhiri Operasional.', 'You still have active tasks. Finish or hand them over before clocking out.'),
    order: L('Waktu tidak valid: Clock Out tidak boleh sebelum Clock In, dan sesi tidak boleh tumpang tindih.', 'Invalid time: Clock Out cannot be before Clock In, and sessions cannot overlap.'),
    clockin: L('Mulai Operasional dulu sebelum memulai tugas. Tombolnya ada di bagian atas layar.', 'Do the Operational Check In before starting a task. The button is at the top of the screen.'),
    notfound: L('Data absensi tidak ditemukan.', 'Attendance record not found.'),
    scope: L('Data absensi ini di luar cakupan Anda.', 'This attendance record is outside your scope.'),
    corrReason: L('Alasan koreksi wajib diisi.', 'A correction reason is required.'),
    corrOpen: L('Sesi yang masih berjalan belum bisa dikoreksi (kebijakan lupa Clock Out masih TBC).', 'A running session cannot be corrected yet (missing Clock Out policy is TBC).')
  };

  /* ---------- Work-location coordinates (D-19, TBC) ----------
     Fill with the real pins from the owner: { 'PL-01': [lat, lng], 'JF-001': [lat, lng], 'HO-01': [lat, lng] }.
     Empty = no coordinates yet: never replaced by a default. */
  M.COORDS = {};

  /* ---------- Store ---------- */
  var KEY = 'jfos-att-v1', mem = {}, st = null, ls = null, clock = null;
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfa', '1'); ls.removeItem('__jfa'); } } catch (e) { ls = null; }
  function seed() { return { v: 1, sessions: [], seq: 0, audit: [] }; }
  function S() {
    if (st) return st;
    try { var raw = ls ? ls.getItem(KEY) : mem[KEY]; if (raw) { var o = JSON.parse(raw); if (o && o.v === 1) { st = o; return st; } } } catch (e) {}
    st = seed(); return st;
  }
  function save() {
    var s = S();
    // D-21 demo retention: photos of older sessions leave this browser; the session record stays.
    var keep = s.sessions.slice(0, M.PHOTO_KEEP).map(function (x) { return x.id; });
    s.sessions.forEach(function (x) { if (keep.indexOf(x.id) < 0) ['in', 'out'].forEach(function (k) { if (x[k] && x[k].photo) { x[k].photo = null; x[k].photoPurged = true; } }); });
    try { var j = JSON.stringify(s); if (ls) ls.setItem(KEY, j); else mem[KEY] = j; } catch (e) {}
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  M._reset = function () { st = seed(); save(); };
  M._setClock = function (fn) { clock = fn || null; };
  M.state = function () { return clone(S()); };

  /* ---------- Helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoT(t) { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); }
  function ms(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +(s.slice(11, 13) || 0), +(s.slice(14, 16) || 0)); }
  function nowMs() { return clock ? clock() : (PR && PR.now ? PR.now() : Date.now()); }
  M.nowS = function () { return isoT(nowMs()); };
  M.ms = ms; M.isoT = isoT;
  function T(x) { return Array.isArray(x) ? x[0] : String(x == null ? '' : x); }
  function bad(code, x) { return Object.assign({ ok: false, code: code, msg: M.MSG[code] || M.MSG.noperm }, x || {}); }
  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  function empOf(ctx) { return ctx && ctx.employee ? ctx.employee.id : null; }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function audit(ev, x) { var s = S(); s.audit.unshift(Object.assign({ at: M.nowS(), ev: ev }, x)); if (s.audit.length > 500) s.audit.length = 500; }
  function userOfEmp(emp) { return X0 ? X0.USERS.filter(function (u) { return u.emp === emp; })[0] || null : null; }
  M.empName = function (emp) { var e = X0 && X0.employee ? X0.employee(emp) : null; return e ? e.n : emp; };

  /* ---------- Eligibility (ABR-01, ATT-AC-01/02) ---------- */
  M.eligible = function (ctx) { return !!(ctx && !ctx.client && empOf(ctx) && can(ctx, 'att.self')); };

  /* ---------- Haversine distance in metres ---------- */
  M.distance = function (a1, o1, a2, o2) {
    var R = 6371008.8, r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
    var h = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) * Math.sin(dO / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  /* ---------- Authorized work locations (ABR-03, D-16: Head Office, outlets and plants) ----------
     From the employee's primary placement (Organization Master) + additional authorized outlets,
     and the plants on the employee's user account. Never the active portal or context (ESS §14). */
  function coords(id) { var c = M.COORDS[id]; return c && isFinite(c[0]) && isFinite(c[1]) ? { lat: +c[0], lng: +c[1] } : { lat: null, lng: null }; }
  function locRec(id, kind, n, brand) { var c = coords(id); return { id: id, kind: kind, n: n, brand: brand || null, lat: c.lat, lng: c.lng }; }
  M.locations = function (ctx) {
    var emp = empOf(ctx); if (!emp) return [];
    var out = [], seen = {};
    function add(l) { if (l && !seen[l.id]) { seen[l.id] = 1; out.push(l); } }
    var p = ORG && ORG.placement ? ORG.placement(emp) : null;
    if (p && p.type === 'ho' && ORG.headOffice) { var ho = ORG.headOffice(); if (ho) add(locRec(ho.id, 'ho', L(ho.n, ho.n), (p.brands || []).join(','))); }
    if (p && p.type === 'outlet') [p.outlet].concat(p.extra || []).forEach(function (oid) {
      var o = ORG.outlet(oid); if (!o || o.st !== 'active') return;
      var b = ORG.brand(o.brand), nm = (b ? b.n : o.brand) + ' · Outlet ' + o.n;
      add(locRec(o.id, 'outlet', L(nm, nm), o.brand));
    });
    var u = ctx.user || userOfEmp(emp), plants = (u && u.plants) || ctx.plants || [];
    if (X0 && plants.indexOf(X0.ALL) >= 0) plants = X0.PLANTS.map(function (x) { return x.id; });
    plants.forEach(function (pid) { var pl = X0 && X0.plant ? X0.plant(pid) : null; if (pl) add(locRec(pl.id, 'plant', pl.n, null)); });
    return out;
  };

  /* ---------- Sessions ---------- */
  function sessionsOf(emp) { return S().sessions.filter(function (x) { return x.emp === emp; }); }
  function openOf(emp) { return sessionsOf(emp).filter(function (x) { return x.st === 'open'; })[0] || null; }
  M.openSession = function (emp) { var o = openOf(emp); return o ? clone(o) : null; };
  M.status = function (ctx) {
    var emp = empOf(ctx); if (!emp) return null;
    var o = openOf(emp), today = M.nowS().slice(0, 10);
    var todays = sessionsOf(emp).filter(function (x) { return x.inAt.slice(0, 10) === today; });
    return { state: o ? 'working' : todays.length ? 'out' : 'none', open: o ? clone(o) : null, today: clone(todays), mins: o ? Math.max(0, Math.round((nowMs() - ms(o.inAt)) / 60000)) : null };
  };

  /* ---------- Active tasks (ABR-09): work the employee is running right now ---------- */
  M.activeTasks = function (ctx) {
    var emp = empOf(ctx), out = []; if (!emp) return out;
    if (PR && PR.state) PR.state().batches.forEach(function (b) {
      if (b.run && !b.run.end && b.run.op === emp && ['washing', 'drying', 'finishing'].indexOf(b.stage) >= 0)
        out.push({ kind: 'batch', rec: b.id, stage: b.stage, s: { washing: 'PROD-WASH-002', drying: 'PROD-DRY-002', finishing: 'PROD-FIN-002' }[b.stage] });
    });
    if (LG && LG.state) (LG.state().trips || []).forEach(function (t) { if (t.drv === emp && t.st === 'active') out.push({ kind: 'trip', rec: t.id, stage: 'trip', s: 'DRIVER-MOB-001' }); });
    return out;
  };

  /* ---------- Evidence check (ABR-02, 10, 11, 12, 13, 14) ----------
     ev = { loc, photo: 'data:image/…', source: 'camera', cam: 'user'|'environment',
            gps: { lat, lng, acc, at }, reason } */
  M.check = function (ctx, ev) {
    ev = ev || {};
    var locs = M.locations(ctx); if (!locs.length) return bad('noloc');
    var loc = locs.filter(function (l) { return l.id === ev.loc; })[0]; if (!loc) return bad('location');
    if (ev.source && ev.source !== 'camera') return bad('gallery');
    if (typeof ev.photo !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(ev.photo) || ev.photo.length < 200) return bad('photo');
    if (['user', 'environment'].indexOf(ev.cam) < 0) return bad('photo');
    var g = ev.gps || {};
    if (!isFinite(g.lat) || !isFinite(g.lng) || g.lat === null || g.lng === null || Math.abs(g.lat) > 90 || Math.abs(g.lng) > 180 || !isFinite(g.acc) || g.acc < 0) return bad('gps');
    var dist = loc.lat == null ? null : Math.round(M.distance(+g.lat, +g.lng, loc.lat, loc.lng) * 10) / 10;
    var noCoord = dist == null, outside = !noCoord && dist > M.RADIUS_M;
    var reason = str(ev.reason);
    if ((outside || noCoord) && !reason) return bad('reason', { dist: dist, outside: outside, noCoord: noCoord, loc: loc });
    return { ok: true, loc: loc, dist: dist, outside: outside, noCoord: noCoord, reason: (outside || noCoord) ? reason : '' };
  };
  function evRec(ctx, ev, v) {
    return { at: M.nowS(), loc: v.loc.id, locKind: v.loc.kind, locN: T(v.loc.n), brand: v.loc.brand, photo: ev.photo, cam: ev.cam,
      lat: +ev.gps.lat, lng: +ev.gps.lng, acc: +ev.gps.acc, gpsAt: ev.gps.at || null, dist: v.dist, outside: v.outside, noCoord: v.noCoord, reason: v.reason, by: ctx.uid || null };
  }

  M.clockIn = function (ctx, ev) {
    var emp = empOf(ctx); if (!emp || (ctx && ctx.client)) return bad('noemp');
    if (!can(ctx, 'att.self')) return bad('noperm');
    if (openOf(emp)) return bad('open');                       // ATT-AC-21 one active session
    var v = M.check(ctx, ev); if (!v.ok) return v;
    var now = M.nowS(), last = sessionsOf(emp).filter(function (x) { return x.outAt; }).sort(function (a, b) { return a.outAt < b.outAt ? 1 : -1; })[0];
    if (last && now < last.outAt) return bad('order');         // no overlapping sessions
    var s = S(); s.seq += 1;
    var rec = { id: 'ATT-' + String(s.seq).padStart(5, '0'), emp: emp, uid: ctx.uid || null, st: 'open', in: evRec(ctx, ev, v), out: null, inAt: now, outAt: null, dur: null, corr: [] };
    s.sessions.unshift(rec);
    audit('ATT.CLOCK_IN', { id: rec.id, emp: emp, loc: v.loc.id, outside: v.outside, noCoord: v.noCoord });
    save();
    return { ok: true, session: clone(rec), outside: v.outside, noCoord: v.noCoord, dist: v.dist };
  };

  M.clockOut = function (ctx, ev) {
    var emp = empOf(ctx); if (!emp || (ctx && ctx.client)) return bad('noemp');
    if (!can(ctx, 'att.self')) return bad('noperm');
    var o = openOf(emp); if (!o) return bad('notopen');
    var tasks = M.activeTasks(ctx); if (tasks.length) return bad('tasks', { tasks: tasks });   // ABR-09: nothing is changed
    var v = M.check(ctx, ev); if (!v.ok) return v;
    var now = M.nowS(); if (now < o.inAt) return bad('order');
    o.out = evRec(ctx, ev, v); o.outAt = now; o.st = 'closed'; o.dur = Math.round((ms(now) - ms(o.inAt)) / 60000);
    audit('ATT.CLOCK_OUT', { id: o.id, emp: emp, loc: v.loc.id, outside: v.outside, noCoord: v.noCoord, dur: o.dur });
    save();
    return { ok: true, session: clone(o), outside: v.outside, noCoord: v.noCoord, dist: v.dist };
  };

  /* ---------- Clock In before task (ABR-07, D-17: every role) ---------- */
  M.requireClockIn = function (ctx) {
    var emp = empOf(ctx);
    if (!emp || (ctx && ctx.client)) return null;              // system / client actions are not employee tasks
    return openOf(emp) ? null : bad('clockin', { att: true });
  };

  /* ---------- Reading: own and team (scope, ATT-AC-33, 39..42) ---------- */
  M.mine = function (ctx, f) {
    f = f || {}; var emp = empOf(ctx); if (!emp) return [];
    return clone(sessionsOf(emp).filter(function (x) { return inRange(x, f); }));
  };
  function inRange(x, f) { var d = x.inAt.slice(0, 10); return (!f.from || d >= f.from) && (!f.to || d <= f.to); }
  M.canSee = function (ctx, x) {
    if (!ctx || !x) return false;
    if (x.emp === empOf(ctx)) return true;
    if (!can(ctx, 'att.view.team')) return false;
    if (can(ctx, 'att.admin') || ctx.plant === (X0 && X0.ALL) || ctx.allPlants) return true;
    var u = userOfEmp(x.emp), pl = (u && u.plants) || [];
    return pl.some(function (p) { return (ctx.plants || []).indexOf(p) >= 0; });
  };
  M.team = function (ctx, f) {
    f = f || {}; if (!can(ctx, 'att.view.team')) return [];
    return clone(S().sessions.filter(function (x) { return M.canSee(ctx, x) && inRange(x, f) && (!f.emp || x.emp === f.emp) && (!f.st || x.st === f.st) && (!f.outside || (x.in && (x.in.outside || x.in.noCoord)) || (x.out && (x.out.outside || x.out.noCoord))); }));
  };
  M.session = function (ctx, id) { var x = S().sessions.filter(function (s) { return s.id === id; })[0]; return x && M.canSee(ctx, x) ? clone(x) : null; };

  /* ---------- Correction (ABR-06, ATT-AC-34..38) ---------- */
  M.correct = function (ctx, id, f) {
    f = f || {};
    if (!can(ctx, 'att.correct')) return bad('noperm');
    var x = S().sessions.filter(function (s) { return s.id === id; })[0]; if (!x) return bad('notfound');
    if (!M.canSee(ctx, x) || x.emp === empOf(ctx)) return bad('scope');   // no self-correction
    if (x.st !== 'closed') return bad('corrOpen');
    var reason = str(f.reason); if (!reason) return bad('corrReason');
    var inAt = str(f.inAt) || x.inAt, outAt = str(f.outAt) || x.outAt;
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(inAt) || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(outAt) || outAt < inAt) return bad('order');
    var clash = sessionsOf(x.emp).some(function (o) { return o.id !== x.id && o.inAt < outAt && (o.outAt || '9999') > inAt; });
    if (clash) return bad('order');
    var prev = { inAt: x.inAt, outAt: x.outAt, dur: x.dur };
    x.inAt = inAt; x.outAt = outAt; x.dur = Math.round((ms(outAt) - ms(inAt)) / 60000);
    x.corr.push({ at: M.nowS(), by: empOf(ctx) || ctx.uid, byN: ctx.fullName || null, prev: prev, next: { inAt: inAt, outAt: outAt, dur: x.dur }, reason: reason });
    audit('ATT.CORRECT', { id: x.id, emp: x.emp, by: empOf(ctx), prev: prev, reason: reason });
    save();
    return { ok: true, session: clone(x) };
  };
  M.auditLog = function (ctx) { return can(ctx, 'att.view.team') ? clone(S().audit.filter(function (a) { var x = S().sessions.filter(function (s) { return s.id === a.id; })[0]; return !x || M.canSee(ctx, x); })) : []; };

  /* ---------- Hours (NP §12, §16): closed sessions only, gaps never counted ---------- */
  M.hours = function (emp, from, to) {
    var list = sessionsOf(emp).filter(function (x) { return inRange(x, { from: from, to: to }); });
    var closed = list.filter(function (x) { return x.st === 'closed'; });
    var mins = closed.reduce(function (s, x) { return s + (x.dur || 0); }, 0);
    return { attendanceHours: Math.round(mins / 6) / 10, minutes: mins, sessions: list.length, open: list.length - closed.length };
  };

  /* ---------- Gate existing task starts (ABR-07, ATT-AC-26) ----------
     Wraps the start actions of the existing engines; their own permission and scope checks still run
     after. A refused start changes nothing. No automatic Clock In. */
  M.GATES = {
    PR: ['rcvStart', 'startWash', 'startDry', 'startFin', 'mntStart', 'woStart'],
    LG: ['startTrip', 'beginExec', 'startReceiving', 'claim'],   // JF-FIX-PROD-007: Ambil Tugas follows Operational Check In
    DL: ['hoStart']
  };
  function gate(E, names) {
    if (!E || E.__attGate) return; E.__attGate = true;
    names.forEach(function (n) {
      var f = E[n]; if (typeof f !== 'function') return;
      E[n] = function (ctx) { var g = M.requireClockIn(ctx); if (g) return g; return f.apply(E, arguments); };
    });
  }

  /* ---------- Human Growth role (D-18) and screens ---------- */
  M.HG = {
    emp: { id: 'EMP-160', n: 'Ni Putu Ratna', short: 'Ratna', dept: L('Human Growth', 'Human Growth'), status: 'active' },
    user: { id: 'USR-160', u: 'ratna', email: 'ratna@jfreshlaundry.app', emp: 'EMP-160', status: 'active', roles: [{ k: 'hg', def: true }], plants: ['PL-01', 'PL-02'], lang: 'id' },
    demo: { u: 'ratna', d: L('Human Growth · absensi & koreksi', 'Human Growth · attendance & corrections') }
  };
  function N(k, l, i, s) { return { k: k, l: l, i: i, s: s }; }
  M.HG_PERMS = ['att.self', 'att.view.team', 'att.correct', 'att.admin'];
  function hgRole() {
    var nav = [N('attadm', L('Absensi Karyawan', 'Employee Attendance'), 'users', 'ATT-ADM-001'), N('attme', L('Check In Operasional', 'Operational Check In'), 'clock', 'ATT-001')];
    return { n: L('Human Growth', 'Human Growth'), person: M.HG.emp.n, title: L('Human Growth · Kantor Pusat', 'Human Growth · Head Office'), group: 'management', device: 'desktop', site: 'Kantor Pusat',
      q: L('Siapa yang sedang bekerja, dan absensi mana yang perlu dikoreksi?', 'Who is working now, and which attendance needs a correction?'), feel: L('Tenang, rapi, bisa ditelusuri.', 'Calm, tidy, traceable.'),
      nav: nav, mnav: nav.concat([{ k: 'menu', l: L('Menu', 'Menu'), i: 'menu' }]), extra: [], hide: [L('Payroll, keuangan', 'Payroll, finance')], levels: [1, 2, 3, 4], perms: M.HG_PERMS.slice() };
  }
  function sc(id, n, a, p, nv, icon, pur, emp) {
    return { id: id, n: n, a: a, p: p, np: 'JF-NP-ATT-001', nv: nv, icon: icon, pur: pur, dom: 'att', lvl: 2, nb: [], bf: [], aud: [],
      emp: emp || L('Belum ada data absensi.', 'No attendance data yet.'), err: L('Data absensi belum berhasil dimuat. Coba lagi.', 'Attendance data could not be loaded. Try again.'), warn: L('Ada absensi yang perlu perhatian.', 'Some attendance needs attention.'), ok: L('Tersimpan.', 'Saved.') };
  }
  M.SCREENS = [
    sc('ATT-001', L('Check In Operasional', 'Operational Check In'), 'T04', 'att.self', 'NV-ATT-01/02/04', 'clock', L('Clock In dan Clock Out dengan foto langsung dan GPS, sesi hari ini dan riwayat pribadi.', 'Clock In and Clock Out with live photo and GPS, today\'s sessions and personal history.')),
    sc('ATT-ADM-001', L('Absensi Karyawan', 'Employee Attendance'), 'T08', 'att.view.team', 'NV-ATT-06..09', 'users', L('Human Growth: sedang bekerja, catatan sesi, di luar radius, koreksi dan audit.', 'Human Growth: working now, session records, outside radius, corrections and audit.'))
  ];
  function addP(list, extra) { if (!Array.isArray(list)) return; extra.forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); }
  function applyPerms(C, X) {
    if (C.ROLES.hg) addP(C.ROLES.hg.perms, M.HG_PERMS);
    if (X.ROLES.hg) addP(X.ROLES.hg.perms, M.HG_PERMS);
    Object.keys(X.ROLES).forEach(function (k) {
      var r = X.ROLES[k]; if (!r || r.group === 'client') return;
      var extra = ['att.self'].concat(M.TEAM_ROLES[k] || []);
      if (Array.isArray(r.perms)) addP(r.perms, extra);
      else if (C.ROLES[r.exp]) addP(C.ROLES[r.exp].perms, extra);
    });
  }
  M.install = function (C, X, E) {
    if (!C || C.__att) return; C.__att = true;
    E = E || {}; C0 = C; X0 = X || null; PR = E.PR || null; LG = E.LG || null; DL = E.DL || null; ORG = E.ORG || null;
    M.X = X0; M.PR = PR;
    Object.keys(M.PERMS).forEach(function (k) { C.PERMS[k] = M.PERMS[k]; });
    if (!C.ROLES.hg) C.ROLES.hg = hgRole();
    if (C.ROLE_ORDER && C.ROLE_ORDER.indexOf('hg') < 0) C.ROLE_ORDER.splice(Math.max(0, C.ROLE_ORDER.indexOf('owner')), 0, 'hg');
    if (X) {
      if (!X.ROLES.hg) X.ROLES.hg = { exp: 'hg', n: L('Human Growth', 'Human Growth'), landing: 'ATT-ADM-001', land: 'LAND-003', group: 'management', perms: M.HG_PERMS.slice() };
      applyPerms(C, X);
      if (!X.__attR && X.resolve) {
        // JFSYS._reset restores role perms to its baseline: re-apply attendance perms before each session is built.
        X.__attR = true; var oRes = X.resolve;
        X.resolve = function () { applyPerms(C, X); return oRes.apply(X, arguments); };
      }
      if (!X.employee(M.HG.emp.id)) X.EMPLOYEES.push(clone(M.HG.emp));
      if (!X.USERS.some(function (u) { return u.u === M.HG.user.u; })) X.USERS.push(clone(M.HG.user));
      if (!X.DEMO.some(function (d) { return d.u === M.HG.demo.u; })) X.DEMO.push(clone(M.HG.demo));
    }
    gate(PR, M.GATES.PR); gate(LG, M.GATES.LG); gate(DL, M.GATES.DL);
    // JF-FIX-PROD-008: staff working right now (open Operational Check In) feed the personal-vehicle choice.
    if (LG && LG.useWorking) LG.useWorking(function () { return S().sessions.filter(function (x) { return x.st === 'open'; }).map(function (x) { return x.emp; }); });
    var orig = C.screen, extra = {};
    M.SCREENS.forEach(function (s) { extra[s.id] = s; });
    C.screen = function (id) { return extra[id] || orig(id); };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFATT = M;
})(typeof window !== 'undefined' ? window : this);
