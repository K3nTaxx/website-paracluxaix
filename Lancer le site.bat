@echo off
chcp 65001 >nul
title Parachute Club d'Aix - site en local
cd /d "%~dp0"
set "PORT=8090"
set "URL=http://localhost:%PORT%/"

rem Le site tourne déjà ? On ouvre simplement le navigateur.
netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo Le site tourne déjà : ouverture de %URL%
  start "" "%URL%"
  timeout /t 2 >nul
  exit /b
)

echo.
echo   Parachute Club d'Aix-en-Provence
echo   --------------------------------
echo   Le site est en ligne sur %URL%
echo   Laissez cette fenêtre ouverte pendant la visite.
echo   Pour arrêter le site : fermez cette fenêtre.
echo.

rem 1. Python (le plus simple) ; sinon 2. PowerShell, présent sur tous les Windows
set "PY="
py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys" >nul 2>nul && set "PY=python"

if defined PY (
  start "" /min cmd /c "timeout /t 1 /nobreak >nul & start %URL%"
  %PY% -m http.server %PORT% --bind 127.0.0.1
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0_src\serveur.ps1" -Port %PORT%
)
pause
