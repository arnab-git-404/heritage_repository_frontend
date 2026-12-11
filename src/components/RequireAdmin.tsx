import { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getAdminToken } from "@/lib/adminAuth";

// Presence check only; AdminLayout verifies the token and permissions with the API.
export default function RequireAdmin({ children }: PropsWithChildren) {
  const location = useLocation();
  if (!getAdminToken()) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
