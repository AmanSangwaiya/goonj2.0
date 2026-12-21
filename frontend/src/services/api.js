/**
 * Central API helper for the frontend.
 * Keep backend URL handling and admin-token attachment here so future API changes
 * do not need to be repeated across every page/component.
 */
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export async function api(path, options = {}) {
    const token = localStorage.getItem("goonj_admin_token");
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData))
        headers.set("Content-Type", "application/json");
    if (token)
        headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || `Request failed (${response.status})`);
    }
    const type = response.headers.get("content-type") || "";
    return (type.includes("application/json") ? response.json() : response.blob());
}
export const apiBase = API_BASE;
