import { afterEach, expect, it, vi } from "vitest";

import { clearSession, listenForSessionChanges } from "@/lib/authSession";

afterEach(() => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
});

it("keeps a replacement session when an old request returns unauthorized", () => {
  localStorage.setItem("token", "replacement");
  localStorage.setItem("user", '{"id":"second-account"}');
  const listener = vi.fn();
  const stop = listenForSessionChanges(listener);
  try {
    clearSession("old-token");
    expect(localStorage.getItem("token")).toBe("replacement");
    expect(localStorage.getItem("user")).toBe('{"id":"second-account"}');
    expect(listener).not.toHaveBeenCalled();

    clearSession("replacement");
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
  } finally {
    stop();
  }
});
