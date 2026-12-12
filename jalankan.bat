@echo off
chcp 65001 >nul
title Memora - Belajar Lebih Cerdas
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js belum terpasang di komputer ini.
  echo   Install dulu dari https://nodejs.org ^(pilih versi LTS^).
  echo   Setelah itu double-click file ini lagi.
  echo.
  pause
  exit /b
)

if not exist "node_modules" (
  echo.
  echo   Pertama kali jalan: menginstall kebutuhan ^(butuh internet^)...
  call npm install --no-audit --no-fund
  echo.
)

if not exist ".env" (
  echo.
  echo   File .env belum ada.
  echo   Salin .env.example menjadi .env, lalu isi DATABASE_URL dari Neon.
  echo.
  pause
  exit /b
)

echo.
echo   Menjalankan Memora... browser akan terbuka otomatis.
echo   Biarkan jendela ini tetap terbuka selama memakai aplikasi.
echo   Tutup jendela ini ^(atau tekan Ctrl+C^) untuk mematikan server.
echo.

node server.js

echo.
echo   Server berhenti.
pause
