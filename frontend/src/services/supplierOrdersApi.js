const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

async function request(path, token) {
  if (!token) {
    throw new Error("Please log in to view orders.");
  }

  const response = await fetch(
    `${BASE}/api/supplier/orders${path}`,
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
      result.detail || "Unable to load supplier orders."
    );
  }

  return result;
}

export function listSupplierOrders(token, status = "") {
  const query = status
    ? `?status=${encodeURIComponent(status)}`
    : "";

  return request(query, token);
}

export function getSupplierOrder(token, orderId) {
  return request(`/${encodeURIComponent(orderId)}`, token);
}
