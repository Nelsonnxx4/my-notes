import type { Request, Response, NextFunction } from "express";
import { registerSession, readSession } from "../services/session.service";

interface AuthenticatedUser {
	id: string;
	email: string;
}

declare global {
	namespace Express {
		interface Request {
			user?: AuthenticatedUser;
			authSession?: { token: string; expiresAt: number };
		}
	}
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
	const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? "")?.[1];
	if (!token) {
		res.status(401).json({ message: "No token provided" });
		return;
	}

	const session = readSession(token);
	if (!session || !(await registerSession(token,req.get("user-agent"),session))) {
		res.status(401).json({ message: "Invalid, expired, or revoked session" });
		return;
	}

	req.user = { id: session.id, email: session.email };
	req.authSession = { token, expiresAt: session.exp };
	next();
};
