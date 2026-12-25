@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
    python tools\local_collection.py --open
) else (
    py -3 tools\local_collection.py --open
)
pause
