import { useEffect, useState } from "react";

import {
  getOrderDetails,
  performOrderAction,
} from "../services/orderWorkflowApi";

import "../styles/order-management.css";

const SUPPLIER_ACTIONS = {
  pending: [
    ["confirm", "Confirm order"],
    ["propose_revision", "Propose changes"],
    ["decline", "Decline order"],
  ],
  confirmed: [["process", "Start processing"]],
  in_progress: [["ready", "Mark ready"]],
  ready: [
    ["dispatch", "Record dispatch"],
    ["mark_delivered", "Mark delivered"],
  ],
};

function money(value, currency = "UGX") {
  return `${currency} ${Number(value || 0).toLocaleString(
    "en-UG",
    { maximumFractionDigits: 2 }
  )}`;
}

function dateLabel(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-UG");
}

export default function OrderManagement({
  orderId,
  role,
  onClose,
  onUpdated,
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [notes, setNotes] = useState("");
  const [revisionItems, setRevisionItems] = useState([]);

  const [deliveryFee, setDeliveryFee] = useState("0");
  const [additionalCharges, setAdditionalCharges] =
    useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");

  const [deliveryMethod, setDeliveryMethod] =
    useState("delivery");
  const [trackingReference, setTrackingReference] =
    useState("");

  const [editingRevision, setEditingRevision] =
    useState(false);

  async function loadOrder() {
    const result = await getOrderDetails(orderId);
    const data = result.data;

    setDetails(data);

    setRevisionItems(
      (data.items || []).map((item) => ({
        description: item.description || "",
        quantity: String(item.quantity ?? 1),
        unit_price: String(item.unit_price ?? 0),
      }))
    );

    setDeliveryFee(
      String(data.order.delivery_fee ?? 0)
    );

    setAdditionalCharges(
      String(data.order.additional_charges ?? 0)
    );

    setDiscountAmount(
      String(data.order.discount_amount ?? 0)
    );
  }

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    getOrderDetails(orderId)
      .then((result) => {
        if (!active) return;

        const data = result.data;
        setDetails(data);

        setRevisionItems(
          (data.items || []).map((item) => ({
            description: item.description || "",
            quantity: String(item.quantity ?? 1),
            unit_price: String(item.unit_price ?? 0),
          }))
        );

        setDeliveryFee(
          String(data.order.delivery_fee ?? 0)
        );
        setAdditionalCharges(
          String(data.order.additional_charges ?? 0)
        );
        setDiscountAmount(
          String(data.order.discount_amount ?? 0)
        );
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
  }, [orderId]);

  async function runAction(action, extra = {}) {
    if (busy) return;

    const reasonsRequired = [
      "decline",
      "dispute",
    ];

    if (
      reasonsRequired.includes(action) &&
      notes.trim().length < 5
    ) {
      setError("Please provide a reason of at least 5 characters.");
      return;
    }

    const confirmationRequired = [
      "decline",
      "confirm",
      "approve_revision",
      "reject_revision",
      "confirm_receipt",
      "mark_delivered",
    ];

    if (
      confirmationRequired.includes(action) &&
      !window.confirm(
        `Are you sure you want to ${action.replaceAll("_", " ")}?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await performOrderAction(orderId, {
        action,
        notes,
        ...extra,
      });

      setNotice("Order updated successfully.");
      setNotes("");
      setEditingRevision(false);

      await loadOrder();

      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function updateItem(index, field, value) {
    setRevisionItems((current) =>
      current.map((item, position) =>
        position === index
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  function submitRevision() {
    if (!revisionItems.length) {
      setError("Add at least one order item.");
      return;
    }

    const items = revisionItems.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
    }));

    if (
      items.some(
        (item) =>
          item.description.length < 2 ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unit_price) ||
          item.unit_price < 0
      )
    ) {
      setError("Check the revised items, quantities and prices.");
      return;
    }

    const charges = [
      deliveryFee,
      additionalCharges,
      discountAmount,
    ].map(Number);

    if (
      charges.some(
        (amount) =>
          !Number.isFinite(amount) || amount < 0
      )
    ) {
      setError("Charges and discounts must be valid amounts.");
      return;
    }

    const subtotal = items.reduce(
      (sum, item) =>
        sum + item.quantity * item.unit_price,
      0
    );

    const total =
      subtotal +
      charges[0] +
      charges[1] -
      charges[2];

    if (total < 0) {
      setError("The revised total cannot be negative.");
      return;
    }

    if (
      !window.confirm(
        `Send revised order for customer approval?\n` +
        `Proposed total: ${money(total, details.order.currency)}`
      )
    ) {
      return;
    }

    runAction("propose_revision", {
      items,
      delivery_fee: charges[0],
      additional_charges: charges[1],
      discount_amount: charges[2],
    });
  }

  if (loading) {
    return <p>Loading order details...</p>;
  }

  if (!details) {
    return (
      <div className="om-panel">
        {error && <p className="om-error">{error}</p>}
        <button onClick={onClose}>Close</button>
      </div>
    );
  }

  const {
    order,
    items = [],
    revisions = [],
    deliveries = [],
    events = [],
  } = details;

  const pendingRevision = revisions.find(
    (revision) => revision.status === "pending"
  );

  const dispatchedDelivery = deliveries.find(
    (delivery) =>
      delivery.dispatched_at &&
      !delivery.delivered_at
  );

  const supplierActions =
    SUPPLIER_ACTIONS[order.status] || [];

  const canEdit =
    role === "supplier" &&
    order.status === "pending" &&
    order.payment_status === "unreported" &&
    !pendingRevision;

  const revisionSubtotal = revisionItems.reduce(
    (sum, item) =>
      sum +
      Number(item.quantity || 0) *
        Number(item.unit_price || 0),
    0
  );

  const revisionTotal =
    revisionSubtotal +
    Number(deliveryFee || 0) +
    Number(additionalCharges || 0) -
    Number(discountAmount || 0);

  return (
    <section className="om-panel">
      <div className="om-heading">
        <div>
          <h2>{order.order_number}</h2>
          <p>
            Status: <strong>{order.status}</strong>
            {" · "}
            Payment: {order.payment_status}
          </p>
        </div>

        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      {error && (
        <p className="om-error" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <p className="om-success" role="status">
          {notice}
        </p>
      )}

      <div className="om-summary">
        <div>
          <span>Order total</span>
          <strong>
            {money(order.total_amount, order.currency)}
          </strong>
        </div>

        <div>
          <span>Created</span>
          <strong>{dateLabel(order.created_at)}</strong>
        </div>
      </div>

      <h3>Order items</h3>

      <div className="om-table-wrap">
        <table className="om-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Quantity</th>
              <th>Unit price</th>
              <th>Line total</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => (
              <tr key={item.id || index}>
                <td>{item.description}</td>
                <td>{item.quantity}</td>
                <td>
                  {money(item.unit_price, order.currency)}
                </td>
                <td>
                  {money(
                    Number(item.quantity) *
                      Number(item.unit_price),
                    order.currency
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Financial summary</h3>

      <div className="om-financials">
        <p>
          Subtotal:
          <strong>
            {money(order.subtotal, order.currency)}
          </strong>
        </p>

        <p>
          Delivery:
          <strong>
            {money(order.delivery_fee, order.currency)}
          </strong>
        </p>

        <p>
          Additional charges:
          <strong>
            {money(
              order.additional_charges,
              order.currency
            )}
          </strong>
        </p>

        <p>
          Discount:
          <strong>
            {money(
              order.discount_amount,
              order.currency
            )}
          </strong>
        </p>

        <p>
          Total:
          <strong>
            {money(order.total_amount, order.currency)}
          </strong>
        </p>
      </div>

      <h3>Order actions</h3>

      <label className="om-field">
        Notes / reason
        <textarea
          rows="3"
          value={notes}
          maxLength={2000}
          onChange={(event) =>
            setNotes(event.target.value)
          }
          placeholder="Add a reason or order note"
        />
      </label>

      {role === "supplier" && (
        <div className="om-actions">
          {supplierActions
            .filter(([action]) => {
              if (
                action === "propose_revision" &&
                !canEdit
              ) {
                return false;
              }

              if (
                action === "confirm" &&
                pendingRevision
              ) {
                return false;
              }

              if (
                action === "decline" &&
                (pendingRevision ||
                  order.payment_status !== "unreported")
              ) {
                return false;
              }

              if (
                action === "mark_delivered" &&
                !dispatchedDelivery
              ) {
                return false;
              }

              return true;
            })
            .map(([action, label]) => (
              <button
                type="button"
                key={action}
                disabled={busy}
                onClick={() => {
                  if (action === "propose_revision") {
                    setEditingRevision(true);
                  } else if (action === "dispatch") {
                    runAction("dispatch", {
                      method: deliveryMethod,
                      tracking_reference:
                        trackingReference,
                    });
                  } else {
                    runAction(action);
                  }
                }}
              >
                {label}
              </button>
            ))}
        </div>
      )}

      {role === "supplier" &&
        order.status === "ready" && (
          <div className="om-card">
            <h4>Dispatch information</h4>

            <label className="om-field">
              Fulfilment method
              <select
                value={deliveryMethod}
                onChange={(event) =>
                  setDeliveryMethod(event.target.value)
                }
              >
                <option value="delivery">
                  Delivery
                </option>
                <option value="collection">
                  Customer collection
                </option>
                <option value="service">
                  Service fulfilment
                </option>
              </select>
            </label>

            <label className="om-field">
              Tracking reference
              <input
                value={trackingReference}
                onChange={(event) =>
                  setTrackingReference(
                    event.target.value
                  )
                }
              />
            </label>
          </div>
        )}

      {role === "customer" &&
        order.status === "delivered" && (
          <div className="om-actions">
            <button
              disabled={busy}
              onClick={() =>
                runAction("confirm_receipt")
              }
            >
              Confirm receipt
            </button>

            <button
              disabled={busy}
              onClick={() => runAction("dispute")}
            >
              Report delivery problem
            </button>
          </div>
        )}

      {role === "customer" &&
        ["pending", "confirmed", "in_progress", "ready"]
          .includes(order.status) &&
        !pendingRevision && (
          <div className="om-actions">
            <button
              disabled={busy}
              onClick={() => runAction("dispute")}
            >
              Raise dispute
            </button>
          </div>
        )}

      {editingRevision && canEdit && (
        <div className="om-card">
          <h3>Propose revised order</h3>

          <p>
            The customer must approve these changes
            before they take effect.
          </p>

          {revisionItems.map((item, index) => (
            <div className="om-revision-item" key={index}>
              <label>
                Description
                <input
                  value={item.description}
                  onChange={(event) =>
                    updateItem(
                      index,
                      "description",
                      event.target.value
                    )
                  }
                />
              </label>

              <label>
                Quantity
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={item.quantity}
                  onChange={(event) =>
                    updateItem(
                      index,
                      "quantity",
                      event.target.value
                    )
                  }
                />
              </label>

              <label>
                Unit price
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={item.unit_price}
                  onChange={(event) =>
                    updateItem(
                      index,
                      "unit_price",
                      event.target.value
                    )
                  }
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  setRevisionItems((current) =>
                    current.filter(
                      (_, position) => position !== index
                    )
                  )
                }
              >
                Remove item
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              setRevisionItems((current) => [
                ...current,
                {
                  description: "",
                  quantity: "1",
                  unit_price: "0",
                },
              ])
            }
          >
            Add item
          </button>

          <div className="om-revision-charges">
            {[
              ["Delivery fee", deliveryFee, setDeliveryFee],
              [
                "Additional charges",
                additionalCharges,
                setAdditionalCharges,
              ],
              [
                "Discount",
                discountAmount,
                setDiscountAmount,
              ],
            ].map(([label, value, setter]) => (
              <label key={label}>
                {label}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(event) =>
                    setter(event.target.value)
                  }
                />
              </label>
            ))}
          </div>

          <p>
            <strong>
              Proposed total:{" "}
              {money(revisionTotal, order.currency)}
            </strong>
          </p>

          <div className="om-actions">
            <button
              disabled={busy}
              onClick={submitRevision}
            >
              Send revised order
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setEditingRevision(false)
              }
            >
              Cancel editing
            </button>
          </div>
        </div>
      )}

      <h3>Order revisions</h3>

      {revisions.length === 0 ? (
        <p>No revisions have been proposed.</p>
      ) : (
        revisions.map((revision) => (
          <div className="om-card" key={revision.id}>
            <p>
              <strong>Status: {revision.status}</strong>
            </p>

            <p>
              Proposed: {dateLabel(revision.created_at)}
            </p>

            <p>
              Revised total:{" "}
              {money(
                revision.total_amount,
                order.currency
              )}
            </p>

            {revision.notes && (
              <p>Notes: {revision.notes}</p>
            )}

            <ul>
              {(revision.items || []).map(
                (item, index) => (
                  <li key={index}>
                    {item.description} — {item.quantity}
                    {" × "}
                    {money(
                      item.unit_price,
                      order.currency
                    )}
                  </li>
                )
              )}
            </ul>

            {role === "customer" &&
              revision.status === "pending" && (
                <div className="om-actions">
                  <button
                    disabled={busy}
                    onClick={() =>
                      runAction("approve_revision")
                    }
                  >
                    Approve revision
                  </button>

                  <button
                    disabled={busy}
                    onClick={() =>
                      runAction("reject_revision")
                    }
                  >
                    Reject revision
                  </button>
                </div>
              )}
          </div>
        ))
      )}

      <h3>Delivery history</h3>

      {deliveries.length === 0 ? (
        <p>No delivery records yet.</p>
      ) : (
        deliveries.map((delivery) => (
          <div className="om-card" key={delivery.id}>
            <p>Method: {delivery.method}</p>
            <p>
              Tracking:{" "}
              {delivery.tracking_reference || "None"}
            </p>
            <p>
              Dispatched:{" "}
              {dateLabel(delivery.dispatched_at)}
            </p>
            <p>
              Delivered:{" "}
              {dateLabel(delivery.delivered_at)}
            </p>
            <p>
              Customer confirmed:{" "}
              {dateLabel(
                delivery.customer_confirmed_at
              )}
            </p>
          </div>
        ))
      )}

      <h3>Order history</h3>

      {events.length === 0 ? (
        <p>No events recorded.</p>
      ) : (
        <ol className="om-history">
          {events.map((event) => (
            <li key={event.id}>
              <strong>{event.event_type}</strong>
              <span>
                {dateLabel(event.created_at)}
              </span>
              {event.notes && (
                <p>{event.notes}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
