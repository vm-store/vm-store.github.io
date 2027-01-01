import { config } from './config.js';
import { createStore, ls, round, discountAmount, shippingFor, depositFor } from './store.js';

/* ---------- utilidades ---------- */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PATHS = {
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm4.7 11.2L20.5 20.5', bag: 'M5 8h14l1 12.5H4L5 8Zm3.5 0V7a3.5 3.5 0 0 1 7 0v1', heart: 'M12 20S3.5 15 3.5 8.9A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.3C20.5 15 12 20 12 20Z',
  play: 'M7 4.5v15l12-7.5-12-7.5Z', pause: 'M8 5v14M16 5v14', menu: 'M3 6.5h18M3 12h18M3 17.5h18', x: 'M5 5l14 14M19 5 5 19', left: 'M15 4l-8 8 8 8', right: 'M9 4l8 8-8 8', filter: 'M3 7h18M6.5 12h11M10 17h4', arrow: 'M4 12h15M13 6l6 6-6 6',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const slugify = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const safeUrl = (u) => (/^(https:\/\/|img\/|vid\/|brand\/|\/_blob\/|\/img\/|data:image\/(png|jpe?g|webp|gif|avif);|blob:)/.test(u || '') ? u : '');
export const src = (u, small) => esc(small && /^img\/p\d/.test(u) ? u.replace('.webp', '-s.webp') : safeUrl(u));

const list = (k) => { const v = ls.get(k, []); return Array.isArray(v) ? v.filter((x) => (['cart', 'later'].includes(k) ? x && x.productId && Number.isInteger(x.qty) && x.qty > 0 : typeof x === 'string')) : []; };
export const S = { products: [], settings: null, cart: list('cart'), later: list('later'), favs: list('favs'), seen: list('seen'), code: String(ls.get('code', '') || ''), discount: null, lastOrder: ls.get('order', null) };
export const money = (n) => new Intl.NumberFormat(S.settings.locale, { style: 'currency', currency: S.settings.currency, currencyDisplay: 'narrowSymbol' }).format(n);
export const say = (t) => { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };

export const CATS = { sneakers: 'Sneakers', 'retro-running': 'Retro running', lifestyle: 'Lifestyle', terrace: 'Terrace', basketball: 'Basketball', 'ediciones-especiales': 'Ediciones especiales' };
const CAT_IMG = { 'retro-running': ['img/cat-running.webp', 'Zapatilla negra y plata sobre asfalto mojado'], terrace: ['img/cat-terrace.webp', 'Zapatillas de ante negro sobre un asiento azul de estadio'], basketball: ['img/cat-basket.webp', 'Mano sosteniendo una zapatilla de caña media sobre una cancha roja'], lifestyle: ['img/cat-lifestyle.webp', 'Persona atándose unas zapatillas claras con puntera verde'] };
export const GENDER = { hombre: 'Hombre', mujer: 'Mujer', unisex: 'Unisex' };
export const FAMS = { blanco: '#f1efe8', negro: '#1b1b1c', gris: '#9a9c9e', azul: '#2b4a8f', verde: '#1f5b39', rojo: '#8a2a35', rosa: '#de9ba3', beige: '#d9c7a3', marron: '#7a5233', amarillo: '#e5bd2e', naranja: '#e2702a', multicolor: '#777' };

const glide = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');
/* ---------- rutas ---------- */
// Vista previa: #p-slug · Producción: /p/slug/
export const href = (key) => {
  if (config.routing === 'hash') return '#' + (key || 'inicio');
  if (!key) return '/';
  const m = key.match(/^(p|c|cat|m|info)-(.+)$/);
  return m ? `/${m[1]}/${m[2]}/` : `/${key}/`;
};
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const currentKey = () => {
  if (config.routing === 'hash') { const k = decode(location.hash.slice(1)); return k === 'inicio' ? '' : k; }
  return decode(location.pathname).replace(/^\/|\/$/g, '').replace('/', '-').replace(/\/$/, '');
};
export const go = (key) => { if (config.routing === 'hash') { clicked = true; location.hash = key || 'inicio'; } else { history.pushState(null, '', href(key)); render(true); } };
const a = (key, html, attr = '') => `<a href="${esc(href(key))}" ${attr}>${html}</a>`;

/* ---------- producto: ayudas ---------- */
// Una talla se vende de stock si hay pares; si no, por encargo cuando el producto lo admite.
const MAXQ = 10;
const qtyFor = (p, v, s) => (!v || !(s in v.stock) ? 0 : p.sizesPending ? MAXQ : v.stock[s] > 0 ? Math.min(v.stock[s], MAXQ) : p.preorder ? MAXQ : 0);
const isEnc = (p, v, s) => !p?.sizesPending && !!p?.preorder && v?.stock[s] === 0;
const canBuy = (p, v) => Object.keys(v.stock).some((s) => qtyFor(p, v, s) > 0);
const onlyEnc = (p) => !!p.preorder && !inStock(p);
const sizeMsg = (p, v, s) => (p.sizesPending ? 'En stock. Confirmamos tu talla por WhatsApp antes de que pagues.' : isEnc(p, v, s) ? `Por encargo: llega en un mínimo de ${S.settings.encargo.minDays} días.` : v.stock[s] === 1 ? 'Queda 1 par en stock.' : 'En stock.');
const total = (v) => Object.values(v.stock).reduce((x, y) => x + y, 0);
export const inStock = (p) => !!p.sizesPending || p.variants.some((v) => total(v) > 0);
const find = (id) => S.products.find((p) => p.id === id);
const variant = (p, id) => p.variants.find((v) => v.id === id) || p.variants.find((v) => total(v) > 0) || p.variants.find((v) => canBuy(p, v)) || p.variants[0];
const sizesOf = (v) => Object.keys(v.stock).sort((x, y) => parseFloat(x) - parseFloat(y));
const onSale = (p) => p.compareAt != null && p.compareAt > p.price;
const full = (p) => `${p.brand} ${p.name}`;
const price = (p) => (onSale(p) ? `<span class="price"><span class="vh">Rebajado: </span><span class="now">${money(p.price)}</span><s><span class="vh">Antes: </span>${money(p.compareAt)}</s></span>` : `<span class="price">${money(p.price)}</span>`);
const byNew = (x, y) => String(y.createdAt).localeCompare(String(x.createdAt));
const usedCats = () => Object.keys(CATS).filter((c) => S.products.some((p) => p.category === c));
const usedBrands = () => [...new Set(S.products.map((p) => p.brand))].sort();
const isNew = (p) => (Date.now() - new Date(p.createdAt)) / 864e5 < 30;

function sizeButtons(p, v, sel, cls = '') {
  return sizesOf(v).map((s) => `<button type="button" class="sz ${isEnc(p, v, s) ? 'enc ' : ''}${cls}" data-size="${esc(s)}" ${qtyFor(p, v, s) ? '' : 'disabled'} aria-pressed="${sel === s}" aria-label="Talla ${esc(s)}${p.sizesPending ? ', por confirmar' : isEnc(p, v, s) ? ', por encargo' : qtyFor(p, v, s) ? ', en stock' : ', agotada'}">${esc(s)}</button>`).join('');
}

export function card(p, vid, eager) {
  const v = variant(p, vid), out = !p.variants.some((x) => canBuy(p, x)), buy = canBuy(p, v), fav = S.favs.includes(p.id), im = v.images;
  return `<article class="card ${out ? 'out' : ''}" data-card="${esc(p.id)}" data-v="${esc(v.id)}">
  <div class="ph">${im[0] ? `<img src="${src(im[0], 1)}" alt="${esc(full(p))}, color ${esc(v.color)}" width="600" height="500" ${eager ? '' : 'loading="lazy"'} decoding="async">` : ''}${im[1] ? `<img src="${src(im[1], 1)}" alt="" width="600" height="600" loading="lazy" decoding="async">` : ''}
  ${p.sizesPending ? '<span class="tag">En stock</span>' : p.demo ? '<span class="tag demo">Muestra</span>' : out ? '<span class="tag">Agotado</span>' : onSale(p) ? '<span class="tag sale">Oferta</span>' : onlyEnc(p) ? '<span class="tag enc">Por encargo</span>' : isNew(p) ? '<span class="tag">Nuevo</span>' : ''}
  <button type="button" class="icon fav" data-fav="${esc(p.id)}" aria-pressed="${fav}" aria-label="Guardar ${esc(full(p))} en favoritos">${icon('heart')}</button></div>
  <div class="in"><p class="b">${esc(p.brand)}</p><h3 class="n">${a('p-' + p.slug, esc(p.name))}</h3>
  <div class="row">${price(p)}<div class="sw">${p.variants.length > 1 ? [v, ...p.variants.filter((x) => x !== v)].slice(0, 4).sort((x, y) => p.variants.indexOf(x) - p.variants.indexOf(y)).map((x) => `<button type="button" data-sw="${esc(x.id)}" aria-pressed="${x.id === v.id}" aria-label="Color ${esc(x.color)}" title="${esc(x.color)}"><i style="--a:${esc(x.hex[0])};--b:${esc(x.hex[1] || x.hex[0])}"></i></button>`).join('') + (p.variants.length > 4 ? `<small>+${p.variants.length - 4}</small>` : '') : `<span title="${esc(v.color)}"><i style="--a:${esc(v.hex[0])};--b:${esc(v.hex[1] || v.hex[0])}"></i></span>`}</div></div>
  <button type="button" class="quick" data-quick ${buy ? '' : 'disabled'} aria-expanded="false">${buy ? 'Elegir talla' : 'Agotado en este color'}</button></div></article>`;
}
const rail = (id, title, list, more) => (list.length ? `<section class="sec w" aria-labelledby="${id}-t"><div class="hs"><h2 id="${id}-t">${esc(title)}</h2><div class="r">${more ? a(more[0], esc(more[1]), 'class="link"') : ''}<button type="button" class="icon" data-roll="${id},-1" aria-label="Anteriores">${icon('left')}</button><button type="button" class="icon" data-roll="${id},1" aria-label="Siguientes">${icon('right')}</button></div></div><div class="rail" id="${id}">${list.map((p) => card(p)).join('')}</div></section>` : '');

/* ---------- diálogos ---------- */
export function dialog(html, cls = 'box', label = '') {
  const d = document.createElement('dialog'); d.className = cls; d.innerHTML = html; if (label) d.setAttribute('aria-label', label);
  const back = document.activeElement;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => { const t = $('.toast', d); if (t) ($$('dialog[open]').find((x) => x !== d) || document.body).append(t); d.remove(); if (!$('dialog[open]')) document.documentElement.style.overflow = ''; if (back?.isConnected) back.focus({ preventScroll: true }); });
  document.body.append(d); d.showModal(); document.documentElement.style.overflow = 'hidden'; return d;
}
const closeAll = () => $$('dialog[open]').forEach((d) => d.close());
export const head = (t) => `<div class="dh"><h2>${esc(t)}</h2><button type="button" class="icon" data-close aria-label="Cerrar">${icon('x')}</button></div>`;
export function toast(text, action, fn) {
  $('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.append(text);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { t.remove(); fn(); }; t.append(b); }
  ($('dialog[open]') || document.body).append(t); say(text); setTimeout(() => t.remove(), 4500);
}

/* ---------- carrito ---------- */
const save = () => { ls.set('cart', S.cart); ls.set('later', S.later); ls.set('favs', S.favs); ls.set('seen', S.seen); ls.set('code', S.code); counts(); };
const same = (x, y) => x.productId === y.productId && x.variantId === y.variantId && x.size === y.size;
const lineV = (l) => find(l.productId)?.variants.find((v) => v.id === l.variantId);
const avail = (l) => qtyFor(find(l.productId), lineV(l), l.size);
const lineEnc = (l) => isEnc(find(l.productId), lineV(l), l.size);
function counts() {
  for (const [id, n, one, many] of [['cart', S.cart.reduce((x, l) => x + l.qty, 0), 'artículo', 'artículos'], ['favs', S.favs.filter(find).length, 'favorito', 'favoritos']]) $$(`[data-n="${id}"]`).forEach((e) => { e.innerHTML = n ? `<span class="num" aria-hidden="true">${n}</span><span class="vh">${n} ${n === 1 ? one : many}</span>` : ''; });
}
function validateCart() {   // ajusta el carrito al stock actual y devuelve avisos
  const msg = [];
  S.cart = S.cart.filter((l) => { const p = find(l.productId), n = avail(l); if (!p || n < 1) { msg.push(`${p ? full(p) + ' talla ' + l.size : 'Un producto'} se ha agotado y lo hemos quitado del carrito.`); return false; } const e = lineEnc(l); if (l.enc === undefined) l.enc = e; else if (l.enc !== e) { l.enc = e; msg.push(`${full(p)} talla ${l.size} ${e ? 'ya no está en stock: ahora sería por encargo, con anticipo' : 'ya está en stock: no necesita anticipo'}.`); } if (l.qty > Math.min(n, 10)) { l.qty = Math.min(n, 10); msg.push(`Solo quedan ${n} de ${full(p)} en la talla ${l.size}. Hemos ajustado la cantidad.`); } return true; });
  if (msg.length) save(); return msg;
}
function add(pid, vid, size, qty = 1, silent) {
  const l = { productId: pid, variantId: vid, size, qty }, ex = S.cart.find((x) => same(x, l)), max = Math.min(avail(l), 10);
  if ((ex?.qty || 0) + qty > max) { toast(`No hay más unidades de la talla ${size}.`); return false; }
  ex ? ex.qty += qty : S.cart.push({ ...l, enc: lineEnc(l) }); save(); if (!silent) { closeAll(); cartDrawer('Añadido al carrito'); } return true;
}
export async function totals() {
  const subtotal = round(S.cart.reduce((x, l) => x + (find(l.productId)?.price || 0) * l.qty, 0));
  S.discount = S.code ? await store.checkDiscount(S.code, subtotal).catch(() => null) : null;
  const discount = discountAmount(S.discount, subtotal), shipping = shippingFor(S.settings, subtotal - discount);
  const enc = S.cart.reduce((x, l) => x + (lineEnc(l) ? (find(l.productId)?.price || 0) * l.qty : 0), 0);
  return { subtotal, discount, shipping, total: round(subtotal - discount + (shipping || 0)), deposit: depositFor(S.settings, enc, subtotal, discount) };
}
const sumHtml = (t) => `<div class="sum"><div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>${t.discount ? `<div class="okc"><span>Descuento ${esc(S.code)}</span><span>−${money(t.discount)}</span></div>` : ''}<div><span>Envío</span><span>${t.shipping == null ? 'Por confirmar' : t.shipping === 0 ? 'Gratis' : money(t.shipping)}</span></div><div class="tot"><span>Total${t.shipping == null ? ' sin envío' : ''}</span><span>${money(t.total)}</span></div>${t.deposit ? `<div class="dep"><span>Anticipo para encargar (${esc(S.settings.encargo.depositPercent)} %)</span><span>${money(t.deposit)}</span></div>` : ''}</div>`;
const modeTag = (e) => `<span class="st ${e ? 'e' : 'g'}">${e ? 'Por encargo' : 'En stock'}</span>`;
function lineHtml(l, i, where) {
  const p = find(l.productId); if (!p) return ''; const v = variant(p, l.variantId), max = Math.min(avail(l), 10);
  return `<li class="li" data-i="${i}" data-w="${where}">${a('p-' + p.slug, `<img src="${src(v.images[0], 1)}" alt="" width="104" height="87">`, 'tabindex="-1" aria-hidden="true"')}<div><div class="row" style="align-items:start"><div><p class="b muted" style="font-size:14px">${esc(p.brand)}</p>${a('p-' + p.slug, `<strong>${esc(p.name)}</strong>`)}<p class="muted" style="font-size:15px">${esc(v.color)}</p>${avail(l) ? modeTag(lineEnc(l)) : ''}</div><span class="price">${money(p.price * l.qty)}</span></div>
  ${where === 'cart' ? `<div class="c"><label class="vh" for="sz${i}">Talla de ${esc(full(p))}</label><select id="sz${i}" data-size-ch>${sizesOf(v).map((s) => `<option value="${esc(s)}" ${s === l.size ? 'selected' : ''} ${qtyFor(p, v, s) ? '' : 'disabled'}>${isEnc(p, v, s) ? '' : 'Talla '}${esc(s)}${isEnc(p, v, s) ? ' (encargo)' : qtyFor(p, v, s) ? '' : ' (agotada)'}</option>`).join('')}</select><div class="qty"><button type="button" data-q="-1" aria-label="Quitar uno" ${l.qty < 2 ? 'disabled' : ''}>−</button><span aria-label="Cantidad ${l.qty}">${l.qty}</span><button type="button" data-q="1" aria-label="Añadir uno" ${l.qty >= max ? 'disabled' : ''}>+</button></div></div><div class="a"><button type="button" data-later>Guardar para después</button><button type="button" data-rm>Eliminar</button></div>` : `<p style="font-size:15px">Talla ${esc(l.size)}</p><div class="a"><button type="button" data-back ${avail(l) ? '' : 'disabled'}>${avail(l) ? 'Mover al carrito' : 'Agotada'}</button><button type="button" data-rm>Eliminar</button></div>`}</div></li>`;
}
async function cartDrawer(note) {
  const d = dialog(`${head('Tu carrito')}<div class="db" id="cb"></div><div class="df" id="cf"></div>`, 'dr', 'Carrito');
  const draw = async (msg = []) => {
    const t = await totals();
    $('#cb', d).innerHTML = `${note ? `<p class="okc" style="margin-bottom:6px">${esc(note)}</p>` : ''}${msg.map((m) => `<p class="note" role="alert">${esc(m)}</p>`).join('')}${S.cart.length ? `<ul>${S.cart.map((l, i) => lineHtml(l, i, 'cart')).join('')}</ul>` : `<div class="empty"><h2>Está vacío</h2><p>Cuando elijas una talla, tu par aparecerá aquí.</p>${a('c-todo', 'Ver el catálogo', 'class="btn"')}</div>`}${S.later.length ? `<h3 class="sub" style="margin-top:26px">Guardado para después</h3><ul>${S.later.map((l, i) => lineHtml(l, i, 'later')).join('')}</ul>` : ''}`;
    $('#cf', d).innerHTML = S.cart.length ? `${sumHtml(t)}${a('checkout', 'Finalizar pedido', 'class="btn full"')}<button type="button" class="link" style="justify-content:center" data-close>Seguir comprando</button>` : ''; $('#cf', d).hidden = !S.cart.length; counts();
  };
  d.addEventListener('click', (e) => {
    const li = e.target.closest('.li'); if (!li || e.target.closest('a')) return;
    const w = li.dataset.w, i = +li.dataset.i, L = S[w], l = L[i], b = e.target.closest('button'); if (!b) return; note = '';
    if (b.dataset.q) l.qty += +b.dataset.q;
    else if ('rm' in b.dataset) { L.splice(i, 1); toast('Producto eliminado.', 'Deshacer', () => { L.splice(i, 0, l); save(); draw(); }); }
    else if ('later' in b.dataset) { S.cart.splice(i, 1); if (!S.later.some((x) => same(x, l))) S.later.push(l); }
    else if ('back' in b.dataset) { if (add(l.productId, l.variantId, l.size, Math.min(l.qty, avail(l)), true)) S.later.splice(i, 1); }
    save(); const act = b.dataset.q ? `[data-q="${b.dataset.q}"]` : null;
    draw().then(() => { const row = $(`.li[data-w="${w}"][data-i="${Math.min(i, L.length - 1)}"]`, d); (act && $(act + ':not([disabled])', row) || $('button:not([disabled])', row || d) || $('[data-close]', d)).focus(); });
  });
  d.addEventListener('change', (e) => { if (!e.target.matches('[data-size-ch]')) return; const i = +e.target.closest('.li').dataset.i, l = S.cart[i], n = { ...l, size: e.target.value }; n.qty = Math.min(l.qty, avail(n)); const ex = S.cart.find((x, j) => j !== i && same(x, n)); if (ex) { ex.qty = Math.min(ex.qty + n.qty, avail(n), 10); S.cart.splice(i, 1); } else S.cart[i] = { ...n, enc: lineEnc(n) }; save(); draw(); });
  d.addEventListener('click', (e) => { if (e.target.closest('a')) d.close(); });
  const before = JSON.stringify(S.cart); d.addEventListener('close', () => { if (currentKey() === 'checkout' && JSON.stringify(S.cart) !== before) render(); });
  await draw(validateCart());
}

/* ---------- buscador ---------- */
const lev1 = (x, y) => { if (Math.abs(x.length - y.length) > 1) return false; let i = 0; while (i < x.length && x[i] === y[i]) i++; const r = (s, k) => s.slice(i + k); return r(x, 1) === r(y, 1) || r(x, 1) === r(y, 0) || r(x, 0) === r(y, 1); };
export function search(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  return S.products.map((p) => {
    const bag = norm([p.name, p.brand, CATS[p.category], GENDER[p.gender], p.sku, ...p.variants.flatMap((v) => [v.color, v.family])].join(' ')).split(/[^a-z0-9]+/).filter(Boolean), sizes = p.variants.flatMap((v) => sizesOf(v).filter((s) => qtyFor(p, v, s)));
    let sc = 0; for (const w of words) { const s = /^\d\d(\.5)?$/.test(w) && sizes.includes(w) ? 3 : bag.some((b) => b === w) ? 4 : bag.some((b) => b.startsWith(w)) ? 3 : w.length > 3 && bag.some((b) => b.includes(w)) ? 2 : w.length > 3 && bag.some((b) => lev1(b, w) || lev1(b.slice(0, w.length), w)) ? 1 : 0; if (!s) return null; sc += s; }
    return { p, sc };
  }).filter(Boolean).sort((x, y) => y.sc - x.sc || byNew(x.p, y.p)).map((x) => x.p);
}
function searchPanel() {
  const d = dialog(`<div class="w"><form role="search">${icon('search')}<label class="vh" for="q">Buscar zapatillas</label><input id="q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Modelo, marca, color o talla" role="combobox" aria-expanded="true" aria-controls="qr" aria-autocomplete="list"><button type="button" class="icon" data-close aria-label="Cerrar buscador">${icon('x')}</button></form><div class="sr"><div class="sg" id="qs"></div><ul id="qr" role="listbox" aria-label="Resultados"></ul></div></div>`, 'top-d', 'Buscador');
  const q = $('#q', d); let sel = -1, res = [];
  const draw = () => {
    res = q.value.trim() ? search(q.value).slice(0, 6) : [...S.products].sort(byNew).slice(0, 4); sel = -1;
    const n = norm(q.value), sug = [...usedCats().map((c) => [CATS[c], 'cat-' + c]), ...usedBrands().map((b) => [b, 'm-' + slugify(b)]), ['Hombre', 'c-hombre'], ['Mujer', 'c-mujer']].filter(([t]) => !n || norm(t).startsWith(n.split(/\s+/).pop()));
    $('#qs', d).innerHTML = sug.slice(0, 6).map(([t, k]) => a(k, esc(t))).join('') || '<p class="muted">Prueba con una marca, un color o tu talla.</p>';
    $('#qr', d).innerHTML = res.length ? res.map((p, i) => `<li role="none">${a('p-' + p.slug, `<img src="${src(p.variants[0].images[0], 1)}" alt="" width="84" height="70"><span><span class="muted" style="font-size:14px">${esc(p.brand)}</span><br><strong>${esc(p.name)}</strong></span>${price(p)}`, `class="p" role="option" id="o${i}" aria-selected="false" tabindex="-1"`)}</li>`).join('') : `<li class="empty" style="padding:10px 0"><strong>Nada para "${esc(q.value)}"</strong><span>Revisa cómo está escrito o busca solo la marca o el color.</span></li>`;
  };
  q.addEventListener('input', () => { draw(); say(`${res.length} resultados`); });
  q.addEventListener('keydown', (e) => { if (!/Arrow(Up|Down)/.test(e.key) || !res.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % res.length; $$('[role=option]', d).forEach((o, i) => o.setAttribute('aria-selected', i === sel)); q.setAttribute('aria-activedescendant', 'o' + sel); });
  $('form', d).addEventListener('submit', (e) => { e.preventDefault(); if (sel >= 0) { d.close(); go('p-' + res[sel].slug); } else if (q.value.trim()) { F = fresh(); F.q = q.value.trim(); keepF = true; d.close(); currentKey() === 'c-todo' ? render() : go('c-todo'); } });
  d.addEventListener('click', (e) => { if (e.target.closest('a')) d.close(); });
  draw(); q.focus();
}

/* ---------- cabecera, menú y pie ---------- */
const NAV_ALL = [['c-novedades', 'Novedades'], ['c-stock', 'En stock'], ['c-encargo', 'Por encargo'], ['c-hombre', 'Hombre'], ['c-mujer', 'Mujer'], ['c-marcas', 'Marcas'], ['c-ofertas', 'Ofertas']];
let NAV = [];
const SOLO = () => S.products.length < 5;   // catálogo corto: menú directo, sin secciones que repiten lo mismo
function chrome() {
  const s = S.settings, k = currentKey();
  NAV = SOLO() ? [['c-todo', 'Zapatos'], ['info-encargos', 'Encargos'], ['info-envios', 'Envíos'], ['info-tallas', 'Guía de tallas'], ['info-contacto', 'Contacto']] : NAV_ALL.filter(([h]) => (h === 'c-marcas' ? usedBrands().length > 1 : collection(h)?.[1].length));
  $('#bar').innerHTML = s.announcements.filter(Boolean).map((t) => `<p class="bar">${esc(t)}</p>`).join('');
  $('#header').innerHTML = `<div class="hd w"><button type="button" class="icon only-m" data-menu aria-label="Abrir menú">${icon('menu')}</button>${a('', `<img src="brand/logo.svg" alt="${esc(s.storeName)}, inicio" width="132" height="31">`, 'class="logo"')}<nav aria-label="Principal"><ul>${NAV.map(([h, t]) => `<li>${a(h, t, k === h ? 'aria-current="page"' : '')}</li>`).join('')}</ul></nav><button type="button" class="sbox" data-search>${icon('search')}<span>Buscar modelo, color o talla</span></button><div class="ics"><button type="button" class="icon only-m" data-search aria-label="Buscar">${icon('search')}</button>${a('favoritos', `${icon('heart')}<span class="vh">Favoritos</span><span data-n="favs"></span>`, 'class="icon"')}<button type="button" class="icon" data-cart>${icon('bag')}<span class="vh">Carrito</span><span data-n="cart"></span></button></div></div>`;
  const P = (id) => `<li>${a('info-' + id, esc(s.pages[id]?.title || id))}</li>`;
  const wa = s.whatsapp.replace(/\D/g, ''), ig = s.instagram.replace(/^@|https?:\/\/(www\.)?instagram\.com\/|\/$/g, '');
  $('#footer').innerHTML = `<div class="w"><div class="cols"><div><img src="brand/logo-blanco.svg" alt="${esc(s.storeName)}" width="158" height="37" loading="lazy"><p style="margin:16px 0 0;max-width:34ch;color:#c4c5c2">Estilo que ilumina. Delivery en Caracas y La Victoria, y envíos a toda Venezuela.</p></div><div><h2>Comprar</h2><ul>${NAV.map(([h, t]) => `<li>${a(h, t)}</li>`).join('')}</ul></div><div><h2>Ayuda</h2><ul>${['contacto', 'faq', 'encargos', 'envios', 'cambios', 'devoluciones', 'pagos'].filter((id) => s.pages[id]).map(P).join('')}<li>${a('info-tallas', 'Guía de tallas')}</li></ul></div><div><h2>Contacto</h2><ul>${wa ? `<li><a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a></li>` : '<li style="color:#c4c5c2;min-height:40px;display:flex;align-items:center">WhatsApp: por configurar</li>'}${ig ? `<li><a href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener">Instagram @${esc(ig)}</a></li>` : '<li style="color:#c4c5c2;min-height:40px;display:flex;align-items:center">Instagram: por configurar</li>'}${s.email ? `<li><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}${config.backend === 'static' ? '' : `<li>${a('admin', 'Panel de gestión')}</li>`}</ul></div></div><div class="leg"><span>${esc(s.storeName)}, ${new Date().getFullYear()}</span><span style="display:flex;gap:18px;flex-wrap:wrap">${a('info-legal', s.pages.legal?.title || 'Aviso legal')}${a('info-privacidad', 'Privacidad y cookies')}</span></div></div>`;
  counts();
}
function menu() {
  const d = dialog(`${head('Menú')}<div class="db menu"><nav aria-label="Móvil">${NAV.map(([h, t]) => a(h, t)).join('')}<div class="s" style="padding-top:14px">${usedCats().map((c) => a('cat-' + c, CATS[c])).join('')}${a('favoritos', 'Favoritos')}${a('info-tallas', 'Guía de tallas')}${a('info-contacto', 'Atención al cliente')}</div></nav></div>`, 'dr l', 'Menú');
  d.addEventListener('click', (e) => { if (e.target.closest('a')) d.close(); });
  let x0 = null; d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true }); d.addEventListener('touchend', (e) => { if (x0 != null && e.changedTouches[0].clientX - x0 < -70) d.close(); x0 = null; }, { passive: true });
}

