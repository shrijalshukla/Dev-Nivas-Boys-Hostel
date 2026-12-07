@echo off
title Push Dev Niwas to GitHub
cd /d "%~dp0"
echo ========================================================
echo        PUSHING DEV NIWAS TO GITHUB REPOSITORY
echo ========================================================
echo.
set "PATH=C:\Users\abhis\AppData\Local\GitHubDesktop\app-3.6.7\resources\app\git\cmd;C:\Windows\System32;%PATH%"

git remote set-url origin https://github.com/shrijalshukla/Dev-Nivas-Boys-Hostel.git
git branch -M main
git push -u origin main

echo.
if %ERRORLEVEL% EQU 0 (
    echo ========================================================
    echo  [SUCCESS] Code successfully GitHub par push ho gaya!
    echo  Repo link: https://github.com/shrijalshukla/Dev-Nivas-Boys-Hostel
    echo ========================================================
) else (
    echo.
    echo [ERROR] Push fail hua.
    echo Agar repo abhi tak GitHub par create nahi kiya hai,
    echo to pehle https://github.com/new par jakar 'Dev-Nivas-Boys-Hostel' naam se repo banayein,
    echo aur fir is file ko dobara run karein.
)
echo.
pause
