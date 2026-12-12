/* ==========================================================================
   JFRESH OS — Customer Registration & Activation (JF-FIX-CUST-004 · JF-NP-CUST-002, CRA-01..28)
   Engine JFCRA. Beta / demo only: no server, no WhatsApp, no OTP gateway, no HG Core.

   · Direct self-registration (CRA §06–§08): name, WhatsApp number, optional email, password, consent.
     A verification code is placed in the demo message box (never sent outside the browser). After the code is
     confirmed the engine creates, in one step, the access account (Customer Portal only), the Customer Master
     client (JFCOMM, CL-xx) and the Cashier customer (JFPOS, CUS-xxxx, category Direct, 0 %).
     The form cannot choose a category, a discount or a portal. Duplicates (WhatsApp / email already used by an
     account, a customer or a contact) are refused and sent to account recovery; nothing is linked by name.
   · Partner Organization (CRA §10–§13): an authorized Admin (existing permission pos.price.edit) creates or links
     ONE Customer Master organization for a partner, then manages its personal PIC accounts with the existing
     client roles and property scope (JFCLP). Adding a PIC never creates a new organization.
   · Staff automatic activation (CRA §16–§20) is ON HOLD (Aji, 2026-12-12: "Lanjut tanpa Staff otomatis"):
     there is no authoritative employee eligibility source (HG Core) yet, so nothing here activates Staff.

   Like every engine of this prototype, each rule here is what the backend must enforce; a real build repeats
   these checks on the server.
   ========================================================================== */
