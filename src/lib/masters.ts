import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export type MasterKind =
  | "country" | "state" | "village" | "tribe" | "clan" | "language" | "culturalDomain"
  | "keyword" | "contentWarning" | "rejectionReason" | "enquiryType";

export interface MasterOption {
  _id: string;
  name: string;
  parent: string | null;
}

/**
 * One admin-managed master list from the public reference API, sorted by name.
 * Pass `type` null to skip loading (e.g. states before a country is chosen).
 */
export function useMasterOptions(type: MasterKind | null, parent?: string) {
  const [items, setItems] = useState<MasterOption[]>([]);

  useEffect(() => {
    setItems([]);
    if (!type) return;
    let live = true;
    const params = new URLSearchParams({ type });
    if (parent) params.set("parent", parent);
    fetch(`${API_URL}/api/reference/masters?${params}`)
      .then((response) => (response.ok ? response.json() : { items: [] }))
      .then((data) => live && setItems(data.items ?? []))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [type, parent]);

  return items;
}

/** The entry whose name matches `name`, ignoring case (submissions store names, not ids). */
export const findByName = (items: MasterOption[], name: string) =>
  items.find((item) => item.name.toLowerCase() === name.trim().toLowerCase());
