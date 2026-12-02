import { z } from "zod";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { prisma } from "@/lib/db/prisma";

const enquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  mobile: z.string().trim().max(15).optional(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(3000),
});

export async function POST(request: Request) {
  try {
    const { ipAddress } = getRequestClientMeta(request);
    enforceRateLimit(`public:enquiries:${ipAddress}`, 10, 60_000);

    const data = enquirySchema.parse(await request.json());
    const enquiry = await prisma.enquiry.create({
      data: {
        fullName: data.fullName,
        email: data.email.toLowerCase(),
        mobile: data.mobile ?? null,
        subject: data.subject,
        message: data.message,
        status: "NEW",
      },
      select: { id: true, subject: true, status: true, createdAt: true },
    });

    return apiSuccess(enquiry, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
