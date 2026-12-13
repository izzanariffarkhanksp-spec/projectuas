"use strict";

/* ==========================================================================
   1. DATA MASTER PRODUK KOSMETIK (Array of Objects)
   ========================================================================== */
const cosmeticCatalog = [
  {
    id: 101,
    sku: "LMR-01",
    name: "Azelaic Clarifying Serum 10%",
    category: "Serum & Treatment",
    skinMatch: "Berminyak",
    price: 149000,
    desc: "Mengontrol produksi sebum berlebih, meredakan kemerahan jerawat, dan menghaluskan tekstur pori.",
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: 102,
    sku: "LMR-02",
    name: "Pentavitin Deep Barrier Essence",
    category: "Cleanser & Toner",
    skinMatch: "Kering",
    price: 129000,
    desc: "Mengunci hidrasi hingga 72 jam dan memulihkan lapisan pelindung kulit yang mengelupas.",
    image: "https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: 103,
    sku: "LMR-03",
    name: "Tranexamic Radiance Ampoule",
    category: "Serum & Treatment",
    skinMatch: "Kusam",
    price: 165000,
    desc: "Kombinasi Tranexamic Acid & Alpha Arbutin untuk menyamarkan bekas jerawat dan meratakan warna kulit.",
    image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: 104,
    sku: "LMR-04",
    name: "Centella Calming Gel Cleanser",
    category: "Cleanser & Toner",
    skinMatch: "Sensitif",
    price: 98000,
    desc: "Pembersih wajah pH seimbang (5.5) tanpa SLS yang menenangkan kulit iritasi dan sensitif.",
    image: "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: 105,
    sku: "LMR-05",
    name: "Mineral Sheer Tint SPF 40 PA+++",
    category: "Complexion & Lip",
    skinMatch: "Sensitif",
    price: 185000,
    desc: "Skin tint ringan dengan perlindungan mineral UV dan hasil akhir sehat menyatu dengan warna kulit.",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: 106,
    sku: "LMR-06",
    name: "Airy Water-Gel Sunscreen SPF 50",
    category: "UV Protection",
    skinMatch: "Berminyak",
    price: 119000,
    desc: "Tabir surya bebas minyak dengan sensasi sejuk yang tidak meninggalkan residu putih.",
    image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80"
  }
];

/* ==========================================================================
   2. KONSTANTA & STATE
   ========================================================================== */
const CART_KEY = "lumiere_cart";
const RECEIPT_KEY = "lumiere_receipts";
const FREE_SHIPPING_MIN = 250000;
const SHIPPING_FEE = 15000;
const MAX_QTY = 20;
const MAX_RECEIPTS = 20;
const COD_VALUE = "COD (Bayar di Tempat)";

// Daftar voucher (object): kode -> nominal potongan
const VOUCHERS = { GLOW20: 20000 };

// Peta id input -> id elemen pesan error
const ERROR_IDS = {
  "buyer-name": "err-name",
  "buyer-phone": "err-phone",
  "courier-select": "err-courier",
  "payment-select": "err-payment",
  "buyer-address": "err-address"
};

const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">' +
    '<rect width="100%" height="100%" fill="#F1F0EC"/>' +
    '<text x="50%" y="50%" fill="#52525B" font-family="monospace" font-size="22" text-anchor="middle">LUMIERE LABS</text>' +
    "</svg>"
  );

let activeDiscount = 0;
let activeVoucher = "";
let lastFocusedBeforeDrawer = null;
let toastTimer = null;

/* ==========================================================================
   3. HELPER UMUM
   ========================================================================== */
// Mencegah XSS: semua teks dari pengguna wajib lewat fungsi ini sebelum masuk innerHTML
function esc(value) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, function (ch) {
    return map[ch];
  });
}

function formatIDR(amount) {
  return "Rp " + Number(amount || 0).toLocaleString("id-ID");
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function safeParse(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (err) {
    return fallback;
  }
}

function safeSave(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    return false;
  }
}

