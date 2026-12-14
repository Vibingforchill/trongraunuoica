@echo off
chcp 65001 >nul
title Pixel Garden v23.1 - Trong Rau Nuoi Ca
cd /d "%~dp0"

where py >nul 2>&1
if %errorlevel%==0 (
    py server.py
) else (
    python server.py
)

if %errorlevel% neq 0 (
    echo.
    echo [LOI] Khong khoi dong duoc game! Hay kiem tra Python 3 da cai dat chua.
    pause
)
