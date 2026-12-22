import { test, expect, sampleNote } from "./fixtures";

test("sharing keeps the address on delivery failure and retries with visible progress", async ({ page, api }) => {
  const email = "reader@example.test";
  const note = sampleNote("Studio notes");
  api.notes.push(note);
  await api.signIn(page);
  let finishDelivery!: () => void;
  const delivery = new Promise<void>(resolve => { finishDelivery = resolve; });
  let granted = false;
  await page.route("**/workspace/*/members*", async route => {
    if (route.request().method() === "PUT") {
      await delivery;
      granted = true;
      return route.fulfill({ json: { sent: false } });
    }
    await route.fulfill({ json: granted ? [{ pending: true, canEdit: false, user: { id: "reader", email } }] : [] });
  });
  await page.route("**/workspace/*/resend", route => route.fulfill({ json: { sent: true } }));
  await page.goto("/notes/" + note.id);
  await page.getByRole("button", { name: "Share note" }).click();
  const dialog = page.getByRole("dialog", { name: "Share note" });
  const address = dialog.getByLabel("Account email");
  await address.fill(email);
  await dialog.getByRole("button", { name: "Grant access" }).click();
  try {
    await expect(dialog.getByRole("button", { name: "Sending…" })).toBeDisabled();
  } finally {
    finishDelivery();
  }
  await expect(dialog.getByRole("status")).toContainText("Access saved.");
  await expect(address).toHaveValue(email);
  await address.fill("another@example.test");
  await dialog.getByRole("button", { name: "Resend" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Invitation sent.");
  await expect(address).toHaveValue("another@example.test");
});

for (const role of ["view", "edit"] as const) {
  test(`signed-out recipients can open a ${role} invitation after email verification`, async ({ page, api }) => {
    const note = sampleNote("Invited note");
    const email = "writer@example.test";
    let accepted = false;
    await page.route(`**/api/workspace/invitations/${note.id}/open`, async route => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().headers().authorization).toBe("Bearer browser-test-session");
      expect(api.verifyRequests).toEqual([{ email, code: "123456" }]);
      accepted = true;
      await route.fulfill({ status: 204 });
    });
    await page.route(`**/api/workspace/shared/${note.id}`, async route => {
      expect(accepted).toBe(true);
      if (route.request().method() === "PATCH") {
        expect(role).toBe("edit");
        note.title = route.request().postDataJSON().title;
        return route.fulfill({ json: note });
      }
      await route.fulfill({ json: { canEdit: role === "edit", note } });
    });
    await page.goto("/invite/" + note.id);
    await page.getByRole("textbox", { name: /email address/i }).fill(email);
    await page.getByRole("button", { name: /next/i }).click();
    await page.getByLabel("Six-digit passcode").fill("123456");
    await page.getByRole("button", { name: /verify email/i }).click();
    await expect(page).toHaveURL(new RegExp("/shared/" + note.id + "$"));
    await expect(page.getByRole("heading", { name: "Invited note" })).toBeVisible();
    const edit = page.getByRole("button", { name: "Edit shared note" });
    if (role === "view") {
      await expect(edit).toHaveCount(0);
    } else {
      await edit.click();
      await page.getByRole("textbox", { name: "Note title" }).fill("Recipient edit");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByRole("heading", { name: "Recipient edit" })).toBeVisible();
      expect(note.title).toBe("Recipient edit");
    }
  });
}

