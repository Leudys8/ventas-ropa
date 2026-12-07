<?php
require_once __DIR__ . '/auth.php';
requireAdmin();
$currentUser = getCurrentUser();
?>
<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>T&B CLOTHING — Panel Administrador & Telemetría</title>
  <link rel="icon" type="image/png" href="assets/img/logo_white.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/style.css?v=5">
</head>
<body>

  <div class="app-container">
    <!-- Header Luxury Brand -->
    <header class="app-header">
      <div class="brand-wrapper">
        <img id="brandLogoImg" src="assets/img/logo_white.png" alt="T&B Clothing Logo" class="brand-logo-img">
        <div>
          <h1 class="brand-title">T&B CLOTHING <span style="font-size:0.55em; color:var(--accent-gold); font-weight:700; letter-spacing:0.05em; vertical-align:middle; margin-left:8px;">[ADMIN]</span></h1>
          <div class="brand-subtitle">
            <span class="live-badge"></span> Streetwear & Boutique • Panel de Control & Telemetría
            <a href="https://www.instagram.com/tb.clothing__/" target="_blank" class="ig-badge-link" title="Abrir Instagram oficial de T&B Clothing">
              📷 @tb.clothing__
            </a>
          </div>
        </div>
      </div>

      <div class="header-actions">
        <div style="display:flex; align-items:center; gap:8px; background:var(--bg-surface-elevated); padding:6px 12px; border-radius:var(--radius-sm); border:1px solid var(--border-color); font-size:0.825rem; font-weight:600; color:var(--accent-gold);">
          <span>👑 <?= htmlspecialchars($currentUser['nombre'] ?? 'Admin') ?></span>
        </div>
        <a href="index.php" class="btn btn-secondary btn-sm" title="Ir a la tienda pública con carrito">
          🛍️ Ver Tienda Web
        </a>
        <button id="btnThemeToggle" class="btn btn-secondary btn-sm" type="button">
          ☀️ Modo Claro
        </button>
        <div style="display:flex; gap:6px;">
          <a id="btnExportCurrent" href="api.php?action=export_csv&tab=ventas" class="btn btn-secondary btn-sm" title="Descargar datos en CSV/Excel">
            📥 Exportar Excel
          </a>
        </div>
        <a href="logout.php" class="btn btn-secondary btn-sm" style="color:var(--danger);" title="Cerrar sesión de administrador">
          🚪 Salir
        </a>
      </div>
    </header>

    <!-- Navigation Tabs (Pestañas del Documento) -->
    <nav class="nav-tabs" role="tablist">
      <button type="button" class="nav-tab-btn active" data-tab="tab-resumen">
        📊 Resumen General
      </button>
      <button type="button" class="nav-tab-btn" data-tab="tab-ventas">
        🛍️ Ventas
      </button>
      <button type="button" class="nav-tab-btn" data-tab="tab-inventario">
        📦 Inventario (<span id="tabCountInventario">53</span>)
      </button>
      <button type="button" class="nav-tab-btn" data-tab="tab-gastos">
        💸 Gastos (<span id="tabCountGastos">0</span>)
      </button>
      <button type="button" class="nav-tab-btn" data-tab="tab-proveedores">
        🚚 Proveedores (<span id="tabCountProveedores">1</span>)
      </button>
    </nav>

    <!-- ==================================================== -->
    <!-- PESTAÑA 1: RESUMEN GENERAL                           -->
    <!-- ==================================================== -->
    <section id="tab-resumen" class="tab-content-pane active">
      <!-- Instagram Lookbook Banner -->
      <div class="lookbook-banner">
        <div>
          <span style="font-size:0.75rem; font-weight:800; letter-spacing:0.12em; text-transform:uppercase; color:var(--accent-gold); display:block; margin-bottom:6px;">
            ✦ COLECCIÓN EXCLUSIVA STREETWEAR
          </span>
          <h2 class="lookbook-header-title">ESTILO & CALIDAD T&B CLOTHING</h2>
          <p class="lookbook-sub">
            Prendas seleccionadas con corte oversized, acabados vintage acid wash y gráficos exclusivos de la serie Majestik y Casual Collection.
          </p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <a href="https://www.instagram.com/tb.clothing__/" target="_blank" class="btn btn-primary btn-sm">
              📷 Visitar Instagram @tb.clothing__
            </a>
            <button type="button" class="btn btn-secondary btn-sm" onclick="document.querySelector('.nav-tab-btn[data-tab=\'tab-ventas\']').click()">
              ⚡ Nueva Venta
            </button>
          </div>
        </div>

        <div class="lookbook-img-strip">
          <img src="assets/img/instagram_feed.png" alt="T&B Clothing Feed">
        </div>
      </div>

      <!-- Bloque 1: Finanzas & Ganancias -->
      <h3 style="font-size:0.825rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:14px; letter-spacing:0.08em;">
        Desempeño Financiero
      </h3>
      <div class="kpis-grid" style="margin-bottom: 24px;">
        <div class="kpi-card highlight-sales">
          <div class="kpi-top">
            <span class="kpi-label">Ventas Registradas</span>
            <div class="kpi-icon icon-sales">💵</div>
          </div>
          <div class="kpi-value" id="resumenVentas">$0.00</div>
          <div class="kpi-sub" id="resumenVentasSub">0 ventas</div>
        </div>

        <div class="kpi-card highlight-cost">
          <div class="kpi-top">
            <span class="kpi-label">Costo Mercancía Vendida</span>
            <div class="kpi-icon icon-cost">🏷️</div>
          </div>
          <div class="kpi-value" id="resumenCosto">$0.00</div>
          <div class="kpi-sub">Inversión en prendas vendidas</div>
        </div>

        <div class="kpi-card highlight-profit">
          <div class="kpi-top">
            <span class="kpi-label">Ganancia Bruta</span>
            <div class="kpi-icon icon-profit">📈</div>
          </div>
          <div class="kpi-value" id="resumenGananciaBruta" style="color:var(--accent-gold);">$0.00</div>
          <div class="kpi-sub" style="color:var(--accent-gold);">Venta total menos costo</div>
        </div>

        <div class="kpi-card highlight-pending">
          <div class="kpi-top">
            <span class="kpi-label">Gastos del Negocio</span>
            <div class="kpi-icon icon-pending">🧾</div>
          </div>
          <div class="kpi-value" id="resumenGastos" style="color:var(--danger);">$0.00</div>
          <div class="kpi-sub">Envíos, publicidad, empaques</div>
        </div>

        <div class="kpi-card highlight-profit" style="grid-column: span 1 / -1;">
          <div class="kpi-top">
            <span class="kpi-label">Ganancia Neta Real (En Bolsillo)</span>
            <div class="kpi-icon icon-profit">💰</div>
          </div>
          <div class="kpi-value" id="resumenGananciaNeta" style="color:var(--accent-gold); font-size: 2.2rem;">$0.00</div>
          <div class="kpi-sub" style="color:var(--accent-gold);">Ganancia neta después de restar todos los gastos</div>
        </div>
      </div>

      <!-- Bloque 2: Inventario & Cobros -->
      <h3 style="font-size:0.825rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:14px; letter-spacing:0.08em;">
        Valor de Inventario & Cuentas por Cobrar
      </h3>
      <div class="kpis-grid" style="margin-bottom: 28px;">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Unidades Disponibles</span>
            <div class="kpi-icon icon-sales">📦</div>
          </div>
          <div class="kpi-value" id="resumenStockUds">0 uds</div>
          <div class="kpi-sub">Prendas en bodega listas</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Valor al Costo</span>
            <div class="kpi-icon icon-cost">🏷️</div>
          </div>
          <div class="kpi-value" id="resumenStockCosto">$0.00</div>
          <div class="kpi-sub">Capital invertido en stock</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Valor Potencial de Venta</span>
            <div class="kpi-icon icon-sales">🏷️</div>
          </div>
          <div class="kpi-value" id="resumenStockVenta">$0.00</div>
          <div class="kpi-sub">Ingreso estimado total</div>
        </div>

        <div class="kpi-card highlight-profit">
          <div class="kpi-top">
            <span class="kpi-label">Ganancia Proyectada Inventario</span>
            <div class="kpi-icon icon-profit">✨</div>
          </div>
          <div class="kpi-value" id="resumenGananciaProyectada" style="color:var(--accent-gold);">$0.00</div>
          <div class="kpi-sub" style="color:var(--accent-gold);">Por generar al liquidar stock</div>
        </div>

        <div class="kpi-card highlight-pending">
          <div class="kpi-top">
            <span class="kpi-label">Pendiente por Cobrar</span>
            <div class="kpi-icon icon-pending">⏳</div>
          </div>
          <div class="kpi-value" id="resumenPendienteCobro" style="color:var(--warning);">$0.00</div>
          <div class="kpi-sub" id="resumenPendientesCount" style="color:var(--warning);">0 pedidos sin cobrar</div>
        </div>
      </div>

      <!-- Métricas Top Prendas y Métodos -->
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 20px;">
        <div class="panel">
          <div class="panel-header">
            <h4 class="panel-title">🔥 Top Prendas Más Vendidas</h4>
          </div>
          <div class="panel-body" id="resumenTopPrendas">
            <!-- Dinámico -->
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h4 class="panel-title">💳 Métodos de Pago Más Usados</h4>
          </div>
          <div class="panel-body" id="resumenMetodosPago">
            <!-- Dinámico -->
          </div>
        </div>
      </div>
    </section>

    <!-- ==================================================== -->
    <!-- PESTAÑA 2: VENTAS                                    -->
    <!-- ==================================================== -->
    <section id="tab-ventas" class="tab-content-pane">
      <main class="main-grid">
        <!-- Panel Izquierdo: Formulario de Nueva Venta -->
        <aside>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">⚡ Registrar Venta</h2>
            </div>
            <div class="panel-body">
              <form id="formNewSale" autocomplete="off">
                <input type="hidden" id="sale_inventario_id" value="">

                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="fecha">Fecha</label>
                    <input type="date" id="fecha" class="form-input" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="cliente">Cliente</label>
                    <input type="text" id="cliente" class="form-input" placeholder="Ej. SOLIN, ALBERT..." required>
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="prenda">Prenda / Modelo</label>
                  <input type="text" id="prenda" class="form-input" placeholder="Escribe para autocompletar..." required>
                </div>

                <div class="form-group">
                  <label class="form-label">Talla</label>
                  <input type="text" id="talla" class="form-input" value="M" required style="margin-bottom:6px;">
                  <div class="size-chips">
                    <button type="button" class="size-chip-btn" data-size="S">S</button>
                    <button type="button" class="size-chip-btn active" data-size="M">M</button>
                    <button type="button" class="size-chip-btn" data-size="L">L</button>
                    <button type="button" class="size-chip-btn" data-size="XL">XL</button>
                    <button type="button" class="size-chip-btn" data-size="2XL">2XL</button>
                  </div>
                </div>

                <div class="form-row-3">
                  <div class="form-group">
                    <label class="form-label" for="cantidad">Cant.</label>
                    <input type="number" id="cantidad" class="form-input" value="1" min="1" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="precio_costo">Costo ($)</label>
                    <input type="number" step="0.01" id="precio_costo" class="form-input" placeholder="1200" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="precio_venta">Venta ($)</label>
                    <input type="number" step="0.01" id="precio_venta" class="form-input" placeholder="2700" required>
                  </div>
                </div>

                <!-- Calculador en vivo de ganancia -->
                <div class="profit-preview-box">
                  <div>
                    <div class="profit-preview-label">Ganancia estimada:</div>
                    <div class="profit-preview-val" id="previewGanancia">$0.00</div>
                  </div>
                  <div>
                    <span class="profit-margin-badge" id="previewMargen">0% margen</span>
                  </div>
                </div>

                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="estado">Estado</label>
                    <select id="estado" class="form-select">
                      <option value="Pagado">✓ Pagado</option>
                      <option value="Pendiente">⏳ Pendiente</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="metodo_pago">Método de Pago</label>
                    <select id="metodo_pago" class="form-select">
                      <option value="Efectivo">Efectivo</option>
                      <option value="ZELL">Zelle (ZELL)</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Tarjeta">Tarjeta</option>
                      <option value="Pendiente">Pendiente de cobro</option>
                    </select>
                  </div>
                </div>

                <div class="form-group" style="display:flex; align-items:center; gap:8px; margin: 12px 0;">
                  <input type="checkbox" id="descontar_stock" checked style="width:16px; height:16px; accent-color:var(--accent-gold);">
                  <label for="descontar_stock" style="font-size:0.85rem; cursor:pointer;">
                    Descontar automáticamente del inventario
                  </label>
                </div>

                <div class="form-group">
                  <label class="form-label" for="notas">Notas / Envío (opcional)</label>
                  <input type="text" id="notas" class="form-input" placeholder="Ej. Entregar en estación, envío domicilio...">
                </div>

                <button type="submit" class="btn btn-primary btn-block" style="padding: 12px; margin-top: 8px;">
                  ⚡ Registrar Venta
                </button>
              </form>
            </div>
          </div>
        </aside>

        <!-- Panel Derecho: Listado de Ventas -->
        <section>
          <div class="panel">
            <div class="table-controls">
              <div class="filter-pills">
                <button type="button" class="filter-pill active" data-filter="todos">
                  Todos <span class="pill-count" id="countTodos">0</span>
                </button>
                <button type="button" class="filter-pill" data-filter="Pendiente">
                  ⏳ Pendientes <span class="pill-count" id="countPendientes">0</span>
                </button>
                <button type="button" class="filter-pill" data-filter="Pagado">
                  ✓ Pagados <span class="pill-count" id="countPagados">0</span>
                </button>
                <button type="button" class="filter-pill filter-pill-anulado" data-filter="Anulado">
                  🚫 Anulados <span class="pill-count" id="countAnulados">0</span>
                </button>
              </div>

              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <div class="search-box-wrapper">
                  <span class="search-icon">🔍</span>
                  <input type="text" id="searchInput" class="search-input" placeholder="Buscar cliente, prenda, talla...">
                </div>
                <button type="button" class="btn btn-pdf btn-sm" onclick="openPdfModal()" title="Generar reporte PDF de ventas con rango de fechas">
                  📄 Reporte PDF
                </button>
              </div>
            </div>

            <div class="table-responsive">
              <table class="sales-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Prenda / Talla</th>
                    <th style="text-align:center;">Cant</th>
                    <th>Venta Total</th>
                    <th>Ganancia</th>
                    <th>Estado</th>
                    <th style="text-align:right;">Acciones</th>
                  </tr>
                </thead>
                <tbody id="salesTableBody">
                  <!-- Se llena dinámicamente -->
                </tbody>
              </table>
            </div>

            <!-- Paginación de Ventas (Padin) -->
            <div class="pagination-wrapper" id="salesPaginationWrapper">
              <div class="pagination-info">
                <span id="salesPaginationInfo">Mostrando 0–0 de 0 ventas</span>
                <div class="pagination-limit-selector">
                  <label for="salesPageSizeSelect">Mostrar:</label>
                  <select id="salesPageSizeSelect" class="form-select-sm">
                    <option value="15" selected>15 por pág.</option>
                    <option value="20">20 por pág.</option>
                    <option value="50">50 por pág.</option>
                    <option value="all">Todas</option>
                  </select>
                </div>
              </div>
              <div class="pagination-controls" id="salesPaginationControls">
                <!-- Botones de página dinámicos -->
              </div>
            </div>
          </div>
        </section>
      </main>
    </section>

    <!-- ==================================================== -->
    <!-- PESTAÑA 3: INVENTARIO                                -->
    <!-- ==================================================== -->
    <section id="tab-inventario" class="tab-content-pane">
      <div class="panel">
        <div class="table-controls">
          <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
            <div class="search-box-wrapper" style="max-width:300px;">
              <span class="search-icon">🔍</span>
              <input type="text" id="searchInventory" class="search-input" placeholder="Buscar prenda, color, talla...">
            </div>

            <select id="filterInvCategoria" class="form-select" style="width:auto; padding:8px 14px;">
              <option value="todos">Todas las categorías</option>
              <option value="Polo">Polos</option>
              <option value="Sudadera">Sudaderas</option>
            </select>

            <select id="filterInvStock" class="form-select" style="width:auto; padding:8px 14px;">
              <option value="todos">Todo el stock</option>
              <option value="disponible">En Stock (> 0)</option>
              <option value="agotado">Agotados (0)</option>
            </select>
          </div>

          <button type="button" class="btn btn-primary btn-sm" onclick="openNewInventoryModal()">
            ➕ Nueva Prenda al Inventario
          </button>
        </div>

        <div class="table-responsive">
          <table class="sales-table">
            <thead>
              <tr>
                <th style="width:50px;">Foto</th>
                <th>SKU</th>
                <th>Prenda / Modelo</th>
                <th>Categoría</th>
                <th>Talla</th>
                <th>Color</th>
                <th>Costo</th>
                <th>Precio Venta</th>
                <th>Ganancia/ud</th>
                <th style="text-align:center;">Stock Disp.</th>
                <th style="text-align:right;">Acciones</th>
              </tr>
            </thead>
            <tbody id="inventoryTableBody">
              <!-- Dinámico -->
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ==================================================== -->
    <!-- PESTAÑA 4: GASTOS DEL NEGOCIO                         -->
    <!-- ==================================================== -->
    <section id="tab-gastos" class="tab-content-pane">
      <div class="main-grid" style="grid-template-columns: 360px 1fr;">
        <!-- Formulario de Nuevo Gasto -->
        <aside>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">💸 Registrar Gasto</h2>
            </div>
            <div class="panel-body">
              <form id="formNewGasto">
                <div class="form-group">
                  <label class="form-label">Fecha</label>
                  <input type="date" id="gasto_fecha" class="form-input" required>
                </div>

                <div class="form-group">
                  <label class="form-label">Categoría</label>
                  <select id="gasto_categoria" class="form-select">
                    <option value="Publicidad">Publicidad (Instagram/TikTok)</option>
                    <option value="Envíos">Envíos / Domicilios</option>
                    <option value="Empaques">Bolsas / Empaques / Stickers</option>
                    <option value="Mercancía">Compra Mercancía Extra</option>
                    <option value="Operativo">Transporte / Operativo</option>
                    <option value="Otro">Otro gasto</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Descripción del Gasto</label>
                  <input type="text" id="gasto_descripcion" class="form-input" placeholder="Ej. Pauta Instagram, fundas boutique..." required>
                </div>

                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label">Monto ($)</label>
                    <input type="number" step="0.01" id="gasto_monto" class="form-input" placeholder="Ej. 1500" required>
                  </div>

                  <div class="form-group">
                    <label class="form-label">Método Pago</label>
                    <select id="gasto_metodo" class="form-select">
                      <option value="Efectivo">Efectivo</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Tarjeta">Tarjeta</option>
                      <option value="ZELL">Zelle</option>
                    </select>
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Proveedor / Beneficiario</label>
                  <input type="text" id="gasto_proveedor" class="form-input" placeholder="Ej. Meta Ads, Roywear...">
                </div>

                <div class="form-group">
                  <label class="form-label">Notas</label>
                  <input type="text" id="gasto_notas" class="form-input">
                </div>

                <button type="submit" class="btn btn-primary btn-block" style="padding: 12px; margin-top: 8px;">
                  💸 Guardar Gasto
                </button>
              </form>
            </div>
          </div>
        </aside>

        <!-- Listado de Gastos -->
        <section>
          <div class="panel">
            <div class="panel-header" style="justify-content:space-between;">
              <h3 class="panel-title">Historial de Gastos</h3>
              <div style="font-weight:700; color:var(--danger); font-size:1.1rem;">
                Total Gastos: <span id="labelTotalGastos">$0.00</span>
              </div>
            </div>
            <div class="table-responsive">
              <table class="sales-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Categoría</th>
                    <th>Descripción</th>
                    <th>Monto</th>
                    <th>Método</th>
                    <th>Proveedor</th>
                    <th style="text-align:right;">Acciones</th>
                  </tr>
                </thead>
                <tbody id="gastosTableBody">
                  <!-- Dinámico -->
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </section>

    <!-- ==================================================== -->
    <!-- PESTAÑA 5: PROVEEDORES                               -->
    <!-- ==================================================== -->
    <section id="tab-proveedores" class="tab-content-pane">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; flex-wrap:wrap; gap:12px;">
        <h2 style="font-family:var(--font-serif); font-size:1.35rem; font-weight:800; letter-spacing:0.04em; text-transform:uppercase;">
          Directorio de Proveedores
        </h2>
        <button type="button" class="btn btn-primary btn-sm" onclick="openNewProveedorModal()">
          ➕ Añadir Proveedor
        </button>
      </div>

      <div class="proveedores-grid" id="proveedoresGrid">
        <!-- Tarjetas dinámicas -->
      </div>
    </section>
  </div>

  <!-- ================= MODALES ================= -->

  <!-- Modal Editar Venta -->
  <div class="modal-overlay" id="editModal">
    <div class="modal-card">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size: 1.1rem; font-weight:700;">✏️ Editar Venta</h3>
        <button type="button" class="action-btn" onclick="closeEditModal()">✕</button>
      </div>
      <div class="modal-body">
        <form id="editForm">
          <input type="hidden" id="edit_id">
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Fecha</label>
              <input type="date" id="edit_fecha" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Cliente</label>
              <input type="text" id="edit_cliente" class="form-input" required>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Prenda</label>
            <input type="text" id="edit_prenda" class="form-input" required>
          </div>

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">Talla</label>
              <input type="text" id="edit_talla" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Cantidad</label>
              <input type="number" id="edit_cantidad" class="form-input" min="1" required>
            </div>
            <div class="form-group">
              <label class="form-label">Costo ($)</label>
              <input type="number" step="0.01" id="edit_costo" class="form-input" required>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Precio Venta ($)</label>
              <input type="number" step="0.01" id="edit_venta" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Estado</label>
              <select id="edit_estado" class="form-select">
                <option value="Pagado">✓ Pagado</option>
                <option value="Pendiente">⏳ Pendiente</option>
                <option value="Anulado">🚫 Anulado (Devuelve stock)</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Método de Pago</label>
            <select id="edit_metodo" class="form-select">
              <option value="Efectivo">Efectivo</option>
              <option value="ZELL">Zelle (ZELL)</option>
              <option value="Transferencia">Transferencia</option>
              <option value="Tarjeta">Tarjeta</option>
              <option value="Pendiente">Pendiente</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Notas</label>
            <input type="text" id="edit_notas" class="form-input">
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
            <button type="button" class="btn btn-secondary" onclick="closeEditModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Cambios</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Modal Recibo High Fashion Boutique / WhatsApp -->
  <div class="modal-overlay" id="ticketModal">
    <div class="modal-card">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size: 1.1rem; font-weight:700;">🧾 Recibo de Compra</h3>
        <button type="button" class="action-btn" onclick="closeTicketModal()">✕</button>
      </div>
      <div class="modal-body">
        <div id="ticketContent"></div>

        <div style="display:flex; gap:10px; margin-top:20px;">
          <button type="button" class="btn btn-success" style="flex:1;" onclick="sendWhatsApp()">
            💬 Enviar WhatsApp
          </button>
          <button type="button" class="btn btn-secondary" onclick="printTicket()">
            🖨️ Imprimir
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal Prenda Inventario (Crear / Editar) -->
  <div class="modal-overlay" id="inventoryModal">
    <div class="modal-card">
      <div class="modal-header">
        <h3 id="invModalTitle" style="font-family:var(--font-serif); font-size: 1.1rem; font-weight:700;">➕ Prenda en Inventario</h3>
        <button type="button" class="action-btn" onclick="closeInventoryModal()">✕</button>
      </div>
      <div class="modal-body">
        <form id="inventoryForm">
          <input type="hidden" id="inv_id">
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Código / SKU</label>
              <input type="text" id="inv_sku" class="form-input" placeholder="Ej. POL-001">
            </div>
            <div class="form-group">
              <label class="form-label">Categoría</label>
              <input type="text" id="inv_categoria" class="form-input" placeholder="Polo, Sudadera..." value="Polo" required>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Prenda / Modelo</label>
            <input type="text" id="inv_prenda" class="form-input" placeholder="Ej. MAJESTIK WORLD..." required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Talla</label>
              <input type="text" id="inv_talla" class="form-input" placeholder="S, M, L, XL..." value="M" required>
            </div>
            <div class="form-group">
              <label class="form-label">Color</label>
              <input type="text" id="inv_color" class="form-input" placeholder="Ej. Negro, Blanco...">
            </div>
          </div>

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">Stock Cant.</label>
              <input type="number" id="inv_stock" class="form-input" value="1" min="0" required>
            </div>
            <div class="form-group">
              <label class="form-label">Costo Unit ($)</label>
              <input type="number" step="0.01" id="inv_costo" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Precio Venta ($)</label>
              <input type="number" step="0.01" id="inv_venta" class="form-input" required>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Foto del Producto (Para catálogo y carrito)</label>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <input type="file" id="inv_imagen_file" class="form-input" accept="image/*" style="flex:1;">
              <input type="text" id="inv_imagen" class="form-input" placeholder="O pega ruta/URL de imagen..." style="flex:1;">
            </div>
            <div id="inv_preview_box" style="margin-top:8px; display:none;">
              <img id="inv_preview_img" src="" alt="Vista previa" style="width:72px; height:72px; object-fit:cover; border-radius:var(--radius-sm); border:1px solid var(--accent-gold);">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Proveedor</label>
            <input type="text" id="inv_proveedor" class="form-input" placeholder="Ej. ROYWEAR">
          </div>

          <div class="form-group">
            <label class="form-label">Notas</label>
            <input type="text" id="inv_notas" class="form-input">
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
            <button type="button" class="btn btn-secondary" onclick="closeInventoryModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar en Inventario</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Modal Proveedor -->
  <div class="modal-overlay" id="proveedorModal">
    <div class="modal-card">
      <div class="modal-header">
        <h3 id="provModalTitle" style="font-family:var(--font-serif); font-size: 1.1rem; font-weight:700;">➕ Registrar Proveedor</h3>
        <button type="button" class="action-btn" onclick="closeProveedorModal()">✕</button>
      </div>
      <div class="modal-body">
        <form id="proveedorForm">
          <input type="hidden" id="prov_id">
          
          <div class="form-group">
            <label class="form-label">Nombre del Proveedor</label>
            <input type="text" id="prov_nombre" class="form-input" placeholder="Ej. ROYWEAR" required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Contacto / Teléfono</label>
              <input type="text" id="prov_contacto" class="form-input" placeholder="Ej. 8094282906">
            </div>
            <div class="form-group">
              <label class="form-label">Instagram (@usuario)</label>
              <input type="text" id="prov_instagram" class="form-input" placeholder="Ej. roywear">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Producto que vende</label>
            <input type="text" id="prov_producto" class="form-input" placeholder="Ej. OVERSIZE CALIDAD PREMIUM">
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Condiciones / Costo</label>
              <input type="text" id="prov_condiciones" class="form-input" placeholder="Ej. Min 5 prendas">
            </div>
            <div class="form-group">
              <label class="form-label">Tiempo de Entrega</label>
              <input type="text" id="prov_tiempo" class="form-input" placeholder="Ej. 3 a 5 horas">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Notas Adicionales</label>
            <input type="text" id="prov_notas" class="form-input" placeholder="Precios variables, atención...">
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
            <button type="button" class="btn btn-secondary" onclick="closeProveedorModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Proveedor</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Modal Generar Reporte PDF de Ventas -->
  <div class="modal-overlay" id="pdfSalesModal">
    <div class="modal-card" style="max-width: 520px;">
      <div class="modal-header">
        <h3 style="font-family:var(--font-serif); font-size: 1.15rem; font-weight:700;">📄 Reporte de Ventas en PDF</h3>
        <button type="button" class="action-btn" onclick="closePdfModal()">✕</button>
      </div>
      <div class="modal-body">
        <form id="formPdfSales" onsubmit="event.preventDefault(); submitPdfReport();">
          <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:16px;">
            Selecciona el período de fechas para generar el documento formal de ventas listo para imprimir o guardar en PDF.
          </p>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="pdfFechaDesde">Fecha Desde</label>
              <input type="date" id="pdfFechaDesde" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="pdfFechaHasta">Fecha Hasta</label>
              <input type="date" id="pdfFechaHasta" class="form-input" required>
            </div>
          </div>

          <!-- Atajos rápidos de fecha -->
          <div style="margin-bottom:16px;">
            <label class="form-label" style="font-size:0.75rem;">Atajos Rápidos:</label>
            <div class="quick-date-chips">
              <button type="button" class="date-chip" onclick="setPdfDateRange('hoy')">📅 Hoy</button>
              <button type="button" class="date-chip" onclick="setPdfDateRange('semana')">📅 Esta Semana</button>
              <button type="button" class="date-chip active" onclick="setPdfDateRange('mes')">📅 Este Mes</button>
              <button type="button" class="date-chip" onclick="setPdfDateRange('ultimos30')">📅 Últimos 30 días</button>
              <button type="button" class="date-chip" onclick="setPdfDateRange('todo')">📅 Todo el Historial</button>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="pdfEstadoVenta">Filtrar por Estado</label>
            <select id="pdfEstadoVenta" class="form-select">
              <option value="todos">Todas las ventas activas (Pagadas + Pendientes)</option>
              <option value="Pagado">Solo Ventas Pagadas</option>
              <option value="Pendiente">Solo Ventas Pendientes de cobro</option>
              <option value="todos_incluyendo_anulados">Historial Completo (incluyendo Anuladas)</option>
            </select>
          </div>

          <div style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); border-radius:var(--radius-sm); padding:10px 14px; margin-top:14px; font-size:0.8rem; color:var(--text-muted); display:flex; align-items:center; gap:8px;">
            <span>💡</span>
            <span>Se abrirá el reporte formateado en una nueva pestaña con la opción directa de <strong>Guardar como PDF</strong> o imprimir.</span>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
            <button type="button" class="btn btn-secondary" onclick="closePdfModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-pdf" style="padding:10px 18px;">
              ⚡ Generar y Abrir PDF
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Toast notifications container -->
  <div class="toast-container" id="toastContainer"></div>

  <script src="assets/js/app.js?v=5"></script>
</body>
</html>
