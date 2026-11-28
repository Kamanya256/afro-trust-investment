import io
import logging
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

from app.config.supabase import supabase
from app.middleware.auth import get_current_user
from app.routes.supplier_products import get_material_supplier


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/supplier/products",
    tags=["Supplier Product Images"],
)

BUCKET = "supplier-product-images"
MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_IMAGES = 5

ALLOWED_FORMATS = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}

Image.MAX_IMAGE_PIXELS = 25_000_000


def verify_owned_product(product_id: UUID, user):
    supplier = get_material_supplier(user)

    try:
        result = (
            supabase.table("supplier_products")
            .select("id,provider_id")
            .eq("id", str(product_id))
            .eq("provider_id", supplier["id"])
            .limit(1)
            .execute()
        )
    except Exception:
        logger.exception("Supplier product lookup failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to verify product ownership.",
        )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Product not found or access denied.",
        )

    return result.data[0]


@router.post("/{supplier_product_id}/images", status_code=201)
async def upload_supplier_product_image(
    supplier_product_id: UUID,
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    product = verify_owned_product(supplier_product_id, user)

    try:
        existing = (
            supabase.table("supplier_product_images")
            .select("id,sort_order")
            .eq("supplier_product_id", product["id"])
            .execute()
        )
    except Exception:
        logger.exception("Unable to count product images")
        raise HTTPException(
            status_code=500,
            detail="Unable to check existing images.",
        )

    images = existing.data or []

    if len(images) >= MAX_IMAGES:
        raise HTTPException(
            status_code=400,
            detail="A product can have a maximum of five images.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The selected image is empty.",
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image must not exceed 5 MB.",
        )

    try:
        with Image.open(io.BytesIO(content)) as image:
            image.verify()

        with Image.open(io.BytesIO(content)) as image:
            image_format = image.format
            width, height = image.size

        if image_format not in ALLOWED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG and WebP images are allowed.",
            )

        if width * height > 25_000_000:
            raise HTTPException(
                status_code=400,
                detail="Image dimensions are too large.",
            )

    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image.",
        )

    content_type, extension = ALLOWED_FORMATS[image_format]

    storage_path = (
        f"suppliers/{product['provider_id']}/"
        f"products/{product['id']}/{uuid4()}{extension}"
    )

    uploaded = False

    try:
        supabase.storage.from_(BUCKET).upload(
            path=storage_path,
            file=content,
            file_options={
                "content-type": content_type,
                "upsert": "false",
            },
        )
        uploaded = True

        result = (
            supabase.table("supplier_product_images")
            .insert({
                "supplier_product_id": product["id"],
                "storage_path": storage_path,
                "is_primary": len(images) == 0,
                "sort_order": max((int(img["sort_order"]) for img in images), default=-1) + 1,
            })
            .execute()
        )

        if not result.data:
            raise RuntimeError("Image record was not saved.")

        return {
            "success": True,
            "message": "Product image uploaded successfully.",
            "data": result.data[0],
        }

    except Exception:
        logger.exception("Supplier product image upload failed")

        if uploaded:
            try:
                supabase.storage.from_(BUCKET).remove(
                    [storage_path]
                )
            except Exception:
                logger.exception(
                    "Failed to clean up uploaded image"
                )

        raise HTTPException(
            status_code=500,
            detail="Unable to save product image.",
        )

    finally:
        await file.close()


@router.get("/{supplier_product_id}/images")
def list_supplier_product_images(
    supplier_product_id: UUID,
    user=Depends(get_current_user),
):
    product = verify_owned_product(supplier_product_id, user)

    try:
        result = (
            supabase.table("supplier_product_images")
            .select(
                "id,supplier_product_id,storage_path,"
                "is_primary,sort_order,created_at"
            )
            .eq("supplier_product_id", product["id"])
            .order("sort_order")
            .order("created_at")
            .execute()
        )

        images = []

        for record in result.data or []:
            image = dict(record)

            image["public_url"] = (
                supabase.storage
                .from_(BUCKET)
                .get_public_url(image["storage_path"])
            )

            images.append(image)

        return {
            "success": True,
            "data": images,
            "count": len(images),
            "max_images": MAX_IMAGES,
        }

    except Exception:
        logger.exception(
            "Unable to retrieve supplier product images"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve product images.",
        )


