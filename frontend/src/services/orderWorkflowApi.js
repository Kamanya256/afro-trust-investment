const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

function getToken() {
  return localStorage.getItem("afro_trust_access_token");
}

async function request(path, options = {}) {
  const token = getToken();

  if (!token) {
    throw new Error("Please log in to manage orders.");
  }

  const response = await fetch(
    `${BASE}/api/marketplace/orders${path}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
      },
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = result.detail;

    throw new Error(
      typeof detail === "string"
        ? detail
        : "Unable to complete the order request."
    );
  }

  return result;
}

export function listCustomerOrders() {
  return request("/mine");
}

export function getOrderDetails(orderId) {
  return request(`/${encodeURIComponent(orderId)}`);
}

export function performOrderAction(orderId, payload) {
  return request(
    `/${encodeURIComponent(orderId)}/action`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
