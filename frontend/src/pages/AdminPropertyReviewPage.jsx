import AdminPropertyActions from "../components/AdminPropertyActions";
// AFRO_ADMIN_PROPERTY_063E3
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import { api } from "../services/api";
import "../styles/admin/admin-layout.css";
import "../styles/admin/property-review.css";

function Detail({ label, value }) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return (
    <div className="admin-detail">
      <span>{label}</span>
      <strong>{String(value)}</strong>
    </div>
  );
}

export default function AdminPropertyReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [selectedImage, setSelectedImage] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [uploading, setUploading] = useState(false);

  async function loadProperty() {
    try {
      setError("");

      const response = await api.adminProperty(id);
      setData(response.data);

      const row = response.data?.property || {};
      setEditForm({
        title: row.title || "",
        description: row.description || "",
        price: row.price ?? "",
        currency: row.currency || "UGX",
        bedrooms: row.bedrooms ?? "",
        bathrooms: row.bathrooms ?? "",
        toilets: row.toilets ?? "",
        parking_spaces: row.parking_spaces ?? "",
        land_size: row.land_size ?? "",
        land_unit: row.land_unit || "",
        building_size: row.building_size ?? "",
        building_unit: row.building_unit || "",
        neighborhood: row.neighborhood || "",
        landmark: row.landmark || "",
        address_text: row.address_text || "",
        whatsapp_number: row.whatsapp_number || "",
        contact_phone: row.contact_phone || "",
      });

      const images = response.data?.images || [];

      if (images.length) {
        const cover =
          images.find((image) => image.is_cover) || images[0];

        setSelectedImage(cover.image_url);
      }
    } catch (err) {
      setError(err.message || "Could not load property.");
    }
  }

  useEffect(() => {
    loadProperty();
  }, [id]);

  async function runAction(action) {
    try {
      setWorking(true);
      setError("");
      setMessage("");

      if (
        (action === "reject" || action === "return") &&
        !reason.trim()
      ) {
        throw new Error(
          "Please enter a reason before continuing."
        );
      }

      const payload = {
        reason: reason.trim() || null,
        notes: notes.trim() || null,
      };

      let response;

      if (action === "approve") {
        response = await api.approveProperty(id, payload);
      }

      if (action === "reject") {
        response = await api.rejectProperty(id, payload);
      }

      if (action === "return") {
        response = await api.returnProperty(id, payload);
      }

      if (action === "feature") {
        response = await api.featureProperty(id, payload);
      }

      if (action === "unfeature") {
        response = await api.unfeatureProperty(id, payload);
      }

      if (action === "unpublish") {
        response = await api.unpublishProperty(id, payload);
      }

      setMessage(response?.message || "Action completed.");
      setReason("");
      setNotes("");

      await loadProperty();
    } catch (err) {
      setError(err.message || "Action failed.");
    } finally {
      setWorking(false);
    }
  }


  function changeEdit(field, value) {
    setEditForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function editPayload() {
    const numericFields = new Set([
      "price",
      "bedrooms",
      "bathrooms",
      "toilets",
      "parking_spaces",
      "land_size",
      "building_size",
    ]);

    const payload = {};

    Object.entries(editForm).forEach(([key, value]) => {
      if (value === "") return;

      if (numericFields.has(key)) {
        payload[key] = Number(value);
      } else {
        payload[key] = value;
      }
    });

    return payload;
  }

  async function saveInternalProperty() {
    try {
      setWorking(true);
      setError("");
      setMessage("");

      const result = await api.updateAdminProperty(
        id,
        editPayload()
      );

      setMessage(
        result.message || "Property updated successfully."
      );
      setEditing(false);
      await loadProperty();
    } catch (err) {
      setError(err.message || "Could not update property.");
    } finally {
      setWorking(false);
    }
  }

  async function uploadAdminImages(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";

    if (!files.length) return;

    try {
      setUploading(true);
      setError("");
      setMessage("");

      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          throw new Error(
            `${file.name} is not an image file.`
          );
        }

        if (file.size > 10 * 1024 * 1024) {
          throw new Error(
            `${file.name} is larger than 10 MB.`
          );
        }
      }

      for (let index = 0; index < files.length; index += 4) {
        const batch = files.slice(index, index + 4);

        await Promise.all(
          batch.map((file) =>
            api.uploadPropertyImage(id, file)
          )
        );
      }

      setMessage("Property photos uploaded.");
      await loadProperty();
    } catch (err) {
      setError(err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function makeCover(imageId) {
    try {
      setWorking(true);
      setError("");
      await api.setPropertyCover(id, imageId);
      setMessage("Cover photo updated.");
      await loadProperty();
    } catch (err) {
      setError(err.message || "Could not change cover.");
    } finally {
      setWorking(false);
    }
  }

  async function removeImage(image) {
    if (
      !window.confirm(
        "Delete this property photo permanently?"
      )
    ) {
      return;
    }

    try {
      setWorking(true);
      setError("");
      await api.deletePropertyImage(id, image.id);
      setMessage("Property photo deleted.");
      await loadProperty();
    } catch (err) {
      setError(err.message || "Could not delete photo.");
    } finally {
      setWorking(false);
    }
  }

  async function publishInternalProperty() {
    try {
      setWorking(true);
      setError("");
      const result = await api.publishAdminProperty(id);
      setMessage(result.message || "Property published.");
      await loadProperty();
    } catch (err) {
      setError(err.message || "Could not publish property.");
    } finally {
      setWorking(false);
    }
  }

  async function deleteInternalProperty() {
    const title = data?.property?.title || "this property";

    const confirmed = window.confirm(
      `Permanently delete "${title}"?\n\n` +
      "The listing and its property photos will be removed. " +
      "This action cannot be undone."
    );

    if (!confirmed) return;

    const typed = window.prompt(
      'Type DELETE to confirm permanent deletion.'
    );

    if (typed !== "DELETE") {
      setError("Property deletion cancelled.");
      return;
    }

    try {
      setWorking(true);
      setError("");

      await api.deleteAdminProperty(id);

      navigate("/admin/properties", {
        replace: true,
      });
    } catch (err) {
      setError(err.message || "Could not delete property.");
      setWorking(false);
    }
  }


  if (!data) {
    return (
      <div className="admin-review-loading">
        {error || "Loading property review..."}
      </div>
    );
  }

  const property = data.property;
  const supplier = data.supplier;
  const history = data.moderation_history || [];

  return (
    <div className="admin-review-page">
      <AdminPropertyActions />
      <header className="admin-review-header">
        <div>
          <Link to="/admin/properties">
            ← Back to properties
          </Link>

          <p className="admin-eyebrow">
            {property.listing_source === "afro_trust"
              ? "PROPERTY MANAGEMENT"
              : "PROPERTY REVIEW"}
          </p>
          <h1>{property.title}</h1>

          <div className="admin-review-statuses">
            <span
              className={`admin-status ${property.verification_status}`}
            >
              {property.verification_status}
            </span>

            <span>
              {property.is_published
                ? "Published"
                : "Not published"}
            </span>

            {property.is_featured && <span>Featured</span>}
          </div>
        </div>

        <Link className="admin-home-link" to="/">
          Public website
        </Link>
      </header>

      {error && (
        <div className="admin-alert admin-alert-error">
          {error}
        </div>
      )}

      {message && (
        <div className="admin-alert admin-alert-success">
          {message}
        </div>
      )}

      <div className="admin-review-layout">
        <div>
          <section className="admin-gallery">
            <div className="admin-gallery-main">
              {selectedImage ? (
                <img
                  src={selectedImage}
                  alt={property.title}
                />
              ) : (
                <div>No property images uploaded.</div>
              )}
            </div>

            <div className="admin-gallery-thumbs">
              {data.images.map((image) => (
                <button
                  type="button"
                  key={image.id}
                  className={
                    selectedImage === image.image_url
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    setSelectedImage(image.image_url)
                  }
                >
                  <img
                    src={image.image_url}
                    alt={property.title}
                  />
                </button>
              ))}
            </div>
          </section>

          <section className="admin-review-card">
            <h2>Property information</h2>

            <div className="admin-detail-grid">
              <Detail
                label="Price"
                value={`${property.currency} ${Number(
                  property.price || 0
                ).toLocaleString()}`}
              />
              <Detail
                label="Listing source"
                value={property.listing_source}
              />
              <Detail
                label="Bedrooms"
                value={property.bedrooms}
              />
              <Detail
                label="Bathrooms"
                value={property.bathrooms}
              />
              <Detail
                label="Toilets"
                value={property.toilets}
              />
              <Detail
                label="Parking"
                value={property.parking_spaces}
              />
              <Detail
                label="Land size"
                value={
                  property.land_size
                    ? `${property.land_size} ${
                        property.land_unit || ""
                      }`
                    : null
                }
              />
              <Detail
                label="Building size"
                value={
                  property.building_size
                    ? `${property.building_size} ${
                        property.building_unit || ""
                      }`
                    : null
                }
              />
              <Detail
                label="Neighborhood"
                value={property.neighborhood}
              />
              <Detail
                label="Landmark"
                value={property.landmark}
              />
              <Detail
                label="Address"
                value={property.address_text}
              />
            </div>

            {property.description && (
              <div className="admin-description">
                <h3>Description</h3>
                <p>{property.description}</p>
              </div>
            )}
          </section>

          {property.listing_source === "afro_trust" &&
            editing && (
            <section className="admin-review-card property-editor">
              <div className="property-editor-heading">
                <div>
                  <p className="admin-eyebrow">
                    EDIT PROPERTY
                  </p>
                  <h2>Property details</h2>
                </div>

                <button
                  type="button"
                  className="admin-home-link"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
              </div>

              <div className="property-edit-grid">
                <label>
                  Property title
                  <input
                    value={editForm.title}
                    onChange={(e) =>
                      changeEdit("title", e.target.value)
                    }
                  />
                </label>

                <label>
                  Price
                  <input
                    type="number"
                    value={editForm.price}
                    onChange={(e) =>
                      changeEdit("price", e.target.value)
                    }
                  />
                </label>

                <label>
                  Currency
                  <input
                    value={editForm.currency}
                    onChange={(e) =>
                      changeEdit("currency", e.target.value)
                    }
                  />
                </label>

                <label>
                  Bedrooms
                  <input
                    type="number"
                    value={editForm.bedrooms}
                    onChange={(e) =>
                      changeEdit("bedrooms", e.target.value)
                    }
                  />
                </label>

                <label>
                  Bathrooms
                  <input
                    type="number"
                    value={editForm.bathrooms}
                    onChange={(e) =>
                      changeEdit("bathrooms", e.target.value)
                    }
                  />
                </label>

                <label>
                  Toilets
                  <input
                    type="number"
                    value={editForm.toilets}
                    onChange={(e) =>
                      changeEdit("toilets", e.target.value)
                    }
                  />
                </label>

                <label>
                  Parking spaces
                  <input
                    type="number"
                    value={editForm.parking_spaces}
                    onChange={(e) =>
                      changeEdit(
                        "parking_spaces",
                        e.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Neighborhood
                  <input
                    value={editForm.neighborhood}
                    onChange={(e) =>
                      changeEdit(
                        "neighborhood",
                        e.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Landmark
                  <input
                    value={editForm.landmark}
                    onChange={(e) =>
                      changeEdit("landmark", e.target.value)
                    }
                  />
                </label>

                <label className="property-edit-wide">
                  Address
                  <input
                    value={editForm.address_text}
                    onChange={(e) =>
                      changeEdit(
                        "address_text",
                        e.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Land size
                  <input
                    type="number"
                    value={editForm.land_size}
                    onChange={(e) =>
                      changeEdit("land_size", e.target.value)
                    }
                  />
                </label>

                <label>
                  Land unit
                  <input
                    value={editForm.land_unit}
                    onChange={(e) =>
                      changeEdit("land_unit", e.target.value)
                    }
                  />
                </label>

                <label>
                  Building size
                  <input
                    type="number"
                    value={editForm.building_size}
                    onChange={(e) =>
                      changeEdit(
                        "building_size",
                        e.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Building unit
                  <input
                    value={editForm.building_unit}
                    onChange={(e) =>
                      changeEdit(
                        "building_unit",
                        e.target.value
                      )
                    }
                  />
                </label>

                <label className="property-edit-wide">
                  Description
                  <textarea
                    rows="6"
                    value={editForm.description}
                    onChange={(e) =>
                      changeEdit(
                        "description",
                        e.target.value
                      )
                    }
                  />
                </label>
              </div>

              <button
                type="button"
                className="admin-action approve property-save-button"
                disabled={working}
                onClick={saveInternalProperty}
              >
                {working
                  ? "Saving..."
                  : "Save Property Changes"}
              </button>
            </section>
          )}

          {property.listing_source === "afro_trust" && (
            <section className="admin-review-card">
              <div className="property-editor-heading">
                <div>
                  <p className="admin-eyebrow">
                    PROPERTY MEDIA
                  </p>
                  <h2>Manage photos</h2>
                </div>

                <label className="property-upload-button compact">
                  {uploading ? "Uploading..." : "+ Add Photos"}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || working}
                    onChange={uploadAdminImages}
                  />
                </label>
              </div>

              {data.images.length === 0 ? (
                <p>No property photographs uploaded.</p>
              ) : (
                <div className="property-media-manager">
                  {data.images.map((image) => (
                    <div
                      className="property-media-item"
                      key={image.id}
                    >
                      <img
                        src={image.image_url}
                        alt={property.title}
                      />

                      {image.is_cover && (
                        <span className="property-cover-label">
                          Cover
                        </span>
                      )}

                      <div>
                        {!image.is_cover && (
                          <button
                            type="button"
                            disabled={working}
                            onClick={() =>
                              makeCover(image.id)
                            }
                          >
                            Make Cover
                          </button>
                        )}

                        <button
                          type="button"
                          className="danger"
                          disabled={working}
                          onClick={() =>
                            removeImage(image)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="admin-review-card">
            <h2>Listing supplier</h2>

            {supplier ? (
              <div className="admin-supplier">
                {supplier.profile_photo_url && (
                  <img
                    src={supplier.profile_photo_url}
                    alt=""
                  />
                )}

                <div>
                  <strong>
                    {supplier.public_name ||
                      (supplier.type === "broker"
                        ? "Registered broker"
                        : "Registered property owner")}
                  </strong>

                  <p>
                    Type: {supplier.type.replace("_", " ")}
                  </p>

                  <p>
                    Verification:{" "}
                    {supplier.verification_status}
                  </p>

                  {supplier.years_experience != null && (
                    <p>
                      Experience: {supplier.years_experience} years
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p>
                Afro Trust direct listing or supplier information
                is not available.
              </p>
            )}
          </section>

          <section className="admin-review-card">
            <h2>Moderation history</h2>

            {history.length === 0 ? (
              <p>No moderation action has been recorded yet.</p>
            ) : (
              <div className="admin-history">
                {history.map((item) => (
                  <div key={item.id}>
                    <strong>
                      {item.action.replaceAll("_", " ")}
                    </strong>
                    <span>
                      {new Date(
                        item.created_at
                      ).toLocaleString()}
                    </span>

                    {item.reason && <p>{item.reason}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {property.listing_source === "afro_trust" ? (
          <aside className="admin-moderation-box property-control-box">
            <p className="admin-eyebrow">
              AFRO TRUST LISTING
            </p>
            <h2>Manage property</h2>

            <button
              className="admin-action approve"
              type="button"
              disabled={working}
              onClick={() => setEditing(!editing)}
            >
              {editing ? "Close Editor" : "Edit Details"}
            </button>

            {!property.is_published && (
              <button
                className="admin-action approve"
                type="button"
                disabled={working}
                onClick={publishInternalProperty}
              >
                Publish Property
              </button>
            )}

            {property.is_published && (
              <button
                className="admin-action secondary"
                type="button"
                disabled={working}
                onClick={() => runAction("unpublish")}
              >
                Unpublish
              </button>
            )}

            {!property.is_featured ? (
              <button
                className="admin-action secondary"
                type="button"
                disabled={working}
                onClick={() => runAction("feature")}
              >
                Feature Property
              </button>
            ) : (
              <button
                className="admin-action secondary"
                type="button"
                disabled={working}
                onClick={() => runAction("unfeature")}
              >
                Remove Featured Status
              </button>
            )}

            <label className="property-upload-button">
              {uploading ? "Uploading..." : "+ Add Photos"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploading || working}
                onChange={uploadAdminImages}
              />
            </label>

            <div className="property-danger-zone">
              <strong>Danger zone</strong>
              <p>
                Permanently remove this Afro Trust property
                and its media.
              </p>
              <button
                type="button"
                disabled={working}
                onClick={deleteInternalProperty}
              >
                Delete Property
              </button>
            </div>
          </aside>
        ) : (
        <aside className="admin-moderation-box">
          <p className="admin-eyebrow">DECISION</p>
          <h2>Moderate listing</h2>

          <label>
            Reason / feedback
            <textarea
              rows="4"
              value={reason}
              onChange={(event) =>
                setReason(event.target.value)
              }
              placeholder="Required when rejecting or returning for correction."
            />
          </label>

          <label>
            Internal notes
            <textarea
              rows="3"
              value={notes}
              onChange={(event) =>
                setNotes(event.target.value)
              }
              placeholder="Optional internal Afro Trust note."
            />
          </label>

          {property.verification_status !== "approved" && (
            <button
              className="admin-action approve"
              disabled={working}
              onClick={() => runAction("approve")}
              type="button"
            >
              Approve & Publish
            </button>
          )}

          <button
            className="admin-action return"
            disabled={working}
            onClick={() => runAction("return")}
            type="button"
          >
            Return for Correction
          </button>

          <button
            className="admin-action reject"
            disabled={working}
            onClick={() => runAction("reject")}
            type="button"
          >
            Reject Listing
          </button>

          {property.verification_status === "approved" &&
            !property.is_featured && (
              <button
                className="admin-action secondary"
                disabled={working}
                onClick={() => runAction("feature")}
                type="button"
              >
                Feature Property
              </button>
            )}

          {property.is_featured && (
            <button
              className="admin-action secondary"
              disabled={working}
              onClick={() => runAction("unfeature")}
              type="button"
            >
              Remove Featured Status
            </button>
          )}

          {property.is_published && (
            <button
              className="admin-action secondary"
              disabled={working}
              onClick={() => runAction("unpublish")}
              type="button"
            >
              Unpublish
            </button>
          )}

          <small>
            Rejection and correction requests do not delete the
            listing. The supplier's property record and media remain
            available.
          </small>
        </aside>
        )}
      </div>
    </div>
  );
}
