import { isAxiosError } from "axios";
import api from "./axios";

export interface SharedDocument {
  id: string;
  title: string;
  content: string | null;
  updatedAt: string;
}
export interface SharedNote {
  includeAudio?: boolean;
  canEdit: boolean;
  note: SharedDocument;
}
interface Member {
  includeAudio?: boolean;
  pending?: boolean;
  canEdit: boolean;
  user: { id: string; email: string };
}
interface SharedEntry {
  canEdit: boolean;
  note: Omit<SharedDocument, "content"> & { user: { email: string } };
}
export interface Memo {
  id: string;
  createdAt: string;
}

const path = (id: string) => "/workspace/" + encodeURIComponent(id);
export const listShared = async () => (await api.get<SharedEntry[]>("/workspace/shared")).data;
export const getShared = async (id: string) =>
  (await api.get<SharedNote>(path("shared") + "/" + encodeURIComponent(id))).data;
export const saveShared = async (note: SharedDocument) =>
  (
    await api.patch<SharedDocument>(path("shared") + "/" + encodeURIComponent(note.id), {
      title: note.title,
      content: note.content ?? "",
      expected_updated_at: note.updatedAt,
    })
  ).data;
export const listMembers = async (id: string) => (await api.get<Member[]>(path(id) + "/members")).data;
export const grantAccess = (id: string, email: string, canEdit: boolean, includeAudio?:boolean) =>
  api.put(path(id) + "/members", { email, canEdit, includeAudio });
export const inviteByEmail = async (id: string, email: string, canEdit: boolean,includeAudio:boolean) =>
  (await api.put<{ sent: boolean; muted?:boolean }>(path(id) + "/members", { email, canEdit,includeAudio }, { params: { notify: true } })).data;
export const cancelInvitation = (id: string, inviteId: string) =>
  api.delete(path(id) + "/invitations/" + encodeURIComponent(inviteId));
export const resendInvitation = async (id: string, email: string) =>
  (await api.post<{ sent: boolean; muted?:boolean }>(path(id) + "/resend", { email })).data;
export const revokeAccess = (id: string, userId: string) =>
  api.delete(path(id) + "/members/" + encodeURIComponent(userId));
export const getMemo = async (id: string) => (await api.get<Memo | null>(path(id) + "/memo")).data;
export const uploadMemo = async (id: string, blob: Blob) =>
  (
    await api.post<Memo>(path(id) + "/memo", await blob.arrayBuffer(), {
      headers: { "Content-Type": blob.type },
      timeout: 60000,
    })
  ).data;
export const fetchAudio = async (id: string, memoId: string, signal: AbortSignal) =>
  (
    await api.get<Blob>(path(id) + "/memo/" + encodeURIComponent(memoId), {
      responseType: "blob",
      signal,
    })
  ).data;
export const removeMemo = (id: string, memoId: string) =>
  api.delete(path(id) + "/memo/" + encodeURIComponent(memoId));
// Only show reviewed, actionable messages. Unknown responses can contain diagnostics.
const userMessages = new Set([
  "This note is unavailable.", "You have view access to this note.",
  "You already own this note.", "This account is not accepting invitations.",
  "Access was removed.", "Access changed. Reopen sharing to review it.",
  "This note changed. Refresh it and try again.",
  "Choose a WebM, Ogg, MP4, MP3 or WAV audio file.",
  "This note already has a voice memo. Remove it before adding another.",
  "Choose a future time.", "Email reminders are unavailable right now.",
  "Note unavailable.", "Task changed. Refresh and try again.",
  "Reminder unavailable.", "Reminder changed. Refresh and try again.",
  "Writing assistance is disabled in Settings.", "Transcription is disabled in Settings.",
  "Voice memo unavailable.", "Review the text and try again.",
  "Try a different recording.", "Try a shorter recording.",
  "The result was too long. Select a shorter passage.",
  "We couldn't hear any speech. Try a clearer recording.",
  "Writing help is unavailable right now. Please try again later.",
  "We couldn't transcribe this memo. Please try again later.",
  "Hourly assistant limit reached. Try again later.",
]);
export function errorMessage(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  if (typeof message === "string" && userMessages.has(message)) return message;
  if (error.response?.status === 429) return "Please wait a few minutes and try again.";
  if (error.response?.status === 401) return "Please sign in again to continue.";
  return fallback;
}
