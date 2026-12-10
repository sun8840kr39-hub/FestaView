@echo off
cd /d "%~dp0"
chcp 65001 > nul
set PYTHONUTF8=1
title FestaView Step 1 - Install & Setup DB
echo ==============================================================
echo   [Step 1] Installing Python packages & Building MySQL DB...
echo ==============================================================
echo.
pip install -r requirements.txt
echo.
python setup_db.py
echo.
echo ==============================================================
echo   Step 1 Finished! Press any key to close.
echo ==============================================================
pause > nul
