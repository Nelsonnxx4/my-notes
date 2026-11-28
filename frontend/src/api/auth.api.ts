import axios, { isAxiosError } from "axios";

import { api } from "./axios";

interface User {
  id: string;
  email: string;
}

interface AuthResponse {
  user: User;
  token: string;
}

export const requestEmailCode = async (email: string) => {
  const { data } = await api.post<{ retryAfter: number }>("/auth/email-code", { email });

  return data;
};

export const verifyEmailCode = async (email: string, code: string) => {
  const { data } = await api.post<AuthResponse>("/auth/email-code/verify", { email, code });

  return data;
};

export function emailCodeError(error: unknown, fallback: string) {
  const data = isAxiosError<{ message?: string; retryAfter?: number }>(error)
    ? error.response?.data
    : undefined;

  return { message: data?.message ?? fallback, retryAfter: data?.retryAfter };
}

export const googleAuthApi = async (
  accessToken: string,
): Promise<AuthResponse> => {
  const { data } = await api.post<AuthResponse>("/auth/google", {
    accessToken,
  });

  return data;
};

export async function logoutApi(token: string): Promise<void> {
  await axios.post("/auth/logout", undefined, {
    baseURL: api.defaults.baseURL,
    withCredentials: api.defaults.withCredentials,
    headers: { Authorization: "Bearer " + token },
    timeout: 5_000,
  });
}

export const getMeApi = async (): Promise<User> => {
  const { data } = await api.get<User>("/auth/me");

  return data;
};
