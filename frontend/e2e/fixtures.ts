import { test as base, type Page, type Route } from "@playwright/test";
import type { Note, Tag, CreateNotePayload, UpdateNotePayload } from "../src/types";

const user = { id: "browser-user", email: "writer@example.test" };
const token = "browser-test-session";
const code = "123456";

export const googleScriptUrl = "https://accounts.google.com/gsi/client";
const googleScript = `window.google = { accounts: { id: {
  initialize({ callback }) { this.callback = callback; },
  renderButton(container, options) {
    const button = document.createElement("button");
    button.style.width = options.width + "px";
    button.textContent = "Continue with Google";
    button.onclick = () => this.callback({ credential: "browser-test-credential" });
    container.replaceChildren(button);
  }
} } };`;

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
  trashed: Note[] = [];
  versions = new Map<string, (Note & { versionId: string })[]>();
  tags: Tag[] = [];
  codeRequests: string[] = [];
  verifyRequests: { email: string; code: string }[] = [];
  patches: { id: string; changes: UpdateNotePayload }[] = [];
  sessionAvailable = true;
  isNewAccount = false;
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
    if (method === "POST" && path === "/api/auth/google") {
      const valid = request.postDataJSON().credential === "browser-test-credential";
      await route.fulfill(valid ? { json: { user: { ...user, name: "Nelson" }, token, isNewAccount: this.isNewAccount } } : { status: 400, json: { message: "Invalid Google credentials." } });
      return;
    }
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
        await route.fulfill({ json: { user: { ...user, email: body.email }, token, isNewAccount: this.isNewAccount } });
      } else {
        await route.fulfill({ status: 400, json: { message: "That code is invalid or has expired." } });
      }
      return;
    }
    if (!this.sessionAvailable || request.headers().authorization !== "Bearer " + token) {
      await route.fulfill({ status: 401, json: { message: "Session expired." } });
      return;
    }
    if (method === "GET" && path === "/api/preferences") {
      await route.fulfill({json:{emailReminders:true,confirmDelete:false}});
      return;
    }
    if (method === "GET" && path === "/api/reminders") {
      await route.fulfill({json:{items:[],emailReady:false}});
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

    if (path === "/api/tags" && method === "GET") {
      await route.fulfill({ json: this.tags.map(tag => ({ ...tag, noteCount: this.notes.filter(note => note.tags.some(item => item.id === tag.id)).length })) });
      return;
    }
    if (path === "/api/tags" && method === "POST") {
      const tag = { id: this.tags.length + 1, name: String(request.postDataJSON().name) };
      this.tags.push(tag);
      await route.fulfill({ status: 201, json: tag });
      return;
    }
    if (method === "GET" && path === "/api/favorites") {
      await route.fulfill({ json: this.notes.filter(note => note.isFavorite && !note.isArchived) });
      return;
    }
    const favorite = this.notes.find(note => "/api/favorites/" + note.id === path);
    if (favorite && (method === "POST" || method === "DELETE")) {
      favorite.isFavorite = method === "POST";
      await route.fulfill({ json: { note: favorite } });
      return;
    }
    if (method === "GET" && path === "/api/folders") {
      await route.fulfill({ json: [] });
      return;
    }
    if (method === "GET" && path === "/api/notes/archived") {
      await route.fulfill({ json: this.notes.filter((note) => note.isArchived) });
      return;
    }
    if (path === "/api/notes/trash") {
      await route.fulfill({ json: this.trashed.map(n => ({ ...n, deletedAt: n.updatedAt })) });
      return;
    }
    const recovery = /^\/api\/notes\/([^/]+)\/(restore|versions)(?:\/([^/]+))?$/.exec(path);
    if (recovery) {
      const [, id, action, version] = recovery;
      if (action === "restore") {
        const found = this.trashed.find(n => n.id === id);
        if (found) { this.notes.push(found); this.trashed = this.trashed.filter(n => n !== found); }
        await route.fulfill({ status: found ? 204 : 404 });
      } else {
        const entries = this.versions.get(id) ?? [];
        await route.fulfill({ json: version ? entries.find(n => n.versionId === version) : entries.map(n => ({ ...n, id: n.versionId })) });
      }
      return;
    }
    if (path === "/api/notes") {
      if (method === "GET") {
        const search = new URL(request.url()).searchParams.get("q")?.toLowerCase() ?? "";
        await route.fulfill({
          json: this.notes.filter((note) => !note.isArchived && note.title.toLowerCase().includes(search) &&
            (!new URL(request.url()).searchParams.has("tag") || note.tags.some(tag => String(tag.id) === new URL(request.url()).searchParams.get("tag")))),
        });
        return;
      }
      if (method === "POST") {
        const { title, content, tag_ids, folder_id } = request.postDataJSON() as CreateNotePayload;
        const note = sampleNote(title, content ?? "", "created-" + (this.notes.length + 1));
        note.tags = this.tags.filter(tag => tag_ids?.includes(tag.id));
        note.folderId = folder_id ?? null;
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
        if (changes.expected_updated_at && changes.expected_updated_at !== note.updatedAt) {
          await route.fulfill({ status: 409, json: { message: "Note changed" } });
          return;
        }
        const versions = this.versions.get(note.id) ?? [];
        versions.unshift({ ...note, versionId: String(versions.length + 1) });
        this.versions.set(note.id, versions);
        note.updatedAt = new Date(Math.max(Date.now(), Date.parse(note.updatedAt) + 1)).toISOString();
        note.title = changes.title ?? note.title;
        note.content = changes.content ?? note.content;
        if (changes.tag_ids) note.tags = this.tags.filter(tag => changes.tag_ids!.includes(tag.id));
        note.isPinned = changes.is_pinned ?? note.isPinned;
        note.isArchived = changes.is_archived ?? note.isArchived;
        note.isFavorite = changes.is_favorite ?? note.isFavorite;
        await route.fulfill({ json: note });
        return;
      }
      if (method === "DELETE") {
        this.trashed.push(note);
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
    await context.route(googleScriptUrl, route => route.fulfill({ contentType: "application/javascript", body: googleScript }));
    await context.route((url) => url.pathname.startsWith("/api/"), (route) => api.handle(route));
    await use(api);
  }, { auto: true }],
});

export { expect } from "@playwright/test";
