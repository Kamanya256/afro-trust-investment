import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getValidAccessToken } from "../services/authSession";
import { submitMarketplaceQuotationRequest } from "../services/marketplaceQuotationApi";

const BASE =
  import.meta.env.VITE_API_URL ||
  window.location.origin;

export default function ProfessionalQuotationPage() {
  const { providerId } = useParams();

  const [provider, setProvider] = useState(null);
  const [services, setServices] = useState([]);
  const [serviceId, setServiceId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [contactMethod, setContactMethod] = useState("phone");
  const [requestType, setRequestType] = useState("construction");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");
    setProvider(null);
    setServices([]);
    setServiceId("");

    fetch(
      `${BASE}/api/provider-showcase/public/${providerId}/quotable-services`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            typeof data.detail === "string"
              ? data.detail
              : "Unable to load professional services."
          );
        }

        return data;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setProvider(data.provider);
        setServices(data.data || []);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [providerId]);

  async function submit(event) {
    event.preventDefault();

    if (submitting || !serviceId) return;

    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const token = await getValidAccessToken();

      if (!token) {
        throw new Error(
          "Please sign in with a customer account before requesting a quotation."
        );
      }

      const selected = services.find((service) => service.id === serviceId);

      if (!selected) {
        throw new Error("Please select an approved professional service.");
      }

      const payload = {
        request_type: requestType,
        request_kind: "services",
        target_provider_id: providerId,
        subject: subject.trim(),
        preferred_contact_method: contactMethod,
        message: [
          description.trim(),
          `Service location: ${location.trim()}`,
        ].join("\n\n"),
        items: [
          {
            item_kind: "service",
            professional_service_id: serviceId,
            description: selected.title,
            quantity: 1,
          },
        ],
      };

      const result = await submitMarketplaceQuotationRequest(payload);

      setSuccess(
        result?.data?.id
          ? `Quotation request submitted. Reference: ${result.data.id}`
          : "Quotation request submitted successfully."
      );

      setSubject("");
      setDescription("");
      setLocation("");
      setServiceId("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="showcase" style={{ maxWidth: 850, margin: "auto", padding: 24 }}>
      <Link to={`/professionals/${providerId}/portfolio`}>
        ← Back to Professional Portfolio
      </Link>

      <h1>Request a Professional Quotation</h1>

      {loading && <p>Loading approved services...</p>}

      {error && <p role="alert">{error}</p>}

      {success && (
        <section role="status">
          <p>{success}</p>
          <Link to="/customer/quotations">
            View My Quotations
          </Link>
        </section>
      )}

      {!loading && provider && (
        <>
          <h2>
            {provider.business_name || provider.display_name}
          </h2>

          {services.length === 0 ? (
            <p>
              This professional does not currently have an approved
              marketplace service available for quotation.
            </p>
          ) : (
            <form
              onSubmit={submit}
              style={{ display: "grid", gap: 16 }}
            >
              <label>
                Approved service
                <select
                  required
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                >
                  <option value="">Select a service</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Type of work
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value)}
                >
                  <option value="construction">Construction</option>
                  <option value="architecture">Architecture</option>
                  <option value="surveying">Surveying</option>
                  <option value="valuation">Valuation</option>
                  <option value="title_processing">Title Processing</option>
                  <option value="property_management">Property Management</option>
                  <option value="inspection">Inspection</option>
                  <option value="other">Other Professional Service</option>
                </select>
              </label>

              <label>
                Request subject
                <input
                  required
                  minLength={2}
                  maxLength={200}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Example: Plumbing installation quotation"
                />
              </label>

              <label>
                Describe your requirements
                <textarea
                  required
                  minLength={10}
                  maxLength={4500}
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the work, expected timeline and requirements."
                />
              </label>

              <label>
                Project or service location
                <input
                  required
                  minLength={2}
                  maxLength={200}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="District, town or project site"
                />
              </label>

              <label>
                Preferred contact method
                <select
                  value={contactMethod}
                  onChange={(e) => setContactMethod(e.target.value)}
                >
                  <option value="phone">Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </select>
              </label>

              <p>
                This is a quotation request, not an order or
                payment confirmation.
              </p>

              <button
                type="submit"
                disabled={submitting || !serviceId}
              >
                {submitting
                  ? "Submitting..."
                  : "Submit Quotation Request"}
              </button>
            </form>
          )}
        </>
      )}
    </main>
  );
}
