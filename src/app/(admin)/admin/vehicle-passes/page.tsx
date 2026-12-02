import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  VehiclePassesManagementClient,
  type VehiclePassItem,
} from "@/components/admin/vehicle-passes/VehiclePassesManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vehicle Passes | BAMS Admin",
  description: "Manage advocate vehicle parking passes and decals",
};

export default async function AdminVehiclePassesPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.VEHICLE_PASSES_VIEW,
    ROUTES.ADMIN.VEHICLE_PASSES
  );
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }

  const [total, items] = await Promise.all([
    prisma.vehiclePass.count({ where: { deletedAt: null } }),
    prisma.vehiclePass.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        member: { select: { id: true, membershipNumber: true, fullName: true } },
      },
    }),
  ]);

  const serialized = items.map((p) => ({
    ...p,
    validFrom: p.validFrom ? p.validFrom.toISOString() : null,
    validUntil: p.validUntil ? p.validUntil.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    deletedAt: p.deletedAt ? p.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <VehiclePassesManagementClient
        initialItems={serialized as unknown as VehiclePassItem[]}
        initialMeta={{
          total,
          page: 1,
          pageSize: 20,
          totalPages: Math.max(1, Math.ceil(total / 20)),
        }}
      />
    </main>
  );
}
