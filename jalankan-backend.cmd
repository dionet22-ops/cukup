@echo off
title Cukup - jalankan backend (biarkan jendela ini terbuka)
cd /d "%~dp0backend"
echo ===== Cukup backend =====
echo Setelah server jalan, browser akan membuka http://127.0.0.1:8000/docs
echo Tutup jendela ini untuk mematikan server.
echo.
start "" /b cmd /c "timeout /t 6 >nul & start http://127.0.0.1:8000/docs"
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
pause
