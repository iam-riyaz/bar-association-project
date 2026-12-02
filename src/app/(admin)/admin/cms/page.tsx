import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  CmsManagementClient,
  type NewsItem,
  type NoticeItem,
} from "@/components/admin/cms/CmsManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News & Notices | BAMS Admin",
  description: "Manage official Bar Association circulars, notices, and press releases",
};

export default async function AdminCmsPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.CMS_VIEW, ROUTES.ADMIN.CMS);
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }

  const [newsTotal, newsItems, noticesTotal, noticesItems] = await Promise.all([
    prisma.news.count({ where: { deletedAt: null } }),
    prisma.news.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notice.count({ where: { deletedAt: null } }),
    prisma.notice.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const serializedNews = newsItems.map((n) => ({
    ...n,
    publishedAt: n.publishedAt ? n.publishedAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
    deletedAt: n.deletedAt ? n.deletedAt.toISOString() : null,
  }));

  const serializedNotices = noticesItems.map((n) => ({
    ...n,
    publishedAt: n.publishedAt ? n.publishedAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
    deletedAt: n.deletedAt ? n.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <CmsManagementClient
        initialNews={serializedNews as unknown as NewsItem[]}
        initialNotices={serializedNotices as unknown as NoticeItem[]}
        initialNewsMeta={{
          total: newsTotal,
          page: 1,
          pageSize: 20,
          totalPages: Math.max(1, Math.ceil(newsTotal / 20)),
        }}
        initialNoticesMeta={{
          total: noticesTotal,
          page: 1,
          pageSize: 20,
          totalPages: Math.max(1, Math.ceil(noticesTotal / 20)),
        }}
      />
    </main>
  );
}
