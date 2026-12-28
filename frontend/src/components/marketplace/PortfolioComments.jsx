import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getValidAccessToken } from "../../services/authSession";

const BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

export default function PortfolioComments({ itemId }) {
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function loadComments(signal) {
    const params = new URLSearchParams({
      target_type: "portfolio",
      target_id: itemId,
    });

    const response = await fetch(
      `${BASE}/api/marketplace/comments/public?${params}`,
      { signal }
    );

    if (!response.ok) {
      throw new Error("Unable to load portfolio comments.");
    }

    const data = await response.json();
    setComments(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");
    setComments([]);

    loadComments(controller.signal)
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
  }, [itemId]);

  async function submitComment(event) {
    event.preventDefault();

    const text = message.trim();

    if (text.length < 2 || text.length > 2000) {
      setError("Comment must contain 2 to 2000 characters.");
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const token = await getValidAccessToken();

      if (!token) {
        throw new Error("Please log in to submit a comment.");
      }

      const response = await fetch(
        `${BASE}/api/marketplace/comments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            target_type: "portfolio",
            target_id: itemId,
            comment_text: text,
            is_recommendation: false,
          }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : "Unable to submit comment."
        );
      }

      setMessage("");
      setNotice("Comment submitted for approval.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="portfolio-comments">
      <h4>Customer Questions & Comments</h4>

      {loading && <p>Loading comments...</p>}

      {error && <p role="alert">{error}</p>}

      {notice && <p role="status">{notice}</p>}

      {!loading && comments.length === 0 && (
        <p>No approved comments yet.</p>
      )}

      {comments.map((comment) => (
        <article key={comment.id}>
          <p>{comment.comment_text}</p>

          {comment.provider_response && (
            <blockquote>
              <strong>Professional response:</strong>
              <p>{comment.provider_response}</p>
            </blockquote>
          )}

          <small>
            {new Date(comment.created_at).toLocaleDateString("en-UG")}
          </small>
        </article>
      ))}

      <form onSubmit={submitComment}>
        <label htmlFor={`comment-${itemId}`}>
          Ask a question about this service or project
        </label>

        <textarea
          id={`comment-${itemId}`}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={2000}
          rows={3}
          required
          minLength={2}
          placeholder="Write your question or comment..."
        />

        <button
          type="submit"
          disabled={submitting || message.trim().length < 2}
        >
          {submitting ? "Submitting..." : "Submit Comment"}
        </button>
      </form>

      <p>
        Comments require customer authentication and approval.
        <Link to="/login"> Sign in</Link> if needed.
      </p>
    </section>
  );
}
