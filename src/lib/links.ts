const websiteOrigin = (import.meta.env.VITE_WEBSITE_URL || "http://localhost:3000").replace(/\/$/, "");

export function websiteUrl(path = "/") {
  return `${websiteOrigin}${path.startsWith("/") ? path : `/${path}`}`;
}
