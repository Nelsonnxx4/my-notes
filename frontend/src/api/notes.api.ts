import type { Note, CreateNotePayload, UpdateNotePayload } from "@/types";

import { api } from "./axios";

export const getNotes = async (params?: {
  q?: string;
  tag?: number;
}, signal?: AbortSignal): Promise<Note[]> => {
  const { data } = await api.get<Note[]>("/notes", { params, signal });

  return data;
};

export const getNote = async (noteId: string): Promise<Note> => {
  const { data } = await api.get<Note>(`/notes/${noteId}`);

  return data;
};

export const getArchivedNotes = async (): Promise<Note[]> => {
  const { data } = await api.get<Note[]>("/notes/archived");

  return data;
};

export const createNote = async (payload: CreateNotePayload): Promise<Note> => {
  const { data } = await api.post<Note>("/notes", payload);

  return data;
};

export const updateNote = async (
  id: string,
  payload: UpdateNotePayload,
  session?: { token: string; signal?: AbortSignal },
): Promise<Note> => {
  const { data } = await api.patch<Note>(`/notes/${id}`, payload, session && {
    headers: { Authorization: `Bearer ${session.token}` },
    signal: session.signal,
    timeout: 15_000,
  });

  return data;
};

export const deleteNote = async (id: string): Promise<{ message: string }> => {
  const { data } = await api.delete(`/notes/${id}`);
  window.dispatchEvent(new CustomEvent("notlify:trashed", { detail: id }));
  return data;
};

export interface TrashEntry { id: string; title: string; deletedAt: string }
export interface VersionEntry { id: string; title: string; createdAt: string }
export const getTrash = async () => (await api.get<TrashEntry[]>("/notes/trash")).data;
export const restoreNote = async (id: string) => { await api.post(`/notes/${id}/restore`); };
export const getVersions = async (id: string, before?: string) =>
  (await api.get<VersionEntry[]>(`/notes/${id}/versions`, { params: { before } })).data;
export const getVersion = async (id: string, version: string) =>
  (await api.get<{ title: string; content: string | null }>(`/notes/${id}/versions/${version}`)).data;
