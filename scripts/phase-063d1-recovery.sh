#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

cd "$HOME/Desktop/afro-trust-investments"

ROOT="$PWD"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$HOME/afro-trust-secure-backups/063d1-recovery-$STAMP"

echo "===================================================="
echo "AFRO TRUST INVESTMENTS"
echo "PHASE 063D.1R - MEDIA AND SERVICE RECOVERY"
echo "===================================================="

mkdir -p "$BACKUP" logs

echo "[1/8] Correcting homepage formatting"

cp frontend/src/pages/HomePage.jsx "$BACKUP/HomePage.jsx"

python3 <<'PY'
from pathlib import Path

page = Path("frontend/src/pages/HomePage.jsx")
source = page.read_text(encoding="utf-8")

lines = source.splitlines(keepends=True)

updated = "".join(
    line.rstrip(" \t\r\n") +
    ("\n" if line.endswith("\n") else "")
    for line in lines
)

page.write_text(updated, encoding="utf-8")

print("PASS: Homepage trailing whitespace removed.")
PY

echo "[2/8] Checking media installation"

test -f frontend/src/utils/propertyMedia.js
test -f frontend/src/styles/public/property-media-studio.css

grep -q "AFRO_BULK_MEDIA_063D1" \
    frontend/src/pages/AddPropertyPage.jsx

echo "PASS: Bulk media files available."

echo "[3/8] Locating Python environment"

if [ -x backend/venv/bin/python ]; then
    PYTHON="$ROOT/backend/venv/bin/python"

elif [ -x backend/.venv/bin/python ]; then
    PYTHON="$ROOT/backend/.venv/bin/python"

else
    echo "ERROR: Backend Python environment not found."
    exit 1
fi

"$PYTHON" -c '
import fastapi
import uvicorn
from PIL import Image, features

assert features.check("webp"), "WebP support unavailable"

print("PASS: FastAPI, Uvicorn, Pillow and WebP.")
'

echo "[4/8] Recovering backend service"

if curl -fsS --max-time 5 \
    http://127.0.0.1:5001/api/health >/dev/null 2>&1
then

    echo "PASS: Backend already running."

else

    if ss -ltnH 'sport = :5001' | grep -q .; then
        echo "ERROR: Port 5001 occupied by an unhealthy service."
        exit 1
    fi

    LOG="$ROOT/logs/backend-recovery-$STAMP.log"

    (
        cd "$ROOT/backend"

        nohup "$PYTHON" -m uvicorn app.main:app \
            --host 127.0.0.1 \
            --port 5001 \
            > "$LOG" 2>&1 < /dev/null &

        echo $! > "$ROOT/logs/backend-recovery.pid"
    )

    READY=0

    for attempt in $(seq 1 30); do

        if curl -fsS --max-time 3 \
            http://127.0.0.1:5001/api/health \
            >/dev/null 2>&1
        then
            READY=1
            break
        fi

        sleep 2
    done

    if [ "$READY" -ne 1 ]; then
        echo "ERROR: Backend failed to start."
        echo "Inspect local log: $LOG"
        exit 1
    fi

fi

curl -fsS http://127.0.0.1:5001/api/health

echo
echo "PASS: Backend healthy."

echo "[5/8] Checking public property API"

curl -fsS --max-time 30 \
    http://127.0.0.1:5001/api/properties \
    | "$PYTHON" -c '
import json
import sys

data = json.load(sys.stdin)

print("PASS: Property API returned valid JSON.")

if isinstance(data, list):
    print("Properties returned:", len(data))

elif isinstance(data, dict):
    print("Response fields:", ", ".join(data.keys()))

    if data.get("success") is False:
        raise SystemExit("ERROR: Property API reported failure.")

    if isinstance(data.get("data"), list):
        print("Properties returned:", len(data["data"]))
'

echo "[6/8] Validating backend source"

"$PYTHON" -m compileall -q backend/app

git diff --check

echo "PASS: Source and formatting checks."

echo "[7/8] Building production frontend"

(
    cd frontend
    npm run build
)

echo "[8/8] Checking frontend connection"

if curl -fsS --max-time 10 \
    http://127.0.0.1:5173/ >/dev/null
then

    echo "PASS: Frontend available on port 5173."

    curl -fsS --max-time 10 \
        http://127.0.0.1:5173/api/health

    echo
    echo "PASS: Frontend API proxy responding."

else

    echo "NOTICE: Frontend development server unavailable."
    echo "Start it separately using npm run dev."

fi

echo
echo "===================================================="
echo "PHASE 063D.1R - RECOVERY CHECKS COMPLETED"
echo "===================================================="

echo "Backup: $BACKUP"
echo "Backend: http://127.0.0.1:5001"
echo "Frontend: http://127.0.0.1:5173"

git status -sb