test("owners can grant and remove access, preview an audio file and reopen the saved memo", async ({
  page,
  api,
  browserName,
}) => {
  const note = sampleNote("Interview");
  api.notes.push(note);
  await api.signIn(page);
  const email = "editor@example.test";
  let members: { user: { id: string; email: string }; canEdit: boolean }[] = [];
  let audio: Buffer | null = null;
  await page.route("**/api/workspace/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/members") && request.method() === "PUT") {
      members = [
        {
          user: { id: "editor", email: request.postDataJSON().email },
          canEdit: request.postDataJSON().canEdit,
        },
      ];
      return route.fulfill({ json: { sent: true } });
    }
    if (path.endsWith("/members/editor")) {
      members = [];
      return route.fulfill({ status: 204 });
    }
    if (path.endsWith("/members")) return route.fulfill({ json: members });
    if (path.endsWith("/memo/clip")) return route.fulfill({ contentType: "audio/wav", body: audio! });
    if (request.method() === "POST") {
      expect(request.headers()["content-type"]).toBe("audio/wav");
      audio = request.postDataBuffer();
    }
    return route.fulfill({
      status: request.method() === "POST" ? 201 : 200,
      contentType: "application/json",
      body: JSON.stringify(audio ? { id: "clip" } : null),
    });
  });
  await page.goto("/notes/" + note.id);
  await page.getByRole("button", { name: "Share note" }).click();
  await page.getByLabel("Account email").fill(email);
  await page.getByLabel("Access level").selectOption("edit");
  await page.getByRole("button", { name: "Grant access" }).click();
  await expect(page.getByText("Invitation sent.")).toBeVisible();
  await expect(page.getByLabel("Access for " + email, { exact: true })).toHaveValue("edit");
  await page.getByRole("button", { name: "Remove access for " + email }).click();
  await expect(page.getByText("Only you have access.")).toBeVisible();
  await page.getByRole("button", { name: "Close sharing" }).click();
  await page.getByRole("button", { name: "Voice memo", exact: true }).click();
  // A tenth of a second of mono 8 kHz PCM audio.
  const wav = Buffer.alloc(1644);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(1600, 40);
  await page
    .locator("input[type=file]")
    .last()
    .setInputFiles({ name: "interview.wav", mimeType: "audio/wav", buffer: wav });
  await expect(page.getByLabel("Voice memo playback")).toBeVisible();
  await page.getByRole("button", { name: "Save memo" }).click();
  await expect(page.getByText("Voice memo saved.")).toBeVisible();
  expect(audio).toEqual(wav);
  await page.getByRole("button", { name: "Close voice memo" }).click();
  await page.getByRole("button", { name: "Voice memo", exact: true }).click();
  await expect(page.getByLabel("Voice memo playback")).toBeVisible();
  const restored = await page
    .getByRole("link", { name: "Download audio" })
    .evaluate(async (link: HTMLAnchorElement) =>
      Array.from(new Uint8Array(await (await fetch(link.href)).arrayBuffer())),
    );
  expect(Buffer.from(restored)).toEqual(wav);
  // Windows Playwright WebKit exposes the controls but does not decode media in headless mode.
  if (browserName !== "webkit" || process.platform !== "win32") {
    await expect
      .poll(() => page.locator("audio").evaluate((player: HTMLAudioElement) => player.duration))
      .toBeCloseTo(0.1);
  }
});

test("shared editors can review a conflicting version and save their draft", async ({ page, api }) => {
  await api.signIn(page);
  const note = sampleNote("Shared agenda");
  let conflicts = true;
  await page.route("**/api/workspace/shared**", async (route) => {
    const request = route.request();
    if (request.url().endsWith("/shared"))
      return route.fulfill({
        json: [{ canEdit: true, note: { ...note, user: { email: "owner@example.test" } } }],
      });
    if (request.method() === "PATCH") {
      if (conflicts) {
        conflicts = false;
        note.title = "Owner’s latest title";
        note.updatedAt = "2025-01-02T12:00:00.000Z";
        return route.fulfill({ status: 409, json: { message: "Note changed" } });
      }
      expect(request.postDataJSON().expected_updated_at).toBe(note.updatedAt);
      note.title = request.postDataJSON().title;
      return route.fulfill({ json: note });
    }
    return route.fulfill({ json: { canEdit: true, note } });
  });
  await page.goto("/shared");
  await page.getByRole("link", { name: /Shared agenda/ }).click();
  await page.getByRole("button", { name: "Edit shared note" }).click();
  await page.getByRole("textbox", { name: "Note title" }).fill("Combined agenda");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Owner’s latest title" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Combined agenda");
  await page.getByRole("button", { name: "I’ve reviewed this version" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Combined agenda" })).toBeVisible();
});

test("recording stops the microphone and produces an audio preview", async ({ page, api }) => {
  api.notes.push(sampleNote("Voice"));
  await api.signIn(page);
  await page.addInitScript(() => {
    if (!navigator.mediaDevices) return;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const ctx = new AudioContext();
        const source = ctx.createOscillator();
        const output = ctx.createMediaStreamDestination();
        source.connect(output);
        source.start();
        await ctx.resume();
        Object.assign(window, { testMic: output.stream });
        return output.stream;
      },
    });
  });
  await page.route("**/api/workspace/*/memo", (route) =>
    route.fulfill({ contentType: "application/json", body: "null" }),
  );
  await page.goto("/notes/sample-note");
  await page.getByRole("button", { name: "Voice memo", exact: true }).click();
  if (!(await page.evaluate(() => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices))) {
    await expect(page.getByRole("button", { name: "Choose audio file" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Record audio" })).toHaveCount(0);
    return;
  }
  await page.getByRole("button", { name: "Record audio" }).click();
  await expect(page.getByText(/Recording · 0:0[1-9]/)).toBeVisible();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByLabel("Voice memo playback")).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as Window & { testMic: MediaStream }).testMic.getAudioTracks()[0].readyState,
    ),
  ).toBe("ended");
  await page.getByRole("button", { name: "Close voice memo" }).click();
  await page.getByRole("button", { name: "Discard and close" }).click();
  await expect(page.getByRole("dialog", { name: "Voice memo" })).toHaveCount(0);
});
