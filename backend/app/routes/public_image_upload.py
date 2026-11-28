from fastapi import APIRouter, Depends, File, UploadFile, HTTPException
from app.middleware.auth import get_current_user, get_user_profile
from app.config.supabase import supabase
from PIL import Image, ImageOps
from uuid import uuid4
import io
router = APIRouter(prefix="/api/public-image-upload", tags=["Public image upload"])
@router.post("")
async def upload_image(file: UploadFile = File(...), user=Depends(get_current_user)):
    get_user_profile(str(user.id))
    raw = await file.read(5*1024*1024+1)
    if not raw or len(raw)>5*1024*1024:
        raise HTTPException(422,"Choose an image under 5 MB")
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if im.format not in ("JPEG","PNG","WEBP") or im.width*im.height>25000000:
                raise ValueError()
            im=ImageOps.exif_transpose(im).convert("RGBA")
            im.thumbnail((2400,2400))
            out=io.BytesIO(); im.save(out,format="WEBP",quality=88)
    except Exception:
        raise HTTPException(422,"Choose a valid JPG, PNG or WebP image")
    path=f"{user.id}/{uuid4()}.webp"
    try:
        bucket=supabase.storage.from_("afro-public-images")
        bucket.upload(path=path,file=out.getvalue(),file_options={"content-type":"image/webp","upsert":"false"})
        return {"url":bucket.get_public_url(path)}
    except Exception:
        raise HTTPException(503,"Image storage unavailable. Contact administrator.")
