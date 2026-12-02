"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Alert, FormLabel, Input, Select } from "@/components/ui";

export function RegistrationForm() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    mobile: "",
    enrollmentNumber: "",
    enrollmentDate: "",
    stateBarCouncil: "Bar Council of Uttar Pradesh",
    categoryCode: "ORDINARY",
    residentialAddress: "",
    chamberAddress: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applicationNumber, setApplicationNumber] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/v1/public/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await response.json()) as {
        success: boolean;
        data?: { applicationNumber: string };
        error?: { message?: string };
      };
      if (!response.ok || !json.success || !json.data) {
        setError(json.error?.message ?? "Registration failed. Please review your details.");
        return;
      }
      setApplicationNumber(json.data.applicationNumber);
    } catch {
      setError("Network error while submitting application.");
    } finally {
      setLoading(false);
    }
  }

  if (applicationNumber) {
    return (
      <div className="mt-6 rounded-xl border border-[#BBE2D3] bg-[#EAF6F1] p-5 text-sm text-[#16845B]">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Application Submitted Successfully</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#202631]">
          Your membership application has been recorded for committee verification. Retain your
          Application Reference Number:
        </p>
        <p className="mt-2 font-mono text-base font-semibold text-[#202631]">{applicationNumber}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <FormLabel>Full Name</FormLabel>
          <Input
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Advocate Full Name"
            className="mt-1.5"
          />
        </div>
        <div>
          <FormLabel>Membership Category</FormLabel>
          <Select
            value={form.categoryCode}
            onChange={(e) => setForm({ ...form, categoryCode: e.target.value })}
            className="mt-1.5"
          >
            <option value="ORDINARY">Ordinary Member</option>
            <option value="LIFE">Life Member</option>
            <option value="SENIOR">Senior Advocate</option>
            <option value="ASSOCIATE">Associate Member</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <FormLabel>Email</FormLabel>
          <Input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="advocate@example.org"
            className="mt-1.5"
          />
        </div>
        <div>
          <FormLabel>Mobile Number</FormLabel>
          <Input
            required
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            placeholder="9876543210"
            className="mt-1.5"
          />
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <FormLabel>Enrollment Number</FormLabel>
          <Input
            required
            value={form.enrollmentNumber}
            onChange={(e) => setForm({ ...form, enrollmentNumber: e.target.value })}
            placeholder="UP/01234/2020"
            className="mt-1.5 font-mono"
          />
        </div>
        <div>
          <FormLabel>Enrollment Date</FormLabel>
          <Input
            type="date"
            required
            value={form.enrollmentDate}
            onChange={(e) => setForm({ ...form, enrollmentDate: e.target.value })}
            className="mt-1.5"
          />
        </div>
      </div>

      <div>
        <FormLabel>Residential Address</FormLabel>
        <Input
          required
          value={form.residentialAddress}
          onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
          placeholder="Complete residential address"
          className="mt-1.5"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3979D5] px-4 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        <span>{loading ? "Submitting Application..." : "Submit Membership Application"}</span>
      </button>
    </form>
  );
}
