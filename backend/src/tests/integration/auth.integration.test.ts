import { createHash, createHmac, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import jwt from "jsonwebtoken";
import request from "supertest";

import app from "../../index";
import prisma from "../../config/prisma";
import redis from "../../config/redis";

const run = randomUUID();
const addresses = new Set<string>();
const redisKeys = new Set<string>();
const mail = new Map<string, string>();
let ip = 0;
let deliveryStatus = 202;
let googleProfile: { sub: string; email: string; email_verified: boolean };
let googleStatus = 200;

function address(name: string, domain = "example.test") {
	const email = "integration-" + run + "-" + name + "@" + domain;
	addresses.add(email);
	return email;
}

function challengeKey(email: string) {
	const hash = createHmac("sha256", process.env.JWT_SECRET!)
		.update("email-code:" + email.toLowerCase())
		.digest("hex");
	const key = "auth:email:{" + hash + "}";
	for (const name of [key, key + ":cooldown", key + ":sends"]) redisKeys.add(name);
	return key;
}

const auth = (action: string) => request(app)
	.post("/api/auth/" + action)
	.set("X-Forwarded-For", "192.0.2." + ip);

async function sendCode(email: string) {
	challengeKey(email);
	const response = await auth("email-code").send({ email });
	expect(response.status).toBe(202);
	expect(response.body).toEqual({ retryAfter: 60 });
	const code = mail.get(email.toLowerCase());
	if (!code) throw new Error("Passcode was absent from the test inbox.");
	return code;
}

function verify(email: string, code: string) {
	return auth("email-code/verify").send({ email, code });
}

function sessionFor(user: { id: string; email: string }) {
	return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET!, {
		expiresIn: "5m",
		jwtid: randomUUID(),
	});
}

async function seedUser(email: string) {
	return prisma.user.create({ data: { email, password: "fixture-account-without-password-login" } });
}

beforeAll(async () => {
	app.set("trust proxy", 1);
	await prisma.$connect();
	for (let attempt = 0; attempt < 30 && !redis.isReady; attempt++) await delay(100);
	expect(redis.isReady).toBe(true);
});

beforeEach(() => {
	ip += 1;
	deliveryStatus = 202;
	googleStatus = 200;
	mail.clear();

	jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const url = new URL(String(input));
		if (url.origin === "https://api.resend.com" && url.pathname === "/emails") {
			if (deliveryStatus >= 400) return new Response(null, { status: deliveryStatus });
			const body = JSON.parse(String(init?.body)) as { to: [string]; text: string };
			const code = body.text.match(/\b\d{6}\b/)?.[0];
			if (!code) throw new Error("Mail request did not contain a six-digit code.");
			mail.set(body.to[0], code);
			return new Response(null, { status: deliveryStatus });
		}

		if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/tokeninfo") {
			if (googleStatus >= 400) return new Response(null, { status: googleStatus });
			return Response.json({ aud: "integration-client", expires_in: 3600, sub: googleProfile.sub });
		}
		if (url.origin === "https://www.googleapis.com" && url.pathname === "/oauth2/v3/userinfo") {
			return Response.json(googleProfile);
		}

		throw new Error("Unexpected HTTP request in the integration test.");
	});
});

afterEach(() => jest.restoreAllMocks());

afterAll(async () => {
	try {
		if (addresses.size) await prisma.user.deleteMany({ where: { email: { in: [...addresses] } } });
		if (redis.isReady && redisKeys.size) await redis.del([...redisKeys]);
	} finally {
		await prisma.$disconnect();
		if (redis.isOpen) redis.destroy();
	}
});

test("health reports that the API and its backing services are ready", async () => {
	expect((await request(app).get("/healthz")).body).toEqual({ status: "ok" });
	expect((await request(app).get("/readyz")).body).toEqual({ status: "ready" });
});

test("verified passcodes create one account, cannot be replayed, and support server sign-out", async () => {
	const email = address("new");
	const code = await sendCode(email.toUpperCase());
	expect(await prisma.user.findUnique({ where: { email } })).toBeNull();

	const cooldown = await auth("email-code").send({ email });
	expect(cooldown.status).toBe(429);
	expect(Number(cooldown.headers["retry-after"])).toBeGreaterThan(0);

	const attempts = await Promise.all([verify(email, code), verify(email, code)]);
	expect(attempts.map(({ status }) => status).sort()).toEqual([200, 400]);
	expect(await prisma.user.count({ where: { email } })).toBe(1);
	const authenticated = attempts.find(({ status }) => status === 200)!;
	const token = authenticated.body.token as string;
	expect(authenticated.body.user).toMatchObject({ email });
	expect(authenticated.body.user).not.toHaveProperty("password");

	const revocationKey = "auth:revoked:" + createHash("sha256").update(token).digest("hex");
	redisKeys.add(revocationKey);
	const logout = await auth("logout").set("Authorization", "Bearer " + token);
	expect(logout.status).toBe(204);
	expect(await redis.ttl(revocationKey)).toBeGreaterThan(0);
	expect((await request(app).get("/api/notes").auth(token, { type: "bearer" })).status).toBe(401);
	const separateSession = sessionFor(authenticated.body.user);
	expect((await request(app).get("/api/notes").auth(separateSession, { type: "bearer" })).status).toBe(200);
});

