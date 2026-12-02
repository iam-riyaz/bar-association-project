"use client";

import { useState, type FormEvent } from "react";
import { Loader2, MessageSquareWarning, Send } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FormLabel,
  getSemanticStatusVariant,
  Input,
  Select,
  Textarea,
} from "@/components/ui";

export interface MemberComplaintItem {
  id: string;
  complaintNumber: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  officialResponse: string | null;
  resolutionSummary: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export function MemberComplaintsClient({
  initialComplaints,
}: {
  initialComplaints: MemberComplaintItem[];
}) {
  const [complaints, setComplaints] = useState<MemberComplaintItem[]>(initialComplaints);
  const [category, setCategory] = useState("COURT_FACILITIES");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/member/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, priority, subject, description }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to lodge complaint.",
        });
        return;
      }
      setComplaints((prev) => [json.data, ...prev]);
      setSubject("");
      setDescription("");
      setFeedback({
        type: "success",
        text: `Grievance ${json.data.complaintNumber} submitted confidentially to the Complaint Cell.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error submitting complaint." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>File a Confidential Grievance or Complaint</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {feedback ? (
              <Alert tone={feedback.type === "success" ? "success" : "error"}>
                {feedback.text}
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FormLabel>Category</FormLabel>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5"
                >
                  <option value="COURT_FACILITIES">Court &amp; Bar Facilities</option>
                  <option value="CHAMBER_ALLOTMENT">Chamber / Seating Dispute</option>
                  <option value="LIBRARY_SERVICES">Library &amp; Digital Services</option>
                  <option value="PARKING_SECURITY">Parking &amp; Campus Security</option>
                  <option value="PROFESSIONAL_CONDUCT">Professional Conduct</option>
                  <option value="OTHER">Other Institutional Matter</option>
                </Select>
              </div>

              <div>
                <FormLabel>Priority</FormLabel>
                <Select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH" | "URGENT")
                  }
                  className="mt-1.5"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </div>
            </div>

            <div>
              <FormLabel>Subject</FormLabel>
              <Input
                required
                minLength={4}
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the grievance"
                className="mt-1.5"
              />
            </div>

            <div>
              <FormLabel>Detailed Description</FormLabel>
              <Textarea
                required
                minLength={10}
                maxLength={4000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide date, location, and factual details"
                className="mt-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{submitting ? "Submitting..." : "Submit Grievance"}</span>
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Filed Complaints History</CardTitle>
        </CardHeader>
        <CardContent>
          {complaints.length === 0 ? (
            <p className="text-sm text-[#697586]">No grievances filed under your account.</p>
          ) : (
            <div className="divide-y divide-[#E2E7EE]">
              {complaints.map((c) => (
                <article key={c.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#202631]">
                        {c.complaintNumber}
                      </span>
                      <Badge variant={getSemanticStatusVariant(c.status)} dot>
                        {c.status}
                      </Badge>
                      <Badge variant={c.priority === "URGENT" || c.priority === "HIGH" ? "error" : "neutral"}>
                        {c.priority}
                      </Badge>
                    </div>
                    <span className="font-mono text-[11px] text-[#697586]">
                      {c.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[#202631]">{c.subject}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#697586]">{c.description}</p>
                  {c.officialResponse || c.resolutionSummary ? (
                    <Alert tone="success" className="mt-3">
                      <strong>Resolution Remarks:</strong>{" "}
                      {c.resolutionSummary ?? c.officialResponse}
                    </Alert>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
