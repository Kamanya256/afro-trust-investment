import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import { api } from "../services/api";

const initialForm = {
  title: "",
  description: "",
  category_id: "",
  purpose_id: "",
  price: "",
  currency: "UGX",
  country_id: 1,
  address_text: "",
  bedrooms: "",
  bathrooms: "",
  toilets: "",
  parking_spaces: "",
  land_size: "",
  land_unit: "decimals",
  building_size: "",
  building_unit: "sqm",
  furnished: false,
  whatsapp_number: "",
  phone_number: "",
};

export default function AddPropertyPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [purposes, setPurposes] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadMetadata() {
      try {
        const [categoryResult, purposeResult] =
          await Promise.all([
            api.categories(),
            api.purposes(),
          ]);

        setCategories(categoryResult.data || []);
        setPurposes(purposeResult.data || []);
      } catch (err) {
        setError(err.message);
      }
    }

    loadMetadata();
  }, []);

  function change(event) {
    const { name, value, type, checked } = event.target;

    setForm({
      ...form,
      [name]: type === "checkbox" ? checked : value,
    });
  }

  function nullableNumber(value) {
    return value === "" ? null : Number(value);
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const payload = {
      ...form,
      category_id: Number(form.category_id),
      purpose_id: Number(form.purpose_id),
      price: Number(form.price),
      country_id: Number(form.country_id),
      bedrooms: nullableNumber(form.bedrooms),
      bathrooms: nullableNumber(form.bathrooms),
      toilets: nullableNumber(form.toilets),
      parking_spaces: nullableNumber(form.parking_spaces),
      land_size: nullableNumber(form.land_size),
      building_size: nullableNumber(form.building_size),
    };

    try {
      await api.createProperty(payload);
      navigate("/broker/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Header />

      <main className="property-form-page">
        <Link className="back-link" to="/broker/dashboard">
          <ArrowLeft size={17} />
          Broker dashboard
        </Link>

        <div className="property-form-heading">
          <span className="kicker">NEW PROPERTY</span>
          <h1>List a property.</h1>
          <p>
            Add accurate information. Your listing will remain
            pending until it is reviewed and approved.
          </p>
        </div>

        <form className="property-form" onSubmit={submit}>
          {error && <div className="form-error">{error}</div>}

          <section>
            <div className="form-section-title">
              <Building2 />
              <div>
                <h2>Property information</h2>
                <p>Tell buyers or tenants what is available.</p>
              </div>
            </div>

            <div className="form-grid">
              <label className="full">
                Property title
                <input
                  name="title"
                  value={form.title}
                  onChange={change}
                  placeholder="e.g. Modern 4 bedroom home"
                  required
                />
              </label>

              <label>
                Category
                <select
                  name="category_id"
                  value={form.category_id}
                  onChange={change}
                  required
                >
                  <option value="">Select category</option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Purpose
                <select
                  name="purpose_id"
                  value={form.purpose_id}
                  onChange={change}
                  required
                >
                  <option value="">Select purpose</option>

                  {purposes.map((purpose) => (
                    <option
                      key={purpose.id}
                      value={purpose.id}
                    >
                      {purpose.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Price
                <input
                  type="number"
                  name="price"
                  value={form.price}
                  onChange={change}
                  min="1"
                  required
                />
              </label>

              <label>
                Currency
                <select
                  name="currency"
                  value={form.currency}
                  onChange={change}
                >
                  <option value="UGX">UGX</option>
                  <option value="USD">USD</option>
                </select>
              </label>

              <label className="full">
                Location / address
                <input
                  name="address_text"
                  value={form.address_text}
                  onChange={change}
                  placeholder="e.g. Bwebajja, Wakiso"
                />
              </label>

              <label>
                Bedrooms
                <input
                  type="number"
                  name="bedrooms"
                  value={form.bedrooms}
                  onChange={change}
                  min="0"
                />
              </label>

              <label>
                Bathrooms
                <input
                  type="number"
                  name="bathrooms"
                  value={form.bathrooms}
                  onChange={change}
                  min="0"
                />
              </label>

              <label>
                Toilets
                <input
                  type="number"
                  name="toilets"
                  value={form.toilets}
                  onChange={change}
                  min="0"
                />
              </label>

              <label>
                Parking spaces
                <input
                  type="number"
                  name="parking_spaces"
                  value={form.parking_spaces}
                  onChange={change}
                  min="0"
                />
              </label>

              <label>
                Land size
                <input
                  type="number"
                  name="land_size"
                  value={form.land_size}
                  onChange={change}
                  min="0"
                  step="any"
                />
              </label>

              <label>
                Land unit
                <select
                  name="land_unit"
                  value={form.land_unit}
                  onChange={change}
                >
                  <option value="decimals">Decimals</option>
                  <option value="acres">Acres</option>
                  <option value="sqm">Square metres</option>
                </select>
              </label>

              <label className="full">
                Description
                <textarea
                  name="description"
                  value={form.description}
                  onChange={change}
                  rows="6"
                  placeholder="Describe the property..."
                />
              </label>

              <label>
                Phone number
                <input
                  name="phone_number"
                  value={form.phone_number}
                  onChange={change}
                />
              </label>

              <label>
                WhatsApp number
                <input
                  name="whatsapp_number"
                  value={form.whatsapp_number}
                  onChange={change}
                />
              </label>

              <label className="checkbox-row full">
                <input
                  type="checkbox"
                  name="furnished"
                  checked={form.furnished}
                  onChange={change}
                />
                Property is furnished
              </label>
            </div>
          </section>

          <div className="submission-note">
            <CheckCircle2 />
            <p>
              New properties are submitted as pending and are
              not published publicly until approved.
            </p>
          </div>

          <button
            className="primary form-submit"
            disabled={submitting}
          >
            {submitting
              ? "Submitting property..."
              : "Submit property for approval"}
          </button>
        </form>
      </main>
    </>
  );
}
