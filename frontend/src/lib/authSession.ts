const SESSION_CHANGED = "notlify:session-changed";

export const clearSession = (token: string) => {
  if (localStorage.getItem("token") !== token) return;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event(SESSION_CHANGED));
};

export const listenForSessionChanges = (listener: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key === "token" || event.key === "user" || event.key === null) listener();
  };
  window.addEventListener(SESSION_CHANGED, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SESSION_CHANGED, listener);
    window.removeEventListener("storage", onStorage);
  };
};

export const accountDisplayName = (user: { email: string; name?: string | null } | null) => {
  const profileName = user?.name?.trim();
  if (profileName) return profileName;
  const local = user?.email.split("@")[0]?.split("+")[0] ?? "";
  const name = local.replace(/[._-]+/g, " ").trim();
  return name.replace(/(?:^| )\p{L}/gu, letter => letter.toLocaleUpperCase()) || "Account";
};
