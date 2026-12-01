#!/usr/bin/env bash
# Penyiapan lingkungan virtual (.venv) dan instalasi dependensi proyek.
set -euo pipefail
cd "$(dirname "$0")"

PY="${PYTHON:-python}"
[ -d .venv ] || "$PY" -m venv .venv

if [ -x .venv/Scripts/python.exe ]; then
  VPY=.venv/Scripts/python.exe
else
  VPY=.venv/bin/python
fi

"$VPY" -m pip install -q --upgrade pip
"$VPY" -m pip install -q -r requirements.txt

echo "Environment siap. Jalankan '.venv/Scripts/python app.py' atau '.venv/Scripts/pytest -q'."
