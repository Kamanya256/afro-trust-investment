import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";

import OrderManagement from "../components/OrderManagement";

import {
  listCustomerOrders,
} from "../services/orderWorkflowApi";

import "../styles/order-management.css";

function money(amount, currency = "UGX") {
  return `${currency} ${Number(amount || 0).toLocaleString(
    "en-UG"
  )}`;
}

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    const result = await listCustomerOrders();
    setOrders(result.data || []);
  }, []);

  useEffect(() => {
    let active = true;

    setLoading(true);

    listCustomerOrders()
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
  }, []);

  async function refreshOrders() {
    try {
      await loadOrders();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <Header />

      <div className="customer-orders-page">
        <CustomerAccountNav />

        <main className="customer-orders-main">
          <header>
            <h1>My Orders</h1>
            <p>
              Track purchases, approve supplier
              revisions and confirm deliveries.
            </p>
          </header>

          <div className="om-actions">
            <Link to="/customer/quotations">
              My quotations
            </Link>

            <button
              type="button"
              onClick={refreshOrders}
            >
              Refresh orders
            </button>
          </div>

          {error && (
            <p className="om-error" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <p>Loading orders...</p>
          ) : orders.length === 0 ? (
            <p>
              You have no marketplace orders yet.
            </p>
          ) : (
            <div className="om-table-wrap">
              <table className="om-table">
                <thead>
                  <tr>
                    <th>Order number</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Action</th>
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
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedOrderId(order.id)
                          }
                        >
                          View / Manage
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
              role="customer"
              onClose={() =>
                setSelectedOrderId(null)
              }
              onUpdated={refreshOrders}
            />
          )}
        </main>
      </div>
    </>
  );
}
