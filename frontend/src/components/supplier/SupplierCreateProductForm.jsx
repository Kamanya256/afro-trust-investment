import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { getSpecificationFields } from "../../config/productSpecifications";

const initialForm = {
  name: "",
  category_id: "",
  unit_id: "",
  brand_id: "",
  description: "",
  specifications: {},
  price: "",
  stock_quantity: "",
  stock_status: "available",
  delivery_available: true,
  minimum_order_quantity: "1",
  sku: "",
};

const fieldStyle = {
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

export default function SupplierCreateProductForm({
  onSuccess,
  onCancel,
}) {
  const [form, setForm] = useState(initialForm);

  const [options, setOptions] = useState({
    categories: [],
    units: [],
    brands: [],
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      try {
        const response = await api.supplierCatalogueOptions();

        if (active) {
          setOptions(response.data || {
            categories: [],
            units: [],
            brands: [],
          });
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load catalogue options."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOptions();

    return () => {
      active = false;
    };
  }, []);

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "category_id" ? { specifications: {} } : {}),
    }));

    setError("");
    setSuccess("");
  }

  function updateSpecification(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      specifications: {
        ...previous.specifications,
        [name]: value,
      },
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    if (form.name.trim().length < 3) {
      setError("Product name must contain at least 3 characters.");
      return;
    }

    if (!form.category_id || !form.unit_id) {
      setError("Please select a category and measurement unit.");
      return;
    }

    const price = Number(form.price);
    const minimumOrder = Number(form.minimum_order_quantity);

    if (
      form.price.trim() === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError("Please enter a valid selling price.");
      return;
    }

    if (!Number.isFinite(minimumOrder) || minimumOrder <= 0) {
      setError("Minimum order quantity must be greater than zero.");
      return;
    }

    let stockQuantity = null;

    if (form.stock_quantity.trim() !== "") {
      stockQuantity = Number(form.stock_quantity);

      if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
        setError("Stock quantity cannot be negative.");
        return;
      }
    }

    const specifications = Object.fromEntries(
      Object.entries(form.specifications)
        .map(([key, value]) => [key, value.trim()])
        .filter(([, value]) => value !== "")
    );

    const payload = {
      name: form.name.trim(),
      category_id: Number(form.category_id),
      unit_id: Number(form.unit_id),
      brand_id: form.brand_id ? Number(form.brand_id) : null,
      description: form.description.trim() || null,
      specifications,
      price,
      stock_quantity: stockQuantity,
      stock_status: form.stock_status,
      delivery_available: form.delivery_available,
      minimum_order_quantity: minimumOrder,
      sku: form.sku.trim() || null,
    };

    setSaving(true);

    try {
      const response =
        await api.createSupplierCatalogueProduct(payload);

      if (response.success) {
        setSuccess(
          "New product registered successfully. " +
          "Your product is now active."
        );

        setForm(initialForm);

        if (onSuccess) {
          await onSuccess();
        }
      }
    } catch (err) {
      setError(
        err.message || "Unable to register the new product."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedCategory = options.categories.find(
    (category) => String(category.id) === String(form.category_id)
  );

  const specificationFields = getSpecificationFields(
    selectedCategory?.slug ||
    selectedCategory?.name?.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
    ""
  );

  if (loading) {
    return <p>Loading product registration options...</p>;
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
      <h3 style={{ marginTop: 0 }}>Create New Product</h3>

      <p style={{ color: "#64748b" }}>
        Register a product that does not already exist in
        the Afro Trust catalogue.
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
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 18,
          }}
        >
          <div>
            <label style={labelStyle} htmlFor="new-product-name">
              Product Name *
            </label>

            <input
              id="new-product-name"
              name="name"
              value={form.name}
              onChange={updateField}
              required
              minLength={3}
              maxLength={200}
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-category">
              Category *
            </label>

            <select
              id="new-product-category"
              name="category_id"
              value={form.category_id}
              onChange={updateField}
              required
              style={fieldStyle}
            >
              <option value="">Select category</option>

              {options.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-unit">
              Measurement Unit *
            </label>

            <select
              id="new-product-unit"
              name="unit_id"
              value={form.unit_id}
              onChange={updateField}
              required
              style={fieldStyle}
            >
              <option value="">Select unit</option>

              {options.units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-brand">
              Brand (Optional)
            </label>

            <select
              id="new-product-brand"
              name="brand_id"
              value={form.brand_id}
              onChange={updateField}
              style={fieldStyle}
            >
              <option value="">Unbranded / Not applicable</option>

              {options.brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-price">
              Selling Price (UGX) *
            </label>

            <input
              id="new-product-price"
              name="price"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={updateField}
              required
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-stock">
              Stock Quantity
            </label>

            <input
              id="new-product-stock"
              name="stock_quantity"
              type="number"
              min="0"
              step="any"
              value={form.stock_quantity}
              onChange={updateField}
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-stock-status">
              Stock Status
            </label>

            <select
              id="new-product-stock-status"
              name="stock_status"
              value={form.stock_status}
              onChange={updateField}
              style={fieldStyle}
            >
              <option value="available">Available</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="preorder">Preorder</option>
            </select>
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-minimum">
              Minimum Order Quantity *
            </label>

            <input
              id="new-product-minimum"
              name="minimum_order_quantity"
              type="number"
              min="0.01"
              step="any"
              value={form.minimum_order_quantity}
              onChange={updateField}
              required
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="new-product-sku">
              Supplier SKU (Optional)
            </label>

            <input
              id="new-product-sku"
              name="sku"
              value={form.sku}
              onChange={updateField}
              maxLength={120}
              style={fieldStyle}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center" }}>
            <label>
              <input
                type="checkbox"
                name="delivery_available"
                checked={form.delivery_available}
                onChange={updateField}
              />
              {" "}Delivery Available
            </label>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <label style={labelStyle} htmlFor="new-product-description">
            Product Description
          </label>

          <textarea
            id="new-product-description"
            name="description"
            value={form.description}
            onChange={updateField}
            rows={4}
            maxLength={5000}
            style={fieldStyle}
          />
        </div>

        <div style={{ marginTop: 22 }}>
          <h4 style={{ marginBottom: 8 }}>
            Product Specifications
          </h4>

          <p style={{ color: "#64748b", fontSize: 14 }}>
            Enter the technical details relevant to this product.
            Leave fields blank when they do not apply.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16,
            }}
          >
            {specificationFields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`spec-${field.key}`}
                  style={labelStyle}
                >
                  {field.label}
                </label>

                <input
                  id={`spec-${field.key}`}
                  type="text"
                  name={field.key}
                  value={form.specifications[field.key] || ""}
                  onChange={updateSpecification}
                  placeholder={field.placeholder || field.label}
                  maxLength={250}
                  style={fieldStyle}
                />
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "11px 18px",
              background: "#166534",
              color: "#fff",
              border: 0,
              borderRadius: 8,
            }}
          >
            {saving ? "Registering..." : "Register New Product"}
          </button>

          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            style={{
              padding: "11px 18px",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              background: "#fff",
            }}
          >
            Back
          </button>
        </div>
      </form>
    </section>
  );
}
