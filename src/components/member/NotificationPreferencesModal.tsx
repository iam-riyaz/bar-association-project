"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Mail,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Sliders,
  X,
} from "lucide-react";

export interface MemberNotificationPreferences {
  emailAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  inAppAlerts: boolean;
  renewalReminders: boolean;
  paymentReceipts: boolean;
  circularNotices: boolean;
  caseHearings: boolean;
}

interface NotificationPreferencesModalProps {
  initialPrefs?: MemberNotificationPreferences;
  onClose: () => void;
  onSave?: (updated: MemberNotificationPreferences) => void;
}

export function NotificationPreferencesModal({
  initialPrefs,
  onClose,
  onSave,
}: NotificationPreferencesModalProps) {
  const [prefs, setPrefs] = useState<MemberNotificationPreferences>(
    initialPrefs || {
      emailAlerts: true,
      smsAlerts: true,
      whatsappAlerts: false,
      inAppAlerts: true,
      renewalReminders: true,
      paymentReceipts: true,
      circularNotices: true,
      caseHearings: true,
    }
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialPrefs) {
      setLoading(true);
      fetch("/api/v1/member/notifications/preferences")
        .then((res) => res.json())
        .then((data) => {
          if (data.data) {
            setPrefs({
              emailAlerts: data.data.emailAlerts ?? true,
              smsAlerts: data.data.smsAlerts ?? true,
              whatsappAlerts: data.data.whatsappAlerts ?? false,
              inAppAlerts: data.data.inAppAlerts ?? true,
              renewalReminders: data.data.renewalReminders ?? true,
              paymentReceipts: data.data.paymentReceipts ?? true,
              circularNotices: data.data.circularNotices ?? true,
              caseHearings: data.data.caseHearings ?? true,
            });
          }
        })
        .catch((err) => {
          console.error("Failed to load preferences:", err);
        })
        .finally(() => setLoading(false));
    }
  }, [initialPrefs]);

  const toggle = (key: keyof MemberNotificationPreferences) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    setSuccess(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/member/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });

      const resJson = await res.json();
      if (!res.ok) {
        throw new Error(resJson.error?.message || "Failed to save preferences.");
      }

      setSuccess(true);
      if (onSave) onSave(prefs);
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update notification settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#202631] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-[#3979D5]" />
            <div>
              <h3 className="font-semibold text-base text-white">
                Communication &amp; Notification Preferences
              </h3>
              <p className="text-[11px] text-white/70">
                Choose how the Bar Association reaches you for institutional updates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700">
          {error && (
            <div className="rounded-md bg-rose-50 border border-rose-200 p-3 text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-md bg-emerald-50 border border-emerald-200 p-3 text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Notification preferences updated successfully.</span>
            </div>
          )}

          {/* Section 1: Channel Delivery Methods */}
          <div>
            <h4 className="font-semibold text-xs text-[#202631] uppercase tracking-wider mb-2">
              Delivery Channels
            </h4>
            <div className="space-y-2.5">
              {/* In-App Alerts */}
              <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-blue-50 p-2 text-blue-600">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 block">In-App Notification Feed</span>
                    <span className="text-[11px] text-slate-500">
                      Show instant alerts inside your advocate dashboard.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.inAppAlerts}
                  onChange={() => toggle("inAppAlerts")}
                  className="h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
              </label>

              {/* Email Alerts */}
              <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-emerald-50 p-2 text-emerald-600">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 block">Email Notifications</span>
                    <span className="text-[11px] text-slate-500">
                      Send official receipts, circulars, and notices to your registered email.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.emailAlerts}
                  onChange={() => toggle("emailAlerts")}
                  className="h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
              </label>

              {/* SMS Alerts */}
              <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-amber-50 p-2 text-amber-600">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 block">SMS Alerts</span>
                    <span className="text-[11px] text-slate-500">
                      Receive critical alerts via SMS (approved telecom gateway).
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.smsAlerts}
                  onChange={() => toggle("smsAlerts")}
                  className="h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
              </label>

              {/* WhatsApp Alerts */}
              <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-green-50 p-2 text-green-600">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 block">WhatsApp Updates</span>
                    <span className="text-[11px] text-slate-500">
                      Receive verified notifications via official WhatsApp Business integration.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.whatsappAlerts}
                  onChange={() => toggle("whatsappAlerts")}
                  className="h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
              </label>
            </div>
          </div>

          {/* Section 2: Topic & Institutional Subscriptions */}
          <div>
            <h4 className="font-semibold text-xs text-[#202631] uppercase tracking-wider mb-2">
              Subscription Topics
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.renewalReminders}
                  onChange={() => toggle("renewalReminders")}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
                <div>
                  <span className="font-medium text-slate-900 block">Renewal Reminders</span>
                  <span className="text-[10px] text-slate-500">Annual validity and expiry notices</span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.paymentReceipts}
                  onChange={() => toggle("paymentReceipts")}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
                <div>
                  <span className="font-medium text-slate-900 block">Payment Invoices</span>
                  <span className="text-[10px] text-slate-500">Fee receipts &amp; transaction confirmations</span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.circularNotices}
                  onChange={() => toggle("circularNotices")}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
                <div>
                  <span className="font-medium text-slate-900 block">Bar Circulars</span>
                  <span className="text-[10px] text-slate-500">General body notices &amp; resolutions</span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 transition cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.caseHearings}
                  onChange={() => toggle("caseHearings")}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
                />
                <div>
                  <span className="font-medium text-slate-900 block">Grievances &amp; Complaints</span>
                  <span className="text-[10px] text-slate-500">Hearings &amp; resolution progress</span>
                </div>
              </label>
            </div>
          </div>

          {/* Privacy Note */}
          <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500 border border-slate-200">
            <ShieldCheck className="h-4 w-4 text-[#3979D5] shrink-0 mt-0.5" />
            <span>
              <strong>Privacy Assurance:</strong> Your contact coordinates (mobile number and email)
              are encrypted and masked across all administrative logs. The Bar Association never shares
              or exposes advocate contact details to unauthorized third parties.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </div>
  );
}
