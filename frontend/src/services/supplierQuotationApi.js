const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:5000";

export async function getSupplierQuotationRequests({
  status = "",
  page = 1,
  pageSize = 20,
} = {}) {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error(
      "Please log in to view quotation requests."
    );
  }

  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  if (status) {
    params.set("status", status);
  }

  const response = await fetch(
    `${API_BASE}/api/supplier/quotation-requests?${params}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Unable to load quotation requests."
    );
  }

  return data;
}


export async function submitSupplierQuotation(requestId, payload) {
  const token = localStorage.getItem("afro_trust_access_token");

  if (!token) {
    throw new Error("Please log in to submit a quotation.");
  }

  const response = await fetch(
    `${API_BASE}/api/supplier/quotation-requests/${encodeURIComponent(requestId)}/submit`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Unable to submit quotation."
    );
  }

  return data;
}
