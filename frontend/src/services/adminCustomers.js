const API_URL = (
  import.meta.env.VITE_API_URL ||
  window.location.origin
).replace(/\/$/, "");

async function request(path) {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error("Please log in as Super Admin.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : `Request failed (${response.status}).`
    );
  }

  return result;
}

export const adminCustomersApi = {
  list({ search = "", limit = 20, offset = 0 } = {}) {
    const params = new URLSearchParams({
      search,
      limit: String(limit),
      offset: String(offset),
    });

    return request(`/api/admin/customers?${params}`);
  },

  details(customerId) {
    return request(
      `/api/admin/customers/${encodeURIComponent(customerId)}`
    );
  },
};