function findProduct(id) {
  return cosmeticCatalog.find(function (p) {
    return p.id === id;
  });
}

function showToast(message) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;

  if (window.jQuery) {
    // Fitur jQuery: animasi toast
    window.jQuery(toast).stop(true, true).fadeIn(180).delay(2300).fadeOut(300);
  } else {
    toast.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.style.display = "none";
    }, 2600);
  }
}

/* ==========================================================================
   4. MANAJEMEN KERANJANG (LocalStorage)
   Keranjang hanya menyimpan {id, qty}. Data produk selalu diambil dari katalog.
   ========================================================================== */
function loadCart() {
  const raw = safeParse(CART_KEY, []);
  if (!Array.isArray(raw)) return [];

  const clean = [];
  for (let i = 0; i < raw.length; i++) {
    const id = Number(raw[i] && raw[i].id);
    const qty = Math.floor(Number(raw[i] && raw[i].qty));
    if (findProduct(id) && qty > 0) {
      const existing = clean.find(function (c) {
        return c.id === id;
      });
      if (existing) {
        existing.qty = Math.min(MAX_QTY, existing.qty + qty);
      } else {
        clean.push({ id: id, qty: Math.min(MAX_QTY, qty) });
      }
    }
  }
  return clean;
}

function saveCart(cart) {
  safeSave(CART_KEY, cart);
  syncCartCounters();
}

function getDetailedCart() {
  return loadCart().map(function (line) {
    return Object.assign({}, findProduct(line.id), { qty: line.qty });
  });
}

function calcSubtotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += items[i].price * items[i].qty;
  }
  return total;
}

function calcBill(subtotal) {
  let shipping = 0;
  if (subtotal > 0 && subtotal < FREE_SHIPPING_MIN) {
    shipping = SHIPPING_FEE;
  }
  const discount = subtotal > 0 ? Math.min(activeDiscount, subtotal) : 0;
  const total = Math.max(0, subtotal + shipping - discount);
  return { subtotal: subtotal, shipping: shipping, discount: discount, total: total };
}

function syncCartCounters() {
  const cart = loadCart();
  let totalItems = 0;
  for (let i = 0; i < cart.length; i++) {
    totalItems += cart[i].qty;
  }

  setText("nav-cart-count", totalItems);
  setText("drawer-badge", totalItems);

  const link = document.getElementById("drawer-checkout-link");
  if (link) {
    link.classList.toggle("is-disabled", totalItems === 0);
    link.setAttribute("aria-disabled", String(totalItems === 0));
  }

  const submitBtn = document.getElementById("submit-order-btn");
  if (submitBtn) submitBtn.disabled = totalItems === 0;
}

