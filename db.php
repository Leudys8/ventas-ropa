<?php
// db.php - Conexión de base de datos SQLite y Esquema Multi-Pestaña para T&B Clothing

function getDB() {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $dbDir = __DIR__ . '/data';
    if (!is_dir($dbDir)) {
        mkdir($dbDir, 0777, true);
    }

    $dbPath = $dbDir . '/ventas.sqlite';
    $pdo = new PDO('sqlite:' . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // Habilitar WAL mode
    $pdo->exec("PRAGMA journal_mode = WAL;");

    // 1. Tabla Ventas
    $pdo->exec("CREATE TABLE IF NOT EXISTS ventas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fecha TEXT NOT NULL,
        n_venta INTEGER DEFAULT 1,
        cliente TEXT NOT NULL,
        talla TEXT NOT NULL,
        prenda TEXT NOT NULL,
        cantidad INTEGER NOT NULL DEFAULT 1,
        precio_costo REAL NOT NULL DEFAULT 0,
        precio_venta REAL NOT NULL DEFAULT 0,
        ganancia REAL NOT NULL DEFAULT 0,
        estado TEXT NOT NULL DEFAULT 'Pagado',
        metodo_pago TEXT NOT NULL DEFAULT 'Efectivo',
        notas TEXT DEFAULT '',
        inventario_id INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );");

    // 2. Tabla Inventario
    $pdo->exec("CREATE TABLE IF NOT EXISTS inventario (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT DEFAULT '',
        prenda TEXT NOT NULL,
        categoria TEXT DEFAULT 'Polo',
        talla TEXT NOT NULL,
        color TEXT DEFAULT '',
        costo REAL NOT NULL DEFAULT 0,
        stock INTEGER NOT NULL DEFAULT 1,
        precio_venta REAL NOT NULL DEFAULT 0,
        ganancia_unidad REAL NOT NULL DEFAULT 0,
        proveedor TEXT DEFAULT '',
        notas TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );");

    // 3. Tabla Gastos
    $pdo->exec("CREATE TABLE IF NOT EXISTS gastos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fecha TEXT NOT NULL,
        categoria TEXT NOT NULL DEFAULT 'General',
        descripcion TEXT NOT NULL,
        monto REAL NOT NULL DEFAULT 0,
        metodo_pago TEXT NOT NULL DEFAULT 'Efectivo',
        proveedor TEXT DEFAULT '',
        notas TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );");

    // 4. Tabla Proveedores
    $pdo->exec("CREATE TABLE IF NOT EXISTS proveedores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        contacto TEXT DEFAULT '',
        instagram TEXT DEFAULT '',
        producto TEXT DEFAULT '',
        condiciones TEXT DEFAULT '',
        tiempo_entrega TEXT DEFAULT '',
        notas TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );");

    // 5. Tabla Usuarios (Autenticación y Roles: Admin vs Cliente)
    $pdo->exec("CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        telefono TEXT DEFAULT '',
        direccion TEXT DEFAULT '',
        ciudad TEXT DEFAULT '',
        rol TEXT NOT NULL DEFAULT 'cliente',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );");

    // Migración automática de columnas en ventas
    $colsVentas = $pdo->query("PRAGMA table_info(ventas)")->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('inventario_id', $colsVentas)) {
        $pdo->exec("ALTER TABLE ventas ADD COLUMN inventario_id INTEGER DEFAULT NULL;");
    }
    if (!in_array('usuario_id', $colsVentas)) {
        $pdo->exec("ALTER TABLE ventas ADD COLUMN usuario_id INTEGER DEFAULT NULL;");
    }
    if (!in_array('tipo_origen', $colsVentas)) {
        $pdo->exec("ALTER TABLE ventas ADD COLUMN tipo_origen TEXT DEFAULT 'tienda_fisica';");
    }
    if (!in_array('direccion_envio', $colsVentas)) {
        $pdo->exec("ALTER TABLE ventas ADD COLUMN direccion_envio TEXT DEFAULT '';");
    }
    if (!in_array('telefono_cliente', $colsVentas)) {
        $pdo->exec("ALTER TABLE ventas ADD COLUMN telefono_cliente TEXT DEFAULT '';");
    }

    // Migración automática de columnas en inventario
    $colsInv = $pdo->query("PRAGMA table_info(inventario)")->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('imagen', $colsInv)) {
        $pdo->exec("ALTER TABLE inventario ADD COLUMN imagen TEXT DEFAULT '';");
    }

    // Sellar usuario administrador por defecto si no existe ninguno
    seedDefaultAdmin($pdo);

    // Si ventas está vacía, sembramos
    $countVentas = $pdo->query("SELECT COUNT(*) FROM ventas")->fetchColumn();
    if ($countVentas == 0) {
        seedInitialVentas($pdo);
    }

    // Si inventario está vacío, sembramos desde excel_seed.json
    $countInv = $pdo->query("SELECT COUNT(*) FROM inventario")->fetchColumn();
    if ($countInv == 0) {
        seedInventoryAndSuppliers($pdo);
    }

    return $pdo;
}

