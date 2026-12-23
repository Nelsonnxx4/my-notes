import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import redisClient from "../config/redis";
import { HttpError } from "../lib/httpError";

interface SessionUser {
	name?: string | null;
	id: string;
	email: string;
	createdAt: Date;
}

interface SessionClaims {
	id: string;
	email: string;
	exp: number;
}

const unavailable = () => new HttpError(503, "Sign-in is temporarily unavailable. Try again.");

export const issueSession = (user: SessionUser) => {
	const secret = process.env.JWT_SECRET;
	if (!secret || !redisClient.isReady) throw unavailable();

	const token = jwt.sign({ id: user.id, email: user.email }, secret, {
		algorithm: "HS256",
		jwtid: randomUUID(),
		expiresIn: (process.env.JWT_EXPIRES_IN ?? "7d") as jwt.SignOptions["expiresIn"],
	});

	return { user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt }, token };
};

export const readSession = (token: string): SessionClaims | null => {
	const secret = process.env.JWT_SECRET;
	if (!secret) throw unavailable();

	try {
		const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });

		if (
			typeof decoded === "object" &&
			typeof decoded.id === "string" &&
			typeof decoded.email === "string" &&
			typeof decoded.exp === "number"
		) {
			return { id: decoded.id, email: decoded.email, exp: decoded.exp };
		}
	} catch {
		return null;
	}
	return null;
};

const revokedKey = (token: string) => {
	return "auth:revoked:" + createHash("sha256").update(token).digest("hex");
};

export const isSessionRevoked = async (token: string) => {
	if (!redisClient.isReady) throw unavailable();
	try {
		return (await redisClient.get(revokedKey(token))) === "1";
	} catch {
		throw unavailable();
	}
};

export const revokeSession = async (token: string, expiresAt: number) => {
	if (!redisClient.isReady) throw unavailable();
	const ttl = expiresAt - Math.floor(Date.now() / 1000);
	if (ttl <= 0) return;

	try {
		await redisClient.setEx(revokedKey(token), ttl, "1");
	} catch {
		throw unavailable();
	}
};