/* ---------- vistas ---------- */
function vHome() {
  const s = S.settings, C = s.campaigns || [], cats = usedCats().map((c) => [c, ...(CAT_IMG[c] || [S.products.find((p) => p.category === c).variants[0].images[0], ''])]).filter((c) => c[1]);
  const camp = (c, light) => c && `<section class="camp ${light ? 'light' : 'dark'} ${light === 2 ? 'paper' : ''}">${a(c.link, `<img src="${src(c.image)}" alt="${esc(c.alt)}" width="1600" height="800" loading="lazy" decoding="async">`, 'class="im"')}<div class="tx"><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p><ul>${c.products.map(find).filter(Boolean).map((p) => `<li>${a('p-' + p.slug, `<img src="${src(p.variants[0].images[0], 1)}" alt="" width="76" height="63" loading="lazy"><span class="t">${esc(full(p))}</span><span class="price">${money(p.price)}</span>`)}</li>`).join('')}</ul>${a(c.link, esc(c.cta), `class="btn ${light ? 'ink' : 'white'}"`)}</div></section>`;
  const sold = S.products.filter((p) => p.sold > 0).sort((x, y) => y.sold - x.sold).slice(0, 8), seen = S.seen.map(find).filter(Boolean);
  const h0 = s.heroes[0]; if (h0?.video) return homeVideo(s, h0, C, seen);
  return `<section class="hero" aria-roledescription="carrusel" aria-label="Campañas"><div class="track" id="hero" tabindex="0">${s.heroes.map((h, i) => `<div class="slide" role="group" aria-label="${i + 1} de ${s.heroes.length}"><picture><source media="(max-width:760px)" srcset="${src(h.imageMobile || h.image)}"><img src="${src(h.image)}" alt="${esc(h.alt)}" width="1920" height="800" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></picture><div class="tx"><h${i ? 2 : 1}>${esc(h.title)}</h${i ? 2 : 1}><p>${esc(h.text)}</p>${a(h.link, esc(h.cta), 'class="btn white"')}</div></div>`).join('')}</div>${s.heroes.length > 1 ? `<div class="dots"><button type="button" class="icon" data-hero="-1" aria-label="Campaña anterior">${icon('left')}</button>${s.heroes.map((h, i) => `<button type="button" class="d" data-dot="${i}" aria-current="${!i}" aria-label="Ver campaña ${i + 1}"></button>`).join('')}<button type="button" class="icon" data-hero="1" aria-label="Campaña siguiente">${icon('right')}</button></div>` : ''}</section>
  ${cats.length ? `<section class="cats" aria-label="Categorías" style="padding-block:4px">${cats.map(([c, im, alt]) => a('cat-' + c, `<img src="${src(im)}" alt="${esc(alt)}" width="800" height="1000" loading="lazy" decoding="async"><span class="plate">${CATS[c]}</span>`)).join('')}</section>` : ''}
  <section class="modes w" aria-label="Formas de comprar">${[['c-stock', 'En stock', 'Pares que ya tenemos. Eliges talla y coordinamos la entrega.', 'Ver pares en stock'], ['c-encargo', 'Por encargo', `Reservas con el ${s.encargo.depositPercent} % y llega en un mínimo de ${s.encargo.minDays} días.`, 'Ver modelos por encargo']].map(([k, h, t, c]) => a(k, `<h2>${h}</h2><p>${esc(t)}</p><span class="link">${c}</span>`)).join('')}</section>
  ${rail('nuevos', 'Recién llegadas', [...S.products].sort(byNew).slice(0, 10), ['c-novedades', 'Ver todas'])}${camp(C[0]) || ''}${rail('top', 'Las más vendidas', sold)}
  <section class="brands dark sec"><div class="w"><h2>Compra por marca</h2><ul>${usedBrands().map((b) => `<li>${a('m-' + slugify(b), `${esc(b)}<small>${S.products.filter((p) => p.brand === b).length}</small>`)}</li>`).join('')}</ul></div></section>
  ${camp(C[1], 1) || ''}${rail('vistos', 'Lo último que miraste', seen)}${seen.length ? '' : '<div style="height:clamp(28px,4vw,56px)"></div>'}${camp(C[2], 2) || ''}`;
}

