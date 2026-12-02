import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";

import { logoutApi } from "@/api/auth.api";
import { clearSession, listenForSessionChanges } from "@/lib/authSession";

interface User { id: string; email: string }
interface Credentials { user: User; token: string }
interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setCredentials: (data: Credentials) => void;
  logout: () => Promise<void>;
  logoutNotice: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const readSession = (): Credentials | null => {
  const token = localStorage.getItem("token");
  const raw = localStorage.getItem("user");
  if (!token || !raw) return null;
  try {
    const user = JSON.parse(raw) as User;
    return user?.id && user?.email ? { user, token } : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState(readSession);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  useEffect(() => listenForSessionChanges(() => setSession(readSession())), []);

  const setCredentials = useCallback(({ user, token }: Credentials) => {
    setLogoutNotice(null);
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("token", token);
    setSession({ user, token });
  }, []);

  const logout = useCallback(async () => {
    const token = session?.token;
    if (!token) return;
    clearSession(token);
    try {
      await logoutApi(token);
    } catch {
      if (!localStorage.getItem("token")) {
        setLogoutNotice("You are signed out on this device. The server could not confirm sign-out.");
      }
    }
  }, [session?.token]);

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session),
      setCredentials,
      logout,
      logoutNotice,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within <AuthProvider>");
  return context;
};
