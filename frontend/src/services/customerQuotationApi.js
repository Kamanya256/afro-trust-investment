const API_BASE =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:5000";

export async function getCustomerQuotations() {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error("Please sign in to view quotations.");
  }

  const response = await fetch(
    `${API_BASE}/api/marketplace/my-quotations`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Unable to load quotations."
    );
  }

  return result;
}



/**
 * Accept a supplier quotation and create a marketplace order.
 * The backend verifies customer ownership and calls the
 * secure Supabase acceptance function.
 */
export async function acceptCustomerQuotation(quotationId) {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error(
      "Please sign in to accept this quotation."
    );
  }

  if (!quotationId) {
    throw new Error("Quotation ID is required.");
  }

  const response = await fetch(
    `${API_BASE}/api/marketplace/quotations/${encodeURIComponent(
      quotationId
    )}/accept`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Unable to accept quotation."
    );
  }

  return result;
}
