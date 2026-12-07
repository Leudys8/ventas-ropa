@echo off
title T&B Clothing - Boutique & Sistema de Ventas
cd /d "%~dp0"

echo ========================================================
echo   T^&B Clothing - Streetwear Boutique ^& Sistema
echo ========================================================
echo.

:: Verificar si el puerto 8000 ya esta en uso
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 goto PHP_CORRIENDO

echo [*] Iniciando servidor PHP en http://localhost:8000...
start "" /b "C:\laragon\bin\php\php-8.3.33-Win32-vs16-x64\php.exe" -S localhost:8000
timeout /t 2 /nobreak >nul
echo [OK] Servidor PHP iniciado.
goto SERVER_READY

:PHP_CORRIENDO
echo [!] El servidor PHP ya esta corriendo en el puerto 8000.

:SERVER_READY
echo.
echo ========================================================
echo   🛍️ TIENDA WEB ^& CARRITO:     http://localhost:8000
echo   👑 PANEL ADMIN ^& TELEMETRIA: http://localhost:8000/admin.php
echo.
echo   🔑 Admin por defecto: admin@tbclothing.com / admin123
echo ========================================================
echo.

:: Abrir navegador local
start "" "http://localhost:8000"

:: Iniciar tunel Cloudflare si existe
if exist "%~dp0cloudflared.exe" goto USAR_CLOUDFLARE

echo [*] Iniciando tunel SSH...
:RECONNECT
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=60 -R 80:localhost:8000 serveo.net
echo.
echo [!] Tunel desconectado. Reconectando en 5 segundos...
timeout /t 5 /nobreak >nul
goto RECONNECT

:USAR_CLOUDFLARE
echo [*] Iniciando Cloudflare Tunnel - Seguro HTTPS...
echo [*] Espera unos segundos mientras se genera tu enlace publico:
echo.
"%~dp0cloudflared.exe" tunnel --url http://localhost:8000
pause
