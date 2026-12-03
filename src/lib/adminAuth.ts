// The admin console has its own session, separate from the contributor's `auth_token`.
// Reading only this key prevents a contributor token in the same browser from being sent
// to admin endpoints (which then fail with 403).
export const ADMIN_TOKEN_KEY = "adminToken";

export const getAdminToken = () => localStorage.getItem(ADMIN_TOKEN_KEY);

export function clearAdminSession() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

/** JSON request to an admin endpoint. Throws an Error carrying the API's message and the HTTP `status`. */
export async function adminFetch(path: string, init: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${getAdminToken()}`, "Content-Type": "application/json" },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data?.errors?.[0]?.msg || "Request failed"), { status: response.status });
  }
  return data;
}
