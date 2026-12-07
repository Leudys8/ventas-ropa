// assets/js/store.js - Lógica interactiva de la Tienda & Carrito estilo Instagram de T&B CLOTHING

let allProducts = [];
let filteredProducts = [];
let currentCategory = 'todos';
let currentSize = 'todos';
let searchQuery = '';
let selectedSizes = {}; // { [product_id]: selected_size }
let likedPosts = {}; // { [product_id]: boolean }
let postLikesCount = {}; // { [product_id]: number }
let currentUser = null;

// Clave en LocalStorage
const CART_STORAGE_KEY = 'tb_clothing_cart_v1';

// Cargar carrito desde LocalStorage
function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

// Guardar carrito en LocalStorage
function saveCart(cart) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (e) {}
  updateCartBadge();
  renderCartDrawer();
}

// Actualizar el contador del badge en el header
function updateCartBadge() {
  const cart = getCart();
  const count = cart.reduce((sum, item) => sum + item.cantidad, 0);
  const badge = document.getElementById('cartCountBadge');
  if (badge) {
    badge.textContent = count;
    badge.classList.remove('bounce');
    void badge.offsetWidth; // Trigger reflow
    badge.classList.add('bounce');
  }
}

// Notificación Toast Estilo Instagram
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.style.cssText = `
    background: #181818;
    border: 1px solid ${type === 'success' ? 'var(--ig-blue)' : 'var(--ig-red)'};
    color: #fff;
    padding: 12px 18px;
    border-radius: var(--radius-full);
    margin-bottom: 10px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.8);
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 0.85rem;
    font-weight: 700;
    animation: fadeIn 0.3s ease;
  `;
  toast.innerHTML = `<span>${type === 'success' ? '🛍️' : '⚠️'}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Iniciar aplicación
document.addEventListener('DOMContentLoaded', () => {
  initUserSession();
  loadPublicCatalog();
  updateCartBadge();
  setupEventListeners();
});

// Comprobar sesión actual
async function initUserSession() {
  try {
    const res = await fetch('api.php?action=auth_me');
    const json = await res.json();
    if (json.success && json.logged_in) {
      currentUser = json.user;
      renderUserHeaderBadge();
    }
  } catch (e) {
    console.error('Error fetching session:', e);
  }
}

// Renderizar badge de usuario en el header
function renderUserHeaderBadge() {
  const wrapper = document.getElementById('userActionSlot');
  if (!wrapper) return;

  if (currentUser) {
    if (currentUser.rol === 'admin') {
      wrapper.innerHTML = `
        <a href="admin.php" class="btn btn-secondary btn-sm" style="border-color:var(--accent-gold); color:var(--accent-gold);" title="Ir al panel de ventas y telemetría">
          👑 Panel Admin
        </a>
        <a href="logout.php" class="btn btn-secondary btn-sm" title="Cerrar sesión">
          🚪 Salir
        </a>
      `;
    } else {
      wrapper.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" onclick="openMyOrdersModal()" title="Ver mis compras">
          👤 ${escapeHtml(currentUser.nombre.split(' ')[0])}
        </button>
        <a href="logout.php" class="btn btn-secondary btn-sm" title="Cerrar sesión">
          🚪 Salir
        </a>
      `;
    }
  }
}

// Cargar catálogo público
async function loadPublicCatalog() {
  const grid = document.getElementById('productsGrid');
  if (grid) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 60px 20px; color:var(--ig-text-muted);">
        <div style="font-size:2.5rem; margin-bottom:12px;">📷</div>
        <div>Cargando feed exclusivo de T&B Clothing...</div>
      </div>
    `;
  }

  try {
    const res = await fetch('api.php?action=get_public_catalog');
    const json = await res.json();

    if (json.success) {
      allProducts = json.data || [];
      renderCategoryStories(json.categorias || []);
      renderSizePills(json.tallas || []);
      filterAndRenderProducts();
    } else {
      if (grid) grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 40px; color:var(--danger);">Error cargando prendas: ${json.error || ''}</div>`;
    }
  } catch (e) {
    if (grid) grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 40px; color:var(--danger);">Error al conectar con la tienda.</div>`;
  }
}

