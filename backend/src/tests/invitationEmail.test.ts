import { sendInvitation } from "../services/invitationEmail.service";

const originalEnv = process.env;
const recipient = "recipient@example.test";
const inviter = "owner@example.test";
const from = "Not-lify <auth@example.test>";

beforeEach(() => {
	process.env = {
		...originalEnv,
		AUTH_EMAIL_FROM: from,
		INVITATION_EMAIL_FROM: "Old sender <old@example.test>",
		RESEND_API_KEY: "example-key",
		APP_PUBLIC_URL: "https://notes.example.test",
	};
});

afterEach(() => {
	process.env = originalEnv;
	jest.restoreAllMocks();
});

test.each([false, true])("sends an invitation from the auth address with template enabled = %s", async templated => {
	process.env.RESEND_INVITATION_TEMPLATE_ID = templated ? "note-invitation" : "";
	const deliver = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
	await expect(sendInvitation("first-note", inviter, recipient, templated)).resolves.toBe(true);
	const [url, request] = deliver.mock.calls[0]!;
	expect(url).toBe("https://api.resend.com/emails");
	const message = JSON.parse(String(request?.body));
	expect(message).toMatchObject({ from, to: [recipient] });
	if (templated) {
		expect(message.template.variables).toEqual({ sender_email: inviter, permission: "edit", invite_url: "https://notes.example.test/invite/first-note" });
		const html = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "../../../docs/not-lify-invitation.html"), "utf8") as string;
		const rendered = html.replace(/\{\{\{(\w+)\}\}\}/g, (_, name) => message.template.variables[name] ?? "MISSING");
		expect(rendered).not.toContain("MISSING");
		expect(rendered).toContain('href="' + message.template.variables.invite_url + '"');
		expect(rendered).toContain(inviter);
	} else {
		expect(message.text).toContain(inviter + " invited you to view");
		expect(message.html).toContain("https://notes.example.test/invite/first-note");
	}
});

test.each(["AUTH_EMAIL_FROM", "APP_PUBLIC_URL"])("does not send without %s", async key => {
	delete process.env[key];
	const deliver = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
	await expect(sendInvitation("first-note", inviter, recipient, false)).resolves.toBe(false);
	expect(deliver).not.toHaveBeenCalled();
});

test("does not report a sent invitation when the provider rejects the message", async () => {
	jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 422 }));
	await expect(sendInvitation("first-note", inviter, recipient, false)).resolves.toBe(false);
});
