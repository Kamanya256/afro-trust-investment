#!/usr/bin/env python3

from pathlib import Path
from datetime import datetime
import shutil
import ast
import os

os.umask(0o077)

ROOT = Path.home() / "Desktop/afro-trust-investments"

BACKUP = (
    Path.home()
    / "afro-trust-secure-backups"
    / ("063b-" + datetime.now().strftime(
        "%Y%m%d-%H%M%S-%f"
    ))
)

print("=" * 65)
print("AFRO TRUST REAL ESTATE")
print("PHASE 063B - PROPERTY MEDIA MODERNIZATION")
print("=" * 65)

media = ROOT / "backend/app/routes/media.py"
frontend = ROOT / "frontend/src/pages/AddPropertyPage.jsx"

def replace_once(source, old, new):
    if source.count(old) != 1:
        raise RuntimeError(
            "Source anchor missing or duplicated: "
            + old[:100]
        )
    return source.replace(old, new, 1)

backend_source = media.read_text()
frontend_source = frontend.read_text()

if "AFRO_PROPERTY_MEDIA_063B" in backend_source:
    raise SystemExit("Phase 063B already installed.")

backend_source = replace_once(
    backend_source,
    "import mimetypes",
    """# AFRO_PROPERTY_MEDIA_063B
import mimetypes
import io
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool"""
)

backend_source = replace_once(
    backend_source,
    "content = await file.read()",
    "content = await file.read(MAX_FILE_SIZE + 1)"
)

start = backend_source.index(
    "    extension = ALLOWED_TYPES.get(content_type)"
)

end = backend_source.index(
    "    storage_path = (",
    start
)

backend_source = (
    backend_source[:start]
    + '''    def optimize_image(raw):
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

'''
    + backend_source[end:]
)

backend_source = replace_once(
    backend_source,
    '"alt_text": file.filename,',
    '"alt_text": "Property photograph",'
)

frontend_source = replace_once(
    frontend_source,
    'if (!file.type.startsWith("image/")) {',
    '''if (![
          "image/jpeg",
          "image/png",
          "image/webp"
        ].includes(file.type)) {'''
)

start = frontend_source.index(
    "      /*\n       * Upload concurrently"
)

end = frontend_source.index(
    "      const refreshed =",
    start
)

frontend_source = (
    frontend_source[:start]
    + '''      // AFRO_PROPERTY_MEDIA_063B
      // Sequential uploads preserve the intended order.
      const uploaded = [];

      for (const file of files) {
        const result = await api.uploadPropertyImage(
          createdProperty.id,
          file
        );

        if (result.data) {
          uploaded.push(result.data);
        }

        setSuccess(
          `Uploaded ${uploaded.length} of ${files.length} photographs.`
        );
      }

'''
    + frontend_source[end:]
)

frontend_source = replace_once(
    frontend_source,
    "JPG, PNG or WebP • maximum 10 MB each",
    "JPG, PNG or WebP • 10 MB each • Automatically optimized"
)

frontend_source = replace_once(
    frontend_source,
    "Uploading to Afro Trust property media...",
    "Optimizing and uploading your property photographs..."
)

ast.parse(backend_source)

changes = {
    media: backend_source,
    frontend: frontend_source,
}

for path in changes:
    destination = BACKUP / path.relative_to(ROOT)
    destination.parent.mkdir(
        parents=True,
        exist_ok=True
    )
    shutil.copy2(path, destination)

try:
    for path, content in changes.items():
        path.write_text(content, encoding="utf-8")
        print("UPDATED:", path.relative_to(ROOT))

except Exception:
    for path in changes:
        shutil.copy2(
            BACKUP / path.relative_to(ROOT),
            path
        )
    raise

print("\nPASS: Property media patch installed")
print("Files updated:", len(changes))
print("Backup:", BACKUP)
print("Existing database records preserved.")
print("Existing authentication files untouched.")
