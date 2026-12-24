import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mic, X } from "lucide-react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import type { Editor } from "@tiptap/react";
import { AssistantPanel } from "./Assistant";
import { usePreferences } from "@/contexts/Preferences";
import { errorMessage, fetchAudio, getMemo, removeMemo, uploadMemo } from "@/api/workspace.api";
import { editorMetadataAction, primaryButton, secondaryButton } from "@/styles/buttons";

const limit = 5 * 1024 * 1024;
const recordLimit = 120;
const button = secondaryButton + " min-h-11 px-3";
const fileTypes: Record<string, string> = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

function AudioPlayer({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  const [playbackError, setPlaybackError] = useState(false);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    setPlaybackError(false);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  if (!url) return null;
  const mime = blob.type.split(";")[0];
  const extension = Object.keys(fileTypes).find((key) => fileTypes[key] === mime) ?? "audio";
  return (
    <div>
      <audio
        aria-label="Voice memo playback"
        className="w-full"
        controls
        preload="metadata"
        src={url}
        onError={() => setPlaybackError(true)}
      />
      {playbackError && (
        <p role="status" className="mt-2 text-sm">
          This browser couldn’t play the memo. Download it to listen in another player.
        </p>
      )}
      <a className={editorMetadataAction} href={url} download={"voice-memo." + extension}>
        Download audio
      </a>
    </div>
  );
}

function StoredAudio({ id, memoId }: { id: string; memoId: string }) {
  const audio = useQuery({
    queryKey: ["audio", id, memoId],
    queryFn: ({ signal }) => fetchAudio(id, memoId, signal),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  if (audio.isError)
    return (
      <p role="alert">
        Couldn’t load audio.{" "}
        <button className={editorMetadataAction} onClick={() => audio.refetch()}>
          Retry
        </button>
      </p>
    );
  return audio.data ? <AudioPlayer blob={audio.data} /> : <p role="status">Loading audio…</p>;
}

function MemoDialog({ id, owner, close, editor }: { id: string; owner: boolean; close: () => void; editor?: Editor | null }) {
  const memo = useQuery({
    queryKey: ["memo", id],
    queryFn: () => getMemo(id),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const { prefs } = usePreferences();
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const active = recorder.current;
      if (active && active.state !== "inactive") active.stop();
      active?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const start = Date.now();
    const tick = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000);
      setElapsed(seconds);
      if (seconds >= recordLimit && recorder.current?.state === "recording") recorder.current.stop();
    }, 250);
    return () => clearInterval(tick);
  }, [recording]);
  useEffect(() => {
    if (!draft && !recording) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft, recording]);

  async function record() {
    setMessage("");
    setWorking("Waiting for microphone…");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const active = new MediaRecorder(stream, {
        ...(mimeType && { mimeType }),
        audioBitsPerSecond: 64000,
      });
      recorder.current = active;
      const chunks: Blob[] = [];
      let size = 0;
      let failed = false;
      active.ondataavailable = (event) => {
        if (!event.data.size || recorder.current !== active || !alive.current) return;
        setHasAudio(true);
        size += event.data.size;
        if (size <= limit) chunks.push(event.data);
        else if (active.state === "recording") active.stop();
      };
      active.onerror = () => {
        failed = true;
        active.stream.getTracks().forEach((track) => track.stop());
        if (active.state !== "inactive") active.stop();
        if (alive.current) {
          setRecording(false);
          setMessage("Recording was interrupted. Try again or choose a file.");
        }
      };
      active.onstop = () => {
        active.stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        if (!alive.current) return;
        setRecording(false);
        if (failed) return;
        if (!size) {
          setMessage("No audio was captured. Check your microphone and try again.");
          return;
        }
        if (size > limit) {
          setMessage("Try a shorter recording, up to 5 MB.");
          return;
        }
        setDraft(new Blob(chunks, { type: active.mimeType || chunks[0].type }));
        setMessage("Recording ready to preview.");
      };
      setHasAudio(false);
      active.start(250);
      setElapsed(0);
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (alive.current)
        setMessage("Couldn’t start the microphone. Check microphone access or choose an audio file.");
    } finally {
      if (alive.current) setWorking("");
    }
  }
  function choose(file?: File) {
    if (!file) return;
    const type = fileTypes[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;
    if (!file.size || file.size > limit) {
      setMessage("Choose a nonempty audio file up to 5 MB.");
      return;
    }
    if (!Object.values(fileTypes).includes(type)) {
      setMessage("Choose a WebM, Ogg, M4A, MP3 or WAV file.");
      return;
    }
    setDraft(file.slice(0, file.size, type));
    setMessage(file.name);
  }
  async function persist(action: "add" | "remove") {
    setWorking(action === "add" ? "Saving audio…" : "Removing audio…");
    setMessage("");
    try {
      if (action === "add" && draft) await uploadMemo(id, draft);
      if (action === "remove" && memo.data) await removeMemo(id, memo.data.id);
      setDraft(null);
      setConfirmRemove(false);
      setMessage(action === "add" ? "Voice memo saved." : "Voice memo removed.");
    } catch (error) {
      setMessage(errorMessage(error, "Couldn’t update the voice memo. Try again."));
    } finally {
      await memo.refetch();
      setWorking("");
    }
  }
  function requestClose() {
    if (working && working !== "Waiting for microphone…") return;
    if (draft || recording) setConfirmClose(true);
    else close();
  }
  return (
    <WorkspaceDialog title="Voice memo" isOpen onClose={requestClose}>
      <div className="space-y-4 p-5">
        <header className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Voice memo</h2>
          <button
            aria-label="Close voice memo"
            className="grid size-11 place-items-center"
            onClick={requestClose}
          >
            <X size={18} />
          </button>
        </header>
        {memo.isPending && <p>Loading voice memo…</p>}
        {memo.isError ? (
          <p role="alert">
            Couldn’t load the voice memo.{" "}
            <button className={editorMetadataAction} onClick={() => memo.refetch()}>
              Retry
            </button>
          </p>
        ) : memo.data ? (
          <>
            <StoredAudio key={memo.data.id} id={id} memoId={memo.data.id} />
            {owner && editor && prefs.transcription && <AssistantPanel key={"transcript-"+memo.data.id} editor={editor} memoId={memo.data.id} close={close} />}
            {owner &&
              (confirmRemove ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span>Permanently remove this memo?</span>
                  <button className={button} disabled={!!working} onClick={() => persist("remove")}>
                    Confirm removal
                  </button>
                  <button className={button} onClick={() => setConfirmRemove(false)}>
                    Keep memo
                  </button>
                </div>
              ) : (
                <button className={editorMetadataAction} onClick={() => setConfirmRemove(true)}>
                  Remove memo
                </button>
              ))}
          </>
        ) : memo.isSuccess && !owner ? (
          <p>This note has no voice memo.</p>
        ) : null}
        {owner &&
          memo.isSuccess &&
          (!memo.data || draft) &&
          (draft ? (
            <>
              <AudioPlayer blob={draft} />
              <div className="flex gap-2">
                <button
                  className={primaryButton + " min-h-11 px-4"}
                  disabled={!!working || !!memo.data}
                  onClick={() => persist("add")}
                >
                  Save memo
                </button>
                <button
                  className={button}
                  disabled={!!working}
                  onClick={() => {
                    setDraft(null);
                    setMessage("");
                  }}
                >
                  Discard preview
                </button>
              </div>
            </>
          ) : recording ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                Recording · {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
              </span>
              <button
                className={button}
                onClick={() => {
                  if (recorder.current?.state === "recording") recorder.current.stop();
                }}
                disabled={!hasAudio && elapsed < 4}
              >
                Stop recording
              </button>
              {!hasAudio && <span role="status">{elapsed < 4 ? "Starting microphone…" : "No audio received yet. You can stop and retry."}</span>}
            </div>
          ) : (
            <>
              <p className="text-sm text-[var(--app-muted)]">
                {prefs.recording ? "Record up to two minutes or attach an audio file up to 5 MB." : "Attach an audio file up to 5 MB."}
              </p>
              <div className="flex flex-wrap gap-2">
                {prefs.recording && typeof MediaRecorder !== "undefined" &&
                  typeof navigator.mediaDevices?.getUserMedia === "function" && (
                    <button
                      className={primaryButton + " min-h-11 px-4"}
                      disabled={!!working}
                      onClick={record}
                    >
                      Record audio
                    </button>
                  )}
                <input
                  hidden
                  ref={picker}
                  type="file"
                  accept="audio/*,.m4a,.webm,.ogg,.wav,.mp3"
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button className={button} disabled={!!working} onClick={() => picker.current?.click()}>
                  Choose audio file
                </button>
              </div>
            </>
          ))}
        <p role="status" className="break-words text-sm">
          {working || message}
        </p>
        {confirmClose && (
          <div className="space-y-2 border-t border-[var(--app-rule)] pt-3">
            <p>Discard the unsaved memo?</p>
            <div className="flex gap-2">
              <button className={button} onClick={() => setConfirmClose(false)}>
                Keep working
              </button>
              <button className={button} onClick={close}>
                Discard and close
              </button>
            </div>
          </div>
        )}
      </div>
    </WorkspaceDialog>
  );
}

export default function VoiceMemo({ id, owner = false, editor }: { id: string; owner?: boolean; editor?: Editor | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={editorMetadataAction} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Mic size={16} aria-hidden="true" />
        Voice memo
      </button>
      {open && <MemoDialog id={id} owner={owner} editor={editor} close={() => setOpen(false)} />}
    </>
  );
}
