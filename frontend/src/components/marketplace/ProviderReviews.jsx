import { useEffect, useState } from "react";

const BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

export default function ProviderReviews({ providerId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");
    setData(null);

    fetch(
      `${BASE}/api/marketplace/insights/public/providers/${providerId}/reviews`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            typeof result.detail === "string"
              ? result.detail
              : "Unable to load professional reviews."
          );
        }

        return result;
      })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [providerId]);

  return (
    <section
      className="provider-reviews"
      aria-label="Verified customer reviews"
    >
      <h2>Verified Customer Reviews</h2>

      <p>
        Ratings are based on completed marketplace orders.
        Only published reviews appear here.
      </p>

      {loading && <p>Loading reviews...</p>}

      {error && <p role="alert">{error}</p>}

      {data && (
        <>
          <div className="provider-rating-summary">
            <strong>
              {data.average_rating.toFixed(1)} / 5
            </strong>

            <p>
              {data.review_count} published review
              {data.review_count === 1 ? "" : "s"}
              {" "}(latest 100 maximum)
            </p>
          </div>

          {data.reviews.length === 0 ? (
            <p>No published customer reviews yet.</p>
          ) : (
            <div className="provider-review-list">
              {data.reviews.map((review) => (
                <article
                  key={review.id}
                  className="provider-review-card"
                >
                  <strong aria-label={`${review.rating} out of 5 stars`}>
                    {"★".repeat(review.rating)}
                    {"☆".repeat(5 - review.rating)}
                  </strong>

                  <p>
                    {review.review_text ||
                      "Customer submitted a rating without a written review."}
                  </p>

                  <small>
                    {new Date(
                      review.created_at
                    ).toLocaleDateString("en-UG")}
                  </small>

                  {review.supplier_response && (
                    <blockquote>
                      <strong>Professional response:</strong>
                      <p>{review.supplier_response}</p>
                    </blockquote>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