function addItemToCart(productId) {
  const product = findProduct(productId);
  if (!product) return;

  const cart = loadCart();
  const existing = cart.find(function (item) {
    return item.id === productId;
  });

  if (existing) {
    if (existing.qty >= MAX_QTY) {
      showToast("Maksimal " + MAX_QTY + " pcs untuk satu produk.");
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }

  saveCart(cart);
  refreshCartViews();

  if (document.getElementById("cart-drawer")) {
    openCartDrawer();
  } else {
    showToast(product.name + " ditambahkan ke tas belanja.");
  }
}

function modifyCartQty(productId, change) {
  const cart = loadCart();
  const idx = cart.findIndex(function (item) {
    return item.id === productId;
  });
  if (idx === -1) return;

  const next = cart[idx].qty + change;
  if (next > MAX_QTY) {
    showToast("Maksimal " + MAX_QTY + " pcs untuk satu produk.");
    return;
  }

  if (next <= 0) {
    cart.splice(idx, 1);
  } else {
    cart[idx].qty = next;
  }

  saveCart(cart);
  refreshCartViews();
}

function removeCartItem(productId) {
  const cart = loadCart().filter(function (item) {
    return item.id !== productId;
  });
  saveCart(cart);
  refreshCartViews();
}

function refreshCartViews() {
  renderCartDrawer();
  renderCheckoutSummary();
}

// Satu handler untuk semua tombol +, -, hapus (event delegation)
function handleCartAction(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;

  if (action === "inc") modifyCartQty(id, 1);
  else if (action === "dec") modifyCartQty(id, -1);
  else if (action === "remove") removeCartItem(id);
}

function qtyControlsHTML(item) {
  return (
    '<div class="drawer-qty">' +
    '<button type="button" data-action="dec" data-id="' + item.id + '" aria-label="Kurangi jumlah ' + item.name + '">&minus;</button>' +
    '<span aria-live="polite">' + item.qty + "</span>" +
    '<button type="button" data-action="inc" data-id="' + item.id + '" aria-label="Tambah jumlah ' + item.name + '">+</button>' +
    "</div>"
  );
}

/* ==========================================================================
   5. HALAMAN BERANDA: JQUERY SKIN-TYPE RECOMMENDER
   ========================================================================== */
function buildSkinResultHTML(skin, matches) {
  let html =
    '<span class="mono-tag">REKOMENDASI UNTUK KULIT ' + esc(skin).toUpperCase() +
    " // " + matches.length + " FORMULA</span>";

  for (const p of matches) {
    html +=
      '<div class="result-item">' +
        '<div class="result-info">' +
          '<span class="mono-tag">' + p.sku + " • " + p.category + "</span>" +
          "<h3>" + p.name + "</h3>" +
          "<p>" + p.desc + "</p>" +
          '<strong class="price-mono">' + formatIDR(p.price) + "</strong>" +
        "</div>" +
        '<button type="button" class="btn-solid js-add" data-id="' + p.id + '">+ Tambah ke Tas</button>' +
      "</div>";
  }

  html += '<a href="produk.html" class="result-link">Lihat semua di Etalase &rarr;</a>';
  return html;
}

function initSkinFinder() {
  if (!document.getElementById("skin-result-panel")) return;

  if (!window.jQuery) {
    const panel = document.getElementById("skin-result-panel");
    panel.style.display = "block";
    panel.textContent = "Fitur diagnosa membutuhkan jQuery. Periksa koneksi internet lalu muat ulang halaman.";
    return;
  }

  const $ = window.jQuery;

  $(".skin-btn").on("click", function () {
    $(".skin-btn").removeClass("active").attr("aria-pressed", "false");
    $(this).addClass("active").attr("aria-pressed", "true");

    const selectedSkin = String($(this).data("skin"));
    const matches = cosmeticCatalog.filter(function (p) {
      return p.skinMatch === selectedSkin;
    });

    if (matches.length > 0) {
      $("#skin-result-panel").hide().html(buildSkinResultHTML(selectedSkin, matches)).slideDown(250);
    }
  });

  $("#skin-result-panel").on("click", ".js-add", function () {
    addItemToCart(Number($(this).data("id")));
  });
}

/* ==========================================================================
   6. HALAMAN ETALASE PRODUK & SLIDE-OVER DRAWER
   ========================================================================== */
function renderApothecaryGrid(items) {
  const grid = document.getElementById("apothecary-grid");
  if (!grid) return;

  setText("product-count-label", "MENAMPILKAN " + items.length + " PRODUK");

  if (items.length === 0) {
    grid.innerHTML =
      '<div class="empty-state">' +
      "<p>Tidak ada produk kosmetik yang cocok dengan kriteria filter.</p>" +
      '<button type="button" id="reset-filter-btn" class="btn-ghost">Reset Filter</button>' +
      "</div>";
    return;
  }

  let html = "";
  for (let i = 0; i < items.length; i++) {
    const prod = items[i];
    html +=
      '<article class="item-card">' +
        '<div class="item-card-top">' +
          '<span class="sku-badge">' + prod.sku + "</span>" +
          '<img src="' + prod.image + '" alt="' + prod.name + '" loading="lazy" width="600" height="400">' +
        "</div>" +
        '<div class="item-card-body">' +
          '<span class="mono-tag">' + prod.category + "</span>" +
          "<h3>" + prod.name + "</h3>" +
          "<p>" + prod.desc + "</p>" +
          '<div class="item-card-bottom">' +
            '<span class="price-mono">' + formatIDR(prod.price) + "</span>" +
            '<button type="button" class="add-btn" data-id="' + prod.id + '">+ Tambah</button>' +
          "</div>" +
        "</div>" +
      "</article>";
  }
  grid.innerHTML = html;
}

function applyCatalogFilters() {
  const activeCatBtn = document.querySelector(".cat-filter.active");
  const selectedCat = activeCatBtn ? activeCatBtn.dataset.cat : "Semua";
  const searchInput = document.getElementById("catalog-search");
  const sortSelect = document.getElementById("sort-price");
  const searchVal = (searchInput ? searchInput.value : "").trim().toLowerCase();
  const sortVal = sortSelect ? sortSelect.value : "default";

  const filtered = cosmeticCatalog.filter(function (item) {
    const matchCat = selectedCat === "Semua" || item.category === selectedCat;
    const matchSearch =
      item.name.toLowerCase().includes(searchVal) ||
      item.desc.toLowerCase().includes(searchVal);
    return matchCat && matchSearch;
  });

  if (sortVal === "low-high") {
    filtered.sort(function (a, b) { return a.price - b.price; });
  } else if (sortVal === "high-low") {
    filtered.sort(function (a, b) { return b.price - a.price; });
  }

  renderApothecaryGrid(filtered);
}

function setActiveCategory(button) {
  document.querySelectorAll(".cat-filter").forEach(function (b) {
    b.classList.remove("active");
    b.setAttribute("aria-pressed", "false");
  });
  button.classList.add("active");
  button.setAttribute("aria-pressed", "true");
}

function resetCatalogFilters() {
  const search = document.getElementById("catalog-search");
  const sort = document.getElementById("sort-price");
  const allBtn = document.getElementById("cat-all");
  if (search) search.value = "";
  if (sort) sort.value = "default";
  if (allBtn) setActiveCategory(allBtn);
  applyCatalogFilters();
}

// Kontrol Laci Keranjang Samping (Drawer)
function openCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  const backdrop = document.getElementById("drawer-backdrop");
  if (!drawer || !backdrop) return;

  lastFocusedBeforeDrawer = document.activeElement;
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  backdrop.classList.add("show");
  document.body.classList.add("no-scroll");

  const closeBtn = document.getElementById("close-drawer-btn");
  if (closeBtn) closeBtn.focus();
}

function closeCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  const backdrop = document.getElementById("drawer-backdrop");
  if (!drawer || !backdrop) return;

  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  backdrop.classList.remove("show");
  document.body.classList.remove("no-scroll");

  if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
    lastFocusedBeforeDrawer.focus();
  }
}

function renderCartDrawer() {
  const box = document.getElementById("drawer-items");
  const totalEl = document.getElementById("drawer-total-price");
  if (!box || !totalEl) return;

  const items = getDetailedCart();
  if (items.length === 0) {
    box.innerHTML = '<p class="empty-note">Tas belanjamu masih kosong.</p>';
    totalEl.textContent = formatIDR(0);
    return;
  }

  let html = "";
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    html +=
      '<div class="drawer-item">' +
        '<img src="' + it.image + '" alt="' + it.name + '" loading="lazy" width="60" height="60">' +
        '<div class="drawer-item-meta">' +
          "<h4>" + it.name + "</h4>" +
          '<span class="price-mono">' + formatIDR(it.price) + "</span>" +
          qtyControlsHTML(it) +
        "</div>" +
      "</div>";
  }

  box.innerHTML = html;
  totalEl.textContent = formatIDR(calcSubtotal(items));
}

/* ==========================================================================
   7. HALAMAN CHECKOUT: RINGKASAN, VOUCHER, VALIDASI FORM, STRUK
   ========================================================================== */
