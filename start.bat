@echo off
title MakeCenter Site and Bot Launcher
color 0E
echo ========================================================
echo        STARTING MAKECENTER SERVER AND DISCORD BOT
echo ========================================================
cd /d "%~dp0"

echo [*] Starting server on http://localhost:14310 ...
start "" "http://localhost:14310"
node server.js
pause
