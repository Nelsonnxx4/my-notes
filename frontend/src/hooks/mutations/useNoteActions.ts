import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteNote, updateNote } from "@/api/notes.api";
import { broadcastNotesChanged } from "@/lib/noteEvents";

export const useDeleteNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteNote(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      queryClient.invalidateQueries({ queryKey: ["tags"] });
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      broadcastNotesChanged();
    },
  });
};

export const useArchiveNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => updateNote(id, { is_archived: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      broadcastNotesChanged();
    },
  });
};

export const useUnarchiveNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => updateNote(id, { is_archived: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      broadcastNotesChanged();
    },
  });
};
