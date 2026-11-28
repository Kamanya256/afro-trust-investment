import { useEffect, useState } from "react";
import { insightsRequest } from "../services/reviewsAnalyticsApi";
import "../styles/marketplace-insights.css";

export default function MarketplaceReviewsPage({
  scope = "customer",
}) {
  const [reviews, setReviews] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderId, setOrderId] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    const path =
      scope === "customer"
        ? "/customer/reviews"
        : scope === "supplier"
        ? "/supplier/reviews"
        : "/admin/reviews";

    const result = await insightsRequest(path);
    setReviews(result || []);

    if (scope === "customer") {
      const eligible = await insightsRequest(
        "/customer/reviewable-orders"
      );
      setOrders(eligible || []);
    }
  }

  useEffect(() => {
    let active = true;

    setLoading(true);

    const path =
      scope === "customer"
        ? "/customer/reviews"
        : scope === "supplier"
        ? "/supplier/reviews"
        : "/admin/reviews";

    Promise.all([
      insightsRequest(path),
      scope === "customer"
        ? insightsRequest("/customer/reviewable-orders")
        : Promise.resolve([]),
    ])
      .then(([reviewData, orderData]) => {
        if (!active) return;
        setReviews(reviewData || []);
        setOrders(orderData || []);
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
  }, [scope]);

  async function submitReview(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      await insightsRequest(
        "/customer/reviews",
        "POST",
        {
          order_id: orderId,
          rating: Number(rating),
          review_text: reviewText,
        }
      );

      setNotice("Review submitted successfully.");
      setOrderId("");
      setRating(5);
      setReviewText("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function respond(reviewId) {
    const response = window.prompt(
      "Write your public response:"
    );

    if (!response) return;

    try {
      await insightsRequest(
        `/supplier/reviews/${reviewId}/respond`,
        "POST",
        { response }
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function report(reviewId) {
    const reason = window.prompt(
      "Why should this review be moderated?"
    );

    if (!reason) return;

    try {
      await insightsRequest(
        `/supplier/reviews/${reviewId}/report`,
        "POST",
        { reason }
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function moderate(reviewId, status) {
    const notes = window.prompt(
      `Moderation notes for ${status}:`
    );

    if (notes === null) return;

    try {
      await insightsRequest(
        `/admin/reviews/${reviewId}/moderate`,
        "POST",
        { status, notes }
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="insights-page">
      <h1>Marketplace Reviews</h1>

      <p>
        Verified reviews from completed marketplace orders.
      </p>

      {error && (
        <p className="insight-error" role="alert">{error}</p>
      )}

      {notice && (
        <p className="insight-success">{notice}</p>
      )}

      {scope === "customer" && (
        <form
          className="insight-review-form"
          onSubmit={submitReview}
        >
          <h2>Review a completed order</h2>

          <label>
            Order
            <select
              required
              value={orderId}
              onChange={(event) =>
                setOrderId(event.target.value)
              }
            >
              <option value="">Select an order</option>
              {orders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.order_number}
                </option>
              ))}
            </select>
          </label>

          <label>
            Rating
            <select
              value={rating}
              onChange={(event) =>
                setRating(event.target.value)
              }
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} star{value !== 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Your review
            <textarea
              rows="4"
              maxLength={2000}
              value={reviewText}
              onChange={(event) =>
                setReviewText(event.target.value)
              }
            />
          </label>

          <button type="submit" disabled={!orderId}>
            Submit review
          </button>

          {orders.length === 0 && (
            <p>
              No completed, unreviewed orders are
              currently available.
            </p>
          )}
        </form>
      )}

      <h2>
        {scope === "customer"
          ? "My reviews"
          : scope === "supplier"
          ? "Customer feedback"
          : "Review moderation"}
      </h2>

      {loading ? (
        <p>Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p>No reviews yet.</p>
      ) : (
        <div className="insight-review-list">
          {reviews.map((review) => (
            <article
              className="insight-review"
              key={review.id}
            >
              <div className="insight-review-top">
                <strong>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </strong>
                <span>{review.status}</span>
              </div>

              <p>{review.review_text || "No written comment."}</p>

              <small>
                {new Date(
                  review.created_at
                ).toLocaleDateString("en-UG")}
              </small>

              {review.supplier_response && (
                <blockquote>
                  <strong>Supplier response:</strong>
                  <p>{review.supplier_response}</p>
                </blockquote>
              )}

              {scope === "supplier" && (
                <div className="insight-buttons">
                  {!review.supplier_response &&
                    review.status !== "hidden" && (
                      <button
                        onClick={() => respond(review.id)}
                      >
                        Respond
                      </button>
                    )}

                  {review.status === "published" && (
                    <button
                      onClick={() => report(review.id)}
                    >
                      Report
                    </button>
                  )}
                </div>
              )}

              {scope === "admin" && (
                <div className="insight-buttons">
                  <button
                    onClick={() =>
                      moderate(review.id, "published")
                    }
                  >
                    Publish
                  </button>

                  <button
                    onClick={() =>
                      moderate(review.id, "hidden")
                    }
                  >
                    Hide
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
