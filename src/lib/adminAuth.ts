// The admin console has its own session, separate from the contributor's `auth_token`.
// Reading only this key prevents a contributor token in the same browser from being sent
// to admin endpoints (which then fail with 403).
export const ADMIN_TOKEN_KEY = "adminToken";

export const getAdminToken = () => localStorage.getItem(ADMIN_TOKEN_KEY);

export function clearAdminSession() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}
