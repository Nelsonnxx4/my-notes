import axios from "axios";

import { clearSession } from "@/lib/authSession";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:5000/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token && !config.headers.has("Authorization")) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      const authorization = error.config?.headers?.get("Authorization");
      if (typeof authorization === "string" && authorization.startsWith("Bearer ")) {
        clearSession(authorization.slice(7));
      }
    }

    return Promise.reject(error);
  },
);

export default api;
