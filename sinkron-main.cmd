@echo off
title Cukup - sinkron ke main
cd /d "%~dp0"
echo ===== Cukup: pindah ke main dan ambil versi terbaru dari GitHub =====
git switch main || (echo GAGAL pindah ke main. Simpan dulu perubahan dengan simpan-ke-github.cmd. & pause & exit /b 1)
git pull --ff-only || (echo GAGAL pull. & pause & exit /b 1)
git log --oneline -1
echo.
echo SELESAI. Kembali ke chat Claude dan tulis: "sudah sinkron".
pause
