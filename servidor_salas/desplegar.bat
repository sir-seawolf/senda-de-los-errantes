@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js: instálalo desde https://nodejs.org y vuelve a ejecutar esto. & pause & exit /b 1)
echo Desplegando senda-salas en Cloudflare...
echo Si es la primera vez, se abrira el navegador para que entres en tu cuenta.
call npx --yes wrangler@3 deploy
echo.
echo Comprueba: https://senda-salas.pascualcaballero.workers.dev/salud
pause
