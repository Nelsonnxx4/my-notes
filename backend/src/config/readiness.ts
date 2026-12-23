import { setTimeout as delay } from "node:timers/promises";
import prisma from "./prisma";
import redisClient from "./redis";

export const isReady = async () => {
	if (!process.env.JWT_SECRET || !redisClient.isReady) return false;

	const timer = new AbortController();
	try {
		return await Promise.race([
			Promise.all([prisma.$queryRaw`SELECT 1`, redisClient.ping()])
				.then(([, reply]) => reply === "PONG")
				.catch(() => false),
			delay(3_000, false, { signal: timer.signal }),
		]);
	} finally {
		timer.abort();
	}
};
