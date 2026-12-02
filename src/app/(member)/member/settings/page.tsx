import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { SectionHeader } from "@/components/ui";
import {
  MemberSettingsClient,
  type NotificationPrefsData,
} from "@/components/member/MemberSettingsClient";

export const dynamic = "force-dynamic";

export default async function MemberSettingsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.SETTINGS);

  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId: session.userId },
  });

  const initialPreferences: NotificationPrefsData = {
    emailAlerts: prefs?.emailAlerts ?? true,
    smsAlerts: prefs?.smsAlerts ?? true,
    whatsappAlerts: prefs?.whatsappAlerts ?? false,
    inAppAlerts: prefs?.inAppAlerts ?? true,
    renewalReminders: prefs?.renewalReminders ?? true,
    paymentReceipts: prefs?.paymentReceipts ?? true,
    circularNotices: prefs?.circularNotices ?? true,
    caseHearings: prefs?.caseHearings ?? true,
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader eyebrow="Account & Security" title="Portal Settings & Security" />

      <MemberSettingsClient initialPreferences={initialPreferences} />
    </main>
  );
}
