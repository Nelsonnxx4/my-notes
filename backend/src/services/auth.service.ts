import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma";
import { HttpError } from "../lib/httpError";
import type { LoginDTO } from "../types";
import { issueSession } from "./session.service";

const safeUserFields = { id: true, email: true, name: true, createdAt: true } as const;
export const accountFields = { ...safeUserFields, googleId: true } as const;
type UserStore = Pick<Prisma.TransactionClient, "user">;

export const loginUser = async ({ email, password }: LoginDTO) => {
	const user = await prisma.user.findUnique({ where: { email } });

	if (!user || !await bcrypt.compare(password, user.password)) {
		throw new HttpError(400, "Invalid email or password");
	}

	return issueSession(user);
};

export const findEmailAccount = async (db: UserStore, email: string) => {
	const matches = await db.user.findMany({
		where: { email: { equals: email, mode: "insensitive" } },
		select: accountFields,
		take: 2,
	});
	if (matches.length > 1) {
		throw new HttpError(409, "Multiple accounts use this email address. Contact support to sign in.");
	}

	return matches[0] ?? null;
};

export const resolveEmailAccount = async (db: UserStore, email: string, googleId?: string) => {
	const existing = await findEmailAccount(db, email);
	if (existing) return { user: existing, isNewAccount: false };

	const password = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
	const [created] = await db.user.createManyAndReturn({
		data: [{ email, password, googleId }],
		skipDuplicates: true,
		select: accountFields,
	});
	if (created) return { user: created, isNewAccount: true };
	const user = await findEmailAccount(db, email) ?? (googleId
		? await db.user.findUnique({ where: { googleId }, select: accountFields })
		: null);
	if (!user) throw new HttpError(409, "Please try signing in again.");
	return { user, isNewAccount: false };
};

export const signInWithVerifiedEmail = async (email: string) => {
	const { user, isNewAccount } = await resolveEmailAccount(prisma, email);
	return { ...issueSession(user), isNewAccount };
};

export const getUserById = (id: string) => {
	return prisma.user.findUnique({ where: { id }, select: safeUserFields });
};

export const updateDisplayName = (id: string, name: string) =>
	prisma.user.update({ where: { id }, data: { name }, select: safeUserFields });
