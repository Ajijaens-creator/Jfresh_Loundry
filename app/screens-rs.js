/* JFRESH OS — Receiving & Sorting, simplified operational UI (NP-JFRESH-PROD-RECEIVING-001 v1.0,
   NV-JFRESH-PROD-RECEIVING-001 v1.3, NB-JFRESH-PROD-RECEIVING-WEIGHT-001 v1.0).
   Production Portal → Receiving & Sorting (menu "prcv", route HOM-T1-001) becomes one page:
   LEVEL 01 Work Queue (five tabs, search, work cards) and LEVEL 02/03 Focus Mode (receiving → weighing → sorting →
   batch → Handover 1) on the same page, split-view on a landscape tablet.
   UI only: every mutation goes through the existing production engine (assets/js/jfos-prod.js), which checks
   permission and stage and writes the audit. The five tabs are a presentation grouping of the existing receiving
   status (st/stage) and batch stage; no status is added. The old detail screens (PROD-RCV-002, PROD-WGT-001,
   PROD-SORT-002, PROD-BATCH-001, PROD-HO-001 …) stay reachable by their links. */
(function () {
  var A = window.JFAPP, E = window.JFPROD, H = A && A.P5, G = A && A.P7, P = A && A.P8;
  if (!A || !E || !H || !G || !P) return;
  var V = A.V, T = A.T, L = A.L, t = A.t, esc = A.esc, ic = A.ic, can = A.can, href = A.href;
  var card = H.card, kv = H.kv, note = H.note, dlg = H.dlg, fld = H.fld, inp = H.inp, sel = H.sel, area = H.area, num = H.num;
  var vals = G.vals, choice = G.choice, stepper = G.stepper, photoIn = G.photoIn, photos = G.photos, resetPh = G.resetPh, img = G.img;
  var SCR = 'HOM-T1-001';
  function cx() { return A.ctx(); }
  function kg(v) { return P.kg(v); }
  function hm(s) { return P.hm(s); }
  function dec(v, d) { return A.fmt.num(v, d == null ? 1 : d); }
  function signKg(d) { var r = Math.round(d * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + dec(Math.abs(r), Math.abs(r) % 1 ? 1 : 0) + ' kg'; }
  function today(s) { return !!s && String(s).slice(0, 10) === E.TODAY; }

  /* ================= Grouping (NP §05.7 status mapping) =================
     Menunggu   : receiving st = waiting (stage rcv); manifests still on the way are shown as information.
     Penerimaan : stage rcv with st receiving / verified / difference, and stage wgt (weighing).
     Sorting    : stage sort (sorting, re-weigh) and stage batch (sorted lots waiting for a batch).
     Siap Cuci  : batch stage ready (Handover 1 not sent yet).
     Selesai    : today: receiving fully in batches (stage done) and batches sent to Washing & Drying. */
  var TABS = [['wait', L('Menunggu', 'Waiting'), 'hourglass'], ['rcv', L('Penerimaan', 'Receiving'), 'inbox'], ['sort', L('Sorting', 'Sorting'), 'layers'], ['ready', L('Siap Cuci', 'Ready for Washing'), 'washer'], ['done', L('Selesai', 'Completed'), 'checkc']];
  function groupOf(r) {
    if (r.stage === 'rcv') return r.st === 'waiting' ? 'wait' : 'rcv';
    if (r.stage === 'wgt') return 'rcv';
    if (r.stage === 'sort' || r.stage === 'batch') return 'sort';
    return 'done';
  }
  function sentToday() {
    var seen = {};
    return E.state().ho.filter(function (h) { return h.kind === 't1t2' && today(h.at) && !seen[h.batch] && (seen[h.batch] = 1); }).map(function (h) { return E.batch(h.batch); }).filter(Boolean);
  }
  function data() {
    var all = E.rcvList(cx()), g = { wait: [], rcv: [], sort: [], ready: [], done: [] };
    all.forEach(function (r) { var k = groupOf(r); if (k !== 'done' || today(r.rcvAt)) g[k].push({ k: 'r', r: r }); });
    if (can('prod.t1') || can('prod.cmd')) {
      E.batches(['ready']).forEach(function (b) { g.ready.push({ k: 'b', b: b }); });
      sentToday().forEach(function (b) { g.done.push({ k: 'b', b: b }); });
    }
    return g;
  }
  function textOf(x) {
    var parts = [];
    if (x.k === 'r') { var r = x.r; parts = [E.clientName(r.cl), E.propName(r.prop), r.id, r.mf, r.ord]; E.state().lots.filter(function (l) { return l.rcv === r.id; }).forEach(function (l) { parts.push(l.batch); }); }
    else { var b = x.b; parts = [b.id, E.clientName(b.cl), E.propName(b.prop)].concat(b.ords || [], b.rcvs || []); (b.lots || []).forEach(function (id) { var l = E.lot(id); if (l) parts.push(E.clientName(l.cl), l.ord); }); }
    return parts.filter(Boolean).join(' ').toLowerCase();
  }

  /* ================= Focus state ================= */
  // Which stage of the one dynamic Focus Mode page a record is in (NP §19.1). Always read from the engine record.
  function stageOf(rec) {
    if (!rec) return null;
    var b = /^B-/.test(rec) ? E.batch(rec) : null;
    if (b) return b.stage === 'ready' ? 'handover' : 'done';
    var r = E.rcv(rec); if (!r) return null;
    if (r.stage === 'rcv') {
      if (r.st === 'difference' && r.dis && r.dis.review === 'pending') return 'review';
      if (r.st === 'verified' || (r.st === 'difference' && r.dis && r.dis.review !== 'rejected')) return 'accept';
      return 'receive';
    }
    if (r.stage === 'wgt') return 'weigh';
    if (r.stage === 'sort') return r.wdis && r.wdis.review === 'pending' ? 'wreview' : 'sort';
    if (r.stage === 'batch') return 'batch';
    return 'done';
  }
  var STEP_OF = { receive: 0, review: 0, accept: 0, weigh: 1, wreview: 1, sort: 2, batch: 3, handover: 4, done: 5 };
  var STEPS = [L('Penerimaan', 'Receiving'), L('Penimbangan', 'Weighing'), L('Sorting', 'Sorting'), L('Batch', 'Batch'), L('Handover 1', 'Handover 1'), L('Selesai', 'Done')];
  var reOpen = {}, bMode = {}, dirty = false, busy = false, lastKey = null;

  /* ================= LEVEL 01 · Work Queue ================= */
  function attLine() {
    var c = cx(), X = window.JFATT, st = X && X.status ? X.status(c) : null, name = esc(String(c && c.name || '').split(' ')[0]);
    var chip = !st ? '' : st.state === 'working' ? A.chip('ok', L('Sudah Clock In · ' + hm(st.open.inAt), 'Clocked In · ' + hm(st.open.inAt)), 'checkc') : A.chip('warn', L('Belum Clock In', 'Not Clocked In'), 'clock');
    return '<div class="rs-att">' + ic('user') + '<b>' + name + '</b>' + chip + '</div>';
  }
  function qHref(tab, rec, q) { var o = { tab: tab }; if (q) o.q = q; return href(SCR, rec, o); }
  function tabsBar(g, tab, q) {
    return '<nav class="tabs scroll tabs5 rs-tabs" aria-label="' + t(L('Status pekerjaan', 'Work status')) + '">' + TABS.map(function (x) {
      var on = x[0] === tab;
      return '<a data-rs-nav href="' + qHref(x[0], null, q) + '" aria-selected="' + on + '"' + (on ? ' aria-current="true"' : '') + '>' + ic(x[2]) + '<span>' + t(x[1]) + '</span><b class="num">' + g[x[0]].length + '</b></a>';
    }).join('') + '</nav>';
  }
  var ACTION = { wait: L('Terima Cucian', 'Receive Laundry'), rcv: L('Lanjutkan Penerimaan', 'Continue Receiving'), sort: L('Lanjutkan Sorting', 'Continue Sorting'), ready: L('Serahkan ke Washing', 'Hand Over to Washing'), done: L('Lihat Detail', 'View Detail') };
  function rcvCard(r, tab, cur, q) {
    var st = stageOf(r.id), stx = {
      receive: r.st === 'waiting' ? L('Menunggu Penerimaan', 'Waiting for Receiving') : r.st === 'receiving' && r.dis && r.dis.review === 'rejected' ? L('Hitung ulang', 'Recount') : L('Sedang diterima', 'Receiving'),
      review: L('Menunggu Review', 'Awaiting Review'), accept: L('Siap dikonfirmasi', 'Ready to confirm'), weigh: L('Menunggu timbang', 'Waiting for weighing'),
      wreview: L('Review berat', 'Weight review'), sort: L('Menunggu sorting', 'Waiting for sorting'), batch: L('Siap dibatch', 'Ready for a batch'), done: L('Masuk batch', 'In a batch') }[st];
    var tone = st === 'review' || st === 'wreview' ? 'appr' : st === 'done' ? 'ok' : st === 'receive' && r.st === 'waiting' ? 'mute' : 'info';
    var w = r.weigh ? kg(r.weigh.net) : null, bags = (r.act ? r.act.bags : r.bags) + ' bag';
    var lbl = st === 'batch' ? L('Buat Batch', 'Create Batch') : ACTION[tab];
    return '<a data-rs-nav class="q8 rs-c' + (cur ? ' is-cur' : '') + (st === 'review' || st === 'wreview' ? ' q8-risk' : '') + '" href="' + qHref(tab, r.id, q) + '"' + (cur ? ' aria-current="true"' : '') + '>' +
      '<span class="q8-b">' + P.custHead({ cl: r.cl, prop: r.prop, rec: r.mf || r.id, recLabel: r.mf ? L('Manifest', 'Manifest') : L('Receiving', 'Receiving'), nota: r, chips: P.priC(r.pri) }) +
      '<span class="q8-m"><span>' + ic('package') + '<b class="num">' + bags + '</b></span>' + (w ? '<span>' + ic('scale') + '<b class="num">' + w + '</b></span>' : '<span>' + ic('scale') + '<b class="num">± ' + kg(r.estKg) + '</b></span>') +
      '<span>' + P.srcC(r.src) + '</span><span>' + ic('clock') + '<b class="num">' + hm(r.rcvAt || r.arrAt) + '</b></span></span>' +
      '<span class="rs-c-f">' + A.chip(tone, stx) + '<span class="rs-c-a">' + t(lbl) + ic('chevr') + '</span></span></span></a>';
  }
  function batchCard(b, tab, cur, q) {
    return '<a data-rs-nav class="q8 rs-c' + (cur ? ' is-cur' : '') + '" href="' + qHref(tab, b.id, q) + '"' + (cur ? ' aria-current="true"' : '') + '>' +
      '<span class="q8-b">' + P.custHead({ cl: b.cl, prop: b.prop, batch: b.id, nota: b, chips: P.priC(b.pri) }) +
      '<span class="q8-m"><span>' + ic('scale') + '<b class="num">' + kg(b.kg) + '</b></span><span>' + P.catC(b.cat) + '</span><span>' + ic('washer') + '<b>' + esc(b.mach || '—') + '</b></span></span>' +
      '<span class="rs-c-f">' + (b.stage === 'ready' ? A.chip('info', L('Siap Handover 1', 'Ready for Handover 1')) : P.stgC(b)) + '<span class="rs-c-a">' + t(ACTION[tab]) + ic('chevr') + '</span></span></span></a>';
  }
  function incomingCards() {
    var inc = E.incoming(); if (!inc.length) return '';
    return '<div class="rs-inc"><h3>' + ic('truck') + t(L('Masih di Pickup', 'Still with Pickup')) + ' <span class="cnt num">' + inc.length + '</span></h3>' + inc.map(function (m) {
      return '<div class="q8 rs-c rs-c-x"><span class="q8-b">' + P.custHead({ cl: m.cl, prop: m.prop, rec: m.mf, recLabel: L('Manifest', 'Manifest'), nota: { ord: m.ord } }) +
        '<span class="q8-m"><span>' + ic('package') + '<b class="num">' + m.bags + ' bag</b></span>' + (m.drv ? '<span>' + ic('user') + '<b>' + P.first(m.drv) + '</b></span>' : '') + '</span>' +
        '<span class="rs-c-f">' + A.chip(m.st === 'arrived' ? 'ok' : 'mute', m.st === 'arrived' ? L('Tiba, menunggu serah terima Pickup', 'Arrived, waiting for the Pickup handover') : L('Dalam perjalanan', 'In transit')) + '</span></span></div>';
    }).join('') + '</div>';
  }
  // NV-RS-08 Batch Management: unallocated (open lots), allocated (in batches not yet handed over), ready batches.
  function batchMgmt() {
    var open = E.lotsOpen(), ready = E.batches(['ready']);
    var un = Math.round(open.reduce(function (s, l) { return s + (l.kg || 0); }, 0) * 10) / 10, al = Math.round(ready.reduce(function (s, b) { return s + (b.kg || 0); }, 0) * 10) / 10;
    var list = open.length ? '<details class="rs-un"><summary>' + ic('list') + t(L('Cucian belum dialokasikan', 'Unallocated laundry')) + ' (' + open.length + ')</summary><ul>' + open.map(function (l) {
      return '<li><b>' + P.cname(l.cl) + '</b><span class="mono6">' + esc(l.ord || '—') + '</span>' + P.catC(l.cat) + '<span class="num">' + kg(l.kg) + '</span><small>' + t(L('Dialokasikan ', 'Allocated ')) + '0 kg · ' + t(L('Sisa ', 'Left ')) + kg(l.kg) + '</small></li>';
    }).join('') + '</ul></details>' : '';
    return '<section class="card rs-bm"><div class="rs-bm-g"><div><span>' + t(L('Belum Dialokasikan', 'Unallocated')) + '</span><b class="num">' + kg(un) + '</b></div><div><span>' + t(L('Sudah Dialokasikan', 'Allocated')) + '</span><b class="num">' + kg(al) + '</b></div><div><span>' + t(L('Batch Siap Cuci', 'Batches Ready to Wash')) + '</span><b class="num">' + ready.length + '</b></div></div>' + list + '</section>';
  }
  function queue(c, g, tab, q) {
    var list = g[tab];
    if (q) { var s = q.toLowerCase(); list = list.filter(function (x) { return textOf(x).indexOf(s) >= 0; }); }
    var rows = list.map(function (x) { return x.k === 'r' ? rcvCard(x.r, tab, x.r.id === c.rec, q) : batchCard(x.b, tab, x.b.id === c.rec, q); });
    var empty = q ? L('Tidak ada hasil untuk pencarian ini.', 'No results for this search.') : L('Tidak Ada Pekerjaan', 'No Tasks Available');
    return (tab === 'sort' ? batchMgmt() : '') + (rows.length ? '<div class="q8l rs-l">' + rows.join('') + '</div>' : A.empty(empty)) + (tab === 'wait' && !q ? incomingCards() : '') +
      (tab === 'done' ? '<p class="rs-his">' + ic('history') + H.lnk('PROD-HIS-001', null, t(L('Histori lengkap Receiving & Sorting', 'Full Receiving & Sorting history'))) + '</p>' : '');
  }

  /* ================= LEVEL 02 · Focus Mode ================= */
  function progress(st) {
    var cur = STEP_OF[st];
    return '<ol class="sp8 rs-sp">' + STEPS.map(function (x, i) { var c = i < cur ? 'done' : i === cur ? 'now' : ''; return '<li class="' + c + '"><span>' + (i < cur ? ic('check') : i + 1) + '</span><b>' + t(x) + '</b></li>'; }).join('') + '</ol>';
  }
  function fHead(o, st, tab, q) {
    return '<div class="rs-fh"><a data-rs-nav class="rs-back" href="' + qHref(tab, null, q) + '">' + ic('arrowl') + '<span>' + t(L('Kembali ke Antrean', 'Back to Queue')) + '</span></a>' +
      '<div class="rs-fh-t"><h2>' + o.title + '</h2>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '<div class="wc8-ids">' + o.ids + '</div></div>' + progress(st) + '</div>';
  }
  function bar(main, side) { return '<div class="rs-ab">' + (side || '') + main + '</div>'; }
  function xl(kind, label, icon, o) { o = o || {}; o.cls = 'btn-xl' + (o.cls ? ' ' + o.cls : ''); return A.btn(kind, label, icon, o); }

  // NV-RS-02 · automatic manifest data, never typed again.
  function pickupPhotos(r) {
    var X = window.JFLOG; if (!r.ord || !X || !X.evidence) return [];
    var ev = X.evidence(cx(), r.ord) || []; return ev.filter(function (e) { return e.kind === 'photo' && e.img; }).slice(-3);
  }
  function manifest(r) {
    var ph = pickupPhotos(r);
    var facts = r.src === 'manifest' ? [[L('Nomor manifest', 'Manifest number'), '<span class="mono6">' + esc(r.mf || '—') + '</span>'], [L('Nomor pickup / order', 'Pickup / order number'), '<span class="mono6">' + esc(r.ord || '—') + '</span>'],
      [L('Bag di manifest', 'Bags on the manifest'), '<b class="num">' + r.bags + '</b>'], [L('Diserahkan oleh', 'Handed over by'), r.drv ? P.emp(r.drv) : '—'], [L('Waktu penyerahan', 'Handover time'), '<span class="num">' + hm(r.arrAt) + '</span>']]
      : [[L('Sumber', 'Source'), P.srcC(r.src)], [L('Diantar oleh', 'Brought by'), r.dropBy ? t(r.dropBy) : '—'], [L('Bag tercatat', 'Recorded bags'), '<b class="num">' + r.bags + '</b>'], [L('Waktu', 'Time'), '<span class="num">' + hm(r.arrAt) + '</span>'], [L('Nota', 'Nota'), '<span class="mono6">' + esc(r.ord || '—') + '</span>']];
    return card(r.src === 'manifest' ? L('Data Pickup (otomatis)', 'Pickup data (automatic)') : L('Data penerimaan (otomatis)', 'Receiving data (automatic)'), kv(facts) +
      (T(r.special) ? note(t(r.special), 'info', 'warn') : '') + (ph.length ? '<div class="ev8 rs-ph">' + ph.map(function (e) { return img(e.img, T(L('Foto Pickup', 'Pickup photo'))); }).join('') + '</div>' : ''), { icon: r.src === 'manifest' ? 'truck' : 'user' });
  }
  function reviewNeeded(r, bags, reasons) { var c = E.cfg(), gap = bags - r.bags; return Math.abs(gap) >= c.bagReview || (c.missingReview && gap < 0) || reasons.indexOf('damaged') >= 0; }
  function receiveStage(r) {
    var a = r.act || { bags: r.bags, cont: r.cont || 0, cond: 'good' }, rec = r.dis && r.dis.review === 'rejected';
    resetPh('rs-rcv');
    var who = P.propNeeded(r.cl, r.prop) ? P.cname(r.cl) + ' · ' + P.pname(r.prop) : P.cname(r.cl);
    var condOpts = Object.keys(E.COND).filter(function (k) { return k !== 'good'; }).map(function (k) { return [k, E.COND[k][0], null, E.COND[k][1] === 'crit' ? 'crit' : 'warn']; });
    var body = (rec ? note(t(L('Supervisor meminta hitung ulang. Hitung bag sekali lagi lalu konfirmasi.', 'The supervisor asked for a recount. Count the bags again, then confirm.')) + (r.dis.revNote ? ' · ' + esc(r.dis.revNote) : ''), 'refresh', 'warn') : '') + manifest(r) +
      card(L('Pemeriksaan fisik', 'Physical check'),
        '<label class="tg8 rs-match"><input type="checkbox" name="match"><span>' + ic('check') + '<b>' + t(L('Pelanggan dan label bag sesuai', 'Customer and bag labels match')) + '</b><small>' + who + '</small></span></label>' +
        '<div class="rs-bag">' + fld(L('Jumlah Bag Diterima', 'Received Bag Count'), stepper('bags', a.bags, L('bag', 'bags'), { big: true, max: 99, label: L('Jumlah bag diterima', 'Received bag count') }), { hint: t(r.src === 'manifest' ? L('Manifest Pickup: ', 'Pickup manifest: ') : L('Tercatat: ', 'Recorded: ')) + r.bags + ' bag' }) +
        '<div class="rs-gap" id="rs-gap" aria-live="polite"></div></div>' +
        (r.cont ? fld(L('Kontainer / troli', 'Containers / trolleys'), stepper('cont', a.cont || 0, null, { big: true, max: 20, label: L('Kontainer', 'Containers') })) : '<input type="hidden" name="cont" value="0">') +
        fld(L('Kondisi Cucian', 'Laundry Condition'), choice('cnd', [['ok', L('Tidak ada masalah', 'No problem'), 'checkc'], ['issue', L('Ada kerusakan atau masalah', 'Damage or a problem'), 'alert', 'crit']], a.cond && a.cond !== 'good' ? 'issue' : 'ok', { cls: 'ch8-grid' }), { wide: true }) +
        '<div id="rs-iss" hidden>' + fld(L('Jenis masalah', 'Problem type'), choice('cond', condOpts, a.cond && a.cond !== 'good' ? a.cond : '', { cls: 'ch8-grid' }), { wide: true }) +
        fld(L('Foto bukti', 'Photo evidence'), photoIn('rs-rcv', L('Foto Bukti', 'Photo Evidence'), { big: true }), { req: E.cfg().disPhoto, wide: true }) +
        fld(L('Keterangan', 'Description'), area('note', '', L('Contoh: bag ke-3 sobek', 'Example: bag 3 is torn')), { req: E.cfg().disNote, wide: true }) + '</div>' +
        P.whoPick('t1'), { icon: 'clipboard' });
    return body + bar(xl('primary', L('KONFIRMASI PENERIMAAN', 'CONFIRM RECEIVING'), 'checkc', { act: 'rconfirm', id: 'rs-rbtn' }));
  }
  function bindReceive(view, r) {
    var gapEl = view.querySelector('#rs-gap'); if (!gapEl) return;
    function upd() {
      var v = vals(view.querySelector('.rs-f')), bags = +v.bags || 0, gap = bags - r.bags, issue = v.cnd === 'issue' || gap !== 0;
      gapEl.innerHTML = gap === 0 ? '<span class="rs-ok">' + ic('checkc') + t(L('Jumlah Sesuai', 'Count Matched')) + '</span>' : '<span class="rs-bad">' + ic('alert') + t(L('Selisih Jumlah', 'Quantity Discrepancy')) + ': <b class="num">' + (gap > 0 ? '+' : '−') + Math.abs(gap) + ' bag</b></span>';
      view.querySelector('#rs-iss').hidden = !issue;
      var reasons = reasonsOf(v, r), rv = issue && reviewNeeded(r, bags, reasons), b = view.querySelector('#rs-rbtn');
      if (b) b.querySelector('span').textContent = rv ? T(L('AJUKAN REVIEW SUPERVISOR', 'SUBMIT FOR SUPERVISOR REVIEW')) : T(L('KONFIRMASI PENERIMAAN', 'CONFIRM RECEIVING'));
    }
    view.querySelector('.rs-f').addEventListener('input', upd); view.querySelector('.rs-f').addEventListener('change', upd); upd();
  }
  function reasonsOf(v, r) {
    var bags = +v.bags || 0, gap = bags - r.bags, out = [];
    if (gap > 0) out.push('extra'); if (gap < 0) out.push('missing');
    if (v.cnd === 'issue') { if (v.cond === 'damaged') out.push('damaged'); else if (v.cond) out.push('other'); }
    return out;
  }
  function reviewStage(r) {
    var d = r.dis, gap = d.gap;
    var facts = [[L('Manifest / nota', 'Manifest / nota'), '<span class="mono6">' + esc(r.mf || r.ord || r.id) + '</span>'], [L('Jumlah awal', 'Initial count'), '<b class="num">' + r.bags + ' bag</b>'], [L('Jumlah aktual', 'Actual count'), '<b class="num">' + r.act.bags + ' bag</b>'],
      [L('Selisih', 'Difference'), '<b class="num">' + (gap > 0 ? '+' : gap < 0 ? '−' : '') + Math.abs(gap) + ' bag</b>'], [L('Kondisi cucian', 'Laundry condition'), A.chip(E.COND[r.act.cond][1], E.COND[r.act.cond][0])],
      [L('Keterangan', 'Description'), esc(d.note || '—')], [L('Dilaporkan oleh', 'Reported by'), P.emp(d.by) + ' · <span class="num">' + hm(d.at) + '</span>'], [L('Status review', 'Review status'), A.chip('appr', L('Menunggu Review Supervisor', 'Awaiting Supervisor Review'), 'hourglass')]];
    var spv = can('prod.spv') ? '<div class="bt8">' + A.btn('blue', L('Terima Berdasarkan Kondisi Aktual', 'Accept Actual Condition'), 'checkc', { act: 'rrev', val: 'approve' }) + A.btn('danger', L('Minta Pemeriksaan Ulang', 'Ask for a Recheck'), 'refresh', { act: 'rrev', val: 'reject' }) + '</div>' : '';
    return card(L('Penerimaan Memerlukan Review', 'Receiving Needs Review'), kv(facts) + (d.photo ? '<div class="ev8">' + img(d.photo, 'bukti') + '</div>' : '') + spv, { icon: 'alert', cls: 'card-crit7' }) +
      (spv ? '' : note(t(E.MSG.review), 'hourglass', 'warn'));
  }
  function acceptStage(r) {
    var d = r.dis;
    return manifest(r) + (d ? card(L('Selisih tercatat', 'Recorded difference'), kv([[L('Bag dihitung', 'Bags counted'), '<b class="num">' + r.act.bags + '</b> / ' + r.bags], [L('Review', 'Review'), d.review === 'approved' ? A.chip('ok', L('Disetujui supervisor', 'Approved by the supervisor')) : A.chip('mute', L('Tidak perlu review', 'No review needed'))], d.revNote ? [L('Catatan supervisor', 'Supervisor note'), esc(d.revNote)] : null]), { icon: 'alert' }) : A.stateCard('success', L('Jumlah bag dan kondisi sesuai.', 'Bag count and condition match.'), null, L('Sesuai', 'Matches'))) +
      P.whoPick('t1', L('Diterima oleh', 'Received by')) + bar(xl('primary', L('KONFIRMASI PENERIMAAN', 'CONFIRM RECEIVING'), 'checkc', { act: 'raccept' }));
  }

  /* NV-RS-05 · Weighing & re-weighing (NB Weight v1.0). Previous weight shown, latest weight editable within the
     existing permission, difference computed, reason optional, history from the existing audit trail. */
  function canManual() { return can('prod.weight.override') || E.cfg().staffWeigh !== false; }
  function wHist(r) {
    var list = E.auditLog({ rec: r.id, ev: 'WEIGHT' }), unit = r.weigh && r.weigh.unit || 'kg';
    if (!list.length) return '';
    return '<details class="rs-wh"><summary>' + ic('history') + t(L('Histori Penimbangan', 'Weight History')) + ' (' + list.length + ')</summary><ul>' + list.map(function (e) {
      var d = e.from != null && e.to != null ? e.to - e.from : null;
      return '<li><span class="num">' + (e.from != null ? dec(e.from) + ' → ' : '') + '<b>' + dec(e.to) + ' ' + esc(unit) + '</b>' + (d != null ? ' (' + signKg(d) + ')' : '') + '</span><small>' + P.emp(e.by) + ' · ' + esc(String(e.at).slice(0, 16)) + (e.reason ? ' · ' + esc(e.reason) : '') + '</small></li>';
    }).join('') + '</ul>' + (r.wdis ? '<p class="sub5">' + t(L('Review selisih estimasi: ', 'Estimate difference review: ')) + t(r.wdis.review === 'pending' ? L('menunggu', 'pending') : r.wdis.review === 'approved' ? L('disetujui', 'approved') : r.wdis.review === 'rejected' ? L('timbang ulang', 're-weigh') : L('tidak perlu', 'not needed')) + '</p>' : '') + '</details>';
  }
  function keypad(on) {
    var sep = T(L(',', '.'));
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];
    return '<div class="rs-kp' + (on ? '' : ' is-off') + '" role="group" aria-label="' + t(L('Keypad angka', 'Numeric keypad')) + '">' + keys.map(function (k) {
      var lab = k === '.' ? sep : k === 'del' ? ic('arrowl') : k;
      return '<button type="button" class="rs-k" data-kp="' + k + '"' + (on ? '' : ' disabled') + ' aria-label="' + (k === 'del' ? t(L('Hapus', 'Delete')) : k === '.' ? t(L('Desimal', 'Decimal')) : k) + '">' + lab + '</button>';
    }).join('') + '<button type="button" class="rs-k rs-k-c" data-kp="clr"' + (on ? '' : ' disabled') + '>' + t(L('Kosongkan', 'Clear')) + '</button></div>';
  }
  function weighPanel(r, re) {
    var w = r.weigh, prev = w ? w.net : null, unit = w && w.unit || 'kg', man = canManual();
    var itemsBox = '<details class="rs-it"><summary>' + ic('layers') + t(L('Hitung item (opsional)', 'Count items (optional)')) + '</summary><div class="it8">' + E.ITEMS.map(function (x) { return '<div class="it8-i"><span class="it8-n">' + ic(x.icon) + '<b>' + t(x.n) + '</b></span>' + stepper('it_' + x.k, (r.items || {})[x.k] || 0, null, { max: 999, label: x.n }) + '</div>'; }).join('') + '</div></details>';
    return card(re ? L('Penimbangan Ulang', 'Reweigh') : L('Penimbangan', 'Weighing'),
      (prev != null ? '<div class="rs-prev"><span>' + t(L('Berat Sebelumnya', 'Previous Weight')) + '</span><b class="num">' + dec(prev) + ' ' + esc(unit) + '</b><small>' + P.emp(w.by) + ' · <span class="num">' + hm(w.at) + '</span></small></div>' : '') +
      '<div class="rs-wd"><span>' + t(prev != null ? L('Berat Aktual Terbaru', 'Latest Actual Weight') : L('Berat Aktual', 'Actual Weight')) + '</span><output id="rs-wv" class="num">' + (prev != null ? dec(prev) : '0') + '</output><em>' + esc(unit) + '</em></div>' +
      '<div class="rs-diff" id="rs-diff" aria-live="polite"></div>' +
      '<input type="hidden" name="wv" value="' + (prev != null ? prev : '') + '"><input type="hidden" name="wauto" value="">' +
      '<div class="rs-wb">' + A.btn('blue', L('BACA TIMBANGAN', 'READ SCALE'), 'scale', { act: 'wread', cls: 'btn-xl' }) + '</div>' +
      keypad(man) + (man ? '' : note(t(L('Isi berat dengan BACA TIMBANGAN. Ketik manual dan timbang ulang perlu izin supervisor.', 'Fill the weight with READ SCALE. Typing it manually and re-weighing need supervisor permission.')), 'lock', 'info')) +
      '<div id="rs-dis" hidden>' + fld(L('Alasan selisih dari estimasi', 'Reason for the difference from the estimate'), inp('disNote', '', { ph: L('Contoh: linen basah', 'Example: wet linen') }), { req: true, wide: true, hint: t(L('Berat beda ' + E.cfg().kgWarn + '% atau lebih dari estimasi ', 'Weight differs ' + E.cfg().kgWarn + '% or more from the estimate ')) + kg(r.estKg) }) + '</div>' +
      '<details class="rs-rs"><summary>' + ic('plus') + t(L('Tambahkan alasan (opsional)', 'Add a reason (optional)')) + '</summary>' + fld(L('Alasan Perubahan (Opsional)', 'Reason for Change (Optional)'), inp('reason', ''), { wide: true }) + '</details>' +
      (re ? '' : itemsBox) + wHist(r), { icon: 'scale' }) +
      P.whoPick('t1') + bar(xl('primary', prev != null ? L('KONFIRMASI BERAT', 'CONFIRM WEIGHT') : L('SIMPAN BERAT', 'SAVE WEIGHT'), 'check', { act: 'wsave', id: 'rs-wbtn' }), re ? A.btn('ghost', L('Batal', 'Cancel'), 'x', { act: 'wcancel', cls: 'btn-xl' }) : '');
  }
  function parseW(s) { s = String(s || ''); return s === '' || s === '.' ? null : +s; }
  function bindWeigh(view, r) {
    var out = view.querySelector('#rs-wv'); if (!out) return;
    var hid = view.querySelector('[name=wv]'), auto = view.querySelector('[name=wauto]'), prev = r.weigh ? r.weigh.net : null, c0 = E.cfg();
    function show() {
      var v = parseW(hid.value), s = hid.value;
      out.textContent = s === '' ? '0' : (s.indexOf('.') >= 0 ? A.fmt.num(+s.split('.')[0] || 0, 0) + T(L(',', '.')) + s.split('.')[1] : A.fmt.num(+s, 0));
      var d = view.querySelector('#rs-diff');
      d.innerHTML = prev != null && v != null ? t(L('Selisih Berat', 'Weight Difference')) + ': <b class="num">' + signKg(v - prev) + '</b>' : '';
      var gap = r.estKg && v ? Math.abs((v - r.estKg) / r.estKg * 100) : 0;
      view.querySelector('#rs-dis').hidden = !(r.stage === 'wgt' && gap >= c0.kgWarn);
      var b = view.querySelector('#rs-wbtn span');
      if (b) b.textContent = prev == null ? T(L('SIMPAN BERAT', 'SAVE WEIGHT')) : v != null && Math.abs(v - prev) < 0.05 ? T(L('KONFIRMASI BERAT', 'CONFIRM WEIGHT')) : T(L('SIMPAN BERAT TERBARU', 'SAVE UPDATED WEIGHT'));
    }
    view.querySelector('.rs-f').addEventListener('click', function (e) {
      var k = e.target.closest('[data-kp]'); if (!k || k.disabled) return;
      var key = k.getAttribute('data-kp'), s = hid.value;
      if (auto.value) { s = ''; auto.value = ''; }
      if (key === 'clr') s = ''; else if (key === 'del') s = s.slice(0, -1);
      else if (key === '.') { if (s.indexOf('.') < 0) s = (s || '0') + '.'; }
      else { var nx = s === '0' ? key : s + key, p = nx.split('.'); if (p[0].length <= 4 && (!p[1] || p[1].length <= 1)) s = nx; }
      hid.value = s; dirty = true; show();
    });
    view.querySelector('.rs-f')._rsShow = show;
    show();
  }
  function sortStage(r) {
    var sg = E.suggestSort(r), net = r.weigh.net, wd = r.wdis;
    var cats = Object.keys(E.CATS).sort(function (a, b) { return (sg.cats[b] ? 1 : 0) - (sg.cats[a] ? 1 : 0); });
    return '<section class="card rs-sh"><div><span>' + t(L('Berat aktual terakhir', 'Latest actual weight')) + '</span><b class="num">' + kg(net) + '</b><small>' + P.emp(r.weigh.by) + ' · <span class="num">' + hm(r.weigh.at) + '</span></small></div>' +
        (canManual() ? A.btn('ghost', L('UBAH BERAT', 'UPDATE WEIGHT'), 'scale', { act: 'reweigh' }) : '') + '</section>' + wHist(r) +
      (wd && wd.review === 'approved' ? note(t(L('Selisih berat dari estimasi disetujui supervisor.', 'The weight difference from the estimate was approved by the supervisor.')), 'checkc', 'ok') : '') +
      (sg.src === 'client' ? note(t(L('Saran dari data pelanggan ', 'Suggested from customer data ')) + '<b>' + P.pname(r.prop) + '</b>' + (sg.note ? ' · ' + t(sg.note) : ''), 'bulb', 'info') : '') +
      (sg.sep ? note(t(L('Aturan pelanggan: cucian ini tidak dicampur dengan pelanggan lain.', 'Customer rule: this laundry is never mixed with other customers.')), 'lock', 'warn') : '') +
      card(L('Pilih kelompok cucian', 'Choose laundry groups'), '<div class="rs-cats">' + cats.map(function (k) {
        var c = E.CATS[k], on = !!sg.cats[k];
        return '<label class="rs-cat' + (on ? ' is-on' : '') + '"><input type="checkbox" class="sr" data-multi="1" name="cats" value="' + k + '"' + (on ? ' checked' : '') + '><span class="rs-cat-i">' + ic(c.icon) + '</span><b>' + t(c.n) + '</b><small>' + t((E.WASH_PROGS[c.wash] || {}).n) + '</small></label>';
      }).join('') + '</div><div id="rs-gw" data-sug="' + esc(JSON.stringify(sg.cats)) + '"></div>' +
      '<div class="rs-fl"><span>' + t(L('Tandai', 'Flags')) + '</span><div class="ch7">' + Object.keys(E.FLAGS).map(function (k) { var f = E.FLAGS[k]; return '<label class="ch7-i ch7-' + (f[1] === 'crit' ? 'crit' : f[1] === 'warn' ? 'warn' : 'ok') + '"><input type="checkbox" data-multi="1" name="flags" value="' + k + '"' + (sg.flags.indexOf(k) >= 0 ? ' checked' : '') + '><span>' + ic(f[2]) + t(f[0]) + '</span></label>'; }).join('') + '</div></div>', { icon: 'layers' }) +
      P.whoPick('t1') + bar(xl('primary', L('SELESAIKAN SORTING', 'COMPLETE SORTING'), 'checkc', { act: 'sdone' }));
  }
  // OD-RS-11: weight per group only when it is needed. One group takes the whole net weight; two or more groups ask
  // for the split, with the unallocated rest shown. The engine still checks the total against the net weight.
  function bindSort(view, r) {
    var box = view.querySelector('#rs-gw'); if (!box) return;
    var sug = JSON.parse(box.getAttribute('data-sug') || '{}'), net = r.weigh.net, tol = Math.max(0.5, net * E.cfg().sortTol / 100), keep = {};
    function sel0() { return Array.prototype.slice.call(view.querySelectorAll('[name=cats]:checked')).map(function (x) { return x.value; }); }
    function draw() {
      view.querySelectorAll('.rs-cat').forEach(function (l) { l.classList.toggle('is-on', l.querySelector('input').checked); });
      box.querySelectorAll('[name^=gw_]').forEach(function (f) { keep[f.name.slice(3)] = f.value; });
      var s = sel0();
      if (!s.length) { box.innerHTML = '<p class="rs-gw-n">' + ic('info') + t(L('Pilih minimal satu kelompok.', 'Choose at least one group.')) + '</p>'; return; }
      if (s.length === 1) { box.innerHTML = '<p class="rs-gw-n rs-ok">' + ic('checkc') + t(L('Seluruh ', 'All ')) + '<b class="num">' + kg(net) + '</b> ' + t(L('masuk kelompok ', 'goes to ')) + t(E.CATS[s[0]].n) + '</p>'; return; }
      box.innerHTML = '<p class="rs-gw-h">' + t(L('Berat per kelompok', 'Weight per group')) + '</p><div class="rs-gw-g">' + s.map(function (k) { var v = keep[k] != null ? keep[k] : (sug[k] != null ? sug[k] : ''); return '<label class="rs-gw-i">' + P.catC(k) + '<span><input name="gw_' + k + '" value="' + esc(String(v).replace('.', T(L(',', '.')))) + '" inputmode="decimal" placeholder="0" aria-label="' + esc(T(E.CATS[k].n)) + ' kg"><em>kg</em></span></label>'; }).join('') + '</div><div class="tt8" id="rs-gt"></div>';
      tot();
    }
    function tot() {
      var el = box.querySelector('#rs-gt'); if (!el) return;
      var s = 0; box.querySelectorAll('[name^=gw_]').forEach(function (f) { s += num(f.value) || 0; }); s = Math.round(s * 10) / 10;
      var left = Math.round((net - s) * 10) / 10, ok = Math.abs(left) <= tol;
      el.className = 'tt8 ' + (ok ? 'tt8-ok' : 'tt8-bad'); el.innerHTML = ic(ok ? 'checkc' : 'alert') + '<span>' + t(L('Dialokasikan ', 'Allocated ')) + '<b class="num">' + kg(s) + '</b> / ' + kg(net) + ' · ' + t(L('Belum dialokasikan ', 'Unallocated ')) + '<b class="num">' + kg(left) + '</b></span>';
    }
    view.querySelectorAll('[name=cats]').forEach(function (c) { c.addEventListener('change', function () { dirty = true; draw(); }); });
    box.addEventListener('input', tot); draw();
  }
  // NV-RS-07 · batch creation from sorted lots (existing lot = allocation unit), Single or Mixed Customer Batch.
  // Machine suggestion = the existing recommendation rule (§15): best fit ≥60% load, else the smallest that fits,
  // else the largest available; program from the category. Recomputed when the chosen laundry changes.
  function suggestMach(ids) {
    var lots = ids.map(E.lot).filter(Boolean), k = lots.reduce(function (s, l) { return s + l.kg; }, 0);
    var ws = E.washers().filter(function (m) { return E.machAvail(m); }).sort(function (a, b) { return a.cap - b.cap; });
    var fit = ws.filter(function (x) { return x.cap >= k; }), m = fit.filter(function (x) { return k / x.cap >= 0.6; })[0] || fit[0] || ws[ws.length - 1];
    return { mach: m ? m.id : '', prog: lots.length ? E.CATS[lots[0].cat].wash : '' };
  }
  function batchStage(r) {
    var mode = bMode[r.id] || 'single', open = E.lotsOpen(), mine = open.filter(function (l) { return l.rcv === r.id; }).map(function (l) { return l.id; });
    var list = mode === 'single' ? open.filter(function (l) { return l.cl === r.cl; }) : open;
    var sug = suggestMach(mine), ws = E.washers();
    var rows = list.map(function (l) {
      return '<label class="rs-lot"><input type="checkbox" data-multi="1" name="lots" value="' + l.id + '"' + (mine.indexOf(l.id) >= 0 ? ' checked' : '') + '><span class="rs-lot-b"><b>' + P.cname(l.cl) + (l.sep ? ' ' + ic('lock') : '') + '</b><small><span class="mono6">' + esc(l.ord || '—') + '</span> · ' + esc(l.id) + '</small></span>' + P.catC(l.cat) + '<b class="num">' + kg(l.kg) + '</b></label>';
    }).join('');
    return '<div class="rs-seg" role="radiogroup" aria-label="' + t(L('Jenis batch', 'Batch type')) + '">' + [['single', L('Batch Satu Pelanggan', 'Single Customer Batch'), 'user'], ['mixed', L('Batch Gabungan Pelanggan', 'Mixed Customer Batch'), 'users']].map(function (x) {
        return '<button type="button" role="radio" aria-checked="' + (mode === x[0]) + '" class="rs-seg-b' + (mode === x[0] ? ' is-on' : '') + '" data-act="bmode" data-val="' + x[0] + '">' + ic(x[2]) + '<span>' + t(x[1]) + '</span></button>';
      }).join('') + '</div>' +
      card(mode === 'single' ? L('Cucian pelanggan ini', 'This customer\'s laundry') : L('Cucian yang bisa digabung', 'Laundry that can be combined'), (rows ? '<div class="rs-lots">' + rows + '</div>' : A.empty(L('Tidak ada cucian belum dialokasikan.', 'No unallocated laundry.'))) +
        (mode === 'mixed' ? '<p class="sub5">' + ic('info') + t(L('Nota tiap pelanggan tetap terpisah. Kecocokan kategori dan kapasitas dicek sebelum batch dibuat.', 'Each customer keeps their own nota. Category fit and capacity are checked before the batch is created.')) + '</p>' : ''), { icon: 'grid' }) +
      '<section class="card rs-bs" id="rs-bs" aria-live="polite"></section>' +
      '<details class="rs-mc"><summary>' + ic('washer') + t(L('Mesin & program (saran otomatis)', 'Machine & program (automatic suggestion)')) + '</summary><div class="f6-g">' +
        fld(L('Mesin cuci', 'Washer'), sel('mach', ws.map(function (m) { return [m.id, m.id + ' · ' + m.cap + ' kg · ' + T(E.MACH_ST[m.st][0]) + (m.batch ? ' (' + m.batch + ')' : '')]; }), sug.mach), { req: true }) +
        fld(L('Program', 'Program'), sel('prog', Object.keys(E.WASH_PROGS).map(function (k) { return [k, T(E.WASH_PROGS[k].n) + ' · ' + E.WASH_PROGS[k].min + ' mnt']; }), sug.prog), { req: true }) + '</div></details>' +
      '<div id="rs-br" hidden>' + fld(can('prod.spv') ? L('Alasan / override supervisor', 'Reason / supervisor override') : L('Alasan (wajib bila ada peringatan)', 'Reason (required with warnings)'), inp('breason', ''), { req: true, wide: true }) + '</div>' +
      P.whoPick('t1', null, true) + bar(xl('primary', L('BUAT BATCH', 'CREATE BATCH'), 'check', { act: 'bcreate' }));
  }
  function bindBatch(view) {
    var box = view.querySelector('#rs-bs'); if (!box) return;
    function upd() {
      var v = vals(view.querySelector('.rs-f')), ids = v.lots || [], lots = ids.map(E.lot).filter(Boolean);
      var cl = {}, nt = {}; lots.forEach(function (l) { cl[l.cl] = 1; if (l.ord) nt[l.ord] = 1; });
      var r = E.validate({ lots: ids, mach: v.mach, prog: v.prog });
      box.innerHTML = '<h3>' + t(L('Ringkasan Batch', 'Batch Summary')) + '</h3><div class="rs-bs-g"><div><span>' + t(L('Pelanggan', 'Customers')) + '</span><b class="num">' + Object.keys(cl).length + '</b></div><div><span>' + t(L('Nota', 'Nota')) + '</span><b class="num">' + Object.keys(nt).length + '</b></div><div><span>' + t(L('Total berat', 'Total weight')) + '</span><b class="num">' + kg(r.kg) + '</b></div><div><span>' + t(L('Mesin', 'Machine')) + '</span><b>' + esc(v.mach || '—') + ' · ' + r.util + '%</b></div></div>' +
        (lots.length ? '<ul class="cv7">' + r.blocks.map(function (b) { return '<li class="cv7-b">' + ic('xc') + t(b[1]) + '</li>'; }).join('') + r.warns.map(function (w) { return '<li class="cv7-w">' + ic('alert') + t(w[1]) + '</li>'; }).join('') + (!r.blocks.length && !r.warns.length ? '<li class="cv7-ok">' + ic('checkc') + t(L('Kapasitas, kategori dan SLA aman.', 'Capacity, category and SLA are fine.')) + '</li>' : '') + '</ul>' : '<p class="sub5">' + t(L('Pilih cucian untuk batch ini.', 'Choose the laundry for this batch.')) + '</p>');
      view.querySelector('#rs-br').hidden = !(lots.length && r.warns.length);
    }
    var touched = false, root = view.querySelector('.rs-f');
    root.addEventListener('change', function (e) {
      if (e.target.name === 'mach' || e.target.name === 'prog') touched = true;
      else if (e.target.name === 'lots' && !touched) { var sg = suggestMach(vals(root).lots || []); if (sg.mach) root.querySelector('[name=mach]').value = sg.mach; if (sg.prog) root.querySelector('[name=prog]').value = sg.prog; }
      upd();
    });
    upd();
  }
  // NV-RS-09 · Handover 1: one primary action through the existing handover (E.send, open Washing queue).
  function handoverStage(b) {
    var mix = P.mixOf(b), by = b.created ? b.created[1] : null;
    return card(L('Siap Diserahkan', 'Ready to Hand Over'), kv([[L('Nomor batch', 'Batch number'), '<span class="mono6">' + esc(b.id) + '</span>'], [L('Jenis batch', 'Batch type'), t(b.mixed ? L('Batch Gabungan Pelanggan', 'Mixed Customer Batch') : L('Batch Satu Pelanggan', 'Single Customer Batch'))],
        [L('Total berat', 'Total weight'), '<b class="num">' + kg(b.kg) + '</b>'], [L('Kelompok', 'Group'), P.catC(b.cat)], [L('Jumlah pelanggan', 'Customers'), '<b class="num">' + (mix ? mix.length : 1) + '</b>'],
        [L('Disiapkan oleh', 'Prepared by'), by ? P.emp(by) : '—'], [L('Mesin rencana', 'Planned machine'), esc(b.mach || '—')], [L('Tujuan', 'Destination'), '<b>' + t(L('Washing & Drying', 'Washing & Drying')) + '</b>']]) + P.mixBox(b) +
        '<details class="rs-rs"><summary>' + ic('plus') + t(L('Kondisi & catatan (opsional)', 'Condition & notes (optional)')) + '</summary>' + fld(L('Kondisi', 'Condition'), choice('hcond', [['good', E.COND.good[0]], ['wet', E.COND.wet[0]], ['damaged', E.COND.damaged[0]]], 'good'), { wide: true }) + fld(L('Catatan', 'Notes'), inp('hnote', ''), { wide: true }) + '</details>', { icon: 'swap' }) +
      P.whoPick('t1', L('Diserahkan oleh', 'Handed over by'), true) +
      bar(can('prod.ho12') ? xl('primary', L('SERAHKAN KE PENCUCIAN', 'HAND OVER TO WASHING'), 'swap', { act: 'hsend' }) : note(t(E.MSG.noperm), 'lock', 'warn'));
  }
  function doneStage(rec, tab, q) {
    var b = /^B-/.test(rec) ? E.batch(rec) : null, r = b ? null : E.rcv(rec), msg;
    if (b) {
      var h = E.hoFor(b.id).filter(function (x) { return x.kind === 't1t2'; })[0];
      msg = card(L('Handover 1 tercatat', 'Handover 1 recorded'), kv([[L('Batch', 'Batch'), '<span class="mono6">' + esc(b.id) + '</span>'], [L('Status', 'Status'), P.stgC(b)], h ? [L('Diserahkan oleh', 'Handed over by'), P.emp(h.sender) + ' · <span class="num">' + hm(h.at) + '</span>'] : null, h && h.receiver ? [L('Diterima oleh', 'Received by'), P.emp(h.receiver) + ' · <span class="num">' + hm(h.recAt) + '</span>'] : null, [L('Berat', 'Weight'), kg(b.kg)]]) + P.mixBox(b), { icon: 'checkc' }) +
        note(t(L('Washing tidak dimulai otomatis. Tim Washing & Drying menerima batch ini dari antreannya.', 'Washing does not start automatically. Washing & Drying accepts this batch from its queue.')), 'info', 'info');
    } else {
      var lots = E.state().lots.filter(function (l) { return l.rcv === r.id; });
      msg = card(L('Penerimaan selesai', 'Receiving completed'), kv([[L('Diterima', 'Received'), P.emp(r.rcvBy) + ' · <span class="num">' + hm(r.rcvAt) + '</span>'], [L('Berat', 'Weight'), kg(r.weigh && r.weigh.net)]]) + '<ul class="lt8">' + lots.map(function (l) { return '<li>' + P.catC(l.cat) + '<b class="num">' + kg(l.kg) + '</b>' + (l.batch ? P.bLink(l.batch) : '') + '</li>'; }).join('') + '</ul>' + wHist(r), { icon: 'checkc' });
    }
    return msg + bar(A.btn('primary', L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { go: SCR, qs: 'tab=' + tab + (q ? '&q=' + encodeURIComponent(q) : ''), cls: 'btn-xl' }));
  }
  function focus(c, tab, q) {
    var rec = c.rec, st = stageOf(rec);
    if (!st) return '<div class="rs-f rs-f0">' + A.empty(rec ? L('Data tidak ditemukan.', 'Record not found.') : L('Pilih kartu pekerjaan di antrean untuk mulai.', 'Pick a work card in the queue to start.')) + '</div>';
    var b = /^B-/.test(rec) ? E.batch(rec) : null, r = b ? null : E.rcv(rec);
    var head = b ? { title: b.mixed ? P.cname(b.cl) + ' + ' + (P.mixOf(b) || []).slice(1).length + ' ' + t(L('pelanggan', 'customers')) : P.cname(b.cl), ids: P.refC(L('Batch', 'Batch'), b.id) + P.notaC(b) }
      : { title: P.cname(r.cl), sub: P.propLine(r.cl, r.prop), ids: (r.mf ? P.refC(L('Manifest', 'Manifest'), r.mf) : P.refC(L('Receiving', 'Receiving'), r.id)) + P.notaC(r) + P.srcC(r.src) };
    var body;
    if (b) body = st === 'handover' ? handoverStage(b) : doneStage(rec, tab, q);
    else if (st === 'receive') body = receiveStage(r);
    else if (st === 'review') body = reviewStage(r) + bar(A.btn('ghost', L('Kembali ke Antrean', 'Back to Queue'), 'arrowl', { go: SCR, qs: 'tab=' + tab, cls: 'btn-xl' }));
    else if (st === 'accept') body = acceptStage(r);
    else if (st === 'weigh') body = weighPanel(r, false);
    else if (st === 'wreview') {
      var w = r.wdis;
      body = card(L('Selisih berat dari estimasi', 'Weight difference from the estimate'), kv([[L('Estimasi', 'Estimate'), kg(r.estKg)], [L('Berat aktual', 'Actual weight'), kg(r.weigh.net)], [L('Selisih', 'Difference'), '<b class="num">' + w.pct + '%</b>'], [L('Alasan', 'Reason'), esc(w.note)], [L('Status review', 'Review status'), A.chip('appr', L('Menunggu Review', 'Awaiting Review'), 'hourglass')]]) +
        (can('prod.spv') ? '<div class="bt8">' + A.btn('blue', L('Setujui Berat', 'Approve Weight'), 'checkc', { act: 'wrev', val: 'approve' }) + A.btn('danger', L('Minta Timbang Ulang', 'Ask for a Re-weigh'), 'refresh', { act: 'wrev', val: 'reject' }) + '</div>' : note(t(E.MSG.review), 'hourglass', 'warn')) + wHist(r), { icon: 'scale', cls: 'card-crit7' });
    }
    else if (st === 'sort') body = reOpen[r.id] ? weighPanel(r, true) : sortStage(r);
    else if (st === 'batch') body = batchStage(r);
    else body = doneStage(rec, tab, q);
    return '<div class="rs-f" data-stage="' + st + '">' + fHead(head, st, tab, q) + body + '</div>';
  }

  /* ================= Page ================= */
  V[SCR] = {
    title: function () { return L('Receiving & Sorting', 'Receiving & Sorting'); },
    render: function (c) {
      var g = data(), st0 = stageOf(c.rec), q = c.q.q || '';
      var tab = c.q.tab && g[c.q.tab] ? c.q.tab : null;
      if (!tab) {
        if (c.rec && st0) tab = { receive: 'wait', review: 'rcv', accept: 'rcv', weigh: 'rcv', wreview: 'sort', sort: 'sort', batch: 'sort', handover: 'ready', done: 'done' }[st0];
        else tab = ['wait', 'rcv', 'sort', 'ready'].filter(function (k) { return g[k].length; })[0] || 'wait';
        if (c.rec && st0 === 'receive') { var r0 = E.rcv(c.rec); if (r0 && r0.st !== 'waiting') tab = 'rcv'; }
      }
      dirty = false;
      var tools = '<div class="rs-tools"><label class="rs-s">' + ic('search') + '<input type="search" data-f="q" value="' + esc(q) + '" placeholder="' + esc(T(L('Cari pelanggan, manifest, nota atau batch', 'Search customer, manifest, nota or batch'))) + '" aria-label="' + esc(T(L('Cari', 'Search'))) + '"></label>' +
        A.btn('outline', L('+ Penerimaan Antar Langsung', '+ Customer Drop-off Receiving'), 'user', { act: 'drop' }) + '</div>';
      return '<div class="rs' + (c.rec ? ' rs-has' : '') + '">' + '<div class="rs-top">' + attLine() + tabsBar(g, tab, q) + tools + '</div>' +
        '<div class="rs-split"><div class="rs-q">' + queue(c, g, tab, q) + '</div>' + focus(c, tab, q) + '</div></div>';
    },
    after: function (c) {
      var view = document.getElementById('view'); if (!view || !view.querySelector('.rs')) return;
      var st = stageOf(c.rec), r = c.rec && !/^B-/.test(c.rec) ? E.rcv(c.rec) : null;
      if (st === 'receive') bindReceive(view, r);
      if (st === 'weigh' || (st === 'sort' && reOpen[c.rec])) bindWeigh(view, r);
      if (st === 'sort' && !reOpen[c.rec]) bindSort(view, r);
      if (st === 'batch') bindBatch(view);
      var f = view.querySelector('.rs-f[data-stage]');
      if (f) f.addEventListener('input', function (e) { if (!e.target.closest('input[data-f]')) dirty = true; });
      // A new stage (or a new record) opens at its top, not where the previous stage was scrolled to.
      var key = (c.rec || '') + '|' + st + '|' + !!reOpen[c.rec];
      if (f && key !== lastKey && lastKey !== null) setTimeout(function () { var top = f.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > top) window.scrollTo(0, Math.max(0, top)); }, 320);
      lastKey = key;
      // Tablet split-view: keep the active card in sight.
      var cur = view.querySelector('.rs-c.is-cur'); if (cur && cur.scrollIntoView && window.innerWidth >= 900) cur.scrollIntoView({ block: 'nearest' });
    },
    act: {
      drop: function () {
        var permitted = can('ops.receive');
        dlg({ title: L('Sumber Penerimaan', 'Receiving Source'), icon: 'inbox',
          body: '<div class="rs-src"><div class="rs-src-i">' + ic('truck') + '<b>' + t(L('Dari Pickup', 'From Pickup')) + '</b><p>' + t(L('Cucian dari Pickup masuk otomatis ke tab Menunggu setelah serah terima manifest. Tidak perlu diinput ulang.', 'Laundry from Pickup appears in the Waiting tab automatically after the manifest handover. Nothing to type again.')) + '</p></div>' +
            '<div class="rs-src-i">' + ic('user') + '<b>' + t(L('Pelanggan Antar Langsung', 'Customer Drop-off')) + '</b><p>' + t(permitted ? L('Catat lewat Terima Langsung, lalu lanjutkan penerimaan di sini.', 'Record it through Direct Drop-off, then continue receiving here.') : L('Penerimaan antar langsung dicatat oleh petugas yang berwenang (izin Terima Langsung). Setelah tercatat, cucian muncul di tab Menunggu.', 'A customer drop-off is recorded by an authorised employee (Direct Drop-off permission). Once recorded, the laundry appears in the Waiting tab.')) + '</p>' +
            (permitted ? A.btn('primary', L('Buka Terima Langsung', 'Open Direct Drop-off'), 'arrow', { go: 'OPS-RCV-003' }) : '') + '</div></div>' });
      },
      rconfirm: function (el) { guard(el, function () {
        var r = E.rcv(A.S.rec), root = document.querySelector('.rs-f'), v = vals(root); if (!r) return;
        if (!v.match) { A.toast(L('Cek dulu: pelanggan dan label bag sesuai.', 'Check first: customer and bag labels match.'), 'warn'); return; }
        var bags = +v.bags, gap = bags - r.bags, issue = v.cnd === 'issue', cond = issue ? v.cond : 'good';
        if (!(bags >= 0) || String(v.bags) === '') { A.toast(L('Isi jumlah bag yang valid.', 'Enter a valid bag count.'), 'crit'); return; }
        if (issue && !cond) { A.toast(L('Pilih jenis masalah.', 'Choose the problem type.'), 'warn'); return; }
        var ph = photos('rs-rcv')[0] || null, res;
        // Start receiving under the signed-in account first, so attendance / task messages surface as they are.
        if (r.st === 'waiting') { var s0 = E.rcvStart(cx(), r.id, {}); if (!s0.ok) return P8fail(s0); }
        if (gap === 0 && (cond === 'good' || cond === 'wet' || cond === 'stained')) {
          res = E.rcvVerify(cx(), r.id, { client: true, prop: true, bags: bags, cont: +v.cont || 0, cond: cond, notes: v.note || '', photo: ph });
          if (!res.ok && res.code !== 'mismatch') return P8fail(res);
          if (res.ok) return acceptNow(r.id);
        }
        // Discrepancy or damage: existing difference flow; review only where the existing rules require it.
        res = E.rcvDifference(cx(), r.id, { reasons: reasonsOf(v, r).length ? reasonsOf(v, r) : ['other'], bags: bags, cond: cond, note: v.note, photo: ph });
        if (!res.ok) return P8fail(res);
        if (res.review) { A.rerender(); setTimeout(function () { A.toast(L('Dikirim ke Supervisor. Menunggu review.', 'Sent to the supervisor. Awaiting review.'), 'warn'); }, 280); return; }
        acceptNow(r.id);
      }); },
      raccept: function (el) { guard(el, function () { acceptNow(A.S.rec); }); },
      rrev: function (el) {
        var d = el.getAttribute('data-val'), id = A.S.rec;
        P.reasonDlg({ title: d === 'approve' ? L('Terima berdasarkan kondisi aktual', 'Accept the actual condition') : L('Minta pemeriksaan ulang', 'Ask for a recheck'), sub: '<b class="mono6">' + esc(id) + '</b>', label: L('Catatan keputusan', 'Decision note'), fn: function (n0) { return E.rcvReview(cx(), id, d, n0); }, done: L('Keputusan tersimpan.', 'Decision saved.') });
      },
      wread: function () {
        var root = document.querySelector('.rs-f'), s = E.readScale(A.S.rec); if (!root || !s) return;
        var net = Math.round((s.gross - s.tare) * 10) / 10;
        root.querySelector('[name=wv]').value = String(net); root.querySelector('[name=wauto]').value = s.gross + '|' + s.tare + '|' + s.scale;
        if (root._rsShow) root._rsShow(); bindRefresh();
        A.toast(L('Timbangan ' + s.scale + ': ' + dec(net) + ' kg bersih (tara ' + dec(s.tare) + ' kg)', 'Scale ' + s.scale + ': ' + dec(net) + ' kg net (tare ' + dec(s.tare) + ' kg)'));
      },
      wsave: function (el) { guard(el, function () {
        var r = E.rcv(A.S.rec), root = document.querySelector('.rs-f'), v = vals(root); if (!r) return;
        var val = parseW(v.wv), prev = r.weigh ? r.weigh.net : null;
        if (val == null || !(val > 0)) { A.toast(L('Isi berat yang valid (lebih dari 0).', 'Enter a valid weight (more than 0).'), 'crit'); return; }
        if (prev != null && Math.abs(val - prev) < 0.05 && !v.wauto) { reOpen[r.id] = false; dirty = false; A.rerender(); setTimeout(function () { A.toast(L('Berat dikonfirmasi: ' + dec(prev) + ' kg.', 'Weight confirmed: ' + dec(prev) + ' kg.')); }, 280); return; }
        var au = v.wauto ? v.wauto.split('|') : null, items = {};
        E.ITEMS.forEach(function (x) { if (+v['it_' + x.k]) items[x.k] = +v['it_' + x.k]; });
        var f = au && Math.abs((+au[0] - +au[1]) - val) < 0.05 ? { gross: +au[0], tare: +au[1], auto: true, scale: au[2] } : { gross: val, tare: 0, auto: false };
        f.unit = r.weigh && r.weigh.unit || 'kg'; f.items = items; f.disNote = v.disNote; f.reason = v.reason; f.base = prev;
        var res = E.weigh(cx(), r.id, f);
        if (!res.ok) { if (res.code === 'conflict') { reOpen[r.id] = false; A.rerender(); } return P8fail(res); }
        reOpen[r.id] = false; dirty = false;
        var pend = res.rcv.wdis && res.rcv.wdis.review === 'pending';
        A.rerender(); setTimeout(function () { A.toast(pend ? L('Berat tersimpan. Selisih besar dari estimasi menunggu supervisor.', 'Weight saved. The large difference from the estimate waits for the supervisor.') : L('Berat tersimpan: ' + dec(res.rcv.weigh.net) + ' kg.', 'Weight saved: ' + dec(res.rcv.weigh.net) + ' kg.'), pend ? 'warn' : 'ok'); }, 280);
      }); },
      reweigh: function () { reOpen[A.S.rec] = true; A.rerender(); },
      wcancel: function () { reOpen[A.S.rec] = false; dirty = false; A.rerender(); },
      wrev: function (el) {
        var d = el.getAttribute('data-val'), id = A.S.rec;
        P.reasonDlg({ title: d === 'approve' ? L('Setujui berat', 'Approve the weight') : L('Minta timbang ulang', 'Ask for a re-weigh'), label: L('Catatan keputusan', 'Decision note'), fn: function (n0) { return E.wdisReview(cx(), id, d, n0); } });
      },
      sdone: function (el) { guard(el, function () {
        var r = E.rcv(A.S.rec), root = document.querySelector('.rs-f'), v = vals(root); if (!r) return;
        var s = v.cats || [], cats = {};
        if (!s.length) { A.toast(L('Pilih minimal satu kelompok cucian.', 'Choose at least one laundry group.'), 'warn'); return; }
        if (s.length === 1) cats[s[0]] = r.weigh.net; else s.forEach(function (k) { var n0 = num(v['gw_' + k]); if (n0 > 0) cats[k] = n0; });
        var res = E.sortDone(cx(), r.id, { cats: cats, flags: v.flags || [] }); if (!res.ok) return P8fail(res);
        dirty = false; A.rerender(); setTimeout(function () { A.toast(L('Sorting selesai: ' + res.lots.length + ' kelompok siap dibatch.', 'Sorting completed: ' + res.lots.length + ' groups ready for a batch.')); }, 280);
      }); },
      bmode: function (el) { bMode[A.S.rec] = el.getAttribute('data-val'); A.rerender(); },
      bcreate: function (el) { guard(el, function () {
        var root = document.querySelector('.rs-f'), v = vals(root), ids = v.lots || [];
        if (!ids.length) { A.toast(L('Pilih cucian untuk batch ini.', 'Choose the laundry for this batch.'), 'warn'); return; }
        var res = E.createBatch(cx(), { lots: ids, mach: v.mach, prog: v.prog, reason: v.breason }); if (!res.ok) return P8fail(res);
        dirty = false; A.go(SCR, res.batch.id, { tab: 'ready' });
        setTimeout(function () { A.toast(L('Batch ' + res.batch.id + ' dibuat · ' + dec(res.batch.kg) + ' kg. Serahkan ke Washing saat siap.', 'Batch ' + res.batch.id + ' created · ' + dec(res.batch.kg) + ' kg. Hand it over to Washing when ready.')); }, 300);
      }); },
      hsend: function (el) { guard(el, function () {
        var v = vals(document.querySelector('.rs-f')), id = A.S.rec;
        var res = E.send(cx(), id, { cond: v.hcond || 'good', note: v.hnote || '' }); if (!res.ok) return P8fail(res);
        A.rerender(); setTimeout(function () { A.toast(L('Diserahkan ke Washing & Drying. Menunggu diterima tim Washing.', 'Handed over to Washing & Drying. Waiting for Washing to accept.')); }, 280);
      }); }
    }
  };
  function bindRefresh() { dirty = true; }
  function acceptNow(id) {
    var res = E.rcvAccept(cx(), id, {}); if (!res.ok) { A.rerender(); return P8fail(res); }
    dirty = false; A.go(SCR, id, { tab: 'rcv' });
    setTimeout(function () { A.toast(L('Penerimaan dikonfirmasi. Lanjut penimbangan.', 'Receiving confirmed. Weigh it next.')); }, 300);
  }
  function P8fail(r) { A.toast(r && r.msg ? r.msg : E.MSG.invalid, 'crit'); return false; }
  // NP §19.5 action safety: one tap = one request. The engine refuses a second identical mutation by stage anyway.
  function guard(el, fn) {
    if (busy) return; busy = true; if (el) { el.disabled = true; el.classList.add('is-busy'); }
    try { fn(); } catch (e) { console.error(e); A.toast(L('Terjadi kesalahan. Coba Lagi.', 'Something went wrong. Try Again.'), 'crit'); }
    setTimeout(function () { busy = false; if (el && document.body.contains(el)) { el.disabled = false; el.classList.remove('is-busy'); } }, 700);
  }
  // NP §19.4 unsaved input protection: leaving the open work with unsaved input asks first.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-rs-nav]'); if (!a || !dirty || A.S.screen !== SCR) return;
    e.preventDefault(); e.stopPropagation();
    var to = a.getAttribute('href');
    dlg({ title: L('Perubahan belum disimpan', 'Unsaved changes'), icon: 'arrow', ok: L('Tinggalkan', 'Leave'), body: '<p>' + t(L('Input di pekerjaan ini belum disimpan dan akan hilang. Tetap pindah?', 'The input on this work is not saved and will be lost. Leave anyway?')) + '</p>',
      onOk: function () { dirty = false; location.hash = to; return true; } });
  }, true);
})();
