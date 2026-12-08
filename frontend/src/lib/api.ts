const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";
const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, "");
export const imageUrl = (url?: string | null) => !url ? "" : url.startsWith("http") ? url : `${API_ORIGIN}${url}`;
export type User = { id: string; email: string; name: string; phone?: string; role: "GUEST" | "OWNER" | "ADMIN" };
export type Listing = { id: string; title: string; description: string; purpose: "SALE" | "RENT"; type: string; status: string; price: number; currency: "MMK" | "USD"; rentPeriod?: string; bedrooms?: number; bathrooms?: number; areaSqft?: number; floorLevel?: number; furnishing?: string; ownershipType?: string; amenities?: string; address?: string; townshipId?: number; township: { id: number; name: string; city: { name: string; slug: string } }; photos: { id: string; url: string; isCover: boolean; position: number }[]; owner: { id: string; name: string; phone?: string; viber?: string; telegram?: string }; isFeatured?: boolean; isFavorite?: boolean; createdAt?: string };
export type ListingResult = { data: Listing[]; meta: { page: number; limit: number; total: number; totalPages: number } };
export type City = { name: string; slug: string; townships: { id: number; name: string; slug: string }[] };
export type Session = { accessToken: string; refreshToken: string; user: User };
let accessToken = localStorage.getItem("accessToken") ?? "";
export function setSession(session: Session) { accessToken = session.accessToken; localStorage.setItem("accessToken", session.accessToken); localStorage.setItem("refreshToken", session.refreshToken); localStorage.setItem("user", JSON.stringify(session.user)); }
export function clearSession() { accessToken = ""; localStorage.removeItem("accessToken"); localStorage.removeItem("refreshToken"); localStorage.removeItem("user"); }
export function storedUser(): User | null { try { return JSON.parse(localStorage.getItem("user") ?? "null"); } catch { return null; } }
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401 && localStorage.getItem("refreshToken") && !path.startsWith("/auth/")) {
    const refreshToken = localStorage.getItem("refreshToken")!;
    const refreshed = await fetch(`${API_URL}/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken }) });
    if (refreshed.ok) { const session = await refreshed.json() as Session; setSession(session); headers.set("Authorization", `Bearer ${session.accessToken}`); response = await fetch(`${API_URL}${path}`, { ...init, headers }); }
    else clearSession();
  }
  if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.error?.message ?? "Unable to complete your request"); }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export function money(price: number, currency: string, rentPeriod?: string) { const amount = currency === "USD" ? `$${price.toLocaleString("en-US")}` : `${price.toLocaleString("en-US")} MMK`; return rentPeriod ? `${amount} / ${rentPeriod.toLowerCase() === "yearly" ? "year" : "month"}` : amount; }
