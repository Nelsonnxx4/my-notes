import prisma from "../config/prisma";
import { HttpError } from "../lib/httpError";
import { accountFields, createEmailAccount, findEmailAccount } from "./auth.service";
import { issueSession } from "./session.service";

interface GoogleTokenInfo {
	aud?: string;
	expires_in?: number | string;
	sub?: string;
}

interface GoogleUserInfo {
	sub?: string;
	email?: string;
	email_verified?: boolean;
	hd?: string;
	name?: string;
}

async function fetchGoogle<T>(url: string, headers?: HeadersInit): Promise<T> {
	const unavailable = () => new HttpError(503, "Google sign-in is temporarily unavailable.");
	let response: Response;

	try {
		response = await fetch(url, { headers, signal: AbortSignal.timeout(5_000) });
	} catch {
		throw unavailable();
	}

	if (!response.ok) {
		if (response.status >= 500 || response.status === 429) throw unavailable();
		throw new HttpError(400, "Invalid Google credentials.");
	}

	try {
		return await response.json() as T;
	} catch {
		throw unavailable();
	}
}

export async function googleSignIn(accessToken: string) {
	const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
	if (!googleClientId) throw new HttpError(503, "Google sign-in is not configured.");

	const tokenInfo = await fetchGoogle<GoogleTokenInfo>(
		"https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(accessToken),
	);
	if (tokenInfo?.aud !== googleClientId) {
		throw new HttpError(400, "This Google sign-in was issued for a different app. Continue with an email code.");
	}
	if (!(Number(tokenInfo.expires_in) > 0)) {
		throw new HttpError(400, "Your Google sign-in has expired. Choose Continue with Google to try again.");
	}

	const profile = await fetchGoogle<GoogleUserInfo>(
		"https://www.googleapis.com/oauth2/v3/userinfo",
		{ Authorization: "Bearer " + accessToken },
	);
	if (
		!profile?.sub || !profile.email || profile.email_verified !== true ||
		(tokenInfo.sub && tokenInfo.sub !== profile.sub)
	) {
		throw new HttpError(400, "Invalid Google account.");
	}

	const googleId = profile.sub;
	const email = profile.email.trim().toLowerCase();
	const authoritative = email.endsWith("@gmail.com") || Boolean(profile.hd);
	const user = await prisma.$transaction(async (tx) => {
		const linked = await tx.user.findUnique({ where: { googleId }, select: accountFields });
		if (linked) return linked;
		if (!authoritative) {
			throw new HttpError(400, "Use an email code to sign in with this address.");
		}

		const account = await findEmailAccount(tx, email) ?? await createEmailAccount(tx, email);
		if (account.googleId === googleId) return account;

		// Compare-and-set prevents a concurrent sign-in from replacing an existing subject.
		const changed = await tx.user.updateMany({
			where: { id: account.id, googleId: null },
			data: { googleId },
		});
		if (changed.count === 1) return account;

		const current = await tx.user.findUnique({ where: { id: account.id }, select: accountFields });
		if (current?.googleId === googleId) return current;
		throw new HttpError(409, "This email is linked to a different Google account. Use an email code.");
	});

	return { ...issueSession(user), name: profile.name };
}
