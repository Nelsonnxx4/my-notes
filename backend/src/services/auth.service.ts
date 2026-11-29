import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma";
import { HttpError } from "../lib/httpError";
import type { LoginDTO } from "../types";
import { issueSession } from "./session.service";

const safeUserFields = { id: true, email: true, createdAt: true } as const;
export const accountFields = { ...safeUserFields, googleId: true } as const;
type UserStore = Pick<Prisma.TransactionClient, "user">;

export async function loginUser({ email, password }: LoginDTO) {
	const user = await prisma.user.findUnique({ where: { email } });

	if (!user || !await bcrypt.compare(password, user.password)) {
		throw new HttpError(400, "Invalid email or password");
	}

	return issueSession(user);
}

export async function findEmailAccount(db: UserStore, email: string) {
	const matches = await db.user.findMany({
		where: { email: { equals: email, mode: "insensitive" } },
		select: accountFields,
		take: 2,
	});
	if (matches.length > 1) {
		throw new HttpError(409, "Multiple accounts use this email address. Contact support to sign in.");
	}

	return matches[0] ?? null;
}

export async function createEmailAccount(db: UserStore, email: string, googleId?: string) {
	const password = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
	return db.user.upsert({
		where: { email },
		update: { email },
		create: { email, password, googleId },
		select: accountFields,
	});
}

export async function signInWithVerifiedEmail(email: string) {
	const user = await findEmailAccount(prisma, email) ?? await createEmailAccount(prisma, email);
	return issueSession(user);
}

export function getUserById(id: string) {
	return prisma.user.findUnique({ where: { id }, select: safeUserFields });
}
