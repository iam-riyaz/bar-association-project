import { z } from "zod";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updatePreferencesSchema = z.object({
  emailAlerts: z.boolean().optional(),
  smsAlerts: z.boolean().optional(),
  whatsappAlerts: z.boolean().optional(),
  inAppAlerts: z.boolean().optional(),
  renewalReminders: z.boolean().optional(),
  paymentReceipts: z.boolean().optional(),
  circularNotices: z.boolean().optional(),
  caseHearings: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();

    let prefs = await prisma.notificationPreference.findUnique({
      where: { userId: session.userId },
    });

    if (!prefs) {
      prefs = await prisma.notificationPreference.create({
        data: {
          userId: session.userId,
          emailAlerts: true,
          smsAlerts: true,
          whatsappAlerts: false,
          inAppAlerts: true,
          renewalReminders: true,
          paymentReceipts: true,
          circularNotices: true,
          caseHearings: true,
        },
      });
    }

    return apiSuccess(prefs, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAuth();
    const data = updatePreferencesSchema.parse(await request.json());

    const updated = await prisma.notificationPreference.upsert({
      where: { userId: session.userId },
      create: {
        userId: session.userId,
        emailAlerts: data.emailAlerts ?? true,
        smsAlerts: data.smsAlerts ?? true,
        whatsappAlerts: data.whatsappAlerts ?? false,
        inAppAlerts: data.inAppAlerts ?? true,
        renewalReminders: data.renewalReminders ?? true,
        paymentReceipts: data.paymentReceipts ?? true,
        circularNotices: data.circularNotices ?? true,
        caseHearings: data.caseHearings ?? true,
      },
      update: {
        ...(data.emailAlerts !== undefined ? { emailAlerts: data.emailAlerts } : {}),
        ...(data.smsAlerts !== undefined ? { smsAlerts: data.smsAlerts } : {}),
        ...(data.whatsappAlerts !== undefined ? { whatsappAlerts: data.whatsappAlerts } : {}),
        ...(data.inAppAlerts !== undefined ? { inAppAlerts: data.inAppAlerts } : {}),
        ...(data.renewalReminders !== undefined ? { renewalReminders: data.renewalReminders } : {}),
        ...(data.paymentReceipts !== undefined ? { paymentReceipts: data.paymentReceipts } : {}),
        ...(data.circularNotices !== undefined ? { circularNotices: data.circularNotices } : {}),
        ...(data.caseHearings !== undefined ? { caseHearings: data.caseHearings } : {}),
      },
    });

    return apiSuccess(updated, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
