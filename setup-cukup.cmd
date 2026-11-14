@echo off
setlocal EnableExtensions
title Cukup - setup repo
cd /d "%~dp0"
echo.
echo ===== Cukup: setup repo GitHub (sekali jalan) =====
echo.

rem --- 1. Git ---
git --version >nul 2>&1
if errorlevel 1 (
  echo [1/6] Git belum ada, menginstal lewat winget...
  winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
  set "PATH=%PATH%;C:\Program Files\Git\cmd"
)
git --version >nul 2>&1 || (echo GAGAL: Git tidak bisa dipasang. Instal manual dari https://git-scm.com lalu jalankan file ini lagi. & pause & exit /b 1)
echo [1/6] Git OK

rem --- 2. Python + uv (dipakai oleh hooks Kiro) ---
python --version >nul 2>&1
if errorlevel 1 (
  echo [2/6] Python belum ada, menginstal Python 3.12...
  winget install --id Python.Python.3.12 -e --accept-source-agreements --accept-package-agreements
)
uv --version >nul 2>&1
if errorlevel 1 (
  echo [2/6] uv belum ada, menginstal uv...
  winget install --id astral-sh.uv -e --accept-source-agreements --accept-package-agreements
)
echo [2/6] Python/uv dicek

rem --- 3. Identitas git (hanya jika belum diatur) ---
git config --global user.name >nul 2>&1 || git config --global user.name "dionet22-ops"
git config --global user.email >nul 2>&1 || git config --global user.email "dionet22-ops@users.noreply.github.com"
echo [3/6] Identitas git OK

rem --- 4. Hubungkan folder ke repo ---
if not exist ".git" (
  git init -b main >nul
  git remote add origin https://github.com/dionet22-ops/cukup.git
)
git fetch origin || (echo GAGAL fetch. Pastikan sudah login GitHub di jendela yang muncul. & pause & exit /b 1)
git rev-parse --verify chore/kiro-foundation >nul 2>&1
if errorlevel 1 (
  git checkout -b chore/kiro-foundation origin/main
) else (
  git checkout chore/kiro-foundation
)
echo [4/6] Branch chore/kiro-foundation siap

rem --- 5. Commit ---
git add -A
git diff --cached --quiet && (echo [5/6] Tidak ada perubahan baru.) || git commit -m "chore: add Kiro steering, engine spec, hooks and hackathon log"
echo [5/6] Commit OK

rem --- 6. Push (jendela login GitHub bisa muncul pertama kali) ---
git push -u origin chore/kiro-foundation || (echo GAGAL push. Login GitHub lalu jalankan file ini lagi. & pause & exit /b 1)
echo [6/6] Push OK
echo.
echo SELESAI. Kembali ke chat Claude dan tulis: "sudah".
echo.
pause
