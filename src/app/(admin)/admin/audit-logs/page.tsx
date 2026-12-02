import { redirect } from "next/navigation";
import { ROUTES } from "@/config/routes";

export const dynamic = "force-dynamic";

export default function AdminAuditLogsRedirect() {
  redirect(`${ROUTES.ADMIN.SETTINGS}?tab=audit`);
}
