import { z } from "zod";

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_NAME: z.string().default("Bar Association Management System"),
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
    DATABASE_URL: z.string().min(1).optional(),
    AUTH_SESSION_SECRET: z.string().min(32).optional(),
    AUTH_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
    AUTH_ADMIN_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(8),
    STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
    STORAGE_LOCAL_ROOT: z.string().default("./storage"),
    PAYMENT_PROVIDER: z.enum(["razorpay", "mock"]).default("razorpay"),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production") {
      if (!data.DATABASE_URL) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "DATABASE_URL is required in production.",
        });
      }
      if (!data.AUTH_SESSION_SECRET || data.AUTH_SESSION_SECRET.startsWith("dev-only-")) {
        ctx.addIssue({
          code: "custom",
          path: ["AUTH_SESSION_SECRET"],
          message: "A secure non-placeholder AUTH_SESSION_SECRET is required in production.",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.issues);
    throw new Error("Invalid server environment configuration.");
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
