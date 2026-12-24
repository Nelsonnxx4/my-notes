import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, X } from "lucide-react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { usePreferences } from "@/contexts/Preferences";
import { cancelInvitation, errorMessage, grantAccess, inviteByEmail, listMembers, resendInvitation, revokeAccess } from "@/api/workspace.api";
import { editorMetadataAction, primaryButton } from "@/styles/buttons";

function AccessForm({ id, close }: { id: string; close: () => void }) {
  const [email, setEmail] = useState("");
  const {prefs}=usePreferences();
  const [canEdit, setCanEdit] = useState(prefs.defaultEdit);
  const [audio,setAudio]=useState(false);
  const includeAudio=prefs.shareAudio==="always" || (prefs.shareAudio==="ask" && audio);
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
  const grant = useMutation({
    mutationFn: (recipient: { email: string; canEdit?: boolean }) => recipient.canEdit === undefined
      ? resendInvitation(id, recipient.email) : inviteByEmail(id, recipient.email, recipient.canEdit,includeAudio),
    onMutate: () => { setNotice(""); change.reset(); },
    onSuccess: (delivery, recipient) => {
      if ((delivery?.sent || delivery?.muted) && recipient.canEdit !== undefined) {
        setEmail(""); setAudio(false); setCanEdit(prefs.defaultEdit);
      }
      if(delivery?.muted){
        setNotice("Access saved. Email is disabled for this recipient.");
        return client.invalidateQueries({queryKey:key});
      }
      setNotice(delivery?.sent ? "Invitation sent." : "Access saved. Email couldn’t be sent. Select Resend to retry.");
      return client.invalidateQueries({ queryKey: key });
    },
  });
  const grantError = grant.isError ? errorMessage(grant.error, "Couldn’t grant access. Try again.") : "";
  const missingAccount = grantError === "Ask this person to sign in to Not-lify first.";
  return (
    <div className="space-y-4 p-5">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Share note</h2>
        <button aria-label="Close sharing" className="grid size-11 place-items-center" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <p className="text-sm text-[var(--app-muted)]">
        Invite someone by email. Voice memo access covers current and future recordings on this note.
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (change.isPending || grant.isPending) return;
          grant.mutate({ email: email.trim(), canEdit });
        }}
      >
        <label className="grid min-w-0 flex-[1_1_13rem] gap-1 text-sm">
          Account email
          <input
            className="min-h-[var(--mobile-control-height,2.75rem)] min-w-0 rounded-lg border border-[var(--app-control)] bg-[var(--app-surface)] px-3"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            spellCheck={false}
            readOnly={grant.isPending}
            aria-invalid={missingAccount || undefined}
            aria-describedby={grantError ? "share-grant-error" : undefined}
            value={email}
            onChange={(event) => { setEmail(event.target.value); setAudio(false); grant.reset(); setNotice(""); }}
          />
        </label>
        <select
          className="min-h-11 rounded-lg bg-[var(--app-raised)] px-2"
          aria-label="Access level"
          disabled={grant.isPending}
          value={canEdit ? "edit" : "view"}
          onChange={(e) => setCanEdit(e.target.value === "edit")}
        >
          <option value="view">Can view</option>
          <option value="edit">Can edit</option>
        </select>
        <button className={primaryButton + " min-h-11 px-4"} disabled={change.isPending || grant.isPending}>
          {grant.isPending && grant.variables.canEdit !== undefined ? "Sending…" : "Grant access"}
        </button>
        {prefs.shareAudio==="ask" ? <label className="flex w-full items-center gap-2 text-sm">
          <input type="checkbox" checked={audio} disabled={grant.isPending} onChange={e=>setAudio(e.target.checked)}/>Include voice memos
        </label>:<p className="w-full text-sm">New shares {includeAudio?"include":"exclude"} voice memos.</p>}
        {grantError && <p id="share-grant-error" role="alert" className="w-full break-words text-sm text-[var(--app-negative)]">
          {missingAccount
            ? "Account not found. Check the email address."
            : grantError}
        </p>}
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
        {members.data?.map(({ user, canEdit: editable, pending, includeAudio:allowed }) => (
          <div key={user.id} className="flex flex-wrap items-center gap-2 py-1 text-sm">
            <span className="min-w-0 basis-full break-all">{user.email}{pending && " · Pending"}</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" aria-label={"Voice memos for "+user.email} checked={!!allowed} disabled={change.isPending || grant.isPending}
                onChange={e=>{const checked=e.target.checked;change.mutate(()=>grantAccess(id,user.email,editable,checked))}}/>Voice memos
            </label>
            <select
              aria-label={"Access for " + user.email}
              className="min-h-11 bg-[var(--app-surface)]"
              value={editable ? "edit" : "view"}
              disabled={change.isPending || grant.isPending}
              onChange={(e) => {
                const edit = e.target.value === "edit";
                change.mutate(() => grantAccess(id, user.email, edit));
              }}
            >
              <option value="view">Can view</option>
              <option value="edit">Can edit</option>
            </select>
            <button className={editorMetadataAction} disabled={change.isPending || grant.isPending}
              onClick={() => grant.mutate({ email: user.email })}>
              {grant.isPending && grant.variables.canEdit === undefined && grant.variables.email === user.email ? "Sending…" : "Resend"}
            </button>
            <button
              className={editorMetadataAction}
              disabled={change.isPending || grant.isPending}
              aria-label={"Remove access for " + user.email}
              onClick={() => change.mutate(() => pending ? cancelInvitation(id, user.id) : revokeAccess(id, user.id))}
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
