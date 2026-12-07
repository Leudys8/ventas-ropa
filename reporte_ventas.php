<?php
// reporte_ventas.php - Generador de Reporte PDF/Impresión para T&B Clothing
require_once __DIR__ . '/auth.php';
requireAdmin(); // Proteger telemetría y reportes confidenciales de ventas
require_once __DIR__ . '/db.php';
$pdo = getDB();

$desde = trim($_GET['desde'] ?? '');
$hasta = trim($_GET['hasta'] ?? '');
$estado = trim($_GET['estado'] ?? 'todos'); // 'todos', 'Pagado', 'Pendiente', 'todos_incluyendo_anulados'

// Valores por defecto
if (empty($hasta)) {
    $hasta = date('Y-m-d');
}
if (empty($desde)) {
    // Por defecto desde el primer día del mes corriente
    $desde = date('Y-m-01');
}

// Construir query
$sql = "SELECT * FROM ventas WHERE fecha >= ? AND fecha <= ?";
$params = [$desde, $hasta];

if ($estado === 'todos' || $estado === '') {
    $sql .= " AND estado != 'Anulado'";
} elseif ($estado === 'todos_incluyendo_anulados') {
    // No filtramos por estado
} else {
    $sql .= " AND estado = ?";
    $params[] = $estado;
}

$sql .= " ORDER BY fecha ASC, id ASC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$ventas = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Cálculos del período
$totalVentas = 0;
$totalCosto = 0;
$totalGanancia = 0;
$totalPrendas = 0;
$totalPagado = 0;
$totalPendiente = 0;
$metodosPago = [];

foreach ($ventas as $v) {
    if ($v['estado'] !== 'Anulado') {
        $subtotal = $v['precio_venta'] * $v['cantidad'];
        $costoSub = $v['precio_costo'] * $v['cantidad'];
        
        $totalVentas += $subtotal;
        $totalCosto += $costoSub;
        $totalGanancia += $v['ganancia'];
        $totalPrendas += $v['cantidad'];

        if ($v['estado'] === 'Pagado') {
            $totalPagado += $subtotal;
        } else {
            $totalPendiente += $subtotal;
        }

        $m = $v['metodo_pago'] ?: 'Otros';
        if (!isset($metodosPago[$m])) {
            $metodosPago[$m] = ['count' => 0, 'total' => 0];
        }
        $metodosPago[$m]['count'] += 1;
        $metodosPago[$m]['total'] += $subtotal;
    }
}

