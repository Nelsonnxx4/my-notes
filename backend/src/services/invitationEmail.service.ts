import { authEmailSender } from "./authEmail.service";

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendInvitation(noteId: string, sender: string, email: string, canEdit: boolean) {
	const { APP_PUBLIC_URL } = process.env;
	const templateId = process.env.RESEND_INVITATION_TEMPLATE_ID?.trim();
	const send = authEmailSender();
	if (!APP_PUBLIC_URL || !send) return false;
	try {
		const url = new URL("/invite/" + encodeURIComponent(noteId), APP_PUBLIC_URL);
		if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return false;
		const permission = canEdit ? "edit" : "view";
		const summary = sender + " invited you to " + permission + " a note.";
		const instruction = "Sign in with this email address to open it.";
		const content = templateId ? {
			template: {
				id: templateId,
				variables: { sender_email: sender, permission, invite_url: url.href },
			},
		} : {
				subject: "A note was shared with you on Not-lify",
				text: summary + "\n\n" + instruction + "\n\nOpen note: " + url.href,
				html: '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px"><strong>Not-lify</strong><h1>A note was shared with you</h1><p>' + escape(summary) + '</p><p>' + instruction + '</p><a style="display:inline-block;padding:12px 20px;background:#086347;color:white;border-radius:8px" href="' + escape(url.href) + '">Open note</a></div>',
		};
		const response = await send(email, content);
		return response.ok;
	} catch { return false; }
}
