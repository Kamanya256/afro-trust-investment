import { useEffect, useState } from "react";
import { api } from "../services/api";
import "./supplier-inventory.css";

export default function SupplierInventoryPage() {
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reorderLevel, setReorderLevel] = useState("");
  const [reorderSaving, setReorderSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    movement_type: "stock_received",
    quantity: "",
    reason: "",
  });

  const selectedProduct = products.find(
    (product) => product.id === selectedId
  );

  useEffect(() => {
    const value = selectedProduct?.reorder_level;

    setReorderLevel(value === null || value === undefined
      ? ""
      : String(value));
  }, [selectedProduct?.id, selectedProduct?.reorder_level]);

  async function loadProducts() {
    const response = await api.supplierProducts();
    const items = response.data || [];

    setProducts(items);

    setSelectedId((current) =>
      items.some((item) => item.id === current)
        ? current
        : items[0]?.id || ""
    );
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const response = await api.supplierProducts();

        if (!active) return;

        const items = response.data || [];
        setProducts(items);
        setSelectedId(items[0]?.id || "");
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      return;
    }

    let active = true;

    async function loadHistory() {
      setHistoryLoading(true);
      setError("");

      try {
        const response = await api.supplierInventoryHistory(
          selectedId
        );

        if (active) {
          setHistory(response.data?.movements || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
          setHistory([]);
        }
      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, [selectedId]);

  async function handleAdjustment(event) {
    event.preventDefault();

    if (!selectedId || saving) return;

    setError("");
    setMessage("");

    const quantity = Number(form.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a quantity greater than zero.");
      return;
    }

    const reason = form.reason.trim();

    if (reason.length < 3) {
      setError("Enter a meaningful reason.");
      return;
    }

    const quantityChange =
      form.movement_type === "stock_removed" ||
      form.movement_type === "stock_correction_decrease"
        ? -quantity
        : quantity;

    const apiMovementType = form.movement_type.startsWith(
      "stock_correction"
    )
      ? "stock_correction"
      : form.movement_type;

    if (
      form.movement_type.startsWith("stock_correction") &&
      !window.confirm(
        `This correction will ${
          quantityChange > 0 ? "increase" : "decrease"
        } stock by ${quantity} ${
          selectedProduct?.unit_name || "units"
        }. Continue?`
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const response = await api.adjustSupplierInventory(
        selectedId,
        {
          movement_type: apiMovementType,
          quantity_change: quantityChange,
          reason,
        }
      );

      await loadProducts();

      const historyResponse =
        await api.supplierInventoryHistory(selectedId);

      setHistory(historyResponse.data?.movements || []);

      setForm({
        movement_type: "stock_received",
        quantity: "",
        reason: "",
      });

      setMessage(
        `Inventory updated successfully. New stock: ${
          response.data?.quantity_after ?? "Updated"
        }`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const availableProducts = products.filter(
    (product) =>
      product.stock_status === "available" &&
      Number(product.stock_quantity) > 0
  ).length;

  const outOfStockProducts = products.filter(
    (product) =>
      Number(product.stock_quantity) <= 0 ||
      product.stock_status === "out_of_stock"
  ).length;

  const inventoryValue = products.reduce(
    (total, product) =>
      total +
      Number(product.stock_quantity || 0) *
        Number(product.price || 0),
    0
  );

  const formatDateTime = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return (
      new Intl.DateTimeFormat("en-UG", {
        timeZone: "Africa/Kampala",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(date) + " EAT"
    );
  };

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-UG", {
      style: "currency",
      currency: "UGX",
      maximumFractionDigits: 0,
    }).format(amount);

  const movementTotals = history.reduce(
    (totals, movement) => {
      const quantity = Number(movement.quantity_change || 0);

      if (movement.movement_type === "stock_received") {
        totals.received += Math.abs(quantity);
      } else if (movement.movement_type === "stock_removed") {
        totals.removed += Math.abs(quantity);
      } else if (movement.movement_type === "stock_correction") {
        totals.correction += Math.abs(quantity);
      }

      return totals;
    },
    { received: 0, removed: 0, correction: 0 }
  );

  const movementMaximum = Math.max(
    movementTotals.received,
    movementTotals.removed,
    movementTotals.correction,
    1
  );

  const movementBars = [
    {
      label: "Received",
      quantity: movementTotals.received,
      type: "received",
    },
    {
      label: "Removed",
      quantity: movementTotals.removed,
      type: "removed",
    },
    {
      label: "Corrections",
      quantity: movementTotals.correction,
      type: "correction",
    },
  ];

  if (loading) {
    return <p>Loading supplier inventory...</p>;
  }

  return (
    <section className="inventory-page">
      <header className="inventory-page-header">
        <h1>Inventory Management</h1>
        <p>
          Monitor your products, manage stock levels,
          and track inventory movements.
        </p>
      </header>

      <div className="inventory-summary">
        <div className="inventory-summary-card">
          <span>Total Products</span>
          <strong>{products.length}</strong>
        </div>

        <div className="inventory-summary-card green">
          <span>Available Products</span>
          <strong>{availableProducts}</strong>
        </div>

        <div className="inventory-summary-card red">
          <span>Out of Stock</span>
          <strong>{outOfStockProducts}</strong>
        </div>

        <div className="inventory-summary-card blue">
          <span>Estimated Stock Value</span>
          <strong>{formatCurrency(inventoryValue)}</strong>
        </div>
      </div>

      {error && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: "#15803d" }}>
          {message}
        </p>
      )}

      <section className="inventory-panel">
        <h2>Product Inventory</h2>

        {products.length === 0 ? (
          <p className="inventory-empty">
            No supplier products found.
          </p>
        ) : (
          <div className="inventory-table-wrap">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Reorder Level</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                  <th>Stock Value</th>
                  <th>Status</th>
                  <th>Date Registered</th>
                  <th>Last Updated</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {products.map((product) => {
                  const quantity = Number(
                    product.stock_quantity || 0
                  );

                  const price = Number(
                    product.price || 0
                  );

                  const reorderLevel =
                    product.reorder_level === null ||
                    product.reorder_level === undefined
                      ? null
                      : Number(product.reorder_level);

                  const status =
                    quantity <= 0
                      ? "out_of_stock"
                      : reorderLevel !== null &&
                          Number.isFinite(reorderLevel) &&
                          quantity <= reorderLevel
                        ? "low_stock"
                        : reorderLevel !== null &&
                            Number.isFinite(reorderLevel)
                          ? "healthy"
                          : "not_configured";

                  return (
                    <tr key={product.id}>
                      <td>
                        <strong>
                          {product.product_name ||
                            product.name ||
                            product.id}
                        </strong>
                      </td>

                      <td>
                        {product.category_name || "—"}
                      </td>

                      <td>{quantity.toLocaleString()}</td>

                      <td>
                        {reorderLevel === null ||
                        !Number.isFinite(reorderLevel)
                          ? "Not set"
                          : reorderLevel.toLocaleString()}
                      </td>

                      <td>{product.unit_name || "—"}</td>

                      <td>{formatCurrency(price)}</td>

                      <td>
                        {formatCurrency(quantity * price)}
                      </td>

                      <td>
                        <span
                          className={
                            "inventory-status " + status
                          }
                        >
                          {status.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td>
                        {formatDateTime(product.created_at)}
                      </td>

                      <td>
                        {formatDateTime(product.updated_at)}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="inventory-action-btn"
                          onClick={() => {
                            setSelectedId(product.id);
                            setMessage("");
                            document
                              .getElementById(
                                "inventory-product"
                              )
                              ?.scrollIntoView({
                                behavior: "smooth",
                                block: "center",
                              });
                          }}
                        >
                          Manage Stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {products.length === 0 ? (
        <p>
          No supplier products found. Add products before
          managing inventory.
        </p>
      ) : (
        <>
          <div style={{ marginBottom: "24px" }}>
            <label htmlFor="inventory-product">
              <strong>Select Product</strong>
            </label>

            <select
              id="inventory-product"
              value={selectedId}
              onChange={(event) => {
                setSelectedId(event.target.value);
                setMessage("");
              }}
              style={{
                display: "block",
                padding: "10px",
                marginTop: "8px",
                width: "100%",
                maxWidth: "500px",
              }}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.product_name ||
                    product.name ||
                    product.id}
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div
              style={{
                padding: "20px",
                border: "1px solid #ddd",
                borderRadius: "10px",
                marginBottom: "24px",
              }}
            >
              <h2>Current Stock</h2>

              <p style={{ fontSize: "28px", fontWeight: "bold" }}>
                {selectedProduct.stock_quantity ?? 0}
              </p>

              <p>
                Status:{" "}
                <strong>
                  {selectedProduct.stock_status || "Unknown"}
                </strong>
              </p>
            </div>
          )}

          <section className="inventory-panel">
          <h2>Stock Adjustment</h2>

          <form
            onSubmit={handleAdjustment}
            className="inventory-form"
          >
            <h2>Adjust Inventory</h2>

            <div className="inventory-field">
              <label htmlFor="movement-type">
                Movement Type
              </label>

            <select
              id="movement-type"
              value={form.movement_type}
              onChange={(event) =>
                setForm({
                  ...form,
                  movement_type: event.target.value,
                })
              }
              style={{
                display: "block",
                padding: "10px",
                margin: "8px 0 16px",
                width: "100%",
              }}
            >
              <option value="stock_received">
                Stock Received
              </option>

              <option value="stock_removed">
                Stock Removed
              </option>

              <option value="stock_correction">
                Stock Correction (Increase)
              </option>

              <option value="stock_correction_decrease">
                Stock Correction (Decrease)
              </option>
            </select>

            </div>

            <div className="inventory-field">
              <label htmlFor="inventory-quantity">
                Quantity ({selectedProduct?.unit_name || "units"})
              </label>

            <input
              id="inventory-quantity"
              type="number"
              min="0.001"
              step="0.001"
              required
              value={form.quantity}
              onChange={(event) =>
                setForm({
                  ...form,
                  quantity: event.target.value,
                })
              }
              style={{
                display: "block",
                padding: "10px",
                margin: "8px 0 16px",
                width: "100%",
              }}
            />

            </div>

            <div className="inventory-field full">
              <label htmlFor="inventory-reason">
                Reason
              </label>

            <textarea
              id="inventory-reason"
              required
              minLength={3}
              maxLength={500}
              value={form.reason}
              onChange={(event) =>
                setForm({
                  ...form,
                  reason: event.target.value,
                })
              }
              style={{
                display: "block",
                padding: "10px",
                margin: "8px 0 16px",
                width: "100%",
              }}
            />

            </div>

            <div className="inventory-field full">
              <button
                type="submit"
                disabled={saving}
                className="inventory-action-btn"
              >
                {saving ? "Saving..." : "Save Inventory Adjustment"}
              </button>
            </div>
          </form>
          </section>

          <section className="inventory-panel">
            <h2>Inventory Movement Analytics</h2>

            <p style={{ color: "#64748b", marginBottom: 20 }}>
              Stock movements for{" "}
              <strong>
                {selectedProduct?.product_name || "selected product"}
              </strong>
              {" "}({selectedProduct?.unit_name || "units"}).
            </p>

            {historyLoading ? (
              <p>Loading movement analytics...</p>
            ) : history.length === 0 ? (
              <p className="inventory-empty">
                No stock movements recorded for this product.
              </p>
            ) : (
              <div className="inventory-movement-bars">
                {movementBars.map((movement) => (
                  <div
                    key={movement.type}
                    className="inventory-movement-row"
                  >
                    <strong>{movement.label}</strong>

                    <div className="inventory-movement-track">
                      <div
                        className={
                          "inventory-movement-fill " +
                          movement.type
                        }
                        style={{
                          width: `${
                            (movement.quantity / movementMaximum) *
                            100
                          }%`,
                        }}
                      />
                    </div>

                    <strong>
                      {movement.quantity.toLocaleString()}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            <p
              style={{
                fontSize: 12,
                color: "#64748b",
                marginTop: 18,
              }}
            >
              Analytics reflect recorded inventory movements,
              not confirmed customer sales.
            </p>
          </section>

          <div>
            <h2>Inventory Movement History</h2>
            <p style={{ color: "#64748b", marginBottom: 18 }}>
              Review stock increases, decreases, and corrections
              for the selected product.
            </p>

            {historyLoading ? (
              <p>Loading history...</p>
            ) : history.length === 0 ? (
              <p>No inventory movements recorded.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="inventory-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Movement</th>
                      <th>Before</th>
                      <th>Change</th>
                      <th>After</th>
                      <th>Reason</th>
                    </tr>
                  </thead>

                  <tbody>
                    {history.map((movement) => (
                      <tr key={movement.id}>
                        <td>
                          {formatDateTime(movement.created_at)}
                        </td>

                        <td>
                          <span
                            className={
                              "inventory-status " +
                              (movement.movement_type === "stock_received"
                                ? "available"
                                : movement.movement_type === "stock_removed"
                                ? "out_of_stock"
                                : "low_stock")
                            }
                          >
                            {movement.movement_type.replaceAll("_", " ")}
                          </span>
                        </td>

                        <td>{movement.quantity_before}</td>

                        <td>
                          <span
                            className={
                              "inventory-change " +
                              (Number(movement.quantity_change) >= 0
                                ? "positive"
                                : "negative")
                            }
                          >
                            {Number(movement.quantity_change) > 0
                              ? "+"
                              : ""}
                            {movement.quantity_change}
                          </span>
                        </td>

                        <td>{movement.quantity_after}</td>
                        <td>{movement.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
