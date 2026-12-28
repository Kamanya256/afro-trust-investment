#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Read only public build configuration, never source arbitrary .env shell code.
python3 - <<'PY'
from pathlib import Path
import re, os
p=Path('../frontend/.env')
if not p.exists(): raise SystemExit('Missing frontend/.env')
values={}
for line in p.read_text().splitlines():
    m=re.match(r'^\s*(VITE_SUPABASE_URL|VITE_SUPABASE_PUBLISHABLE_KEY)\s*=\s*(.*?)\s*$',line)
    if m: values[m[1]]=m[2].strip('\"\'')
for k in ('VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY'):
    if not values.get(k) or not re.fullmatch(r'[A-Za-z0-9._:/-]+',values[k]): raise SystemExit('Missing or invalid '+k)
if values['VITE_SUPABASE_PUBLISHABLE_KEY'].startswith('sb_secret_'): raise SystemExit('Secret key must not enter frontend')
import base64,json
key=values['VITE_SUPABASE_PUBLISHABLE_KEY']
if key.startswith('eyJ'):
    payload=key.split('.')[1]; role=json.loads(base64.urlsafe_b64decode(payload+'='*(-len(payload)%4))).get('role')
    if role!='anon': raise SystemExit('Frontend JWT must be anon')
elif not key.startswith('sb_publishable_'): raise SystemExit('Unrecognized public key')
if not Path('../backend/.env').is_file(): raise SystemExit('Missing backend/.env')
p=Path('.build.env'); fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
with os.fdopen(fd,'w') as f:
    for k,v in values.items(): f.write(k+'='+v+'\n')
PY
docker compose --env-file .build.env -p afrotrust049 -f compose.yaml "$@"