// Renderizar Historias de Instagram para categorías
function renderCategoryStories(categories) {
  const container = document.getElementById('storiesContainer');
  if (!container) return;

  const categoryIcons = {
    'todos': '✦',
    'Polo': '👕',
    'Sudadera': '🧥',
    'ABRIGO': '🧥',
    'PANTALON': '👖',
    'Pantalon': '👖',
    'Camiseta': '👕',
    'FRANELAS': '🎽'
  };

  let html = `
    <a href="https://www.instagram.com/tb.clothing__/" target="_blank" class="ig-story-item" title="Ver Instagram Oficial">
      <div class="ig-story-ring">
        <div class="ig-story-inner">
          <img src="assets/img/logo_white.png" alt="T&B">
        </div>
      </div>
      <span class="ig-story-label">@tb.clothing__</span>
    </a>

    <div class="ig-story-item" onclick="selectCategory('todos')">
      <div class="ig-story-ring ${currentCategory === 'todos' ? 'active-cat' : ''}">
        <div class="ig-story-inner">
          🔥
        </div>
      </div>
      <span class="ig-story-label">All Drops</span>
    </div>
  `;

  categories.forEach(cat => {
    const icon = categoryIcons[cat] || '✨';
    const isActive = currentCategory === cat;
    html += `
      <div class="ig-story-item" onclick="selectCategory('${escapeHtml(cat)}')">
        <div class="ig-story-ring ${isActive ? 'active-cat' : ''}">
          <div class="ig-story-inner">
            ${icon}
          </div>
        </div>
        <span class="ig-story-label">${escapeHtml(cat)}</span>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Renderizar pastillas de tallas
function renderSizePills(tallas) {
  const container = document.getElementById('sizePillsContainer');
  if (!container) return;

  const defaultSizes = ['S', 'M', 'L', 'XL', '2XL'];
  const allSizes = Array.from(new Set([...defaultSizes, ...tallas])).filter(Boolean);

  let html = `
    <button type="button" class="size-pill-btn ${currentSize === 'todos' ? 'active' : ''}" onclick="selectSize('todos')" title="Ver todas las tallas">
      ALL
    </button>
  `;

  allSizes.forEach(s => {
    html += `
      <button type="button" class="size-pill-btn ${currentSize === s ? 'active' : ''}" onclick="selectSize('${escapeHtml(s)}')">
        ${escapeHtml(s)}
      </button>
    `;
  });

  container.innerHTML = html;
}

// Seleccionar categoría
function selectCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('.ig-story-ring').forEach(ring => ring.classList.remove('active-cat'));
  // Actualizar historias seleccionadas
  renderCategoryStories(Array.from(new Set(allProducts.map(p => p.categoria))).filter(Boolean));
  filterAndRenderProducts();
}

// Seleccionar talla
function selectSize(s) {
  currentSize = s;
  document.querySelectorAll('.size-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.trim() === (s === 'todos' ? 'ALL' : s));
  });
  filterAndRenderProducts();
}

// Filtrar y renderizar productos
function filterAndRenderProducts() {
  const query = searchQuery.toLowerCase().trim();

  filteredProducts = allProducts.filter(p => {
    const matchCat = currentCategory === 'todos' || p.categoria === currentCategory;
    const matchSize = currentSize === 'todos' || p.talla.toUpperCase() === currentSize.toUpperCase();
    const matchSearch = query === '' || 
      p.prenda.toLowerCase().includes(query) || 
      (p.color && p.color.toLowerCase().includes(query)) ||
      (p.categoria && p.categoria.toLowerCase().includes(query));
    return matchCat && matchSize && matchSearch;
  });

  renderProductsGrid();
}

// Renderizar la cuadrícula de productos estilo Instagram Feed
function renderProductsGrid() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  if (filteredProducts.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 70px 20px; color:var(--ig-text-muted); background:var(--ig-card-bg); border:1px solid var(--ig-card-border); border-radius:var(--radius-lg);">
        <div style="font-size: 2.5rem; margin-bottom: 12px;">🔍</div>
        <h3 style="font-family:var(--font-serif); font-size:1.25rem; color:var(--ig-text); margin-bottom:8px;">No encontramos publicaciones con esos filtros</h3>
        <p style="font-size:0.85rem; max-width:400px; margin:0 auto 18px;">Prueba seleccionando otra historia de categoría o buscando otro modelo.</p>
        <button type="button" class="btn btn-secondary btn-sm" onclick="resetFilters()">
          ✦ Ver todo el Feed
        </button>
      </div>
    `;
    return;
  }

  // Agrupar items por nombre de prenda
  const grouped = {};
  filteredProducts.forEach(p => {
    const key = p.prenda.toUpperCase().trim();
    if (!grouped[key]) {
      grouped[key] = {
        name: p.prenda,
        categoria: p.categoria,
        precio_venta: p.precio_venta,
        color: p.color,
        imagen: p.imagen || '',
        variants: []
      };
    }
    grouped[key].variants.push(p);
    if (p.imagen && !grouped[key].imagen) {
      grouped[key].imagen = p.imagen;
    }
  });

  let html = '';
  Object.values(grouped).forEach(group => {
    const defaultVariant = group.variants[0];
    const groupKey = defaultVariant.id;

    if (!selectedSizes[groupKey]) {
      selectedSizes[groupKey] = defaultVariant.id;
    }

    const currentSelectedId = selectedSizes[groupKey];
    const activeVariant = group.variants.find(v => v.id === currentSelectedId) || defaultVariant;

    // Generar Likes aleatorios consistentes
    if (!postLikesCount[groupKey]) {
      postLikesCount[groupKey] = Math.floor(Math.random() * 80) + 42;
    }
    const isLiked = !!likedPosts[groupKey];
    const currentLikes = postLikesCount[groupKey] + (isLiked ? 1 : 0);

    const isLowStock = activeVariant.stock <= 2;
    const stockBadge = isLowStock
      ? `<span style="font-size:0.75rem; color:var(--warning); font-weight:700;">🔥 ¡Solo ${activeVariant.stock} disponible!</span>`
      : `<span style="font-size:0.75rem; color:var(--success); font-weight:600;">✓ ${activeVariant.stock} en stock</span>`;

    // Renderizado de Imagen o Placeholder Streetwear
    const mediaContent = (activeVariant.imagen || group.imagen)
      ? `<img src="${escapeHtml(activeVariant.imagen || group.imagen)}" alt="${escapeHtml(group.name)}" loading="lazy">`
      : `
        <div class="ig-media-placeholder">
          <div class="ig-media-placeholder-icon">👕</div>
          <div class="ig-media-placeholder-title">${escapeHtml(group.name)}</div>
          <div style="font-size:0.72rem; color:var(--accent-gold-light); margin-top:6px; letter-spacing:0.1em; text-transform:uppercase;">T&B LUXURY STREETWEAR</div>
        </div>
      `;

    html += `
      <article class="ig-post-card">
        <!-- Post Header -->
        <div class="ig-post-header">
          <div class="ig-post-user">
            <div class="ig-user-avatar">
              <img src="assets/img/logo_white.png" alt="T&B Logo">
            </div>
            <div>
              <div class="ig-username-text">
                tb.clothing__ <span class="verified-badge">✓</span>
              </div>
              <div class="ig-post-location">${escapeHtml(group.categoria || 'STREETWEAR')} • Exclusivo</div>
            </div>
          </div>
          <div class="ig-post-dots" title="Opciones">• • •</div>
        </div>

        <!-- Post Image / Media -->
        <div class="ig-post-media" ondblclick="toggleLikePost(${groupKey})">
          ${mediaContent}
          <div class="ig-shopping-tag">
            <span>🛍️</span>
            <span>$${formatMoney(activeVariant.precio_venta)} RD$</span>
          </div>
        </div>

        <!-- Post Action Bar -->
        <div class="ig-post-actions-bar">
          <div class="ig-actions-left">
            <button type="button" class="ig-icon-btn ${isLiked ? 'liked' : ''}" onclick="toggleLikePost(${groupKey})" title="Me gusta">
              ${isLiked ? '❤️' : '🤍'}
            </button>
            <button type="button" class="ig-icon-btn" onclick="openWhatsAppInquiry('${escapeHtml(group.name)}', '${escapeHtml(activeVariant.talla)}', ${activeVariant.precio_venta})" title="Consultar por WhatsApp">
              💬
            </button>
            <button type="button" class="ig-icon-btn" onclick="sharePost('${escapeHtml(group.name)}')" title="Compartir">
              🚀
            </button>
          </div>
          <button type="button" class="ig-icon-btn" onclick="showToast('Guardado en tus favoritos 🔖')" title="Guardar">
            🔖
          </button>
        </div>

        <!-- Likes & Caption -->
        <div class="ig-post-content">
          <div class="ig-likes-count">
            ${currentLikes} Me gusta
          </div>

          <div class="ig-caption">
            <strong>tb.clothing__</strong> ${escapeHtml(group.name)}
            ${group.color ? ` — Color: ${escapeHtml(group.color)}.` : ''}
            Algodón premium pesado con corte oversized y acabado acid wash. ✦
          </div>

          <!-- Fila de Precio y Stock -->
          <div class="ig-price-row">
            <div>
              <span style="font-size:0.7rem; color:var(--ig-text-muted); text-transform:uppercase; display:block;">Precio de Venta:</span>
              <span class="ig-price-tag">$${formatMoney(activeVariant.precio_venta)} <span style="font-size:0.75rem; color:#fff;">RD$</span></span>
            </div>
            <div>
              ${stockBadge}
            </div>
          </div>

          <!-- Selector de Tallas -->
          <div>
            <span style="font-size:0.72rem; font-weight:700; color:var(--ig-text-muted); display:block; margin-bottom:6px;">Seleccionar Talla:</span>
            <div class="ig-size-selector">
              ${group.variants.map(v => `
                <button type="button" 
                  class="ig-size-chip ${v.id === activeVariant.id ? 'selected' : ''}" 
                  onclick="selectCardVariant(${groupKey}, ${v.id})">
                  ${escapeHtml(v.talla)} (${v.stock})
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Botón Comprar / Añadir a la Bolsa -->
          <button type="button" class="btn-ig-buy" onclick="addToCart(${activeVariant.id})">
            <span>🛍️ Añadir a la Bolsa de Compras</span>
          </button>
        </div>
      </article>
    `;
  });

  grid.innerHTML = html;
}

// Toggle Like
function toggleLikePost(groupKey) {
  likedPosts[groupKey] = !likedPosts[groupKey];
  renderProductsGrid();
}

// Consultar por WhatsApp directamente desde el post
function openWhatsAppInquiry(prenda, talla, precio) {
  const msg = `Hola T&B Clothing, vi la publicación de "${prenda}" (Talla ${talla}) por $${formatMoney(precio)} en la web y me gustaría comprarla.`;
  window.open(`https://wa.me/18094282906?text=${encodeURIComponent(msg)}`, '_blank');
}

// Compartir publicación
function sharePost(prenda) {
  if (navigator.share) {
    navigator.share({
      title: `T&B Clothing - ${prenda}`,
      text: `Mira esta prenda en T&B Clothing: ${prenda}`,
      url: window.location.href
    }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Enlace copiado al portapapeles 📋');
  }
}

// Seleccionar variante de talla en la tarjeta
function selectCardVariant(groupKey, variantId) {
  selectedSizes[groupKey] = variantId;
  renderProductsGrid();
}

// Limpiar filtros
function resetFilters() {
  currentCategory = 'todos';
  currentSize = 'todos';
  searchQuery = '';
  const searchInput = document.getElementById('searchStoreInput');
  if (searchInput) searchInput.value = '';
  document.querySelectorAll('.size-pill-btn').forEach(btn => btn.classList.remove('active'));
  filterAndRenderProducts();
}

// Añadir al Carrito
function addToCart(productId) {
  const item = allProducts.find(p => p.id === productId);
  if (!item) {
    showToast('Producto no encontrado', 'error');
    return;
  }

  const cart = getCart();
  const existing = cart.find(ci => ci.id === productId);

  if (existing) {
    if (existing.cantidad + 1 > item.stock) {
      showToast(`No hay más stock disponible de ${item.prenda} (Talla ${item.talla})`, 'error');
      return;
    }
    existing.cantidad += 1;
  } else {
    cart.push({
      id: item.id,
      sku: item.sku,
      prenda: item.prenda,
      talla: item.talla,
      color: item.color,
      imagen: item.imagen || '',
      precio_venta: item.precio_venta,
      cantidad: 1,
      stock_max: item.stock
    });
  }

  saveCart(cart);
  showToast(`¡Añadiste "${item.prenda}" (Talla ${item.talla}) a la bolsa!`);
  openCartDrawer();
}

// Modificar cantidad en carrito
function changeCartQty(productId, delta) {
  const cart = getCart();
  const item = cart.find(ci => ci.id === productId);
  if (!item) return;

  const newQty = item.cantidad + delta;
  if (newQty <= 0) {
    removeFromCart(productId);
    return;
  }

  if (newQty > item.stock_max) {
    showToast(`Solo disponemos de ${item.stock_max} unidades`, 'error');
    return;
  }

  item.cantidad = newQty;
  saveCart(cart);
}

// Eliminar del Carrito
function removeFromCart(productId) {
  let cart = getCart();
  cart = cart.filter(ci => ci.id !== productId);
  saveCart(cart);
  showToast('Prenda removida de la bolsa');
}

// Vaciar carrito
function clearCart() {
  saveCart([]);
  showToast('Bolsa vaciada');
}

// Renderizar Drawer del Carrito Estilo Instagram Shop
function renderCartDrawer() {
  const body = document.getElementById('cartDrawerItems');
  const totalAmountEl = document.getElementById('cartDrawerTotal');
  const subtotalAmountEl = document.getElementById('cartDrawerSubtotal');
  const checkoutBtn = document.getElementById('btnProceedCheckout');
  if (!body) return;

  const cart = getCart();

  if (cart.length === 0) {
    body.innerHTML = `
      <div class="cart-empty-state">
        <span class="cart-empty-icon">🛍️</span>
        <h4 style="font-family:var(--font-serif); font-size:1.15rem; color:#fff; margin-bottom:6px;">Tu bolsa está vacía</h4>
        <p style="font-size:0.85rem; color:var(--ig-text-muted);">Descubre las prendas exclusivas de nuestro feed y haz tu pedido.</p>
      </div>
    `;
    if (totalAmountEl) totalAmountEl.textContent = '$0.00';
    if (subtotalAmountEl) subtotalAmountEl.textContent = '$0.00';
    if (checkoutBtn) checkoutBtn.disabled = true;
    return;
  }

  let subtotal = 0;
  let html = '';

  cart.forEach(item => {
    const itemTotal = item.precio_venta * item.cantidad;
    subtotal += itemTotal;

    const thumbHtml = item.imagen 
      ? `<img src="${escapeHtml(item.imagen)}" alt="${escapeHtml(item.prenda)}">`
      : `<span style="font-size:1.4rem;">👕</span>`;

    html += `
      <div class="cart-item-row">
        <div class="cart-item-thumb">
          ${thumbHtml}
        </div>

        <div class="cart-item-info">
          <div class="cart-item-name">${escapeHtml(item.prenda)}</div>
          <div class="cart-item-meta">
            Talla: <strong>${escapeHtml(item.talla)}</strong>
            ${item.color ? ` • Color: ${escapeHtml(item.color)}` : ''}
          </div>
          <div class="cart-item-price">$${formatMoney(itemTotal)} RD$</div>
        </div>

        <div class="cart-item-controls">
          <button type="button" class="qty-btn" onclick="changeCartQty(${item.id}, -1)">−</button>
          <span class="qty-display">${item.cantidad}</span>
          <button type="button" class="qty-btn" onclick="changeCartQty(${item.id}, 1)">+</button>
          <button type="button" class="cart-item-remove" onclick="removeFromCart(${item.id})" title="Eliminar">🗑️</button>
        </div>
      </div>
    `;
  });

  body.innerHTML = html;
  if (totalAmountEl) totalAmountEl.textContent = '$' + formatMoney(subtotal);
  if (subtotalAmountEl) subtotalAmountEl.textContent = '$' + formatMoney(subtotal);
  if (checkoutBtn) checkoutBtn.disabled = false;
}

// Abrir y cerrar Drawer del Carrito
function openCartDrawer() {
  const drawer = document.getElementById('cartDrawerBackdrop');
  if (drawer) drawer.classList.add('active');
  renderCartDrawer();
}

function closeCartDrawer() {
  const drawer = document.getElementById('cartDrawerBackdrop');
  if (drawer) drawer.classList.remove('active');
}

// =========================================================
// CHECKOUT FLOW
// =========================================================
function openCheckoutModal() {
  const cart = getCart();
  if (cart.length === 0) {
    showToast('Tu carrito está vacío', 'error');
    return;
  }

  closeCartDrawer();
  const modal = document.getElementById('checkoutModal');
  if (!modal) return;

  if (currentUser) {
    document.getElementById('checkoutNombre').value = currentUser.nombre || '';
    document.getElementById('checkoutTelefono').value = currentUser.telefono || '';
    document.getElementById('checkoutDireccion').value = currentUser.direccion || '';
    document.getElementById('checkoutCiudad').value = currentUser.ciudad || 'Santo Domingo';
  }

  renderCheckoutSummary();
  modal.classList.add('active');
}

function closeCheckoutModal() {
  const modal = document.getElementById('checkoutModal');
  if (modal) modal.classList.remove('active');
}

function renderCheckoutSummary() {
  const listEl = document.getElementById('checkoutItemsList');
  const totalEl = document.getElementById('checkoutTotalDisplay');
  if (!listEl) return;

  const cart = getCart();
  let total = 0;
  let html = '';

  cart.forEach(item => {
    const itemTotal = item.precio_venta * item.cantidad;
    total += itemTotal;
    html += `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:0.85rem;">
        <span>${item.cantidad}x ${escapeHtml(item.prenda)} (Talla ${escapeHtml(item.talla)})</span>
        <strong style="color:var(--accent-gold);">$${formatMoney(itemTotal)}</strong>
      </div>
    `;
  });

  listEl.innerHTML = html;
  if (totalEl) totalEl.textContent = '$' + formatMoney(total);
}

// Enviar Pedido
async function submitOrder(e) {
  e.preventDefault();
  const cart = getCart();
  if (cart.length === 0) {
    showToast('El carrito está vacío', 'error');
    return;
  }

  const btnSubmit = document.getElementById('btnSubmitOrder');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '⚡ Procesando pedido...';
  }

  const payload = {
    nombre: document.getElementById('checkoutNombre').value.trim(),
    telefono: document.getElementById('checkoutTelefono').value.trim(),
    tipo_entrega: document.querySelector('input[name="tipo_entrega"]:checked')?.value || 'envio',
    direccion: document.getElementById('checkoutDireccion').value.trim(),
    ciudad: document.getElementById('checkoutCiudad').value.trim(),
    metodo_pago: document.getElementById('checkoutMetodoPago').value,
    notas: document.getElementById('checkoutNotas').value.trim(),
    items: cart.map(i => ({ id: i.id, cantidad: i.cantidad }))
  };

  try {
    const res = await fetch('api.php?action=create_public_order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (json.success) {
      saveCart([]);
      closeCheckoutModal();
      openOrderSuccessModal(json);
      loadPublicCatalog();
    } else {
      showToast(json.error || 'No se pudo procesar el pedido', 'error');
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '⚡ Confirmar y Realizar Pedido';
      }
    }
  } catch (err) {
    showToast('Error de conexión al enviar el pedido', 'error');
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = '⚡ Confirmar y Realizar Pedido';
    }
  }
}

// Modal de Éxito de Pedido
function openOrderSuccessModal(orderData) {
  const modal = document.getElementById('orderSuccessModal');
  if (!modal) return;

  const content = document.getElementById('orderSuccessContent');
  if (content) {
    content.innerHTML = `
      <div style="text-align:center; padding: 20px 0;">
        <div style="font-size:3.5rem; margin-bottom:12px;">🎉</div>
        <h3 style="font-family:var(--font-serif); font-size:1.5rem; color:var(--accent-gold); margin-bottom:8px;">
          ¡Pedido #${orderData.order_id} Confirmado!
        </h3>
        <p style="font-size:0.95rem; color:var(--ig-text-muted); margin-bottom:20px;">
          Hemos recibido tu orden por un total de <strong>$${formatMoney(orderData.total)} RD$</strong>.
        </p>

        <div style="background:#181818; border:1px solid var(--ig-card-border); border-radius:var(--radius-md); padding:16px; margin-bottom:24px; text-align:left; font-size:0.875rem;">
          <div style="font-weight:700; color:#fff; margin-bottom:6px;">📲 Confirmación Directa:</div>
          <div style="color:var(--ig-text-muted); line-height:1.5;">
            Haz clic en el botón inferior para abrir WhatsApp con el comprobante de tu compra y coordinar la entrega de inmediato con <strong>@tb.clothing__</strong>.
          </div>
        </div>

        <a href="${orderData.whatsapp_url}" target="_blank" class="btn btn-primary btn-block" style="background:#25D366; color:#fff; border-color:#25D366; font-size:1rem; padding:14px; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px;">
          <span>💬 Confirmar por WhatsApp con T&B Clothing</span>
        </a>
      </div>
    `;
  }

  modal.classList.add('active');
}

function closeOrderSuccessModal() {
  const modal = document.getElementById('orderSuccessModal');
  if (modal) modal.classList.remove('active');
}

// =========================================================
// MODAL DE AUTENTICACIÓN
// =========================================================
function openAuthModal(tab = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  switchModalAuthTab(tab);
  modal.classList.add('active');
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (modal) modal.classList.remove('active');
}

function switchModalAuthTab(tab) {
  const formLogin = document.getElementById('modalFormLogin');
  const formRegister = document.getElementById('modalFormRegister');
  const btns = document.querySelectorAll('.auth-modal-tab-btn');

  if (tab === 'login') {
    formLogin.style.display = 'block';
    formRegister.style.display = 'none';
    btns[0]?.classList.add('active');
    btns[1]?.classList.remove('active');
  } else {
    formLogin.style.display = 'none';
    formRegister.style.display = 'block';
    btns[0]?.classList.remove('active');
    btns[1]?.classList.add('active');
  }
}

async function submitModalLogin(e) {
  e.preventDefault();
  const email = document.getElementById('modalLoginEmail').value.trim();
  const password = document.getElementById('modalLoginPass').value.trim();

  try {
    const res = await fetch('api.php?action=auth_login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const json = await res.json();
    if (json.success) {
      currentUser = json.user;
      renderUserHeaderBadge();
      closeAuthModal();
      showToast(`¡Bienvenido de nuevo, ${currentUser.nombre}!`);
      if (currentUser.rol === 'admin') {
        window.location.href = 'admin.php';
      }
    } else {
      showToast(json.error || 'Credenciales incorrectas', 'error');
    }
  } catch (err) {
    showToast('Error al iniciar sesión', 'error');
  }
}

async function submitModalRegister(e) {
  e.preventDefault();
  const payload = {
    nombre: document.getElementById('modalRegNombre').value.trim(),
    email: document.getElementById('modalRegEmail').value.trim(),
    password: document.getElementById('modalRegPass').value.trim(),
    telefono: document.getElementById('modalRegTel').value.trim(),
    direccion: document.getElementById('modalRegDir').value.trim(),
    ciudad: document.getElementById('modalRegCiudad').value.trim()
  };

  try {
    const res = await fetch('api.php?action=auth_register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json.success) {
      currentUser = json.user;
      renderUserHeaderBadge();
      closeAuthModal();
      showToast(`¡Cuenta creada con éxito! Bienvenido, ${currentUser.nombre}`);
    } else {
      showToast(json.error || 'Error al registrar la cuenta', 'error');
    }
  } catch (err) {
    showToast('Error al crear la cuenta', 'error');
  }
}

// =========================================================
// MODAL MIS PEDIDOS (HISTORIAL DEL CLIENTE)
// =========================================================
async function openMyOrdersModal() {
  const modal = document.getElementById('myOrdersModal');
  if (!modal) return;
  modal.classList.add('active');

  const container = document.getElementById('myOrdersList');
  if (container) {
    container.innerHTML = '<div style="text-align:center; padding:30px; color:var(--ig-text-muted);">Cargando tu historial de compras...</div>';
  }

  try {
    const res = await fetch('api.php?action=get_my_orders');
    const json = await res.json();
    if (json.success) {
      renderMyOrders(json.orders || []);
    } else {
      if (container) container.innerHTML = `<div style="text-align:center; padding:20px; color:var(--danger);">${json.error || 'No se pudieron cargar los pedidos'}</div>`;
    }
  } catch (err) {
    if (container) container.innerHTML = '<div style="text-align:center; padding:20px; color:var(--danger);">Error cargando historial de pedidos.</div>';
  }
}

function closeMyOrdersModal() {
  const modal = document.getElementById('myOrdersModal');
  if (modal) modal.classList.remove('active');
}

function renderMyOrders(orders) {
  const container = document.getElementById('myOrdersList');
  if (!container) return;

  if (orders.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:40px 20px; color:var(--ig-text-muted);">
        <div style="font-size:2.5rem; margin-bottom:8px;">📦</div>
        <p>Aún no has realizado ninguna compra con tu cuenta.</p>
      </div>
    `;
    return;
  }

  let html = '';
  orders.forEach(ord => {
    const isPaid = ord.estado === 'Pagado';
    const statusClass = isPaid ? 'badge-pagado' : 'badge-pendiente';
    const statusText = isPaid ? '✓ Pagado' : '⏳ Pendiente de Entrega / Pago';

    html += `
      <div style="background:#181818; border:1px solid var(--ig-card-border); border-radius:var(--radius-sm); padding:16px; margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom:1px solid var(--ig-card-border); padding-bottom:8px;">
          <div>
            <span style="font-family:var(--font-serif); font-weight:800; color:#fff;">Pedido #${ord.order_id}</span>
            <span style="font-size:0.75rem; color:var(--ig-text-muted); margin-left:8px;">📅 ${ord.fecha}</span>
          </div>
          <span class="badge ${statusClass}">${statusText}</span>
        </div>

        <div style="margin-bottom:10px;">
          ${ord.items.map(it => `
            <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:4px;">
              <span>${it.cantidad}x ${escapeHtml(it.prenda)} (Talla ${escapeHtml(it.talla)})</span>
              <span style="color:var(--ig-text-muted);">$${formatMoney(it.subtotal)}</span>
            </div>
          `).join('')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--ig-card-border); padding-top:8px; font-size:0.9rem;">
          <span style="color:var(--ig-text-muted); font-size:0.8rem;">Método: ${ord.metodo_pago}</span>
          <span style="font-weight:800; color:var(--accent-gold);">Total: $${formatMoney(ord.total)} RD$</span>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Configurar oyentes de eventos
function setupEventListeners() {
  const searchInput = document.getElementById('searchStoreInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      filterAndRenderProducts();
    });
  }

  const radioEnvio = document.querySelectorAll('input[name="tipo_entrega"]');
  radioEnvio.forEach(radio => {
    radio.addEventListener('change', (e) => {
      const dirGroup = document.getElementById('checkoutDireccionGroup');
      if (dirGroup) {
        dirGroup.style.display = e.target.value === 'envio' ? 'block' : 'none';
      }
    });
  });

  const checkoutForm = document.getElementById('formCheckout');
  if (checkoutForm) {
    checkoutForm.addEventListener('submit', submitOrder);
  }

  const formLogin = document.getElementById('modalFormLogin');
  if (formLogin) {
    formLogin.addEventListener('submit', submitModalLogin);
  }
  const formReg = document.getElementById('modalFormRegister');
  if (formReg) {
    formReg.addEventListener('submit', submitModalRegister);
  }
}

// Utilidades
function formatMoney(amount) {
  return Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
