import { useEffect, useState } from "react";
import { api } from "../../services/api";
import SupplierCategorySuggestionForm from "./SupplierCategorySuggestionForm";
import SupplierCreateProductForm from "./SupplierCreateProductForm";

const initialForm = {
  product_id: "",
  price: "",
  stock_quantity: "",
  stock_status: "available",
  minimum_order_quantity: "1",
  delivery_available: true,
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

export default function SupplierAddProductForm({
  existingProducts = [],
  onSuccess,
  onCancel,
}) {
  const [activeMode, setActiveMode] = useState("existing");
  const [catalogue, setCatalogue] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCatalogue() {
      try {
        const response = await api.supplierCatalogueProducts();

        if (active) {
          setCatalogue(response.data || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load product catalogue.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCatalogue();

    return () => {
      active = false;
    };
  }, []);

  const registeredIds = new Set(
    existingProducts.map((product) => product.product_id)
  );

  const availableProducts = catalogue.filter(
    (product) => !registeredIds.has(product.id)
  );

  const categories = [...new Set(
    catalogue
      .map((product) => product.category_name)
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  const filteredProducts = availableProducts.filter((product) => {
    const query = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !query ||
      product.name.toLowerCase().includes(query) ||
      (product.description || "").toLowerCase().includes(query);

    const matchesCategory =
      !selectedCategory ||
      product.category_name === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    if (!form.product_id) {
      setError("Please select a product.");
      return;
    }

    const price = Number(form.price);
    const minimumOrder = Number(form.minimum_order_quantity);

    if (!Number.isFinite(price) || price < 0 || form.price.trim() === "") {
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

    const payload = {
      product_id: form.product_id,
      price,
      stock_quantity: stockQuantity,
      stock_status: form.stock_status,
      minimum_order_quantity: minimumOrder,
      delivery_available: form.delivery_available,
      sku: form.sku.trim() || null,
    };

    setSaving(true);

    try {
      await api.createSupplierProduct(payload);

      setSuccess("Product submitted successfully. Awaiting administrator approval.");
      setForm(initialForm);

      if (onSuccess) {
        await onSuccess();
      }
    } catch (err) {
      setError(err.message || "Unable to register product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      style={{
        background: "#fff",
        borderRadius: 14,
        padding: 24,
        marginTop: 24,
        boxShadow: "0 4px 20px rgba(0,0,0,0.06)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Add Product</h2>
          <p style={{ color: "#64748b" }}>
            Select a catalogue product and enter your selling details.
          </p>
        </div>

        <button type="button" onClick={onCancel}>
          Close
        </button>
      </div>

      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginTop: 20,
          marginBottom: 20,
        }}
      >
        <button
          type="button"
          onClick={() => setActiveMode("existing")}
          style={{
            padding: "11px 18px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background:
              activeMode === "existing" ? "#166534" : "#fff",
            color:
              activeMode === "existing" ? "#fff" : "#334155",
            cursor: "pointer",
          }}
        >
          Select Existing Product
        </button>

        <button
          type="button"
          onClick={() => setActiveMode("new")}
          style={{
            padding: "11px 18px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background:
              activeMode === "new" ? "#166534" : "#fff",
            color:
              activeMode === "new" ? "#fff" : "#334155",
            cursor: "pointer",
          }}
        >
          Create New Product
        </button>

        <button
          type="button"
          onClick={() => setActiveMode("category")}
          style={{
            padding: "11px 18px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background:
              activeMode === "category" ? "#166534" : "#fff",
            color:
              activeMode === "category" ? "#fff" : "#334155",
            cursor: "pointer",
          }}
        >
          Suggest Missing Category
        </button>
      </div>

      {activeMode === "category" ? (
        <SupplierCategorySuggestionForm
          onCancel={() => setActiveMode("existing")}
        />
      ) : activeMode === "new" ? (
        <SupplierCreateProductForm
          onSuccess={onSuccess}
          onCancel={() => setActiveMode("existing")}
        />
      ) : loading ? (
        <p>Loading product catalogue...</p>
      ) : (
        <>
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

          {availableProducts.length === 0 ? (
            <p style={{ color: "#64748b" }}>
              All currently available catalogue products have already been
              registered by your business, or the catalogue is empty.
              Additional products will become available as the catalogue grows.
            </p>
          ) : (
            <form onSubmit={handleSubmit}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: 18,
                }}
              >
                <div>
                  <label htmlFor="supplier-product-search" style={labelStyle}>
                    Search Products
                  </label>

                  <input
                    id="supplier-product-search"
                    type="search"
                    value={searchTerm}
                    onChange={(event) => {
                      setSearchTerm(event.target.value);
                      setForm((previous) => ({
                        ...previous,
                        product_id: "",
                      }));
                    }}
                    placeholder="Search cement, pipes, roofing sheets..."
                    style={fieldStyle}
                  />

                  <label
                    htmlFor="supplier-product-category"
                    style={{ ...labelStyle, marginTop: 16 }}
                  >
                    Filter by Category
                  </label>

                  <select
                    id="supplier-product-category"
                    value={selectedCategory}
                    onChange={(event) => {
                      setSelectedCategory(event.target.value);
                      setForm((previous) => ({
                        ...previous,
                        product_id: "",
                      }));
                    }}
                    style={fieldStyle}
                  >
                    <option value="">All Categories</option>

                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <label
                    htmlFor="supplier-product"
                    style={{ ...labelStyle, marginTop: 16 }}
                  >
                    Product *
                  </label>

                  <select
                    id="supplier-product"
                    name="product_id"
                    value={form.product_id}
                    onChange={updateField}
                    required
                    style={fieldStyle}
                  >
                    <option value="">
                      {filteredProducts.length
                        ? `Select a product (${filteredProducts.length} found)`
                        : "No matching products"}
                    </option>

                    {filteredProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} — {product.category_name || "Other"}
                        {product.unit_name ? ` (${product.unit_name})` : ""}
                      </option>
                    ))}
                  </select>

                  <p style={{ fontSize: 13, color: "#64748b" }}>
                    Showing {filteredProducts.length} matching products.
                  </p>

                  {filteredProducts.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveMode("new")}
                      style={{
                        padding: "10px 14px",
                        background: "#166534",
                        color: "#fff",
                        border: "none",
                        borderRadius: 8,
                        cursor: "pointer",
                      }}
                    >
                      Create New Product
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="supplier-price" style={labelStyle}>
                    Selling Price (UGX) *
                  </label>

                  <input
                    id="supplier-price"
                    type="number"
                    name="price"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={updateField}
                    required
                    style={fieldStyle}
                  />
                </div>

                <div>
                  <label htmlFor="supplier-stock" style={labelStyle}>
                    Stock Quantity
                  </label>

                  <input
                    id="supplier-stock"
                    type="number"
                    name="stock_quantity"
                    min="0"
                    step="any"
                    value={form.stock_quantity}
                    onChange={updateField}
                    style={fieldStyle}
                  />
                </div>

                <div>
                  <label htmlFor="supplier-stock-status" style={labelStyle}>
                    Stock Status *
                  </label>

                  <select
                    id="supplier-stock-status"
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
                  <label htmlFor="supplier-minimum-order" style={labelStyle}>
                    Minimum Order Quantity *
                  </label>

                  <input
                    id="supplier-minimum-order"
                    type="number"
                    name="minimum_order_quantity"
                    min="0.01"
                    step="any"
                    value={form.minimum_order_quantity}
                    onChange={updateField}
                    required
                    style={fieldStyle}
                  />
                </div>

                <div>
                  <label htmlFor="supplier-sku" style={labelStyle}>
                    SKU (Optional)
                  </label>

                  <input
                    id="supplier-sku"
                    type="text"
                    name="sku"
                    value={form.sku}
                    onChange={updateField}
                    placeholder="Your product reference"
                    style={fieldStyle}
                  />
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginTop: 22,
                }}
              >
                <input
                  type="checkbox"
                  name="delivery_available"
                  checked={form.delivery_available}
                  onChange={updateField}
                />

                Delivery available
              </label>

              <div
                style={{
                  display: "flex",
                  gap: 12,
                  marginTop: 24,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: "12px 20px",
                    background: saving ? "#94a3b8" : "#ea580c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 700,
                    cursor: saving ? "wait" : "pointer",
                  }}
                >
                  {saving ? "Submitting..." : "Submit Product for Approval"}
                </button>

                <button type="button" onClick={onCancel}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
