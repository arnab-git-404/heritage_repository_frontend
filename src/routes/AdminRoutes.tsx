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
import { PlacesMaster, SimpleMaster } from "@/pages/admin/MasterConfiguration";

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
      <Route path="masters" element={<Navigate to="/admin/masters/places" replace />} />
      <Route path="masters/places" element={<PlacesMaster />} />
      <Route
        path="masters/tribes"
        element={<SimpleMaster type="tribe" title="Tribes / Communities" description="The communities a contribution can belong to." />}
      />
      <Route
        path="masters/languages"
        element={<SimpleMaster type="language" title="Languages" description="Languages and dialects used in recorded material." />}
      />
      <Route
        path="masters/cultural-domains"
        element={<SimpleMaster type="culturalDomain" title="Cultural domains" description="Categories such as folk song, ritual or oral narrative." />}
      />
    </Route>
  </>
);
