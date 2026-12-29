/* JFRESH OS — Global Attendance screens · JF-IMP-ATT-001 (demo, Beta only). Master NP JF-NP-ATT-001.
   ATT-001 Absensi Saya (every internal account) and ATT-ADM-001 Absensi Karyawan (Human Growth,
   Owner, Supervisor within scope). Every rule lives in assets/js/jfos-att.js; this file only shows and asks.
   Photo: live device camera only (getUserMedia, front/back). There is no file input, so no gallery image.
   GPS: the device's own geolocation. Nothing is invented when the camera or GPS is unavailable. */
(function () {
  var A = window.JFAPP, J = window.JFATT, X = window.JFACCESS, H = A && A.P5;
  if (!A || !J || !H) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic;
  var card = H.card, note = H.note, tabs = H.tabs, dlg = H.dlg, fld = H.fld, inp = H.inp, area = H.area, kv = H.kv;
  A.addParents({ 'ATT-001': [], 'ATT-ADM-001': [] });
  function cx() { return A.ctx(); }
  function can(p) { var c = cx(); return !!(c && c.perms && c.perms.indexOf(p) >= 0); }
  function hm(s) { return s ? s.slice(11, 16) : '—'; }
  function dur(m) { if (m == null) return '—'; var h = Math.floor(m / 60), mm = m % 60; return (h ? h + ' ' + t(L('j', 'h')) + ' ' : '') + mm + ' ' + t(L('m', 'm')); }
  function locName(id) { var l = J.locations(cx()).filter(function (x) { return x.id === id; })[0]; return l ? t(l.n) : esc(id); }
  function stChip(x) { return x.st === 'open' ? A.chip('info', L('Sedang bekerja', 'Working'), 'clock') : A.chip('ok', L('Selesai', 'Closed'), 'checkc'); }
  function flags(e) {
    if (!e) return '';
    if (e.noCoord) return A.chip('warn', L('Koordinat lokasi belum ada', 'No location coordinates'), 'alert');
    if (e.outside) return A.chip('warn', L('Di luar radius', 'Outside radius') .map(function (s) { return s + ' · ' + Math.round(e.dist) + ' m'; }), 'alert');
    return A.chip('ok', L('Dalam radius', 'Inside radius') .map(function (s) { return s + (e.dist != null ? ' · ' + Math.round(e.dist) + ' m' : ''); }), 'pin');
  }
  function demoNote() {
    return note(t(L('Demo Beta: data absensi hanya tersimpan di browser ini dan tidak dikirim ke server. Koordinat lokasi kerja belum dikonfirmasi (TBC), jadi radius 50 m belum bisa dicek: absensi tetap tercatat dengan foto dan GPS asli, dan wajib diberi alasan.',
      'Beta demo: attendance data stays in this browser and is not sent to a server. Work-location coordinates are not confirmed yet (TBC), so the 50 m radius cannot be checked: attendance is still recorded with the real photo and GPS, and a reason is required.')), 'monitor', 'info');
  }

  /* ---------- Capture state (camera + GPS), kept outside the render so a re-render does not lose it ---------- */
  var cap = { stream: null, cam: 'user', photo: null, photoCam: null, gps: null, gpsErr: null, camErr: null, loc: null, busy: false };
  function stopCam() { if (cap.stream) { cap.stream.getTracks().forEach(function (k) { k.stop(); }); cap.stream = null; } }
  function resetCap() { stopCam(); cap.photo = null; cap.photoCam = null; cap.gps = null; cap.gpsErr = null; cap.camErr = null; }
  window.addEventListener('hashchange', function () { if (!/ATT-001/.test(location.hash)) resetCap(); });
  function el(id) { return document.getElementById(id); }

  function camBox() {
    return '<div class="att-cam" id="att-cam">' +
      '<div class="att-view"><video id="att-video" playsinline muted autoplay hidden></video><img id="att-shot" alt="' + esc(t(L('Foto absensi', 'Attendance photo'))) + '" hidden>' +
      '<div class="att-ph" id="att-ph">' + ic('camera') + '<span>' + t(L('Kamera belum dibuka', 'Camera not open yet')) + '</span></div></div>' +
      '<canvas id="att-canvas" hidden></canvas>' +
      '<div class="att-cbtn">' +
        A.btn('ghost', L('Buka Kamera', 'Open Camera'), 'camera', { id: 'att-open', cls: 'btn-sm' }) +
        A.btn('ghost', L('Ganti Kamera', 'Switch Camera'), 'refresh', { id: 'att-flip', cls: 'btn-sm' }) +
        A.btn('primary', L('Ambil Foto', 'Take Photo'), 'camera', { id: 'att-take', cls: 'btn-sm' }) +
        A.btn('ghost', L('Ulangi', 'Retake'), 'refresh', { id: 'att-retake', cls: 'btn-sm' }) + '</div>' +
      '<p class="att-err" id="att-camerr" role="alert" hidden></p></div>';
  }
  function gpsBox() {
    return '<div class="att-gps"><div class="att-gps-h">' + ic('pin') + '<b>' + t(L('Lokasi GPS', 'GPS location')) + '</b></div>' +
      '<div id="att-gpsv" class="att-gpsv muted">' + t(L('Belum diambil.', 'Not taken yet.')) + '</div>' +
      A.btn('ghost', L('Ambil Lokasi', 'Get Location'), 'pin', { id: 'att-gpsb', cls: 'btn-sm' }) + '</div>';
  }
  function capturePanel(mode, locs) {
    var opts = locs.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === cap.loc ? ' selected' : '') + '>' + esc(t(l.n)) + ' · ' + esc({ ho: 'Head Office', outlet: 'Outlet', plant: 'Plant' }[l.kind]) + '</option>'; }).join('');
    return '<div class="att-cap" id="att-cap" data-mode="' + mode + '">' +
      '<div class="att-grid">' + camBox() + '<div class="att-side">' +
        fld(L('Lokasi kerja', 'Work location'), '<select id="att-loc">' + opts + '</select>', { req: true }) + gpsBox() +
        '<div id="att-rad"></div>' +
        '<label class="f5 att-reason" id="att-reasonw" hidden><span>' + t(L('Alasan', 'Reason')) + ' <i>*</i></span><textarea id="att-reason" rows="2" placeholder="' + esc(t(L('Wajib bila di luar radius atau koordinat lokasi belum ada', 'Required when outside the radius or the location has no coordinates'))) + '"></textarea></label>' +
        '<div id="att-tasks"></div>' +
        '<p class="att-err" id="att-err" role="alert" hidden></p>' +
        A.btn('primary', mode === 'in' ? L('Mulai Operasional', 'Operational Check In') : L('Akhiri Operasional', 'Operational Check Out'), mode === 'in' ? 'clock' : 'logout', { id: 'att-submit', cls: 'att-go' }) +
      '</div></div></div>';
  }
  function tasksHtml(list) {
    return '<div class="att-tasks">' + ic('alert') + '<div><b>' + t(J.MSG.tasks) + '</b><ul>' + list.map(function (k) {
      return '<li><a href="' + A.href(k.s, k.rec) + '">' + esc(k.rec) + '</a> · ' + esc(k.stage) + '</li>';
    }).join('') + '</ul></div></div>';
  }

  /* ---------- ATT-001 Absensi Saya ---------- */
  function statusCard(s) {
    var o = s.open, now = J.nowS();
    var big = s.state === 'working' ? t(L('Sedang bekerja', 'Working')) : s.state === 'out' ? t(L('Operasional sudah diakhiri', 'Checked out')) : t(L('Belum Mulai Operasional', 'Not checked in'));
    var sub = o ? t(L('Sejak ', 'Since ')) + hm(o.inAt) + ' · ' + locName(o.in.loc) + ' · ' + dur(s.mins) : t(L('Jam plant sekarang ', 'Plant time now ')) + hm(now);
    return '<div class="att-st att-' + s.state + '">' + ic(s.state === 'working' ? 'clock' : s.state === 'out' ? 'checkc' : 'alert') + '<div><b>' + big + '</b><span>' + sub + '</span></div></div>';
  }
  function sessTable(list, own) {
    return A.list(list, [
      { h: L('Tanggal', 'Date'), v: function (x) { return esc(x.inAt.slice(0, 10)); } },
      { h: L('Mulai', 'Check In'), v: function (x) { return '<b>' + hm(x.inAt) + '</b> · ' + esc(x.in.locN) + '<br>' + flags(x.in); } },
      { h: L('Akhir', 'Check Out'), v: function (x) { return x.out ? '<b>' + hm(x.outAt) + '</b> · ' + esc(x.out.locN) + '<br>' + flags(x.out) : '—'; } },
      { h: L('Durasi', 'Duration'), cls: 'r num', v: function (x) { return x.dur != null ? dur(x.dur) : '—'; } },
      { h: L('Status', 'Status'), v: function (x) { return stChip(x) + (x.corr.length ? ' ' + A.chip('mute', L('Dikoreksi', 'Corrected'), 'edit') : ''); } }
    ], function (x) { return { t: x.inAt.slice(0, 10) + ' · ' + hm(x.inAt) + '–' + (x.outAt ? hm(x.outAt) : '…'), s: x.in.locN + (x.dur != null ? ' · ' + dur(x.dur) : ''), chip: stChip(x) }; }, null, { dense: true, empty: L('Belum ada sesi kerja.', 'No working sessions yet.') });
  }
  V['ATT-001'] = {
    title: function () { return L('Check In Operasional', 'Operational Check In'); },
    render: function () {
      var c = cx(); if (!J.eligible(c)) return A.empty(T(J.MSG.noemp));
      var s = J.status(c), locs = J.locations(c), mode = s.state === 'working' ? 'out' : 'in';
      if (!cap.loc || !locs.some(function (l) { return l.id === cap.loc; })) cap.loc = s.open ? s.open.in.loc : (locs[0] && locs[0].id);
      var from = J.nowS().slice(0, 10), hist = J.mine(c).filter(function (x) { return x.inAt.slice(0, 10) !== from; }).slice(0, 30);
      var act = can('att.view.team') ? A.btn('ghost', L('Absensi Karyawan', 'Employee Attendance'), 'users', { go: 'ATT-ADM-001' }) : '';
      var hrs = J.hours(c.employee.id, from, from);
      return A.pageHead(L('Check In Operasional', 'Operational Check In'), t(L('Mulai Operasional sebelum mulai tugas, Akhiri Operasional setelah tugas aktif selesai. Terpisah dari login; cuti, sakit dan payroll tetap di HG Core. Foto langsung dari kamera dan GPS wajib.', 'Do the Operational Check In before starting a task and the Operational Check Out after active tasks end. Separate from login; leave, sick days and payroll stay in HG Core. A live camera photo and GPS are required.')), act) +
        demoNote() + statusCard(s) +
        (locs.length ? card(mode === 'in' ? L('Mulai Operasional', 'Operational Check In') : L('Akhiri Operasional', 'Operational Check Out'), capturePanel(mode, locs), { icon: mode === 'in' ? 'clock' : 'logout' })
          : card(L('Lokasi kerja', 'Work location'), note(t(J.MSG.noloc), 'alert', 'warn'), { icon: 'pin' })) +
        card(L('Sesi hari ini', 'Today\'s sessions'), kv([[L('Jam hadir (sesi selesai)', 'Attendance hours (closed sessions)'), '<b class="num">' + hrs.attendanceHours + ' ' + t(L('jam', 'h')) + '</b>'], [L('Sesi kerja', 'Working sessions'), String(hrs.sessions)]]) + sessTable(s.today, true), { icon: 'calendar', count: s.today.length }) +
        card(L('Riwayat', 'History'), sessTable(hist, true), { icon: 'history', count: hist.length });
    },
    after: function () { bindCapture(); }
  };

  function showErr(id, msg) { var e = el(id); if (!e) return; e.hidden = !msg; e.textContent = msg ? T(msg) : ''; }
  function paintCam() {
    var v = el('att-video'), img = el('att-shot'), ph = el('att-ph'); if (!v) return;
    v.hidden = !cap.stream || !!cap.photo; img.hidden = !cap.photo; ph.hidden = !!cap.stream || !!cap.photo;
    if (cap.photo) img.src = cap.photo;
    if (cap.stream && v.srcObject !== cap.stream) { v.srcObject = cap.stream; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    v.classList.toggle('att-mirror', cap.cam === 'user');
    el('att-open').hidden = !!cap.stream || !!cap.photo;
    el('att-flip').hidden = !cap.stream || !!cap.photo;
    el('att-take').hidden = !cap.stream || !!cap.photo;
    el('att-retake').hidden = !cap.photo;
    showErr('att-camerr', cap.camErr);
  }
  function openCam() {
    stopCam(); cap.camErr = null;
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { cap.camErr = L('Kamera tidak tersedia di browser ini. Absensi membutuhkan kamera perangkat (tidak bisa memakai foto dari galeri).', 'The camera is not available in this browser. Attendance needs the device camera (a gallery photo cannot be used).'); paintCam(); return; }
    md.getUserMedia({ video: { facingMode: cap.cam, width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }).then(function (s) {
      if (!el('att-video')) { s.getTracks().forEach(function (k) { k.stop(); }); return; }
      cap.stream = s; paintCam();
    }).catch(function (e) {
      cap.camErr = e && e.name === 'NotAllowedError' ? L('Izin kamera ditolak. Izinkan kamera untuk situs ini, lalu coba lagi.', 'Camera permission was denied. Allow the camera for this site, then try again.')
        : L('Kamera tidak bisa dibuka. Coba lagi atau gunakan perangkat lain.', 'The camera could not be opened. Try again or use another device.');
      paintCam();
    });
  }
  function takePhoto() {
    var v = el('att-video'), cv = el('att-canvas'); if (!v || !cap.stream || !v.videoWidth) { cap.camErr = L('Kamera belum siap. Tunggu sebentar lalu ambil foto.', 'The camera is not ready yet. Wait a moment, then take the photo.'); paintCam(); return; }
    var w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
    cv.width = w; cv.height = h; var g = cv.getContext('2d');
    // The saved photo is the real (unmirrored) image; only the live preview is mirrored for the front camera.
    g.drawImage(v, 0, 0, w, h);
    cap.photo = cv.toDataURL('image/jpeg', 0.72); cap.photoCam = cap.cam; stopCam(); paintCam();
  }
  function paintGps() {
    var box = el('att-gpsv'), rad = el('att-rad'), rw = el('att-reasonw'); if (!box) return;
    var loc = J.locations(cx()).filter(function (l) { return l.id === cap.loc; })[0];
    if (cap.gpsErr) { box.innerHTML = '<span class="att-errt">' + esc(T(cap.gpsErr)) + '</span>'; rad.innerHTML = ''; rw.hidden = true; return; }
    if (!cap.gps) { box.textContent = t(L('Belum diambil.', 'Not taken yet.')); rad.innerHTML = ''; rw.hidden = true; return; }
    box.innerHTML = '<span class="mono6">' + cap.gps.lat.toFixed(6) + ', ' + cap.gps.lng.toFixed(6) + '</span> · ' + t(L('akurasi', 'accuracy')) + ' ±' + Math.round(cap.gps.acc) + ' m';
    var need = true, html;
    if (!loc || loc.lat == null) html = note(t(L('Koordinat lokasi ini belum ada (TBC), jadi jarak ke lokasi tidak bisa dihitung. Isi alasan untuk melanjutkan.', 'This location has no coordinates yet (TBC), so the distance cannot be calculated. Fill in a reason to continue.')), 'alert', 'warn');
    else {
      var d = Math.round(J.distance(cap.gps.lat, cap.gps.lng, loc.lat, loc.lng) * 10) / 10; need = d > J.RADIUS_M;
      html = need ? note(t(L('Anda berada ' + d + ' m dari lokasi, di luar radius ' + J.RADIUS_M + ' m. Absensi tetap bisa disimpan dengan alasan.', 'You are ' + d + ' m from the location, outside the ' + J.RADIUS_M + ' m radius. Attendance can still be saved with a reason.')), 'alert', 'warn')
        : note(t(L('Dalam radius: ' + d + ' m dari lokasi.', 'Inside the radius: ' + d + ' m from the location.')), 'checkc', 'ok');
    }
    rad.innerHTML = html; rw.hidden = !need;
  }
  function getGps() {
    cap.gpsErr = null; var b = el('att-gpsb');
    if (!navigator.geolocation) { cap.gpsErr = J.MSG.gps; paintGps(); return; }
    if (b) b.disabled = true; el('att-gpsv').textContent = t(L('Mengambil lokasi…', 'Getting location…'));
    navigator.geolocation.getCurrentPosition(function (p) {
      cap.gps = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, at: new Date(p.timestamp).toISOString() };
      if (el('att-gpsb')) el('att-gpsb').disabled = false; paintGps();
    }, function (e) {
      cap.gps = null; cap.gpsErr = e && e.code === 1 ? L('Izin lokasi ditolak. Aktifkan GPS dan izin lokasi, lalu coba lagi.', 'Location permission was denied. Turn on GPS and location permission, then try again.') : J.MSG.gps;
      if (el('att-gpsb')) el('att-gpsb').disabled = false; paintGps();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }
  function submit() {
    var mode = el('att-cap').getAttribute('data-mode'), c = cx();
    if (mode === 'out') { var tk = J.activeTasks(c); if (tk.length) { el('att-tasks').innerHTML = tasksHtml(tk); showErr('att-err', null); return; } }
    if (!cap.photo) { showErr('att-err', J.MSG.photo); return; }
    if (!cap.gps) { showErr('att-err', J.MSG.gps); return; }
    var ev = { loc: cap.loc, photo: cap.photo, source: 'camera', cam: cap.photoCam, gps: cap.gps, reason: (el('att-reason') || {}).value };
    var r = mode === 'in' ? J.clockIn(c, ev) : J.clockOut(c, ev);
    if (!r.ok) { if (r.code === 'reason') { el('att-reasonw').hidden = false; el('att-reason').focus(); } if (r.code === 'tasks') { el('att-tasks').innerHTML = tasksHtml(r.tasks); showErr('att-err', null); return; } showErr('att-err', r.msg); return; }
    resetCap(); A.rerender();
    // NP-JFRESH-PROD-NAV-STORAGE-001 §13: Check In opened from a selected task returns to that same task (never starts it).
    var tn = window.JFTSKNAV, back = mode === 'in' && tn && A.S.q && A.S.q.ret === 'task' && tn.ctx() ? tn.hash() : null;
    if (back) setTimeout(function () { location.hash = back; }, 900);
    setTimeout(function () { A.toast(mode === 'in' ? L('Mulai Operasional tersimpan ' + hm(r.session.inAt) + '.', 'Operational Check In at ' + hm(r.session.inAt) + '.') : L('Akhiri Operasional tersimpan ' + hm(r.session.outAt) + ' · ' + dur(r.session.dur) + '.', 'Operational Check Out at ' + hm(r.session.outAt) + ' · ' + dur(r.session.dur) + '.'), r.outside || r.noCoord ? 'warn' : 'ok'); }, 250);
  }
  function bindCapture() {
    if (!el('att-cap')) return;
    el('att-open').onclick = openCam;
    el('att-flip').onclick = function () { cap.cam = cap.cam === 'user' ? 'environment' : 'user'; openCam(); };
    el('att-take').onclick = takePhoto;
    el('att-retake').onclick = function () { cap.photo = null; openCam(); };
    el('att-gpsb').onclick = getGps;
    el('att-loc').onchange = function () { cap.loc = this.value; paintGps(); };
    el('att-submit').onclick = submit;
    if (el('att-cap').getAttribute('data-mode') === 'out') { var tk = J.activeTasks(cx()); if (tk.length) el('att-tasks').innerHTML = tasksHtml(tk); }
    paintCam(); paintGps();
  }

  /* ---------- ATT-ADM-001 Absensi Karyawan ---------- */
  var TABS = [['live', L('Sedang Bekerja', 'Working Now'), 'clock'], ['rec', L('Catatan Sesi', 'Session Records'), 'calendar'], ['out', L('Di Luar Radius', 'Outside Radius'), 'alert'], ['audit', L('Riwayat Audit', 'Audit Trail'), 'history']];
  function empCell(x) { return '<b>' + esc(J.empName(x.emp)) + '</b> <small class="mono6">' + esc(x.emp) + '</small>'; }
  function teamTable(list) {
    return A.list(list, [
      { h: L('Karyawan', 'Employee'), v: empCell },
      { h: L('Tanggal', 'Date'), v: function (x) { return esc(x.inAt.slice(0, 10)); } },
      { h: L('Clock In', 'Clock In'), v: function (x) { return '<b>' + hm(x.inAt) + '</b> · ' + esc(x.in.locN) + '<br>' + flags(x.in); } },
      { h: L('Clock Out', 'Clock Out'), v: function (x) { return x.out ? '<b>' + hm(x.outAt) + '</b> · ' + esc(x.out.locN) + '<br>' + flags(x.out) : '—'; } },
      { h: L('Durasi', 'Duration'), cls: 'r num', v: function (x) { return dur(x.dur); } },
      { h: '', v: function (x) { return stChip(x) + (x.corr.length ? ' ' + A.chip('mute', L('Dikoreksi', 'Corrected'), 'edit') : '') + ' ' + A.btn('ghost', L('Detail', 'Details'), 'eye', { act: 'att-det', val: x.id, cls: 'btn-sm' }); } }
    ], function (x) { return { t: J.empName(x.emp), r: hm(x.inAt) + '–' + (x.outAt ? hm(x.outAt) : '…'), s: x.inAt.slice(0, 10) + ' · ' + x.in.locN, chip: stChip(x) }; }, null, { dense: true, empty: L('Tidak ada sesi.', 'No sessions.') });
  }
  function filterBar(q) {
    var emps = {}; J.team(cx()).forEach(function (x) { emps[x.emp] = J.empName(x.emp); });
    return '<form class="att-f" data-att-f><label class="f5"><span>' + t(L('Dari', 'From')) + '</span><input type="date" name="from" value="' + esc(q.from || '') + '"></label>' +
      '<label class="f5"><span>' + t(L('Sampai', 'To')) + '</span><input type="date" name="to" value="' + esc(q.to || '') + '"></label>' +
      '<label class="f5"><span>' + t(L('Karyawan', 'Employee')) + '</span><select name="emp"><option value="">' + t(L('Semua', 'All')) + '</option>' + Object.keys(emps).map(function (k) { return '<option value="' + esc(k) + '"' + (q.emp === k ? ' selected' : '') + '>' + esc(emps[k]) + '</option>'; }).join('') + '</select></label>' +
      '<button type="submit" class="btn btn-blue">' + ic('check') + '<span>' + t(L('Terapkan', 'Apply')) + '</span></button></form>';
  }
  V['ATT-ADM-001'] = {
    title: function () { return L('Absensi Karyawan', 'Employee Attendance'); },
    render: function () {
      var c = cx(); if (!can('att.view.team')) return A.empty(T(J.MSG.noperm));
      var q = A.S.q || {}, tab = q.tab || 'live', all = J.team(c);
      var live = all.filter(function (x) { return x.st === 'open'; }), outs = J.team(c, { outside: true });
      TABS[0][3] = live.length; TABS[2][3] = outs.length;
      var body;
      if (tab === 'rec') body = card(L('Catatan Sesi', 'Session Records'), filterBar(q) + teamTable(J.team(c, { from: q.from, to: q.to, emp: q.emp })), { icon: 'calendar' });
      else if (tab === 'out') body = card(L('Di Luar Radius / Tanpa Koordinat', 'Outside Radius / No Coordinates'), teamTable(outs), { icon: 'alert', count: outs.length });
      else if (tab === 'audit') {
        var log = J.auditLog(c).slice(0, 100);
        body = card(L('Riwayat Audit', 'Audit Trail'), A.list(log, [
          { h: L('Waktu', 'Time'), v: function (a) { return esc(a.at); } },
          { h: L('Kejadian', 'Event'), v: function (a) { return '<b class="mono6">' + esc(a.ev) + '</b>'; } },
          { h: L('Sesi', 'Session'), v: function (a) { return esc(a.id || '—'); } },
          { h: L('Karyawan', 'Employee'), v: function (a) { return esc(J.empName(a.emp)); } },
          { h: L('Keterangan', 'Details'), v: function (a) { return a.reason ? esc(a.reason) : a.outside || a.noCoord ? t(L('di luar radius / tanpa koordinat', 'outside radius / no coordinates')) : '—'; } }
        ], function (a) { return { t: a.ev, r: a.at, s: J.empName(a.emp) + (a.reason ? ' · ' + a.reason : '') }; }, null, { dense: true, empty: L('Belum ada kejadian.', 'No events yet.') }), { icon: 'history' });
      } else body = card(L('Sedang Bekerja', 'Working Now'), teamTable(live), { icon: 'clock', count: live.length });
      var scope = can('att.admin') ? L('Cakupan: semua lokasi (Human Growth).', 'Scope: all locations (Human Growth).') : c.allPlants ? L('Cakupan: semua plant.', 'Scope: all plants.') : L('Cakupan: karyawan di plant Anda.', 'Scope: employees in your plants.');
      return A.pageHead(L('Absensi Karyawan', 'Employee Attendance'), t(scope) + ' ' + t(L('Koreksi waktu wajib dengan alasan; foto, GPS dan waktu asli tetap tersimpan.', 'Time corrections need a reason; the original photo, GPS and times are always kept.')), A.btn('ghost', L('Absensi Saya', 'My Attendance'), 'clock', { go: 'ATT-001' })) +
        demoNote() + tabs(TABS, tab, 'tab', { def: 'live' }) + body;
    },
    after: function () {
      var f = document.querySelector('[data-att-f]'); if (!f) return;
      f.onsubmit = function (e) { e.preventDefault(); var q = { tab: 'rec' }; ['from', 'to', 'emp'].forEach(function (k) { var v = f.elements[k].value; if (v) q[k] = v; }); A.go('ATT-ADM-001', null, q); };
    },
    act: {
      'att-det': function (b) { detail(b.getAttribute('data-val')); }
    }
  };
  function evBlock(title, e) {
    if (!e) return '<div class="att-ev"><h3>' + t(title) + '</h3><p class="muted">—</p></div>';
    return '<div class="att-ev"><h3>' + t(title) + '</h3>' + (e.photo ? '<img class="att-evp" src="' + esc(e.photo) + '" alt="' + esc(t(title)) + '">' : '<p class="muted">' + t(e.photoPurged ? L('Foto sudah melewati masa simpan demo.', 'Photo passed the demo retention.') : L('Tidak ada foto.', 'No photo.')) + '</p>') +
      kv([[L('Waktu', 'Time'), esc(e.at)], [L('Lokasi', 'Location'), esc(e.locN)], [L('GPS', 'GPS'), '<span class="mono6">' + e.lat.toFixed(6) + ', ' + e.lng.toFixed(6) + '</span> ±' + Math.round(e.acc) + ' m'],
        [L('Jarak', 'Distance'), e.dist != null ? Math.round(e.dist) + ' m' : t(L('tidak dihitung (koordinat TBC)', 'not calculated (coordinates TBC)'))], [L('Kamera', 'Camera'), esc(e.cam === 'user' ? t(L('depan', 'front')) : t(L('belakang', 'back')))],
        e.reason ? [L('Alasan', 'Reason'), esc(e.reason)] : null]) + flags(e) + '</div>';
  }
  function detail(id) {
    var c = cx(), x = J.session(c, id); if (!x) { A.toast(J.MSG.notfound, 'crit'); return; }
    var canCorr = can('att.correct') && x.st === 'closed' && x.emp !== (c.employee && c.employee.id);
    var corr = x.corr.length ? '<h3 class="att-h3">' + t(L('Riwayat koreksi', 'Correction history')) + '</h3><ul class="att-corr">' + x.corr.map(function (k) {
      return '<li><b>' + esc(k.at) + '</b> · ' + esc(k.byN || J.empName(k.by)) + ': ' + hm(k.prev.inAt) + '–' + hm(k.prev.outAt) + ' → ' + hm(k.next.inAt) + '–' + hm(k.next.outAt) + ' · ' + esc(k.reason) + '</li>';
    }).join('') + '</ul>' : '';
    var form = canCorr ? '<h3 class="att-h3">' + t(L('Koreksi waktu', 'Correct times')) + '</h3><div class="fgrid f2">' +
      fld(L('Clock In (YYYY-MM-DD HH:MM)', 'Clock In (YYYY-MM-DD HH:MM)'), inp('inAt', x.inAt), { req: true }) + fld(L('Clock Out (YYYY-MM-DD HH:MM)', 'Clock Out (YYYY-MM-DD HH:MM)'), inp('outAt', x.outAt), { req: true }) +
      fld(L('Alasan koreksi', 'Correction reason'), area('reason', '', L('Wajib, tercatat di riwayat', 'Required, kept in the history')), { req: true, wide: true }) + '</div>' : '';
    dlg({ title: L('Sesi ' + x.id, 'Session ' + x.id), icon: 'edit', ok: L('Simpan Koreksi', 'Save Correction'),
      sub: '<b>' + esc(J.empName(x.emp)) + '</b> · ' + esc(x.inAt.slice(0, 10)) + ' · ' + dur(x.dur) + (x.st === 'open' ? ' · ' + t(L('masih berjalan', 'still running')) : ''),
      body: '<div class="att-evs">' + evBlock(L('Clock In', 'Clock In'), x.in) + evBlock(L('Clock Out', 'Clock Out'), x.out) + '</div>' + corr + form,
      onOk: canCorr ? function (v) { var r = J.correct(cx(), x.id, v); if (!r.ok) return r.msg; A.rerender(); setTimeout(function () { A.toast(L('Koreksi tersimpan.', 'Correction saved.')); }, 250); return true; } : null });
  }
})();
