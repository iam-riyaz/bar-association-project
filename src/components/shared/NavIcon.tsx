import {
  BadgeCheck,
  Bell,
  Briefcase,
  Car,
  CheckSquare,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Newspaper,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
  UserCog,
  Users,
  Vote,
} from "lucide-react";
import type { NavIconKey } from "@/config/navigation";

const ICON_MAP = {
  dashboard: LayoutDashboard,
  user: User,
  badge: BadgeCheck,
  refresh: RefreshCw,
  documents: FileText,
  payments: CreditCard,
  car: Car,
  complaint: MessageSquare,
  bell: Bell,
  settings: Settings,
  users: Users,
  applications: FileCheck2,
  verify: CheckSquare,
  clerks: Briefcase,
  interns: GraduationCap,
  committees: UserCheck,
  elections: Vote,
  cms: Newspaper,
  reports: FileSpreadsheet,
  roles: Shield,
  userCog: UserCog,
  shield: ShieldCheck,
} as const;

export function NavIcon({
  name,
  className = "h-4 w-4 shrink-0",
}: {
  name: NavIconKey;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? LayoutDashboard;
  return <Icon className={className} aria-hidden="true" />;
}
