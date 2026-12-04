import { createHmac, randomInt } from "node:crypto";
import redisClient from "../config/redis";
import { HttpError } from "../lib/httpError";

export const CODE_LIFETIME_SECONDS = 10 * 60;
export const RESEND_SECONDS = 60;

const SEND_WINDOW_SECONDS = 60 * 60;
const MAX_SENDS = 5;
const MAX_ATTEMPTS = 5;

const reserveSend = `
	local cooldown = redis.call("TTL", KEYS[1])
	if cooldown >= 0 then return math.max(cooldown, 1) end

	local sends = tonumber(redis.call("GET", KEYS[2]) or "0")
	if sends >= tonumber(ARGV[3]) then return math.max(redis.call("TTL", KEYS[2]), 1) end

	if redis.call("INCR", KEYS[2]) == 1 then
		redis.call("EXPIRE", KEYS[2], ARGV[2])
	end
	redis.call("SET", KEYS[1], ARGV[4], "EX", ARGV[1])
	return 0
`;

const activateCode = `
	if redis.call("GET", KEYS[2]) ~= ARGV[1] then return 0 end
	redis.call("HSET", KEYS[1], "digest", ARGV[1], "attempts", 0)
	redis.call("EXPIRE", KEYS[1], ARGV[2])
	return 1
`;

const consumeCode = `
	local digest = redis.call("HGET", KEYS[1], "digest")
	if not digest then return 0 end

	if digest == ARGV[1] then
		redis.call("DEL", KEYS[1])
		return 1
	end

	local attempts = redis.call("HINCRBY", KEYS[1], "attempts", 1)
	if attempts >= tonumber(ARGV[2]) then redis.call("DEL", KEYS[1]) end
	return 0
`;

const codeKey = (email: string, secret: string) => {
	const recipient = createHmac("sha256", secret).update("email-code:" + email).digest("hex");
	return "auth:email:{" + recipient + "}";
};

const codeDigest = (email: string, code: string, secret: string) => {
	return createHmac("sha256", secret).update("email-code:" + email + ":" + code).digest("hex");
};

const evalCode = async (script: string, keys: string[], args: string[]) => {
	try {
		return Number(await redisClient.eval(script, { keys, arguments: args }));
	} catch {
		throw new HttpError(503, "Passcode service is temporarily unavailable.");
	}
};

export const sendEmailCode = async (email: string) => {
	const secret = process.env.JWT_SECRET;
	const apiKey = process.env.RESEND_API_KEY;
	const from = process.env.AUTH_EMAIL_FROM;

	if (!secret || !apiKey || !from || !redisClient.isReady) {
		return { status: "unavailable" } as const;
	}

	const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
	const key = codeKey(email, secret);
	const digest = codeDigest(email, code, secret);
	const retryAfter = await evalCode(reserveSend, [key + ":cooldown", key + ":sends"], [
		String(RESEND_SECONDS), String(SEND_WINDOW_SECONDS), String(MAX_SENDS), digest,
	]);

	if (retryAfter > 0) return { status: "limited", retryAfter } as const;

	const templateId = process.env.RESEND_VERIFICATION_TEMPLATE_ID?.trim();
	const expiresIn = (CODE_LIFETIME_SECONDS / 60) + " minutes";
	const message = templateId
		? { template: { id: templateId, variables: { first_name: "there", verification_code: code, expires_in: expiresIn } } }
		: {
			subject: "Your Not-lify passcode",
			text: "Your Not-lify passcode is " + code + ". It expires in " + expiresIn + ". If you didn't request this code, you can ignore this email.",
		};
	let response: Response;
	try {
		response = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				Authorization: "Bearer " + apiKey,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from,
				to: [email],
				...message,
			}),
			signal: AbortSignal.timeout(10_000),
		});
	} catch {
		console.error("Passcode email delivery request failed");
		return { status: "unavailable" } as const;
	}

	if (!response.ok) {
		console.error("Passcode email delivery failed with HTTP status", response.status);
		return { status: "unavailable" } as const;
	}

	// Preserve any still-valid code if the message was rejected or timed out.
	const activated = await evalCode(activateCode, [key, key + ":cooldown"], [
		digest, String(CODE_LIFETIME_SECONDS),
	]);
	if (!activated) return { status: "unavailable" } as const;

	return { status: "sent", retryAfter: RESEND_SECONDS } as const;
};

export const verifyEmailCode = async (email: string, code: string) => {
	const secret = process.env.JWT_SECRET;

	if (!secret || !redisClient.isReady) return null;

	const result = await evalCode(consumeCode, [codeKey(email, secret)], [
		codeDigest(email, code, secret), String(MAX_ATTEMPTS),
	]);
	return result === 1;
};
