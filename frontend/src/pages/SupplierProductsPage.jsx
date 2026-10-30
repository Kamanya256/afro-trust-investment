import { useEffect, useState } from "react";
import { api } from "../services/api";
import SupplierAddProductForm from "../components/supplier/SupplierAddProductForm";
import SupplierProductImages from "../components/supplier/SupplierProductImages";

const formatPrice = (price, currency = "UGX") => {
  if (price === null || price === undefined) {
    return "Not set";
  }

  const amount = Number(price);

  if (!Number.isFinite(amount)) {
    return "Not set";
  }

  return `${currency || "UGX"} ${amount.toLocaleString("en-UG")}`;
};

const formatStock = (quantity, unit) => {
  if (quantity === null || quantity === undefined) {
    return "Not specified";
  }

  return `${quantity} ${unit || "units"}`;
};

export default function SupplierProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [photoProduct, setPhotoProduct] = useState(null);

  async function refreshProducts() {
    const response = await api.supplierProducts();
    setProducts(response.data || []);
    return response;
  }


  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const response = await api.supplierProducts();

        if (active) {
          setProducts(response.data || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load products.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 10px" }}>
      <div style={{ marginBottom: 28 }}>
        <p style={{ color: "#ea580c", fontWeight: 700 }}>
          AFRO TRUST INVESTMENTS LTD
        </p>

        <h1>Products & Services</h1>

        <p style={{ color: "#64748b" }}>
          Manage your business products, stock and approval status.
        </p>
      </div>

      <section
        style={{
          background: "#fff",
          borderRadius: 14,
          padding: 24,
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
            marginBottom: 20,
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>My Products</h2>

            <p style={{ color: "#64748b" }}>
              {products.length} registered product(s)
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddProduct((previous) => !previous)}
            style={{
              padding: "12px 18px",
              border: "none",
              borderRadius: 8,
              background: "#ea580c",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {showAddProduct ? "Close Add Product" : "+ Add Product"}
          </button>
        </div>

        {loading ? (
          <p>Loading your products...</p>
        ) : error ? (
          <p role="alert" style={{ color: "#b91c1c" }}>
            {error}
          </p>
        ) : products.length === 0 ? (
          <div style={{ padding: 35, textAlign: "center" }}>
            <h3>No products registered yet</h3>
            <p>Your products will appear here after registration.</p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
                minWidth: 760,
              }}
            >
              <thead>
                <tr style={{ background: "#f8fafc" }}>
                  {[
                    "Product",
                    "Category",
                    "Price",
                    "Stock",
                    "Delivery",
                    "Approval",
                    "Actions",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        padding: 14,
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td style={{ padding: 14, borderBottom: "1px solid #e2e8f0" }}>
                      <strong>{product.product_name || "Unnamed product"}</strong>
                      <div style={{ color: "#64748b", fontSize: 13 }}>
                        SKU: {product.sku || "Not assigned"}
                      </div>
                    </td>

                    <td style={{ padding: 14 }}>
                      {product.category_name || "Uncategorised"}
                    </td>

                    <td style={{ padding: 14 }}>
                      {formatPrice(product.price, product.currency)}
                    </td>

                    <td style={{ padding: 14 }}>
                      {formatStock(product.stock_quantity, product.unit_name)}
                    </td>

                    <td style={{ padding: 14 }}>
                      {product.delivery_available ? "Available" : "Not available"}
                    </td>

                    <td style={{ padding: 14 }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "6px 10px",
                          borderRadius: 20,
                          background:
                            product.approval_status === "approved"
                              ? "#dcfce7"
                              : product.approval_status === "pending"
                              ? "#fef3c7"
                              : "#fee2e2",
                          color:
                            product.approval_status === "approved"
                              ? "#166534"
                              : product.approval_status === "pending"
                              ? "#92400e"
                              : "#991b1b",
                          fontWeight: 600,
                          textTransform: "capitalize",
                        }}
                      >
                        {product.approval_status || "Unknown"}
                      </span>
                    </td>

                    <td style={{ padding: 14 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoProduct((previous) =>
                            previous?.id === product.id ? null : product
                          )
                        }
                        style={{
                          padding: "9px 12px",
                          border: "1px solid #ea580c",
                          borderRadius: 8,
                          background: "#fff7ed",
                          color: "#c2410c",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {photoProduct?.id === product.id
                          ? "Close Photos"
                          : "Manage Photos"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {photoProduct && (
        <SupplierProductImages
          key={photoProduct.id}
          product={photoProduct}
        />
      )}

      {showAddProduct && (
        <SupplierAddProductForm
          existingProducts={products}
          onSuccess={refreshProducts}
          onCancel={() => setShowAddProduct(false)}
        />
      )}
    </div>
  );
}
