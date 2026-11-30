@echo off
title Cheque Manager — Shared LAN Server
cd /d "%~dp0"
echo Starting Cheque Manager Shared Localhost/LAN Server...
echo.
if not exist "dist\index.html" (
  echo Building app for the first time...
  call npm run build
)
node server/server.js
pause