// Vídeos verticales con sonido: se abren a pantalla completa al tocarlos.
const shorts = (L, id, title) => (L?.length ? `<section class="shorts dark" aria-labelledby="${id}"><div class="w"><h2 id="${id}">${esc(title)}</h2><div class="sh">${L.map((x) => `<button type="button" data-short="${esc(x.video)}" data-t="${esc(x.title)}"><img src="${src(x.image)}" alt="${esc(x.alt)}" width="720" height="1280" loading="lazy" decoding="async"><span class="pl">${icon('play')}</span><span class="tt"><strong>${esc(x.title)}</strong>${esc(x.text)}</span></button>`).join('')}</div></div></section>` : '');
function openShort(b) {
  const L = b.dataset, d = dialog(`<button type="button" class="icon" data-close aria-label="Cerrar vídeo">${icon('x')}</button><video src="${src(L.short)}" controls autoplay playsinline aria-label="${esc(L.t)}"></video>`, 'vshort', L.t);
  const v = $('video', d); v.onended = () => d.close(); v.play().catch(() => {}); d.addEventListener('close', () => v.pause());
}
function homeVideo(s, h, C, seen) {
  const L = [...S.products].sort(byNew), duo = (c, i) => { const p = c && find(c.products?.[0]); return p ? `<section class="camp ${i % 2 ? 'light' : 'dark'}">${a('p-' + p.slug, `<img src="${src(c.image)}" alt="${esc(c.alt)}" width="1440" height="800" loading="lazy" decoding="async">`, 'class="im"')}<div class="tx"><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p><p class="big">${money(p.price)}</p>${a('p-' + p.slug, esc(c.cta), `class="btn ${i % 2 ? '' : 'white'}"`)}</div></section>` : ''; };
  return `<section class="vh1 dark"><div class="tx"><h1>${esc(h.title)}</h1><p>${esc(h.text)}</p><div class="go">${a(h.link, esc(h.cta), 'class="btn white"')}</div></div><div class="vd">${clip(h.video, h.image, h.alt)}</div></section>
  <section class="sec w" aria-labelledby="md-t"><div class="hs"><h2 id="md-t">Los modelos</h2></div><div class="grid ${L.length < 4 ? 'duo' : ''}">${L.slice(0, 12).map((p) => card(p)).join('')}</div></section>
  ${duo(C[0], 0)}${shorts(s.shorts, 'sh-t', 'Virginia te lo cuenta')}${duo(C[1], 1)}
  <section class="steps w" aria-labelledby="st-t"><h2 id="st-t">Cómo pedir</h2><ol>${[['Elige tu talla', 'Mide tu pie con la guía si tienes dudas.'], ['Envíanos el pedido', 'La tienda prepara el mensaje y tú lo mandas por WhatsApp.'], ['Confirmamos y pagas', 'Te decimos si tu talla está en stock y te pasamos los datos de pago.'], ['Lo recibes', 'Delivery en Caracas y La Victoria, o envío al resto del país.']].map(([h, t]) => `<li><h3>${h}</h3><p>${t}</p></li>`).join('')}</ol></section>
  <section class="enc w"><div><h2>¿No queda tu talla?</h2><p>Te la encargamos. Reservas con el ${esc(s.encargo.depositPercent)} % y llega en un mínimo de ${esc(s.encargo.minDays)} días. Si tu par está en stock, no hay anticipo.</p></div>${a('info-encargos', 'Cómo funcionan los encargos', 'class="btn ink"')}</section>${duo(C[2], 2)}`;
}

