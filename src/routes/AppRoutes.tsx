import { Routes, Route, Navigate } from "react-router-dom";
import { AdminRoutes } from "@/routes/AdminRoutes";
import { AuthRoutes } from "@/routes/AuthRoutes";
import { UserRoutes } from "@/routes/UserRoutes";
import NotFound from "@/pages/NotFound";
import WebsiteRedirect from "@/components/WebsiteRedirect";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/user/dashboard" replace />} />
      {AuthRoutes}
      {UserRoutes}
      {AdminRoutes}
      <Route path="/upload" element={<Navigate to="/user/dashboard/upload" replace />} />
      <Route path="/dashboard" element={<Navigate to="/user/dashboard" replace />} />
      <Route path="/profile" element={<Navigate to="/user/dashboard/profile" replace />} />
      <Route path="/my-submissions" element={<Navigate to="/user/dashboard/submissions" replace />} />
      {["/explore", "/about-us", "/contact"].map(path => (
        <Route key={path} path={path} element={<WebsiteRedirect />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
