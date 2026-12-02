"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { sanitizeRedirectTarget } from "@/lib/auth/redirects";
import { Alert, FormLabel, Input } from "@/components/ui";

interface PortalLoginFormProps {
  portal: "MEMBER" | "ADMIN";
  redirectTo: string;
  requestedNext?: string | null;
  identifierPlaceholder: string;
}

export function PortalLoginForm({
  portal,
  redirectTo,
  requestedNext,
  identifierPlaceholder,
}: PortalLoginFormProps) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, portal }),
      });
      const json = (await response.json()) as {
        success: boolean;
        data?: {
          user?: { role: string; permissions: string[] };
        };
        error?: { message?: string };
      };
      if (!response.ok || !json.success) {
        setError(json.error?.message ?? "Login failed. Please verify your credentials.");
        return;
      }

      const destination = requestedNext
        ? sanitizeRedirectTarget({
            rawNext: requestedNext,
            portal,
            role: json.data?.user?.role,
            permissions: json.data?.user?.permissions,
          })
        : redirectTo;

      window.dispatchEvent(new Event("bams:auth-changed"));
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div>
        <FormLabel htmlFor={`identifier-${portal}`}>
          {portal === "MEMBER" ? "Email, Mobile or Membership No." : "Official Email or Mobile"}
        </FormLabel>
        <Input
          id={`identifier-${portal}`}
          type="text"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder={identifierPlaceholder}
          className="mt-1.5"
        />
      </div>

      <div>
        <FormLabel htmlFor={`password-${portal}`}>Password</FormLabel>
        <Input
          id={`password-${portal}`}
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          className="mt-1.5"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3979D5] px-4 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{loading ? "Signing In..." : "Sign In"}</span>
      </button>
    </form>
  );
}