/* colección y filtros */
const fresh = () => ({ sizes: [], brands: [], fams: [], genders: [], min: '', max: '', avail: false, enc: false, sort: 'new', q: '' });
let F = fresh(), keepF = false, colKey = null;
function collection(k) {
  const g = { 'c-hombre': 'hombre', 'c-mujer': 'mujer' }[k];
  if (k === 'c-todo') return ['Todo el catálogo', S.products]; if (k === 'c-novedades') return ['Novedades', S.products.filter(isNew).length ? S.products.filter(isNew) : S.products];
  if (k === 'c-stock') return ['En stock', S.products.filter(inStock)]; if (k === 'c-encargo') return ['Por encargo', S.products.filter((p) => p.preorder)];
  if (g) return [GENDER[g], S.products.filter((p) => p.gender === g || p.gender === 'unisex')]; if (k === 'c-unisex') return ['Unisex', S.products.filter((p) => p.gender === 'unisex')]; if (k === 'c-ofertas') return ['Ofertas', S.products.filter(onSale)];
  if (k.startsWith('cat-') && CATS[k.slice(4)]) return [CATS[k.slice(4)], S.products.filter((p) => p.category === k.slice(4))];
  const b = k.startsWith('m-') && usedBrands().find((x) => slugify(x) === k.slice(2)); return b ? [b, S.products.filter((p) => p.brand === b)] : null;
}
// Con talla y disponibilidad a la vez, las dos tienen que cumplirse en la misma talla.
const fits = (p, v) => (!F.fams.length || F.fams.includes(v.family)) && (F.sizes.length ? F.sizes : Object.keys(v.stock)).some((s) => (!F.avail && !F.enc ? !F.sizes.length || qtyFor(p, v, s) > 0 : (F.avail && (p.sizesPending || v.stock[s] > 0)) || (F.enc && isEnc(p, v, s))));
function applyF(list) {
  const L = F.q ? search(F.q).filter((p) => list.includes(p)) : [...list];
  const out = L.filter((p) => { const vs = p.variants.filter((v) => fits(p, v)); return vs.length && (!F.brands.length || F.brands.includes(p.brand)) && (!F.genders.length || F.genders.includes(p.gender)) && (F.min === '' || p.price >= +F.min) && (F.max === '' || p.price <= +F.max); });
  if (F.sort === 'asc') out.sort((x, y) => x.price - y.price); else if (F.sort === 'desc') out.sort((x, y) => y.price - x.price); else if (!F.q) out.sort(byNew); return out;
}
function panel(list, id) {
  const sz = [...new Set(list.flatMap((p) => p.variants.flatMap(sizesOf)))].sort((x, y) => x - y), br = [...new Set(list.map((p) => p.brand))].sort(), fa = [...new Set(list.flatMap((p) => p.variants.map((v) => v.family)))].sort(), ge = [...new Set(list.map((p) => p.gender))];
  const ck = (n, arr, lab) => arr.map((v) => `<label class="ck"><input type="checkbox" name="${n}" value="${esc(v)}" ${F[n].includes(v) ? 'checked' : ''}>${lab(v)}</label>`).join('');
  return `<form data-f="${id}"><fieldset class="f"><legend>Talla (EU)</legend><div class="fs">${sz.map((s) => `<label><input type="checkbox" name="sizes" value="${esc(s)}" ${F.sizes.includes(s) ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div></fieldset>
  <fieldset class="f"><legend>Disponibilidad</legend><label class="ck"><input type="checkbox" name="avail" ${F.avail ? 'checked' : ''}>En stock</label><label class="ck"><input type="checkbox" name="enc" ${F.enc ? 'checked' : ''}>Por encargo</label></fieldset>
  ${br.length > 1 ? `<fieldset class="f"><legend>Marca</legend>${ck('brands', br, esc)}</fieldset>` : ''}<fieldset class="f"><legend>Color</legend>${ck('fams', fa, (v) => `<i style="width:18px;height:18px;border-radius:50%;border:1px solid #0003;background:${FAMS[v] || '#999'}"></i>${esc(v[0].toUpperCase() + v.slice(1))}`)}</fieldset>${ge.length > 1 ? `<fieldset class="f"><legend>Género</legend>${ck('genders', ge, (v) => GENDER[v])}</fieldset>` : ''}
  <fieldset class="f"><legend>Precio</legend><div class="pr">${[['min', 'Desde'], ['max', 'Hasta']].map(([n, t]) => `<div class="fd"><label for="${id}-${n}">${t}</label><input id="${id}-${n}" name="${n}" type="number" inputmode="decimal" min="0" value="${esc(F[n])}" placeholder="${n === 'min' ? Math.floor(Math.min(...list.map((p) => p.price))) : Math.ceil(Math.max(...list.map((p) => p.price)))}"></div>`).join('')}</div></fieldset></form>`;
}
const chipsOf = () => [...F.sizes.map((v) => ['sizes', v, 'Talla ' + v]), ...F.brands.map((v) => ['brands', v, v]), ...F.fams.map((v) => ['fams', v, v[0].toUpperCase() + v.slice(1)]), ...F.genders.map((v) => ['genders', v, GENDER[v]]), ...(F.avail ? [['avail', '', 'En stock']] : []), ...(F.enc ? [['enc', '', 'Por encargo']] : []), ...(F.min !== '' ? [['min', '', 'Desde ' + money(+F.min)]] : []), ...(F.max !== '' ? [['max', '', 'Hasta ' + money(+F.max)]] : []), ...(F.q ? [['q', '', `"${F.q}"`]] : [])];
function vCollection(k) {
  const c = collection(k); if (!c) return null; if (!keepF && colKey !== k) F = fresh(); keepF = false; colKey = k; const [t, list] = c;
  if (!list.length) return `<div class="w"><div class="empty"><h1>${esc(t)}</h1><p>${k === 'c-ofertas' ? 'Ahora mismo no hay rebajas activas. Cuando un par baje de precio de verdad, aparecerá aquí.' : 'Todavía no hay productos en esta sección.'}</p>${a('c-todo', 'Ver el catálogo', 'class="btn"')}</div></div>`;
  return `<div class="w"><div class="ch"><h1>${esc(t)}</h1></div></div><div class="tools w"><button type="button" class="fbtn" data-filters>${icon('filter')}<span>Filtrar<span id="fn"></span></span></button><p id="cnt" aria-live="polite" style="font-weight:600"></p><div><label class="vh" for="sort">Ordenar</label><select id="sort"><option value="new">Novedades</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option></select></div></div><div class="w layout" style="padding-bottom:64px"><aside class="side" aria-label="Filtros">${panel(list, 'fd')}</aside><div><div class="chips" id="chips"></div><div id="grid"></div></div></div>`;
}
function wireCollection(k) {
  const list = collection(k)?.[1]; if (!$('#grid')) return; let shown = 24;
  $('#grid').onclick = (e) => { if (e.target.closest('#more')) { const n = shown; shown += 24; draw(); $$('#grid .card a')[n]?.focus(); } };
  const draw = () => {
    const r = applyF(list), ch = chipsOf(), n = `${r.length} ${r.length === 1 ? 'modelo' : 'modelos'}`; $('#cnt').textContent = n; $('#fn').textContent = ch.length ? ` (${ch.length})` : ''; const go_ = $('#fgo'); if (go_) go_.textContent = r.length ? `Ver ${n}` : 'Sin resultados';
    $('#chips').innerHTML = ch.length ? ch.map(([x, v, t]) => `<button type="button" class="chip" data-chip="${x}" data-val="${esc(v)}" aria-label="Quitar filtro ${esc(t)}">${esc(t)}${icon('x')}</button>`).join('') + '<button type="button" class="link" data-clear>Limpiar filtros</button>' : ''; $('#chips').hidden = !ch.length;
    const full_ = r.length; $('#grid').innerHTML = r.length ? `<h2 class="vh">Productos</h2><div class="grid">${r.slice(0, shown).map((p, i) => card(p, chipsOf().length ? p.variants.find((v) => fits(p, v))?.id : undefined, i < 4)).join('')}</div>${full_ > shown ? `<button type="button" class="btn alt" id="more" style="margin:32px auto 0;display:flex">Ver más (${full_ - shown})</button>` : ''}` : `<div class="empty"><h2>Ningún par coincide</h2><p>Quita algún filtro. La talla y el precio son los que más reducen la lista.</p><button type="button" class="btn" data-clear>Limpiar filtros</button></div>`;
  };
  const read = (f) => { const d = new FormData(f); for (const n of ['sizes', 'brands', 'fams', 'genders']) F[n] = d.getAll(n); F.avail = d.has('avail'); F.enc = d.has('enc'); F.min = d.get('min') || ''; F.max = d.get('max') || ''; draw(); };
  const sync = () => { const s = $('.side'); if (s) s.innerHTML = panel(list, 'fd'); const m = $('#fm'); if (m) m.innerHTML = panel(list, 'fm_'); };
  const on = (e) => { const f = e.target.closest('[data-f]'); if (f) read(f); }; const ap = $('#app').firstElementChild.parentElement;
  ap.oninput = on; $('#sort').value = F.sort; $('#sort').onchange = (e) => { F.sort = e.target.value; draw(); };
  ap.onsubmit = (e) => e.preventDefault();
  view.clear = (x, v) => { if (!x) { const s = F.sort; F = fresh(); F.sort = s; } else if (Array.isArray(F[x])) F[x] = F[x].filter((y) => y !== v); else F[x] = ['avail', 'enc'].includes(x) ? false : ''; sync(); draw(); if (!$('dialog[open]')) ($('#chips button') || $('#sort')).focus(); };
  view.filters = () => { const d = dialog(`${head('Filtrar')}<div class="db" id="fm">${panel(list, 'fm_')}</div><div class="df"><button type="button" class="btn full" id="fgo" data-close></button><button type="button" class="link" data-clear style="justify-content:center">Limpiar filtros</button></div>`, 'dr l', 'Filtros'); d.addEventListener('input', on); d.addEventListener('submit', (e) => e.preventDefault()); draw(); };
  draw();
}

/* ficha */
const SEL = {};
function vProduct(slug) {
  const p = S.products.find((x) => x.slug === slug); if (!p) return null; const st = SEL[p.id] ||= { size: null }, v = variant(p, st.v); st.v = v.id; if (st.size && !qtyFor(p, v, st.size)) st.size = null;
  S.seen = [p.id, ...S.seen.filter((x) => x !== p.id)].slice(0, 12); save();
  const rel = S.products.filter((x) => x.id !== p.id).map((x) => [x, (x.category === p.category) * 3 + (x.brand === p.brand) * 2 + (x.gender === p.gender || x.gender === 'unisex')]).sort((x, y) => y[1] - x[1]).slice(0, 8).map((x) => x[0]), out = !canBuy(p, v), E = S.settings.encargo;
  return `<div class="w"><nav class="crumb" aria-label="Ruta">${a('', 'Inicio')}<span aria-hidden="true">/</span>${a('cat-' + p.category, esc(CATS[p.category] || ''))}<span aria-hidden="true">/</span><span aria-current="page">${esc(p.name)}</span></nav>
  <div class="pdp" data-pdp="${esc(p.id)}"><div class="gal"><div class="track" id="gal" tabindex="0" aria-label="Fotos de ${esc(full(p))}">${v.images.map((u, i) => `<button type="button" data-zoom="${i}" aria-label="Ampliar foto ${i + 1}"><img src="${src(u)}" alt="${esc(full(p))} en ${esc(v.color)}, ${i ? 'vista en tres cuartos' : 'vista lateral'}" width="1200" height="1000" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></button>`).join('')}${p.clip ? `<div class="clip">${clip(p.clip, v.images[0], `${full(p)} puestas, caminando`)}</div>` : ''}</div><div class="th">${v.images.map((u, i) => `<button type="button" data-thumb="${i}" aria-current="${!i}" aria-label="Ver foto ${i + 1}"><img src="${src(u, 1)}" alt="" width="84" height="70"></button>`).join('')}${p.clip ? `<button type="button" data-thumb="${v.images.length}" aria-current="false" aria-label="Ver vídeo" class="tv"><img src="${src(v.images[0], 1)}" alt="" width="84" height="70"></button>` : ''}${/^https:\/\//.test(p.video || '') ? `<a class="link" href="${esc(p.video)}" target="_blank" rel="noopener">Ver vídeo</a>` : ''}</div></div>
  <div class="info"><div>${a('m-' + slugify(p.brand), esc(p.brand), 'class="link muted" style="min-height:32px"')}<h1>${esc(p.name)}</h1></div>${price(p)}
  <div><p style="margin-bottom:8px"><strong>Color:</strong> ${esc(v.color)}</p>${p.variants.length > 1 ? `<div class="vars">${p.variants.map((x) => `<button type="button" data-var="${esc(x.id)}" aria-pressed="${x.id === v.id}" aria-label="Color ${esc(x.color)}"><img src="${src(x.images[0], 1)}" alt="" width="92" height="77"></button>`).join('')}</div>` : ''}</div>
  <div><div class="lab" id="szl"><span>Talla EU</span><button type="button" class="link" data-guide>Guía de tallas</button></div><div class="sizes" role="group" aria-labelledby="szl">${sizeButtons(p, v, st.size, 'pick')}</div><p id="szm" style="min-height:26px;padding-top:6px" aria-live="polite">${st.size ? sizeMsg(p, v, st.size) : ''}</p>${p.sizesPending ? `<p class="note">¿No queda tu talla? Te la encargamos: reservas con el ${esc(E.depositPercent)} % y llega en un mínimo de ${esc(E.minDays)} días. ${a('info-encargos', 'Cómo funciona', 'style="text-decoration:underline"')}</p>` : p.preorder ? `<div class="leg2">${inStock(p) ? '<span><i></i>En stock</span>' : ''}<span><i class="e"></i>Por encargo</span></div><p class="note">Los pares por encargo se reservan con el ${esc(E.depositPercent)} % y llegan en un mínimo de ${esc(E.minDays)} días. ${a('info-encargos', 'Ver condiciones', 'style="text-decoration:underline"')}</p>` : ''}</div>
  <div style="display:grid;gap:10px"><button type="button" class="btn full" id="addb" data-add ${out ? 'disabled' : ''}>${out ? 'Agotado en este color' : st.size && isEnc(p, v, st.size) ? 'Encargar mi talla' : 'Añadir al carrito'}</button><button type="button" class="btn alt full" data-ask>Preguntar por WhatsApp</button><button type="button" class="link" style="justify-content:center;gap:8px" data-fav="${esc(p.id)}" aria-pressed="${S.favs.includes(p.id)}">${S.favs.includes(p.id) ? 'Guardado en favoritos' : 'Guardar en favoritos'}</button></div>
  ${p.demo ? '<p class="note">Modelo de muestra. La foto, el precio y las tallas son provisionales: este par no está a la venta.</p>' : ''}
  <div><details class="ac" open><summary>Descripción</summary><div class="tx">${esc(p.description)}\n\nReferencia: ${esc(p.sku)}</div></details>${[['Materiales', p.materials], ['Cuidados', p.care]].filter((x) => x[1]).map(([t, x]) => `<details class="ac"><summary>${t}</summary><div class="tx">${esc(x)}</div></details>`).join('')}<details class="ac"><summary>Envío</summary><div class="tx">${esc(S.settings.pages.envios?.body)}</div></details>${S.settings.pages.cambios ? `<details class="ac"><summary>Cambios</summary><div class="tx">${esc(S.settings.pages.cambios.body)}</div></details>` : ''}</div></div></div></div>
  ${rail('rel', 'También te puede gustar', rel)}<div class="sticky" id="stk"><div><strong>${esc(p.name)}</strong><br>${price(p)}</div><button type="button" class="btn" data-add ${out ? 'disabled' : ''}>${out ? 'Agotado' : st.size ? (isEnc(p, v, st.size) ? 'Encargar talla ' : 'Añadir talla ') + esc(st.size) : 'Elegir talla'}</button></div>`;
}
const clip = (u, poster, label) => `<video src="${src(u)}" poster="${src(poster)}" muted loop playsinline preload="metadata" aria-label="${esc(label)}" data-clip></video><button type="button" class="pp" data-pp aria-label="Reproducir vídeo">${icon('play')}</button>`;
// Los vídeos solo corren mientras se ven; con movimiento reducido esperan a que los pulses.
let vio = null;
function wireClips() {
  vio?.disconnect(); const V = $$('[data-clip]'); if (!V.length) return; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mark = (v) => { const b = v.parentElement.querySelector('[data-pp]'); b.innerHTML = icon(v.paused ? 'play' : 'pause'); b.setAttribute('aria-label', v.paused ? 'Reproducir vídeo' : 'Pausar vídeo'); };
  vio = new IntersectionObserver((L) => L.forEach((x) => { const v = x.target; if (!x.isIntersecting) v.pause(); else if (!calm && !v.dataset.off) v.play().catch(() => {}); }), { threshold: .35 });
  V.forEach((v) => { v.muted = true; v.onplay = v.onpause = () => mark(v); vio.observe(v); });
}
let io = null;
function wireProduct() {
  const g = $('#gal'); if (!g) return; g.onscroll = () => { const i = Math.round(g.scrollLeft / g.clientWidth); $$('[data-thumb]').forEach((t, j) => t.setAttribute('aria-current', i === j)); };
  g.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); g.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * g.clientWidth, behavior: glide() }); } };
  io?.disconnect(); io = new IntersectionObserver(([x]) => $('#stk')?.classList.toggle('on', !x.isIntersecting)); io.observe($('#addb'));
}
function zoom(list, i) {
  const d = dialog(`<button type="button" class="icon" data-close aria-label="Cerrar foto">${icon('x')}</button><div class="pan" tabindex="0"><img src="${src(list[i])}" alt="Foto ampliada. Pulsa para acercar"></div>`, 'zoom', 'Foto ampliada'), pan = $('.pan', d), im = $('img', d);
  im.onclick = (e) => { const r = im.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (pan.classList.toggle('big')) pan.scrollTo(im.clientWidth * fx - innerWidth / 2, im.clientHeight * fy - innerHeight / 2); };
}
const cm = (eu) => (eu * 2 / 3 - 1.5).toFixed(1).replace('.', ',');
const guideHtml = () => `<div class="stack"><div class="fd"><label for="foot">Largo de tu pie (cm)</label><input id="foot" type="number" inputmode="decimal" step="0.1" min="20" max="33" placeholder="Por ejemplo, 26,5"><small>Apoya el talón en la pared y mide hasta el dedo más largo. Hazlo por la tarde y mide los dos pies.</small></div><p id="footr" class="okc" aria-live="polite" style="min-height:24px"></p><div class="scroll"><table><thead><tr><th>EU</th><th>Largo del pie</th></tr></thead><tbody>${[36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46].map((s) => `<tr><td><strong>${s}</strong></td><td>${cm(s)} cm</td></tr>`).join('')}</tbody></table></div><p class="muted">Equivalencia orientativa por punto francés con 1,5 cm de holgura. Cada marca talla distinto: cuando haya inventario real, manda la tabla de la marca.</p></div>`;
const wireGuide = (r) => { $('#foot', r).oninput = (e) => { const v = parseFloat(e.target.value.replace(',', '.')), eu = Math.round((v + 1.5) * 1.5); $('#footr', r).textContent = v >= 20 && v <= 33 ? `Tu talla orientativa es la EU ${eu}.` : ''; }; };

/* WhatsApp: prepara el mensaje, nunca lo envía solo */
export function waDialog(text, title = 'Mensaje para WhatsApp') {
  const n = S.settings.whatsapp.replace(/\D/g, '');
  const d = dialog(`${head(title)}<div class="db stack"><pre class="msg"></pre>${n ? `<a class="btn full" href="https://wa.me/${n}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Abrir WhatsApp</a>` : '<p class="note">Falta configurar el número de WhatsApp en el panel. Mientras tanto puedes copiar el mensaje. No se ha enviado nada.</p>'}<button type="button" class="btn alt full" data-copy>Copiar mensaje</button></div>`);
  $('.msg', d).textContent = text; $('[data-copy]', d).onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Mensaje copiado.'); } catch { const r = document.createRange(); r.selectNodeContents($('.msg', d)); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Mensaje seleccionado: cópialo con el menú del dispositivo.'); } };
}
export const orderText = (o) => [`Hola, quiero confirmar este pedido en ${S.settings.storeName}.`, '', `Referencia: ${o.ref}`, '', ...o.items.map((l) => `Producto: ${l.brand} ${l.name}\nModelo: ${l.sku}\nColor: ${l.color}\nTalla: EU ${l.size}\nModalidad: ${l.encargo ? 'por encargo' : l.confirm ? 'en stock, talla por confirmar' : 'en stock'}\nCantidad: ${l.qty}\nPrecio: ${money(l.price)}\n`), ...(o.discount ? [`Descuento ${o.code}: -${money(o.discount)}`] : []), `Envío: ${o.shipping == null ? 'por confirmar' : o.shipping === 0 ? 'gratis' : money(o.shipping)}`, `Total: ${money(o.total)}`, ...(o.deposit ? [`Anticipo para encargar: ${money(o.deposit)}`, `Resto${o.shipping == null ? ' sin envío' : ''}: ${money(round(o.total - o.deposit))}`] : []), '', ...(o.delivery ? [`Entrega: ${o.delivery}`] : []), ...(o.payMethod ? [`Forma de pago: ${o.payMethod}`] : []), `Nombre: ${o.customer.name}`, ...(o.customer.city ? [`Ciudad: ${o.customer.city}`] : [])].join('\n');

/* checkout */
const FIELDS = [['name', 'Nombre y apellidos', 'text', 'name', 1], ['phone', 'Teléfono', 'tel', 'tel', 1], ['email', 'Correo electrónico', 'email', 'email', 0], ['address', 'Dirección', 'text', 'street-address', 1], ['city', 'Ciudad', 'text', 'address-level2', 1]];
const draft = { get: () => { try { return JSON.parse(sessionStorage.getItem('vm.co') || '{}'); } catch { return {}; } }, set: (v) => { try { v ? sessionStorage.setItem('vm.co', JSON.stringify(v)) : sessionStorage.removeItem('vm.co'); } catch { /* sin almacenamiento */ } } };
function vCheckout() {
  if (!S.cart.length) return `<div class="w"><div class="empty"><h1>Tu carrito está vacío</h1><p>Añade al menos un par para hacer el pedido.</p>${a('c-todo', 'Ver el catálogo', 'class="btn"')}</div></div>`;
  const v = draft.get(), fd = ([n, t, ty, ac, rq]) => `<div class="fd"><label for="co-${n}">${t}${rq ? '' : ' <span class="muted" style="font-weight:400">(opcional)</span>'}</label><input id="co-${n}" name="${n}" type="${ty}" autocomplete="${ac}" ${rq ? 'required' : ''} maxlength="160" value="${esc(v[n])}" aria-describedby="er-${n}"><small class="err" id="er-${n}"></small></div>`;
  return `<div class="w"><div class="ch"><h1>Tu pedido</h1></div><div class="co"><form id="co" novalidate><h2>Contacto</h2><div class="two">${FIELDS.slice(0, 3).map(fd).join('')}</div><h2>Entrega</h2><div class="two"><div class="fd"><label for="co-deliveryId">Cómo lo recibes</label><select id="co-deliveryId" name="deliveryId" aria-describedby="er-deliveryId"><option value="">Elige una opción</option>${S.settings.delivery.map((x) => `<option value="${esc(x.id)}" ${v.deliveryId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><small class="err" id="er-deliveryId"></small></div>${FIELDS.slice(3).map(fd).join('')}</div><div class="fd"><label for="co-notes">Notas <span class="muted" style="font-weight:400">(opcional)</span></label><textarea id="co-notes" name="notes" maxlength="500">${esc(v.notes)}</textarea></div><h2>Pago</h2><div class="fd"><label for="co-payMethod">Cómo quieres pagar</label><select id="co-payMethod" name="payMethod" aria-describedby="er-payMethod"><option value="">Elige una opción</option>${S.settings.payMethods.map((x) => `<option ${v.payMethod === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><small class="err" id="er-payMethod"></small></div><p class="muted">La web no cobra nada. Te pasamos los datos de pago por WhatsApp al confirmar tu talla.</p><div id="co-enc"></div><label class="ck2"><input type="checkbox" id="co-ok" name="ok" aria-describedby="er-ok"><span>He leído las ${a('info-legal', 'condiciones', 'style="text-decoration:underline"')} y la ${a('info-privacidad', 'política de privacidad', 'style="text-decoration:underline"')}.<br><small class="err" id="er-ok"></small></span></label><p id="co-err" class="err" role="alert"></p><button class="btn full" id="co-go">Registrar pedido de prueba</button></form><aside><h2 style="margin-bottom:12px">Resumen</h2><ul id="co-l"></ul><form id="cd" style="display:grid;grid-template-columns:1fr auto;gap:8px;margin:16px 0 4px"><label class="vh" for="cdi">Código de descuento</label><input id="cdi" class="in-t" placeholder="Código de descuento" value="${esc(S.code)}" autocapitalize="characters"><button class="mini">Aplicar</button></form><p id="cdm" role="status" style="min-height:26px"></p><div id="co-s"></div></aside></div></div>`;
}
async function wireCheckout() {
  const f = $('#co'); if (!f) return; if (config.backend === 'supabase') $('#co-go').textContent = 'Registrar pedido'; if (config.backend === 'static') $('#co-go').textContent = 'Preparar mi pedido';
  const draw = async () => { const t = await totals(); if (!$('#co-l')) return t; $('#co-l').innerHTML = S.cart.map((l) => { const p = find(l.productId), v = variant(p, l.variantId); return `<li style="display:grid;grid-template-columns:72px 1fr auto;gap:12px;padding:8px 0;align-items:center"><img src="${src(v.images[0], 1)}" alt="" width="72" height="60" style="aspect-ratio:6/5;object-fit:cover"><span><strong>${esc(full(p))}</strong><br><span style="font-size:14px">${esc(v.color)}, talla ${esc(l.size)}, ${l.qty} ud.</span><br>${modeTag(lineEnc(l))}</span><span class="price">${money(p.price * l.qty)}</span></li>`; }).join(''); $('#co-s').innerHTML = sumHtml(t); return t; };
  const msgs = validateCart(); await draw(); if (msgs.length) { if (!S.cart.length) return render(); $('#co-err').textContent = msgs.join(' '); }
  $('#co-enc').innerHTML = S.cart.some(lineEnc) ? `<div class="note"><strong>Llevas pares por encargo</strong><br>${esc(S.settings.encargo.terms)}</div><label class="ck2" style="margin-top:12px"><input type="checkbox" id="co-enc-ok" name="encok" aria-describedby="er-enc-ok"><span>Acepto las condiciones de encargo.<br><small class="err" id="er-enc-ok"></small></span></label>` : '';
  f.oninput = () => { const v = Object.fromEntries(new FormData(f)); delete v.encok; delete v.ok; draft.set(v); };
  $('#cd').onsubmit = async (e) => { e.preventDefault(); S.code = $('#cdi').value.trim().toUpperCase(); await draw(); const ok = !S.code || S.discount; $('#cdm').className = ok ? 'okc' : 'err'; $('#cdm').textContent = !S.code ? '' : ok ? 'Código aplicado.' : 'Ese código no existe, ha caducado o no llega al mínimo.'; if (!ok) { S.code = ''; } save(); };
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f)), er = {};
    if ((v.name || '').trim().length < 3) er.name = 'Escribe tu nombre y apellidos.'; if ((v.phone || '').replace(/\D/g, '').length < 7) er.phone = 'Escribe un teléfono con al menos 7 cifras.'; if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) er.email = 'Revisa el correo: falta la @ o el dominio.'; if (!v.deliveryId) er.deliveryId = 'Elige cómo quieres recibirlo.'; if ((v.address || '').trim().length < 5) er.address = 'Escribe calle y número.'; if (!(v.city || '').trim()) er.city = 'Escribe la ciudad.'; if (!v.payMethod) er.payMethod = 'Elige una forma de pago.'; if ($('#co-enc-ok') && !v.encok) er['enc-ok'] = 'Marca la casilla para encargar.'; if (!v.ok) er.ok = 'Marca la casilla para continuar.';
    for (const n of ['name', 'phone', 'email', 'deliveryId', 'address', 'city', 'payMethod', 'enc-ok', 'ok']) { if (!$('#co-' + n)) continue; $('#er-' + n).textContent = er[n] || ''; $('#co-' + n).setAttribute('aria-invalid', !!er[n]); }
    const k = Object.keys(er)[0]; if (k) return $('#co-' + k).focus();
    const b = $('#co-go'); if (b.disabled) return; b.disabled = true; const t = b.textContent; b.textContent = 'Comprobando stock…';
    try {
      const customer = Object.fromEntries(['name', 'phone', 'email', 'address', 'city', 'notes'].map((n) => [n, (v[n] || '').trim()]));
      S.lastOrder = await store.placeOrder({ items: S.cart.map(({ productId, variantId, size, qty, enc }) => ({ productId, variantId, size, qty, encargo: !!enc })), customer, deliveryId: v.deliveryId, payMethod: v.payMethod, code: S.discount ? S.code : null }); ls.set('order', S.lastOrder); S.cart = []; S.code = ''; draft.set(null); save(); await reload(); go('pedido');
    } catch (x) {
      b.disabled = false; b.textContent = t;
      if (x.code === 'STOCK') { await reload(); const m = validateCart(); if (!S.cart.length) { toast(m.join(' ')); return render(); } if (S.cart.some(lineEnc) !== !!$('#co-enc-ok')) { await render(); } else await draw(); $('#co-err').textContent = (m.join(' ') || 'El stock ha cambiado.') + ' Revisa el resumen y vuelve a intentarlo.'; }
      else $('#co-err').textContent = ['DISCOUNT', 'LIMIT', 'INVALID', 'QTY'].includes(x.code) ? x.message : !navigator.onLine ? 'No hay conexión. Tu carrito y tus datos siguen aquí: inténtalo cuando vuelvas a tener internet.' : 'No se ha podido registrar el pedido. Vuelve a intentarlo en un momento.';
    }
  };
}
function vOrder() {
  const o = S.lastOrder; if (!o) return null; const wa = S.settings.whatsapp.replace(/\D/g, ''), st = config.backend === 'static' && wa;
  return `<div class="w pg"><h1>${st ? 'Falta un paso' : 'Pedido registrado'}</h1><div class="stack"><p style="font-size:1.2rem">Tu referencia es <strong>${esc(o.ref)}</strong>.</p><p>${st ? 'Tu pedido está preparado, pero todavía no nos ha llegado. Envíalo por WhatsApp y te confirmamos la talla, el precio y la entrega antes de que pagues.' : ''}${!st && o.items.some((l) => !l.encargo && !l.confirm) ? 'Los pares en stock quedan apartados. ' : ''}${!st && o.deposit ? `El encargo empieza cuando confirmemos tu anticipo de ${money(o.deposit)}. ` : ''}${st ? '' : 'Envía ahora el resumen por WhatsApp para acordar el pago y la entrega.'}</p>${S.products.some((p) => p.demo) ? '<p class="note">Es un pedido de prueba: no se ha cobrado ni enviado nada.</p>' : ''}<div class="scroll"><table><tbody>${o.items.map((l) => `<tr><td><strong>${esc(l.brand)} ${esc(l.name)}</strong><br>${esc(l.color)}, EU ${esc(l.size)}<br>${modeTag(l.encargo)}</td><td>${l.qty} ud.</td><td class="price">${money(l.price * l.qty)}</td></tr>`).join('')}</tbody></table></div><div class="sum"><div class="tot"><span>Total${o.shipping == null ? ' sin envío' : ''}</span><span>${money(o.total)}</span></div>${o.deposit ? `<div class="dep"><span>Anticipo para encargar</span><span>${money(o.deposit)}</span></div>` : ''}</div>${st ? `<a class="btn full" href="https://wa.me/${wa}?text=${encodeURIComponent(orderText(o))}" target="_blank" rel="noopener">Enviar pedido por WhatsApp</a>` : ''}<button type="button" class="btn ${st ? 'alt ' : ''}full" data-wa-order>Ver mensaje de WhatsApp</button>${a('', 'Volver a la tienda', 'class="link" style="justify-content:center"')}</div></div>`;
}
function vInfo(id) {
  if (id === 'tallas') return `<div class="w pg"><h1>Guía de tallas</h1>${guideHtml()}</div>`;
  const p = S.settings.pages[id]; if (!p) return null; const s = S.settings, wa = s.whatsapp.replace(/\D/g, '');
  return `<div class="w pg"><h1>${esc(p.title)}</h1><div class="tx">${esc(p.body)}</div>${id === 'contacto' && (wa || s.email) ? `<p style="margin-top:24px">${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ''} ${s.email ? `<a class="link" href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ''}</p>` : ''}</div>`;
}
const vFavs = () => { const l = S.favs.map(find).filter(Boolean); return `<div class="w" style="padding-bottom:64px"><div class="ch"><h1>Favoritos</h1></div>${l.length ? `<div class="grid">${l.map((p) => card(p)).join('')}</div>` : `<div class="empty"><p>Toca el corazón de un modelo y lo tendrás aquí la próxima vez que entres desde este dispositivo.</p>${a('c-todo', 'Ver el catálogo', 'class="btn"')}</div>`}</div>`; };
const vBrands = () => `<section class="brands dark sec" style="min-height:60vh"><div class="w"><h1 style="margin-bottom:24px">Marcas</h1><ul>${usedBrands().map((b) => `<li>${a('m-' + slugify(b), `${esc(b)}<small>${S.products.filter((p) => p.brand === b).length}</small>`)}</li>`).join('')}</ul></div></section>`;
const v404 = () => `<div class="w"><div class="empty"><h1>Esta página no existe</h1><p>Puede que el modelo ya no esté en el catálogo o que el enlace esté incompleto.</p>${a('c-todo', 'Ver el catálogo', 'class="btn"')}${a('', 'Ir al inicio', 'class="link"')}</div></div>`;

/* ---------- pintado ---------- */
const view = {}; let prev = null; const scrolls = {};
function meta(k) {
  const n = S.settings.storeName, p = k.startsWith('p-') && S.products.find((x) => x.slug === k.slice(2)), h = $('#app h1')?.textContent;
  document.title = p ? `${full(p)} | ${n}` : k && h ? `${h} | ${n}` : `${n} | Zapatos en Caracas y La Victoria`; $('#ld')?.remove();
  if (p) { const s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld'; const abs = (u) => new URL(u, document.baseURI).href; s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: full(p), sku: p.sku, brand: { '@type': 'Brand', name: p.brand }, description: p.description, image: p.variants.flatMap((v) => v.images).filter((u) => !u.startsWith('data:')).map(abs), offers: { '@type': 'Offer', price: p.price, priceCurrency: S.settings.currency, availability: 'https://schema.org/' + (inStock(p) ? 'InStock' : p.preorder ? 'PreOrder' : 'OutOfStock') } }).replace(/</g, '\\u003c'); document.head.append(s); }
}
export async function render(nav) {
  const k = currentKey(), app = $('#app'), moved = prev !== null && prev !== k; if (moved) closeAll(); app.oninput = app.onsubmit = app.onchange = app.onclick = null; io?.disconnect(); chrome();
  if (k === 'admin' && config.backend !== 'static') { const m = await import('./admin.js'); prev = k; document.title = `Panel | ${S.settings.storeName}`; await m.mountAdmin(app, { store, reload }); if (moved) scrollTo(0, 0); return; }
  const html = !k ? vHome() : k.startsWith('p-') ? vProduct(k.slice(2)) : k === 'c-marcas' ? vBrands() : /^(c|cat|m)-/.test(k) ? vCollection(k) : k.startsWith('info-') ? vInfo(k.slice(5)) : k === 'favoritos' ? vFavs() : k === 'checkout' ? vCheckout() : k === 'pedido' ? vOrder() : null;
  app.innerHTML = html ?? v404(); meta(k);
  wireClips(); if (!k) wireHero(); if (k.startsWith('p-')) wireProduct(); if (/^(c|cat|m)-/.test(k)) wireCollection(k); if (k === 'checkout') wireCheckout(); if (k === 'info-tallas') wireGuide(app);
  if (moved) { scrollTo(0, back ? scrolls[k] || 0 : 0); if (!back) app.focus({ preventScroll: true }); say(document.title); } back = false; prev = k;
}
function wireHero() {
  const t = $('#hero'); if (!t) return; const n = t.children.length, at = () => Math.round(t.scrollLeft / t.clientWidth), to = (i) => t.scrollTo({ left: ((i + n) % n) * t.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  t.onscroll = () => { const i = at(); $$('[data-dot]').forEach((d, j) => d.setAttribute('aria-current', i === j)); }; view.hero = (d) => to(at() + d); view.dot = to; t.onkeydown = (e) => { if (/Arrow(Left|Right)/.test(e.key)) { e.preventDefault(); view.hero(e.key === 'ArrowRight' ? 1 : -1); } };
}
let back = false, clicked = false; addEventListener('popstate', () => { back = !clicked; clicked = false; if (config.routing === 'path') render(true); }); addEventListener('hashchange', () => render(true));
let st = 0; addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => { scrolls[currentKey()] = scrollY; }, 120); }, { passive: true });
async function reload() { const d = await store.load(); S.products = d.products; S.settings = d.settings; }

document.addEventListener('click', (e) => {
  const t = e.target, b = (s) => t.closest(s); let x; if ((x = b('a[href^="#"]')) && x.getAttribute('href') !== location.hash) clicked = true;
  if (config.routing === 'path' && (x = b('a[href^="/"]')) && !x.target && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); history.pushState(null, '', x.getAttribute('href')); return render(true); }
  if (b('#skip')) { $('#app').focus(); return; } if (b('[data-menu]')) return menu(); if (b('[data-search]')) return searchPanel(); if (b('[data-cart]')) return cartDrawer(); if (b('[data-filters]')) return view.filters();
  if ((x = b('[data-short]'))) return openShort(x);
  if ((x = b('[data-pp]'))) { const v = x.parentElement.querySelector('video'); if (v.paused) { delete v.dataset.off; v.play(); } else { v.dataset.off = 1; v.pause(); } return; }
  if ((x = b('[data-chip]'))) return view.clear(x.dataset.chip, x.dataset.val); if (b('[data-clear]')) return view.clear();
  if ((x = b('[data-hero]'))) return view.hero(+x.dataset.hero); if ((x = b('[data-dot]'))) return view.dot(+x.dataset.dot);
  if ((x = b('[data-roll]'))) { const [id, d] = x.dataset.roll.split(','); const r = document.getElementById(id); return r.scrollBy({ left: d * r.clientWidth * .8, behavior: glide() }); }
  if ((x = b('[data-fav]'))) { const id = x.dataset.fav, on = !S.favs.includes(id); S.favs = on ? [id, ...S.favs] : S.favs.filter((f) => f !== id); save(); $$(`[data-fav="${CSS.escape(id)}"]`).forEach((f) => { f.setAttribute('aria-pressed', on); if (f.classList.contains('fav')) { f.classList.toggle('pop', on); } else f.textContent = on ? 'Guardado en favoritos' : 'Guardar en favoritos'; }); say(on ? 'Guardado en favoritos' : 'Quitado de favoritos'); if (currentKey() === 'favoritos') render().then(() => ($('#app .fav') || $('#app .btn'))?.focus()); return; }
  const c = b('[data-card]');
  if (c) { const p = find(c.dataset.card);
    if ((x = b('[data-sw]'))) { const h = document.createElement('div'); h.innerHTML = card(p, x.dataset.sw, 1); c.replaceWith(h.firstElementChild); $(`[data-card="${CSS.escape(p.id)}"] [data-sw="${CSS.escape(x.dataset.sw)}"]`)?.focus(); return; }
    if ((x = b('[data-quick]'))) { const q = document.createElement('div'); q.className = 'qs'; q.setAttribute('role', 'group'); q.setAttribute('aria-label', `Tallas de ${full(p)}`); q.innerHTML = sizeButtons(p, variant(p, c.dataset.v)); x.replaceWith(q); $('button:not([disabled])', q)?.focus(); return; }
    if ((x = b('.qs [data-size]'))) return add(p.id, c.dataset.v, x.dataset.size); }
  const pd = $('[data-pdp]'); if (pd) { const p = find(pd.dataset.pdp), s = SEL[p.id], v = variant(p, s.v);
    if ((x = b('.pick'))) { s.size = x.dataset.size; $$('.pick').forEach((y) => y.setAttribute('aria-pressed', y === x)); $('#szm').className = ''; $('#szm').textContent = sizeMsg(p, v, s.size); $('#addb').textContent = isEnc(p, v, s.size) ? 'Encargar mi talla' : 'Añadir al carrito'; $('#stk .btn').textContent = (isEnc(p, v, s.size) ? 'Encargar talla ' : 'Añadir talla ') + s.size; return; }
    if ((x = b('[data-var]'))) { s.v = x.dataset.var; const y = scrollY; $('#app').innerHTML = vProduct(p.slug); wireProduct(); wireClips(); scrollTo(0, y); $(`[data-var="${CSS.escape(s.v)}"]`).focus({ preventScroll: true }); return; }
    if ((x = b('[data-thumb]'))) return $('#gal').scrollTo({ left: x.dataset.thumb * $('#gal').clientWidth, behavior: glide() }); if ((x = b('[data-zoom]'))) return zoom(v.images, +x.dataset.zoom);
    if (b('[data-guide]')) { const d = dialog(`${head('Guía de tallas')}<div class="db">${guideHtml()}</div>`); return wireGuide(d); }
    if (b('[data-ask]')) return waDialog(`Hola, tengo una pregunta sobre ${full(p)} (${p.sku}), color ${v.color}${s.size ? ', talla EU ' + s.size : ''}.`, 'Preguntar por este par');
    if (b('[data-add]')) { if (!s.size) { const m = $('#szm'); m.className = 'err'; m.textContent = 'Elige una talla para añadirlo.'; $('.sizes').scrollIntoView({ block: 'center', behavior: glide() }); $('.pick:not([disabled])')?.focus({ preventScroll: true }); return; } return add(p.id, v.id, s.size); } }
  if (b('[data-wa-order]')) waDialog(orderText(S.lastOrder));
});

/* ---------- arranque ---------- */
let store;
// Sin await en el nivel superior: admin.js importa este módulo y se bloquearían entre sí.
async function boot() { try {
  store = await createStore(); await reload(); await render();
  store.onChange?.(async () => { await reload(); if (!$('dialog[open]') && !['checkout', 'admin'].includes(currentKey())) { const y = scrollY; await render(); scrollTo(0, y); } });
  addEventListener('storage', (e) => { if (e.key === 'vm.cart') { S.cart = list('cart'); counts(); if (currentKey() === 'checkout' && !$('dialog[open]')) render(); } });
} catch (e) {
  console.error(e); $('#app').innerHTML = `<div class="w"><div class="empty"><h1>No se ha podido cargar la tienda</h1><p>Comprueba tu conexión y vuelve a intentarlo.</p><button type="button" class="btn" id="retry">Reintentar</button></div></div>`; $('#retry').addEventListener('click', () => location.reload());
} }
boot();
