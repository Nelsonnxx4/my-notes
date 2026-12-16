import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, X } from "lucide-react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { errorMessage, grantAccess, listMembers, revokeAccess } from "@/api/workspace.api";
import { editorMetadataAction, primaryButton } from "@/styles/buttons";

function AccessForm({ id, close }: { id: string; close: () => void }) {
  const [email, setEmail] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [notice, setNotice] = useState("");
  const client = useQueryClient();
  const key = ["members", id];
  const members = useQuery({ queryKey: key, queryFn: () => listMembers(id), staleTime: 0 });
  const change = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onMutate: () => setNotice(""),
    onSuccess: () => {
      setNotice("Access updated.");
      return client.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <div className="space-y-4 p-5">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Share note</h2>
        <button aria-label="Close sharing" className="grid size-11 place-items-center" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <p className="text-sm text-[var(--app-muted)]">
        Share this note and its voice memo with another Not-lify account.
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          change.mutate(() => grantAccess(id, email.trim(), canEdit), { onSuccess: () => setEmail("") });
        }}
      >
        <label className="grid min-w-0 flex-[1_1_13rem] gap-1 text-sm">
          Account email
          <input
            className="min-h-11 min-w-0 rounded-lg border border-[var(--app-control)] bg-[var(--app-surface)] px-3"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <select
          className="min-h-11 rounded-lg bg-[var(--app-raised)] px-2"
          aria-label="Access level"
          value={canEdit ? "edit" : "view"}
          onChange={(e) => setCanEdit(e.target.value === "edit")}
        >
          <option value="view">Can view</option>
          <option value="edit">Can edit</option>
        </select>
        <button className={primaryButton + " min-h-11 px-4"} disabled={change.isPending}>
          Grant access
        </button>
      </form>
      <section className="border-t border-[var(--app-rule)] pt-3">
        <h3 className="font-semibold">People with access</h3>
        {members.isPending && <p role="status">Loading people…</p>}
        {members.isError && (
          <p role="alert">
            Couldn’t load access.{" "}
            <button className={editorMetadataAction} onClick={() => members.refetch()}>
              Retry
            </button>
          </p>
        )}
        {members.data?.length === 0 && (
          <p className="mt-1 text-sm text-[var(--app-muted)]">Only you have access.</p>
        )}
        {members.data?.map(({ user, canEdit: editable }) => (
          <div key={user.id} className="flex flex-wrap items-center gap-2 py-1 text-sm">
            <span className="min-w-0 flex-1 break-all">{user.email}</span>
            <select
              aria-label={"Access for " + user.email}
              className="min-h-11 bg-[var(--app-surface)]"
              value={editable ? "edit" : "view"}
              disabled={change.isPending}
              onChange={(e) => {
                const edit = e.target.value === "edit";
                change.mutate(() => grantAccess(id, user.email, edit));
              }}
            >
              <option value="view">Can view</option>
              <option value="edit">Can edit</option>
            </select>
            <button
              className={editorMetadataAction}
              disabled={change.isPending}
              aria-label={"Remove access for " + user.email}
              onClick={() => change.mutate(() => revokeAccess(id, user.id))}
            >
              Remove
            </button>
          </div>
        ))}
      </section>
      <p role="status" className="text-sm">
        {change.isError ? errorMessage(change.error, "Couldn’t change access. Try again.") : notice}
      </p>
    </div>
  );
}

export default function ShareNote({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={editorMetadataAction} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Users size={16} aria-hidden="true" />
        Share note
      </button>
      {open && (
        <WorkspaceDialog title="Share note" isOpen onClose={() => setOpen(false)}>
          <AccessForm id={id} close={() => setOpen(false)} />
        </WorkspaceDialog>
      )}
    </>
  );
}
