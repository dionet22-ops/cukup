@echo off
title Cukup - jalankan frontend (biarkan jendela ini terbuka)
cd /d "%~dp0frontend"
echo ===== Cukup frontend =====
if not exist node_modules (
  echo Pertama kali: memasang dependensi ^(npm install^)...
  call npm.cmd install || goto :error
)
if /i "%~1"=="demo" goto :demo

echo Mode dev: http://127.0.0.1:5173  ^(jalankan juga jalankan-backend.cmd untuk data langsung^)
echo Tanpa backend, aplikasi memakai data demo offline.
start "" /b cmd /c "timeout /t 5 >nul & start http://127.0.0.1:5173"
call npm.cmd run dev
goto :end

:demo
echo Mode demo offline: build dengan data demo, lalu buka http://127.0.0.1:4173
call npm.cmd run build:demo || goto :error
start "" /b cmd /c "timeout /t 4 >nul & start http://127.0.0.1:4173"
call npm.cmd run preview
goto :end

:error
echo.
echo Gagal. Lihat pesan di atas.

:end
pause
