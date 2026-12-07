<?php
// logout.php - Cerrar sesión segura
require_once __DIR__ . '/auth.php';
logoutUser();
$redirect = $_GET['redirect'] ?? 'index.php';
header("Location: {$redirect}");
exit;
