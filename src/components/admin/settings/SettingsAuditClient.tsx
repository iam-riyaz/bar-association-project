"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, FileClock, Loader2, Save, Settings } from "lucide-react";

export interface SystemSettingRecord {
  id: string;
  key: string;
  group: string;
  description: string | null;
  isPublic: boolean;
  value: unknown;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorName: string;
  createdAt: string;
}

export function SettingsAuditClient({
  initialSettings,
  initialLogs,
  canManageSettings,
  canViewAudit,
  defaultTab = "settings",
}: {
  initialSettings: SystemSettingRecord[];
  initialLogs: AuditLogRecord[];
  canManageSettings: boolean;
  canViewAudit: boolean;
  defaultTab?: "settings" | "audit";
}) {
  const [activeTab, setActiveTab] = useState<"settings" | "audit">(
    defaultTab === "audit" && canViewAudit
      ? "audit"
      : canManageSettings
        ? "settings"
        : "audit"
  );
  const [settings, setSettings] = useState<SystemSettingRecord[]>(initialSettings);
  const [keyInput, setKeyInput] = useState("");
  const [groupInput, setGroupInput] = useState("GENERAL");
  const [valueInput, setValueInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  async function handleSaveSetting(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    let parsedValue: unknown = valueInput;
    try {
      parsedValue = JSON.parse(valueInput);
    } catch {
      parsedValue = valueInput;
    }

    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: keyInput,
          value: parsedValue,
          group: groupInput,
          description: descInput || undefined,
          isPublic,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to update system setting.",
        });
        return;
      }
      const updated: SystemSettingRecord = json.data;
      setSettings((prev) => {
        const idx = prev.findIndex((s) => s.key === updated.key);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = updated;
          return copy;
        }
        return [updated, ...prev];
      });
      setFeedback({ type: "success", text: `Setting "${updated.key}" saved.` });
    } catch {
      setFeedback({ type: "error", text: "Network error saving setting." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E2E7EE] pb-3">
        {canManageSettings ? (
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold transition ${
              activeTab === "settings"
                ? "bg-[#202631] text-white"
                : "border border-[#E2E7EE] bg-white text-[#202631] hover:bg-[#EAF1FC]/50"
            }`}
          >
            <Settings className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>System Configuration</span>
          </button>
        ) : null}
        {canViewAudit ? (
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold transition ${
              activeTab === "audit"
                ? "bg-[#202631] text-white"
                : "border border-[#E2E7EE] bg-white text-[#202631] hover:bg-[#EAF1FC]/50"
            }`}
          >
            <FileClock className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Immutable Audit Trail</span>
          </button>
        ) : null}
      </div>

      {activeTab === "settings" && canManageSettings ? (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSetting}
            className="rounded-lg border border-[#E2E7EE] bg-white p-5 shadow-2xs space-y-4"
          >
            <h2 className="border-b border-[#E2E7EE] pb-3 tracking-tight text-base font-bold text-[#202631]">
              Update or Add Institutional Parameter
            </h2>

            {feedback ? (
              <div
                role="status"
                className={`flex items-center gap-2 rounded border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {feedback.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
                <span>{feedback.text}</span>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                  Setting Key
                </label>
                <input
                  required
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="association.office_hours"
                  className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                  Group
                </label>
                <input
                  required
                  value={groupInput}
                  onChange={(e) => setGroupInput(e.target.value.toUpperCase())}
                  className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                  Value (Text or JSON)
                </label>
                <input
                  required
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  placeholder='e.g. "Mon-Sat 10:00 AM - 4:30 PM"'
                  className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-[#202631]">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span>Expose publicly via CMS public settings</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC]"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-[#3979D5]" />}
                <span>Save Setting</span>
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E7EE] bg-[#F3F5F8] text-[#697586] uppercase">
                <tr>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Visibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EE]">
                {settings.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 text-[#697586]">
                      No custom system parameters configured yet.
                    </td>
                  </tr>
                ) : (
                  settings.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => {
                        setKeyInput(s.key);
                        setGroupInput(s.group);
                        setValueInput(
                          typeof s.value === "string" ? s.value : JSON.stringify(s.value)
                        );
                        setDescInput(s.description ?? "");
                        setIsPublic(s.isPublic);
                      }}
                      className="cursor-pointer hover:bg-[#EAF1FC]/50"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#202631]">{s.key}</td>
                      <td className="px-4 py-3">{s.group}</td>
                      <td className="px-4 py-3 font-mono text-[#697586]">
                        {JSON.stringify(s.value)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#202631]/10 px-2 py-0.5 text-[10px] font-semibold text-[#202631]">
                          {s.isPublic ? "PUBLIC" : "INTERNAL"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {activeTab === "audit" && canViewAudit ? (
        <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E7EE] bg-[#F3F5F8] text-[#697586] uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp (UTC)</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EE]">
                {initialLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#EAF1FC]/50">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#697586]">
                      {log.createdAt.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#202631]">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-[#697586]">
                      {log.entityType}
                      {log.entityId ? ` (${log.entityId.slice(0, 8)}…)` : ""}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#202631]">{log.actorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
