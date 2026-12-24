"use client";

import { Copy, Share2, UserPlus } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth";
import { useToast } from "@/components/toast";
import { ActionButton, Button, Dialog, Field, Input, LoadError, Loading, PageHeader, Select } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { ROLE_LABEL, ROLE_SUMMARY } from "@/lib/format";
import type { Role, Team } from "@/lib/types";

const ROLES: Role[] = ["WAITER", "KITCHEN", "CASHIER", "OWNER_ADMIN"];

export default function TeamPage() {
  const { root } = useWorkspace();
  const { user } = useAuth();
  const { data, error, mutate } = useSWR(`${root}/team`, api.get<Team>);
  const [inviting, setInviting] = useState(false);
  const toast = useToast();

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading your team" />;
  const act = (work: () => Promise<unknown>, done?: string) =>
    toast.run(async () => {
      await work();
      await mutate();
    }, done);

  return (
    <>
      <PageHeader title="Team">
        <Button onClick={() => setInviting(true)}><UserPlus className="size-5" /> Invite someone</Button>
      </PageHeader>
      <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
        {data.members.map((member) => {
          const isSelf = member.user.id === user?.id;
          return (
            <li key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className={`min-w-48 flex-1 ${member.isActive ? "" : "opacity-55"}`}>
                <p className="text-lg leading-tight font-semibold">{member.user.name}{isSelf && " (you)"}</p>
                <p className="text-muted">{member.user.email}</p>
              </div>
              {member.isActive ? (
                <>
                  <Select
                    aria-label={`Role of ${member.user.name}`}
                    value={member.role}
                    disabled={isSelf}
                    onChange={(event) => void act(() => api.patch(`${root}/team/${member.id}`, { role: event.target.value }), "Role changed")}
                    className="w-32! disabled:opacity-60"
                  >
                    {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
                  </Select>
                  <ActionButton variant="danger" disabled={isSelf} action={() => act(() => api.patch(`${root}/team/${member.id}`, { isActive: false }), `${member.user.name} can no longer sign in here`)}>
                    Remove
                  </ActionButton>
                </>
              ) : (
                <ActionButton variant="secondary" action={() => act(() => api.patch(`${root}/team/${member.id}`, { isActive: true }), "Access restored")}>
                  Restore access
                </ActionButton>
              )}
            </li>
          );
        })}
      </ul>
      {data.invites.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-xl font-bold">Waiting to join</h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
            {data.invites.map((invite) => (
              <li key={invite.id} className="flex items-center gap-3 px-4 py-3">
                <p className="flex-1">
                  <span className="text-lg font-semibold">{invite.name}</span>
                  <span className="block text-muted">{ROLE_LABEL[invite.role]} · link works until {new Date(invite.expiresAt).toLocaleDateString()}</span>
                </p>
                <ActionButton variant="danger" action={() => act(() => api.delete(`${root}/invites/${invite.id}`), "Invite cancelled")}>Cancel</ActionButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      {inviting && <InviteDialog onClose={() => setInviting(false)} onCreated={() => void mutate()} />}
    </>
  );
}

function InviteDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { root, restaurant } = useWorkspace();
  const [invite, setInvite] = useState<{ name: string; url: string } | null>(null);
  const [role, setRole] = useState<Role>("WAITER");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  if (invite) {
    const message = `Join ${restaurant.name}: ${invite.url}`;
    return (
      <Dialog title={`Send this link to ${invite.name}`} onClose={onClose}>
        <p className="mb-3 text-muted">They choose their own password. The link works once, for 7 days, and is shown only now.</p>
        <Input readOnly value={invite.url} onFocus={(event) => event.target.select()} aria-label="Invite link" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void toast.run(() => navigator.clipboard.writeText(invite.url), "Link copied")}><Copy className="size-4" /> Copy link</Button>
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 font-semibold hover:border-brand-mid">
            <Share2 className="size-4" /> Send on WhatsApp
          </a>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Invite someone" onClose={onClose} footer={<Button type="submit" form="invite" busy={busy}>Create invite link</Button>}>
      <form
        id="invite"
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name");
          setBusy(true);
          await toast.run(async () => {
            setInvite(await api.post(`${root}/invites`, { name, role }));
            onCreated();
          });
          setBusy(false);
        }}
      >
        <Field label="Their name"><Input name="name" required minLength={2} maxLength={100} autoFocus /></Field>
        <fieldset>
          <legend className="mb-2 font-semibold">Role</legend>
          <div className="grid gap-2">
            {ROLES.map((option) => (
              <label key={option} className="rounded-lg border border-line px-4 py-2.5 has-checked:border-brand has-checked:bg-brand-wash has-focus-visible:outline-2 has-focus-visible:outline-brand-mid">
                <input type="radio" name="role" className="sr-only" checked={role === option} onChange={() => setRole(option)} />
                <span className="font-semibold">{ROLE_LABEL[option]}</span>
                <span className="block text-muted">{ROLE_SUMMARY[option]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
