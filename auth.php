<?php
// auth.php - Sistema de Autenticación y Control de Acceso (RBAC) para T&B Clothing

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', 1);
    ini_set('session.use_only_cookies', 1);

    // Asegurar directorio local de sesiones
    $sessDir = __DIR__ . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'sessions';
    if (!is_dir($sessDir)) {
        @mkdir($sessDir, 0777, true);
    }
    @session_save_path($sessDir);

    session_start();
}

require_once __DIR__ . '/db.php';

function getCurrentUser() {
    return $_SESSION['user'] ?? null;
}

function isLoggedIn() {
    return !empty($_SESSION['user']);
}

function isAdmin() {
    return !empty($_SESSION['user']) && (($_SESSION['user']['rol'] ?? '') === 'admin');
}

function requireLogin($isApi = false) {
    if (!isLoggedIn()) {
        if ($isApi) {
            http_response_code(401);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['success' => false, 'error' => 'No autorizado. Debe iniciar sesión.']);
            exit;
        }
        $redirect = urlencode($_SERVER['REQUEST_URI'] ?? 'index.php');
        header("Location: login.php?redirect={$redirect}");
        exit;
    }
    return getCurrentUser();
}

function requireAdmin($isApi = false) {
    if (!isAdmin()) {
        if ($isApi) {
            http_response_code(403);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['success' => false, 'error' => 'Acceso denegado: Se requieren permisos de administrador.']);
            exit;
        }
        $redirect = urlencode($_SERVER['REQUEST_URI'] ?? 'admin.php');
        header("Location: login.php?error=admin_required&redirect={$redirect}");
        exit;
    }
    return getCurrentUser();
}

function loginUser($email, $password) {
    $pdo = getDB();
    $stmt = $pdo->prepare("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?) LIMIT 1");
    $stmt->execute([trim($email)]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password'])) {
        unset($user['password']);
        $_SESSION['user'] = $user;
        return ['success' => true, 'user' => $user];
    }

    return ['success' => false, 'error' => 'Correo electrónico o contraseña incorrectos.'];
}

function registerUser($nombre, $email, $password, $telefono = '', $direccion = '', $ciudad = '') {
    $pdo = getDB();
    $nombre = trim($nombre);
    $email = strtolower(trim($email));
    $telefono = trim($telefono);
    $direccion = trim($direccion);
    $ciudad = trim($ciudad);

    if (empty($nombre) || empty($email) || empty($password)) {
        return ['success' => false, 'error' => 'Nombre, correo y contraseña son obligatorios.'];
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return ['success' => false, 'error' => 'El formato del correo electrónico no es válido.'];
    }

    if (strlen($password) < 6) {
        return ['success' => false, 'error' => 'La contraseña debe tener al menos 6 caracteres.'];
    }

    // Comprobar existencia
    $stmt = $pdo->prepare("SELECT id FROM usuarios WHERE LOWER(email) = ? LIMIT 1");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        return ['success' => false, 'error' => 'Ya existe una cuenta con este correo electrónico. Inicia sesión.'];
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmtIns = $pdo->prepare("INSERT INTO usuarios (nombre, email, password, telefono, direccion, ciudad, rol) VALUES (?, ?, ?, ?, ?, ?, 'cliente')");
    $stmtIns->execute([$nombre, $email, $hash, $telefono, $direccion, $ciudad]);
    
    $newId = $pdo->lastInsertId();
    $newUser = [
        'id' => intval($newId),
        'nombre' => $nombre,
        'email' => $email,
        'telefono' => $telefono,
        'direccion' => $direccion,
        'ciudad' => $ciudad,
        'rol' => 'cliente'
    ];
    $_SESSION['user'] = $newUser;
    return ['success' => true, 'user' => $newUser];
}

function logoutUser() {
    if (session_status() === PHP_SESSION_ACTIVE) {
        $_SESSION = [];
        if (ini_get("session.use_cookies")) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params["path"], $params["domain"],
                $params["secure"], $params["httponly"]
            );
        }
        session_destroy();
    }
}
