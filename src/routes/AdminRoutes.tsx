import AmendmentRequests from "@/pages/admin/AmendmentRequest";
import ApprovedContent from "@/pages/admin/ApprovedContent";
import AmendmentDetail from "@/pages/admin/AmendmentDetail";
import RejectedContent from "@/pages/admin/RejectedContent";
import PendingContent from "@/pages/admin/PendingContent";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import RequireAdmin from "@/components/RequireAdmin";
import { Navigate, Route } from "react-router-dom";
import AdminLayout from "@/layouts/AdminLayout";
import AuthLayout from "@/layouts/AuthLayout";
import Users from "@/pages/admin/Users";
import AdminLogin from "@/pages/admin/AdminLogin";
import Settings from "@/pages/admin/Settings";
import ActivityLogs from "@/pages/admin/ActivityLogs";
import RolesPermissions from "@/pages/admin/RolesPermissions";
import { MasterPage, MasterType } from "@/pages/admin/MasterConfiguration";

const MASTER_ROUTES: [string, MasterType][] = [
  ["countries", "country"],
  ["states", "state"],
  ["villages", "village"],
  ["tribes", "tribe"],
  ["languages", "language"],
  ["cultural-domains", "culturalDomain"],
];

export const AdminRoutes = (
  <>
    <Route element={<AuthLayout />}>
      <Route path="/admin/login" element={<AdminLogin />} />
    </Route>
    <Route
      path="/admin"
      element={
        <RequireAdmin>
          <AdminLayout />
        </RequireAdmin>
      }
    >
      <Route index element={<AdminDashboard />} />
      <Route path="users" element={<Users />} />
      <Route path="approved" element={<ApprovedContent />} />
      <Route path="pending" element={<PendingContent />} />
      <Route path="rejected" element={<RejectedContent />} />
      <Route path="amendments" element={<AmendmentRequests />} />
      <Route path="amendments/:id" element={<AmendmentDetail />} />
      <Route path="settings" element={<Settings />} />
      <Route path="activity-logs" element={<ActivityLogs />} />
      <Route path="roles" element={<RolesPermissions />} />
      <Route path="masters" element={<Navigate to="/admin/masters/countries" replace />} />
      {MASTER_ROUTES.map(([path, type]) => (
        // The key resets page state when moving between master pages.
        <Route key={path} path={`masters/${path}`} element={<MasterPage key={type} type={type} />} />
      ))}
    </Route>
  </>
);
