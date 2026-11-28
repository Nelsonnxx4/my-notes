const SESSION_CHANGED = "notlify:session-changed";

export function clearSession(token: string) {
  if (localStorage.getItem("token") !== token) return;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event(SESSION_CHANGED));
}

export function listenForSessionChanges(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === "token" || event.key === null) listener();
  };
  window.addEventListener(SESSION_CHANGED, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SESSION_CHANGED, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const displayNameKey = (userId: string) => "app:displayName:" + userId;