(function (root) {
  function L(a, b) { return [a, b === undefined ? a : b]; }
  var M = { version: 'JF-FIX-CUST-004 v1.0' }, X, CM, CLP, POS;

  M.POLICY = {
    codeTtl: 15 * 60e3,          // verification code lifetime (demo)
    maxTries: 5,                 // wrong codes before the registration must start again
    consent: 'TBC-2026-12',      // version of the Terms & Privacy text the customer accepted (text itself is TBC, CRA-D12)
    outlet: 'PL-01'              // default outlet of a self-registered Direct customer (demo)
  };
  M.MSG = {
    n: L('Isi nama lengkap (minimal 2 huruf).', 'Enter your full name (at least 2 letters).'),
    wa: L('Isi nomor WhatsApp yang benar, mis. 0812xxxxxxx.', 'Enter a valid WhatsApp number, e.g. 0812xxxxxxx.'),
    email: L('Format email belum benar.', 'The email format is not valid.'),
    consent: L('Setujui Syarat & Ketentuan dan Kebijakan Privasi untuk melanjutkan.', 'Accept the Terms and the Privacy Policy to continue.'),
    dup: L('Nomor WhatsApp atau email ini sudah terdaftar. Silakan masuk, atau gunakan Lupa Password.', 'This WhatsApp number or email is already registered. Please sign in, or use Forgot Password.'),
    code: L('Kode verifikasi belum benar.', 'The verification code is not correct.'),
    expired: L('Kode verifikasi sudah tidak berlaku. Minta kode baru.', 'The verification code has expired. Request a new code.'),
    tries: L('Terlalu banyak percobaan. Silakan daftar ulang.', 'Too many attempts. Please register again.'),
    notfound: L('Pendaftaran tidak ditemukan. Silakan daftar ulang.', 'Registration not found. Please register again.'),
    perm: L('Anda tidak memiliki izin untuk tindakan ini.', 'You do not have permission for this action.'),
    cloud: L('Pendaftaran akun hanya tersedia di Beta (demo).', 'Account registration is only available on Beta (demo).')
  };

  /* ---------- Store (browser: localStorage · node: memory) ---------- */
  var KEY = 'jfos-cra-v1', mem = {}, S = null, ls = null, clock = function () { return Date.now(); };
  try { ls = root.localStorage || null; if (ls) { ls.setItem('__jfcra', '1'); ls.removeItem('__jfcra'); } } catch (e) { ls = null; }
  function load() {
    if (S) return S;
    try { var raw = ls ? ls.getItem(KEY) : mem[KEY]; S = raw ? JSON.parse(raw) : null; } catch (e) { S = null; }
    if (!S || S.v !== 1) S = { v: 1, seq: 0, regs: [], log: [] };
    return S;
  }
  function save() { try { var raw = JSON.stringify(S); if (ls) ls.setItem(KEY, raw); else mem[KEY] = raw; } catch (e) {} }
  M._reset = function () { S = { v: 1, seq: 0, regs: [], log: [] }; save(); };
  M._clock = function (fn) { clock = fn || function () { return Date.now(); }; };
  M.state = function () { return load(); };

  function str(v) { return String(v == null ? '' : v).trim(); }
  function bad(code, msg, extra) { return Object.assign({ ok: false, code: code, msg: msg || L('Periksa isian yang ditandai.', 'Check the marked fields.') }, extra || {}); }
  function can(ctx, p) { return !!(ctx && ctx.perms && ctx.perms.indexOf(p) >= 0); }
  function normWa(w) { var x = String(w || '').replace(/[^\d]/g, ''); if (x.indexOf('62') === 0) x = '0' + x.slice(2); return x; }
  function isCloud() { return !!(X && X.isCloud && X.isCloud()); }
  function log(ev, o) { var s = load(); s.log.unshift(Object.assign({ at: clock(), ev: ev }, o || {})); if (s.log.length > 200) s.log.length = 200; }
  M.log = function () { return load().log.slice(); };

  /* ---------- Duplicate check (CRA §07, CRA-AC-05) ----------
     Across every place a customer identity lives: access accounts, Cashier customers, Customer Master contacts,
     client users and open registrations. Never by name. */
  function waTaken(wa) {
    if (POS && POS.findByWa(wa)) return true;
    if (X && X.USERS.some(function (u) { return u.u === wa || normWa(u.phone) === wa; })) return true;
    if (CM && CM.state && CM.state().contacts.some(function (c) { return normWa(c.wa || c.phone) === wa; })) return true;
    if (CLP && CLP.state && Object.keys(CLP.state().users).some(function (k) { return normWa(CLP.state().users[k].phone) === wa; })) return true;
    return load().regs.some(function (r) { return r.st === 'pending' && r.exp > clock() && r.wa === wa; });
  }
  function emailTaken(em) {
    if (X && X.USERS.some(function (u) { return u.email && u.email.toLowerCase() === em; })) return true;
    if (CM && CM.state && CM.state().contacts.some(function (c) { return String(c.email || '').toLowerCase() === em; })) return true;
    return load().regs.some(function (r) { return r.st === 'pending' && r.exp > clock() && r.email === em; });
  }
  function newCode() { var n = Math.floor(Math.random() * 1e6); return String(n).padStart(6, '0'); }

  /* ---------- Direct self-registration ---------- */
  // register(form) → { ok, reg: { id, to } } · form: { n, wa, email?, p1, p2, consent }
  M.register = function (f) {
    f = f || {};
    if (isCloud()) return bad('cloud', M.MSG.cloud);
    var errors = {}, n = str(f.n), wa = normWa(f.wa), email = str(f.email).toLowerCase();
    if (n.length < 2) errors.n = M.MSG.n;
    if (!/^0\d{8,13}$/.test(wa)) errors.wa = M.MSG.wa;
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = M.MSG.email;
    var pv = X.validatePassword(f.p1, f.p2); if (!pv.ok) errors[pv.field] = X.MSG[pv.code];
    if (f.consent !== true) errors.consent = M.MSG.consent;
    if (Object.keys(errors).length) return bad('invalid', null, { errors: errors });
    if (waTaken(wa) || (email && emailTaken(email))) { log('REG.DUPLICATE', { wa: wa.slice(0, 4) + '…' }); return bad('dup', M.MSG.dup); }
    var s = load(); s.seq += 1;
    var r = { id: 'REG-' + String(s.seq).padStart(4, '0'), at: clock(), n: n, wa: wa, email: email || null, pw: f.p1, consent: { v: M.POLICY.consent, at: clock() },
      code: newCode(), exp: clock() + M.POLICY.codeTtl, tries: 0, st: 'pending' };
    s.regs.unshift(r); if (s.regs.length > 50) s.regs.length = 50;
    log('REG.STARTED', { reg: r.id }); save();
    return { ok: true, reg: { id: r.id, to: wa, exp: r.exp } };
  };
  function reg(id) { return load().regs.filter(function (r) { return r.id === id; })[0] || null; }
  M.pending = function (id) { var r = reg(id); return r && r.st === 'pending' ? { id: r.id, to: r.wa, exp: r.exp, expired: r.exp <= clock() } : null; };
  M.resend = function (id) {
    var r = reg(id); if (!r || r.st !== 'pending') return bad('notfound', M.MSG.notfound);
    r.code = newCode(); r.exp = clock() + M.POLICY.codeTtl; r.tries = 0; log('REG.RESEND', { reg: id }); save();
    return { ok: true, reg: { id: r.id, to: r.wa, exp: r.exp } };
  };
  // Demo message box: the codes are shown inside the demo panel only. Nothing leaves the browser.
  M.demoInbox = function () {
    return load().regs.filter(function (r) { return r.st === 'pending'; }).slice(0, 3).map(function (r) { return { reg: r.id, to: r.wa, code: r.code, live: r.exp > clock() }; });
  };
  function nextNum(list, re, min) { var n = min; list.forEach(function (x) { var m = re.exec(x); if (m && +m[1] > n) n = +m[1]; }); return n + 1; }
  // verify(regId, code) → { ok, uid, u, cl, cus }: creates the account + Customer Master + Cashier customer together.
  M.verify = function (id, code) {
    if (isCloud()) return bad('cloud', M.MSG.cloud);
    var r = reg(id); if (!r || r.st !== 'pending') return bad('notfound', M.MSG.notfound);
    if (r.exp <= clock()) return bad('expired', M.MSG.expired);
    if (str(code) !== r.code) {
      r.tries += 1;
      if (r.tries >= M.POLICY.maxTries) { r.st = 'failed'; delete r.pw; log('REG.FAILED', { reg: id }); save(); return bad('tries', M.MSG.tries); }
      save(); return bad('code', M.MSG.code, { errors: { code: M.MSG.code } });
    }
    // Check again: something may have taken the number or email since the code was sent.
    r.st = 'checking';
    var dup = waTaken(r.wa) || (r.email && emailTaken(r.email)); r.st = 'pending';
    if (dup) { r.st = 'failed'; delete r.pw; save(); return bad('dup', M.MSG.dup); }
    // 1 · Cashier customer: Direct, 0 %, standard pricing (JFPOS is the only place a category lives).
    var pc = POS.createDirect({ n: r.n, wa: r.wa, outlet: M.POLICY.outlet }, r.id); if (!pc.ok) { r.st = 'failed'; delete r.pw; save(); return bad('dup', M.MSG.dup); }
    // 2 · Customer Master client + main property + contact (shared master, existing identifiers).
    var cs = CM.state(), today = CM.TODAY;
    var clId = 'CL-' + String(nextNum(cs.clients.map(function (c) { return c.id; }), /^CL-(\d+)$/, 0)).padStart(2, '0');
    var cl = { id: clId, n: r.n, legal: r.n, group: null, type: 'personal', ind: L('Pelanggan pribadi', 'Personal customer'), tax: '', bill: '', addr: '', city: '', status: 'active', start: today, am: null,
      terms: 0, credit: 0, cur: 'IDR', taxable: false, notes: 'Registrasi mandiri ' + r.id, pos: pc.customer.id, src: 'registration' };
    cs.clients.push(cl);
    var ctId = 'CT-' + clId.slice(3) + '1';
    if (cs.contacts.some(function (c) { return c.id === ctId; })) ctId = 'CT-' + clId.slice(3) + 'R' + r.id.slice(-3);
    cs.contacts.push({ id: ctId, n: r.n, pos: 'Pelanggan', dept: '—', cl: clId, level: 'group', scope: 'all', props: [], phone: r.wa, wa: r.wa, email: r.email || '', pref: 'wa',
      roles: ['decision', 'billing', 'payment', 'operational', 'pickup', 'complaint'], active: true, notes: '' });
    var prId = 'PR-' + clId.slice(3) + 'A';
    cs.props.push({ id: prId, n: 'Alamat ' + r.n, cl: clId, type: 'personal', addr: '', city: '', op: ctId, bill: ctId, pick: ctId, cmp: ctId, pickup: L('Sesuai permintaan', 'On request'), delivery: L('Sesuai permintaan', 'On request'),
      billing: 'client', status: 'active', start: today, instr: '', notes: '' });
    CM.save();
    if (CM.audit) CM.audit('CLIENT.CREATE', null, { cl: clId, rec: clId, to: r.n });
    // 3 · Access account: personal, Customer Portal only (client link, no employee), password chosen by the customer.
    var us = CLP.state().users, uid = 'USR-R' + String(nextNum(Object.keys(us).concat(X.USERS.map(function (u) { return u.id; })), /^USR-R(\d+)$/, 0)).padStart(3, '0');
    var cu = { uid: uid, u: r.wa, cl: clId, name: r.n, email: r.email || '', phone: r.wa, pos: 'Pelanggan', role: 'gm', scope: 'all', props: [], st: 'active', start: CLP.today(), end: null,
      grant: [], deny: [], ct: ctId, last: null, by: 'registration', at: CLP.nowS(), hist: [], src: 'registration', reg: r.id };
    us[uid] = cu; CLP._syncX();
    X.admin.setPassword(uid, r.pw, 'Registrasi mandiri', 'registration ' + r.id);
    X.audit('ACC.ACTIVATED', { uid: uid, actor: 'Registrasi mandiri', from: 'baru', to: 'active', reason: 'self-registration ' + r.id });
    CLP.audit('CLIENT.USER_ADD', { uid: uid, name: r.n, client: clId }, { rec: uid, cl: clId, after: { role: cu.role, scope: cu.scope, st: cu.st }, reason: 'Registrasi mandiri ' + r.id });
    r.st = 'done'; r.uid = uid; r.cl = clId; r.cus = pc.customer.id; delete r.pw; delete r.code;
    log('REG.DONE', { reg: r.id, uid: uid, cl: clId, cus: pc.customer.id }); save();
    return { ok: true, uid: uid, u: r.wa, cl: clId, cus: pc.customer.id };
  };

  /* ---------- Partner Organization (Admin) ---------- */
  // The organization of a partner = the Customer Master client whose `pos` link names that partner.
  M.partnerOrg = function (mitraId) { return CM ? CM.state().clients.filter(function (c) { return c.pos === mitraId; })[0] || null : null; };
  M.linkable = function () { return CM ? CM.state().clients.filter(function (c) { return !c.pos && c.status !== 'terminated' && c.type !== 'personal'; }) : []; };
  // linkPartnerOrg(ctx, mitraId, { cl } | { create: true, type }, reason)
  M.linkPartnerOrg = function (ctx, mitraId, f, reason) {
    f = f || {};
    if (!can(ctx, 'pos.price.edit')) return bad('perm', M.MSG.perm);
    var m = POS.customer(mitraId); if (!m || m.type !== 'mitra') return bad('notfound', L('Partner tidak ditemukan.', 'Partner not found.'));
    if (M.partnerOrg(mitraId)) return bad('already', L('Partner ini sudah punya organisasi.', 'This partner already has an organization.'));
    reason = str(reason); if (!reason) return bad('reason', L('Isi alasan.', 'Enter the reason.'), { errors: { reason: L('Alasan wajib diisi.', 'A reason is required.') } });
    var cs = CM.state(), cl;
    if (f.cl) {
      cl = CM.client(f.cl); if (!cl) return bad('notfound', L('Organisasi tidak ditemukan.', 'Organization not found.'));
      if (cl.pos) return bad('taken', L('Organisasi ini sudah terhubung ke pelanggan lain.', 'This organization is already linked to another customer.'));
      if (cl.type === 'personal') return bad('personal', L('Pelanggan pribadi tidak bisa dijadikan organisasi partner.', 'A personal customer cannot become a partner organization.'));
      cl.pos = mitraId;
    } else if (f.create) {
      var type = CM.CLIENT_TYPES[f.type] && f.type !== 'personal' ? f.type : 'other';
      if (cs.clients.some(function (c) { return c.n.toLowerCase() === m.n.toLowerCase(); })) return bad('dup', L('Nama organisasi sudah ada di Customer Master. Pilih "Hubungkan" agar tidak dobel.', 'An organization with this name already exists. Use "Link" to avoid a duplicate.'));
      var id = 'CL-' + String(nextNum(cs.clients.map(function (c) { return c.id; }), /^CL-(\d+)$/, 0)).padStart(2, '0');
      cl = { id: id, n: m.n, legal: m.n, group: null, type: type, ind: CM.CLIENT_TYPES[type], tax: '', bill: '', addr: '', city: '', status: 'active', start: CM.TODAY, am: null, terms: (m.termin && m.termin.kind === 'days') ? m.termin.v : 14,
        credit: 0, cur: 'IDR', taxable: false, notes: 'Organisasi partner ' + mitraId, pos: mitraId, src: 'partner' };
      cs.clients.push(cl);
      cs.props.push({ id: 'PR-' + id.slice(3) + 'A', n: m.n, cl: id, type: type, addr: '', city: '', op: null, bill: null, pick: null, cmp: null, pickup: L('Sesuai permintaan', 'On request'), delivery: L('Sesuai permintaan', 'On request'),
        billing: 'client', status: 'active', start: CM.TODAY, instr: '', notes: '' });
    } else return bad('invalid', L('Pilih organisasi yang ada atau buat baru.', 'Choose an existing organization or create a new one.'));
    CM.save();
    if (CM.audit) CM.audit('CLIENT.PARTNER_LINK', ctx, { cl: cl.id, rec: cl.id, from: null, to: mitraId, reason: reason });
    log('ORG.LINK', { cl: cl.id, mitra: mitraId, by: ctx.uid, created: !f.cl });
    save();
    return { ok: true, org: cl };
  };
  M.orgPics = function (ctx, mitraId) {
    var org = M.partnerOrg(mitraId); if (!org || !CLP.isAdminFor(ctx, org.id)) return null;
    return CLP.clientUsers(ctx, { cl: org.id });
  };

  M.install = function (C0, X0, CM0, CLP0, POS0) {
    X = X0; CM = CM0; CLP = CLP0; POS = POS0;
    if (CLP) CLP.adminOrg = function (cl) { var c = CM && CM.client(cl), p = c && c.pos && POS ? POS.customer(c.pos) : null; return !!(p && p.type === 'mitra'); };
    M.X = X; M.CM = CM; M.CLP = CLP; M.POS = POS;
    return M;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.JFCRA = M;
})(typeof window !== 'undefined' ? window : this);
