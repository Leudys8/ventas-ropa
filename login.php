<?php
// login.php - Portal de Acceso (Administración & Clientes) T&B Clothing
require_once __DIR__ . '/auth.php';

$error = '';
$success = '';
$redirect = $_GET['redirect'] ?? '';
$activeTab = $_GET['tab'] ?? 'login';

// Si ya está autenticado
if (isLoggedIn()) {
    if (isAdmin()) {
        header('Location: ' . (!empty($redirect) ? $redirect : 'admin.php'));
    } else {
        header('Location: ' . (!empty($redirect) ? $redirect : 'index.php'));
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? 'login';

    if ($action === 'login') {
        $email = $_POST['email'] ?? '';
        $password = $_POST['password'] ?? '';
        $res = loginUser($email, $password);

        if ($res['success']) {
            if ($res['user']['rol'] === 'admin') {
                header('Location: ' . (!empty($redirect) ? $redirect : 'admin.php'));
            } else {
                header('Location: ' . (!empty($redirect) ? $redirect : 'index.php'));
            }
            exit;
        } else {
            $error = $res['error'];
            $activeTab = 'login';
        }
    } elseif ($action === 'register') {
        $nombre = $_POST['nombre'] ?? '';
        $email = $_POST['email'] ?? '';
        $password = $_POST['password'] ?? '';
        $telefono = $_POST['telefono'] ?? '';
        $direccion = $_POST['direccion'] ?? '';
        $ciudad = $_POST['ciudad'] ?? '';

        $res = registerUser($nombre, $email, $password, $telefono, $direccion, $ciudad);
        if ($res['success']) {
            header('Location: ' . (!empty($redirect) ? $redirect : 'index.php'));
            exit;
        } else {
            $error = $res['error'];
            $activeTab = 'register';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Acceso al Sistema — T&B CLOTHING</title>
  <link rel="icon" type="image/png" href="assets/img/logo_white.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/style.css?v=5">
  <style>
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      background: radial-gradient(circle at 50% 20%, #15151c 0%, #070709 80%);
    }
    .auth-container {
      width: 100%;
      max-width: 460px;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-lg);
      padding: 36px 30px;
      box-shadow: var(--shadow-xl);
      backdrop-filter: blur(12px);
    }
    .auth-header {
      text-align: center;
      margin-bottom: 28px;
    }
    .auth-logo {
      width: 72px;
      height: 72px;
      margin: 0 auto 14px;
      display: block;
      filter: drop-shadow(0 4px 12px rgba(197, 160, 89, 0.3));
    }
    .auth-title {
      font-family: var(--font-serif);
      font-size: 1.5rem;
      letter-spacing: 0.08em;
      color: var(--text-main);
      margin-bottom: 6px;
    }
    .auth-sub {
      font-size: 0.85rem;
      color: var(--text-muted);
    }
    .auth-tabs {
      display: flex;
      background: var(--bg-surface-elevated);
      border-radius: var(--radius-sm);
      padding: 4px;
      margin-bottom: 24px;
      border: 1px solid var(--border-subtle);
    }
    .auth-tab-btn {
      flex: 1;
      padding: 10px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 0.85rem;
      font-weight: 700;
      border-radius: 6px;
      cursor: pointer;
      transition: var(--transition);
      text-align: center;
    }
    .auth-tab-btn.active {
      background: var(--accent-gold);
      color: #000;
      box-shadow: var(--shadow-sm);
    }
    .auth-alert {
      padding: 12px 14px;
      border-radius: var(--radius-sm);
      font-size: 0.85rem;
      margin-bottom: 20px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .auth-alert.error {
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger);
    }
    .auth-alert.info {
      background: var(--accent-gold-bg);
      border: 1px solid var(--accent-gold-border);
      color: var(--accent-gold);
    }
    .admin-hint-card {
      margin-top: 24px;
      padding: 14px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-elevated);
      border: 1px dashed var(--accent-gold-border);
      font-size: 0.78rem;
      color: var(--text-muted);
      line-height: 1.5;
    }
    .admin-hint-card strong {
      color: var(--accent-gold);
    }
  </style>
</head>
<body>

  <div class="auth-container">
    <div class="auth-header">
      <a href="index.php">
        <img src="assets/img/logo_white.png" alt="T&B Logo" class="auth-logo">
      </a>
      <h1 class="auth-title">T&B CLOTHING</h1>
      <p class="auth-sub">Boutique & Streetwear • Acceso al Sistema</p>
    </div>

    <?php if (isset($_GET['error']) && $_GET['error'] === 'admin_required'): ?>
      <div class="auth-alert error">
        <span>🔒</span>
        <span>Acceso restringido: Se requieren credenciales de administrador para ver la telemetría y gestión de ventas.</span>
      </div>
    <?php endif; ?>

    <?php if (!empty($error)): ?>
      <div class="auth-alert error">
        <span>⚠️</span>
        <span><?php echo htmlspecialchars($error); ?></span>
      </div>
    <?php endif; ?>

    <!-- Tabs selector -->
    <div class="auth-tabs">
      <button type="button" class="auth-tab-btn <?php echo $activeTab === 'login' ? 'active' : ''; ?>" onclick="switchAuthTab('login')">
        Iniciar Sesión
      </button>
      <button type="button" class="auth-tab-btn <?php echo $activeTab === 'register' ? 'active' : ''; ?>" onclick="switchAuthTab('register')">
        Crear Cuenta Cliente
      </button>
    </div>

    <!-- Panel Iniciar Sesión -->
    <form id="formLogin" method="POST" action="login.php<?php echo !empty($redirect) ? '?redirect='.urlencode($redirect) : ''; ?>" style="<?php echo $activeTab === 'register' ? 'display:none;' : ''; ?>">
      <input type="hidden" name="action" value="login">

      <div class="form-group" style="margin-bottom:16px;">
        <label class="form-label">Correo Electrónico</label>
        <input type="email" name="email" class="form-input" placeholder="ejemplo@correo.com" required autofocus>
      </div>

      <div class="form-group" style="margin-bottom:20px;">
        <label class="form-label">Contraseña</label>
        <input type="password" name="password" class="form-input" placeholder="••••••••" required>
      </div>

      <button type="submit" class="btn btn-primary btn-block" style="padding:13px; font-weight:800; font-size:0.95rem;">
        ⚡ Entrar al Sistema
      </button>
    </form>

    <!-- Panel Registrarse -->
    <form id="formRegister" method="POST" action="login.php<?php echo !empty($redirect) ? '?redirect='.urlencode($redirect) : ''; ?>" style="<?php echo $activeTab === 'login' ? 'display:none;' : ''; ?>">
      <input type="hidden" name="action" value="register">

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label">Nombre Completo</label>
        <input type="text" name="nombre" class="form-input" placeholder="Ej. Solin Pérez" required>
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label">Correo Electrónico</label>
        <input type="email" name="email" class="form-input" placeholder="cliente@correo.com" required>
      </div>

      <div class="form-row" style="margin-bottom:14px;">
        <div class="form-group">
          <label class="form-label">Teléfono / WhatsApp</label>
          <input type="text" name="telefono" class="form-input" placeholder="809-000-0000">
        </div>
        <div class="form-group">
          <label class="form-label">Ciudad</label>
          <input type="text" name="ciudad" class="form-input" placeholder="Santo Domingo">
        </div>
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label">Dirección de Entrega</label>
        <input type="text" name="direccion" class="form-input" placeholder="Calle, sector o referencia">
      </div>

      <div class="form-group" style="margin-bottom:20px;">
        <label class="form-label">Crear Contraseña (mín. 6 caracteres)</label>
        <input type="password" name="password" class="form-input" minlength="6" placeholder="••••••••" required>
      </div>

      <button type="submit" class="btn btn-primary btn-block" style="padding:13px; font-weight:800; font-size:0.95rem;">
        🛍️ Registrarse y Comprar
      </button>
    </form>

    <!-- Ayuda de Credenciales Admin Inicial -->
    <div class="admin-hint-card">
      <div style="font-weight:700; color:var(--text-main); margin-bottom:4px;">🔑 Credenciales de Administrador por defecto:</div>
      <div>Usuario: <strong>admin@tbclothing.com</strong></div>
      <div>Contraseña: <strong>admin123</strong></div>
      <div style="margin-top:6px; font-size:0.75rem; color:var(--text-dim);">
        * Los clientes se registran con su propio correo para ver sus compras y guardar direcciones.
      </div>
    </div>

    <div style="text-align:center; margin-top:20px;">
      <a href="index.php" style="color:var(--accent-gold); font-size:0.85rem; text-decoration:none; font-weight:600;">
        ← Volver a la Tienda Pública
      </a>
    </div>
  </div>

  <script>
    function switchAuthTab(tab) {
      const formLogin = document.getElementById('formLogin');
      const formRegister = document.getElementById('formRegister');
      const tabBtns = document.querySelectorAll('.auth-tab-btn');

      if (tab === 'login') {
        formLogin.style.display = 'block';
        formRegister.style.display = 'none';
        tabBtns[0].classList.add('active');
        tabBtns[1].classList.remove('active');
      } else {
        formLogin.style.display = 'none';
        formRegister.style.display = 'block';
        tabBtns[0].classList.remove('active');
        tabBtns[1].classList.add('active');
      }
    }
  </script>
</body>
</html>
