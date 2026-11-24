@echo off
title Dev Niwas Hostel - Launcher
cd /d "%~dp0"

echo ===================================================
echo       DEV NIWAS BOYS HOSTEL MANAGEMENT SYSTEM
echo ===================================================
echo.

:: Ensure Node and pnpm paths are available
set "PATH=C:\Program Files\nodejs;%PATH%"

:: Check folder existence
if not exist "%~dp0backend\package.json" (
    echo [ERROR] backend\package.json nahi mila!
    echo Please verify project structure.
    pause
    exit /b 1
)

if not exist "%~dp0frontend\package.json" (
    echo [ERROR] frontend\package.json nahi mila!
    echo Please verify project structure.
    pause
    exit /b 1
)

:: Install dependencies ONLY if node_modules is missing
if not exist "%~dp0backend\node_modules" (
    echo [SETUP] Backend dependencies install ho rahi hain...
    cd /d "%~dp0backend"
    call pnpm.cmd install
    cd /d "%~dp0"
)

if not exist "%~dp0frontend\node_modules" (
    echo [SETUP] Frontend dependencies install ho rahi hain...
    cd /d "%~dp0frontend"
    call pnpm.cmd install
    cd /d "%~dp0"
)

echo [1/2] Backend Server start ho raha hai (Port 5000)...
start "Dev Niwas - Backend (Port 5000)" cmd /k "cd /d ""%~dp0backend"" && pnpm.cmd dev"

:: Wait 3 seconds for backend to initialize
timeout /t 3 /nobreak >nul

echo [2/2] Frontend Vite Server start ho raha hai (Port 3000)...
start "Dev Niwas - Frontend (Port 3000)" cmd /k "cd /d ""%~dp0frontend"" && pnpm.cmd dev"

:: Wait 2 seconds and open browser
timeout /t 2 /nobreak >nul
echo.
echo Browser open ho raha hai: http://localhost:3000/
start http://localhost:3000/

echo.
echo ===================================================
echo  DEV NIWAS APPLICATION SUCCESSFULLY STARTED!
echo ===================================================
echo  - Frontend URL : http://localhost:3000/
echo  - Backend API  : http://localhost:5000/
echo.
echo  Donon windows (Backend aur Frontend) ko open rakhein.
echo  Server band karne ke liye donon terminal windows ko close karein.
echo ===================================================
echo.
pause
