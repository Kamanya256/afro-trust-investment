import PublicImagePicker from "../PublicImagePicker";
import React, { useCallback, useEffect, useState } from "react";
import AfroRichEditor, { normalizeBody } from "./AfroRichEditor";
import DOMPurify from "dompurify";
import { estateRequest } from "../../services/estateApi";
import "../../styles/public/estate-writer-studio.css";

const blank = {
  title: "",
  summary: "",
  body: "",
  kind: "tip",
  category: "General",
  image_url: "",
  provider_id: ""
};

const editable = status => ["draft", "rejected"].includes(status);

const readableError = error =>
  error instanceof Error ? error.message : "Operation failed.";

const plainText = html => {
  const doc = new DOMParser().parseFromString(
    normalizeBody(html || ""),
    "text/html"
  );
  return (doc.body.textContent || "").trim();
};

export default function EstateWriterStudio() {
  const [form, setForm] = useState({ ...blank });
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editorKey, setEditorKey] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [business, setBusiness] = useState(null);
  const [businessLoading, setBusinessLoading] = useState(true);

  const update = (field, value) =>
    setForm(previous => ({ ...previous, [field]: value }));

  const load = useCallback(async () => {
    try {
      const result = await estateRequest("/my-articles");
      setItems(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(readableError(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;

    async function detectBusiness() {
      try {
        const token = localStorage.getItem("afro_trust_access_token");
        if (!token) return;

        const base = (
          import.meta.env.VITE_API_URL ||
          window.location.origin
        ).replace(/\/$/, "");

        const response = await fetch(`${base}/api/account/roles`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!response.ok) return;

        const result = await response.json();
        const supplier = result?.data?.supplier;

        if (
          active &&
          supplier?.registered &&
          supplier?.verification_status === "verified" &&
          supplier?.is_active &&
          supplier?.provider_id
        ) {
          setBusiness({
            id: supplier.provider_id,
            name: supplier.display_name || "Verified business"
          });
        }
      } catch {
        // Business lookup is optional; server validates ownership.
      } finally {
        if (active) setBusinessLoading(false);
      }
    }

    void detectBusiness();

    return () => {
      active = false;
    };
  }, []);

  function reset() {
    setForm({ ...blank });
    setEditingId(null);
    setEditorKey(key => key + 1);
    setPreview(false);
    setError("");
  }

  function edit(item) {
    if (!editable(item.status)) {
      setError("Only draft or rejected articles can be edited.");
      return;
    }

    setEditingId(item.id);

    setForm({
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      kind: item.kind || "tip",
      category: item.category || "General",
      image_url: item.image_url || "",
      provider_id: item.provider_id || ""
    });

    setEditorKey(key => key + 1);
    setPreview(false);
    setError("");
    setNotice(`Editing: ${item.title}`);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (plainText(form.body).length < 30) {
      setError("Article content must contain at least 30 characters.");
      return;
    }

    const payload = {
      ...form,
      provider_id: editingId
        ? (form.provider_id || null)
        : (form.provider_id || business?.id || null)
    };

    setBusy(true);

    try {
      if (editingId) {
        await estateRequest(`/articles/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });

        setNotice("Article updated successfully.");
      } else {
        await estateRequest("/articles", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        setNotice("Article draft saved successfully.");
      }

      reset();
      await load();

      setNotice(
        editingId
          ? "Article updated successfully."
          : "Article draft saved successfully."
      );
    } catch (err) {
      setError(readableError(err));
    } finally {
      setBusy(false);
    }
  }

  async function submit(item) {
    if (!editable(item.status)) return;

    if (!window.confirm(
      `Submit "${item.title}" for administrator review?`
    )) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await estateRequest(`/articles/${item.id}/submit`, {
        method: "POST"
      });

      setNotice("Article submitted for review.");
      await load();

      if (editingId === item.id) reset();
    } catch (err) {
      setError(readableError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="estate-studio-page">
      <div className="estate-studio-heading">
        <div>
          <p className="estate-studio-eyebrow">
            AFRO TRUST PUBLISHING STUDIO
          </p>
          <h1>My Estate Tips</h1>
          <p>
            Write professional articles, manage drafts and submit
            content for editorial review.
          </p>
        </div>

        <button
          type="button"
          className="estate-studio-secondary"
          onClick={reset}
        >
          + New article
        </button>
      </div>

      {notice && (
        <div className="estate-studio-success" role="status">
          {notice}
        </div>
      )}

      {error && (
        <div className="estate-studio-error" role="alert">
          {error}
        </div>
      )}

      <div className="estate-studio-layout">
        <section className="estate-studio-card">
          <h2>{editingId ? "Edit article" : "Create article"}</h2>

          {business && !editingId && (
            <p className="estate-studio-business">
              Verified business: <strong>{business.name}</strong>
            </p>
          )}

          <form onSubmit={save}>
            <label>
              Article title
              <input
                required
                minLength={5}
                maxLength={180}
                value={form.title}
                onChange={e => update("title", e.target.value)}
              />
            </label>

            <label>
              Category
              <input
                required
                maxLength={100}
                value={form.category}
                onChange={e => update("category", e.target.value)}
              />
            </label>

            <label>
              Summary
              <textarea
                rows={3}
                maxLength={600}
                value={form.summary}
                onChange={e => update("summary", e.target.value)}
              />
            </label>

            <div className="estate-studio-editor-label">
              Article content
            </div>

            <AfroRichEditor
              value={form.body}
              onChange={html => update("body", html)}
              resetKey={editorKey}
            />

            <label>
              Featured image URL
              <PublicImagePicker value={form.image_url} onChange={url=>update("image_url",url)}/>
            </label>

            {!editingId && !business && (
              <label>
                Verified business ID
                <input
                  value={form.provider_id}
                  placeholder={
                    businessLoading
                      ? "Checking verified business..."
                      : "Required for supplier/provider articles"
                  }
                  onChange={e =>
                    update("provider_id", e.target.value)
                  }
                />
              </label>
            )}

            <div className="estate-studio-actions">
              <button
                type="submit"
                disabled={busy || businessLoading}
              >
                {busy
                  ? "Saving..."
                  : editingId
                    ? "Update article"
                    : "Save draft"}
              </button>

              <button
                type="button"
                className="estate-studio-secondary"
                onClick={() => setPreview(value => !value)}
              >
                {preview ? "Close preview" : "Preview"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="estate-studio-secondary"
                  onClick={reset}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          {preview && (
            <div className="estate-studio-preview">
              <h2>{form.title || "Untitled article"}</h2>
              <p>{form.summary}</p>

              <div
                className="estate-studio-preview-body"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(
                    normalizeBody(form.body),
                    {
                      ALLOWED_TAGS: [
                        "p", "br", "strong", "b", "em",
                        "i", "u", "s", "h1", "h2",
                        "h3", "blockquote", "ul", "ol",
                        "li", "a", "img", "span",
                        "div", "hr", "pre", "code"
                      ],
                      ALLOWED_ATTR: [
                        "href", "target", "rel",
                        "src", "alt", "title",
                        "style", "class"
                      ]
                    }
                  )
                }}
              />
            </div>
          )}
        </section>

        <aside className="estate-studio-card">
          <h2>My articles</h2>

          {!items.length && (
            <p>No articles created yet.</p>
          )}

          {items.map(item => (
            <article
              key={item.id}
              className="estate-studio-article"
            >
              <h3>{item.title}</h3>

              <span className={`estate-studio-status status-${item.status}`}>
                {item.status?.replaceAll("_", " ")}
              </span>

              {item.rejection_reason && (
                <p className="estate-studio-feedback">
                  Review feedback: {item.rejection_reason}
                </p>
              )}

              <div className="estate-studio-item-actions">
                {editable(item.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => edit(item)}
                      disabled={busy}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => submit(item)}
                      disabled={busy}
                    >
                      Submit for review
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled
                  title="Secure deletion will be enabled after backend verification"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </aside>
      </div>
    </div>
  );
}