function seedInitialVentas($pdo) {
    $ventasIniciales = [
        ['2026-10-14', 1, 'DAD', 'M', 'VAREALLDAY', 1, 1350.00, 2100.00, 750.00, 'Pagado', 'Efectivo'],
        ['2026-10-14', 1, 'ALBERT', 'M', 'MIXES EMOTION', 1, 1350.00, 2300.00, 950.00, 'Pagado', 'Efectivo'],
        ['2026-10-15', 1, 'ROBERT', 'L', 'MAJESTIK SINNER', 1, 1350.00, 2500.00, 1150.00, 'Pagado', 'Efectivo'],
        ['2026-10-16', 1, 'SOLIN', 'S', 'FAITH OVER FEAR', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'SOLIN', 'S', 'MAJESTIK WORLD BOXING', 1, 1200.00, 3000.00, 1800.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'SOLIN', 'S', 'MAJESTIK CREMA CON AMARILLO', 1, 1200.00, 3000.00, 1800.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'SOLIN', 'S', 'MAJESTIK DEPARTMENT', 1, 1200.00, 3000.00, 1800.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'SOLIN', 'S', 'BKYS', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'WARISTIKY', 'S', 'MAJESTIK WORLD', 1, 1200.00, 3300.00, 2100.00, 'Pagado', 'ZELL'],
        ['2026-10-16', 1, 'Brandon', 'M', 'DIVINITY NEGRO', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'ZELL'],
        ['2026-10-17', 1, 'LUILIBER', 'XL', 'MAJESTIK FEARLESS', 1, 1350.00, 2500.00, 1150.00, 'Pagado', 'Efectivo'],
        ['2026-10-18', 1, 'Mozo', 'M', 'BKYS SUERA ROJA', 1, 1200.00, 3300.00, 2100.00, 'Pendiente', 'Pendiente'],
        ['2026-10-18', 1, 'Mozo', 'M', 'BKYS ANGEL VENDADO', 1, 1200.00, 2700.00, 1500.00, 'Pendiente', 'Pendiente'],
        ['2026-10-18', 1, 'Mozo', 'M', 'BKYS BLANCO CARTAS', 1, 1200.00, 2700.00, 1500.00, 'Pendiente', 'Pendiente'],
        ['2026-10-18', 1, 'Mozo', 'M', 'BKYS PARTY CLUB', 1, 1200.00, 2700.00, 1500.00, 'Pendiente', 'Pendiente'],
        ['2026-10-18', 1, 'Mozo', 'M', 'MAJESTIK MOTO CREMA', 1, 1200.00, 2700.00, 1500.00, 'Pendiente', 'Pendiente'],
        ['2026-10-18', 1, 'ALAN', 'L', 'MAJESTIK WOR BOXING N AMARILLA', 1, 1200.00, 3300.00, 2100.00, 'Pagado', 'Efectivo'],
        ['2026-10-18', 1, 'ALAN', 'L', 'MAJESTIK HORROR', 1, 1200.00, 3300.00, 2100.00, 'Pagado', 'Efectivo'],
        ['2026-10-18', 1, 'ALAN', 'M', 'EVIL RACER', 1, 1200.00, 3000.00, 1800.00, 'Pagado', 'Efectivo'],
        ['2026-10-19', 1, 'JEVITO', 'M', 'FAITH OVER FEAR', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'Efectivo'],
        ['2026-10-19', 1, 'JEVITO', 'S', 'SWITCH NEGRO', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'Efectivo'],
        ['2026-10-19', 1, 'AMIGO DE SOLIN', 'L', 'MAJESTIK WORLD BOXING', 1, 1200.00, 3300.00, 2100.00, 'Pagado', 'ZELL'],
        ['2026-10-19', 1, 'AMIGO DE SOLIN', 'L', 'FAITH OVER FEAR', 1, 1200.00, 2700.00, 1500.00, 'Pagado', 'ZELL'],
        ['2026-10-19', 1, 'VALERIO', '2XL', 'MAJESTIK WORL VERDE', 1, 1200.00, 2700.00, 1500.00, 'Pendiente', 'Pendiente']
    ];

    $stmt = $pdo->prepare("INSERT INTO ventas 
        (fecha, n_venta, cliente, talla, prenda, cantidad, precio_costo, precio_venta, ganancia, estado, metodo_pago) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");

    foreach ($ventasIniciales as $v) {
        $stmt->execute($v);
    }
}

function seedInventoryAndSuppliers($pdo) {
    $seedFile = __DIR__ . '/data/excel_seed.json';
    if (!file_exists($seedFile)) return;

    $content = file_get_contents($seedFile);
    $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
    $json = json_decode($content, true);
    if (!$json) return;

    // Sellar inventario
    if (!empty($json['inventory'])) {
        $stmt = $pdo->prepare("INSERT INTO inventario 
            (sku, prenda, categoria, talla, color, costo, stock, precio_venta, ganancia_unidad, proveedor, notas) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        
        foreach ($json['inventory'] as $item) {
            $costo = floatval($item['costo'] ?? 0);
            $venta = floatval($item['precio_venta'] ?? 0);
            $ganancia = $venta - $costo;
            $talla = is_array($item['talla'] ?? '') ? '' : strval($item['talla'] ?? 'M');
            $color = is_array($item['color'] ?? '') ? '' : strval($item['color'] ?? '');
            $prov = is_array($item['proveedor'] ?? '') ? '' : strval($item['proveedor'] ?? '');
            $notas = is_array($item['notas'] ?? '') ? '' : strval($item['notas'] ?? '');
            $sku = is_array($item['sku'] ?? '') ? '' : strval($item['sku'] ?? '');
            $cat = is_array($item['categoria'] ?? '') ? 'Polo' : strval($item['categoria'] ?? 'Polo');

            $stmt->execute([
                $sku,
                strval($item['prenda'] ?? ''),
                $cat,
                $talla,
                $color,
                $costo,
                intval($item['stock'] ?? 1),
                $venta,
                $ganancia,
                $prov,
                $notas
            ]);
        }
    }

    // Sellar proveedores
    if (!empty($json['proveedores'])) {
        $stmtP = $pdo->prepare("INSERT INTO proveedores 
            (nombre, contacto, instagram, producto, condiciones, tiempo_entrega, notas) 
            VALUES (?, ?, ?, ?, ?, ?, ?)");

        foreach ($json['proveedores'] as $p) {
            $stmtP->execute([
                strval($p['nombre'] ?? ''),
                strval($p['contacto'] ?? ''),
                strval($p['instagram'] ?? ''),
                strval($p['producto'] ?? ''),
                strval($p['condiciones'] ?? ''),
                strval($p['tiempo_entrega'] ?? ''),
                strval($p['notas'] ?? '')
            ]);
        }
    }
}

function seedDefaultAdmin($pdo) {
    $count = $pdo->query("SELECT COUNT(*) FROM usuarios WHERE rol = 'admin'")->fetchColumn();
    if ($count == 0) {
        $stmt = $pdo->prepare("INSERT INTO usuarios (nombre, email, password, telefono, rol) VALUES (?, ?, ?, ?, ?)");
        $defaultPassHash = password_hash('admin123', PASSWORD_DEFAULT);
        $stmt->execute([
            'Administrador T&B',
            'admin@tbclothing.com',
            $defaultPassHash,
            '8090000000',
            'admin'
        ]);
    }
}
