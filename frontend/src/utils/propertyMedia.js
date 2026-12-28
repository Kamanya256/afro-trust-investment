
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
