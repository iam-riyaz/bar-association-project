"use client";

import { useState } from "react";
import {
  AlertCircle,
  Bell,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  Users,
  X,
} from "lucide-react";
import { NotificationTemplateDef } from "@/lib/notifications/templates";

interface BroadcastAnnouncementModalProps {
  templates: NotificationTemplateDef[];
  smsConfigured: boolean;
  whatsAppAuthorized: boolean;
  onClose: () => void;
  onSuccess: (result: { totalRecipients: number; channels: string[] }) => void;
}

export function BroadcastAnnouncementModal({
  templates,
  smsConfigured,
  whatsAppAuthorized,
  onClose,
  onSuccess,
}: BroadcastAnnouncementModalProps) {
  const [targetAudience, setTargetAudience] = useState<"ALL" | "CATEGORY">("ALL");
  const [categoryCode, setCategoryCode] = useState<string>("REGULAR");
  const [selectedChannels, setSelectedChannels] = useState<string[]>(["IN_APP"]);
  const [selectedTemplateCode, setSelectedTemplateCode] = useState<string>("GENERAL_ANNOUNCEMENT");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleChannel = (channel: string) => {
    if (selectedChannels.includes(channel)) {
      if (selectedChannels.length === 1) return; // Keep at least one
      setSelectedChannels(selectedChannels.filter((c) => c !== channel));
    } else {
      setSelectedChannels([...selectedChannels, channel]);
    }
  };

  const handleTemplateSelect = (code: string) => {
    setSelectedTemplateCode(code);
    const found = templates.find((t) => t.code === code);
    if (found) {
      setTitle(found.titleTemplate.replace(/{{[^{}]+}}/g, "Notice"));
      setMessage(found.messageTemplate.replace(/{{[^{}]+}}/g, "Advocate"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Please provide a title of at least 3 characters.");
      return;
    }

    if (message.trim().length < 5) {
      setError("Please provide an announcement message of at least 5 characters.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          broadcastToAllActiveMembers: true,
          membershipCategoryCode: targetAudience === "CATEGORY" ? categoryCode : undefined,
          channels: selectedChannels,
          templateCode: selectedTemplateCode,
          title: title.trim(),
          message: message.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to broadcast announcement.");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while dispatching.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#202631] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <Send className="h-5 w-5 text-[#3979D5]" />
            <h3 className="font-semibold text-lg text-white">Broadcast Association Announcement</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2 border border-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Target Audience */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Target Audience *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetAudience("ALL")}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-semibold transition ${
                  targetAudience === "ALL"
                    ? "bg-[#202631] text-white border-[#202631]"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>All Active Advocates</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetAudience("CATEGORY")}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-semibold transition ${
                  targetAudience === "CATEGORY"
                    ? "bg-[#202631] text-white border-[#202631]"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>Specific Category</span>
              </button>
            </div>

            {targetAudience === "CATEGORY" && (
              <div className="mt-2.5">
                <select
                  value={categoryCode}
                  onChange={(e) => setCategoryCode(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-800"
                >
                  <option value="REGULAR">Regular Advocates</option>
                  <option value="SENIOR">Senior Advocates</option>
                  <option value="LIFE">Life Members</option>
                  <option value="ASSOCIATE">Associate Members</option>
                </select>
              </div>
            )}
          </div>

          {/* Delivery Channels */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Dispatch Channels *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {/* In-App */}
              <button
                type="button"
                onClick={() => toggleChannel("IN_APP")}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium transition ${
                  selectedChannels.includes("IN_APP")
                    ? "bg-slate-50 border-[#202631] text-[#202631] ring-1 ring-[#202631]"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Bell className="h-4 w-4 mb-1" />
                <span>In-App Alert</span>
              </button>

              {/* Email */}
              <button
                type="button"
                onClick={() => toggleChannel("EMAIL")}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium transition ${
                  selectedChannels.includes("EMAIL")
                    ? "bg-slate-50 border-[#202631] text-[#202631] ring-1 ring-[#202631]"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Mail className="h-4 w-4 mb-1" />
                <span>Email Feed</span>
              </button>

              {/* SMS */}
              <button
                type="button"
                onClick={() => toggleChannel("SMS")}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium relative transition ${
                  selectedChannels.includes("SMS")
                    ? "bg-slate-50 border-[#202631] text-[#202631] ring-1 ring-[#202631]"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <MessageSquare className="h-4 w-4 mb-1" />
                <span>SMS Alert</span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded mt-0.5 ${
                    smsConfigured ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {smsConfigured ? "Gateway Ready" : "Unconfigured"}
                </span>
              </button>

              {/* WhatsApp */}
              <button
                type="button"
                onClick={() => toggleChannel("WHATSAPP")}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium relative transition ${
                  selectedChannels.includes("WHATSAPP")
                    ? "bg-slate-50 border-[#202631] text-[#202631] ring-1 ring-[#202631]"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <MessageCircle className="h-4 w-4 mb-1" />
                <span>WhatsApp</span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded mt-0.5 ${
                    whatsAppAuthorized ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {whatsAppAuthorized ? "Authorized API" : "Unauthorized"}
                </span>
              </button>
            </div>
          </div>

          {/* Template Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Institutional Template Preset
            </label>
            <select
              value={selectedTemplateCode}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800"
            >
              {templates.map((t) => (
                <option key={t.code} value={t.code}>
                  [{t.category}] {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Announcement Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Announcement Title / Subject *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Extraordinary General Body Meeting Notice"
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#202631] focus:outline-hidden"
            />
          </div>

          {/* Announcement Message */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Broadcast Message Body *
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type the official announcement message dispatched to advocates..."
              rows={4}
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#202631] focus:outline-hidden"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#3979D5] hover:bg-[#2D67BC] rounded-md transition shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5 text-[#3979D5]" />
              <span>{loading ? "Broadcasting..." : "Dispatch Announcement"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
