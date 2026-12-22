import { isAxiosError } from "axios";
import api from "./axios";

export interface SharedDocument {
  id: string;
  title: string;
  content: string | null;
  updatedAt: string;
}
export interface SharedNote {
  canEdit: boolean;
  note: SharedDocument;
}
interface Member {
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
export const grantAccess = (id: string, email: string, canEdit: boolean) =>
  api.put(path(id) + "/members", { email, canEdit });
export const inviteByEmail = async (id: string, email: string, canEdit: boolean) =>
  (await api.put<{ sent: boolean }>(path(id) + "/members", { email, canEdit }, { params: { notify: true } })).data;
export const cancelInvitation = (id: string, inviteId: string) =>
  api.delete(path(id) + "/invitations/" + encodeURIComponent(inviteId));
export const resendInvitation = async (id: string, email: string) =>
  (await api.post<{ sent: boolean }>(path(id) + "/resend", { email })).data;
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
export function errorMessage(error: unknown, fallback: string) {
  const message = isAxiosError(error) && error.response?.data?.message;
  return typeof message === "string" ? message : fallback;
}
