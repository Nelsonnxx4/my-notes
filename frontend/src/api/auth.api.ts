import axios, { isAxiosError } from "axios";

import { api } from "./axios";

export interface User {
  name?: string | null;
  id: string;
  email: string;
}

interface AuthResponse {
  isNewAccount: boolean;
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

export const emailCodeError = (error: unknown, fallback: string) => {
  const data = isAxiosError<{ message?: string; retryAfter?: number }>(error)
    ? error.response?.data
    : undefined;

  const message = typeof data?.message === "string" ? data.message.trim() : "";
  const genericError = /^(internal server error|validation error|request failed with status code \d+)\.?$/i.test(message);
  return { message: message && !genericError ? message : fallback, retryAfter: data?.retryAfter };
};

export const googleAuthApi = async (
  credential: string,
): Promise<AuthResponse> => {
  const { data } = await api.post<AuthResponse>("/auth/google", { credential });
  return data;
};

export const saveDisplayName = async (name: string): Promise<User> => {
  const { data } = await api.patch<User>("/auth/me", { name });
  return data;
};

export const logoutApi = async (token: string): Promise<void> => {
  await axios.post("/auth/logout", undefined, {
    baseURL: api.defaults.baseURL,
    withCredentials: api.defaults.withCredentials,
    headers: { Authorization: "Bearer " + token },
    timeout: 5_000,
  });
};

export const getMeApi = async (): Promise<User> => {
  const { data } = await api.get<User>("/auth/me");

  return data;
};
