<?php
// index.php - Tienda Pública & Carrito de Compras de T&B CLOTHING
require_once __DIR__ . '/auth.php';
$currentUser = getCurrentUser();
?>
<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>T&B CLOTHING — Boutique & Luxury Streetwear</title>
  <link rel="icon" type="image/png" href="assets/img/logo_white.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/style.css?v=5">
  <link rel="stylesheet" href="assets/css/store.css?v=1">
</head>
<body>

  <!-- Barra Superior de Anuncios -->
  <div class="top-announcement-bar">
    ✦ Colección Streetwear Exclusiva • Envíos a todo el país • WhatsApp Oficial: 809-428-2906 ✦
  </div>

  <!-- Header Navegación de la Tienda -->
  <header class="store-header">
    <div class="store-header-inner">
      <a href="index.php" class="store-brand">
        <img src="assets/img/logo_white.png" alt="T&B Clothing Logo" class="store-logo-img">
        <div>
          <div class="store-title">T&B CLOTHING</div>
          <div class="store-subtitle">Streetwear & Boutique</div>
        </div>
      </a>

      <div class="store-actions">
        <a href="https://www.instagram.com/tb.clothing__/" target="_blank" class="ig-badge-link" style="display:inline-flex; align-items:center; gap:6px; font-size:0.8rem; padding:6px 12px; background:var(--bg-surface-elevated); border-radius:var(--radius-full); border:1px solid var(--border-color); color:var(--text-main); text-decoration:none;" title="Instagram Oficial">
          📷 @tb.clothing__
        </a>

        <!-- Slot dinámico de usuario -->
        <div id="userActionSlot" style="display:flex; align-items:center; gap:8px;">
          <?php if ($currentUser): ?>
            <?php if ($currentUser['rol'] === 'admin'): ?>
              <a href="admin.php" class="btn btn-secondary btn-sm" style="border-color:var(--accent-gold); color:var(--accent-gold);" title="Ir al panel de administración y telemetría">
                👑 Panel Admin
              </a>
              <a href="logout.php" class="btn btn-secondary btn-sm" title="Cerrar sesión">
                🚪 Salir
              </a>
            <?php else: ?>
              <button type="button" class="btn btn-secondary btn-sm" onclick="openMyOrdersModal()" title="Ver mis compras">
                👤 <?php echo htmlspecialchars(explode(' ', $currentUser['nombre'])[0]); ?>
              </button>
              <a href="logout.php" class="btn btn-secondary btn-sm" title="Cerrar sesión">
                🚪 Salir
              </a>
            <?php endif; ?>
          <?php else: ?>
            <button type="button" class="btn btn-secondary btn-sm" onclick="openAuthModal('login')">
              👤 Iniciar Sesión
            </button>
          <?php endif; ?>
        </div>

        <!-- Botón del Carrito -->
        <button type="button" class="btn-cart-trigger" onclick="openCartDrawer()" title="Abrir carrito de compras">
          <span>🛍️ Carrito</span>
          <span id="cartCountBadge" class="cart-badge-count">0</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Perfil Oficial Estilo Instagram (Lookbook & Bio) -->
  <section class="ig-profile-section">
    <div class="ig-profile-card">
      <div class="ig-profile-avatar-wrap">
        <div class="ig-profile-avatar-ring">
          <img src="assets/img/logo_white.png" alt="T&B Clothing" class="ig-profile-avatar">
        </div>
      </div>

      <div class="ig-profile-details">
        <div class="ig-profile-top-row">
          <h2 class="ig-profile-handle">
            tb.clothing__ <span class="verified-badge">✓</span>
          </h2>
          <div class="ig-profile-actions">
            <a href="https://www.instagram.com/tb.clothing__/" target="_blank" class="btn-ig-follow">
              📷 Seguir
            </a>
            <a href="https://wa.me/18094282906?text=Hola%20T%26B%20Clothing,%20quiero%20hacer%20un%20pedido" target="_blank" class="btn-ig-msg">
              💬 Contactar
            </a>
          </div>
        </div>

        <div class="ig-profile-stats">
          <div><strong id="statItemsCount">Exclusive</strong> drops</div>
          <div><strong>100%</strong> Original</div>
          <div><strong>24-48h</strong> Envíos</div>
        </div>

        <div class="ig-profile-bio">
          <span class="bio-title">T&B CLOTHING ✦ Luxury Streetwear & Boutique</span>
          <span class="bio-category">Tienda de ropa • Marca de indumentaria</span>
          <div>🔥 Algodón premium pesado | Corte Oversized | Acid Wash & Gráficos exclusivos</div>
          <div>🇩🇴 Envíos a todo el país | Pago contra entrega y transferencias</div>
          <a href="https://wa.me/18094282906" target="_blank" class="bio-link">
            🔗 wa.me/18094282906
          </a>
        </div>
      </div>
    </div>
  </section>

  <!-- Historias / Highlights de Instagram -->
  <section class="ig-stories-section">
    <div id="storiesContainer" class="ig-stories-scroll">
      <!-- Se llena dinámicamente con las categorías estilo Instagram Stories -->
    </div>
  </section>

  <!-- Barra de Filtros y Búsqueda -->
  <section id="catalogo" class="catalog-toolbar">
    <div class="toolbar-row">
      <div style="font-size:0.85rem; font-weight:700; color:var(--ig-text); display:flex; align-items:center; gap:8px;">
        <span>📸 Feed de Productos Exclusivos</span>
      </div>

      <!-- Barra de Búsqueda Rápida -->
      <div class="search-box-wrapper" style="min-width:240px; max-width:320px;">
        <span class="search-icon">🔍</span>
        <input type="text" id="searchStoreInput" class="search-input" placeholder="Buscar prenda en el feed...">
      </div>
    </div>

    <!-- Filtro de Tallas -->
    <div style="display:flex; align-items:center; gap:12px; margin-top:2px;">
      <span style="font-size:0.75rem; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; color:var(--ig-text-muted);">
        Tallas:
      </span>
      <div id="sizePillsContainer" class="size-filter-row">
        <!-- Generado dinámicamente -->
      </div>
    </div>
  </section>

  <!-- Cuadrícula de Productos en Venta (Feed Instagram) -->
  <main class="products-grid" id="productsGrid">
    <!-- Se llena con store.js -->
  </main>

  <!-- ==================================================== -->
  <!-- SLIDE-OUT DRAWER DEL CARRITO DE COMPRAS               -->
  <!-- ==================================================== -->
  <div class="cart-drawer-backdrop" id="cartDrawerBackdrop" onclick="if(event.target === this) closeCartDrawer()">
    <aside class="cart-drawer">
      <div class="cart-drawer-header">
        <div class="cart-drawer-title">
          <span>🛍️</span> Bolsa de Compras • <span style="color:var(--ig-blue); font-size:0.85rem;">@tb.clothing__</span>
        </div>
        <button type="button" class="cart-drawer-close" onclick="closeCartDrawer()" title="Cerrar">✕</button>
      </div>

      <div class="cart-items-body" id="cartDrawerItems">
        <!-- Items dinámicos -->
      </div>

      <div class="cart-drawer-footer">
        <div class="cart-summary-line">
          <span>Subtotal:</span>
          <span id="cartDrawerSubtotal">$0.00</span>
        </div>
        <div class="cart-summary-line">
          <span>Envío:</span>
          <span style="color:var(--success); font-weight:700;">A coordinar / Contra entrega</span>
        </div>
        <div class="cart-summary-line total">
          <span>Total a Pagar:</span>
          <span id="cartDrawerTotal" class="total-amount">$0.00</span>
        </div>

        <button type="button" id="btnProceedCheckout" class="btn-checkout-proceed" onclick="openCheckoutModal()">
          ⚡ Proceder al Pago (Instagram Direct)
        </button>

        <div style="display:flex; justify-content:center; margin-top:10px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="clearCart()" style="font-size:0.75rem; color:var(--text-dim); border:none; background:transparent;">
            Vaciar bolsa de compras
          </button>
        </div>
      </div>
    </aside>
  </div>

  <!-- ==================================================== -->
  <!-- MODAL DE CHECKOUT / FINALIZAR PEDIDO                 -->
  <!-- ==================================================== -->
  <div class="modal-overlay" id="checkoutModal">
    <div class="modal-card" style="max-width: 580px;">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size:1.25rem; font-weight:800; color:var(--text-main);">
          🛍️ Finalizar tu Pedido
        </h3>
        <button type="button" class="action-btn" onclick="closeCheckoutModal()">✕</button>
      </div>
      <div class="modal-body">
        <form id="formCheckout">
          <!-- Resumen Rápido -->
          <div style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); border-radius:var(--radius-sm); padding:14px; margin-bottom:18px;">
            <div style="font-size:0.75rem; font-weight:800; letter-spacing:0.08em; text-transform:uppercase; color:var(--accent-gold); margin-bottom:10px;">
              Resumen de Prendas:
            </div>
            <div id="checkoutItemsList"></div>
            <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:10px; font-size:1.1rem; font-weight:800;">
              <span>Total Estimado:</span>
              <span id="checkoutTotalDisplay" style="color:var(--accent-gold); font-family:var(--font-serif);">$0.00</span>
            </div>
          </div>

          <!-- Datos de Contacto -->
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="checkoutNombre">Nombre y Apellido *</label>
              <input type="text" id="checkoutNombre" class="form-input" placeholder="Ej. Solin Pérez" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="checkoutTelefono">WhatsApp / Teléfono *</label>
              <input type="tel" id="checkoutTelefono" class="form-input" placeholder="Ej. 809-428-2906" required>
            </div>
          </div>

          <!-- Tipo de Entrega -->
          <div class="form-group" style="margin-bottom:14px;">
            <label class="form-label">Método de Entrega</label>
            <div style="display:flex; gap:16px; margin-top:6px;">
              <label style="display:flex; align-items:center; gap:8px; font-size:0.875rem; cursor:pointer;">
                <input type="radio" name="tipo_entrega" value="envio" checked style="accent-color:var(--accent-gold);">
                🚚 Envío a Domicilio
              </label>
              <label style="display:flex; align-items:center; gap:8px; font-size:0.875rem; cursor:pointer;">
                <input type="radio" name="tipo_entrega" value="retiro" style="accent-color:var(--accent-gold);">
                🏬 Retiro en Tienda / Estación
              </label>
            </div>
          </div>

          <!-- Dirección si es envío -->
          <div id="checkoutDireccionGroup">
            <div class="form-row">
              <div class="form-group" style="flex:2;">
                <label class="form-label" for="checkoutDireccion">Dirección de Entrega</label>
                <input type="text" id="checkoutDireccion" class="form-input" placeholder="Calle, sector, número...">
              </div>
              <div class="form-group" style="flex:1;">
                <label class="form-label" for="checkoutCiudad">Ciudad</label>
                <input type="text" id="checkoutCiudad" class="form-input" value="Santo Domingo">
              </div>
            </div>
          </div>

          <!-- Método de Pago -->
          <div class="form-group">
            <label class="form-label" for="checkoutMetodoPago">Método de Pago Preferido</label>
            <select id="checkoutMetodoPago" class="form-select">
              <option value="Efectivo">💵 Efectivo (Pago contra entrega)</option>
              <option value="Transferencia">🏦 Transferencia Bancaria (BHD, Banreservas, Popular)</option>
              <option value="ZELL">⚡ Zelle (ZELL)</option>
            </select>
          </div>

          <!-- Notas / Comentarios -->
          <div class="form-group">
            <label class="form-label" for="checkoutNotas">Notas Especiales / Instrucciones (opcional)</label>
            <input type="text" id="checkoutNotas" class="form-input" placeholder="Ej. Entregar después de las 2 PM, timbre azul...">
          </div>

          <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px;">
            <button type="button" class="btn btn-secondary" onclick="closeCheckoutModal()">Cancelar</button>
            <button type="submit" id="btnSubmitOrder" class="btn btn-primary" style="padding:12px 24px; font-weight:800;">
              ⚡ Confirmar y Realizar Pedido
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- ==================================================== -->
  <!-- MODAL DE ÉXITO DE COMPRA                             -->
  <!-- ==================================================== -->
  <div class="modal-overlay" id="orderSuccessModal">
    <div class="modal-card" style="max-width: 500px;">
      <div class="modal-body" id="orderSuccessContent">
        <!-- Dinámico con botón de WhatsApp -->
      </div>
      <div style="text-align:center; padding-bottom:16px;">
        <button type="button" class="btn btn-secondary btn-sm" onclick="closeOrderSuccessModal()">
          Cerrar y seguir viendo prendas
        </button>
      </div>
    </div>
  </div>

  <!-- ==================================================== -->
  <!-- MODAL DE AUTENTICACIÓN (LOGIN / REGISTRO)           -->
  <!-- ==================================================== -->
  <div class="modal-overlay" id="authModal">
    <div class="modal-card" style="max-width: 440px;">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size:1.15rem; font-weight:800;">
          ✦ Acceso Cliente
        </h3>
        <button type="button" class="action-btn" onclick="closeAuthModal()">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex; background:var(--bg-surface-elevated); border-radius:var(--radius-sm); padding:4px; margin-bottom:20px; border:1px solid var(--border-subtle);">
          <button type="button" class="auth-modal-tab-btn active" style="flex:1; padding:8px; border:none; background:var(--accent-gold); color:#070709; font-weight:700; border-radius:4px; cursor:pointer;" onclick="switchModalAuthTab('login')">
            Iniciar Sesión
          </button>
          <button type="button" class="auth-modal-tab-btn" style="flex:1; padding:8px; border:none; background:transparent; color:var(--text-muted); font-weight:700; border-radius:4px; cursor:pointer;" onclick="switchModalAuthTab('register')">
            Crear Cuenta
          </button>
        </div>

        <!-- Form Iniciar Sesión -->
        <form id="modalFormLogin">
          <div class="form-group" style="margin-bottom:14px;">
            <label class="form-label">Correo Electrónico</label>
            <input type="email" id="modalLoginEmail" class="form-input" placeholder="cliente@correo.com" required>
          </div>
          <div class="form-group" style="margin-bottom:20px;">
            <label class="form-label">Contraseña</label>
            <input type="password" id="modalLoginPass" class="form-input" placeholder="••••••••" required>
          </div>
          <button type="submit" class="btn btn-primary btn-block" style="padding:12px; font-weight:800;">
            Entrar
          </button>
        </form>

        <!-- Form Registro -->
        <form id="modalFormRegister" style="display:none;">
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Nombre Completo</label>
            <input type="text" id="modalRegNombre" class="form-input" placeholder="Ej. Carlos Mendoza" required>
          </div>
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Correo Electrónico</label>
            <input type="email" id="modalRegEmail" class="form-input" placeholder="carlos@correo.com" required>
          </div>
          <div class="form-row" style="margin-bottom:12px;">
            <div class="form-group">
              <label class="form-label">Teléfono / WhatsApp</label>
              <input type="tel" id="modalRegTel" class="form-input" placeholder="809-000-0000">
            </div>
            <div class="form-group">
              <label class="form-label">Ciudad</label>
              <input type="text" id="modalRegCiudad" class="form-input" placeholder="Santo Domingo">
            </div>
          </div>
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Dirección habitual</label>
            <input type="text" id="modalRegDir" class="form-input" placeholder="Calle, sector...">
          </div>
          <div class="form-group" style="margin-bottom:20px;">
            <label class="form-label">Contraseña (mín. 6 caracteres)</label>
            <input type="password" id="modalRegPass" class="form-input" minlength="6" placeholder="••••••••" required>
          </div>
          <button type="submit" class="btn btn-primary btn-block" style="padding:12px; font-weight:800;">
            Crear mi Cuenta
          </button>
        </form>
      </div>
    </div>
  </div>

  <!-- ==================================================== -->
  <!-- MODAL MIS PEDIDOS (HISTORIAL)                        -->
  <!-- ==================================================== -->
  <div class="modal-overlay" id="myOrdersModal">
    <div class="modal-card" style="max-width: 520px;">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size:1.2rem; font-weight:800;">
          📦 Mis Compras & Pedidos
        </h3>
        <button type="button" class="action-btn" onclick="closeMyOrdersModal()">✕</button>
      </div>
      <div class="modal-body">
        <div id="myOrdersList"></div>
      </div>
    </div>
  </div>

  <!-- Footer de la Tienda -->
  <footer class="store-footer">
    <div class="store-footer-inner">
      <div>
        <div class="footer-brand-title">T&B CLOTHING</div>
        <p style="font-size:0.85rem; color:var(--text-muted); line-height:1.6; max-width:320px;">
          Boutique urbana de streetwear de alta gama. Cortes exclusivos, ediciones limitadas y el mejor estilo para vestir.
        </p>
      </div>

      <div>
        <div style="font-size:0.8rem; font-weight:800; letter-spacing:0.1em; text-transform:uppercase; color:var(--accent-gold); margin-bottom:12px;">
          Atención al Cliente
        </div>
        <div style="font-size:0.85rem; color:var(--text-muted); line-height:1.8;">
          <div>📞 WhatsApp: <strong>809-428-2906</strong></div>
          <div>📷 Instagram: <a href="https://www.instagram.com/tb.clothing__/" target="_blank" style="color:var(--accent-gold); text-decoration:none;">@tb.clothing__</a></div>
          <div>🚚 Envíos a todo el territorio nacional</div>
        </div>
      </div>

      <div>
        <div style="font-size:0.8rem; font-weight:800; letter-spacing:0.1em; text-transform:uppercase; color:var(--accent-gold); margin-bottom:12px;">
          Métodos de Pago
        </div>
        <div style="font-size:0.85rem; color:var(--text-muted); line-height:1.8;">
          <div>✓ Efectivo contra entrega</div>
          <div>✓ Transferencias bancarias directas</div>
          <div>✓ Pagos internacionales vía Zelle</div>
        </div>
      </div>
    </div>

    <div class="footer-bottom-bar">
      <div>
        © 2026 T&B Clothing. Todos los derechos reservados.
      </div>
      <div>
        <a href="admin.php" class="footer-admin-link">
          🔒 Acceso Administrativo (Telemetría & Ventas)
        </a>
      </div>
    </div>
  </footer>

  <!-- Toast Container -->
  <div class="toast-container" id="toastContainer" style="position:fixed; bottom:24px; right:24px; z-index:9999;"></div>

  <script src="assets/js/store.js?v=1"></script>
</body>
</html>
