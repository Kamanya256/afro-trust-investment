import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";

const editableFields = [
  "display_name",
  "bio",
  "public_phone",
  "public_whatsapp",
  "public_email",
  "website_url",
  "physical_address",
];

const initialForm = {
  display_name: "",
  bio: "",
  public_phone: "",
  public_whatsapp: "",
  public_email: "",
  website_url: "",
  physical_address: "",
};

const fieldStyle = {
  width: "100%",
  padding: "12px",
  border: "1px solid #cbd5e1",
  borderRadius: "8px",
  fontSize: "15px",
  boxSizing: "border-box",
};

const labelStyle = {
  display: "block",
  fontWeight: 600,
  marginBottom: "7px",
  color: "#1e293b",
};

function TextField({ label, name, value, onChange, type = "text" }) {
  return (
    <div>
      <label htmlFor={name} style={labelStyle}>
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        style={fieldStyle}
        maxLength={name === "display_name" ? 150 : undefined}
      />
    </div>
  );
}

export default function SupplierBusinessPage() {
  const [business, setBusiness] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBusiness() {
      try {
        const result = await api.supplierMe();

        if (!active) return;

        const profile = result.data;

        setBusiness(profile);

        const values = {};

        for (const field of editableFields) {
          values[field] = profile?.[field] ?? "";
        }

        setForm(values);
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load business profile.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadBusiness();

    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    const displayName = form.display_name.trim();

    if (displayName.length < 2) {
      setError("Business display name must contain at least 2 characters.");
      return;
    }

    const payload = {};

    for (const field of editableFields) {
      const value = form[field].trim();
      const previous = business?.[field] ?? "";

      if (value !== previous) {
        payload[field] = value || null;
      }
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      return;
    }

    setSaving(true);

    try {
      await api.updateSupplierProfile(payload);

      const refreshed = await api.supplierMe();

      setBusiness(refreshed.data);

      const values = {};

      for (const field of editableFields) {
        values[field] = refreshed.data?.[field] ?? "";
      }

      setForm(values);
      setSuccess("Business profile updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to save business profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading your business profile...</p>;
  }

  if (error && !business) {
    return (
      <section style={{ padding: 24 }}>
        <h1>My Business</h1>
        <p role="alert">{error}</p>
        <Link to="/supplier/dashboard">Return to dashboard</Link>
      </section>
    );
  }

  return (
    <div style={{ maxWidth: 950, margin: "0 auto", padding: "25px 15px" }}>
      <p style={{ color: "#ea580c", fontWeight: 700 }}>
        AFRO TRUST INVESTMENTS LTD
      </p>

      <h1>My Business</h1>

      <p style={{ color: "#64748b" }}>
        Manage the business information customers see in the marketplace.
      </p>

      <section
        style={{
          background: "#fff",
          padding: 25,
          borderRadius: 12,
          marginTop: 25,
          boxShadow: "0 4px 20px rgba(0,0,0,0.06)",
        }}
      >
        <h2>Business Information</h2>

        <p>
          <strong>Registered business name:</strong>{" "}
          {business?.business_name || "Not provided"}
        </p>

        <p>
          <strong>Verification status:</strong>{" "}
          {business?.verification_status || "Pending"}
        </p>

        <p style={{ color: "#64748b", fontSize: 14 }}>
          Registered business details and verification status are managed
          by Afro Trust Investments administrators.
        </p>

        {error && (
          <p role="alert" style={{ color: "#b91c1c" }}>
            {error}
          </p>
        )}

        {success && (
          <p role="status" style={{ color: "#15803d" }}>
            {success}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 20,
              marginTop: 25,
            }}
          >
            <TextField
              label="Business Display Name"
              name="display_name"
              value={form.display_name}
              onChange={handleChange}
            />

            <TextField
              label="Telephone"
              name="public_phone"
              value={form.public_phone}
              onChange={handleChange}
              type="tel"
            />

            <TextField
              label="WhatsApp Number"
              name="public_whatsapp"
              value={form.public_whatsapp}
              onChange={handleChange}
              type="tel"
            />

            <TextField
              label="Public Email"
              name="public_email"
              value={form.public_email}
              onChange={handleChange}
              type="email"
            />

            <TextField
              label="Website"
              name="website_url"
              value={form.website_url}
              onChange={handleChange}
              type="url"
            />

            <TextField
              label="Physical Address"
              name="physical_address"
              value={form.physical_address}
              onChange={handleChange}
            />
          </div>

          <div style={{ marginTop: 25 }}>
            <label htmlFor="bio" style={labelStyle}>
              Business Description
            </label>

            <textarea
              id="bio"
              name="bio"
              rows={6}
              maxLength={3000}
              value={form.bio}
              onChange={handleChange}
              style={fieldStyle}
              placeholder="Describe your business, products and services."
            />
          </div>

          <button
            type="submit"
            disabled={saving || !business?.is_active}
            style={{
              marginTop: 25,
              background: "#ea580c",
              color: "#fff",
              padding: "13px 25px",
              border: "none",
              borderRadius: 8,
              fontWeight: 700,
              cursor: saving ? "wait" : "pointer",
              opacity: saving || !business?.is_active ? 0.6 : 1,
            }}
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </form>
      </section>
    </div>
  );
}
