# AFRO_PROPERTY_MEDIA_063B
import mimetypes
import io
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Header,
    UploadFile,
)

from app.config.supabase import supabase
from app.middleware.auth import (
    get_current_admin,
    get_current_property_supplier,
    get_current_user,
    get_user_profile,
)


router = APIRouter(
    prefix="/api/properties",
    tags=["Property Media"],
)

BUCKET = "property-images"

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

MAX_FILE_SIZE = 10 * 1024 * 1024


def property_media_auth(
    authorization: str | None = Header(default=None),
):
    user = get_current_user(authorization)
    profile = get_user_profile(str(user.id))
    role = profile["role"]

    if role in {"admin", "super_admin"}:
        return {
            "mode": "admin",
            "user": user,
            "profile": profile,
        }

    supplier = get_current_property_supplier(authorization)

    return {
        "mode": "supplier",
        **supplier,
    }


def supplier_filter(auth):
    if auth["supplier_type"] == "broker":
        return "broker_id", auth["supplier"]["id"]

    return "owner_id", auth["supplier"]["id"]


def owned_property(property_id: UUID, auth):
    try:
        query = (
            supabase.table("properties")
            .select("id,broker_id,owner_id,listing_source")
            .eq("id", str(property_id))
        )

        if auth.get("mode") == "admin":
            query = query.eq("listing_source", "afro_trust")
        else:
            column, supplier_id = supplier_filter(auth)
            query = query.eq(column, supplier_id)

        result = query.limit(1).execute()

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Property not found or this account "
                    "cannot manage its media."
                ),
            )

        return result.data[0]

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not verify property ownership.",
        )


@router.get("/{property_id}/images")
def property_images(
    property_id: UUID,
    auth=Depends(property_media_auth),
):
    owned_property(property_id, auth)

    try:
        result = (
            supabase.table("property_images")
            .select("*")
            .eq("property_id", str(property_id))
            .order("sort_order")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail="Unable to complete the request.")


@router.post("/{property_id}/images", status_code=201)
async def upload_property_image(
    property_id: UUID,
    file: UploadFile = File(...),
    auth=Depends(property_media_auth),
):
    owned_property(property_id, auth)

    content_type = file.content_type or ""

    if content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WebP images are allowed.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image must not exceed 10 MB.",
        )

    def optimize_image(raw):
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Unsupported image format")

            if image.width * image.height > 25000000:
                raise ValueError("Image dimensions too large")

            if getattr(image, "is_animated", False):
                raise ValueError("Animated images are unsupported")

            image = ImageOps.exif_transpose(image)

            if image.mode in ("RGBA", "LA") or (
                "transparency" in image.info
            ):
                rgba = image.convert("RGBA")
                background = Image.new(
                    "RGB", rgba.size, "white"
                )
                background.paste(
                    rgba, mask=rgba.getchannel("A")
                )
                image = background
            else:
                image = image.convert("RGB")

            image.thumbnail(
                (2400, 2400),
                Image.Resampling.LANCZOS
            )

            output = io.BytesIO()

            image.save(
                output,
                format="WEBP",
                quality=85,
                method=4
            )

            return output.getvalue()

    try:
        content = await run_in_threadpool(
            optimize_image, content
        )
    except Exception:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invalid or unsupported photograph. "
                "Use JPG, PNG or WebP under 25 megapixels."
            ),
        )

    content_type = "image/webp"
    extension = ".webp"

    storage_path = (
        f"properties/{property_id}/{uuid4()}{extension}"
    )

    try:
        supabase.storage.from_(BUCKET).upload(
            path=storage_path,
            file=content,
            file_options={
                "content-type": content_type,
                "upsert": "false",
            },
        )

        public_url_result = (
            supabase.storage
            .from_(BUCKET)
            .get_public_url(storage_path)
        )

        image_url = (
            public_url_result
            if isinstance(public_url_result, str)
            else str(public_url_result)
        )

        existing = (
            supabase.table("property_images")
            .select("id")
            .eq("property_id", str(property_id))
            .execute()
        )

        is_first = not bool(existing.data)

        insert_result = (
            supabase.table("property_images")
            .insert({
                "property_id": str(property_id),
                "image_url": image_url,
                "storage_path": storage_path,
                "alt_text": "Property photograph",
                "sort_order": len(existing.data or []),
                "is_cover": is_first,
            })
            .execute()
        )

        if not insert_result.data:
            try:
                supabase.storage.from_(BUCKET).remove(
                    [storage_path]
                )
            except Exception:
                pass

            raise HTTPException(
                status_code=500,
                detail="Image metadata could not be saved.",
            )

        return {
            "success": True,
            "message": "Property image uploaded.",
            "data": insert_result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        try:
            supabase.storage.from_(BUCKET).remove(
                [storage_path]
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=400,
            detail="Image upload failed.",
        )


@router.patch(
    "/{property_id}/images/{image_id}/cover"
)
def set_cover_image(
    property_id: UUID,
    image_id: UUID,
    auth=Depends(property_media_auth),
):
    owned_property(property_id, auth)

    try:
        target = (
            supabase.table("property_images")
            .select("id")
            .eq("id", str(image_id))
            .eq("property_id", str(property_id))
            .limit(1)
            .execute()
        )

        if not target.data:
            raise HTTPException(
                status_code=404,
                detail="Image not found.",
            )

        (
            supabase.table("property_images")
            .update({"is_cover": False})
            .eq("property_id", str(property_id))
            .execute()
        )

        result = (
            supabase.table("property_images")
            .update({"is_cover": True})
            .eq("id", str(image_id))
            .eq("property_id", str(property_id))
            .execute()
        )

        return {
            "success": True,
            "message": "Cover image updated.",
            "data": result.data[0] if result.data else None,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unable to complete the request.")


@router.delete(
    "/{property_id}/images/{image_id}"
)
def delete_property_image(
    property_id: UUID,
    image_id: UUID,
    auth=Depends(property_media_auth),
):
    owned_property(property_id, auth)

    try:
        image_result = (
            supabase.table("property_images")
            .select("*")
            .eq("id", str(image_id))
            .eq("property_id", str(property_id))
            .limit(1)
            .execute()
        )

        if not image_result.data:
            raise HTTPException(
                status_code=404,
                detail="Image not found.",
            )

        image = image_result.data[0]

        storage_path = image.get("storage_path")

        if storage_path:
            supabase.storage.from_(BUCKET).remove(
                [storage_path]
            )

        (
            supabase.table("property_images")
            .delete()
            .eq("id", str(image_id))
            .eq("property_id", str(property_id))
            .execute()
        )

        if image.get("is_cover"):
            remaining = (
                supabase.table("property_images")
                .select("id")
                .eq("property_id", str(property_id))
                .order("sort_order")
                .limit(1)
                .execute()
            )

            if remaining.data:
                (
                    supabase.table("property_images")
                    .update({"is_cover": True})
                    .eq("id", remaining.data[0]["id"])
                    .execute()
                )

        return {
            "success": True,
            "message": "Property image deleted.",
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unable to complete the request.")
