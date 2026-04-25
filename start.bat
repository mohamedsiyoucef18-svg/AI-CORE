@echo off
title AI Tech Hub Server
echo =========================================
echo Starting AI Tech Hub E-Commerce Platform
echo =========================================
echo.

echo [1/2] Starting Python Flask Backend on Port 5000...
start cmd /k "cd backend && python app.py"
timeout /t 2 /nobreak >nul

echo [2/2] Starting Frontend HTTP Server on Port 8000...
start cmd /k "python -m http.server 8000"

echo.
echo =========================================
echo Both servers are starting in new windows.
echo.
echo Please open your browser and navigate to:
echo http://localhost:8000
echo.
echo Note: Keep the command windows open to keep the site running.
echo =========================================
pause