@router.patch("/{supplier_product_id}/images/{image_id}/primary")
def set_primary_supplier_product_image(
    supplier_product_id: UUID,
    image_id: UUID,
    user=Depends(get_current_user),
):
    product = verify_owned_product(supplier_product_id, user)

    try:
        image_result = (
            supabase.table("supplier_product_images")
            .select("id,supplier_product_id")
            .eq("id", str(image_id))
            .eq("supplier_product_id", product["id"])
            .limit(1)
            .execute()
        )
    except Exception:
        logger.exception("Unable to verify supplier product image")
        raise HTTPException(
            status_code=500,
            detail="Unable to verify product image.",
        )

    if not image_result.data:
        raise HTTPException(
            status_code=404,
            detail="Image not found for this product.",
        )

    try:
        supabase.rpc(
            "set_supplier_product_primary_image",
            {
                "p_supplier_product_id": product["id"],
                "p_image_id": str(image_id),
            },
        ).execute()

        result = (
            supabase.table("supplier_product_images")
            .select(
                "id,supplier_product_id,storage_path,"
                "is_primary,sort_order,created_at"
            )
            .eq("id", str(image_id))
            .eq("supplier_product_id", product["id"])
            .single()
            .execute()
        )

        image = dict(result.data)

        image["public_url"] = (
            supabase.storage
            .from_(BUCKET)
            .get_public_url(image["storage_path"])
        )

        return {
            "success": True,
            "message": "Primary product image updated successfully.",
            "data": image,
        }

    except Exception:
        logger.exception("Unable to update primary product image")
        raise HTTPException(
            status_code=500,
            detail="Unable to update primary product image.",
        )


@router.delete("/{supplier_product_id}/images/{image_id}")
def delete_supplier_product_image(
    supplier_product_id: UUID,
    image_id: UUID,
    user=Depends(get_current_user),
):
    product = verify_owned_product(supplier_product_id, user)

    # Verify the image belongs to the supplier's product.
    try:
        image_result = (
            supabase.table("supplier_product_images")
            .select("id,storage_path")
            .eq("id", str(image_id))
            .eq("supplier_product_id", product["id"])
            .limit(1)
            .execute()
        )
    except Exception:
        logger.exception("Unable to verify image before deletion")
        raise HTTPException(
            status_code=500,
            detail="Unable to verify product image.",
        )

    if not image_result.data:
        raise HTTPException(
            status_code=404,
            detail="Image not found for this product.",
        )

    # PostgreSQL atomically deletes the image record,
    # reassigns the primary image and creates a cleanup job.
    try:
        result = supabase.rpc(
            "delete_supplier_product_image",
            {
                "p_supplier_product_id": product["id"],
                "p_image_id": str(image_id),
            },
        ).execute()

        storage_path = result.data

        if not isinstance(storage_path, str) or not storage_path:
            raise RuntimeError(
                "Database deletion returned no storage path."
            )

    except Exception:
        logger.exception("Database image deletion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to delete product image record.",
        )

    # Remove the Storage object and verify the result.
    from datetime import datetime, timezone

    storage_deleted = False
    storage_error = None

    try:
        removal_result = supabase.storage.from_(BUCKET).remove(
            [storage_path]
        )

        if isinstance(removal_result, dict):
            if removal_result.get("error"):
                raise RuntimeError(str(removal_result["error"]))

            status_code = removal_result.get("statusCode")
            if status_code and int(status_code) >= 400:
                raise RuntimeError(str(removal_result))

        # Verify that the object no longer exists.
        try:
            supabase.storage.from_(BUCKET).info(storage_path)

        except Exception as exc:
            error_text = str(exc).lower()

            if (
                "not found" in error_text
                or "not_found" in error_text
                or "404" in error_text
            ):
                storage_deleted = True
            else:
                raise

        else:
            raise RuntimeError(
                "Storage object still exists after deletion."
            )

    except Exception as exc:
        storage_error = exc

    now = datetime.now(timezone.utc).isoformat()

    if storage_deleted:
        update_data = {
            "status": "completed",
            "attempts": 1,
            "last_error": None,
            "updated_at": now,
            "completed_at": now,
        }
    else:
        update_data = {
            "status": "failed",
            "attempts": 1,
            "last_error": str(storage_error)[:1000],
            "updated_at": now,
            "completed_at": None,
        }

    try:
        update_result = (
            supabase.table("storage_cleanup_jobs")
            .update(update_data)
            .eq("bucket_name", BUCKET)
            .eq("storage_path", storage_path)
            .select("id,status,attempts")
            .execute()
        )

        if not update_result.data or len(update_result.data) != 1:
            raise RuntimeError(
                "Cleanup status update did not affect exactly one row."
            )

        if update_result.data[0]["status"] != update_data["status"]:
            raise RuntimeError(
                "Cleanup status does not match expected value."
            )

    except Exception:
        logger.exception(
            "Unable to update cleanup job: %s",
            storage_path,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Image record deleted, but cleanup status "
                "could not be confirmed."
            ),
        )

    if not storage_deleted:
        logger.error(
            "Storage cleanup failed for %s: %s",
            storage_path,
            storage_error,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Image record deleted, but Storage cleanup "
                "failed. Retry is required."
            ),
        )

    return {
        "success": True,
        "message": "Product image deleted successfully.",
        "data": {
            "id": str(image_id),
            "supplier_product_id": product["id"],
            "storage_deleted": True,
            "cleanup_status": "completed",
        },
    }
