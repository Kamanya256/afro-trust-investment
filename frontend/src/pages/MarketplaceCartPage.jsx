import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, Trash2, ArrowLeft } from "lucide-react";

import Header from "../components/Header";
import {
  CART_EVENT,
  getCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
} from "../services/marketplaceCart";

import "../styles/public/marketplace-cart.css";
import "../styles/customer/marketplace-dashboard.css";

function money(value, currency = "UGX") {
  return `${currency} ${Number(value).toLocaleString("en-UG")}`;
}

export default function MarketplaceCartPage() {
  const [items, setItems] = useState(getCart);

  useEffect(() => {
    const refresh = () => setItems(getCart());

    window.addEventListener(CART_EVENT, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(CART_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const groups = useMemo(() => {
    const grouped = {};

    for (const item of items) {
      const key = item.supplier_id;

      if (!grouped[key]) {
        grouped[key] = {
          name: item.supplier_name,
          items: [],
        };
      }

      grouped[key].items.push(item);
    }

    return Object.values(grouped);
  }, [items]);

  const totals = useMemo(() => {
    const result = {};

    for (const item of items) {
      const currency = item.currency || "UGX";

      result[currency] =
        (result[currency] || 0) +
        Number(item.price) * Number(item.quantity);
    }

    return result;
  }, [items]);

  return (
    <>
      <Header />

      <main className="at-cart">
        <div className="at-cart-container">
          <Link
            className="at-cart-back"
            to="/marketplace/products"
          >
            <ArrowLeft size={18} />
            Continue shopping
          </Link>

          <div className="at-cart-heading">
            <div>
              <h1>Shopping Cart</h1>
              <p>
                Review your building materials before checkout.
              </p>
            </div>

            <ShoppingCart size={34} />
          </div>

          {items.length === 0 ? (
            <div className="at-cart-empty">
              <ShoppingCart size={48} />

              <h2>Your cart is empty</h2>

              <p>
                Explore our marketplace and add building materials.
              </p>

              <Link to="/marketplace/products">
                Browse products
              </Link>
            </div>
          ) : (
            <>
              {groups.map((group) => (
                <section
                  className="at-cart-group"
                  key={group.items[0].supplier_id}
                >
                  <h2>{group.name || "Supplier"}</h2>

                  {group.items.map((item) => {
                    const minimum = Math.max(
                      1,
                      Number(item.minimum_order_quantity) || 1
                    );

                    return (
                      <article className="at-cart-item" key={item.id}>
                        <div className="at-cart-photo">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                            />
                          ) : (
                            <ShoppingCart size={30} />
                          )}
                        </div>

                        <div className="at-cart-item-info">
                          <h3>{item.name}</h3>

                          <p>
                            {money(item.price, item.currency)}
                            {" / "}
                            {item.unit}
                          </p>

                          <p>
                            Subtotal:{" "}
                            <strong>
                              {money(
                                item.price * item.quantity,
                                item.currency
                              )}
                            </strong>
                          </p>
                        </div>

                        <div className="at-cart-actions">
                          <div className="at-cart-quantity">
                            <button
                              type="button"
                              disabled={item.quantity <= minimum}
                              onClick={() =>
                                updateCartQuantity(
                                  item.id,
                                  item.quantity - 1
                                )
                              }
                            >
                              −
                            </button>

                            <input
                              type="number"
                              aria-label={`Quantity for ${item.name}`}
                              min={minimum}
                              max="1000000"
                              step="1"
                              value={item.quantity}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (Number.isSafeInteger(value) && value >= minimum && value <= 1000000) {
                                  updateCartQuantity(item.id, value);
                                }
                              }}
                            />

                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(
                                  item.id,
                                  item.quantity + 1
                                )
                              }
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="at-cart-remove"
                            onClick={() => removeFromCart(item.id)}
                          >
                            <Trash2 size={17} />
                            Remove
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </section>
              ))}

              <section className="at-cart-summary">
                <h2>Order Summary</h2>

                <p>
                  Items:{" "}
                  <strong>
                    {items.reduce(
                      (sum, item) => sum + Number(item.quantity),
                      0
                    )}
                  </strong>
                </p>

                {Object.entries(totals).map(([currency, total]) => (
                  <div className="at-cart-total" key={currency}>
                    <span>Total ({currency})</span>
                    <strong>{money(total, currency)}</strong>
                  </div>
                ))}

                <p className="at-cart-note">
                  Delivery fees and final product availability
                  will be confirmed during checkout.
                </p>

                <Link
                  to="/marketplace/quotation"
                  className="at-cart-checkout"
                  style={{
                    display: "block",
                    textAlign: "center",
                    textDecoration: "none",
                    boxSizing: "border-box",
                  }}
                >
                  Request Supplier Quotations
                </Link>

                <button
                  type="button"
                  className="at-cart-clear"
                  onClick={() => {
                    if (window.confirm("Clear your shopping cart?")) {
                      clearCart();
                    }
                  }}
                >
                  Clear cart
                </button>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
