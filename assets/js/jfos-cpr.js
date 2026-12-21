/* ==========================================================================
   JFRESH OS — Customer Pickup Request engine (JFCPR) · JF-NP-CUST-MASTER-001 Phase 02
   One Pickup Request — multiple menus — multiple items (CSM-01..28):
   · three menus from the single Menu & Tarif Master (JFPOS catalog = Price List 2026):
     Hospitality Linen Care (pcs), Guest Garment Care (pcs), Signature Kiloan Service (kg);
   · one service (Reguler / One Day / Express, or Signature … Care) per menu, never per item;
   · Signature Kiloan needs a Daftar Cucian (Listing Soil, pcs) and an estimated weight (kg > 0, no minimum);
     the list is for item control only and is never charged per piece;
   · the estimate is priced with the Cashier's own engine (JFPOS.priceFor): customer category, member tier,
     partner special rate (final, no second discount), partner discount, Staff service — nothing new here;
   · a missing tariff is shown as "Harga Belum Tersedia", never Rp0, and blocks the request (CD-15 provisional);
   · the customer never sends a price: the engine prices again on submit (CUST-AC-43).
   Customer identity, category and scope come from the signed-in account (JFCLP.scope + client.pos link).
   Demo engine only: beta never writes to the server (see jfos-site.js); no bag count from the customer.
   ========================================================================== */
