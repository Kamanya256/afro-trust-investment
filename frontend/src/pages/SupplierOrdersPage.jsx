import { useCallback, useEffect, useState } from "react";

import {
  listSupplierOrders,
} from "../services/supplierOrdersApi";

import OrderManagement from "../components/OrderManagement";

import "./supplier-orders.css";

const statuses = [
  "",
  "pending",
  "confirmed",
  "in_progress",
  "ready",
  "delivered",
  "completed",
  "cancelled",
  "disputed",
];

function money(amount, currency = "UGX") {
  return `${currency} ${Number(amount || 0).toLocaleString(
    "en-UG"
  )}`;
}

export default function SupplierOrdersPage() {
  const [status, setStatus] = useState("");
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] =
    useState(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    const result = await listSupplierOrders(
      token,
      status
    );

    setOrders(result.data || []);
  }, [status]);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    listSupplierOrders(token, status)
      .then((result) => {
        if (active) {
          setOrders(result.data || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [status]);

  async function refreshOrders() {
    try {
      await loadOrders();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="supplier-orders">
      <header>
        <h1>Supplier Orders</h1>
        <p>
          Confirm orders, propose revisions,
          manage fulfilment and track deliveries.
        </p>
      </header>

      <div className="orders-toolbar">
        <label htmlFor="supplier-order-status">
          Order status
        </label>

        <select
          id="supplier-order-status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value)
          }
        >
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item || "All orders"}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={refreshOrders}
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="orders-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p>Loading orders...</p>
      ) : orders.length === 0 ? (
        <p>No orders found.</p>
      ) : (
        <div className="orders-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order number</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Total</th>
                <th>Created</th>
                <th>Manage</th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.order_number}</td>
                  <td>{order.status}</td>
                  <td>{order.payment_status}</td>
                  <td>
                    {money(
                      order.total_amount,
                      order.currency
                    )}
                  </td>
                  <td>
                    {new Date(
                      order.created_at
                    ).toLocaleDateString("en-UG")}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedOrderId(order.id)
                      }
                    >
                      Manage order
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrderId && (
        <OrderManagement
          orderId={selectedOrderId}
          role="supplier"
          onClose={() =>
            setSelectedOrderId(null)
          }
          onUpdated={refreshOrders}
        />
      )}
    </section>
  );
}
