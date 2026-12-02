"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Lock, Plus, Save, Shield, Trash2 } from "lucide-react";

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  usersCount: number;
  permissions: string[];
}

export interface PermissionItem {
  id: string;
  code: string;
  module: string;
  description: string | null;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  actorName: string;
  createdAt: string;
  details: string;
}

interface RolesManagerClientProps {
  initialRoles: RoleSummary[];
  allPermissions: PermissionItem[];
  canManage: boolean;
  recentAuditLogs: AuditEntry[];
}

export function RolesManagerClient({
  initialRoles,
  allPermissions,
  canManage,
  recentAuditLogs,
}: RolesManagerClientProps) {
  const [roles, setRoles] = useState<RoleSummary[]>(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRoles[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newRoleCode, setNewRoleCode] = useState("");
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0],
    [roles, selectedRoleId]
  );

  const [draftPermissions, setDraftPermissions] = useState<string[]>(
    selectedRole?.permissions ?? []
  );

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionItem[]>();
    for (const p of allPermissions) {
      const existing = groups.get(p.module) ?? [];
      existing.push(p);
      groups.set(p.module, existing);
    }
    return Array.from(groups.entries());
  }, [allPermissions]);

  function handleSelectRole(role: RoleSummary) {
    setSelectedRoleId(role.id);
    setDraftPermissions(role.permissions);
    setFeedback(null);
  }

  function togglePermission(code: string) {
    if (!canManage || !selectedRole || selectedRole.code === "SUPER_ADMIN") return;
    setDraftPermissions((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  }

  async function handleSavePermissions() {
    if (!selectedRole || !canManage || selectedRole.code === "SUPER_ADMIN") return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/roles/${selectedRole.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionCodes: draftPermissions }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { permissions: string[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setFeedback({ type: "error", text: json.error?.message ?? "Failed to update permissions." });
        return;
      }
      setRoles((prev) =>
        prev.map((r) =>
          r.id === selectedRole.id ? { ...r, permissions: json.data!.permissions } : r
        )
      );
      setFeedback({
        type: "success",
        text: `Permissions updated for ${selectedRole.name} and recorded in the audit log.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving permissions." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newRoleCode.trim().toUpperCase(),
          name: newRoleName.trim(),
          description: newRoleDescription.trim() || undefined,
          permissionCodes: [],
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: RoleSummary;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setFeedback({ type: "error", text: json.error?.message ?? "Failed to create role." });
        return;
      }
      const created: RoleSummary = { ...json.data, usersCount: 0 };
      setRoles((prev) => [...prev, created]);
      handleSelectRole(created);
      setShowCreateForm(false);
      setNewRoleCode("");
      setNewRoleName("");
      setNewRoleDescription("");
      setFeedback({ type: "success", text: `Custom role "${created.name}" created.` });
    } catch {
      setFeedback({ type: "error", text: "Network error while creating role." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustomRole() {
    if (!selectedRole || selectedRole.isSystem || !canManage) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/roles/${selectedRole.id}`, { method: "DELETE" });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json.error?.message ?? "Could not delete role." });
        return;
      }
      const remaining = roles.filter((r) => r.id !== selectedRole.id);
      setRoles(remaining);
      if (remaining[0]) handleSelectRole(remaining[0]);
      setFeedback({ type: "success", text: `Custom role "${selectedRole.name}" deleted.` });
    } catch {
      setFeedback({ type: "error", text: "Network error while deleting role." });
    } finally {
      setSaving(false);
    }
  }

  const isSuperAdminRole = selectedRole?.code === "SUPER_ADMIN";

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role="status"
          className={
            feedback.type === "success"
              ? "flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
              : "rounded border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          }
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : null}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Role Roster */}
        <aside className="rounded-lg border border-[#E2E7EE] bg-white p-4 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
            <h2 className="tracking-tight text-base font-bold text-[#202631]">
              System &amp; Custom Roles ({roles.length})
            </h2>
            {canManage ? (
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded bg-[#3979D5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC]"
              >
                <Plus className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                <span>New Role</span>
              </button>
            ) : null}
          </div>

          {showCreateForm && canManage ? (
            <form
              onSubmit={handleCreateRole}
              className="mt-3 space-y-2.5 rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3"
            >
              <input
                required
                value={newRoleCode}
                onChange={(e) => setNewRoleCode(e.target.value.toUpperCase())}
                placeholder="ROLE_CODE (e.g. AUDITOR)"
                className="h-9 w-full rounded border border-[#E2E7EE] bg-white px-2.5 font-mono text-xs"
              />
              <input
                required
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="Display Name (e.g. Internal Auditor)"
                className="h-9 w-full rounded border border-[#E2E7EE] bg-white px-2.5 text-xs"
              />
              <input
                value={newRoleDescription}
                onChange={(e) => setNewRoleDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="h-9 w-full rounded border border-[#E2E7EE] bg-white px-2.5 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC]"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <ul className="mt-3 space-y-1.5">
            {roles.map((role) => {
              const active = role.id === selectedRole?.id;
              return (
                <li key={role.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectRole(role)}
                    className={
                      active
                        ? "flex w-full items-center justify-between rounded border border-[#202631] bg-[#202631] px-3 py-2.5 text-left text-white"
                        : "flex w-full items-center justify-between rounded border border-transparent px-3 py-2.5 text-left text-[#202631] hover:border-[#E2E7EE] hover:bg-[#EAF1FC]/50"
                    }
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                        {role.code === "SUPER_ADMIN" ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#3979D5]" aria-hidden="true" />
                        ) : (
                          <Shield
                            className={
                              active
                                ? "h-3.5 w-3.5 shrink-0 text-[#3979D5]"
                                : "h-3.5 w-3.5 shrink-0 text-[#3979D5]"
                            }
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{role.name}</span>
                      </p>
                      <p
                        className={
                          active
                            ? "mt-0.5 font-mono text-[11px] text-slate-300"
                            : "mt-0.5 font-mono text-[11px] text-[#697586]"
                        }
                      >
                        {role.code} &middot; {role.usersCount} user(s)
                      </p>
                    </div>
                    <span
                      className={
                        active
                          ? "rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-[#3979D5]"
                          : "rounded bg-[#F3F5F8] px-2 py-0.5 text-[11px] font-semibold text-[#202631]"
                      }
                    >
                      {role.permissions.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Right Granular Permission Matrix */}
        <section className="rounded-lg border border-[#E2E7EE] bg-white p-5 lg:col-span-8">
          {selectedRole ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E7EE] pb-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#3979D5]">
                    {selectedRole.code}
                  </p>
                  <h2 className="mt-0.5 tracking-tight text-xl font-bold text-[#202631]">
                    {selectedRole.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#697586]">
                    {selectedRole.description ?? "Granular server-enforced module permissions."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canManage && !selectedRole.isSystem ? (
                    <button
                      type="button"
                      onClick={handleDeleteCustomRole}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete Role</span>
                    </button>
                  ) : null}
                  {canManage && !isSuperAdminRole ? (
                    <button
                      type="button"
                      onClick={handleSavePermissions}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                      <span>{saving ? "Saving..." : "Save Permissions"}</span>
                    </button>
                  ) : null}
                </div>
              </div>

              {isSuperAdminRole ? (
                <div className="mt-4 flex items-start gap-2.5 rounded border border-[#3979D5]/50 bg-[#3979D5]/10 p-3.5 text-xs text-white">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#202631]" aria-hidden="true" />
                  <p>
                    <strong>Super Admin Protection Active:</strong> Super Admin retains permanent,
                    immutable full-system permissions enforced on the backend API. Permissions
                    cannot be removed or downgraded.
                  </p>
                </div>
              ) : !canManage ? (
                <div className="mt-4 rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3 text-xs text-[#697586]">
                  Read-only view: Only users with <code className="font-mono">roles:manage</code>{" "}
                  permission may edit role assignments.
                </div>
              ) : null}

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {groupedPermissions.map(([moduleName, perms]) => (
                  <div
                    key={moduleName}
                    className="rounded border border-[#E2E7EE] bg-[#F3F5F8]/60 p-3.5"
                  >
                    <h3 className="border-b border-[#E2E7EE] pb-2 text-xs font-bold tracking-wider text-[#202631] uppercase">
                      {moduleName.replace(/_/g, " ")}
                    </h3>
                    <div className="mt-2.5 space-y-2">
                      {perms.map((perm) => {
                        const checked = isSuperAdminRole || draftPermissions.includes(perm.code);
                        return (
                          <label
                            key={perm.code}
                            className="flex cursor-pointer items-start gap-2.5 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!canManage || isSuperAdminRole}
                              onChange={() => togglePermission(perm.code)}
                              className="mt-0.5 h-4 w-4 rounded border-[#E2E7EE] accent-[#202631]"
                            />
                            <span className="min-w-0">
                              <span className="block font-mono font-semibold text-[#202631]">
                                {perm.code}
                              </span>
                              {perm.description ? (
                                <span className="block text-[11px] text-[#697586]">
                                  {perm.description}
                                </span>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </section>
      </div>

      {/* Permission Change Audit Log */}
      <section className="rounded-lg border border-[#E2E7EE] bg-white p-5">
        <h2 className="tracking-tight text-base font-bold text-[#202631]">
          Recent Role &amp; Permission Audit Log
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E7EE] bg-[#F3F5F8] text-[#697586] uppercase">
                <th className="px-3 py-2.5">Timestamp (UTC)</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE]">
              {recentAuditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-[#697586]">
                    No role permission changes logged yet.
                  </td>
                </tr>
              ) : (
                recentAuditLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2.5 font-mono text-[#697586]">{entry.createdAt}</td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#202631]">
                      {entry.action}
                    </td>
                    <td className="px-3 py-2.5 text-[#202631]">{entry.actorName}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#697586]">
                      {entry.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
