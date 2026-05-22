@echo off
title MedRel
cd /d "%~dp0"
echo Iniciando MedRel...
echo.
if not exist ".env" (
    echo Arquivo .env nao encontrado.
    pause
    exit /b 1
)
if not exist "node_modules" (
    echo Instalando dependencias...
    npm install
)
start "" http://localhost:3000
npm start
pause
