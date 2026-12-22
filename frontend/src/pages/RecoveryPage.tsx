import EmptyStateArt from "@/components/EmptyStateArt";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getNote, getTrash, getVersion, getVersions, restoreNote, updateNote } from "@/api/notes.api";
import NotePreview from "@/components/NotePreview";
import { broadcastNotesChanged } from "@/lib/noteEvents";

const button = "min-h-11 rounded-lg px-3 font-semibold text-[var(--app-focus)] hover:bg-[var(--app-focus-soft)]";

function History({ id }: { id: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [selected, setSelected] = useState("");
  const current = useQuery({ queryKey: ["history-current", id], queryFn: () => getNote(id) });
  const list = useInfiniteQuery({
    queryKey: ["versions", id], initialPageParam: "",
    queryFn: ({ pageParam }) => getVersions(id, pageParam || undefined),
    getNextPageParam: page => page.length === 50 ? page[49].id : undefined,
  });
  const versions = list.data?.pages.flat();
  const version = useQuery({ queryKey: ["version", id, selected], queryFn: () => getVersion(id, selected), enabled: !!selected });
  const restore = useMutation({
    mutationFn: async () => updateNote(id, { title: version.data!.title, content: version.data!.content ?? "", expected_updated_at: current.data!.updatedAt }),
    onSuccess: note => {
      client.setQueryData(["note", id], note);
      void client.invalidateQueries({ queryKey: ["notes"] });
      void client.invalidateQueries({ queryKey: ["versions", id] });
      broadcastNotesChanged();
      navigate("/notes/" + id);
    },
    onError: () => { void current.refetch(); void list.refetch(); },
  });
  return <>
    <Link className={button} to={"/notes/" + id}>Back to note</Link>
    <h1 className="my-4 mobile-page-title text-3xl font-semibold">Version history</h1>
    {list.isPending && <p>Loading versions…</p>}
    {(list.isError || current.isError || version.isError) && <p role="alert">Couldn’t load note history.</p>}
    {versions?.length === 0 && <p>Earlier versions appear here after you change the title or text.</p>}
    {versions?.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id}
      className={button + " block text-left"} onClick={() => setSelected(item.id)}>
      {new Date(item.createdAt).toLocaleString()} · {item.title}
    </button>)}
    {list.hasNextPage && <button className={button} disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Older versions</button>}
    {version.data && <section className="mt-4 space-y-2"><NotePreview {...version.data} />
      <button className={button} disabled={!current.data || restore.isPending} onClick={() => restore.mutate()}>Restore this version</button>
    </section>}
    {restore.isError && <p role="alert">Couldn’t restore this version. Review the latest note and try again.</p>}
  </>;
}

function Trash() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["trash"], queryFn: getTrash });
  const restore = useMutation({ mutationFn: restoreNote, onSuccess: () => {
    void client.invalidateQueries();
    broadcastNotesChanged();
  } });
  return <>
    <h1 className="mb-6 mobile-page-title text-3xl font-semibold">Trash</h1>
    {list.isPending && <p>Loading deleted notes…</p>}
    {list.isError && <p role="alert">Couldn’t load deleted notes. <button onClick={() => list.refetch()}>Retry</button></p>}
    {list.data?.length === 0 && <div className="empty-collection"><EmptyStateArt scene="trash" /><h2>Trash is empty.</h2></div>}
    {list.data?.map(note => <article key={note.id} className="flex items-center justify-between gap-3 border-b border-[var(--app-rule)] py-3">
      <div><h2 className="break-words font-semibold">{note.title}</h2><p className="text-sm text-[var(--app-muted)]">Deleted {new Date(note.deletedAt).toLocaleString()}</p></div>
      <button className={button} disabled={restore.isPending} onClick={() => restore.mutate(note.id)}>Restore</button>
    </article>)}
    {restore.isError && <p role="alert">Couldn’t restore this note. Try again.</p>}
  </>;
}

export default function RecoveryPage() {
  const { id } = useParams();
  return <main className="mobile-workspace-page mx-auto min-h-svh max-w-3xl px-5 pt-20 pb-28">{id ? <History key={id} id={id} /> : <Trash />}</main>;
}
