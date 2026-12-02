"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Plus, Search, UserCog } from "lucide-react";

export interface AdminUserItem {
  id: string;
  email: string;
  mobile: string | null;
  fullName: string;
  status: string;
  lastLoginAt: string | null;
  createdAt: string;
  role: { id: string; code: string; name: string };
  member: { id: string; membershipNumber: string } | null;
}

export interface RoleOption {
  code: string;
  name: string;
}

export function UsersManagementClient({
  initialUsers,
  roles,
  canCreate,
  canEdit,
  canDelete,
  actorRole,
}: {
  initialUsers: AdminUserItem[];
  roles: RoleOption[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  actorRole: string;
}) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [newUser, setNewUser] = useState({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    roleCode: roles.find((r) => r.code !== "SUPER_ADMIN" && r.code !== "MEMBER")?.code ?? "ADMIN",
  });
  const [submitting, setSubmitting] = useState(false);

  async function fetchUsers(searchQ = query, searchRole = roleFilter) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: "1", pageSize: "30" });
      if (searchQ.trim()) params.set("q", searchQ.trim());
      if (searchRole) params.set("role", searchRole);
      const res = await fetch(`/api/v1/admin/users?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setUsers(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newUser.fullName,
          email: newUser.email,
          mobile: newUser.mobile.trim() || undefined,
          password: newUser.password,
          roleCode: newUser.roleCode,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to create user account.",
        });
        return;
      }
      setShowCreate(false);
      setNewUser({
        fullName: "",
        email: "",
        mobile: "",
        password: "",
        roleCode: "ADMIN",
      });
      setFeedback({ type: "success", text: `Staff user account created for ${json.data.email}.` });
      await fetchUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error creating user." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleOrStatusUpdate(
    userId: string,
    payload: { roleCode?: string; status?: "ACTIVE" | "INACTIVE" | "SUSPENDED" }
  ) {
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to update user account.",
        });
        return;
      }
      setFeedback({ type: "success", text: `Updated ${json.data.fullName} successfully.` });
      await fetchUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error updating user." });
    }
  }

  async function handleDeactivate(userId: string, email: string) {
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/users/${userId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Unable to deactivate account.",
        });
        return;
      }
      setFeedback({ type: "success", text: `Account ${email} deactivated.` });
      await fetchUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error deactivating account." });
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
          }}
          className="flex flex-1 flex-wrap items-center gap-2"
        >
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, or mobile"
              className="h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] pr-3 pl-9 text-xs focus:border-[#3979D5] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              fetchUsers(query, e.target.value);
            }}
            className="h-[38px] rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs focus:border-[#3979D5] focus:bg-white focus:outline-none"
          >
            <option value="">All Roles</option>
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={loading}
            className="h-[38px] rounded bg-[#3979D5] px-4 text-xs font-semibold text-white hover:bg-[#2D67BC]"
          >
            {loading ? "Filtering..." : "Filter"}
          </button>
        </form>

        {canCreate ? (
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex h-[38px] items-center gap-1.5 rounded bg-[#3979D5] px-4 text-xs font-bold text-white transition hover:bg-[#2D67BC]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Staff User</span>
          </button>
        ) : null}
      </div>

      {showCreate && canCreate ? (
        <form
          onSubmit={handleCreateUser}
          className="rounded-lg border border-[#E2E7EE] bg-white p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#E2E7EE] pb-3">
            <UserCog className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <h2 className="tracking-tight text-base font-bold text-[#202631]">
              Create Administrative / Staff Account
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                Full Name
              </label>
              <input
                required
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                Email Address
              </label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                Mobile (Optional)
              </label>
              <input
                value={newUser.mobile}
                onChange={(e) => setNewUser({ ...newUser, mobile: e.target.value })}
                placeholder="10 digits"
                className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                Role Assignment
              </label>
              <select
                value={newUser.roleCode}
                onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })}
                className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
              >
                {roles
                  .filter((r) => actorRole === "SUPER_ADMIN" || r.code !== "SUPER_ADMIN")
                  .map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202631] uppercase">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="mt-1 h-[38px] w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] px-3 text-xs"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC]"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              <span>Create Account</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#202631]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E7EE] bg-[#F3F5F8] text-[#697586] uppercase">
              <tr>
                <th className="px-4 py-3">Name &amp; Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Login</th>
                {canEdit || canDelete ? <th className="px-4 py-3 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE]">
              {users.map((u) => {
                const lockedSuperAdmin =
                  u.role.code === "SUPER_ADMIN" && actorRole !== "SUPER_ADMIN";
                return (
                  <tr key={u.id} className="hover:bg-[#EAF1FC]/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#202631]">{u.fullName}</p>
                      <p className="text-[11px] text-[#697586]">{u.email}</p>
                      {u.member ? (
                        <p className="font-mono text-[10px] text-[#3979D5]">
                          Member: {u.member.membershipNumber}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit && !lockedSuperAdmin && !u.member ? (
                        <select
                          aria-label={`Change role for ${u.fullName}`}
                          value={u.role.code}
                          onChange={(e) =>
                            handleRoleOrStatusUpdate(u.id, { roleCode: e.target.value })
                          }
                          className="rounded border border-[#E2E7EE] bg-white px-2 py-1 text-xs font-medium text-[#202631]"
                        >
                          {roles
                            .filter((r) => actorRole === "SUPER_ADMIN" || r.code !== "SUPER_ADMIN")
                            .map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <span className="rounded bg-[#202631]/10 px-2 py-0.5 font-semibold text-[#202631]">
                          {u.role.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          u.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                            : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#697586]">
                      {u.lastLoginAt ? u.lastLoginAt.slice(0, 10) : "Never"}
                    </td>
                    {canEdit || canDelete ? (
                      <td className="px-4 py-3 text-right space-x-2">
                        {canEdit && !lockedSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleRoleOrStatusUpdate(u.id, {
                                status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                              })
                            }
                            className="rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
                          >
                            {u.status === "ACTIVE" ? "Suspend" : "Activate"}
                          </button>
                        ) : null}
                        {canDelete && !lockedSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleDeactivate(u.id, u.email)}
                            className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            Deactivate
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
