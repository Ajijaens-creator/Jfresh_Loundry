/* JFRESH OS — Phase 11 screens: Client Portal (NP-01…NP-06), CLP-001…CLP-015.
   Client side: simple, hospitality-first, mobile first — large numbers, large buttons, one primary action,
   details only after a tap. Every number and every action goes through the client portal engine
   (assets/js/jfos-clp.js), which isolates the client and the property scope and audits every change.
   Staff side (same screens, separate view): the case queue and case actions (clp.case.manage) on CLP-010 / CLP-012,
   and approval of waiting reschedule / cancel / schedule requests (lg.dispatch) on CLP-004. */
(function () {
  var A = window.JFAPP, K = window.JFCLP, H = A && A.P5, G = A && A.P7;
  if (!A || !K || !H || !G) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, href = A.href, fmt = A.fmt, can = A.can;
  var card = H.card, kv = H.kv, note = H.note, dlg = H.dlg, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, open = H.open;
  A.addParents(K.PARENTS);
  function cx() { return A.ctx(); }
  function sc() { return K.scope(cx()) || {}; }
  function vals(el) { return G.vals(el); }

  /* ---------- Formatting ---------- */
  function rp(v) { return v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + fmt.rp(Math.abs(v)); }
  function rps(v) { return v == null || isNaN(v) ? '—' : fmt.rpShort(v); }
  function km(v) { return v == null ? null : fmt.num(v, 1) + ' km'; }
  function kg(v) { return v == null ? '' : fmt.kg(v); }
  function day(d) { if (!d) return '—'; d = String(d).slice(0, 10); if (d === K.today()) return T(L('Hari ini', 'Today')); if (d === K.u.addDays(K.today(), 1)) return T(L('Besok', 'Tomorrow')); return T(K.u.dLabel(d)); }
  function tx(v) { return v == null ? "" : Array.isArray(v) ? t(v) : esc(v); }
  function posRole(u) { var r = T(u.roleName), p = u.pos || ""; return esc(p && p.toLowerCase() !== String(r).toLowerCase() ? p + " · " + r : r); }
  function dtm(s) { if (!s) return '—'; s = String(s); return esc(day(s)) + (s.length > 10 ? ' · ' + esc(s.slice(11, 16)) : ''); }
  function win(w) { return w && w.length ? esc(w.join('–')) : ''; }
  function mono(id) { return '<span class="mono6">' + esc(id) + '</span>'; }
  function initials(n) { return String(n || '?').split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase(); }
  function errMsg(r) { if (!r) return K.MSG.invalid; if (r.errors) { var k = Object.keys(r.errors).filter(function (x) { return r.errors[x]; })[0]; if (k) return r.errors[k]; } return r.msg || K.MSG.invalid; }
  function fail(r) { A.toast(errMsg(r), 'crit'); return false; }
  function after(msg, tone) { A.rerender(); setTimeout(function () { A.toast(msg, tone); }, 280); }
  function goToast(id, rec, msg, q) { A.go(id, rec, q); setTimeout(function () { A.toast(msg); }, 420); }
  var KIND = { pickup: L('Penjemputan', 'Pickup'), delivery: L('Pengiriman', 'Delivery'), process: L('Produksi', 'Production') };

  /* ---------- Shared client pieces ---------- */
  // Subtle Bali touch (§1, §69): a faint frangipani and temple silhouette, in its own corner, never behind text.
  function deco() {
    var petals = [0, 72, 144, 216, 288].map(function (a) { return '<ellipse cx="60" cy="38" rx="13" ry="24" transform="rotate(' + a + ' 60 60)"/>'; }).join('');
    return '<span class="cp11-deco" aria-hidden="true"><svg viewBox="0 0 160 120"><g class="cp11-temple"><path d="M118 112V96h22v16M112 96h34l-6-10h-22zM116 86h26l-5-9h-16zM120 77h18l-4-8h-10zM124 69h10l-5-9z"/></g>' +
      '<g class="cp11-flower">' + petals + '<circle cx="60" cy="60" r="7" class="cp11-fc"/></g></svg></span>';
  }
  /* NP-JFRESH-CLIENT-UX-002 §24: Direct, Member and Staff customers (one own address, no contract) get the lighter
     presentation; Partner and contract clients keep their property and operational detail. Display only. */
  function lk(k) { return k === 'custom' ? L('Alamat Lain', 'Other Address') : (K.LOC_KIND[k] || K.LOC_KIND.main); }
  function simple() { var pf = window.JFCPR && JFCPR.profile ? JFCPR.profile(cx()) : null; return !!pf && ['umum', 'member', 'staf'].indexOf(pf.cat) >= 0; }
  function propSel() {
    var s = sc(), ps = K.props(cx()), c = K.client(s.cl) || {};
    if (!s.client || !ps.length) return '';
    if (ps.length < 2 && simple()) return '';
    if (ps.length < 2) return '<span class="cp11-ps cp11-ps-1">' + ic('building') + '<span><b>' + esc(ps[0].n) + '</b>' + (c.n && c.n !== ps[0].n ? '<small>' + esc(c.n) + '</small>' : '') + '</span></span>';
    return '<label class="cp11-ps">' + ic('building') + '<span class="sr">' + t(L('Pilih property', 'Choose property')) + '</span><select data-cp11-prop="1">' +
      '<option value="all"' + (s.sel === 'all' ? ' selected' : '') + '>' + esc(c.n || '') + ' · ' + t(L('Semua Property', 'All Properties')) + '</option>' +
      ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (s.sel === p.id ? ' selected' : '') + '>' + esc(p.n) + '</option>'; }).join('') + '</select>' + ic('chevd') + '</label>';
  }
  function hero(title, sub, o) {
    o = o || {};
    // NP-JFRESH-CLIENT-UX-002 §9: the page title already sits in the header bar, so the hero keeps it for screen readers
    // only and shows just what adds context (short description, property). Nothing left → no hero block at all.
    // NP 29 Dec (NV v1.3) P1: a plain-text subtitle only describes the page (.cp11-hdesc, hidden on phones by cux.css);
    // a subtitle with markup carries data (property · order ID) and always shows. A hero left with only a description
    // gets .cp11-hero-d so phones drop the whole empty card. Desktop unchanged.
    var desc = sub && sub.indexOf('<') < 0, sel = o.sel === false ? '' : propSel();
    var rest = (sub ? '<p' + (desc ? ' class="cp11-hdesc"' : '') + '>' + sub + '</p>' : '') + sel + (o.extra || '');
    if (!rest) return '<h1 class="sr">' + title + '</h1>';
    if (desc && !sel && !o.extra) o.cls = (o.cls ? o.cls + ' ' : '') + 'cp11-hero-d';
    return '<section class="cp11-hero' + (o.cls ? ' ' + o.cls : '') + '"><div class="cp11-hero-t"><h1 class="sr">' + title + '</h1>' + rest + '</div>' + deco() + '</section>';
  }
  function tile(o) {
    var tag = o.go ? 'a' : 'div';
    return '<' + tag + ' class="cp11-tile cp11-t-' + (o.tone || 'info') + '"' + (o.go ? ' href="' + href(o.go, o.rec, o.q) + '"' : '') + '><span class="cp11-tile-ic">' + ic(o.icon) + '</span><span class="cp11-tile-b"><b class="num">' + o.v + '</b><span>' + t(o.k) + '</span>' + (o.s ? '<small>' + o.s + '</small>' : '') + '</span></' + tag + '>';
  }
  function tiles(list, cls) { return '<div class="cp11-tiles' + (cls ? ' ' + cls : '') + '">' + list.filter(Boolean).map(tile).join('') + '</div>'; }
  function track5(steps, o) {
    o = o || {};
    return '<ol class="cp11-tr' + (o.mini ? ' cp11-tr-m' : '') + '">' + steps.map(function (s) {
      return '<li class="cp11-s-' + s.st + '"><span class="cp11-tr-d">' + ic(s.st === 'done' ? 'check' : s.i) + '</span><span class="cp11-tr-l">' + t(s.l) + '</span>' + (o.times ? '<small>' + (s.at ? esc(String(s.at).slice(11, 16)) : '&nbsp;') + '</small>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  /* NP-JFRESH-CLIENT-UX-001 §11: five customer milestones (JFCLP.milestone, a read-only projection). The full timeline is
     shown in the order / tracking detail only; list cards carry the current milestone. */
  function msOf(r) { return r && (r.ms || (K.milestone ? K.milestone(r) : null)); }
  function msTrack(ms, o) {
    o = o || {}; if (!ms) return '';
    return '<ol class="cux-ms" aria-label="' + esc(t(L('Progres pesanan', 'Order progress'))) + '">' + ms.steps.map(function (x, i) {
      var at = o.at && o.at[x.k] ? '<small>' + esc(day(o.at[x.k])) + ' · ' + esc(String(o.at[x.k]).slice(11, 16)) + '</small>' : '';
      return '<li class="is-' + x.st + '"' + (x.st === 'cur' || x.st === 'bad' ? ' aria-current="step"' : '') + '><span class="cux-dot">' + (x.st === 'done' ? ic('check') : x.st === 'bad' ? ic('alert') : '<b>' + (i + 1) + '</b>') + '</span><span class="cux-sl">' + t(x.l) + '</span>' + at + '</li>';
    }).join('') + '</ol>';
  }
  function msAt(r) { var a = {}; (r.steps || []).forEach(function (x) { if (x.at) a[x.k] = x.at; }); return { pickup: a.pickup || null, dlv: a.dlv || null, done: a.done || null }; }
  function sum0(a) { return a.reduce(function (x, y) { return x + (+y || 0); }, 0); }
  function stChip(r) { var m = msOf(r); return m ? A.chip(m.tone, m.label, m.exc ? r.icon : m.done ? 'checkc' : M_IC[m.m]) + (m.part ? ' ' + A.chip('appr', K.MS_SUB.partial, 'minus') : '') : A.chip(r.tone, r.label, r.icon); }
  var M_IC = ['truck', 'inbox', 'sparkles', 'route', 'flag'];
  // Customer message: the milestone sentence while the laundry is at the plant (never "washing / finishing / packing");
  // pickup, delivery, ready and exception messages keep their existing wording.
  function msMsg(r) { var m = msOf(r); if (!m) return MSG_ST[r.st]; if (m.exc) return MSG_ST[r.st]; if (r.st === 'process' && m.m === 0) return K.MS_SUB.picked; if ((m.m === 1 || m.m === 2) && r.st !== 'ready') return m.msg; return MSG_ST[r.st] || m.msg; }
  function jobHref(r) { var s = sc(), x = r.link.s; if (x === 'CLP-005' && !(s.perms && s.perms.track)) x = 'CLP-006'; return href(x, r.link.rec); }
  function jobCard(r, o) {
    o = o || {};
    var m = msOf(r), sub = [mono(r.ord || r.id), T(r.svcName) !== '—' ? t(r.svcName) : '', r.kg ? esc(kg(r.kg)) : r.bags ? esc(r.bags + ' bag') : ''].filter(Boolean).join(' · ');
    var when = r.eta && r.eta.at ? '<span class="cp11-eta' + (r.eta.late ? ' is-late' : '') + '">' + ic('clock') + 'ETA ' + esc(r.eta.at) + '</span>' : r.win ? '<span class="cp11-when">' + esc(day(r.date)) + ' · ' + win(r.win) + '</span>' : '<span class="cp11-when">' + esc(day(r.date)) + '</span>';
    return '<a class="cp11-job cp11-j-' + r.tone + '" href="' + jobHref(r) + '"><span class="cp11-job-ic">' + ic(r.icon) + '</span><span class="cp11-job-b"><b>' + esc(r.propName) + '</b><small>' + sub + '</small></span>' +
      '<span class="cp11-job-r">' + stChip(r) + when + '</span>' + ic('chevr', 'cp11-go') + (o.track === false || !m ? '' : '<span class="cux-mc" aria-hidden="true">' + m.steps.map(function (x) { return '<i class="is-' + x.st + '"></i>'; }).join('') + '<small>' + esc(t(L('Tahap', 'Stage'))) + ' ' + (m.done ? 5 : m.m + 1) + '/5</small></span>') + '</a>';
  }
  function blocked() { return A.stateCard('noperm', K.MSG.blocked, null, L('Akses tidak aktif', 'Access not active')); }
  function noAccess(back) { return A.stateCard('noperm', K.MSG.scope, A.btn('blue', L('Kembali', 'Back'), 'arrowl', { go: back || 'HOM-CLT-001' }), L('Tidak ada akses', 'No access')); }
  function loadErr() { return A.stateCard('error', K.MSG.loadErr, A.btn('blue', K.MSG.retry, 'refresh', { act: 'retry' })); }
  function emptyBox(msg, actions) { return '<div class="cp11-empty">' + ic('package') + '<p>' + t(msg) + '</p>' + (actions ? '<div class="cp11-empty-a">' + actions + '</div>' : '') + '</div>'; }
  function clientOnly() { return A.stateCard('noperm', L('Layar ini untuk pengguna portal klien.', 'This screen is for client portal users.'), A.backBtn('blue')); }
  // Client guard: returns an html string to show instead of the screen, or null.
  function guard() { var s = sc(); if (!s.client) return clientOnly(); if (s.blocked) return blocked(); return null; }
  function contactCard(title, sub) {
    return '<section class="cp11-help">' + ic('headset') + '<div><b>' + t(title || L('Butuh bantuan cepat?', 'Need quick help?')) + '</b><span>' + t(sub || L('Tim kami siap membantu Anda.', 'Our team is ready to help you.')) + '</span></div>' +
      '<a class="btn btn-outline" href="tel:+62361900100">' + ic('phone') + '<span>' + t(L('Hubungi Kami', 'Contact Us')) + '</span></a></section>';
  }
  function search(ph, val) { return '<label class="cp11-q">' + ic('search') + '<input type="search" data-f="q" value="' + esc(val || '') + '" placeholder="' + t(ph) + '" enterkeyhint="search"></label>'; }
  function selF(key, label, opts, v) { return '<label class="cp11-f"><span class="sr">' + t(label) + '</span><select data-f="' + key + '"><option value="">' + t(label) + ': ' + t(L('Semua', 'All')) + '</option>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(v || '') === String(o[0]) ? ' selected' : '') + '>' + t(o[1]) + '</option>'; }).join('') + '</select></label>'; }
  function dateF(key, label, v) { return '<label class="cp11-f cp11-fd"><span>' + t(label) + '</span><input type="date" data-f="' + key + '" value="' + esc(v || '') + '"></label>'; }
  function back(id, label) { return '<a class="cp11-back" href="' + href(id) + '">' + ic('arrowl') + '<span>' + t(label || L('Kembali', 'Back')) + '</span></a>'; }

  /* Property selector (§3, §24): remembered by the engine for every portal screen. */
  document.addEventListener('change', function (e) {
    var el = e.target.closest && e.target.closest('[data-cp11-prop]');
    if (!el) return;
    var r = K.setProp(cx(), el.value);
    if (!r.ok) { fail(r); return; }
    var q = Object.assign({}, A.S.q); delete q.prop; A.go(A.S.screen, A.S.rec, q); A.rerender();
  });

  /* ---------- Self-service dialogs (§7, §9, §10) ---------- */
  function winOpts() { return K.WINDOWS.map(function (w) { return [w.join('|'), w.join('–')]; }); }
  // Pickup orders the client can still move or cancel: before the driver leaves for reschedule, before on-the-way for cancel.
  function movable(kind) {
    var ok = kind === 'cancel' ? ['requested', 'sched', 'assigned'] : ['requested', 'sched', 'assigned', 'otw', 'arrived'];
    return K.active(cx(), 'all').filter(function (r) { return r.kind === 'pickup' && ok.indexOf(r.st) >= 0; });
  }
  function ordPick(kind, id) {
    if (id) return '<input type="hidden" name="ord" value="' + esc(id) + '">';
    var list = movable(kind);
    return fld(L('Pesanan pickup', 'Pickup order'), sel('ord', list.map(function (r) { return [r.id, [r.id + ' · ' + r.propName + ' · ' + day(r.date) + ' ' + (r.win || []).join('–'), r.id + ' · ' + r.propName + ' · ' + day(r.date) + ' ' + (r.win || []).join('–')]]; })), { req: true, wide: true });
  }
  function reschedDlg(id) {
    if (!id && !movable('resched').length) { A.toast(L('Tidak ada pickup yang bisa dijadwalkan ulang.', 'No pickup can be rescheduled.'), 'warn'); return; }
    dlg({ title: L('Request Reschedule', 'Request Reschedule'), icon: 'calendar', ok: L('Kirim Permintaan', 'Send Request'),
      sub: t(L('Pickup yang belum berjalan langsung dipindah. Pickup yang sedang berjalan atau dari jadwal rutin menunggu konfirmasi tim JFRESH.', 'A pickup that has not started moves at once. A running pickup or one from the recurring schedule waits for the JFRESH team.')),
      body: ordPick('resched', id) + fld(L('Tanggal baru', 'New date'), '<input type="date" name="date" min="' + esc(K.today()) + '" value="' + esc(K.u.addDays(K.today(), 1)) + '">', { req: true }) +
        fld(L('Jendela waktu', 'Time window'), sel('win', winOpts(), '09:00|10:00'), { req: true }) + fld(L('Alasan', 'Reason'), area('reason', '', L('Contoh: tamu check-out lebih siang', 'Example: guests check out later')), { req: true, wide: true }),
      onOk: function (v, el) {
        v = vals(el); var r = K.requestReschedule(cx(), v.ord, { date: v.date, win: String(v.win).split('|'), reason: v.reason });
        if (!r.ok) return errMsg(r);
        goToast('CLP-004', r.request.id, r.applied ? L('Jadwal pickup diperbarui.', 'Pickup schedule updated.') : L('Permintaan terkirim. Menunggu konfirmasi tim JFRESH.', 'Request sent. Waiting for the JFRESH team.'));
        return true;
      } });
  }
  function cancelDlg(id) {
    if (!id && !movable('cancel').length) { A.toast(L('Tidak ada pickup yang bisa dibatalkan.', 'No pickup can be cancelled.'), 'warn'); return; }
    dlg({ title: L('Batalkan Permintaan', 'Cancel Request'), icon: 'xc', ok: L('Batalkan Pickup', 'Cancel Pickup'),
      sub: t(L('Pickup yang sudah berjalan tidak bisa dibatalkan dari portal.', 'A pickup already under way cannot be cancelled from the portal.')),
      body: ordPick('cancel', id) + fld(L('Alasan pembatalan', 'Cancellation reason'), area('reason', '', L('Contoh: linen belum siap', 'Example: linen not ready')), { req: true, wide: true }),
      onOk: function (v, el) {
        v = vals(el); var r = K.requestCancel(cx(), v.ord, { reason: v.reason });
        if (!r.ok) return errMsg(r);
        goToast('CLP-004', r.request.id, r.applied ? L('Pickup dibatalkan.', 'Pickup cancelled.') : L('Permintaan pembatalan terkirim.', 'Cancellation request sent.'));
        return true;
      } });
  }
  function schedDlg(schId) {
    var acts = [['skip', L('Lewati satu hari', 'Skip one day'), 'xc'], ['reschedule', L('Pindah tanggal', 'Move a date'), 'calendar'], ['pause', L('Jeda sementara', 'Pause for a while'), 'pause']];
    dlg({ title: L('Ubah Jadwal Rutin', 'Change Recurring Schedule'), icon: 'calendar', ok: L('Kirim Permintaan', 'Send Request'),
      sub: t(L('Jadwal rutin mengikuti kontrak. Perubahan selalu menunggu persetujuan tim JFRESH.', 'The recurring schedule follows the contract. Changes always wait for the JFRESH team.')),
      body: fld(L('Perubahan', 'Change'), G.choice('act', acts, 'skip'), { req: true, wide: true }) +
        fld(L('Tanggal (lewati / mulai jeda)', 'Date (skip / pause from)'), '<input type="date" name="date" min="' + esc(K.today()) + '" value="' + esc(K.u.addDays(K.today(), 1)) + '">') +
        fld(L('Pindah dari tanggal', 'Move from date'), '<input type="date" name="from" min="' + esc(K.today()) + '">') + fld(L('Ke tanggal', 'To date'), '<input type="date" name="to" min="' + esc(K.today()) + '">') +
        fld(L('Alasan', 'Reason'), area('reason', ''), { req: true, wide: true }),
      onOk: function (v, el) {
        v = vals(el); var f = { act: v.act, reason: v.reason };
        if (v.act === 'reschedule') { f.from = v.from; f.to = v.to; } else { f.date = v.date; if (v.act === 'pause') { f.from = v.date; f.to = v.to || null; } }
        var r = K.requestScheduleChange(cx(), schId, f);
        if (!r.ok) return errMsg(r);
        goToast('CLP-004', r.request.id, L('Permintaan terkirim. Menunggu persetujuan tim JFRESH.', 'Request sent. Waiting for the JFRESH team.'));
        return true;
      } });
  }

  /* ---------- Documents: view / download / share (§14) ---------- */
  function docView(id) {
    var r = K.viewDoc(cx(), id); if (!r.ok) return fail(r);
    dlg({ title: L(r.title, r.title), icon: 'download', ok: L('Unduh', 'Download'), sub: esc(r.sub),
      body: '<div class="cp11-doc">' + kv(r.rows.map(function (x) { return [L(x[0], x[0]), esc(x[1])]; })) + '</div>',
      onOk: function () { docDownload(id); return true; } });
  }
  function docDownload(id) {
    var r = K.downloadDoc(cx(), id); if (!r.ok) return fail(r);
    H.download(r.name, r.body, r.mime); A.toast(L('Dokumen diunduh.', 'Document downloaded.'));
  }
  function docShare(id) {
    dlg({ title: L('Bagikan Dokumen', 'Share Document'), icon: 'link', ok: L('Bagikan', 'Share'), sub: mono(id) + ' · ' + t(L('Tautan berlaku 7 hari.', 'The link is valid for 7 days.')),
      body: fld(L('Email penerima', 'Recipient email'), inp('to', '', { type: 'email', ph: L('nama@perusahaan.com', 'name@company.com') }), { req: true, wide: true }) + fld(L('Pesan (opsional)', 'Message (optional)'), area('note', ''), { wide: true }),
      onOk: function (v, el) { v = vals(el); var r = K.shareDoc(cx(), id, { to: v.to, note: v.note }); if (!r.ok) return errMsg(r); A.toast(L('Dokumen dibagikan ke ' + r.share.to + ' (berlaku sampai ' + r.share.exp.slice(0, 10) + ').', 'Document shared with ' + r.share.to + ' (valid until ' + r.share.exp.slice(0, 10) + ').')); return true; } });
  }
  // Sharing depends on the user's client role only (the engine re-checks on share): ask the engine once per user.
  var SHARE = {};
  function shareRole(id) { var u = cx().uid; if (!(u in SHARE)) SHARE[u] = K.canShare(cx(), id); return SHARE[u]; }
  var DOC_TONE = { pod: 'ok', dn: 'info', sc: 'ok', ret: 'warn', inv: 'appr', stmt: 'appr', res: 'info', contract: 'mute' };
  function docRow(d, o) {
    o = o || {};
    var share = o.share !== false && d.share && shareRole(d.id);
    return '<div class="cp11-docr"><span class="cp11-docr-ic cp11-dt-' + (DOC_TONE[d.type] || 'info') + '">' + ic(d.icon) + '</span><span class="cp11-docr-b"><b>' + t(d.n) + '</b><small>' + (t(d.n).indexOf(t(d.typeLabel)) === 0 ? '' : t(d.typeLabel) + ' · ') + esc(d.propName) + ' · ' + esc(day(d.date)) + '</small></span>' +
      '<span class="cp11-docr-a">' + A.btn('ghost', L('Lihat', 'View'), 'eye', { act: 'docView', val: d.id, cls: 'btn-sm' }) + A.btn('ghost', L('Unduh', 'Download'), 'download', { act: 'docGet', val: d.id, cls: 'btn-sm' }) +
      (share ? A.btn('ghost', L('Bagikan', 'Share'), 'link', { act: 'docShare', val: d.id, cls: 'btn-sm' }) : '') + '</span></div>';
  }
  function docChips(list) {
    return '<div class="cp11-dchips">' + list.map(function (d) { return '<button type="button" class="cp11-dchip cp11-dt-' + (DOC_TONE[d.type] || 'info') + '" data-act="docView" data-val="' + esc(d.id) + '">' + ic(d.icon) + '<span>' + t(d.typeLabel) + '</span></button>'; }).join('') + '</div>';
  }
  var DOC_ACT = { docView: function (el) { docView(el.getAttribute('data-val')); }, docGet: function (el) { docDownload(el.getAttribute('data-val')); }, docShare: function (el) { docShare(el.getAttribute('data-val')); } };
  function acts(x) { return Object.assign({}, DOC_ACT, { resched: function (el) { reschedDlg(el.getAttribute('data-val')); }, cancelOrd: function (el) { cancelDlg(el.getAttribute('data-val')); }, schedChg: function (el) { schedDlg(el.getAttribute('data-val')); } }, x || {}); }

  /* ---------- Job detail: one service in motion (§12, §13) ---------- */
  var MSG_ST = {
    requested: L('Permintaan Anda sudah diterima. Tim JFRESH akan mengonfirmasi jadwal.', 'Your request was received. The JFRESH team will confirm the schedule.'),
    sched: L('Pickup sudah dijadwalkan.', 'The pickup is scheduled.'), assigned: L('Driver JFRESH sudah ditugaskan.', 'A JFRESH driver is assigned.'),
    otw: L('Driver JFRESH sedang menuju lokasi Anda.', 'The JFRESH driver is on the way to you.'), arrived: L('Driver JFRESH sudah tiba.', 'The JFRESH driver has arrived.'),
    process: L('Cucian Anda sedang diproses di plant JFRESH.', 'Your laundry is being processed at the JFRESH plant.'), washing: L('Cucian Anda sedang dicuci.', 'Your laundry is being washed.'),
    finishing: L('Cucian Anda dalam finishing dan pemeriksaan kualitas.', 'Your laundry is in finishing and quality check.'), packing: L('Cucian Anda sedang dikemas.', 'Your laundry is being packed.'),
    ready: L('Cucian siap dikirim.', 'The laundry is ready to deliver.'), dassigned: L('Driver JFRESH sudah ditugaskan untuk delivery.', 'A JFRESH driver is assigned for delivery.'),
    dotw: L('Cucian sedang dalam pengiriman.', 'The laundry is out for delivery.'), darrived: L('Driver JFRESH sudah tiba untuk delivery.', 'The JFRESH driver has arrived for delivery.'),
    delivered: L('Cucian sudah diterima.', 'The laundry has been received.'), done: L('Layanan selesai.', 'Service complete.'),
    issue: L('Ada kendala pada layanan ini. Tim JFRESH sedang menanganinya.', 'There is a problem with this service. The JFRESH team is handling it.'),
    returned: L('Sebagian cucian dikembalikan ke plant untuk ditangani ulang.', 'Part of the laundry went back to the plant for rework.'), cancelled: L('Layanan ini dibatalkan.', 'This service was cancelled.')
  };
  /* ---------- Order Detail (NP-JFRESH-CUST-ORDER-DETAIL-001) ----------
     Presentation of a multi-menu Pickup Request: one card per service (menu + service type), one item per row with
     the quantity on the right, a weight-based card for Signature Kiloan, and a summary that uses the stored estimate
     (JFCPR at order time) or the actual amount from JFCFA once it exists. Nothing is priced again here. */
  var CPR = window.JFCPR || K.CPR;
  function cprItem(l) { return CPR && CPR.itemLabel ? t(CPR.itemLabel(l.item, l.n)) : esc(l.n); }
  function pcsTxt(n) { return esc(fmt.num(n, 0)) + ' pcs'; }
  function speedStrip(m) {
    var sv = CPR && CPR.SPEED_VIEW[m.speed], dur = CPR && CPR.durLabel ? CPR.durLabel(m.sla) : null;
    // Orders made before the durations were confirmed have no snapshot: fall back to the service-type master (not for Staff service).
    if (!dur && !m.staff && CPR && CPR.slaFor) dur = CPR.slaFor(m.menu, m.speed);
    if (!sv) return '';
    return '<div class="cod-tw"><small class="cod-lbl">' + t(L('Tipe Pengerjaan', 'Service Type')) + '</small><div class="cod-type cod-t-' + sv.k + '">' + ic(sv.icon) + '<b>' + t(sv.n) + '</b>' + (dur ? '<span class="cod-dur">' + t(dur) + '</span>' : '') + '</div></div>';
  }
  function itemRows(lines) {
    return '<div class="cod-tbl" role="table"><div class="cod-th" role="row"><span role="columnheader">' + t(L('Nama Barang', 'Item Name')) + '</span><span role="columnheader">' + t(L('Jumlah', 'Quantity')) + '</span></div>' +
      '<ul class="cod-items" role="rowgroup">' + lines.map(function (l) { return '<li role="row"><span class="cod-in" role="cell">' + cprItem(l) + '</span><span class="cod-iq num" role="cell">' + pcsTxt(l.qty) + '</span></li>'; }).join('') + '</ul></div>';
  }
  function nItems(n) { return esc(fmt.num(n, 0)) + ' ' + t(L('barang', n === 1 ? 'item' : 'items')); }
  /* v1.1 hierarchy: icon · "Jenis Layanan" · service name · description · billing basis · service type strip (with duration) ·
     item table (Nama Barang | Jumlah) · weight for kiloan · "Subtotal · N barang (· X kg)". actKg = actual kiloan weight (JFCFA), display only. */
  function svcCard(m, actKg) {
    var mn = CPR && CPR.MENU[m.menu], desc = CPR && CPR.MENU_DESC[m.menu], kil = m.menu === 'kiloan';
    var lines = kil ? (m.soil || []) : (m.lines || []), pcs = lines.reduce(function (a, l) { return a + (+l.qty || 0); }, 0);
    var svn = m.svcName ? (Array.isArray(m.svcName) ? m.svcName : L(m.svcName, m.svcName)) : null;
    var sub = kil || m.staff ? svn : null;   // Signature Kiloan keeps its commercial service name (e.g. Signature Express Care) as a second line
    var bill = kil ? L('Ditagih per kilogram', 'Billed per kilogram') : L('Ditagih per item', 'Billed per item');
    var body = '';
    if (kil) {
      body += '<ul class="cod-kv">' + (m.rate != null ? '<li><span>' + t(L('Harga per kilogram', 'Price per kilogram')) + '</span><b class="num">' + esc(rp(m.rate)) + '/kg</b></li>' : '') +
        '<li><span>' + ic('scale') + t(L('Estimasi Berat', 'Estimated Weight')) + '</span><b class="num">' + esc(kg(m.kg)) + '</b></li>' +
        (actKg != null ? '<li class="is-act"><span>' + ic('checkc') + t(L('Berat Aktual', 'Actual Weight')) + '</span><b class="num">' + esc(kg(actKg)) + '</b></li>' : '') + '</ul>';
      if (lines.length) body += '<p class="cod-sl">' + t(L('Daftar Barang', 'Item List')) + '</p>';
    }
    if (lines.length) body += itemRows(lines);
    if (kil && lines.length) body += '<p class="cod-fine">' + ic('scale') + t(L('Daftar barang hanya mencatat jumlah. Tagihan dihitung per kilogram.', 'The item list only records the count. Billing is per kilogram.')) + '</p>';
    var meta = [pcs > 0 ? nItems(pcs) : '', kil && m.kg ? esc(kg(m.kg)) : ''].filter(Boolean).join(' · ');
    body += '<div class="cod-sub"><span>' + t(L('Subtotal', 'Subtotal')) + (meta ? ' <small>· ' + meta + '</small>' : '') + '</span><b class="num">' + (m.sub == null ? t(CPR ? CPR.MSG.noprice : L('Harga Belum Tersedia', 'Price Not Available')) : esc(rp(m.sub))) + '</b></div>';
    return '<article class="cod-svc cod-m-' + esc(m.menu) + '"><header><span class="cod-svc-ic">' + ic(mn && mn.icon || 'package') + '</span><div><small class="cod-lbl">' + t(L('Jenis Layanan', 'Service Category')) + '</small><h3>' + (mn ? t(mn.n) : esc(m.menu)) + '</h3>' +
      (sub ? '<small class="cod-svn">' + t(sub) + '</small>' : '') + (desc ? '<small>' + t(desc) + '</small>' : '') + '<span class="cod-bill">' + ic(kil ? 'scale' : 'list') + t(bill) + '</span></div></header>' + speedStrip(m) + body + '</article>';
  }
  function svcCards(menus, actKg) { return '<div class="cod-svcs">' + (menus || []).map(function (m) { return svcCard(m, m.menu === 'kiloan' ? actKg : null); }).join('') + '</div>'; }
  // Staff view (CLP-004 Request Detail) keeps the compact estimate summary; the customer view uses the single Ringkasan Biaya card below.
  function orderSum(menus, est, act) {
    menus = menus || []; est = est || {};
    var nSvc = menus.length, pcs = est.phys != null ? est.phys : menus.reduce(function (a, m) { return a + (m.menu === 'kiloan' ? (m.pcs || 0) : (m.lines || []).reduce(function (b, l) { return b + l.qty; }, 0)); }, 0);
    var kil = menus.filter(function (m) { return m.menu === 'kiloan' && m.kg > 0; })[0];
    var hasAct = act && act.net != null, total = hasAct ? act.net : est.total;
    var meta = [esc(nSvc) + ' ' + t(L('layanan', nSvc === 1 ? 'service' : 'services')), pcs > 0 ? nItems(pcs) : '', kil ? esc(kg(hasAct && act.kg != null ? act.kg : kil.kg)) : ''].filter(Boolean).join(' · ');
    var rows = [];
    if (!hasAct && est.discount) rows.push('<li><span>' + t(L('Harga normal', 'Standard price')) + '</span><span class="num">' + esc(rp(est.gross)) + '</span></li><li><span>' + t(L('Diskon / Harga Khusus', 'Discount / Special Price')) + '</span><span class="num">' + (est.discount < 0 ? '+' + esc(rp(-est.discount)) : '−' + esc(rp(est.discount))) + '</span></li>');
    if (hasAct && est.total != null && est.total !== act.net) rows.push('<li><span>' + t(L('Estimasi awal', 'Initial estimate')) + '</span><span class="num">' + esc(rp(est.total)) + '</span></li>');
    return '<section class="cod-sum' + (hasAct ? ' is-act' : '') + '"><div class="cod-sum-h"><div><small>' + t(hasAct ? L('Total Aktual', 'Actual Total') : L('Estimasi Total', 'Estimated Total')) + '</small><span>' + meta + '</span></div>' +
      '<b class="num">' + (total == null ? t(CPR ? CPR.MSG.noprice : L('Harga Belum Tersedia', 'Price Not Available')) : esc(rp(total))) + '</b></div>' + (rows.length ? '<ul>' + rows.join('') + '</ul>' : '') +
      '<p>' + ic('bulb') + t(hasAct ? L('Berdasarkan jumlah dan berat aktual saat diterima laundry.', 'Based on the actual quantity and weight at receiving.') : L('Harga akhir mengikuti hasil verifikasi laundry.', 'The final price follows the laundry verification.')) + '</p></section>';
  }
  function cfaView(ord) { try { return window.JFCFA && JFCFA.customerView ? JFCFA.customerView(cx(), ord) : null; } catch (e) { return null; } }
  function cfaAct(ord) { var v = cfaView(ord); return v && v.act ? v.act : null; }
  function locBlock(loc, propName) {
    if (!loc) return '';
    var addr = [loc.addr, loc.city].filter(Boolean).join(', ');
    return '<div class="cod-loc">' + ic('pin') + '<div><b>' + esc(loc.name || propName) + '</b>' + (loc.kind ? ' <span class="cod-lk">' + t(lk(loc.kind)) + '</span>' : '') +
      (addr ? '<p>' + esc(addr) + '</p>' : '') + (loc.notes ? '<small>' + esc(loc.notes) + '</small>' : '') +
      (loc.maps ? '<a href="' + esc(loc.maps) + '" target="_blank" rel="noopener noreferrer">' + t(L('Buka di Google Maps', 'Open in Google Maps')) + '</a>' : '') + '</div></div>';
  }
  function xsec(title, icon, body, open) { return '<details class="card cod-x"' + (open ? ' open' : '') + '><summary>' + ic(icon) + '<span>' + t(title) + '</span>' + ic('chevd', 'cod-x-c') + '</summary><div class="cod-x-b">' + body + '</div></details>'; }

  /* ---------- NP-JFRESH-CUST-ORDER-DETAIL-001 v1.1 — Unified Customer Order Experience ----------
     Customer-friendly status: a display mapping of the canonical job status (JFCLP M.CST) plus the pickup approval (JFCFA).
     No new statuses are stored; a step is only "done" once the canonical data says so. */
  var OST = {
    wait: [L('Menunggu Persetujuan', 'Awaiting Approval'), 'appr', 'clock', 1],
    appr: [L('Penjemputan Disetujui', 'Pickup Approved'), 'info', 'calendar', 2],
    picked: [L('Laundry Dijemput', 'Laundry Picked Up'), 'ok', 'truck', 3],
    proc: [L('Sedang Diproses', 'In Process'), 'ok', 'washer', 3],
    ready: [L('Siap Dikembalikan', 'Ready to Return'), 'appr', 'package', 5],
    done: [L('Selesai', 'Completed'), 'ok', 'checkc', 6],
    rejected: [L('Penjemputan Ditolak', 'Pickup Rejected'), 'crit', 'xc', 1],
    declined: [L('Penjemputan Tidak Dilanjutkan', 'Pickup Not Continued'), 'crit', 'xc', 1],
    cancelled: [L('Dibatalkan', 'Cancelled'), 'mute', 'xc', -1],
    issue: [L('Ada Kendala', 'Issue'), 'crit', 'alert', -1],
    returned: [L('Sebagian Ditangani Ulang', 'Partly Reworked'), 'warn', 'arrowl', -1]
  };
  var OSTEPS = [L('Diajukan', 'Submitted'), L('Disetujui', 'Approved'), L('Dijemput', 'Picked Up'), L('Diproses', 'Processing'), L('Siap Kembali', 'Ready'), L('Selesai', 'Completed')];
  var OMSG = {
    wait: L('Tim JFRESH sedang meninjau permintaan dan jadwal penjemputan Anda.', 'The JFRESH team is reviewing your request and pickup schedule.'),
    waitFee: L('Penjemputan dikenakan biaya. Mohon setujui atau tolak biaya di bawah agar tim JFRESH dapat melanjutkan.', 'The pickup has a fee. Please accept or decline it below so the JFRESH team can continue.'),
    picked: L('Laundry sudah dijemput dan diterima JFRESH. Proses pencucian segera dimulai.', 'The laundry was picked up and received by JFRESH. Washing starts soon.'),
    rejected: L('Penjemputan untuk pesanan ini tidak tersedia. Tim JFRESH akan menghubungi Anda.', 'Pickup is not available for this order. The JFRESH team will contact you.'),
    declined: L('Anda tidak menyetujui biaya penjemputan, jadi penjemputan tidak dilanjutkan. Tim JFRESH akan menghubungi Anda.', 'You declined the pickup fee, so the pickup will not continue. The JFRESH team will contact you.'),
    cancelled: L('Pesanan ini dibatalkan.', 'This order was cancelled.')
  };
  function svcOf(v, k) { return v ? v.svc.filter(function (x) { return x.k === k; })[0] || null : null; }
  function ordState(r, v) {
    var st = r.st || 'requested', pk = svcOf(v, 'pickup'), k;
    if (st === 'cancelled') k = 'cancelled';
    else if (pk && pk.st === 'rejected') k = 'rejected';
    else if (pk && pk.st === 'paid' && pk.confirm === 'declined') k = 'declined';
    else if (st === 'issue' || st === 'returned') k = st;
    else if (['requested', 'sched', 'assigned', 'otw', 'arrived'].indexOf(st) >= 0) k = st === 'requested' || (pk && (pk.st === 'pending' || (pk.st === 'paid' && pk.confirm !== 'confirmed'))) ? 'wait' : 'appr';
    else if (st === 'process') k = 'picked';
    else if (['ready', 'dassigned', 'dotw', 'darrived'].indexOf(st) >= 0) k = 'ready';
    else if (st === 'delivered' || st === 'done') k = 'done';
    else k = 'proc';
    var d = OST[k][3];
    if (d < 0 && k !== 'cancelled') d = [2, 3, 3, 5, 6, 6][r.step || 0] || 2;   // issue / partly reworked keep the last reached step
    var msg = k === 'wait' && pk && pk.st === 'paid' && pk.confirm === 'pending' ? OMSG.waitFee : OMSG[k] || MSG_ST[st] || null;
    var ms = r.ms || null, lab = OST[k][0];
    // Laundry already with JFRESH: the label and sentence follow the five customer milestones (no production stage names).
    if (ms && ['picked', 'proc', 'ready', 'done'].indexOf(k) >= 0) { lab = ms.label; msg = k === 'ready' || k === 'done' ? msg : msMsg(r); }
    return { k: k, l: lab, tone: OST[k][1], icon: OST[k][2], done: d, msg: msg, pk: pk };
  }
  function ordSteps(sx, r) {
    if (sx.done < 0) return '';
    // NP-JFRESH-CLIENT-UX-001 §11: one timeline vocabulary in the portal: the five customer milestones. Pickup approval
    // (Menunggu Persetujuan / Disetujui / Ditolak) is shown as the state of milestone 1 (Penjemputan) by the chip and message.
    var m = r && r.st ? msOf(r) : null;
    if (m || (r && !r.id)) {
      if (!m) m = { steps: K.MILESTONES.map(function (x, i) { return { k: x[0], l: x[1], i: x[2], st: i === 0 ? 'cur' : 'todo' }; }) };
      var bad0 = ['rejected', 'declined', 'issue', 'returned'].indexOf(sx.k) >= 0;
      if (bad0) m = Object.assign({}, m, { steps: m.steps.map(function (x) { return Object.assign({}, x, { st: x.st === 'cur' ? 'bad' : x.st }); }) });
      return msTrack(m);
    }
    var bad = ['rejected', 'declined', 'issue', 'returned'].indexOf(sx.k) >= 0;
    return '<ol class="cod-steps" aria-label="' + esc(t(L('Progres pesanan', 'Order progress'))) + '">' + OSTEPS.map(function (l, i) {
      var c = i < sx.done ? 'done' : i === sx.done ? (bad ? 'bad' : 'cur') : 'todo';
      return '<li class="is-' + c + '"' + (c === 'cur' || c === 'bad' ? ' aria-current="step"' : '') + '><span class="cod-dot">' + (c === 'done' ? ic('check') : c === 'bad' ? ic('alert') : '') + '</span><span class="cod-sl2">' + t(l) + '</span></li>';
    }).join('') + '</ol>';
  }
  // Transport state as the customer reads it: never "free" before approval, never Rp0 for something that does not apply.
  function feeTxt(s) {
    if (!s) return null;
    if (s.st === 'pending') return '<span class="cod-pend">' + t(L('Menunggu Konfirmasi', 'Awaiting Confirmation')) + '</span>';
    if (s.st === 'free') return '<span class="cod-free">' + t(L('Gratis', 'Free')) + '</span>';
    if (s.st === 'rejected') return '<span class="cod-na">' + t(L('Tidak tersedia', 'Not available')) + '</span>';
    return '<span class="num">' + esc(rp(s.fee)) + '</span>' + (s.confirm === 'pending' ? '<small class="cod-pend">' + t(L('Menunggu persetujuan Anda', 'Waiting for your approval')) + '</small>' : s.confirm === 'declined' ? '<small class="cod-na">' + t(L('Anda tolak', 'Declined by you')) + '</small>' : '');
  }
  function feeOpen(s) { return !!(s && (s.st === 'pending' || (s.st === 'paid' && s.confirm === 'pending'))); }
  function feeBtns(v, s) {
    return s && s.st === 'paid' && s.confirm === 'pending' ? '<div class="cod-feeb">' + A.btn('blue', L('Setuju & Lanjutkan', 'Agree & Continue'), 'check', { act: 'cfaYes', val: v.ord + '|' + s.k, cls: 'btn-sm' }) + A.btn('outline', L('Tidak Setuju', 'Decline'), 'xc', { act: 'cfaNo', val: v.ord + '|' + s.k, cls: 'btn-sm' }) + '</div>' : '';
  }
  // Ringkasan Biaya: one summary only. Amounts come from JFCFA.billing (stored estimate, or the actual amount once known); nothing is priced here.
  function costCard(o, v) {
    var est = o.est || {}, b = v && v.billing, hasAct = !!(b && b.basis === 'act');
    var gross = b ? b.subtotal : est.gross, disc = b ? b.discount : est.discount, net = b ? b.net : est.total, total = b ? b.total : est.total;
    var pk = svcOf(v, 'pickup'), dl = v && v.ret === 'delivery' ? svcOf(v, 'delivery') : null, open = feeOpen(pk) || feeOpen(dl);
    var menus = o.menus || [], pcs = est.phys != null ? est.phys : 0, kil = menus.filter(function (m) { return m.menu === 'kiloan' && m.kg > 0; })[0];
    var kgv = kil ? (hasAct && v.act && v.act.kg != null ? v.act.kg : kil.kg) : null;
    var meta = [esc(menus.length) + ' ' + t(L('layanan', menus.length === 1 ? 'service' : 'services')), pcs > 0 ? nItems(pcs) : '', kgv != null ? esc(kg(kgv)) : ''].filter(Boolean).join(' · ');
    var noP = t(CPR ? CPR.MSG.noprice : L('Harga Belum Tersedia', 'Price Not Available'));
    var rows = [[hasAct ? L('Biaya Laundry', 'Laundry Fee') : L('Estimasi Biaya Laundry', 'Estimated Laundry Fee'), gross == null ? noP : '<span class="num">' + esc(rp(gross)) + '</span>']];
    if (disc) rows.push([L('Diskon / Harga Khusus', 'Discount / Special Price'), '<span class="num cod-disc">' + (disc < 0 ? '+' + esc(rp(-disc)) : '−' + esc(rp(disc))) + '</span>']);
    if (pk) rows.push([L('Biaya Penjemputan', 'Pickup Fee'), feeTxt(pk)]);
    if (dl) rows.push([L('Biaya Pengantaran', 'Delivery Fee'), feeTxt(dl)]);
    if (hasAct && est.total != null && est.total !== net) rows.push([L('Estimasi awal laundry', 'Initial laundry estimate'), '<span class="num cod-old">' + esc(rp(est.total)) + '</span>']);
    var fine = open ? L('Biaya penjemputan atau pengantaran ditambahkan setelah dikonfirmasi tim JFRESH.', 'Pickup or delivery fees are added once confirmed by the JFRESH team.')
      : hasAct ? L('Berdasarkan jumlah dan berat aktual saat diterima laundry.', 'Based on the actual quantity and weight at receiving.') : L('Harga akhir mengikuti hasil verifikasi laundry.', 'The final price follows the laundry verification.');
    return '<section class="card cod-cost' + (hasAct ? ' is-act' : '') + '"><h2 class="cod-h">' + ic('invoice') + t(L('Ringkasan Biaya', 'Price Summary')) + '</h2><p class="cod-meta">' + meta + '</p>' +
      '<ul class="cod-rows">' + rows.map(function (x) { return '<li><span>' + t(x[0]) + '</span><span class="cod-rv">' + x[1] + '</span></li>'; }).join('') + '</ul>' +
      '<div class="cod-total"><span>' + t(hasAct && !open ? L('Total', 'Total') : L('Estimasi Total', 'Estimated Total')) + '</span><b class="num">' + (total == null ? noP : esc(rp(total))) + '</b></div>' +
      '<p class="cod-fine">' + ic('bulb') + t(fine) + '</p>' + feeBtns(v || {}, pk) + feeBtns(v || {}, dl) + '</section>';
  }
  // Potensi Gratis Antar & Jemput: conditional message from the JFCFA evaluation; full conditions behind "Lihat Ketentuan".
  function eligCard(v) {
    var pk = svcOf(v, 'pickup'); if (!pk) return '';
    var e = pk.cur || {}, tone, msg;
    if (pk.st === 'free') { tone = 'ok'; msg = L('Penjemputan Anda disetujui gratis oleh tim JFRESH.', 'Your pickup was approved free of charge by the JFRESH team.'); }
    else if (pk.st === 'paid') { tone = 'info'; msg = L('Pesanan ini di luar syarat gratis. Penjemputan dikenakan biaya ' + rp(pk.fee) + '.', 'This order is outside the free terms. The pickup fee is ' + rp(pk.fee) + '.'); }
    else if (pk.st === 'rejected') { tone = 'crit'; msg = L('Penjemputan tidak tersedia untuk pesanan ini.', 'Pickup is not available for this order.'); }
    else if (e.st === 'eligible') { tone = 'ok'; msg = L('Pesanan Anda berpotensi mendapat antar & jemput gratis. Menunggu persetujuan tim JFRESH.', 'Your order may qualify for free pickup & delivery. Waiting for the JFRESH team\'s approval.'); }
    else { tone = 'appr'; msg = L('Pesanan Anda akan ditinjau tim JFRESH sebelum penjemputan disetujui.', 'The JFRESH team will review your order before the pickup is approved.'); }
    function chk(ok, label, val) { var c = ok === true ? 'ok' : ok === false ? 'no' : 'q'; return '<li class="is-' + c + '">' + ic(ok === true ? 'checkc' : ok === false ? 'xc' : 'clock') + '<span>' + t(label) + '</span><b class="num">' + val + '</b></li>'; }
    var checks = '<ul class="cod-chk">' + chk(e.minOk, L('Nilai laundry (min. ' + rp(v.min) + ')', 'Laundry amount (min. ' + rp(v.min) + ')'), e.net == null ? t(L('Belum tersedia', 'Not available')) : esc(rp(e.net))) +
      chk(e.distOk, L('Jarak jalan (maks. ' + km(v.maxPickupKm) + ')', 'Road distance (max. ' + km(v.maxPickupKm) + ')'), pk.dist == null ? t(L('Belum diverifikasi', 'Not verified yet')) : esc(km(pk.dist))) + '</ul>';
    var terms = [
      L('Jarak jalan dari outlet maksimal ' + km(v.maxPickupKm) + '.', 'Road distance from the outlet is at most ' + km(v.maxPickupKm) + '.'),
      L('Nilai laundry minimal ' + rp(v.min) + ' per pesanan, dihitung setelah diskon atau harga khusus.', 'Laundry amount of at least ' + rp(v.min) + ' per order, counted after any discount or special price.'),
      L('Biaya penjemputan dan pengantaran tidak dihitung dalam minimum.', 'Pickup and delivery fees do not count toward the minimum.'),
      L('Berlaku untuk semua jenis pelanggan.', 'Applies to every customer type.'),
      L('Gratis hanya setelah disetujui tim JFRESH.', 'Free only after approval by the JFRESH team.'),
      L('Di luar syarat, tim JFRESH menentukan gratis, berbayar, atau tidak tersedia.', 'Outside these terms, the JFRESH team decides free, paid, or not available.'),
      L('Jika nilai aktual saat diterima di bawah minimum, pesanan ditinjau ulang oleh tim JFRESH.', 'If the actual amount at receiving is below the minimum, the JFRESH team reviews the order again.')
    ];
    return '<section class="card cod-elig"><h2 class="cod-h">' + ic('truck') + t(L('Potensi Gratis Antar & Jemput', 'Free Pickup & Delivery Eligibility')) + '</h2>' +
      '<p class="cod-msg cod-m-' + tone + '">' + t(msg) + '</p>' + (pk.st === 'pending' ? checks : '') +
      '<details class="cod-terms"><summary>' + t(L('Lihat Ketentuan', 'View Conditions')) + ic('chevd', 'cod-x-c') + '</summary><ul>' + terms.map(function (x) { return '<li>' + t(x) + '</li>'; }).join('') + '</ul></details></section>';
  }
  // Metode Pengembalian: three selectable cards on the existing JFCFA return choice (setReturn); locked once the return has started.
  var RET_OPT = [
    ['delivery', 'truck', L('Diantar ke Alamat Saya', 'Deliver to My Address'), L('Tim JFRESH mengantar cucian ke alamat Anda.', 'The JFRESH team brings the laundry to your address.')],
    ['self', 'building', L('Ambil Sendiri', 'Self Collection'), L('Ambil cucian di outlet JFRESH.', 'Collect the laundry at the JFRESH outlet.')],
    ['tbd', 'clock', L('Tentukan Nanti', 'Decide Later'), L('Pilih setelah cucian selesai.', 'Choose after the laundry is done.')]
  ];
  function retCard(v, sx) {
    if (!v || ['cancelled', 'rejected', 'declined', 'done'].indexOf(sx.k) >= 0) return '';
    var cur = v.ret === 'delivery' ? svcOf(v, 'delivery') : v.ret === 'self' ? svcOf(v, 'self') : null, lock = !!(cur && cur.started);
    var opts = RET_OPT.map(function (x) {
      var on = v.ret === x[0];
      return '<button type="button" class="cod-ret' + (on ? ' on' : '') + '" data-act="cfaRetC" data-val="' + esc(v.ord + '|' + x[0]) + '" aria-pressed="' + on + '"' + (lock && !on ? ' disabled' : '') + '>' +
        '<span class="cod-ret-ic">' + ic(x[1]) + '</span><span class="cod-ret-t"><b>' + t(x[2]) + '</b><small>' + t(x[3]) + '</small></span><span class="cod-ret-r" aria-hidden="true">' + (on ? ic('checkc') : '') + '</span></button>';
    }).join('');
    var st = cur ? '<p class="cod-rst">' + t(cur.k === 'delivery' ? L('Pengantaran', 'Delivery') : L('Ambil sendiri', 'Self collection')) + ': ' + A.chip(cur.tone, cur.st === 'pending' ? L('Menunggu Persetujuan', 'Awaiting Approval') : cur.stLabel) + '</p>' : '';
    return '<section class="card cod-retc"><h2 class="cod-h">' + ic('package') + t(L('Metode Pengembalian', 'Return Method')) + '</h2><div class="cod-rets" role="group" aria-label="' + esc(t(L('Metode Pengembalian', 'Return Method'))) + '">' + opts + '</div>' + st +
      '<p class="cod-fine">' + ic('bulb') + t(lock ? L('Pengembalian sudah berjalan dan tidak dapat diubah.', 'The return is already running and cannot be changed.') : L('Penjemputan tidak otomatis menjadi pengantaran. Pengantaran dan ambil sendiri perlu persetujuan tim JFRESH.', 'A pickup does not automatically become a delivery. Delivery and self collection need the JFRESH team\'s approval.')) + '</p></section>';
  }
  // Tindakan: one primary (Lacak Pesanan), secondary outline (Ubah Jadwal, Bantuan, Laporkan Masalah), destructive Batalkan Permintaan only when allowed.
  function ordActions(o, r, q, sx, here) {
    var s = sc(), c0 = cx(), b = [], lgSt = q && q.order ? q.order.st : null;
    var pendReq = (K.requests(c0, {}) || []).filter(function (x) { return x.ord === o.ord && x.stLive === 'submitted' && (x.type === 'reschedule' || x.type === 'cancel'); })[0];
    var live = ['cancelled', 'rejected', 'declined'].indexOf(sx.k) < 0;
    var canRes = live && !pendReq && s.perms.pickup && (lgSt ? ['requested', 'scheduled', 'assigned', 'ready'].indexOf(lgSt) >= 0 : ['requested', 'sched', 'assigned', 'otw', 'arrived'].indexOf(r.st) >= 0);
    var canCan = live && !pendReq && s.perms.pickup && (lgSt ? ['requested', 'scheduled', 'assigned', 'ready'].indexOf(lgSt) >= 0 : ['requested', 'sched', 'assigned'].indexOf(r.st) >= 0);
    if (r.id && r.active && s.perms.track) b.push(A.btn('blue', L('Lacak Pesanan', 'Track Order'), 'pin', { go: 'CLP-005', rec: r.id, cls: 'cod-pri' }));
    else if (here !== 'CLP-006' && open('CLP-006') && r.id) b.push(A.btn('blue', L('Lihat Pesanan', 'View Order'), 'list', { go: 'CLP-006', rec: r.id, cls: 'cod-pri' }));
    // NP-JFRESH-CLIENT-UX-003 §13: Pesan Lagi opens a new editable draft from this order (nothing is sent or copied as done).
    if (K.REORDER && K.REORDER.on && s.perms.pickup && r.id && o.job && (o.menus || []).length) b.push(A.btn(b.length ? 'outline' : 'blue', L('Pesan Lagi', 'Order Again'), 'refresh', { go: 'CLP-003', qs: 'again=' + encodeURIComponent(r.id), cls: b.length ? 'cux-again-b' : 'cod-pri cux-again-b' }));
    if (canRes) b.push(A.btn('outline', L('Ubah Jadwal', 'Reschedule'), 'calendar', { act: 'resched', val: o.ord }));
    b.push('<a class="btn btn-outline" href="tel:+62361900100">' + ic('headset') + '<span>' + t(L('Bantuan', 'Help')) + '</span></a>');
    if (s.perms.complaint && r.id) b.push(A.btn('outline', L('Laporkan Masalah', 'Report a Problem'), 'alert', { go: 'CLP-011', qs: 'ref=' + encodeURIComponent(r.dlv || r.ord || r.id) }));
    if (canCan) b.push(A.btn('danger', L('Batalkan Permintaan', 'Cancel Request'), 'xc', { act: 'cancelOrd', val: o.ord, cls: 'cod-del' }));
    var pn = pendReq ? '<p class="cod-msg cod-m-appr">' + t(pendReq.type === 'cancel' ? L('Permintaan pembatalan Anda menunggu konfirmasi tim JFRESH.', 'Your cancellation request is waiting for the JFRESH team.') : L('Permintaan ubah jadwal Anda menunggu konfirmasi tim JFRESH.', 'Your reschedule request is waiting for the JFRESH team.')) + '</p>' : '';
    return '<section class="card cod-acts"><h2 class="cod-h">' + ic('list') + t(L('Tindakan', 'Actions')) + '</h2>' + pn + '<div class="cod-btns">' + b.join('') + '</div></section>';
  }
  function pickCard(o, sx, r) {
    if (!o.date && !o.loc) return '';
    var sched = o.date ? esc(day(o.date)) + (o.win ? ' · ' + win(o.win) : '') : '—', k = sx.k, chip;
    if (k === 'wait') chip = A.chip('appr', L('Menunggu konfirmasi', 'Awaiting confirmation'), 'clock');
    else if (k === 'appr') chip = A.chip('ok', L('Terkonfirmasi', 'Confirmed'), 'checkc');
    else if (k === 'rejected' || k === 'declined') chip = A.chip('crit', L('Tidak tersedia', 'Not available'), 'xc');
    else if (k === 'cancelled') chip = A.chip('mute', L('Dibatalkan', 'Cancelled'), 'xc');
    else chip = A.chip('ok', L('Sudah dijemput', 'Picked up'), 'checkc');
    var pat = r.steps && r.steps[0] && r.steps[0].at;
    var pic = o.pic || (o.loc && o.loc.pic), ph = o.phone || (o.loc && o.loc.phone);
    return '<section class="card cod-pick"><h2 class="cod-h">' + ic('truck') + t(L('Jadwal & Lokasi Penjemputan', 'Pickup Schedule & Location')) + '</h2>' +
      '<div class="cod-when">' + ic('calendar') + '<div><small>' + t(k === 'wait' ? L('Jadwal yang diminta', 'Requested schedule') : L('Jadwal Penjemputan', 'Pickup Schedule')) + '</small><b>' + sched + '</b>' +
      (pat && ['picked', 'proc', 'ready', 'done'].indexOf(k) >= 0 ? '<small>' + t(L('Dijemput', 'Picked up')) + ' ' + dtm(pat) + '</small>' : '') + '</div>' + chip + '</div>' +
      locBlock(o.loc, o.propName) +
      (pic || ph ? '<div class="cod-pic">' + ic('phone') + '<span>' + (pic ? esc(pic) : '') + (pic && ph ? ' · ' : '') + (ph ? '<a href="tel:' + esc(String(ph).replace(/[^\d+]/g, '')) + '">' + esc(ph) + '</a>' : '') + '</span></div>' : '') + '</section>';
  }
  /* o = { job (row), ord, req, at, date, win, menus, est, loc, pic, phone, propName, clName }, q = client request view (optional),
     opt = { back, here, note }. One layout for CLP-004 (request) and CLP-006 (order). */
  function orderDetail(o, q, opt) {
    opt = opt || {};
    var r = o.job || { st: q && q.stLive === 'cancelled' ? 'cancelled' : 'requested', step: 0 }, F = (q && q.fields) || {}, c0 = cx();
    var v = cfaView(o.ord), sx = ordState(r, v);
    if (!q && o.req) { try { q = K.request(c0, o.req) || null; } catch (e) { q = null; } if (q) F = q.fields || {}; }
    var who = o.clName || o.propName, prop = o.propName && o.propName !== who && (!o.loc || o.loc.name !== o.propName) ? o.propName : '';
    var head = '<section class="card cod-head">' + (opt.back ? '<a class="cod-back" href="' + href(opt.back[0], opt.back[2] || null) + '">' + ic('arrowl') + '<span>' + t(opt.back[1]) + '</span></a>' : '') +
      '<div class="cod-head-t"><h1>' + t(L('Detail Pesanan', 'Order Details')) + '</h1><p class="cod-who"><b>' + esc(who) + '</b>' + (prop ? ' · ' + esc(prop) : '') + '</p>' +
      '<p class="cod-ids">' + (o.req ? t(L('Request ID', 'Request ID')) + ' ' + mono(o.req) : t(L('No. Pesanan', 'Order No.')) + ' ' + mono(o.ord)) + '</p></div>' + A.chip(sx.tone, sx.l, sx.icon) + '</section>';
    var stat = '<section class="card cod-stat cod-s-' + sx.tone + '"><div class="cod-stat-h"><span class="cod-stat-ic">' + ic(sx.icon) + '</span><div><small>' + t(L('Status Pesanan', 'Order Status')) + '</small><b>' + t(sx.l) + '</b>' +
      (sx.msg ? '<p>' + t(sx.msg) + '</p>' : '') + '</div></div>' + ordSteps(sx, r) + (opt.note || '') + '</section>';
    var actKg = v && v.act ? v.act.kg : null;
    var svc = '<section class="card cod-svcc"><h2 class="cod-h">' + ic('list') + t(L('Rincian Layanan', 'Service Details')) + '<span class="cod-n">' + esc((o.menus || []).length) + '</span></h2>' + svcCards(o.menus, actKg) + '</section>';
    var main = pickCard(o, sx, r) + svc;
    var side = costCard(o, v) + (v && ['cancelled', 'done'].indexOf(sx.k) < 0 ? eligCard(v) : '') + retCard(v, sx) + ordActions(o, r, q, sx, opt.here);
    var tl = q && q.timeline ? q.timeline.slice() : [];
    var hist = tl.length ? xsec(L('Riwayat Pesanan', 'Order History'), 'history', timeline(tl), false) : '';
    var pic = o.pic || F.pic || (o.loc && o.loc.pic), ph = o.phone || F.phone || (o.loc && o.loc.phone);
    var info = [o.req ? [L('Request ID', 'Request ID'), q && opt.here !== 'CLP-004' && open('CLP-004') ? '<a href="' + href('CLP-004', o.req) + '">' + mono(o.req) + '</a>' : mono(o.req)] : null,
      [L('Order ID', 'Order ID'), r.id && opt.here !== 'CLP-006' && open('CLP-006') && o.job ? '<a href="' + href('CLP-006', r.id) + '">' + mono(o.ord) + '</a>' : mono(o.ord)],
      q ? [L('Dibuat oleh', 'Requested by'), esc(q.byName) + ' · ' + dtm(q.at)] : o.at ? [L('Dibuat', 'Created'), dtm(o.at)] : null,
      [L('Property', 'Property'), esc(o.propName)],
      pic ? [L('PIC di lokasi', 'On-site contact'), esc(pic)] : null, ph ? [L('Telepon PIC', 'Contact phone'), '<a href="tel:' + esc(String(ph).replace(/[^\d+]/g, '')) + '">' + esc(ph) + '</a>'] : null,
      [L('Kontak JFRESH', 'JFRESH contact'), '<a href="tel:+62361900100">+62 361 900 100</a>'],
      F.notes ? [L('Catatan', 'Notes'), tx(F.notes)] : null, (F.instr || o.instr) ? [L('Instruksi khusus', 'Special instruction'), esc(F.instr || o.instr)] : null].filter(Boolean);
    var docs = r.id && o.job ? K.docsFor(c0, r.id) : [];
    var more = xsec(L('Informasi Tambahan', 'Additional Information'), 'file', kv(info) + (docs.length ? '<p class="cod-sl">' + t(L('Dokumen', 'Documents')) + '</p>' + docChips(docs) : ''), false);
    return '<div class="cod">' + head + stat + '<div class="cod-grid"><div class="cod-col cod-main">' + main + '</div><div class="cod-col cod-side">' + side + '</div></div>' +
      '<div class="cod-foot">' + hist + more + '</div></div>';
  }
  function jobActs(r, tr) {
    var s = sc(), b = [];
    if (tr && tr.chat && open('CHAT-001')) b.push(A.btn('primary', L('Chat dengan JFRESH', 'Chat with JFRESH'), 'message', { go: 'CHAT-001', rec: tr.chat.rec }));
    b.push('<a class="btn btn-ghost" href="tel:' + esc((tr ? tr.contact.phone : '+62 361 900 100').replace(/[^\d+]/g, '')) + '">' + ic('phone') + '<span>' + t(L('Hubungi JFRESH', 'Contact JFRESH')) + '</span></a>');
    if (!tr && r.active && r.kind !== 'process' && s.perms.track) b.push(A.btn('blue', L('Lihat Pelacakan', 'View Tracking'), 'pin', { go: 'CLP-005', rec: r.id }));
    if (r.kind === 'pickup' && s.perms.pickup && ['requested', 'sched', 'assigned', 'otw', 'arrived'].indexOf(r.st) >= 0) {
      b.push(A.btn('ghost', L('Ubah Jadwal', 'Reschedule'), 'calendar', { act: 'resched', val: r.id }));
      if (['requested', 'sched', 'assigned'].indexOf(r.st) >= 0) b.push(A.btn('ghost', L('Batalkan', 'Cancel'), 'xc', { act: 'cancelOrd', val: r.id }));
    }
    if (r.req) b.push(A.btn('ghost', L('Lihat Permintaan', 'View Request'), 'file', { go: 'CLP-004', rec: r.req }));
    if (s.perms.complaint) b.push(A.btn('ghost', L('Laporkan Masalah', 'Report a Problem'), 'alert', { go: 'CLP-011', qs: 'ref=' + encodeURIComponent(r.dlv || r.ord || r.id) }));
    return '<div class="cp11-acts">' + b.join('') + '</div>';
  }
  function jobDetail(r, tr) {
    var s = sc(), c0 = cx();
    var head = '<section class="card cp11-jd"><div class="cp11-jd-h"><span class="cp11-kind">' + ic('list') + t(L('Pesanan', 'Order')) + '</span>' + mono(r.ord || r.id) + '<span class="hd-sp"></span>' + stChip(r) + '</div>' +
      '<h2>' + esc(r.propName) + '</h2><p class="cp11-mut">' + [T(r.svcName) !== '—' ? t(r.svcName) : '', r.kg ? esc(kg(r.kg)) : '', r.bags ? esc(r.bags + ' bag') : '', r.pcs ? esc(fmt.num(r.pcs, 0) + ' pcs') : ''].filter(Boolean).join(' · ') + '</p>' +
      (r.eta && r.eta.at && r.step < 4 ? '<div class="cp11-etab' + (r.eta.late ? ' is-late' : '') + '">' + ic('truck') + '<span><small>ETA</small><b class="num">' + esc(r.eta.at) + '</b></span>' + (r.eta.min != null ? '<span><small>' + t(L('Perkiraan', 'Estimate')) + '</small><b class="num">' + esc(r.eta.min) + ' ' + t(L('menit', 'min')) + '</b></span>' : '') +
        (r.eta.late ? '<em>' + ic('alert') + t(L('Diperkirakan terlambat ' + r.eta.delay + ' menit', 'Expected ' + r.eta.delay + ' min late')) + '</em>' : r.eta.near ? '<em class="ok">' + ic('pin') + t(L('Hampir tiba', 'Almost there')) + '</em>' : '') + '</div>' : '') +
      msTrack(msOf(r), { at: msAt(r) }) + '<p class="cp11-msg cp11-m-' + (msOf(r) ? msOf(r).tone : r.tone) + '">' + ic(r.icon) + '<span>' + t(msMsg(r) || '') + '</span></p>' +
      '<p class="cp11-upd">' + ic('clock') + t(L('Update terakhir', 'Last update')) + ': ' + dtm(tr ? tr.lastUpdate : r.upd) + (r.win ? ' · ' + t(L('Jadwal', 'Schedule')) + ' ' + esc(day(r.date)) + ' ' + win(r.win) : '') + '</p></section>';
    var mapC = '';
    if (tr) {
      var live = tr.live && tr.pos && tr.pos.x != null && tr.dest;
      mapC = card(L('Lokasi Driver', 'Driver Location'), live ? G.map({ dests: [{ p: tr.dest, n: r.propName }], drivers: [{ p: { pos: [tr.pos.x, tr.pos.y], fresh: tr.pos.fresh || 'live' }, st: 'moving', n: 'JFRESH' }], fit: true, client: true, label: L('Posisi driver JFRESH', 'JFRESH driver position') }) +
        (tr.driver ? '<p class="cp11-drv">' + ic('user') + t(L('Driver', 'Driver')) + ': <b>' + esc(tr.driver) + '</b>' + (tr.plate ? ' · ' + esc(tr.plate) : '') + '</p>' : '')
        : '<div class="cp11-off">' + ic('lock') + '<span>' + t(tr.ended ? L('Perjalanan selesai. Lokasi driver tidak lagi dibagikan.', 'The trip is complete. The driver location is no longer shared.') : L('Peta tampil saat driver sedang menuju lokasi Anda.', 'The map shows while the driver is on the way to you.')) + '</span></div>', { icon: 'pin' });
    }
    var pod = tr && tr.pod ? card(L('Bukti Terima (POD)', 'Proof of Delivery (POD)'), kv([[L('Penerima', 'Recipient'), esc(tr.pod.recv) + (tr.pod.role ? ' · ' + esc(tr.pod.role) : '')], [L('Waktu', 'Time'), dtm(tr.pod.at)], [L('Paket / item', 'Packages / items'), esc((tr.pod.pkgs || 0) + ' · ' + (tr.pod.qty || 0))], [L('Berat', 'Weight'), esc(kg(tr.pod.kg))], [L('Tanda tangan', 'Signature'), tr.pod.sign ? ic('checkc') : '—']]) +
      '<div class="cp11-row">' + A.btn('ghost', L('Lihat Bukti Terima', 'View POD'), 'eye', { act: 'docView', val: tr.pod.id, cls: 'btn-sm' }) + A.btn('ghost', L('Unduh', 'Download'), 'download', { act: 'docGet', val: tr.pod.id, cls: 'btn-sm' }) + '</div>', { icon: 'filecheck' }) : '';
    var docs = K.docsFor(c0, r.id);
    var docC = docs.length ? card(L('Dokumen Terkait', 'Related Documents'), docChips(docs), { icon: 'file', link: open('CLP-007') ? ['CLP-007', L('Lihat Semua', 'View All')] : null }) : '';
    return '<div class="cp11-two"><div class="cp11-col">' + head + mapC + '</div><div class="cp11-col">' + pod + docC +
      card(L('Butuh sesuatu?', 'Need something?'), jobActs(r, tr), { icon: 'headset' }) + '</div></div>';
  }

  /* ================= CLP-001 Client Home (NP-01 §3–§6) ================= */
  V['CLP-001'] = {
    title: function () { return L('Beranda', 'Home'); },
    /* NP-JFRESH-CLIENT-UX-001 §8 Action-Based Homepage: identity → property → Buat Penjemputan → what needs the customer →
       compact summary → active orders (current milestone only) → recurring schedule → contact. Same data and the same
       permission checks as before (K.home, K.requests, K.cases, K.invoices, JFCFA.customerView); nothing is written. */
    render: function () {
      var g = guard(); if (g) return g;
      var c0 = cx(), h = K.home(c0); if (!h) return loadErr();
      var s = sc(), cards = h.cards;
      // UX-004 §9: the organisation name is shown once (in the property line when there is one).
      var ps0 = propSel(), who = '<section class="cux-id"><span class="cp11-av">' + esc(initials(c0.fullName || c0.name)) + '</span><span class="cux-id-t"><small>' + t(h.greet) + '</small><b>' + esc(c0.fullName || c0.name) + '</b>' +
        (!ps0 && h.client && h.client.n && h.client.n !== (c0.fullName || c0.name) ? '<small>' + esc(h.client.n) + '</small>' : '') + '</span>' + ps0 + '</section>';
      var cta = s.perms.pickup ? '<div class="cux-cta">' + A.btn('primary', L('Buat Penjemputan', 'Request Pickup'), 'plus', { go: 'CLP-003', cls: 'btn-xl cux-cta-b' }) + '</div>' : '';
      // Priority 1 (§5.2): only things that wait for the customer or need their attention, each with one way in.
      var att = [];
      var pend = s.perms.order ? K.requests(c0, {}).filter(function (r) { return r.stLive === 'submitted'; }) : [];
      var act = s.perms.order ? K.active(c0) : [];
      act.forEach(function (r) {
        if (!r.ord) return; var v = cfaView(r.ord), pk = svcOf(v, 'pickup');
        if (pk && pk.st === 'paid' && pk.confirm === 'pending') att.push({ tone: 'appr', icon: 'coins', t: L('Biaya penjemputan menunggu persetujuan Anda', 'A pickup fee is waiting for your approval'), s: esc(r.ord) + ' · ' + esc(r.propName), go: 'CLP-006', rec: r.id });
      });
      act.filter(function (r) { var m = msOf(r); return (m && m.exc === 'issue') || (r.eta && r.eta.late); }).forEach(function (r) {
        att.push({ tone: 'crit', icon: 'alert', t: r.st === 'issue' ? L('Ada kendala pada pesanan', 'There is a problem with an order') : L('Diperkirakan terlambat', 'Expected to be late'), s: esc(r.ord || r.id) + ' · ' + esc(r.propName), go: s.perms.track && r.kind !== 'process' ? 'CLP-005' : 'CLP-006', rec: r.id });
      });
      K.cases(c0, { st: 'waiting' }).forEach(function (c) { att.push({ tone: 'warn', icon: 'message', t: L('Laporan menunggu balasan Anda', 'A report is waiting for your reply'), s: esc(c.id) + (c.propName ? ' · ' + esc(c.propName) : ''), go: 'CLP-012', rec: c.id }); });
      if (s.perms.invoice) { var od = K.invoices(c0, { st: 'overdue' }); if (od.length) att.push({ tone: 'crit', icon: 'invoice', t: L(od.length + ' tagihan lewat jatuh tempo', od.length + ' overdue invoice(s)'), s: esc(rp(sum0(od.map(function (iv) { return iv.open; })))), go: 'CLP-008' }); }
      if (pend.length) att.push({ tone: 'info', icon: 'clock', t: L(pend.length + ' permintaan menunggu konfirmasi tim JFRESH', pend.length + ' request(s) waiting for the JFRESH team'), s: pend.slice(0, 2).map(function (r) { return esc(r.id) + ' · ' + t(r.typeLabel); }).join(' · '), go: 'CLP-004', rec: pend.length === 1 ? pend[0].id : null });
      var attC = att.length ? '<section class="card cux-att" aria-label="' + esc(t(L('Perlu perhatian Anda', 'Needs your attention'))) + '"><h2 class="cux-h">' + ic('bell') + t(L('Perlu Perhatian', 'Needs Attention')) + '<span class="cod-n">' + att.length + '</span></h2><ul>' +
        att.slice(0, 5).map(function (x) { return '<li><a class="cux-att-i cux-t-' + x.tone + '" href="' + href(x.go, x.rec || null) + '">' + ic(x.icon) + '<span><b>' + t(x.t) + '</b><small>' + x.s + '</small></span>' + ic('chevr') + '</a></li>'; }).join('') + '</ul></section>' : '';
      // NP-JFRESH-CLIENT-UX-002 §7.3/§10: customer wording; Direct/Member see only the counters that have something in them
      // (the same counts stay in Pesanan, Pelacakan, Bantuan and Tagihan). Partner keeps all four.
      var lite = simple(), tl = [
        { n: cards.pickupToday.n, k: cards.pickupToday.l, v: esc(cards.pickupToday.n), icon: 'truck', tone: 'ok', go: s.perms.order ? 'CLP-006' : null },
        { n: cards.deliveryOnTheWay.n, k: L('Pengiriman Dalam Perjalanan', 'Deliveries On The Way'), v: esc(cards.deliveryOnTheWay.n), icon: 'route', tone: 'info', go: s.perms.track ? 'CLP-005' : null },
        { n: cards.openIssues.n, k: L('Masalah Aktif', 'Active Issues'), v: esc(cards.openIssues.n), icon: 'alert', tone: cards.openIssues.n ? 'crit' : 'ok', go: 'CLP-010' },
        cards.outstandingInvoice ? { n: cards.outstandingInvoice.count, k: L('Tagihan Belum Dibayar', 'Unpaid Bills'), v: esc(rps(cards.outstandingInvoice.amt)), s: esc(cards.outstandingInvoice.count) + ' ' + t(L('tagihan', 'invoice')), icon: 'invoice', tone: 'appr', go: 'CLP-008' } : null
      ].filter(function (x) { return x && (!lite || x.n > 0); });
      var sum = tl.length ? tiles(tl, 'cp11-tiles-' + (lite ? Math.max(2, tl.length) : 4) + ' cux-tiles') : '';
      var actC = s.perms.order ? card(L('Pesanan Aktif', 'Active Orders'), h.activity.length ? '<div class="cp11-jobs">' + h.activity.map(function (r) { return jobCard(r); }).join('') + '</div>' : emptyBox(lite ? L('Belum ada cucian aktif.', 'No laundry in progress.') : (h.empty || K.MSG.emptyActive)),
        { icon: 'list', link: ['CLP-006', L('Lihat Semua', 'View All')] }) : '';
      var side = '';
      if (s.perms.order) {
        var sch = K.schedules(c0);
        if (sch.length || !lite) side += card(L('Jadwal Rutin', 'Recurring Schedule'), sch.length ? '<ul class="cp11-sch">' + sch.slice(0, 4).map(function (x) { return '<li>' + ic(x.pick < '12:00' ? 'sparkles' : 'clock') + '<span><b>' + esc(x.propName) + '</b><small>' + t(x.daysLabel) + ' · ' + t(x.pickLabel) + ' ' + win(x.pickWin) + '</small></span></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">' + t(L('Belum ada jadwal rutin.', 'No recurring schedule yet.')) + '</p>', { icon: 'calendar' });
      }
      side += contactCard();
      var ag1 = s.perms.order ? againList(c0, 1) : [];
      return '<div class="cux-home">' + who + cta + svcRow(c0, ag1) + attC + sum + '<div class="cp11-main"><div class="cp11-col">' + actC + '</div><aside class="cp11-col cp11-side">' + side + '</aside></div></div>';
    }
  };

  /* ================= CLP-002 Client Login (NP-01 §3): signed-in account and access summary ================= */
  V['CLP-002'] = {
    title: function () { return L('Akun & Login', 'Account & Sign-in'); },
    render: function () {
      var c0 = cx(), s = sc();
      if (!s.client) return A.stateCard('noperm', L('Login klien ada di halaman login JFRESH OS.', 'Client sign-in is on the JFRESH OS sign-in page.'), A.backBtn('blue'));
      if (s.blocked) return blocked();
      var c = K.client(s.cl) || {}, me = K.userRec(c0.uid);
      var perms = K.CP_KEYS.map(function (k) { return '<li class="' + (s.perms[k] ? 'on' : 'off') + '">' + ic(s.perms[k] ? 'checkc' : 'minus') + '<span>' + t(K.CP_LABEL[k]) + '</span></li>'; }).join('');
      return hero(t(L('Akun Saya', 'My Account')), t(L('Anda masuk ke portal klien JFRESH.', 'You are signed in to the JFRESH client portal.')), { sel: false }) +
        '<div class="cp11-two"><div class="cp11-col">' + card(L('Profil', 'Profile'), '<div class="cp11-me"><span class="cp11-av">' + esc(initials(c0.fullName || c0.name)) + '</span><span><b>' + esc(c0.fullName || c0.name) + '</b><small>' + esc(me ? me.pos || '' : '') + (me ? ' · ' : '') + esc(c.n || '') + '</small></span></div>' +
          kv([[L('Username', 'Username'), esc(c0.user ? c0.user.u : '')], [L('Email', 'Email'), esc(me ? me.email : (c0.user && c0.user.email) || '')], [L('Role', 'Role'), t(s.roleName)], [L('Cakupan property', 'Property scope'), t(K.SCOPES[s.scope]) + ' · ' + esc(K.props(c0).map(function (p) { return p.n; }).join(', '))]]), { icon: 'user' }) +
        card(L('Hak Akses Portal', 'Portal Permissions'), '<ul class="cp11-perms">' + perms + '</ul>', { icon: 'shield' }) + '</div><div class="cp11-col">' +
        card(L('Keamanan Login', 'Sign-in Security'), '<ul class="cp11-list">' + [[L('Masuk dengan email atau username dan password.', 'Sign in with email or username and password.'), 'key'], [L('Lupa password? Gunakan "Lupa Password" di halaman login.', 'Forgot your password? Use "Forgot Password" on the sign-in page.'), 'help'], [L('"Ingat Saya" hanya di perangkat pribadi.', '"Remember Me" only on a personal device.'), 'lock']].map(function (x) { return '<li>' + ic(x[1]) + '<span>' + t(x[0]) + '</span></li>'; }).join('') + '</ul>' +
          '<div class="cp11-acts">' + (open('USER-002') ? A.btn('ghost', L('Ganti Password', 'Change Password'), 'key', { go: 'USER-002' }) : '') + A.btn('ghost', L('Keluar', 'Sign Out'), 'logout', { act: 'logout' }) + '</div>', { icon: 'key' }) + contactCard() + '</div></div>';
    }
  };

  /* ================= CLP-003 Pickup Request — JF-NP-CUST-MASTER-001 (one request · several menus · several items) =================
     01 Lokasi Pickup · 02 Pilih Menu (multi-select) · 03 Detail Pesanan (service per menu, items / Daftar Cucian, kg) ·
     04 Jadwal Pickup · 05 Ringkasan & Estimasi Harga · 06 Kirim. No bag count: Production records the bags at pickup.
     Every price on this page comes from JFCPR.quote (the Cashier pricing engine); the engine prices again on submit. */
  var PK = null, CPR = window.JFCPR;
  /* NP-JFRESH-CLIENT-UX-002 §7.3/§15/§16: customer-facing aliases only. Menu keys, service keys, item codes, official
     names (kept in titles and on the order) and every price come from JFCPR unchanged. */
  var MENU_ALIAS = { kiloan: L('Kiloan', 'By Weight'), garment: L('Pakaian', 'Garments'), linen: L('Linen', 'Linen') };
  var MENU_UNIT = { kiloan: L('Dihitung per kg', 'Priced per kg'), garment: L('Dihitung per pcs', 'Priced per piece'), linen: L('Dihitung per pcs', 'Priced per piece') };
  var SPD = { reg: L('Reguler', 'Regular'), oneday: L('Satu Hari', 'One Day'), express: L('Express', 'Express') };
  function mAlias(k) { return MENU_ALIAS[k] || (CPR.MENU[k] ? CPR.MENU[k].n : k); }
  function spAlias(sp, fallback) { return SPD[sp] || fallback || sp; }
  /* NP-JFRESH-CLIENT-UX-003 §10.3: quick-select rows. The first items of the existing catalog order that are not on the
     list yet are shown as rows with an EMPTY quantity; typing a quantity (or +) puts the item on the list. No quantity
     is filled in for the customer and no popularity data is invented. */
  function quickRows(k, items, taken, n) {
    return items.filter(function (x) { return taken.indexOf(x.code) < 0; }).slice(0, n || 6).map(function (x) {
      return '<li class="cpr-li cux-qrow' + (k === 'soil' ? ' cpr-li-soil' : '') + '"><span class="cpr-li-n"><b>' + itemNm(x.code, x.n) + '</b></span>' + qtyCtl(k, '@' + x.code, '') + '</li>'; }).join('');
  }
  function totRow(list, k) {
    var n = list.reduce(function (a, l) { var q = +l.qty; return a + (q > 0 && q % 1 === 0 ? q : 0); }, 0);
    return '<li class="cux-trow" data-live="tot-' + k + '"><span>' + t(L('Total', 'Total')) + '</span><b>' + esc(n + ' pcs') + '</b></li>';
  }
  function moreItems(k, html) {
    var on = PK.ui && PK.ui['add_' + k];
    return on ? '<div class="cux-addx">' + html + '</div>' : '<button type="button" class="cux-addb" data-act="pkOpen" data-val="add_' + esc(k) + '">' + ic('plus') + t(L('Tambah Item', 'Add Item')) + '</button>';
  }
  function newKey() { return 'cpr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function pkInit(o) {
    var c0 = cx(), d = o.defaults;
    PK = { uid: c0.uid, err: {}, mode: 'pickup', sch: null, key: newKey(), busy: false, q: {}, ui: {},
      f: { prop: d.prop, pic: d.pic, phone: d.phone, notes: '', instr: d.instr, date: K.today(), win: null, loc: { kind: d.prop === o.main ? 'main' : 'saved', name: '', addr: '', maps: '', notes: '' } }, main: o.main || d.prop,
      m: { linen: { on: false, speed: 'reg', lines: [] }, garment: { on: false, speed: 'reg', lines: [] }, kiloan: { on: false, svc: '', kg: '', soil: [] } } };
    var cat = CPR && CPR.catalog(c0); if (cat && cat.menus[2].services[0]) PK.m.kiloan.svc = cat.menus[2].services[0].key;
  }
  function pkCollect() {
    var box = document.getElementById('cp11-pk'); if (!box || !PK) return;
    var v = vals(box);
    ['prop', 'pic', 'phone', 'notes', 'instr', 'date'].forEach(function (k) { if (k in v) PK.f[k] = v[k]; });
    if ('win' in v) PK.f.win = v.win ? v.win.split('|') : null;
    if ('sch' in v) PK.sch = v.sch || null;
    ['name', 'addr', 'maps', 'notes'].forEach(function (k) { if (('loc_' + k) in v) PK.f.loc[k] = v['loc_' + k]; });
    if (PK.f.loc.kind === 'custom') { var cb = box.querySelector('input[name=loc_save]'); if (cb) PK.f.loc.save = !!cb.checked; }
    // Service type per item (Owner 2026-12-21): a line keeps its own type only when it differs from the menu type.
    ['linen', 'garment'].forEach(function (k) { PK.m[k].lines.forEach(function (l, i) { var x = v['ls_' + k + '_' + i]; if (x !== undefined) { if (x && x !== PK.m[k].speed) l.speed = x; else delete l.speed; } }); });
    // A line that followed the menu type keeps following it when the menu type changes.
    if ('sp_linen' in v) PK.m.linen.speed = v.sp_linen;
    if ('sp_garment' in v) PK.m.garment.speed = v.sp_garment;
    if ('kil_svc' in v) PK.m.kiloan.svc = v.kil_svc;
    if ('kil_kg' in v) PK.m.kiloan.kg = v.kil_kg === '' ? '' : +String(v.kil_kg).replace(',', '.');
    ['linen', 'garment', 'soil'].forEach(function (k) { var list = k === 'soil' ? PK.m.kiloan.soil : PK.m[k].lines; list.forEach(function (l, i) { var x = v['q_' + k + '_' + i]; if (x !== undefined) l.qty = x === '' ? '' : +x; }); });
    // UX-003 quick rows: a quantity above 0 puts the item on the list; clearing it takes the item off again.
    Object.keys(v).forEach(function (n) {
      var m = /^qq_(linen|garment|soil)_(.+)$/.exec(n); if (!m) return;
      var list = m[1] === 'soil' ? PK.m.kiloan.soil : PK.m[m[1]].lines, at = -1, x = String(v[n]).trim();
      list.forEach(function (l, i) { if (l.item === m[2] && !l.speed) at = i; });
      if (x === '' || +x === 0) { if (at >= 0) list.splice(at, 1); return; }
      if (at >= 0) list[at].qty = +x; else list.push({ item: m[2], qty: +x });
    });
  }
  function ferr(k) { return PK.err[k] ? '<small class="cp11-ferr">' + ic('alert') + t(PK.err[k]) + '</small>' : ''; }
  function pkF(label, html, k, o) { o = o || {}; return '<div class="cp11-fl' + (o.wide ? ' cp11-fl-w' : '') + (PK.err[k] ? ' has-err' : '') + '"><span class="cp11-fl-l">' + t(label) + (o.req ? ' <i>*</i>' : '') + (o.opt ? ' <em>' + t(L('(opsional)', '(optional)')) + '</em>' : '') + '</span>' + html + ferr(k) + '</div>'; }
  function money(v) { return v == null ? '<span class="cpr-np">' + t(CPR.MSG.noprice) + '</span>' : esc(rp(v)); }
  function secH(n, title, sub) { return '<header class="cpr-sh">' + (n ? '<span class="cpr-n">' + n + '</span>' : '') + '<span><b>' + t(title) + '</b>' + (sub ? '<small>' + t(sub) + '</small>' : '') + '</span></header>'; }
  function menuOf(q, k) { return (q.menus || []).filter(function (m) { return m.k === k; })[0] || null; }
  function menusOf(q, k) { return (q.menus || []).filter(function (m) { return m.k === k; }); }
  function itemNm(code, n) { return CPR && CPR.itemLabel ? t(CPR.itemLabel(code, n)) : esc(n); }
  function addSel(k, items, taken) {
    var opts = items.filter(function (x) { return taken.indexOf(x.code) < 0; });
    return '<div class="cpr-add"><label class="cpr-srch">' + ic('search') + '<input type="search" data-cpr-q="' + k + '" placeholder="' + t(L('Cari item…', 'Search item…')) + '" aria-label="' + t(L('Cari item', 'Search item')) + '"></label>' +
      '<select data-cpr-add="' + k + '" aria-label="' + t(L('Tambah item', 'Add item')) + '"><option value="">' + t(L('+ Tambah item', '+ Add item')) + '</option>' + opts.map(function (x) { return '<option value="' + esc(x.code) + '" data-alt="' + esc(String(x.n).toLowerCase()) + '">' + itemNm(x.code, x.n) + '</option>'; }).join('') + '</select></div>';
  }
  // UX-003 §10.1/§10.2: the number field is the main way to enter a quantity; +/- stay for small changes (same value).
  function qtyCtl(k, i, v) {
    var qk = String(i).charAt(0) === '@', nm = qk ? 'qq_' + k + '_' + String(i).slice(1) : 'q_' + k + '_' + i;
    return '<span class="cpr-qty"><button type="button" data-act="pkQty" data-val="' + k + '|' + i + '|-1" aria-label="' + t(L('Kurangi', 'Decrease')) + '">' + ic('minus') + '</button>' +
      '<input name="' + esc(nm) + '" type="number" inputmode="numeric" pattern="[0-9]*" min="' + (qk ? 0 : 1) + '" max="9999" step="1" value="' + esc(v) + '" placeholder="0" enterkeyhint="next" aria-label="' + t(L('Jumlah', 'Quantity')) + '">' +
      '<button type="button" data-act="pkQty" data-val="' + k + '|' + i + '|1" aria-label="' + t(L('Tambah', 'Increase')) + '">' + ic('plus') + '</button></span>';
  }
  function pcsMenu(cm, q) {
    var k = cm.k, st = PK.m[k], qms = menusOf(q, k);
    var qm = { lines: qms.reduce(function (a, m) { return a.concat(m.lines.map(function (l) { return Object.assign({ speed: m.speed }, l); })); }, []), pcs: qms.reduce(function (a, m) { return a + (m.pcs || 0); }, 0),
      sub: qms.some(function (m) { return m.sub == null; }) ? null : qms.reduce(function (a, m) { return a + m.sub; }, 0) };
    // JF-FIX-CUST-005: only services and items that are available for this customer (Partner Khusus SHOW + valid price).
    if (cm.speeds.length && !cm.speeds.some(function (x) { return x.k === st.speed; })) st.speed = cm.speeds[0].k;
    var sp = '<div class="ch7 cpr-sp cux-sp" role="radiogroup">' + cm.speeds.map(function (x) { return '<label class="ch7-i"><input type="radio" name="sp_' + k + '" value="' + x.k + '"' + (st.speed === x.k ? ' checked' : '') + '><span><b>' + t(spAlias(x.k, x.n)) + '</b>' + (x.sla ? '<small>' + t(x.sla) + '</small>' : '') + '</span></label>'; }).join('') + '</div>';
    var rows = st.lines.map(function (l, i) {
      var lsp = l.speed || st.speed, ql = (qm.lines || []).filter(function (x) { return x.item === l.item && x.speed === lsp; })[0], it = cm.items.filter(function (x) { return x.code === l.item; })[0] || { n: l.item };
      // Service type of this item: follows the menu type unless changed here (one menu, several types in one request).
      var lss = cm.speeds.filter(function (x) { return !it.avail || it.avail[x.k] !== false; });
      var lsel = lss.length > 1 ? '<select class="cpr-lsp cpr-lsp-' + esc(lsp) + '" name="ls_' + k + '_' + i + '" data-cpr-lsp="1" aria-label="' + t(L('Tipe pengerjaan item', 'Item service type')) + '">' + lss.map(function (x) { return '<option value="' + x.k + '"' + (x.k === lsp ? ' selected' : '') + '>' + t(CPR.SPEED_VIEW && CPR.SPEED_VIEW[x.k] ? CPR.SPEED_VIEW[x.k].n : x.n) + '</option>'; }).join('') + '</select>' : '';
      var ie = PK.err[k + '.item.' + i] || (q.errors || {})[k + '.item.' + i];
      return '<li class="cpr-li' + (PK.err[k + '.qty.' + i] || ie ? ' has-err' : '') + '"><span class="cpr-li-n"><b>' + itemNm(l.item, it.n) + '</b>' + lsel + '<small>' + (ql ? money(ql.price) + ' / pcs' + (ql.rule && ql.rule !== 'std' ? ' · ' + t(CPR.ruleLabel(ql.rule)) + (ql.pct ? ' ' + ql.pct + '%' : '') : '') : '') + '</small>' + (ie ? '<small class="cp11-ferr cux-ie">' + ic('alert') + t(ie) + ' ' + t(L('Hapus item ini.', 'Remove this item.')) + '</small>' : '') + ferr(k + '.qty.' + i) + '</span>' +
        qtyCtl(k, i, l.qty) + '<span class="cpr-li-s" data-live="ls-' + k + '-' + i + '">' + (ql ? money(ql.amount) : '—') + '</span>' +
        '<button type="button" class="cpr-del" data-act="pkDel" data-val="' + k + '|' + i + '" aria-label="' + t(L('Hapus item', 'Remove item')) + '">' + ic('trash') + '</button></li>';
    }).join('');
    var avl = cm.items.filter(function (x) { return !x.avail || x.avail[st.speed] !== false; }), tk = st.lines.filter(function (l) { return (l.speed || st.speed) === st.speed; }).map(function (l) { return l.item; });
    return '<div class="cpr-mb">' + pkF(L('Kecepatan', 'Speed'), sp, k + '.speed', { req: true, wide: true }) +
      '<div class="cp11-fl' + (PK.err[k + '.lines'] ? ' has-err' : '') + '"><span class="cp11-fl-l">' + t(L('Item', 'Items')) + ' <i>*</i></span>' +
      '<ul class="cpr-lines cux-tbl">' + rows + quickRows(k, avl, st.lines.map(function (l) { return l.item; })) + totRow(st.lines, k) + '</ul>' +
      moreItems(k, addSel(k, avl, tk)) + ferr(k + '.lines') + '</div>' +
      '<div class="cpr-sub" data-live="sub-' + k + '"><span>' + t(L('Subtotal', 'Subtotal')) + ' · ' + esc((qm.pcs || 0) + ' pcs') + '</span><b>' + (qm.lines && qm.lines.length ? money(qm.sub) : '—') + '</b></div></div>';
  }
  function kiloanMenu(cm, q) {
    var st = PK.m.kiloan, qm = menuOf(q, 'kiloan') || { soil: [] };
    var svc = '<div class="cpr-ks" role="radiogroup">' + cm.services.map(function (x) {
      return '<label class="cp11-svc-i"><input type="radio" name="kil_svc" value="' + esc(x.key) + '"' + (st.svc === x.key ? ' checked' : '') + '><span>' + ic(x.staff ? 'idcard' : 'scale') + '<b title="' + esc(t(x.n)) + '">' + t(x.staff ? x.n : spAlias(x.speed, x.n)) + '</b><small>' + (x.rate && !x.rate.missing ? esc(rp(x.rate.price)) + ' / kg' : t(CPR.MSG.noprice)) + (x.sla ? ' · ' + t(x.sla) : '') + '</small></span></label>';
    }).join('') + '</div>';
    var rows = st.soil.map(function (l, i) {
      var it = cm.soil.filter(function (x) { return x.code === l.item; })[0] || { n: l.item };
      var ie = PK.err['kiloan.soilItem.' + i] || (q.errors || {})['kiloan.soilItem.' + i];
      return '<li class="cpr-li cpr-li-soil' + (PK.err['kiloan.soilQty.' + i] || ie ? ' has-err' : '') + '"><span class="cpr-li-n"><b>' + itemNm(l.item, it.n) + '</b>' + (ie ? '<small class="cp11-ferr cux-ie">' + ic('alert') + t(ie) + ' ' + t(L('Hapus item ini.', 'Remove this item.')) + '</small>' : '') + ferr('kiloan.soilQty.' + i) + '</span>' + qtyCtl('soil', i, l.qty) +
        '<button type="button" class="cpr-del" data-act="pkDel" data-val="soil|' + i + '" aria-label="' + t(L('Hapus item', 'Remove item')) + '">' + ic('trash') + '</button></li>';
    }).join('');
    // NP-JFRESH-CLIENT-UX-002 §17 Option A: Daftar Cucian (with quantities) and estimated weight stay required; only the
    // way to enter them changes (quick picks, +/- and direct entry). Garments are offered first for household loads.
    var taken = st.soil.map(function (l) { return l.item; }), soilQ = cm.soil.filter(function (x) { return x.cat === 'garment'; }).concat(cm.soil.filter(function (x) { return x.cat !== 'garment'; }));
    return '<div class="cpr-mb">' + pkF(L('Kecepatan', 'Speed'), svc, 'kiloan.svc', { req: true, wide: true }) +
      '<div class="cp11-fl' + (PK.err['kiloan.soil'] ? ' has-err' : '') + '"><span class="cp11-fl-l">' + t(L('Daftar Cucian', 'Laundry List')) + ' <i>*</i> <em>' + t(L('(jumlah per item, tidak dihitung per pcs)', '(pieces per item, not charged per piece)')) + '</em></span>' +
      '<ul class="cpr-lines cux-tbl">' + rows + quickRows('soil', soilQ, taken) + totRow(st.soil, 'soil') + '</ul>' +
      moreItems('soil', addSel('soil', cm.soil, taken)) + ferr('kiloan.soil') + '</div>' +
      pkF(L('Estimasi berat', 'Estimated weight'), '<span class="cpr-qty cux-kg"><button type="button" data-act="pkKg" data-val="-0.5" aria-label="' + t(L('Kurangi berat', 'Decrease weight')) + '">' + ic('minus') + '</button><input name="kil_kg" type="number" inputmode="decimal" min="0.1" max="2000" step="0.1" value="' + esc(st.kg) + '" placeholder="0,0" aria-label="' + t(L('Estimasi berat (kg)', 'Estimated weight (kg)')) + '"><em>kg</em><button type="button" data-act="pkKg" data-val="0.5" aria-label="' + t(L('Tambah berat', 'Increase weight')) + '">' + ic('plus') + '</button></span><small class="cp11-mut">' + (PK.again && st.kg !== '' ? '<b class="cux-prev">' + t(L('Dari pesanan sebelumnya, periksa lagi.', 'From your previous order, please check.')) + '</b> ' : '') + t(L('Tanpa minimum berat. Berat akhir diverifikasi saat penerimaan.', 'No minimum weight. The final weight is verified at receiving.')) + '</small>', 'kiloan.kg', { req: true }) +
      '<div class="cpr-sub" data-live="sub-kiloan"><span>' + esc((qm.pcs || 0) + ' pcs') + ' · ' + esc((qm.kg || 0) + ' kg') + (qm.rate != null ? ' × ' + esc(rp(qm.rate)) : '') + '</span><b>' + (qm.kg ? money(qm.sub) : '—') + '</b></div></div>';
  }
  /* JF-FIX-CUST-003 §06–§08: Alamat Utama (the customer's main address from the Customer Master), Alamat Tersimpan
     (the customer's other authorized addresses) or a Custom Location for this request only. Nothing here edits the
     customer's own address; the location is saved on the request and the order as a snapshot. */
  function locPick(props, p) {
    var f = PK.f, lc = f.loc, main = props.filter(function (x) { return x.id === PK.main; })[0] || props[0], others = props.filter(function (x) { return x.id !== (main && main.id); });
    var mine = K.savedAddresses ? K.savedAddresses(cx()) : [];
    var kinds = [['main', lk('main'), 'home'], others.length || mine.length ? ['saved', lk('saved'), 'star'] : null, ['custom', lk('custom'), 'pin']].filter(Boolean);
    var addr = function (x) { var r = K.prop(x.id) || {}; return esc([r.addr, r.city].filter(Boolean).join(', ') || '—'); };
    var h = '<div class="cp11-fl cp11-fl-w"><span class="cp11-fl-l">' + t(L('Lokasi pickup', 'Pickup location')) + ' <i>*</i></span><div class="ch7 cpr-loc" role="radiogroup">' + kinds.map(function (k) {
      return '<label class="ch7-i"><input type="radio" name="loc_kind" value="' + k[0] + '"' + (lc.kind === k[0] ? ' checked' : '') + '><span>' + ic(k[2]) + t(k[1]) + '</span></label>';
    }).join('') + '</div>' + ferr('loc') + '</div>';
    if (lc.kind === 'custom') {
      h += '<input type="hidden" name="prop" value="' + esc(main.id) + '">' +
        pkF(L('Nama lokasi', 'Location name'), '<input name="loc_name" maxlength="80" value="' + esc(lc.name) + '" placeholder="' + esc(T(L('Contoh: Rumah orang tua, Kantor', 'E.g. Parents\' house, Office'))) + '">', 'locName', { req: true }) +
        pkF(L('Alamat lengkap', 'Full address'), '<textarea name="loc_addr" rows="2" maxlength="300">' + esc(lc.addr) + '</textarea>', 'locAddr', { req: true, wide: true }) +
        pkF(L('Link Google Maps', 'Google Maps link'), '<input name="loc_maps" type="url" inputmode="url" maxlength="500" value="' + esc(lc.maps) + '" placeholder="https://maps.app.goo.gl/…">', 'locMaps', { opt: true }) +
        pkF(L('Catatan lokasi', 'Location notes'), '<input name="loc_notes" maxlength="300" value="' + esc(lc.notes) + '" placeholder="' + esc(T(L('Contoh: pagar hijau, titip satpam', 'E.g. green gate, leave with security'))) + '">', 'locNotes', { opt: true }) +
        '<label class="cpr-save cp11-fl-w"><input type="checkbox" name="loc_save" value="1"' + (lc.save ? ' checked' : '') + '><span>' + t(L('Simpan alamat ini ke Alamat Tersimpan untuk pickup berikutnya', 'Save this address to Saved Addresses for later pickups')) + '</span></label>' +
        '<div class="cp11-fl-w">' + note(t(L('Alamat utama Anda tidak berubah. Lokasi ini dicatat pada permintaan ini.', 'Your main address does not change. This location is recorded on this request.')), 'bulb', 'info') + '</div>';
    } else if (lc.kind === 'saved') {
      var cur = lc.addrId ? 'A:' + lc.addrId : 'P:' + f.prop, sa = lc.addrId ? mine.filter(function (x) { return x.id === lc.addrId; })[0] : null;
      var opts = (others.length ? '<optgroup label="' + esc(T(L('Lokasi terdaftar', 'Registered locations'))) + '">' + others.map(function (x) { return '<option value="P:' + esc(x.id) + '"' + ('P:' + x.id === cur ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</optgroup>' : '') +
        (mine.length ? '<optgroup label="' + esc(T(L('Disimpan oleh Anda', 'Saved by you'))) + '">' + mine.map(function (x) { return '<option value="A:' + esc(x.id) + '"' + ('A:' + x.id === cur ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</optgroup>' : '');
      h += '<input type="hidden" name="prop" value="' + esc(f.prop) + '">' + pkF(lk('saved'), '<select name="loc_saved">' + opts + '</select>', 'loc', { req: true }) +
        '<div class="cp11-fl"><span class="cp11-fl-l">' + t(L('Alamat', 'Address')) + '</span><span class="cp11-fix">' + ic('pin') + (sa ? esc(sa.addr) : addr({ id: f.prop })) + '</span></div>' +
        (sa ? '<div class="cp11-fl cp11-fl-w">' + (sa.notes ? '<small>' + ic('bulb') + esc(sa.notes) + '</small> ' : '') + (sa.maps ? '<a href="' + esc(sa.maps) + '" target="_blank" rel="noopener noreferrer">' + t(L('Google Maps', 'Google Maps')) + '</a> ' : '') +
          A.btn('ghost', L('Hapus dari Alamat Tersimpan', 'Remove from Saved Addresses'), 'trash', { act: 'pkAddrDel', val: sa.id, cls: 'btn-sm' }) + '</div>' : '');
    } else {
      h += '<input type="hidden" name="prop" value="' + esc(main.id) + '"><div class="cp11-fl"><span class="cp11-fl-l">' + t(lk('main')) + '</span><b class="cp11-fix">' + ic('building') + esc(main.n) + '</b></div>' +
        '<div class="cp11-fl"><span class="cp11-fl-l">' + t(L('Alamat', 'Address')) + '</span><span class="cp11-fix">' + ic('pin') + addr(main) + '</span></div>';
    }
    return h;
  }
  function pkBody(o) {
    var f = PK.f, cat = CPR.catalog(cx()), q = CPR.quote(cx(), { menus: PK.m }), pf = cat.profile, props = o.props, today = K.today(), ui = PK.ui || (PK.ui = {});
    PK.q = q;
    /* NP-JFRESH-CLIENT-UX-002 §12: Alamat Penjemputan. A valid address is a summary card with Ubah; the existing location
       choice (Alamat Utama / Alamat Tersimpan / Alamat Lain) and every field and rule behind it open on Ubah, on an
       error, or when Alamat Lain is in use. Contact name and phone are shown on one line until the customer changes them
       or they are missing / invalid. The values are the same ones the request stores. */
    var lc = f.loc, locErr = ['loc', 'locName', 'locAddr', 'locMaps', 'locNotes', 'prop'].some(function (k) { return PK.err[k]; });
    var locOpen = ui.loc || locErr || lc.kind === 'custom', locH;
    if (locOpen) locH = locPick(props, K.prop(f.prop) || {});
    else {
      var mine = K.savedAddresses ? K.savedAddresses(cx()) : [], sa = lc.kind === 'saved' && lc.addrId ? mine.filter(function (x) { return x.id === lc.addrId; })[0] : null, pr = K.prop(sa ? PK.main : f.prop) || {};
      locH = '<input type="hidden" name="prop" value="' + esc(f.prop) + '"><div class="cux-card">' + ic(lc.kind === 'saved' ? 'star' : 'home') + '<span><b>' + esc(sa ? sa.n : (pr.n || f.prop)) + '</b><small>' + esc(sa ? sa.addr : [pr.addr, pr.city].filter(Boolean).join(', ')) + '</small></span>' +
        '<button type="button" class="cux-edit" data-act="pkOpen" data-val="loc">' + ic('edit') + t(L('Ubah', 'Change')) + '</button></div>';
    }
    var conOpen = ui.contact || !String(f.pic || '').trim() || !String(f.phone || '').trim() || PK.err.pic || PK.err.phone;
    var conH = conOpen ? '<div class="cp11-form">' + pkF(L('Kontak di lokasi', 'Contact person'), '<input name="pic" value="' + esc(f.pic) + '" autocomplete="name">', 'pic', { req: true }) +
        pkF(L('Nomor telepon', 'Phone number'), '<input name="phone" type="tel" value="' + esc(f.phone) + '" autocomplete="tel">', 'phone', { req: true }) + '</div>'
      : '<input type="hidden" name="pic" value="' + esc(f.pic) + '"><input type="hidden" name="phone" value="' + esc(f.phone) + '"><div class="cux-card cux-card-s">' + ic('user') + '<span><small>' + t(L('Kontak', 'Contact')) + '</small><b>' + esc(f.pic) + ' · ' + esc(f.phone) + '</b></span>' +
        '<button type="button" class="cux-edit" data-act="pkOpen" data-val="contact">' + ic('edit') + t(L('Ubah', 'Change')) + '<span class="sr"> ' + t(L('kontak', 'contact')) + '</span></button></div>';
    var s1 = '<section class="card cpr-sec">' + secH('', L('Alamat Penjemputan', 'Pickup Address')) + locH + conH + '</section>';
    /* §13: Hari Ini / Besok / Pilih Tanggal and one time selector with the existing windows (past windows of today are
       still left out). Nothing is pre-selected; a chosen time stays when the customer moves between stages. */
    var tmr = K.u.addDays(today, 1), other = f.date !== today && f.date !== tmr, dOpen = ui.date || other || PK.err.date;
    var wins = o.windows.filter(function (w) { return !(f.date === today && K.u.ms(today + ' ' + w[1]) <= K.now()); }), wcur = f.win ? f.win.join('|') : '';
    var dBtn = function (v, l, on, act) { return '<button type="button" class="cp11-dbtn' + (on ? ' on' : '') + '" data-act="' + act + '" data-val="' + esc(v) + '" aria-pressed="' + !!on + '">' + t(l) + '</button>'; };
    var s4 = '<section class="card cpr-sec">' + secH('', L('Jadwal Penjemputan', 'Pickup Schedule')) + '<div class="cp11-form">' +
      (o.schedules.length ? pkF(L('Jenis permintaan', 'Request type'), G.choice('mode', [['pickup', L('Penjemputan baru', 'New pickup'), 'plus'], ['extra', L('Penjemputan Tambahan (di luar jadwal rutin)', 'Extra pickup (outside the recurring schedule)'), 'calendar']], PK.mode), 'mode', { wide: true }) +
        (PK.mode === 'extra' ? pkF(L('Jadwal rutin', 'Recurring schedule'), sel2('sch', o.schedules.map(function (x) { return [x.id, [x.propName + ' · ' + T(x.pickLabel) + ' ' + x.pickWin.join('–'), x.propName + ' · ' + E0(x.pickLabel) + ' ' + x.pickWin.join('–')]]; }), PK.sch || o.schedules[0].id), 'sch', { wide: true }) : '') : '') +
      pkF(L('Tanggal', 'Date'), '<div class="cp11-dates cux-dates">' + dBtn(today, L('Hari Ini', 'Today'), f.date === today && !ui.date, 'pkDate') + dBtn(tmr, L('Besok', 'Tomorrow'), f.date === tmr && !ui.date, 'pkDate') + dBtn('date', L('Pilih Tanggal', 'Pick a Date'), dOpen, 'pkOpen') +
        (dOpen ? '<input type="date" name="date" min="' + esc(today) + '" value="' + esc(f.date) + '" aria-label="' + esc(t(L('Tanggal penjemputan', 'Pickup date'))) + '">' : '<input type="hidden" name="date" value="' + esc(f.date) + '">') + '</div>', 'date', { req: true, wide: true }) +
      pkF(L('Pilih Jam Penjemputan', 'Choose Pickup Time'), wins.length ? '<select name="win" class="cux-win" aria-label="' + esc(t(L('Jam penjemputan', 'Pickup time'))) + '"><option value="">' + t(L('Pilih jam', 'Choose a time')) + '</option>' + wins.map(function (w) { var v = w.join('|'); return '<option value="' + esc(v) + '"' + (v === wcur ? ' selected' : '') + '>' + esc(w.join('–')) + '</option>'; }).join('') + '</select>'
        : '<p class="cp11-mut">' + t(L('Tidak ada jam tersisa pada tanggal ini. Pilih tanggal lain.', 'No time left on this date. Choose another date.')) + '</p>', 'win', { req: true, wide: true }) +
      (ui.notes || String(f.notes || '').trim() || PK.err.notes ? pkF(L('Catatan', 'Notes'), '<textarea name="notes" rows="2" maxlength="500" placeholder="' + t(L('Contoh: titip di resepsionis.', 'Example: leave it at reception.')) + '">' + tx(f.notes) + '</textarea>', 'notes', { wide: true, opt: true })
        : '<div class="cp11-fl-w"><button type="button" class="cux-addb" data-act="pkOpen" data-val="notes">' + ic('plus') + t(L('Tambah Catatan', 'Add a Note')) + '</button></div>') + '</div></section>';
    // §15: Kiloan / Pakaian / Linen (aliases of the JFCPR menus; only menus this customer can use).
    var order = simple() ? ['kiloan', 'garment', 'linen'] : CPR.MENUS.map(function (m) { return m.k; });
    var menus = order.map(function (k) { return CPR.MENU[k]; }).filter(function (m) { if (!m) return false; var cm = cat.menus.filter(function (x) { return x.k === m.k; })[0]; return !cm || cm.avail !== false; });
    var s2 = '<section class="card cpr-sec' + (PK.err.menus ? ' has-err' : '') + '">' + secH('', L('Pilih Layanan', 'Choose Service'), L('Boleh lebih dari satu.', 'You may choose more than one.')) +
      '<div class="cpr-menus cux-menus">' + menus.map(function (m) { var on = PK.m[m.k].on; return '<button type="button" class="cpr-mc' + (on ? ' on' : '') + '" data-act="pkMenu" data-val="' + m.k + '" aria-pressed="' + on + '" title="' + esc(t(m.n)) + '">' + ic(m.icon) + '<span><b>' + t(mAlias(m.k)) + '</b><small>' + t(MENU_UNIT[m.k]) + '</small></span><i class="cpr-ck">' + ic(on ? 'check' : 'plus') + '</i></button>'; }).join('') + '</div>' + ferr('menus') + '</section>';
    var sel = menus.filter(function (m) { return PK.m[m.k].on; });
    var s3 = sel.map(function (m) { var cm = cat.menus.filter(function (x) { return x.k === m.k; })[0]; return '<section class="card cpr-sec cux-mcard">' + secH('', mAlias(m.k)) + (m.k === 'kiloan' ? kiloanMenu(cm, q) : pcsMenu(cm, q)) + '</section>'; }).join('');
    var tt = q.totals || {};
    /* NP-JFRESH-CLIENT-UX-003 §7: one booking page with three visual groups over the same request transaction.
       No Lanjut / Kembali / Lihat Ringkasan: every check those steps ran now runs on Kirim Permintaan (pkErrors). */
    var grp = function (n, l, id) { return '<h2 class="cux-grp" id="' + id + '"><span aria-hidden="true">' + n + '</span>' + t(l) + '</h2>'; };
    // UX-004 §19: left (input) and right (summary + send) wrappers; side by side only on tablet landscape (cux4.css).
    return '<div class="cx4-pk"><div class="cx4-pk-l">' + (PK.again ? againNote() : '') + grp(1, L('Lokasi & Jadwal', 'Location & Schedule'), 'pk-ga') + s1 + s4 +
      grp(2, L('Layanan & Item', 'Services & Items'), 'pk-gb') + s2 + s3 + '</div><div class="cx4-pk-r">' +
      grp(3, L('Ringkasan & Kirim', 'Summary & Send'), 'pk-gc') + '<div data-live="sum">' + pkReview(o, q, cat) + '</div>' +
      '<div class="cux-go cpr-go">' + goBar(tt, sel.length) + '</div></div></div>';
  }
  // §17/§18: one Kirim Permintaan with the current estimate. On phones the bar stays above the bottom navigation while
  // the customer scrolls (cux.css); it is the only submit button on the page.
  function goBar(tt, n) {
    var ne = Object.keys(PK.err || {}).length;
    // The button is never re-rendered by the live update (a tap on it must not be lost while a field loses focus).
    return (ne ? '<p class="cp11-ferr cux-go-e" role="alert">' + ic('alert') + t(L('Lengkapi isian yang ditandai merah.', 'Complete the fields marked in red.')) + '</p>' : '') +
      '<span class="cux-go-t" data-live="got"><small>' + t(L('Estimasi', 'Estimate')) + '</small><b>' + (n && tt.total !== 0 ? (tt.complete ? esc(rp(tt.total)) : '<span class="cpr-np">' + t(CPR.MSG.noprice) + '</span>') : '—') + '</b></span>' +
      A.btn('primary', PK.busy ? L('Mengirim…', 'Sending…') : L('Kirim Permintaan', 'Send Request'), 'check', { act: 'pkSend', cls: 'btn-xl' + (PK.busy ? ' is-busy' : '') });
  }
  /* §13 Pesan Lagi: banner of a draft filled from an earlier order. Says where the values came from, lists what is no
     longer valid, and offers the earlier note (never copied silently) and a clean start. */
  function againNote() {
    var fl = PK.flags || [];
    return '<section class="card cux-again" role="status">' + ic('refresh') + '<div><b>' + t(L('Diisi dari pesanan ', 'Filled from order ')) + mono(PK.from) + '</b>' +
      '<p>' + t(L('Periksa daftar cucian, jumlah dan estimasi berat, lalu pilih jadwal baru. Harga, benefit dan ketersediaan dihitung ulang sekarang.', 'Check the laundry list, quantities and estimated weight, then choose a new schedule. Prices, benefits and availability are worked out again now.')) + '</p>' +
      (fl.length ? '<ul class="cux-flags">' + fl.map(function (f) { return '<li>' + ic('alert') + '<span>' + t(f) + '</span></li>'; }).join('') + '</ul>' : '') +
      (PK.prevNotes && !String(PK.f.notes || '').trim() ? '<p class="cux-pn"><small>' + t(L('Catatan pesanan sebelumnya (tidak disalin):', 'Note on the previous order (not copied):')) + '</small> ' + tx(PK.prevNotes) + '</p>' : '') +
      '<div class="cux-again-a">' + (PK.prevNotes && !String(PK.f.notes || '').trim() ? '<button type="button" class="cux-addb" data-act="pkNoteReuse">' + ic('plus') + t(L('Pakai Catatan Ini', 'Use This Note')) + '</button>' : '') +
      '<button type="button" class="cux-addb" data-act="pkFresh">' + ic('xc') + t(L('Mulai dari Kosong', 'Start Empty')) + '</button></div></div></section>';
  }
  /* §13.1–§13.6: a new editable draft from an authorized earlier order (JFCLP.orderSnap: same scope gate as the order
     detail). Copied: location, contact, menus, speed, items, quantities, estimated weight. Never copied: order / request
     / invoice IDs, date, time, prices, discounts, approvals, statuses, POD, tracking. Items or services that are no
     longer valid stay on the list, marked, and block sending until removed or changed (JFCPR checks them). */
  function reorderDraft(id) {
    var c0 = cx(), s = sc(); if (!s.perms.pickup || !K.orderSnap) return null;
    var sn = K.orderSnap(c0, id); if (!sn || !sn.menus || !sn.menus.length) return null;
    var o0 = K.pickupOptions(c0, sn.prop); if (!o0) return null;
    pkInit(o0);
    var fl = [], cat = CPR.catalog(c0), okProp = o0.props.some(function (p) { return p.id === sn.prop; }), lc = sn.loc || {};
    PK.again = String(id); PK.from = sn.ord; PK.flags = fl;
    if (!okProp) fl.push(L('Lokasi pesanan sebelumnya tidak tersedia untuk akun Anda. Lokasi utama dipakai, ubah bila perlu.', 'The previous order location is not available to your account. Your main location is used; change it if needed.'));
    else if (lc.kind === 'custom') PK.f.loc = { kind: 'custom', name: lc.name || '', addr: lc.addr || '', maps: lc.maps || '', notes: lc.notes || '', save: false };
    else if (lc.kind === 'saved' && lc.addrId) {
      var mine = K.savedAddresses ? K.savedAddresses(c0) : [];
      if (mine.some(function (x) { return x.id === lc.addrId; })) { PK.f.loc = { kind: 'saved', addrId: lc.addrId, name: '', addr: '', maps: '', notes: '' }; PK.f.prop = PK.main; }
      else fl.push(L('Alamat tersimpan dari pesanan sebelumnya sudah dihapus. Alamat utama dipakai, ubah bila perlu.', 'The saved address of the previous order was removed. Your main address is used; change it if needed.'));
    }
    if (String(sn.pic || '').trim() && String(sn.phone || '').trim()) { PK.f.pic = sn.pic; PK.f.phone = sn.phone; }
    sn.menus.forEach(function (m) {
      var cm = cat.menus.filter(function (x) { return x.k === m.menu; })[0];
      if (m.menu === 'kiloan') {
        var km = PK.m.kiloan; km.on = true;
        if (cm && cm.services.some(function (x) { return x.key === m.svc; })) km.svc = m.svc;
        else { km.svc = ''; fl.push(L('Layanan Kiloan pesanan sebelumnya tidak tersedia lagi. Pilih kecepatan.', 'The previous By Weight service is no longer available. Choose a speed.')); }
        km.kg = m.kg > 0 ? m.kg : '';
        (m.soil || []).forEach(function (l) { km.soil.push({ item: l.item, qty: l.qty }); });
      } else if (PK.m[m.menu]) {
        var pm = PK.m[m.menu];
        if (!pm.on) { pm.on = true; pm.speed = m.speed || 'reg'; if (cm && !cm.speeds.some(function (x) { return x.k === pm.speed; })) fl.push(L(mAlias(m.menu)[0] + ': kecepatan ' + spAlias(m.speed)[0] + ' tidak tersedia lagi. Pilih kecepatan.', mAlias(m.menu)[1] + ': speed ' + spAlias(m.speed)[1] + ' is no longer available. Choose a speed.')); }
        if (cm && cm.avail === false) fl.push(L(mAlias(m.menu)[0] + ' tidak tersedia lagi untuk akun Anda.', mAlias(m.menu)[1] + ' is no longer available to your account.'));
        (m.lines || []).forEach(function (l) { var x = { item: l.item, qty: l.qty }; if (m.speed && m.speed !== pm.speed) x.speed = m.speed; pm.lines.push(x); });
      }
    });
    var bad = Object.keys(CPR.quote(c0, { menus: PK.m }).errors || {}).filter(function (k) { return /\.item\.|soilItem\./.test(k); }).length;
    if (bad) fl.push(L(bad + ' item dari pesanan sebelumnya tidak tersedia lagi dan ditandai merah. Hapus sebelum mengirim.', bad + ' item(s) from the previous order are no longer available and are marked in red. Remove them before sending.'));
    var rq = null; if (sn.req && K.request) { try { rq = K.request(c0, sn.req); } catch (e) { rq = null; } }
    PK.prevNotes = rq && rq.fields && rq.fields.notes ? String(rq.fields.notes) : '';
    return PK;
  }
  // Earlier orders that can be repeated (newest first, one per order). Read-only; the scope gate of JFCLP applies.
  function againList(c0, n) {
    if (!(K.REORDER && K.REORDER.on) || !sc().perms.pickup || !K.orderSnap) return [];
    var out = [], seen = {};
    K.history(c0, { prop: 'all', all: true }).slice(0, 20).forEach(function (r) {
      if (out.length >= n) return; var sn = K.orderSnap(c0, r.id); if (!sn || seen[sn.ord] || !sn.menus || !sn.menus.length) return; seen[sn.ord] = 1; out.push({ r: r, sn: sn });
    });
    return out;
  }
  /* NP-JFRESH-CLIENT-UX-004 §12.2: service shortcuts on Beranda. Kiloan / Pakaian / Linen open the same booking page
     with that service already ticked (only menus this customer can book, same availability check as the booking page);
     Pesan Lagi opens the existing repeat-order draft of the latest order. Nothing is sent from here. */
  function svcRow(c0, ag1) {
    if (!sc().perms.pickup || !CPR) return '';
    var cat = CPR.catalog(c0); if (!cat) return '';
    var items = ['kiloan', 'garment', 'linen'].map(function (k) { return CPR.MENU[k]; }).filter(function (m) { if (!m) return false; var cm = cat.menus.filter(function (x) { return x.k === m.k; })[0]; return !cm || cm.avail !== false; })
      .map(function (m) { return '<li><a href="' + href('CLP-003', null, { svc: m.k }) + '" class="cx4-s-' + m.k + '"><span class="cx4-ic">' + ic(m.icon) + '</span><span>' + t(mAlias(m.k)) + '</span></a></li>'; });
    if (ag1 && ag1[0]) items.push('<li><a href="' + href('CLP-003', null, { again: ag1[0].r.id }) + '" class="cx4-again" title="' + esc(t(L('Pesan lagi seperti pesanan ', 'Order again like order ')) + ag1[0].sn.ord) + '"><span class="cx4-ic">' + ic('refresh') + '</span><span>' + t(L('Pesan Lagi', 'Order Again')) + '</span></a></li>');
    return items.length ? '<nav aria-label="' + esc(t(L('Pilih layanan', 'Choose a service'))) + '"><ul class="cx4-svc">' + items.join('') + '</ul></nav>' : '';
  }
  function againRows(list) {
    return list.map(function (x) {
      var sm = x.sn.menus.map(function (m) { return t(mAlias(m.menu)) + ' · ' + t(spAlias(m.speed, m.svcName)) + ' ' + (m.menu === 'kiloan' ? esc(m.kg + ' kg') : esc((m.lines || []).reduce(function (a, l) { return a + (+l.qty || 0); }, 0) + ' pcs')); }).join(' + ');
      return '<div class="cux-ag-r"><span><b>' + sm + '</b><small>' + mono(x.sn.ord) + ' · ' + esc(day(x.r.date)) + ' · ' + esc(x.sn.propName) + '</small></span>' +
        A.btn('outline', L('Pesan Lagi', 'Order Again'), 'refresh', { go: 'CLP-003', qs: 'again=' + encodeURIComponent(x.r.id) }) + '</div>';
    }).join('');
  }
  /* Group C, NP-JFRESH-CLIENT-UX-002 §21–§22 / UX-003 §14: one summary, updated as the customer types. Address, contact, schedule and notes each with Ubah;
     services listed once with their estimate (per service type, as JFCPR.quote groups them); one total; the pickup
     conclusion in one line with the full existing policy behind Lihat Ketentuan. Values come from PK and JFCPR only. */
  function pkReview(o, q, cat) {
    var f = PK.f, lc = f.loc || {}, pr = K.prop(f.prop) || {}, mine = K.savedAddresses ? K.savedAddresses(cx()) : [], pf = cat.profile, tt = q.totals || {};
    var sa = lc.kind === 'saved' && lc.addrId ? mine.filter(function (x) { return x.id === lc.addrId; })[0] : null;
    var where = lc.kind === 'custom' ? esc(lc.name) + '<small>' + esc(lc.addr) + (lc.notes ? ' · ' + esc(lc.notes) : '') + '</small>' : sa ? esc(sa.n) + '<small>' + esc(sa.addr) + '</small>' : esc(pr.n || f.prop) + '<small>' + esc([pr.addr, pr.city].filter(Boolean).join(', ')) + '</small>';
    var schR = PK.mode === 'extra' ? (o.schedules.filter(function (x) { return x.id === PK.sch; })[0] || null) : null;
    function row(label, val, stg) { return '<div class="cux-rv-r"><span><small>' + t(label) + '</small><b>' + val + '</b></span>' + (stg ? '<button type="button" class="cux-edit" data-act="pkEdit" data-val="' + stg + '">' + ic('edit') + t(L('Ubah', 'Edit')) + '</button>' : '') + '</div>'; }
    var svc = (q.menus || []).map(function (m) {
      var amt = m.k === 'kiloan' ? esc((m.kg || 0) + ' kg') + (m.pcs ? ' · ' + esc(m.pcs + ' item') : '') : esc((m.pcs || 0) + ' pcs');
      var li = m.k === 'kiloan' ? (m.soil || []).map(function (l) { return itemNm(l.item, l.n) + ' ' + esc(l.qty); }).join(', ') : (m.lines || []).map(function (l) { return itemNm(l.item, l.n) + ' ' + esc(l.qty); }).join(', ');
      return '<li title="' + esc(t(m.n) + (m.svcName ? ' · ' + t(m.svcName) : '')) + '"><span><b>' + t(mAlias(m.k)) + ' · ' + t(spAlias(m.speed, m.svcName)) + '</b><small>' + amt + (m.sla ? ' · ' + t(m.sla) : '') + (li ? '<br>' + li : '') + '</small></span><b>' + (m.k === 'kiloan' && !m.kg ? '—' : money(m.sub)) + '</b></li>';
    }).join('');
    var terms = '';
    if (window.JFCFA && svc && tt.complete && tt.total > 0) {
      var pol = JFCFA.policy(), okM = tt.total >= pol.minNet;
      terms = '<div class="cux-terms ' + (okM ? 'n-ok' : 'n-warn') + '">' + ic(okM ? 'checkc' : 'info') + '<span>' + t(okM ? L('Estimasi memenuhi minimum antar-jemput gratis. Gratis tetap menunggu cek jarak dan persetujuan tim JFRESH.', 'The estimate meets the free pickup & delivery minimum. Free service still waits for the distance check and JFRESH approval.') : L('Biaya penjemputan akan dikonfirmasi tim JFRESH.', 'The pickup fee will be confirmed by the JFRESH team.')) + '</span></div>' +
        '<details class="cux-tdet"><summary>' + t(L('Lihat Ketentuan', 'See Terms')) + '</summary><p>' + t(okM ? L('Estimasi memenuhi minimum Free Pickup & Delivery ' + rp(pol.minNet) + ' per order.', 'The estimate meets the Free Pickup & Delivery minimum of ' + rp(pol.minNet) + ' per order.') : L('Estimasi di bawah minimum Free Pickup & Delivery ' + rp(pol.minNet) + ' per order. Tim kami akan meninjau: gratis, berbayar atau tidak tersedia.', 'The estimate is below the Free Pickup & Delivery minimum of ' + rp(pol.minNet) + ' per order. Our team will review it: free, paid or not available.')) +
        ' ' + t(L('Gratis juga mensyaratkan jarak jalan maks. ' + String(pol.maxPickupKm).replace('.', ',') + ' km dan persetujuan tim JFRESH. Biaya transport tidak dihitung dalam minimum. Jika ada biaya, Anda diminta menyetujuinya lebih dulu.', 'Free service also needs a road distance of at most ' + pol.maxPickupKm + ' km and approval by the JFRESH team. Transport fees do not count toward the minimum. If there is a fee, you are asked to approve it first.')) + '</p>' +
        (pf.info ? '<p>' + t(pf.info) + '</p>' : '') + '<p>' + t(L('Jumlah bag dicatat tim kami saat pickup.', 'Our team records the number of bags at pickup.')) + ' · ' + esc(cat.source) + '</p></details>';
    }
    return '<section class="card cpr-sec cpr-sum">' + secH('', L('Ringkasan Pesanan', 'Order Summary')) + '<div class="cux-rv">' +
      row(L('Alamat', 'Address'), where, 'loc') +
      row(L('Kontak', 'Contact'), esc(f.pic) + '<small>' + esc(f.phone) + '</small>', 'contact') +
      row(L('Jadwal', 'Schedule'), esc(day(f.date)) + (f.win ? ' · ' + win(f.win) : ' · <span class="cux-miss">' + t(L('jam belum dipilih', 'no time chosen yet')) + '</span>') + (schR ? '<small>' + t(L('Pickup Tambahan · ', 'Extra pickup · ')) + esc(schR.propName) + '</small>' : ''), 'date') +
      (f.notes ? row(L('Catatan', 'Notes'), tx(f.notes), 'notes') : '') +
      '<div class="cux-rv-r cux-rv-h"><span><small>' + t(L('Layanan', 'Services')) + '</small></span><button type="button" class="cux-edit" data-act="pkEdit" data-val="svc">' + ic('edit') + t(L('Ubah', 'Edit')) + '</button></div></div>' +
      (svc ? '<ul class="cpr-sl">' + svc + '</ul>' : '<p class="cp11-mut">' + t(L('Pilih layanan dan isi daftar cucian di atas.', 'Choose a service and fill in the laundry list above.')) + '</p>') +
      (tt.complete && tt.discount ? '<div class="cpr-sub"><span>' + t(L('Benefit pelanggan', 'Customer benefit')) + (pf.benefit ? ' · ' + t(pf.benefit) : '') + '</span><b>−' + esc(rp(tt.discount)) + '</b></div>' : '') +
      '<div class="cpr-tot"><span>' + t(L('Estimasi Harga', 'Estimated Price')) + '</span><b>' + (svc && tt.total !== 0 ? (tt.complete ? esc(rp(tt.total)) : '<span class="cpr-np">' + t(CPR.MSG.noprice) + '</span>') : '—') + '</b></div>' +
      terms + '<p class="cp11-mut cpr-fine">' + t(L('Estimasi, bukan nota. Harga akhir mengikuti jumlah & berat yang diverifikasi saat penerimaan.', 'An estimate, not an invoice. The final price follows the quantity & weight verified at receiving.')) + '</p></section>';
  }
  function pkForm() { var f = PK.f; return { prop: f.prop, menus: PK.m, date: f.date, win: f.win || [], pic: f.pic, phone: f.phone, notes: f.notes, instr: f.instr, loc: f.loc }; }
  /* UX-003 §7.2/§17: every check the removed stage buttons ran, now together before sending: JFCLP.validatePickup
     (location, contact, date, time), the recurring schedule for an extra pickup, and JFCPR.quote (menus, speed, items,
     quantities, estimated weight, current prices). The engine checks everything again when it saves. */
  function pkErrors() {
    var e = Object.assign({}, K.validatePickup(cx(), 2, pkForm()).errors);
    if (PK.mode === 'extra' && !PK.sch) e.sch = L('Pilih jadwal rutin.', 'Choose a recurring schedule.');
    var qq = CPR.quote(cx(), { menus: PK.m }); Object.assign(e, qq.errors || {});
    if (!Object.keys(e).length && qq.totals && !qq.totals.complete) e.menus = CPR.MSG.priceBlock || CPR.MSG.noprice;
    return e;
  }
  function sel2(name, list, v) { return sel(name, list, v); }
  function E0(x) { return Array.isArray(x) ? x[1] : x; }
  function pkOpts() { return K.pickupOptions(cx(), PK ? PK.f.prop : undefined); }
  // First invalid field: scrolled to the middle of the screen and focused, so the customer can fix it at once.
  function pkFirstErr() {
    var first = document.querySelector('#cp11-pk .has-err') || document.querySelector('#cp11-pk .cux-go-e'); if (!first) return;
    if (first.scrollIntoView) first.scrollIntoView({ block: 'center' });
    var f = first.matches('input,select,textarea') ? first : first.querySelector('input:not([type=hidden]):not([type=radio]),select,textarea,input[type=radio]:checked,input[type=radio],button');
    if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  /* Live update (§14): totals, subtotals and the summary are re-rendered in place while the customer types a quantity
     or weight, so the field being typed in keeps its focus and the phone keyboard stays open. */
  function pkLive() {
    var o = pkOpts(), box = document.getElementById('cp11-pk'); if (!box || !o || !PK) return;
    pkCollect(); var tmp = document.createElement('div'); tmp.innerHTML = pkBody(o);
    Array.prototype.forEach.call(tmp.querySelectorAll('[data-live]'), function (x) {
      var k = x.getAttribute('data-live'), cur = box.querySelector('[data-live="' + k + '"]'); if (cur && cur.innerHTML !== x.innerHTML) cur.innerHTML = x.innerHTML;
    });
  }
  function pkPaint(keep) { var o = pkOpts(), box = document.getElementById('cp11-pk'); if (box && o) { var y = window.scrollY; box.innerHTML = pkBody(o); if (keep !== false) window.scrollTo(0, y); } }
  function pkFocus(sel) { setTimeout(function () { var x = document.querySelector('#cp11-pk ' + sel); if (x) try { x.focus(); if (x.select) x.select(); } catch (e) {} }, 30); }
  function pkSend(force, reason) {
    var f = PK.f, body = { prop: f.prop, menus: PK.m, date: f.date, win: f.win || [], pic: f.pic, phone: f.phone, notes: f.notes, instr: f.instr, loc: f.loc };
    if (PK.mode === 'extra') body.sch = PK.sch;
    var opt = { force: force, reason: reason, key: PK.key };
    return PK.mode === 'extra' ? K.extraPickup(cx(), body, opt) : K.requestPickup(cx(), body, opt);
  }
  function pkDone(r) { PK = null; goToast('CLP-004', r.request.id, r.saved && r.saved.ok ? L('Permintaan terkirim. Alamat disimpan ke Alamat Tersimpan.', 'Request sent. The address was saved to Saved Addresses.') : r.saved && !r.saved.ok ? L('Permintaan terkirim. Alamat belum tersimpan: ' + T(r.saved.msg), 'Request sent. The address was not saved: ' + T(r.saved.msg)) : K.MSG.sent); }
  V['CLP-003'] = {
    title: function () { return L('Buat Penjemputan', 'Request Pickup'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx();
      if (!CPR || !CPR.profile(c0)) return noAccess('CLP-006');
      var again = c.q.again && K.REORDER && K.REORDER.on ? String(c.q.again) : '';
      if (again && (!PK || PK.uid !== c0.uid || PK.again !== again)) {
        // Pesan Lagi: only an order the signed-in customer may see (JFCLP scope gate); opening the draft saves nothing.
        if (!reorderDraft(again)) { PK = null; return A.stateCard('noperm', L('Pesanan ini tidak dapat dipesan lagi dari akun Anda.', 'This order cannot be ordered again from your account.'), A.btn('blue', L('Buat Penjemputan', 'Request Pickup'), 'plus', { go: 'CLP-003', qs: 'fresh=1' }), L('Tidak dapat dipesan lagi', 'Cannot order again')); }
      } else if (!PK || PK.uid !== c0.uid || (c.q.fresh && !PK.fresh)) { var o0 = K.pickupOptions(c0, c.q.prop); if (!o0) return noAccess('CLP-006'); pkInit(o0); if (c.q.fresh) PK.fresh = true; }
      if (c.q.mode === 'extra' && PK.mode !== 'extra') { PK.mode = 'extra'; PK.sch = c.q.sch || null; }
      // UX-004 §12.2: a Beranda shortcut ticks that service once (the customer can untick it; nothing else changes).
      if (c.q.svc && PK.m[c.q.svc] && PK.svcQ !== c.q.svc) { PK.m[c.q.svc].on = true; PK.svcQ = c.q.svc; }
      var o = pkOpts(); if (!o) return noAccess('CLP-006');
      if (PK.mode === 'extra' && !PK.sch && o.schedules[0]) PK.sch = o.schedules[0].id;
      var sch = card(L('Jadwal Rutin Anda', 'Your Recurring Schedule'), o.schedules.length ? '<ul class="cp11-sch">' + o.schedules.map(function (x) {
        return '<li>' + ic(x.pick < '12:00' ? 'sparkles' : 'clock') + '<span><b>' + t(x.pickLabel) + ' · ' + win(x.pickWin) + '</b><small>' + t(x.daysLabel) + ' · ' + t(x.svcName) + (x.paused ? ' · ' + t(L('dijeda', 'paused')) : '') + '</small></span>' +
          '<span class="cp11-sch-a">' + A.btn('ghost', L('Tambahan', 'Extra'), 'plus', { act: 'pkExtra', val: x.id, cls: 'btn-sm' }) + A.btn('ghost', L('Ubah', 'Change'), 'calendar', { act: 'schedChg', val: x.id, cls: 'btn-sm' }) + '</span></li>';
      }).join('') + '</ul>' + note(t(L('Jadwal ini tetap berjalan sesuai kontrak. Perlu penjemputan tambahan? Pilih Tambahan.', 'This schedule keeps running under the contract. Need an additional pickup? Choose Extra.')), 'calendar', 'warn') : '<p class="cp11-mut">' + t(L('Belum ada jadwal rutin untuk lokasi ini.', 'No recurring schedule for this location yet.')) + '</p>', { icon: 'calendar', right: o.schedules.length ? A.chip('ok', L('Aktif', 'Active'), 'checkc') : '' });
      /* NP-JFRESH-CLIENT-UX-002 §14: this screen is for a new pickup. Ubah Jadwal and Batalkan live on the order and
         request they belong to (order detail, tracking, Permintaan); Pickup Tambahan stays here whenever a recurring
         schedule exists (in the schedule card and the request type). */
      return hero(t(L('Buat Penjemputan', 'Request Pickup')), '', { sel: false }) +
        '<div class="cp11-main"><div class="cp11-col cpr" id="cp11-pk">' + pkBody(o) + '</div><aside class="cp11-col cp11-side">' + (o.schedules.length ? sch : '') + xsec(L('Informasi Penting', 'Important'), 'bulb', '<ul class="cp11-list">' + o.info.map(function (x) { return '<li>' + ic('bulb') + '<span>' + t(x) + '</span></li>'; }).join('') + '</ul>', false) + '</aside></div>';
    },
    act: acts({
      // Ubah in the summary: open that part of the page for editing and bring it into view (values stay).
      pkEdit: function (el) {
        if (!PK) return; pkCollect(); var k = el.getAttribute('data-val'); if (k !== 'svc') PK.ui[k] = true; pkPaint();
        setTimeout(function () {
          var tg = k === 'svc' ? document.getElementById('pk-gb') : document.querySelector('#cp11-pk ' + ({ loc: '.cpr-loc', contact: 'input[name=pic]', date: 'input[name=date]', notes: 'textarea[name=notes]' }[k] || '.cpr-loc'));
          if (!tg) return; if (tg.scrollIntoView) tg.scrollIntoView({ block: k === 'svc' ? 'start' : 'center' });
          var f = tg.matches('input,textarea') ? tg : tg.querySelector('input:checked,input,button'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
        }, 30);
      },
      pkFresh: function () { PK = null; location.hash = '#/' + cx().exp + '/CLP-003?fresh=1'; },
      pkNoteReuse: function () { if (!PK) return; pkCollect(); PK.f.notes = PK.prevNotes || ''; PK.ui.notes = true; pkPaint(); },
      pkMenu: function (el) { pkCollect(); var k = el.getAttribute('data-val'); PK.m[k].on = !PK.m[k].on; delete PK.err.menus; pkPaint(); },
      pkQty: function (el) {
        if (!PK) return; pkCollect(); var a = el.getAttribute('data-val').split('|'), list = a[0] === 'soil' ? PK.m.kiloan.soil : PK.m[a[0]].lines, l;
        if (a[1].charAt(0) === '@') { var code = a[1].slice(1); l = list.filter(function (x) { return x.item === code && !x.speed; })[0]; if (!l) { if (+a[2] < 0) return; l = { item: code, qty: 0 }; list.push(l); } }
        else l = list[+a[1]];
        if (!l) return;
        l.qty = Math.max(1, Math.min(9999, (Math.floor(+l.qty) || 0) + +a[2])); delete PK.err[a[0] === 'soil' ? 'kiloan.soil' : a[0] + '.lines']; pkPaint();
      },
      pkDel: function (el) { pkCollect(); var a = el.getAttribute('data-val').split('|'), list = a[0] === 'soil' ? PK.m.kiloan.soil : PK.m[a[0]].lines; list.splice(+a[1], 1); PK.err = {}; pkPaint(); },
      pkAddrDel: function (el) {
        var id = el.getAttribute('data-val');
        dlg({ title: L('Hapus alamat tersimpan?', 'Remove the saved address?'), icon: 'trash', ok: L('Hapus', 'Remove'),
          sub: t(L('Alamat ini tidak muncul lagi di pilihan. Permintaan lama yang memakai alamat ini tidak berubah.', 'This address no longer appears as a choice. Past requests that used it do not change.')),
          onOk: function () { var r = K.archiveAddress(cx(), id); if (!r.ok) return errMsg(r); PK.f.loc.addrId = null; PK.f.loc.kind = 'main'; PK.f.prop = PK.main; A.rerender(); A.toast(L('Alamat tersimpan dihapus.', 'Saved address removed.')); return true; } });
      },
      pkDate: function (el) { pkCollect(); var d = el.getAttribute('data-val'); if (PK.f.date !== d) PK.f.win = null; PK.f.date = d; PK.ui.date = false; pkPaint(); },
      // NP-JFRESH-CLIENT-UX-002: open a compact part (address, contact, date, notes, item search) for editing; values stay.
      pkOpen: function (el) { if (!PK) return; pkCollect(); var k = el.getAttribute('data-val'); PK.ui[k] = true; pkPaint(); setTimeout(function () { var x = document.querySelector('#cp11-pk ' + ({ contact: 'input[name=pic]', date: 'input[name=date]', notes: 'textarea[name=notes]' }[k] || (k.indexOf('add_') === 0 ? 'input[data-cpr-q="' + k.slice(4) + '"]' : 'input[name=loc_kind]:checked'))); if (x) try { x.focus(); } catch (e) {} }, 30); },
      // Estimated weight +/-0.5 kg; the field keeps its own 0.1 kg step and the engine validates the value as before.
      pkKg: function (el) { if (!PK) return; pkCollect(); var cur = +PK.m.kiloan.kg || 0, d = +el.getAttribute('data-val'), n = Math.round((cur + d) * 10) / 10;
        PK.m.kiloan.kg = n < 0.1 ? (cur > 0 && d < 0 ? 0.1 : '') : Math.min(n, 2000); delete PK.err['kiloan.kg']; pkPaint(); },
      pkExtra: function (el) {
        if (!PK) return; pkCollect(); var id = el.getAttribute('data-val'), o = pkOpts();
        if (!o.schedules.length) { A.toast(L('Lokasi ini belum punya jadwal rutin.', 'This location has no recurring schedule.'), 'warn'); return; }
        PK.mode = 'extra'; PK.sch = id || PK.sch || o.schedules[0].id; PK.err = {}; pkPaint(); A.toast(L('Extra pickup dipilih. Lengkapi menu dan jadwal.', 'Extra pickup selected. Complete the menus and schedule.'));
      },
      pkSend: function () {
        if (!PK || PK.busy) return;               // double-click guard (the engine also refuses a repeated key)
        pkCollect();
        var e0 = pkErrors();
        if (Object.keys(e0).length) { PK.err = e0; pkPaint(); setTimeout(pkFirstErr, 40); return fail({ errors: e0 }); }
        PK.busy = true;
        var r = pkSend(false);
        if (!r.ok && r.code === 'dup') {
          PK.busy = false;
          dlg({ title: L('Sudah ada pickup di jam yang sama', 'A pickup already exists at that time'), icon: 'alert', ok: L('Tetap Kirim', 'Send Anyway'),
            sub: t(K.MSG.dup) + '<br>' + r.dup.map(function (x) { return mono(x.id) + ' · ' + esc(day(x.date)) + ' ' + win(x.win); }).join('<br>'),
            body: fld(L('Alasan pickup tambahan', 'Reason for the additional pickup'), area('reason', ''), { req: true, wide: true }),
            onOk: function (v, el2) { v = vals(el2); var r2 = pkSend(true, v.reason); if (!r2.ok) return errMsg(r2); pkDone(r2); return true; } });
          return;
        }
        if (!r.ok && r.code === 'dupkey' && r.request) { pkDone(r); return; }
        if (!r.ok) { PK.busy = false; PK.err = r.errors || {}; pkPaint(); setTimeout(pkFirstErr, 40); return fail(r); }
        pkDone(r);                                 // success shown only after the engine saved the request
      }
    })
  };
  document.addEventListener('change', function (e) {
    var el = e.target.closest && e.target.closest('#cp11-pk');
    if (!el || !PK) return;
    var add = e.target.getAttribute && e.target.getAttribute('data-cpr-add');
    if (add) {
      // + Tambah Item: the picker stays open for the next item; the new row gets an empty quantity with the cursor in it.
      pkCollect(); var code = e.target.value, list = add === 'soil' ? PK.m.kiloan.soil : PK.m[add].lines, at = -1;
      if (code) { list.forEach(function (l, i) { if (l.item === code && !l.speed) at = i; }); if (at < 0) { list.push({ item: code, qty: '' }); at = list.length - 1; } delete PK.err[add === 'soil' ? 'kiloan.soil' : add + '.lines']; }
      pkPaint(); if (at >= 0) pkFocus('input[name="q_' + add + '_' + at + '"]'); return;
    }
    if (e.target.getAttribute && e.target.getAttribute('data-cpr-q')) return;
    if (e.target.name === 'prop') { pkCollect(); PK.sch = null; PK.mode = 'pickup'; var o = K.pickupOptions(cx(), PK.f.prop); if (o) PK.f.instr = o.defaults.instr; A.rerender(); return; }
    if (e.target.name === 'loc_saved') {
      pkCollect(); var sv = String(e.target.value || ''), was = PK.f.prop; delete PK.err.loc;
      if (sv.indexOf('A:') === 0) { PK.f.loc.addrId = sv.slice(2); PK.f.prop = PK.main; } else { PK.f.loc.addrId = null; PK.f.prop = sv.slice(2); }
      if (PK.f.prop !== was) { PK.sch = null; PK.mode = 'pickup'; A.rerender(); } else pkPaint(); return;
    }
    if (e.target.name === 'loc_kind') {
      pkCollect(); var k = e.target.value, o0 = pkOpts(); PK.f.loc.kind = k; PK.f.loc.addrId = null; delete PK.err.loc;
      if (k === 'saved') { var oth = (o0 ? o0.props : []).filter(function (x) { return x.id !== PK.main; }), mine0 = K.savedAddresses ? K.savedAddresses(cx()) : [];
        if (oth[0]) { if (PK.f.prop === PK.main) PK.f.prop = oth[0].id; } else if (mine0[0]) PK.f.loc.addrId = mine0[0].id; }
      else if (PK.f.prop !== PK.main) { PK.f.prop = PK.main; PK.sch = null; PK.mode = 'pickup'; A.rerender(); return; }
      if (k === 'saved') { PK.sch = null; PK.mode = 'pickup'; A.rerender(); return; }
      pkPaint(); return;
    }
    if (e.target.name === 'mode' || e.target.name === 'date') { pkCollect(); if (e.target.name === 'mode') PK.mode = e.target.value; else PK.f.win = null; pkPaint(); return; }
    if (/^(q_|qq_)/.test(e.target.name || '') || e.target.name === 'kil_kg') { pkQtyOk(e.target); pkLive(); return; }
    if (/^(sp_|kil_|ls_)/.test(e.target.name || '')) { pkCollect(); pkPaint(); return; }
    pkCollect(); pkLive();                                 // keep jam pickup, PIC, phone and notes when the app re-renders (e.g. on resize)
    // A field the customer has just corrected no longer shows its old error (re-checked by the engine on send).
    var ek = { loc_name: 'locName', loc_addr: 'locAddr', loc_maps: 'locMaps', loc_notes: 'locNotes', pic: 'pic', phone: 'phone', win: 'win', notes: 'notes' }[e.target.name];
    if (ek && PK.err[ek]) { delete PK.err[ek]; var fl = e.target.closest('.has-err'); if (fl) { fl.classList.remove('has-err'); var fe = fl.querySelector('.cp11-ferr'); if (fe) fe.remove(); } }
  });
  // A quantity or weight that is now valid drops its red mark (the engine checks it again on send).
  function pkQtyOk(el) {
    var v = +el.value, ok = el.name === 'kil_kg' ? v > 0 : v > 0 && v % 1 === 0; if (!ok || !PK) return;
    var m = /^q_(linen|garment|soil)_(\d+)$/.exec(el.name);
    if (el.name === 'kil_kg') delete PK.err['kiloan.kg']; else if (m) delete PK.err[m[1] === 'soil' ? 'kiloan.soilQty.' + m[2] : m[1] + '.qty.' + m[2]];
    if (/^qq_/.test(el.name)) { var k0 = el.name.split('_')[1]; delete PK.err[k0 === 'soil' ? 'kiloan.soil' : k0 + '.lines']; }
    var fl = el.closest('.has-err'); if (fl && !fl.querySelector('.cux-ie')) { fl.classList.remove('has-err'); Array.prototype.forEach.call(fl.querySelectorAll('.cp11-ferr'), function (x) { x.remove(); }); }
  }
  var pkLiveT = null;
  document.addEventListener('input', function (e) {
    var n = e.target && e.target.name; if (!PK || !n || !e.target.closest || !e.target.closest('#cp11-pk')) return;
    if (/^(q_|qq_)/.test(n) || n === 'kil_kg') { clearTimeout(pkLiveT); pkLiveT = setTimeout(pkLive, 250); }
  });
  // Item search: filters the add-item list of that menu without repainting the form.
  document.addEventListener('input', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-cpr-q'); if (!k) return;
    var s = document.querySelector('#cp11-pk select[data-cpr-add="' + k + '"]'); if (!s) return;
    var q = String(e.target.value || '').toLowerCase(), first = null;
    Array.prototype.forEach.call(s.options, function (op, i) { if (!i) return; var hit = !q || op.text.toLowerCase().indexOf(q) >= 0 || String(op.getAttribute('data-alt') || '').indexOf(q) >= 0; op.hidden = !hit; op.disabled = !hit; if (hit && !first) first = op; });
    if (q && first && s.size !== undefined) { s.size = Math.min(6, Array.prototype.filter.call(s.options, function (op) { return !op.hidden; }).length); } else s.size = 0;
  });

  /* ================= CLP-004 Pickup Confirmation / Request detail (§10) — client view and staff approval ================= */
  function reqFields(r, cards) {
    var F = r.fields || {}, out = [];
    if (F.svc) out.push([L('Layanan', 'Service'), t(K.svcName(F.svc))]);
    if (F.date) out.push([L('Tanggal & jam', 'Date & time'), '<b>' + esc(day(F.date)) + (F.win ? ' · ' + win(F.win) : '') + '</b>']);
    if (F.from) out.push([L('Sebelumnya', 'Before'), esc(F.from)]);
    if (F.bags) out.push([L('Estimasi', 'Estimate'), esc(F.bags + ' bag') + (F.kg ? ' · ' + esc(F.kg) + ' kg' : '') + (F.pcs ? ' · ' + esc(F.pcs) + ' pcs' : '')]);
    if (F.menus && window.JFCPR && cards) {
      // NP-JFRESH-CUST-ORDER-DETAIL-001: the menus and the estimate are shown as service cards below the list.
    } else if (F.menus && window.JFCPR) {
      F.menus.forEach(function (m) {
        var mn = JFCPR.MENU[m.menu], det = m.menu === 'kiloan' ? (m.soil || []).map(function (l) { return esc(l.n) + ' ' + l.qty + ' pcs'; }).join(', ') + ' · <b>' + esc(m.kg + ' kg') + '</b>' : (m.lines || []).map(function (l) { return esc(l.n) + ' ' + l.qty + ' pcs'; }).join(', ');
        out.push([mn ? mn.n : L(m.menu, m.menu), '<b>' + t(Array.isArray(m.svcName) ? m.svcName : L(m.svcName || '—', m.svcName || '—')) + '</b><br><small>' + det + '</small><br>' + (m.sub == null ? t(JFCPR.MSG.noprice) : esc(rp(m.sub)))]);
      });
      if (F.est) out.push([L('Estimasi total', 'Estimated total'), '<b>' + (F.est.total == null ? t(JFCPR.MSG.noprice) : esc(rp(F.est.total))) + '</b><br><small>' + esc(F.est.phys + ' pcs') + ' · ' + esc(F.est.pcsBill + ' pcs') + ' ' + t(L('ditagih per pcs', 'billed per piece')) + ' · ' + esc(F.est.kgBill + ' kg') + ' ' + t(L('ditagih per kg', 'billed per kg')) + '</small>']);
    }
    if (F.loc) out.push([L('Lokasi pickup', 'Pickup location'), '<b>' + esc(F.loc.name) + '</b> · ' + t(lk(F.loc.kind)) + '<br><small>' + esc([F.loc.addr, F.loc.city].filter(Boolean).join(', ')) + '</small>' +
      (F.loc.maps ? '<br><a href="' + esc(F.loc.maps) + '" target="_blank" rel="noopener noreferrer">' + t(L('Buka di Google Maps', 'Open in Google Maps')) + '</a>' : '') + (F.loc.notes ? '<br><small>' + esc(F.loc.notes) + '</small>' : '')]);
    if (F.pic) out.push([L('PIC', 'PIC'), esc(F.pic) + (F.phone ? ' · ' + esc(F.phone) : '')]);
    if (F.notes) out.push([L('Catatan', 'Notes'), tx(F.notes)]);
    if (F.instr) out.push([L('Instruksi khusus', 'Special instruction'), esc(F.instr)]);
    if (F.act) out.push([L('Perubahan', 'Change'), esc({ skip: T(L('Lewati', 'Skip')), reschedule: T(L('Pindah tanggal', 'Move date')), pause: T(L('Jeda', 'Pause')) }[F.act] || F.act) + ' ' + esc([F.date, F.from, F.to].filter(Boolean).join(' → '))]);
    if (F.reason) out.push([L('Alasan', 'Reason'), tx(F.reason)]);
    return out;
  }
  function reqRow(r, staff) {
    return '<a class="cp11-req" href="' + href('CLP-004', r.id) + '"><span class="cp11-req-ic cp11-j-' + r.tone + '">' + ic(r.type === 'cancel' ? 'xc' : r.type === 'pickup' || r.type === 'extra' ? 'truck' : 'calendar') + '</span><span class="cp11-job-b"><b>' + t(r.typeLabel) + ' · ' + mono(r.id) + '</b><small>' + (staff ? esc(K.clientName(r.cl)) + ' · ' : '') + esc(r.propName) + ' · ' + dtm(r.at) + ' · ' + esc(r.byName) + '</small></span>' + A.chip(r.tone, r.stLabel) + ic('chevr', 'cp11-go') + '</a>';
  }
  function timeline(list) {
    return '<ol class="cp11-tl">' + list.map(function (x) { return '<li' + (x.internal ? ' class="is-int"' : '') + '><span class="cp11-tl-d"></span><div><b>' + t(x.label) + (x.internal ? ' ' + A.chip('mute', L('Internal', 'Internal'), 'lock') : '') + '</b><small>' + dtm(x.at) + ' · ' + t(x.by) + '</small>' + (x.note ? '<p>' + t(x.note) + '</p>' : '') + '</div></li>'; }).join('') + '</ol>';
  }
  V['CLP-004'] = {
    title: function (rec) { return rec ? L('Permintaan ' + rec, 'Request ' + rec) : L('Permintaan Saya', 'My Requests'); },
    render: function (c) {
      var c0 = cx(), s = sc();
      if (s.client && s.blocked) return blocked();
      var staff = !s.client;
      if (!c.rec) {
        if (staff) {
          var pend = K.pendingRequests(c0), all = K.requests(c0, {}).slice(0, 40);
          return A.pageHead(L('Permintaan Klien', 'Client Requests'), t(L('Reschedule, pembatalan dan perubahan jadwal rutin dari portal klien yang menunggu tim operasional.', 'Reschedules, cancellations and recurring schedule changes from the client portal waiting for operations.'))) +
            tiles([{ k: L('Menunggu persetujuan', 'Waiting for approval'), v: esc(pend.length), icon: 'clock', tone: pend.length ? 'appr' : 'ok' }, { k: L('Total permintaan', 'Total requests'), v: esc(all.length), icon: 'list', tone: 'info' }], 'cp11-tiles-2') +
            card(L('Menunggu Persetujuan', 'Waiting for Approval'), pend.length ? '<div class="cp11-jobs">' + pend.map(function (r) { return reqRow(r, true); }).join('') + '</div>' : A.empty(L('Tidak ada permintaan yang menunggu.', 'No requests waiting.')), { icon: 'clock', count: pend.length }) +
            card(L('Semua Permintaan', 'All Requests'), A.list(all, [
              { h: L('Permintaan', 'Request'), v: function (r) { return mono(r.id); } }, { h: L('Jenis', 'Type'), v: function (r) { return t(r.typeLabel); } }, { h: L('Klien', 'Client'), v: function (r) { return esc(K.clientName(r.cl)); } },
              { h: L('Property', 'Property'), v: function (r) { return esc(r.propName); } }, { h: L('Pesanan', 'Order'), v: function (r) { return r.ord ? mono(r.ord) : '—'; } }, { h: L('Waktu', 'Time'), v: function (r) { return dtm(r.at); } }, { h: L('Status', 'Status'), v: function (r) { return A.chip(r.tone, r.stLabel); } }
            ], function (r) { return { t: mono(r.id) + ' · ' + t(r.typeLabel), s: esc(K.clientName(r.cl)) + ' · ' + esc(r.propName) + ' · ' + dtm(r.at), chip: A.chip(r.tone, r.stLabel) }; }, function (r) { return href('CLP-004', r.id); }, { dense: true, empty: L('Belum ada permintaan.', 'No requests yet.') }), { icon: 'list' });
        }
        var list = K.requests(c0, {});
        return hero(t(L('Permintaan Saya', 'My Requests')), t(L('Setiap permintaan punya Request ID, waktu, peminta dan status.', 'Every request has a Request ID, time, requester and status.'))) +
          (list.length ? '<div class="cp11-jobs">' + list.map(function (r) { return reqRow(r); }).join('') + '</div>' : emptyBox(L('Belum ada permintaan.', 'No requests yet.'))) +
          (s.perms.pickup ? '<div class="cp11-row">' + A.btn('primary', L('Buat Penjemputan', 'Create Pickup'), 'plus', { go: 'CLP-003' }) + '</div>' : '');
      }
      var r = K.request(c0, c.rec); if (!r) return noAccess(staff ? 'CLP-004' : 'CLP-006');
      var fresh = r.stLive === 'submitted' || (r.st === 'done' && r.timeline.length <= 2);
      var head = '<section class="cp11-conf cp11-c-' + r.tone + '">' + ic(r.stLive === 'rejected' ? 'xc' : r.stLive === 'submitted' ? 'clock' : 'checkc', 'cp11-conf-ic') + '<div><small>' + t(r.typeLabel) + '</small><h2>' + (fresh && !staff ? t(r.stLive === 'submitted' ? L('Permintaan terkirim', 'Request sent') : L('Permintaan selesai', 'Request completed')) : esc(r.id)) + '</h2>' +
        '<p>' + t(L('Request ID', 'Request ID')) + ' <b class="mono6">' + esc(r.id) + '</b></p></div>' + A.chip(r.tone, r.stLabel) + '</section>';
      var F0 = r.fields || {}, multi = !!(F0.menus && F0.menus.length && window.JFCPR);
      var det = card(L('Detail Permintaan', 'Request Detail'), kv([[L('Request ID', 'Request ID'), mono(r.id)], [L('Waktu', 'Time'), dtm(r.at)], [L('Peminta', 'Requester'), esc(r.byName)], staff ? [L('Klien', 'Client'), esc(K.clientName(r.cl))] : null, [L('Property', 'Property'), esc(r.propName)], [L('Status', 'Status'), A.chip(r.tone, r.stLabel)]].concat(reqFields(r, multi))) +
        (multi ? '<p class="cod-sl">' + t(L('Rincian Layanan', 'Service Details')) + '</p>' + svcCards(F0.menus) + orderSum(F0.menus, F0.est, r.order ? cfaAct(r.order.id) : null) : ''), { icon: 'file' });
      var ordActs = r.order && !staff ? '<div class="cp11-acts">' + (s.perms.track ? A.btn('blue', L('Lihat Pelacakan', 'View Tracking'), 'pin', { go: 'CLP-005', rec: r.order.id }) : A.btn('ghost', L('Lihat Pesanan', 'View Order'), 'list', { go: 'CLP-006', rec: r.order.id })) +
          (s.perms.pickup && ['requested', 'scheduled', 'assigned', 'ready'].indexOf(r.order.st) >= 0 && !(r.stLive === 'submitted' && (r.type === 'reschedule' || r.type === 'cancel')) ? A.btn('ghost', L('Ubah Jadwal', 'Reschedule'), 'calendar', { act: 'resched', val: r.order.id }) + A.btn('ghost', L('Batalkan', 'Cancel'), 'xc', { act: 'cancelOrd', val: r.order.id }) : '') + '</div>' : '';
      var ord = r.order ? card(L('Pesanan Terkait', 'Linked Order'), kv([[L('Pesanan', 'Order'), mono(r.order.id)], [L('Status pesanan', 'Order status'), t(r.order.stLabel)], [L('Jadwal', 'Schedule'), esc(day(r.order.date)) + ' · ' + win(r.order.win)], T(r.order.svcName) !== '—' ? [L('Layanan', 'Service'), t(r.order.svcName)] : null, [L('Estimasi', 'Estimate'), (r.order.bags != null ? esc(r.order.bags + ' bag') : esc((r.fields && r.fields.pcs || 0) + ' pcs')) + (r.order.kg ? ' · ' + esc(kg(r.order.kg)) : '')]]) +
        (!staff ? ordActs : (open('ORDER-003') ? '<div class="cp11-acts">' + A.btn('ghost', L('Buka Order', 'Open Order'), 'file', { go: 'ORDER-003', rec: r.order.id }) + '</div>' : '')), { icon: 'truck' }) : '';
      // JF-FIX-CUST-006: Pickup & Delivery (minimum transaction, distance, approval) for a Customer Portal pickup.
      var cfa = r.order && A.CFA ? (!staff ? A.CFA.customerCard(r.order.id) : can('cfa.view') && window.JFCFA && JFCFA.record(r.order.id) ? '<div class="cp11-acts">' + A.btn('blue', L('Persetujuan Pickup & Delivery', 'Pickup & Delivery Approval'), 'truck', { go: 'CFA-001', rec: r.order.id }) + '</div>' : '') : '';
      var appr = '';
      if (staff && r.stLive === 'submitted' && ['reschedule', 'cancel', 'schedule'].indexOf(r.type) >= 0) {
        appr = can('lg.dispatch') ? '<section class="card cp11-appr">' + ic('clock') + '<div><b>' + t(L('Menunggu persetujuan operasional', 'Waiting for operations approval')) + '</b><span>' + t(L('Setujui untuk menjalankan perubahan lewat Phase 7, atau tolak dengan alasan. Klien mendapat notifikasi.', 'Approve to apply the change through Phase 7, or reject with a reason. The client is notified.')) + '</span></div>' +
          '<div class="cp11-acts">' + A.btn('ghost', L('Tolak', 'Reject'), 'xc', { act: 'reqReject', val: r.id }) + A.btn('primary', L('Setujui', 'Approve'), 'check', { act: 'reqApprove', val: r.id }) + '</div></section>'
          : note(t(L('Menunggu persetujuan tim dispatch.', 'Waiting for the dispatch team.')), 'clock', 'warn');
      } else if (!staff && r.stLive === 'submitted') appr = note(t(L('Permintaan ini menunggu konfirmasi tim JFRESH. Anda akan mendapat notifikasi.', 'This request waits for the JFRESH team. You will be notified.')), 'clock', 'warn');
      if (!staff && multi && r.order) {
        // NP-JFRESH-CUST-ORDER-DETAIL-001: the customer sees the same Order Detail layout; request data moves to Additional Information.
        var o4 = { job: K.job(c0, r.order.id) || null, ord: r.order.id, req: r.id, date: r.order.date || F0.date, win: r.order.win || F0.win, menus: F0.menus, est: F0.est, loc: F0.loc || null, pic: F0.pic, phone: F0.phone, propName: r.propName, clName: K.clientName(r.cl) };
        return orderDetail(o4, r, { back: ['CLP-004', L('Semua Permintaan', 'All Requests')], here: 'CLP-004' });
      }
      return (staff ? A.pageHead(L('Permintaan ' + r.id, 'Request ' + r.id), esc(K.clientName(r.cl)) + ' · ' + esc(r.propName)) : '') + head + appr +
        '<div class="cp11-two"><div class="cp11-col">' + det + '</div><div class="cp11-col">' + ord + cfa + card(L('Riwayat', 'History'), timeline(r.timeline), { icon: 'history' }) + '</div></div>' +
        (!staff ? '<div class="cp11-row">' + back('CLP-004', L('Semua Permintaan', 'All Requests')) + '</div>' : '');
    },
    act: acts({
      reqApprove: function (el) {
        var id = el.getAttribute('data-val');
        dlg({ title: L('Setujui permintaan', 'Approve request'), icon: 'check', ok: L('Setujui', 'Approve'), sub: mono(id),
          body: fld(L('Catatan (opsional)', 'Note (optional)'), area('note', ''), { wide: true }),
          onOk: function (v, e2) { v = vals(e2); var r = K.approveRequest(cx(), id, v.note || null); if (!r.ok) return errMsg(r); after(L('Permintaan disetujui dan dijalankan.', 'Request approved and applied.')); return true; } });
      },
      reqReject: function (el) {
        var id = el.getAttribute('data-val');
        dlg({ title: L('Tolak permintaan', 'Reject request'), icon: 'xc', ok: L('Tolak', 'Reject'), sub: mono(id) + ' · ' + t(L('Alasan dikirim ke klien.', 'The reason is sent to the client.')),
          body: fld(L('Alasan', 'Reason'), area('reason', ''), { req: true, wide: true }),
          onOk: function (v, e2) { v = vals(e2); var r = K.rejectRequest(cx(), id, v.reason); if (!r.ok) return errMsg(r); after(L('Permintaan ditolak.', 'Request rejected.'), 'warn'); return true; } });
      }
    })
  };

  /* ================= CLP-005 Tracking (NP-03 §12, §13) ================= */
  V['CLP-005'] = {
    title: function (rec) { return rec ? L('Pelacakan ' + rec, 'Tracking ' + rec) : L('Pelacakan', 'Tracking'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), s = sc();
      if (c.rec) {
        var tr = K.track(c0, c.rec); if (!tr) return noAccess('CLP-005');
        return hero(t(L('Pelacakan', 'Tracking')), esc(tr.row.propName) + ' · ' + mono(tr.row.ord || tr.row.id), { sel: false }) + jobDetail(tr.row, tr) + '<div class="cp11-row">' + back('CLP-005', L('Semua Pelacakan', 'All Tracking')) + '</div>';
      }
      var st = K.trackStats(c0) || {}, list = K.active(c0);
      return hero(t(L('Pelacakan', 'Tracking')), t(L('Status setiap pesanan dalam 5 tahap: Penjemputan, Diterima Laundry, Dalam Pengerjaan, Pengiriman, Selesai.', 'Every order in 5 stages: Pickup, Received at Laundry, In Progress, Delivery, Completed.'))) +
        tiles([{ k: L('Pesanan Aktif', 'Active Orders'), v: esc(st.active || 0), icon: 'list', tone: 'info' }, { k: L('Selesai Bulan Ini', 'Completed This Month'), v: esc(st.doneMonth || 0), icon: 'checkc', tone: 'ok' },
          { k: L('Tepat Waktu', 'On Time'), v: st.ontime == null ? '—' : esc(fmt.num(st.ontime, 1) + '%'), icon: 'clock', tone: 'ok' }, { k: L('Perlu Perhatian', 'Needs Attention'), v: esc(st.attention || 0), icon: 'alert', tone: st.attention ? 'crit' : 'ok', go: st.attention ? 'CLP-010' : null }], 'cp11-tiles-4') +
        card(L('Sedang Berjalan', 'In Progress'), list.length ? '<div class="cp11-jobs">' + list.map(function (r) { return jobCard(r); }).join('') + '</div>' : emptyBox(K.MSG.emptyActive, s.perms.pickup ? A.btn('primary', L('Buat Penjemputan', 'Create Pickup'), 'plus', { go: 'CLP-003' }) : ''), { icon: 'pin', count: list.length }) +
        note(t(L('Anda hanya melihat layanan untuk property Anda. Lokasi driver tampil selama perjalanan berlangsung.', 'You only see services for your properties. The driver location shows while the trip is running.')), 'lock', 'info');
    },
    act: acts()
  };

  /* ================= CLP-006 Orders & History (NP-03 §11, §15) ================= */
  var ST_OPTS = [['done', L('Selesai', 'Completed')], ['issue', L('Ada Kendala', 'Issue')], ['cancelled', L('Dibatalkan', 'Cancelled')]];
  V['CLP-006'] = {
    title: function (rec) { return rec ? L('Pesanan ' + rec, 'Order ' + rec) : L('Pesanan', 'Orders'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), s = sc(), q = c.q;
      if (c.rec) {
        var r0 = K.job(c0, c.rec); if (!r0) return noAccess('CLP-006');
        var sn = K.orderSnap ? K.orderSnap(c0, c.rec) : null;
        if (sn) return orderDetail(sn, null, { back: ['CLP-006', L('Semua Pesanan', 'All Orders')], here: 'CLP-006' });
        return hero(t(L('Detail Pesanan', 'Order Detail')), esc(r0.propName) + ' · ' + mono(r0.ord || r0.id), { sel: false }) + jobDetail(r0, null) + '<div class="cp11-row">' + back('CLP-006', L('Semua Pesanan', 'All Orders')) + '</div>'; }
      var tab = q.tab === 'history' || q.tab === 'docs' ? q.tab : 'active';
      var act = K.active(c0), hist = K.history(c0, { from: q.from, to: q.to, svc: q.svc, st: q.st, q: tab === 'history' ? q.q : '' }), docs = K.docs(c0, {});
      var out = hero(t(L('Pesanan', 'Orders')), t(L('Pesanan aktif, riwayat dan dokumen dalam satu tempat.', 'Active orders, history and documents in one place.')));
      out += '<div class="cp11-bar">' + search(L('Cari pesanan, bukti terima, tagihan…', 'Search order, POD, invoice…'), q.q) + (s.perms.pickup ? A.btn('primary', L('Buat Penjemputan', 'Create Pickup'), 'plus', { go: 'CLP-003' }) : '') + '</div>';
      if (q.q && tab !== 'history') {
        var sr = K.search(c0, q.q);
        out += card(L('Hasil Pencarian', 'Search Results'), (sr.orders.length + sr.docs.length + sr.invoices.length) ? '<div class="cp11-jobs">' + sr.orders.slice(0, 8).map(function (r) { return jobCard(r, { track: false }); }).join('') + '</div>' + sr.docs.slice(0, 8).map(function (d) { return docRow(d); }).join('') +
          sr.invoices.map(function (iv) { return '<a class="cp11-req" href="' + href('CLP-009', iv.id) + '"><span class="cp11-req-ic cp11-j-' + iv.tone + '">' + ic('invoice') + '</span><span class="cp11-job-b"><b>' + mono(iv.id) + '</b><small>' + esc(iv.propName) + ' · ' + t(iv.periodLabel) + '</small></span>' + A.chip(iv.tone, iv.stLabel) + ic('chevr', 'cp11-go') + '</a>'; }).join('') : A.empty(L('Tidak ada hasil.', 'No results.')), { icon: 'search' });
      }
      out += H.tabs([['active', L('Aktif', 'Active'), 'truck', act.length], ['history', L('Riwayat', 'History'), 'history'], ['docs', L('Dokumen', 'Documents'), 'file', docs.length]], tab, 'tab', { def: 'active', seg: true });
      if (tab === 'active') {
        var pend = s.perms.order ? K.requests(c0, {}).filter(function (r) { return r.stLive === 'submitted'; }) : [];
        out += (pend.length ? '<a class="cp11-notice" href="' + href('CLP-004') + '">' + ic('clock') + '<span><b>' + esc(pend.length) + ' ' + t(L('permintaan menunggu konfirmasi', 'request(s) waiting for confirmation')) + '</b><small>' + t(L('Lihat semua permintaan', 'See all requests')) + '</small></span>' + ic('chevr') + '</a>' : '') +
          (act.length ? '<div class="cp11-jobs">' + act.map(function (r) { return jobCard(r); }).join('') + '</div>' : emptyBox(K.MSG.emptyActive, s.perms.pickup ? A.btn('primary', L('Buat Penjemputan', 'Create Pickup'), 'plus', { go: 'CLP-003' }) : ''));
      } else if (tab === 'history') {
        var svcs = {}; K.history(c0, {}).forEach(function (r) { if (r.svc) svcs[r.svc] = r.svcName; });
        out += '<div class="cp11-filters">' + dateF('from', L('Dari', 'From'), q.from) + dateF('to', L('Sampai', 'To'), q.to) + selF('svc', L('Layanan', 'Service'), Object.keys(svcs).map(function (k) { return [k, svcs[k]]; }), q.svc) + selF('st', L('Status', 'Status'), ST_OPTS, q.st) + '</div>';
        var agl = againList(c0, 3);
        if (agl.length) out += card(L('Pesan Lagi', 'Order Again'), againRows(agl), { icon: 'refresh' });
        out += card(L('Riwayat Pesanan', 'Order History'), A.list(hist, [
          { h: L('Pesanan', 'Order'), v: function (r) { return mono(r.ord || r.id); } }, { h: L('Property', 'Property'), v: function (r) { return esc(r.propName); } }, { h: L('Layanan', 'Service'), v: function (r) { return t(r.svcName); } },
          { h: L('Qty', 'Qty'), cls: 'r num', v: function (r) { return r.kg ? esc(kg(r.kg)) : r.pcs ? esc(r.pcs + ' pcs') : r.bags ? esc(r.bags + ' bag') : '—'; } }, { h: L('Status', 'Status'), v: function (r) { return stChip(r); } }, { h: L('Tanggal', 'Date'), v: function (r) { return esc(day(r.date)); } }
        ], function (r) { return { t: mono(r.ord || r.id) + ' · ' + esc(r.propName), s: t(r.svcName) + ' · ' + esc(day(r.date)) + (r.kg ? ' · ' + esc(kg(r.kg)) : ''), chip: stChip(r) }; }, function (r) { return href('CLP-006', r.id); }, { empty: L('Belum ada riwayat untuk filter ini.', 'No history for this filter.') }), { icon: 'history', count: hist.length });
      } else {
        out += (docs.length ? '<div class="cp11-docs">' + docs.slice(0, 12).map(function (d) { return docRow(d); }).join('') + '</div>' : emptyBox(K.MSG.emptyDoc)) + (open('CLP-007') ? '<div class="cp11-row">' + A.btn('ghost', L('Pusat Dokumen', 'Document Center'), 'file', { go: 'CLP-007' }) + '</div>' : '');
      }
      return out;
    },
    act: acts()
  };

  /* ================= CLP-007 Document Center (NP-03 §14) ================= */
  V['CLP-007'] = {
    title: function () { return L('Dokumen', 'Documents'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), q = c.q, all = K.docs(c0, { q: q.q, ref: q.ref }), list = all.filter(function (d) { return !q.type || d.type === q.type; });
      var types = Object.keys(K.DOC_TYPES).filter(function (k) { return all.some(function (d) { return d.type === k; }); });
      return hero(t(L('Dokumen', 'Documents')), t(L('Bukti terima, surat jalan, penyelesaian layanan, tagihan dan dokumen lainnya.', 'POD, delivery notes, service completion, invoices and more.'))) +
        '<div class="cp11-bar">' + search(L('Cari nomor dokumen, pesanan, property…', 'Search document, order, property…'), q.q) + '</div>' +
        (types.length ? H.tabs([['', L('Semua', 'All'), 'layers', all.length]].concat(types.map(function (k) { return [k, K.DOC_TYPES[k][0], K.DOC_TYPES[k][1], all.filter(function (d) { return d.type === k; }).length]; })), q.type || '', 'type', { def: '' }) : '') +
        (q.ref ? note(t(L('Dokumen untuk ', 'Documents for ')) + mono(q.ref) + ' · <a class="lnk5" href="' + href('CLP-007') + '">' + t(L('Tampilkan semua', 'Show all')) + '</a>', 'filter', 'info') : '') +
        (list.length ? '<div class="cp11-docs">' + list.map(function (d) { return docRow(d); }).join('') + '</div>' : emptyBox(K.MSG.emptyDoc)) +
        note(t(L('Setiap dokumen yang dilihat, diunduh atau dibagikan tercatat. Kontrak hanya tampil untuk role yang berwenang.', 'Every view, download or share is logged. Contracts show only for authorised roles.')), 'lock', 'info');
    },
    act: acts()
  };

  /* ================= CLP-008 Billing Overview (NP-04 §16, §17, §19) — read only ================= */
  function invNo(id) { var p = String(id).split('-'); return '#' + p[p.length - 1]; }
  function invCard(iv) {
    return '<a class="cp11-inv" href="' + href('CLP-009', iv.id) + '"><span class="cp11-mb"><small>' + t(iv.monthLabel) + '</small><b>' + esc(invNo(iv.id)) + '</b></span><span class="cp11-inv-b"><b>' + esc(iv.propName) + '</b><small>' + t(L('Periode ', 'Period ')) + t(iv.periodLabel) + '</small><small>' + iv.svcNames.map(function (x) { return t(x); }).join(', ') + (iv.kg ? ' · ' + esc(kg(iv.kg)) : '') + '</small></span>' +
      '<span class="cp11-inv-r"><b class="num">' + esc(rp(iv.total)) + '</b>' + A.chip(iv.tone, iv.stLabel, iv.st === 'paid' ? 'checkc' : iv.st === 'overdue' ? 'alert' : 'clock') + '<small>' + (iv.st === 'paid' ? (iv.paidAt ? t(L('Dibayar ', 'Paid ')) + esc(day(iv.paidAt)) : '') : iv.st === 'partial' ? t(L('Sisa ', 'Open ')) + esc(rp(iv.open)) : t(L('Jatuh tempo ', 'Due ')) + esc(day(iv.due)) + (iv.daysLate ? ' · ' + esc(iv.daysLate) + ' ' + t(L('hari', 'days')) : '')) + '</small></span>' + ic('chevr', 'cp11-go') + '</a>';
  }
  function stmtDlg() {
    var to = K.today(), from = K.u.addDays(to, -90);
    dlg({ title: L('Rekap Tagihan', 'Statement of Account'), icon: 'download', ok: L('Unduh Rekap Tagihan', 'Download Statement'), sub: t(L('Saldo awal, tagihan, pembayaran dan saldo akhir untuk property yang dipilih.', 'Opening balance, invoices, payments and closing balance for the selected properties.')),
      body: fld(L('Dari', 'From'), '<input type="date" name="from" value="' + esc(from) + '">', { req: true }) + fld(L('Sampai', 'To'), '<input type="date" name="to" value="' + esc(to) + '" max="' + esc(to) + '">', { req: true }),
      onOk: function (v, el) {
        v = vals(el); var r = K.statement(cx(), { from: v.from, to: v.to }); if (!r.ok) return errMsg(r);
        var rows = r.rows.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.ref) + '</td><td>' + esc(T(x.desc)) + '</td><td style="text-align:right">' + (x.debit ? esc(rp(x.debit)) : '') + '</td><td style="text-align:right">' + (x.credit ? esc(rp(x.credit)) : '') + '</td><td style="text-align:right">' + esc(rp(x.bal)) + '</td></tr>'; }).join('');
        var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Statement of Account</title><style>body{font:14px/1.5 Inter,system-ui,sans-serif;color:#0B2545;margin:32px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #E3EAF4;padding:6px 8px;text-align:left}p{color:#5B6B82}</style></head><body><h1>Statement of Account</h1><p>' +
          esc(r.client) + ' · ' + esc(r.props.join(', ')) + ' · ' + esc(r.from) + ' – ' + esc(r.to) + '</p><table><thead><tr><th>' + t(L('Tanggal', 'Date')) + '</th><th>Ref</th><th>' + t(L('Keterangan', 'Description')) + '</th><th>Debit</th><th>' + t(L('Kredit', 'Credit')) + '</th><th>Saldo</th></tr></thead><tbody><tr><td></td><td></td><td>' + t(L('Saldo awal', 'Opening balance')) + '</td><td></td><td></td><td style="text-align:right">' + esc(rp(r.opening)) + '</td></tr>' + rows +
          '<tr><td></td><td></td><td><b>' + t(L('Saldo akhir', 'Closing balance')) + '</b></td><td style="text-align:right">' + esc(rp(r.invoiced)) + '</td><td style="text-align:right">' + esc(rp(r.paid)) + '</td><td style="text-align:right"><b>' + esc(rp(r.closing)) + '</b></td></tr></tbody></table></body></html>';
        H.download('Statement-' + r.cl + '-' + r.from + '-' + r.to + '.html', html, 'text/html'); A.toast(L('Rekap tagihan diunduh.', 'Statement downloaded.')); return true;
      } });
  }
  function financeDlg(inv) {
    dlg({ title: L('Hubungi Finance', 'Contact Finance'), icon: 'message', ok: L('Kirim', 'Send'), sub: (inv ? mono(inv) + ' · ' : '') + t(L('Pertanyaan Anda dicatat sebagai laporan Masalah Tagihan dan dijawab tim finance.', 'Your question is logged as an Invoice Issue report and answered by the finance team.')),
      body: fld(L('Pertanyaan', 'Question'), area('msg', '', L('Contoh: mohon rincian pemakaian minggu kedua.', 'Example: please send the usage detail of week two.')), { req: true, wide: true }),
      onOk: function (v, el) { v = vals(el); var r = K.contactFinance(cx(), { inv: inv || null, msg: v.msg }); if (!r.ok) return errMsg(r); goToast('CLP-012', r.case.id, L('Pertanyaan terkirim ke finance (' + r.case.id + ').', 'Question sent to finance (' + r.case.id + ').')); return true; } });
  }
  var BILL_ACT = { stmt: function () { stmtDlg(); }, finance: function (el) { financeDlg(el.getAttribute('data-val') || null); } };
  V['CLP-008'] = {
    title: function () { return L('Tagihan', 'Billing'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), b = K.billing(c0); if (!b) return loadErr();
      var q = c.q, stv = ['open', 'paid', 'overdue'].indexOf(q.st) >= 0 ? q.st : '', list = K.invoices(c0, { st: stv, q: q.q }), S0 = b.summary;
      return hero(t(L('Tagihan', 'Billing')), t(L('Semua tagihan Anda dalam satu tempat.', 'All your invoices in one place.'))) +
        tiles([{ k: L('Total Tagihan', 'Outstanding'), v: esc(rp(S0.outstanding.amt)), s: esc(S0.outstanding.count) + ' ' + t(L('tagihan', 'invoice')), icon: 'file', tone: 'info', go: 'CLP-008', q: { st: 'open' } },
          { k: L('Jatuh Tempo Bulan Ini', 'Due This Month'), v: esc(rp(S0.dueMonth.amt)), s: esc(S0.dueMonth.count) + ' ' + t(L('tagihan', 'invoice')), icon: 'hourglass', tone: 'appr' },
          { k: L('Terlambat Bayar', 'Overdue'), v: esc(rp(S0.overdue.amt)), s: esc(S0.overdue.count) + ' ' + t(L('tagihan', 'invoice')), icon: 'alert', tone: S0.overdue.count ? 'crit' : 'ok', go: 'CLP-008', q: { st: 'overdue' } },
          S0.paid ? { k: L('Sudah Dibayar', 'Paid'), v: esc(rp(S0.paid.amt)), s: esc(S0.paid.count) + ' ' + t(L('tagihan', 'invoice')), icon: 'checkc', tone: 'ok', go: 'CLP-008', q: { st: 'paid' } } : null], 'cp11-tiles-4 cp11-tiles-money') +
        '<div class="cp11-bar">' + H.tabs([['', L('Semua', 'All')], ['open', L('Belum Dibayar', 'Unpaid')], ['paid', L('Sudah Dibayar', 'Paid')], ['overdue', L('Terlambat', 'Overdue')]], stv, 'st', { def: '' }) + search(L('Cari tagihan…', 'Search invoice…'), q.q) + '</div>' +
        (list.length ? '<div class="cp11-invs">' + list.map(invCard).join('') + '</div>' : emptyBox(b.empty || L('Tidak ada tagihan untuk filter ini.', 'No invoices for this filter.'))) +
        (b.canStatement ? '<button type="button" class="cp11-cta" data-act="stmt">' + ic('download') + '<span>' + t(L('Unduh Rekap Tagihan', 'Download Statement of Account')) + '</span></button>' : '') +
        '<section class="cp11-help">' + ic('bulb') + '<div><b>' + t(L('Perlu bantuan?', 'Need help?')) + '</b><span>' + t(L('Jika ada pertanyaan mengenai tagihan atau pembayaran, hubungi tim finance kami.', 'If you have a question about an invoice or payment, contact our finance team.')) + '</span></div>' + A.btn('outline', L('Hubungi Finance', 'Contact Finance'), 'headset', { act: 'finance' }) + '</section>' +
        note(t(L('Tarif, pajak, nilai tagihan dan kontrak tidak dapat diubah dari portal.', 'Rates, tax, invoice amounts and contracts cannot be changed from the portal.')), 'lock', 'info');
    },
    act: acts(BILL_ACT)
  };

  /* ================= CLP-009 Invoice Detail (NP-04 §18, §19) — read only ================= */
  V['CLP-009'] = {
    title: function (rec) { return rec ? L('Tagihan ' + rec, 'Invoice ' + rec) : L('Detail Tagihan', 'Invoice Detail'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), s = sc(), iv = c.rec ? K.invoice(c0, c.rec) : null; if (!iv) return noAccess('CLP-008');
      var head = '<section class="card cp11-ivh"><span class="cp11-mb"><small>' + t(iv.monthLabel) + '</small><b>' + esc(invNo(iv.id)) + '</b></span><div><small>' + t(L('Tagihan', 'Invoice')) + '</small><h2 class="mono6">' + esc(iv.no) + '</h2><p>' + esc(iv.propName) + ' · ' + t(iv.periodLabel) + '</p></div>' + A.chip(iv.tone, iv.stLabel) + '</section>';
      var money = tiles([{ k: L('Total', 'Total'), v: esc(rp(iv.totalAmt)), icon: 'invoice', tone: 'info' }, iv.paidAmt != null ? { k: L('Dibayar', 'Paid'), v: esc(rp(iv.paidAmt)), icon: 'checkc', tone: 'ok' } : null,
        { k: L('Sisa Tagihan', 'Outstanding'), v: esc(rp(iv.outstanding)), icon: 'coins', tone: iv.outstanding ? (iv.st === 'overdue' ? 'crit' : 'appr') : 'ok' }, { k: L('Jatuh Tempo', 'Due Date'), v: esc(day(iv.due)), s: iv.daysLate ? t(L('Terlambat ' + iv.daysLate + ' hari', iv.daysLate + ' days late')) : '', icon: 'calendar', tone: iv.st === 'overdue' ? 'crit' : 'info' }], 'cp11-tiles-4 cp11-tiles-money');
      var info = card(L('Informasi Tagihan', 'Invoice Information'), kv([[L('No. Tagihan', 'Invoice No.'), mono(iv.no)], [L('Periode', 'Period'), t(iv.periodLabel)], [L('Terbit', 'Issued'), esc(day(iv.issued))], [L('Jatuh tempo', 'Due'), esc(day(iv.due))],
        [L('Kontrak', 'Contract'), iv.contract ? mono(iv.contract.no) + (iv.contract.v ? ' · v' + esc(iv.contract.v) : '') : '—'], [L('Termin', 'Terms'), iv.terms ? esc(iv.terms) + ' ' + t(L('hari', 'days')) : '—'], iv.po ? [L('PO', 'PO'), esc(iv.po)] : null,
        [L('Layanan', 'Service'), esc(iv.service)], [L('Kuantitas', 'Quantity'), esc(fmt.num(iv.quantity, 1) + ' ' + (iv.unit || ''))]]), { icon: 'file' });
      var lines = '<div class="tblw"><table class="tbl dense cp11-ivl"><thead><tr><th>' + t(L('Layanan', 'Service')) + '</th><th class="r">' + t(L('Qty', 'Qty')) + '</th><th class="r">' + t(L('Tarif', 'Rate')) + '</th><th class="r">' + t(L('Jumlah', 'Amount')) + '</th></tr></thead><tbody>' +
        iv.lines.map(function (l) { return '<tr><td>' + t(l.svcName) + (l.date ? '<small class="sub5">' + esc(day(l.date)) + '</small>' : '') + '</td><td class="r num">' + esc(fmt.num(l.qty, 1) + ' ' + l.unit) + '</td><td class="r num">' + esc(rp(l.rate)) + '</td><td class="r num">' + esc(rp(l.amt)) + '</td></tr>'; }).join('') + '</tbody><tfoot>' +
        [[L('Subtotal', 'Subtotal'), iv.subtotal], iv.surcharge ? [L('Biaya tambahan', 'Surcharge'), iv.surcharge] : null, [L('Diskon', 'Discount'), -iv.discount], [L('Pajak', 'Tax') , iv.tax, iv.taxPct], [L('Total', 'Total'), iv.totalAmt, null, true], iv.paidAmt != null ? [L('Dibayar', 'Paid'), -iv.paidAmt] : null, [L('Sisa', 'Outstanding'), iv.outstanding, null, true]].filter(Boolean).map(function (x) { return '<tr' + (x[3] ? ' class="cp11-tot"' : '') + '><th colspan="3">' + t(x[0]) + (x[2] ? ' (' + esc(x[2]) + '%)' : '') + '</th><td class="r num">' + esc(rp(x[1])) + '</td></tr>'; }).join('') + '</tfoot></table></div>';
      var linesC = card(L('Rincian Tagihan', 'Billing Detail'), lines, { icon: 'list' });
      var pays = iv.payments ? card(L('Pembayaran', 'Payments'), iv.payments.length ? '<ul class="cp11-list">' + iv.payments.map(function (p) { return '<li>' + ic('coins') + '<span><b>' + esc(rp(p.amt)) + '</b><small>' + esc(day(p.date)) + (p.ref ? ' · ' + esc(p.ref) : '') + '</small></span></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">' + t(L('Belum ada pembayaran.', 'No payments yet.')) + '</p>', { icon: 'coins' }) : '';
      var sp = iv.support, sup = '';
      function det(title, n, body) { return '<details class="cp11-det"><summary>' + t(title) + ' <b>' + esc(n) + '</b></summary>' + body + '</details>'; }
      sup += det(L('Pesanan', 'Orders'), sp.orders.length, sp.orders.length ? '<ul class="cp11-list">' + sp.orders.map(function (o) { return '<li>' + ic(o.kind === 'delivery' ? 'truck' : 'basket') + '<span><a class="lnk5" href="' + href('CLP-006', o.id) + '">' + mono(o.id) + '</a><small>' + esc(day(o.date)) + ' · ' + t(o.svcName) + (o.bags != null ? ' · ' + esc(o.bags + ' bag') : '') + (o.kg ? ' · ' + esc(kg(o.kg)) : '') + '</small></span></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">—</p>');
      sup += det(L('Pemakaian', 'Usage'), sp.usage.length, '<ul class="cp11-list">' + sp.usage.map(function (u) { return '<li>' + ic('scale') + '<span><b>' + t(u.svcName) + '</b><small>' + esc(fmt.num(u.qty, 1) + ' ' + u.unit) + ' × ' + esc(rp(u.rate)) + ' = ' + esc(rp(u.amt)) + '</small></span></li>'; }).join('') + '</ul>');
      sup += det(L('Bukti Terima (POD)', 'POD'), sp.pods.length, sp.pods.length ? '<ul class="cp11-list">' + sp.pods.map(function (p) { return '<li>' + ic('filecheck') + '<span><b class="mono6">' + esc(p.id) + '</b><small>' + dtm(p.at) + ' · ' + esc(p.recv) + '</small></span>' + A.btn('ghost', L('Lihat', 'View'), 'eye', { act: 'docView', val: p.id, cls: 'btn-sm' }) + '</li>'; }).join('') + '</ul>' : '<p class="cp11-mut">—</p>');
      sup += det(L('Pengiriman', 'Deliveries'), sp.deliveries.length, sp.deliveries.length ? '<ul class="cp11-list">' + sp.deliveries.map(function (d) { return '<li>' + ic('truck') + '<span><a class="lnk5" href="' + href('CLP-006', d.id) + '">' + mono(d.id) + '</a><small>' + esc(day(d.date)) + ' · ' + esc((d.pkgs || 0) + ' pkg · ' + (d.qty || 0) + ' pcs') + (d.kg ? ' · ' + esc(kg(d.kg)) : '') + '</small></span></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">—</p>');
      var actsH = '<div class="cp11-acts">' + A.btn('primary', L('Unduh Tagihan', 'Download Invoice'), 'download', { act: 'docGet', val: iv.id }) + (s.perms.payment ? A.btn('ghost', L('Unduh Rekap Tagihan', 'Download Statement'), 'file', { act: 'stmt' }) : '') + A.btn('ghost', L('Hubungi Finance', 'Contact Finance'), 'headset', { act: 'finance', val: iv.id }) + '</div>';
      return head + money + actsH + '<div class="cp11-two"><div class="cp11-col">' + linesC + card(L('Dokumen Pendukung', 'Supporting Documents'), sup, { icon: 'layers' }) + '</div><div class="cp11-col">' + info + pays +
        card(L('Tidak dapat diubah dari portal', 'Cannot be changed from the portal'), '<ul class="cp11-list cp11-no">' + iv.notAllowed.map(function (x) { return '<li>' + ic('lock') + '<span>' + t(x) + '</span></li>'; }).join('') + '</ul>', { icon: 'lock' }) + '</div></div>' +
        '<div class="cp11-row">' + back('CLP-008', L('Semua Tagihan', 'All Invoices')) + '</div>';
    },
    act: acts(BILL_ACT)
  };

  /* ================= CLP-010 Complaint List (NP-05 §20–§22) — client list and staff case queue ================= */
  var CAT_TONE = { missing: 'crit', wrongqty: 'appr', stain: 'appr', smell: 'info', damage: 'crit', latepickup: 'info', latedelivery: 'info', invoice: 'appr', quality: 'ok', other: 'mute' };
  function catIc(cat, icon) { return '<span class="cp11-cat cp11-c-' + (CAT_TONE[cat] || 'info') + '">' + ic(icon) + '</span>'; }
  function caseCard(x) {
    return '<a class="cp11-case" href="' + href('CLP-012', x.id) + '">' + catIc(x.cat, x.icon) + '<span class="cp11-job-b"><b class="mono6">' + esc(x.id) + '</b><span class="cp11-case-t">' + t(x.catLabel) + '</span><small>' + ic('pin') + esc(x.propName) + '</small><small>' + ic('calendar') + t(x.atLabel) + ' ' + esc(x.time) + '</small></span>' +
      '<span class="cp11-job-r">' + A.chip(x.tone, x.stLabel) + (x.overdue ? A.chip('crit', L('Lewat target', 'Past target'), 'clock') : '') + '</span>' + ic('chevr', 'cp11-go') + '</a>';
  }
  function staffCases(c) {
    var c0 = cx(), q = c.q, f = { st: q.st || 'open', q: q.q, cat: q.cat, mine: q.mine === '1' }, list = K.cases(c0, f), all = K.cases(c0, {});
    var n = function (fn) { return all.filter(fn).length; };
    return A.pageHead(L('Kasus Klien', 'Client Cases'), t(L('Komplain dan permintaan layanan dari portal klien. Setiap tindakan tercatat dan klien mendapat notifikasi.', 'Complaints and service requests from the client portal. Every action is logged and the client is notified.'))) +
      tiles([{ k: L('Laporan Baru', 'New'), v: esc(n(function (x) { return x.st === 'new'; })), icon: 'inbox', tone: 'info', go: 'CLP-010', q: { st: 'new' } },
        { k: L('Dalam Proses', 'In Progress'), v: esc(n(function (x) { return ['assigned', 'review'].indexOf(x.st) >= 0; })), icon: 'clock', tone: 'appr', go: 'CLP-010', q: { st: 'progress' } },
        { k: L('Menunggu Klien', 'Waiting Client'), v: esc(n(function (x) { return x.st === 'waiting'; })), icon: 'message', tone: 'warn', go: 'CLP-010', q: { st: 'waiting' } },
        { k: L('Tindakan Diperlukan', 'Action Required'), v: esc(n(function (x) { return x.st === 'action'; })), icon: 'alert', tone: 'crit', go: 'CLP-010', q: { st: 'action' } },
        { k: L('Lewat Target', 'Past Target'), v: esc(n(function (x) { return x.overdue; })), icon: 'hourglass', tone: n(function (x) { return x.overdue; }) ? 'crit' : 'ok' }], 'cp11-tiles-5') +
      '<div class="cp11-bar">' + H.tabs([['open', L('Terbuka', 'Open')], ['new', L('Baru', 'New')], ['waiting', L('Menunggu Klien', 'Waiting Client')], ['action', L('Tindakan', 'Action')], ['done', L('Selesai', 'Done')], ['all', L('Semua', 'All')]], q.st || 'open', 'st', { def: 'open' }) +
        search(L('Cari kasus, klien, deskripsi…', 'Search case, client, description…'), q.q) + selF('cat', L('Kategori', 'Category'), Object.keys(K.CATS).map(function (k) { return [k, K.CATS[k][0]]; }), q.cat) +
        '<a class="btn btn-sm ' + (f.mine ? 'btn-blue' : 'btn-ghost') + '" href="' + H.qhref({ mine: f.mine ? null : '1' }) + '">' + ic('user') + '<span>' + t(L('Kasus saya', 'My cases')) + '</span></a></div>' +
      card(L('Antrian Kasus', 'Case Queue'), A.list(f.st === 'all' ? K.cases(c0, { q: q.q, cat: q.cat, mine: f.mine }) : list, [
        { h: L('Kasus', 'Case'), v: function (x) { return mono(x.id) + '<small class="sub5">' + t(x.catLabel) + '</small>'; } }, { h: L('Klien', 'Client'), v: function (x) { return esc(K.clientName(x.cl)) + '<small class="sub5">' + esc(x.propName) + '</small>'; } },
        { h: L('Prioritas', 'Priority'), v: function (x) { return A.chip(K.PRI[x.pri][1], x.priLabel); } }, { h: L('Status', 'Status'), v: function (x) { return A.chip(x.tone, x.stLabel); } }, { h: L('Pemilik', 'Owner'), v: function (x) { return esc(x.owner || '—'); } },
        { h: L('Target', 'Target'), v: function (x) { return x.overdue ? A.chip('crit', L(dtm(x.target), dtm(x.target)), 'clock') : dtm(x.target); } }, { h: L('Update', 'Updated'), v: function (x) { return dtm(x.upd); } }
      ], function (x) { return { t: mono(x.id) + ' · ' + t(x.catLabel), r: '', s: esc(K.clientName(x.cl)) + ' · ' + esc(x.propName) + ' · ' + esc(x.owner || '—'), chip: A.chip(x.tone, x.stLabel) + (x.overdue ? ' ' + A.chip('crit', L('Lewat target', 'Past target')) : '') }; }, function (x) { return href('CLP-012', x.id); }, { dense: true, empty: K.MSG.emptyCase }), { icon: 'inbox' });
  }
  V['CLP-010'] = {
    title: function () { var s = sc(); return s.client ? L('Bantuan & Masalah', 'Help & Issues') : L('Kasus Klien', 'Client Cases'); },
    render: function (c) {
      var s = sc();
      if (!s.client) return staffCases(c);
      if (s.blocked) return blocked();
      var c0 = cx(), q = c.q, sm = K.caseSummary(c0), list = K.cases(c0, { st: q.st || '', q: q.q }), opt = K.caseOptions(c0) || {};
      return hero(t(L('Bantuan & Masalah', 'Help & Issues')), t(L('Laporkan masalah, cek status, atau berikan feedback dengan mudah.', 'Report a problem, check the status or give feedback with ease.'))) +
        tiles([{ k: L('Laporan Baru', 'New Reports'), v: esc(sm.new), icon: 'file', tone: 'info', go: 'CLP-010', q: { st: 'new' } }, { k: L('Dalam Proses', 'In Progress'), v: esc(sm.progress), icon: 'clock', tone: 'appr', go: 'CLP-010', q: { st: 'progress' } },
          { k: L('Selesai', 'Resolved'), v: esc(sm.done), icon: 'checkc', tone: 'ok', go: 'CLP-010', q: { st: 'done' } }, { k: L('Menunggu Anda', 'Waiting for You'), v: esc(sm.waiting), icon: 'alert', tone: sm.waiting ? 'crit' : 'mute', go: 'CLP-010', q: { st: 'waiting' } }], 'cp11-tiles-4') +
        (opt.canCreate ? '<a class="cp11-cta cp11-cta-big" href="' + href('CLP-011') + '">' + ic('plus') + '<span><b>' + t(L('Laporkan Masalah', 'Report a Problem')) + '</b><small>' + t(L('Sampaikan kendala atau permintaan layanan', 'Tell us about a problem or a service request')) + '</small></span>' + ic('chevr') + '</a>' : '') +
        '<div class="cp11-bar cp11-bar-h"><h2 class="cp11-h2">' + t(L('Laporan Anda', 'Your Reports')) + '</h2>' + selF('st', L('Status', 'Status'), [['new', K.CASE_ST.new[0]], ['progress', L('Dalam Proses', 'In Progress')], ['waiting', K.CASE_ST.waiting[0]], ['done', L('Selesai', 'Resolved')], ['open', L('Terbuka', 'Open')]], q.st) + '</div>' +
        (list.length ? '<div class="cp11-cases">' + list.map(caseCard).join('') + '</div>' : emptyBox(q.st ? L('Tidak ada laporan untuk status ini.', 'No reports with this status.') : K.MSG.emptyCase)) + contactCard();
    }
  };

  /* ================= CLP-011 Create Complaint (NP-05 §20, §21) — KIRIM LAPORAN ================= */
  V['CLP-011'] = {
    title: function () { return L('Laporkan Masalah', 'Report a Problem'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), s = sc(), o = K.caseOptions(c0); if (!o || !o.canCreate) return A.stateCard('noperm', K.MSG.noperm, A.btn('blue', L('Kembali', 'Back'), 'arrowl', { go: 'CLP-010' }));
      var q = c.q, ref = q.ref || '', cat = K.CATS[q.cat] ? q.cat : '', refObj = o.refs.filter(function (x) { return x.id === ref; })[0];
      var prop = refObj ? refObj.prop : s.sel !== 'all' ? s.sel : (o.props[0] || {}).id;
      var refs = o.refs.slice(); if (ref && !refObj) refs.unshift({ id: ref, label: L(ref, ref) });
      return hero(t(L('Laporkan Masalah', 'Report a Problem')), t(L('Ceritakan singkat apa yang terjadi. Tim JFRESH akan segera menindaklanjuti.', 'Tell us briefly what happened. The JFRESH team will follow up soon.')), { sel: false }) +
        '<section class="card cp11-pkc" id="cp11-case"><div class="cp11-form">' +
        '<div class="cp11-fl cp11-fl-w"><span class="cp11-fl-l">' + t(L('Kategori', 'Category')) + ' <i>*</i></span><div class="cp11-cats" role="radiogroup">' + o.cats.map(function (x) { return '<label class="cp11-cat-i"><input type="radio" name="cat" value="' + esc(x.k) + '"' + (x.k === cat ? ' checked' : '') + ' data-pri="' + esc(x.pri) + '"><span>' + catIc(x.k, x.i) + '<b>' + t(x.l) + '</b></span></label>'; }).join('') + '</div></div>' +
        '<div class="cp11-fl"><span class="cp11-fl-l">' + t(L('Property', 'Property')) + ' <i>*</i></span>' + sel('prop', o.props.map(function (p) { return [p.id, L(p.n, p.n)]; }), prop) + '</div>' +
        '<div class="cp11-fl"><span class="cp11-fl-l">' + t(L('Pesanan / Pengiriman / Tagihan', 'Order / Delivery / Invoice')) + ' <em>' + t(L('(opsional)', '(optional)')) + '</em></span>' + sel('ref', [['', L('Tidak terkait', 'Not linked')]].concat(refs.map(function (x) { return [x.id, x.label]; })), ref) + '</div>' +
        '<div class="cp11-fl cp11-fl-w"><span class="cp11-fl-l">' + t(L('Deskripsi', 'Description')) + ' <i>*</i></span><textarea name="desc" rows="4" maxlength="1000" placeholder="' + t(L('Contoh: 4 sarung bantal masih ada noda minyak.', 'Example: 4 pillowcases still have oil stains.')) + '"></textarea></div>' +
        '<div class="cp11-fl cp11-fl-w"><span class="cp11-fl-l">' + t(L('Foto', 'Photo')) + ' <em>' + t(L('(opsional)', '(optional)')) + '</em></span>' + G.photoIn('cp11case', L('Tambah Foto', 'Add Photo')) + '</div>' +
        '<div class="cp11-fl cp11-fl-w"><span class="cp11-fl-l">' + t(L('Prioritas', 'Priority')) + '</span><div id="cp11-pri">' + G.choice('pri', o.pri.map(function (x) { return [x.k, L(T(x.l) + ' · ' + x.h + ' jam', E0(x.l) + ' · ' + x.h + ' h'), null, x.k === 'critical' ? 'crit' : x.k === 'high' ? 'warn' : null]; }), cat ? K.CATS[cat][2] : 'normal') + '</div></div>' +
        '<div class="cp11-fl"><span class="cp11-fl-l">' + t(L('PIC', 'PIC')) + '</span><input name="pic" value="' + esc(o.pic || '') + '"></div></div>' +
        '<div class="cp11-fbar">' + A.btn('ghost', L('Batal', 'Cancel'), 'x', { go: 'CLP-010' }) + A.btn('primary', L('KIRIM LAPORAN', 'SEND REPORT'), 'check', { act: 'caseSend', cls: 'btn-xl' }) + '</div></section>';
    },
    act: {
      caseSend: function (el) {
        if (el.disabled) return;
        var box = document.getElementById('cp11-case'), v = vals(box), ph = G.photos('cp11case');
        var r = K.createCase(cx(), { prop: v.prop, cat: v.cat, desc: v.desc, ref: v.ref || null, pri: v.pri, pic: v.pic, photo: ph[0] || null });
        if (!r.ok) return fail(r);
        el.disabled = true; G.resetPh('cp11case');
        goToast('CLP-012', r.case.id, L('Laporan terkirim: ' + r.case.id, 'Report sent: ' + r.case.id));
      }
    }
  };
  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || el.name !== 'cat' || !el.closest || !el.closest('#cp11-case')) return;
    var p = el.getAttribute('data-pri'), r = document.querySelector('#cp11-pri input[value="' + p + '"]'); if (r) r.checked = true;
  });

  /* ================= CLP-012 Complaint Detail (NP-05 §22, §23) — client view and staff actions ================= */
  var CASE_BTN = { assigned: ['assign', L('Tugaskan', 'Assign'), 'user'], review: ['review', L('Mulai Review', 'Start Review'), 'eye'], waiting: ['ask', L('Tanya Klien', 'Ask Client'), 'message'], action: ['action', L('Tindakan Diperlukan', 'Action Required'), 'alert'], resolved: ['resolve', L('Selesaikan', 'Resolve'), 'checkc'], closed: ['close', L('Tutup Kasus', 'Close Case'), 'lock'] };
  function stars(n) { var h = ''; for (var i = 1; i <= 5; i++) h += ic('star', i <= n ? 'cp11-star on' : 'cp11-star'); return '<span class="cp11-stars" role="img" aria-label="' + n + '/5">' + h + '</span>'; }
  function caseActDlg(id, act, st) {
    var cfg = {
      assign: { title: L('Tugaskan kasus', 'Assign case'), body: fld(L('Pemilik kasus', 'Case owner'), sel('emp', (window.JFACCESS ? window.JFACCESS.EMPLOYEES : []).filter(function (e) { return ['EMP-050'].indexOf(e.id) < 0; }).map(function (e) { return [e.id, L(e.n + ' · ' + T(e.dept || ''), e.n + ' · ' + E0(e.dept || ''))]; }), (cx().employee || {}).id), { req: true, wide: true }) },
      review: { title: st === 'resolved' ? L('Buka kembali kasus', 'Reopen case') : L('Mulai review', 'Start review'), note: st === 'resolved', internal: true, label: st === 'resolved' ? L('Alasan', 'Reason') : L('Catatan (opsional)', 'Note (optional)') },
      ask: { title: L('Tanya klien', 'Ask the client'), note: true, label: L('Pertanyaan untuk klien', 'Question for the client') },
      action: { title: L('Tindakan diperlukan', 'Action required'), internal: true, label: L('Catatan (opsional)', 'Note (optional)') },
      resolve: { title: L('Selesaikan kasus', 'Resolve case'), note: true, label: L('Catatan resolusi (terlihat klien)', 'Resolution note (visible to the client)') },
      close: { title: L('Tutup kasus', 'Close case'), note: st !== 'resolved', label: st !== 'resolved' ? L('Alasan', 'Reason') : L('Catatan (opsional)', 'Note (optional)') },
      note: { title: L('Catatan internal', 'Internal note'), note: true, label: L('Catatan (tidak terlihat klien)', 'Note (not visible to the client)') }
    }[act];
    var realAct = act === 'review' && st === 'resolved' ? 'reopen' : act;
    dlg({ title: cfg.title, icon: 'edit', ok: L('Simpan', 'Save'), sub: mono(id),
      body: (cfg.body || '') + (act !== 'assign' ? fld(cfg.label, area('note', ''), { req: !!cfg.note, wide: true }) : '') + (cfg.internal ? '<label class="cp11-chk"><input type="checkbox" name="internal"> <span>' + t(L('Catatan internal (tidak terlihat klien)', 'Internal note (not visible to the client)')) + '</span></label>' : ''),
      onOk: function (v, el) {
        v = vals(el);
        var r = act === 'note' ? K.caseNote(cx(), id, v.note) : K.caseAct(cx(), id, realAct, { note: v.note, emp: v.emp, internal: !!v.internal });
        if (!r.ok) return errMsg(r); after(L('Kasus diperbarui.', 'Case updated.')); return true;
      } });
  }
  V['CLP-012'] = {
    title: function (rec) { return rec ? L('Laporan ' + rec, 'Report ' + rec) : L('Detail Laporan', 'Report Detail'); },
    render: function (c) {
      var c0 = cx(), s = sc();
      if (s.client && s.blocked) return blocked();
      var x = c.rec ? K.case(c0, c.rec) : null; if (!x) return noAccess('CLP-010');
      var staff = !s.client;
      var head = '<section class="card cp11-ch">' + catIc(x.cat, x.icon) + '<div><small class="mono6">' + esc(x.id) + '</small><h2>' + t(x.catLabel) + '</h2><p>' + ic('pin') + esc(x.propName) + (staff ? ' · ' + esc(K.clientName(x.cl)) : '') + '</p></div>' + A.chip(x.tone, x.stLabel) + '</section>';
      var wait = x.st === 'waiting' ? '<section class="card cp11-wait">' + ic('message') + '<div><b>' + t(staff ? L('Menunggu jawaban klien', 'Waiting for the client') : L('Tim JFRESH menunggu jawaban Anda', 'The JFRESH team is waiting for your answer')) + '</b>' + (x.question ? '<p>' + t(x.question) + '</p>' : '') +
        (x.canReply ? '<div id="cp11-reply">' + '<textarea name="msg" rows="3" placeholder="' + t(L('Tulis balasan Anda…', 'Write your reply…')) + '"></textarea>' + G.photoIn('cp11reply', L('Tambah Foto', 'Add Photo')) + A.btn('primary', L('Kirim Balasan', 'Send Reply'), 'check', { act: 'caseReply', val: x.id }) + '</div>' : '') + '</div></section>' : '';
      var info = card(L('Detail Laporan', 'Report Detail'), kv([[L('Nomor kasus', 'Case number'), mono(x.id)], [L('Dilaporkan', 'Reported'), dtm(x.at)], [L('Prioritas', 'Priority'), A.chip(K.PRI[x.pri][1], x.priLabel)], x.ref ? [L('Referensi', 'Reference'), mono(x.ref)] : null, x.pic ? [L('PIC', 'PIC'), esc(x.pic)] : null,
        [L('Pemilik', 'Owner'), x.owner ? (staff ? esc(x.owner) : t(L('Tim JFRESH · ', 'JFRESH team · ')) + esc(x.owner)) : t(L('Belum ditugaskan', 'Not assigned yet'))], [L('Update terakhir', 'Last update'), dtm(x.upd)],
        [L('Target resolusi', 'Resolution target'), dtm(x.target) + (x.overdue ? ' ' + A.chip('crit', L('Lewat target', 'Past target'), 'clock') : '')], x.photo ? [L('Foto', 'Photo'), ic('camera') + ' ' + t(L('Terlampir', 'Attached'))] : null]) +
        '<div class="cp11-desc"><small>' + t(L('Deskripsi', 'Description')) + '</small><p>' + t(x.desc) + '</p></div>', { icon: 'file' });
      var res = x.res ? card(L('Resolusi', 'Resolution'), '<p class="cp11-res">' + ic('checkc') + '<span>' + t(x.res) + '</span></p><small class="cp11-mut">' + dtm(x.resAt) + '</small>', { icon: 'checkc' }) : '';
      var fb = '';
      if (x.fb) fb = card(L('Feedback', 'Feedback'), '<p>' + stars(x.fb.r) + ' <b>' + esc(x.fb.r) + '/5</b></p>' + (x.fb.c ? '<p>' + esc(x.fb.c) + '</p>' : '') + '<small class="cp11-mut">' + dtm(x.fb.at) + '</small>', { icon: 'star' });
      else if (x.canFeedback) fb = '<section class="card cp11-fb" id="cp11-fb"><h2 class="cp11-h2">' + t(L('Bagaimana penanganan kami?', 'How did we do?')) + '</h2><div class="cp11-rate" role="radiogroup">' + [1, 2, 3, 4, 5].map(function (n) { return '<label><input type="radio" name="rating" value="' + n + '"><span>' + ic('star') + '<b>' + n + '</b></span></label>'; }).join('') + '</div>' +
        '<textarea name="comment" rows="2" placeholder="' + t(L('Komentar (opsional)', 'Comment (optional)')) + '"></textarea>' + A.btn('primary', L('Kirim Feedback', 'Send Feedback'), 'star', { act: 'caseFb', val: x.id }) + '</section>';
      var staffBar = '';
      if (staff && x.actions && sc().manage) {
        var btns = x.actions.map(function (to) { var b = CASE_BTN[to]; if (!b) return ''; var lab = to === 'review' && x.st === 'resolved' ? L('Buka Kembali', 'Reopen') : b[1]; return A.btn(to === 'resolved' ? 'primary' : 'ghost', lab, b[2], { act: 'caseAct', val: b[0], cls: 'btn-sm' }); });
        if (['new', 'assigned', 'review', 'action'].indexOf(x.st) >= 0 && x.actions.indexOf('assigned') < 0) btns.unshift(A.btn('ghost', L('Tugaskan', 'Assign'), 'user', { act: 'caseAct', val: 'assign', cls: 'btn-sm' }));
        btns.push(A.btn('ghost', L('Catatan Internal', 'Internal Note'), 'lock', { act: 'caseAct', val: 'note', cls: 'btn-sm' }));
        staffBar = '<section class="card cp11-sbar"><b>' + ic('briefcase') + t(L('Tindakan tim', 'Team actions')) + '</b><div class="cp11-acts">' + btns.join('') + '</div></section>';
      }
      return (staff ? A.pageHead(L('Kasus ' + x.id, 'Case ' + x.id), esc(K.clientName(x.cl)) + ' · ' + esc(x.propName)) : '') + head + staffBar + wait +
        '<div class="cp11-two"><div class="cp11-col">' + info + res + fb + '</div><div class="cp11-col">' + card(L('Timeline', 'Timeline'), timeline(x.timeline), { icon: 'history' }) + (staff ? '' : contactCard()) + '</div></div>' +
        '<div class="cp11-row">' + back('CLP-010', staff ? L('Antrian Kasus', 'Case Queue') : L('Semua Laporan', 'All Reports')) + '</div>';
    },
    act: {
      caseReply: function (el) { var box = document.getElementById('cp11-reply'), v = vals(box), id = el.getAttribute('data-val'); var r = K.replyCase(cx(), id, { msg: v.msg, photo: G.photos('cp11reply')[0] || null }); if (!r.ok) return fail(r); G.resetPh('cp11reply'); after(L('Balasan terkirim.', 'Reply sent.')); },
      caseFb: function (el) { var box = document.getElementById('cp11-fb'), v = vals(box); var r = K.caseFeedback(cx(), el.getAttribute('data-val'), { rating: +v.rating, comment: v.comment }); if (!r.ok) return fail(r); after(L('Terima kasih atas feedback Anda.', 'Thank you for your feedback.')); },
      caseAct: function (el) { var x = K.case(cx(), A.S.rec); if (!x) return; caseActDlg(x.id, el.getAttribute('data-val'), x.st); }
    }
  };

  /* ================= CLP-013 Client User List (NP-06 §24–§29) ================= */
  function usersTabs(cur) { return '<nav class="tabs scroll tabs5 seg5 cp11-utabs">' + [['CLP-013', null, L('Pengguna', 'Users'), 'users', 'u'], ['CLP-015', null, L('Property', 'Property'), 'building', 'p'], ['CLP-015', { tab: 'roles' }, L('Role & Akses', 'Roles & Access'), 'shield', 'r']].map(function (x) { var on = x[4] === cur; return '<a href="' + href(x[0], null, x[1]) + '" aria-selected="' + on + '"' + (on ? ' aria-current="true"' : '') + '>' + ic(x[3]) + '<span>' + t(x[2]) + '</span></a>'; }).join('') + '</nav>'; }
  function myRank() { var s = sc(); return (K.CROLES[s.role] || {}).rank || 0; }
  function accessForm(u) {
    var s = sc(), ps = K.props(cx()), role = u ? u.role : 'fo', scope = u ? u.scope : (s.scope === 'all' ? 'single' : 'single'), uprops = u ? u.props : [ps[0] && ps[0].id];
    var roles = K.CROLE_ORDER.filter(function (k) { return K.CROLES[k].rank <= myRank(); }).map(function (k) { return [k, K.CROLES[k].n]; });
    var scopes = Object.keys(K.SCOPES).filter(function (k) { return k !== 'all' || s.scope === 'all'; }).map(function (k) { return [k, K.SCOPES[k]]; });
    var perms = u ? u.perms : (function () { var o = {}; K.CP_KEYS.forEach(function (k) { o[k] = (K.CROLES[role].perms || []).indexOf(k) >= 0; }); return o; })();
    return fld(L('Role', 'Role'), sel('role', roles, role), { req: true }) + fld(L('Cakupan property', 'Property scope'), sel('scope', scopes, scope), { req: true }) +
      '<div class="f5 f5-w"><span>' + t(L('Property', 'Property')) + '</span><div class="cp11-chks">' + ps.map(function (p) { return '<label class="cp11-chk"><input type="checkbox" name="props" data-multi="1" value="' + esc(p.id) + '"' + (scope === 'all' || uprops.indexOf(p.id) >= 0 ? ' checked' : '') + '> <span>' + esc(p.n) + '</span></label>'; }).join('') + '</div><small>' + t(L('Untuk "Semua Property" pilihan ini diabaikan.', 'Ignored for "All Properties".')) + '</small></div>' +
      fld(L('Awal akses', 'Access start'), '<input type="date" name="start" value="' + esc(u ? u.start || '' : K.today()) + '">') + fld(L('Akhir akses', 'Access end'), '<input type="date" name="end" value="' + esc(u ? u.end || '' : '') + '">', { hint: t(L('Kosongkan bila tanpa batas.', 'Leave empty for no end.')) }) +
      (u ? '<div class="f5 f5-w"><span>' + t(L('Hak akses', 'Permissions')) + '</span><div class="cp11-chks">' + K.CP_KEYS.map(function (k) { return '<label class="cp11-chk"><input type="checkbox" name="perm" data-multi="1" value="' + k + '"' + (perms[k] ? ' checked' : '') + (s.perms[k] ? '' : ' disabled') + '> <span>' + t(K.CP_LABEL[k]) + '</span></label>'; }).join('') + '</div><small>' + t(L('Perbedaan dari default role disimpan sebagai pengecualian.', 'Differences from the role default are saved as overrides.')) + '</small></div>' : '');
  }
  function addUserDlg() {
    dlg({ title: L('Tambah Pengguna', 'Add User'), icon: 'plus', ok: L('Kirim Undangan', 'Send Invitation'), sub: t(L('Pengguna baru menerima undangan dan aktif setelah menerimanya. Akses tidak bisa melebihi akses Anda.', 'The new user gets an invitation and becomes active after accepting it. Access can never exceed your own.')),
      body: fld(L('Nama', 'Name'), inp('name', ''), { req: true }) + fld(L('Email', 'Email'), inp('email', '', { type: 'email' }), { req: true }) + fld(L('Telepon', 'Phone'), inp('phone', '', { type: 'tel' })) + fld(L('Posisi', 'Position'), inp('pos', '')) + accessForm(null),
      onOk: function (v, el) {
        v = vals(el); var r = K.addClientUser(cx(), { name: v.name, email: v.email, phone: v.phone, pos: v.pos, role: v.role, scope: v.scope, props: v.scope === 'all' ? [] : v.props || [], start: v.start, end: v.end || null });
        if (!r.ok) return errMsg(r); goToast('CLP-014', r.user.uid, L('Undangan dikirim ke ' + r.invite.to + '.', 'Invitation sent to ' + r.invite.to + '.')); return true;
      } });
  }
  function userCard(u) {
    return '<a class="cp11-user" href="' + href('CLP-014', u.uid) + '"><span class="cp11-av">' + esc(initials(u.name)) + '</span><span class="cp11-job-b"><b>' + esc(u.name) + '</b><small>' + posRole(u) + '</small><small>' + ic('building') + u.propNames.map(function (x) { return t(x); }).join(', ') + '</small></span>' +
      '<span class="cp11-job-r">' + A.chip(u.tone, u.stLabel) + (u.expired ? A.chip('warn', L('Akses berakhir', 'Access ended')) : '') + '</span>' + ic('chevr', 'cp11-go') + '</a>';
  }
  V['CLP-013'] = {
    title: function () { return L('Pengguna & Akses', 'Users & Access'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), q = c.q, d = K.clientUsers(c0, { q: q.q, st: q.st, prop: q.prop }), sm = d.summary;
      return hero(t(L('Pengguna & Akses', 'Users & Access')), t(L('Kelola anggota tim Anda dan atur akses ke property.', 'Manage your team members and their property access.')), { sel: false }) + usersTabs('u') +
        card(L('Ringkasan Pengguna', 'User Summary'), tiles([{ k: L('Total Pengguna', 'Total Users'), v: esc(sm.total), icon: 'users', tone: 'info', go: 'CLP-013' }, { k: L('Aktif', 'Active'), v: esc(sm.active), icon: 'usercheck', tone: 'ok', go: 'CLP-013', q: { st: 'active' } },
          { k: L('Nonaktif Sementara', 'Suspended'), v: esc(sm.suspended), icon: 'clock', tone: 'appr', go: 'CLP-013', q: { st: 'suspended' } }, { k: L('Tidak Aktif', 'Inactive'), v: esc(sm.inactive), icon: 'xc', tone: 'crit', go: 'CLP-013', q: { st: 'inactive' } }, sm.invited ? { k: L('Diundang', 'Invited'), v: esc(sm.invited), icon: 'inbox', tone: 'info', go: 'CLP-013', q: { st: 'invited' } } : null], 'cp11-tiles-5 cp11-tiles-sm'), { icon: 'users' }) +
        '<div class="cp11-bar">' + search(L('Cari nama, email, atau posisi…', 'Search name, email or position…'), q.q) + selF('prop', L('Property', 'Property'), K.props(c0).map(function (p) { return [p.id, L(p.n, p.n)]; }), q.prop) + selF('st', L('Status', 'Status'), Object.keys(K.CU_ST).map(function (k) { return [k, K.CU_ST[k][0]]; }), q.st) + '</div>' +
        '<button type="button" class="cp11-cta" data-act="addUser">' + ic('plus') + '<span>' + t(L('Tambah Pengguna', 'Add User')) + '</span>' + ic('chevr') + '</button>' +
        (d.empty ? note(t(d.empty), 'bulb', 'info') : '') +
        (d.list.length ? '<div class="cp11-users hide-d">' + d.list.map(userCard).join('') + '</div><div class="hide-m hide-t">' + card(L('Daftar Pengguna', 'User List'), A.list(d.list, [
          { h: L('Nama', 'Name'), v: function (u) { return '<b>' + esc(u.name) + '</b><small class="sub5">' + esc(u.email) + '</small>'; } }, { h: L('Posisi', 'Position'), v: function (u) { return esc(u.pos || '—'); } }, { h: L('Role', 'Role'), v: function (u) { return t(u.roleName); } },
          { h: L('Property', 'Property'), v: function (u) { return u.propNames.map(function (x) { return t(x); }).join(', '); } }, { h: L('Akses', 'Access'), v: function (u) { return esc(u.start || '—') + (u.end ? ' → ' + esc(u.end) : ''); } },
          { h: L('Login terakhir', 'Last login'), v: function (u) { return u.lastLogin ? dtm(u.lastLogin) : '—'; } }, { h: L('Status', 'Status'), v: function (u) { return A.chip(u.tone, u.stLabel); } }
        ], function (u) { return { t: esc(u.name), s: t(u.roleName) }; }, function (u) { return href('CLP-014', u.uid); }, { dense: true }), { icon: 'list', count: d.list.length }) + '</div>' : emptyBox(K.MSG.emptyUser)) +
        note(t(L('Setiap perubahan akses tercatat: siapa, apa yang berubah, sebelum, sesudah, alasan dan waktu.', 'Every access change is logged: who, what changed, before, after, reason and time.')), 'shield', 'info');
    },
    act: { addUser: function () { addUserDlg(); } }
  };

  /* ================= CLP-014 Client User Detail ================= */
  function diff(b, a) {
    if (!b && !a) return '';
    if (!b) return '<small class="cp11-mut">' + esc(Object.keys(a || {}).filter(function (k) { return a[k] != null && String(a[k]) !== ''; }).map(function (k) { return k + ': ' + (Array.isArray(a[k]) ? a[k].join(',') : a[k]); }).join(' · ')) + '</small>';
    var keys = Object.keys(Object.assign({}, b, a)).filter(function (k) { return JSON.stringify(b[k]) !== JSON.stringify(a[k]); });
    return keys.length ? '<ul class="cp11-diff">' + keys.map(function (k) { var f = function (v) { return v == null || v === '' ? '—' : Array.isArray(v) ? (v.join(', ') || '—') : String(v); }; return '<li><b>' + esc(k) + '</b> <s>' + esc(f(b[k])) + '</s> → <span>' + esc(f(a[k])) + '</span></li>'; }).join('') + '</ul>' : '';
  }
  function statusDlg(uid, kind) {
    var cfg = { suspend: [L('Nonaktifkan sementara', 'Suspend user'), K.suspend, L('Pengguna dinonaktifkan sementara.', 'User suspended.')], deactivate: [L('Nonaktifkan pengguna', 'Deactivate user'), K.deactivate, L('Pengguna dinonaktifkan.', 'User deactivated.')], reactivate: [L('Aktifkan kembali', 'Reactivate user'), K.reactivate, L('Pengguna aktif kembali.', 'User reactivated.')] }[kind];
    dlg({ title: cfg[0], icon: kind === 'reactivate' ? 'usercheck' : 'lock', ok: cfg[0], sub: t(L('Perubahan berlaku segera dan tercatat di riwayat akses.', 'The change applies at once and is logged in the access history.')),
      body: fld(L('Alasan', 'Reason'), area('reason', ''), { req: true, wide: true }),
      onOk: function (v, el) { v = vals(el); var r = cfg[1](cx(), uid, v.reason); if (!r.ok) return errMsg(r); after(cfg[2]); return true; } });
  }
  function editDlg(u) {
    dlg({ title: L('Ubah Akses', 'Edit Access'), icon: 'edit', ok: L('Simpan Perubahan', 'Save Changes'), sub: esc(u.name) + ' · ' + t(L('Alasan wajib diisi. Pengguna perlu login ulang bila role atau property berubah.', 'A reason is required. The user signs in again when the role or properties change.')),
      body: fld(L('Telepon', 'Phone'), inp('phone', u.phone)) + fld(L('Posisi', 'Position'), inp('pos', u.pos)) + accessForm(u) + fld(L('Alasan perubahan', 'Reason for the change'), area('reason', ''), { req: true, wide: true }),
      onOk: function (v, el) {
        v = vals(el); var base = K.CROLES[v.role] ? K.CROLES[v.role].perms : [], chosen = v.perm || [];
        var grant = chosen.filter(function (k) { return base.indexOf(k) < 0; }), deny = base.filter(function (k) { return chosen.indexOf(k) < 0; });
        var r = K.editAccess(cx(), u.uid, { role: v.role, scope: v.scope, props: v.scope === 'all' ? [] : v.props || [], start: v.start || null, end: v.end || null, grant: grant, deny: deny, phone: v.phone, pos: v.pos }, v.reason);
        if (!r.ok) return errMsg(r); after(L('Akses diperbarui.', 'Access updated.')); return true;
      } });
  }
  V['CLP-014'] = {
    title: function (rec) { var u = rec && K.userRec(rec); return u ? L(u.name, u.name) : L('Detail Pengguna', 'User Detail'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), u = c.rec ? K.clientUser(c0, c.rec) : null; if (!u) return noAccess('CLP-013');
      var head = '<section class="card cp11-uh"><span class="cp11-av cp11-av-l">' + esc(initials(u.name)) + '</span><div><h2>' + esc(u.name) + '</h2><p>' + posRole(u) + '</p></div>' + A.chip(u.tone, u.stLabel) + (u.expired ? A.chip('warn', L('Akses berakhir', 'Access ended'), 'clock') : '') + '</section>';
      var b = [];
      if (u.editable) {
        b.push(A.btn('primary', L('Ubah Akses', 'Edit Access'), 'edit', { act: 'uEdit' }));
        if (u.st === 'active') b.push(A.btn('ghost', L('Nonaktifkan Sementara', 'Suspend'), 'pause', { act: 'uSt', val: 'suspend' }));
        if (u.st === 'active' || u.st === 'suspended') b.push(A.btn('ghost', L('Nonaktifkan', 'Deactivate'), 'xc', { act: 'uSt', val: 'deactivate' }));
        if (u.st === 'suspended' || u.st === 'inactive') b.push(A.btn('ghost', L('Aktifkan Kembali', 'Reactivate'), 'usercheck', { act: 'uSt', val: 'reactivate' }));
        if (u.st === 'invited') b.push(A.btn('ghost', L('Demo: undangan diterima', 'Demo: invitation accepted'), 'checkc', { act: 'uAccept' }));
      }
      var acts0 = b.length ? '<div class="cp11-acts">' + b.join('') + '</div>' : note(t(u.uid === c0.uid ? L('Ini akun Anda. Akses Anda diatur oleh administrator perusahaan Anda.', 'This is your account. Your access is managed by your company administrator.') : L('Akses pengguna ini di atas kewenangan Anda.', 'This user\'s access is above your authority.')), 'lock', 'info');
      var det = card(L('Data Pengguna', 'User Data'), kv([[L('Nama', 'Name'), esc(u.name)], [L('Email', 'Email'), esc(u.email)], [L('Telepon', 'Phone'), esc(u.phone || '—')], [L('Posisi', 'Position'), esc(u.pos || '—')], [L('Role', 'Role'), t(u.roleName)],
        [L('Cakupan property', 'Property scope'), t(u.scopeLabel) + ' · ' + u.propNames.map(function (x) { return t(x); }).join(', ')], [L('Awal akses', 'Access start'), esc(u.start ? day(u.start) : '—')], [L('Akhir akses', 'Access end'), esc(u.end ? day(u.end) : t(L('Tanpa batas', 'No end')))],
        [L('Status', 'Status'), A.chip(u.tone, u.stLabel)], [L('Login terakhir', 'Last login'), u.lastLogin ? dtm(u.lastLogin) : '—']]), { icon: 'user' });
      var perms = card(L('Hak Akses', 'Permissions'), '<ul class="cp11-perms">' + K.CP_KEYS.map(function (k) { var over = u.grant.indexOf(k) >= 0 ? ' · ' + T(L('ditambahkan', 'granted')) : u.deny.indexOf(k) >= 0 ? ' · ' + T(L('dicabut', 'removed')) : ''; return '<li class="' + (u.perms[k] ? 'on' : 'off') + '">' + ic(u.perms[k] ? 'checkc' : 'minus') + '<span>' + t(K.CP_LABEL[k]) + (over ? '<small>' + esc(over) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>', { icon: 'shield' });
      var hist = card(L('Riwayat Akses', 'Access History'), u.history.length ? '<ol class="cp11-tl">' + u.history.map(function (h) { return '<li><span class="cp11-tl-d"></span><div><b>' + t(h.label) + '</b><small>' + dtm(h.at) + ' · ' + esc(h.actor) + '</small>' + (h.reason ? '<p>' + t(L('Alasan: ', 'Reason: ')) + tx(h.reason) + '</p>' : '') + diff(h.before, h.after) + '</div></li>'; }).join('') + '</ol>' : '<p class="cp11-mut">' + t(L('Belum ada perubahan akses.', 'No access changes yet.')) + '</p>', { icon: 'history' });
      var logins = card(L('Login Terakhir', 'Recent Sign-ins'), u.logins.length ? '<ul class="cp11-list">' + u.logins.map(function (l) { return '<li>' + ic(l.ok ? 'checkc' : 'alert') + '<span><b>' + dtm(l.at) + '</b><small>' + esc(l.device || '') + ' · ' + t(l.ok ? L('Berhasil', 'Success') : L('Gagal', 'Failed')) + '</small></span></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">' + t(L('Belum pernah login.', 'Never signed in.')) + '</p>', { icon: 'key' });
      return head + acts0 + '<div class="cp11-two"><div class="cp11-col">' + det + perms + '</div><div class="cp11-col">' + hist + logins + '</div></div><div class="cp11-row">' + back('CLP-013', L('Semua Pengguna', 'All Users')) + '</div>';
    },
    act: {
      uEdit: function () { var u = K.clientUser(cx(), A.S.rec); if (u) editDlg(u); },
      uSt: function (el) { statusDlg(A.S.rec, el.getAttribute('data-val')); },
      uAccept: function () { var r = K.acceptInvite(A.S.rec); if (!r.ok) return fail(r); after(L('Undangan diterima. Pengguna aktif.', 'Invitation accepted. The user is active.')); }
    }
  };

  /* ================= CLP-015 Property Access ================= */
  V['CLP-015'] = {
    title: function () { return L('Akses Property', 'Property Access'); },
    render: function (c) {
      var g = guard(); if (g) return g;
      var c0 = cx(), pa = K.propertyAccess(c0); if (!pa) return noAccess('CLP-013');
      var roles = c.q.tab === 'roles';
      var body;
      if (roles) {
        body = card(L('Role & Hak Akses Default', 'Roles & Default Permissions'), '<div class="tblw hide-m"><table class="tbl dense cp11-mx"><thead><tr><th>' + t(L('Role', 'Role')) + '</th>' + K.CP_KEYS.map(function (k) { return '<th class="c">' + t(K.CP_LABEL[k]) + '</th>'; }).join('') + '<th class="c">' + t(L('Kontrak', 'Contract')) + '</th></tr></thead><tbody>' +
          pa.roles.map(function (r) { return '<tr><th>' + t(r.n) + '</th>' + K.CP_KEYS.map(function (k) { return '<td class="c">' + (r.perms[k] ? ic('checkc', 'cp11-y') : ic('minus', 'cp11-n')) + '</td>'; }).join('') + '<td class="c">' + (r.contract ? ic('checkc', 'cp11-y') : ic('minus', 'cp11-n')) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          '<div class="cp11-roles hide-d hide-t">' + pa.roles.map(function (r) { return '<div class="cp11-role"><b>' + t(r.n) + '</b><span>' + K.CP_KEYS.filter(function (k) { return r.perms[k]; }).map(function (k) { return A.chip('info', K.CP_LABEL[k]); }).join(' ') + '</span></div>'; }).join('') + '</div>' +
          note(t(L('Hak akses per pengguna bisa ditambah atau dicabut di Detail Pengguna, tidak pernah melebihi akses Anda sendiri.', 'Per-user permissions can be added or removed in User Detail, never above your own access.')), 'bulb', 'info'), { icon: 'shield' });
      } else {
        body = '<div class="cp11-props">' + pa.props.map(function (p) {
          return '<section class="card cp11-prop' + (p.inScope ? '' : ' is-out') + '"><div class="cp11-prop-h">' + ic('building') + '<div><b>' + esc(p.n) + '</b><small>' + esc(p.city || '') + '</small></div>' + A.chip(p.active ? 'ok' : 'mute', L(p.active + ' user aktif', p.active + ' active users')) + '</div>' +
            (p.users.length ? '<ul class="cp11-pu">' + p.users.map(function (u) { return '<li><a href="' + href('CLP-014', u.uid) + '"><span class="cp11-av cp11-av-s">' + esc(initials(u.name)) + '</span><span><b>' + esc(u.name) + '</b><small>' + t(u.roleName) + ' · ' + t(K.SCOPES[u.scope]) + '</small></span>' + A.chip(K.CU_ST[u.st][1], K.CU_ST[u.st][0]) + '</a></li>'; }).join('') + '</ul>' : '<p class="cp11-mut">' + t(K.MSG.emptyUser) + '</p>') +
            (p.inScope ? '' : '<p class="cp11-mut">' + ic('lock') + t(L('Di luar cakupan akses Anda.', 'Outside your access scope.')) + '</p>') + '</section>';
        }).join('') + '</div>';
      }
      return hero(t(L('Akses Property', 'Property Access')), t(L('Siapa yang bisa mengakses property mana.', 'Who can reach which property.')), { sel: false }) + usersTabs(roles ? 'r' : 'p') + body +
        '<div class="cp11-row">' + A.btn('primary', L('Tambah Pengguna', 'Add User'), 'plus', { act: 'addUser' }) + '</div>';
    },
    act: { addUser: function () { addUserDlg(); } }
  };

  /* ---------- Old routes render the Phase 11 screens (HOM-CLT-001 stays the client landing) ---------- */
  Object.keys(K.ALIAS).forEach(function (old) { V[old] = V[K.ALIAS[old]]; });
})();
