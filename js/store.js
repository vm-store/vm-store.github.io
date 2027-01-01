// Datos de la tienda. La tienda solo habla con esta interfaz: detrás puede estar
// la vista previa (claude.ai o navegador) o Supabase en producción.
import { config } from './config.js';
import { products as demoProducts, settings as demoSettings } from '../data/catalog.js';

export const clone = (x) => JSON.parse(JSON.stringify(x));
export const ls = {
  get(k, d) { try { const v = localStorage.getItem('vm.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vm.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
export const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const orderRef = (d = new Date()) => {
  const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', r = crypto.getRandomValues(new Uint8Array(6));
  const p = (n) => String(n).padStart(2, '0');
  return `VM-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-${[...r].map((b) => abc[b % abc.length]).join('')}`;
};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function discountAmount(d, subtotal) {
  if (!d) return 0;
  return round(Math.min(subtotal, d.type === 'percent' ? subtotal * d.value / 100 : d.value));
}
export function shippingFor(settings, net) {
  const s = settings.shipping;
  if (!s) return null;                       // sin configurar: "por confirmar"
  return s.freeFrom != null && net >= s.freeFrom ? 0 : s.flat;
}
const validDiscount = (d, subtotal) => d && d.active && (!d.endsAt || d.endsAt >= today()) && subtotal >= (d.min || 0);

// Comprueba líneas contra un catálogo y calcula el pedido. Precio y stock salen del catálogo, nunca del carrito.
// Anticipo: solo sobre los pares por encargo, después de repartir el descuento.
export const depositFor = (settings, encargo, subtotal, discount) => (encargo && subtotal ? round(encargo * (1 - discount / subtotal) * (settings.encargo?.depositPercent || 0) / 100) : 0);

export function buildOrder({ items, customer, code, deliveryId, payMethod }, products, settings, discounts) {
  const delivery = (settings.delivery || []).find((x) => x.id === deliveryId);
  if (!delivery) throw Object.assign(new Error('Elige cómo quieres recibirlo.'), { code: 'INVALID' });
  if (!(settings.payMethods || []).includes(payMethod)) throw Object.assign(new Error('Elige una forma de pago.'), { code: 'INVALID' });
  const merged = new Map();
  for (const i of items) {
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 10) throw Object.assign(new Error('Cantidad no válida'), { code: 'QTY' });
    const k = [i.productId, i.variantId, i.size].join('|');
    merged.set(k, { ...i, qty: (merged.get(k)?.qty || 0) + i.qty });
  }
  if (!merged.size) throw Object.assign(new Error('El carrito está vacío'), { code: 'EMPTY' });
  const short = [], lines = [];
  for (const i of merged.values()) {
    const p = products.find((x) => x.id === i.productId && x.status === 'active');
    const v = p?.variants.find((x) => x.id === i.variantId);
    const available = v?.stock[i.size] ?? 0, confirm = !!p?.sizesPending && !!v && i.size in v.stock, encargo = !confirm && !!p?.preorder && !!v && i.size in v.stock && available === 0;
    if ((encargo && i.encargo === false) || (!encargo && !confirm && available < i.qty)) short.push({ productId: i.productId, variantId: i.variantId, size: i.size, available });
    else lines.push({ productId: p.id, variantId: v.id, size: i.size, qty: i.qty, name: p.name, brand: p.brand, sku: p.sku, color: v.color, price: p.price, encargo, ...(confirm ? { confirm } : {}) });
  }
  if (short.length) throw Object.assign(new Error('Alguna talla ya no está disponible'), { code: 'STOCK', items: short });
  const subtotal = round(lines.reduce((a, l) => a + l.price * l.qty, 0));
  const d = code ? discounts.find((x) => x.code === code.toUpperCase()) : null;
  const ok = validDiscount(d, subtotal);
  const discount = ok ? discountAmount(d, subtotal) : 0;
  const shipping = shippingFor(settings, subtotal - discount), deposit = depositFor(settings, lines.reduce((a, l) => a + (l.encargo ? l.price * l.qty : 0), 0), subtotal, discount);
  return { ref: orderRef(), createdAt: new Date().toISOString(), status: 'nuevo', customer, items: lines, subtotal, discount, code: ok ? d.code : null, shipping, total: round(subtotal - discount + (shipping || 0)), deposit, delivery: delivery.name, payMethod, channel: 'whatsapp' };
}

// En modo estático (web pública sin base de datos) no se guarda nada aquí: el pedido viaja por WhatsApp.
function createPreviewAdapter(fixed = false) {
  let st = { products: clone(demoProducts), settings: clone(demoSettings), orders: [], discounts: [] };
  const saved = fixed ? null : ls.get('preview', null);
  if (saved?.products) st = { ...st, ...saved };
  let db = null, assets = null, canEdit = false, remote = false, empty = null;
  const listeners = [];
  const persist = () => { if (!remote && !ls.set('preview', st)) throw new Error('No queda espacio en este navegador para guardar. Usa imágenes más ligeras.'); };
  // La primera vez que un editor guarda algo, se copia el catálogo completo a los datos compartidos.
  const share = async () => {
    if (remote || !empty || !canEdit) return;
    db = empty; empty = null;
    for (const p of st.products) await db.doc('products/' + p.id).set(p);
    for (const o of st.orders) await db.doc('orders/' + o.ref).set(o);
    for (const d of st.discounts) await db.doc('discounts/' + d.code).set(d);
    await db.doc('shop/settings').set(st.settings); remote = true;
  };
  const put = async (path, data) => { await share(); if (remote && canEdit) await db.doc(path).set(data); };
  const del = async (path) => { await share(); if (remote && canEdit) await db.doc(path).delete(); };
  const withSold = () => {
    const sold = {};
    for (const o of st.orders) if (['pagado', 'enviado', 'entregado'].includes(o.status)) for (const i of o.items) sold[i.productId] = (sold[i.productId] || 0) + i.qty;
    return st.products.map((p) => ({ ...p, sold: sold[p.id] || 0 }));
  };
  // Datos compartidos de claude.ai: llegan después del primer pintado.
  const ready = (async () => {
    if (fixed || !self.claude?.use) return;
    const [d, a, u] = await Promise.all([self.claude.use('db'), self.claude.use('assets'), self.claude.use('user')]);
    assets = a; canEdit = (await u?.canEdit?.()) ?? false;
    if (!d) return;
    const s = await d.doc('shop/settings').get();
    if (!s.exists) { if (!s.metadata?.fromCache) empty = d; return; }
    db = d; remote = true;
    const all = async (c) => (await db.collection(c).get()).docs.map((x) => clone(x.data()));
    const [products, orders, discounts] = await Promise.all([all('products'), canEdit ? all('orders') : [], canEdit ? all('discounts') : []]);
    st = { products, settings: { ...clone(demoSettings), ...clone(s.data()) }, orders, discounts };
    listeners.forEach((f) => f());
  })().catch((e) => console.warn('Datos compartidos no disponibles', e?.message));

  return {
    onChange: (f) => listeners.push(f),
    async load() { return { products: withSold().filter((p) => p.status === 'active'), settings: clone(st.settings), source: remote ? 'db' : 'local' }; },
    async checkDiscount(code, subtotal) { const d = st.discounts.find((x) => x.code === code.trim().toUpperCase()); return validDiscount(d, subtotal) ? clone(d) : null; },
    async placeOrder(payload) {
      if (fixed) return buildOrder(payload, st.products, st.settings, st.discounts);
      if (remote && canEdit) for (const id of new Set(payload.items.map((i) => i.productId))) {          // relee el stock antes de confirmar
        const s = await db.doc('products/' + id).get(); const k = st.products.findIndex((p) => p.id === id);
        if (s.exists && k >= 0) st.products[k] = clone(s.data());
      }
      if (!remote) { const s = ls.get('preview', null); if (s?.products) st = { ...st, ...s }; }   // otra pestaña pudo vender el último par
      const o = buildOrder(payload, st.products, st.settings, st.discounts);
      for (const l of o.items) if (!l.encargo && !l.confirm) st.products.find((p) => p.id === l.productId).variants.find((v) => v.id === l.variantId).stock[l.size] -= l.qty;
      st.orders.unshift(o);
      if ((remote || empty) && canEdit) { await put('orders/' + o.ref, o); for (const id of new Set(o.items.map((l) => l.productId))) await put('products/' + id, st.products.find((p) => p.id === id)); }
      try { persist(); } catch { /* sin almacenamiento: el pedido sigue en memoria */ } return clone(o);
    },
    async session() { if (fixed) return { canAdmin: false }; await Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]); const inClaude = !!self.claude?.use; return { canAdmin: inClaude ? canEdit : true, preview: true, remote: remote || (!!empty && canEdit) }; },
    async signIn() {}, async signOut() {},
    async adminLoad() { return clone({ ...st, products: withSold() }); },
    async saveProduct(p) { const k = st.products.findIndex((x) => x.id === p.id); const c = clone(p); delete c.sold; k < 0 ? st.products.unshift(c) : st.products[k] = c; await put('products/' + c.id, c); persist(); },
    async deleteProduct(id) { st.products = st.products.filter((p) => p.id !== id); await del('products/' + id); persist(); },
    async saveSettings(s) { st.settings = clone(s); await put('shop/settings', st.settings); persist(); },
    async saveDiscount(d) { st.discounts = [d, ...st.discounts.filter((x) => x.code !== d.code)]; await put('discounts/' + d.code, d); persist(); },
    async deleteDiscount(code) { st.discounts = st.discounts.filter((x) => x.code !== code); await del('discounts/' + code); persist(); },
    async setOrderStatus(ref, status) {
      const o = st.orders.find((x) => x.ref === ref); if (!o || o.status === status) return;
      if (o.status === 'cancelado') throw new Error('Un pedido cancelado no se puede reactivar. Crea uno nuevo.');
      if (status === 'cancelado') for (const l of o.items.filter((x) => !x.encargo && !x.confirm)) { const p = st.products.find((x) => x.id === l.productId), v = p?.variants.find((x) => x.id === l.variantId); if (v) { v.stock[l.size] = (v.stock[l.size] || 0) + l.qty; await put('products/' + p.id, p); } }
      o.status = status; await put('orders/' + ref, o); persist();
    },
    async uploadImage(blob) {
      if (assets && canEdit) return (await assets.upload(blob)).url;
      return new Promise((r, x) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = x; f.readAsDataURL(blob); });
    },
  };
}

export async function createStore() {
  if (config.backend === 'supabase') {
    const { createSupabaseAdapter } = await import('./data-supabase.js');
    return createSupabaseAdapter({ url: config.supabaseUrl, anonKey: config.supabaseAnonKey });
  }
  return createPreviewAdapter(config.backend === 'static');
}
