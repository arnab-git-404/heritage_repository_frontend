import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  FilePen,
  Globe,
  Inbox,
  Languages,
  LayoutDashboard,
  Mail,
  Map as MapIcon,
  MapPin,
  Network,
  Settings,
  Shapes,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Users,
  UsersRound,
  XCircle,
} from "lucide-react";

// The admin modules, shared by the sidebar and the dashboard's module links.
export const sections = [
  {
    label: "Review",
    items: [
      { title: "Dashboard", href: "/admin", icon: LayoutDashboard, end: true },
      { title: "Pending", href: "/admin/pending", icon: Inbox, count: "pendingSubmissions" as const },
      { title: "Amendments", href: "/admin/amendments", icon: FilePen, count: "amendmentRequests" as const },
      { title: "Approved", href: "/admin/approved", icon: CheckCircle2 },
      { title: "Rejected", href: "/admin/rejected", icon: XCircle },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Users", href: "/admin/users", icon: Users },
      { title: "Roles & permissions", href: "/admin/roles", icon: ShieldCheck },
    ],
  },
  {
    label: "System",
    items: [
      {
        title: "Master & Configuration",
        href: "/admin/masters",
        icon: SlidersHorizontal,
        children: [
          { title: "Countries", href: "/admin/masters/countries", icon: Globe },
          { title: "States / Regions", href: "/admin/masters/states", icon: MapIcon },
          { title: "Villages", href: "/admin/masters/villages", icon: MapPin },
          { title: "Tribes / Communities", href: "/admin/masters/tribes", icon: UsersRound },
          { title: "Clans / Sub-groups", href: "/admin/masters/clans", icon: Network },
          { title: "Languages", href: "/admin/masters/languages", icon: Languages },
          { title: "Cultural Domains", href: "/admin/masters/cultural-domains", icon: Shapes },
          { title: "Keywords", href: "/admin/masters/keywords", icon: Tags },
          { title: "Content Warnings", href: "/admin/masters/content-warnings", icon: AlertTriangle },
          { title: "Rejection Reasons", href: "/admin/masters/rejection-reasons", icon: Ban },
          { title: "Enquiry Types", href: "/admin/masters/enquiry-types", icon: Mail },
        ],
      },
      { title: "Activity logs", href: "/admin/activity-logs", icon: Activity },
      { title: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];
