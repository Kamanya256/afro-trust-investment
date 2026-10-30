const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

export async function submitMarketplaceQuotationRequest(payload) {
  const token = localStorage.getItem("afro_trust_access_token");

  if (!token) {
    throw new Error(
      "Please sign in with your customer account before requesting a quotation."
    );
  }

  const response = await fetch(`${API_URL}/api/marketplace/requests`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = result.detail;

    throw new Error(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((entry) => entry.msg).join("; ")
          : "Quotation request submission failed."
    );
  }

  return result;
}