function renderCheckoutSummary() {
  const list = document.getElementById("checkout-item-list");
  if (!list) return;

  const items = getDetailedCart();
  if (items.length === 0) {
    list.innerHTML =
      '<p class="empty-note">Belum ada item di keranjang. <a href="produk.html">Pilih produk dulu</a>.</p>';
    updateBillView(0);
    return;
  }

  let html = "";
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    html +=
      '<div class="checkout-line">' +
        '<div class="checkout-line-info">' +
          '<span class="checkout-line-name">' + it.name + "</span>" +
          '<span class="price-mono unit-price">' + formatIDR(it.price) + " / pcs</span>" +
          '<div class="line-controls">' +
            qtyControlsHTML(it) +
            '<button type="button" class="link-remove" data-action="remove" data-id="' + it.id + '">Hapus</button>' +
          "</div>" +
        "</div>" +
        '<span class="price-mono line-total">' + formatIDR(it.price * it.qty) + "</span>" +
      "</div>";
  }

  list.innerHTML = html;
  updateBillView(calcSubtotal(items));
}

function updateBillView(subtotal) {
  const bill = calcBill(subtotal);

  setText("bill-subtotal", formatIDR(bill.subtotal));
  if (bill.subtotal === 0) {
    setText("bill-shipping", formatIDR(0));
  } else if (bill.shipping === 0) {
    setText("bill-shipping", "GRATIS (Rp 0)");
  } else {
    setText("bill-shipping", formatIDR(bill.shipping));
  }
  setText("bill-discount", "- " + formatIDR(bill.discount));
  setText("bill-total", formatIDR(bill.total));

  let hint = "";
  if (subtotal > 0 && subtotal < FREE_SHIPPING_MIN) {
    hint = "Tambah belanja " + formatIDR(FREE_SHIPPING_MIN - subtotal) + " lagi untuk gratis ongkir.";
  } else if (subtotal >= FREE_SHIPPING_MIN) {
    hint = "Kamu mendapat gratis ongkir.";
  }
  setText("shipping-hint", hint);
}

function setPromoFeedback(message, isOk) {
  const feedback = document.getElementById("promo-feedback");
  if (!feedback) return;
  feedback.textContent = message;
  feedback.classList.remove("ok", "error");
  if (message) feedback.classList.add(isOk ? "ok" : "error");
}

function applyVoucher() {
  const input = document.getElementById("promo-input");
  if (!input) return;

  const code = input.value.trim().toUpperCase();
  const subtotal = calcSubtotal(getDetailedCart());

  if (!code) {
    setPromoFeedback("Masukkan kode voucher terlebih dahulu.", false);
  } else if (subtotal === 0) {
    activeDiscount = 0;
    activeVoucher = "";
    setPromoFeedback("Tambahkan produk ke keranjang sebelum memakai voucher.", false);
  } else if (Object.prototype.hasOwnProperty.call(VOUCHERS, code)) {
    activeDiscount = VOUCHERS[code];
    activeVoucher = code;
    setPromoFeedback("Voucher " + code + " berhasil diterapkan (-" + formatIDR(activeDiscount) + ").", true);
  } else {
    activeDiscount = 0;
    activeVoucher = "";
    setPromoFeedback("Kode voucher tidak valid. Coba ketik: GLOW20", false);
  }

  renderCheckoutSummary();
}

