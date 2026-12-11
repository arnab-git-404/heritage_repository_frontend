import { useEffect, useSyncExternalStore } from "react";

export const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

// One shared value, so an upload in Settings updates every place that shows the logo.
let logoUrl = "";
let requested = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function setLogoUrl(url: string) {
  requested = true;
  logoUrl = url;
  listeners.forEach(listener => listener());
}

export function useLogoUrl() {
  useEffect(() => {
    if (requested) return;
    requested = true;
    fetch(`${API_ORIGIN}/api/branding`)
      .then(response => (response.ok ? response.json() : Promise.reject()))
      .then(result => setLogoUrl(result.logoUrl || ""))
      .catch(() => { requested = false; });
  }, []);
  return useSyncExternalStore(subscribe, () => logoUrl);
}
