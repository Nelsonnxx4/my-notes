import { test as base, type Page, type Route } from "@playwright/test";
import type { Note, UpdateNotePayload } from "../src/types";

const user = { id: "browser-user", email: "writer@example.test" };
const token = "browser-test-session";
const code = "123456";

export function sampleNote(title: string, content = "<p>Draft body</p>", id = "sample-note"): Note {
  return {
    id,
    title,
    content,
    userId: user.id,
    isPinned: false,
    isArchived: false,
    isFavorite: false,
    folderId: null,
    tags: [],
    createdAt: "2025-01-01T12:00:00Z",
    updatedAt: "2025-01-01T12:00:00Z",
  };
}

type ApiReply = { status: number; json: unknown };

class TestApi {
  notes: Note[] = [];
  codeRequests: string[] = [];
  verifyRequests: { email: string; code: string }[] = [];
  patches: { id: string; changes: UpdateNotePayload }[] = [];
  sessionAvailable = true;
  resendAfter = 0;
  codeReply?: ApiReply;
  private patchGate?: Promise<void>;

  pauseNextPatch() {
    let release!: () => void;
    this.patchGate = new Promise((resolve) => { release = resolve; });
    return release;
  }

  async signIn(page: Page) {
    await page.addInitScript(
      ({ user, token }) => {
        if (sessionStorage.getItem("test-session-initialized")) return;
        sessionStorage.setItem("test-session-initialized", "true");
        localStorage.setItem("user", JSON.stringify(user));
        localStorage.setItem("token", token);
      },
      { user, token },
    );
  }

  async handle(route: Route): Promise<void> {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (method === "POST" && path === "/api/auth/email-code") {
      const body = request.postDataJSON() as { email: string };
      this.codeRequests.push(body.email);
      await route.fulfill(this.codeReply ?? { status: 202, json: { retryAfter: this.resendAfter } });
      return;
    }
    if (method === "POST" && path === "/api/auth/email-code/verify") {
      const body = request.postDataJSON() as { email: string; code: string };
      this.verifyRequests.push(body);
      if (body.code === code && this.codeRequests.includes(body.email)) {
        await route.fulfill({ json: { user: { ...user, email: body.email }, token } });
      } else {
        await route.fulfill({ status: 400, json: { message: "That code is invalid or has expired." } });
      }
      return;
    }
    if (!this.sessionAvailable || request.headers().authorization !== "Bearer " + token) {
      await route.fulfill({ status: 401, json: { message: "Session expired." } });
      return;
    }
    if (method === "GET" && path === "/api/auth/me") {
      await route.fulfill({ json: user });
      return;
    }
    if (method === "POST" && path === "/api/auth/logout") {
      this.sessionAvailable = false;
      await route.fulfill({ status: 204 });
      return;
    }

    if (method === "GET" && ["/api/tags", "/api/folders", "/api/favorites"].includes(path)) {
      await route.fulfill({ json: [] });
      return;
    }
    if (method === "GET" && path === "/api/notes/archived") {
      await route.fulfill({ json: this.notes.filter((note) => note.isArchived) });
      return;
    }
    if (path === "/api/notes") {
      if (method === "GET") {
        const search = new URL(request.url()).searchParams.get("q")?.toLowerCase() ?? "";
        await route.fulfill({
          json: this.notes.filter((note) => !note.isArchived && note.title.toLowerCase().includes(search)),
        });
        return;
      }
      if (method === "POST") {
        const { title, content } = request.postDataJSON() as { title: string; content?: string };
        const note = sampleNote(title, content ?? "", "created-" + (this.notes.length + 1));
        this.notes.push(note);
        await route.fulfill({ status: 201, json: note });
        return;
      }
    }
    const note = this.notes.find((candidate) => "/api/notes/" + candidate.id === path);
    if (note) {
      if (method === "GET") {
        await route.fulfill({ json: note });
        return;
      }
      if (method === "PATCH") {
        const changes = request.postDataJSON() as UpdateNotePayload;
        this.patches.push({ id: note.id, changes });
        const gate = this.patchGate;
        this.patchGate = undefined;
        await gate;
        note.title = changes.title ?? note.title;
        note.content = changes.content ?? note.content;
        note.isPinned = changes.is_pinned ?? note.isPinned;
        note.isArchived = changes.is_archived ?? note.isArchived;
        note.isFavorite = changes.is_favorite ?? note.isFavorite;
        await route.fulfill({ json: note });
        return;
      }
      if (method === "DELETE") {
        this.notes = this.notes.filter((candidate) => candidate.id !== note.id);
        await route.fulfill({ json: { message: "Note deleted" } });
        return;
      }
    }
    await route.fulfill({ status: 404, json: { message: "Unhandled test API request" } });
  }
}

export const test = base.extend<{ api: TestApi }>({
  api: [async ({ context }, use) => {
    const api = new TestApi();
    await context.route((url) => url.pathname.startsWith("/api/"), (route) => api.handle(route));
    await use(api);
  }, { auto: true }],
});

export { expect } from "@playwright/test";
