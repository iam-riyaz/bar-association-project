"use client";

import { useState, type FormEvent } from "react";
import { Bell, KeyRound, Loader2, Save } from "lucide-react";
import {
  Alert,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FormLabel,
  Input,
} from "@/components/ui";

export interface NotificationPrefsData {
  emailAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  inAppAlerts: boolean;
  renewalReminders: boolean;
  paymentReceipts: boolean;
  circularNotices: boolean;
  caseHearings: boolean;
}

export function MemberSettingsClient({
  initialPreferences,
}: {
  initialPreferences: NotificationPrefsData;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [prefs, setPrefs] = useState<NotificationPrefsData>(initialPreferences);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPwdFeedback(null);
    if (newPassword !== confirmPassword) {
      setPwdFeedback({ type: "error", text: "New passwords do not match." });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPwdFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to update password.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdFeedback({
        type: "success",
        text: "Password updated securely. Other active sessions were signed out.",
      });
    } catch {
      setPwdFeedback({ type: "error", text: "Network error while changing password." });
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsFeedback(null);
    try {
      const res = await fetch("/api/v1/member/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPrefsFeedback({
          type: "error",
          text: json.error?.message ?? "Unable to save notification preferences.",
        });
        return;
      }
      setPrefsFeedback({ type: "success", text: "Notification preferences updated." });
    } catch {
      setPrefsFeedback({ type: "error", text: "Network error saving preferences." });
    } finally {
      setSavingPrefs(false);
    }
  }

  const prefFields: { key: keyof NotificationPrefsData; label: string }[] = [
    { key: "emailAlerts", label: "Email Alerts & Circulars" },
    { key: "smsAlerts", label: "SMS Reminders" },
    { key: "whatsappAlerts", label: "WhatsApp Broadcasts" },
    { key: "inAppAlerts", label: "In-App Portal Inbox" },
    { key: "renewalReminders", label: "Annual Renewal Reminders" },
    { key: "paymentReceipts", label: "Payment Receipts & Invoices" },
    { key: "circularNotices", label: "Official Bar Notices" },
    { key: "caseHearings", label: "General Administrative Updates" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>Security &amp; Password Update</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            {pwdFeedback ? (
              <Alert tone={pwdFeedback.type === "success" ? "success" : "error"}>
                {pwdFeedback.text}
              </Alert>
            ) : null}

            <div>
              <FormLabel>Current Password</FormLabel>
              <Input
                type="password"
                required
                minLength={6}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div>
              <FormLabel>New Password (min 8 chars)</FormLabel>
              <Input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div>
              <FormLabel>Confirm New Password</FormLabel>
              <Input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {savingPassword ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              <span>{savingPassword ? "Updating..." : "Update Password"}</span>
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>Communication Preferences</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePreferences} className="space-y-3">
            {prefsFeedback ? (
              <Alert tone={prefsFeedback.type === "success" ? "success" : "error"}>
                {prefsFeedback.text}
              </Alert>
            ) : null}

            <div className="divide-y divide-[#E2E7EE] overflow-hidden rounded-lg border border-[#E2E7EE]">
              {prefFields.map((field) => (
                <label
                  key={field.key}
                  className="flex items-center justify-between bg-white px-4 py-2.5 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]/45 cursor-pointer"
                >
                  <span>{field.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[field.key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, [field.key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#E2E7EE] text-[#3979D5] focus:ring-[#3979D5]"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingPrefs}
              className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {savingPrefs ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{savingPrefs ? "Saving..." : "Save Preferences"}</span>
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
