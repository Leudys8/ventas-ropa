// app.js - Gestión Integral T&B Clothing (Multi-pestaña)
document.addEventListener('DOMContentLoaded', () => {
  // Estado local
  let activeTab = 'tab-resumen';
  let salesFilter = 'todos';
  let salesSearchQuery = '';
  let salesData = [];

  let inventoryData = [];
  let inventorySearchQuery = '';
  let inventoryCategory = 'todos';
  let inventoryStockFilter = 'todos';

  let gastosData = [];
  let proveedoresData = [];
  let catalogPrendas = [];

  // ==========================================
  // NAVEGACIÓN ENTRE PESTAÑAS
  // ==========================================
  const tabBtns = document.querySelectorAll('.nav-tab-btn');
  const tabPanes = document.querySelectorAll('.tab-content-pane');
  const btnExportCurrent = document.getElementById('btnExportCurrent');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.dataset.tab;
      document.getElementById(targetId).classList.add('active');
      activeTab = targetId;

      // Actualizar enlace de exportar
      if (btnExportCurrent) {
        let exportTab = 'ventas';
        if (targetId === 'tab-inventario') exportTab = 'inventario';
        if (targetId === 'tab-gastos') exportTab = 'gastos';
        btnExportCurrent.href = `api.php?action=export_csv&tab=${exportTab}`;
      }

      // Cargar datos según pestaña
      if (targetId === 'tab-resumen') loadResumen();
      else if (targetId === 'tab-ventas') loadSales();
      else if (targetId === 'tab-inventario') loadInventory();
      else if (targetId === 'tab-gastos') loadGastos();
      else if (targetId === 'tab-proveedores') loadProveedores();
    });
  });

  // Tema Claro / Oscuro
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);

  if (btnThemeToggle) {
    btnThemeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
      updateThemeIcon(next);
    });
  }

  function updateThemeIcon(theme) {
    if (btnThemeToggle) {
      btnThemeToggle.innerHTML = theme === 'dark' ? '☀️ Modo Claro' : '🌙 Modo Oscuro';
    }
    const logoImg = document.getElementById('brandLogoImg');
    if (logoImg) {
      logoImg.src = theme === 'dark' ? 'assets/img/logo_white.png' : 'assets/img/logo.png';
    }
  }

  // Pre-llenar fechas con hoy
  const today = new Date().toISOString().split('T')[0];
  const inputFechaVenta = document.getElementById('fecha');
  const inputFechaGasto = document.getElementById('gasto_fecha');
  if (inputFechaVenta) inputFechaVenta.value = today;
  if (inputFechaGasto) inputFechaGasto.value = today;

  // ==========================================
  // 1. PESTAÑA RESUMEN GENERAL
  // ==========================================
  function loadResumen() {
    fetch('api.php?action=get_resumen')
      .then(res => res.json())
      .then(res => {
        if (!res.success) return;
        const r = res.resumen;

        // Financiero
        document.getElementById('resumenVentas').textContent = formatCurrency(r.ventas_registradas);
        let ventasSubText = `${r.total_transacciones} ventas (${r.prendas_vendidas} prendas)`;
        if (r.count_anulados > 0) {
          ventasSubText += ` · 🚫 ${r.count_anulados} anulada${r.count_anulados > 1 ? 's' : ''}`;
        }
        document.getElementById('resumenVentasSub').textContent = ventasSubText;
        document.getElementById('resumenCosto').textContent = formatCurrency(r.costo_mercancia_vendida);
        document.getElementById('resumenGananciaBruta').textContent = formatCurrency(r.ganancia_bruta);
        document.getElementById('resumenGastos').textContent = formatCurrency(r.gastos_negocio);
        document.getElementById('resumenGananciaNeta').textContent = formatCurrency(r.ganancia_neta_real);

        // Inventario & Cobros
        document.getElementById('resumenStockUds').textContent = `${r.unidades_disponibles} uds`;
        document.getElementById('resumenStockCosto').textContent = formatCurrency(r.valor_inventario_costo);
        document.getElementById('resumenStockVenta').textContent = formatCurrency(r.valor_potencial_venta);
        document.getElementById('resumenGananciaProyectada').textContent = `+${formatCurrency(r.ganancia_potencial_inventario)}`;
        document.getElementById('resumenPendienteCobro').textContent = formatCurrency(r.pendiente_cobro);
        document.getElementById('resumenPendientesCount').textContent = `${r.count_pendientes} pedidos sin cobrar`;

        // Badges conteos en pestañas
        document.getElementById('tabCountInventario').textContent = r.unidades_disponibles;

        // Top Prendas
        const topContainer = document.getElementById('resumenTopPrendas');
        if (topContainer) {
          if (!res.top_prendas || res.top_prendas.length === 0) {
            topContainer.innerHTML = '<p class="text-dim">Sin ventas registradas aún</p>';
          } else {
            topContainer.innerHTML = res.top_prendas.map((item, idx) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size:0.875rem;">
                <span style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:200px;">
                  #${idx + 1} ${escapeHTML(item.prenda)}
                </span>
                <span style="color:var(--success); font-weight:700;">
                  ${item.total_vendido} uds (+${formatCurrency(item.ganancia_total)})
                </span>
              </div>
            `).join('');
          }
        }

        // Métodos de pago
        const metContainer = document.getElementById('resumenMetodosPago');
        if (metContainer) {
          if (!res.metodos || res.metodos.length === 0) {
            metContainer.innerHTML = '<p class="text-dim">Sin métodos registrados</p>';
          } else {
            metContainer.innerHTML = res.metodos.map(m => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size:0.875rem;">
                <span style="font-weight:600;">${escapeHTML(m.metodo_pago)} (${m.count})</span>
                <span style="font-weight:700;">${formatCurrency(m.total)}</span>
              </div>
            `).join('');
          }
        }
      });
  }

  // ==========================================
  // 2. PESTAÑA VENTAS
  // ==========================================
  const formNewSale = document.getElementById('formNewSale');
  const inputPrenda = document.getElementById('prenda');
  const inputCliente = document.getElementById('cliente');
  const inputTalla = document.getElementById('talla');
  const inputCantidad = document.getElementById('cantidad');
  const inputCosto = document.getElementById('precio_costo');
  const inputVenta = document.getElementById('precio_venta');
  const previewGanancia = document.getElementById('previewGanancia');
  const previewMargen = document.getElementById('previewMargen');
  const salesTableBody = document.getElementById('salesTableBody');
  const searchInput = document.getElementById('searchInput');
  const filterPills = document.querySelectorAll('.filter-pill');
  const sizeChipBtns = document.querySelectorAll('.size-chip-btn');

  function updateProfitCalculation() {
    const costo = parseFloat(inputCosto.value) || 0;
    const venta = parseFloat(inputVenta.value) || 0;
    const cant = parseInt(inputCantidad.value) || 1;
    const ganancia = (venta - costo) * cant;
    const margen = (venta * cant) > 0 ? ((ganancia / (venta * cant)) * 100).toFixed(0) : 0;

    previewGanancia.textContent = formatCurrency(ganancia);
    previewMargen.textContent = `${margen}% margen`;
    previewGanancia.style.color = ganancia < 0 ? 'var(--danger)' : 'var(--success)';
  }

  inputCosto?.addEventListener('input', updateProfitCalculation);
  inputVenta?.addEventListener('input', updateProfitCalculation);
  inputCantidad?.addEventListener('input', updateProfitCalculation);

  // Chips de tallas rápidas
  sizeChipBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      sizeChipBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      inputTalla.value = btn.dataset.size;
    });
  });

  function setupAutocomplete() {
    fetch('api.php?action=get_catalog')
      .then(res => res.json())
      .then(data => {
        if (!data.success) return;
        catalogPrendas = data.prendas || [];
        
        // Datalist prendas
        let dlPrendas = document.getElementById('listPrendas') || document.createElement('datalist');
        dlPrendas.id = 'listPrendas';
        dlPrendas.innerHTML = catalogPrendas.map(p => 
          `<option value="${p.prenda}">${p.talla ? 'Talla ' + p.talla : ''} (Stock: ${p.stock}) - Costo: $${p.precio_costo} / Venta: $${p.precio_venta}</option>`
        ).join('');
        document.body.appendChild(dlPrendas);
        inputPrenda.setAttribute('list', 'listPrendas');

        // Datalist clientes
        let dlClientes = document.getElementById('listClientes') || document.createElement('datalist');
        dlClientes.id = 'listClientes';
        dlClientes.innerHTML = (data.clientes || []).map(c => `<option value="${c}"></option>`).join('');
        document.body.appendChild(dlClientes);
        inputCliente.setAttribute('list', 'listClientes');
      });
  }

  inputPrenda?.addEventListener('change', () => {
    const val = inputPrenda.value.trim().toLowerCase();
    const found = catalogPrendas.find(p => p.prenda.toLowerCase() === val);
    if (found) {
      if (!inputCosto.value || inputCosto.value == 0) inputCosto.value = found.precio_costo;
      if (!inputVenta.value || inputVenta.value == 0) inputVenta.value = found.precio_venta;
      if (found.talla) {
        inputTalla.value = found.talla;
        sizeChipBtns.forEach(b => b.classList.toggle('active', b.dataset.size === found.talla));
      }
      document.getElementById('sale_inventario_id').value = found.inventario_id || '';
      updateProfitCalculation();
    }
  });

  let salesCurrentPage = 1;
  let salesPageSize = 15; // Mostrar 15 registros por defecto (configurable a 20, 50, todas)

  function loadSales() {
    salesTableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:var(--text-muted);">Cargando registros...</td></tr>`;
    
    const params = new URLSearchParams({
      action: 'get_sales',
      search: salesSearchQuery,
      estado: salesFilter
    });

    fetch(`api.php?${params}`)
      .then(res => res.json())
      .then(res => {
        if (!res.success) return;
        salesData = res.data || [];
        renderSalesTable(salesData);

        // Conteos en vivo recibidos del backend
        if (res.counts) {
          document.getElementById('countTodos').textContent = res.counts.todos;
          document.getElementById('countPendientes').textContent = res.counts.pendientes;
          document.getElementById('countPagados').textContent = res.counts.pagados;
          const elAnul = document.getElementById('countAnulados');
          if (elAnul) elAnul.textContent = res.counts.anulados;
        }
      });
  }

  function renderSalesTable(sales) {
    const total = (sales || []).length;
    const paginationInfo = document.getElementById('salesPaginationInfo');
    const paginationControls = document.getElementById('salesPaginationControls');
    const paginationWrapper = document.getElementById('salesPaginationWrapper');

    if (!sales || total === 0) {
      const isAnuladosView = salesFilter === 'Anulado';
      salesTableBody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding: 40px 20px; color: var(--text-dim);">
            <div style="font-size: 2rem; margin-bottom: 8px;">${isAnuladosView ? '✨' : '👕'}</div>
            ${isAnuladosView ? 'No hay ninguna venta anulada.' : 'No se encontraron ventas con los filtros actuales.'}
          </td>
        </tr>`;
      if (paginationInfo) paginationInfo.textContent = 'Mostrando 0 de 0 ventas';
      if (paginationControls) paginationControls.innerHTML = '';
      if (paginationWrapper) paginationWrapper.style.display = 'none';
      return;
    }

    if (paginationWrapper) paginationWrapper.style.display = 'flex';

    // Cálculo de páginas
    const limit = salesPageSize === 'all' ? total : parseInt(salesPageSize);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    if (salesCurrentPage > totalPages) salesCurrentPage = totalPages;
    if (salesCurrentPage < 1) salesCurrentPage = 1;

    const startIdx = (salesCurrentPage - 1) * limit;
    const endIdx = Math.min(startIdx + limit, total);
    const pagedSales = sales.slice(startIdx, endIdx);

    // Actualizar indicador de registros
    if (paginationInfo) {
      paginationInfo.textContent = `Mostrando ${startIdx + 1}–${endIdx} de ${total} ventas`;
    }

    // Renderizar controles de paginación
    if (paginationControls) {
      if (totalPages <= 1) {
        paginationControls.innerHTML = '';
      } else {
        let btns = `
          <button type="button" class="page-btn" ${salesCurrentPage === 1 ? 'disabled' : ''} onclick="changeSalesPage(${salesCurrentPage - 1})" title="Página anterior">
            ‹ Anterior
          </button>
        `;

        for (let p = 1; p <= totalPages; p++) {
          if (p === 1 || p === totalPages || (p >= salesCurrentPage - 1 && p <= salesCurrentPage + 1)) {
            btns += `
              <button type="button" class="page-btn ${p === salesCurrentPage ? 'active' : ''}" onclick="changeSalesPage(${p})">
                ${p}
              </button>
            `;
          } else if (p === salesCurrentPage - 2 || p === salesCurrentPage + 2) {
            btns += `<span class="page-ellipsis">...</span>`;
          }
        }

        btns += `
          <button type="button" class="page-btn" ${salesCurrentPage === totalPages ? 'disabled' : ''} onclick="changeSalesPage(${salesCurrentPage + 1})" title="Página siguiente">
            Siguiente ›
          </button>
        `;
        paginationControls.innerHTML = btns;
      }
    }

    salesTableBody.innerHTML = pagedSales.map(s => {
      const isAnulado = s.estado === 'Anulado';
      const isPaid = s.estado === 'Pagado';

      let statusBadge = '';
      if (isAnulado) {
        statusBadge = `<span class="badge badge-anulado" title="Venta anulada — Stock restituido al inventario">🚫 Anulado</span>`;
      } else if (isPaid) {
        statusBadge = `<span class="badge badge-paid" title="Click para cambiar a Pendiente" onclick="toggleSaleStatus(${s.id})">✓ Pagado</span>`;
      } else {
        statusBadge = `<span class="badge badge-pending" title="Click para marcar como PAGADO" onclick="toggleSaleStatus(${s.id})">⏳ Pendiente</span>`;
      }

      let actionsCell = '';
      if (isAnulado) {
        actionsCell = `
          <button class="action-btn" title="Reactivar venta (descontará nuevamente del inventario)" onclick="reactivarSale(${s.id}, '${escapeHTML(s.prenda)}')">🔄</button>
          <button class="action-btn btn-delete" title="Eliminar registro definitivamente de la base de datos" onclick="confirmDeletePermanent(${s.id})">🗑️</button>
        `;
      } else {
        actionsCell = `
          <button class="action-btn btn-whatsapp" title="Recibo / WhatsApp" onclick="openTicketModal(${s.id})">🧾</button>
          <button class="action-btn" title="Editar" onclick="openEditModal(${s.id})">✏️</button>
          <button class="action-btn btn-delete" title="Anular venta y devolver prendas al inventario" onclick="confirmAnularSale(${s.id}, '${escapeHTML(s.cliente)}', '${escapeHTML(s.prenda)}', ${s.cantidad})">🗑️</button>
        `;
      }

      return `
        <tr id="row-${s.id}" class="${isAnulado ? 'row-anulado' : ''}">
          <td style="color:var(--text-dim); font-size:0.8rem;">${s.fecha}</td>
          <td><div class="customer-name">${escapeHTML(s.cliente)}</div></td>
          <td>
            <span class="item-name">${escapeHTML(s.prenda)}</span>
            <span class="size-badge">Talla: ${escapeHTML(s.talla)}</span>
          </td>
          <td style="text-align:center; font-weight:700;">${s.cantidad}</td>
          <td style="font-weight:700; color:var(--text-main);">
            ${formatCurrency(s.precio_venta * s.cantidad)}
            <div style="font-size:0.75rem; color:var(--text-dim);">Costo: ${formatCurrency(s.precio_costo * s.cantidad)}</div>
          </td>
          <td style="font-weight:700; color:${isAnulado ? 'var(--text-dim)' : 'var(--success)'};">
            ${isAnulado ? '$0.00' : '+' + formatCurrency(s.ganancia)}
          </td>
          <td>
            <div style="display:flex; flex-direction:column; gap:4px; align-items:flex-start;">
              ${statusBadge}
              <span class="badge-method">${escapeHTML(s.metodo_pago)}</span>
            </div>
          </td>
          <td class="actions-cell">
            ${actionsCell}
          </td>
        </tr>
      `;
    }).join('');
  }

  window.changeSalesPage = function(newPage) {
    salesCurrentPage = newPage;
    renderSalesTable(salesData);
    document.querySelector('.sales-table')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Selector de cantidad por página
  document.getElementById('salesPageSizeSelect')?.addEventListener('change', (e) => {
    salesPageSize = e.target.value === 'all' ? 'all' : parseInt(e.target.value);
    salesCurrentPage = 1;
    renderSalesTable(salesData);
  });

  // Filtros de estado ventas
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      salesFilter = pill.dataset.filter;
      salesCurrentPage = 1;
      loadSales();
    });
  });

  // Búsqueda en vivo ventas
  let searchTimeout = null;
  searchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      salesSearchQuery = e.target.value.trim();
      salesCurrentPage = 1;
      loadSales();
    }, 200);
  });

  // Guardar nueva venta
  formNewSale?.addEventListener('submit', (e) => {
    e.preventDefault();

    const payload = {
      fecha: document.getElementById('fecha').value,
      cliente: inputCliente.value.trim(),
      talla: inputTalla.value.trim().toUpperCase(),
      prenda: inputPrenda.value.trim(),
      cantidad: parseInt(inputCantidad.value) || 1,
      precio_costo: parseFloat(inputCosto.value) || 0,
      precio_venta: parseFloat(inputVenta.value) || 0,
      estado: document.getElementById('estado').value,
      metodo_pago: document.getElementById('metodo_pago').value,
      descontar_stock: document.getElementById('descontar_stock').checked,
      inventario_id: document.getElementById('sale_inventario_id').value,
      notas: document.getElementById('notas')?.value || ''
    };

    if (!payload.cliente || !payload.prenda) {
      showToast('Por favor llena el cliente y la prenda.', 'error');
      return;
    }

    const btnSubmit = formNewSale.querySelector('button[type="submit"]');
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Guardando...';

    fetch('api.php?action=create_sale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(res => {
        btnSubmit.disabled = false;
        btnSubmit.textContent = '⚡ Registrar Venta';
        if (res.success) {
          showToast('¡Venta registrada con éxito!', 'success');
          inputCliente.value = '';
          inputPrenda.value = '';
          inputCantidad.value = 1;
          inputCosto.value = '';
          inputVenta.value = '';
          document.getElementById('sale_inventario_id').value = '';
          document.getElementById('notas').value = '';
          updateProfitCalculation();
          loadSales();
          loadResumen();
          setupAutocomplete();
        } else {
          showToast(res.error || 'Error al guardar venta.', 'error');
        }
      })
      .catch(() => {
        btnSubmit.disabled = false;
        btnSubmit.textContent = '⚡ Registrar Venta';
        showToast('Error de conexión', 'error');
      });
  });

  window.toggleSaleStatus = function(id) {
    fetch('api.php?action=toggle_status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          showToast(`Estado cambiado a: ${res.nuevo_estado}`, 'success');
          loadSales();
          loadResumen();
        }
      });
  };

  // Anular venta devolviendo stock al inventario
  window.confirmAnularSale = function(id, cliente, prenda, cantidad) {
    const msg = `¿Deseas ANULAR la venta de "${prenda}" (${cantidad} ud.) a ${cliente}?\n\n✔ Las ${cantidad} unidad(es) volverán automáticamente al inventario.\n✔ El registro pasará a la sección de "Anulados".`;
    if (confirm(msg)) {
      fetch('api.php?action=anular_sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast(res.message || 'Venta anulada y stock devuelto con éxito', 'success');
            loadSales();
            loadResumen();
            if (typeof loadInventory === 'function') loadInventory();
          } else {
            showToast(res.error || 'Error al anular venta', 'error');
          }
        })
        .catch(() => showToast('Error de conexión', 'error'));
    }
  };

  // Reactivar una venta anulada (vuelve a descontar stock)
  window.reactivarSale = function(id, prenda) {
    if (confirm(`¿Deseas REACTIVAR la venta de "${prenda}"?\n\n✔ Se volverán a descontar las unidades del inventario.\n✔ La venta volverá a figurar como Pagada en el sistema.`)) {
      fetch('api.php?action=reactivar_sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast(res.message || 'Venta reactivada con éxito', 'success');
            loadSales();
            loadResumen();
            if (typeof loadInventory === 'function') loadInventory();
          } else {
            showToast(res.error || 'Error al reactivar venta', 'error');
          }
        })
        .catch(() => showToast('Error de conexión', 'error'));
    }
  };

  // Eliminar venta definitivamente (acción permanente)
  window.confirmDeletePermanent = function(id) {
    if (confirm('¿Deseas ELIMINAR DEFINITIVAMENTE este registro de venta?\n\n⚠️ Esta acción borrará el registro de la base de datos de forma permanente.')) {
      fetch('api.php?action=delete_sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast('Registro de venta eliminado definitivamente', 'success');
            loadSales();
            loadResumen();
            if (typeof loadInventory === 'function') loadInventory();
          } else {
            showToast(res.error || 'Error al eliminar', 'error');
          }
        })
        .catch(() => showToast('Error de conexión', 'error'));
    }
  };

  // Compatibilidad con llamadas previas
  window.confirmDeleteSale = function(id) {
    const sale = (salesData || []).find(s => s.id == id);
    if (sale) {
      confirmAnularSale(id, sale.cliente, sale.prenda, sale.cantidad);
    } else {
      confirmDeletePermanent(id);
    }
  };

  // ==========================================
  // 3. PESTAÑA INVENTARIO
  // ==========================================
  const inventoryTableBody = document.getElementById('inventoryTableBody');
  const searchInventory = document.getElementById('searchInventory');
  const filterInvCategoria = document.getElementById('filterInvCategoria');
  const filterInvStock = document.getElementById('filterInvStock');
  const inventoryModal = document.getElementById('inventoryModal');
  const inventoryForm = document.getElementById('inventoryForm');

  function loadInventory() {
    inventoryTableBody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px; color:var(--text-muted);">Cargando inventario...</td></tr>`;

    const params = new URLSearchParams({
      action: 'get_inventory',
      search: inventorySearchQuery,
      categoria: inventoryCategory,
      stock: inventoryStockFilter
    });

    fetch(`api.php?${params}`)
      .then(res => res.json())
      .then(res => {
        if (!res.success) return;
        inventoryData = res.data || [];
        renderInventoryTable(inventoryData);
        document.getElementById('tabCountInventario').textContent = inventoryData.reduce((acc, i) => acc + i.stock, 0);

        // Llenar categorías en dropdown
        if (res.categorias && filterInvCategoria.options.length <= 3) {
          filterInvCategoria.innerHTML = `<option value="todos">Todas las categorías</option>` +
            res.categorias.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
          filterInvCategoria.value = inventoryCategory;
        }
      });
  }

  function renderInventoryTable(items) {
    if (!items || items.length === 0) {
      inventoryTableBody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align:center; padding: 40px 20px; color: var(--text-dim);">
            📦 No se encontraron prendas en inventario.
          </td>
        </tr>`;
      return;
    }

    inventoryTableBody.innerHTML = items.map(item => {
      let stockBadgeClass = 'stock-in';
      if (item.stock === 0) stockBadgeClass = 'stock-out';
      else if (item.stock === 1) stockBadgeClass = 'stock-low';

      const margen = item.precio_venta > 0 ? ((item.ganancia_unidad / item.precio_venta) * 100).toFixed(0) : 0;

      return `
        <tr>
          <td style="text-align:center;">
            ${item.imagen ? `<img src="${escapeHTML(item.imagen)}" alt="${escapeHTML(item.prenda)}" style="width:38px; height:38px; object-fit:cover; border-radius:6px; border:1px solid var(--border-color);">` : `<span style="font-size:1.2rem; opacity:0.35;">👕</span>`}
          </td>
          <td style="font-family:monospace; font-size:0.8rem; color:var(--text-dim);">${escapeHTML(item.sku) || '—'}</td>
          <td>
            <div style="font-weight:700;">${escapeHTML(item.prenda)}</div>
            ${item.notas ? `<div style="font-size:0.75rem; color:var(--text-dim);">${escapeHTML(item.notas)}</div>` : ''}
          </td>
          <td><span class="badge-method">${escapeHTML(item.categoria)}</span></td>
          <td><span class="size-badge">Talla ${escapeHTML(item.talla)}</span></td>
          <td>${escapeHTML(item.color) || '—'}</td>
          <td>${formatCurrency(item.costo)}</td>
          <td style="font-weight:700;">${formatCurrency(item.precio_venta)}</td>
          <td style="color:var(--success); font-weight:700;">
            +${formatCurrency(item.ganancia_unidad)} <span style="font-size:0.75rem; color:var(--text-dim);">(${margen}%)</span>
          </td>
          <td style="text-align:center;">
            <div class="stock-counter-group">
              <button type="button" class="stock-adj-btn" onclick="adjustStock(${item.id}, -1)">−</button>
              <span class="stock-badge ${stockBadgeClass}" style="min-width:32px;">${item.stock}</span>
              <button type="button" class="stock-adj-btn" onclick="adjustStock(${item.id}, 1)">+</button>
            </div>
          </td>
          <td class="actions-cell">
            <button class="action-btn" title="Vender esta prenda" style="color:var(--accent-primary);" onclick="sellInventoryItem(${item.id})">⚡</button>
            <button class="action-btn" title="Editar" onclick="openEditInventoryModal(${item.id})">✏️</button>
            <button class="action-btn btn-delete" title="Eliminar" onclick="confirmDeleteInventory(${item.id})">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  searchInventory?.addEventListener('input', (e) => {
    inventorySearchQuery = e.target.value.trim();
    loadInventory();
  });

  filterInvCategoria?.addEventListener('change', (e) => {
    inventoryCategory = e.target.value;
    loadInventory();
  });

  filterInvStock?.addEventListener('change', (e) => {
    inventoryStockFilter = e.target.value;
    loadInventory();
  });

  window.adjustStock = function(id, delta) {
    fetch('api.php?action=adjust_stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, delta })
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          loadInventory();
          loadResumen();
        }
      });
  };

  window.openNewInventoryModal = function() {
    document.getElementById('inv_id').value = '';
    document.getElementById('inv_sku').value = '';
    document.getElementById('inv_prenda').value = '';
    document.getElementById('inv_categoria').value = 'Polo';
    document.getElementById('inv_talla').value = 'M';
    document.getElementById('inv_color').value = '';
    document.getElementById('inv_stock').value = 1;
    document.getElementById('inv_costo').value = '';
    document.getElementById('inv_venta').value = '';
    document.getElementById('inv_proveedor').value = '';
    document.getElementById('inv_notas').value = '';
    document.getElementById('inv_imagen').value = '';
    const fileInput = document.getElementById('inv_imagen_file');
    if (fileInput) fileInput.value = '';
    const previewBox = document.getElementById('inv_preview_box');
    if (previewBox) previewBox.style.display = 'none';
    document.getElementById('invModalTitle').textContent = '➕ Nueva Prenda al Inventario';
    inventoryModal.classList.add('active');
  };

  window.openEditInventoryModal = function(id) {
    const item = inventoryData.find(i => i.id == id);
    if (!item) return;
    document.getElementById('inv_id').value = item.id;
    document.getElementById('inv_sku').value = item.sku || '';
    document.getElementById('inv_prenda').value = item.prenda;
    document.getElementById('inv_categoria').value = item.categoria || 'Polo';
    document.getElementById('inv_talla').value = item.talla;
    document.getElementById('inv_color').value = item.color || '';
    document.getElementById('inv_stock').value = item.stock;
    document.getElementById('inv_costo').value = item.costo;
    document.getElementById('inv_venta').value = item.precio_venta;
    document.getElementById('inv_proveedor').value = item.proveedor || '';
    document.getElementById('inv_notas').value = item.notas || '';
    const imgUrl = item.imagen || '';
    document.getElementById('inv_imagen').value = imgUrl;
    const fileInput = document.getElementById('inv_imagen_file');
    if (fileInput) fileInput.value = '';
    const previewBox = document.getElementById('inv_preview_box');
    const previewImg = document.getElementById('inv_preview_img');
    if (imgUrl && previewBox && previewImg) {
      previewImg.src = imgUrl;
      previewBox.style.display = 'block';
    } else if (previewBox) {
      previewBox.style.display = 'none';
    }
    document.getElementById('invModalTitle').textContent = '✏️ Editar Prenda en Inventario';
    inventoryModal.classList.add('active');
  };

  // Escuchar cambio en archivo de imagen para vista previa
  const invFileInput = document.getElementById('inv_imagen_file');
  if (invFileInput) {
    invFileInput.addEventListener('change', function() {
      if (this.files && this.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
          const previewBox = document.getElementById('inv_preview_box');
          const previewImg = document.getElementById('inv_preview_img');
          if (previewBox && previewImg) {
            previewImg.src = e.target.result;
            previewBox.style.display = 'block';
          }
        };
        reader.readAsDataURL(this.files[0]);
      }
    });
  }

  window.closeInventoryModal = function() {
    inventoryModal.classList.remove('active');
  };

  inventoryForm?.addEventListener('submit', (e) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('id', document.getElementById('inv_id').value);
    formData.append('sku', document.getElementById('inv_sku').value.trim());
    formData.append('prenda', document.getElementById('inv_prenda').value.trim());
    formData.append('categoria', document.getElementById('inv_categoria').value.trim());
    formData.append('talla', document.getElementById('inv_talla').value.trim().toUpperCase());
    formData.append('color', document.getElementById('inv_color').value.trim());
    formData.append('stock', parseInt(document.getElementById('inv_stock').value) || 0);
    formData.append('costo', parseFloat(document.getElementById('inv_costo').value) || 0);
    formData.append('precio_venta', parseFloat(document.getElementById('inv_venta').value) || 0);
    formData.append('proveedor', document.getElementById('inv_proveedor').value.trim());
    formData.append('notas', document.getElementById('inv_notas').value.trim());
    formData.append('imagen', document.getElementById('inv_imagen').value.trim());

    const fileEl = document.getElementById('inv_imagen_file');
    if (fileEl && fileEl.files && fileEl.files[0]) {
      formData.append('imagen_archivo', fileEl.files[0]);
    }

    fetch('api.php?action=save_inventory_item', {
      method: 'POST',
      body: formData
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          showToast(res.message, 'success');
          closeInventoryModal();
          loadInventory();
          loadResumen();
          setupAutocomplete();
        } else {
          showToast(res.error || 'Error al guardar', 'error');
        }
      });
  });

  window.confirmDeleteInventory = function(id) {
    if (confirm('¿Eliminar este artículo del inventario?')) {
      fetch('api.php?action=delete_inventory_item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast('Artículo eliminado', 'success');
            loadInventory();
            loadResumen();
          }
        });
    }
  };

  window.sellInventoryItem = function(id) {
    const item = inventoryData.find(i => i.id == id);
    if (!item) return;

    // Cambiar a pestaña Ventas y prellenar
    document.querySelector('.nav-tab-btn[data-tab="tab-ventas"]').click();
    inputPrenda.value = item.prenda;
    inputTalla.value = item.talla;
    inputCosto.value = item.costo;
    inputVenta.value = item.precio_venta;
    document.getElementById('sale_inventario_id').value = item.id;
    sizeChipBtns.forEach(b => b.classList.toggle('active', b.dataset.size === item.talla));
    updateProfitCalculation();
    inputCliente.focus();
    showToast(`Prenda "${item.prenda}" cargada en formulario`, 'success');
  };

  // ==========================================
  // 4. PESTAÑA GASTOS
  // ==========================================
  const formNewGasto = document.getElementById('formNewGasto');
  const gastosTableBody = document.getElementById('gastosTableBody');
  const labelTotalGastos = document.getElementById('labelTotalGastos');

  function loadGastos() {
    gastosTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--text-muted);">Cargando gastos...</td></tr>`;

    fetch('api.php?action=get_gastos')
      .then(res => res.json())
      .then(res => {
        if (!res.success) return;
        gastosData = res.data || [];
        labelTotalGastos.textContent = formatCurrency(res.total);
        document.getElementById('tabCountGastos').textContent = gastosData.length;
        renderGastosTable(gastosData);
      });
  }

  function renderGastosTable(gastos) {
    if (!gastos || gastos.length === 0) {
      gastosTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding: 40px 20px; color: var(--text-dim);">
            🧾 No hay gastos registrados aún. ¡Buen momento para registrar envíos o publicidad!
          </td>
        </tr>`;
      return;
    }

    gastosTableBody.innerHTML = gastos.map(g => `
      <tr>
        <td style="color:var(--text-dim); font-size:0.8rem;">${g.fecha}</td>
        <td><span class="badge-method">${escapeHTML(g.categoria)}</span></td>
        <td style="font-weight:600;">${escapeHTML(g.descripcion)}</td>
        <td style="font-weight:700; color:var(--danger);">${formatCurrency(g.monto)}</td>
        <td>${escapeHTML(g.metodo_pago)}</td>
        <td>${escapeHTML(g.proveedor) || '—'}</td>
        <td class="actions-cell">
          <button class="action-btn btn-delete" title="Eliminar" onclick="confirmDeleteGasto(${g.id})">🗑️</button>
        </td>
      </tr>
    `).join('');
  }

  formNewGasto?.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      fecha: document.getElementById('gasto_fecha').value,
      categoria: document.getElementById('gasto_categoria').value,
      descripcion: document.getElementById('gasto_descripcion').value.trim(),
      monto: parseFloat(document.getElementById('gasto_monto').value) || 0,
      metodo_pago: document.getElementById('gasto_metodo').value,
      proveedor: document.getElementById('gasto_proveedor').value.trim(),
      notas: document.getElementById('gasto_notas').value.trim()
    };

    fetch('api.php?action=save_gasto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          showToast('Gasto registrado con éxito', 'success');
          document.getElementById('gasto_descripcion').value = '';
          document.getElementById('gasto_monto').value = '';
          document.getElementById('gasto_proveedor').value = '';
          document.getElementById('gasto_notas').value = '';
          loadGastos();
          loadResumen();
        } else {
          showToast(res.error || 'Error al guardar gasto', 'error');
        }
      });
  });

  window.confirmDeleteGasto = function(id) {
    if (confirm('¿Eliminar este gasto?')) {
      fetch('api.php?action=delete_gasto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast('Gasto eliminado', 'success');
            loadGastos();
            loadResumen();
          }
        });
    }
  };

  // ==========================================
  // 5. PESTAÑA PROVEEDORES
  // ==========================================
  const proveedoresGrid = document.getElementById('proveedoresGrid');
  const proveedorModal = document.getElementById('proveedorModal');
  const proveedorForm = document.getElementById('proveedorForm');

  function loadProveedores() {
    proveedoresGrid.innerHTML = `<p style="color:var(--text-dim); padding:20px;">Cargando proveedores...</p>`;

    fetch('api.php?action=get_proveedores')
      .then(res => res.json())
      .then(res => {
        if (!res.success) return;
        proveedoresData = res.data || [];
        document.getElementById('tabCountProveedores').textContent = proveedoresData.length;
        renderProveedoresGrid(proveedoresData);
      });
  }

  function renderProveedoresGrid(list) {
    if (!list || list.length === 0) {
      proveedoresGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; padding: 40px; color:var(--text-dim);">
          🚚 No hay proveedores registrados. Haz click en "Añadir Proveedor".
        </div>`;
      return;
    }

    proveedoresGrid.innerHTML = list.map(p => {
      const cleanPhone = (p.contacto || '').replace(/\D/g, '');
      const whatsappBtn = cleanPhone
        ? `<a href="https://wa.me/${cleanPhone}" target="_blank" class="btn btn-secondary btn-sm" style="flex:1; text-decoration:none;">💬 WhatsApp</a>`
        : '';
      const igBtn = p.instagram
        ? `<a href="https://instagram.com/${p.instagram.replace('@', '')}" target="_blank" class="btn btn-secondary btn-sm" style="flex:1; text-decoration:none;">📷 IG</a>`
        : '';

      return `
        <div class="proveedor-card">
          <div class="prov-header">
            <div>
              <div class="prov-title">${escapeHTML(p.nombre)}</div>
              <div style="font-size:0.8rem; color:var(--text-dim); margin-top:2px;">
                ${p.contacto ? `📞 ${escapeHTML(p.contacto)}` : ''} 
                ${p.instagram ? `| @${escapeHTML(p.instagram.replace('@',''))}` : ''}
              </div>
            </div>
            <span class="prov-tag">Proveedor</span>
          </div>

          <div class="prov-detail-row">
            <span class="prov-label">Producto:</span>
            <span class="prov-value">${escapeHTML(p.producto) || 'Prendas varias'}</span>
          </div>
          <div class="prov-detail-row">
            <span class="prov-label">Condiciones:</span>
            <span class="prov-value">${escapeHTML(p.condiciones) || '—'}</span>
          </div>
          <div class="prov-detail-row">
            <span class="prov-label">Tiempo Entrega:</span>
            <span class="prov-value">${escapeHTML(p.tiempo_entrega) || '—'}</span>
          </div>
          ${p.notas ? `<div style="font-size:0.8rem; color:var(--text-dim); margin-top:8px; padding-top:6px; border-top:1px dashed var(--border-color);">Nota: ${escapeHTML(p.notas)}</div>` : ''}

          <div class="prov-actions">
            ${whatsappBtn}
            ${igBtn}
            <button class="action-btn" title="Editar" onclick="openEditProveedorModal(${p.id})">✏️</button>
            <button class="action-btn btn-delete" title="Eliminar" onclick="confirmDeleteProveedor(${p.id})">🗑️</button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.openNewProveedorModal = function() {
    document.getElementById('prov_id').value = '';
    document.getElementById('prov_nombre').value = '';
    document.getElementById('prov_contacto').value = '';
    document.getElementById('prov_instagram').value = '';
    document.getElementById('prov_producto').value = '';
    document.getElementById('prov_condiciones').value = '';
    document.getElementById('prov_tiempo').value = '';
    document.getElementById('prov_notas').value = '';
    document.getElementById('provModalTitle').textContent = '➕ Registrar Proveedor';
    proveedorModal.classList.add('active');
  };

  window.openEditProveedorModal = function(id) {
    const p = proveedoresData.find(item => item.id == id);
    if (!p) return;
    document.getElementById('prov_id').value = p.id;
    document.getElementById('prov_nombre').value = p.nombre;
    document.getElementById('prov_contacto').value = p.contacto || '';
    document.getElementById('prov_instagram').value = p.instagram || '';
    document.getElementById('prov_producto').value = p.producto || '';
    document.getElementById('prov_condiciones').value = p.condiciones || '';
    document.getElementById('prov_tiempo').value = p.tiempo_entrega || '';
    document.getElementById('prov_notas').value = p.notas || '';
    document.getElementById('provModalTitle').textContent = '✏️ Editar Proveedor';
    proveedorModal.classList.add('active');
  };

  window.closeProveedorModal = function() {
    proveedorModal.classList.remove('active');
  };

  proveedorForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById('prov_id').value,
      nombre: document.getElementById('prov_nombre').value.trim(),
      contacto: document.getElementById('prov_contacto').value.trim(),
      instagram: document.getElementById('prov_instagram').value.trim(),
      producto: document.getElementById('prov_producto').value.trim(),
      condiciones: document.getElementById('prov_condiciones').value.trim(),
      tiempo_entrega: document.getElementById('prov_tiempo').value.trim(),
      notas: document.getElementById('prov_notas').value.trim()
    };

    fetch('api.php?action=save_proveedor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          showToast(res.message, 'success');
          closeProveedorModal();
          loadProveedores();
        } else {
          showToast(res.error || 'Error al guardar', 'error');
        }
      });
  });

  window.confirmDeleteProveedor = function(id) {
    if (confirm('¿Eliminar este proveedor?')) {
      fetch('api.php?action=delete_proveedor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            showToast('Proveedor eliminado', 'success');
            loadProveedores();
          }
        });
    }
  };

  // ==========================================
  // MODALES GLOBALES (Editar Venta & Recibo)
  // ==========================================
  const editModal = document.getElementById('editModal');
  const editForm = document.getElementById('editForm');
  
  window.openEditModal = function(id) {
    const sale = salesData.find(s => s.id == id);
    if (!sale) return;

    document.getElementById('edit_id').value = sale.id;
    document.getElementById('edit_fecha').value = sale.fecha;
    document.getElementById('edit_cliente').value = sale.cliente;
    document.getElementById('edit_talla').value = sale.talla;
    document.getElementById('edit_prenda').value = sale.prenda;
    document.getElementById('edit_cantidad').value = sale.cantidad;
    document.getElementById('edit_costo').value = sale.precio_costo;
    document.getElementById('edit_venta').value = sale.precio_venta;
    document.getElementById('edit_estado').value = sale.estado;
    document.getElementById('edit_metodo').value = sale.metodo_pago;
    document.getElementById('edit_notas').value = sale.notas || '';

    editModal.classList.add('active');
  };

  window.closeEditModal = function() {
    editModal.classList.remove('active');
  };

  editForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById('edit_id').value,
      fecha: document.getElementById('edit_fecha').value,
      cliente: document.getElementById('edit_cliente').value.trim(),
      talla: document.getElementById('edit_talla').value.trim().toUpperCase(),
      prenda: document.getElementById('edit_prenda').value.trim(),
      cantidad: parseInt(document.getElementById('edit_cantidad').value) || 1,
      precio_costo: parseFloat(document.getElementById('edit_costo').value) || 0,
      precio_venta: parseFloat(document.getElementById('edit_venta').value) || 0,
      estado: document.getElementById('edit_estado').value,
      metodo_pago: document.getElementById('edit_metodo').value,
      notas: document.getElementById('edit_notas').value
    };

    fetch('api.php?action=update_sale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          showToast('Venta actualizada', 'success');
          closeEditModal();
          loadSales();
          loadResumen();
        } else {
          showToast(res.error || 'Error al actualizar', 'error');
        }
      });
  });

  const ticketModal = document.getElementById('ticketModal');
  const ticketContent = document.getElementById('ticketContent');
  let currentTicketSale = null;

  window.openTicketModal = function(id) {
    const sale = salesData.find(s => s.id == id);
    if (!sale) return;
    currentTicketSale = sale;

    const total = sale.precio_venta * sale.cantidad;
    ticketContent.innerHTML = `
      <div class="ticket-box" id="printableTicket">
        <div class="ticket-header">
          <img src="assets/img/logo.png" alt="T&B Clothing" class="ticket-logo-img">
          <h3 class="ticket-brand-name">T&B CLOTHING</h3>
          <p class="ticket-brand-sub">Boutique & Streetwear • @tb.clothing__</p>
          <p style="margin: 6px 0 0; font-size: 0.75rem; color: #6b7280; font-family:monospace;">Recibo #${sale.id} • ${sale.fecha}</p>
        </div>
        <div class="ticket-row"><span><strong>Cliente:</strong></span><span>${escapeHTML(sale.cliente)}</span></div>
        <div class="ticket-row"><span><strong>Prenda:</strong></span><span>${escapeHTML(sale.prenda)}</span></div>
        <div class="ticket-row"><span><strong>Talla:</strong></span><span>${escapeHTML(sale.talla)}</span></div>
        <div class="ticket-row"><span><strong>Cantidad:</strong></span><span>${sale.cantidad} ud(s)</span></div>
        <div class="ticket-row"><span><strong>Precio Unit:</strong></span><span>${formatCurrency(sale.precio_venta)}</span></div>
        <div class="ticket-row"><span><strong>Método Pago:</strong></span><span>${escapeHTML(sale.metodo_pago)}</span></div>
        <div class="ticket-row"><span><strong>Estado:</strong></span><span style="font-weight:bold; color:${sale.estado === 'Pagado' ? '#059669' : '#d97706'}">${sale.estado.toUpperCase()}</span></div>
        <div class="ticket-total"><span>TOTAL:</span><span>${formatCurrency(total)}</span></div>
        <div style="text-align: center; margin-top: 18px; font-size: 0.75rem; letter-spacing:0.05em; text-transform:uppercase; color: #6b7280;">
          ✦ Gracias por vestir T&B Clothing ✦
        </div>
      </div>
    `;

    ticketModal.classList.add('active');
  };

  window.closeTicketModal = function() {
    ticketModal.classList.remove('active');
  };

  window.sendWhatsApp = function() {
    if (!currentTicketSale) return;
    const s = currentTicketSale;
    const total = s.precio_venta * s.cantidad;
    const msg = `Hola *${s.cliente}*! 👋\nAquí tienes el detalle de tu compra en *T&B Clothing*:\n\n👕 *Prenda:* ${s.prenda} (Talla: ${s.talla})\n🔢 *Cantidad:* ${s.cantidad}\n💵 *Total:* ${formatCurrency(total)}\n💳 *Método:* ${s.metodo_pago}\n📌 *Estado:* ${s.estado}\n\n📷 *Síguenos en Instagram:* https://www.instagram.com/tb.clothing__/\n\n¡Gracias por tu preferencia! 🔥`;
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  window.printTicket = function() {
    const el = document.getElementById('printableTicket');
    const win = window.open('', '', 'height=600,width=450');
    win.document.write('<html><head><title>Imprimir Recibo</title>');
    win.document.write('<style>body{font-family:Courier,monospace;padding:20px;margin:0;} .ticket-box{width:100%;} .ticket-header{text-align:center;border-bottom:2px dashed #000;padding-bottom:10px;margin-bottom:10px;} .ticket-row{display:flex;justify-content:space-between;margin-bottom:6px;} .ticket-total{border-top:2px dashed #000;margin-top:10px;padding-top:10px;font-weight:bold;font-size:1.1rem;}</style>');
    win.document.write('</head><body>');
    win.document.write(el.innerHTML);
    win.document.write('</body></html>');
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 250);
  };

  // ==========================================
  // HELPERS
  // ==========================================
  function formatCurrency(val) {
    return '$' + Number(val || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✓' : '⚠️'}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // ==========================================
  // MODAL REPORTE PDF DE VENTAS
  // ==========================================
  const pdfSalesModal = document.getElementById('pdfSalesModal');
  const pdfFechaDesde = document.getElementById('pdfFechaDesde');
  const pdfFechaHasta = document.getElementById('pdfFechaHasta');
  const pdfEstadoVenta = document.getElementById('pdfEstadoVenta');

  window.openPdfModal = function() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');

    if (pdfFechaHasta && !pdfFechaHasta.value) {
      pdfFechaHasta.value = `${yyyy}-${mm}-${dd}`;
    }
    if (pdfFechaDesde && !pdfFechaDesde.value) {
      pdfFechaDesde.value = `${yyyy}-${mm}-01`;
    }

    pdfSalesModal?.classList.add('active');
  };

  window.closePdfModal = function() {
    pdfSalesModal?.classList.remove('active');
  };

  window.setPdfDateRange = function(rangeType) {
    document.querySelectorAll('.date-chip').forEach(c => c.classList.remove('active'));
    if (window.event && window.event.target) {
      window.event.target.classList.add('active');
    }

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    if (pdfFechaHasta) pdfFechaHasta.value = todayStr;

    if (!pdfFechaDesde) return;

    switch (rangeType) {
      case 'hoy':
        pdfFechaDesde.value = todayStr;
        break;
      case 'semana': {
        const d = new Date(now);
        const day = d.getDay() || 7; // Lunes = 1
        d.setDate(d.getDate() - (day - 1));
        pdfFechaDesde.value = d.toISOString().split('T')[0];
        break;
      }
      case 'mes':
        pdfFechaDesde.value = `${yyyy}-${mm}-01`;
        break;
      case 'ultimos30': {
        const d = new Date(now);
        d.setDate(d.getDate() - 30);
        pdfFechaDesde.value = d.toISOString().split('T')[0];
        break;
      }
      case 'todo':
        pdfFechaDesde.value = '2020-01-01';
        break;
    }
  };

  window.submitPdfReport = function() {
    const desde = pdfFechaDesde?.value;
    const hasta = pdfFechaHasta?.value;
    const estado = pdfEstadoVenta?.value || 'todos';

    if (!desde || !hasta) {
      showToast('Por favor selecciona las fechas desde y hasta.', 'error');
      return;
    }

    const url = `reporte_ventas.php?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}&estado=${encodeURIComponent(estado)}&autoprint=1`;
    window.open(url, '_blank');
    closePdfModal();
  };

  // Inicio
  loadResumen();
  setupAutocomplete();
});
