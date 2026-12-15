"use client";

import { useState } from "react";
import { can, ROLE_LABEL } from "@/lib/access";
import { counts, sum } from "@/lib/analytics";
import { CURRENT_MONTH } from "@/lib/data";
import { formatCurrency, formatDate, monthKey } from "@/lib/format";
import {
  changeRole,
  inviteUser,
  removeUser,
  toast,
  useAppState,
  useCurrentUser,
  type InviteInput,
} from "@/lib/store";
import { DEPARTMENTS, type Department, type Role, type User } from "@/lib/types";
import { Dialog } from "../dialog";
import { IconMail, IconPlus, IconSearch, IconTrash, IconUsers } from "../icons";
import { StatTile } from "../stat-tile";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  NoAccess,
  PageHeader,
  Select,
  useTransientState,
} from "../ui";

export function TeamView() {
  const state = useAppState();
  const user = useCurrentUser();
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState<"all" | Department>("all");
  const [inviting, setInviting] = useTransientState(false);
  const [removing, setRemoving] = useTransientState<User | null>(null);

  if (!can(user, "team")) {
    return (
      <>
        <PageHeader title="Team" />
        <NoAccess title="Team management is for managers and owners" description="Ask your manager if you need to update someone's details." />
      </>
    );
  }

  const isOwner = user.role === "owner";
  const scope = isOwner ? state.users : state.users.filter((u) => u.id === user.id || u.managerId === user.id);
  const q = query.trim().toLowerCase();
  const members = scope
    .filter((u) => dept === "all" || u.department === dept)
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.title.toLowerCase().includes(q))
    .sort((a, b) => ["owner", "manager", "employee"].indexOf(a.role) - ["owner", "manager", "employee"].indexOf(b.role) || a.name.localeCompare(b.name));

  const spendOf = (id: string) =>
    sum(state.expenses.filter((e) => e.userId === id && counts(e) && monthKey(e.date) === CURRENT_MONTH));
  const nameOf = (id?: string) => state.users.find((u) => u.id === id)?.name ?? "—";
  const invited = scope.filter((u) => u.status === "invited");
  const teamSpend = scope.reduce((s, u) => s + spendOf(u.id), 0);

  return (
    <>
      <PageHeader
        title="Team"
        description={isOwner ? "Everyone at the company, their roles and who approves their expenses." : `You and your ${user.department} direct reports.`}
        actions={
          can(user, "invite") && (
            <Button onClick={() => setInviting(true)}>
              <IconPlus size={17} /> Invite member
            </Button>
          )
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatTile label="Active members" value={scope.length - invited.length} icon={IconUsers} />
        <StatTile label="Pending invites" value={invited.length} icon={IconMail} />
        <StatTile
          label="Team spend this month"
          value={formatCurrency(teamSpend, { whole: true })}
          icon={IconUsers}
          footnote={<span>Across {new Set(scope.map((u) => u.department)).size} departments</span>}
        />
      </div>

      <Card>
        <div className="flex flex-wrap gap-2 border-b border-border p-4">
          <div className="relative min-w-52 flex-1">
            <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
            <Input
              type="search"
              aria-label="Search people"
              placeholder="Search name, email or title"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {isOwner && (
            <Select aria-label="Department" className="w-auto" value={dept} onChange={(e) => setDept(e.target.value as typeof dept)}>
              <option value="all">All departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          )}
        </div>

        {members.length === 0 ? (
          <EmptyState icon={IconUsers} title="No one matches" description="Try a different search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted">
                  <th scope="col" className="px-4 py-3 font-medium">Member</th>
                  <th scope="col" className="px-4 py-3 font-medium">Role</th>
                  <th scope="col" className="px-4 py-3 font-medium">Department</th>
                  <th scope="col" className="px-4 py-3 font-medium">Approver</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Spend this month</th>
                  {isOwner && <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.name} size={34} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium text-fg">
                            {m.name}
                            {m.id === user.id && <Badge tone="brand">You</Badge>}
                            {m.status === "invited" && <Badge tone="warning">Invited</Badge>}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {m.title} · {m.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {isOwner && m.role !== "owner" ? (
                        <Select
                          aria-label={`Role for ${m.name}`}
                          className="h-8 w-auto text-[13px]"
                          value={m.role}
                          onChange={(e) => {
                            const role = e.target.value as Exclude<Role, "owner">;
                            changeRole(m.id, role);
                            toast(`${m.name} is now ${role === "manager" ? "a manager" : "an employee"}.`);
                          }}
                        >
                          <option value="manager">Manager</option>
                          <option value="employee">Employee</option>
                        </Select>
                      ) : (
                        <Badge tone={m.role === "owner" ? "brand" : "neutral"}>{ROLE_LABEL[m.role]}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{m.department}</td>
                    <td className="px-4 py-3 text-muted">{m.role === "owner" ? "—" : nameOf(m.managerId)}</td>
                    <td className="px-4 py-3 text-right font-medium text-fg tabular-nums">
                      {formatCurrency(spendOf(m.id))}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right">
                        {m.role !== "owner" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove ${m.name}`}
                            onClick={() => setRemoving(m)}
                          >
                            <IconTrash size={15} />
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        size="sm"
        title={`Remove ${removing?.name ?? ""}?`}
        description="They lose access right away. Their past expenses stay in reports."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (removing) {
                  removeUser(removing.id);
                  toast(`${removing.name} was removed.`);
                }
                setRemoving(null);
              }}
            >
              Remove member
            </Button>
          </>
        }
      >
        {removing && state.users.some((u) => u.managerId === removing.id) ? (
          <p className="text-sm text-fg">
            {removing.name} approves expenses for{" "}
            {state.users.filter((u) => u.managerId === removing.id).length} people. Their approvals will move to you.
          </p>
        ) : (
          <p className="text-sm text-muted">Joined {removing ? formatDate(removing.joinedAt) : ""}.</p>
        )}
      </Dialog>
    </>
  );
}

const EMPTY_INVITE = { name: "", email: "", title: "" };

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useAppState();
  const user = useCurrentUser();
  const isOwner = user.role === "owner";
  const [form, setForm] = useState(EMPTY_INVITE);
  const [role, setRole] = useState<InviteInput["role"]>("employee");
  const [department, setDepartment] = useState<Department>(user.department);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const close = () => {
    setForm(EMPTY_INVITE);
    setErrors({});
    setRole("employee");
    onClose();
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Enter their full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = "Enter a valid email address.";
    else if (state.users.some((u) => u.email.toLowerCase() === form.email.trim().toLowerCase()))
      e.email = "Someone with this email is already on the team.";
    setErrors(e);
    if (Object.keys(e).length) return;
    inviteUser({
      name: form.name.trim(),
      email: form.email.trim(),
      title: form.title.trim() || (role === "manager" ? "Manager" : "Team member"),
      role,
      department: isOwner ? department : user.department,
      managerId: isOwner ? undefined : user.id,
    });
    toast(`Invite sent to ${form.email.trim()}.`);
    close();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Invite a team member"
      description="They'll get an email to join and can start submitting expenses."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <IconMail size={16} /> Send invite
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="sm:col-span-2">
          <Field label="Full name" error={errors.name}>
            {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />}
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Work email" error={errors.email}>
            {(p) => (
              <Input {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@company.com" />
            )}
          </Field>
        </div>
        <Field label="Job title" optional>
          {(p) => <Input {...p} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
        </Field>
        <Field label="Role" hint={isOwner ? undefined : "Managers can invite employees to their team."}>
          {(p) => (
            <Select {...p} value={role} disabled={!isOwner} onChange={(e) => setRole(e.target.value as InviteInput["role"])}>
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
            </Select>
          )}
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Department"
            hint={
              role === "manager"
                ? "Managers report to the owner."
                : "Their expenses go to this department's manager for approval."
            }
          >
            {(p) => (
              <Select
                {...p}
                value={isOwner ? department : user.department}
                disabled={!isOwner}
                onChange={(e) => setDepartment(e.target.value as Department)}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
