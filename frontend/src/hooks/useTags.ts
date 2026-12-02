import type { Tag } from "@/types";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { api } from "@/api/axios";

export const useTags = (enabled = true) =>
  useQuery<Tag[]>({
    queryKey: ["tags"],
    enabled,
    queryFn: async () => {
      const { data } = await api.get("/tags");

      return data;
    },
  });

export const useCreateTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async (name: string) => {
      const { data } = await api.post<Tag>("/tags", { name }, { timeout: 15000 });

      return data;
    },
    onSuccess: (tag) => {
      queryClient.setQueryData<Tag[]>(["tags"], (tags = []) => [...tags.filter(item => item.id !== tag.id), tag]);
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
};

export const useDeleteTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tagId: number) => {
      const { data } = await api.delete(`/tags/${tagId}`);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tags"] });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      queryClient.invalidateQueries({ queryKey: ["note"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
};
