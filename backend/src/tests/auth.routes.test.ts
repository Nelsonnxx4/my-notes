import request from "supertest";
import jwt from "jsonwebtoken";
import { createHmac } from "node:crypto";

jest.mock("../config/prisma", () => ({
	__esModule: true,
	default: {
		user: { findUnique: jest.fn(), findMany: jest.fn(), createManyAndReturn: jest.fn() },
	},
}));

jest.mock("../config/redis", () => ({
	__esModule: true,
	default: { isReady: true, isOpen: false, eval: jest.fn() },
}));

import app from "../index";
import prisma from "../config/prisma";
import redisClient from "../config/redis";

const email = "notes@example.com";
const user = { id: "existing-user", email, createdAt: new Date() };
const send = () => request(app).post("/api/auth/email-code");
const verify = () => request(app).post("/api/auth/email-code/verify");
const redisEval = jest.mocked(redisClient.eval);

beforeEach(() => {
	jest.resetAllMocks();
});

afterEach(() => {
	jest.restoreAllMocks();
});

test.each(["", "not-lify-verification"])("sends a passcode and verifies it with template setting '%s'", async (templateId) => {
	const previousTemplate = process.env.RESEND_VERIFICATION_TEMPLATE_ID;
	process.env.RESEND_VERIFICATION_TEMPLATE_ID = templateId;
	const previousKey = process.env.RESEND_API_KEY;
	const previousSender = process.env.AUTH_EMAIL_FROM;
	process.env.RESEND_API_KEY = "test-email-key";
	process.env.AUTH_EMAIL_FROM = "Not-lify <login@example.com>";
	try {
		redisEval.mockResolvedValueOnce(0).mockResolvedValueOnce(1).mockResolvedValueOnce(0).mockResolvedValueOnce(1);
		jest.mocked(prisma.user.findMany).mockResolvedValue([user] as never);
		const fetchMail = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));

		const issued = await send().send({ email: "  Notes@Example.com " });
		expect(issued.status).toBe(202);
		expect(issued.body).toEqual({ retryAfter: 60 });
		expect(prisma.user.findMany).not.toHaveBeenCalled();

		const [url, options] = fetchMail.mock.calls[0]!;
		const message = JSON.parse(String(options?.body));
		const code = templateId ? message.template.variables.verification_code : message.text.match(/\b\d{6}\b/)?.[0];
		if (templateId) {
			expect(message.template).toEqual({ id: templateId, variables: { verification_code: code, expires_in: "10 minutes", first_name: "there" } });
			expect(message.text).toBeUndefined();
		}
		expect(url).toBe("https://api.resend.com/emails");
		expect(message.to).toEqual([email]);
		expect(code).toMatch(/^\d{6}$/);

		const invalidCode = code === "000000" ? "000001" : "000000";
		expect((await verify().send({ email, code: invalidCode })).status).toBe(400);
		expect(prisma.user.findMany).not.toHaveBeenCalled();

		const verified = await verify().send({ email, code });
		expect(verified.status).toBe(200);
		expect(verified.body.isNewAccount).toBe(false);
		expect(verified.headers["cache-control"]).toBe("no-store");
		expect(jwt.verify(verified.body.token, process.env.JWT_SECRET!)).toMatchObject({ id: user.id, email });

		const expectedDigest = createHmac("sha256", process.env.JWT_SECRET!)
			.update("email-code:" + email + ":" + code)
			.digest("hex");
		expect(redisEval.mock.calls[1]?.[1]?.arguments?.[0]).toBe(expectedDigest);
		expect(redisEval.mock.calls[3]?.[1]?.arguments?.[0]).toBe(expectedDigest);
	} finally {
		if (previousTemplate === undefined) delete process.env.RESEND_VERIFICATION_TEMPLATE_ID;
		else process.env.RESEND_VERIFICATION_TEMPLATE_ID = previousTemplate;
		if (previousKey === undefined) delete process.env.RESEND_API_KEY;
		else process.env.RESEND_API_KEY = previousKey;
		if (previousSender === undefined) delete process.env.AUTH_EMAIL_FROM;
		else process.env.AUTH_EMAIL_FROM = previousSender;
	}
});

test("rejects malformed codes and password-only registration", async () => {
	expect((await verify().send({ email, code: "12ab34" })).status).toBe(400);
	expect(redisEval).not.toHaveBeenCalled();
	const signup = await request(app).post("/api/auth/signup").send({ email, password: "unused" });
	expect(signup.status).toBe(410);
	expect(prisma.user.createManyAndReturn).not.toHaveBeenCalled();
});

test.each([true, false])("reports whether this verification inserted the account (%s)", async (inserted) => {
	redisEval.mockResolvedValueOnce(1);
	jest.mocked(prisma.user.findMany).mockResolvedValueOnce([]).mockResolvedValue([user] as never);
	jest.mocked(prisma.user.createManyAndReturn).mockResolvedValue((inserted ? [user] : []) as never);
	const result = await verify().send({ email, code: "123456" });
	expect(result.status).toBe(200);
	expect(result.body.isNewAccount).toBe(inserted);
});
