/* MedSetu data layer.
   live mode: Supabase REST + RPC functions (see supabase/schema.sql)
   demo mode: the same functions, run in the browser on built-in data saved to localStorage */
window.MS_API = (function () {
  const C = window.MS_CONFIG || {};
  let mode = 'demo';
  const cat = { products: [], labs: [], doctors: [], areas: [], coupons: [] };

  /* ---------- live (Supabase) ---------- */
  async function rest(path, opt) {
    opt = opt || {};
    const h = { apikey: C.SUPABASE_KEY, 'Content-Type': 'application/json' };
    if (!String(C.SUPABASE_KEY).startsWith('sb_')) h.Authorization = 'Bearer ' + C.SUPABASE_KEY;
    const r = await fetch(C.SUPABASE_URL.replace(/\/$/, '') + path, Object.assign({}, opt, { headers: Object.assign(h, opt.headers || {}) }));
    const txt = await r.text();
    let d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = txt; }
    if (!r.ok) throw new Error((d && d.message) || 'request_failed');
    return d;
  }
  const rpc = (fn, args) => rest('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args || {}) });
  const num = id => parseInt(String(id).replace(/\D/g, ''), 10) || 0;

  /* ---------- demo (browser) ---------- */
  const KEY = 'medsetu_demo_db_v1';
  let db = null;
  function loadDb() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    const D = window.MS_DEMO;
    if (!db) {
      db = { stock: {}, price: {}, orders: [], chemists: D.chemists.map(c => Object.assign({}, c)), apps: [], sessions: {}, seq: 1001 };
      D.products.forEach(p => { db.stock[p.id] = p.stock; });
      seedDemoOrders();
    }
  }
  function saveDb() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } }
  function seedDemoOrders() {
    const people = [['Ramesh Yadav', '9415001122', 'Civil Lines', '211001'], ['Sunita Devi', '9415223344', 'Phulpur', '212402'], ['Mohd. Arif', '9839556677', 'Naini', '211008'],
      ['Priya Srivastava', '9450778899', 'Pratapgarh', '230001'], ['Vikas Maurya', '9792112233', 'Lanka, Varanasi', '221005'], ['Anjali Pandey', '9918445566', 'Mirzapur', '231001']];
    const picks = [['p3', 'p1'], ['p12', 'p20'], ['p5', 'p13'], ['p10', 'p11'], ['p7', 'p2'], ['p21', 'p14']];
    people.forEach((pp, i) => {
      const items = picks[i].map(id => ({ id, kind: 'med', qty: 1 + (i % 2) }));
      try {
        const o = demoPlace({ name: pp[0], mobile: pp[1], address: pp[2], city: '', pincode: pp[3], payment: i % 2 ? 'UPI on delivery' : 'Cash on delivery', items, rx_image: 'demo', rx_name: 'prescription.jpg', source: i % 3 ? 'App' : 'WhatsApp' }, true);
        const ord = db.orders.find(x => x.id === o.id); ord.created_at = new Date(Date.now() - (i * 7 + 1) * 3600e3).toISOString();
        if (i >= 2) ord.status = ['Packed', 'Out for delivery', 'Delivered', 'Verified'][i - 2];
      } catch (e) { }
    });
  }
  const P = id => {
    const p = window.MS_DEMO.products.find(x => x.id === id); if (!p) return null;
    return Object.assign({}, p, { stock: db.stock[id], price: db.price[id] || p.price });
  };
  function err(code) { throw new Error(code); }
  function demoPlace(p, seeding) {
    if (!String(p.name || '').trim() || !String(p.address || '').trim()) err('missing_details');
    if (!/^[6-9]\d{9}$/.test(p.mobile)) err('invalid_mobile');
    const area = window.MS_DEMO.areas.find(a => a.prefix === String(p.pincode).slice(0, 3));
    if (!/^[1-9]\d{5}$/.test(p.pincode) || !area) err('area_not_served');
    if (!p.items || !p.items.length) err('empty_cart');
    let sub = 0, mrp = 0, rx = false, med = false; const items = [];
    p.items.forEach(it => {
      const q = Math.max(1, Math.min(20, it.qty || 1));
      if (it.kind === 'med') {
        const pr = P(it.id); if (!pr) err('unknown_item'); if (pr.stock < q) err('out_of_stock:' + pr.name);
        sub += pr.price * q; mrp += pr.mrp * q; med = true; if (pr.rx) rx = true;
        items.push({ item_id: pr.id, kind: 'med', name: pr.name, qty: q, price: pr.price, mrp: pr.mrp, rx: pr.rx, meta: {} });
      } else if (it.kind === 'lab') {
        const l = window.MS_DEMO.labs.find(x => x.id === it.id); if (!l) err('unknown_item');
        sub += l.price; mrp += l.mrp; items.push({ item_id: l.id, kind: 'lab', name: l.name, qty: 1, price: l.price, mrp: l.mrp, rx: false, meta: it.meta || {} });
      } else {
        const d = window.MS_DEMO.doctors.find(x => x.id === it.id); if (!d) err('unknown_item');
        sub += d.fee; mrp += d.fee; items.push({ item_id: d.id, kind: 'doc', name: d.name + ' (' + d.specialty + ')', qty: 1, price: d.fee, mrp: d.fee, rx: false, meta: it.meta || {} });
      }
    });
    if (rx && !p.rx_image) err('rx_required');
    let code = (p.coupon || '').trim().toUpperCase() || null, disc = 0;
    const c = code && window.MS_DEMO.coupons.find(x => x.code === code);
    if (c && sub >= c.min_order) disc = Math.min(c.max_off, Math.round(sub * c.pct)); else code = null;
    const fee = med && sub < (C.FREE_DELIVERY_ABOVE || 499) ? (C.DELIVERY_FEE || 49) : 0;
    const total = Math.max(0, sub - disc + fee), status = rx ? 'Rx pending' : 'Placed';
    const d = new Date(), id = 'MS' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + String(db.seq++).padStart(5, '0');
    items.forEach(i => { if (i.kind === 'med') db.stock[i.item_id] -= i.qty; });
    db.orders.unshift({ id, created_at: d.toISOString(), name: p.name.trim(), mobile: p.mobile, address: p.address.trim(), city: p.city || area.district, pincode: p.pincode,
      payment: p.payment || 'Cash on delivery', status, needs_rx: rx, rx_name: p.rx_name || '', rx_image: rx ? p.rx_image : '', subtotal: sub, discount: disc, delivery_fee: fee, total, coupon: code, source: p.source || 'App', items });
    if (!seeding) saveDb();
    return { id, status, subtotal: sub, discount: disc, delivery_fee: fee, total, coupon: code };
  }
  const STAFF = [{ email: 'admin@medsetu.in', pw: 'MedSetu@2026', name: 'MedSetu Admin', role: 'admin' }, { email: 'pharmacist@medsetu.in', pw: 'Pharma@2026', name: 'Duty Pharmacist', role: 'pharmacist' }];
  function demoStaff(token, roles) {
    const s = db.sessions[token]; if (!s) err('not_authorised');
    if (roles && s.role !== 'admin' && roles.indexOf(s.role) < 0) err('role_not_allowed');
    return s;
  }
  const strip = o => { const x = Object.assign({}, o); delete x.rx_image; return x; };
  const demo = {
    place_order: p => demoPlace(p),
    track_orders: ({ p_mobile }) => db.orders.filter(o => o.mobile === p_mobile).map(strip),
    partner_apply: ({ p }) => {
      if (['chemist', 'doctor'].indexOf(p.kind) < 0) err('invalid_kind'); if (!/^[6-9]\d{9}$/.test(p.phone)) err('invalid_mobile');
      if (!String(p.name || '').trim() || !String(p.place || '').trim()) err('missing_details');
      const a = Object.assign({ id: Date.now(), status: 'New', created_at: new Date().toISOString() }, p); db.apps.unshift(a); saveDb(); return { id: a.id };
    },
    staff_login: ({ p_email, p_password }) => {
      const s = STAFF.find(x => x.email === String(p_email).trim().toLowerCase() && x.pw === p_password); if (!s) err('invalid_login');
      const t = 'demo-' + Math.random().toString(36).slice(2); db.sessions[t] = { name: s.name, role: s.role }; saveDb(); return { token: t, name: s.name, role: s.role };
    },
    admin_dashboard: ({ p_token }) => {
      demoStaff(p_token); const O = db.orders, now = Date.now();
      const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { day: d.toLocaleDateString('en-IN', { weekday: 'short' }), n: O.filter(o => new Date(o.created_at).toDateString() === d.toDateString()).length }; });
      const by = {}; O.forEach(o => { by[o.city] = (by[o.city] || 0) + 1; });
      return { orders_24h: O.filter(o => now - new Date(o.created_at) < 864e5).length, value_open: O.filter(o => ['Delivered', 'Cancelled', 'Rx rejected'].indexOf(o.status) < 0).reduce((s, o) => s + o.total, 0),
        rx_pending: O.filter(o => o.status === 'Rx pending').length, chemists_active: db.chemists.filter(c => c.status === 'Active').length,
        low_stock: window.MS_DEMO.products.filter(p => db.stock[p.id] <= 10).length, by_day: days, by_city: Object.entries(by).map(([city, n]) => ({ city, n })).sort((a, b) => b.n - a.n) };
    },
    admin_orders: ({ p_token }) => { demoStaff(p_token); return db.orders.map(strip); },
    admin_rx_queue: ({ p_token }) => { demoStaff(p_token, ['pharmacist']); return db.orders.filter(o => o.status === 'Rx pending').slice().reverse(); },
    admin_set_status: ({ p_token, p_order, p_status }) => {
      demoStaff(p_token, ['Verified', 'Rx rejected'].indexOf(p_status) >= 0 ? ['pharmacist'] : ['pharmacist', 'ops']);
      const o = db.orders.find(x => x.id === p_order); if (!o) err('unknown_order');
      if (o.status === 'Rx pending' && ['Verified', 'Rx rejected', 'Cancelled'].indexOf(p_status) < 0) err('rx_check_first');
      if (['Cancelled', 'Rx rejected'].indexOf(p_status) >= 0 && ['Cancelled', 'Rx rejected'].indexOf(o.status) < 0) o.items.forEach(i => { if (i.kind === 'med') db.stock[i.item_id] += i.qty; });
      o.status = p_status; saveDb(); return { id: o.id, status: o.status };
    },
    admin_products: ({ p_token }) => { demoStaff(p_token); return window.MS_DEMO.products.map(p => P(p.id)); },
    admin_update_product: ({ p_token, p_id, p_price, p_stock }) => {
      demoStaff(p_token, ['ops']); const p = P(p_id); if (!p) err('unknown_item');
      db.price[p_id] = Math.min(p.mrp, Math.max(1, Math.round(p_price))); db.stock[p_id] = Math.max(0, Math.round(p_stock)); saveDb(); return P(p_id);
    },
    admin_chemists: ({ p_token }) => { demoStaff(p_token); return db.chemists; },
    admin_save_chemist: ({ p_token, p }) => {
      demoStaff(p_token, ['distribution']);
      if (!p.id) { const c = { id: 'C' + (10101 + db.chemists.length), name: p.name, village: p.village, district: p.district, phone: p.phone || '', credit_limit: 100000, status: 'Onboarding', month_purchases: 0 }; db.chemists.push(c); saveDb(); return c; }
      const c = db.chemists.find(x => x.id === p.id); c.status = p.status || c.status; saveDb(); return c;
    },
    admin_chemist_supply: ({ p_token, p_chemist, p_amount }) => {
      demoStaff(p_token, ['distribution']); const c = db.chemists.find(x => x.id === p_chemist);
      if (!c || c.status !== 'Active') err('chemist_not_active'); c.month_purchases += p_amount; saveDb(); return { ok: true };
    },
    admin_applications: ({ p_token }) => { demoStaff(p_token); return db.apps; },
    admin_set_application: ({ p_token, p_id, p_status }) => {
      demoStaff(p_token, ['distribution']); const a = db.apps.find(x => x.id === p_id); if (!a) err('unknown_application');
      a.status = p_status; if (p_status === 'Approved' && a.kind === 'chemist') db.chemists.push({ id: 'C' + (10101 + db.chemists.length), name: a.name, village: a.place, district: a.district, phone: a.phone, credit_limit: 100000, status: 'Onboarding', month_purchases: 0 });
      saveDb(); return a;
    }
  };

  async function call(fn, args) {
    if (mode === 'live') return rpc(fn, args);
    await new Promise(r => setTimeout(r, 120));
    return demo[fn](args);
  }

  return {
    get mode() { return mode; },
    cat,
    async init() {
      if (C.SUPABASE_URL && C.SUPABASE_KEY && !C.FORCE_DEMO) {
        try {
          const [p, l, d, a] = await Promise.all([rest('/rest/v1/products?select=*'), rest('/rest/v1/lab_tests?select=*'), rest('/rest/v1/doctors?select=*'), rest('/rest/v1/service_areas?select=*')]);
          cat.products = p.sort((x, y) => num(x.id) - num(y.id)).map(x => Object.assign(x, { mrp: +x.mrp, price: +x.price }));
          cat.labs = l.sort((x, y) => num(x.id) - num(y.id)).map(x => Object.assign(x, { mrp: +x.mrp, price: +x.price }));
          cat.doctors = d.sort((x, y) => num(x.id) - num(y.id)).map(x => Object.assign(x, { fee: +x.fee }));
          cat.areas = a; cat.coupons = window.MS_DEMO.coupons; mode = 'live'; return mode;
        } catch (e) { console.warn('MedSetu: backend not reachable, using demo mode', e); }
      }
      loadDb(); mode = 'demo';
      cat.products = window.MS_DEMO.products.map(p => P(p.id)); cat.labs = window.MS_DEMO.labs; cat.doctors = window.MS_DEMO.doctors;
      cat.areas = window.MS_DEMO.areas; cat.coupons = window.MS_DEMO.coupons;
      return mode;
    },
    async refreshProducts() {
      if (mode === 'live') { const p = await rest('/rest/v1/products?select=*'); cat.products = p.sort((x, y) => num(x.id) - num(y.id)).map(x => Object.assign(x, { mrp: +x.mrp, price: +x.price })); }
      else cat.products = window.MS_DEMO.products.map(p => P(p.id));
    },
    placeOrder: p => call('place_order', mode === 'live' ? { p } : p),
    track: mobile => call('track_orders', { p_mobile: mobile }),
    partnerApply: p => call('partner_apply', { p }),
    staffLogin: (email, pw) => call('staff_login', { p_email: email, p_password: pw }),
    admin: {
      dashboard: t => call('admin_dashboard', { p_token: t }),
      orders: t => call('admin_orders', { p_token: t, p_status: null }),
      rxQueue: t => call('admin_rx_queue', { p_token: t }),
      setStatus: (t, id, s, note) => call('admin_set_status', { p_token: t, p_order: id, p_status: s, p_note: note || null }),
      products: t => call('admin_products', { p_token: t }),
      updateProduct: (t, id, price, stock) => call('admin_update_product', { p_token: t, p_id: id, p_price: price, p_stock: stock }),
      chemists: t => call('admin_chemists', { p_token: t }),
      saveChemist: (t, p) => call('admin_save_chemist', { p_token: t, p }),
      supply: (t, id, amt) => call('admin_chemist_supply', { p_token: t, p_chemist: id, p_amount: amt }),
      applications: t => call('admin_applications', { p_token: t }),
      setApplication: (t, id, s) => call('admin_set_application', { p_token: t, p_id: id, p_status: s })
    }
  };
})();