(function (root) {
  function L(id, en) { return [id, en === undefined ? id : en]; }
  var M = { version: 'JF-NP-CUST-MASTER-001 · Phase 02' };
  var C, X, CM, LG, CLP, POS;

  M.MENUS = [
    { k: 'linen', n: L('Hospitality Linen Care', 'Hospitality Linen Care'), unit: 'pcs', icon: 'bed', d: L('Linen hotel & villa, dihitung per pcs.', 'Hotel & villa linen, priced per piece.') },
    { k: 'garment', n: L('Guest Garment Care', 'Guest Garment Care'), unit: 'pcs', icon: 'shirt', d: L('Pakaian tamu & pribadi, dihitung per pcs.', 'Guest & personal garments, priced per piece.') },
    { k: 'kiloan', n: L('Signature Kiloan Service', 'Signature Kiloan Service'), unit: 'kg', icon: 'scale', d: L('Cucian kiloan, dihitung per kg. Daftar Cucian wajib diisi.', 'Laundry by weight, priced per kg. A laundry list is required.') }
  ];
  M.MENU = {}; M.MENUS.forEach(function (m) { M.MENU[m.k] = m; });
  M.SPEED_KEYS = ['reg', 'oneday', 'express'];
  M.CATEGORY = {
    // JF-FIX-CUST-003 §05: customer-facing labels follow the Customer Type Master (Direct / Member / Partner / Staff).
    // Internal keys stay as they were. Member tiers (Silver / Gold / Platinum) are a pricing detail, never a category.
    umum: [L('Direct', 'Direct'), 'mute'], member: [L('Member', 'Member'), 'info'], mitra: [L('Partner', 'Partner'), 'ok'],
    staf: [L('Staff', 'Staff'), 'appr'], kontrak: [L('Klien Kontrak', 'Contract Client'), 'info']
  };
  M.MSG = {
    perm: L('Anda tidak memiliki izin untuk membuat pickup.', 'You do not have permission to create a pickup.'),
    nomenu: L('Pilih minimal satu menu layanan.', 'Choose at least one service menu.'),
    speed: L('Pilih jenis pengerjaan untuk menu ini.', 'Choose a service for this menu.'),
    noitem: L('Tambahkan minimal satu item.', 'Add at least one item.'),
    qtyPcs: L('Jumlah harus bilangan bulat lebih dari 0.', 'The quantity must be a whole number above 0.'),
    kg: L('Isi estimasi berat lebih dari 0 kg (kelipatan 0,1 kg).', 'Enter an estimated weight above 0 kg (steps of 0.1 kg).'),
    nosoil: L('Daftar Cucian wajib diisi untuk Signature Kiloan Service.', 'A laundry list is required for Signature Kiloan Service.'),
    item: L('Item tidak tersedia untuk menu ini.', 'This item is not available in this menu.'),
    noprice: L('Harga Belum Tersedia', 'Price Not Available'),
    priceBlock: L('Ada layanan yang harganya belum tersedia. Hubungi tim kami sebelum membuat pickup.', 'A service has no price yet. Contact our team before creating the pickup.'),
    dupKey: L('Permintaan ini sudah tersimpan. Tidak dikirim dua kali.', 'This request is already saved. It was not sent twice.'),
    nolink: L('Akun ini belum terhubung ke data pelanggan.', 'This account is not linked to a customer record yet.'),
    unavail: L('Item atau layanan ini tidak tersedia untuk akun Anda.', 'This item or service is not available for your account.'),
    nomenuAv: L('Menu ini tidak tersedia untuk akun Anda.', 'This menu is not available for your account.')
  };

  M.install = function (C0, X0, CM0, LG0, CLP0, POS0) {
    C = C0; X = X0; CM = CM0; LG = LG0; CLP = CLP0; POS = POS0;
    if (CLP) CLP.CPR = M;
    return M;
  };

  function r0(n) { return Math.round(n); }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function bad(code, m, extra) { return Object.assign({ ok: false, code: code, msg: m || L('Periksa isian yang ditandai.', 'Check the marked fields.') }, extra || {}); }

  /* ---------- Customer profile & category (CUST-AC-02/03/04) ---------- */
  // Category comes from the customer record linked to the signed-in client account; the form never chooses it.
  function prof(ctx) {
    var s = CLP && CLP.scope(ctx); if (!s || !s.client || s.blocked) return null;
    var cl = CM.client(s.cl); if (!cl) return null;
    var pc = cl.pos && POS ? POS.customer(cl.pos) : null, cat, benefit = null, info = null;
    if (pc) {
      cat = pc.type;
      if (cat === 'member') {
        var on = POS.memberActive(pc), tier = POS.D.TIERS[pc.tier];
        benefit = on ? L('Diskon member ' + tier.pct + '% (berlaku sampai ' + pc.until + ')', 'Member discount ' + tier.pct + '% (valid until ' + pc.until + ')')
          : L('Keanggotaan sudah berakhir · harga standar', 'Membership expired · standard price');
      } else if (cat === 'mitra') {
        var pk = POS.categoryOf ? POS.categoryOf(pc) : null;
        benefit = pk && pk.pricing === 'special' ? L('Harga khusus sesuai kesepakatan', 'Special prices as agreed')
          : pk && pk.pricing === 'discount' ? L('Diskon partner ' + pk.pct + '% dari harga standar', 'Partner discount ' + pk.pct + '% off standard prices')
          : L('Harga mitra sesuai kesepakatan' + (pc.disc ? ' · diskon ' + pc.disc + '% untuk tarif standar' : ''), 'Partner prices as agreed' + (pc.disc ? ' · ' + pc.disc + '% off standard tariffs' : ''));
      } else if (cat === 'staf') {
        benefit = POS.staffActive(pc) ? L('Layanan Staff Rp15.000/kg tersedia di Signature Kiloan', 'Staff service Rp15,000/kg available in Signature Kiloan') : L('Status staf tidak aktif · harga umum', 'Staff status inactive · standard price');
      }
    } else {
      cat = cl.type === 'personal' ? 'umum' : 'kontrak';
      if (cat === 'kontrak') info = L('Tarif kontrak khusus belum tercatat di Menu & Tarif Master. Estimasi memakai tarif standar; tagihan tetap mengikuti kontrak Anda.', 'Contract rates are not in the Menu & Tariff Master yet. The estimate uses standard tariffs; billing still follows your contract.');
    }
    // JF-FIX-CUST-004 §22: the label is one of the nine categories of the authenticated customer record
    // (Direct, Member 10/15/20 %, Partner 20/25/30 %, Partner Khusus, Staff). Contract clients keep their own label.
    var c9 = pc && POS.categoryOf ? POS.categoryOf(pc) : (cat === 'umum' && POS && POS.categoryOf ? POS.categoryOf(null) : null);
    return { cl: cl.id, name: cl.n, cat: cat, cat9: c9 ? c9.k : null, catLabel: c9 ? c9.n : M.CATEGORY[cat][0], tone: M.CATEGORY[cat][1], benefit: benefit, info: info, pos: pc ? pc.id : null, posCus: pc };
}
  // Public view: never the raw customer record (it holds partner commission and terms that the customer must not see).
  function pub(pf) { return pf ? { cl: pf.cl, name: pf.name, cat: pf.cat, cat9: pf.cat9, catLabel: pf.catLabel, tone: pf.tone, benefit: pf.benefit, info: pf.info, pos: pf.pos } : null; }
  M.profile = function (ctx) { return pub(prof(ctx)); };

  /* ---------- Pricing through the Cashier engine (CSM-02, CSM-19) ---------- */
  function price(pf, code, speed) {
    var it = POS.item(code); if (!it || !it.active) return null;
    var base = it.rates ? it.rates[speed] : null;
    if (!(base > 0)) return { missing: true, base: null, price: null };
    var r = POS.priceFor(pf ? pf.posCus : null, code, speed);
    if (!r.ok) return r.code === 'unavailable' ? { unavail: true, missing: false, base: null, price: null } : null;
    return { missing: false, base: r.base, price: r.price, rule: r.rule, pct: r.pct || 0 };
  }
  M.ruleLabel = function (rule) { return POS.RULES[rule] || POS.RULES.std; };
  function speedLabel(menu, speed) { return menu === 'kiloan' ? L(POS.D.KILOAN.sn[speed], POS.D.KILOAN.sn[speed]) : POS.D.SPEEDS[speed].n; }
  // Duration per service type, stored with each menu of the order (snapshot). Kiloan: Price List 2026 (sheet Kiloan).
  // Linen & garment: D.SPEEDS hours (72 / 24 / 8), confirmed by the Owner on 2026-12-21 (CD-12 closed).
  function slaLabel(menu, speed) {
    if (menu === 'kiloan') return POS.D.KILOAN.est[speed] ? M.durLabel(POS.D.KILOAN.est[speed]) : null;
    var sp = POS.D.SPEEDS[speed], h = sp && sp.h ? sp.h[menu] : null;
    if (!(h > 0)) return null;
    if (speed === 'reg' && h % 24 === 0) return L(h / 24 + ' hari', h / 24 + (h === 24 ? ' day' : ' days'));
    return L('Maks. ' + h + ' jam', 'Max. ' + h + ' hours');
  }
  M.slaFor = function (menu, speed) { return POS ? slaLabel(menu, speed) : null; };
  function soilOk(it) { var el = POS.D.SOIL_ELIGIBLE; return !!it && it.active && !it.legacy && (it.cat === 'linen' || it.cat === 'garment') && (!el || el.indexOf(it.code) >= 0); }

  /* catalog(ctx): what this customer may order, with the price that applies to them. No HPP, no commission, no margin. */
  M.catalog = function (ctx) {
    var pf = prof(ctx); if (!pf) return null;
    // JF-FIX-CUST-005: a Partner Khusus sees only what is SHOW with a valid special price (PSP-18/19/20/38).
    var khusus = !!(pf.posCus && POS.isKhusus && POS.isKhusus(pf.posCus));
    var menus = ['linen', 'garment'].map(function (k) {
      var items = POS.items({ cat: k }).map(function (it) {
        var pr = {}, av = {}; M.SPEED_KEYS.forEach(function (sp) { pr[sp] = price(pf, it.code, sp); av[sp] = !(pr[sp] && pr[sp].unavail); });
        return { code: it.code, n: it.n, unit: it.unit, prices: pr, avail: av };
      });
      var speeds = M.SPEED_KEYS;
      if (khusus) {
        items = items.filter(function (it) { return M.SPEED_KEYS.some(function (sp) { return it.avail[sp]; }); });
        speeds = M.SPEED_KEYS.filter(function (sp) { return items.some(function (it) { return it.avail[sp]; }); });
      }
      return { k: k, n: M.MENU[k].n, unit: 'pcs', speeds: speeds.map(function (sp) { return { k: sp, n: POS.D.SPEEDS[sp].n, sla: slaLabel(k, sp) }; }), items: items, avail: items.length > 0 };
    });
    var kil = POS.item(POS.D.KILOAN.item), svcs = [];
    if (kil && kil.active) M.SPEED_KEYS.forEach(function (sp) { var rt = price(pf, kil.code, sp); if (rt && rt.unavail) return; svcs.push({ key: kil.code + '|' + sp, item: kil.code, speed: sp, n: L(POS.D.KILOAN.sn[sp], POS.D.KILOAN.sn[sp]), sla: slaLabel('kiloan', sp), rate: rt }); });
    var st = POS.item(POS.D.STAFF_ITEM);
    if (st && st.active && pf.posCus && POS.staffActive(pf.posCus)) svcs.push({ key: st.code + '|reg', item: st.code, speed: 'reg', n: L('Layanan Staff', 'Staff Service'), sla: null, rate: price(pf, st.code, 'reg'), staff: true });
    menus.push({ k: 'kiloan', n: M.MENU.kiloan.n, unit: 'kg', services: svcs, avail: svcs.length > 0, soil: POS.items({}).filter(soilOk).map(function (it) { return { code: it.code, n: it.n, cat: it.cat }; }) });
    return { profile: pub(pf), menus: menus, source: POS.D.PRICE_LIST, soilConfigured: !!POS.D.SOIL_ELIGIBLE };
  };

  /* ---------- Quote (CSM-10, CSM-16, CSM-24, CSM-27) ----------
     form.menus = { linen: { on, speed, lines: [{ item, qty }] }, garment: {…}, kiloan: { on, svc: 'SKS-01|reg', kg, soil: [{ item, qty }] } } */
  function merge(lines) {
    var out = [], at = {};
    // Same item twice = one line; with a service type per line (l.speed) the key is item + type.
    (lines || []).forEach(function (l) { if (!l || !l.item) return; var q = Number(l.qty), key = l.item + '|' + (l.speed || ''); if (at[key] != null) { out[at[key]].qty += q; return; } at[key] = out.length; var x = { item: l.item, qty: q }; if (l.speed) x.speed = l.speed; out.push(x); });
    return out;
  }
  function isPcs(q) { return q > 0 && q % 1 === 0 && q <= 9999; }
  M.quote = function (ctx, form) {
    var pf = prof(ctx); if (!pf) return bad('perm', M.MSG.perm);
    var f = (form && form.menus) || {}, errors = {}, menus = [];
    var tot = { phys: 0, pcsBill: 0, kgBill: 0, gross: 0, total: 0, discount: 0, complete: true, menus: 0 };
    var cat0 = M.catalog(ctx);
    /* Owner 2026-12-21 (NP-JFRESH-CUST-ORDER-DETAIL-001): one menu may hold several service types in the same request.
       Each line may carry its own speed (l.speed); a line without one uses the menu speed (m.speed), as before.
       The quote returns one menu entry per (menu, service type), so every type keeps its own price, duration and
       subtotal. Error keys keep the line index of the merged list (same as before when every line uses m.speed). */
    ['linen', 'garment'].forEach(function (k) {
      var m = f[k]; if (!m || !m.on) return;
      tot.menus++;
      var cm0 = cat0 && cat0.menus.filter(function (x) { return x.k === k; })[0];
      if (cm0 && !cm0.avail) errors[k + '.menu'] = M.MSG.nomenuAv;
      var sp0 = m.speed; if (M.SPEED_KEYS.indexOf(sp0) < 0) sp0 = null;
      var raw = (m.lines || []).map(function (l) { return l ? { item: l.item, qty: l.qty, speed: M.SPEED_KEYS.indexOf(l.speed) >= 0 ? l.speed : sp0 } : l; });
      var lines = merge(raw);
      if (!lines.length) { errors[k + '.lines'] = M.MSG.noitem; if (!sp0) errors[k + '.speed'] = M.MSG.speed; }
      var groups = {};
      lines.forEach(function (l, i) {
        var sp = l.speed;
        if (!sp) { errors[k + '.speed'] = M.MSG.speed; }
        var it = POS.item(l.item);
        if (!it || !it.active || it.legacy || it.cat !== k) { errors[k + '.item.' + i] = M.MSG.item; return; }
        if (!isPcs(l.qty)) errors[k + '.qty.' + i] = M.MSG.qtyPcs;
        var pr = sp ? price(pf, it.code, sp) : null;
        if (pr && pr.unavail) { errors[k + '.item.' + i] = M.MSG.unavail; pr = null; }
        var miss = !pr || pr.missing;
        var qty = isPcs(l.qty) ? l.qty : 0, g = sp || '_';
        groups[g] = groups[g] || { lines: [], missing: false };
        if (miss) groups[g].missing = true;
        groups[g].lines.push({ item: it.code, n: it.n, qty: qty, unit: 'pcs', base: miss ? null : pr.base, price: miss ? null : pr.price, rule: miss ? null : pr.rule, pct: miss ? 0 : pr.pct,
          gross: miss ? null : r0(pr.base * qty), amount: miss ? null : r0(pr.price * qty), idx: i });
      });
      var order = M.SPEED_KEYS.concat(['_']).filter(function (g) { return groups[g]; });
      if (!order.length) order = [sp0 || '_'], groups[order[0]] = { lines: [], missing: false };
      order.forEach(function (g) {
        var out = groups[g].lines, missing = groups[g].missing, sp = g === '_' ? null : g;
        var pcs = out.reduce(function (a, l) { return a + l.qty; }, 0);
        var gross = missing ? null : out.reduce(function (a, l) { return a + l.gross; }, 0), sub = missing ? null : out.reduce(function (a, l) { return a + l.amount; }, 0);
        menus.push({ k: k, n: M.MENU[k].n, unit: 'pcs', speed: sp, svcName: sp ? speedLabel(k, sp) : null, sla: sp ? slaLabel(k, sp) : null, lines: out, pcs: pcs, gross: gross, sub: sub, missing: missing });
        tot.phys += pcs; tot.pcsBill += pcs;
        if (missing) tot.complete = false; else { tot.gross += gross; tot.total += sub; }
      });
    });
    var km = f.kiloan;
    if (km && km.on) {
      tot.menus++;
      var key = String(km.svc || ''), a = key.split('|'), svcOk = false, svcItem = null, sp2 = a[1];
      var cat = M.catalog(ctx), svc = cat ? cat.menus[2].services.filter(function (x) { return x.key === key; })[0] : null;
      if (svc) { svcOk = true; svcItem = svc.item; } else errors['kiloan.svc'] = M.MSG.speed;
      var kg = Number(km.kg), kgOk = kg > 0 && kg <= 2000 && Math.abs(Math.round(kg * 10) - kg * 10) < 1e-9;
      if (!kgOk) errors['kiloan.kg'] = M.MSG.kg;
      var soil = merge(km.soil), soilOut = [];
      if (!soil.length) errors['kiloan.soil'] = M.MSG.nosoil;
      soil.forEach(function (l, i) {
        var it = POS.item(l.item);
        if (!soilOk(it)) { errors['kiloan.soilItem.' + i] = M.MSG.item; return; }
        if (!isPcs(l.qty)) errors['kiloan.soilQty.' + i] = M.MSG.qtyPcs;
        soilOut.push({ item: it.code, n: it.n, qty: isPcs(l.qty) ? l.qty : 0, unit: 'pcs' });   // never priced (CUST-AC-31)
      });
      var pr2 = svcOk ? price(pf, svcItem, sp2) : null, miss2 = !svcOk || !pr2 || pr2.missing, kgv = kgOk ? kg : 0;
      var soilPcs = soilOut.reduce(function (a2, l) { return a2 + l.qty; }, 0);
      var m2 = { k: 'kiloan', n: M.MENU.kiloan.n, unit: 'kg', svc: svcOk ? key : null, item: svcItem, speed: svcOk ? sp2 : null, svcName: svc ? svc.n : null, sla: svc ? svc.sla : null, staff: !!(svc && svc.staff),
        kg: kgv, rate: miss2 ? null : pr2.price, base: miss2 ? null : pr2.base, rule: miss2 ? null : pr2.rule, pct: miss2 ? 0 : pr2.pct, soil: soilOut, pcs: soilPcs,
        gross: miss2 ? null : r0(pr2.base * kgv), sub: miss2 ? null : r0(pr2.price * kgv), missing: svcOk && miss2 };
      menus.push(m2);
      tot.phys += soilPcs; tot.kgBill = Math.round(kgv * 10) / 10;
      if (m2.missing || !svcOk) tot.complete = false; else { tot.gross += m2.gross; tot.total += m2.sub; }
    }
    if (!tot.menus) errors.menus = M.MSG.nomenu;
    tot.discount = tot.gross - tot.total;
    if (!tot.complete) { tot.total = null; tot.gross = null; tot.discount = null; }
    return { ok: !Object.keys(errors).length && tot.menus > 0, errors: errors, menus: menus, totals: tot, profile: pub(pf), source: POS.D.PRICE_LIST };
  };

  /* build(ctx, form): validated, re-priced payload for the order (used by JFCLP.requestPickup). Never trusts form prices. */
  M.build = function (ctx, form) {
    var q = M.quote(ctx, form); if (!q.ok && q.code === 'perm') return q;
    if (!q.ok) return bad('invalid', null, { errors: q.errors, quote: q });
    if (!q.totals.complete) return bad('noprice', M.MSG.priceBlock, { errors: { menus: M.MSG.priceBlock }, quote: q });
    var menus = q.menus.map(function (m) {
      var x = { menu: m.k, speed: m.speed, svcName: m.svcName, sla: m.sla, unit: m.unit, sub: m.sub, gross: m.gross };
      if (m.k === 'kiloan') { x.item = m.item; x.svc = m.svc; x.kg = m.kg; x.rate = m.rate; x.base = m.base; x.rule = m.rule; x.pct = m.pct; x.staff = m.staff; x.soil = m.soil.map(function (l) { return { item: l.item, n: l.n, qty: l.qty, unit: 'pcs' }; }); x.pcs = m.pcs; }
      else x.lines = m.lines.map(function (l) { return { item: l.item, n: l.n, qty: l.qty, unit: 'pcs', base: l.base, price: l.price, rule: l.rule, pct: l.pct, amount: l.amount }; });
      return x;
    });
    var kinds = menus.map(function (m) { return m.menu; }).filter(function (k, i, a) { return a.indexOf(k) === i; });
    var cat = kinds.length === 1 && kinds[0] !== 'kiloan' ? kinds[0] : 'mixed';
    var pri = menus.some(function (m) { return m.speed === 'express'; }) ? 'express' : 'normal';
    var kil = menus.filter(function (m) { return m.menu === 'kiloan'; })[0];
    var est = { phys: q.totals.phys, pcsBill: q.totals.pcsBill, kgBill: q.totals.kgBill, gross: q.totals.gross, discount: q.totals.discount, total: q.totals.total, category: q.profile.cat, cat9: q.profile.cat9 || null, pos: q.profile.pos, source: q.source, at: CLP.nowS() };
    return { ok: true, menus: menus, est: est, cat: cat, pri: pri, kg: kil ? kil.kg : null, quote: q };
  };

  /* Short text for lists and Production cards: "Linen 7 pcs · One Day | Kiloan 5 kg (8 pcs) · Signature Regular Care". */
  M.summary = function (menus) {
    return (menus || []).map(function (m) {
      var n = M.MENU[m.menu] ? M.MENU[m.menu].n : L(m.menu, m.menu), sv = m.svcName ? (Array.isArray(m.svcName) ? m.svcName : L(m.svcName, m.svcName)) : null;
      var q = m.menu === 'kiloan' ? m.kg + ' kg · ' + (m.pcs || 0) + ' pcs' : (m.lines || []).reduce(function (a, l) { return a + l.qty; }, 0) + ' pcs';
      return { menu: m.menu, n: n, qty: q, svc: sv };
    });
  };

  /* ---------- Display helpers (NP-JFRESH-CUST-ORDER-DETAIL-001) — presentation only, no data is changed ----------
     Price List 2026 keeps item names as "English / Indonesia" in one string (master data, untouched). The Order
     Detail shows one name in the active language: [ID, EN] = [everything after the first " / ", the first part].
     NAME_FIX covers master names whose first part holds two English words. A name without " / " has no
     translation yet: it is shown as it is in both languages (fallback, reported in the implementation report). */
  M.NAME_FIX = { 'GGC-21': ['Celana Panjang Formal', 'Trousers / Slacks'] };
  M.itemLabel = function (code, n) {
    var IN = POS && POS.D && POS.D.ITEM_NAMES;
    if (code && IN && IN[code]) return IN[code].slice();   // master ID / EN columns (preferred)
    if (code && M.NAME_FIX[code]) return M.NAME_FIX[code].slice();
    var s = String(n == null ? '' : n), i = s.indexOf(' / ');
    if (i < 0) return [s, s];
    return [s.slice(i + 3).trim(), s.slice(0, i).trim()];
  };
  M.hasTranslation = function (code, n) { return !!(code && ((POS && POS.D && POS.D.ITEM_NAMES && POS.D.ITEM_NAMES[code]) || M.NAME_FIX[code])) || String(n || '').indexOf(' / ') >= 0; };
  // Service type (Tipe Pengerjaan) of a menu line: key, labels and the visual tone/icon used by the Order Detail.
  M.SPEED_VIEW = {
    reg: { k: 'reg', n: L('Reguler', 'Regular'), icon: 'clock' },
    oneday: { k: 'oneday', n: L('Satu Hari', 'One Day'), icon: 'clock' },
    express: { k: 'express', n: L('Ekspres', 'Express'), icon: 'zap' }
  };
  M.MENU_DESC = {
    linen: L('Perawatan Linen · Per Satuan', 'Linen Care · Per Piece'),
    garment: L('Perawatan Pakaian · Per Satuan', 'Garment Care · Per Piece'),
    kiloan: L('Laundry Kiloan · Per Kilogram', 'Laundry by Weight · Per Kilogram')
  };
  /* Duration text from the order's own snapshot (m.sla, e.g. "2 Days", "≤24 Hours", "4–6 Hours" from Price List 2026).
     Returns null when the snapshot has none (never invented). Unknown wording is shown as stored. */
  M.durLabel = function (sla) {
    if (Array.isArray(sla) && sla[0] && sla[1] && sla[0] !== sla[1]) return sla.slice();   // already a language pair
    var s = Array.isArray(sla) ? sla[1] || sla[0] : sla; if (s == null || String(s).trim() === '') return null;
    s = String(s).trim();
    var m = /^(\d+)\s*Days?$/i.exec(s); if (m) return L(m[1] + ' hari', m[1] + (m[1] === '1' ? ' day' : ' days'));
    m = /^(?:≤|<=)\s*(\d+)\s*Hours?$/i.exec(s); if (m) return L('Maks. ' + m[1] + ' jam', 'Max. ' + m[1] + ' hours');
    m = /^(\d+)\s*[–-]\s*(\d+)\s*Hours?$/i.exec(s); if (m) return L(m[1] + '–' + m[2] + ' jam', m[1] + '–' + m[2] + ' hours');
    m = /^(\d+)\s*Hours?$/i.exec(s); if (m) return L(m[1] + ' jam', m[1] + ' hours');
    return L(s, s);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFCPR = M;
})(typeof window !== 'undefined' ? window : this);
