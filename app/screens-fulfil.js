/* JFRESH OS — NP-JFRESH-PROD-UX-003 Fulfillment workspace: Journey Focus Mode.
   A delivery stop opened by a Production employee (body[data-pws], set by app.js) shows only what is needed on the road:
   where to go, when, how many packages, one main action, Get Directions and Contact Customer.
   Map, location details, chat and WhatsApp stay available under "Detail perjalanan".
   Engine actions are the existing DRIVER-MOB-002 ones (JFLOG.startTrip / arrive / beginExec); nothing new is stored.
   Every other case (pickup stops, other portals) renders the existing DRIVER-MOB-002 screen unchanged. */
(function () {
  var A = window.JFAPP, E = window.JFLOG, H = A && A.P5, G = A && A.P7;
  if (!A || !E || !H || !G || !A.V['DRIVER-MOB-002']) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, href = A.href;
  var note = H.note;
  var OLD = V['DRIVER-MOB-002'];

  function pws() { return !!(document.body && document.body.hasAttribute('data-pws')); }
  function telOf(p) { return String(p || '').replace(/\D/g, ''); }
  function stopTarget(o) {
    if (o.st === 'arrived' || o.st === 'inprogress') return o.kind === 'pickup' ? (o.exec && o.st === 'inprogress' ? ['EVIDENCE-001', o.id] : ['DRIVER-MOB-003', o.id]) : ['POD-001', o.id];
    return ['DRIVER-MOB-002', o.id];
  }
  function mainAction(o, tr) {
    var b = function (l, i, x) { return A.btn('primary', l, i, Object.assign({ cls: 'btn-xl pw-main' }, x)); };
    if (['assigned', 'ready'].indexOf(o.st) >= 0) {
      if (E.curOrder(tr)) return note(t(L('Selesaikan stop yang sedang berjalan dulu.', 'Finish the current stop first.')), 'info', 'info');
      // Supervisor Delivery Release / production readiness stays the gate: shown before the tap, still enforced by JFLOG.startTrip.
      var gate = window.JFDLV && window.JFDLV.gate ? window.JFDLV.gate(o.id) : null;
      if (gate) return note(t(gate), 'lock', 'crit') + b(L('Mulai Perjalanan', 'Start Trip'), 'lock', { act: 'start', val: o.id, cls: 'btn-xl pw-main is-off' });
      return b(L('Mulai Perjalanan', 'Start Trip'), 'play', { act: 'start', val: o.id });
    }
    if (o.st === 'ontheway') return b(L('Saya Sudah Tiba', 'I Have Arrived'), 'pin', { act: 'arrive', val: o.id });
    if (o.st === 'arrived') return b(L('Mulai Serah Terima', 'Start Handover'), 'package', { act: 'begin', val: o.id });
    if (o.st === 'inprogress') { var tg = stopTarget(o); return b(L('Lanjutkan Serah Terima', 'Continue Handover'), 'clipboard', { go: tg[0], rec: tg[1] }); }
    if (o.st === 'issue') return note(t(L('Menunggu keputusan supervisor. Lihat chat untuk instruksi.', 'Waiting for the supervisor\'s decision. See chat for instructions.')), 'hourglass', 'warn');
    return b(L('Kembali ke Penyerahan & Pengiriman', 'Back to Dispatch & Delivery'), 'arrowl', { go: 'PROD-READY-001' });
  }
  function shortcuts(o) {
    var ct = G.contactOf(o), p = E.prop(o.prop) || {}, out = [];
    // Directions only when an address or a place is recorded; the phone only when a contact number is recorded.
    if (p.addr || p.n || G.locAddr(o)) out.push('<a class="btn btn-outline pw-jr-b" href="' + esc(G.navUrl(o)) + '" target="_blank" rel="noopener">' + ic('route') + '<span>' + t(L('Petunjuk Arah', 'Get Directions')) + '</span></a>');
    if (ct && ct.phone) out.push('<a class="btn btn-outline pw-jr-b" href="tel:' + esc(telOf(ct.phone)) + '">' + ic('phone') + '<span>' + t(L('Hubungi Pelanggan', 'Contact Customer')) + '</span></a>');
    if (!out.length) return note(t(L('Alamat dan kontak pelanggan belum tercatat. Hubungi CS lewat chat.', 'The customer address and contact are not recorded. Contact CS through chat.')), 'alert', 'warn');
    return '<div class="pw-jr-s">' + out.join('') + '</div>' + (ct && ct.phone ? '' : '<p class="pw-hint">' + ic('help') + t(L('Kontak pelanggan belum tercatat. Hubungi CS lewat chat.', 'No customer contact recorded. Contact CS through chat.')) + '</p>');
  }
  function journey(c, o) {
    var tr = E.tripOf(o), ct = G.contactOf(o), c0 = G.cx(), pos = E.canSeeLocation(c0, tr) ? E.position(tr) : null;
    var mk = pos ? [{ trip: tr, p: pos, st: E.liveStatus(tr), n: T(L('Saya', 'Me')) }] : [];
    var eta = ['ontheway', 'assigned', 'ready'].indexOf(o.st) >= 0 ? '<div id="dm2-eta">' + G.etaBox(o) + '</div>' : '<div id="dm2-eta"></div>';
    var head = '<section class="card pw-jr-h">' + (A.DLV4 ? A.DLV4(o.st) : '') + '<div class="nx7-h">' + G.kindC(o.kind) + G.stC(o) + (o.pri !== 'normal' ? G.priC(o.pri) : '') + '</div>' +
      '<h1>' + G.locName(o) + '</h1><p class="sub5">' + G.cname(o.cl) + '</p>' +
      '<ul class="pw-jr-f"><li>' + ic('pin') + '<span>' + G.locAddr(o) + '</span></li><li>' + ic('clock') + '<span>' + t(L('Jadwal ', 'Schedule ')) + '<b class="num">' + esc(o.win.join('–')) + '</b></span></li><li>' + ic('package') + '<span>' + G.bagsTxt(o) + '</span></li></ul></section>';
    var details = '<details class="pw-x"><summary>' + ic('list') + '<span>' + t(L('Detail perjalanan', 'Trip details')) + '</span></summary><div class="pw-x-b">' +
      G.locInfo(o) + G.map({ trips: [tr], fit: true, focus: tr.id, drivers: mk, dests: [{ p: E.loc(o.prop), n: E.propName(o.prop) }], stopLabels: false, labels: false }) +
      (ct ? '<p><b>' + esc(ct.n) + '</b>' + (ct.pos ? ' · ' + esc(T(ct.pos)) : '') + '</p>' + G.reach(ct, { big: true }) : '') +
      '<p class="pw-x-a">' + A.btn('ghost', 'Chat', 'message', { go: 'CHAT-001', rec: o.id }) + '</p></div></details>';
    return '<div class="dm7 pw-jr">' + G.trackBanner(tr) + head + G.instr(o) + '<div class="pw-jr-a">' + mainAction(o, tr) + '</div>' + shortcuts(o) + eta + details +
      '<div class="pw-jr-x">' + A.btn('ghost', L('Laporkan Masalah', 'Report Issue'), 'alert', { go: 'ISSUE-001', rec: o.id, cls: 'pw-jr-iss' }) + '</div>' +
      '<p class="pw-hint">' + ic('alert') + t(L('Gunakan perangkat hanya saat kendaraan berhenti dengan aman.', 'Use the device only when the vehicle has stopped safely.')) + '</p></div>';
  }

  V['DRIVER-MOB-002'] = Object.assign({}, OLD, {
    render: function (c) {
      var o = c && c.rec ? E.order(c.rec) : null;
      // Same ownership gate as the existing screen: the old renderer answers not-found / not-yours.
      if (!o || o.kind !== 'delivery' || !pws() || !E.ownsOrder(G.cx(), o)) return OLD.render.apply(OLD, arguments);
      return journey(c, o);
    },
    after: function (c) {
      var o = c && c.rec ? E.order(c.rec) : null;
      if (!o || o.kind !== 'delivery' || !pws()) return OLD.after ? OLD.after.apply(OLD, arguments) : undefined;
      var id = c.rec;
      G.live('dm2-eta', function () { var x = E.order(id); return x && ['ontheway', 'assigned', 'ready'].indexOf(x.st) >= 0 ? G.etaBox(x) : ''; }, 10);
    }
  });
})();
