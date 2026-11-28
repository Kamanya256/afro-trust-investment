import "./provider-rating.css";
import { useEffect, useState } from "react";

const BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

const cache = new Map();

export default function ProviderRatingBadge({ providerId }) {
  const [data, setData] = useState(
    () => cache.get(providerId) || null
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!providerId) return;

    const cached = cache.get(providerId);

    if (cached) {
      setData(cached);
      return;
    }

    const controller = new AbortController();

    setData(null);
    setError(false);

    fetch(
      `${BASE}/api/marketplace/insights/public/providers/${providerId}/reviews`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Ratings unavailable");
        }
        return response.json();
      })
      .then((result) => {
        if (controller.signal.aborted) return;

        const rating = {
          average: Number(result.average_rating) || 0,
          count: Number(result.review_count) || 0,
        };

        cache.set(providerId, rating);
        setData(rating);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(true);
        }
      });

    return () => controller.abort();
  }, [providerId]);

  if (!providerId || error) return null;

  if (!data) {
    return (
      <small className="provider-rating-loading">
        Loading rating...
      </small>
    );
  }

  if (data.count === 0) {
    return (
      <div className="provider-rating-badge">
        <span>☆</span> No published reviews yet
      </div>
    );
  }

  return (
    <div
      className="provider-rating-badge"
      aria-label={`${data.average.toFixed(1)} out of 5, based on ${data.count} published reviews`}
    >
      <strong>★ {data.average.toFixed(1)} / 5</strong>
      <span>
        {" "}
        ({data.count} published review
        {data.count === 1 ? "" : "s"})
      </span>
      <small style={{ display: "block" }}>
        Based on up to 100 recent published reviews
      </small>
    </div>
  );
}
