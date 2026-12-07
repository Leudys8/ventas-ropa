<?php
// api.php - API REST para T&B Clothing (Administración, Telemetría protegida, Tienda Pública, Carrito y Clientes)
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

$pdo = getDB();
$action = $_GET['action'] ?? '';

function getRequestData() {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $json = json_decode($raw, true);
        if (is_array($json)) {
            return $json;
        }
    }
    return $_POST;
}

try {
    switch ($action) {
        // ==========================================
        // 0. AUTENTICACIÓN & SESIÓN
        // ==========================================
        case 'auth_me':
            $user = getCurrentUser();
            echo json_encode([
                'success' => true,
                'logged_in' => !empty($user),
                'user' => $user
            ]);
            break;

        case 'auth_login':
            $data = getRequestData();
            $email = trim($data['email'] ?? '');
            $password = trim($data['password'] ?? '');
            $res = loginUser($email, $password);
            echo json_encode($res);
            break;

        case 'auth_register':
            $data = getRequestData();
            $res = registerUser(
                $data['nombre'] ?? '',
                $data['email'] ?? '',
                $data['password'] ?? '',
                $data['telefono'] ?? '',
                $data['direccion'] ?? '',
                $data['ciudad'] ?? ''
            );
            echo json_encode($res);
            break;

        case 'auth_logout':
            logoutUser();
            echo json_encode(['success' => true, 'message' => 'Sesión cerrada']);
            break;

        // ==========================================
        // A. TIENDA PÚBLICA & CLIENTES (SIN TELEMETRÍA)
        // ==========================================
        case 'get_public_catalog':
            // Catálogo abierto al público con stock > 0
            // NUNCA expone: costo, ganancia_unidad, ni proveedor
            $search = trim($_GET['search'] ?? '');
            $categoria = trim($_GET['categoria'] ?? '');
            $talla = trim($_GET['talla'] ?? '');

            $sql = "SELECT id, sku, prenda, categoria, talla, color, precio_venta, stock, notas, imagen 
                    FROM inventario 
                    WHERE stock > 0";
            $params = [];

            if ($search !== '') {
                $sql .= " AND (prenda LIKE ? OR color LIKE ? OR sku LIKE ?)";
                $like = "%$search%";
                $params = array_merge($params, [$like, $like, $like]);
            }

            if ($categoria !== '' && $categoria !== 'todos') {
                $sql .= " AND categoria = ?";
                $params[] = $categoria;
            }

            if ($talla !== '' && $talla !== 'todos') {
                $sql .= " AND UPPER(talla) = ?";
                $params[] = strtoupper($talla);
            }

            $sql .= " ORDER BY categoria ASC, prenda ASC, talla ASC";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $items = $stmt->fetchAll();

            // Categorías y tallas disponibles para filtros
            $cats = $pdo->query("SELECT DISTINCT categoria FROM inventario WHERE stock > 0 AND categoria != '' ORDER BY categoria ASC")->fetchAll(PDO::FETCH_COLUMN);
            $tallas = $pdo->query("SELECT DISTINCT talla FROM inventario WHERE stock > 0 AND talla != '' ORDER BY talla ASC")->fetchAll(PDO::FETCH_COLUMN);

            echo json_encode([
                'success' => true,
                'data' => $items,
                'categorias' => $cats,
                'tallas' => $tallas
            ]);
            break;

        case 'create_public_order':
            // Creación de pedido desde el Carrito de la Web
            $data = getRequestData();
            $items = $data['items'] ?? [];
            $clienteNombre = trim($data['nombre'] ?? '');
            $clienteTelefono = trim($data['telefono'] ?? '');
            $tipoEntrega = trim($data['tipo_entrega'] ?? 'envio'); // 'envio' o 'retiro'
            $direccionEnvio = trim($data['direccion'] ?? '');
            $ciudad = trim($data['ciudad'] ?? '');
            $metodoPago = trim($data['metodo_pago'] ?? 'Efectivo');
            $notasCliente = trim($data['notas'] ?? '');

            if (empty($clienteNombre)) {
                echo json_encode(['success' => false, 'error' => 'Por favor indica tu nombre completo.']);
                exit;
            }
            if (empty($clienteTelefono)) {
                echo json_encode(['success' => false, 'error' => 'Por favor indica tu número de teléfono / WhatsApp.']);
                exit;
            }
            if (empty($items) || !is_array($items)) {
                echo json_encode(['success' => false, 'error' => 'El carrito está vacío.']);
                exit;
            }
            if ($tipoEntrega === 'envio' && empty($direccionEnvio)) {
                echo json_encode(['success' => false, 'error' => 'Por favor indica tu dirección de entrega.']);
                exit;
            }

            $currentUser = getCurrentUser();
            $usuarioId = $currentUser ? $currentUser['id'] : null;

            $pdo->beginTransaction();

            // Generar número de venta secuencial
            $stmtLastN = $pdo->query("SELECT COALESCE(MAX(n_venta), 0) + 1 FROM ventas");
            $nVenta = intval($stmtLastN->fetchColumn());

            $fechaHoy = date('Y-m-d');
            $totalVenta = 0;
            $itemsResumen = [];

            $stmtInsertVenta = $pdo->prepare("INSERT INTO ventas 
                (fecha, n_venta, cliente, talla, prenda, cantidad, precio_costo, precio_venta, ganancia, estado, metodo_pago, notas, inventario_id, usuario_id, tipo_origen, direccion_envio, telefono_cliente) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?, ?, ?, 'web', ?, ?)");

            $stmtStockUpdate = $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE id = ?");

            foreach ($items as $item) {
                $invId = intval($item['id'] ?? 0);
                $cant = max(1, intval($item['cantidad'] ?? 1));

                // Verificar existencia y stock
                $stmtInv = $pdo->prepare("SELECT * FROM inventario WHERE id = ?");
                $stmtInv->execute([$invId]);
                $invRow = $stmtInv->fetch();

                if (!$invRow) {
                    $pdo->rollBack();
                    echo json_encode(['success' => false, 'error' => "El artículo seleccionado (ID: $invId) ya no está disponible."]);
                    exit;
                }

                if ($invRow['stock'] < $cant) {
                    $pdo->rollBack();
                    echo json_encode(['success' => false, 'error' => "Stock insuficiente para \"{$invRow['prenda']}\" (Talla {$invRow['talla']}). Disponibles: {$invRow['stock']}."]);
                    exit;
                }

                $costo = floatval($invRow['costo']);
                $venta = floatval($invRow['precio_venta']);
                $ganancia = ($venta - $costo) * $cant;
                $subtotal = $venta * $cant;
                $totalVenta += $subtotal;

                $notasVenta = "Pedido Web #$nVenta | Entrega: " . ($tipoEntrega === 'envio' ? "Domicilio ($direccionEnvio, $ciudad)" : "Retiro en tienda") . " | Tel: $clienteTelefono" . ($notasCliente ? " | Nota: $notasCliente" : "");

                $stmtInsertVenta->execute([
                    $fechaHoy,
                    $nVenta,
                    $clienteNombre,
                    $invRow['talla'],
                    $invRow['prenda'],
                    $cant,
                    $costo,
                    $venta,
                    $ganancia,
                    $metodoPago,
                    $notasVenta,
                    $invId,
                    $usuarioId,
                    $direccionEnvio,
                    $clienteTelefono
                ]);

                // Descontar inventario
                $stmtStockUpdate->execute([$cant, $invId]);

                $itemsResumen[] = "{$cant}x {$invRow['prenda']} (Talla {$invRow['talla']}) - $" . number_format($subtotal, 2);
            }

            $pdo->commit();

            // Construir enlace de WhatsApp para confirmación inmediata
            $msgWa = "Hola T&B Clothing, acabo de realizar el *Pedido Web #{$nVenta}*:\n\n";
            $msgWa .= "👤 *Cliente:* {$clienteNombre}\n";
            $msgWa .= "📞 *Tel:* {$clienteTelefono}\n";
            $msgWa .= "📦 *Entrega:* " . ($tipoEntrega === 'envio' ? "Domicilio en {$direccionEnvio}, {$ciudad}" : "Retiro en Tienda") . "\n";
            $msgWa .= "💳 *Pago:* {$metodoPago}\n\n";
            $msgWa .= "*Prendas:*\n- " . implode("\n- ", $itemsResumen) . "\n\n";
            $msgWa .= "💰 *Total:* $" . number_format($totalVenta, 2) . "\n\n";
            if (!empty($notasCliente)) {
                $msgWa .= "📝 *Nota:* {$notasCliente}\n\n";
            }
            $msgWa .= "Por favor confirmen la recepción de mi pedido. ¡Gracias!";

            $urlWa = "https://wa.me/18094282906?text=" . urlencode($msgWa);

            echo json_encode([
                'success' => true,
                'order_id' => $nVenta,
                'total' => $totalVenta,
                'items_count' => count($items),
                'whatsapp_url' => $urlWa,
                'message' => "¡Pedido #$nVenta registrado con éxito! Te contactaremos por WhatsApp para coordinar la entrega."
            ]);
            break;

        case 'get_my_orders':
            // Historial de compras para el cliente logueado
            $user = requireLogin(true);
            $userId = $user['id'];

            $stmt = $pdo->prepare("SELECT id, fecha, n_venta, prenda, talla, cantidad, precio_venta, estado, metodo_pago, tipo_origen, direccion_envio, created_at 
                FROM ventas 
                WHERE usuario_id = ? 
                ORDER BY fecha DESC, id DESC");
            $stmt->execute([$userId]);
            $orders = $stmt->fetchAll();

            // Agrupar por n_venta
            $grouped = [];
            foreach ($orders as $row) {
                $nv = $row['n_venta'] ?: $row['id'];
                if (!isset($grouped[$nv])) {
                    $grouped[$nv] = [
                        'order_id' => $nv,
                        'fecha' => $row['fecha'],
                        'estado' => $row['estado'],
                        'metodo_pago' => $row['metodo_pago'],
                        'direccion_envio' => $row['direccion_envio'],
                        'total' => 0,
                        'items' => []
                    ];
                }
                $sub = floatval($row['precio_venta']) * intval($row['cantidad']);
                $grouped[$nv]['total'] += $sub;
                $grouped[$nv]['items'][] = [
                    'prenda' => $row['prenda'],
                    'talla' => $row['talla'],
                    'cantidad' => intval($row['cantidad']),
                    'precio_venta' => floatval($row['precio_venta']),
                    'subtotal' => $sub
                ];
            }

            echo json_encode([
                'success' => true,
                'orders' => array_values($grouped)
            ]);
            break;

        // ==========================================
        // B. TELEMETRÍA Y ADMINISTRACIÓN (SOLO ADMIN)
        // ==========================================
        case 'get_resumen':
            // TELEMETRÍA Y MÉTRICAS CONFIDENCIALES: PROTEGIDO ESTRICTAMENTE
            requireAdmin(true);

            // Métricas de ventas (excluyendo Anuladas)
            $stmtV = $pdo->query("SELECT 
                COUNT(*) as total_transacciones,
                COALESCE(SUM(cantidad), 0) as prendas_vendidas,
                COALESCE(SUM(precio_venta * cantidad), 0) as total_vendido,
                COALESCE(SUM(precio_costo * cantidad), 0) as total_costo_vendido,
                COALESCE(SUM(ganancia), 0) as ganancia_bruta,
                COALESCE(SUM(CASE WHEN estado = 'Pendiente' THEN (precio_venta * cantidad) ELSE 0 END), 0) as pendiente_cobro,
                COALESCE(SUM(CASE WHEN estado = 'Pendiente' THEN 1 ELSE 0 END), 0) as count_pendientes,
                COALESCE(SUM(CASE WHEN estado = 'Pagado' THEN (precio_venta * cantidad) ELSE 0 END), 0) as total_cobrado,
                COALESCE(SUM(CASE WHEN estado = 'Pagado' THEN 1 ELSE 0 END), 0) as count_pagados
            FROM ventas WHERE estado != 'Anulado'");
            $ventasStats = $stmtV->fetch();

            $countAnulados = intval($pdo->query("SELECT COUNT(*) FROM ventas WHERE estado = 'Anulado'")->fetchColumn());

            // Gastos
            $stmtG = $pdo->query("SELECT COALESCE(SUM(monto), 0) as total_gastos, COUNT(*) as count_gastos FROM gastos");
            $gastosStats = $stmtG->fetch();

            // Inventario
            $stmtI = $pdo->query("SELECT 
                COALESCE(SUM(stock), 0) as unidades_disponibles,
                COUNT(*) as total_modelos,
                COALESCE(SUM(costo * stock), 0) as valor_inventario_costo,
                COALESCE(SUM(precio_venta * stock), 0) as valor_inventario_venta,
                COALESCE(SUM((precio_venta - costo) * stock), 0) as ganancia_potencial_inventario,
                COALESCE(SUM(CASE WHEN stock <= 1 THEN 1 ELSE 0 END), 0) as alerta_bajo_stock
            FROM inventario");
            $invStats = $stmtI->fetch();

            // Ganancia neta real = Ganancia bruta ventas activas - Gastos
            $gananciaNetaReal = $ventasStats['ganancia_bruta'] - $gastosStats['total_gastos'];

            // Top 5 Prendas
            $stmtTop = $pdo->query("SELECT prenda, SUM(cantidad) as total_vendido, SUM(ganancia) as ganancia_total 
                FROM ventas 
                WHERE estado != 'Anulado'
                GROUP BY prenda 
                ORDER BY total_vendido DESC, ganancia_total DESC 
                LIMIT 5");
            $topPrendas = $stmtTop->fetchAll();

            // Desglose por método de pago
            $stmtMet = $pdo->query("SELECT metodo_pago, COUNT(*) as count, SUM(precio_venta * cantidad) as total 
                FROM ventas 
                WHERE estado != 'Anulado'
                GROUP BY metodo_pago 
                ORDER BY total DESC");
            $metodos = $stmtMet->fetchAll();

            echo json_encode([
                'success' => true,
                'resumen' => [
                    'ventas_registradas' => floatval($ventasStats['total_vendido']),
                    'costo_mercancia_vendida' => floatval($ventasStats['total_costo_vendido']),
                    'ganancia_bruta' => floatval($ventasStats['ganancia_bruta']),
                    'gastos_negocio' => floatval($gastosStats['total_gastos']),
                    'ganancia_neta_real' => floatval($gananciaNetaReal),
                    'unidades_disponibles' => intval($invStats['unidades_disponibles']),
                    'valor_inventario_costo' => floatval($invStats['valor_inventario_costo']),
                    'valor_potencial_venta' => floatval($invStats['valor_inventario_venta']),
                    'ganancia_potencial_inventario' => floatval($invStats['ganancia_potencial_inventario']),
                    'pendiente_cobro' => floatval($ventasStats['pendiente_cobro']),
                    'count_pendientes' => intval($ventasStats['count_pendientes']),
                    'count_pagados' => intval($ventasStats['count_pagados']),
                    'count_anulados' => $countAnulados,
                    'total_transacciones' => intval($ventasStats['total_transacciones']),
                    'prendas_vendidas' => intval($ventasStats['prendas_vendidas']),
                    'alerta_bajo_stock' => intval($invStats['alerta_bajo_stock'])
                ],
                'top_prendas' => $topPrendas,
                'metodos' => $metodos
            ]);
            break;

        case 'get_sales':
            requireAdmin(true);
            $search = trim($_GET['search'] ?? '');
            $estado = trim($_GET['estado'] ?? '');
            
            $sql = "SELECT * FROM ventas WHERE 1=1";
            $params = [];

            if ($search !== '') {
                $sql .= " AND (cliente LIKE ? OR prenda LIKE ? OR talla LIKE ? OR metodo_pago LIKE ?)";
                $like = "%$search%";
                $params = array_merge($params, [$like, $like, $like, $like]);
            }

            if ($estado === 'todos' || $estado === '') {
                $sql .= " AND estado != 'Anulado'";
            } elseif ($estado === 'historial_completo') {
                // Sin filtro
            } else {
                $sql .= " AND estado = ?";
                $params[] = $estado;
            }

            $sql .= " ORDER BY fecha DESC, id DESC";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $sales = $stmt->fetchAll();

            $cntAll = $pdo->query("SELECT COUNT(*) FROM ventas WHERE estado != 'Anulado'")->fetchColumn();
            $cntPend = $pdo->query("SELECT COUNT(*) FROM ventas WHERE estado = 'Pendiente'")->fetchColumn();
            $cntPag = $pdo->query("SELECT COUNT(*) FROM ventas WHERE estado = 'Pagado'")->fetchColumn();
            $cntAnul = $pdo->query("SELECT COUNT(*) FROM ventas WHERE estado = 'Anulado'")->fetchColumn();

            echo json_encode([
                'success' => true, 
                'data' => $sales,
                'counts' => [
                    'todos' => intval($cntAll),
                    'pendientes' => intval($cntPend),
                    'pagados' => intval($cntPag),
                    'anulados' => intval($cntAnul)
                ]
            ]);
            break;

        case 'create_sale':
            requireAdmin(true);
            $data = getRequestData();
            
            $fecha = !empty($data['fecha']) ? trim($data['fecha']) : date('Y-m-d');
            $cliente = trim($data['cliente'] ?? '');
            $talla = strtoupper(trim($data['talla'] ?? 'M'));
            $prenda = trim($data['prenda'] ?? '');
            $cantidad = max(1, intval($data['cantidad'] ?? 1));
            $precio_costo = floatval($data['precio_costo'] ?? 0);
            $precio_venta = floatval($data['precio_venta'] ?? 0);
            $estado = trim($data['estado'] ?? 'Pagado');
            $metodo_pago = trim($data['metodo_pago'] ?? 'Efectivo');
            $notas = trim($data['notas'] ?? '');
            $descontarStock = !empty($data['descontar_stock']);
            $inventarioId = intval($data['inventario_id'] ?? 0);

            if (empty($cliente) || empty($prenda)) {
                echo json_encode(['success' => false, 'error' => 'El cliente y la prenda son obligatorios.']);
                exit;
            }

            $ganancia = ($precio_venta - $precio_costo) * $cantidad;

            $stmt = $pdo->prepare("INSERT INTO ventas 
                (fecha, n_venta, cliente, talla, prenda, cantidad, precio_costo, precio_venta, ganancia, estado, metodo_pago, notas, inventario_id) 
                VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            
            $stmt->execute([
                $fecha, $cliente, $talla, $prenda, $cantidad, 
                $precio_costo, $precio_venta, $ganancia, $estado, $metodo_pago, $notas, 
                ($inventarioId > 0 ? $inventarioId : null)
            ]);

            $newId = $pdo->lastInsertId();

            if ($descontarStock) {
                if ($inventarioId > 0) {
                    $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE id = ?")->execute([$cantidad, $inventarioId]);
                } else {
                    $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?)) AND stock > 0 LIMIT 1")
                        ->execute([$cantidad, $prenda, $talla]);
                }
            }

            echo json_encode(['success' => true, 'id' => $newId, 'message' => 'Venta registrada con éxito']);
            break;

        case 'update_sale':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id <= 0) {
                echo json_encode(['success' => false, 'error' => 'ID inválido.']);
                exit;
            }

            $stmtOld = $pdo->prepare("SELECT * FROM ventas WHERE id = ?");
            $stmtOld->execute([$id]);
            $ventaOld = $stmtOld->fetch();
            if (!$ventaOld) {
                echo json_encode(['success' => false, 'error' => 'Venta no encontrada.']);
                exit;
            }

            $fecha = !empty($data['fecha']) ? trim($data['fecha']) : date('Y-m-d');
            $cliente = trim($data['cliente'] ?? '');
            $talla = strtoupper(trim($data['talla'] ?? 'M'));
            $prenda = trim($data['prenda'] ?? '');
            $cantidad = max(1, intval($data['cantidad'] ?? 1));
            $precio_costo = floatval($data['precio_costo'] ?? 0);
            $precio_venta = floatval($data['precio_venta'] ?? 0);
            $estado = trim($data['estado'] ?? 'Pagado');
            $metodo_pago = trim($data['metodo_pago'] ?? 'Efectivo');
            $notas = trim($data['notas'] ?? '');

            if ($estado === 'Anulado' && $ventaOld['estado'] !== 'Anulado') {
                $cantDevolver = intval($ventaOld['cantidad']);
                if (!empty($ventaOld['inventario_id'])) {
                    $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE id = ?")->execute([$cantDevolver, $ventaOld['inventario_id']]);
                } else {
                    $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?))")
                        ->execute([$cantDevolver, $ventaOld['prenda'], $ventaOld['talla']]);
                }
            } elseif ($ventaOld['estado'] === 'Anulado' && $estado !== 'Anulado') {
                if (!empty($ventaOld['inventario_id'])) {
                    $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE id = ?")->execute([$cantidad, $ventaOld['inventario_id']]);
                } else {
                    $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?)) LIMIT 1")
                        ->execute([$cantidad, $prenda, $talla]);
                }
            }

            $ganancia = ($precio_venta - $precio_costo) * $cantidad;

            $stmt = $pdo->prepare("UPDATE ventas SET 
                fecha = ?, cliente = ?, talla = ?, prenda = ?, cantidad = ?, 
                precio_costo = ?, precio_venta = ?, ganancia = ?, estado = ?, metodo_pago = ?, notas = ? 
                WHERE id = ?");

            $stmt->execute([
                $fecha, $cliente, $talla, $prenda, $cantidad,
                $precio_costo, $precio_venta, $ganancia, $estado, $metodo_pago, $notas, $id
            ]);

            echo json_encode(['success' => true, 'message' => 'Venta actualizada']);
            break;

        case 'anular_sale':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id <= 0) {
                echo json_encode(['success' => false, 'error' => 'ID inválido']);
                exit;
            }

            $stmt = $pdo->prepare("SELECT * FROM ventas WHERE id = ?");
            $stmt->execute([$id]);
            $venta = $stmt->fetch();

            if (!$venta) {
                echo json_encode(['success' => false, 'error' => 'Venta no encontrada']);
                exit;
            }

            if ($venta['estado'] === 'Anulado') {
                echo json_encode(['success' => false, 'error' => 'Esta venta ya se encuentra anulada.']);
                exit;
            }

            $cantidad = max(1, intval($venta['cantidad']));
            $inventarioId = intval($venta['inventario_id'] ?? 0);
            $restaurado = false;

            if ($inventarioId > 0) {
                $stmtCheck = $pdo->prepare("SELECT id FROM inventario WHERE id = ?");
                $stmtCheck->execute([$inventarioId]);
                if ($stmtCheck->fetch()) {
                    $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE id = ?")->execute([$cantidad, $inventarioId]);
                    $restaurado = true;
                }
            }

            if (!$restaurado) {
                $stmtMatch = $pdo->prepare("SELECT id FROM inventario WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?)) LIMIT 1");
                $stmtMatch->execute([$venta['prenda'], $venta['talla']]);
                $match = $stmtMatch->fetch();

                if ($match) {
                    $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE id = ?")->execute([$cantidad, $match['id']]);
                    $restaurado = true;
                } else {
                    $stmtIns = $pdo->prepare("INSERT INTO inventario (prenda, talla, stock, costo, precio_venta, categoria, notas) VALUES (?, ?, ?, ?, ?, 'Devolución', 'Generado tras anular venta')");
                    $stmtIns->execute([$venta['prenda'], $venta['talla'], $cantidad, $venta['precio_costo'], $venta['precio_venta']]);
                    $restaurado = true;
                }
            }

            $pdo->prepare("UPDATE ventas SET estado = 'Anulado' WHERE id = ?")->execute([$id]);

            echo json_encode([
                'success' => true,
                'message' => "Venta anulada con éxito. Se devolvieron {$cantidad} unidad(es) de \"{$venta['prenda']}\" (Talla {$venta['talla']}) al inventario.",
                'cantidad' => $cantidad
            ]);
            break;

        case 'reactivar_sale':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id <= 0) {
                echo json_encode(['success' => false, 'error' => 'ID inválido']);
                exit;
            }

            $stmt = $pdo->prepare("SELECT * FROM ventas WHERE id = ?");
            $stmt->execute([$id]);
            $venta = $stmt->fetch();

            if (!$venta || $venta['estado'] !== 'Anulado') {
                echo json_encode(['success' => false, 'error' => 'Venta no válida o no está anulada']);
                exit;
            }

            $cantidad = max(1, intval($venta['cantidad']));
            $inventarioId = intval($venta['inventario_id'] ?? 0);

            if ($inventarioId > 0) {
                $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE id = ?")->execute([$cantidad, $inventarioId]);
            } else {
                $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock - ?) WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?)) LIMIT 1")
                    ->execute([$cantidad, $venta['prenda'], $venta['talla']]);
            }

            $pdo->prepare("UPDATE ventas SET estado = 'Pagado' WHERE id = ?")->execute([$id]);

            echo json_encode([
                'success' => true,
                'message' => "Venta reactivada con éxito. Se descontaron {$cantidad} unidad(es) del stock."
            ]);
            break;

        case 'delete_sale':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id > 0) {
                $stmt = $pdo->prepare("SELECT * FROM ventas WHERE id = ?");
                $stmt->execute([$id]);
                $venta = $stmt->fetch();

                if ($venta) {
                    if ($venta['estado'] !== 'Anulado') {
                        $cantidad = max(1, intval($venta['cantidad']));
                        if (!empty($venta['inventario_id'])) {
                            $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE id = ?")->execute([$cantidad, $venta['inventario_id']]);
                        } else {
                            $pdo->prepare("UPDATE inventario SET stock = stock + ? WHERE LOWER(TRIM(prenda)) = LOWER(TRIM(?)) AND UPPER(TRIM(talla)) = UPPER(TRIM(?))")
                                ->execute([$cantidad, $venta['prenda'], $venta['talla']]);
                        }
                    }

                    $pdo->prepare("DELETE FROM ventas WHERE id = ?")->execute([$id]);
                    echo json_encode(['success' => true, 'message' => 'Registro de venta eliminado definitivamente']);
                    exit;
                }
            }
            echo json_encode(['success' => false, 'error' => 'ID inválido o venta no encontrada']);
            break;

        case 'toggle_status':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id > 0) {
                $stmt = $pdo->prepare("SELECT estado, metodo_pago FROM ventas WHERE id = ?");
                $stmt->execute([$id]);
                $row = $stmt->fetch();
                if ($row) {
                    if ($row['estado'] === 'Anulado') {
                        echo json_encode(['success' => false, 'error' => 'Una venta anulada no se puede alternar. Usa Reactivar.']);
                        exit;
                    }
                    $nuevoEstado = ($row['estado'] === 'Pagado') ? 'Pendiente' : 'Pagado';
                    $nuevoMetodo = $row['metodo_pago'];
                    if ($nuevoEstado === 'Pagado' && ($nuevoMetodo === 'Pendiente' || empty($nuevoMetodo))) {
                        $nuevoMetodo = 'Efectivo';
                    }
                    $stmtUpdate = $pdo->prepare("UPDATE ventas SET estado = ?, metodo_pago = ? WHERE id = ?");
                    $stmtUpdate->execute([$nuevoEstado, $nuevoMetodo, $id]);
                    echo json_encode(['success' => true, 'nuevo_estado' => $nuevoEstado, 'nuevo_metodo' => $nuevoMetodo]);
                    exit;
                }
            }
            echo json_encode(['success' => false, 'error' => 'Venta no encontrada']);
            break;

        // ==========================================
        // C. MÓDULO INVENTARIO (ADMINISTRACIÓN)
        // ==========================================
        case 'get_inventory':
            requireAdmin(true);
            $search = trim($_GET['search'] ?? '');
            $categoria = trim($_GET['categoria'] ?? '');
            $stockFilter = trim($_GET['stock'] ?? '');

            $sql = "SELECT * FROM inventario WHERE 1=1";
            $params = [];

            if ($search !== '') {
                $sql .= " AND (prenda LIKE ? OR color LIKE ? OR sku LIKE ? OR talla LIKE ? OR proveedor LIKE ?)";
                $like = "%$search%";
                $params = array_merge($params, [$like, $like, $like, $like, $like]);
            }

            if ($categoria !== '' && $categoria !== 'todos') {
                $sql .= " AND categoria = ?";
                $params[] = $categoria;
            }

            if ($stockFilter === 'disponible') {
                $sql .= " AND stock > 0";
            } elseif ($stockFilter === 'agotado') {
                $sql .= " AND stock <= 0";
            }

            $sql .= " ORDER BY stock DESC, prenda ASC";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $items = $stmt->fetchAll();

            $cats = $pdo->query("SELECT DISTINCT categoria FROM inventario WHERE categoria != '' ORDER BY categoria ASC")->fetchAll(PDO::FETCH_COLUMN);

            echo json_encode(['success' => true, 'data' => $items, 'categorias' => $cats]);
            break;

        case 'save_inventory_item':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            $sku = trim($data['sku'] ?? '');
            $prenda = trim($data['prenda'] ?? '');
            $categoria = trim($data['categoria'] ?? 'Polo');
            $talla = strtoupper(trim($data['talla'] ?? 'M'));
            $color = trim($data['color'] ?? '');
            $costo = floatval($data['costo'] ?? 0);
            $stock = max(0, intval($data['stock'] ?? 1));
            $precio_venta = floatval($data['precio_venta'] ?? 0);
            $ganancia_unidad = $precio_venta - $costo;
            $proveedor = trim($data['proveedor'] ?? '');
            $notas = trim($data['notas'] ?? '');
            $imagen = trim($data['imagen'] ?? '');

            // Procesar subida de archivo de imagen
            if (!empty($_FILES['imagen_archivo']['tmp_name'])) {
                $file = $_FILES['imagen_archivo'];
                $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
                $allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
                if (in_array($ext, $allowed) && $file['error'] === UPLOAD_ERR_OK) {
                    $targetDir = __DIR__ . '/assets/img/products/';
                    if (!is_dir($targetDir)) {
                        @mkdir($targetDir, 0777, true);
                    }
                    $fileName = 'prod_' . time() . '_' . rand(100, 999) . '.' . $ext;
                    if (move_uploaded_file($file['tmp_name'], $targetDir . $fileName)) {
                        $imagen = 'assets/img/products/' . $fileName;
                    }
                }
            }

            // Si es edición y no se envió nueva imagen, conservar la existente
            if (empty($imagen) && $id > 0) {
                $stmtOldImg = $pdo->prepare("SELECT imagen FROM inventario WHERE id = ?");
                $stmtOldImg->execute([$id]);
                $imagen = $stmtOldImg->fetchColumn() ?: '';
            }

            if (empty($prenda)) {
                echo json_encode(['success' => false, 'error' => 'El nombre de la prenda es obligatorio.']);
                exit;
            }

            if ($id > 0) {
                $stmt = $pdo->prepare("UPDATE inventario SET 
                    sku = ?, prenda = ?, categoria = ?, talla = ?, color = ?, costo = ?, stock = ?, precio_venta = ?, ganancia_unidad = ?, proveedor = ?, notas = ?, imagen = ? 
                    WHERE id = ?");
                $stmt->execute([$sku, $prenda, $categoria, $talla, $color, $costo, $stock, $precio_venta, $ganancia_unidad, $proveedor, $notas, $imagen, $id]);
                echo json_encode(['success' => true, 'message' => 'Prenda actualizada en inventario', 'imagen' => $imagen]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO inventario 
                    (sku, prenda, categoria, talla, color, costo, stock, precio_venta, ganancia_unidad, proveedor, notas, imagen) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([$sku, $prenda, $categoria, $talla, $color, $costo, $stock, $precio_venta, $ganancia_unidad, $proveedor, $notas, $imagen]);
                echo json_encode(['success' => true, 'id' => $pdo->lastInsertId(), 'message' => 'Prenda añadida al inventario', 'imagen' => $imagen]);
            }
            break;

        case 'adjust_stock':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            $delta = intval($data['delta'] ?? 0);

            if ($id > 0 && $delta !== 0) {
                $pdo->prepare("UPDATE inventario SET stock = MAX(0, stock + ?) WHERE id = ?")->execute([$delta, $id]);
                $newStock = $pdo->query("SELECT stock FROM inventario WHERE id = $id")->fetchColumn();
                echo json_encode(['success' => true, 'new_stock' => intval($newStock)]);
            } else {
                echo json_encode(['success' => false, 'error' => 'Parámetros inválidos']);
            }
            break;

        case 'delete_inventory_item':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id > 0) {
                $pdo->prepare("DELETE FROM inventario WHERE id = ?")->execute([$id]);
                echo json_encode(['success' => true, 'message' => 'Artículo eliminado']);
            } else {
                echo json_encode(['success' => false, 'error' => 'ID inválido']);
            }
            break;

        // ==========================================
        // D. MÓDULO GASTOS (SOLO ADMIN)
        // ==========================================
        case 'get_gastos':
            requireAdmin(true);
            $search = trim($_GET['search'] ?? '');
            $sql = "SELECT * FROM gastos WHERE 1=1";
            $params = [];
            if ($search !== '') {
                $sql .= " AND (descripcion LIKE ? OR categoria LIKE ? OR proveedor LIKE ?)";
                $like = "%$search%";
                $params = [$like, $like, $like];
            }
            $sql .= " ORDER BY fecha DESC, id DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $gastos = $stmt->fetchAll();

            $totalGastos = $pdo->query("SELECT COALESCE(SUM(monto), 0) FROM gastos")->fetchColumn();

            echo json_encode(['success' => true, 'data' => $gastos, 'total' => floatval($totalGastos)]);
            break;

        case 'save_gasto':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            $fecha = !empty($data['fecha']) ? trim($data['fecha']) : date('Y-m-d');
            $categoria = trim($data['categoria'] ?? 'Operativo');
            $descripcion = trim($data['descripcion'] ?? '');
            $monto = floatval($data['monto'] ?? 0);
            $metodo = trim($data['metodo_pago'] ?? 'Efectivo');
            $proveedor = trim($data['proveedor'] ?? '');
            $notas = trim($data['notas'] ?? '');

            if (empty($descripcion) || $monto <= 0) {
                echo json_encode(['success' => false, 'error' => 'Descripción y monto mayor a 0 son requeridos.']);
                exit;
            }

            if ($id > 0) {
                $stmt = $pdo->prepare("UPDATE gastos SET fecha = ?, categoria = ?, descripcion = ?, monto = ?, metodo_pago = ?, proveedor = ?, notas = ? WHERE id = ?");
                $stmt->execute([$fecha, $categoria, $descripcion, $monto, $metodo, $proveedor, $notas, $id]);
                echo json_encode(['success' => true, 'message' => 'Gasto actualizado']);
            } else {
                $stmt = $pdo->prepare("INSERT INTO gastos (fecha, categoria, descripcion, monto, metodo_pago, proveedor, notas) VALUES (?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([$fecha, $categoria, $descripcion, $monto, $metodo, $proveedor, $notas]);
                echo json_encode(['success' => true, 'id' => $pdo->lastInsertId(), 'message' => 'Gasto registrado']);
            }
            break;

        case 'delete_gasto':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id > 0) {
                $pdo->prepare("DELETE FROM gastos WHERE id = ?")->execute([$id]);
                echo json_encode(['success' => true, 'message' => 'Gasto eliminado']);
            } else {
                echo json_encode(['success' => false, 'error' => 'ID inválido']);
            }
            break;

        // ==========================================
        // E. MÓDULO PROVEEDORES (SOLO ADMIN)
        // ==========================================
        case 'get_proveedores':
            requireAdmin(true);
            $stmt = $pdo->query("SELECT * FROM proveedores ORDER BY nombre ASC");
            $provs = $stmt->fetchAll();
            echo json_encode(['success' => true, 'data' => $provs]);
            break;

        case 'save_proveedor':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            $nombre = trim($data['nombre'] ?? '');
            $contacto = trim($data['contacto'] ?? '');
            $instagram = trim($data['instagram'] ?? '');
            $producto = trim($data['producto'] ?? '');
            $condiciones = trim($data['condiciones'] ?? '');
            $tiempo = trim($data['tiempo_entrega'] ?? '');
            $notas = trim($data['notas'] ?? '');

            if (empty($nombre)) {
                echo json_encode(['success' => false, 'error' => 'El nombre del proveedor es obligatorio.']);
                exit;
            }

            if ($id > 0) {
                $stmt = $pdo->prepare("UPDATE proveedores SET nombre = ?, contacto = ?, instagram = ?, producto = ?, condiciones = ?, tiempo_entrega = ?, notas = ? WHERE id = ?");
                $stmt->execute([$nombre, $contacto, $instagram, $producto, $condiciones, $tiempo, $notas, $id]);
                echo json_encode(['success' => true, 'message' => 'Proveedor actualizado']);
            } else {
                $stmt = $pdo->prepare("INSERT INTO proveedores (nombre, contacto, instagram, producto, condiciones, tiempo_entrega, notas) VALUES (?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([$nombre, $contacto, $instagram, $producto, $condiciones, $tiempo, $notas]);
                echo json_encode(['success' => true, 'id' => $pdo->lastInsertId(), 'message' => 'Proveedor registrado']);
            }
            break;

        case 'delete_proveedor':
            requireAdmin(true);
            $data = getRequestData();
            $id = intval($data['id'] ?? 0);
            if ($id > 0) {
                $pdo->prepare("DELETE FROM proveedores WHERE id = ?")->execute([$id]);
                echo json_encode(['success' => true, 'message' => 'Proveedor eliminado']);
            } else {
                echo json_encode(['success' => false, 'error' => 'ID inválido']);
            }
            break;

        // ==========================================
        // F. CATÁLOGO ADMIN & EXPORTACIÓN (SOLO ADMIN)
        // ==========================================
        case 'get_catalog':
            requireAdmin(true);
            $stmt = $pdo->query("SELECT DISTINCT prenda, costo as precio_costo, precio_venta, talla, stock, id as inventario_id FROM inventario ORDER BY prenda ASC");
            $catalogItems = $stmt->fetchAll();

            $stmt2 = $pdo->query("SELECT DISTINCT cliente FROM ventas ORDER BY cliente ASC");
            $clientesList = $stmt2->fetchAll(PDO::FETCH_COLUMN);

            $stmt3 = $pdo->query("SELECT DISTINCT nombre FROM proveedores ORDER BY nombre ASC");
            $provList = $stmt3->fetchAll(PDO::FETCH_COLUMN);

            echo json_encode([
                'success' => true,
                'prendas' => $catalogItems,
                'clientes' => array_values(array_filter($clientesList)),
                'proveedores' => array_values(array_filter($provList))
            ]);
            break;

        case 'export_csv':
            requireAdmin(true);
            $tab = $_GET['tab'] ?? 'ventas';
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename=reporte_' . $tab . '_' . date('Y-m-d') . '.csv');
            $output = fopen('php://output', 'w');
            fprintf($output, chr(0xEF).chr(0xBB).chr(0xBF)); // BOM UTF-8

            if ($tab === 'inventario') {
                fputcsv($output, ['SKU', 'Prenda', 'Categoría', 'Talla', 'Color', 'Costo Unit.', 'Stock', 'Precio Venta', 'Ganancia Unit.', 'Proveedor', 'Notas']);
                $stmt = $pdo->query("SELECT sku, prenda, categoria, talla, color, costo, stock, precio_venta, ganancia_unidad, proveedor, notas FROM inventario ORDER BY prenda ASC");
                while ($r = $stmt->fetch()) {
                    fputcsv($output, $r);
                }
            } elseif ($tab === 'gastos') {
                fputcsv($output, ['ID', 'Fecha', 'Categoría', 'Descripción', 'Monto', 'Método Pago', 'Proveedor', 'Notas']);
                $stmt = $pdo->query("SELECT id, fecha, categoria, descripcion, monto, metodo_pago, proveedor, notas FROM gastos ORDER BY fecha DESC");
                while ($r = $stmt->fetch()) {
                    fputcsv($output, $r);
                }
            } else {
                fputcsv($output, ['ID', 'Fecha', 'Cliente', 'Talla', 'Prenda', 'Cantidad', 'Costo Unit.', 'Precio Venta', 'Ganancia Total', 'Estado', 'Método Pago', 'Notas']);
                $stmt = $pdo->query("SELECT id, fecha, cliente, talla, prenda, cantidad, precio_costo, precio_venta, ganancia, estado, metodo_pago, notas FROM ventas ORDER BY fecha DESC, id DESC");
                while ($r = $stmt->fetch()) {
                    fputcsv($output, $r);
                }
            }
            fclose($output);
            exit;

        default:
            echo json_encode(['success' => false, 'error' => 'Acción no válida']);
            break;
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
