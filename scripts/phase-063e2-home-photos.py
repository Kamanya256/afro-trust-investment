#!/usr/bin/env python3

from pathlib import Path
from datetime import datetime
from PIL import Image, ImageOps
from io import BytesIO
import shutil
import os

os.umask(0o077)

ROOT = Path.home() / "Desktop/afro-trust-investments"

SOURCE = Path.home() / "Downloads/Afro-Trust-Homepage-Photos"

TARGET = ROOT / "frontend/public/home-covers"

BACKUP = (
    Path.home()
    / "afro-trust-secure-backups"
    / datetime.now().strftime("063e2-%Y%m%d-%H%M%S-%f")
)

SOURCE.mkdir(parents=True, exist_ok=True)
TARGET.mkdir(parents=True, exist_ok=True)

Image.MAX_IMAGE_PIXELS = 64000000

categories = {
    "house": "Modern residential house",
    "apartment": "Contemporary apartments",
    "land": "Development land",
    "commercial-property": "Commercial buildings",
    "shop": "Retail premises",
    "office": "Corporate offices",
    "warehouse": "Logistics warehouse",
    "farm": "Agricultural farmland",
    "industrial-property": "Manufacturing facilities",
    "holiday-property": "Holiday villas",
    "institutional-property": "Institutional buildings",
}

sections = {
    "property-discovery": "Residential neighbourhood",
    "marketplace": "Construction and commercial marketplace",
    "consultancy": "Professional business consultation",
    "research": "Investment and economic research",
    "business": "African business entrepreneurs",
    "suppliers": "Building materials and equipment",
    "professionals": "Engineers and architects",
    "brokers": "Real estate professionals",
    "construction": "Modern construction projects",
    "management": "Managed residential estates",
    "contact": "Professional corporate environment",
}

services = {
    f"service-{i}": f"Service card photograph {i}"
    for i in range(1, 13)
}

required = {**categories, **sections, **services}

extensions = {
    ".jpg", ".jpeg", ".png", ".webp",
    ".bmp", ".tiff", ".avif"
}

print("=" * 60)
print("AFRO TRUST INVESTMENTS")
print("PHASE 063E.2 - HOMEPAGE PHOTOGRAPHY")
print("=" * 60)

guide = SOURCE / "PHOTO-GUIDE.txt"

guide.write_text(
    "\n".join(
        f"{name}.jpg - {description}"
        for name, description in required.items()
    ),
    encoding="utf-8"
)

installed = 0
missing = []
failed = []

for name, description in required.items():

    destination = TARGET / f"{name}.webp"

    candidates = [
        path for path in SOURCE.iterdir()
        if path.is_file()
        and path.stem.lower() == name
        and path.suffix.lower() in extensions
    ]

    if not candidates:
        if destination.exists():
            print("EXISTS:", destination.name)
        else:
            missing.append(name)
        continue

    if len(candidates) > 1:
        failed.append(
            (name, "Multiple source photographs with same name")
        )
        continue

    original = candidates[0]

    try:
        with Image.open(original) as image:

            image = ImageOps.exif_transpose(image)

            if image.width * image.height > 64000000:
                raise ValueError("Image exceeds safety dimensions")

            image = image.convert("RGB")

            size = (
                (800, 600)
                if name in categories or name in services
                else (1200, 675)
            )

            image = ImageOps.fit(
                image,
                size,
                method=Image.Resampling.LANCZOS
            )

            for quality in (88, 84, 80, 76, 72):

                buffer = BytesIO()

                image.save(
                    buffer,
                    format="WEBP",
                    quality=quality,
                    method=4
                )

                if buffer.tell() <= 250 * 1024:
                    break

            data = buffer.getvalue()

        if destination.exists():
            BACKUP.mkdir(parents=True, exist_ok=True)
            shutil.copy2(destination, BACKUP / destination.name)

        temporary = destination.with_suffix(".tmp")
        temporary.write_bytes(data)
        temporary.chmod(0o644)
        temporary.replace(destination)

        installed += 1

        print(
            "INSTALLED:",
            destination.name,
            f"{len(data) / 1024:.1f} KB"
        )

    except Exception as error:
        failed.append((name, str(error)))

print("\n=== INSTALLATION SUMMARY ===")

print("New photographs installed:", installed)
print("Missing photographs:", len(missing))
print("Failed photographs:", len(failed))

for name in missing:
    print("MISSING:", name)

for name, error in failed:
    print("FAILED:", name, error)

print("\nPhotograph collection folder:", SOURCE)
print("Website photograph directory:", TARGET)
print("Photograph naming guide:", guide)

if BACKUP.exists():
    print("Backup:", BACKUP)

if not missing and not failed:
    print("PASS: All configured image files available.")
else:
    print("PARTIAL: Additional photographs required.")