test("Redis enforces expiry and a wrong-code attempt limit", async () => {
	const expiredEmail = address("expired");
	const expired = await sendCode(expiredEmail);
	await redis.pExpire(challengeKey(expiredEmail), 1);
	await delay(25);
	expect((await verify(expiredEmail, expired)).status).toBe(400);

	const wrongEmail = address("wrong");
	const code = await sendCode(wrongEmail);
	const wrong = code === "000000" ? "000001" : "000000";
	for (let attempt = 0; attempt < 5; attempt++) {
		expect((await verify(wrongEmail, wrong)).status).toBe(400);
	}
	expect((await verify(wrongEmail, code)).status).toBe(400);
});

test("a failed resend preserves the previous code and never creates an account on delivery alone", async () => {
	const email = address("provider");
	const code = await sendCode(email);
	await redis.del(challengeKey(email) + ":cooldown");
	deliveryStatus = 503;

	expect((await auth("email-code").send({ email })).status).toBe(503);
	expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
	expect((await verify(email, code)).status).toBe(200);
});

test("concurrent first Google sign-ins create one linked account", async () => {
	const email = address("google-first", "gmail.com");
	const sub = run + "-first";
	googleProfile = { sub, email, email_verified: true };
	const signIn = () => auth("google").send({ accessToken: "integration-provider-token" }).expect(200);
	const [first, second] = await Promise.all([signIn(), signIn()]);
	expect(first.body.user.id).toBe(second.body.user.id);
	expect(await prisma.user.findUnique({ where: { googleId: sub } })).toMatchObject({ id: first.body.user.id, email });
});

test("Google preserves a returning subject and rejects conflicting or untrusted links", async () => {
	const email = address("google", "gmail.com");
	const existing = await seedUser(email);
	const subject = run + "-subject";
	googleProfile = { sub: subject, email, email_verified: true };

	const signIn = () => auth("google").send({ accessToken: "integration-provider-token" });
	expect((await signIn()).body.user.id).toBe(existing.id);
	expect((await prisma.user.findUnique({ where: { id: existing.id } }))?.googleId).toBe(subject);

	googleProfile.email = address("new-google", "gmail.com");
	expect((await signIn()).body.user.id).toBe(existing.id);
	expect(await prisma.user.findUnique({ where: { email: googleProfile.email } })).toBeNull();

	googleProfile = { sub: run + "-other", email, email_verified: true };
	expect((await signIn()).status).toBe(409);
	googleProfile = { sub: run + "-external", email: address("external"), email_verified: true };
	expect((await signIn()).status).toBe(400);
	googleProfile = { sub: run + "-unverified", email, email_verified: false };
	expect((await signIn()).status).toBe(400);
	googleStatus = 503;
	expect((await signIn()).status).toBe(503);
});

test("note and folder APIs isolate accounts, including pre-existing foreign relations", async () => {
	const owner = await seedUser(address("owner"));
	const other = await seedUser(address("other"));
	const ownerToken = sessionFor(owner);
	const otherToken = sessionFor(other);
	const asOwner = (path: string) => request(app).post(path).auth(ownerToken, { type: "bearer" });
	const ownerFolder = await prisma.folder.create({ data: { name: "My folder", userId: owner.id } });
	const foreignFolder = await prisma.folder.create({ data: { name: "Other folder", userId: other.id } });
	const foreignTag = await prisma.tags.create({ data: { name: "Other tag", userId: other.id } });

	const created = await asOwner("/api/notes").send({ title: "Private", folder_id: ownerFolder.id });
	expect(created.status).toBe(201);
	const noteId = created.body.id as string;

	for (const relation of [{ folder_id: foreignFolder.id }, { tag_ids: [foreignTag.id] }]) {
		const post = await asOwner("/api/notes").send({ title: "Unauthorized relationship", ...relation });
		const patch = await request(app).patch("/api/notes/" + noteId)
			.auth(ownerToken, { type: "bearer" })
			.send(relation);
		expect(post.status).toBe(400);
		expect(patch.status).toBe(400);
	}
	const note = await prisma.notes.update({
		where: { id: noteId },
		data: {
			folderId: foreignFolder.id,
			noteTags: { create: { tagId: foreignTag.id } },
		},
	});
	const folder = await request(app).get("/api/folders/" + foreignFolder.id)
		.auth(otherToken, { type: "bearer" });
	expect(folder.body).toMatchObject({ noteCount: 0, notes: [] });
	const direct = (token: string) => request(app).get("/api/notes/" + note.id).auth(token, { type: "bearer" });
	expect((await direct(otherToken)).status).toBe(404);
	expect((await direct(ownerToken)).body).toMatchObject({ folderId: null, tags: [] });
});
