@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Bitte Node.js 24 installieren. & pause & exit /b 1)
node start.mjs
if errorlevel 1 pause
