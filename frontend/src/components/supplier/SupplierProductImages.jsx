import { useEffect, useRef, useState } from "react";
import { api } from "../../services/api";

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function SupplierProductImages({ product }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);

  async function loadImages() {
    const response = await api.supplierProductImages(product.id);
    setImages(response.data || []);
  }

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setImages([]);

    api.supplierProductImages(product.id)
      .then((response) => {
        if (active) setImages(response.data || []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load photographs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [product.id]);

  async function uploadImage(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please select a JPG, PNG or WebP photograph.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("The photograph must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    if (images.length >= MAX_IMAGES) {
      setError("A product can have a maximum of five photographs.");
      event.target.value = "";
      return;
    }

    setBusy(true);

    try {
      await api.uploadSupplierProductImage(product.id, file);
      await loadImages();
      setMessage("Photograph uploaded successfully.");
    } catch (err) {
      setError(err.message || "Photograph upload failed.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function setPrimary(imageId) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.setSupplierProductPrimaryImage(product.id, imageId);
      await loadImages();
      setMessage("Primary photograph updated.");
    } catch (err) {
      setError(err.message || "Unable to update primary photograph.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteImage(imageId) {
    if (!window.confirm("Delete this photograph permanently?")) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.deleteSupplierProductImage(product.id, imageId);
      await loadImages();
      setMessage("Photograph deleted successfully.");
    } catch (err) {
      // Refresh because the database record may already have been deleted
      // even if Storage cleanup failed.
      try {
        await loadImages();
      } catch {
        // Preserve the original deletion error.
      }

      setError(err.message || "Unable to delete photograph.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      style={{
        padding: 20,
        marginTop: 12,
        marginBottom: 18,
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        background: "#f8fafc",
      }}
    >
      <h3 style={{ marginTop: 0 }}>
        Photographs — {product.product_name || "Product"}
      </h3>

      <p style={{ color: "#64748b" }}>
        {images.length} of {MAX_IMAGES} photographs uploaded.
        JPG, PNG or WebP. Maximum 5 MB each.
      </p>

      {error && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: "#166534" }}>
          {message}
        </p>
      )}

      {loading ? (
        <p>Loading photographs...</p>
      ) : (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={uploadImage}
            disabled={busy || images.length >= MAX_IMAGES}
            style={{ display: "none" }}
          />

          <button
            type="button"
            disabled={busy || images.length >= MAX_IMAGES}
            onClick={() => inputRef.current?.click()}
            style={{
              padding: "10px 16px",
              border: 0,
              borderRadius: 8,
              background: "#ea580c",
              color: "#fff",
              cursor: busy ? "wait" : "pointer",
              opacity: busy || images.length >= MAX_IMAGES ? 0.6 : 1,
            }}
          >
            {busy ? "Please wait..." : "+ Upload Photograph"}
          </button>

          {images.length === 0 ? (
            <p style={{ marginTop: 18 }}>
              No photographs uploaded for this product.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fill, minmax(180px, 1fr))",
                gap: 16,
                marginTop: 20,
              }}
            >
              {images.map((image) => (
                <div
                  key={image.id}
                  style={{
                    background: "#fff",
                    border: image.is_primary
                      ? "2px solid #16a34a"
                      : "1px solid #e2e8f0",
                    borderRadius: 10,
                    padding: 10,
                  }}
                >
                  <img
                    src={image.public_url}
                    alt={product.product_name || "Product photograph"}
                    style={{
                      width: "100%",
                      height: 145,
                      objectFit: "cover",
                      borderRadius: 6,
                    }}
                  />

                  {image.is_primary && (
                    <p style={{ color: "#166534", fontWeight: 700 }}>
                      ★ Primary Photograph
                    </p>
                  )}

                  {!image.is_primary && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setPrimary(image.id)}
                      style={{ marginTop: 10, marginRight: 8 }}
                    >
                      Set as Primary
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteImage(image.id)}
                    style={{
                      marginTop: 10,
                      color: "#b91c1c",
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
