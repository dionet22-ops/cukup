@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Cukup - simpan ke GitHub
cd /d "%~dp0"
echo.
echo ===== Cukup: simpan perubahan ke GitHub (branch baru, bukan main) =====
echo.
git diff --quiet && git diff --cached --quiet && (
  for /f %%u in ('git ls-files --others --exclude-standard ^| find /c /v ""') do set UNTRACKED=%%u
  if "!UNTRACKED!"=="0" ( echo Tidak ada perubahan untuk disimpan. & pause & exit /b 0 )
)
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set STAMP=%%i
set "BRANCH=work/%STAMP%"
set "MSG=chore: Kiro session %STAMP%"
if exist ".git\SAVE_MSG.txt" set /p MSG=<".git\SAVE_MSG.txt"
if exist ".git\SAVE_BRANCH.txt" set /p BRANCH=<".git\SAVE_BRANCH.txt"
echo Branch : %BRANCH%
echo Pesan  : %MSG%
for /f %%b in ('git branch --show-current') do set CUR=%%b
if /i "%CUR%"=="main" (
  git switch -c "%BRANCH%" || (echo GAGAL membuat branch. & pause & exit /b 1)
) else (
  set "BRANCH=%CUR%"
  echo Memakai branch yang sedang aktif: %CUR%
)
git add -A
git commit -m "%MSG%" || (echo GAGAL commit. & pause & exit /b 1)
git push -u origin HEAD || (echo GAGAL push. & pause & exit /b 1)
del ".git\SAVE_MSG.txt" ".git\SAVE_BRANCH.txt" >nul 2>&1
echo.
echo SELESAI. Kembali ke chat Claude dan tulis: "sudah simpan".
echo.
pause
