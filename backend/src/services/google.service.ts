import prisma from "../config/prisma";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/client";
import { HttpError } from "../lib/httpError";
import { accountFields, resolveEmailAccount } from "./auth.service";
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

const fetchGoogle = async <T>(url: string, headers?: HeadersInit): Promise<T> => {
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
};

export const googleSignIn = async (accessToken: string) => {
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
	const { user, isNewAccount } = await resolveGoogleAccount(googleId, email, authoritative);
	return { ...issueSession(user), isNewAccount, name: profile.name };
};

const resolveGoogleAccount = async (googleId: string, email: string, authoritative: boolean) => {
	const findLinked = () => prisma.user.findUnique({ where: { googleId }, select: accountFields });
	const linked = await findLinked();
	if (linked) return { user: linked, isNewAccount: false };
	if (!authoritative) {
		throw new HttpError(400, "Use an email code to sign in with this address.");
	}

	try {
		const result = await resolveEmailAccount(prisma, email, googleId);
		const account = result.user;
		if (account.googleId === googleId) return result;

		// Compare-and-set prevents a concurrent sign-in from replacing an existing subject.
		const changed = await prisma.user.updateMany({
			where: { id: account.id, googleId: null },
			data: { googleId },
		});
		if (changed.count === 1) return result;

	} catch (error) {
		if (!(error instanceof PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
	}
	// Another request may have linked this subject while this request was in progress.
	const winner = await findLinked();
	if (winner) return { user: winner, isNewAccount: false };
	throw new HttpError(409, "This email is linked to a different Google account. Use an email code.");
};