function normalizePhone(raw) {
  let phone = String(raw).replace(/[\s\-().]/g, "");
  if (phone.indexOf("+62") === 0) {
    phone = "0" + phone.slice(3);
  } else if (phone.indexOf("62") === 0) {
    phone = "0" + phone.slice(2);
  }
  return phone;
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(ERROR_IDS[inputId]);
  if (err) err.textContent = message;
  if (input) {
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
}

function clearAllFieldErrors() {
  Object.keys(ERROR_IDS).forEach(function (inputId) {
    setFieldError(inputId, "");
  });
}

function handleOrderSubmit(e) {
  e.preventDefault();

  const items = getDetailedCart();
  if (items.length === 0) {
    showToast("Keranjang masih kosong. Pilih produk di Etalase terlebih dahulu.");
    return;
  }

  const buyerName = document.getElementById("buyer-name").value.trim();
  const buyerPhone = normalizePhone(document.getElementById("buyer-phone").value.trim());
  const courier = document.getElementById("courier-select").value;
  const payment = document.getElementById("payment-select").value;
  const address = document.getElementById("buyer-address").value.trim();

  // Daftar aturan validasi: [id input, pesan error (kosong jika valid)]
  const checks = [
    ["buyer-name",
      buyerName.length < 3 ? "Nama penerima wajib diisi minimal 3 huruf."
      : /[^\p{L}\s'.\-]/u.test(buyerName) ? "Nama hanya boleh berisi huruf dan spasi."
      : ""],
    ["buyer-phone",
      !/^08[0-9]{8,12}$/.test(buyerPhone) ? "Nomor WhatsApp harus diawali 08 (10-14 digit), atau format +62."
      : ""],
    ["courier-select", !courier ? "Pilih salah satu layanan ekspedisi." : ""],
    ["payment-select", !payment ? "Pilih metode pembayaran." : ""],
    ["buyer-address", address.length < 10 ? "Alamat pengiriman wajib diisi lengkap (min. 10 karakter)." : ""]
  ];

  let firstInvalidId = "";
  for (let i = 0; i < checks.length; i++) {
    setFieldError(checks[i][0], checks[i][1]);
    if (checks[i][1] && !firstInvalidId) firstInvalidId = checks[i][0];
  }

  if (firstInvalidId) {
    document.getElementById(firstInvalidId).focus();
    return;
  }

  const bill = calcBill(calcSubtotal(items));
  const receipt = {
    receiptNo: "LMR-" + Date.now().toString().slice(-8),
    timestamp: new Date().toLocaleString("id-ID", {
      day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    }),
    buyerName: buyerName,
    buyerPhone: buyerPhone,
    courier: courier,
    payment: payment,
    address: address,
    status: payment === COD_VALUE ? "Bayar di Tempat" : "Menunggu Pembayaran",
    voucher: bill.discount > 0 ? activeVoucher : "",
    items: items.map(function (it) {
      return { id: it.id, name: it.name, price: it.price, qty: it.qty };
    }),
    subtotal: bill.subtotal,
    shipping: bill.shipping,
    discount: bill.discount,
    finalTotal: bill.total
  };

  const history = safeParse(RECEIPT_KEY, []);
  const list = Array.isArray(history) ? history : [];
  list.unshift(receipt);

  if (!safeSave(RECEIPT_KEY, list.slice(0, MAX_RECEIPTS))) {
    showToast("Gagal menyimpan struk. Penyimpanan browser mungkin dinonaktifkan.");
    return;
  }

  // Reset seluruh state setelah pesanan sukses
  activeDiscount = 0;
  activeVoucher = "";
  const promoInput = document.getElementById("promo-input");
  if (promoInput) promoInput.value = "";
  setPromoFeedback("", true);

  saveCart([]);
  document.getElementById("order-form").reset();
  clearAllFieldErrors();
  renderCheckoutSummary();
  renderReceipts();
  showToast("Pesanan berhasil! Struk " + receipt.receiptNo + " telah diterbitkan.");

  const section = document.getElementById("receipts-section");
  if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderReceipts() {
  const container = document.getElementById("receipts-container");
  if (!container) return;

  const stored = safeParse(RECEIPT_KEY, []);
  const history = Array.isArray(stored) ? stored : [];

  if (history.length === 0) {
    container.innerHTML = '<p class="empty-note">Belum ada arsip struk transaksi.</p>';
    return;
  }

  let html = "";
  for (let i = 0; i < history.length; i++) {
    const rec = history[i] || {};
    const recItems = Array.isArray(rec.items) ? rec.items : [];

    let itemsList = "";
    for (let j = 0; j < recItems.length; j++) {
      itemsList += "<div>• " + esc(recItems[j].name) + " (" + esc(recItems[j].qty) + "x)</div>";
    }

    let sumRows = "";
    if (rec.subtotal !== undefined) {
      sumRows =
        '<div class="ticket-sum">' +
          '<div><span>Subtotal</span><span>' + formatIDR(rec.subtotal) + "</span></div>" +
          '<div><span>Ongkir</span><span>' + (Number(rec.shipping) === 0 ? "GRATIS" : formatIDR(rec.shipping)) + "</span></div>" +
          '<div><span>Voucher' + (rec.voucher ? " (" + esc(rec.voucher) + ")" : "") + "</span><span>- " + formatIDR(rec.discount) + "</span></div>" +
        "</div>";
    }

    html +=
      '<article class="receipt-ticket" data-no="' + esc(rec.receiptNo) + '">' +
        '<div class="ticket-top">' +
          '<strong class="mono-tag ticket-no">' + esc(rec.receiptNo) + "</strong>" +
          '<span class="mono-tag">' + esc(rec.timestamp) + "</span>" +
        "</div>" +
        "<div><strong>Penerima:</strong> " + esc(rec.buyerName) + " (" + esc(rec.buyerPhone) + ")</div>" +
        "<div><strong>Kurir / Bayar:</strong> " + esc(rec.courier) + " • " + esc(rec.payment) + "</div>" +
        "<div><strong>Alamat:</strong> " + esc(rec.address) + "</div>" +
        '<div class="ticket-items">' + itemsList + "</div>" +
        sumRows +
        '<div class="ticket-total"><span>TOTAL TAGIHAN</span><span>' + formatIDR(rec.finalTotal) + "</span></div>" +
        '<div class="ticket-footer">' +
          '<span class="status-badge">' + esc(rec.status || "Diproses") + "</span>" +
          '<div class="ticket-actions">' +
            '<button type="button" class="ticket-btn" data-action="print" data-no="' + esc(rec.receiptNo) + '">Cetak</button>' +
            '<button type="button" class="ticket-btn" data-action="delete-receipt" data-no="' + esc(rec.receiptNo) + '">Hapus</button>' +
          "</div>" +
        "</div>" +
      "</article>";
  }

  container.innerHTML = html;
}

function printReceipt(receiptNo) {
  document.querySelectorAll(".receipt-ticket").forEach(function (t) {
    t.classList.toggle("print-target", t.dataset.no === receiptNo);
  });
  document.body.classList.add("printing-one");
  window.print();
}

function deleteReceipt(receiptNo) {
  const stored = safeParse(RECEIPT_KEY, []);
  const history = Array.isArray(stored) ? stored : [];
  const next = history.filter(function (rec) {
    return rec && rec.receiptNo !== receiptNo;
  });
  safeSave(RECEIPT_KEY, next);
  renderReceipts();
}

function handleReceiptAction(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  if (btn.dataset.action === "print") {
    printReceipt(btn.dataset.no);
  } else if (btn.dataset.action === "delete-receipt") {
    if (window.confirm("Hapus struk " + btn.dataset.no + " dari arsip?")) {
      deleteReceipt(btn.dataset.no);
    }
  }
}

/* ==========================================================================
   8. INISIALISASI HALAMAN
   ========================================================================== */
function initCatalogPage() {
  const grid = document.getElementById("apothecary-grid");
  if (!grid) return;

  const allBtn = document.getElementById("cat-all");
  if (allBtn) allBtn.textContent = "Semua Sediaan (" + cosmeticCatalog.length + ")";

  applyCatalogFilters();
  renderCartDrawer();

  // Event delegation untuk tombol di dalam grid
  grid.addEventListener("click", function (e) {
    const addBtn = e.target.closest(".add-btn");
    if (addBtn) {
      addItemToCart(Number(addBtn.dataset.id));
      return;
    }
    if (e.target.closest("#reset-filter-btn")) resetCatalogFilters();
  });

  document.querySelectorAll(".cat-filter").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setActiveCategory(this);
      applyCatalogFilters();
    });
  });

  const search = document.getElementById("catalog-search");
  const sort = document.getElementById("sort-price");
  if (search) search.addEventListener("input", applyCatalogFilters);
  if (sort) sort.addEventListener("change", applyCatalogFilters);

  const openBtn = document.getElementById("open-drawer-btn");
  const closeBtn = document.getElementById("close-drawer-btn");
  const backdrop = document.getElementById("drawer-backdrop");
  const drawerItems = document.getElementById("drawer-items");
  const checkoutLink = document.getElementById("drawer-checkout-link");

  if (openBtn) openBtn.addEventListener("click", openCartDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeCartDrawer);
  if (backdrop) backdrop.addEventListener("click", closeCartDrawer);
  if (drawerItems) drawerItems.addEventListener("click", handleCartAction);

  if (checkoutLink) {
    checkoutLink.addEventListener("click", function (e) {
      if (this.classList.contains("is-disabled")) {
        e.preventDefault();
        showToast("Tas belanjamu masih kosong.");
      }
    });
  }
}

