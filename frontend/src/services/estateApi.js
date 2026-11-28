import { getValidAccessToken } from "./authSession";
const BASE = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, "");
export async function estateRequest(path, options = {}) {
  const token = await getValidAccessToken();
  const response = await fetch(`${BASE}/api/estate${path}`, {
    ...options,
    headers: { ...(options.body instanceof FormData ? {} : {"Content-Type": "application/json"}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${response.status})`);
  return data.data ?? data;
}
