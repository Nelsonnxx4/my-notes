type AuthEmailContent =
	| { subject: string; text: string; html?: string }
	| { template: { id: string; variables: Record<string, string> } };

export function authEmailSender() {
	const from = process.env.AUTH_EMAIL_FROM?.trim();
	const apiKey = process.env.RESEND_API_KEY?.trim();
	if (!from || !apiKey) return undefined;

	return (to: string, content: AuthEmailContent) => fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
		body: JSON.stringify({ ...content, from, to: [to] }),
		signal: AbortSignal.timeout(10_000),
	});
}
