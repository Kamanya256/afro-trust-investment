# Phase 049 local production rehearsal
Run from deployment049: bash run.sh up -d --build; bash smoke.sh; bash run.sh ps.
Stop only this stack: bash run.sh down (do not add -v).
Uses existing Supabase database; test writes affect real records. No migrations run automatically.
Public deployment: configure SITE_ADDRESS to actual DNS hostname, HTTP_BIND=80, HTTPS_BIND=443 in shell before run.sh; ensure DNS/firewall and Supabase redirect allowlist are correct. Do not expose until authenticated workflows and backup/restore have been tested. API is internal only. Existing backend .env is passed at runtime, not copied into image. Frontend public keys are build arguments. Docker dependency versions are not digest-pinned; Pillow is unpinned pending lockfile update. Local upload persistence is not configured; verify all uploads use Supabase before launch. Health endpoint is process-only. No automated database backup or AI integration included.