function initCheckoutPage() {
  const list = document.getElementById("checkout-item-list");
  if (!list) return;

  renderCheckoutSummary();
  renderReceipts();

  list.addEventListener("click", handleCartAction);

  const promoBtn = document.getElementById("apply-promo-btn");
  const promoInput = document.getElementById("promo-input");
  if (promoBtn) promoBtn.addEventListener("click", applyVoucher);
  if (promoInput) {
    promoInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyVoucher();
      }
    });
  }

  const form = document.getElementById("order-form");
  if (form) {
    form.addEventListener("submit", handleOrderSubmit);

    // Hapus pesan error saat pengguna memperbaiki isian
    const clearOnEdit = function (e) {
      if (ERROR_IDS[e.target.id]) setFieldError(e.target.id, "");
    };
    form.addEventListener("input", clearOnEdit);
    form.addEventListener("change", clearOnEdit);
  }

  const receipts = document.getElementById("receipts-container");
  if (receipts) receipts.addEventListener("click", handleReceiptAction);

  const resetBtn = document.getElementById("reset-receipts-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (window.confirm("Hapus semua arsip struk? Tindakan ini tidak bisa dibatalkan.")) {
        try {
          localStorage.removeItem(RECEIPT_KEY);
        } catch (err) { /* abaikan */ }
        renderReceipts();
        showToast("Arsip struk dibersihkan.");
      }
    });
  }
}

function boot() {
  syncCartCounters();
  initSkinFinder();
  initCatalogPage();
  initCheckoutPage();

  // Esc menutup drawer
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeCartDrawer();
  });

  // Fallback gambar jika URL gambar gagal dimuat
  document.addEventListener("error", function (e) {
    const t = e.target;
    if (t && t.tagName === "IMG" && t.dataset.fallback !== "1") {
      t.dataset.fallback = "1";
      t.src = FALLBACK_IMG;
    }
  }, true);

  // Bersihkan mode cetak setelah dialog print ditutup
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("printing-one");
    document.querySelectorAll(".print-target").forEach(function (t) {
      t.classList.remove("print-target");
    });
  });

  // Sinkronkan antar-tab browser
  window.addEventListener("storage", function (e) {
    if (e.key === CART_KEY || e.key === null) {
      syncCartCounters();
      refreshCartViews();
    }
    if (e.key === RECEIPT_KEY || e.key === null) renderReceipts();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}