$margen = $totalVentas > 0 ? round(($totalGanancia / $totalVentas) * 100, 1) : 0;
?>
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reporte de Ventas (<?php echo htmlspecialchars($desde); ?> al <?php echo htmlspecialchars($hasta); ?>) — T&B Clothing</title>
  <link rel="icon" type="image/png" href="assets/img/logo_white.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Cinzel:wght@700;900&display=swap" rel="stylesheet">
  
  <style>
    :root {
      --primary: #0a0a0c;
      --gold: #b38b3f;
      --gold-dark: #8c6721;
      --border: #e2e8f0;
      --bg-light: #f8fafc;
      --text-main: #0f172a;
      --text-muted: #64748b;
      --success: #15803d;
      --warning: #b45309;
      --danger: #b91c1c;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #f1f5f9;
      color: var(--text-main);
      padding: 20px;
      font-size: 13px;
      line-height: 1.4;
    }

    /* Barra Superior no imprimible */
    .screen-actions {
      max-width: 1050px;
      margin: 0 auto 20px auto;
      background: #0f172a;
      color: #fff;
      padding: 12px 20px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 15px rgba(0,0,0,0.15);
    }

    .btn-action {
      background: var(--gold);
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: background 0.2s;
      text-decoration: none;
    }
    .btn-action:hover {
      background: var(--gold-dark);
    }
    .btn-secondary {
      background: rgba(255,255,255,0.15);
      color: #fff;
      margin-left: 8px;
    }
    .btn-secondary:hover {
      background: rgba(255,255,255,0.25);
    }

    /* Hoja del reporte tamaño estándar */
    .report-sheet {
      max-width: 1050px;
      margin: 0 auto;
      background: #ffffff;
      padding: 40px;
      border-radius: 12px;
      box-shadow: 0 4px 25px rgba(0,0,0,0.06);
    }

    /* Encabezado */
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid var(--primary);
      padding-bottom: 20px;
      margin-bottom: 24px;
    }

    .brand-title {
      font-family: 'Cinzel', serif;
      font-size: 26px;
      letter-spacing: 0.15em;
      font-weight: 900;
      color: var(--primary);
      margin-bottom: 4px;
    }

    .brand-subtitle {
      font-size: 12px;
      color: var(--gold);
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .report-meta-box {
      text-align: right;
    }

    .report-badge {
      display: inline-block;
      background: #0f172a;
      color: #fff;
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 4px;
      margin-bottom: 6px;
    }

    .report-dates {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
    }

    .report-generated {
      font-size: 11px;
      color: var(--text-muted);
      margin-top: 2px;
    }

    /* Resumen de Métricas KPI */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
      margin-bottom: 28px;
    }

    .kpi-card {
      border: 1px solid var(--border);
      background: var(--bg-light);
      padding: 12px 14px;
      border-radius: 8px;
    }

    .kpi-card.highlight {
      background: #fefce8;
      border-color: #fef08a;
    }

    .kpi-title {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 700;
      color: var(--text-muted);
      margin-bottom: 4px;
    }

    .kpi-value {
      font-size: 18px;
      font-weight: 800;
      color: var(--text-main);
    }

    .kpi-value.gold { color: var(--gold-dark); }
    .kpi-value.green { color: var(--success); }
    .kpi-value.amber { color: var(--warning); }

    /* Tabla de Ventas */
    .table-section-title {
      font-size: 14px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 12px;
      color: var(--primary);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }

    th {
      background: #0f172a;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 8px 10px;
      text-align: left;
    }

    th.num, td.num { text-align: right; }
    th.center, td.center { text-align: center; }

    td {
      padding: 8px 10px;
      border-bottom: 1px solid var(--border);
      font-size: 12px;
      color: var(--text-main);
    }

    tr:nth-child(even) td {
      background-color: #fafbfc;
    }

    tr.row-anulado td {
      text-decoration: line-through;
      color: var(--text-muted);
      background-color: #fef2f2;
    }

    tfoot tr td {
      background: #f1f5f9 !important;
      font-weight: 800;
      border-top: 2px solid #0f172a;
      border-bottom: 2px solid #0f172a;
      font-size: 12.5px;
    }

    .badge-status {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .badge-pagado { background: #dcfce7; color: var(--success); }
    .badge-pendiente { background: #fef3c7; color: var(--warning); }
    .badge-anulado { background: #fee2e2; color: var(--danger); text-decoration: none; }

    /* Desglose Métodos de Pago y Footer */
    .summary-columns {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-top: 15px;
    }

    .mini-table {
      width: 100%;
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
    }
    .mini-table th { background: #e2e8f0; color: #1e293b; padding: 6px 10px; font-size: 10.5px; }
    .mini-table td { padding: 6px 10px; font-size: 11.5px; border-bottom: 1px solid #edf2f7; }

    .report-footer {
      margin-top: 35px;
      padding-top: 15px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      color: var(--text-muted);
      font-size: 11px;
    }

    /* =================================================== */
    /* ESTILOS DE IMPRESIÓN Y EXPORTACIÓN A PDF            */
    /* =================================================== */
    @media print {
      body {
        background: #ffffff !important;
        padding: 0 !important;
        color: #000000 !important;
      }
      .screen-actions {
        display: none !important;
      }
      .report-sheet {
        box-shadow: none !important;
        padding: 10px 0 !important;
        max-width: 100% !important;
        border-radius: 0 !important;
      }
      th {
        background: #1e293b !important;
        color: #ffffff !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .kpi-card, .mini-table, tfoot tr td {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      tr {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>

  <!-- Barra de herramientas en pantalla (no sale en el PDF) -->
  <div class="screen-actions">
    <div>
      <strong>📄 Vista de Impresión / Guardar PDF</strong>
      <span style="opacity:0.8; margin-left:10px; font-size:12px;">
        Rango: <?php echo htmlspecialchars($desde); ?> al <?php echo htmlspecialchars($hasta); ?> (<?php echo count($ventas); ?> registros)
      </span>
    </div>
    <div>
      <button type="button" class="btn-action" onclick="window.print()">
        🖨️ Imprimir / Guardar como PDF
      </button>
      <button type="button" class="btn-action btn-secondary" onclick="window.close()">
        ✕ Cerrar
      </button>
    </div>
  </div>

  <div class="report-sheet">
    
    <!-- Encabezado de Marca -->
    <header class="report-header">
      <div>
        <h1 class="brand-title">T&B CLOTHING</h1>
        <div class="brand-subtitle">Boutique & Streetwear • @tb.clothing__</div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">
          Sistema de Control Comercial y Gestión de Ventas
        </div>
      </div>

      <div class="report-meta-box">
        <span class="report-badge">Reporte Oficial de Ventas</span>
        <div class="report-dates">
          Del <strong><?php echo date('d/m/Y', strtotime($desde)); ?></strong> al <strong><?php echo date('d/m/Y', strtotime($hasta)); ?></strong>
        </div>
        <div class="report-generated">
          Generado el <?php echo date('d/m/Y h:i A'); ?>
        </div>
      </div>
    </header>

    <!-- Resumen de Métricas KPI -->
    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-title">Total Ventas</div>
        <div class="kpi-value">$<?php echo number_format($totalVentas, 2); ?></div>
      </div>

      <div class="kpi-card">
        <div class="kpi-title">Costo Mercancía</div>
        <div class="kpi-value">$<?php echo number_format($totalCosto, 2); ?></div>
      </div>

      <div class="kpi-card highlight">
        <div class="kpi-title">Ganancia Neta</div>
        <div class="kpi-value gold">+$<?php echo number_format($totalGanancia, 2); ?></div>
        <div style="font-size:10px; color:var(--gold-dark); font-weight:700; margin-top:2px;">Margen: <?php echo $margen; ?>%</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-title">Prendas Vendidas</div>
        <div class="kpi-value green"><?php echo $totalPrendas; ?> uds</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-title">Pendiente Cobro</div>
        <div class="kpi-value amber">$<?php echo number_format($totalPendiente, 2); ?></div>
      </div>
    </section>

    <!-- Tabla Detallada de Ventas -->
    <div class="table-section-title">
      <span>Listado Detallado de Ventas (<?php echo count($ventas); ?> registros)</span>
      <span style="font-size:11px; font-weight:600; color:var(--text-muted); text-transform:none;">
        Filtro de estado: <?php echo htmlspecialchars(ucfirst($estado)); ?>
      </span>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 45px;">#</th>
          <th style="width: 85px;">Fecha</th>
          <th>Cliente</th>
          <th>Prenda / Modelo</th>
          <th class="center" style="width: 55px;">Talla</th>
          <th class="center" style="width: 45px;">Cant</th>
          <th class="num" style="width: 85px;">Costo U.</th>
          <th class="num" style="width: 90px;">P. Venta</th>
          <th class="num" style="width: 95px;">Total</th>
          <th class="num" style="width: 95px;">Ganancia</th>
          <th class="center" style="width: 85px;">Estado</th>
          <th style="width: 95px;">Pago</th>
        </tr>
      </thead>
      <tbody>
        <?php if (empty($ventas)): ?>
          <tr>
            <td colspan="12" style="text-align:center; padding: 30px; color: var(--text-muted);">
              No se encontraron ventas registradas en el período seleccionado (<?php echo htmlspecialchars($desde); ?> al <?php echo htmlspecialchars($hasta); ?>).
            </td>
          </tr>
        <?php else: ?>
          <?php $i = 1; foreach ($ventas as $v): 
            $subtotal = $v['precio_venta'] * $v['cantidad'];
            $isAnulado = $v['estado'] === 'Anulado';
            $badgeClass = $isAnulado ? 'badge-anulado' : ($v['estado'] === 'Pagado' ? 'badge-pagado' : 'badge-pendiente');
          ?>
            <tr class="<?php echo $isAnulado ? 'row-anulado' : ''; ?>">
              <td style="color:var(--text-muted); font-size:11px;"><?php echo $i++; ?></td>
              <td style="font-weight:600;"><?php echo date('d/m/Y', strtotime($v['fecha'])); ?></td>
              <td style="font-weight:700;"><?php echo htmlspecialchars($v['cliente']); ?></td>
              <td><?php echo htmlspecialchars($v['prenda']); ?></td>
              <td class="center"><span style="background:#e2e8f0; padding:2px 5px; border-radius:3px; font-weight:700; font-size:10px;"><?php echo htmlspecialchars($v['talla']); ?></span></td>
              <td class="center" style="font-weight:700;"><?php echo $v['cantidad']; ?></td>
              <td class="num">$<?php echo number_format($v['precio_costo'], 2); ?></td>
              <td class="num">$<?php echo number_format($v['precio_venta'], 2); ?></td>
              <td class="num" style="font-weight:700;">$<?php echo number_format($subtotal, 2); ?></td>
              <td class="num" style="font-weight:700; color:<?php echo $isAnulado ? 'var(--text-muted)' : 'var(--success)'; ?>;">
                <?php echo $isAnulado ? '$0.00' : '+$' . number_format($v['ganancia'], 2); ?>
              </td>
              <td class="center">
                <span class="badge-status <?php echo $badgeClass; ?>"><?php echo htmlspecialchars($v['estado']); ?></span>
              </td>
              <td style="font-size:11px;"><?php echo htmlspecialchars($v['metodo_pago']); ?></td>
            </tr>
          <?php endforeach; ?>
        <?php endif; ?>
      </tbody>
      <?php if (!empty($ventas)): ?>
        <tfoot>
          <tr>
            <td colspan="5" style="text-align:right;">TOTALES DEL PERÍODO:</td>
            <td class="center"><?php echo $totalPrendas; ?></td>
            <td class="num">-</td>
            <td class="num">-</td>
            <td class="num">$<?php echo number_format($totalVentas, 2); ?></td>
            <td class="num" style="color:var(--success);">+$<?php echo number_format($totalGanancia, 2); ?></td>
            <td colspan="2" class="center" style="font-size:11px; font-weight:600;">
              Cobrado: $<?php echo number_format($totalPagado, 2); ?>
            </td>
          </tr>
        </tfoot>
      <?php endif; ?>
    </table>

    <!-- Desglose Métodos de Pago y Resumen Financiero -->
    <div class="summary-columns">
      <div>
        <div style="font-weight:800; font-size:12px; text-transform:uppercase; margin-bottom:8px; color:var(--primary);">
          💳 Desglose por Método de Pago
        </div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>Método de Pago</th>
              <th class="center">Cant. Ventas</th>
              <th class="num">Monto Total</th>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($metodosPago)): ?>
              <tr><td colspan="3" class="center" style="color:var(--text-muted);">Sin datos</td></tr>
            <?php else: ?>
              <?php foreach ($metodosPago as $m => $d): ?>
                <tr>
                  <td style="font-weight:600;"><?php echo htmlspecialchars($m); ?></td>
                  <td class="center"><?php echo $d['count']; ?></td>
                  <td class="num" style="font-weight:700;">$<?php echo number_format($d['total'], 2); ?></td>
                </tr>
              <?php endforeach; ?>
            <?php endif; ?>
          </tbody>
        </table>
      </div>

      <div>
        <div style="font-weight:800; font-size:12px; text-transform:uppercase; margin-bottom:8px; color:var(--primary);">
          📊 Resumen de Cobranza
        </div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th class="num">Monto</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Total Facturado (Ventas brutas)</td>
              <td class="num" style="font-weight:700;">$<?php echo number_format($totalVentas, 2); ?></td>
            </tr>
            <tr>
              <td>Efectivamente Cobrado (Pagado)</td>
              <td class="num" style="font-weight:700; color:var(--success);">$<?php echo number_format($totalPagado, 2); ?></td>
            </tr>
            <tr>
              <td>Pendiente de Cobro</td>
              <td class="num" style="font-weight:700; color:var(--warning);">$<?php echo number_format($totalPendiente, 2); ?></td>
            </tr>
            <tr>
              <td>Inversión en Costo de Mercancía</td>
              <td class="num">$<?php echo number_format($totalCosto, 2); ?></td>
            </tr>
            <tr style="background:#fefce8;">
              <td style="font-weight:800; color:var(--gold-dark);">Ganancia Neta Obtenida</td>
              <td class="num" style="font-weight:800; color:var(--gold-dark);">+$<?php echo number_format($totalGanancia, 2); ?></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pie de página formal -->
    <footer class="report-footer">
      <div>
        <strong>T&B CLOTHING</strong> — Boutique & Streetwear Oficial
      </div>
      <div>
        Documento generado automáticamente • Página 1 de 1
      </div>
    </footer>

  </div>

  <script>
    // Si viene con parámetro autoprint=1, lanza la ventana de impresión/PDF automáticamente
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('autoprint') === '1') {
      window.addEventListener('load', () => {
        setTimeout(() => {
          window.print();
        }, 400);
      });
    }
  </script>
</body>
</html>
