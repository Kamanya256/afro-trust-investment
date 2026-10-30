import { useState } from "react";
import { api } from "../../services/api";

const initialForm = {
  suggested_name: "",
  suggested_description: "",
  suggested_parent_category_id: "",
};

const inputStyle = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  boxSizing: "border-box",
  fontSize: 14,
};

const labelStyle = {
  display: "block",
  marginBottom: 7,
  fontWeight: 600,
  color: "#334155",
};

export default function SupplierCategorySuggestionForm({
  onCancel,
}) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    const name = form.suggested_name.trim();

    if (name.length < 3) {
      setError("Category name must contain at least 3 characters.");
      return;
    }

    setSaving(true);

    try {
      const response = await api.createSupplierCategorySuggestion({
        suggested_name: name,
        suggested_description:
          form.suggested_description.trim() || null,
        suggested_parent_category_id:
          form.suggested_parent_category_id
            ? Number(form.suggested_parent_category_id)
            : null,
      });

      if (response.success) {
        setSuccess(
          "Category suggestion submitted successfully. " +
          "Afro Trust will review the proposed category."
        );

        setForm(initialForm);
      }
    } catch (err) {
      setError(
        err.message || "Unable to submit category suggestion."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      style={{
        padding: 20,
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        background: "#f8fafc",
        marginTop: 20,
      }}
    >
      <h3 style={{ marginTop: 0 }}>Suggest a New Category</h3>

      <p style={{ color: "#64748b" }}>
        Cannot find the appropriate product category?
        Suggest one for Afro Trust to review.
      </p>

      {error && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {error}
        </p>
      )}

      {success && (
        <p role="status" style={{ color: "#166534" }}>
          {success}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 16 }}>
          <label htmlFor="suggested-category-name" style={labelStyle}>
            Category Name *
          </label>

          <input
            id="suggested-category-name"
            name="suggested_name"
            value={form.suggested_name}
            onChange={updateField}
            placeholder="e.g. Waterproofing Materials"
            minLength={3}
            maxLength={120}
            required
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label
            htmlFor="suggested-category-description"
            style={labelStyle}
          >
            Description
          </label>

          <textarea
            id="suggested-category-description"
            name="suggested_description"
            value={form.suggested_description}
            onChange={updateField}
            placeholder="Describe the types of products in this category."
            maxLength={1000}
            rows={4}
            style={inputStyle}
          />
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "11px 18px",
              background: "#166534",
              color: "white",
              border: 0,
              borderRadius: 8,
              cursor: saving ? "wait" : "pointer",
            }}
          >
            {saving ? "Submitting..." : "Submit Category"}
          </button>

          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            style={{
              padding: "11px 18px",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              background: "white",
            }}
          >
            Back
          </button>
        </div>
      </form>
    </section>
  );
}
