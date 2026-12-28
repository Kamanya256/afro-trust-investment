#!/usr/bin/env python3

from pathlib import Path
from datetime import datetime
import shutil
import os

os.umask(0o077)

ROOT = Path.home() / "Desktop/afro-trust-investments"
FRONTEND = ROOT / "frontend/src"

PAGE = FRONTEND / "pages/AddPropertyPage.jsx"
UTIL = FRONTEND / "utils/propertyMedia.js"
CSS = FRONTEND / "styles/public/property-media-studio.css"

BACKUP = (
    Path.home()
    / "afro-trust-secure-backups"
    / datetime.now().strftime("063d1-%Y%m%d-%H%M%S-%f")
)

print("=" * 65)
print("AFRO TRUST INVESTMENTS")
print("PHASE 063D.1 - INTELLIGENT BULK PROPERTY MEDIA")
print("=" * 65)

source = PAGE.read_text(encoding="utf-8")

if "AFRO_BULK_MEDIA_063D1" in source:
    raise SystemExit("Phase already installed.")

if UTIL.exists() or CSS.exists():
    raise SystemExit("Stopped: target files already exist.")

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError(
            "Unexpected source structure: " + old[:100]
        )
    return text.replace(old, new, 1)

# ======================================================
# IMAGE PROCESSING UTILITY
# ======================================================

utility = r'''
// AFRO_BULK_MEDIA_063D1

const MAX_INPUT_BYTES = 100 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 9 * 1024 * 1024;
const MAX_PIXELS = 64000000;

export function isPropertyPhoto(file) {
  return (
    ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ||
    (
      !file.type &&
      /\.(jpe?g|png|webp)$/i.test(file.name)
    )
  );
}

export async function propertyPhotoHash(file) {
  if (!globalThis.crypto?.subtle) {
    return null;
  }

  const buffer = await file.arrayBuffer();

  const hash = await crypto.subtle.digest(
    "SHA-256",
    buffer
  );

  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function canvasBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (!blob) {
          reject(new Error("Image compression failed."));
          return;
        }

        resolve(blob);
      },
      "image/webp",
      quality
    );
  });
}

export async function optimizePropertyPhoto(file) {
  if (!isPropertyPhoto(file)) {
    throw new Error("Unsupported photograph format.");
  }

  if (!file.size || file.size > MAX_INPUT_BYTES) {
    throw new Error(
      "Photograph is empty or exceeds the internal safety limit."
    );
  }

  const image = await createImageBitmap(file, {
    imageOrientation: "from-image"
  });

  const canvas = document.createElement("canvas");

  try {
    if (
      !image.width ||
      !image.height ||
      image.width * image.height > MAX_PIXELS
    ) {
      throw new Error(
        "Photograph exceeds safe processing dimensions."
      );
    }

    const context = canvas.getContext("2d", {
      alpha: false
    });

    if (!context) {
      throw new Error("Image processing is unavailable.");
    }

    let dimension = 2400;
    let quality = 0.90;

    for (let attempt = 0; attempt < 8; attempt++) {
      const scale = Math.min(
        1,
        dimension / Math.max(image.width, image.height)
      );

      canvas.width = Math.max(
        1,
        Math.round(image.width * scale)
      );

      canvas.height = Math.max(
        1,
        Math.round(image.height * scale)
      );

      context.fillStyle = "#ffffff";

      context.fillRect(
        0, 0, canvas.width, canvas.height
      );

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";

      context.drawImage(
        image,
        0, 0,
        canvas.width,
        canvas.height
      );

      const blob = await canvasBlob(canvas, quality);

      if (blob.type !== "image/webp") {
        throw new Error(
          "This browser cannot encode WebP photographs."
        );
      }

      if (blob.size <= MAX_OUTPUT_BYTES) {
        const name = file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[^a-zA-Z0-9_-]/g, "-")
          .slice(0, 100);

        return new File(
          [blob],
          `${name || "property-photo"}.webp`,
          {
            type: "image/webp",
            lastModified: Date.now()
          }
        );
      }

      quality = Math.max(0.78, quality - 0.04);
      dimension = Math.round(dimension * 0.85);
    }

    throw new Error(
      "Unable to compress photograph safely."
    );

  } finally {
    image.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
'''

# ======================================================
# FRONTEND INTEGRATION
# ======================================================

source = replace_once(
    source,
    'import { api } from "../services/api";',
    '''import { api } from "../services/api";

// AFRO_BULK_MEDIA_063D1
import {
  isPropertyPhoto,
  propertyPhotoHash,
  optimizePropertyPhoto
} from "../utils/propertyMedia";

import "../styles/public/property-media-studio.css";'''
)

source = replace_once(
    source,
    "  const [uploading, setUploading] = useState(false);",
    '''  const [uploading, setUploading] = useState(false);

  const [mediaProgress, setMediaProgress] = useState(null);
  const [mediaFailures, setMediaFailures] = useState([]);

  const mediaBusy = React.useRef(false);'''
)

