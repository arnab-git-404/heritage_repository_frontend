import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { websiteUrl } from "@/lib/links";

// Preserve bookmarks for public pages previously hosted inside the ERP SPA.
export default function WebsiteRedirect() {
  const { pathname, search, hash } = useLocation();
  const target = websiteUrl(pathname + search + hash);
  useEffect(() => { window.location.replace(target); }, [target]);
  return <p className="container py-12">Opening the website… <a href={target} className="underline">Continue</a></p>;
}
