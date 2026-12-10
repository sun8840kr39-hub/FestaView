@echo off
cd /d "%~dp0"
chcp 65001 > nul
set PYTHONUTF8=1
title FestaView Step 3 - HWPX Upload Demo
echo ==============================================================
echo   [Step 3] FestaView HWPX Upload + PII Masking + Delete Demo
echo ==============================================================
echo.
python run_hwpx_demo.py
echo.
echo ==============================================================
echo   Demo Complete! Press any key to close.
echo ==============================================================
pause > nul