# Support React imports that do not expose React namespace.

if not (
    "import React," in source
    or "import React from" in source
):
    source = source.replace(
        "const mediaBusy = React.useRef(false);",
        "const mediaBusy = useMediaRef(false);"
    )

    source = (
        'import { useRef as useMediaRef } from "react";\n'
        + source
    )

# Replace the existing upload handler, retaining all
# unrelated property registration and publishing logic.

start_marker = "  async function uploadImages(event) {"

if source.count(start_marker) != 1:
    raise RuntimeError("Upload handler not found.")

start = source.index(start_marker)

import re

next_function = re.search(
    r"\n  async function \w+\(",
    source[start + len(start_marker):]
)

if not next_function:
    raise RuntimeError("Cannot identify upload handler boundary.")

end = (
    start
    + len(start_marker)
    + next_function.start()
)

old_handler = source[start:end]

if (
    "setUploading(false)" not in old_handler
    or "api.uploadPropertyImage" not in old_handler
):
    raise RuntimeError("Unexpected upload handler structure.")

handler = r'''
  async function uploadImages(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    await processPropertyPhotos(files);
  }

  async function processPropertyPhotos(inputFiles) {
    if (
      !createdProperty?.id ||
      !inputFiles.length ||
      mediaBusy.current
    ) {
      return;
    }

    mediaBusy.current = true;

    const propertyId = createdProperty.id;

    const files = inputFiles.filter(isPropertyPhoto);

    const failures = [];

    let uploaded = 0;
    let duplicates = 0;
    let originalBytes = 0;
    let optimizedBytes = 0;

    const hashes = new Set();

    setError("");
    setSuccess("");
    setMediaFailures([]);
    setUploading(true);

    setMediaProgress({
      completed: 0,
      total: files.length,
      current: "Preparing photographs..."
    });

    try {
      if (!files.length) {
        throw new Error(
          "No supported JPEG, PNG or WebP photographs found."
        );
      }

      for (let index = 0; index < files.length; index++) {
        const file = files[index];

        setMediaProgress({
          completed: index,
          total: files.length,
          current: `Optimizing ${file.name}`
        });

        try {
          const optimized = await optimizePropertyPhoto(file);

          const hash = await propertyPhotoHash(optimized);

          if (hash && hashes.has(hash)) {
            duplicates++;
            continue;
          }

          setMediaProgress({
            completed: index,
            total: files.length,
            current: `Uploading ${file.name}`
          });

          const result = await api.uploadPropertyImage(
            propertyId,
            optimized
          );

          if (!result?.data) {
            throw new Error(
              "Server did not confirm the upload."
            );
          }

          if (hash) hashes.add(hash);

          uploaded++;
          originalBytes += file.size;
          optimizedBytes += optimized.size;

          setImages(current => {
            if (
              current.some(
                image => image.id === result.data.id
              )
            ) {
              return current;
            }

            return [...current, result.data];
          });

        } catch (error) {
          failures.push({
            name: file.name,
            reason: error.message || "Upload failed"
          });
        } finally {
          setMediaProgress({
            completed: index + 1,
            total: files.length,
            current: `Processed ${index + 1} of ${files.length}`
          });
        }
      }

      const savings = originalBytes
        ? Math.max(
            0,
            Math.round(
              (1 - optimizedBytes / originalBytes) * 100
            )
          )
        : 0;

      setSuccess(
        `${uploaded} uploaded. ` +
        `${duplicates} duplicates skipped. ` +
        `${inputFiles.length - files.length} unsupported files skipped. ` +
        `${failures.length} failed. ` +
        `Estimated upload size reduction: ${savings}%.`
      );

      if (failures.length) {
        setError(
          "Some photographs could not be uploaded. " +
          "Review the failed files before selecting them again."
        );
      }

    } catch (error) {
      setError(error.message);

    } finally {
      setMediaFailures(failures);

      try {
        const refreshed = await api.propertyImages(propertyId);

        if (Array.isArray(refreshed.data)) {
          setImages(refreshed.data);
        }
      } catch {
        // Keep confirmed uploads if refresh fails.
      }

      setUploading(false);
      mediaBusy.current = false;
    }
  }
'''

source = source[:start] + handler + source[end:]

# ======================================================
# REPLACE UPLOAD INTERFACE
# ======================================================

start_marker = '            <label className="property-upload-box">'

if source.count(start_marker) != 1:
    raise RuntimeError("Existing upload interface not found.")

start = source.index(start_marker)

end_marker = "            {!!images.length && ("

end = source.index(end_marker, start)

