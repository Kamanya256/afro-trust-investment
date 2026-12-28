#!/usr/bin/env python3
"""Import reviewed JSON files into the existing authenticated draft API."""
import argparse, json, os, urllib.request, urllib.error, pathlib, sys
p=argparse.ArgumentParser(); p.add_argument("folder",type=pathlib.Path); p.add_argument("--submit",action="store_true"); p.add_argument("--api",default="http://127.0.0.1:5001"); a=p.parse_args()
from urllib.parse import urlsplit
u=urlsplit(a.api)
if u.scheme!="https" and not (u.scheme=="http" and u.hostname in ("127.0.0.1","localhost","::1")): sys.exit("Use HTTPS or local HTTP")
token=os.environ.get("AFRO_ADMIN_TOKEN","")
if a.submit and not token: sys.exit("Set AFRO_ADMIN_TOKEN using a current superadmin access token")
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect())
failed=0
for f in sorted(a.folder.glob("*.json")):
 try:
  d=json.loads(f.read_text()); assert isinstance(d,dict)
  for k,n in [("title",5),("sector",2),("country",2),("summary",20),("body",100)]:
   if not isinstance(d.get(k),str) or len(d[k].strip())<n: raise ValueError("Invalid "+k)
  if not isinstance(d.get("sources"),list) or not d["sources"]: raise ValueError("Missing sources")
  for src in d["sources"]:
   url=urlsplit(src["url"])
   if url.scheme not in ("https","http") or not url.hostname or not src["title"].strip(): raise ValueError("Invalid source")
  if not a.submit: print("VALID",f.name); continue
  req=urllib.request.Request(a.api.rstrip("/")+"/api/investment-research/admin",data=json.dumps(d).encode(),headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
  with opener.open(req,timeout=30) as r: out=json.load(r)
  print("IMPORTED OR EXISTING",f.name,out["id"],out["status"])
 except Exception as e:
  failed+=1; print("FAILED",f.name,type(e).__name__,str(e)[:200])
if failed: sys.exit(1)
