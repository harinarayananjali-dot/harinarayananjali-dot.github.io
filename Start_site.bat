@echo off
title Portfolio PREVIEW (keep this window open)
cd /d "%~dp0"
echo Opening the LIVE version at http://localhost:8000
echo Close this window to stop it.
start "" http://localhost:8000
python -m http.server 8000 || py -m http.server 8000
pause