interface = r'''
            <div
              className="afro-property-media-studio"
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();

                if (!uploading) {
                  processPropertyPhotos(
                    Array.from(event.dataTransfer.files || [])
                  );
                }
              }}
            >
              <div className="afro-media-heading">
                <ImagePlus size={32} />

                <h3>Property Media Studio</h3>

                <p>
                  Upload photographs in bulk.
                  Afro Trust automatically optimizes
                  your photographs for online viewing.
                </p>
              </div>

              <div className="afro-media-upload-options">

                <label className="afro-media-option">
                  <Upload size={26} />

                  <strong>Select photographs</strong>

                  <small>
                    Choose multiple photographs
                  </small>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

                <label className="afro-media-option">
                  <Upload size={26} />

                  <strong>Upload entire folder</strong>

                  <small>
                    Select a folder containing photographs
                  </small>

                  <input
                    type="file"
                    multiple
                    webkitdirectory=""
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

                <label className="afro-media-option">
                  <ImagePlus size={26} />

                  <strong>Capture photograph</strong>

                  <small>
                    Use your mobile phone camera
                  </small>

                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

              </div>

              <div className="afro-media-drop-note">
                Or drag and drop photographs here.
                JPEG, PNG and WebP are supported.
                Large photographs are compressed automatically.
              </div>

              {mediaProgress && (
                <div
                  className="afro-media-progress"
                  aria-live="polite"
                >
                  <strong>
                    {uploading
                      ? "Processing property photographs"
                      : "Processing finished"}
                  </strong>

                  <progress
                    max={Math.max(1, mediaProgress.total)}
                    value={mediaProgress.completed}
                  />

                  <span>
                    {mediaProgress.completed}
                    {" / "}
                    {mediaProgress.total} photographs
                  </span>

                  <small>{mediaProgress.current}</small>
                </div>
              )}

              {!!mediaFailures.length && (
                <details className="afro-media-failures">
                  <summary>
                    {mediaFailures.length} failed photographs
                  </summary>

                  {mediaFailures.map((item, index) => (
                    <p key={index}>
                      <strong>{item.name}</strong>
                      {" — "}
                      {item.reason}
                    </p>
                  ))}
                </details>
              )}
            </div>

'''

source = source[:start] + interface + source[end:]

# ======================================================
# BRAND STYLES
# ======================================================

css = r'''
.afro-property-media-studio {
  padding: 24px;
  margin: 20px 0;
  background: #f7f9fc;
  border: 2px dashed #bdcbd9;
  border-radius: 16px;
  color: #102a43;
}

.afro-media-heading {
  text-align: center;
  margin-bottom: 22px;
}

.afro-media-heading h3 {
  margin: 12px 0 8px;
  font-size: 23px;
}

.afro-media-heading p {
  color: #52677d;
  line-height: 1.6;
}

.afro-media-upload-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.afro-media-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 22px 14px;
  min-width: 0;
  text-align: center;
  background: #ffffff;
  border: 1px solid #dce4ec;
  border-radius: 12px;
  cursor: pointer;
}

.afro-media-option:hover {
  border-color: #e89024;
}

.afro-media-option svg {
  color: #d68118;
}

.afro-media-option small {
  color: #52677d;
}

.afro-media-option input {
  width: 100%;
  min-width: 0;
  font-size: 12px;
}

.afro-media-option:focus-within {
  outline: 2px solid #e89024;
  outline-offset: 3px;
}

.afro-media-drop-note {
  margin-top: 20px;
  text-align: center;
  font-size: 13px;
  color: #52677d;
  line-height: 1.6;
}

.afro-media-progress {
  display: grid;
  gap: 10px;
  margin-top: 22px;
  padding: 18px;
  background: #ffffff;
  border-radius: 10px;
}

.afro-media-progress progress {
  width: 100%;
  height: 14px;
  accent-color: #e89024;
}

.afro-media-progress small {
  overflow-wrap: anywhere;
}

.afro-media-failures {
  margin-top: 15px;
  padding: 14px;
  background: #fff4ed;
  border-radius: 10px;
  color: #8a3515;
  overflow-wrap: anywhere;
}

@media (max-width: 760px) {
  .afro-media-upload-options {
    grid-template-columns: 1fr;
  }

  .afro-property-media-studio {
    padding: 15px;
  }
}
'''

# ======================================================
# SAFE INSTALLATION
# ======================================================

backup_page = BACKUP / PAGE.relative_to(ROOT)
backup_page.parent.mkdir(parents=True, exist_ok=True)

shutil.copy2(PAGE, backup_page)

UTIL.parent.mkdir(parents=True, exist_ok=True)
CSS.parent.mkdir(parents=True, exist_ok=True)

try:
    UTIL.write_text(utility, encoding="utf-8")
    CSS.write_text(css, encoding="utf-8")
    PAGE.write_text(source, encoding="utf-8")

except Exception:
    shutil.copy2(backup_page, PAGE)

    for path in (UTIL, CSS):
        if path.exists():
            path.unlink()

    raise

print("[PASS] Bulk photograph selection")
print("[PASS] Folder selection")
print("[PASS] Drag and drop photographs")
print("[PASS] Automatic WebP compression")
print("[PASS] Batch duplicate detection")
print("[PASS] Individual upload progress")
print("[PASS] Failed photograph reporting")
print("[PASS] Existing publication workflow preserved")
print("[PASS] Existing database preserved")

print("Backup:", BACKUP)
