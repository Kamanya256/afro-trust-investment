#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

ROOT="$HOME/Desktop/afro-trust-investments"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$HOME/afro-trust-secure-backups/final-$STAMP"

mkdir -p "$BACKUP"
chmod 700 "$BACKUP"

exec > >(tee "$BACKUP/finalization.log") 2>&1

cd "$ROOT"

echo "========================================"
echo " AFRO TRUST INVESTMENTS"
echo " CONSOLIDATED FINALIZATION"
echo "========================================"

echo "[1/8] Checking project structure"

test -d backend/app
test -d frontend/src
test -f backend/.env
test -f frontend/package.json

echo "PASS: Project structure"

echo "[2/8] Creating secure source backup"

tar \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='venv' \
  --exclude='.venv' \
  --exclude='dist' \
  --exclude='__pycache__' \
  --exclude='.env*' \
  --exclude='*.pem' \
  --exclude='*.key' \
  --exclude='backups' \
  --exclude='uploads' \
  --exclude='media' \
  -czf "$BACKUP/source.tar.gz" \
  backend frontend scripts

echo "PASS: Source backup"

echo "[3/8] Validating backend"

python3 -m compileall -q backend/app

echo "PASS: Python compilation"

echo "[4/8] Checking API and access restrictions"

python3 - <<'PY'
import urllib.request
import urllib.error
import sys

base = "http://127.0.0.1:5001"

tests = [
    ("/api/health", (200,)),
    ("/api/auth/me", (401, 403)),
    ("/api/auth/onboarding?kind=broker", (401, 403)),
    ("/api/auth/onboarding?kind=supplier", (401, 403)),
    ("/api/auth/onboarding?kind=professional", (401, 403)),
    ("/api/notifications/unread-count", (401, 403)),
    ("/api/investor-relations/preferences", (401, 403)),
    ("/api/investor-relations/saved", (401, 403)),
    ("/api/investor-relations/messages", (401, 403)),
]

passed = 0

for path, expected in tests:
    try:
        with urllib.request.urlopen(
            base + path, timeout=20
        ) as response:
            status = response.status
    except urllib.error.HTTPError as exc:
        status = exc.code
    except Exception as exc:
        print("FAIL", path, str(exc))
        continue

    ok = status in expected
    passed += int(ok)
    print("PASS" if ok else "FAIL", status, path)

print(f"API RESULT: {passed}/{len(tests)}")

if passed != len(tests):
    sys.exit(1)
PY

echo "[5/8] Building production frontend"

cd "$ROOT/frontend"

SEO_API_URL=http://127.0.0.1:5001 npm run build

test -f dist/index.html

echo "PASS: Production frontend"

echo "[6/8] Checking generated SEO pages"

python3 - <<'PY'
from pathlib import Path

dist = Path("dist")

pages = list(dist.rglob("index.html"))

print("Generated HTML pages:", len(pages))

for section in (
    "properties",
    "marketplace/products",
    "investment-research",
):
    folder = dist / section
    count = len(list(folder.rglob("index.html")))
    print(section, ":", count)

robots = dist / "robots.txt"

if robots.exists():
    print("robots.txt: available")
    print(robots.read_text())
else:
    print("WARNING: robots.txt missing")

print(
    "Sitemap:",
    "available" if (dist / "sitemap.xml").exists()
    else "not generated"
)
PY

echo "[7/8] Preparing deployment configuration"

cd "$ROOT"

if command -v docker >/dev/null 2>&1; then
    docker --version
    docker compose version

    if [ -f deployment049/compose.yaml ]; then
        echo "Deployment configuration available"
        bash -n deployment049/run.sh
        bash -n deployment049/smoke.sh
        echo "PASS: Deployment shell syntax"
    else
        echo "WARNING: Deployment configuration missing"
    fi
else
    echo "WARNING: Docker not installed"
fi

echo "[8/8] Checking repository readiness"

git diff --check
git status --short

git diff --stat > "$BACKUP/change-summary.txt"

cat > "$BACKUP/remaining-checks.txt" <<'EOF'
REQUIRED BEFORE PUBLIC LAUNCH

1. Confirm broker activation migration 053C.
2. Test registration and email confirmation.
3. Test customer, broker, supplier and professional accounts.
4. Verify authenticated role permissions.
5. Complete business document verification.
6. Verify database and storage backups and restoration.
7. Configure production domain and HTTPS.
8. Configure Supabase production redirect URLs.
9. Test mobile layouts and commercial transactions.
10. Verify production SEO and research publishing.
EOF

echo "========================================"
echo " LOCAL FINALIZATION CHECKS PASSED"
echo "========================================"
echo "Backup: $BACKUP"
echo "Report: $BACKUP/finalization.log"
echo "Outstanding: $BACKUP/remaining-checks.txt"
echo "No database records modified."
echo "No public deployment performed."
