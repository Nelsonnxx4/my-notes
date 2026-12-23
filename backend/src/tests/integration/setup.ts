import { randomBytes } from "node:crypto";

if (!process.env.TEST_DATABASE_URL || !process.env.TEST_REDIS_URL) {
	throw new Error("Set TEST_DATABASE_URL and TEST_REDIS_URL to disposable integration services.");
}

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL;
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.RESEND_API_KEY = "integration-mail-key";
delete process.env.RESEND_VERIFICATION_TEMPLATE_ID;
process.env.AUTH_EMAIL_FROM = "Not-lify <login@example.test>";
process.env.GOOGLE_CLIENT_ID = "integration-client";
